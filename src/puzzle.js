/* ==========================================================================
   PARALLAX // systems/puzzle.js
   Interactive props: pushable crates, pressure plates (with ambushes),
   vault doors, breakable crystals and repair stations.
   Progress that matters (door open, crystal broken, station used) is
   stored in game.flags so it survives save / load.
   ========================================================================== */

import { game } from './state.js'
import { rt, blockedAt, rectHit, crateRect } from './world.js'
import { spark, ring, shake, floater } from './fx.js'

export const pz = {
  crates: [],
  plates: [],
  doors: [],
  crystals: [],
  heals: []
}

export function initPuzzles(extras) {
  const ex = extras || {}

  pz.doors = (ex.doors || []).map(d => ({ ...d }))
  pz.crystals = (ex.crystals || []).map(c => ({
    ...c,
    hp: c.hp || 3,
    max: c.hp || 3,
    shakeT: 0,
    broken: !!game.flags['broke_' + c.id]
  }))
  pz.crates = (ex.crates || []).map(c => ({ s: 26, ...c, startX: c.x, startY: c.y }))
  pz.plates = (ex.plates || []).map(p => ({
    need: 150,
    ...p,
    charge: 0,
    pressed: false,
    ambushed: false,
    solved: !!game.flags['plate_' + p.id]
  }))
  pz.heals = (ex.heals || []).map(h => ({ ...h, used: !!game.flags['heal_' + h.id] }))

  // Vault solids were invisible in the v4 arenas; do not register them as blockers.
  rt.solids = []
  rt.doors = pz.doors
  rt.crystals = pz.crystals
  rt.crates = pz.crates
}

export function crateAt(x, y, hw, hh, wi, except) {
  return rt.crates.find(c => c !== except && c.world === wi && rectHit(x, y, hw, hh, crateRect(c)))
}

// Attempt to push a crate by (dx, dy). Returns true when it moved.
export function pushCrate(crate, dx, dy, players, pusher) {
  const nx = crate.x + dx
  const ny = crate.y + dy
  const h = crate.s / 2

  if (blockedAt(nx, ny, h, h, crate.world, { except: crate })) return false

  for (const p of players) {
    if (p === pusher || p.downed) continue
    if (crate.world !== game.world) continue
    if (Math.abs(p.x - nx) < h + 11 && Math.abs(p.y - ny) < h + 11) return false
  }

  crate.x = nx
  crate.y = ny
  return true
}

export function hitCrystals(x, y, r, dmg, hooks) {
  let hit = false

  for (const c of pz.crystals) {
    if (c.broken) continue
    if (!(c.world === 'both' || c.world === game.world)) continue
    if (!rectHit(x, y, r, r, c)) continue

    hit = true
    c.hp -= dmg
    c.shakeT = 8
    spark(c.x + c.w / 2, c.y + c.h / 2, '#e3b5ff', 6, 2.6, 18)
    hooks?.sfx?.crystalHit?.()

    if (c.hp <= 0) {
      c.broken = true
      game.flags['broke_' + c.id] = true
      spark(c.x + c.w / 2, c.y + c.h / 2, '#e3b5ff', 22, 4.2, 34, 3)
      ring(c.x + c.w / 2, c.y + c.h / 2, '#d78aff', 8, 50, 22)
      shake(4)
      hooks?.sfx?.crystalBreak?.()
      if (c.drop) hooks?.dropOrb?.(c.x + c.w / 2, c.y + c.h / 2, c.world === 'both' ? game.world : c.world)
    }
  }

  return hit
}

export function updatePuzzles(players, hooks) {
  for (const c of pz.crystals) if (c.shakeT > 0) c.shakeT--

  for (const pl of pz.plates) {
    if (pl.solved) continue

    let pressed = false

    if (pl.world === game.world) {
      pressed = players.some(
        p => !p.downed && Math.abs(p.x - pl.x) < 22 && Math.abs(p.y - pl.y) < 22
      )
      if (!pressed) {
        pressed = pz.crates.some(
          c => c.world === pl.world && Math.abs(c.x - pl.x) < 20 && Math.abs(c.y - pl.y) < 20
        )
      }
    } else {
      // Crates keep a plate pressed even while the world is shifted away.
      pressed = pz.crates.some(
        c => c.world === pl.world && Math.abs(c.x - pl.x) < 20 && Math.abs(c.y - pl.y) < 20
      )
    }

    pl.pressed = pressed

    if (pressed) {
      if (!pl.ambushed && pl.ambush?.length) {
        pl.ambushed = true
        hooks?.spawnEnemies?.(pl.ambush)
        hooks?.toast?.('BẪY KÍCH HOẠT // GIỮ BỆ ĐỒNG BỘ')
      }
      pl.charge++
      if (pl.charge % 30 === 0) hooks?.sfx?.plate?.()

      if (pl.charge >= pl.need) {
        pl.solved = true
        game.flags['plate_' + pl.id] = true
        if (pl.door) game.flags['door_' + pl.door] = true
        hooks?.sfx?.station?.()
        spark(pl.x, pl.y, '#54e38e', 24, 4, 36, 3)
        ring(pl.x, pl.y, '#54e38e', 10, 80, 30, 3)
        floater(pl.x, pl.y - 24, 'ĐỒNG BỘ', '#54e38e', true)
        hooks?.onPlateSolved?.(pl)
      }
    } else if (pl.charge > 0) {
      pl.charge = Math.max(0, pl.charge - 2)
    }
  }
}

export function nearestHeal(x, y, range = 48) {
  let best = null
  let bd = range

  for (const h of pz.heals) {
    if (h.world !== game.world) continue
    const d = Math.hypot(x - h.x, y - h.y)
    if (d < bd) {
      bd = d
      best = h
    }
  }

  return best
}

export function useHeal(h) {
  if (h.used) return false
  h.used = true
  game.flags['heal_' + h.id] = true
  return true
}
