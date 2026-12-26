/* ==========================================================================
   PARALLAX // systems/sprites.js
   Procedural drawing for characters, enemies, bosses, projectiles and
   puzzle props. Nothing here changes game state.
   ========================================================================== */

import { heroFrame, HERO_FRAME_W, HERO_FRAME_H } from './heroSprites.js'
import { game } from './state.js'
import { lastStandActive, awakenCinematicPhase, awakenSwingMul, jailerPhaseOf, jailerNeedsDimensionalCollapse, fusionGlow, JAILER_EXECUTION } from './ascension.js'
import { JAILER, prisonBarrierActive } from './jailer.js'
import { cooldownRemaining, shiftBlockReason, prisonActive } from './dimension.js'
import { cb } from './combat.js'

const TAU = Math.PI * 2

/* ---------- Cached glow sprites (cheap replacement for shadowBlur) -------- */
// ctx.shadowBlur is a software blur in most browsers and costs far more than
// the shape it decorates. A small radial sprite drawn additively gives the
// same glow for a fraction of the frame time.
const glowCache = new Map()

function rgbOf(color) {
  if (typeof color !== 'string') return null
  if (color[0] === '#') {
    const hex = color.slice(1)
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16)
      const g = parseInt(hex[1] + hex[1], 16)
      const b = parseInt(hex[2] + hex[2], 16)
      return `${r},${g},${b}`
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      return `${r},${g},${b}`
    }
    return null
  }
  const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/)
  return m ? `${m[1]},${m[2]},${m[3]}` : null
}

function glowSprite(rgb) {
  if (typeof document === 'undefined') return null
  let cv = glowCache.get(rgb)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = cv.height = 64
    const g = cv.getContext('2d')
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32)
    gr.addColorStop(0, `rgba(${rgb},0.75)`)
    gr.addColorStop(0.45, `rgba(${rgb},0.28)`)
    gr.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 64)
    glowCache.set(rgb, cv)
  }
  return cv
}

/** Soft additive halo drawn from a cached sprite (no-op in Node tests). */
function halo(ctx, x, y, r, color, alpha = 1) {
  if (!(alpha > 0) || !(r > 0)) return
  const rgb = rgbOf(color)
  const spr = rgb ? glowSprite(rgb) : null
  if (!spr) return
  const prevOp = ctx.globalCompositeOperation
  const prevA = ctx.globalAlpha
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = prevA * Math.min(1, alpha / 0.75)
  ctx.drawImage(spr, x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = prevA
  ctx.globalCompositeOperation = prevOp
}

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

export function drawLastStandPulse(ctx, p, t) {
  if (!p || !lastStandActive(p)) return
  // Subtle red rim pulse around the hero.
  const pulse = Math.sin(t * 0.15) * 0.5 + 0.5
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.18 + 0.22 * pulse
  halo(ctx, p.x, p.y + 10, 38 + pulse * 18, '220,60,80', 0.55)
  ctx.restore()
}

// Immediate (non-particle) energy wisp used by the Awakening / Jailer art.
// RGB is passed as "r,g,b" so drawing never allocates fx particles.
function drawWisp(ctx, x, y, ang, rgb, len, w) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = `rgba(${rgb},0.85)`
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5)
  ctx.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5)
  ctx.stroke()
  ctx.restore()
}

