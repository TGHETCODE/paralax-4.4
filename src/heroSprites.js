/* ==========================================================================
   PARALLAX v4.4 // heroSprites.js
   Pixel character models ported from PARALLAX DEMO (20 x 30 frames, palette
   swapped, idle / run / interact / shift / hurt poses). Frames are built
   lazily into small off-screen canvases and cached.
   ========================================================================== */

const FW = 20
const FH = 30

const C = {
  ink: '#0b0c1a',
  skin: '#f0b38a',
  cyan: '#2fd6c5',
  teal2: '#197a7c',
  cyanLight: '#8ffff0',
  gold: '#ffd166',
  navy: '#111a35',
  ice: '#c8f6ff',
  pink: '#ff5ca8',
  magenta: '#c5358f',
  rose: '#ff9bd2',
  white: '#f4f7ff',
  purple0: '#26164a',
  red: '#ff5268',
  redDark: '#7a2038',
  black: '#070711',
  teal0: '#082a35',
  teal1: '#0f4e58',
  violet: '#8b4bd6',
  purple1: '#3b1f6b',
  purple2: '#5b2a91',
  orange: '#ff9b42',
  gray1: '#8a94b8',
  gray2: '#4a5278',
  brown: '#5a3a4a'
}

const HERO_P1 = {
  H: C.ink, S: C.skin, E: C.ink, C: C.cyan, D: C.teal2, L: C.cyanLight,
  G: C.gold, A: C.gold, P: C.navy, B: C.ink
}

const HERO_P2 = {
  H: C.gold, S: C.ice, E: C.ink, C: C.pink, D: C.magenta, L: C.rose,
  G: C.white, A: C.cyanLight, P: C.purple0, B: C.ink
}

// NPC palettes ported from PARALLAX DEMO (sprites.js)
const NPC_ECHO = {
  H: C.teal1, S: C.cyanLight, E: C.white, C: C.cyan, D: C.teal2, L: C.cyanLight,
  G: C.white, A: C.white, P: C.teal1, B: C.teal0
}

const NPC_NOVA = {
  H: C.pink, S: C.skin, E: C.ink, C: C.violet, D: C.purple2, L: C.rose,
  G: C.gold, A: C.rose, P: C.purple1, B: C.purple0
}

const NPC_07 = {
  H: C.brown, S: C.skin, E: C.ink, C: C.orange, D: C.redDark, L: C.gold,
  G: C.white, A: C.ice, P: C.gray2, B: C.ink
}

const NPC_OBSERVER = {
  H: C.black, S: C.white, E: C.black, C: C.ink, D: C.black, L: C.gray2,
  G: C.gray1, A: C.white, P: C.purple0, B: C.black
}

function blank() {
  return Array.from({ length: FH }, () => Array(FW).fill('.'))
}

function px(b, x, y, ch) {
  if (y >= 0 && y < FH && x >= 0 && x < FW) b[y][x] = ch
}

function rect(b, x, y, w, h, ch) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) px(b, xx, yy, ch)
  }
}

function drawLeg(b, cx, hip, leg) {
  const footY = Math.min(29, 29 - (leg.lift || 0))
  const footX = cx + (leg.dx || 0)
  const rows = Math.max(1, footY - hip)
  for (let y = hip + 1; y <= footY; y++) {
    const t = (y - hip) / rows
    const x = Math.round(cx + (footX - cx) * t)
    const boot = y >= footY - 3
    if (boot) rect(b, x - 2, y, 5, 1, 'B')
    else rect(b, x - 2, y, 4, 1, 'P')
  }
}

function drawArm(b, sx, sy, arm, sleeve) {
  const dx = arm.dx || 0
  const dy = Math.max(2, arm.dy || 8)
  for (let y = sy; y <= sy + dy; y++) {
    const t = (y - sy) / dy
    const x = Math.round(sx + dx * t)
    const hand = y >= sy + dy - 1
    if (hand) rect(b, x - 1, y, 2, 1, 'S')
    else rect(b, x - 1, y, 3, 1, sleeve)
  }
}

