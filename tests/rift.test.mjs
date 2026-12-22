import { test } from 'node:test'
import assert from 'node:assert/strict'

import { riftRooms, riftFlags } from '../src/data/rift-rooms.js'
import { riftBlockedAt, riftHarmAt, riftFlagOn } from '../src/puzzles.js'

/*
 * Solvability proof for the four Phase Rift rooms.
 * Positions are sampled on a 4 px grid anchored at (48, 48). Every wall, door
 * and hazard is thicker than 4 px, so a grid path is a valid continuous path
 * and vice versa (up to the 9 px body half-size used by the engine).
 */

const HW = 9
const HH = 9
const TOUCH = 46
const GRID = 4
const BASE = 48
const EMPTY_FLAGS = {}

function free(room, wi, x, y, flags) {
  return !riftBlockedAt(room, wi, x, y, HW, HH, flags) && !riftHarmAt(room, wi, x, y, HW, HH, flags)
}

function reachable(room, wi, start, flags) {
  const seen = new Set()
  const queue = []
  const toKey = (x, y) => x + ',' + y
  const push = (x, y) => {
    const k = toKey(x, y)
    if (seen.has(k)) return
    if (!free(room, wi, x, y, flags)) return
    seen.add(k)
    queue.push([x, y])
  }
  push(start.x, start.y)
  while (queue.length) {
    const [x, y] = queue.pop()
    push(x + GRID, y)
    push(x - GRID, y)
    push(x, y + GRID)
    push(x, y - GRID)
  }
  return seen
}

function distToCellSet(cells, x, y) {
  let best = Infinity
  for (const key of cells) {
    const [cx, cy] = key.split(',').map(Number)
    const d = Math.hypot(cx - x, cy - y)
    if (d < best) best = d
  }
  return best
}

function inExitPad(room, x, y) {
  const e = room.exit
  return x + HW > e.x && x - HW < e.x + e.w && y + HH > e.y && y - HH < e.y + e.h
}

function exitReach(cells, room) {
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number)
    if (inExitPad(room, x, y)) return true
  }
  return false
}

function flagsWith(flags, sw) {
  return { ...flags, ...(sw.flags || {}), [sw.flag]: true }
}

function flagMask(room, flags) {
  const names = riftFlags(room)
  return names.map(n => (flags[n] ? '1' : '0')).join('')
}

function maskToFlags(room, mask) {
  const flags = {}
  riftFlags(room).forEach((n, i) => {
    if (mask[i] === '1') flags[n] = true
  })
  return flags
}

