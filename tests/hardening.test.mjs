/* Regression tests for the v4.9 hardening pass:
   - 11/11 ending ids reachable through the declarative rule table (no shadow)
   - echoWingDone / aldenCode / Prism Wing flag round-trips + c4_lab gate
   - rewind archive keeps every unlocked ending (union-only)
   - heal events restore exactly 100 HP
   - Prism Wing (Observation Room): entry, full puzzle, save/load, anti-skip
   - anti-skip / clipping: locked gate blocks world shift, spam cannot re-solve
   - dynamic key hints
*/

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createInitialState,
  normalizeState,
  serializeState,
  CHECKPOINT_KEY,
  writeSave,
  loadSave,
  loadArchive,
  saveArchive,
  unlockEnding,
  writeCheckpoint,
  loadCheckpoint,
  archiveMarks,
  cloneState,
  checkCond,
  evaluateEnding,
  evaluateEndingDebug,
  ENDING_ORDER,
  freshTrust
} from '../src/state.js'
import {
  echoWingComplete,
  prismWingComplete,
  deriveUnlockFlags,
  sanitizeStateForLevel,
  sanitizeCheckpoint
} from '../src/progression.js'
import {
  ECHO_ITEMS,
  echoWingState,
  echoSelect,
  echoCombine
} from '../src/escape.js'
import { fpState, fpKeypad, fpUse, fpSolved } from '../src/firstperson.js'
import { levels } from '../src/levels.js'
import { game } from '../src/state.js'
import { setWorldRuntime, blockedAt } from '../src/world.js'
import { cb, initCombat, healPlayers, HEAL_AMOUNT } from '../src/combat.js'

class MemStorage {
  constructor(init = {}) {
    this.map = new Map(Object.entries(init))
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null
  }
  setItem(k, v) {
    this.map.set(k, String(v))
  }
  removeItem(k) {
    this.map.delete(k)
  }
}

function baseState() {
  return createInitialState()
}

/* -------------------------------------------------------------------------- */
/*  1. 11/11 endings are reachable and never shadowed                         */
/* -------------------------------------------------------------------------- */

function endingFixtures() {
  const mk = (mutate) => {
    const s = baseState()
    mutate(s)
    return s
  }
  return {
    a_new_dawn: mk(s => {
      s.flags.finalIntent = 'echo'
      s.stats.trust = { ...freshTrust(), echo: 2, nova: 0 }
      s.stats.stability = 4
      s.stats.humanity = 3
      s.stats.truth = 5
    }),
    true_parallax: mk(s => {
      s.flags.finalIntent = 'sync'
      s.stats.truth = 7
      s.flags.observerMarks = 3
      s.stats.trust.nova = 2
      s.stats.trust.echo = 1
      s.flags.labOpened = true
      s.flags.subject07Promise = true
      s.flags.knowsEchoOrigin = true
    }),
    twin_light: mk(s => {
      s.progress.coop = true
      s.stats.bond = 4
      s.combat.remnantsSpared = 3
      s.stats.truth = 4
      s.flags.finalIntent = 'coop_together'
    }),
    two_worlds_one_hand: mk(s => {
      s.flags.finalIntent = 'ch2_bridge'
      s.flags.listenedVoice = true
    }),
    echo_beyond: mk(s => {
      s.flags.finalIntent = 'ch2_echo'
      s.flags.listenedVoice = true
    }),
    the_observer: mk(s => {
      s.flags.finalIntent = 'observer'
      s.flags.observerMarks = 5
      s.flags.observerContact = true
    }),
    sacrifice: mk(s => {
      s.flags.finalIntent = 'stay'
      s.stats.trust.nova = 1
      s.stats.humanity = 5
      s.stats.stability = 3
    }),
    betrayal: mk(s => {
      s.flags.finalIntent = 'echo'
      s.flags.novaTookMemory = true
      s.stats.trust.nova = 0
    }),
    paradox: mk(s => {
      s.flags.finalIntent = 'loop'
    }),
    false_reality: mk(s => {
      s.flags.finalIntent = 'echo'
      s.stats.truth = 2
      s.stats.trust.echo = 1
      s.stats.trust.nova = 0
    }),
    collapse: mk(s => {
      s.flags.finalIntent = 'echo'
      s.stats.truth = 6
      s.stats.stability = 2
      s.stats.humanity = 5
      s.stats.truth = 6
      s.stats.trust.echo = 1
      s.stats.trust.nova = 0
    })
  }
}

