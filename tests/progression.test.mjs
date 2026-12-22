/* Regression tests for central progression gates, save/load sanitising,
   checkpoints, Echo Wing flags and Rift completion. */

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createInitialState,
  normalizeState,
  resetRun,
  gameState,
  checkCond
} from '../src/state.js'
import { levels, levelIndexFor } from '../src/levels.js'
import { riftRooms, riftFlags } from '../src/data/rift-rooms.js'
import {
  FINAL_SECTOR,
  echoWingComplete,
  normalizeEchoFlags,
  requiredRiftFlags,
  missingRiftFlags,
  expectedGateOpen,
  syncGateOpen,
  canUseFinalCore,
  canCompleteCombatSector,
  canCompleteRift,
  canAdvanceSector,
  sanitizeRiftState,
  sanitizeStateForLevel,
  sanitizeCheckpoint,
  clearSectorProgress
} from '../src/progression.js'
import {
  initRift,
  updateRift,
  rift,
  riftBlockedAt,
  riftHarmAt
} from '../src/puzzles.js'

const level = id => levels.find(l => l.sectorId === id)
const riftLevel = id => riftRooms.find(l => l.sectorId === id)

function baseFor(lv) {
  const s = createInitialState()
  s.progress.sectorId = lv.sectorId
  s.progress.chapter = lv.chapter
  if (lv.kind === 'rift') {
    s.flags['rift_' + lv.sectorId + '_core'] = false
    s.flags['rift_' + lv.sectorId + '_done'] = false
  }
  return s
}

function withInnerEcho(s, done = true) {
  s.flags.echoWing = {
    room: done ? 'tower' : 'hall',
    items: [],
    taken: {},
    flags: { echoWingDone: done },
    runes: [],
    bonds: {},
    selected: null,
    visited: done ? { hall: true, study: true, cellar: true, lab: true, tower: true } : {}
  }
  s.flags.echoWingDone = done
  s.flags.aldenCode = done
  return s
}

function validCombatState(id) {
  const lv = level(id)
  const s = baseFor(lv)
  if (id === 'sector-01') {
    s.flags.switchOn = true
  } else if (id === 'sector-03') {
    s.runtime.dataFound = true
    s.runtime.stationRestored = true
    s.runtime.nodesOn = [true, true]
  } else if (id === 'sector-05') {
    s.runtime.pickupsGot = [true, true, true]
    s.flags.dead_boss_sentinel = true
    s.flags.metSubject07 = true
  } else if (id === 'sector-07') {
    s.flags.relayA = true
    s.flags.relayB = true
    withInnerEcho(s, true)
  } else if (id === 'sector-09') {
    s.flags.seal1 = true
    s.flags.seal2 = true
    s.flags.seal3 = true
    s.flags.dead_boss_warden = true
  }
  if (id !== 'sector-09') s.runtime.collected = true
  syncGateOpen(s, lv)
  return s
}

function validRiftState(id) {
  const lv = riftLevel(id)
  const s = baseFor(lv)
  const room = lv.rift
  s.flags['rift_' + id + '_core'] = true
  s.flags['rift_' + id + '_done'] = true
  for (const f of requiredRiftFlags(lv)) s.flags[f] = true
  s.runtime.collected = true
  s.runtime.won = true
  s.runtime.positions.p1 = { x: room.exit.x + room.exit.w / 2, y: room.exit.y + room.exit.h / 2 }
  s.runtime.positions.p2 = { x: room.exit.x + room.exit.w / 2, y: room.exit.y + room.exit.h / 2 }
  return s
}

/* -------------------------------------------------------------------------- */
/*  Combat sectors: mandatory objectives and gate source                      */
/* -------------------------------------------------------------------------- */

test('combat exits require every mandatory objective, not just collected + gateOpen', () => {
  for (const id of ['sector-01', 'sector-03', 'sector-05', 'sector-07']) {
    const lv = level(id)
    const s = validCombatState(id)
    assert.equal(canCompleteCombatSector(s, lv), true, id + ' valid state should complete')
    s.runtime.collected = false
    assert.equal(canCompleteCombatSector(s, lv), false, id + ' needs the core')
  }
})