export function drawAwakeningOverlay(ctx, p, t) {
  if (!p || !p.awakenCinematic && !p.awakenActive && !p.awakenBurst) return
  const phase = p.awakenCinematic ? awakenCinematicPhase(p) : 'combat'
  const burstOnly = !!p.awakenBurst && !p.awakenActive && !p.awakenCinematic
  // Phase 1 — Suppression: the arena dims around the hero while energy gathers.
  if (p.awakenCinematic && phase === 'suppress') {
    const f = p.awakenCinematicFrame || 0
    const k = Math.min(1, f / 10)
    ctx.save()
    ctx.fillStyle = `rgba(3,5,12,${0.22 * k})`
    ctx.fillRect(0, 0, 900, 560)
    ctx.restore()
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 6; i++) {
      const a = t * 0.12 + i * 1.047
      const rr = 70 - k * 34
      const x = p.x + Math.cos(a) * rr
      const y = p.y - 6 + Math.sin(a) * rr * 0.7
      ctx.globalAlpha = 0.55 * k
      ctx.strokeStyle = i % 2 ? '#9be7ff' : '#d78aff'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(p.x + Math.cos(a) * (rr - 16), p.y - 6 + Math.sin(a) * (rr - 16) * 0.7)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Phase 2 — Awakening: energy burst, ground wave ring and space cracks.
  if (p.awakenCinematic && phase === 'awakening') {
    const f = p.awakenCinematicFrame || 0
    const k = Math.min(1, f / 26)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.5 + 0.4 * (1 - k)
    halo(ctx, p.x, p.y - 4, 70 + k * 46, '180,230,255', 0.85)
    ctx.strokeStyle = 'rgba(190,240,255,0.85)'
    ctx.lineWidth = 3 * (1 - k * 0.6)
    ctx.beginPath()
    ctx.ellipse(p.x, p.y + 10, 30 + k * 96, (30 + k * 96) * 0.42, 0, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(215,138,255,0.6)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.4
      ctx.beginPath()
      ctx.moveTo(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 12 - 6)
      ctx.lineTo(p.x + Math.cos(a) * (34 + k * 30 + i * 3), p.y + Math.sin(a) * (26 + k * 20) - 6)
      ctx.lineTo(p.x + Math.cos(a + 0.18) * (54 + k * 44), p.y + Math.sin(a + 0.18) * (40 + k * 30) - 6)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Dark, unstable aura that intensifies through the cinematic into the buff.
  const intensity = p.awakenCinematic
    ? 0.35 + 0.25 * Math.sin(t * 0.12)
    : 0.5 + 0.3 * Math.sin(t * 0.1)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = intensity
  halo(ctx, p.x, p.y + 10, burstOnly ? 50 : 56, burstOnly ? '255,170,90' : '180,220,255', 0.7)
  if (p.awakenActive) halo(ctx, p.x, p.y + 6, 30, '255,255,255', 0.35)
  ctx.restore()
  // Awakening Burst: three gold wisps orbit the hero while HP is under 30%.
  if (burstOnly) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.6
    for (let i = 0; i < 3; i++) {
      const a = t * 0.18 + i * 2.094
      drawWisp(ctx, p.x + Math.cos(a) * 22, p.y - 4 + Math.sin(a) * 16, a + Math.PI / 2, '255,190,110', 18, 2)
    }
    ctx.restore()
  }
  // Short energy streaks during the cinematic the moment true form hits.
  if (p.awakenCinematic && phase === 'trueForm') {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.55
    for (let i = 0; i < 4; i++) {
      const a = t * 0.4 + i * 1.6
      const x = p.x + Math.cos(a) * 24
      const y = p.y + Math.sin(a) * 20
      drawWisp(ctx, x, y, a + Math.PI / 2, '180,220,255', 24, 2)
    }
    // Weapon light lines: a thin blade of light held in front of the hero.
    ctx.globalAlpha = 0.7
    ctx.strokeStyle = '#dff6ff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(p.x + p.facing * 12, p.y - 4)
    ctx.lineTo(p.x + p.facing * 40, p.y - 22)
    ctx.stroke()
    ctx.restore()
  }
}

// Effect 1 (Last Stand): thin red edge vignette when a living player is in
// Last Stand. Never covers the arena.
export function drawLastStandScreen(ctx, t, worldGlow) {
  const any = cb.players?.some(p => !!p?.lastStand && !p?.downed && !p?.lost)
  if (!any) return
  const pulse = 0.12 + 0.08 * Math.sin(t * 0.08) + 0.06 * Math.sin(t * 0.18)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const g = ctx.createRadialGradient(450, 280, 220, 450, 280, 620)
  g.addColorStop(0, 'rgba(220,60,80,0)')
  g.addColorStop(0.62, 'rgba(220,60,80,0)')
  g.addColorStop(1, `rgba(220,60,80,${pulse})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 900, 560)
  ctx.restore()
}

// Effect 3: victory layer drawn once jailerDone is true, stays until [R].
export function drawJailerVictoryLayer(ctx, t) {
  const active = !!cb.boss?.jailerDone
  if (!active) return
  const elapsed = (cb.boss?.jailerDoneAt || 0) + (t - (cb.lastDrawFrame || 0))
  const entered = Math.max(0, elapsed - 20)
  if (entered <= 0) return
  const holdEnd = 120
  const k = entered < holdEnd ? Math.min(1, entered / 18) : Math.max(0, 1 - (entered - holdEnd) / 24)
  ctx.save()
  ctx.globalAlpha = k * 0.55
  ctx.fillStyle = 'rgba(5,8,16,0.55)'
  ctx.fillRect(0, 0, 900, 560)
  ctx.restore()
}

// Effect 3 boss draw: jailer execution cinematic.
export function drawJailerExecution(ctx, boss, t) {
  if (!boss || !boss.jailerExecution || boss.dead) return
  const phase = jailerPhaseOf(boss)
  // Phase 0: final impact — strong shockwave + screen shake is done by combat.
  // Phase 1: pause frame (hit-stop), nothing extra to draw.
  // Phase 2: armor collapse — cracks, shards, glitch, kneeling aura.
  if (phase === 2) {
    const k = Math.min(1, (boss.jailerExecution - (JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop)) / JAILER_EXECUTION.armorCollapse)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 0.3)
    halo(ctx, boss.x, boss.y + 12, 90 + k * 60, '160,90,220', 0.8)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.25)
    for (let i = 0; i < 4; i++) {
      const a = t * 0.4 + i * 1.7
      const x = boss.x + Math.cos(a) * (40 + k * 30)
      const y = boss.y + Math.sin(a) * (30 + k * 24)
      drawWisp(ctx, x, y, a, '200,150,255', 18, 2)
    }
    ctx.restore()
  }
  // Phase 3: Dimensional Collapse — if the prison was used, the barrier
  // breaks apart around the kneeling Warden.
  if (phase === 3 && jailerNeedsDimensionalCollapse(boss)) {
    const base = JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse
    const k = Math.min(1, (boss.jailerExecution - base) / JAILER_EXECUTION.dimensionalCollapse)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const rx = 408 * (1 - k * 0.22)
    const ry = 238 * (1 - k * 0.22)
    ctx.globalAlpha = 0.7 * (1 - k * 0.4)
    ctx.strokeStyle = '#c06bff'
    ctx.lineWidth = 3 * (1 - k * 0.5)
    ctx.beginPath()
    ctx.ellipse(450, 296, rx, ry, 0, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha = 0.6 * (1 - k * 0.3)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.15
      const x0 = 450 + Math.cos(a) * rx
      const y0 = 296 + Math.sin(a) * ry
      const x1 = x0 - Math.cos(a) * (44 + k * 40)
      const y1 = y0 - Math.sin(a) * (30 + k * 26) + k * 22
      ctx.strokeStyle = i % 2 ? '#ff6a8a' : '#e2b6ff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo((x0 + x1) / 2 + Math.sin(a * 4) * 10, (y0 + y1) / 2)
      ctx.lineTo(x1, y1)
      ctx.stroke()
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.5
      const rr = 1 - k * 0.7
      const x = 450 + Math.cos(a) * rx * rr
      const y = 296 + Math.sin(a) * ry * rr
      drawWisp(ctx, x, y, a + Math.PI / 2, '200,150,255', 16, 1.6)
    }
    ctx.restore()
  }
  // Phase 4: disintegration — energy swirl fading to the sigil.
  if (phase === 4) {
    const k = Math.min(1, (boss.jailerExecution - (JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse)) / JAILER_EXECUTION.disintegrate)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.6 * (1 - k)
    halo(ctx, boss.x, boss.y + 10, 70 + k * 40, '220,180,255', 0.9)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = (1 - k) * 0.5
    for (let i = 0; i < 6; i++) {
      const a = t * 0.3 + i * 1.05
      const x = boss.x + Math.cos(a) * (30 + k * 40)
      const y = boss.y + Math.sin(a) * (20 + k * 30)
      drawWisp(ctx, x, y, a + Math.PI / 2, '230,200,255', 12, 1.4)
    }
    ctx.restore()
  }
  // Phase 5: victory sigil flash.
  if (phase === 5) {
    const k = Math.min(1, (boss.jailerExecution - (JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse + JAILER_EXECUTION.disintegrate)) / JAILER_EXECUTION.victory)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.5 * (1 - k)
    halo(ctx, boss.x, boss.y + 10, 70, '255,220,180', 0.9)
    ctx.restore()
  }
}

export function drawHero(ctx, p, t, glow) {
  ctx.save()

  // Dash afterimages trail behind the hero.
  if (p.ghosts && p.ghosts.length) {
    for (const g of p.ghosts) drawHeroGhost(ctx, g)
  }

  // Ground shadow: two flat ellipses (cheap, no per-frame gradient).
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y + 14, 21, 7.5, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, TAU)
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

  const hero = HERO[p.sprite] || HERO.kai

  // Awakening Burst (HP < 30%): the hero transforms — ember aura, gold trim,
  // a burning blade and a bright additive silhouette over the sprite.
  const transformed = !!p.awakenBurst

  // Living aura under the hero: a cached additive halo (no per-frame gradient).
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const pid = p.id || 0
  const auraPulse = 0.72 + 0.28 * Math.sin(t * 0.09 + pid * 1.4)
  halo(ctx, p.x, p.y + 12, transformed ? 42 : 38, transformed ? '#ffb347' : pid === 0 ? '#a77be0' : '#ff8fb0', (transformed ? 0.62 : 0.42) * auraPulse)
  ctx.restore()

  let state = 'idle'
  if (p.dashT > 0) state = 'shift'
  else if (p.hurtT > 0) state = 'hurt'
  else if (p.sprite === 'kai' && (p.swing || p.swingFx)) {
    state = p.combo >= 3 ? 'attack3' : p.combo === 2 ? 'attack2' : 'attack1'
  } else if (p.sprite === 'mira' && (p.atkT > 0 || p.shotT > 0)) state = 'shoot'
  else if (p.atkT > 0 || p.shotT > 0) state = 'interact'
  else if (p.moving) state = 'run'

  if (p.inv > 0 && (p.inv >> 2) % 2 === 0 && !p.dashT) ctx.globalAlpha = 0.45
  if (p.dashT > 0) ctx.globalAlpha = 0.78

  const spr = heroFrame(p.sprite, state, t)
  const bob = p.moving || p.dashT > 0 ? 0 : Math.sin(t * 0.08 + pid * 1.7) * 0.7

  // Sword pose for KAI: windup holds the blade back, the cut sweeps it
  // through the full arc, and the finisher wraps it in flame.
  let sword = null
  if (p.sprite === 'kai') {
    const fx = p.swingFx
    const sw = p.swing
    if (fx) {
      const q = Math.min(1, fx.t / Math.max(1, (fx.life - 4) * 0.72))
      const e = 1 - Math.pow(1 - q, 2.4)
      const a0 = fx.ang - fx.dir * fx.span * 0.5
      const a1 = fx.ang + fx.dir * fx.span * 0.5
      sword = {
        ang: a0 + (a1 - a0) * e,
        len: fx.kind === 'fire' || transformed ? 40 : 31,
        fire: fx.kind === 'fire' || transformed,
        q
      }
    } else if (sw && sw.delay > 0) {
      sword = {
        ang: sw.ang - sw.dir * sw.span * 0.62,
        len: sw.kind === 'fire' || transformed ? 40 : 31,
        fire: sw.kind === 'fire' || transformed,
        q: 0
      }
    }
  }

  // Scarf / coat tail fluttering behind the sprite (procedural cloth).
  ctx.save()
  ctx.translate(p.x, p.y + 14 + bob)
  ctx.scale(p.facing, 1)
  const sway = Math.sin(t * 0.16 + pid * 1.7) * 2.6
  const speedK = p.moving ? 1 : 0.55
  ctx.fillStyle = transformed ? '#3c1408' : hero.coatDark
  ctx.beginPath()
  ctx.moveTo(-6, -30)
  ctx.quadraticCurveTo(-15 - speedK * 5, -24 + sway, -19 - speedK * 9, -9 + sway * 1.4)
  ctx.quadraticCurveTo(-10, -12, -5, -18)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = transformed ? '#ffb347' : hero.trim
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.moveTo(-8, -28)
  ctx.quadraticCurveTo(-15 - speedK * 4, -23 + sway, -17 - speedK * 8, -11 + sway * 1.3)
  ctx.quadraticCurveTo(-12, -17, -8, -23)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(p.x, p.y + 14 + bob)
  ctx.scale(p.facing, 1)
  ctx.imageSmoothingEnabled = false
  // Soft additive rim ghost behind the sprite so its outline catches light.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.2
  ctx.drawImage(spr, -HERO_SCR / 2 - 2, -HERO_SH, HERO_SCR, HERO_SH)
  ctx.restore()
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)
  // Awakening Burst: golden additive overlay so the transformed hero glows.
  if (transformed) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.3 + 0.1 * Math.sin(t * 0.22)
    ctx.drawImage(spr, -HERO_SCR / 2 - 1, -HERO_SH - 1, HERO_SCR + 2, HERO_SH + 2)
    ctx.restore()
  }
  ctx.restore()

  if (sword) drawKaiSword(ctx, p, t, sword, glow, bob)
  if (p.sprite === 'mira') drawMiraGun(ctx, p, t, glow)

  // Parry flash: a bright full ring when a reflected shot comes off the blade.
  if ((p.parryT || 0) > 0) {
    const pk = Math.min(1, (p.parryT || 0) / 18)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = pk * 0.85
    halo(ctx, p.x, p.y - 6, 40, '#ffe66d', pk * 0.5)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(p.x, p.y - 6, 22 + (1 - pk) * 14, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  // Invulnerability shimmer.
  if (p.inv > 0 && !p.dashT) {
    const ik = 0.4 + 0.3 * Math.sin(t * 0.4)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = ik * 0.6
    ctx.strokeStyle = pid === 0 ? '#a77be0' : '#ff8fb0'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(p.x, p.y - 4, 17, 26, 0, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  // KAI combo pips: three glowing diamonds (four while transformed by the
  // Awakening Burst — the 4th pip marks the double-fire finisher).
  if (p.sprite === 'kai' && p.combo > 0 && p.comboT > 0) {
    const pips = transformed ? 4 : 3
    const cx0 = p.x - (pips === 4 ? 16 : 11)
    const cy0 = p.y - 45
    for (let i = 0; i < pips; i++) {
      const on = i < p.combo
      const cx = cx0 + i * 10
      ctx.save()
      ctx.translate(cx, cy0)
      ctx.rotate(Math.PI / 4)
      if (on) {
        ctx.fillStyle = p.combo === 4 ? '#ff8a2f' : p.combo === 3 ? '#ffb347' : '#ffe66d'
        ctx.fillRect(-3, -3, 6, 6)
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'
        ctx.lineWidth = 1
        ctx.strokeRect(-2.6, -2.6, 5.2, 5.2)
      }
      ctx.restore()
    }
  }

  ctx.restore()
}

/** Plasma pistol held by MIRA, aimed at her current aim vector. */
function drawMiraGun(ctx, p, t, glow) {
  const aim = p.aim || { x: p.facing || 1, y: 0 }
  const ang = Math.atan2(aim.y, aim.x)
  const flip = Math.cos(ang) < 0
  const charge = Math.min(5, p.charge || 0)
  const loaded = charge >= 5
  const skill = (p.skillT || 0) > 0
  const core = loaded || skill ? '#ffe08a' : '#7fe7ff'
  const pulse = 0.5 + 0.5 * Math.sin(t * (loaded ? 0.85 : 0.3))
  const kick = p.shotT > 0 ? Math.min(1, p.shotT / (skill ? 10 : 5)) : 0

  ctx.save()
  ctx.translate(p.x + Math.cos(ang) * 5, p.y - 11 + Math.sin(ang) * 5)
  ctx.rotate(ang)
  if (flip) ctx.scale(1, -1)
  if (kick) ctx.translate(-kick * (skill ? 4 : 1.8), 0)

  // ---- Muzzle flash: pink star per shot, huge cyan-gold burst for LIỆT QUANG
  if (p.shotT > 0) {
    const k = Math.min(1, p.shotT / (skill ? 10 : 5))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.translate(27, -2.4)
    const R = (skill ? 22 : 8.5) * k + 3
    if (typeof ctx.createRadialGradient === 'function') {
      const gr = ctx.createRadialGradient(0, 0, 0.5, 0, 0, R * 1.9)
      gr.addColorStop(0, 'rgba(255,255,255,0.98)')
      gr.addColorStop(0.3, skill ? 'rgba(127,231,255,0.8)' : 'rgba(255,143,176,0.72)')
      gr.addColorStop(0.65, skill ? 'rgba(255,224,138,0.35)' : 'rgba(127,231,255,0.18)')
      gr.addColorStop(1, 'rgba(127,231,255,0)')
      ctx.fillStyle = gr
      ctx.beginPath()
      ctx.arc(0, 0, R * 1.9, 0, TAU)
      ctx.fill()
    }
    const spikes = skill ? 12 : 6
    ctx.fillStyle = skill ? '#e8fcff' : '#ffe6f0'
    ctx.beginPath()
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * TAU + (skill ? t * 0.06 : 0)
      const rr = i % 2 ? R * 0.42 : R * (skill ? 1.7 : 1.15)
      const px2 = Math.cos(a) * rr
      const py2 = Math.sin(a) * rr * 0.74
      if (i === 0) ctx.moveTo(px2, py2)
      else ctx.lineTo(px2, py2)
    }
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = skill ? '#7fe7ff' : '#ff8fb0'
    ctx.globalAlpha = 0.85 * k
    ctx.beginPath()
    ctx.moveTo(-2, -5.2 * k)
    ctx.lineTo((skill ? 46 : 18) * k, -0.4)
    ctx.lineTo(-2, 4.6 * k)
    ctx.closePath()
    ctx.fill()
    if (skill) {
      ctx.strokeStyle = '#ffe08a'
      ctx.lineWidth = 1.6
      ctx.globalAlpha = 0.9 * k
      ctx.beginPath()
      ctx.arc(0, 0, R * (1.25 + (1 - k) * 0.6), 0, TAU)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(4, 0)
      ctx.lineTo(14 + R * 2.4, 0)
      ctx.stroke()
    }
    ctx.restore()
  }

  // ---- Glove and grip
  ctx.fillStyle = '#3a1626'
  ctx.beginPath()
  ctx.ellipse(-1.6, 4.4, 4.2, 3.4, -0.35, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#c2456f'
  ctx.beginPath()
  ctx.ellipse(-2.2, 3.4, 2.6, 1.8, -0.35, 0, TAU)
  ctx.fill()

  const grip = ctx.createLinearGradient(-4, 0, 3, 8)
  grip.addColorStop(0, '#3c2c62')
  grip.addColorStop(0.55, '#2a1f47')
  grip.addColorStop(1, '#150f28')
  ctx.fillStyle = grip
  ctx.beginPath()
  ctx.moveTo(-4.6, -0.2)
  ctx.lineTo(-1.2, 7.6)
  ctx.lineTo(3.2, 7.6)
  ctx.lineTo(1.4, -0.2)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#56428a'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 0.7
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(-2.8 + i * 0.9, 1.6 + i * 1.8)
    ctx.lineTo(0.8 + i * 0.8, 1.6 + i * 1.8)
    ctx.stroke()
  }
  // Grip base cap (gold)
  ctx.fillStyle = '#ffd36b'
  ctx.fillRect(-1.4, 7.2, 4.8, 1.3)
  ctx.fillStyle = '#fff3c4'
  ctx.fillRect(-1.4, 7.2, 4.8, 0.5)

  // Trigger guard
  ctx.strokeStyle = '#8a99b8'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(5.2, 1.8, 3.1, 0.1, Math.PI * 1.05)
  ctx.stroke()
  ctx.strokeStyle = '#e8f2ff'
  ctx.lineWidth = 0.6
  ctx.beginPath()
  ctx.arc(5.2, 1.8, 3.1, 0.2, Math.PI * 0.7)
  ctx.stroke()

  // ---- Receiver body (gradient purple metal, pink chevron, gold serial)
  const rec = ctx.createLinearGradient(0, -7, 0, 1.2)
  rec.addColorStop(0, '#8f78cc')
  rec.addColorStop(0.35, '#5d4794')
  rec.addColorStop(0.75, '#33265a')
  rec.addColorStop(1, '#1a1330')
  ctx.fillStyle = rec
  roundRectE(ctx, -5, -6.8, 20.5, 7.4, 1.8)
  ctx.fill()
  ctx.strokeStyle = '#0e0a1c'
  ctx.lineWidth = 1
  ctx.stroke()
  // Top highlight line
  ctx.fillStyle = 'rgba(255,255,255,0.34)'
  ctx.fillRect(-3.6, -6.2, 17.4, 0.7)
  // Panel seam
  ctx.fillStyle = 'rgba(10,6,22,0.55)'
  ctx.fillRect(7.4, -6.2, 0.8, 6)
  ctx.fillRect(-1.4, -1.2, 9.4, 0.7)
  // Pink chevron mark
  ctx.fillStyle = '#ff5ca8'
  ctx.beginPath()
  ctx.moveTo(-3.2, -4.6)
  ctx.lineTo(0.2, -4.6)
  ctx.lineTo(1.6, -3)
  ctx.lineTo(0.2, -1.4)
  ctx.lineTo(-3.2, -1.4)
  ctx.lineTo(-1.8, -3)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.fillRect(-3, -4.3, 2.2, 0.5)
  // Gold serial ticks
  ctx.fillStyle = '#ffd36b'
  ctx.fillRect(8.8, -5.6, 2.6, 1.1)
  ctx.fillRect(12.2, -5.6, 1.4, 1.1)
  ctx.fillRect(9.4, -3.6, 3.4, 0.7)
  // Rear sight notch
  ctx.fillStyle = '#1a1330'
  ctx.fillRect(-5.6, -8.6, 1.6, 2.2)
  ctx.fillRect(-3.4, -8.6, 1.6, 2.2)
  ctx.fillStyle = '#b9a6ec'
  ctx.fillRect(-5.6, -8.6, 1.6, 0.6)
  ctx.fillRect(-3.4, -8.6, 1.6, 0.6)

  // ---- Energy cell on the flank: 5 bars that light up with the charge
  ctx.fillStyle = '#0c1220'
  roundRectE(ctx, 1.4, 0, 6.2, 2.2, 0.8)
  ctx.fill()
  ctx.strokeStyle = '#6a5aa0'
  ctx.lineWidth = 0.6
  ctx.stroke()
  for (let i = 0; i < 5; i++) {
    const on = i < charge
    ctx.fillStyle = on ? (loaded ? '#ffe08a' : '#7fe7ff') : 'rgba(120,140,170,0.35)'
    if (on) {
      ctx.fillRect(1.9 + i * 1.12, 0.35, 0.82, 1.5)
    } else {
      ctx.fillRect(1.9 + i * 1.12, 0.35, 0.82, 1.5)
    }
  }

  // ---- Twin rails and plasma channel
  const rail = ctx.createLinearGradient(0, -5.6, 0, -3.2)
  rail.addColorStop(0, '#f2f7ff')
  rail.addColorStop(0.5, '#9aa9c4')
  rail.addColorStop(1, '#4a5a78')
  ctx.fillStyle = rail
  ctx.fillRect(14.6, -5.6, 10.4, 1.7)
  ctx.fillStyle = '#43506e'
  ctx.fillRect(14.6, -1.1, 9.2, 1.5)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(14.6, -1.1, 9.2, 0.5)
  // dark channel
  ctx.fillStyle = '#070b14'
  ctx.fillRect(14.4, -3.9, 9, 2.8)
  // plasma line inside the channel
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.6 + 0.4 * pulse
  ctx.fillStyle = core
  ctx.fillRect(14.8, -3.1, 8.3, 1.1)
  ctx.globalAlpha = 0.9
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(14.8, -2.85, 8.3, 0.45)
  // flowing plasma bead: runs faster as the cell fills
  if (charge > 0 || skill) {
    const speed = 0.035 + charge * 0.016
    const u = (t * speed + (p.id || 0) * 0.37) % 1
    const bx = 14.8 + u * 8.1
    ctx.globalAlpha = 0.95
    ctx.fillStyle = loaded || skill ? '#fff3c4' : '#d8fbff'
    ctx.fillRect(bx - 0.9, -3.35, 1.8, 1.6)
  }
  ctx.restore()

  // ---- Plasma coils wrapped around the barrel
  for (let i = 0; i < 3; i++) {
    const cx = 16.2 + i * 2.8
    const glowK = Math.min(1, 0.25 + charge * 0.15 + (loaded ? 0.3 : 0))
    ctx.save()
    ctx.strokeStyle = loaded || skill ? '#ffe08a' : '#7fe7ff'
    ctx.globalAlpha = glowK * (0.65 + 0.35 * pulse)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.ellipse(cx, -2.5, 0.85, 3.6 + Math.sin(t * 0.5 + i) * 0.25, 0, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  // ---- Muzzle brake (gold block with dark bore and side ports)
  const brake = ctx.createLinearGradient(0, -6.2, 0, 1.6)
  brake.addColorStop(0, '#fff3c4')
  brake.addColorStop(0.4, '#ffd36b')
  brake.addColorStop(1, '#a8762c')
  ctx.fillStyle = brake
  roundRectE(ctx, 24.4, -6.1, 3.4, 7.6, 1)
  ctx.fill()
  ctx.strokeStyle = '#5c3f13'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = '#101827'
  ctx.fillRect(25.2, -4.1, 2.6, 2.5)
  ctx.fillStyle = '#2a3a52'
  ctx.fillRect(25.2, -5.1, 2.6, 0.6)
  ctx.fillStyle = '#ffe08a'
  ctx.fillRect(24.4, -6.1, 3.4, 0.8)
  // Side ports
  ctx.fillStyle = 'rgba(20,14,34,0.7)'
  ctx.fillRect(24.9, -0.4, 1.2, 1)
  ctx.fillRect(26.3, -0.4, 1.2, 1)

  // ---- Holo sight: thin arc and reticle above the receiver
  const holo = loaded || skill ? 0.85 : 0.35
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = loaded || skill ? '#ffe08a' : '#7fe7ff'
  ctx.globalAlpha = holo * (0.65 + 0.35 * pulse)
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.arc(9.2, -7.6, 4.6, Math.PI * 1.12, Math.PI * 1.88)
  ctx.stroke()
  if (loaded || skill) {
    ctx.fillStyle = '#fff3c4'
    ctx.beginPath()
    ctx.arc(9.2, -10.4, 0.9 + pulse * 0.35, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = '#ffd36b'
    ctx.beginPath()
    ctx.arc(9.2, -10.4, 2 + pulse * 1.1, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()

  // ---- Charge arcs crackling over the rails
  if (charge >= 2) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = loaded ? '#ffe08a' : '#7fe7ff'
    ctx.lineWidth = 0.9
    ctx.globalAlpha = 0.45 + 0.35 * pulse
    for (let i = 0; i < charge - 1; i++) {
      const bx = 6 + i * 3.4 + (loaded ? Math.sin(t * 0.4 + i) * 1.5 : 0)
      const hgt = 3 + Math.sin(t * 0.33 + i * 1.7) * 1.6 + (loaded ? 2 : 0)
      ctx.beginPath()
      ctx.moveTo(bx, -5.5)
      ctx.lineTo(bx + 1.3, -5.5 - hgt * 0.55)
      ctx.lineTo(bx + 2.2, -5.5 - hgt)
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.restore()

  // ---- Five charge diamonds above MIRA: gold + halo means LIỆT QUANG ready.
  if (charge > 0) {
    ctx.save()
    ctx.translate(p.x, p.y - 42 + Math.sin(t * 0.08) * 1.2)
    const gap = 5.5
    const x0 = -2 * gap
    if (loaded) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = `rgba(255,224,138,${0.35 + pulse * 0.35})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(0, 0, 15 + pulse * 2.5, 5 + pulse, 0, 0, TAU)
      ctx.stroke()
      ctx.restore()
    }
    ctx.strokeStyle = loaded ? 'rgba(255,224,138,0.45)' : 'rgba(255,143,176,0.28)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x0 - 3, 0)
    ctx.lineTo(x0 + 4 * gap + 3, 0)
    ctx.stroke()
    for (let i = 0; i < 5; i++) {
      const cx = x0 + i * gap
      const on = i < charge
      ctx.beginPath()
      ctx.moveTo(cx, -2.6)
      ctx.lineTo(cx + 2.4, 0)
      ctx.lineTo(cx, 2.6)
      ctx.lineTo(cx - 2.4, 0)
      ctx.closePath()
      if (on) {
        const col = loaded ? '#ffe08a' : '#7fe7ff'
        ctx.fillStyle = col
        ctx.globalAlpha = loaded ? 0.8 + 0.2 * pulse : 1
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.globalAlpha = 0.85
        ctx.beginPath()
        ctx.arc(cx, 0, 0.9, 0, TAU)
        ctx.fill()
        ctx.globalAlpha = 1
      } else {
        ctx.strokeStyle = 'rgba(255,143,176,0.5)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}

function roundRectE(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

/** Soft glowing echo of the hero left behind during a dash. */
function drawHeroGhost(ctx, g) {
  const k = Math.max(0, g.life / g.max)
  const spr = heroFrame(g.sprite, 'shift', g.frame || 0)

  ctx.save()
  ctx.translate(g.x, g.y + 14)
  ctx.scale(g.facing, 1)
  ctx.imageSmoothingEnabled = false

  // Bright additive pass for the spectral glow.
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k * 0.5
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)

  // Colored silhouette (flat pass; the additive echo above already glows).
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = k * 0.34
  ctx.drawImage(spr, -HERO_SCR / 2, -HERO_SH, HERO_SCR, HERO_SH)

  // Thin speed line through the middle of the echo.
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k * 0.38
  ctx.fillStyle = g.color
  ctx.fillRect(-HERO_SCR / 2 - 6, -26, HERO_SCR + 12, 2.5)
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = k * 0.22
  ctx.fillRect(-HERO_SCR / 2 - 2, -26.5, HERO_SCR + 4, 1)
  ctx.restore()
}

/** Pixel katana held by KAI, drawn in world space at the swing angle. */
function drawKaiSword(ctx, p, t, sword, glow, bob = 0) {
  const hx = p.x + 7 * p.facing
  const hy = p.y - 13 + bob
  const { ang, len, fire, q } = sword
  const edge = fire ? '#ffb347' : '#7fe7ff'

  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(ang)

  // Motion blur fan + blade afterimages during the sweep.
  if (q > 0.05 && q < 0.95) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.28
    ctx.fillStyle = fire ? '#ff8a2f' : glow
    ctx.beginPath()
    ctx.moveTo(4, 0)
    ctx.lineTo(len - 4, -9)
    ctx.lineTo(len + 4, 0)
    ctx.lineTo(len - 4, 9)
    ctx.closePath()
    ctx.fill()
    for (let i = 1; i <= 2; i++) {
      ctx.save()
      ctx.rotate(-p.facing * 0.16 * i * (1 - q))
      ctx.globalAlpha = 0.16 / i
      ctx.fillStyle = edge
      ctx.fillRect(4, -2, len - 2, 4)
      ctx.restore()
    }
    ctx.restore()
  }

  // Outer energy sheath.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.5)
  halo(ctx, len * 0.55, 0, len * 0.72, edge, 0.5)
  ctx.fillStyle = edge
  ctx.beginPath()
  ctx.moveTo(2, -5)
  ctx.lineTo(len - 4, -4)
  ctx.lineTo(len + 4, 0)
  ctx.lineTo(len - 4, 4)
  ctx.lineTo(2, 5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Grip, pommel and guard.
  ctx.fillStyle = '#1b1d33'
  ctx.fillRect(-8, -2, 8, 4)
  ctx.fillStyle = fire ? '#ffb347' : '#ffe66d'
  ctx.fillRect(-9, -2, 2, 4)
  ctx.fillRect(-3, -1, 4, 2)
  ctx.fillRect(0, -6, 3, 12)
  ctx.fillStyle = '#12142a'
  ctx.fillRect(1, -4, 2, 8)

  // Blade: bright steel body with a clipped tip and a second fuller groove.
  ctx.fillStyle = fire ? '#ffd9a0' : '#d6f8ff'
  ctx.beginPath()
  ctx.moveTo(3, -3.4)
  ctx.lineTo(len - 6, -2.8)
  ctx.lineTo(len, 0)
  ctx.lineTo(len - 6, 2.8)
  ctx.lineTo(3, 3.4)
  ctx.closePath()
  ctx.fill()

  // White hot edge.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(4, -1.1, len - 5, 2.2)
  ctx.fillStyle = fire ? '#ff9b3c' : '#4fd6ff'
  ctx.globalAlpha = 0.65
  ctx.fillRect(6, 1.4, len - 10, 0.9)
  ctx.globalAlpha = 1

  // Rune notches that pulse along the blade.
  ctx.fillStyle = fire ? '#ff7a1f' : glow
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 0.5)
  ctx.fillRect(Math.round(len * 0.38), -1.2, 4, 2.4)
  ctx.fillRect(Math.round(len * 0.58), -1.2, 3, 2.4)
  ctx.fillRect(Math.round(len * 0.74), -1.2, 2, 2.4)
  ctx.globalAlpha = 1

  // Tip glint.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.7
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(len - 2, 0, 2.2 + Math.sin(t * 0.4) * 0.6, 0, TAU)
  ctx.fill()
  ctx.restore()

  if (fire) {
    // Flame tongues licking off the blade.
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 6; i++) {
      const bx = 6 + ((len - 8) * (i + 0.6)) / 6.4
      const h = 5 + Math.sin(t * 0.55 + i * 1.7) * 3.4
      ctx.globalAlpha = 0.8
      ctx.fillStyle = '#ff7a1f'
      ctx.beginPath()
      ctx.moveTo(bx - 3, -2)
      ctx.lineTo(bx, -2 - h)
      ctx.lineTo(bx + 3, -2)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffd166'
      ctx.beginPath()
      ctx.moveTo(bx - 1.5, -2)
      ctx.lineTo(bx, -2 - h * 0.55)
      ctx.lineTo(bx + 1.5, -2)
      ctx.closePath()
      ctx.fill()
    }
  } else {
    // Cool plasma flecks drifting off the light blade.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.012 + i * 0.33) % 1
      ctx.globalAlpha = (1 - u) * 0.55
      ctx.fillStyle = edge
      ctx.fillRect(len * (0.25 + u * 0.62), -4 - u * 5, 2, 2)
    }
    ctx.restore()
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
  // A presence in the other world: readable (never mistaken for an invisible
  // idle entity) but clearly spectral.
  const a = 0.26 + 0.08 * Math.sin(t * 0.1 + e.x)
  ctx.save()
  ctx.globalAlpha = a
  ctx.fillStyle = e.boss ? 'rgba(192,107,255,0.22)' : 'rgba(255,179,192,0.16)'
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r + 2, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = e.boss ? '#ffffff' : '#ffb3c0'
  ctx.lineWidth = 1.5
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(e.x, e.y, e.r + 3, 0, TAU)
  ctx.stroke()
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([])
  ctx.globalAlpha = a * 1.6
  ctx.fillStyle = e.boss ? '#e2b6ff' : '#ffd0d8'
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('WORLD ' + (e.world === 0 ? 'A' : 'B'), e.x, e.y - e.r - 8)
  ctx.restore()
  ctx.textAlign = 'left'
}

function hpBar(ctx, e) {
  if (e.boss || e.hp >= e.maxHp || e.downed) return
  const w = 28
  const y = e.y - e.r - 26
  ctx.fillStyle = 'rgba(5,8,15,0.85)'
  ctx.fillRect(e.x - w / 2, y, w, 4)
  ctx.fillStyle = '#ff5268'
  ctx.fillRect(e.x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), 2)
}

/* ---- Mechanical drawing helpers ---- */
function steelGrad(ctx, x0, y0, x1, y1, hi, mid, lo) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, hi)
  g.addColorStop(0.48, mid)
  g.addColorStop(1, lo)
  return g
}