test('ending evaluator: all 11 ending ids are reachable via the rule table', () => {
  assert.equal(ENDING_ORDER.length, 11)
  const fixtures = endingFixtures()
  for (const id of ENDING_ORDER) {
    const s = fixtures[id]
    assert.ok(s, 'fixture exists for ' + id)
    assert.equal(evaluateEnding(s), id, 'reachable ending: ' + id)
    const dbg = evaluateEndingDebug(s)
    assert.equal(dbg.ending, id)
    assert.equal(typeof dbg.winningRuleId, 'string')
    assert.ok(dbg.winningRuleId.length > 0)
    assert.ok(dbg.priority >= 1 && dbg.priority <= 10)
  }
})

test('ending evaluator: high-priority TRUE PARALLAX / promise survive world switch + reload', () => {
  const s = endingFixtures().true_parallax
  deriveUnlockFlags(s)
  s.progress.world = 1
  const saved = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  assert.equal(saved.flags.subject07Promise, true)
  assert.equal(saved.flags.labOpened, true)
  assert.equal(saved.flags.knowsEchoOrigin, true)
  assert.equal(saved.flags.observerMarks, 3)
  saved.flags.finalIntent = 'sync'
  assert.equal(evaluateEnding(saved), 'true_parallax')
  assert.equal(evaluateEndingDebug(saved).winningRuleId, 'true_parallax')
})

/* -------------------------------------------------------------------------- */
/*  2. Echo / Prism flag round-trips and c4_lab gate                          */
/* -------------------------------------------------------------------------- */

test('echoWingDone / aldenCode round-trip through flat, nested, save/load and c4_lab', () => {
  const lv = levels.find(l => l.sectorId === 'sector-07')
  const lab = lv.terminals.find(t => t.id === 'c4_lab')

  // Real completion: flat + nested flags agree.
  const real = baseState()
  real.flags.echoWingDone = true
  real.flags.aldenCode = true
  real.flags.echoWing = { flags: { echoWingDone: true } }
  deriveUnlockFlags(real)
  assert.equal(echoWingComplete(real), true)
  assert.equal(checkCond(real, lab.cond), true)

  // Save / load keeps completion.
  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(real))))
  assert.equal(echoWingComplete(round), true)
  sanitizeStateForLevel(round, lv)
  assert.equal(round.flags.echoWingDone, true)
  assert.equal(round.flags.aldenCode, true)
  assert.equal(checkCond(round, lab.cond), true)

  // Legacy / checkpoint save without the nested object: flat flags win.
  const legacy = baseState()
  legacy.flags.echoWingDone = true
  legacy.flags.aldenCode = true
  delete legacy.flags.echoWing
  sanitizeStateForLevel(legacy, lv)
  assert.equal(legacy.flags.echoWingDone, true, 'nested absence must not wipe flat flags')
  assert.equal(legacy.flags.aldenCode, true)
  assert.equal(echoWingComplete(legacy), true)
  assert.equal(checkCond(legacy, lab.cond), true)

  // Spoof: nested explicitly false still blocks the flat-only cheat.
  const spoof = baseState()
  spoof.flags.echoWing = { room: 'hall', flags: { echoWingDone: false } }
  spoof.flags.echoWingDone = true
  spoof.flags.aldenCode = true
  sanitizeStateForLevel(spoof, lv)
  assert.equal(spoof.flags.echoWingDone, false)
  assert.equal(spoof.flags.aldenCode, false)
  assert.equal(echoWingComplete(spoof), false)
  assert.equal(checkCond(spoof, lab.cond), false)
})

