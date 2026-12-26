/* ==========================================================================
   PARALLAX v4.0 // puzzles.js — Phase Rift rooms
   Full-screen puzzle sectors with two world layouts.

   Modes
   - "split"  (co-op): screen divides in half. P1 is fixed in World A on the
              left panel, P2 is fixed in World B on the right panel.
   - "shared" (solo): one large panel shows the active world. E switches world
              when the same spot is free and safe in the other layout.

   Mechanics
   - Phase Platforms: solids that exist in one world only.
   - Sync Gates A/B: doors that stay closed until their switch flag is set.
   - Redirect Lasers: a hazard beam is active while (!!flags[flag] === value),
              so one switch turns one beam off and another beam on.
   - Cross-World Switches: pressing a switch sets flags that change the other
              world's doors / lasers / platforms.
   - Core: every player must stand on it (in their own world) to collect.
   - Exit: after the core, every player must stand on the exit pad.

   All coordinates are logical room units (420 x 520). Timers are 60 Hz.
   ========================================================================== */

import { game, gameState, applyEffects, playerName } from './state.js'
import { RIFT_W, RIFT_H, RIFT_BOUNDS } from './data/rift-rooms.js'
import { drawHero } from './entities.js'
import { sfx } from './audio.js'
import { flash, ring, spark, shake } from './fx.js'
import { t, rpgDetail } from './settings.js'
import { missingRiftFlags } from './progression.js'
import { flagstones, runeCircle, riftStoneBlock, brickWall } from './rpg.js'

const HW = 9
const HH = 9
const SPEED = 2.25
const TOUCH = 46

export const rift = {
  active: false,
  level: null,
  room: null,
  players: [],
  t: 0,
  mode: 'shared',
  msg: '',
  msgT: 0,
  done: false,
  hint: ''
}

function hits(x, y, hw, hh, r) {
  return x + hw > r.x && x - hw < r.x + r.w && y + hh > r.y && y - hh < r.y + r.h
}

/** A laser is active (harmful) while (!!flags[flag] === value). No flag = always on. */
export function riftLaserActive(flags, laser) {
  if (!laser) return false
  if (!laser.flag) return true
  const want = laser.value === undefined ? true : !!laser.value
  return !!flags?.[laser.flag] === want
}

/** A door / switch flag is set. Arrays mean every listed flag is required. */
export function riftFlagOn(flags, flag) {
  if (Array.isArray(flag)) return flag.every(f => !!flags?.[f])
  return !!flags?.[flag]
}

/** True when a body at (x, y) is blocked in world `wi` (bounds, solids, closed doors). */
export function riftBlockedAt(room, wi, x, y, hw = HW, hh = HH, flags = gameState.flags) {
  if (!room || !room.worlds?.[wi]) return true
  const b = RIFT_BOUNDS
  if (x - hw < b.x0 || x + hw > b.x1 || y - hh < b.y0 || y + hh > b.y1) return true
  const world = room.worlds[wi]
  for (const s of world.solids || []) if (hits(x, y, hw, hh, s)) return true
  for (const d of room.doors || []) {
    if (d.world !== wi && d.world !== 'both') continue
    if (!riftFlagOn(flags, d.flag) && hits(x, y, hw, hh, d)) return true
  }
  return false
}

/** What hurts a body at (x, y) in world `wi`: void strips and active lasers. */
export function riftHarmAt(room, wi, x, y, hw = HW, hh = HH, flags = gameState.flags) {
  if (!room || !room.worlds?.[wi]) return 'void'
  const world = room.worlds[wi]
  for (const h of world.hazards || []) if (hits(x, y, hw, hh, h)) return 'void'
  for (const l of room.lasers || []) {
    if (l.world !== wi && l.world !== 'both') continue
    if (riftLaserActive(flags, l) && hits(x, y, hw, hh, l)) return l.id || 'laser'
  }
  return null
}

function startOf(room, wi) {
  return room.starts?.[wi] || room.starts?.[0] || { x: 48, y: 452 }
}

function makeRiftPlayer(room, id, wi, pos, hp) {
  const start = startOf(room, wi)
  let x = Number(pos?.x)
  let y = Number(pos?.y)
  if (!Number.isFinite(x) || !Number.isFinite(y) || riftBlockedAt(room, wi, x, y)) {
    x = start.x
    y = start.y
  }
  return {
    id,
    slot: id === 0 ? 'p1' : 'p2',
    sprite: id === 0 ? 'kai' : 'mira',
    name: playerName(gameState, id === 0 ? 'p1' : 'p2'),
    wi,
    x,
    y,
    facing: 1,
    moving: false,
    hurtT: 0,
    inv: 0,
    dashT: 0,
    atkT: 0,
    shotT: 0,
    downed: false,
    hp: Math.min(100, Math.max(1, Math.round(Number(hp) || 100)))
  }
}