/** Solo: one player may walk, press switches and swap worlds with E. */
function solveSolo(level) {
  const room = level.rift
  const names = riftFlags(level)
  const startMask = '0'.repeat(names.length)
  const start = room.starts[0]
  const seen = new Set()
  const queue = [{ wi: 0, x: start.x, y: start.y, mask: startMask, got: false }]
  const push = (state, wi, x, y) => {
    const flags = maskToFlags(room, state.mask)
    if (!free(room, wi, x, y, flags)) return
    const key = wi + '|' + x + ',' + y + '|' + state.mask + '|' + (state.got ? 1 : 0)
    if (seen.has(key)) return
    seen.add(key)
    queue.push({ wi, x, y, mask: state.mask, got: state.got })
  }
  const finish = () => {
    // drain the queue
  }
  seen.add('0|' + start.x + ',' + start.y + '|' + startMask + '|0')
  let solved = false
  let pressedAny = 0

  while (queue.length && !solved) {
    const s = queue.pop()
    const flags = maskToFlags(room, s.mask)

    // interact: press a switch in this world if close enough
    for (const sw of room.switches || []) {
      if (sw.world !== s.wi) continue
      if (riftFlagOn(flags, sw.flag)) continue
      if (Math.hypot(s.x - sw.x, s.y - sw.y) < TOUCH) {
        const nextMask = flagMask(room, flagsWith(flags, sw))
        if (nextMask !== s.mask) {
          pressedAny++
          push(s, s.wi, s.x, s.y) // placeholder to reuse key logic
          queue.pop()
          const key = s.wi + '|' + s.x + ',' + s.y + '|' + nextMask + '|' + (s.got ? 1 : 0)
          if (!seen.has(key)) {
            seen.add(key)
            queue.push({ wi: s.wi, x: s.x, y: s.y, mask: nextMask, got: s.got })
          }
        }
      }
    }

    // E: swap world at the same spot when the other side is free and safe
    const other = 1 - s.wi
    if (free(room, other, s.x, s.y, flags)) {
      const key = other + '|' + s.x + ',' + s.y + '|' + s.mask + '|' + (s.got ? 1 : 0)
      if (!seen.has(key)) {
        seen.add(key)
        queue.push({ wi: other, x: s.x, y: s.y, mask: s.mask, got: s.got })
      }
    }

    // collect core / reach exit
    let got = s.got
    if (!got && Math.hypot(s.x - room.core.x, s.y - room.core.y) <= (room.core.r || 34)) got = true
    if (got && inExitPad(room, s.x, s.y)) {
      solved = true
      break
    }
    if (got !== s.got) {
      const key = s.wi + '|' + s.x + ',' + s.y + '|' + s.mask + '|1'
      if (!seen.has(key)) {
        seen.add(key)
        queue.push({ wi: s.wi, x: s.x, y: s.y, mask: s.mask, got: true })
      }
    }

    // movement
    for (const [dx, dy] of [
      [GRID, 0],
      [-GRID, 0],
      [0, GRID],
      [0, -GRID]
    ]) {
      push(s, s.wi, s.x + dx, s.y + dy)
    }
  }

  return { solved, pressedAny }
}

/** Co-op: P1 fixed in World A, P2 fixed in World B, flags are shared. */
function solveCoop(level) {
  const room = level.rift
  const names = riftFlags(level)
  const startMask = '0'.repeat(names.length)
  const startA = room.starts[0]
  const startB = room.starts[1]

  const cache = new Map()
  const reach = (wi, mask) => {
    const key = wi + '|' + mask
    if (!cache.has(key)) cache.set(key, reachable(room, wi, wi === 0 ? startA : startB, maskToFlags(room, mask)))
    return cache.get(key)
  }
  const coreReach = (wi, mask) => {
    const cells = reach(wi, mask)
    return distToCellSet(cells, room.core.x, room.core.y) <= (room.core.r || 34)
  }
  const exitOk = (wi, mask) => exitReach(reach(wi, mask), room)

  const seenMasks = new Set([startMask])
  const queue = [startMask]
  let best = null

  while (queue.length) {
    const mask = queue.shift()
    const flags = maskToFlags(room, mask)
    const cellsA = reach(0, mask)
    const cellsB = reach(1, mask)

    if (coreReach(0, mask) && coreReach(1, mask) && exitOk(0, mask) && exitOk(1, mask)) {
      best = mask
      break
    }

    for (const sw of room.switches || []) {
      if (riftFlagOn(flags, sw.flag)) continue
      const cells = sw.world === 0 ? cellsA : cellsB
      if (distToCellSet(cells, sw.x, sw.y) >= TOUCH) continue
      const nextMask = flagMask(room, flagsWith(flags, sw))
      if (seenMasks.has(nextMask)) continue
      seenMasks.add(nextMask)
      queue.push(nextMask)
    }
  }

  return { solved: !!best, finalMask: best }
}

test('rift rooms: every room exposes its four mechanics', () => {
  assert.equal(riftRooms.length, 4)
  const all = riftRooms
  const hasSolid = all.every(r => r.rift.worlds.every(w => (w.solids || []).length > 0))
  const hasHazard = all.every(r => r.rift.worlds.every(w => (w.hazards || []).length > 0))
  const hasDoor = all.every(r => (r.rift.doors || []).length > 0)
  const hasSwitch = all.every(r => (r.rift.switches || []).length > 0)
  const withLaser = all.filter(r => (r.rift.lasers || []).length > 0)
  const withCross = all.filter(r =>
    r.rift.switches.some(sw =>
      [...(r.rift.doors || []), ...(r.rift.lasers || [])].some(d => {
        const names = Array.isArray(d.flag) ? d.flag : [d.flag]
        return d.world !== sw.world && names.some(n => n && (n === sw.flag || n in (sw.flags || {})))
      })
    )
  )
  assert.ok(hasSolid, 'phase platforms')
  assert.ok(hasHazard, 'rift bands')
  assert.ok(hasDoor, 'sync gates')
  assert.ok(hasSwitch, 'switches')
  assert.ok(withLaser.length >= 2, 'redirect lasers (rooms 2 and 4)')
  assert.ok(withCross.length >= 2, 'cross-world switches (rooms 1 and 3/4)')
})

