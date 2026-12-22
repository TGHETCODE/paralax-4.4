/* ==========================================================================
   PARALLAX // systems/fx.js
   Visual effects: particles, shock rings, floating numbers, screen shake,
   hit-stop and the drifting "data motes" that give each world its mood.
   All timers are in 60 Hz game steps.
   ========================================================================== */

const MAX_PARTICLES = 420

export const fx = {
  parts: [],
  rings: [],
  texts: [],
  shake: 0,
  hitStop: 0,
  flash: 0,
  flashColor: '#ffffff'
}

const motes = []
let moteSeed = 1

function rnd() {
  moteSeed = (moteSeed * 16807) % 2147483647
  return (moteSeed - 1) / 2147483646
}

export function resetFx() {
  fx.parts.length = 0
  fx.rings.length = 0
  fx.texts.length = 0
  fx.shake = 0
  fx.hitStop = 0
  fx.flash = 0
}

export function spark(x, y, color, n = 8, speed = 3, life = 22, size = 2.2) {
  for (let i = 0; i < n; i++) {
    if (fx.parts.length >= MAX_PARTICLES) fx.parts.shift()
    const a = Math.random() * Math.PI * 2
    const s = speed * (0.35 + Math.random() * 0.85)
    fx.parts.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: life * (0.6 + Math.random() * 0.6),
      max: life,
      size: size * (0.6 + Math.random() * 0.8),
      color,
      drag: 0.93,
      grav: 0
    })
  }
}

export function rise(x, y, color, n = 10, life = 50) {
  for (let i = 0; i < n; i++) {
    if (fx.parts.length >= MAX_PARTICLES) fx.parts.shift()
    fx.parts.push({
      x: x + (Math.random() - 0.5) * 22,
      y: y + (Math.random() - 0.5) * 12,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -0.5 - Math.random() * 1.2,
      life: life * (0.6 + Math.random() * 0.6),
      max: life,
      size: 1.8 + Math.random() * 1.8,
      color,
      drag: 0.99,
      grav: 0
    })
  }
}

export function trail(x, y, color, size = 5, life = 14) {
  if (fx.parts.length >= MAX_PARTICLES) fx.parts.shift()
  fx.parts.push({ x, y, vx: 0, vy: 0, life, max: life, size, color, drag: 1, grav: 0, fade: true })
}

export function dust(x, y) {
  if (fx.parts.length >= MAX_PARTICLES) fx.parts.shift()
  fx.parts.push({
    x: x + (Math.random() - 0.5) * 8,
    y: y + 14,
    vx: (Math.random() - 0.5) * 0.5,
    vy: -0.15 - Math.random() * 0.3,
    life: 16,
    max: 16,
    size: 2 + Math.random() * 1.5,
    color: 'rgba(190,210,225,0.5)',
    drag: 0.95,
    grav: 0
  })
}

export function ring(x, y, color, r0 = 6, r1 = 60, life = 24, width = 2) {
  fx.rings.push({ x, y, color, r0, r1, life, max: life, width })
}

export function floater(x, y, text, color = '#ffffff', big = false) {
  fx.texts.push({ x, y, text, color, life: 46, max: 46, big })
}

export function shake(amount) {
  fx.shake = Math.max(fx.shake, amount)
}

export function stopHit(frames) {
  fx.hitStop = Math.max(fx.hitStop, frames)
}

export function flash(color = '#ffffff', amount = 0.4) {
  fx.flash = amount
  fx.flashColor = color
}

export function updateFx() {
  for (let i = fx.parts.length - 1; i >= 0; i--) {
    const p = fx.parts[i]
    p.x += p.vx
    p.y += p.vy
    p.vx *= p.drag
    p.vy *= p.drag
    p.vy += p.grav
    p.life--
    if (p.life <= 0) fx.parts.splice(i, 1)
  }

  for (let i = fx.rings.length - 1; i >= 0; i--) {
    fx.rings[i].life--
    if (fx.rings[i].life <= 0) fx.rings.splice(i, 1)
  }

  for (let i = fx.texts.length - 1; i >= 0; i--) {
    const t = fx.texts[i]
    t.y -= 0.7
    t.life--
    if (t.life <= 0) fx.texts.splice(i, 1)
  }

  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - 0.6)
  if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - 0.03)
}

export function drawFx(ctx) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  for (const p of fx.parts) {
    const k = Math.max(0, p.life / p.max)
    ctx.globalAlpha = Math.min(1, k * 1.2)
    ctx.fillStyle = p.color
    const s = p.fade ? p.size * k : p.size
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s)
  }

  for (const r of fx.rings) {
    const k = 1 - r.life / r.max
    ctx.globalAlpha = (1 - k) * 0.85
    ctx.strokeStyle = r.color
    ctx.lineWidth = r.width * (1 - k * 0.5)
    ctx.beginPath()
    ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()

  ctx.save()
  ctx.textAlign = 'center'
  for (const t of fx.texts) {
    const k = t.life / t.max
    ctx.globalAlpha = Math.min(1, k * 1.6)
    ctx.font = (t.big ? 'bold 16px' : 'bold 12px') + ' monospace'
    ctx.fillStyle = '#05080f'
    ctx.fillText(t.text, t.x + 1, t.y + 1)
    ctx.fillStyle = t.color
    ctx.fillText(t.text, t.x, t.y)
  }
  ctx.restore()
}

/* ---------- Ambient motes: slow drifting particles, per world ----------- */

export function initMotes() {
  motes.length = 0
  moteSeed = 7
  for (let i = 0; i < 64; i++) {
    motes.push({
      x: 30 + rnd() * 840,
      y: 30 + rnd() * 500,
      z: 0.3 + rnd() * 0.9,
      ph: rnd() * Math.PI * 2
    })
  }
}

export function updateMotes(worldIdx) {
  for (const m of motes) {
    if (worldIdx === 0) {
      m.x += 0.18 * m.z
      m.y -= 0.12 * m.z
    } else {
      m.x -= 0.1 * m.z
      m.y += 0.28 * m.z
    }
    if (m.x > 870) m.x = 30
    if (m.x < 30) m.x = 870
    if (m.y > 530) m.y = 30
    if (m.y < 30) m.y = 530
  }
}

export function drawMotes(ctx, worldIdx, t) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const color = worldIdx === 0 ? '64,224,208' : '215,138,255'

  for (const m of motes) {
    const a = (0.1 + 0.18 * (0.5 + 0.5 * Math.sin(t * 0.04 + m.ph))) * m.z
    ctx.fillStyle = `rgba(${color},${a})`
    const s = 1.2 + m.z * 1.6
    ctx.fillRect(m.x, m.y, s, s)
  }

  ctx.restore()
}