function rivet(ctx, x, y, r, c) {
  ctx.fillStyle = c || '#0b1220'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath()
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.34, 0, TAU)
  ctx.fill()
}

function panelLine(ctx, x1, y1, x2, y2, alpha) {
  ctx.strokeStyle = `rgba(3,7,14,${alpha == null ? 0.7 : alpha})`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.09)'
  ctx.beginPath()
  ctx.moveTo(x1, y1 + 1)
  ctx.lineTo(x2, y2 + 1)
  ctx.stroke()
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
  const wind = e.wind > 0
  const lunge = e.state === 'lunge'
  const jit = e.downed ? 0 : Math.sin(t * 0.6 + e.x) * 1.1
  const bob = Math.sin(t * 0.18 + e.y) * 1.5
  const acc = f ? '#ffffff' : wind ? '#ffd36b' : lunge ? '#ffb347' : '#ff5268'
  const hi = f ? '#ffffff' : '#eef3fb'
  const mid = f ? '#ffffff' : '#93a1b8'
  const lo = f ? '#ffffff' : '#39455a'
  const dark = f ? '#ffffff' : '#111927'

  ctx.save()
  ctx.translate(e.x, e.y + bob)
  ctx.scale(e.face, 1)

  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(0, 17 - bob, 14, 4.5, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.25)
    ctx.translate(0, 7)
    ctx.scale(1, 0.7)
  }

  // Glitch echoes
  if (!f) {
    ctx.globalAlpha *= 0.3
    const off = 2.5 + jit
    poly(ctx, [[-8 + off, -29], [7 + off, -29], [11 + off, -8], [4 + off, 6], [-9 + off, 6]], '#40e0d0')
    poly(ctx, [[-8 - off, -29], [7 - off, -29], [11 - off, -8], [4 - off, 6], [-9 - off, 6]], '#d78aff')
    ctx.globalAlpha = e.downed ? 0.5 + 0.35 * Math.sin(t * 0.25) : 1
  }

  // Hydraulic legs with knee servos and foot pads
  const stride = lunge ? 2 : 0
  for (const s of [-1, 1]) {
    const hx = 6 * s
    const fx = 8 * s + stride * s
    ctx.strokeStyle = dark
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(hx, 3)
    ctx.lineTo(hx + s * 2.5, 9)
    ctx.lineTo(fx, 14)
    ctx.stroke()
    ctx.strokeStyle = mid
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(hx, 3)
    ctx.lineTo(hx + s * 2.5, 9)
    ctx.stroke()
    ctx.fillStyle = '#0a1120'
    ctx.beginPath()
    ctx.arc(hx + s * 2.5, 9, 2.6, 0, TAU)
    ctx.fill()
    ctx.fillStyle = acc
    ctx.beginPath()
    ctx.arc(hx + s * 2.5, 9, 1.1, 0, TAU)
    ctx.fill()
    poly(ctx, [[fx - 3.5, 13], [fx + 3.5, 13], [fx + 5, 16], [fx - 4.5, 16]], dark, mid, 0.8)
  }

  // Back blade fin
  poly(ctx, [[-12, -9], [-19, -15], [-14, -3], [-9, -1]], f ? '#ffffff' : '#2a3448', mid, 1)
  poly(ctx, [[-17, -13], [-19, -15], [-16, -8]], acc)

  // Waist
  poly(ctx, [[-8, 1], [8, 1], [10, 6], [-10, 6]], dark, mid, 0.8)
  panelLine(ctx, -6, 3.5, 6, 3.5, 0.8)

  // Torso armor plate
  poly(ctx, [[-11, -9], [9, -10], [12, -1], [8, 3], [-8, 3], [-12, -1]], steelGrad(ctx, 0, -10, 0, 3, hi, mid, lo), '#070c15', 1.2)
  poly(ctx, [[-7, -7], [6, -8], [8, -1], [5, 1], [-5, 1], [-8, -1]], f ? '#ffffff' : '#1b2739')
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = acc
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.35 + i)
    ctx.fillRect(-5 + i * 3.4, -5.5, 1.6, 4.6)
  }
  ctx.globalAlpha = 1
  rivet(ctx, -9, -6, 1.1, '#0b1220')
  rivet(ctx, 9, -6.5, 1.1, '#0b1220')

  // Shoulder plates
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 10, -12], [s * 15, -9], [s * 14, -4], [s * 9, -6]], steelGrad(ctx, 0, -12, 0, -4, hi, mid, lo), '#070c15', 1)
  }

  // Off-hand strut
  const armUp = wind ? -9 : 0
  ctx.fillStyle = f ? '#ffffff' : dark
  ctx.fillRect(-17, -6 + armUp, 4, 9)
  ctx.fillStyle = f ? '#ffffff' : mid
  ctx.fillRect(-16, -5 + armUp, 1.4, 5)

  // Plasma cutter blade arm
  ctx.save()
  ctx.translate(13, -8 + armUp)
  ctx.rotate(lunge ? -1.15 : wind ? -0.65 : 0.3)
  ctx.fillStyle = dark
  ctx.fillRect(-2, 0, 4, 7)
  poly(
    ctx,
    [[-3, 6], [3, 6], [2, 21], [0, 25], [-2, 21]],
    f ? '#ffffff' : steelGrad(ctx, 0, 6, 0, 25, '#f4fbff', '#a9c2d8', '#4a637c'),
    acc,
    1.1
  )
  ctx.restore()

  // Neck
  ctx.fillStyle = dark
  ctx.fillRect(-3, -14, 6, 5)

  // Sensor helmet
  poly(ctx, [[-7, -28], [6, -29], [9, -22], [5, -15], [-5, -15], [-9, -21]], steelGrad(ctx, 0, -29, 0, -15, hi, mid, lo), '#070c15', 1.2)
  poly(ctx, [[-6, -26], [7, -27], [8, -21], [4, -19], [-6, -19]], f ? '#ffffff' : '#060b14')
  const scan = Math.sin(t * 0.12 + e.x) * 2.2
  ctx.save()
  ctx.fillStyle = acc
  ctx.fillRect(-1 + scan, -25.5, 5, 2.2)
  ctx.fillRect(-1 + scan, -21.5, 5, 1.6)
  ctx.restore()
  panelLine(ctx, -7, -27.5, 7, -28.5, 0.8)
  rivet(ctx, -7, -17.5, 1, '#0b1220')
  rivet(ctx, 7, -18.5, 1, '#0b1220')

  // Antenna
  ctx.strokeStyle = dark
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-7, -28)
  ctx.lineTo(-11, -37)
  ctx.stroke()
  ctx.save()
  ctx.fillStyle = acc
  ctx.beginPath()
  ctx.arc(-11, -37, 1.6, 0, TAU)
  ctx.fill()
  ctx.restore()

  windGlow(ctx, e, '#ffd36b')
  ctx.restore()
  hpBar(ctx, e)
}

function drawPhantom(ctx, e, t) {
  const f = e.hitT > 0
  const shifting = e.state === 'pshift' && e.wind > 0
  const flick = shifting ? (Math.floor(t / 2) % 2 === 0 ? 0.22 : 0.92) : 0.66 + 0.16 * Math.sin(t * 0.2)
  const acc = f ? '#ffffff' : e.wind > 0 ? '#ff8fe9' : '#d78aff'
  const hi = f ? '#ffffff' : '#f1ecff'
  const mid = f ? '#ffffff' : '#9a90c4'
  const lo = f ? '#ffffff' : '#3c3363'
  const dark = f ? '#ffffff' : '#110c22'

  ctx.save()
  ctx.translate(e.x, e.y + Math.sin(t * 0.14 + e.x) * 3)
  ctx.scale(e.face, 1)
  ctx.globalAlpha = e.downed ? 0.35 + 0.2 * Math.sin(t * 0.3) : flick

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.beginPath()
  ctx.ellipse(0, 18, 12, 3.5, 0, 0, TAU)
  ctx.fill()

  if (e.downed) {
    ctx.translate(0, 6)
    ctx.scale(1, 0.7)
  }

  // Hover thruster pod
  poly(ctx, [[-5, 8], [5, 8], [3.5, 13], [-3.5, 13]], dark, mid, 0.8)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = acc
  ctx.globalAlpha *= 0.65
  ctx.beginPath()
  ctx.moveTo(-3, 13)
  ctx.lineTo(0, 21 + Math.sin(t * 0.5) * 1.5)
  ctx.lineTo(3, 13)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Wing blades
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 9, -11], [s * 22, -5], [s * 20, 1], [s * 8, 4]], steelGrad(ctx, s * 9, -11, s * 20, 4, hi, mid, lo), '#080a18', 1)
    panelLine(ctx, s * 12, -8, s * 19, -4, 0.7)
    poly(ctx, [[s * 13, -2], [s * 19, -3], [s * 19, -1.6], [s * 13, -0.8]], acc)
    rivet(ctx, s * 17, 0.4, 0.9, '#080a18')
  }

  // Main hull
  poly(ctx, [[0, -26], [11, -13], [12, -2], [6, 8], [-6, 8], [-12, -2], [-11, -13]], steelGrad(ctx, 0, -26, 0, 8, hi, mid, lo), '#080a18', 1.2)
  poly(ctx, [[0, -21], [7, -12], [7, -3], [3, 4], [-3, 4], [-7, -3], [-7, -12]], f ? '#ffffff' : '#1d1838')
  panelLine(ctx, 0, -25, 0, -20, 0.8)
  panelLine(ctx, -10, -9, 10, -9, 0.5)
  rivet(ctx, 0, -22.5, 1.1, '#080a18')
  rivet(ctx, -9, -11, 1, '#080a18')
  rivet(ctx, 9, -11, 1, '#080a18')

  // Phase ring around core
  ctx.save()
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.6
  ctx.globalAlpha *= 0.85
  ctx.beginPath()
  ctx.arc(0, -7, 9.5, 0.35, Math.PI * 1.2)
  ctx.stroke()
  ctx.restore()

  // Cyclops lens with scanning iris
  ctx.save()
  halo(ctx, 0, -7, 24, acc, 0.4)
  ctx.fillStyle = f ? '#ffffff' : '#05070f'
  ctx.beginPath()
  ctx.ellipse(0, -7, 8, 6, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = acc
  ctx.beginPath()
  ctx.arc(Math.sin(t * 0.16) * 2, -7, 3.6, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(Math.sin(t * 0.16) * 2 - 1, -8, 1.2, 0, TAU)
  ctx.fill()
  ctx.restore()

  // Orbiting phase emitters
  for (let i = 0; i < 2; i++) {
    const ph = t * 0.08 + i * Math.PI
    ctx.save()
    ctx.translate(Math.cos(ph) * 18, -20 + Math.sin(ph * 2) * 2)
    ctx.rotate(ph * 0.6)
    poly(ctx, [[-3.5, 0], [0, -3], [3.5, 0], [0, 3]], f ? '#ffffff' : dark, acc, 1)
    ctx.restore()
  }

  windGlow(ctx, e, '#ff8fe9')
  ctx.restore()
  hpBar(ctx, e)
}

function drawTurret(ctx, e, t) {
  const f = e.hitT > 0
  const charging = e.wind > 0
  const glow = f ? '#ffffff' : charging ? '#ff5268' : '#ffb347'
  const hi = f ? '#ffffff' : '#eaf1fb'
  const mid = f ? '#ffffff' : '#8898b0'
  const lo = f ? '#ffffff' : '#334155'
  const dark = f ? '#ffffff' : '#0e1624'

  ctx.save()
  ctx.translate(e.x, e.y)

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(0, 16, 18, 5.5, 0, 0, TAU)
  ctx.fill()

  // Stabilizer pads
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 11, 9], [s * 19, 9], [s * 21, 14], [s * 10, 14]], dark, mid, 0.9)
    rivet(ctx, s * 15.5, 11.5, 1.2, f ? '#ffffff' : mid)
  }

  // Octagonal armored base
  const base = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    base.push([Math.cos(a) * 17, Math.sin(a) * 17])
  }
  poly(ctx, base, steelGrad(ctx, -17, -17, 17, 17, hi, mid, lo), '#060b14', 1.5)
  const plate = base.map(([x, y]) => [x * 0.76, y * 0.76])
  poly(ctx, plate, f ? '#ffffff' : '#1a2638', mid, 1)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8
    panelLine(ctx, Math.cos(a) * 17, Math.sin(a) * 17, Math.cos(a) * 13, Math.sin(a) * 13, 0.75)
    if (i % 2 === 1) rivet(ctx, Math.cos(a) * 14.6, Math.sin(a) * 14.6, 0.9, '#0b1220')
  }

  // Power cells around the base
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.rotate((i / 4) * TAU + Math.PI / 4)
    ctx.fillStyle = glow
    ctx.globalAlpha = charging ? 0.55 + 0.45 * Math.sin(t * 0.9) : 0.4
    ctx.fillRect(-1.2, 11.5, 2.4, 4)
    ctx.restore()
  }

  // Turret collar
  ctx.fillStyle = dark
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = mid
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.stroke()

  // Rotating gun assembly
  ctx.save()
  ctx.rotate(e.aimA || 0)
  poly(ctx, [[-9, -9], [8, -7], [10, 0], [8, 7], [-9, 9], [-12, 0]], steelGrad(ctx, 0, -9, 0, 9, hi, mid, lo), '#060b14', 1.2)
  poly(ctx, [[-5, -6], [5, -5], [6, 0], [5, 5], [-5, 6], [-7, 0]], f ? '#ffffff' : '#1a2638')
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = f ? '#ffffff' : dark
    ctx.fillRect(-8 + i * 2.6, -4, 1.3, 8)
  }
  rivet(ctx, 0, -6.5, 1, '#0b1220')

  // Barrel with cooling coils and muzzle brake
  ctx.fillStyle = dark
  ctx.fillRect(8, -3.6, 21, 7.2)
  ctx.fillStyle = mid
  ctx.fillRect(8, -3.2, 21, 1.2)
  poly(ctx, [[27, -5.5], [34, -5.5], [34, 5.5], [27, 5.5]], steelGrad(ctx, 0, -5.5, 0, 5.5, hi, mid, lo), '#060b14', 1)
  ctx.save()
  ctx.fillStyle = glow
  for (let i = 0; i < 3; i++) ctx.fillRect(12 + i * 5, -4.4, 2.2, 8.8)
  ctx.fillRect(32, -3, 4, 6)
  ctx.restore()
  ctx.restore()

  // Core lens
  ctx.save()
  const cg = ctx.createRadialGradient(-1.5, -1.5, 0.5, 0, 0, 6)
  cg.addColorStop(0, '#ffffff')
  cg.addColorStop(0.45, glow)
  cg.addColorStop(1, f ? '#ffffff' : 'rgba(10,14,24,0.9)')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(0, 0, 5.5 + (charging ? 0.8 + 0.6 * Math.sin(t * 0.8) : 0), 0, TAU)
  ctx.fill()
  ctx.restore()

  ctx.restore()
  hpBar(ctx, e)
}