function drawHead(b, top, pose) {
  // hair cap
  rect(b, 6, top, 8, 1, 'H')
  rect(b, 5, top + 1, 10, 3, 'H')
  // face
  rect(b, 6, top + 3, 8, 6, 'S')
  // fringe + side hair
  rect(b, 6, top + 3, 8, 1, 'H')
  rect(b, 5, top + 2, 1, 4, 'H')
  rect(b, 14, top + 2, 1, 4, 'H')
  // eyes
  if (!pose.blink) {
    rect(b, 8, top + 5, 2, 2, 'E')
    rect(b, 11, top + 5, 2, 2, 'E')
  }
  // jaw shading + neck
  px(b, 6, top + 8, '.')
  px(b, 13, top + 8, '.')
  rect(b, 8, top + 9, 4, 1, 'S')
  if (pose.longHair) {
    rect(b, 4, top + 4, 1, 11, 'H')
    rect(b, 15, top + 4, 1, 11, 'H')
    rect(b, 5, top + 10, 1, 4, 'H')
    rect(b, 14, top + 10, 1, 4, 'H')
  }
}

/** Build one 20 x 30 frame from a pose description. */
function frame(pose = {}) {
  const b = blank()
  const bob = pose.bob ? 1 : 0
  const top = 1 + bob
  const sh = 10 + bob
  const hip = 19

  drawLeg(b, 7, hip, pose.legB || { dx: 0, lift: 0 })
  drawLeg(b, 12, hip, pose.legF || { dx: 0, lift: 0 })
  drawArm(b, 4, sh + 1, pose.armB || { dx: -1, dy: 8 }, 'D')
  drawHead(b, top, pose)

  // torso (rows sh .. 18) + belt row 19
  const th = 19 - sh
  rect(b, 5, sh, 10, th, 'C')
  rect(b, 5, sh, 1, th, 'D')
  rect(b, 14, sh, 1, th, 'D')
  rect(b, 6, sh + 2, 2, 1, 'L')
  // scarf / collar
  rect(b, 5, sh, 10, 2, 'G')
  rect(b, 7, sh + 1, 5, 1, 'C')
  // chest emblem
  rect(b, 11, sh + 4, 2, 2, 'A')
  // belt
  rect(b, 5, 19, 10, 1, 'D')
  rect(b, 9, 19, 2, 1, 'G')

  drawArm(b, 15, sh + 1, pose.armF || { dx: 1, dy: 8 }, 'C')
  return b.map(r => r.join(''))
}

function runPose(p, frames) {
  const a = (p / frames) * Math.PI * 2
  const s = Math.sin(a)
  const c = Math.cos(a)
  return {
    legF: { dx: Math.round(3 * s), lift: Math.max(0, Math.round(3 * c)) },
    legB: { dx: Math.round(-3 * s), lift: Math.max(0, Math.round(-3 * c)) },
    armF: { dx: Math.round(-3 * s), dy: 8 - Math.round(Math.abs(s) * 1) },
    armB: { dx: Math.round(3 * s), dy: 8 - Math.round(Math.abs(s) * 1) }
  }
}

function glitchRows(rows, seed = 0) {
  const copy = rows.map(r => r.split(''))
  for (let r = 7; r < 26; r++) {
    const arr = copy[r]
    const shift = ((r * 3 + seed * 5) % 7) - 3 === 0 ? 1 : 0
    if (shift) {
      for (let x = FW - 1; x > 0; x--) arr[x] = arr[x - 1]
      arr[0] = '.'
    }
    for (let k = 0; k < 2; k++) {
      const c = (seed * 5 + r * 3 + k * 7 + 2) % (FW - 2) + 1
      arr[c] = '.'
    }
    if ((r + seed) % 3 === 0) {
      arr[17 + (r % 2)] = 'A'
      arr[16 + (r % 2)] = 'A'
    }
  }
  return copy.map(a => a.join(''))
}