/** Copy rift runtime back into the canonical state (positions, HP, world, mode). */
function syncToGame() {
  const p1 = rift.players.find(p => p.id === 0)
  const p2 = rift.players.find(p => p.id === 1)
  if (p1) game.player = { x: Math.round(p1.x * 100) / 100, y: Math.round(p1.y * 100) / 100 }
  if (p2) game.p2 = { x: Math.round(p2.x * 100) / 100, y: Math.round(p2.y * 100) / 100 }
  const hp0 = p1 ? Math.min(100, Math.max(1, Math.round(p1.hp))) : 100
  const prev1 = Math.max(1, Math.round(Number(game.hp?.[1]) || 100))
  const hp1 = p2 ? Math.min(100, Math.max(1, Math.round(p2.hp))) : prev1
  game.hp = [hp0, hp1]
  game.world = p1 && rift.players.length === 1 ? (p1.wi === 1 ? 1 : 0) : 0
  game.riftMode = rift.mode
}

/**
 * Start / restore a rift room.
 * Fresh rooms reset collected state; restore keeps flags, core and positions.
 */
export function initRift(level, { coop = false, restore = false } = {}) {
  const room = level.rift
  rift.active = true
  rift.level = level
  rift.room = room
  rift.players = []
  rift.t = 0
  rift.done = false
  rift.msg = ''
  rift.msgT = 0
  rift.hint = level.hint || ''
  rift.mode = coop ? 'split' : 'shared'
  game.riftMode = rift.mode

  if (!restore) {
    game.collected = false
    game.world = 0
    const s0 = startOf(room, 0)
    const s1 = startOf(room, 1)
    game.player = { x: s0.x, y: s0.y }
    game.p2 = { x: s1.x, y: s1.y }
    game.hp = [100, 100]
  } else {
    // Restoring must read the room's own core flag; a stale collected value
    // from another sector must never open this room's exit.
    game.collected = !!game.flags['rift_' + level.sectorId + '_core']
  }

  const hp0 = Number(game.hp?.[0])
  const hp1 = Number(game.hp?.[1])
  const soloWorld = game.world === 1 ? 1 : 0
  const p1 = makeRiftPlayer(room, 0, coop ? 0 : soloWorld, restore ? game.player : null, hp0)
  rift.players.push(p1)

  if (coop) {
    const p2 = makeRiftPlayer(room, 1, 1, restore ? game.p2 : null, hp1)
    rift.players.push(p2)
  }

  syncToGame()
  return { riftMode: rift.mode }
}

/**
 * Turn co-op on/off while inside a rift room (toolbar 2P button).
 * Returns true when the switch succeeded.
 */
export function syncRiftCoop(nextCoop) {
  if (!rift.active || !rift.room) return false
  const room = rift.room
  const p1 = rift.players.find(p => p.id === 0)
  const p2 = rift.players.find(p => p.id === 1)
  if (!p1) return false

  if (nextCoop && !p2) {
    // KAI is fixed to World A. If the current spot is unsafe there, use the start.
    if (riftBlockedAt(room, 0, p1.x, p1.y) || riftHarmAt(room, 0, p1.x, p1.y)) {
      const s = startOf(room, 0)
      p1.x = s.x
      p1.y = s.y
    }
    p1.wi = 0
    const s1 = startOf(room, 1)
    const hp1 = Number(game.hp?.[1]) > 1 ? Number(game.hp[1]) : 100
    const np = makeRiftPlayer(room, 1, 1, { x: s1.x, y: s1.y }, hp1)
    np.inv = 60
    rift.players.push(np)
    rift.mode = 'split'
    sfx.revive()
    ring(np.x, np.y, '#ff8fb0', 8, 46, 24, 3)
    syncToGame()
    return true
  }

  if (!nextCoop && p2) {
    if (riftBlockedAt(room, 0, p1.x, p1.y) || riftHarmAt(room, 0, p1.x, p1.y)) {
      const s = startOf(room, 0)
      p1.x = s.x
      p1.y = s.y
    }
    p1.wi = 0
    rift.players = [p1]
    rift.mode = 'shared'
    syncToGame()
    return true
  }

  return true
}

function setMsg(text, hooks) {
  rift.msg = text
  rift.msgT = 150
  hooks?.toast?.(text)
}