function drawSentinel(ctx, e, t) {
  const f = e.hitT > 0
  const stun = e.state === 'stun'
  const berserk = e.phase >= 3
  const rage = e.phase >= 2
  const acc = f ? '#ffffff' : stun ? '#7d8798' : berserk ? '#ff3c3c' : rage ? '#ff8a5c' : '#ffb347'
  const accHot = f ? '#ffffff' : stun ? '#aab3c2' : berserk ? '#fff1a8' : rage ? '#ff5c3c' : '#ffe66d'
  const hi = f ? '#ffffff' : berserk ? '#ffe9df' : '#eef3fb'
  const mid = f ? '#ffffff' : berserk ? '#c27a6a' : '#8a99b0'
  const lo = f ? '#ffffff' : berserk ? '#3a1616' : '#2a3648'
  const dark = f ? '#ffffff' : berserk ? '#160a0a' : '#0d1522'

  // Quantum Dash afterimages: cyan engine echoes with a broken hex outline.
  if (Array.isArray(e.qClones) && e.qClones.length) {
    for (const c of e.qClones) {
      const k = Math.max(0, 1 - c.t / Math.max(1, c.life))
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = k * 0.45
      ctx.strokeStyle = '#7fe7ff'
      ctx.lineWidth = 2
      halo(ctx, c.x, c.y, 34, '#7fe7ff', k * 0.35)
      ctx.beginPath()
      ctx.arc(c.x, c.y, 30, 0, TAU)
      ctx.stroke()
      ctx.globalAlpha = k * 0.22
      ctx.fillStyle = '#7fe7ff'
      ctx.beginPath()
      ctx.arc(c.x, c.y, 24, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = k * 0.6
      ctx.strokeStyle = '#ffb36b'
      ctx.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + Math.PI / 6
        const px = c.x + Math.cos(a) * 31
        const py = c.y + Math.sin(a) * 31
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
      ctx.restore()
    }
  }

  ctx.save()
  ctx.translate(e.x, e.y)

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)'
  ctx.beginPath()
  ctx.ellipse(0, 32, 36, 9.5, 0, 0, TAU)
  ctx.fill()

  // Ground energy tether: a holographic ring that locks the Sentinel to the floor.
  ctx.save()
  ctx.globalAlpha = stun ? 0.16 : 0.36 + 0.14 * Math.sin(t * 0.12)
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.ellipse(0, 32, 40 + Math.sin(t * 0.08) * 2, 10.5, 0, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha *= 0.55
  ctx.setLineDash([5, 7])
  ctx.beginPath()
  ctx.ellipse(0, 32, 48, 12.5, 0, 0, TAU)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()

  // Core Overload: the reactor floods the shell with gold-orange light.
  if (e.state === 'overload' && !f && !stun) {
    const pul = 0.55 + 0.45 * Math.sin(t * 0.5)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.6 * pul
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 2.5
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(0, 0, 22 + i * 15 + Math.sin(t * 0.2 + i) * 3, 0, TAU)
      ctx.stroke()
    }
    if (typeof ctx.createRadialGradient === 'function') {
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 66)
      cg.addColorStop(0, `rgba(255,255,255,${0.5 * pul})`)
      cg.addColorStop(0.4, `rgba(255,200,90,${0.35 * pul})`)
      cg.addColorStop(1, 'rgba(255,120,40,0)')
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(0, 0, 66, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  // Quantum Dash: thruster flare and speed sheen.
  if (e.state === 'qdash' && !f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.6
    ctx.fillStyle = '#7fe7ff'
    ctx.beginPath()
    ctx.moveTo(-Math.cos(e.ang || 0) * 26 - 10, -Math.sin(e.ang || 0) * 26 - 8)
    ctx.lineTo(-Math.cos(e.ang || 0) * 44, -Math.sin(e.ang || 0) * 44)
    ctx.lineTo(-Math.cos(e.ang || 0) * 26 + 10, -Math.sin(e.ang || 0) * 26 + 8)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  // Rage bloom (50% HP): warm orange halo under the shell.
  if (rage && !berserk && !stun) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    if (typeof ctx.createRadialGradient === 'function') {
      const rg = ctx.createRadialGradient(0, 0, 12, 0, 0, 56)
      rg.addColorStop(0, 'rgba(255,138,92,0.20)')
      rg.addColorStop(0.6, 'rgba(255,179,71,0.08)')
      rg.addColorStop(1, 'rgba(255,138,92,0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(0, 0, 56, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  // Berserk aura (below 30% HP): pulsing red bloom behind the shell.
  if (berserk && !stun) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const aura = 0.3 + 0.16 * Math.sin(t * 0.35)
    if (typeof ctx.createRadialGradient === 'function') {
      const ag = ctx.createRadialGradient(0, 0, 10, 0, 0, 62)
      ag.addColorStop(0, `rgba(255,60,50,${aura})`)
      ag.addColorStop(0.55, `rgba(255,110,50,${aura * 0.42})`)
      ag.addColorStop(1, 'rgba(255,60,50,0)')
      ctx.fillStyle = ag
      ctx.beginPath()
      ctx.arc(0, 0, 62, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  // Spinning rotor blades with motion-blur arcs
  ctx.save()
  ctx.rotate(stun ? t * 0.01 : t * (berserk ? 0.17 : rage ? 0.11 : 0.05))
  ctx.save()
  ctx.globalAlpha = stun ? 0.15 : 0.32
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.5
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, 47, (i / 4) * TAU + 0.15, (i / 4) * TAU + 1.05)
    ctx.stroke()
  }
  ctx.restore()
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.strokeStyle = dark
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(30, 0)
    ctx.lineTo(36, 0)
    ctx.stroke()
    poly(ctx, [[35, -6], [48, -2.5], [48, 2.5], [35, 6], [38, 0]], steelGrad(ctx, 35, -6, 48, 6, hi, mid, lo), '#060b14', 1)
    ctx.fillStyle = acc
    ctx.fillRect(38, -4.6, 8, 1.6)
    ctx.fillStyle = accHot
    ctx.beginPath()
    ctx.arc(47, 0, 1.8, 0, TAU)
    ctx.fill()
  }
  // Rotor hubs with glowing bearings
  ctx.save()
  ctx.rotate(stun ? 0 : -t * (berserk ? 0.17 : rage ? 0.11 : 0.05))
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.fillStyle = f ? '#ffffff' : dark
    ctx.beginPath()
    ctx.arc(31.5, 0, 3.6, 0, TAU)
    ctx.fill()
    rivet(ctx, 31.5, 0, 1.4, f ? '#ffffff' : mid)
    ctx.save()
    ctx.fillStyle = stun ? '#55607a' : accHot
    ctx.globalAlpha = stun ? 0.4 : 0.65 + 0.3 * Math.sin(t * 0.3 + i)
    ctx.beginPath()
    ctx.arc(31.5, 0, 1.15, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()

  // Berserk form: a second, faster counter-rotating blade ring inside.
  if (berserk && !stun) {
    ctx.save()
    ctx.rotate(-t * 0.14)
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      poly(ctx, [[31, -3.6], [45, 0], [31, 3.6], [34, 0]], f ? '#ffffff' : '#ffd7c2', '#3a0a06', 1)
      ctx.fillStyle = '#ff6a4a'
      ctx.beginPath()
      ctx.arc(43.5, 0, 1.6, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()

  // Outer hex armor shell. In berserk form the six plates split apart and
  // glow red from the seams (form change).
  const outer = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    outer.push([Math.cos(a) * 33, Math.sin(a) * 33])
  }
  if (berserk && !f) {
    // glowing inner seam ring under the plates
    ctx.save()
    ctx.strokeStyle = `rgba(255,90,60,${0.6 + 0.3 * Math.sin(t * 0.3)})`
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 25.5, 0, TAU)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = 'rgba(255,70,50,0.16)'
    ctx.beginPath()
    ctx.arc(0, 0, 31, 0, TAU)
    ctx.fill()
    for (let i = 0; i < 6; i++) {
      const [x1, y1] = outer[i]
      const [x2, y2] = outer[(i + 1) % 6]
      const push = 2.6 + Math.sin(t * 0.26 + i * 1.3) * 1.4
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2
      const d = Math.hypot(mx, my) || 1
      const ux = mx / d
      const uy = my / d
      poly(
        ctx,
        [
          [x1 + ux * push * 0.5, y1 + uy * push * 0.5],
          [x2 + ux * push * 0.5, y2 + uy * push * 0.5],
          [x2 * 0.84 + ux * push * 0.15, y2 * 0.84 + uy * push * 0.15],
          [x1 * 0.84 + ux * push * 0.15, y1 * 0.84 + uy * push * 0.15]
        ],
        steelGrad(ctx, x1, y1, x2, y2, hi, mid, lo),
        '#1a0505',
        1.4
      )
      // jagged crack across each plate
      ctx.strokeStyle = 'rgba(255,120,80,0.75)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x1 * 0.93 + ux * push, y1 * 0.93 + uy * push)
      ctx.lineTo(mx * 0.93 + ux * push + 2, my * 0.93 + uy * push - 2)
      ctx.lineTo(x2 * 0.93 + ux * push, y2 * 0.93 + uy * push)
      ctx.stroke()
    }
    for (let i = 0; i < 6; i++) rivet(ctx, outer[i][0] * 0.86, outer[i][1] * 0.86, 2, '#2a0b0b')
  } else if (berserk) {
    poly(ctx, outer, '#ffffff', '#060b14', 2)
  } else {
    poly(ctx, outer, steelGrad(ctx, -33, -33, 33, 33, hi, mid, lo), '#060b14', 2)
    for (let i = 0; i < 6; i++) {
      const [x1, y1] = outer[i]
      const [x2, y2] = outer[(i + 1) % 6]
      panelLine(ctx, x1 * 0.94, y1 * 0.94, x2 * 0.94, y2 * 0.94, 0.35)
      rivet(ctx, x1 * 0.86, y1 * 0.86, 2, '#0b1220')
    }
  }

  // Bevel ring with glowing energy channel
  const bevel = outer.map(([x, y]) => [x * 0.84, y * 0.84])
  poly(ctx, bevel, f ? '#ffffff' : '#182234', '#070d18', 1.5)
  ctx.save()
  ctx.strokeStyle = acc
  ctx.globalAlpha = stun ? 0.35 : 0.75 + 0.25 * Math.sin(t * 0.18)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const [x, y] = bevel[i]
    if (i === 0) ctx.moveTo(x * 0.9, y * 0.9)
    else ctx.lineTo(x * 0.9, y * 0.9)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.restore()

  // Energy conduits from the core to each shell vertex
  ctx.save()
  ctx.globalAlpha = stun ? 0.2 : 0.34 + 0.2 * Math.sin(t * 0.22)
  ctx.strokeStyle = acc
  ctx.lineWidth = 1.1
  for (let i = 0; i < 6; i++) {
    const [x, y] = outer[i]
    ctx.beginPath()
    ctx.moveTo(x * 0.62, y * 0.62)
    ctx.lineTo(x * 0.8, y * 0.8)
    ctx.stroke()
  }
  ctx.restore()

  // Armored collar ring with six locking clamps
  ctx.save()
  ctx.strokeStyle = f ? '#ffffff' : mid
  ctx.globalAlpha = 0.85
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, 24.5, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6
    ctx.fillStyle = f ? '#ffffff' : dark
    ctx.save()
    ctx.translate(Math.cos(a) * 24.5, Math.sin(a) * 24.5)
    ctx.rotate(a)
    ctx.fillRect(-2.2, -3, 4.4, 6)
    ctx.restore()
    ctx.fillStyle = f ? '#ffffff' : acc
    ctx.globalAlpha = stun ? 0.3 : 0.7
    ctx.beginPath()
    ctx.arc(Math.cos(a) * 27.5, Math.sin(a) * 27.5, 1.2, 0, TAU)
    ctx.fill()
    ctx.globalAlpha = 0.85
  }
  ctx.restore()

  // Inner armored core housing
  const coreHex = outer.map(([x, y]) => [x * 0.58, y * 0.58])
  poly(ctx, coreHex, steelGrad(ctx, -20, -20, 20, 20, hi, mid, lo), '#060b14', 1.5)
  const coreIn = outer.map(([x, y]) => [x * 0.45, y * 0.45])
  poly(ctx, coreIn, f ? '#ffffff' : '#0b1322', mid, 1)

  // Armor fins on top corners
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 15, -29.5], [s * 23, -40], [s * 9, -31]], f ? '#ffffff' : steelGrad(ctx, s * 9, -31, s * 23, -40, hi, mid, lo), '#060b14', 1)
    ctx.fillStyle = stun ? '#55607a' : accHot
    ctx.beginPath()
    ctx.arc(s * 23, -40, 2, 0, TAU)
    ctx.fill()
  }

  // Berserk form: jagged crown horns on top and side spikes
  if (berserk && !f) {
    for (const s of [-1, 1]) {
      poly(ctx, [[s * 9, -31], [s * 17, -49], [s * 22, -29]], steelGrad(ctx, s * 9, -31, s * 17, -49, hi, mid, lo), '#1a0505', 1.2)
      poly(ctx, [[s * 27, -19], [s * 44, -27], [s * 31, -11]], steelGrad(ctx, s * 27, -19, s * 44, -27, hi, mid, lo), '#1a0505', 1.2)
      ctx.fillStyle = '#ffb36b'
      ctx.beginPath()
      ctx.arc(s * 17, -49, 1.8, 0, TAU)
      ctx.fill()
    }
  }

  // Heat vents (glow in rage phase)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.save()
      ctx.translate(s * (15 + i * 3.2), 12 - i * 1.2)
      ctx.rotate(s * 0.45)
      ctx.fillStyle = rage && !stun ? acc : dark
      if (rage && !stun) {
        ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 0.4 + i)
      } else {
        ctx.globalAlpha = 0.85
      }
      ctx.fillRect(-1.2, -3.5, 2.4, 7)
      ctx.restore()
    }
  }

  // Outer iris ring with tick marks
  ctx.save()
  ctx.strokeStyle = stun ? '#3a455c' : accHot
  ctx.globalAlpha = stun ? 0.35 : 0.75
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, 0, 15.5, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (stun ? 0 : t * 0.02)
    ctx.globalAlpha = stun ? 0.25 : i % 3 === 0 ? 0.9 : 0.45
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 16.2, Math.sin(a) * 16.2)
    ctx.lineTo(Math.cos(a) * (i % 3 === 0 ? 20 : 18.2), Math.sin(a) * (i % 3 === 0 ? 20 : 18.2))
    ctx.stroke()
  }
  ctx.restore()

  // Rotating iris ticks
  const eye = stun ? '#5d6880' : e.wind > 0 ? '#ff5268' : accHot
  ctx.save()
  ctx.rotate(stun ? 0 : t * 0.03)
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8)
    ctx.fillStyle = stun ? '#3a455c' : acc
    ctx.globalAlpha = 0.75
    ctx.fillRect(-1.3, -16.5, 2.6, 4.2)
  }
  ctx.restore()

  // Lens housing
  ctx.fillStyle = dark
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = mid
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(0, 0, 13, 0, TAU)
  ctx.stroke()

  // Reactor lens
  ctx.save()
  const lensR = berserk ? 12 : 10.5
  const lg = ctx.createRadialGradient(-2, -2.5, 1, 0, 0, lensR)
  lg.addColorStop(0, '#ffffff')
  lg.addColorStop(0.36, eye)
  lg.addColorStop(1, stun ? '#141a26' : berserk ? '#4a0808' : rage ? '#3a1008' : '#2a1a04')
  ctx.fillStyle = f ? '#ffffff' : lg
  ctx.beginPath()
  ctx.arc(0, 0, lensR + (stun ? 0 : Math.sin(t * 0.2) * 0.8), 0, TAU)
  ctx.fill()
  halo(ctx, 0, 0, lensR * 2.1, eye, stun ? 0.18 : 0.5)
  ctx.restore()
  // Berserk form: crackling red arcs jumping between horns and shell
  if (berserk && !stun) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#ffd0c0'
    ctx.lineWidth = 1.2
    for (let i = 0; i < 3; i++) {
      const a0 = t * 0.09 + (i * TAU) / 3
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 0.5 + i * 2)
      ctx.beginPath()
      for (let j = 0; j < 5; j++) {
        const a = a0 + j * 0.22
        const rr = 30 + (j % 2 ? 13 : 6) + Math.sin(t * 0.3 + j + i) * 2
        const px = Math.cos(a) * rr
        const py = Math.sin(a) * rr
        if (j === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  // Scanning pupil slit
  ctx.save()
  ctx.translate(Math.sin(t * 0.06) * 2.2, 0)
  ctx.fillStyle = f ? '#ffffff' : '#05080f'
  ctx.fillRect(-2.2, -8, 4.4, 16)
  ctx.fillStyle = f ? '#ffffff' : eye
  ctx.globalAlpha = stun ? 0.3 : 0.85
  ctx.fillRect(-0.9, -6.5, 1.8, 13)
  ctx.restore()

  // Glass highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, 0, 11.5, Math.PI * 1.08, Math.PI * 1.45)
  ctx.stroke()

  // Plasma Breaker: a giant plasma blade unfolds along the aim line.
  if (e.state === 'breaker' || (e.fx && e.fx.kind === 'breaker')) {
    const isStrike = e.fx && e.fx.kind === 'breaker'
    const ang = isStrike ? e.fx.ang : e.ang || 0
    const grow = isStrike ? Math.max(0.25, 1 - e.fx.t / e.fx.life) : Math.min(1, 0.25 + e.t / 30)
    const len = (isStrike ? 300 : 110) * grow
    ctx.save()
    ctx.rotate(ang)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = isStrike ? 0.85 : 0.7
    ctx.fillStyle = '#ff6a4a'
    ctx.beginPath()
    ctx.moveTo(22, -10)
    ctx.lineTo(len, 0)
    ctx.lineTo(22, 10)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.moveTo(22, -5.5)
    ctx.lineTo(len - 8, 0)
    ctx.lineTo(22, 5.5)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(22, -2)
    ctx.lineTo(len - 16, 0)
    ctx.lineTo(22, 2)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#fff3c4'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(28, -5)
    ctx.lineTo(len * 0.55, 4)
    ctx.lineTo(len * 0.8, -4)
    ctx.lineTo(len * 0.92, 2)
    ctx.stroke()
    ctx.restore()
  }

  // Breaker release arc: a scorching crescent washing across the corridor.
  if (e.fx && e.fx.kind === 'breaker') {
    const fxk = Math.min(1, e.fx.t / e.fx.life)
    const a0 = e.fx.ang - 0.75 + fxk * 0.4
    const a1 = e.fx.ang + 1.0
    const rr = 140 + fxk * 70
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = (1 - fxk) * 0.72
    ctx.strokeStyle = '#ffb36b'
    ctx.lineWidth = 26 * (1 - fxk)
    ctx.beginPath()
    ctx.arc(0, 0, rr, a0, a1)
    ctx.stroke()
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 10 * (1 - fxk)
    ctx.beginPath()
    ctx.arc(0, 0, rr, a0, a1)
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3 * (1 - fxk)
    ctx.beginPath()
    ctx.arc(0, 0, rr, a0, a1)
    ctx.stroke()
    ctx.restore()
  }

  // Core Overload shockwave: two expanding fire rings.
  if (e.fx && e.fx.kind === 'overload') {
    const fxk = Math.min(1, e.fx.t / e.fx.life)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = (1 - fxk) * 0.8
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 7 * (1 - fxk)
    ctx.beginPath()
    ctx.arc(0, 0, 18 + fxk * e.fx.r, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3 * (1 - fxk)
    ctx.beginPath()
    ctx.arc(0, 0, 10 + fxk * e.fx.r * 0.7, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  // Sentinel Barrage: shoulder rail pods deploy with hot muzzles.
  if (e.state === 'barrage' && !f) {
    const podGlow = 0.6 + 0.4 * Math.sin(t * 0.6)
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.translate(s * 35, -6)
      ctx.fillStyle = dark
      ctx.strokeStyle = acc
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(s * 4, -13)
      ctx.lineTo(s * 16, -9)
      ctx.lineTo(s * 16, 9)
      ctx.lineTo(s * 4, 13)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffb36b'
      for (let j = -1; j <= 1; j++) ctx.fillRect(s * 15, j * 5 - 1.4, 3, 2.8)
      ctx.restore()
    }
  }

  if (stun) {
    ctx.strokeStyle = '#ffe66d'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const a = t * 0.15 + (i * TAU) / 3
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 26, -40 + Math.sin(a) * 5, 3, 0, TAU)
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawWarden(ctx, e, t) {
  const f = e.hitT > 0
  const hover = Math.sin(t * 0.07) * 5
  const phase = e.phase || 1
  const rage = phase >= 3
  const berserk = phase >= 4
  const casting =
    e.state === 'umbra' ||
    e.state === 'phaseup' ||
    e.state === 'void' ||
    e.state === 'hand' ||
    e.state === 'strike' ||
    e.state === 'lance' ||
    e.state === 'rain' ||
    e.state === 'voidslash' ||
    e.state === 'phantomrush' ||
    e.state === 'chain' ||
    e.state === 'prisonCharge' ||
    e.state === 'prisonCollapse'
  const shifting = e.state === 'shift' || e.state === 'phantomrush'
  const formScale = typeof e.formScale === 'number' && e.formScale > 0 ? e.formScale : 1
  const main = f ? '#ffffff' : berserk ? '#ff4060' : rage ? '#ff7a9c' : '#b79cff'
  const mainHi = f ? '#ffffff' : berserk ? '#ffd0d8' : rage ? '#ffd0e4' : '#f2ecff'
  const glow = f ? '#ffffff' : berserk ? '#c06bff' : rage ? '#9b6bff' : '#7f5bff'
  const robe = f ? '#ffffff' : berserk ? '#150a1e' : rage ? '#0f0b22' : '#0b0e1c'
  const robeHi = f ? '#ffffff' : berserk ? '#3a1648' : rage ? '#241a4a' : '#1a2040'
  const trim = f ? '#ffffff' : berserk ? '#ff6a8a' : rage ? '#d7b8ff' : '#e8e2ff'

  // Shadow Strike afterimages: dark cloaked silhouettes left along the path.
  if (Array.isArray(e.clones) && e.clones.length) {
    for (const c of e.clones) {
      const k = Math.max(0, 1 - c.t / Math.max(1, c.life))
      ctx.save()
      ctx.translate(c.x, c.y + 1)
      ctx.scale(c.facing || 1, 1)
      ctx.globalAlpha = k * 0.55
      ctx.fillStyle = '#1a0830'
      ctx.strokeStyle = '#c06bff'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(-15, -27)
      ctx.lineTo(15, -27)
      ctx.lineTo(27, 16)
      ctx.lineTo(33, 40)
      ctx.lineTo(18, 32)
      ctx.lineTo(8, 44)
      ctx.lineTo(0, 34)
      ctx.lineTo(-8, 44)
      ctx.lineTo(-18, 32)
      ctx.lineTo(-33, 40)
      ctx.lineTo(-27, 16)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ff6ad5'
      ctx.fillRect(-5, -32, 3.6, 3.6)
      ctx.fillRect(2, -32, 3.6, 3.6)
      ctx.restore()
    }
  }

  ctx.save()
  const executing = e.state === 'exec'
  if (shifting) ctx.globalAlpha = 0.62 + 0.24 * Math.sin(t * 0.9)
  if (executing) {
    // Jailer Execution: the Warden sinks to its knees and fades in the last phase.
    const ex = e.jailerExecution || 0
    const sink = Math.min(22, 6 + ex * 0.35)
    if (ex > JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse) {
      const k = Math.min(1, (ex - (JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse)) / JAILER_EXECUTION.disintegrate)
      ctx.globalAlpha = Math.max(0, 1 - k)
    }
    ctx.translate(e.x, e.y + sink)
    ctx.scale(1, 1 - Math.min(0.18, ex * 0.002))
  } else {
    ctx.translate(e.x, e.y + (shifting ? Math.sin(t * 0.5) * 2 : hover))
  }
  // Second form: the whole body is drawn at exactly 1.4x.
  if (formScale !== 1) ctx.scale(formScale, formScale)

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)'
  ctx.beginPath()
  ctx.ellipse(0, 40 - (shifting ? 0 : hover), 34, 9, 0, 0, TAU)
  ctx.fill()

  // Shadow aura: a dark violet bloom that grows as the Warden loses control.
  if (!f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    if (typeof ctx.createRadialGradient === 'function') {
      const a = (berserk ? 0.34 : rage ? 0.24 : 0.16) + 0.08 * Math.sin(t * 0.12)
      const rad = berserk ? 76 : 58
      const g = ctx.createRadialGradient(0, 2, 6, 0, 2, rad)
      g.addColorStop(0, `rgba(150,80,255,${a})`)
      g.addColorStop(0.5, `rgba(255,60,110,${a * 0.4})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 2, rad, 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }

  // Dimensional Prison: a caged halo while charging, a violet-red mantle
  // while the barrier is held, and unstable flicker during the collapse.
  if (e.state === 'prisonCharge' || e.prisonActive || e.state === 'prisonCollapse') {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const collapsing = e.state === 'prisonCollapse'
    const charging = e.state === 'prisonCharge'
    const k = charging ? Math.min(1, (e.t || 0) / JAILER.prison.charge) : 1
    const flick = collapsing ? 0.4 + 0.4 * Math.abs(Math.sin(t * 0.9)) : 0.55 + 0.25 * Math.sin(t * 0.14)
    ctx.globalAlpha = flick
    halo(ctx, 0, -4, 52 + k * 34, '200,90,255', 0.75)
    if (!charging && !collapsing) halo(ctx, 0, -4, 30, '255,64,96', 0.6)
    ctx.strokeStyle = collapsing ? '#ff6a8a' : '#e2b6ff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -4, 34 + k * 22, t * 0.09, t * 0.09 + Math.PI * 1.4)
    ctx.stroke()
    ctx.strokeStyle = collapsing ? '#9b6bff' : '#ff4060'
    ctx.beginPath()
    ctx.arc(0, -4, 24 + k * 14, -t * 0.11, -t * 0.11 + Math.PI * 1.1)
    ctx.stroke()
    // Converging motes during the charge.
    if (charging) {
      for (let i = 0; i < 6; i++) {
        const a = t * 0.1 + i * 1.047
        const rr = 80 - k * 44
        ctx.fillStyle = i % 2 ? '#ff6a8a' : '#c06bff'
        ctx.fillRect(Math.cos(a) * rr - 2, -6 + Math.sin(a) * rr * 0.8 - 2, 4, 4)
      }
    }
    ctx.restore()
  }

  // Transformation burst: an erupting sphere of dark energy during phaseup.
  if (e.state === 'phaseup' && e.wind > 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const k = Math.min(1, (e.t || 0) / 110)
    const pr = 26 + k * 76 + Math.sin(t * 0.5) * 4
    ctx.globalAlpha = 0.42 + 0.3 * Math.sin(t * 0.6)
    ctx.strokeStyle = '#e2b6ff'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, -4, pr, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = '#ff4060'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -4, pr * 0.72, t * 0.04, t * 0.04 + Math.PI * 1.5)
    ctx.stroke()
    halo(ctx, 0, -4, pr * 0.62, '#c06bff', 0.55)
    halo(ctx, 0, -4, pr * 0.3, '#ffd0ff', 0.6)
    for (let i = 0; i < 8; i++) {
      const a = t * 0.06 + (i / 8) * TAU
      const r0 = pr * 0.55
      const r1 = pr * (1.05 + 0.1 * Math.sin(t * 0.4 + i))
      ctx.globalAlpha = 0.55
      ctx.strokeStyle = i % 2 ? '#ff4060' : '#c06bff'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r0, -4 + Math.sin(a) * r0 * 0.9)
      ctx.lineTo(Math.cos(a) * r1, -4 + Math.sin(a) * r1 * 0.9)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Rotating rune circle anchored on the floor under the Warden
  ctx.save()
  ctx.translate(0, 34)
  ctx.scale(1, 0.4)
  ctx.rotate(t * (berserk ? 0.05 : 0.025))
  ctx.strokeStyle = glow
  ctx.globalAlpha = berserk ? 0.72 : 0.45
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 40, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha *= 0.7
  ctx.lineWidth = 1.4
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([5, 9])
  ctx.beginPath()
  ctx.arc(0, 0, 30, 0, TAU)
  ctx.stroke()
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([])
  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.rotate((i / 6) * TAU)
    poly(ctx, [[34, -3], [40, 0], [34, 3]], glow)
    ctx.restore()
  }
  ctx.restore()

  // Shadow tendrils spilling out from under the cloak
  const nT = berserk ? 9 : rage ? 7 : 5
  for (let i = 0; i < nT; i++) {
    const u = nT === 1 ? 0 : i / (nT - 1) - 0.5
    const sway = Math.sin(t * 0.08 + i * 1.7) * 5
    const bx = u * 40
    ctx.save()
    ctx.globalAlpha = berserk ? 0.55 : 0.34
    ctx.fillStyle = i % 2 ? glow : robeHi
    ctx.beginPath()
    ctx.moveTo(bx - 5, 30)
    ctx.quadraticCurveTo(bx + sway * 0.5, 46, bx + sway + u * 14, 58 + (i % 3) * 4)
    ctx.quadraticCurveTo(bx + sway * 0.4 + 5, 44, bx + 6, 30)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  // Broken halo crown behind the head
  ctx.save()
  ctx.translate(0, -40)
  ctx.scale(1, 0.32)
  ctx.rotate(-t * 0.04)
  ctx.strokeStyle = berserk ? '#ff6a8a' : trim
  ctx.globalAlpha = 0.8
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, 28, 0.2, Math.PI - 0.2)
  ctx.stroke()
  ctx.globalAlpha = 0.42
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, 0, 38, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()
  ctx.restore()

  // Robe body (layered silhouette with a tattered hem)
  halo(ctx, 0, 4, berserk ? 72 : 58, glow, berserk ? 0.5 : 0.35)
  poly(
    ctx,
    [[-15, -27], [15, -27], [27, 16], [33, 40], [18, 32], [8, 44], [0, 34], [-8, 44], [-18, 32], [-33, 40], [-27, 16]],
    f ? '#ffffff' : robe,
    main,
    2
  )

  // Inner robe panel with dark folds
  poly(ctx, [[-10, -25], [10, -25], [16, 10], [8, 30], [0, 22], [-8, 30], [-16, 10]], f ? '#ffffff' : robeHi)
  poly(ctx, [[-5, -23], [5, -23], [8, 0], [0, 10], [-8, 0]], f ? '#ffffff' : berserk ? '#4a1250' : '#171c36', trim, 1)

  // Robe trim lines
  ctx.save()
  ctx.strokeStyle = trim
  ctx.globalAlpha = 0.6
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-14, -18)
  ctx.lineTo(-23, 30)
  ctx.moveTo(14, -18)
  ctx.lineTo(23, 30)
  ctx.moveTo(-22, 26)
  ctx.lineTo(-14, 22)
  ctx.moveTo(22, 26)
  ctx.lineTo(14, 22)
  ctx.stroke()
  ctx.restore()

  // Chest sigil (nested diamonds)
  ctx.save()
  ctx.translate(0, -6)
  ctx.rotate(Math.PI / 4)
  ctx.strokeStyle = berserk ? '#ff8fa8' : trim
  ctx.lineWidth = 1.5
  ctx.strokeRect(-5, -5, 10, 10)
  ctx.strokeRect(-2.5, -2.5, 5, 5)
  ctx.restore()

  // Shoulder pauldrons (with spikes once enraged)
  for (const s of [-1, 1]) {
    poly(
      ctx,
      [[s * 13, -25], [s * 24, -22], [s * 26, -13], [s * 15, -16]],
      steelGrad(ctx, s * 13, -25, s * 26, -13, mainHi, main, robe),
      '#06040c',
      1.2
    )
    if (rage) {
      poly(
        ctx,
        [[s * 22, -21], [s * (berserk ? 37 : 31), -33], [s * 26, -16]],
        steelGrad(ctx, s * 22, -21, s * 36, -33, mainHi, main, robe),
        '#06040c',
        1
      )
    }
  }

  // Neck shadow
  ctx.fillStyle = f ? '#ffffff' : '#080610'
  ctx.fillRect(-5, -30, 10, 7)

  // Mask: dark hood around a pale faceplate
  poly(ctx, [[-8, -41], [8, -41], [11, -33], [7, -25], [-7, -25], [-11, -33]], f ? '#ffffff' : berserk ? '#2a0e22' : '#141226', trim, 1.4)
  poly(ctx, [[-6, -39], [6, -39], [8, -33], [5, -27], [-5, -27], [-8, -33]], f ? '#ffffff' : '#e8eef9', '#05070c', 1)
  ctx.fillStyle = f ? '#ffffff' : '#05070c'
  ctx.fillRect(-6, -35, 12, 2.2)

  // Glowing eyes
  const eyeCol = f
    ? '#ffffff'
    : e.wind > 0 || casting
      ? berserk
        ? '#ffffff'
        : '#ff6ad5'
      : berserk
        ? '#ff4060'
        : rage
          ? '#ff7a9c'
          : '#c9a8ff'
  ctx.save()
  ctx.fillStyle = eyeCol
  halo(ctx, 0, -31, berserk ? 20 : 14, eyeCol, 0.45)
  ctx.fillRect(-5, -32.5, 3.4, 3.4)
  ctx.fillRect(1.6, -32.5, 3.4, 3.4)
  ctx.restore()

  // Crack across the mask once the final order breaks
  if (rage) {
    ctx.save()
    ctx.strokeStyle = berserk ? '#ff6a8a' : '#c9a8ff'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-1, -39)
    ctx.lineTo(1.5, -34)
    ctx.lineTo(-1, -29)
    ctx.stroke()
    ctx.restore()
  }

  // Crown horns
  const crown = berserk ? 5 : rage ? 3 : 2
  for (let i = 0; i < crown; i++) {
    const u = crown === 1 ? 0 : i / (crown - 1) - 0.5
    const hh = (berserk ? 16 : 11) - Math.abs(u) * 10
    poly(
      ctx,
      [[u * 12 - 2.4, -41], [u * 15, -41 - hh], [u * 12 + 2.4, -41]],
      steelGrad(ctx, u * 12 - 2, -41, u * 15, -41 - hh, mainHi, main, robe),
      '#06040c',
      1
    )
  }

  // Floating blades orbiting the body
  const blades = berserk ? 6 : rage ? 4 : 3
  for (let i = 0; i < blades; i++) {
    const a = t * (berserk ? 0.075 : 0.05) + (i * TAU) / blades
    const orbit = Math.sin(t * 0.06 + i) * 6
    const bx = Math.cos(a) * (berserk ? 52 : 44)
    const by = Math.sin(a) * (berserk ? 22 : 14) + 2 + orbit
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    poly(ctx, [[0, -11], [4, -2], [2, 8], [0, 12], [-2, 8], [-4, -2]], f ? '#ffffff' : berserk ? '#3a0a22' : '#1a1236', main, 1.2)
    ctx.fillStyle = berserk ? '#ffd0d8' : mainHi
    ctx.globalAlpha = 0.85
    ctx.fillRect(-0.8, -9, 1.6, 13)
    ctx.restore()
  }

  // Casting orb: both hands gather a vortex of shadow between them
  if (casting && !f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const pulse = 0.7 + 0.3 * Math.sin(t * 0.4)
    if (typeof ctx.createRadialGradient === 'function') {
      const g = ctx.createRadialGradient(0, 6, 1, 0, 6, 22)
      g.addColorStop(0, `rgba(255,255,255,${0.9 * pulse})`)
      g.addColorStop(0.35, `rgba(192,107,255,${0.75 * pulse})`)
      g.addColorStop(1, 'rgba(60,20,120,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 6, 22, 0, TAU)
      ctx.fill()
    }
    ctx.strokeStyle = '#e2b6ff'
    ctx.lineWidth = 1.4
    for (let i = 0; i < 3; i++) {
      const a0 = t * 0.22 + (i * TAU) / 3
      ctx.globalAlpha = 0.7
      ctx.beginPath()
      ctx.arc(0, 6, 12 + i * 3.5, a0, a0 + 1.9)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Shadow Hand: the summoned claw crashing down on the target.
  if (e.hand && e.hand.hit) {
    const h = e.hand
    const strikeK = Math.min(1, (h.strike || 1) / 10)
    const fadeK = h.strike > 18 ? Math.max(0, 1 - (h.strike - 18) / 10) : 1
    ctx.save()
    ctx.globalAlpha *= fadeK
    drawShadowHandArt(ctx, h.x - e.x, h.y - e.y - (shifting ? 0 : hover), h.ang, 1, strikeK, t)
    ctx.restore()
  }

  // Dark Void / Shadow Strike channel: a collapsing orb of negative light
  // floats above the Warden's hands while the skill winds up.
  if ((e.state === 'void' || e.state === 'strike') && !f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const pul = 0.65 + 0.35 * Math.sin(t * 0.45)
    if (typeof ctx.createRadialGradient === 'function') {
      const g = ctx.createRadialGradient(0, -42, 1, 0, -42, 20)
      g.addColorStop(0, `rgba(255,255,255,${0.7 * pul})`)
      g.addColorStop(0.35, `rgba(176,107,255,${0.56 * pul})`)
      g.addColorStop(0.72, 'rgba(60,14,110,0.28)')
      g.addColorStop(1, 'rgba(10,2,24,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, -42, 20, 0, TAU)
      ctx.fill()
    }
    ctx.strokeStyle = '#e2b6ff'
    ctx.lineWidth = 1.2
    for (let i = 0; i < 3; i++) {
      const a0 = -t * 0.2 + (i * TAU) / 3
      ctx.globalAlpha = 0.6
      ctx.beginPath()
      ctx.arc(0, -42, 10 + i * 2.6, a0, a0 + 1.7)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Berserk form: dark flames licking up from the torn hem
  if (berserk && !f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 7; i++) {
      const u = (i / 6 - 0.5) * 2
      const bx = u * 26
      const fh = 12 + Math.sin(t * 0.3 + i * 1.9) * 6
      ctx.globalAlpha = 0.5
      ctx.fillStyle = i % 2 ? '#ff4060' : '#c06bff'
      ctx.beginPath()
      ctx.moveTo(bx - 4, 38)
      ctx.quadraticCurveTo(bx + Math.sin(t * 0.4 + i) * 4, 38 - fh * 0.6, bx + u * 4, 38 - fh)
      ctx.quadraticCurveTo(bx + 4, 38 - fh * 0.3, bx + 4, 38)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  // Second form armor plates: a hovering shell of dark crystals while the
  // virtual armor bar still has points.
  if (berserk && e.armor > 0 && !f) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const frac = Math.max(0, Math.min(1, e.armor / Math.max(1, e.armorMax || 1)))
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t * 0.3)
    ctx.strokeStyle = '#c9a8ff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, -2, 40, -Math.PI * 0.78, -Math.PI * 0.22)
    ctx.stroke()
    for (let i = 0; i < 5; i++) {
      const on = i < Math.ceil(frac * 5)
      const a = Math.PI + Math.PI * (0.15 + (i / 4) * 0.7)
      const px = Math.cos(a) * 34
      const py = -6 + Math.sin(a) * 34
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(Math.PI / 4)
      ctx.globalAlpha = on ? 0.85 : 0.18
      ctx.fillStyle = on ? '#c9a8ff' : '#3c3363'
      ctx.fillRect(-4, -4, 8, 8)
      ctx.restore()
    }
    ctx.restore()
  }

  // Hắc Mang beams: violet-black lances flung from the body.
  if (Array.isArray(e.lanceFx) && e.lanceFx.length) {
    for (const l of e.lanceFx) {
      const k = Math.max(0, 1 - l.t / Math.max(1, l.life))
      ctx.save()
      ctx.rotate(l.ang)
      ctx.globalAlpha = k
      ctx.fillStyle = '#2a0a44'
      ctx.fillRect(18, -l.w * 0.62, l.len, l.w * 1.24)
      ctx.fillStyle = '#7a3cff'
      ctx.fillRect(18, -l.w * 0.42, l.len, l.w * 0.84)
      ctx.fillStyle = '#e2b6ff'
      ctx.fillRect(20, -l.w * 0.2, l.len, l.w * 0.4)
      ctx.fillStyle = '#ffffff'
      ctx.globalAlpha = k * 0.9
      ctx.fillRect(20, -l.w * 0.08, l.len * (0.5 + 0.5 * k), l.w * 0.16)
      // Forked tip
      ctx.globalAlpha = k * 0.8
      ctx.fillStyle = '#c06bff'
      ctx.beginPath()
      ctx.moveTo(18 + l.len, -l.w * 0.5)
      ctx.lineTo(18 + l.len + 26, 0)
      ctx.lineTo(18 + l.len, l.w * 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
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

/** Death pool for the Warden's shadow skill: violet sigil, swallows light. */
function drawUmbraPool(ctx, z, t) {
  const prog = Math.max(0, Math.min(1, 1 - z.t / Math.max(1, z.max)))
  const k = 0.35 + 0.25 * Math.sin(t * 0.5)
  ctx.save()
  ctx.translate(z.x, z.y)

  // Dark body that deepens as the eruption nears
  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, z.r)
    g.addColorStop(0, `rgba(20,4,36,${0.42 + prog * 0.34})`)
    g.addColorStop(0.6, `rgba(64,20,118,${0.26 + prog * 0.22})`)
    g.addColorStop(1, 'rgba(20,4,36,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(64,20,118,${0.2 + prog * 0.2})`
  }
  ctx.beginPath()
  ctx.arc(0, 0, z.r, 0, TAU)
  ctx.fill()

  // Outer rim and closing inner ring
  ctx.strokeStyle = `rgba(192,107,255,${0.55 + k * 0.35})`
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, z.r, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = `rgba(255,106,213,${0.5 + prog * 0.4})`
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, 0, z.r * prog, 0, TAU)
  ctx.stroke()

  // Rotating rune spokes
  ctx.save()
  ctx.rotate(t * 0.03)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    ctx.strokeStyle = `rgba(226,182,255,${0.35 + prog * 0.45})`
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * z.r * 0.52, Math.sin(a) * z.r * 0.52)
    ctx.lineTo(Math.cos(a) * z.r * 0.92, Math.sin(a) * z.r * 0.92)
    ctx.stroke()
    ctx.fillStyle = `rgba(255,106,213,${0.5 + prog * 0.4})`
    ctx.beginPath()
    ctx.arc(Math.cos(a) * z.r * 0.96, Math.sin(a) * z.r * 0.96, 2.2, 0, TAU)
    ctx.fill()
  }
  ctx.restore()

  // Shadow hands / spikes rising around the edge as it charges
  const spikes = 9
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * TAU + Math.sin(t * 0.04 + i) * 0.12
    const rise = (6 + prog * 16) * (0.6 + 0.4 * Math.sin(t * 0.08 + i * 2))
    const cx = Math.cos(a) * z.r * 0.86
    const cy = Math.sin(a) * z.r * 0.86
    ctx.fillStyle = `rgba(26,6,46,${0.55 + prog * 0.3})`
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a + 1.4) * 5, cy + Math.sin(a + 1.4) * 5)
    ctx.lineTo(cx + Math.cos(a) * rise, cy + Math.sin(a) * rise - 2)
    ctx.lineTo(cx + Math.cos(a - 1.4) * 5, cy + Math.sin(a - 1.4) * 5)
    ctx.closePath()
    ctx.fill()
  }

  // Swirling inner arcs
  ctx.strokeStyle = `rgba(155,107,255,${0.4 + prog * 0.3})`
  ctx.lineWidth = 1.3
  for (let i = 0; i < 3; i++) {
    const a0 = t * 0.06 + (i * TAU) / 3
    ctx.beginPath()
    ctx.arc(0, 0, z.r * (0.34 + i * 0.14), a0, a0 + 1.4)
    ctx.stroke()
  }
  ctx.restore()
}