test('Prism Wing flags sync flat <-> nested and persist through save/load', () => {
  const s = baseState()
  const f = fpState(s)
  f.closeup = 'mirror'
  const ew = echoWingState(s)
  ew.items.push('fp_lens', 'fp_shard')
  echoSelect(s, 'fp_lens')
  const res = echoCombine(s, 'fp_lens', 'fp_shard')
  assert.ok(res && res.solved)
  assert.equal(fpSolved(s), true)
  assert.equal(s.flags.fpEchoSolved, true)
  assert.equal(s.flags.prismWingDone, true)
  assert.equal(s.flags.prismSolved, true)
  assert.equal(s.flags.prismWing.flags.prismWingDone, true)
  assert.equal(s.flags.prismWing.flags.prismSolved, true)
  assert.equal(prismWingComplete(s), true)

  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  deriveUnlockFlags(round)
  assert.equal(prismWingComplete(round), true)
  assert.equal(round.flags.fpEchoSolved, true)
  assert.equal(round.flags.prismWing.flags.prismWingDone, true)

  // Restoring on the final sector must keep the Prism completion.
  sanitizeStateForLevel(round, levels[levels.length - 1])
  assert.equal(prismWingComplete(round), true)
  assert.equal(round.flags.fpEchoSolved, true)
})

/* -------------------------------------------------------------------------- */
/*  3. Rewind: archive is union-only and survives multiple endings            */
/* -------------------------------------------------------------------------- */

test('rewind after Ending 1 -> Ending 2 keeps both endings in parallax-archive-v4', () => {
  const store = new MemStorage()
  const meta = loadArchive(store)
  // Ending 1
  assert.equal(unlockEnding(meta, 'a_new_dawn'), true)
  const marked = baseState()
  marked.flags.mark1 = true
  marked.flags.mark2 = true
  archiveMarks(meta, marked)
  saveArchive(meta, store)
  // Rewind happens: checkpoint restores the run state, archive is untouched.
  const cp = baseState()
  cp.progress.chapter = 4
  cp.progress.sectorId = 'sector-09'
  cp.flags.seal1 = true
  cp.flags.seal2 = true
  cp.flags.seal3 = true
  cp.flags.dead_boss_warden = true
  cp.flags.echoWingDone = true
  cp.flags.aldenCode = true
  cp.flags.echoWing = { flags: { echoWingDone: true } }
  writeCheckpoint(cp, store)
  const reloadedMeta = loadArchive(store)
  assert.deepEqual(reloadedMeta.endings, ['a_new_dawn'])
  // Ending 2 after the rewind
  assert.equal(unlockEnding(reloadedMeta, 'true_parallax'), true)
  saveArchive(reloadedMeta, store)

  const finalMeta = loadArchive(store)
  assert.deepEqual(finalMeta.endings, ['a_new_dawn', 'true_parallax'])
  assert.ok(finalMeta.endings.includes('a_new_dawn'), 'rewind never dropped ending 1')
  assert.deepEqual(finalMeta.marks, ['mark1', 'mark2'], 'archive mark collection is union-only')

  // Checkpoint deep-copy: later live mutations never touch the snapshot.
  const live = normalizeState(JSON.parse(JSON.stringify(serializeState(cp))))
  const snapshot = cloneState(live)
  live.flags.subject07Promise = false
  live.flags.echoWing.flags.echoWingDone = false
  assert.equal(snapshot.flags.echoWing.flags.echoWingDone, true)
  const loadedCp = sanitizeCheckpoint(loadCheckpoint(store), levels[levels.length - 1])
  assert.ok(loadedCp)
  assert.equal(loadedCp.flags.echoWingDone, true)
  assert.equal(loadedCp.flags.finalIntent, null)
})