test('rift doors: array flag needs every listed half', () => {
  assert.equal(riftFlagOn({ a: true }, ['a', 'b']), false)
  assert.equal(riftFlagOn({ a: true, b: true }, ['a', 'b']), true)
  assert.equal(riftFlagOn({}, 'a'), false)
  assert.equal(riftFlagOn({ a: 1 }, 'a'), true)
})

for (const room of riftRooms) {
  test(`solo can finish ${room.sectorId} (${room.title})`, () => {
    const res = solveSolo(room)
    assert.equal(res.solved, true, `no solo path through ${room.sectorId}`)
    assert.ok(res.pressedAny > 0, 'the solo path must use at least one switch')
  })

  test(`co-op (split) can finish ${room.sectorId} (${room.title})`, () => {
    const res = solveCoop(room)
    assert.equal(res.solved, true, `no co-op path through ${room.sectorId}`)
    assert.notEqual(res.finalMask, '0'.repeat(riftFlags(room).length), 'co-op must use switches')
  })
}

test('co-op forces both halves of the sync gate open in sector-04', () => {
  const room = riftRooms.find(r => r.sectorId === 'sector-04')
  const door = room.rift.doors[0]
  const flags = {}
  assert.equal(riftBlockedAt(room.rift, 0, 273, 140, HW, HH, flags), true)
  flags.r2_syncA = true
  assert.equal(riftBlockedAt(room.rift, 0, 273, 140, HW, HH, flags), true, 'one half is not enough')
  flags.r2_syncB = true
  assert.equal(riftBlockedAt(room.rift, 0, 273, 140, HW, HH, flags), false, 'both halves open the gate')
  assert.ok(door.flag.includes('r2_syncA') && door.flag.includes('r2_syncB'))
})

test('redirect laser flips: A is on before, B is on after', () => {
  const room = riftRooms.find(r => r.sectorId === 'sector-04')
  const laserA = room.rift.lasers.find(l => l.world === 0)
  const laserB = room.rift.lasers.find(l => l.world === 1)
  const before = {}
  const after = { r2_redir: true }
  assert.ok(riftHarmAt(room.rift, 0, laserA.x + 4, 200, HW, HH, before) === laserA.id)
  assert.equal(riftHarmAt(room.rift, 1, laserB.x + 4, 200, HW, HH, before), null)
  assert.equal(riftHarmAt(room.rift, 0, laserA.x + 4, 200, HW, HH, after), null)
  assert.ok(riftHarmAt(room.rift, 1, laserB.x + 4, 200, HW, HH, after) === laserB.id)
})

test('void bands burn outside the corridor, not inside it', () => {
  for (const room of riftRooms) {
    const r = room.rift
    const lowY = r.worlds[0].hazards[0].y + r.worlds[0].hazards[0].h / 2
    // World A corridor x 176..240
    assert.equal(riftHarmAt(r, 0, 208, lowY, HW, HH, EMPTY_FLAGS), null, `${room.sectorId} A corridor`)
    // World B corridor x 296..360
    assert.equal(riftHarmAt(r, 1, 328, lowY, HW, HH, EMPTY_FLAGS), null, `${room.sectorId} B corridor`)
    // Outside the corridor both worlds burn
    assert.equal(riftHarmAt(r, 0, 130, lowY, HW, HH, EMPTY_FLAGS), 'void')
    assert.equal(riftHarmAt(r, 1, 130, lowY, HW, HH, EMPTY_FLAGS), 'void')
  }
})
