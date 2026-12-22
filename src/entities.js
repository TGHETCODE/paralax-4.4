/* ==========================================================================
   PARALLAX // systems/sprites.js
   Procedural drawing for characters, enemies, bosses, projectiles and
   puzzle props. Nothing here changes game state.
   ========================================================================== */

import { heroFrame, HERO_FRAME_W, HERO_FRAME_H } from './heroSprites.js'

const TAU = Math.PI * 2

export const HERO = {
  kai: {
    name: 'KAI',
    coat: '#7545aa', coatHi: '#a77be0', coatDark: '#29233f',
    trim: '#40e0d0', hair: '#211c35', skin: '#e5b69c',
    pants: '#25283d', boots: '#111321', accent: '#ffe66d'
  },
  mira: {
    name: 'MIRA',
    coat: '#c2456f', coatHi: '#ff8fb0', coatDark: '#3a1626',
    trim: '#ffd36b', hair: '#3a2430', skin: '#f0c3a8',
    pants: '#2b2236', boots: '#150f1c', accent: '#7fe7ff'
  }
}

function poly(ctx, pts, fill, stroke, lw = 1.5) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
}

/* ---------- Heroes ------------------------------------------------------ */

const HERO_SCALE = 2
const HERO_SCR = HERO_FRAME_W * HERO_SCALE
const HERO_SH = HERO_FRAME_H * HERO_SCALE