/** Dark Void: a collapsible gravity well that bends the arena around it. */
function drawDarkVoid(ctx, z, t) {
  const life = Math.max(1, z.life)
  const form = Math.min(1, z.t / Math.max(1, z.form || 30))
  const collapseLen = z.collapse || 30
  const collapseK = Math.max(0, Math.min(1, (z.t - (life - collapseLen)) / collapseLen))
  const easeForm = 1 - Math.pow(1 - form, 2.2)
  const r = z.r * (0.12 + 0.88 * easeForm) * (1 - collapseK * 0.6)
  const fadeIn = Math.min(1, z.t / 9)
  if (r < 2) return

  ctx.save()
  ctx.translate(z.x, z.y)

  // Warped space ripples around the event horizon.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) {
    const rr = z.r * (1.28 + i * 0.2) + Math.sin(t * 0.08 + i * 1.4) * 4
    ctx.strokeStyle = `rgba(155,107,255,${(0.12 + 0.08 * Math.sin(t * 0.07 + i)) * fadeIn * (1 - collapseK * 0.5)})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.ellipse(0, 0, rr, rr * 0.62, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()

  // The well itself: light falls into a deep violet-black core.
  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r)
    g.addColorStop(0, `rgba(4,1,10,${0.95 * fadeIn})`)
    g.addColorStop(0.35, `rgba(16,4,34,${0.85 * fadeIn})`)
    g.addColorStop(0.7, `rgba(66,22,124,${0.5 * fadeIn})`)
    g.addColorStop(1, 'rgba(40,10,80,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(16,4,34,${0.8 * fadeIn})`
  }
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()

  // Accretion arcs spiral into the core.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 5; i++) {
    const rr = r * (0.28 + i * 0.15)
    const a0 = t * (0.045 + i * 0.006) + i * 1.3
    ctx.strokeStyle = `rgba(${i % 2 ? '255,106,213' : '192,107,255'},${(0.55 - i * 0.07) * fadeIn})`
    ctx.lineWidth = 2.2 - i * 0.25
    ctx.beginPath()
    ctx.arc(0, 0, rr, a0, a0 + 1.45)
    ctx.stroke()
  }
  ctx.restore()

  // Swallowed dust and light pulled inward toward the singularity.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 16; i++) {
    const ph = (t * 0.011 * (0.6 + (i % 4) * 0.16) + i * 0.137) % 1
    const u = 1 - ph
    const a = i * 2.39 + ph * 2.4
    const rad = r * (1.4 - 1.15 * (1 - ph)) * (0.75 + ((i * 37) % 23) / 23 * 0.35)
    const px = Math.cos(a) * rad
    const py = Math.sin(a) * rad * 0.82
    const sz = 1.2 + (i % 3) * 0.8
    ctx.globalAlpha = Math.min(1, u * 1.5) * (0.25 + 0.55 * u) * fadeIn
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#e2b6ff' : '#9b6bff'
    ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz)
  }
  ctx.restore()

  // Event horizon rim with rotating rune ticks.
  ctx.strokeStyle = `rgba(226,182,255,${(0.55 + 0.25 * Math.sin(t * 0.12)) * fadeIn})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - t * 0.02
    ctx.strokeStyle = `rgba(255,106,213,${0.5 * fadeIn})`
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9)
    ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98)
    ctx.stroke()
  }

  // Collapse warning: a bright ring snaps shut before the burst.
  if (collapseK > 0) {
    const cr = r * (1 - collapseK * 0.3)
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.5 * collapseK})`
    ctx.lineWidth = 2 + collapseK * 3
    ctx.beginPath()
    ctx.arc(0, 0, cr, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = `rgba(255,106,213,${0.5 + 0.4 * collapseK})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, cr * (1 - collapseK * 0.55), 0, TAU)
    ctx.stroke()
  }

  // Formation flare while the well first opens.
  if (form < 1 && collapseK === 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = `rgba(192,107,255,${(1 - form) * 0.7})`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, z.r * (0.3 + form * 1.05), 0, TAU)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

/** Shared art for the Shadow Hand: dark palm + four clawed fingers. */
function drawShadowHandArt(ctx, x, y, ang, riseK, strikeK, t) {
  const flip = Math.cos(ang) < 0 ? -1 : 1
  const rise = Math.max(0, Math.min(1, riseK))
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip, 1)
  ctx.globalAlpha *= Math.min(1, 0.25 + rise * 0.85)
  // Rising from below the floor and leaning forward on the strike.
  ctx.translate(0, (1 - rise) * 52 + strikeK * 8)
  ctx.rotate(flip * (Math.sin(t * 0.07) * 0.06 + strikeK * 0.22))
  const S = 0.86 + strikeK * 0.26
  ctx.scale(S, S)

  const dark = '#0d0420'
  const mid = '#251044'
  const rim = '#c06bff'
  const claw = '#ff6ad5'

  halo(ctx, 0, -26, 62, rim, 0.4)
  ctx.strokeStyle = rim
  ctx.lineWidth = 1.7
  ctx.fillStyle = dark

  // Forearm emerging from the pool.
  ctx.beginPath()
  ctx.moveTo(-25, 34)
  ctx.quadraticCurveTo(-19, 8, -21, -10)
  ctx.lineTo(21, -10)
  ctx.quadraticCurveTo(19, 8, 25, 34)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = mid
  ctx.beginPath()
  ctx.moveTo(-12, 24)
  ctx.quadraticCurveTo(-9, 4, -10, -8)
  ctx.lineTo(10, -8)
  ctx.quadraticCurveTo(9, 4, 12, 24)
  ctx.closePath()
  ctx.fill()

  // Palm.
  ctx.fillStyle = dark
  ctx.beginPath()
  ctx.ellipse(0, -20, 30, 22, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()

  // Glowing sigil in the palm.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = `rgba(255,106,213,${0.65 + 0.25 * Math.sin(t * 0.18)})`
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.arc(0, -20, 8 + Math.sin(t * 0.15) * 1.6, 0, TAU)
  ctx.stroke()
  ctx.translate(0, -20)
  ctx.rotate(Math.PI / 4)
  ctx.strokeRect(-4, -4, 8, 8)
  ctx.restore()

  // Four clawed fingers.
  const fingers = [
    { bx: -23, by: -32, tx: -36, ty: -68, w: 8 },
    { bx: -8, by: -37, tx: -13, ty: -86, w: 9 },
    { bx: 8, by: -37, tx: 13, ty: -86, w: 9 },
    { bx: 23, by: -32, tx: 36, ty: -68, w: 8 }
  ]
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i]
    const wag = Math.sin(t * 0.12 + i * 1.3) * 3
    const tipX = f.tx + wag - strikeK * f.tx * 0.12
    const tipY = f.ty - strikeK * 8
    const midX = (f.bx + tipX) / 2
    const midY = (f.by + tipY) / 2
    ctx.fillStyle = dark
    ctx.strokeStyle = rim
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(f.bx - f.w, f.by + 6)
    ctx.quadraticCurveTo(f.bx - f.w * 0.7 + wag * 0.3, midY, tipX, tipY)
    ctx.quadraticCurveTo(f.bx + f.w * 0.9 + wag * 0.3, midY + 6, f.bx + f.w, f.by + 6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // knuckle highlight
    ctx.strokeStyle = 'rgba(226,182,255,0.4)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(f.bx, f.by + 2)
    ctx.quadraticCurveTo(midX * 0.4 + f.bx * 0.6, (f.by + tipY) / 2, tipX, tipY + 9)
    ctx.stroke()
    // bright claw tip
    ctx.fillStyle = claw
    ctx.beginPath()
    ctx.moveTo(tipX - 3.6, tipY + 10)
    ctx.lineTo(tipX, tipY - 10)
    ctx.lineTo(tipX + 3.6, tipY + 10)
    ctx.closePath()
    ctx.fill()
  }

  // Thumb curling on the side.
  ctx.fillStyle = dark
  ctx.strokeStyle = rim
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(26, -16)
  ctx.quadraticCurveTo(50, -20, 46 + strikeK * 5, -40)
  ctx.quadraticCurveTo(35, -34, 22, -24)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = claw
  ctx.beginPath()
  ctx.moveTo(43 + strikeK * 5, -38)
  ctx.lineTo(50 + strikeK * 5, -50)
  ctx.lineTo(46 + strikeK * 5, -32)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

/** Shadow Hand warning: dark pool, closing ring and a rising claw. */
function drawShadowHandWarning(ctx, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  ctx.save()
  ctx.translate(tel.x, tel.y)

  // Pool of shadow spreading on the floor.
  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, tel.r)
    g.addColorStop(0, `rgba(10,2,22,${0.6 + prog * 0.25})`)
    g.addColorStop(0.6, `rgba(48,14,90,${0.42 + prog * 0.2})`)
    g.addColorStop(1, 'rgba(20,4,36,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(40,12,80,${0.4 + prog * 0.2})`
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, tel.r, tel.r * 0.62, 0, 0, TAU)
  ctx.fill()

  ctx.strokeStyle = `rgba(192,107,255,${0.55 + 0.3 * Math.sin(t * 0.5)})`
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.ellipse(0, 0, tel.r, tel.r * 0.62, 0, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = `rgba(255,106,213,${0.55 + prog * 0.4})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(0, 0, tel.r * (1 - prog * 0.82), tel.r * 0.62 * (1 - prog * 0.82), 0, 0, TAU)
  ctx.stroke()

  // Rising hand silhouette: readable before the slam.
  if (prog > 0.2) {
    ctx.save()
    ctx.scale(1, 0.82)
    drawShadowHandArt(ctx, 0, 8, tel.ang, 0.35 + prog * 0.65, 0, t)
    ctx.restore()
  }
  ctx.restore()
}

/** Shadow Strike warning: violet arrival sigil + slash corridor. */
function drawShadowStrikeWarning(ctx, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  ctx.save()
  ctx.translate(tel.x, tel.y)

  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, tel.r)
    g.addColorStop(0, `rgba(28,6,54,${0.55 + prog * 0.25})`)
    g.addColorStop(0.65, `rgba(90,30,160,${0.32 + prog * 0.2})`)
    g.addColorStop(1, 'rgba(40,10,80,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(70,20,130,${0.35 + prog * 0.2})`
  }
  ctx.beginPath()
  ctx.arc(0, 0, tel.r, 0, TAU)
  ctx.fill()

  // Slash lane pointing toward the target.
  ctx.save()
  ctx.rotate(tel.ang)
  ctx.fillStyle = `rgba(192,107,255,${0.14 + prog * 0.18})`
  ctx.fillRect(0, -18, tel.r + 34, 36)
  ctx.strokeStyle = `rgba(255,106,213,${0.35 + prog * 0.35})`
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(10, -18)
  ctx.lineTo(tel.r + 34, -18)
  ctx.moveTo(10, 18)
  ctx.lineTo(tel.r + 34, 18)
  ctx.stroke()
  ctx.restore()

  // Rotating rune ring and closing circle.
  ctx.save()
  ctx.rotate(t * 0.05)
  ctx.strokeStyle = `rgba(226,182,255,${0.5 + prog * 0.3})`
  ctx.lineWidth = 2
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([8, 7])
  ctx.beginPath()
  ctx.arc(0, 0, tel.r * 0.86, 0, TAU)
  ctx.stroke()
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([])
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.fillStyle = '#c06bff'
    ctx.beginPath()
    ctx.moveTo(tel.r * 0.86, -5)
    ctx.lineTo(tel.r * 0.86 + 10, 0)
    ctx.lineTo(tel.r * 0.86, 5)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  ctx.strokeStyle = `rgba(255,106,213,${0.6 + prog * 0.35})`
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, tel.r * (1 - prog * 0.78) + 4, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** Plasma Breaker warning: a long fiery corridor with closing end cap. */
function drawBreakerWarning(ctx, e, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  const w = tel.w || 36
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.rotate(tel.ang)

  if (typeof ctx.createLinearGradient === 'function') {
    const g = ctx.createLinearGradient(0, 0, tel.len, 0)
    g.addColorStop(0, `rgba(255,120,60,${0.1 + prog * 0.16})`)
    g.addColorStop(0.7, `rgba(255,170,80,${0.14 + prog * 0.2})`)
    g.addColorStop(1, `rgba(255,230,109,${0.2 + prog * 0.24})`)
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(255,150,70,${0.15 + prog * 0.2})`
  }
  ctx.fillRect(12, -w / 2, tel.len, w)

  const pulse = 0.6 + 0.4 * Math.sin(t * 0.45)
  ctx.strokeStyle = `rgba(255,179,107,${0.55 + prog * 0.4})`
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(12, -w / 2)
  ctx.lineTo(tel.len, -w / 2)
  ctx.moveTo(12, w / 2)
  ctx.lineTo(tel.len, w / 2)
  ctx.stroke()

  // Moving chevrons along the corridor.
  ctx.strokeStyle = `rgba(255,230,109,${0.35 + 0.3 * pulse})`
  ctx.lineWidth = 2
  const shift = (t * 2.2) % 44
  for (let x = 24 + shift; x < tel.len - 10; x += 44) {
    ctx.beginPath()
    ctx.moveTo(x - 9, -w * 0.3)
    ctx.lineTo(x + 5, 0)
    ctx.lineTo(x - 9, w * 0.3)
    ctx.stroke()
  }

  // Closing charge cap near the blade end.
  const cap = Math.max(18, tel.len * prog)
  ctx.strokeStyle = '#fff3c4'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cap, -w / 2 - 6)
  ctx.lineTo(cap, w / 2 + 6)
  ctx.stroke()
  ctx.fillStyle = `rgba(255,230,109,${0.55 + 0.3 * pulse})`
  ctx.beginPath()
  ctx.moveTo(cap + 12, 0)
  ctx.lineTo(cap - 4, -9)
  ctx.lineTo(cap - 4, 9)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Core Overload warning: huge pulsing orange danger ring. */
function drawOverloadWarning(ctx, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  const r = tel.r
  const pulse = 0.6 + 0.4 * Math.sin(t * 0.5)
  ctx.save()
  ctx.translate(tel.x, tel.y)

  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r)
    g.addColorStop(0, `rgba(255,230,109,${0.12 + prog * 0.2})`)
    g.addColorStop(0.55, `rgba(255,140,70,${0.09 + prog * 0.15})`)
    g.addColorStop(1, 'rgba(255,80,40,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(255,140,70,${0.12 + prog * 0.14})`
  }
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()

  ctx.strokeStyle = `rgba(255,179,107,${0.55 + prog * 0.4})`
  ctx.lineWidth = 3
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([12, 8])
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.stroke()
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([])

  // Radial spokes around the edge.
  ctx.strokeStyle = `rgba(255,230,109,${0.35 + 0.25 * pulse})`
  ctx.lineWidth = 1.6
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.01
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12))
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    ctx.stroke()
  }

  // Closing ring rushing inward before the blast.
  ctx.strokeStyle = `rgba(255,255,255,${0.4 + prog * 0.45})`
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(0, 0, r * prog, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** Hắc Mang warning: a long violet-black lane with a closing charge cap. */
function drawDarkLanceWarning(ctx, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  const w = tel.w || 34
  const pulse = 0.6 + 0.4 * Math.sin(t * 0.45)
  ctx.save()
  ctx.translate(tel.x, tel.y + 2)
  ctx.rotate(tel.ang)

  ctx.fillStyle = `rgba(58,18,102,${0.16 + prog * 0.2})`
  ctx.fillRect(16, -w / 2, tel.len, w)
  ctx.fillStyle = `rgba(192,107,255,${0.08 + prog * 0.14})`
  ctx.fillRect(16, -w / 4, tel.len, w / 2)
  ctx.strokeStyle = `rgba(226,182,255,${0.5 + prog * 0.4})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(16, -w / 2)
  ctx.lineTo(tel.len, -w / 2)
  ctx.moveTo(16, w / 2)
  ctx.lineTo(tel.len, w / 2)
  ctx.stroke()

  // Moving dark chevrons flowing toward the tip.
  ctx.strokeStyle = `rgba(255,106,213,${0.3 + 0.3 * pulse})`
  ctx.lineWidth = 2
  const shift = (t * 2.4) % 40
  for (let x = 26 + shift; x < tel.len - 8; x += 40) {
    ctx.beginPath()
    ctx.moveTo(x - 8, -w * 0.3)
    ctx.lineTo(x + 5, 0)
    ctx.lineTo(x - 8, w * 0.3)
    ctx.stroke()
  }

  // Closing cap near the tip and a fang-shaped arrowhead.
  const cap = Math.max(16, tel.len * prog)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(cap, -w / 2 - 6)
  ctx.lineTo(cap, w / 2 + 6)
  ctx.stroke()
  ctx.fillStyle = `rgba(226,182,255,${0.55 + 0.3 * pulse})`
  ctx.beginPath()
  ctx.moveTo(tel.len + 14, 0)
  ctx.lineTo(tel.len - 8, -w / 2)
  ctx.lineTo(tel.len - 8, w / 2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** Mưa Hắc Ám warning: a dark pool with a falling shadow marker. */
function drawDarkRainWarning(ctx, tel, t) {
  const prog = Math.max(0, Math.min(1, 1 - tel.t / Math.max(1, tel.max)))
  const pulse = 0.6 + 0.4 * Math.sin(t * 0.5)
  ctx.save()
  ctx.translate(tel.x, tel.y)

  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, tel.r)
    g.addColorStop(0, `rgba(26,6,46,${0.36 + prog * 0.3})`)
    g.addColorStop(0.65, `rgba(90,30,160,${0.2 + prog * 0.16})`)
    g.addColorStop(1, 'rgba(26,6,46,0)')
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = `rgba(60,20,110,${0.3 + prog * 0.2})`
  }
  ctx.beginPath()
  ctx.arc(0, 0, tel.r, 0, TAU)
  ctx.fill()

  ctx.strokeStyle = `rgba(226,182,255,${0.55 + prog * 0.35})`
  ctx.lineWidth = 2
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.arc(0, 0, tel.r * 0.86, 0, TAU)
  ctx.stroke()
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([])
  ctx.strokeStyle = `rgba(255,106,213,${0.6 + prog * 0.3})`
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, tel.r * (1 - prog * 0.82) + 4, 0, TAU)
  ctx.stroke()

  // Falling bolt marker dropping toward the centre.
  const dropY = -58 + prog * 44
  ctx.fillStyle = `rgba(226,182,255,${0.5 + 0.4 * pulse})`
  ctx.beginPath()
  ctx.moveTo(0, dropY + 14)
  ctx.lineTo(-6, dropY - 4)
  ctx.lineTo(0, dropY)
  ctx.lineTo(6, dropY - 4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = `rgba(58,18,102,${0.35 + 0.3 * pulse})`
  ctx.fillRect(-1.5, dropY - 30, 3, 28)
  ctx.restore()
}

export function drawTelegraphs(ctx, enemies, t) {
  ctx.save()
  for (const e of enemies) {
    if (e.dead) continue
    // Standing Dark Void zones are drawn under everything as world hazards.
    if (Array.isArray(e.zones)) {
      for (const z of e.zones) if (z.kind === 'void') drawDarkVoid(ctx, z, t)
    }
    const list = []
    if (e.tel) list.push(e.tel)
    if (Array.isArray(e.tels)) for (const z of e.tels) if (!z.done) list.push(z)

    for (const tel of list) {
      const k = 0.35 + 0.25 * Math.sin(t * 0.5)
      if (tel.kind === 'line') {
        ctx.save()
        ctx.translate(e.x, e.y)
        ctx.rotate(tel.ang)
        ctx.fillStyle = `rgba(255,82,104,${k})`
        ctx.fillRect(0, -tel.w / 2, tel.len, tel.w)
        // Arrowhead so the dash lane is easy to read.
        ctx.fillStyle = `rgba(255,150,165,${0.45 + k * 0.4})`
        ctx.beginPath()
        ctx.moveTo(tel.len + 14, 0)
        ctx.lineTo(tel.len - 12, -tel.w / 2)
        ctx.lineTo(tel.len - 12, tel.w / 2)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      } else if (tel.kind === 'circle') {
        const prog = 1 - tel.t / tel.max
        ctx.fillStyle = `rgba(255,82,104,${0.1 + prog * 0.2})`
        ctx.beginPath()
        ctx.arc(tel.x, tel.y, tel.r, 0, TAU)
        ctx.fill()
        ctx.strokeStyle = `rgba(255,120,135,${0.5 + k})`
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(tel.x, tel.y, tel.r * prog, 0, TAU)
        ctx.stroke()
      } else if (tel.kind === 'umbra') {
        drawUmbraPool(ctx, tel, t)
      } else if (tel.kind === 'hand') {
        drawShadowHandWarning(ctx, tel, t)
      } else if (tel.kind === 'strike') {
        drawShadowStrikeWarning(ctx, tel, t)
      } else if (tel.kind === 'breaker') {
        drawBreakerWarning(ctx, e, tel, t)
      } else if (tel.kind === 'overload') {
        drawOverloadWarning(ctx, tel, t)
      } else if (tel.kind === 'lance') {
        drawDarkLanceWarning(ctx, tel, t)
      } else if (tel.kind === 'rain') {
        drawDarkRainWarning(ctx, tel, t)
      } else if (tel.kind === 'voidslash') {
        drawVoidSlashWarning(ctx, tel, t)
      } else if (tel.kind === 'rush') {
        drawRushWarning(ctx, tel, t)
      } else if (tel.kind === 'chain') {
        drawChainWarning(ctx, tel, t)
      }
    }
    if (Array.isArray(e.chainFx) && e.chainFx.length) drawChainFx(ctx, e, t)
    if (Array.isArray(e.voidFx) && e.voidFx.length) drawVoidFx(ctx, e, t)
  }
  ctx.restore()
}

/* ---------- Jailer overhaul: telegraphs + effects ----------------------- */

function drawVoidSlashWarning(ctx, tel, t) {
  const prog = 1 - Math.max(0, tel.t) / Math.max(1, tel.max)
  ctx.save()
  ctx.translate(tel.x, tel.y + 2)
  ctx.scale(1, 0.82)
  ctx.rotate(tel.ang)
  const a = 0.12 + prog * 0.28
  ctx.fillStyle = `rgba(160,90,255,${a})`
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, tel.len, -tel.span * 0.5, tel.span * 0.5)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = `rgba(255,120,170,${0.5 + 0.3 * Math.sin(t * 0.6)})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, tel.len * prog, -tel.span * 0.5, tel.span * 0.5)
  ctx.stroke()
  ctx.restore()
}

