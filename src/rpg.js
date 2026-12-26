/* ==========================================================================
   PARALLAX v4.1 // rpg.js
   RPG art layer: carved stone walls, flagstone floors, torches, banners,
   portcullis gates, arch doors, rune seals. All art is procedural (no assets)
   and deterministic, so the same world always looks the same.
   ========================================================================== */

const TAU = Math.PI * 2

export const TORCHES = [130, 315, 585, 770]
export const TORCH_Y = 46

export const PAL = {
  0: {
    mortar: '#0a161d',
    stoneA: '#3a6374',
    stoneB: '#2b4c5b',
    stoneC: '#315868',
    hi: '#8dc2d2',
    lo: '#11222b',
    floorA: '#243c47',
    floorB: '#1d323c',
    floorC: '#29444f',
    frame: '#0b161d',
    trim: '#c9a35a',
    trimHi: '#f0d38d',
    glow: '#40e0d0',
    moss: 'rgba(84,150,104,0.55)',
    carpet: '#5a1c27',
    carpetHi: '#8a3440',
    torch: '255,176,84',
    sky: '#070f14'
  },
  1: {
    mortar: '#140b20',
    stoneA: '#5a3680',
    stoneB: '#472b66',
    stoneC: '#523074',
    hi: '#b48be2',
    lo: '#1d1130',
    floorA: '#33204a',
    floorB: '#2a1a3e',
    floorC: '#3a2454',
    frame: '#150c22',
    trim: '#b98a4a',
    trimHi: '#e8c07d',
    glow: '#d78aff',
    moss: 'rgba(170,104,220,0.5)',
    carpet: '#3d1a4c',
    carpetHi: '#6e3290',
    torch: '214,150,255',
    sky: '#0b0616'
  }
}

function hash(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k)
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k)
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k)
  return `rgb(${r},${g},${bl})`
}

/* -------------------------------------------------------------------------- */
/*  Stone brick wall (used for static walls, vault solids and rift solids)     */
/* -------------------------------------------------------------------------- */

export function brickWall(c, x, y, w, h, wi, opts = {}) {
  if (w <= 0 || h <= 0) return
  const p = PAL[wi === 1 ? 1 : 0]
  const detail = opts.detail !== false
  const bw = opts.brickW || 22
  const bh = opts.brickH || 11
  const seed = opts.seed || 7

  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()

  // mortar bed
  c.fillStyle = p.mortar
  c.fillRect(x, y, w, h)

  let row = 0
  for (let by = y; by < y + h; by += bh, row++) {
    const off = row % 2 ? bw / 2 : 0
    for (let bx = x - off; bx < x + w; bx += bw) {
      const k = hash(Math.round(bx), Math.round(by), seed)
      const k2 = hash(Math.round(bx), Math.round(by), seed + 17)
      const x0 = Math.max(bx, x) + 1
      const x1 = Math.min(bx + bw, x + w) - 1
      if (x1 - x0 < 2) continue
      const y0 = Math.max(by, y) + 1
      const y1 = Math.min(by + bh, y + h) - 1
      if (y1 - y0 < 2) continue

      c.fillStyle = mix(p.stoneB, p.stoneA, k)
      c.fillRect(x0, y0, x1 - x0, y1 - y0)
      // top highlight / bottom shadow of the brick
      c.fillStyle = 'rgba(255,255,255,0.12)'
      c.fillRect(x0, y0, x1 - x0, 1)
      c.fillStyle = 'rgba(0,0,0,0.28)'
      c.fillRect(x0, y1 - 1, x1 - x0, 1)
      c.fillStyle = 'rgba(0,0,0,0.18)'
      c.fillRect(x1 - 1, y0, 1, y1 - y0)

      if (detail) {
        // cracks
        if (k2 > 0.86 && bw >= 18) {
          c.strokeStyle = 'rgba(0,0,0,0.45)'
          c.lineWidth = 1
          c.beginPath()
          c.moveTo(x0 + 3, y0 + 2)
          c.lineTo(x0 + (x1 - x0) * 0.45, y0 + (y1 - y0) * 0.6)
          c.lineTo(x0 + (x1 - x0) * 0.7, y1 - 2)
          c.stroke()
        }
        // moss / lichen in the joints
        if (k2 < 0.1 && bw >= 18) {
          c.fillStyle = p.moss
          c.fillRect(x0, y0, 3 + k * 5, 2)
          c.fillRect(x0, y0, 2, 3 + k * 3)
        }
        // faint rune brick
        if (k > 0.94 && bw >= 18 && bh >= 10) {
          c.fillStyle = p.glow
          c.globalAlpha = 0.35
          const cx = (x0 + x1) / 2
          const cy = (y0 + y1) / 2
          c.fillRect(cx - 1, cy - 2.5, 2, 5)
          c.fillRect(cx - 2.5, cy - 1, 5, 2)
          c.globalAlpha = 1
        }
      }
    }
  }

  // light from the top / shade at the bottom
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(255,255,255,0.16)')
  g.addColorStop(0.25, 'rgba(255,255,255,0)')
  g.addColorStop(0.75, 'rgba(0,0,0,0.05)')
  g.addColorStop(1, 'rgba(0,0,0,0.42)')
  c.fillStyle = g
  c.fillRect(x, y, w, h)

  // carved frame
  c.lineWidth = 3
  c.strokeStyle = p.frame
  c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3)
  c.lineWidth = 1
  c.strokeStyle = 'rgba(255,255,255,0.2)'
  c.beginPath()
  c.moveTo(x + 3, y + h - 3)
  c.lineTo(x + 3, y + 3)
  c.lineTo(x + w - 3, y + 3)
  c.stroke()

  // glowing seam
  c.strokeStyle = p.glow
  c.globalAlpha = opts.vault ? 0.85 : 0.5
  c.lineWidth = 1.5
  if (opts.vault) c.setLineDash([5, 4])
  c.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9)
  c.setLineDash([])
  c.globalAlpha = 1

  c.restore()
}