export function drawHero(ctx, p, t, glow) {
  ctx.save()

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y + 14, 15, 5, 0, 0, TAU)
  ctx.fill()

  if (p.downed) {
    ctx.save()
    ctx.globalAlpha = 0.72
    ctx.translate(p.x, p.y + 24)
    ctx.rotate(-(Math.PI / 2) * p.facing)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(heroFrame(p.sprite, 'hurt', 0), -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)
    ctx.restore()

    ctx.save()
    const k = 0.5 + 0.5 * Math.sin(t * 0.2)
    ctx.strokeStyle = `rgba(255,82,104,${0.35 + k * 0.4})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(p.x, p.y + 8, 20 + k * 4, 0, TAU)
    ctx.stroke()
    ctx.restore()
    return
  }

  let state = 'idle'
  if (p.dashT > 0) state = 'shift'
  else if (p.hurtT > 0) state = 'hurt'
  else if (p.atkT > 0 || p.shotT > 0) state = 'interact'
  else if (p.moving) state = 'run'

  if (p.inv > 0 && (p.inv >> 2) % 2 === 0 && !p.dashT) ctx.globalAlpha = 0.45
  if (p.dashT > 0) ctx.globalAlpha = 0.75

  const spr = heroFrame(p.sprite, state, t)
  ctx.translate(p.x, p.y + 14)
  ctx.scale(p.facing, 1)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)

  // Weapon feedback (pixel-sized, matches the sprite grid)
  if (p.sprite === 'kai' && p.atkT > 0) {
    const k = Math.min(1, p.atkT / 8)
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = glow
    ctx.shadowBlur = 12
    ctx.fillRect(11, -34, 16 + k * 10, 3)
    ctx.fillRect(25 + k * 10, -40, 3, 12)
    ctx.shadowBlur = 0
  } else if (p.sprite === 'mira' && p.shotT > 0) {
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = '#ff8fb0'
    ctx.shadowBlur = 12
    ctx.fillRect(19, -32, 6, 6)
    ctx.shadowBlur = 0
  }

  ctx.restore()
}

// Revive ring drawn above a downed hero
export function drawReviveRing(ctx, p, progress, t) {
  ctx.save()
  ctx.translate(p.x, p.y - 30)
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, TAU)
  ctx.stroke()
  if (progress > 0) {
    ctx.strokeStyle = '#54e38e'
    ctx.shadowColor = '#54e38e'
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + TAU * progress)
    ctx.stroke()
  }
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 10px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('+', 0, 4)
  ctx.restore()
}

/* ---------- Enemies ----------------------------------------------------- */

export function drawGhost(ctx, e, t) {
  const a = 0.1 + 0.05 * Math.sin(t * 0.1 + e.x)
  ctx.save()
  ctx.globalAlpha = a
  ctx.strokeStyle = e.boss ? '#ffffff' : '#ffb3c0'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r + 3, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

function hpBar(ctx, e) {
  if (e.boss || e.hp >= e.maxHp || e.downed) return
  const w = 28
  ctx.fillStyle = 'rgba(5,8,15,0.8)'
  ctx.fillRect(e.x - w / 2, e.y - e.r - 14, w, 4)
  ctx.fillStyle = '#ff5268'
  ctx.fillRect(e.x - w / 2 + 1, e.y - e.r - 13, (w - 2) * Math.max(0, e.hp / e.maxHp), 2)
}

function windGlow(ctx, e, color) {
  if (!(e.wind > 0)) return
  const k = 0.5 + 0.5 * Math.sin(e.wind * 0.9)
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.5 + k * 0.5
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, e.r + 5 + k * 3, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha = 1
}

function drawShard(ctx, e, t) {
  const f = e.hitT > 0
  const body = f ? '#ffffff' : '#c93a58'
  const hi = f ? '#ffffff' : '#ff7a90'
  const jit = e.downed ? 0 : Math.sin(t * 0.6 + e.x) * 1.4
  const bob = Math.sin(t * 0.18 + e.y) * 1.5

  ctx.save()
  ctx.translate(e.x, e.y + bob)
  ctx.scale(e.face, 1)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 16 - bob, 13, 4, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.25)
    ctx.translate(0, 6)
    ctx.scale(1, 0.72)
  }

  // RGB-split echoes
  if (!f) {
    ctx.globalAlpha *= 0.4
    poly(ctx, [[-9 + jit, -14], [9 + jit, -14], [12 + jit, 10], [-12 + jit, 10]], '#40e0d0')
    poly(ctx, [[-9 - jit, -14], [9 - jit, -14], [12 - jit, 10], [-12 - jit, 10]], '#d78aff')
    ctx.globalAlpha = e.downed ? 0.5 + 0.35 * Math.sin(t * 0.25) : 1
  }

  poly(ctx, [[-9, -14], [9, -14], [13, 8], [6, 15], [-6, 15], [-13, 8]], body, '#ff9aa9', 1.2)
  poly(ctx, [[-9, -14], [-2, -14], [-5, 6], [-11, 6]], hi)
  poly(ctx, [[-6, -26], [6, -26], [9, -14], [-9, -14]], hi, '#ffd0d8', 1)

  ctx.fillStyle = '#17060a'
  ctx.fillRect(-5, -22, 3, 3)
  ctx.fillRect(2, -22, 3, 3)

  // Arms: raised when winding up
  const up = e.wind > 0 ? -12 : 0
  ctx.fillStyle = body
  ctx.fillRect(-16, -8 + up, 5, 14)
  ctx.fillRect(11, -8 + up, 5 + (e.state === 'lunge' ? 8 : 0), 14)

  windGlow(ctx, e, '#ffd36b')
  ctx.restore()
  hpBar(ctx, e)
}

function drawPhantom(ctx, e, t) {
  const f = e.hitT > 0
  const flick = e.wind > 0 ? (Math.floor(t / 2) % 2 === 0 ? 0.2 : 0.9) : 0.62 + 0.15 * Math.sin(t * 0.2)

  ctx.save()
  ctx.translate(e.x, e.y + Math.sin(t * 0.14 + e.x) * 3)
  ctx.scale(e.face, 1)
  ctx.globalAlpha = e.downed ? 0.35 + 0.2 * Math.sin(t * 0.3) : flick

  const body = f ? '#ffffff' : '#d9c4ff'
  ctx.shadowColor = '#d78aff'
  ctx.shadowBlur = 16
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.moveTo(-12, -4)
  ctx.quadraticCurveTo(-12, -22, 0, -22)
  ctx.quadraticCurveTo(12, -22, 12, -4)
  for (let i = 0; i < 4; i++) {
    const x = 12 - i * 8
    ctx.lineTo(x - 4, 16 + Math.sin(t * 0.25 + i) * 3)
    ctx.lineTo(x - 8, 6)
  }
  ctx.closePath()
  ctx.fill()
  ctx.shadowBlur = 0

  ctx.fillStyle = '#2a0f3d'
  ctx.fillRect(-6, -14, 4, 5)
  ctx.fillRect(2, -14, 4, 5)
  ctx.fillRect(-2, -6, 4, 2)

  windGlow(ctx, e, '#ff8fe9')
  ctx.restore()
  hpBar(ctx, e)
}

function drawTurret(ctx, e, t) {
  const f = e.hitT > 0
  const charging = e.wind > 0
  const glow = charging ? '#ff5268' : '#e0a43c'

  ctx.save()
  ctx.translate(e.x, e.y)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 14, 16, 5, 0, 0, TAU)
  ctx.fill()

  const pts = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    pts.push([Math.cos(a) * 16, Math.sin(a) * 16])
  }
  poly(ctx, pts, f ? '#ffffff' : '#1d2d40', glow, 2)

  ctx.save()
  ctx.rotate(e.aimA || 0)
  ctx.fillStyle = f ? '#ffffff' : '#33506b'
  ctx.fillRect(0, -4, 22, 8)
  ctx.fillStyle = glow
  ctx.shadowColor = glow
  ctx.shadowBlur = charging ? 14 : 5
  ctx.fillRect(18, -3, 6, 6)
  ctx.restore()

  ctx.fillStyle = glow
  ctx.shadowColor = glow
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(0, 0, 5 + (charging ? 2 : 0) * Math.sin(t * 0.8), 0, TAU)
  ctx.fill()
  ctx.restore()
  hpBar(ctx, e)
}

function drawSentinel(ctx, e, t) {
  const f = e.hitT > 0
  const stun = e.state === 'stun'
  const rage = e.phase >= 2

  ctx.save()
  ctx.translate(e.x, e.y)

  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath()
  ctx.ellipse(0, 30, 34, 9, 0, 0, TAU)
  ctx.fill()

  // Spinning blade ring
  ctx.save()
  ctx.rotate(t * (rage ? 0.09 : 0.04))
  ctx.strokeStyle = f ? '#ffffff' : (rage ? '#ff8a5c' : '#e0a43c')
  ctx.lineWidth = 3
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.beginPath()
    ctx.moveTo(34, -5)
    ctx.lineTo(46, 0)
    ctx.lineTo(34, 5)
    ctx.stroke()
  }
  ctx.restore()

  const hex = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    hex.push([Math.cos(a) * 30, Math.sin(a) * 30])
  }
  poly(ctx, hex, f ? '#ffffff' : '#1d2d40', rage ? '#ff8a5c' : '#e0a43c', 3)

  const hex2 = hex.map(([x, y]) => [x * 0.62, y * 0.62])
  poly(ctx, hex2, f ? '#ffffff' : '#2c4560', null)

  const eye = stun ? '#6d7686' : e.wind > 0 ? '#ff5268' : '#ffe66d'
  ctx.fillStyle = eye
  ctx.shadowColor = eye
  ctx.shadowBlur = 18
  ctx.beginPath()
  ctx.arc(0, 0, 9 + Math.sin(t * 0.2) * 1.2, 0, TAU)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#05080f'
  ctx.fillRect(-2, -8, 4, 16)

  if (stun) {
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const a = t * 0.15 + (i * TAU) / 3
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 24, -38 + Math.sin(a) * 5, 3, 0, TAU)
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawWarden(ctx, e, t) {
  const f = e.hitT > 0
  const hover = Math.sin(t * 0.07) * 5
  const rage = e.phase >= 3
  const main = rage ? '#ff5268' : '#f2f7ff'

  ctx.save()
  ctx.translate(e.x, e.y + hover)

  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.beginPath()
  ctx.ellipse(0, 40 - hover, 30, 8, 0, 0, TAU)
  ctx.fill()

  // Halo rings
  ctx.save()
  ctx.strokeStyle = main
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 2
  ctx.translate(0, -36)
  ctx.scale(1, 0.35)
  ctx.rotate(t * 0.03)
  ctx.beginPath()
  ctx.arc(0, 0, 26, 0, TAU)
  ctx.stroke()
  ctx.rotate(-t * 0.06)
  ctx.beginPath()
  ctx.arc(0, 0, 36, 0, TAU * 0.8)
  ctx.stroke()
  ctx.restore()

  // Robe
  ctx.shadowColor = main
  ctx.shadowBlur = 14
  poly(ctx, [[-14, -26], [14, -26], [30, 38], [14, 30], [0, 42], [-14, 30], [-30, 38]], f ? '#ffffff' : '#0b0e18', main, 2)
  ctx.shadowBlur = 0

  poly(ctx, [[-8, -24], [8, -24], [11, -6], [0, 2], [-11, -6]], f ? '#ffffff' : '#171c2e')

  // Face plate
  ctx.fillStyle = f ? '#ffffff' : '#e8eef9'
  ctx.fillRect(-8, -34, 16, 13)
  ctx.fillStyle = '#05070c'
  ctx.fillRect(-5, -30, 3, 4)
  ctx.fillRect(2, -30, 3, 4)
  if (e.wind > 0) {
    ctx.fillStyle = '#ff5268'
    ctx.shadowColor = '#ff5268'
    ctx.shadowBlur = 10
    ctx.fillRect(-5, -30, 3, 4)
    ctx.fillRect(2, -30, 3, 4)
    ctx.shadowBlur = 0
  }

  // Floating blades
  for (let i = 0; i < 3; i++) {
    const a = t * 0.05 + (i * TAU) / 3
    const bx = Math.cos(a) * 44
    const by = Math.sin(a) * 12 + 4
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    poly(ctx, [[0, -9], [3, 0], [0, 9], [-3, 0]], main)
    ctx.restore()
  }

  ctx.restore()
}

export function drawEnemy(ctx, e, t) {
  if (e.type === 'shard') drawShard(ctx, e, t)
  else if (e.type === 'phantom') drawPhantom(ctx, e, t)
  else if (e.type === 'turret') drawTurret(ctx, e, t)
  else if (e.type === 'sentinel') drawSentinel(ctx, e, t)
  else if (e.type === 'warden') drawWarden(ctx, e, t)
}

/* Telegraphs drawn under entities so the player can read attacks */
export function drawTelegraphs(ctx, enemies, t) {
  ctx.save()
  for (const e of enemies) {
    if (e.dead || !e.tel) continue
    const k = 0.35 + 0.25 * Math.sin(t * 0.5)

    if (e.tel.kind === 'line') {
      ctx.save()
      ctx.translate(e.x, e.y)
      ctx.rotate(e.tel.ang)
      ctx.fillStyle = `rgba(255,82,104,${k})`
      ctx.fillRect(0, -e.tel.w / 2, e.tel.len, e.tel.w)
      ctx.restore()
    } else if (e.tel.kind === 'circle') {
      const prog = 1 - e.tel.t / e.tel.max
      ctx.fillStyle = `rgba(255,82,104,${0.1 + prog * 0.2})`
      ctx.beginPath()
      ctx.arc(e.tel.x, e.tel.y, e.tel.r, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = `rgba(255,120,135,${0.5 + k})`
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(e.tel.x, e.tel.y, e.tel.r * prog, 0, TAU)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/* ---------- Projectiles, pickups, slashes ------------------------------- */

export function drawBullet(ctx, b, t) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const color = b.color
  ctx.shadowColor = color
  ctx.shadowBlur = 12
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(b.x, b.y, Math.max(1.5, b.r * 0.45), 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawOrb(ctx, o, t) {
  const k = 1 + Math.sin(t * 0.2 + o.x) * 0.15
  const fade = o.life < 120 && Math.floor(t / 5) % 2 === 0 ? 0.35 : 1
  ctx.save()
  ctx.globalAlpha = fade
  ctx.translate(o.x, o.y + Math.sin(t * 0.1 + o.y) * 2)
  ctx.scale(k, k)
  ctx.shadowColor = '#54e38e'
  ctx.shadowBlur = 14
  ctx.fillStyle = '#54e38e'
  ctx.fillRect(-2.5, -7, 5, 14)
  ctx.fillRect(-7, -2.5, 14, 5)
  ctx.restore()
}

export function drawSlashes(ctx, slashes) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const s of slashes) {
    const k = s.t / s.life
    const a0 = s.ang - s.span / 2
    const a1 = s.ang + s.span / 2
    const sweep = a0 + (a1 - a0) * Math.min(1, k * 1.6)

    ctx.globalAlpha = (1 - k) * 0.95
    ctx.strokeStyle = s.color
    ctx.shadowColor = s.color
    ctx.shadowBlur = 16
    ctx.lineWidth = 7 * (1 - k * 0.6)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.r, a0, sweep)
    ctx.stroke()

    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(s.x, s.y, s.r - 1, a0 + (sweep - a0) * 0.3, sweep)
    ctx.stroke()
  }
  ctx.restore()
}

/* ---------- Puzzle props ------------------------------------------------ */

export function drawCrate(ctx, c, glow) {
  const h = c.s / 2
  ctx.save()
  ctx.translate(c.x, c.y)
  ctx.fillStyle = 'rgba(0,0,0,0.4)'
  ctx.fillRect(-h + 2, h - 3, c.s, 6)
  ctx.fillStyle = '#26394f'
  ctx.fillRect(-h, -h, c.s, c.s)
  ctx.strokeStyle = glow
  ctx.lineWidth = 2
  ctx.strokeRect(-h + 1, -h + 1, c.s - 2, c.s - 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-h + 3, -h + 3)
  ctx.lineTo(h - 3, h - 3)
  ctx.moveTo(h - 3, -h + 3)
  ctx.lineTo(-h + 3, h - 3)
  ctx.stroke()
  ctx.fillStyle = glow
  ctx.fillRect(-3, -3, 6, 6)
  ctx.restore()
}

export function drawPlate(ctx, p, t, glow) {
  const done = p.solved
  const color = done ? '#54e38e' : p.pressed ? '#ffe66d' : glow
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.fillStyle = '#10202e'
  ctx.fillRect(-20, -20, 40, 40)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(-20, -20, 40, 40)
  ctx.strokeStyle = color
  ctx.globalAlpha = 0.5
  ctx.strokeRect(-13, -13, 26, 26)
  ctx.globalAlpha = 1

  if (!done && p.charge > 0) {
    const k = p.charge / p.need
    ctx.shadowColor = color
    ctx.shadowBlur = 10
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 2 + TAU * k)
    ctx.stroke()
  } else {
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = done ? 12 : 4 + Math.sin(t * 0.1) * 3
    ctx.fillRect(-4, -4, 8, 8)
  }
  ctx.restore()
}

export function drawDoor(ctx, d, t, open) {
  if (open) return
  const horiz = d.w >= d.h
  ctx.save()
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.12)
  ctx.fillStyle = '#3a1520'
  ctx.fillRect(d.x, d.y, d.w, d.h)
  ctx.strokeStyle = `rgba(255,82,104,${0.6 + pulse * 0.4})`
  ctx.lineWidth = 2
  ctx.shadowColor = '#ff5268'
  ctx.shadowBlur = 8
  ctx.strokeRect(d.x, d.y, d.w, d.h)
  ctx.shadowBlur = 0
  ctx.fillStyle = '#ff5268'
  if (horiz) {
    for (let x = d.x + 5; x < d.x + d.w - 3; x += 9) ctx.fillRect(x, d.y + d.h / 2 - 1, 4, 2)
  } else {
    for (let y = d.y + 5; y < d.y + d.h - 3; y += 9) ctx.fillRect(d.x + d.w / 2 - 1, y, 2, 4)
  }
  ctx.restore()
}

export function drawCrystal(ctx, c, t) {
  if (c.broken) return
  const cx = c.x + c.w / 2
  const cy = c.y + c.h / 2
  const dmg = 1 - c.hp / c.max
  const pulse = 0.55 + 0.35 * Math.sin(t * 0.1 + c.x)

  ctx.save()
  ctx.translate(cx, cy)
  if (c.shakeT > 0) ctx.translate((Math.random() - 0.5) * 3, 0)
  ctx.shadowColor = '#d78aff'
  ctx.shadowBlur = 12
  ctx.globalAlpha = 0.85
  const hw = c.w / 2
  const hh = c.h / 2
  poly(ctx, [[0, -hh], [hw, -hh * 0.3], [hw * 0.7, hh], [-hw * 0.7, hh], [-hw, -hh * 0.3]], '#7a3fae', '#e3b5ff', 1.5)
  ctx.globalAlpha = pulse
  poly(ctx, [[0, -hh * 0.7], [hw * 0.45, -hh * 0.2], [0, hh * 0.6], [-hw * 0.45, -hh * 0.2]], '#e3b5ff')
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0

  if (dmg > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-hw * 0.4, -hh * 0.6)
    ctx.lineTo(hw * 0.1, -hh * 0.1)
    ctx.lineTo(-hw * 0.2, hh * 0.4)
    if (dmg > 0.5) {
      ctx.moveTo(hw * 0.5, -hh * 0.4)
      ctx.lineTo(hw * 0.1, hh * 0.2)
    }
    ctx.stroke()
  }
  ctx.restore()
}

export function drawHealStation(ctx, h, t) {
  const used = h.used
  const color = used ? '#4b5565' : '#54e38e'
  ctx.save()
  ctx.translate(h.x, h.y)
  ctx.fillStyle = '#10202e'
  ctx.fillRect(-16, -10, 32, 24)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(-16, -10, 32, 24)
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = used ? 0 : 10 + Math.sin(t * 0.12) * 4
  ctx.fillRect(-2.5, -6, 5, 14)
  ctx.fillRect(-7, -1.5, 14, 5)
  ctx.shadowBlur = 0

  if (!used) {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.1)
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(0, -24 - ((t * 0.3) % 10), 3, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}
