/* ==========================================================================
   PARALLAX // systems/audio.js
   Web Audio SFX and procedural ambient score. No external files.
   ========================================================================== */

let audioCtx = null
let muted = false
let ambientTimer = null
let ambientTick = 0
let ambientState = { chapter: 0, world: 0, ending: null, boss: false }

export function getAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})
  return audioCtx
}

export function tone(freq, dur, opts = {}) {
  if (muted) return
  const ac = getAudio()
  if (!ac) return

  const { type = 'square', vol = 0.06, slide = 0, delay = 0 } = opts
  const t = ac.currentTime + delay

  const osc = ac.createOscillator()
  const gain = ac.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slide) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur)
  }

  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)

  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noiseBurst(dur = 0.4, opts = {}) {
  if (muted) return
  const ac = getAudio()
  if (!ac) return
  const { vol = 0.12, delay = 0, freq = 900, q = 0.7, type = 'lowpass', slide = 0 } = opts
  const t = ac.currentTime + delay
  const len = Math.max(1, Math.floor(ac.sampleRate * dur))
  const buf = ac.createBuffer(1, len, ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6)
  const src = ac.createBufferSource()
  src.buffer = buf
  const filter = ac.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(freq, t)
  if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur)
  filter.Q.value = q
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ac.destination)
  src.start(t)
  src.stop(t + dur + 0.02)
}