test('chapter 1: a stored gateOpen without the switch flag never opens the exit', () => {
  const lv = level('sector-01')
  const s = baseFor(lv)
  s.runtime.collected = true
  s.runtime.gateOpen = true // spoof / stale flag
  assert.equal(expectedGateOpen(s, lv), false)
  assert.equal(canCompleteCombatSector(s, lv), false)
  sanitizeStateForLevel(s, lv)
  assert.equal(s.runtime.gateOpen, false, 'sanitise must close a spoofed gate')
  assert.equal(canCompleteCombatSector(s, lv), false)
  s.flags.switchOn = true
  syncGateOpen(s, lv)
  assert.equal(s.runtime.gateOpen, true)
  assert.equal(canCompleteCombatSector(s, lv), true)
})

test('chapter 2: exit needs data, restored station, both nodes and matching gate', () => {
  const lv = level('sector-03')
  const base = validCombatState('sector-03')
  assert.equal(canCompleteCombatSector(base, lv), true)

  const noData = validCombatState('sector-03')
  noData.runtime.dataFound = false
  assert.equal(expectedGateOpen(noData, lv), false)
  assert.equal(canCompleteCombatSector(noData, lv), false)

  const noStation = validCombatState('sector-03')
  noStation.runtime.stationRestored = false
  assert.equal(canCompleteCombatSector(noStation, lv), false)

  const oneNode = validCombatState('sector-03')
  oneNode.runtime.nodesOn = [true, false]
  assert.equal(canCompleteCombatSector(oneNode, lv), false)

  const staleGate = validCombatState('sector-03')
  staleGate.runtime.dataFound = false
  staleGate.runtime.nodesOn = [false, false]
  staleGate.runtime.stationRestored = false
  staleGate.runtime.gateOpen = true
  sanitizeStateForLevel(staleGate, lv)
  assert.equal(staleGate.runtime.gateOpen, false)
  assert.equal(canCompleteCombatSector(staleGate, lv), false)
})

test('chapter 3: needs all pickups, Sentinel-9 dead and Subject 07 met', () => {
  const lv = level('sector-05')
  assert.equal(canCompleteCombatSector(validCombatState('sector-05'), lv), true)

  const noPickup = validCombatState('sector-05')
  noPickup.runtime.pickupsGot = [true, true, false]
  assert.equal(canCompleteCombatSector(noPickup, lv), false)
  assert.equal(expectedGateOpen(noPickup, lv), false)

  const bossAlive = validCombatState('sector-05')
  bossAlive.flags.dead_boss_sentinel = false
  assert.equal(canCompleteCombatSector(bossAlive, lv), false)
  assert.equal(expectedGateOpen(bossAlive, lv), false, 'gate must not open without killing Sentinel-9')

  const noSubject = validCombatState('sector-05')
  noSubject.flags.metSubject07 = false
  assert.equal(canCompleteCombatSector(noSubject, lv), false, 'meeting Subject 07 is mandatory')
})

test('chapter 4: exit needs both relays and a verified Echo Wing completion', () => {
  const lv = level('sector-07')
  assert.equal(canCompleteCombatSector(validCombatState('sector-07'), lv), true)

  const noRelay = validCombatState('sector-07')
  noRelay.flags.relayA = false
  assert.equal(canCompleteCombatSector(noRelay, lv), false)
  assert.equal(expectedGateOpen(noRelay, lv), false)

  const spoof = validCombatState('sector-07')
  spoof.flags.echoWing = { room: 'hall', flags: { echoWingDone: false } }
  spoof.flags.echoWingDone = true
  spoof.flags.aldenCode = true
  assert.equal(echoWingComplete(spoof), false, 'top-level flags alone are not treated as done')
  assert.equal(canCompleteCombatSector(spoof, lv), false)
  sanitizeStateForLevel(spoof, lv)
  assert.equal(spoof.flags.echoWingDone, false)
  assert.equal(spoof.flags.aldenCode, false)
  assert.equal(canCompleteCombatSector(spoof, lv), false)

  const missingCode = validCombatState('sector-07')
  missingCode.flags.aldenCode = false
  assert.equal(echoWingComplete(missingCode), false)
  assert.equal(canCompleteCombatSector(missingCode, lv), false)
})