function buildHumanSheet(pal, opts = {}) {
  const { longHair = false, glitchy = false } = opts
  const base = { longHair }
  const idleA = frame({ ...base })
  const idleB = frame({ ...base, bob: true })
  const idleBlink = frame({ ...base, blink: true, bob: true })
  const run = [0, 1, 2, 3, 4, 5].map(i => frame({ ...base, ...runPose(i, 6) }))
  const interactA = frame({ ...base, armF: { dx: 5, dy: 5 }, armB: { dx: 1, dy: 8 } })
  const interactB = frame({ ...base, armF: { dx: 6, dy: 4 }, armB: { dx: 1, dy: 8 }, bob: true })
  const shiftA = glitchRows(glitchy ? frame({ ...base }) : idleA, 3)
  const shiftB = glitchRows(glitchy ? frame({ ...base, bob: true }) : idleB, 5)
  const hurt = frame({
    ...base,
    legF: { dx: 2, lift: 0 },
    legB: { dx: -2, lift: 0 },
    armF: { dx: 3, dy: 4 },
    armB: { dx: -3, dy: 4 }
  })
  // Attack poses: a light cut, a rising reverse cut and a heavy finisher
  // stance each get their own silhouette so combat reads at a glance.
  const attack1 = frame({
    ...base,
    legF: { dx: 3, lift: 0 },
    legB: { dx: -2, lift: 0 },
    armF: { dx: 6, dy: 4 },
    armB: { dx: -3, dy: 6 }
  })
  const attack2 = frame({
    ...base,
    bob: true,
    legF: { dx: 2, lift: 0 },
    legB: { dx: -3, lift: 0 },
    armF: { dx: 6, dy: 1 },
    armB: { dx: -2, dy: 5 }
  })
  const attack3 = frame({
    ...base,
    bob: true,
    legF: { dx: 4, lift: 0 },
    legB: { dx: -4, lift: 0 },
    armF: { dx: 7, dy: 2 },
    armB: { dx: -4, dy: 5 }
  })
  const shoot = frame({
    ...base,
    legF: { dx: 2, lift: 0 },
    legB: { dx: -2, lift: 0 },
    armF: { dx: 6, dy: 4 },
    armB: { dx: 1, dy: 7 }
  })
  const hurtPal = {
    ...pal,
    C: C.red,
    D: C.redDark,
    L: C.white,
    G: C.gold,
    P: C.redDark,
    B: C.ink
  }

  return {
    palette: pal,
    states: {
      idle: { frames: [idleA, idleB, idleBlink, idleB], fps: 2.2 },
      run: { frames: run, fps: 14 },
      interact: { frames: [interactA, interactB], fps: 6 },
      attack1: { frames: [attack1, attack1], fps: 1 },
      attack2: { frames: [attack2], fps: 1 },
      attack3: { frames: [attack3], fps: 1 },
      shoot: { frames: [shoot], fps: 1 },
      shift: { frames: [shiftA, shiftB], fps: 14 },
      hurt: { frames: [hurt], fps: 1, palette: hurtPal }
    }
  }
}

export const HERO_SHEETS = {
  kai: buildHumanSheet(HERO_P1),
  mira: buildHumanSheet(HERO_P2, { longHair: true }),
  echo: buildHumanSheet(NPC_ECHO, { glitchy: true }),
  nova: buildHumanSheet(NPC_NOVA, { longHair: true }),
  subject07: buildHumanSheet(NPC_07),
  observer: buildHumanSheet(NPC_OBSERVER)
}

const cache = new Map()

function compile(rows, palette) {
  const cv = document.createElement('canvas')
  cv.width = FW
  cv.height = FH
  const g = cv.getContext('2d')
  for (let y = 0; y < FH; y++) {
    const row = rows[y]
    for (let x = 0; x < FW; x++) {
      const ch = row[x]
      if (ch === '.' || ch === ' ') continue
      const col = palette[ch]
      if (!col) continue
      g.fillStyle = col
      g.fillRect(x, y, 1, 1)
    }
  }
  return cv
}

/** Cached 20 x 30 sprite canvas for one sheet state at frame time `t` (60 Hz). */
function sheetFrame(sheetKey, state, t) {
  const sheet = HERO_SHEETS[sheetKey] || HERO_SHEETS.kai
  const st = sheet.states[state] ? state : 'idle'
  const def = sheet.states[st]
  const idx = Math.floor((Math.max(0, t) / 60) * (def.fps || 4)) % def.frames.length
  const pal = def.palette || sheet.palette
  const key = sheetKey + ':' + st + ':' + idx
  let cv = cache.get(key)
  if (!cv) {
    cv = compile(def.frames[idx], pal)
    cache.set(key, cv)
  }
  return cv
}

/** Cached 20 x 30 sprite canvas for one hero state at frame time `t` (60 Hz). */
export function heroFrame(sprite, state, t = 0) {
  return sheetFrame(sprite === 'mira' ? 'mira' : 'kai', state, t)
}

/** Cached 20 x 30 sprite canvas for NPC / ECHO kinds (DEMO models). */
export function npcFrame(kind, state = 'idle', t = 0) {
  return sheetFrame(HERO_SHEETS[kind] ? kind : 'echo', state, t)
}

export const HERO_FRAME_W = FW
export const HERO_FRAME_H = FH