function drawRushWarning(ctx, tel, t) {
  const prog = 1 - Math.max(0, tel.t) / Math.max(1, tel.max)
  ctx.save()
  ctx.translate(tel.x, tel.y)
  ctx.rotate(tel.ang)
  ctx.fillStyle = `rgba(160,90,255,${0.1 + prog * 0.2})`
  ctx.fillRect(0, -tel.w / 2, tel.len, tel.w)
  ctx.strokeStyle = `rgba(255,110,150,${0.45 + prog * 0.4})`
  ctx.lineWidth = 1.6
  for (let i = 0; i < 3; i++) {
    const x = tel.len * (0.3 + i * 0.26) - ((t * 2) % 20)
    ctx.beginPath()
    ctx.moveTo(x - 10, -tel.w / 2)
    ctx.lineTo(x, 0)
    ctx.lineTo(x - 10, tel.w / 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawChainWarning(ctx, tel, t) {
  const prog = 1 - Math.max(0, tel.t) / Math.max(1, tel.max)
  const k = 0.35 + 0.25 * Math.sin(t * 0.55)
  ctx.save()
  ctx.fillStyle = `rgba(170,110,255,${0.08 + prog * 0.2})`
  ctx.beginPath()
  ctx.arc(tel.x, tel.y, tel.r, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = `rgba(255,110,150,${0.5 + k})`
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(tel.x, tel.y, tel.r, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = `rgba(210,170,255,${0.4 + prog * 0.5})`
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(tel.x, tel.y, tel.r * (1 - prog), 0, TAU)
  ctx.stroke()
  // Ground cracks glowing inside the ring before the chains erupt.
  ctx.strokeStyle = `rgba(230,190,255,${0.25 + prog * 0.45})`
  ctx.lineWidth = 1.2
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + tel.x * 0.01
    ctx.beginPath()
    ctx.moveTo(tel.x + Math.cos(a) * 6, tel.y + Math.sin(a) * 5)
    ctx.lineTo(tel.x + Math.cos(a + 0.5) * tel.r * 0.55, tel.y + Math.sin(a + 0.5) * tel.r * 0.42)
    ctx.lineTo(tel.x + Math.cos(a - 0.2) * tel.r * 0.9, tel.y + Math.sin(a - 0.2) * tel.r * 0.72)
    ctx.stroke()
  }
  ctx.restore()
}

function drawChainFx(ctx, e, t) {
  for (const c of e.chainFx) {
    const life = Math.max(1, c.life)
    const k = c.t / life
    const rise = Math.min(1, c.t / 10)
    const fade = k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1
    const links = 6
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = fade
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + t * 0.02
      const x0 = c.x + Math.cos(a) * c.r * 0.7
      const y0 = c.y + Math.sin(a) * c.r * 0.55
      const topH = 40 * rise
      ctx.strokeStyle = i % 2 ? '#c06bff' : '#ff6a8a'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x0 + (c.x - x0) * 0.35, y0 - topH)
      ctx.stroke()
      for (let j = 0; j < 3; j++) {
        const ly = y0 - topH * (0.25 + j * 0.28)
        ctx.strokeStyle = '#e2b6ff'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.ellipse(x0 + (c.x - x0) * 0.35 * (0.25 + j * 0.28), ly, 4.5, 7.5, 0.4, 0, TAU)
        ctx.stroke()
      }
    }
    // Binding ring around the captured spot.
    ctx.strokeStyle = '#e2b6ff'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(c.x, c.y, c.r * (0.5 + 0.25 * rise), c.r * (0.26 + 0.14 * rise), 0, 0, TAU)
    ctx.stroke()
    ctx.restore()
  }
}

function drawVoidFx(ctx, e, t) {
  for (const v of e.voidFx) {
    const k = v.t / Math.max(1, v.life)
    const fade = 1 - k
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = fade * 0.55
    ctx.translate(v.x, v.y)
    ctx.rotate(v.ang)
    // Spatial distortion: a thin dark slit outlined by unstable violet edges.
    ctx.strokeStyle = '#2a0a44'
    ctx.lineWidth = 8 * fade + 2
    ctx.beginPath()
    ctx.moveTo(20, 0)
    ctx.lineTo(v.len * 0.92, 0)
    ctx.stroke()
    ctx.strokeStyle = '#e2b6ff'
    ctx.lineWidth = 2 * fade + 0.6
    ctx.beginPath()
    ctx.moveTo(26, -3)
    ctx.lineTo(v.len * 0.9, -2)
    ctx.moveTo(26, 3)
    ctx.lineTo(v.len * 0.9, 2)
    ctx.stroke()
    ctx.restore()
  }
}

/** DIMENSIONAL PRISON — the arena-wide barrier drawn under the fighters.
 *  Layers: darkened veil, deep floor rune rings, a glowing boundary with
 *  rotating glyph ticks, boundary energy pillars, and a collapse state where
 *  cracks and shards break the ring apart. */
export function drawDimensionalPrison(ctx, boss, t, worldIdx = 0) {
  if (!boss || boss.dead || !prisonBarrierActive(boss)) return
  const cx = 450
  const cy = 296
  const rx = 408
  const ry = 238
  const charging = boss.state === 'prisonCharge'
  const collapsing = boss.state === 'prisonCollapse'
  const chargeK = charging ? Math.min(1, (boss.t || 0) / Math.max(1, boss.jailer?.charge || JAILER.prison.charge)) : 1
  const collapseK = collapsing && boss.prison ? Math.min(1, (boss.t || 0) / JAILER.prison.collapse) : 0
  const fade = collapsing ? 1 - collapseK : chargeK
  const pulse = 0.7 + 0.3 * Math.sin(t * 0.1)

  ctx.save()
  // 1) Dark violet veil that deepens the arena without hiding the fight.
  ctx.globalAlpha = (charging ? 0.16 * chargeK : 0.14) * fade
  ctx.fillStyle = worldIdx === 1 ? '#0a0414' : '#06040f'
  ctx.fillRect(0, 0, 900, 560)
  ctx.globalAlpha = 1

  // 2) Floor rune rings (flattened ellipses for depth).
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  const spin = t * 0.006
  for (let layer = 0; layer < 3; layer++) {
    const r = rx * (0.62 + layer * 0.19)
    ctx.save()
    ctx.rotate(spin * (layer % 2 ? -1 : 1) * (1 + layer * 0.4))
    ctx.strokeStyle = layer === 1 ? '#c06bff' : '#ff4060'
    ctx.globalAlpha = (0.22 + 0.16 * pulse) * fade
    ctx.lineWidth = layer === 1 ? 3 : 1.8
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.stroke()
    // Rune ticks around each ring.
    const ticks = 12 + layer * 6
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * TAU
      const r0 = r - (i % 3 === 0 ? 14 : 7)
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      ctx.stroke()
    }
    ctx.restore()
  }
  // Interior hex-ish grid lines (faint dashed spokes).
  ctx.strokeStyle = '#7a3cff'
  ctx.globalAlpha = 0.12 * fade
  ctx.lineWidth = 1
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + spin * 0.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * rx * 0.2, Math.sin(a) * rx * 0.2)
    ctx.lineTo(Math.cos(a) * rx * 0.98, Math.sin(a) * rx * 0.98)
    ctx.stroke()
  }
  ctx.restore()

  // 3) Boundary: double glowing outline + ticking glyph beads.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = (0.65 + 0.25 * pulse) * fade
  ctx.strokeStyle = '#c06bff'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha = (0.35 + 0.2 * pulse) * fade
  ctx.strokeStyle = '#ff4060'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx - 12, ry - 7, 0, 0, TAU)
  ctx.stroke()
  const beads = 28
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * TAU + spin * 4
    const bx = cx + Math.cos(a) * rx
    const by = cy + Math.sin(a) * ry
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.08 + i * 1.7))
    ctx.globalAlpha = 0.75 * fade * tw
    ctx.fillStyle = i % 3 === 0 ? '#ff6a8a' : i % 3 === 1 ? '#e2b6ff' : '#9be7ff'
    ctx.fillRect(bx - 2.4, by - 2.4, 4.8, 4.8)
  }
  ctx.restore()

  // 4) Boundary energy pillars: vertical bars along the ellipse's back arc.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (i / 9) * Math.PI // back arc (top half of the ellipse)
    const px = cx + Math.cos(a) * rx
    const py = cy + Math.sin(a) * ry
    const h = (i % 2 ? 58 : 86) * fade * (0.85 + 0.15 * Math.sin(t * 0.13 + i))
    ctx.globalAlpha = (0.3 + 0.2 * pulse) * fade
    const grad = ctx.createLinearGradient(px, py, px, py - h)
    grad.addColorStop(0, 'rgba(192,107,255,0.85)')
    grad.addColorStop(0.55, 'rgba(255,64,96,0.35)')
    grad.addColorStop(1, 'rgba(155,231,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(px - 2.5, py - h, 5, h)
    ctx.fillStyle = 'rgba(226,182,255,0.8)'
    ctx.fillRect(px - 1, py - 4, 2, 4)
  }
  ctx.restore()

  // 5) Collapse: cracks tear across the boundary, shards break away and fade.
  if (collapsing) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const cracks = 14
    for (let i = 0; i < cracks; i++) {
      const a = (i / cracks) * TAU + 0.2
      const lenK = Math.min(1, collapseK * 1.4 - (i % 4) * 0.08)
      if (lenK <= 0) continue
      const x0 = cx + Math.cos(a) * rx
      const y0 = cy + Math.sin(a) * ry
      const x1 = x0 - Math.cos(a) * 46 * lenK + Math.sin(a) * 16
      const y1 = y0 - Math.sin(a) * 30 * lenK - Math.cos(a) * 10 - 20 * collapseK
      ctx.globalAlpha = (0.85 - collapseK * 0.5)
      ctx.strokeStyle = i % 2 ? '#ff6a8a' : '#e2b6ff'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo((x0 + x1) / 2 + Math.sin(a * 5) * 10, (y0 + y1) / 2 - 8)
      ctx.lineTo(x1, y1)
      ctx.stroke()
      // Shard flake drifting inward and fading.
      if (lenK > 0.4) {
        const sx = x0 + (x1 - x0) * collapseK
        const sy = y0 + (y1 - y0) * collapseK - 6
        ctx.globalAlpha = 0.7 * (1 - collapseK)
        ctx.fillStyle = i % 2 ? '#e2b6ff' : '#ff8fb0'
        ctx.save()
        ctx.translate(sx, sy)
        ctx.rotate(a + collapseK * 2)
        ctx.fillRect(-5, -2.5, 10, 5)
        ctx.restore()
      }
    }
    ctx.restore()
  }
  ctx.restore()
}