test('lab 07 condition uses verified Echo Wing completion', () => {
  const lv = level('sector-07')
  const lab = lv.terminals.find(t => t.id === 'c4_lab')
  const spoof = baseFor(lv)
  withInnerEcho(spoof, false)
  spoof.flags.echoWingDone = true
  spoof.flags.aldenCode = true
  assert.equal(checkCond(spoof, lab.cond), false)
  const real = baseFor(lv)
  withInnerEcho(real, true)
  assert.equal(checkCond(real, lab.cond), true)
})

/* -------------------------------------------------------------------------- */
/*  Final core, ending save and checkpoints                                   */
/* -------------------------------------------------------------------------- */

test('final core requires all three seals and the Warden defeated', () => {
  const lv = level('sector-09')
  const s = validCombatState('sector-09')
  assert.equal(canUseFinalCore(s, lv), true)

  const noSeal = validCombatState('sector-09')
  noSeal.flags.seal2 = false
  noSeal.runtime.gateOpen = true // spoof
  assert.equal(canUseFinalCore(noSeal, lv), false)
  sanitizeStateForLevel(noSeal, lv)
  assert.equal(noSeal.runtime.gateOpen, false)
  assert.equal(canUseFinalCore(noSeal, lv), false)

  const bossAlive = validCombatState('sector-09')
  bossAlive.flags.dead_boss_warden = false
  assert.equal(canUseFinalCore(bossAlive, lv), false)
})

test('loaded final-sector save keeps only a valid ending and clears invalid flags', () => {
  const lv = level('sector-09')
  const good = validCombatState('sector-09')
  good.ending = 'true_parallax'
  good.flags.finalIntent = 'sync'
  good.runtime.collected = true
  good.runtime.won = true
  sanitizeStateForLevel(good, lv)
  assert.equal(good.ending, 'true_parallax')
  assert.equal(good.runtime.won, true)
  assert.equal(good.runtime.collected, true)

  const bad = validCombatState('sector-09')
  bad.ending = 'true_parallax'
  bad.flags.finalIntent = 'sync'
  bad.runtime.collected = true
  bad.runtime.won = true
  bad.flags.seal3 = false
  sanitizeStateForLevel(bad, lv)
  assert.equal(bad.ending, null)
  assert.equal(bad.runtime.won, false)
  assert.equal(bad.runtime.collected, false)
  assert.equal(bad.flags.finalIntent, null)
})

test('checkpoint filter strips future-branch leaks and rejects invalid snapshots', () => {
  const lv = level('sector-09')
  const cp = validCombatState('sector-09')
  withInnerEcho(cp, true)
  cp.stats.truth = 7
  cp.flags.subject07Promise = true
  // Simulate a snapshot polluted with post-ending flags.
  cp.ending = 'true_parallax'
  cp.flags.finalIntent = 'sync'
  cp.runtime.collected = true
  cp.runtime.won = true
  const clean = sanitizeCheckpoint(cp, lv)
  assert.ok(clean)
  assert.equal(clean.ending, null)
  assert.equal(clean.flags.finalIntent, null)
  assert.equal(clean.runtime.collected, false)
  assert.equal(clean.runtime.won, false)
  assert.equal(clean.runtime.gateOpen, true, 'pre-choice seals still open the gate')
  assert.equal(clean.flags.echoWingDone, true)
  assert.equal(clean.flags.aldenCode, true)
  assert.equal(clean.stats.truth, 7)
  assert.equal(clean.flags.subject07Promise, true)

  const wrongSector = validCombatState('sector-07')
  withInnerEcho(wrongSector, true)
  assert.equal(sanitizeCheckpoint(wrongSector, lv), null)

  const noSeals = validCombatState('sector-09')
  withInnerEcho(noSeals, true)
  noSeals.flags.seal1 = false
  assert.equal(sanitizeCheckpoint(noSeals, lv), null)

  const spoofEcho = validCombatState('sector-09')
  spoofEcho.flags.echoWing = { room: 'hall', flags: { echoWingDone: false } }
  spoofEcho.flags.echoWingDone = true
  spoofEcho.flags.aldenCode = true
  assert.equal(sanitizeCheckpoint(spoofEcho, lv), null)
})