export const sfx = {
  shift() {
    tone(300, 0.22, { type: 'sawtooth', slide: 900, vol: 0.05 })
    tone(900, 0.15, { type: 'sine', slide: 200, vol: 0.04, delay: 0.1 })
  },
  blocked() {
    tone(140, 0.18, { type: 'square', vol: 0.07 })
    tone(110, 0.22, { type: 'square', vol: 0.07, delay: 0.12 })
  },
  switchOn() {
    ;[440, 660, 880].forEach((f, i) =>
      tone(f, 0.14, { type: 'triangle', vol: 0.07, delay: i * 0.09 })
    )
  },
  data() {
    tone(880, 0.08, { type: 'sine', vol: 0.06 })
    tone(1175, 0.14, { type: 'sine', vol: 0.06, delay: 0.09 })
  },
  station() {
    ;[330, 440, 554, 660, 880].forEach((f, i) =>
      tone(f, 0.2, { type: 'triangle', vol: 0.07, delay: i * 0.1 })
    )
    tone(1320, 0.7, { type: 'sine', vol: 0.05, delay: 0.5 })
  },
  core() {
    ;[523, 659, 784, 1047].forEach((f, i) =>
      tone(f, 0.16, { type: 'sine', vol: 0.08, delay: i * 0.07 })
    )
  },
  open() {
    tone(700, 0.06, { type: 'sine', vol: 0.04 })
  },
  win() {
    ;[523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone(f, 0.22, { type: 'triangle', vol: 0.07, delay: i * 0.12 })
    )
  },
  choose(index = 0) {
    tone(520 + index * 70, 0.07, { type: 'triangle', vol: 0.06 })
    tone(780 + index * 90, 0.12, { type: 'sine', vol: 0.05, delay: 0.07 })
  },
  glyph() {
    // Hidden mark pickup: low chime, bright rising sparkle, airy shimmer.
    tone(196, 0.5, { type: 'sine', vol: 0.06, slide: 392 })
    tone(587, 0.4, { type: 'sine', vol: 0.04, delay: 0.18 })
    tone(880, 0.5, { type: 'triangle', vol: 0.032, delay: 0.34 })
    tone(1318, 0.55, { type: 'sine', vol: 0.028, delay: 0.46 })
    noiseBurst(0.5, { vol: 0.035, freq: 5200, slide: 8600, q: 1.4, type: 'bandpass', delay: 0.08 })
  },
  crit() {
    tone(1480, 0.09, { type: 'triangle', slide: 2300, vol: 0.06 })
    tone(740, 0.14, { type: 'square', slide: 380, vol: 0.045, delay: 0.02 })
    noiseBurst(0.08, { vol: 0.05, freq: 4800, q: 1.1, type: 'bandpass' })
  },
  parry() {
    tone(1320, 0.14, { type: 'triangle', slide: 1980, vol: 0.065 })
    tone(660, 0.2, { type: 'sine', slide: 990, vol: 0.045, delay: 0.03 })
    noiseBurst(0.1, { vol: 0.06, freq: 4200, slide: 1800, q: 1.2, type: 'bandpass' })
  },
  ending(dark = false) {
    const notes = dark ? [220, 207, 174, 130] : [392, 523, 659, 784, 1047]
    notes.forEach((f, i) =>
      tone(f, dark ? 0.7 : 0.5, { type: 'sine', vol: 0.055, delay: i * 0.2 })
    )
  },

  /* ----- combat / interaction ----- */
  slash(combo = 1) {
    if (combo === 3) {
      // Heavy fire finisher: ignition growl, rising whoosh and ringing steel.
      tone(150, 0.36, { type: 'sawtooth', slide: 55, vol: 0.08 })
      tone(520, 0.24, { type: 'sawtooth', slide: 170, vol: 0.05, delay: 0.03 })
      tone(1300, 0.22, { type: 'triangle', slide: 3200, vol: 0.045, delay: 0.04 })
      tone(86, 0.46, { type: 'square', slide: 42, vol: 0.06, delay: 0.07 })
      return
    }
    const dir = combo === 2 ? -1 : 1
    tone(430 + combo * 80, 0.11, { type: 'sawtooth', slide: 140, vol: 0.05 })
    tone(1050 + combo * 110, 0.07, { type: 'sine', slide: dir > 0 ? 1800 : 620, vol: 0.03, delay: 0.02 })
    tone(220 + combo * 40, 0.09, { type: 'triangle', slide: 90, vol: 0.035, delay: 0.03 })
  },
  fireSlash() {
    // LIỆT HỎA: ignition growl, roaring sweep, crackle and ringing steel.
    tone(70, 0.5, { type: 'sawtooth', slide: 180, vol: 0.085 })
    tone(300, 0.34, { type: 'triangle', slide: 90, vol: 0.05, delay: 0.04 })
    tone(1800, 0.16, { type: 'sine', slide: 700, vol: 0.035, delay: 0.02 })
    tone(1240, 0.34, { type: 'sawtooth', slide: 260, vol: 0.04, delay: 0.05 })
    noiseBurst(0.46, { vol: 0.12, freq: 900, slide: 260, q: 0.7, type: 'lowpass', delay: 0.03 })
    noiseBurst(0.24, { vol: 0.07, freq: 4200, slide: 2200, q: 1.4, type: 'bandpass', delay: 0.12 })
  },
  fireHit() {
    // Blazing impact when the fire crescent connects.
    tone(84, 0.34, { type: 'square', slide: 36, vol: 0.08 })
    noiseBurst(0.3, { vol: 0.14, freq: 1500, slide: 280, q: 0.8, type: 'lowpass' })
    noiseBurst(0.16, { vol: 0.06, freq: 5200, slide: 1800, q: 1.4, type: 'bandpass', delay: 0.04 })
  },
  armorBreak() {
    // Dark armour shattering: crystal crack, falling shards and a deep boom.
    tone(90, 0.5, { type: 'sawtooth', slide: 34, vol: 0.09 })
    tone(1500, 0.24, { type: 'triangle', slide: 320, vol: 0.06 })
    noiseBurst(0.42, { vol: 0.16, freq: 3600, slide: 420, q: 1.1, type: 'bandpass', delay: 0.02 })
    ;[0.1, 0.18, 0.27, 0.38].forEach((d, i) =>
      tone(1300 - i * 170, 0.07, { type: 'square', slide: 480, vol: 0.028, delay: d })
    )
  },
  transform() {
    // Second form: rising dark swell, resonant bell and thunderous release.
    tone(48, 1.4, { type: 'sawtooth', slide: 120, vol: 0.1 })
    tone(160, 1.2, { type: 'triangle', slide: 640, vol: 0.05, delay: 0.12 })
    tone(392, 0.9, { type: 'sine', slide: 196, vol: 0.045, delay: 0.3 })
    tone(110, 0.8, { type: 'square', slide: 40, vol: 0.08, delay: 0.95 })
    noiseBurst(0.9, { vol: 0.16, freq: 1400, slide: 180, q: 0.9, type: 'lowpass', delay: 0.9 })
    noiseBurst(0.5, { vol: 0.08, freq: 5200, slide: 900, q: 1.6, type: 'bandpass', delay: 0.2 })
  },
  lance() {
    // Hắc Mang: a dark energy lance ripping across the arena.
    tone(220, 0.26, { type: 'sawtooth', slide: 880, vol: 0.055 })
    tone(880, 0.2, { type: 'sine', slide: 140, vol: 0.045, delay: 0.02 })
    noiseBurst(0.3, { vol: 0.12, freq: 2600, slide: 380, q: 1.2, type: 'bandpass' })
    tone(62, 0.36, { type: 'square', slide: 32, vol: 0.07, delay: 0.05 })
  },
  rain() {
    // Mưa Hắc Ám: falling shadow bolts.
    for (let i = 0; i < 4; i++) {
      tone(520 - i * 60, 0.12, { type: 'triangle', slide: 180, vol: 0.045, delay: i * 0.07 })
      noiseBurst(0.1, { vol: 0.06, freq: 1000, slide: 300, q: 0.9, type: 'lowpass', delay: i * 0.07 })
    }
  },
  prism() {
    // Prism pieces fusing: glass chime, resonance swell and bright sparkle.
    ;[660, 990, 1320, 1980].forEach((f, i) =>
      tone(f, 0.34, { type: 'sine', vol: 0.055, delay: i * 0.07 })
    )
    tone(330, 0.7, { type: 'triangle', slide: 660, vol: 0.035, delay: 0.1 })
    noiseBurst(0.4, { vol: 0.04, freq: 5600, slide: 9000, q: 1.6, type: 'bandpass', delay: 0.1 })
  },
  hit() {
    tone(180, 0.09, { type: 'square', slide: 70, vol: 0.06 })
    tone(900, 0.04, { type: 'triangle', vol: 0.04 })
  },
  hurt() {
    tone(160, 0.2, { type: 'sawtooth', slide: 60, vol: 0.08 })
  },
  shoot() {
    tone(900, 0.09, { type: 'square', slide: 260, vol: 0.035 })
    tone(1500, 0.05, { type: 'triangle', slide: 700, vol: 0.02, delay: 0.01 })
    noiseBurst(0.06, { vol: 0.03, freq: 3600, q: 1.2, type: 'bandpass' })
  },
  overcharge() {
    // LIỆT QUANG: cell whine, plasma crack and a deep release thump.
    tone(260, 0.32, { type: 'sawtooth', slide: 1800, vol: 0.06 })
    tone(2100, 0.2, { type: 'sawtooth', slide: 300, vol: 0.045, delay: 0.02 })
    tone(2500, 0.16, { type: 'sine', slide: 900, vol: 0.03, delay: 0.03 })
    noiseBurst(0.32, { vol: 0.13, freq: 4200, slide: 600, q: 1.2, type: 'bandpass' })
    tone(92, 0.44, { type: 'square', slide: 44, vol: 0.07, delay: 0.05 })
    tone(150, 0.3, { type: 'triangle', slide: 60, vol: 0.045, delay: 0.08 })
  },
  dash() {
    tone(250, 0.12, { type: 'sine', slide: 880, vol: 0.05 })
    tone(1500, 0.07, { type: 'triangle', slide: 3400, vol: 0.025, delay: 0.01 })
    tone(95, 0.16, { type: 'sawtooth', slide: 50, vol: 0.03 })
  },
  reflect() {
    tone(1200, 0.12, { type: 'triangle', slide: 1800, vol: 0.06 })
    tone(600, 0.1, { type: 'sine', vol: 0.04, delay: 0.04 })
  },
  enemyDie(boss = false) {
    if (boss) {
      // Reactor overload: sub thump, metal crunch, arc zap and shrapnel clatter.
      tone(100, 0.85, { type: 'sawtooth', slide: 32, vol: 0.11 })
      tone(56, 1.15, { type: 'square', slide: 27, vol: 0.08, delay: 0.06 })
      noiseBurst(0.55, { vol: 0.2, freq: 2400, slide: 140, type: 'lowpass' })
      noiseBurst(0.32, { vol: 0.11, freq: 3400, q: 1.1, type: 'bandpass', delay: 0.1 })
      tone(2400, 0.14, { type: 'triangle', slide: 380, vol: 0.035, delay: 0.18 })
      ;[0.24, 0.33, 0.43, 0.52, 0.62, 0.74].forEach((d, i) => {
        tone(1500 - i * 130, 0.045, { type: 'square', slide: 520, vol: 0.028, delay: d })
        tone(900 - i * 70, 0.06, { type: 'triangle', slide: 300, vol: 0.022, delay: d + 0.03 })
      })
      tone(70, 0.8, { type: 'sine', slide: 38, vol: 0.055, delay: 0.16 })
      return
    }
    // Small machine pop: sharp crack, metallic ring and falling nuts.
    tone(170, 0.22, { type: 'sawtooth', slide: 46, vol: 0.07 })
    noiseBurst(0.24, { vol: 0.14, freq: 2800, slide: 320, q: 0.9, type: 'bandpass' })
    tone(340, 0.05, { type: 'square', slide: 120, vol: 0.045, delay: 0.02 })
    tone(1750, 0.05, { type: 'triangle', slide: 680, vol: 0.03, delay: 0.09 })
    tone(1150, 0.04, { type: 'triangle', slide: 520, vol: 0.02, delay: 0.17 })
  },
  down() {
    tone(330, 0.3, { type: 'sine', slide: 130, vol: 0.06 })
  },
  release() {
    ;[523, 659, 880, 1175].forEach((f, i) =>
      tone(f, 0.28, { type: 'sine', vol: 0.05, delay: i * 0.08 })
    )
  },
  revive() {
    ;[392, 523, 659, 880].forEach((f, i) =>
      tone(f, 0.2, { type: 'triangle', vol: 0.07, delay: i * 0.07 })
    )
  },
  orb() {
    tone(988, 0.07, { type: 'sine', vol: 0.05 })
    tone(1319, 0.1, { type: 'sine', vol: 0.05, delay: 0.06 })
  },
  push() {
    tone(95, 0.1, { type: 'square', vol: 0.035 })
  },
  plate() {
    tone(660, 0.08, { type: 'triangle', vol: 0.05 })
  },
  crystalHit() {
    tone(1500, 0.08, { type: 'triangle', slide: 900, vol: 0.05 })
  },
  crystalBreak() {
    tone(1800, 0.18, { type: 'sine', slide: 300, vol: 0.06 })
    tone(700, 0.25, { type: 'triangle', slide: 160, vol: 0.05, delay: 0.04 })
  },
  heal() {
    ;[440, 554, 659, 880, 1109].forEach((f, i) =>
      tone(f, 0.18, { type: 'sine', vol: 0.055, delay: i * 0.06 })
    )
  },
  phantom() {
    tone(700, 0.22, { type: 'sine', slide: 220, vol: 0.04 })
    tone(220, 0.25, { type: 'sine', slide: 700, vol: 0.035, delay: 0.1 })
  },
  charge() {
    tone(90, 0.4, { type: 'sawtooth', slide: 400, vol: 0.07 })
  },
  slam() {
    tone(70, 0.4, { type: 'square', slide: 30, vol: 0.1 })
    tone(200, 0.25, { type: 'sawtooth', slide: 50, vol: 0.06 })
  },
  boss() {
    tone(80, 0.9, { type: 'sawtooth', slide: 160, vol: 0.08 })
    tone(120, 0.9, { type: 'square', slide: 240, vol: 0.04, delay: 0.1 })
  },
  /* ----- Warden shadow arts ----- */
  void() {
    // Dark Void: sub drone, reversed swell, cold shimmer as space folds.
    tone(58, 0.9, { type: 'sine', slide: 34, vol: 0.085 })
    tone(92, 0.7, { type: 'sawtooth', slide: 46, vol: 0.05, delay: 0.08 })
    tone(660, 0.6, { type: 'sine', slide: 140, vol: 0.03, delay: 0.15 })
    noiseBurst(0.65, { vol: 0.07, freq: 1400, slide: 240, q: 2.2, type: 'bandpass', delay: 0.05 })
    tone(392, 0.5, { type: 'triangle', slide: 98, vol: 0.035, delay: 0.4 })
  },
  hand() {
    // Shadow Hand: ground crack rumble, claw scrape, wet dark thud.
    tone(66, 0.55, { type: 'sawtooth', slide: 38, vol: 0.085 })
    noiseBurst(0.4, { vol: 0.1, freq: 520, slide: 160, q: 0.8, type: 'lowpass' })
    tone(180, 0.28, { type: 'square', slide: 62, vol: 0.05, delay: 0.12 })
  },
  strike() {
    // Shadow Strike: short warp, split afterimage, dark blade hiss.
    tone(360, 0.16, { type: 'sine', slide: 1500, vol: 0.055 })
    tone(1100, 0.14, { type: 'sawtooth', slide: 240, vol: 0.04, delay: 0.02 })
    noiseBurst(0.22, { vol: 0.07, freq: 2600, slide: 620, q: 1.6, type: 'bandpass', delay: 0.06 })
    tone(72, 0.3, { type: 'square', slide: 40, vol: 0.055, delay: 0.12 })
  },
  /* ----- Sentinel-9 combat suite ----- */
  swipe() {
    tone(620, 0.12, { type: 'sawtooth', slide: 190, vol: 0.055 })
    tone(1500, 0.06, { type: 'triangle', slide: 700, vol: 0.03, delay: 0.01 })
    noiseBurst(0.1, { vol: 0.06, freq: 3200, slide: 900, q: 1.3, type: 'bandpass' })
  },
  breaker() {
    // Plasma Breaker: blade ignition whine, heavy release, crackling arc.
    tone(140, 0.42, { type: 'sawtooth', slide: 520, vol: 0.07 })
    tone(860, 0.34, { type: 'sawtooth', slide: 1900, vol: 0.045, delay: 0.05 })
    noiseBurst(0.36, { vol: 0.13, freq: 3600, slide: 520, q: 1.1, type: 'bandpass', delay: 0.14 })
    tone(64, 0.5, { type: 'square', slide: 32, vol: 0.09, delay: 0.16 })
  },
  quantum() {
    // Quantum Dash: reverse zip and fading echo.
    tone(1200, 0.2, { type: 'sine', slide: 180, vol: 0.055 })
    tone(300, 0.16, { type: 'triangle', slide: 1400, vol: 0.045, delay: 0.03 })
    noiseBurst(0.22, { vol: 0.07, freq: 4600, slide: 900, q: 1.8, type: 'bandpass' })
  },
  barrage() {
    // Sentinel Barrage: staccato rail bursts.
    for (let i = 0; i < 5; i++) {
      tone(760 - i * 42, 0.06, { type: 'square', slide: 320, vol: 0.042, delay: i * 0.055 })
      noiseBurst(0.05, { vol: 0.035, freq: 3200, q: 1.2, type: 'bandpass', delay: i * 0.055 })
    }
  },
  overload() {
    // Core Overload: rising reactor whine into a wide shockwave boom.
    tone(180, 0.8, { type: 'sawtooth', slide: 1900, vol: 0.06 })
    tone(90, 0.85, { type: 'square', slide: 220, vol: 0.05, delay: 0.05 })
    tone(48, 0.95, { type: 'sine', slide: 26, vol: 0.11, delay: 0.7 })
    noiseBurst(0.7, { vol: 0.18, freq: 2800, slide: 140, q: 0.8, type: 'lowpass', delay: 0.7 })
    tone(2200, 0.22, { type: 'triangle', slide: 360, vol: 0.035, delay: 0.74 })
  },
  tick() {
    tone(1400, 0.02, { type: 'square', vol: 0.012 })
  },
  /* ----- Jailer overhaul / Dimensional Prison / Awakening ----- */
  voidSlash() {
    tone(980, 0.12, { type: 'sawtooth', slide: 180, vol: 0.05 })
    tone(300, 0.2, { type: 'sine', slide: 90, vol: 0.055, delay: 0.03 })
    noiseBurst(0.16, { vol: 0.07, freq: 4200, slide: 900, q: 1.4, type: 'bandpass' })
  },
  phantomRush() {
    tone(1400, 0.14, { type: 'sine', slide: 220, vol: 0.045 })
    tone(240, 0.18, { type: 'triangle', slide: 1200, vol: 0.04, delay: 0.04 })
    noiseBurst(0.2, { vol: 0.06, freq: 2800, slide: 600, q: 1.2, type: 'bandpass' })
  },
  chain() {
    tone(520, 0.09, { type: 'square', slide: 260, vol: 0.05 })
    tone(760, 0.08, { type: 'square', slide: 380, vol: 0.04, delay: 0.07 })
    tone(70, 0.28, { type: 'sawtooth', slide: 40, vol: 0.075, delay: 0.04 })
    noiseBurst(0.22, { vol: 0.06, freq: 2400, slide: 500, q: 1.8, type: 'bandpass', delay: 0.03 })
  },
  prisonCharge() {
    tone(58, 1.0, { type: 'sine', slide: 120, vol: 0.09 })
    tone(110, 0.8, { type: 'sawtooth', slide: 440, vol: 0.05, delay: 0.1 })
    noiseBurst(0.9, { vol: 0.06, freq: 320, slide: 1800, q: 1.4, type: 'bandpass', delay: 0.05 })
  },
  prisonSeal() {
    tone(64, 0.9, { type: 'square', slide: 28, vol: 0.11 })
    tone(180, 0.6, { type: 'sawtooth', slide: 70, vol: 0.06, delay: 0.06 })
    tone(880, 0.5, { type: 'triangle', slide: 220, vol: 0.04, delay: 0.18 })
    noiseBurst(0.7, { vol: 0.12, freq: 700, slide: 120, q: 0.8, type: 'lowpass', delay: 0.1 })
  },
  prisonBreak() {
    noiseBurst(0.8, { vol: 0.14, freq: 2600, slide: 180, q: 0.9, type: 'lowpass' })
    tone(320, 0.5, { type: 'sine', slide: 90, vol: 0.05 })
    tone(1400, 0.3, { type: 'triangle', slide: 240, vol: 0.03, delay: 0.05 })
  },
  jailerImpact() {
    tone(50, 1.0, { type: 'sine', slide: 24, vol: 0.14 })
    tone(120, 0.5, { type: 'sawtooth', slide: 40, vol: 0.08 })
    noiseBurst(0.9, { vol: 0.2, freq: 1800, slide: 160, q: 0.7, type: 'lowpass' })
    tone(1760, 0.3, { type: 'triangle', slide: 320, vol: 0.035, delay: 0.04 })
  },
  jailerVictory() {
    ;[196, 246.94, 293.66, 392].forEach((f, i) =>
      tone(f, 1.4, { type: 'triangle', vol: 0.045, delay: i * 0.16 })
    )
    tone(98, 1.6, { type: 'sine', vol: 0.06 })
  },
  hardcore() {
    tone(82, 0.5, { type: 'sawtooth', slide: 60, vol: 0.08 })
    tone(164, 0.3, { type: 'square', slide: 120, vol: 0.045, delay: 0.12 })
  },
  heartPulse() {
    tone(56, 0.14, { type: 'sine', slide: 42, vol: 0.07 })
    tone(52, 0.18, { type: 'sine', slide: 38, vol: 0.055, delay: 0.16 })
  },
  awakenCharge() {
    tone(160, 0.7, { type: 'sawtooth', slide: 720, vol: 0.05 })
  },
  awakenFlash() {
    tone(220, 0.9, { type: 'sine', slide: 1400, vol: 0.07 })
    tone(60, 0.9, { type: 'square', slide: 30, vol: 0.09, delay: 0.12 })
    noiseBurst(0.8, { vol: 0.16, freq: 3200, slide: 240, q: 0.8, type: 'lowpass', delay: 0.1 })
  },
  dimensionTransition() {
    tone(300, 0.24, { type: 'triangle', slide: 1200, vol: 0.05 })
    noiseBurst(0.26, { vol: 0.06, freq: 2200, slide: 400, q: 1.4, type: 'bandpass', delay: 0.05 })
  },
  shiftDenied() {
    tone(150, 0.12, { type: 'square', vol: 0.06 })
    tone(120, 0.16, { type: 'square', vol: 0.06, delay: 0.1 })
  }
}

