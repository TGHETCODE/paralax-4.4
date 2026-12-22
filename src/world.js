/* ==========================================================================
   PARALLAX // systems/world.js
   Shared geometry: one place that answers "is this rectangle blocked in
   world W?" for players, enemies, projectiles and pushable crates.
   Runtime objects (crates, doors, crystals...) are registered here by
   puzzle.js; static walls come from the level data.
   ========================================================================== */

import { game } from './state.js'

export const ARENA = { x0: 30, y0: 30, x1: 870, y1: 530 }

export const rt = {
  level: null,
  worlds: [],
  redBlocks: [],
  barriers: [],
  solids: [],
  doors: [],
  crystals: [],
  crates: []
}

export function setWorldRuntime(level) {
  rt.level = level
  rt.worlds = level.worlds
  rt.redBlocks = level.redBlocks || []
  rt.barriers = level.barriers || []
  rt.solids = []
  rt.doors = []
  rt.crystals = []
  rt.crates = []
}

export function rectHit(x, y, hw, hh, r) {
  return x + hw > r.x && x - hw < r.x + r.w && y + hh > r.y && y - hh < r.y + r.h
}

export function worldMatch(objWorld, wi) {
  return objWorld === 'both' || objWorld === wi
}

export function crateRect(c) {
  const h = c.s / 2
  return { x: c.x - h, y: c.y - h, w: c.s, h: c.s }
}

export function blockedAt(x, y, hw, hh, wi, opts = {}) {
  if (x - hw < ARENA.x0 || x + hw > ARENA.x1 || y - hh < ARENA.y0 || y + hh > ARENA.y1) {
    return true
  }

  const w = rt.worlds[wi]
  if (!w || !rt.level) return true

  // Static `w.walls` are not drawn in the v4 arenas, so they no longer block
  // movement (fixes invisible walls in the combat sectors).

  const g = rt.level.gate
  if (g && !game.gateOpen && rectHit(x, y, hw, hh, g)) return true

  for (const r of rt.redBlocks) {
    if (rectHit(x, y, hw, hh, r)) return true
  }

  for (const b of rt.barriers) {
    if (worldMatch(b.world, wi) && !game.flags[b.flag] && rectHit(x, y, hw, hh, b)) return true
  }

  for (const s of rt.solids) {
    if (worldMatch(s.world, wi) && rectHit(x, y, hw, hh, s)) return true
  }

  for (const d of rt.doors) {
    if (worldMatch(d.world, wi) && !game.flags['door_' + d.id] && rectHit(x, y, hw, hh, d)) {
      return true
    }
  }

  for (const c of rt.crystals) {
    if (!c.broken && worldMatch(c.world, wi) && rectHit(x, y, hw, hh, c)) return true
  }

  if (!opts.ignoreCrates) {
    for (const c of rt.crates) {
      if (c === opts.except || c.world !== wi) continue
      if (rectHit(x, y, hw, hh, crateRect(c))) return true
    }
  }

  return false
}

// True when nothing static blocks the straight line between two points.
export function lineClear(x1, y1, x2, y2, wi) {
  const dx = x2 - x1
  const dy = y2 - y1
  const dist = Math.hypot(dx, dy)
  const steps = Math.max(1, Math.ceil(dist / 10))

  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (blockedAt(x1 + dx * t, y1 + dy * t, 2, 2, wi, { ignoreCrates: true })) return false
  }
  return true
}