/* -------------------------------------------------------------------------- */
/*  Flagstone floor                                                           */
/* -------------------------------------------------------------------------- */

export function flagstones(c, x, y, w, h, wi, detail = true, tile = 40, seed = 3) {
  const p = PAL[wi === 1 ? 1 : 0]
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = p.mortar
  c.fillRect(x, y, w, h)

  let row = 0
  for (let ty = y; ty < y + h; ty += tile, row++) {
    const off = row % 2 ? tile / 2 : 0
    for (let tx = x - off; tx < x + w; tx += tile) {
      const k = hash(Math.round(tx), Math.round(ty), seed)
      const k2 = hash(Math.round(tx), Math.round(ty), seed + 29)
      const k3 = hash(Math.round(tx), Math.round(ty), seed + 53)
      const x0 = Math.max(tx, x) + 1
      const x1 = Math.min(tx + tile, x + w) - 1
      const y0 = Math.max(ty, y) + 1
      const y1 = Math.min(ty + tile, y + h) - 1
      if (x1 - x0 < 3 || y1 - y0 < 3) continue

      c.fillStyle = k > 0.66 ? mix(p.floorB, p.floorC, (k - 0.66) * 3) : mix(p.floorB, p.floorA, k * 1.5)
      c.fillRect(x0, y0, x1 - x0, y1 - y0)

      // bevel
      c.fillStyle = 'rgba(255,255,255,0.07)'
      c.fillRect(x0, y0, x1 - x0, 1)
      c.fillRect(x0, y0, 1, y1 - y0)
      c.fillStyle = 'rgba(0,0,0,0.26)'
      c.fillRect(x0, y1 - 1, x1 - x0, 1)
      c.fillRect(x1 - 1, y0, 1, y1 - y0)

      if (detail) {
        // chipped corner
        if (k2 > 0.9) {
          c.fillStyle = 'rgba(0,0,0,0.3)'
          c.fillRect(x1 - 6, y0, 5, 4)
        }
        // crack
        if (k2 < 0.12) {
          c.strokeStyle = 'rgba(0,0,0,0.35)'
          c.lineWidth = 1
          c.beginPath()
          c.moveTo(x0 + tile * 0.2, y0 + 3)
          c.lineTo(x0 + tile * 0.45, y0 + tile * 0.5)
          c.lineTo(x0 + tile * 0.35, y1 - 3)
          c.stroke()
        }
        // moss tuft in a corner joint
        if (k3 > 0.93) {
          c.fillStyle = p.moss
          c.fillRect(x0, y0, 4, 2)
          c.fillRect(x0, y0, 2, 4)
        }
        // rare engraved rune tile
        if (k3 < 0.035) {
          const cx = (x0 + x1) / 2
          const cy = (y0 + y1) / 2
          c.strokeStyle = p.glow
          c.globalAlpha = 0.3
          c.lineWidth = 1.5
          c.beginPath()
          c.moveTo(cx, cy - 7)
          c.lineTo(cx + 7, cy)
          c.lineTo(cx, cy + 7)
          c.lineTo(cx - 7, cy)
          c.closePath()
          c.stroke()
          c.globalAlpha = 1
        }
      }
    }
  }
  c.restore()
}