/* -------------------------------------------------------------------------- */
/*  Rift rooms: core, exit pad, r-flags, done flag                            */
/* -------------------------------------------------------------------------- */

test('rift completion requires matching core, done flag, all switch flags and players on exit pad', () => {
  for (const room of riftRooms) {
    const s = validRiftState(room.sectorId)
    const players = [{ x: s.runtime.positions.p1.x, y: s.runtime.positions.p1.y }]
    assert.equal(canCompleteRift(s, room, players), true, room.sectorId + ' valid completion')

    const noCoreFlag = validRiftState(room.sectorId)
    noCoreFlag.flags['rift_' + room.sectorId + '_core'] = false
    assert.equal(canCompleteRift(noCoreFlag, room, players), false, room.sectorId + ' needs core flag')

    const noDone = validRiftState(room.sectorId)
    noDone.flags['rift_' + room.sectorId + '_done'] = false
    assert.equal(canCompleteRift(noDone, room, players), false, room.sectorId + ' needs done flag')

    const firstSwitch = requiredRiftFlags(room)[0]
    const noSwitch = validRiftState(room.sectorId)
    noSwitch.flags[firstSwitch] = false
    assert.ok(missingRiftFlags(noSwitch.flags, room).includes(firstSwitch))
    assert.equal(canCompleteRift(noSwitch, room, players), false, room.sectorId + ' needs ' + firstSwitch)

    const offPad = validRiftState(room.sectorId)
    offPad.runtime.positions.p1 = { x: 48, y: 452 }
    assert.equal(canCompleteRift(offPad, room, [{ x: 48, y: 452 }]), false, room.sectorId + ' needs exit pad')
  }
})

test('rift sanitise syncs core/done/won and drops flags from other rooms', () => {
  const room = riftLevel('sector-02')
  const s = baseFor(room)
  s.flags.r2_syncA = true // belongs to sector-04, not sector-02
  s.flags.r1_dockGate = true
  s.flags['rift_sector-02_done'] = true // done without core
  s.runtime.collected = true
  s.runtime.won = true
  sanitizeStateForLevel(s, room)
  assert.equal(s.flags.r2_syncA, undefined, 'foreign rift flag removed')
  assert.equal(s.flags.r1_dockGate, true)
  assert.equal(s.flags['rift_sector-02_done'], undefined, 'done cannot exist without core')
  assert.equal(s.runtime.collected, false)
  assert.equal(s.runtime.won, false)
  assert.equal(canCompleteRift(s, room), false)

  const good = validRiftState('sector-02')
  good.ending = 'collapse'
  good.flags.finalIntent = 'echo'
  sanitizeStateForLevel(good, room)
  assert.equal(good.runtime.collected, true)
  assert.equal(good.runtime.won, true)
  assert.equal(good.ending, null)
  assert.equal(good.flags.finalIntent, null)
  assert.equal(canCompleteRift(good, room, [{ x: good.runtime.positions.p1.x, y: good.runtime.positions.p1.y }]), true)
})

test('rift sanitise rejects done flag when switches are missing or players left the pad', () => {
  const room = riftLevel('sector-02')
  const noSwitch = validRiftState('sector-02')
  noSwitch.flags.r1_dockGate = false
  sanitizeStateForLevel(noSwitch, room)
  assert.equal(noSwitch.flags['rift_sector-02_done'], undefined)
  assert.equal(noSwitch.flags['rift_sector-02_core'], true)
  assert.equal(noSwitch.runtime.collected, true)
  assert.equal(noSwitch.runtime.won, false)
  assert.equal(canCompleteRift(noSwitch, room), false)

  const offPad = validRiftState('sector-02')
  offPad.runtime.positions.p1 = { x: 48, y: 452 }
  sanitizeStateForLevel(offPad, room)
  assert.equal(offPad.flags['rift_sector-02_done'], undefined)
  assert.equal(offPad.runtime.won, false)
  assert.equal(canCompleteRift(offPad, room), false)
})

