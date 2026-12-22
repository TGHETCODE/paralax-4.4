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
    tone(196, 0.5, { type: 'sine', vol: 0.055, slide: 392 })
    tone(587, 0.4, { type: 'sine', vol: 0.035, delay: 0.22 })
    tone(880, 0.6, { type: 'sine', vol: 0.025, delay: 0.45 })
  },
  ending(dark = false) {
    const notes = dark ? [220, 207, 174, 130] : [392, 523, 659, 784, 1047]
    notes.forEach((f, i) =>
      tone(f, dark ? 0.7 : 0.5, { type: 'sine', vol: 0.055, delay: i * 0.2 })
    )
  },

  /* ----- combat / interaction ----- */
  slash(combo = 1) {
    tone(420 + combo * 90, 0.11, { type: 'sawtooth', slide: 140, vol: 0.05 })
    tone(1100 + combo * 120, 0.06, { type: 'sine', slide: 500, vol: 0.03, delay: 0.02 })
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
  },
  dash() {
    tone(240, 0.14, { type: 'sine', slide: 720, vol: 0.05 })
  },
  reflect() {
    tone(1200, 0.12, { type: 'triangle', slide: 1800, vol: 0.06 })
    tone(600, 0.1, { type: 'sine', vol: 0.04, delay: 0.04 })
  },
  enemyDie(boss = false) {
    tone(boss ? 120 : 260, boss ? 0.9 : 0.25, { type: 'sawtooth', slide: 40, vol: boss ? 0.1 : 0.06 })
    if (boss) tone(60, 1.1, { type: 'square', slide: 30, vol: 0.07, delay: 0.1 })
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
  tick() {
    tone(1400, 0.02, { type: 'square', vol: 0.012 })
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