/* ---------- Projectiles, pickups, slashes ------------------------------- */

export function drawBullet(ctx, b, t) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const color = b.color

  // Enemy shots stay round with a hot core and a soft halo.
  if (b.owner === 'enemy') {
    halo(ctx, b.x, b.y, b.r * 4.2, color, 0.55)
    ctx.globalAlpha = 0.35
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r * 1.9, 0, TAU)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(b.x, b.y, Math.max(1.5, b.r * 0.45), 0, TAU)
    ctx.fill()
    ctx.restore()
    return
  }

  // MIRA's pulse bolts (and reflected shots): stretched plasma slugs that
  // point along their flight path, with a white-hot core and a bright tip.
  const ang = Math.atan2(b.vy, b.vx)
  const len = 16 + b.r * 2.2
  ctx.translate(b.x, b.y)
  ctx.rotate(ang)
  halo(ctx, 0, 0, len * 0.75, color, 0.4)
  ctx.fillStyle = color
  ctx.globalAlpha = 0.9
  ctx.beginPath()
  ctx.moveTo(-len, 0)
  ctx.lineTo(-len * 0.35, -b.r * 0.9)
  ctx.lineTo(b.r * 2.3, 0)
  ctx.lineTo(-len * 0.35, b.r * 0.9)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(b.r * 0.15, 0, b.r * 1.3, b.r * 0.5, 0, 0, TAU)
  ctx.fill()
  ctx.globalAlpha = 0.8
  ctx.fillStyle = '#ffd0e0'
  ctx.beginPath()
  ctx.arc(b.r * 1.55, 0, b.r * 0.5, 0, TAU)
  ctx.fill()
  ctx.restore()
}

/**
 * LIỆT QUANG: lingering hit-scan plasma beam. Layered additive ray with a
 * cyan sheath, gold mid layer, white-hot core, travelling pulses, jagged
 * side arcs, muzzle bloom and an impact flare. Fades out over b.life frames.
 */
export function drawBeams(ctx, beams, t = 0) {
  if (!Array.isArray(beams) || !beams.length) return
  for (const b of beams) drawPlasmaBeam(ctx, b, t)
}