export function isMuted() {
  return muted
}

export function toggleMute() {
  muted = !muted
  sfx.open()
  return muted
}

/* ---------- Ambient score ------------------------------------------------ */

const SCORES = [
  [110, 164.81, 196, 246.94],
  [98, 146.83, 174.61, 220],
  [123.47, 185, 233.08, 293.66],
  [92.5, 138.59, 164.81, 207.65],
  [103.83, 155.56, 196, 261.63]
]

function ambientPulse() {
  if (muted || !audioCtx || audioCtx.state !== 'running') return
  ambientTick++

  const { chapter, world, ending, boss } = ambientState
  let scale = SCORES[Math.max(0, Math.min(SCORES.length - 1, chapter))]
  if (world === 1) scale = scale.map(f => f * 0.944).reverse()

  if (ending) {
    scale = [130.81, 196, 261.63, 329.63]
  }

  const root = scale[ambientTick % 2 === 0 ? 0 : 1]
  const top = scale[(ambientTick + 2) % scale.length]
  const dur = ending ? 3.4 : 2.6

  tone(root, dur, { type: 'sine', vol: 0.022 })
  tone(top, dur * 0.8, { type: 'triangle', vol: 0.014, delay: 0.35 })

  if (ambientTick % 4 === 0) {
    tone(scale[3] * 2, 1.4, { type: 'sine', vol: 0.012, delay: 0.9 })
  }

  if (boss) {
    tone(scale[0] / 2, 0.5, { type: 'sawtooth', vol: 0.03 })
    tone(scale[2], 0.2, { type: 'square', vol: 0.014, delay: 0.45 })
    tone(scale[1] / 2, 0.5, { type: 'sawtooth', vol: 0.025, delay: 0.9 })
  }
}

export function setBossMusic(on) {
  ambientState = { ...ambientState, boss: !!on }
}

export function setMood(chapter, world, ending = null) {
  ambientState = { ...ambientState, chapter, world, ending }
  if (!ambientTimer) {
    ambientTimer = setInterval(ambientPulse, 1750)
  }
}