/* -------------------------------------------------------------------------- */
/*  Arcane seal (mosaic / rune circle)                                        */
/* -------------------------------------------------------------------------- */

export function runeCircle(ctx, x, y, r, glow, alpha = 0.25, frame = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = glow
  ctx.globalAlpha = alpha
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.74, 0, TAU)
  ctx.stroke()
  // inner eight-point star
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + frame * 0.002
    const px = Math.cos(a) * r * 0.74
    const py = Math.sin(a) * r * 0.74
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
  // rune ticks between the rings
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - frame * 0.001
    const r0 = r * 0.8
    const r1 = r * 0.93
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1)
    ctx.stroke()
    if (i % 2 === 0) {
      const px = Math.cos(a) * r * 0.86
      const py = Math.sin(a) * r * 0.86
      ctx.beginPath()
      ctx.arc(px, py, 2, 0, TAU)
      ctx.fillStyle = glow
      ctx.fill()
    }
  }
  ctx.restore()
}

/* -------------------------------------------------------------------------- */
/*  Torch                                                                     */
/* -------------------------------------------------------------------------- */

function torchBase(ctx, x, y, wi, detail) {
  const p = PAL[wi === 1 ? 1 : 0]
  // iron bracket
  ctx.fillStyle = '#1a1f26'
  ctx.fillRect(x - 3, y + 4, 6, 14)
  ctx.fillStyle = '#3c4652'
  ctx.fillRect(x - 5, y + 2, 10, 4)
  ctx.fillStyle = p.trim
  ctx.fillRect(x - 9, y - 4, 18, 5)
  ctx.fillStyle = p.trimHi
  ctx.fillRect(x - 9, y - 4, 18, 1.5)
  if (detail) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.fillRect(x - 6, y + 1, 12, 2)
  }
}

const torchGlowCache = new Map()

function torchGlowSprite(rgb) {
  if (typeof document === 'undefined') return null
  let cv = torchGlowCache.get(rgb)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const g = cv.getContext('2d')
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64)
    gr.addColorStop(0, `rgba(${rgb},0.55)`)
    gr.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gr
    g.fillRect(0, 0, 128, 128)
    torchGlowCache.set(rgb, cv)
  }
  return cv
}