function burn(p, hooks, reason) {
  p.hp = Math.max(1, p.hp - 10)
  p.hurtT = 28
  p.inv = 45
  const s = startOf(rift.room, p.wi)
  p.x = s.x
  p.y = s.y
  flash('#ff5268', 0.28)
  shake(5)
  sfx.hurt()
  hooks?.toast?.(reason === 'void' ? 'RƠI VỰC // VỀ LẠI CHỖ XUẤT PHÁT' : 'TRÚNG LASER // VỀ LẠI CHỖ XUẤT PHÁT')
}

function trySwitchWorld(p, hooks) {
  const room = rift.room
  const target = 1 - p.wi
  if (riftBlockedAt(room, target, p.x, p.y) || riftHarmAt(room, target, p.x, p.y)) {
    sfx.blocked()
    hooks?.toast?.('KHÔNG ĐỔI THẾ GIỚI ĐƯỢC Ở ĐÂY // PHÍA KIA CÓ VẬT CẢN')
    return false
  }
  p.wi = target
  sfx.shift()
  ring(p.x, p.y, room.worlds[target].glow || '#40e0d0', 8, 46, 22, 3)
  spark(p.x, p.y, room.worlds[target].glow || '#40e0d0', 10, 2.6, 20)
  game.world = target
  return true
}

function pressSwitch(p, hooks) {
  const room = rift.room
  let best = null
  let bestDist = TOUCH
  for (const sw of room.switches || []) {
    if (sw.world !== p.wi) continue
    if (gameState.flags[sw.flag]) continue
    const d = Math.hypot(p.x - sw.x, p.y - sw.y)
    if (d < bestDist) {
      bestDist = d
      best = sw
    }
  }
  if (!best) return false
  applyEffects(gameState, { flags: { [best.flag]: true, ...(best.flags || {}) } })
  sfx.switchOn()
  const glow = room.worlds[p.wi].glow || '#40e0d0'
  ring(best.x, best.y, glow, 10, 70, 26, 3)
  spark(best.x, best.y, '#ffe66d', 14, 3, 24)
  setMsg(best.text || best.label + ' // KÍCH HOẠT', hooks)
  return true
}

function onExitPad(room, p) {
  const ex = room.exit
  return p.x + HW > ex.x && p.x - HW < ex.x + ex.w && p.y + HH > ex.y && p.y - HH < ex.y + ex.h
}

/**
 * One 60 Hz step. `intents[i]` belongs to player i (0 = P1, 1 = P2).
 * Returns true on the step the room is completed (all players on the exit).
 */
export function updateRift(intents = [], hooks = {}) {
  if (!rift.active || !rift.room) return false
  const room = rift.room
  const coreKey = 'rift_' + rift.level.sectorId + '_core'
  const doneKey = 'rift_' + rift.level.sectorId + '_done'
  // The room's own core flag is the only source of truth for its exit.
  game.collected = !!game.flags[coreKey]
  rift.t++
  if (rift.msgT > 0) rift.msgT--

  const solo = rift.players.length === 1
  for (const p of rift.players) {
    const it = intents[p.id] || {}
    if (p.hurtT > 0) p.hurtT--
    if (p.inv > 0) p.inv--

    if (solo && it.shift) trySwitchWorld(p, hooks)

    let mx = Number(it.mx) || 0
    let my = Number(it.my) || 0
    const len = Math.hypot(mx, my)
    if (len > 1) {
      mx /= len
      my /= len
    }
    p.moving = !!(mx || my)
    if (mx) p.facing = mx > 0 ? 1 : -1

    if (mx) {
      const nx = p.x + mx * SPEED
      if (!riftBlockedAt(room, p.wi, nx, p.y)) p.x = nx
    }
    if (my) {
      const ny = p.y + my * SPEED
      if (!riftBlockedAt(room, p.wi, p.x, ny)) p.y = ny
    }

    const harm = riftHarmAt(room, p.wi, p.x, p.y)
    if (harm) burn(p, hooks, harm)

    if (it.interact) pressSwitch(p, hooks)
  }

  // Core: every player must stand on it at the same time (in their own world).
  const core = room.core
  if (!game.collected && rift.players.length > 0) {
    const all = rift.players.every(p => Math.hypot(p.x - core.x, p.y - core.y) <= (core.r || 34))
    if (all) {
      game.collected = true
      game.flags['rift_' + rift.level.sectorId + '_core'] = true
      sfx.core()
      ring(core.x, core.y, '#ffe66d', 8, 80, 28, 3)
      spark(core.x, core.y, '#ffe66d', 24, 4, 34, 3)
      setMsg('ĐÃ LẤY LÕI NĂNG LƯỢNG // ĐẾN CỬA THOÁT', hooks)
    }
  }

  // Exit: core collected, every switch objective done, and every player on the pad.
  const allOnExit = rift.players.length > 0 && rift.players.every(p => onExitPad(room, p))
  if (game.collected && !rift.done && allOnExit) {
    const missing = missingRiftFlags(game.flags, rift.level)
    if (missing.length > 0) {
      if (rift.msgT <= 0) setMsg('CỬA THOÁT KHÓA // CÒN CÔNG TẮC CHƯA KÍCH HOẠT', hooks)
    } else {
      rift.done = true
      game.flags[doneKey] = true
      syncToGame()
      return true
    }
  }

  syncToGame()
  return false
}