test('rift updateRift never completes from stale collected or skipped switches', () => {
  const lv = riftLevel('sector-02')
  const room = lv.rift
  resetRun(gameState)
  Object.assign(gameState.progress, { sectorId: lv.sectorId, chapter: lv.chapter, world: 0 })
  initRift(lv, { coop: false, restore: false })
  try {
    // Stale runtime collected must not open the exit.
    gameState.runtime.collected = true
    const ex = room.exit
    const p = rift.players[0]
    p.x = ex.x + ex.w / 2
    p.y = ex.y + ex.h / 2
    assert.equal(updateRift([{}], {}), false)
    assert.equal(gameState.flags['rift_sector-02_core'], undefined)
    assert.equal(gameState.flags['rift_sector-02_done'], undefined)
    assert.equal(rift.done, false)

    // Core flag + on pad, but switch flag missing: still no completion.
    gameState.flags['rift_sector-02_core'] = true
    gameState.flags.r1_dockGate = false
    assert.equal(updateRift([{}], {}), false)
    assert.equal(gameState.flags['rift_sector-02_done'], undefined)

    // All mandatory switch flags + core + on pad: completes.
    for (const f of requiredRiftFlags(lv)) gameState.flags[f] = true
    assert.equal(updateRift([{}], {}), true)
    assert.equal(gameState.flags['rift_sector-02_done'], true)
    assert.equal(rift.done, true)
  } finally {
    resetRun(gameState)
  }
})

test('rift bounds and locked doors block movement', () => {
  for (const room of riftRooms) {
    const r = room.rift
    assert.equal(riftBlockedAt(r, 0, 5, 200), true, room.sectorId + ' left bound')
    assert.equal(riftBlockedAt(r, 0, 410, 200), true, room.sectorId + ' right bound')
    assert.equal(riftBlockedAt(r, 0, 200, 510), true, room.sectorId + ' bottom bound')
    assert.equal(riftBlockedAt(r, 0, 200, 20), true, room.sectorId + ' top bound')
    for (const d of r.doors || []) {
      const flags = {}
      const cx = d.x + d.w / 2
      const cy = d.y + d.h / 2
      if (d.world === 0 || d.world === 'both') {
        assert.equal(riftBlockedAt(r, 0, cx, cy, 9, 9, flags), true, room.sectorId + ' locked door ' + d.id)
      }
      if (d.world === 1 || d.world === 'both') {
        assert.equal(riftBlockedAt(r, 1, cx, cy, 9, 9, flags), true, room.sectorId + ' locked door ' + d.id)
      }
      // Also verify a world switch target inside a closed door is blocked.
      if (d.world === 0) assert.equal(riftBlockedAt(r, 0, cx, cy, 9, 9, {}), true)
    }
  }
  void riftFlags
  void riftHarmAt
})

/* -------------------------------------------------------------------------- */
/*  Save/load/reset and transition sanitising                                 */
/* -------------------------------------------------------------------------- */

test('sanitising a restored save clears wrong won/collected/gate from another sector', () => {
  const lv = level('sector-05')
  const s = validCombatState('sector-05')
  s.runtime.pickupsGot = [false, false, false]
  s.flags.dead_boss_sentinel = false
  s.runtime.won = true
  s.runtime.collected = true
  s.runtime.gateOpen = true
  sanitizeStateForLevel(s, lv)
  assert.equal(s.runtime.gateOpen, false)
  assert.equal(s.runtime.won, false)
  assert.equal(canCompleteCombatSector(s, lv), false)

  const legacy = normalizeState({
    version: 4,
    progress: { chapter: 0, sectorId: 'sector-01', world: 0 },
    runtime: { gateOpen: true, collected: true, won: true }
  })
  sanitizeStateForLevel(legacy, level('sector-01'))
  assert.equal(legacy.runtime.gateOpen, false)
  assert.equal(legacy.runtime.won, false)
  assert.equal(canCompleteCombatSector(legacy, level('sector-01')), false)
})