test('checkpoint restore: migration runs before normalize, sanitize before merge', () => {
  // Legacy v3-shaped snapshot sitting in the checkpoint slot.
  const store = new MemStorage({
    [CHECKPOINT_KEY]: JSON.stringify({
      version: 3,
      savedAt: 1,
      chapter: 4,
      sectorId: 'sector-09',
      world: 1,
      flags: {
        seal1: true,
        seal2: true,
        seal3: true,
        dead_boss_warden: true,
        labOpened: true,
        subject07Promise: true,
        knowsEchoOrigin: true,
        observerMarks: 3,
        echoWingDone: true,
        aldenCode: true,
        echoWing: { flags: { echoWingDone: true } },
        fpEchoSolved: true,
        finalIntent: 'sync'
      },
      stats: { truth: 7, trust: { nova: 2, echo: 1 } },
      ending: 'true_parallax'
    })
  })

  const loaded = loadCheckpoint(store)
  assert.ok(loaded, 'v3 checkpoint migrates')
  assert.equal(loaded.version, 4, 'migrated to schema v4 before normalize')

  // Sanitising is isolated: the raw object is not mutated and story flags stay.
  const rawBefore = JSON.stringify(loaded)
  const cp = sanitizeCheckpoint(loaded, levels[levels.length - 1])
  assert.ok(cp)
  assert.equal(JSON.stringify(loaded), rawBefore, 'sanitize works on a clone')
  assert.equal(cp.ending, null)
  assert.equal(cp.flags.finalIntent, null)
  assert.equal(cp.flags.labOpened, true, 'sanitize never drops labOpened')
  assert.equal(cp.flags.subject07Promise, true, 'sanitize never drops subject07Promise')
  assert.equal(cp.flags.echoWingDone, true, 'sanitize never drops echoWingDone')
  assert.equal(prismWingComplete(cp), true, 'sanitize never drops Prism progress')

  // Sanitize runs BEFORE the merge: the merged live copy keeps the flags too.
  const live = baseState()
  Object.assign(live, JSON.parse(JSON.stringify(cp)))
  assert.equal(live.flags.labOpened, true)
  assert.equal(live.flags.subject07Promise, true)
  assert.equal(live.flags.echoWingDone, true)
  assert.equal(prismWingComplete(live), true)
})

/* -------------------------------------------------------------------------- */
/*  4. Heal events always restore exactly 100 HP                              */
/* -------------------------------------------------------------------------- */

test('heal station / heal events restore exactly 100 HP (normal and hardcore)', () => {
  assert.equal(HEAL_AMOUNT, 100)
  game.world = 0
  game.gateOpen = false
  game.flags.hc = false
  setWorldRuntime({ worlds: [{}, {}], redBlocks: [], barriers: [], gate: null })

  initCombat({ coop: true, positions: [{ x: 100, y: 300 }, { x: 140, y: 300 }], hp: [20, 35], enemies: [] })
  healPlayers(HEAL_AMOUNT, { raw: true })
  assert.equal(cb.players[0].hp, 100, '20 hp + 100 clamps to 100')
  assert.equal(cb.players[1].hp, 100, '35 hp + 100 clamps to 100')

  // Never exceeds maxHp.
  healPlayers(HEAL_AMOUNT, { raw: true })
  assert.equal(cb.players[0].hp, 100)

  // Hardcore: the station still restores the standardized 100.
  game.flags.hc = true
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [25], enemies: [] })
  healPlayers(HEAL_AMOUNT, { raw: true })
  assert.equal(cb.players[0].hp, 100, 'hardcore station heal is still 100')

  // Legacy scaled heal helper still exists for non-station callers.
  game.flags.hc = false
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [30], enemies: [] })
  healPlayers(HEAL_AMOUNT)
  assert.equal(cb.players[0].hp, 100)
  game.flags.hc = false
})

/* -------------------------------------------------------------------------- */
/*  5. Prism Wing full flow + anti-skip                                       */
/* -------------------------------------------------------------------------- */

