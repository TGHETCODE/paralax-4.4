/* ==========================================================================
   PARALLAX v4.4 // portraits.js
   16 x 16 pixel speaker portraits ported from PARALLAX DEMO
   (ui/portraits.js): ECHO headset, NOVA long hair, Alden visor, Subject 07
   visor, Observer mask, Unknown, plus the digital system / terminal face.
   Drawn 2x into a 32 x 32 dialogue canvas.
   ========================================================================== */

const P = {
  ink: '#0b0c1a',
  navy: '#111a35',
  teal0: '#082a35',
  teal1: '#0f4e58',
  teal2: '#197a7c',
  cyan: '#2fd6c5',
  cyanLight: '#8ffff0',
  ice: '#c8f6ff',
  gold: '#ffd166',
  orange: '#ff9b42',
  redDark: '#7a2038',
  white: '#f4f7ff',
  gray1: '#8a94b8',
  gray2: '#4a5278',
  skin: '#f0b38a',
  skinDark: '#b56d62',
  brown: '#5a3a4a',
  black: '#070711',
  purple1: '#3b1f6b',
  purple2: '#5b2a91',
  violet: '#8b4bd6',
  pink: '#ff5ca8',
  magenta: '#c5358f',
  rose: '#ff9bd2'
}

const TOP = [
  '................',
  '.....HHHHHH.....',
  '....HHHHHHHH....',
  '...HHHHHHHHHH...',
  '...HHSSSSSSHH...',
  '...HSSSSSSSSH...',
  '...HSSSSSSSSH...',
  '...HSESSSSESH...',
  '...HSSSSSSSSH...',
  '...HsSSSSSSsH...',
  '....SSSSSSSS....',
  '.....SSSSSS.....',
  '....CCCCCCCC....',
  '...CCCCCCCCCC...',
  '..CCCCCCCCCCCC..',
  '..CDCCCCCCCCDC..'
]

function rows(mod = {}) {
  const copy = TOP.slice()
  for (const [i, v] of Object.entries(mod)) copy[Number(i)] = v
  return copy
}

function longHair(base) {
  const copy = base.slice()
  for (let r = 4; r <= 14; r++) {
    const a = copy[r].split('')
    a[1] = 'H'
    a[14] = 'H'
    if (r >= 8) {
      a[2] = 'H'
      a[13] = 'H'
    }
    copy[r] = a.join('')
  }
  return copy
}

function headset(base) {
  const copy = base.slice()
  copy[2] = '..H..HHHHHH..H..'
  copy[3] = '..H.HHHHHHHH.H..'
  copy[4] = '..H.HSSSSSSH.H..'
  copy[8] = '...HSSSSSSSSH...'
  copy[9] = '...HSSSSSSSSH...'
  return copy
}

const PALETTES = {
  echo: { H: P.teal1, S: P.cyanLight, E: P.white, s: P.teal2, C: P.cyan, D: P.teal2 },
  nova: { H: P.pink, S: P.skin, E: P.ink, s: P.skinDark, C: P.violet, D: P.purple2 },
  alden: { H: P.gray1, S: P.skin, E: P.ink, s: P.skinDark, C: P.white, D: P.gray2, G: P.gold },
  subject07: { H: P.brown, S: P.skin, E: P.ink, s: P.skinDark, C: P.orange, D: P.redDark, A: P.ink },
  observer: { H: P.black, S: P.white, E: P.ink, s: P.gray2, C: P.ink, D: P.black },
  unknown: { H: P.purple1, S: P.rose, E: P.white, s: P.magenta, C: P.violet, D: P.purple2 },
  system: { H: P.gray2, S: P.gray1, E: P.white, s: P.gray2, C: P.gray2, D: P.navy },
  terminal: { H: P.gray2, S: P.gray1, E: P.white, s: P.gray2, C: P.gray2, D: P.navy }
}

function patternFor(key) {
  if (key === 'echo') return rows(headset(TOP))
  if (key === 'nova') return longHair(TOP)
  if (key === 'alden') {
    const r = TOP.slice()
    r[7] = '...HGEGGGGEGH...'
    r[8] = '...HSSSSSSSSH...'
    return r
  }
  if (key === 'subject07') {
    const r = TOP.slice()
    r[6] = '...HAAAAAAAAH...'
    r[7] = '...HAAESSEAAH...'
    return r
  }
  if (key === 'observer') {
    return rows({
      1: '......HHHH......',
      2: '.....HHHHHH.....',
      3: '....HHHHHHHH....',
      4: '...HHHSSSSHHH...',
      7: '...HSEESSEESH...',
      12: '...CCCCCCCCCC...',
      14: '.CCCCCCCCCCCCCC.',
      15: '.CCCCCCCCCCCCCC.'
    })
  }
  return TOP
}

function digitalFace(bg = P.navy, frame = P.cyan) {
  const b = Array.from({ length: 16 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return 'F'
      if (y >= 4 && y <= 11 && x >= 3 && x <= 12) {
        if (y === 5 && x === 5) return 'E'
        if (y === 5 && x === 10) return 'E'
        if (y === 8 && x >= 5 && x <= 10) return 'E'
        return 'S'
      }
      return '.'
    }).join('')
  )
  return { rows: b, palette: { F: frame, S: bg, E: P.ice } }
}

function paint(g, pattern, palette) {
  for (let y = 0; y < 16; y++) {
    const row = pattern[y]
    for (let x = 0; x < 16; x++) {
      const ch = row[x]
      if (ch === '.' || ch === ' ') continue
      const col = palette[ch]
      if (!col) continue
      g.fillStyle = col
      g.fillRect(x * 2, y * 2, 2, 2)
    }
  }
}

export function drawPortrait(canvas, speakerKey = 'system', accent = '#2fd6c5') {
  if (!canvas) return
  const key = PALETTES[speakerKey] ? speakerKey : speakerKey === 'terminal' ? 'terminal' : 'system'
  canvas.width = 32
  canvas.height = 32
  const g = canvas.getContext('2d')
  g.imageSmoothingEnabled = false
  g.fillStyle = P.ink
  g.fillRect(0, 0, 32, 32)

  let pattern = patternFor(key)
  let palette = PALETTES[key]

  if (key === 'system' || key === 'terminal') {
    const face = digitalFace(key === 'system' ? P.teal0 : P.navy, accent)
    pattern = face.rows
    palette = face.palette
  }

  paint(g, pattern, palette)

  // thin pixel corners on the portrait tile
  g.fillStyle = accent
  g.fillRect(0, 0, 3, 1)
  g.fillRect(0, 0, 1, 3)
  g.fillRect(29, 0, 3, 1)
  g.fillRect(31, 0, 1, 3)
  g.fillRect(0, 31, 3, 1)
  g.fillRect(0, 29, 1, 3)
  g.fillRect(29, 31, 3, 1)
  g.fillRect(31, 29, 1, 3)
}