test('restart/leave reset clears dead flags, relays, seals, switchOn and rift flags but keeps story', () => {
  // Chapter 1 switch source
  const c1 = validCombatState('sector-01')
  c1.flags.dead_c1_a1 = true
  clearSectorProgress(c1, level('sector-01'))
  assert.equal(c1.flags.switchOn, undefined)
  assert.equal(c1.flags.dead_c1_a1, undefined)
  assert.equal(c1.runtime.gateOpen, false)
  assert.equal(c1.runtime.won, false)
  assert.equal(c1.runtime.collected, false)

  // Chapter 4 relays + dead enemies; Echo Wing completion is story and stays.
  const c4 = validCombatState('sector-07')
  c4.flags.dead_c4_b1 = true
  c4.flags.broke_c4_cr1 = true
  c4.flags.subject07Promise = true
  c4.runtime.won = true
  c4.flags.finalIntent = 'sync'
  clearSectorProgress(c4, level('sector-07'))
  assert.equal(c4.flags.relayA, undefined)
  assert.equal(c4.flags.relayB, undefined)
  assert.equal(c4.flags.dead_c4_b1, undefined)
  assert.equal(c4.flags.broke_c4_cr1, undefined)
  assert.equal(c4.flags.echoWingDone, true, 'Echo Wing stays complete')
  assert.equal(c4.flags.aldenCode, true)
  assert.equal(c4.flags.subject07Promise, true, 'story promise stays')
  assert.equal(c4.runtime.gateOpen, false)
  assert.equal(c4.runtime.collected, false)
  assert.equal(c4.runtime.won, false)
  assert.equal(c4.flags.finalIntent, null)
  assert.equal(canCompleteCombatSector(c4, level('sector-07')), false)

  // Chapter 5 seals + Warden
  const c5 = validCombatState('sector-09')
  c5.flags.dead_c5_h1 = true
  clearSectorProgress(c5, level('sector-09'))
  assert.equal(c5.flags.seal1, undefined)
  assert.equal(c5.flags.seal2, undefined)
  assert.equal(c5.flags.seal3, undefined)
  assert.equal(c5.flags.dead_boss_warden, undefined)
  assert.equal(c5.runtime.gateOpen, false)
  assert.equal(canUseFinalCore(c5, level('sector-09')), false)

  // Rift room
  const r2 = validRiftState('sector-04')
  r2.flags.r1_dockGate = true
  clearSectorProgress(r2, riftLevel('sector-04'))
  assert.equal(r2.flags.r2_syncA, undefined)
  assert.equal(r2.flags.r2_syncB, undefined)
  assert.equal(r2.flags.r2_redir, undefined)
  assert.equal(r2.flags.r1_dockGate, undefined)
  assert.equal(r2.flags['rift_sector-04_core'], undefined)
  assert.equal(r2.flags['rift_sector-04_done'], undefined)
  assert.equal(r2.runtime.collected, false)
  assert.equal(r2.runtime.won, false)
})

test('next sector is allowed only after the current sector truly passes its rule', () => {
  const rift = riftLevel('sector-02')
  const rs = validRiftState('sector-02')
  const players = [{ x: rs.runtime.positions.p1.x, y: rs.runtime.positions.p1.y }]
  assert.equal(canAdvanceSector(rs, rift, players), true)
  rs.flags.r1_dockGate = false
  assert.equal(canAdvanceSector(rs, rift, players), false)

  const combat = level('sector-03')
  const cs = validCombatState('sector-03')
  cs.runtime.won = true
  assert.equal(canAdvanceSector(cs, combat), true)
  cs.runtime.won = true
  cs.runtime.nodesOn = [true, false]
  assert.equal(canAdvanceSector(cs, combat), false)
  cs.runtime.won = false
  cs.runtime.nodesOn = [true, true]
  assert.equal(canAdvanceSector(cs, combat), false, 'must have won flag')

  const finalLv = level(FINAL_SECTOR)
  const fs = validCombatState(FINAL_SECTOR)
  fs.runtime.won = true
  assert.equal(canAdvanceSector(fs, finalLv), false)
  assert.equal(levelIndexFor('sector-09', 4), levels.length - 1)
})