/* -------------------------------------------------------------------------- */
/*  Drawing                                                                   */
/* -------------------------------------------------------------------------- */

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function label(ctx, text, x, y, color, size = 9, weight = '') {
  if (!text) return
  // Keep every room label inside the playfield and give it a dark badge so
  // it never blends into walls, beams or other text.
  const cx = Math.max(30, Math.min(RIFT_W - 30, x))
  const cy = Math.max(46, Math.min(RIFT_H - 30, y))
  ctx.save()
  ctx.font = `${weight} ${size}px ui-monospace, Consolas, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const tw = ctx.measureText(text).width + 9
  ctx.fillStyle = 'rgba(5,8,15,0.84)'
  roundRectPath(ctx, cx - tw / 2, cy - size * 0.72 - 1.5, tw, size * 1.44 + 3, 3)
  ctx.fill()
  ctx.strokeStyle = 'rgba(201,163,90,0.4)'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fillText(text, cx, cy + 0.5)
  ctx.restore()
}

function drawRoom(ctx, wi, frame, glow) {
  const room = rift.room
  const world = room.worlds[wi]
  const cool = wi === 0

  // Room plate: carved top wall, flagstone floor, pillars, arcane seal
  const detail = rpgDetail()
  ctx.fillStyle = cool ? '#08131c' : '#150c22'
  roundRectPath(ctx, 6, 8, RIFT_W - 12, RIFT_H - 16, 8)
  ctx.fill()
  ctx.save()
  roundRectPath(ctx, 6, 8, RIFT_W - 12, RIFT_H - 16, 8)
  ctx.clip()

  brickWall(ctx, 6, 8, RIFT_W - 12, 28, wi, { detail, seed: 31 + wi, brickW: 24, brickH: 12 })
  flagstones(ctx, 6, 36, RIFT_W - 12, RIFT_H - 44, wi, detail, 26, 17 + wi)

  const topShade = ctx.createLinearGradient(0, 36, 0, 66)
  topShade.addColorStop(0, 'rgba(0,0,0,0.55)')
  topShade.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = topShade
  ctx.fillRect(6, 36, RIFT_W - 12, 30)

  // side pillars in the outer margins
  for (const cx of [13, 407]) {
    ctx.fillStyle = cool ? '#0f1f28' : '#1d1130'
    ctx.fillRect(cx - 7, 36, 14, RIFT_H - 44)
    for (let y = 44; y < RIFT_H - 14; y += 34) {
      ctx.fillStyle = cool ? '#2b4c5b' : '#472b66'
      ctx.fillRect(cx - 5, y, 10, 28)
      ctx.fillStyle = cool ? 'rgba(140,194,210,0.25)' : 'rgba(180,139,226,0.25)'
      ctx.fillRect(cx - 5, y, 2, 28)
    }
    ctx.fillStyle = cool ? '#c9a35a' : '#b98a4a'
    ctx.fillRect(cx - 7, 38, 14, 5)
    ctx.fillRect(cx - 7, RIFT_H - 16, 14, 5)
  }

  runeCircle(ctx, 210, 260, 92, glow, detail ? 0.22 : 0.1, frame)

  // Hazard strips (the rift / static rivers)
  for (const h of world.hazards || []) {
    const g = ctx.createLinearGradient(0, h.y, 0, h.y + h.h)
    g.addColorStop(0, 'rgba(255,82,104,0.34)')
    g.addColorStop(0.5, 'rgba(8,4,16,0.96)')
    g.addColorStop(1, 'rgba(255,82,104,0.34)')
    ctx.fillStyle = g
    ctx.fillRect(h.x, h.y - 4, h.w, h.h + 8)
    // drifting static waves inside the void
    ctx.strokeStyle = 'rgba(255,110,140,0.2)'
    ctx.lineWidth = 1
    for (let yy = h.y + 10; yy < h.y + h.h - 4; yy += 10) {
      ctx.beginPath()
      for (let xx = h.x; xx <= h.x + h.w; xx += 16) {
        const wy = yy + Math.sin((xx + frame * 1.6 + yy * 3) * 0.05) * 2.2
        if (xx === h.x) ctx.moveTo(xx, wy)
        else ctx.lineTo(xx, wy)
      }
      ctx.stroke()
    }
    // carved stone lips and teeth around the rift
    ctx.fillStyle = cool ? '#2b4c5b' : '#472b66'
    ctx.fillRect(h.x, h.y - 5, h.w, 6)
    ctx.fillRect(h.x, h.y + h.h - 1, h.w, 6)
    ctx.fillStyle = cool ? '#8dc2d2' : '#b48be2'
    ctx.globalAlpha = 0.65
    ctx.fillRect(h.x, h.y - 5, h.w, 1)
    ctx.fillRect(h.x, h.y + h.h - 1, h.w, 1)
    ctx.globalAlpha = 1
    ctx.fillStyle = cool ? '#1c333f' : '#33204a'
    for (let lx = h.x + 4; lx < h.x + h.w - 8; lx += 18) {
      ctx.fillRect(lx, h.y - 8, 8, 3)
      ctx.fillRect(lx + 6, h.y + h.h + 5, 8, 3)
    }
    ctx.fillStyle = '#ff5268'
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(frame * 0.1 + h.x)
    ctx.fillRect(h.x, h.y - 0.5, h.w, 1.5)
    ctx.fillRect(h.x, h.y + h.h - 1, h.w, 1.5)
    ctx.globalAlpha = 1
    // moving sparks in the static
    for (let i = 0; i < 9; i++) {
      const px = h.x + ((i * 47 + frame * (1.2 + (i % 3) * 0.4)) % h.w)
      const py = h.y + 8 + ((i * 19) % Math.max(1, h.h - 16))
      ctx.fillStyle = `rgba(255,138,170,${0.35 + 0.3 * Math.sin(frame * 0.1 + i)})`
      ctx.fillRect(px, py, 3, 2)
    }
  }

  // Phase platforms / walls: carved stone blocks with a glowing capstone
  for (const s of world.solids || []) {
    riftStoneBlock(ctx, s, wi, glow, s.label, detail)
  }

  // Lasers
  for (const l of room.lasers || []) {
    if (l.world !== wi && l.world !== 'both') continue
    const on = riftLaserActive(gameState.flags, l)
    const horiz = l.w >= l.h
    const cx = l.x + l.w / 2
    const cy = l.y + l.h / 2
    if (on) {
      ctx.save()
      ctx.shadowColor = '#ff5268'
      ctx.shadowBlur = 14
      ctx.fillStyle = 'rgba(255,82,104,0.35)'
      ctx.fillRect(l.x - 3, l.y - 3, l.w + 6, l.h + 6)
      ctx.fillStyle = '#ff5268'
      ctx.fillRect(l.x, l.y, l.w, l.h)
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(frame * 0.16))
      ctx.fillStyle = `rgba(255,240,240,${pulse})`
      if (horiz) ctx.fillRect(l.x + 2, cy - 1.5, Math.max(0, l.w - 4), 3)
      else ctx.fillRect(cx - 1.5, l.y + 2, 3, Math.max(0, l.h - 4))
      ctx.restore()
      // emitters
      ctx.fillStyle = '#ffb3bf'
      ctx.beginPath()
      if (horiz) {
        ctx.arc(l.x, cy, 4, 0, Math.PI * 2)
        ctx.arc(l.x + l.w, cy, 4, 0, Math.PI * 2)
      } else {
        ctx.arc(cx, l.y, 4, 0, Math.PI * 2)
        ctx.arc(cx, l.y + l.h, 4, 0, Math.PI * 2)
      }
      ctx.fill()
      if (l.label) label(ctx, l.label, horiz ? l.x + l.w / 2 : l.x + 28, horiz ? l.y - 10 : l.y + 16, '#ff9db0', 8, 'bold')
    } else {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,82,104,0.28)'
      ctx.setLineDash([5, 6])
      ctx.lineWidth = 1
      if (horiz) {
        ctx.beginPath()
        ctx.moveTo(l.x, cy)
        ctx.lineTo(l.x + l.w, cy)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.moveTo(cx, l.y)
        ctx.lineTo(cx, l.y + l.h)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  // Doors (Sync Gate halves)
  for (const d of room.doors || []) {
    if (d.world !== wi && d.world !== 'both') continue
    const open = riftFlagOn(gameState.flags, d.flag)
    if (!open) {
      ctx.fillStyle = '#22384b'
      ctx.fillRect(d.x, d.y, d.w, d.h)
      ctx.strokeStyle = glow
      ctx.lineWidth = 2
      ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2)
      ctx.fillStyle = 'rgba(255,230,109,0.75)'
      const bars = Math.max(2, Math.floor((d.h > d.w ? d.h : d.w) / 16))
      for (let i = 1; i < bars; i++) {
        if (d.h > d.w) ctx.fillRect(d.x + 3, d.y + (d.h * i) / bars - 1, d.w - 6, 2)
        else ctx.fillRect(d.x + (d.w * i) / bars - 1, d.y + 3, 2, d.h - 6)
      }
      const lx = d.x + d.w / 2
      const ly = d.y + d.h / 2
      ctx.save()
      ctx.font = 'bold 9px ui-monospace, Consolas, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const tw = ctx.measureText(d.label || 'CỔNG').width + 10
      ctx.fillStyle = 'rgba(5,8,15,0.86)'
      ctx.fillRect(lx - tw / 2, ly - 8, tw, 15)
      ctx.fillStyle = '#ffe66d'
      ctx.fillText(d.label || 'CỔNG', lx, ly)
      ctx.restore()
    } else {
      ctx.save()
      ctx.strokeStyle = 'rgba(84,227,142,0.4)'
      ctx.setLineDash([4, 4])
      ctx.lineWidth = 1
      ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w - 1, d.h - 1)
      ctx.restore()
    }
  }

  // Switches
  for (const sw of room.switches || []) {
    if (sw.world !== wi) continue
    const done = !!gameState.flags[sw.flag]
    const pulse = done ? 0 : 0.5 + 0.5 * Math.sin(frame * 0.12)
    ctx.save()
    if (!done) {
      ctx.shadowColor = '#ffe66d'
      ctx.shadowBlur = 8 + pulse * 10
    }
    ctx.fillStyle = done ? '#1d3b30' : '#3a3216'
    roundRectPath(ctx, sw.x - 16, sw.y - 16, 32, 32, 5)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = done ? '#54e38e' : '#ffe66d'
    ctx.lineWidth = 2
    roundRectPath(ctx, sw.x - 16, sw.y - 16, 32, 32, 5)
    ctx.stroke()
    ctx.fillStyle = done ? '#54e38e' : '#ffe66d'
    ctx.beginPath()
    ctx.arc(sw.x, sw.y, done ? 5 : 6 + pulse * 1.5, 0, Math.PI * 2)
    ctx.fill()
    if (done) {
      ctx.strokeStyle = '#0a121b'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(sw.x - 4, sw.y + 0.5)
      ctx.lineTo(sw.x - 1, sw.y + 3.5)
      ctx.lineTo(sw.x + 4.5, sw.y - 3)
      ctx.stroke()
    }
    ctx.restore()
    label(ctx, sw.label || 'CÔNG TẮC', sw.x, sw.y + 26, done ? 'rgba(84,227,142,0.8)' : '#ffe66d', 8, 'bold')
  }

  // Core
  const core = room.core
  if (core) {
    const taken = !!game.collected
    const p = 1 + Math.sin(frame * 0.1) * 0.08
    ctx.save()
    ctx.translate(core.x, core.y)
    if (!taken) {
      ctx.shadowColor = '#ffe66d'
      ctx.shadowBlur = 18
    }
    ctx.fillStyle = taken ? '#3b3b32' : '#ffe66d'
    ctx.beginPath()
    ctx.moveTo(0, -11 * p)
    ctx.lineTo(11 * p, 0)
    ctx.lineTo(0, 11 * p)
    ctx.lineTo(-11 * p, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = taken ? '#55554a' : '#ffffff'
    ctx.beginPath()
    ctx.moveTo(0, -5)
    ctx.lineTo(5, 0)
    ctx.lineTo(0, 5)
    ctx.lineTo(-5, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    label(ctx, taken ? t('rift.coreTaken') : t('rift.core'), core.x, core.y - 22, taken ? 'rgba(160,170,180,0.7)' : '#ffe66d', 8, 'bold')
  }

  // Exit pad
  const ex = room.exit
  if (ex) {
    const active = !!game.collected
    ctx.save()
    ctx.fillStyle = active ? 'rgba(84,227,142,0.16)' : 'rgba(120,140,160,0.08)'
    ctx.fillRect(ex.x, ex.y, ex.w, ex.h)
    ctx.strokeStyle = active ? '#54e38e' : 'rgba(140,160,180,0.5)'
    ctx.lineWidth = 2
    ctx.strokeRect(ex.x + 1, ex.y + 1, ex.w - 2, ex.h - 2)
    const off = (frame * 0.7) % 14
    ctx.strokeStyle = active ? 'rgba(84,227,142,0.65)' : 'rgba(140,160,180,0.25)'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 3; i++) {
      const yy = ex.y + ex.h - 10 - ((i * 12 + off) % (ex.h - 12))
      ctx.beginPath()
      ctx.moveTo(ex.x + ex.w / 2 - 10, yy + 5)
      ctx.lineTo(ex.x + ex.w / 2, yy)
      ctx.lineTo(ex.x + ex.w / 2 + 10, yy + 5)
      ctx.stroke()
    }
    ctx.restore()
    label(ctx, active ? t('rift.exitActive') : t('rift.exitLocked'), ex.x + ex.w / 2, ex.y + 10, active ? '#54e38e' : 'rgba(160,180,200,0.65)', 8, 'bold')
  }

  ctx.restore() // end of rounded clip

  // Carved frame: dark outer trim, gilded inner line, glowing seam
  ctx.save()
  ctx.strokeStyle = cool ? '#0b161d' : '#150c22'
  ctx.lineWidth = 5
  roundRectPath(ctx, 7, 9, RIFT_W - 14, RIFT_H - 18, 8)
  ctx.stroke()
  ctx.strokeStyle = cool ? '#c9a35a' : '#b98a4a'
  ctx.lineWidth = 1.5
  roundRectPath(ctx, 9.5, 11.5, RIFT_W - 19, RIFT_H - 23, 6)
  ctx.stroke()
  ctx.strokeStyle = glow
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1
  roundRectPath(ctx, 12.5, 14.5, RIFT_W - 25, RIFT_H - 29, 5)
  ctx.stroke()
  ctx.restore()
}

function drawRiftPlayer(ctx, p, frame, glow, room) {
  const view = {
    // drawHero reads id for bob/aura phase; without it the sprite matrix
    // becomes NaN and the hero is drawn at the room origin (top-left).
    id: p.id,
    sprite: p.sprite,
    x: p.x,
    y: p.y,
    awakenBurst: false,
    combo: 0,
    comboT: 0,
    parryT: 0,
    facing: p.facing,
    moving: p.moving,
    hurtT: p.hurtT,
    inv: p.inv,
    downed: false,
    atkT: 0,
    dashT: 0,
    shotT: 0,
    aim: p.facing < 0 ? { x: -1, y: 0 } : { x: 1, y: 0 },
    charge: 0,
    skillT: 0,
    ghosts: []
  }
  // Sprite (drawHero paints its own shadow)
  ctx.save()
  if (p.inv > 0 && (p.inv >> 2) % 2 === 0) ctx.globalAlpha = 0.45
  drawHero(ctx, view, frame, glow)
  ctx.restore()

  // Name tag
  const tag = (p.id === 0 ? 'P1' : 'P2') + ' // ' + p.name
  ctx.save()
  ctx.font = 'bold 10px ui-monospace, Consolas, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const tw = ctx.measureText(tag).width + 12
  const ty = p.y - 56
  ctx.fillStyle = 'rgba(5,8,15,0.82)'
  roundRectPath(ctx, p.x - tw / 2, ty - 8, tw, 16, 4)
  ctx.fill()
  ctx.strokeStyle = p.id === 0 ? 'rgba(64,224,208,0.55)' : 'rgba(255,143,176,0.6)'
  ctx.lineWidth = 1
  roundRectPath(ctx, p.x - tw / 2, ty - 8, tw, 16, 4)
  ctx.stroke()
  ctx.fillStyle = '#eafcff'
  ctx.fillText(tag, p.x, ty + 0.5)
  ctx.restore()
}

function drawRiftHud(ctx, coop, frame) {
  const room = rift.room
  ctx.save()
  ctx.textBaseline = 'middle'

  // Top strip (above the room plate): player + HP line, never on the wall.
  ctx.font = 'bold 11px ui-monospace, Consolas, monospace'
  if (coop) {
    const p1 = rift.players.find(p => p.id === 0)
    const p2 = rift.players.find(p => p.id === 1)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#40e0d0'
    ctx.fillText(`P1 // ${p1?.name || ''}  —  WORLD A  ·  HP ${Math.round(p1?.hp ?? 100)}`, 16, 15)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#d78aff'
    ctx.fillText(`P2 // ${p2?.name || ''}  —  WORLD B  ·  HP ${Math.round(p2?.hp ?? 100)}`, 884, 15)
  } else {
    const p = rift.players[0]
    const world = room.worlds[p?.wi ?? 0]
    ctx.textAlign = 'center'
    ctx.fillStyle = world?.glow || '#40e0d0'
    ctx.fillText(`${p?.name || ''}  —  ${world?.name || 'WORLD A'}  ·  HP ${Math.round(p?.hp ?? 100)}`, 450, 15)
  }

  // Bottom strip (below the room plate): objective and key hints.
  const objective = game.collected
    ? t(coop ? 'rift.objExitCoop' : 'rift.objExitSolo')
    : t(coop ? 'rift.objCoreCoop' : 'rift.objCoreSolo')
  ctx.textAlign = 'center'
  ctx.font = 'bold 11px ui-monospace, Consolas, monospace'
  ctx.fillStyle = game.collected ? '#54e38e' : '#ffe66d'
  ctx.fillText(objective, 450, 527)

  ctx.font = '10px ui-monospace, Consolas, monospace'
  ctx.fillStyle = '#8aa2b3'
  const keysLine = t(coop ? 'rift.keysCoop' : 'rift.keysSolo')
  ctx.fillText(keysLine, 450, 547)

  if (rift.msgT > 0 && rift.msg) {
    const alpha = Math.min(1, rift.msgT / 30)
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace'
    const tw = ctx.measureText(rift.msg).width + 24
    ctx.fillStyle = `rgba(5,8,15,${0.8 * alpha})`
    roundRectPath(ctx, 450 - tw / 2, 250, tw, 24, 5)
    ctx.fill()
    ctx.strokeStyle = `rgba(255,230,109,${0.6 * alpha})`
    ctx.lineWidth = 1
    roundRectPath(ctx, 450 - tw / 2, 250, tw, 24, 5)
    ctx.stroke()
    ctx.fillStyle = `rgba(255,240,180,${alpha})`
    ctx.fillText(rift.msg, 450, 262.5)
  }
  ctx.restore()
}