test('Prism Wing: enter, solve full puzzle, save/load, exit state intact', () => {
  const s = baseState()
  s.flags.echoWingDone = true
  s.flags.aldenCode = true
  s.flags.echoWing = { flags: { echoWingDone: true } }
  deriveUnlockFlags(s)
  assert.equal(echoWingComplete(s), true, 'gate open after verified Echo completion')

  const r = fpState(s)
  const ew = () => echoWingState(s)
  // Desk code 417 -> prism lens
  assert.equal(fpKeypad(s, '000').ok, false)
  assert.equal(fpKeypad(s, '417').ok, true)
  assert.ok(ew().items.includes('fp_lens'))

  // Mirror socket: select lens -> place
  r.closeup = 'mirror'
  echoSelect(s, 'fp_lens')
  fpUse(s, 'socket')
  assert.equal(r.lensPlaced, true)

  // Door runes -> memory shard
  r.closeup = 'door'
  for (const rune of ['wave', 'eye', 'sun', 'moon']) fpUse(s, 'rune:' + rune)
  assert.equal(r.lockOpen, true)
  assert.ok(ew().items.includes('fp_shard'))

  // Socket: select shard -> solve
  r.closeup = 'mirror'
  echoSelect(s, 'fp_shard')
  const solved = fpUse(s, 'socket')
  assert.equal(solved.solved, true)
  assert.equal(fpSolved(s), true)
  assert.equal(s.flags.prismWingDone, true)
  assert.equal(s.flags.prismSolved, true)

  // Exit keeps progress through save/load.
  r.closeup = null
  const store = new MemStorage()
  writeSave(s, store)
  const loaded = loadSave(store)
  assert.equal(prismWingComplete(loaded), true)
  assert.equal(loaded.flags.fpRoom.lensPlaced, true)
  assert.equal(loaded.flags.fpRoom.lockOpen, true)
  assert.equal(loaded.flags.fpRoom.drawerOpen, true)

  // Clicking again never grants the reward twice.
  const truth = s.stats.truth
  fpUse(s, 'socket')
  assert.equal(s.stats.truth, truth)
})

test('Prism anti-skip: shards cannot fuse from the Echo Wing inventory/menu; locked gate blocks shift', () => {
  const s = baseState()
  const ew = echoWingState(s)
  ew.items.push('fp_lens', 'fp_shard')
  fpState(s).closeup = null
  assert.equal(echoCombine(s, 'fp_lens', 'fp_shard'), null, 'no fusion outside the mirror close-up')
  assert.equal(s.flags.fpEchoSolved, undefined)
  assert.equal(prismWingComplete(s), false)
  // Items are still there after the blocked combine.
  assert.ok(ew.items.includes('fp_lens') && ew.items.includes('fp_shard'))

  // Locked gate blocks both worlds and a world-switch target.
  game.world = 0
  game.gateOpen = false
  setWorldRuntime({ worlds: [{}, {}], redBlocks: [], barriers: [], gate: { x: 680, y: 30, w: 25, h: 500 } })
  assert.equal(blockedAt(692, 280, 11, 11, 0), true, 'locked gate blocks World A')
  assert.equal(blockedAt(692, 280, 11, 11, 1), true, 'locked gate blocks the World B shift target')
  game.gateOpen = true
  assert.equal(blockedAt(692, 280, 11, 11, 1), false, 'open gate allows passage')
  game.gateOpen = false
})

/* -------------------------------------------------------------------------- */
/*  6. Control hint follows KEYMAP                                             */
/* -------------------------------------------------------------------------- */

test('c1_hint key labels are built from the live KEYMAP (not hard-coded)', () => {
  const lv = levels[0]
  const hint = lv.terminals.find(t => t.id === 'c1_hint')
  assert.equal(typeof hint.text, 'function', 'hint text is dynamic')
  const text = hint.text()
  assert.ok(/\[E \/ ;\]/.test(text), 'shift keys from KEYMAP: ' + text.slice(0, 80))
  assert.ok(/\[F \/ ,\]/.test(text), 'interact keys from KEYMAP')
  assert.ok(!/\[E\] Đổi|\[F\] Nói/.test(text), 'no stale single-key hard-coding')
})