function drawPlasmaBeam(ctx, b, t) {
  const age = b.t || 0
  const life = Math.max(1, b.life || 26)
  const k = Math.min(1, age / life)
  const fade = Math.pow(1 - k, 1.35)
  if (fade <= 0.01) return

  const x1 = b.x1
  const y1 = b.y1
  const x2 = b.x2
  const y2 = b.y2
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy)
  if (len < 2) return

  const ang = Math.atan2(dy, dx)
  const nx = -Math.sin(ang)
  const ny = Math.cos(ang)
  const seed = b.seed || 0
  const widthK = (0.38 + 0.62 * (1 - k * k)) * (0.93 + 0.07 * Math.sin(t * 0.9 + seed))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'

  // Outer halo and body layers
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#1fb8ff'
  ctx.globalAlpha = 0.18 * fade
  ctx.lineWidth = 34 * widthK
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#52d6ff'
  ctx.globalAlpha = 0.4 * fade
  ctx.lineWidth = 17 * widthK
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#bff4ff'
  ctx.globalAlpha = 0.8 * fade
  ctx.lineWidth = 8.2 * widthK
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#ffe08a'
  ctx.globalAlpha = 0.85 * fade
  ctx.lineWidth = 4.4 * widthK
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = '#ffffff'
  ctx.globalAlpha = fade
  ctx.lineWidth = 1.9 * widthK
  ctx.stroke()

  // Travelling pulse packets running down the beam
  for (let i = 0; i < 7; i++) {
    const u = fract(seed * 0.013 + i / 7 + age * 0.085)
    const segU = Math.min(0.12, 58 / len)
    const u0 = Math.max(0, u - segU)
    const u1 = Math.min(1, u + segU)
    ctx.beginPath()
    ctx.moveTo(x1 + dx * u0, y1 + dy * u0)
    ctx.lineTo(x1 + dx * u1, y1 + dy * u1)
    ctx.strokeStyle = i % 2 ? '#ffe08a' : '#e8fbff'
    ctx.globalAlpha = 0.5 * fade * (0.6 + 0.4 * Math.sin(i * 2 + age * 0.7))
    ctx.lineWidth = 9.5 * widthK
    ctx.stroke()
  }

  // Jagged electric arcs weaving around the ray
  ctx.strokeStyle = '#bff4ff'
  ctx.lineWidth = 1.3
  for (let a = 0; a < 3; a++) {
    const segN = 11
    ctx.globalAlpha = (0.55 + 0.25 * Math.sin(age * 0.5 + a * 2)) * fade
    ctx.beginPath()
    for (let i = 0; i <= segN; i++) {
      const u = i / segN
      const amp = Math.sin(Math.PI * u) * 9 * widthK
      const wob = Math.sin(age * 0.9 + i * 1.9 + a * 2.3 + seed) * amp * (i % 2 ? 1 : -1)
      const off = wob + Math.sin(u * 12 + age * 0.5 + a * 2) * 2.2
      const px = x1 + dx * u + nx * off
      const py = y1 + dy * u + ny * off
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
  }

  // Muzzle bloom
  const R = 1 - k * 0.45
  const bloom = (cx, cy, rad, col) => {
    if (typeof ctx.createRadialGradient !== 'function') return
    const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad)
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.3, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, rad, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = fade
  bloom(x1, y1, 30 * R, 'rgba(127,231,255,0.55)')
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x1, y1, 5.5 * R, 0, TAU)
  ctx.fill()

  // Impact flare: glow, expanding rings, four-point star
  bloom(x2, y2, 40 * R, 'rgba(255,224,138,0.65)')
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(x2, y2, 7 * R, 0, TAU)
  ctx.fill()

  ctx.globalAlpha = 0.85 * fade
  ctx.strokeStyle = '#ffe08a'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.arc(x2, y2, 10 + k * 48, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = '#7fe7ff'
  ctx.lineWidth = 1.6
  ctx.globalAlpha = 0.7 * fade
  ctx.beginPath()
  ctx.arc(x2, y2, 5 + k * 30, 0, TAU)
  ctx.stroke()

  ctx.globalAlpha = fade
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.2
  const sl = 16 + 22 * R
  ctx.beginPath()
  ctx.moveTo(x2 - sl, y2)
  ctx.lineTo(x2 + sl, y2)
  ctx.moveTo(x2, y2 - sl)
  ctx.lineTo(x2, y2 + sl)
  ctx.stroke()
  ctx.strokeStyle = '#ffd36b'
  ctx.lineWidth = 1.2
  const sd = sl * 0.52
  ctx.beginPath()
  ctx.moveTo(x2 - sd, y2 - sd)
  ctx.lineTo(x2 + sd, y2 + sd)
  ctx.moveTo(x2 - sd, y2 + sd)
  ctx.lineTo(x2 + sd, y2 - sd)
  ctx.stroke()

  ctx.restore()
}

export function drawOrb(ctx, o, t) {
  const k = 1 + Math.sin(t * 0.2 + o.x) * 0.15
  const fade = o.life < 120 && Math.floor(t / 5) % 2 === 0 ? 0.35 : 1
  ctx.save()
  ctx.globalAlpha = fade
  ctx.translate(o.x, o.y + Math.sin(t * 0.1 + o.y) * 2)
  ctx.scale(k, k)
  halo(ctx, 0, 0, 20, '#54e38e', 0.5)
  ctx.fillStyle = '#54e38e'
  ctx.fillRect(-2.5, -7, 5, 14)
  ctx.fillRect(-7, -2.5, 14, 5)
  ctx.restore()
}

function fract(v) {
  return v - Math.floor(v)
}

/** Filled tapered crescent between angles a0..a1 at radius R. */
function crescentPath(ctx, x, y, R, a0, a1, thick) {
  const N = 16
  ctx.beginPath()
  for (let i = 0; i <= N; i++) {
    const u = i / N
    const a = a0 + (a1 - a0) * u
    const px = x + Math.cos(a) * R
    const py = y + Math.sin(a) * R
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N
    const a = a0 + (a1 - a0) * u
    const w = thick * Math.sin(Math.PI * Math.pow(u, 0.8))
    const r = R - Math.max(0.5, w)
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  ctx.closePath()
}

export function drawSlashes(ctx, slashes) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (const s of slashes) {
    if (s.kind === 'fire') {
      drawFireSlash(ctx, s)
      continue
    }
    if (s.kind === 'void') {
      drawVoidSlash(ctx, s)
      ctx.globalAlpha = 1
      continue
    }
    drawLightSlash(ctx, s)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

function drawLightSlash(ctx, s) {
  const k = s.t / s.life
  const a0 = s.dir < 0 ? s.ang + s.span / 2 : s.ang - s.span / 2
  const a1 = s.dir < 0 ? s.ang - s.span / 2 : s.ang + s.span / 2
  const headK = Math.min(1, k * 1.85)
  const tailK = Math.max(0, k * 1.85 - 0.66)
  const head = a0 + (a1 - a0) * headK
  const tail = a0 + (a1 - a0) * tailK
  if (head - tail < 0.001) return

  const fade = Math.pow(1 - k, 1.25)
  const thin = 1 - k * 0.45

  // Soft outer glow: cached halo instead of a blurred fill.
  halo(ctx, s.x, s.y, s.r * 1.12, s.color, fade * 0.4)
  ctx.globalAlpha = fade * 0.3
  ctx.fillStyle = s.color
  crescentPath(ctx, s.x, s.y, s.r + 2, tail, head, 17 * thin)
  ctx.fill()

  // Main blade arc.
  ctx.globalAlpha = fade * 0.85
  ctx.fillStyle = s.color
  crescentPath(ctx, s.x, s.y, s.r, tail, head, 9.5 * thin)
  ctx.fill()

  // White hot inner edge.
  ctx.globalAlpha = fade * 0.95
  ctx.fillStyle = '#ffffff'
  crescentPath(ctx, s.x, s.y, s.r - 3, tail + (head - tail) * 0.12, head, 4.2 * thin)
  ctx.fill()

  // Glint streaks at the leading tip.
  const hx = s.x + Math.cos(head) * s.r
  const hy = s.y + Math.sin(head) * s.r
  const nx = Math.cos(head)
  const ny = Math.sin(head)
  const tx = -Math.sin(head)
  const ty = Math.cos(head)
  ctx.globalAlpha = fade * 0.9
  ctx.fillStyle = '#ffffff'
  for (let i = -1; i <= 1; i++) {
    const l = 9 - Math.abs(i) * 3
    ctx.beginPath()
    ctx.moveTo(hx - tx * i * 3, hy - ty * i * 3)
    ctx.lineTo(hx + nx * l * 0.7 + tx * i * 2.4, hy + ny * l * 0.7 + ty * i * 2.4)
    ctx.lineTo(hx + nx * (-2), hy + ny * (-2))
    ctx.closePath()
    ctx.fill()
  }
}

// Void Slash (Warden): a violet-black crescent with a white-hot rim and a
// short reverse afterimage so the cut reads as fast spatial damage.
function drawVoidSlash(ctx, s) {
  const k = Math.min(1, s.t / Math.max(1, s.life))
  const a0 = s.dir < 0 ? s.ang + s.span / 2 : s.ang - s.span / 2
  const a1 = s.dir < 0 ? s.ang - s.span / 2 : s.ang + s.span / 2
  const head = a0 + (a1 - a0) * Math.min(1, k * 2.2)
  const tail = a0 + (a1 - a0) * Math.max(0, k * 2.2 - 0.7)
  if (head - tail < 0.001) return
  const fade = Math.pow(1 - k, 1.15)
  const thin = 1 - k * 0.4

  halo(ctx, s.x, s.y, s.r * 1.08, s.color, fade * 0.38)
  // Dark core of the void cut.
  ctx.globalAlpha = fade * 0.78
  ctx.fillStyle = '#160428'
  crescentPath(ctx, s.x, s.y, s.r, tail, head, 20 * thin)
  ctx.fill()
  // Violet outer blade.
  ctx.globalAlpha = fade * 0.9
  ctx.fillStyle = s.color
  crescentPath(ctx, s.x, s.y, s.r + 2, tail, head, 10 * thin)
  ctx.fill()
  // White-hot leading rim.
  ctx.globalAlpha = fade * 0.95
  ctx.fillStyle = '#ffffff'
  crescentPath(ctx, s.x, s.y, s.r - 3, tail + (head - tail) * 0.16, head, 3.4 * thin)
  ctx.fill()
  // Lagging afterimage in red.
  ctx.globalAlpha = fade * 0.45
  ctx.fillStyle = '#ff4060'
  crescentPath(ctx, s.x, s.y, s.r - 12, tail, Math.max(tail, head - 0.35), 5 * thin)
  ctx.fill()
}

function drawFireSlash(ctx, s) {
  const k = s.t / s.life
  const a0 = s.ang - s.span / 2
  const a1 = s.ang + s.span / 2
  const easeOut = v => 1 - Math.pow(1 - v, 2)
  const head = a0 + (a1 - a0) * easeOut(Math.min(1, k * 2.05))
  const tail = a0 + (a1 - a0) * easeOut(Math.max(0, Math.min(1, k * 2.05 - 0.5)))
  if (head - tail < 0.001 && k > 0.55) return
  const fade = Math.pow(1 - k, 1.05)
  const pop = Math.min(1, s.t / 3)
  const R = s.r + 12 * pop * fade
  const flick = 0.86 + 0.14 * Math.sin(s.t * 1.5 + s.seed)
  const span = Math.max(0.001, head - tail)
  const mid = (head + tail) / 2

  // Afterimage crescents lagging behind the leading edge (motion ghosting).
  for (let g = 2; g >= 1; g--) {
    const lag = span * 0.14 * g
    const gh = head - lag * 0.25
    const gt = Math.max(a0, tail - lag)
    if (gh - gt < 0.02) continue
    ctx.globalAlpha = fade * (0.26 - g * 0.07)
    ctx.fillStyle = g === 1 ? '#ff6a1f' : '#c92a0a'
    crescentPath(ctx, s.x, s.y, R + 2 + g * 5, gt, gh, (20 - g * 4) * flick)
    ctx.fill()
  }

  // Heat bloom: cached additive halo sprites instead of per-frame gradients.
  const bx = s.x + Math.cos(mid) * R * 0.82
  const by = s.y + Math.sin(mid) * R * 0.82
  halo(ctx, bx, by, R * 1.08, '#ff7a1f', fade * 0.62)
  halo(ctx, bx, by, R * 0.6, '#ffd166', fade * 0.5)

  // Flame wake torn off the trailing edge and dragged along the cut.
  if (k < 0.85) {
    ctx.save()
    ctx.globalAlpha = fade * 0.68
    ctx.strokeStyle = '#ffb347'
    ctx.lineCap = 'round'
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6
      const a = tail - 0.22 * (1 - u) * (1 - k)
      const r0 = R * (0.55 + 0.4 * u)
      const r1 = r0 + 20 + 18 * u + s.t * (1.1 + (i % 3) * 0.4)
      ctx.lineWidth = 3.2 - i * 0.35
      ctx.beginPath()
      ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0)
      ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Speed streaks fanning outward from the cut.
  if (k < 0.75) {
    ctx.globalAlpha = fade * 0.5
    ctx.strokeStyle = '#ffb347'
    ctx.lineWidth = 1.4
    for (let i = 0; i < 7; i++) {
      const a = tail + span * (0.12 + 0.76 * ((i + 0.5) / 7))
      const r0 = R - 6 + Math.sin(s.t * 0.9 + i * 2.1) * 3
      const r1 = R + 16 + (i % 3) * 8 + s.t * 0.9
      ctx.beginPath()
      ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0)
      ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1)
      ctx.stroke()
    }
  }

  // Deep red flame aura.
  ctx.globalAlpha = fade * 0.36
  ctx.fillStyle = '#ff3b12'
  crescentPath(ctx, s.x, s.y, R + 8, tail, head, 38 * flick)
  ctx.fill()

  // Outer crimson body with a licking edge.
  ctx.globalAlpha = fade * 0.82
  ctx.fillStyle = '#ff5a12'
  crescentPath(ctx, s.x, s.y, R + 3, tail, head, 27 * flick)
  ctx.fill()

  // Main orange fire body.
  ctx.globalAlpha = fade * 0.9
  ctx.fillStyle = '#ff8a2f'
  crescentPath(ctx, s.x, s.y, R, tail, head, 22 * flick)
  ctx.fill()

  // Gold inner flame.
  ctx.globalAlpha = fade * 0.95
  ctx.fillStyle = '#ffd166'
  crescentPath(ctx, s.x, s.y, R - 2, tail + span * 0.06, head, 12 * flick)
  ctx.fill()

  // Secondary echo arc: a thin inner cut that trails the main flame.
  ctx.globalAlpha = fade * 0.6
  ctx.fillStyle = '#ffb347'
  crescentPath(ctx, s.x, s.y, R - 14, tail + span * 0.22, head - span * 0.03, 4.5 * flick)
  ctx.fill()

  // White hot core.
  ctx.globalAlpha = fade
  ctx.fillStyle = '#fff6dd'
  crescentPath(ctx, s.x, s.y, R - 4, tail + span * 0.17, head, 5 * flick)
  ctx.fill()

  // Flame tongues along the outer edge (long at the middle of the sweep).
  const tongues = 18
  for (let i = 0; i < tongues; i++) {
    const u = (i + 0.5) / tongues
    const a = tail + span * u
    const taper = Math.sin(Math.PI * u)
    const h = (7 + 21 * taper + Math.sin(s.t * 1.2 + i * 1.9 + s.seed) * 4.5) * flick
    const tx0 = s.x + Math.cos(a) * (R - 4)
    const ty0 = s.y + Math.sin(a) * (R - 4)
    const nx = Math.cos(a)
    const ny = Math.sin(a)
    const tx = -Math.sin(a)
    const tyy = Math.cos(a)
    ctx.globalAlpha = fade * 0.86
    ctx.fillStyle = i % 2 ? '#ff7a1f' : '#ff9b3c'
    ctx.beginPath()
    ctx.moveTo(tx0 - tx * 6, ty0 - tyy * 6)
    ctx.lineTo(tx0 + nx * h + tx * 2, ty0 + ny * h + tyy * 2)
    ctx.lineTo(tx0 + tx * 6, ty0 + tyy * 6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffe9a8'
    ctx.beginPath()
    ctx.moveTo(tx0 - tx * 2.5, ty0 - tyy * 2.5)
    ctx.lineTo(tx0 + nx * h * 0.52, ty0 + ny * h * 0.52)
    ctx.lineTo(tx0 + tx * 2.5, ty0 + tyy * 2.5)
    ctx.closePath()
    ctx.fill()
  }

  // Bright flare at the leading edge.
  if (k < 0.4) {
    const fa = head
    const fx1 = s.x + Math.cos(fa) * R
    const fy1 = s.y + Math.sin(fa) * R
    const nx = Math.cos(fa)
    const ny = Math.sin(fa)
    const tx = -Math.sin(fa)
    const tyy = Math.cos(fa)
    const fl = 28 * (1 - k * 2.5)
    ctx.globalAlpha = fade
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(fx1 + nx * fl, fy1 + ny * fl)
    ctx.lineTo(fx1 - nx * 6 - tx * 3, fy1 - ny * 6 - tyy * 3)
    ctx.lineTo(fx1 - nx * 14, fy1 - ny * 14)
    ctx.lineTo(fx1 - nx * 6 + tx * 3, fy1 - ny * 6 + tyy * 3)
    ctx.closePath()
    ctx.fill()
  }

  // Sparks thrown outward from the cut.
  for (let i = 0; i < 22; i++) {
    const r1 = fract(Math.sin(i * 12.9898 + s.seed) * 43758.5453)
    const r2 = fract(Math.sin(i * 78.233 + s.seed * 3.1) * 12345.678)
    const a = a0 + (a1 - a0) * r1
    const d = R + 4 + s.t * (1.2 + r2 * 2.8)
    const px = s.x + Math.cos(a) * d
    const py = s.y + Math.sin(a) * d - s.t * 0.6
    const sz = 1.6 + r2 * 2.4
    ctx.globalAlpha = fade * (0.45 + 0.55 * r2)
    ctx.fillStyle = i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#ffd166' : i % 4 === 2 ? '#ff8a2f' : '#ff5a1a'
    ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz)
  }

  // Rising fire motes that linger after the blade has passed.
  for (let i = 0; i < 14; i++) {
    const r1 = fract(Math.sin(i * 39.346 + s.seed * 1.7) * 24634.6345)
    const r2 = fract(Math.sin(i * 19.19 + s.seed * 4.3) * 52131.45)
    if (s.t < i * 1.1) continue
    const life = fract((s.t - i * 1.1) / (s.life * 0.75))
    const a = a0 + (a1 - a0) * r1
    const d = s.r * (0.25 + r2 * 0.85) + life * 14
    const mx = s.x + Math.cos(a) * d
    const my = s.y + Math.sin(a) * d - life * 22
    const msz = 2 + r2 * 2
    ctx.globalAlpha = (1 - life) * 0.85 * fade
    ctx.fillStyle = i % 2 ? '#ffd166' : '#ff9b3c'
    ctx.fillRect(mx - msz / 2, my - msz / 2, msz, msz)
  }

  // Ash flakes drifting up from the burned arc.
  for (let i = 0; i < 8; i++) {
    const r1 = fract(Math.sin(i * 57.21 + s.seed * 2.3) * 19341.12)
    const r2 = fract(Math.sin(i * 13.77 + s.seed * 5.1) * 71231.9)
    if (s.t < 3 + i) continue
    const life = fract((s.t - 3 - i) / (s.life * 0.9))
    const a = a0 + (a1 - a0) * r1
    const d = s.r * (0.3 + r2 * 0.8) + life * 10
    const ax = s.x + Math.cos(a) * d + Math.sin(life * 6 + i) * 4
    const ay = s.y + Math.sin(a) * d - life * 26
    ctx.globalAlpha = (1 - life) * 0.55 * fade
    ctx.fillStyle = i % 2 ? '#b9b2ae' : '#7d7686'
    ctx.fillRect(ax - 1.2, ay - 1.2, 2.4, 2.4)
  }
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
    halo(ctx, 0, 0, 26, color, 0.45)
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 2 + TAU * k)
    ctx.stroke()
  } else {
    halo(ctx, 0, 0, done ? 24 : 16, color, 0.4)
    ctx.fillStyle = color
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
  ctx.strokeRect(d.x, d.y, d.w, d.h)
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
  halo(ctx, 0, 0, Math.max(c.w, c.h) * 1.15, '#d78aff', 0.4)
  ctx.globalAlpha = 0.85
  const hw = c.w / 2
  const hh = c.h / 2
  poly(ctx, [[0, -hh], [hw, -hh * 0.3], [hw * 0.7, hh], [-hw * 0.7, hh], [-hw, -hh * 0.3]], '#7a3fae', '#e3b5ff', 1.5)
  ctx.globalAlpha = pulse
  poly(ctx, [[0, -hh * 0.7], [hw * 0.45, -hh * 0.2], [0, hh * 0.6], [-hw * 0.45, -hh * 0.2]], '#e3b5ff')
  ctx.globalAlpha = 1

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
  if (!used) halo(ctx, 0, 0, 22, color, 0.45)
  ctx.fillStyle = color
  ctx.fillRect(-2.5, -6, 5, 14)
  ctx.fillRect(-7, -1.5, 14, 5)

  if (!used) {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.1)
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(0, -24 - ((t * 0.3) % 10), 3, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}