/** Draw the whole rift scene on the 900 x 560 canvas. */
export function drawRift(ctx, frame = 0) {
  if (!rift.active || !rift.room) return
  const coop = rift.players.length > 1
  const panels = coop
    ? [
        { wi: 0, px: 0, pw: 450, player: rift.players.find(p => p.id === 0) },
        { wi: 1, px: 450, pw: 450, player: rift.players.find(p => p.id === 1) }
      ]
    : [{ wi: rift.players[0]?.wi ?? 0, px: 0, pw: 900, player: rift.players[0] }]

  ctx.save()
  const bg = ctx.createLinearGradient(0, 0, 0, 560)
  bg.addColorStop(0, '#070c15')
  bg.addColorStop(1, '#03060b')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 900, 560)

  for (const panel of panels) {
    const wi = panel.wi
    const world = rift.room.worlds[wi]
    const glow = world?.glow || (wi === 0 ? '#40e0d0' : '#d78aff')
    const ox = panel.px + (panel.pw - RIFT_W) / 2
    ctx.save()
    ctx.beginPath()
    ctx.rect(panel.px, 0, panel.pw, 560)
    ctx.clip()
    const pg = ctx.createLinearGradient(0, 0, 0, 560)
    pg.addColorStop(0, wi === 0 ? '#0b1a26' : '#180d28')
    pg.addColorStop(1, '#04070d')
    ctx.fillStyle = pg
    ctx.fillRect(panel.px, 0, panel.pw, 560)
    // Leave clean strips above and below the room for the HP / objective HUD.
    const SC = 0.92
    ctx.translate(ox + (RIFT_W * (1 - SC)) / 2, 30)
    ctx.scale(SC, SC)
    drawRoom(ctx, wi, frame, glow)
    if (panel.player) drawRiftPlayer(ctx, panel.player, frame, glow, rift.room)
    ctx.restore()
  }

  if (coop) {
    const dg = ctx.createLinearGradient(449, 0, 451, 0)
    dg.addColorStop(0, '#40e0d0')
    dg.addColorStop(1, '#d78aff')
    ctx.fillStyle = dg
    ctx.fillRect(448, 0, 4, 560)
  }

  drawRiftHud(ctx, coop, frame)
  ctx.restore()
}