export function drawTorchFlame(ctx, x, y, wi, frame, detail = true) {
  const p = PAL[wi === 1 ? 1 : 0]
  const f = Math.sin(frame * 0.22 + x) * 0.5 + Math.sin(frame * 0.37 + x * 0.3) * 0.5
  const r = detail ? 1 : 0.8
  ctx.save()
  // Cached glow sprite: no gradient allocation on every torch, every frame.
  const spr = torchGlowSprite(p.torch)
  if (spr) {
    ctx.globalAlpha = 0.62
    ctx.drawImage(spr, x - 60 * r, y - 68 * r, 120 * r, 120 * r)
    ctx.globalAlpha = 1
  } else {
    const g = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 56 * r)
    g.addColorStop(0, `rgba(${p.torch},0.34)`)
    g.addColorStop(1, `rgba(${p.torch},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - 60 * r, y - 68 * r, 120 * r, 120 * r)
  }

  // outer flame
  ctx.fillStyle = wi === 1 ? '#b86bff' : '#ff9b3d'
  ctx.beginPath()
  ctx.moveTo(x - 6 * r, y - 2)
  ctx.quadraticCurveTo(x - 8 * r + f * 2, y - 14 * r, x + f * 2.5, y - 24 * r - Math.abs(f) * 3)
  ctx.quadraticCurveTo(x + 8 * r + f * 2, y - 14 * r, x + 6 * r, y - 2)
  ctx.closePath()
  ctx.fill()
  // inner flame
  ctx.fillStyle = wi === 1 ? '#f0dcff' : '#ffe27a'
  ctx.beginPath()
  ctx.moveTo(x - 3 * r, y - 2)
  ctx.quadraticCurveTo(x - 4 * r + f, y - 10 * r, x + f, y - 16 * r - Math.abs(f) * 2)
  ctx.quadraticCurveTo(x + 4 * r + f, y - 10 * r, x + 3 * r, y - 2)
  ctx.closePath()
  ctx.fill()
  // embers
  if (detail) {
    for (let i = 0; i < 2; i++) {
      const t = ((frame * 0.9 + i * 23 + x) % 30) / 30
      ctx.globalAlpha = 1 - t
      ctx.fillStyle = wi === 1 ? '#e3b5ff' : '#ffd36b'
      ctx.fillRect(x - 5 + i * 9 + Math.sin(t * 6 + i) * 4, y - 18 - t * 20, 2, 2)
    }
  }
  ctx.restore()
}

/* -------------------------------------------------------------------------- */
/*  Full combat-arena backdrop (900 x 560)                                    */
/* -------------------------------------------------------------------------- */

export function drawArenaBackdrop(c, w, wi, detail = true) {
  const p = PAL[wi === 1 ? 1 : 0]
  const world = wi === 1 ? 1 : 0

  c.fillStyle = p.sky
  c.fillRect(0, 0, 900, 560)

  // outer masonry shell
  brickWall(c, 0, 0, 900, 560, world, { detail, seed: 91 + world, brickW: 26, brickH: 13 })

  // crenellated top wall band (0..30)
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.fillRect(0, 0, 900, 30)
  for (let x = 0; x < 900; x += 30) {
    c.fillStyle = mix(p.stoneB, p.stoneA, hash(x, 4, 3))
    c.fillRect(x + 2, 16, 26, 14)
    c.fillStyle = 'rgba(255,255,255,0.12)'
    c.fillRect(x + 2, 16, 26, 2)
    c.fillStyle = 'rgba(0,0,0,0.4)'
    c.fillRect(x + 2, 27, 26, 3)
  }

  // side columns in the 30px margins
  for (const cx of [14, 886]) {
    c.fillStyle = p.lo
    c.fillRect(cx - 12, 20, 24, 520)
    for (let y = 46; y < 530; y += 36) {
      c.fillStyle = mix(p.stoneB, p.stoneA, hash(cx, y, 5))
      c.fillRect(cx - 9, y, 18, 30)
      c.fillStyle = 'rgba(255,255,255,0.1)'
      c.fillRect(cx - 9, y, 3, 30)
      c.fillStyle = 'rgba(0,0,0,0.35)'
      c.fillRect(cx + 6, y, 3, 30)
    }
    // capitals
    c.fillStyle = p.trim
    c.fillRect(cx - 12, 26, 24, 8)
    c.fillRect(cx - 12, 526, 24, 8)
    c.fillStyle = p.trimHi
    c.fillRect(cx - 12, 26, 24, 2)
    c.fillRect(cx - 12, 526, 24, 2)
  }

  // flagstone floor
  flagstones(c, 30, 30, 840, 500, world, detail, 40, 3)

  // royal runner carpet
  c.save()
  c.beginPath()
  c.rect(30, 30, 840, 500)
  c.clip()
  const rY = 258
  const rH = 44
  const rg = c.createLinearGradient(0, rY, 0, rY + rH)
  rg.addColorStop(0, p.carpetHi)
  rg.addColorStop(0.18, p.carpet)
  rg.addColorStop(0.82, p.carpet)
  rg.addColorStop(1, '#2a0d13')
  c.fillStyle = rg
  c.fillRect(66, rY, 768, rH)
  c.fillStyle = p.trim
  c.fillRect(66, rY, 768, 3)
  c.fillRect(66, rY + rH - 3, 768, 3)
  c.fillStyle = 'rgba(0,0,0,0.25)'
  c.fillRect(66, rY + rH, 768, 4)
  if (detail) {
    c.fillStyle = p.trim
    c.globalAlpha = 0.55
    for (let x = 90; x < 828; x += 34) {
      c.beginPath()
      c.moveTo(x, rY + rH / 2 - 6)
      c.lineTo(x + 7, rY + rH / 2)
      c.lineTo(x, rY + rH / 2 + 6)
      c.lineTo(x - 7, rY + rH / 2)
      c.closePath()
      c.fill()
    }
    c.globalAlpha = 1
  }
  c.restore()

  // arcane seal in the middle of the hall
  if (detail) {
    runeCircle(c, 450, 280, 108, p.glow, 0.2, 0)
  }

  // Layered depth: tall lancet windows on the back wall and soft light
  // shafts slanting down to the floor. Baked once, so the cost stays zero.
  if (detail) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (const [wx, wh] of [[290, 62], [450, 78], [610, 62]]) {
      const wg = c.createLinearGradient(0, 34, 0, 34 + wh)
      wg.addColorStop(0, wi === 1 ? 'rgba(215,138,255,0.22)' : 'rgba(64,224,208,0.16)')
      wg.addColorStop(0.55, wi === 1 ? 'rgba(140,80,220,0.10)' : 'rgba(80,180,190,0.08)')
      wg.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = wg
      c.beginPath()
      c.moveTo(wx - 15, 34)
      c.lineTo(wx + 15, 34)
      c.lineTo(wx + 15, 34 + wh - 12)
      c.quadraticCurveTo(wx, 34 + wh + 4, wx - 15, 34 + wh - 12)
      c.closePath()
      c.fill()
      c.strokeStyle = p.glow
      c.globalAlpha = 0.22
      c.lineWidth = 1.4
      c.stroke()
      c.globalAlpha = 1
      // light shaft spreading toward the floor
      const sg = c.createLinearGradient(wx, 40, wx, 430)
      sg.addColorStop(0, wi === 1 ? 'rgba(190,120,255,0.13)' : 'rgba(100,220,230,0.11)')
      sg.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = sg
      c.beginPath()
      c.moveTo(wx - 14, 40)
      c.lineTo(wx + 14, 40)
      c.lineTo(wx + 72, 430)
      c.lineTo(wx - 72, 430)
      c.closePath()
      c.fill()
    }
    c.restore()
  }

  // wall torches (baked glow; flames are animated in draw)
  for (const tx of TORCHES) {
    torchBase(c, tx, TORCH_Y, world, detail)
  }

  // hanging banners on the top band
  if (detail) {
    for (const bx of [222, 450, 678]) {
      c.fillStyle = p.trim
      c.fillRect(bx - 16, 2, 32, 4)
      const bg = c.createLinearGradient(0, 6, 0, 64)
      bg.addColorStop(0, p.carpetHi)
      bg.addColorStop(1, p.carpet)
      c.fillStyle = bg
      c.beginPath()
      c.moveTo(bx - 13, 6)
      c.lineTo(bx + 13, 6)
      c.lineTo(bx + 13, 54)
      c.lineTo(bx, 64)
      c.lineTo(bx - 13, 54)
      c.closePath()
      c.fill()
      c.strokeStyle = p.trim
      c.lineWidth = 1.5
      c.stroke()
      // emblem
      c.fillStyle = p.trimHi
      c.globalAlpha = 0.85
      c.beginPath()
      c.moveTo(bx, 20)
      c.lineTo(bx + 6, 30)
      c.lineTo(bx, 44)
      c.lineTo(bx - 6, 30)
      c.closePath()
      c.fill()
      c.globalAlpha = 1
      c.fillStyle = p.carpet
      c.beginPath()
      c.moveTo(bx, 26)
      c.lineTo(bx + 3, 31)
      c.lineTo(bx, 39)
      c.lineTo(bx - 3, 31)
      c.closePath()
      c.fill()
    }
  }

  // carved arena frame: dark outer trim, gilded inner line, corner medallions
  c.lineWidth = 6
  c.strokeStyle = p.frame
  c.strokeRect(27, 27, 846, 506)
  c.lineWidth = 2
  c.strokeStyle = p.trim
  c.globalAlpha = 0.85
  c.strokeRect(31, 31, 838, 498)
  c.globalAlpha = 1
  c.lineWidth = 1
  c.strokeStyle = p.trimHi
  c.globalAlpha = 0.45
  c.strokeRect(34.5, 34.5, 831, 491)
  c.globalAlpha = 1

  for (const [mx, my] of [[30, 30], [870, 30], [30, 530], [870, 530]]) {
    c.fillStyle = p.frame
    c.fillRect(mx - 9, my - 9, 18, 18)
    c.fillStyle = p.trim
    c.fillRect(mx - 7, my - 7, 14, 14)
    c.fillStyle = p.frame
    c.fillRect(mx - 4, my - 4, 8, 8)
    c.fillStyle = p.glow
    c.globalAlpha = 0.8
    c.fillRect(mx - 2, my - 2, 4, 4)
    c.globalAlpha = 1
  }

  // Baked atmosphere: a faint vignette and corner shade that push the
  // arena back and make the animated lighting in front read with depth.
  const vg = c.createRadialGradient(450, 280, 210, 450, 280, 560)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(0.72, 'rgba(0,0,0,0.12)')
  vg.addColorStop(1, 'rgba(0,0,0,0.46)')
  c.fillStyle = vg
  c.fillRect(0, 0, 900, 560)
}

/* -------------------------------------------------------------------------- */
/*  Dynamic props (drawn every frame on the combat canvas)                    */
/* -------------------------------------------------------------------------- */

export function drawRedBlock(ctx, r, wi, frame) {
  const p = PAL[wi === 1 ? 1 : 0]
  const pulse = 0.55 + 0.35 * Math.sin(frame * 0.08 + r.x)
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fillRect(r.x + 5, r.y + 7, r.w, r.h)

  brickWall(ctx, r.x, r.y, r.w, r.h, wi, { brickW: 17, brickH: 9, seed: 41 + Math.round(r.x) })
  // crimson wash
  const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h)
  g.addColorStop(0, 'rgba(190,48,66,0.42)')
  g.addColorStop(1, 'rgba(90,18,30,0.55)')
  ctx.fillStyle = g
  ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
  // rune
  const cx = r.x + r.w / 2
  const cy = r.y + Math.min(r.h / 2, 34)
  ctx.strokeStyle = '#ff7a8c'
  ctx.globalAlpha = pulse
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx, cy - 9)
  ctx.lineTo(cx + 6, cy)
  ctx.lineTo(cx, cy + 9)
  ctx.lineTo(cx - 6, cy)
  ctx.closePath()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx, cy - 4)
  ctx.lineTo(cx, cy + 4)
  ctx.stroke()
  ctx.restore()
}

export function drawGateProp(ctx, g, label, wi, frame) {
  const p = PAL[wi === 1 ? 1 : 0]
  const pulse = 0.55 + 0.3 * Math.sin(frame * 0.09)
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fillRect(g.x + 4, g.y + 4, g.w, g.h)
  // dark shaft behind the bars
  ctx.fillStyle = '#070b10'
  ctx.fillRect(g.x, g.y, g.w, g.h)

  // vertical iron bars + cross braces
  ctx.fillStyle = '#3a4654'
  for (let x = g.x + 3; x < g.x + g.w - 1; x += 7) ctx.fillRect(x, g.y, 3, g.h)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  for (let x = g.x + 3; x < g.x + g.w - 1; x += 7) ctx.fillRect(x, g.y, 1, g.h)
  ctx.fillStyle = '#26303c'
  for (let y = g.y + 40; y < g.y + g.h; y += 84) ctx.fillRect(g.x, y, g.w, 6)

  // red locking seal
  const cx = g.x + g.w / 2
  const cy = 235
  ctx.fillStyle = '#7a2330'
  ctx.beginPath()
  ctx.arc(cx, cy, 19, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = p.trim
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, 19, 0, TAU)
  ctx.stroke()
  ctx.fillStyle = `rgba(255,82,104,${pulse + 0.2})`
  ctx.beginPath()
  ctx.moveTo(cx, cy - 10)
  ctx.lineTo(cx + 8, cy)
  ctx.lineTo(cx, cy + 10)
  ctx.lineTo(cx - 8, cy)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#2a0a10'
  ctx.fillRect(cx - 2, cy - 4, 4, 8)

  // label
  ctx.font = 'bold 10px ui-monospace, Consolas, monospace'
  ctx.textAlign = 'center'
  const tw = ctx.measureText(label || '').width + 14
  ctx.fillStyle = 'rgba(5,8,15,0.86)'
  ctx.fillRect(cx - tw / 2, cy + 26, tw, 17)
  ctx.strokeStyle = 'rgba(255,82,104,0.6)'
  ctx.lineWidth = 1
  ctx.strokeRect(cx - tw / 2, cy + 26, tw, 17)
  ctx.fillStyle = '#ffd7dc'
  ctx.fillText(label || '', cx, cy + 38)

  // stone jambs
  ctx.fillStyle = p.frame
  ctx.fillRect(g.x - 5, g.y, 5, g.h)
  ctx.fillRect(g.x + g.w, g.y, 5, g.h)
  ctx.fillStyle = p.trim
  ctx.globalAlpha = 0.7
  ctx.fillRect(g.x - 5, g.y, 5, 4)
  ctx.fillRect(g.x + g.w, g.y, 5, 4)
  ctx.restore()
  ctx.textAlign = 'left'
}

export function drawExitDoorProp(ctx, door, open, wi, frame) {
  const p = PAL[wi === 1 ? 1 : 0]
  const x = door.x
  const y = door.y
  const w = door.w
  const h = door.h
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(x + 5, y + 6, w, h)

  // stone arch surround
  ctx.fillStyle = p.frame
  ctx.beginPath()
  ctx.moveTo(x - 8, y + h)
  ctx.lineTo(x - 8, y + 14)
  ctx.quadraticCurveTo(x - 8, y - 12, x + w / 2, y - 12)
  ctx.quadraticCurveTo(x + w + 8, y - 12, x + w + 8, y + 14)
  ctx.lineTo(x + w + 8, y + h)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = p.trim
  ctx.lineWidth = 2
  ctx.stroke()
  // keystone
  ctx.fillStyle = p.trim
  ctx.fillRect(x + w / 2 - 5, y - 14, 10, 8)
  ctx.fillStyle = p.trimHi
  ctx.fillRect(x + w / 2 - 5, y - 14, 10, 2)

  // doorway
  ctx.beginPath()
  ctx.moveTo(x, y + h)
  ctx.lineTo(x, y + 14)
  ctx.quadraticCurveTo(x, y - 4, x + w / 2, y - 4)
  ctx.quadraticCurveTo(x + w, y - 4, x + w, y + 14)
  ctx.lineTo(x + w, y + h)
  ctx.closePath()
  if (open) {
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, '#b9ffd6')
    g.addColorStop(0.5, '#3fbf7a')
    g.addColorStop(1, '#145a38')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#54e38e'
    ctx.lineWidth = 2
    ctx.stroke()
    // inner steps
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    for (let i = 0; i < 3; i++) {
      const yy = y + h - 10 - ((i * 14 + frame * 0.5) % (h - 14))
      ctx.beginPath()
      ctx.moveTo(x + w / 2 - 8, yy)
      ctx.lineTo(x + w / 2, yy - 6)
      ctx.lineTo(x + w / 2 + 8, yy)
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = '#2b1c14'
    ctx.fill()
    // planks
    ctx.fillStyle = '#3d281c'
    for (let px = x + 4; px < x + w - 2; px += 8) ctx.fillRect(px, y + 2, 6, h - 4)
    ctx.fillStyle = 'rgba(0,0,0,0.3)'
    for (let px = x + 1; px < x + w; px += 8) ctx.fillRect(px, y + 2, 2, h - 4)
    // iron bands
    ctx.fillStyle = '#1a222b'
    ctx.fillRect(x, y + 18, w, 5)
    ctx.fillRect(x, y + h - 24, w, 5)
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    ctx.fillRect(x, y + 18, w, 1)
    ctx.fillRect(x, y + h - 24, w, 1)
    // lock
    ctx.fillStyle = '#e0a43c'
    ctx.fillRect(x + w / 2 - 5, y + h / 2 - 6, 10, 10)
    ctx.fillStyle = '#3a2a10'
    ctx.fillRect(x + w / 2 - 1.5, y + h / 2 - 2, 3, 5)
    ctx.strokeStyle = '#e0a43c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x + w / 2, y + h / 2 - 7, 4, Math.PI, 0)
    ctx.stroke()
    ctx.strokeStyle = '#ff5268'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // status plaque
  ctx.font = 'bold 10px ui-monospace, Consolas, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = open ? '#54e38e' : '#ff9db0'
  ctx.fillText(open ? 'OPEN' : 'LOCKED', x + w / 2, y - 22)
  ctx.restore()
  ctx.textAlign = 'left'
}

export function drawTerminalProp(ctx, t, color, read, locked, frame) {
  const p = PAL[gameWorldHint]
  ctx.save()
  ctx.translate(t.x, t.y)

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 20, 19, 5, 0, 0, TAU)
  ctx.fill()

  // stone pedestal
  ctx.fillStyle = p.frame
  ctx.beginPath()
  ctx.moveTo(-16, 20)
  ctx.lineTo(-11, 2)
  ctx.lineTo(11, 2)
  ctx.lineTo(16, 20)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#2f4756'
  ctx.beginPath()
  ctx.moveTo(-14, 18)
  ctx.lineTo(-10, 4)
  ctx.lineTo(10, 4)
  ctx.lineTo(14, 18)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = p.trim
  ctx.fillRect(-15, 17, 30, 4)
  ctx.fillStyle = p.trimHi
  ctx.fillRect(-15, 17, 30, 1.5)

  // slab / tablet
  ctx.fillStyle = '#0a1219'
  ctx.fillRect(-16, -22, 32, 26)
  ctx.fillStyle = '#17242f'
  ctx.fillRect(-14, -20, 28, 22)
  // carved header
  ctx.fillStyle = p.trim
  ctx.fillRect(-16, -24, 32, 4)

  // glowing rune screen
  ctx.fillStyle = color
  ctx.globalAlpha = read ? 0.5 : 1
  ctx.fillRect(-10, -17, 20, 12)
  ctx.globalAlpha = 1
  // screen lines
  ctx.fillStyle = 'rgba(4,10,16,0.75)'
  for (let i = 0; i < 3; i++) ctx.fillRect(-7, -15 + i * 3.5, 9 + ((i * 5 + 3) % 8), 1.2)
  ctx.fillStyle = 'rgba(255,255,255,0.4)'
  ctx.fillRect(-10, -17 + ((frame * 0.3) % 12), 20, 1)

  // key glyphs under the screen
  ctx.fillStyle = 'rgba(240,211,141,0.65)'
  for (let i = 0; i < 4; i++) ctx.fillRect(-9 + i * 5, -2, 3, 2)

  if (locked) {
    // chain + padlock
    ctx.strokeStyle = '#8b95a3'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-17, -6)
    ctx.lineTo(17, 4)
    ctx.stroke()
    ctx.fillStyle = '#e0a43c'
    ctx.fillRect(-5, -13, 10, 10)
    ctx.strokeStyle = '#e0a43c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -13, 4, Math.PI, 0)
    ctx.stroke()
    ctx.fillStyle = '#3a2a10'
    ctx.fillRect(-1.5, -9, 3, 4)
  }

  // small candlestick on the pedestal base
  ctx.fillStyle = p.trim
  ctx.fillRect(12, 10, 3, 6)
  ctx.fillStyle = '#ffd36b'
  ctx.fillRect(12.5, 7, 2, 3)

  ctx.restore()
  ctx.textAlign = 'left'
}

// Set by main.js before drawing terminals (0 or 1) so the prop uses the
// current world palette without threading a parameter everywhere.
let gameWorldHint = 0
export function setRpgWorld(wi) {
  gameWorldHint = wi === 1 ? 1 : 0
}

export function drawSwitchProp(ctx, sw, on, wi, frame) {
  const p = PAL[wi === 1 ? 1 : 0]
  const pulse = on ? 0 : 0.5 + 0.5 * Math.sin(frame * 0.12)
  ctx.save()
  ctx.translate(sw.x, sw.y)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 18, 16, 4.5, 0, 0, TAU)
  ctx.fill()

  // stone base
  ctx.fillStyle = p.lo
  ctx.fillRect(-15, 4, 30, 15)
  ctx.fillStyle = p.stoneB
  ctx.fillRect(-13, 6, 26, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(-13, 6, 26, 2)
  ctx.fillStyle = p.trim
  ctx.fillRect(-15, 4, 30, 3)
  ctx.fillRect(-15, 17, 30, 2)

  // lever
  ctx.save()
  ctx.translate(0, 6)
  ctx.rotate(on ? 0.55 : -0.55)
  ctx.fillStyle = '#1c232c'
  ctx.fillRect(-3, -26, 6, 26)
  ctx.fillStyle = '#8b95a3'
  ctx.fillRect(-2, -26, 2, 26)
  ctx.restore()
  // knob
  ctx.save()
  ctx.translate(0, 6)
  ctx.rotate(on ? 0.55 : -0.55)
  ctx.fillStyle = on ? '#54e38e' : '#ffe66d'
  ctx.beginPath()
  ctx.arc(0, -28, 6, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.beginPath()
  ctx.arc(-2, -30, 2, 0, TAU)
  ctx.fill()
  ctx.restore()

  ctx.restore()
}

/* -------------------------------------------------------------------------- */
/*  Rift room props (420 x 520 local space)                                   */
/* -------------------------------------------------------------------------- */

/** One carved stone platform / wall for a Rift room. */
export function riftStoneBlock(ctx, s, wi, glow, label, detail = true) {
  const p = PAL[wi === 1 ? 1 : 0]
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.fillRect(s.x + 4, s.y + 6, s.w, s.h)
  brickWall(ctx, s.x, s.y, s.w, s.h, wi, {
    brickW: s.w >= 40 ? 20 : 14,
    brickH: 10,
    detail,
    seed: 13 + Math.round(s.x + s.y)
  })
  // glowing capstone
  ctx.fillStyle = glow
  ctx.globalAlpha = 0.85
  ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, 3)
  ctx.globalAlpha = 1
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(s.x + 3, s.y + s.h - 5, s.w - 6, 3)
  if (label) {
    ctx.font = 'bold 8px ui-monospace, Consolas, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const tw = ctx.measureText(label).width + 10
    const lx = Math.max(tw / 2 + 6, Math.min(414 - tw / 2, s.x + s.w / 2))
    let ly = s.y + s.h + 10
    if (ly > 520 - 24) ly = s.y - 10
    ctx.fillStyle = 'rgba(5,8,15,0.84)'
    ctx.fillRect(lx - tw / 2, ly - 7, tw, 14)
    ctx.strokeStyle = 'rgba(201,163,90,0.5)'
    ctx.lineWidth = 1
    ctx.strokeRect(lx - tw / 2 + 0.5, ly - 6.5, tw - 1, 13)
    ctx.fillStyle = 'rgba(240,248,255,0.94)'
    ctx.fillText(label, lx, ly + 0.5)
  }
  ctx.restore()
}
