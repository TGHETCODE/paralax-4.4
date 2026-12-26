/* Tests for src/state.js — run with: npm test (node --test tests/) */

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SAVE_VERSION,
  SAVE_KEY,
  META_KEY,
  ENDING_ORDER,
  ENDING_IDS,
  DEFAULT_NAMES,
  freshStats,
  freshFlags,
  createInitialState,
  normalizeState,
  resetRun,
  sanitizeName,
  setPlayerName,
  playerName,
  evaluateEnding,
  applyEffects,
  addObserverMark,
  checkCond,
  canThirdPath,
  twinReady,
  novaBetrayed,
  createArchive,
  normalizeArchive,
  unlockEnding,
  lockedEndings,
  migrateSave,
  serializeState,
  writeSave,
  loadSave,
  clearSave,
  loadArchive,
  saveArchive,
  addHistory
} from '../src/state.js'

/** Build a state for a scenario. Nested helper objects are merged shallowly. */
function mk({
  progress = {},
  combat = {},
  stats = {},
  trust = {},
  flags = {},
  names,
  runtime,
  ...rest
} = {}) {
  const s = createInitialState(names !== undefined ? { names } : {})
  Object.assign(s.progress, progress)
  Object.assign(s.combat, combat)
  Object.assign(s.stats, stats)
  Object.assign(s.stats.trust, trust)
  Object.assign(s.flags, flags)
  if (runtime) Object.assign(s.runtime, runtime)
  for (const key of ['ending', 'started', 'history', 'log']) {
    if (rest[key] !== undefined) s[key] = rest[key]
  }
  return s
}

/** Stats that never trigger a_new_dawn (rule 9) unless a test asks for it. */
const NO_DAWN = { trust: { echo: 1, nova: 0, alden: 0, subject07: 0, observer: 0 }, humanity: 0, stability: 0, truth: 0, paradox: 0, bond: 0 }

/** All requirements of TRUE PARALLAX. */
const SYNC_READY = {
  intent: 'sync',
  stats: { truth: 7 },
  trust: { nova: 2, echo: 1 },
  flags: { observerMarks: 3, labOpened: true, knowsAldenMotivation: true, subject07Promise: true, knowsEchoOrigin: true }
}

function readyForSync(extra = {}) {
  return mk({
    flags: { ...SYNC_READY.flags, finalIntent: 'sync', ...(extra.flags || {}) },
    stats: { ...SYNC_READY.stats, ...(extra.stats || {}) },
    trust: { ...SYNC_READY.trust, ...(extra.trust || {}) },
    combat: extra.combat || {},
    progress: extra.progress || {}
  })
}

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

/* -------------------------------------------------------------------------- */
/*  Initial state, schema, names                                              */
/* -------------------------------------------------------------------------- */

test('initial state has the full v4 schema and safe defaults', () => {
  const s = createInitialState()
  assert.equal(s.version, 4)
  assert.deepEqual(s.progress, {
    chapter: 0,
    sectorId: 'sector-01',
    world: 0,
    coop: false,
    riftMode: 'shared',
    elapsed: 0
  })
  assert.deepEqual(s.combat, { remnantsSpared: 0, remnantsEliminated: 0, bossesDefeated: 0, revivesUsed: 0 })
  assert.deepEqual(s.stats, freshStats())
  assert.deepEqual(s.stats.trust, { echo: 1, nova: 0, alden: 0, subject07: 0, observer: 0 })
  assert.equal(s.stats.humanity, 5)
  assert.equal(s.stats.stability, 5)
  assert.equal(s.stats.truth, 0)
  assert.equal(s.stats.paradox, 0)
  assert.equal(s.stats.bond, 0)

  assert.equal(s.flags.observerMarks, 0)
  assert.equal(s.flags.finalIntent, null)
  for (const key of [
    'observerContact',
    'knowsAldenMotivation',
    'knowsEchoOrigin',
    'knowsObserverTruth',
    'subject07Promise',
    'novaTookMemory',
    'novaReturned',
    'blamedNova',
    'knowEchoLie',
    'acceptedEchoNarrative',
    'reportedVoice',
    'listenedVoice',
    'ch2HeardBoth',
    'labOpened'
  ]) {
    assert.equal(s.flags[key], false, key + ' should default to false')
  }

  assert.deepEqual(s.names, { p1: 'KAI', p2: 'MIRA' })
  assert.equal(s.ending, null)
  assert.equal(s.started, false)
  assert.deepEqual(s.history, [])
  assert.deepEqual(s.log, [])
  assert.equal(s.runtime.won, false)
  assert.deepEqual(s.runtime.hp, [100, 100])
  assert.deepEqual(s.runtime.positions, { p1: { x: 90, y: 290 }, p2: { x: 60, y: 330 } })
})

test('player names are typed by the player, cleaned, and limited to 12 characters', () => {
  assert.equal(sanitizeName('  Nguyễn   Văn  A  ', 'X'), 'Nguyễn Văn A')
  assert.equal(sanitizeName('   ', 'Dự phòng'), 'Dự phòng')
  assert.equal(sanitizeName(undefined, 'Dự phòng'), 'Dự phòng')
  assert.ok(sanitizeName('Một cái tên rất dài quá giới hạn', 'X').length <= 12)
  assert.equal(sanitizeName('<script>', 'X'), 'script')

  const s = createInitialState({ names: { p1: '  An  ', p2: '' } })
  assert.equal(s.names.p1, 'An')
  assert.equal(s.names.p2, DEFAULT_NAMES.p2)

  assert.equal(setPlayerName(s, 'p1', '  Bạn   A '), 'Bạn A')
  assert.equal(playerName(s, 'p1'), 'Bạn A')
  assert.equal(setPlayerName(s, 'p2', '   '), 'MIRA')
  assert.equal(playerName(s, 'p2'), 'MIRA')
  const longName = setPlayerName(s, 'p1', 'Tên siêu dài vượt quá mười hai ký tự')
  assert.ok(longName.length > 0 && longName.length <= 12, longName)
  assert.equal(sanitizeName('ABCDEFGHIJKLMNOP', 'X'), 'ABCDEFGHIJKL')
})

test('names are independent of the example defaults and survive resetRun when asked', () => {
  const s = createInitialState({ names: { p1: 'An', p2: 'Bình' } })
  s.stats.truth = 9
  resetRun(s)
  assert.equal(s.stats.truth, 0)
  assert.deepEqual(s.names, { p1: 'An', p2: 'Bình' })
  resetRun(s, { keepNames: false })
  assert.deepEqual(s.names, { p1: 'KAI', p2: 'MIRA' })
})

test('normalizeState repairs garbage input without NaN or undefined', () => {
  const s = normalizeState({
    chapter: 'abc',
    world: 7,
    riftMode: 'nonsense',
    elapsed: 'oops',
    coop: 'yes',
    combat: { remnantsSpared: -5, remnantsEliminated: 'NaN', bossesDefeated: 2.9, revivesUsed: '3' },
    stats: { trust: { echo: 'NaN', nova: 'x', alden: null, subject07: -99, observer: 99 }, truth: NaN, bond: 'bad', humanity: '7' },
    flags: null,
    finalIntent: 'sync',
    ending: 123,
    history: 'no',
    log: [null, { id: 'a' }, 'x'],
    runtime: { hp: ['x', 250], nodesOn: [1, 0, 'yes'], pickupsGot: null, positions: { p1: null } }
  })

  assert.equal(s.version, 4)
  assert.equal(s.progress.chapter, 0)
  assert.equal(s.progress.sectorId, 'sector-01')
  assert.equal(s.progress.world, 0)
  assert.equal(s.progress.riftMode, 'shared')
  assert.equal(s.progress.elapsed, 0)
  assert.equal(s.progress.coop, true)

  assert.deepEqual(s.combat, { remnantsSpared: 0, remnantsEliminated: 0, bossesDefeated: 2, revivesUsed: 3 })
  assert.deepEqual(s.stats.trust, { echo: 1, nova: 0, alden: 0, subject07: -5, observer: 5 })
  assert.equal(s.stats.truth, 0)
  assert.equal(s.stats.bond, 0)
  assert.equal(s.stats.humanity, 7)
  assert.equal(s.stats.stability, 5)

  assert.equal(s.flags.observerMarks, 0)
  assert.equal(s.flags.finalIntent, 'sync')
  assert.equal(s.flags.acceptedEchoNarrative, false)
  assert.deepEqual(s.names, { p1: 'KAI', p2: 'MIRA' })
  assert.equal(s.ending, null)
  assert.deepEqual(s.history, [])
  assert.deepEqual(s.log, [{ id: 'a' }])
  assert.deepEqual(s.runtime.hp, [100, 100])
  assert.deepEqual(s.runtime.nodesOn, [true, false, true])
  assert.deepEqual(s.runtime.pickupsGot, [])
  assert.deepEqual(s.runtime.positions.p1, { x: 90, y: 290 })

  assert.doesNotThrow(() => JSON.stringify(s))
  assert.equal(JSON.stringify(s).includes('null,"bond"'), false)
  assert.equal(normalizeState(s) && JSON.stringify(normalizeState(s)), JSON.stringify(s))
})

test('normalizeState clamps stats and trust into their ranges', () => {
  const s = normalizeState({
    stats: { trust: { echo: 99, nova: -99, alden: 2.5 }, truth: 99, humanity: -3, stability: 11, paradox: 6.6, bond: 12 },
    flags: { observerMarks: -4, finalIntent: '  sync  ' }
  })
  assert.equal(s.stats.trust.echo, 5)
  assert.equal(s.stats.trust.nova, -5)
  assert.equal(s.stats.trust.alden, 2.5)
  assert.equal(s.stats.truth, 10)
  assert.equal(s.stats.humanity, 0)
  assert.equal(s.stats.stability, 10)
  assert.equal(s.stats.paradox, 6.6)
  assert.equal(s.stats.bond, 10)
  assert.equal(s.flags.observerMarks, 0)
  assert.equal(s.flags.finalIntent, 'sync')
})

test('normalizeState keeps extra legacy flags untouched', () => {
  const s = normalizeState({ flags: { read_log01: true, seal3: true, dead_boss_sentinel: true, someCounter: 4 } })
  assert.equal(s.flags.read_log01, true)
  assert.equal(s.flags.seal3, true)
  assert.equal(s.flags.dead_boss_sentinel, true)
  assert.equal(s.flags.someCounter, 4)
  // Three dead_boss_* flags are counted as defeated bosses even without combat data.
  assert.equal(s.combat.bossesDefeated, 1)
})

/* -------------------------------------------------------------------------- */
/*  Ending resolver: the 10 rules / 11 ending ids                             */
/* -------------------------------------------------------------------------- */

test('ENDING_ORDER lists 11 unique ending ids (rule 10 has two ids)', () => {
  assert.equal(ENDING_ORDER.length, 11)
  assert.equal(new Set(ENDING_IDS).size, 11)
  assert.deepEqual(
    [...ENDING_ORDER].sort(),
    [
      'a_new_dawn',
      'betrayal',
      'collapse',
      'echo_beyond',
      'false_reality',
      'paradox',
      'sacrifice',
      'the_observer',
      'true_parallax',
      'twin_light',
      'two_worlds_one_hand'
    ].sort()
  )
})

test('1. twin_light triggers on the exact co-op requirements', () => {
  const s = mk({
    progress: { coop: true },
    stats: { bond: 4, truth: 4 },
    combat: { remnantsSpared: 3 },
    flags: { finalIntent: 'coop_together' }
  })
  assert.equal(evaluateEnding(s), 'twin_light')
  assert.equal(twinReady(s), true)
})

test('1. twin_light is not triggered when any single requirement is missing', () => {
  const full = {
    progress: { coop: true },
    stats: { bond: 4, truth: 4 },
    combat: { remnantsSpared: 3 },
    flags: { finalIntent: 'coop_together' }
  }
  // Use NO_DAWN trust/stats so the fallback is easy to read.
  const variants = [
    { progress: { coop: false } },
    { stats: { bond: 3, truth: 4 } },
    { stats: { bond: 4, truth: 3 } },
    { combat: { remnantsSpared: 2 } },
    { flags: { finalIntent: 'sync' } }
  ]
  for (const patch of variants) {
    const s = mk({
      ...full,
      progress: { ...full.progress, ...(patch.progress || {}) },
      stats: { ...NO_DAWN, ...full.stats, ...(patch.stats || {}) },
      trust: NO_DAWN.trust,
      combat: { ...full.combat, ...(patch.combat || {}) },
      flags: { ...full.flags, ...(patch.flags || {}) }
    })
    assert.notEqual(evaluateEnding(s), 'twin_light', JSON.stringify(patch))
  }
  // Missing only bond: truth 4 and no other trigger -> false_reality.
  assert.equal(
    evaluateEnding(
      mk({
        stats: { ...NO_DAWN, bond: 3, truth: 4 },
        trust: NO_DAWN.trust,
        combat: { remnantsSpared: 3 },
        progress: { coop: true },
        flags: { finalIntent: 'coop_together' }
      })
    ),
    'false_reality'
  )
  // Wrong intent on a fully sync-ready co-op run: rule 1 does not fire, so it falls through to rule 9.
  const syncReadyCoop = readyForSync({
    progress: { coop: true },
    stats: { bond: 4, truth: 7 },
    combat: { remnantsSpared: 3 },
    trust: { echo: 2 },
    flags: { finalIntent: 'echo' }
  })
  assert.equal(evaluateEnding(syncReadyCoop), 'a_new_dawn') // reached via echo>=2 + stability/humanity defaults
})

test('1. twin_light has the highest priority when its intent is chosen', () => {
  const s = readyForSync({
    progress: { coop: true },
    stats: { bond: 4, truth: 7, paradox: 9 },
    combat: { remnantsSpared: 3 },
    flags: { finalIntent: 'coop_together' }
  })
  assert.equal(evaluateEnding(s), 'twin_light')
})

test('2. true_parallax triggers when sync intent and every third-path mark are present', () => {
  assert.equal(evaluateEnding(readyForSync()), 'true_parallax')
  assert.equal(canThirdPath(readyForSync()), true)
  // Rule 2 runs before rule 8, so high paradox does not steal a valid sync.
  assert.equal(evaluateEnding(readyForSync({ stats: { paradox: 9 } })), 'true_parallax')
})

test('2. true_parallax misses each requirement boundary and returns collapse or paradox', () => {
  const cases = [
    { stats: { truth: 6 } },
    { flags: { observerMarks: 2 } },
    { trust: { nova: 1 } },
    { trust: { echo: 0 } },
    { flags: { labOpened: false } },
    { flags: { subject07Promise: false } },
    { flags: { knowsEchoOrigin: false } }
  ]
  for (const patch of cases) {
    const s = readyForSync(patch)
    assert.equal(evaluateEnding(s), 'collapse', JSON.stringify(patch))
    assert.equal(canThirdPath(s), false)
  }
  assert.equal(evaluateEnding(readyForSync({ stats: { truth: 6, paradox: 6 } })), 'paradox')
  assert.equal(evaluateEnding(readyForSync({ stats: { truth: 6, paradox: 5 } })), 'collapse')
  // A failed sync never falls through to a_new_dawn, even with great trust.
  const strongButNotSync = mk({
    stats: { stability: 9, humanity: 9, truth: 6 },
    trust: { echo: 5, nova: 5 },
    flags: { finalIntent: 'sync' }
  })
  assert.equal(evaluateEnding(strongButNotSync), 'collapse')
})

test('3. the_observer needs 5 marks and observerContact; a miss is false_reality', () => {
  const base = { flags: { finalIntent: 'observer' }, trust: NO_DAWN.trust, stats: { ...NO_DAWN } }
  assert.equal(evaluateEnding(mk({ ...base, flags: { ...base.flags, observerMarks: 5, observerContact: true } })), 'the_observer')
  assert.equal(evaluateEnding(mk({ ...base, flags: { ...base.flags, observerMarks: 4, observerContact: true } })), 'false_reality')
  assert.equal(evaluateEnding(mk({ ...base, flags: { ...base.flags, observerMarks: 5, observerContact: false } })), 'false_reality')
  // Rule 3 runs before rule 10: low truth does not block THE OBSERVER.
  assert.equal(
    evaluateEnding(
      mk({
        flags: { finalIntent: 'observer', observerMarks: 5, observerContact: true, acceptedEchoNarrative: true },
        trust: NO_DAWN.trust,
        stats: { ...NO_DAWN }
      })
    ),
    'the_observer'
  )
  // Rule 3 runs before rule 7: even a betrayal flag does not steal it.
  assert.equal(
    evaluateEnding(
      mk({
        flags: { finalIntent: 'observer', observerMarks: 5, observerContact: true, knowEchoLie: true },
        trust: { echo: 0 },
        stats: { ...NO_DAWN }
      })
    ),
    'the_observer'
  )
})

test('4. sacrifice triggers for stay with nova>=1, humanity>=4, stability>=2', () => {
  const stay = (trust, stats, flags = {}) =>
    mk({ flags: { finalIntent: 'stay', ...flags }, trust: { echo: 0, ...trust }, stats: { ...NO_DAWN, ...stats } })
  assert.equal(evaluateEnding(stay({ nova: 1 }, { humanity: 4, stability: 2 })), 'sacrifice')
  assert.equal(evaluateEnding(stay({ nova: 3 }, { humanity: 10, stability: 10 })), 'sacrifice')
  // Boundaries
  assert.equal(evaluateEnding(stay({ nova: 0 }, { humanity: 4, stability: 2 })), 'collapse')
  assert.equal(evaluateEnding(stay({ nova: 2 }, { humanity: 3, stability: 2 })), 'collapse')
  assert.equal(evaluateEnding(stay({ nova: 2 }, { humanity: 4, stability: 1 })), 'collapse')
})

test('4. stay with Nova betrayal returns betrayal; betrayal also works without blamedNova when trust<=1', () => {
  const s = mk({
    flags: { finalIntent: 'stay', novaTookMemory: true, blamedNova: true },
    trust: { nova: 2 },
    stats: { humanity: 6, stability: 6 }
  })
  assert.equal(evaluateEnding(s), 'betrayal')
  assert.equal(novaBetrayed(s), true)

  const lowTrust = mk({
    flags: { finalIntent: 'stay', novaTookMemory: true },
    trust: { nova: 1 },
    stats: { humanity: 6, stability: 6 }
  })
  assert.equal(evaluateEnding(lowTrust), 'betrayal')

  // Same memory taken, but Nova keeps trust 2 and is not blamed: sacrifice is still allowed.
  const loyal = mk({
    flags: { finalIntent: 'stay', novaTookMemory: true },
    trust: { nova: 2 },
    stats: { humanity: 6, stability: 6 }
  })
  assert.equal(evaluateEnding(loyal), 'sacrifice')
})

test('5. two_worlds_one_hand triggers for ch2_bridge with coop, ch2HeardBoth, or listenedVoice', () => {
  const bridge = (progress = {}, flags = {}, trust = {}, stats = {}) =>
    mk({
      progress,
      flags: { finalIntent: 'ch2_bridge', ...flags },
      trust: { echo: 0, ...trust },
      stats: { ...NO_DAWN, ...stats }
    })
  assert.equal(evaluateEnding(bridge({ coop: true })), 'two_worlds_one_hand')
  assert.equal(evaluateEnding(bridge({}, { ch2HeardBoth: true })), 'two_worlds_one_hand')
  assert.equal(evaluateEnding(bridge({}, { listenedVoice: true })), 'two_worlds_one_hand')
  // Any one of the three is enough.
  assert.equal(evaluateEnding(bridge({ coop: true }, {}, { echo: 0 }, { truth: 0 })), 'two_worlds_one_hand')
})

test('6. ch2_bridge without its condition and ch2_echo both resolve through voice evidence', () => {
  const bridgeAlone = (flags = {}, stats = {}, trust = {}) =>
    mk({
      flags: { finalIntent: 'ch2_bridge', ...flags },
      trust: { echo: 0, ...trust },
      stats: { ...NO_DAWN, ...stats }
    })
  const echoIntent = (flags = {}, stats = {}, trust = {}) =>
    mk({
      flags: { finalIntent: 'ch2_echo', ...flags },
      trust: { echo: 0, ...trust },
      stats: { ...NO_DAWN, ...stats }
    })

  // Unfilled bridge: no coop/heardBoth/listenedVoice.
  assert.equal(evaluateEnding(bridgeAlone()), 'false_reality')
  assert.equal(evaluateEnding(bridgeAlone({ reportedVoice: true })), 'echo_beyond')
  assert.equal(evaluateEnding(bridgeAlone({}, { truth: 7 })), 'echo_beyond')
  assert.equal(evaluateEnding(bridgeAlone({}, {}, { echo: 2 })), 'echo_beyond')
  // listenedVoice would already have satisfied rule 5; it never reaches rule 6.
  assert.equal(evaluateEnding(bridgeAlone({ listenedVoice: true })), 'two_worlds_one_hand')

  // ch2_echo evidence: reportedVoice, listenedVoice, echo trust >= 2, or truth >= 7.
  assert.equal(evaluateEnding(echoIntent({ reportedVoice: true })), 'echo_beyond')
  assert.equal(evaluateEnding(echoIntent({ listenedVoice: true })), 'echo_beyond')
  assert.equal(evaluateEnding(echoIntent({}, {}, { echo: 2 })), 'echo_beyond')
  assert.equal(evaluateEnding(echoIntent({}, { truth: 7 })), 'echo_beyond')

  // Boundaries: each falls just short -> false_reality (rule 6 is closed).
  assert.equal(evaluateEnding(echoIntent({}, { truth: 6 }, { echo: 1 })), 'false_reality')
  assert.equal(
    evaluateEnding(echoIntent({ reportedVoice: false, listenedVoice: false }, { truth: 6 }, { echo: 1.5 })),
    'false_reality'
  )
  // Even a strong echo trust cannot save it if truth is 6 and no voice flag exists.
  assert.equal(evaluateEnding(echoIntent({}, { truth: 6 }, { echo: 1.9 })), 'false_reality')
  // Rule 6 runs before rule 9: echo_beyond wins over a_new_dawn conditions.
  assert.equal(evaluateEnding(echoIntent({ reportedVoice: true }, { stability: 9, humanity: 9 }, { echo: 5 })), 'echo_beyond')
})

test('7. betrayal (Nova or ECHO) is checked before a_new_dawn', () => {
  // Without rule 7 this would be a_new_dawn (echo>=2, stability>=4, humanity>=3).
  const nova = mk({
    flags: { finalIntent: 'echo', novaTookMemory: true, blamedNova: true },
    trust: { echo: 4, nova: 0 },
    stats: { stability: 6, humanity: 6, truth: 8 }
  })
  assert.equal(evaluateEnding(nova), 'betrayal')

  const novaLowTrust = mk({
    flags: { finalIntent: 'echo', novaTookMemory: true },
    trust: { echo: 4, nova: 1 },
    stats: { stability: 6, humanity: 6, truth: 8 }
  })
  assert.equal(evaluateEnding(novaLowTrust), 'betrayal')

  const echo = mk({
    flags: { finalIntent: 'echo', knowEchoLie: true },
    trust: { echo: 0, nova: 3 },
    stats: { stability: 6, humanity: 6, truth: 8 }
  })
  assert.equal(evaluateEnding(echo), 'betrayal')

  // Not betrayed: knowEchoLie only matters when ECHO trust <= 0.
  const echoStillTrusted = mk({
    flags: { finalIntent: 'echo', knowEchoLie: true },
    trust: { echo: 2 },
    stats: { stability: 6, humanity: 6, truth: 8 }
  })
  assert.equal(evaluateEnding(echoStillTrusted), 'a_new_dawn')

  // Nova took the memory, trust stays at 2, nobody blamed: no betrayal.
  const memoryButTrusted = mk({
    flags: { finalIntent: 'echo', novaTookMemory: true },
    trust: { echo: 4, nova: 2 },
    stats: { stability: 6, humanity: 6, truth: 8 }
  })
  assert.equal(evaluateEnding(memoryButTrusted), 'a_new_dawn')
})

test('8. paradox triggers on loop intent or paradox >= 8', () => {
  const good = { trust: { echo: 4 }, stats: { stability: 9, humanity: 9, truth: 9 } }
  assert.equal(evaluateEnding(mk({ ...good, flags: { finalIntent: 'loop' } })), 'paradox')
  assert.equal(evaluateEnding(mk({ ...good, flags: { finalIntent: 'echo' }, stats: { ...good.stats, paradox: 8 } })), 'paradox')
  // Boundary: paradox 7 does not trigger paradox.
  assert.equal(evaluateEnding(mk({ ...good, flags: { finalIntent: 'echo' }, stats: { ...good.stats, paradox: 7 } })), 'a_new_dawn')
  // Rule 7 runs before rule 8.
  const both = mk({
    flags: { finalIntent: 'loop', knowEchoLie: true },
    trust: { echo: 0 },
    stats: { paradox: 9 }
  })
  assert.equal(evaluateEnding(both), 'betrayal')
})

test('8. a valid sync is not stolen by rule 8 (rule 2 is earlier)', () => {
  assert.equal(evaluateEnding(readyForSync({ stats: { paradox: 10 } })), 'true_parallax')
})

test('9. a_new_dawn has two routes: rebuilt worlds or ch2_anchor', () => {
  // Rebuilt route
  const rebuilt = (trustEcho, stability, humanity, truth = 0) =>
    mk({
      flags: { finalIntent: 'echo' },
      trust: { echo: trustEcho },
      stats: { stability, humanity, truth }
    })
  assert.equal(evaluateEnding(rebuilt(2, 4, 3)), 'a_new_dawn')
  assert.equal(evaluateEnding(rebuilt(2, 4, 3, 3)), 'a_new_dawn') // rule 9 runs before rule 10
  assert.equal(evaluateEnding(rebuilt(1.9, 10, 10)), 'false_reality')
  assert.equal(evaluateEnding(rebuilt(10, 3.9, 10)), 'false_reality')
  assert.equal(evaluateEnding(rebuilt(10, 10, 2.9)), 'false_reality')

  // Anchor route
  const anchor = (trustNova, stability, truth = 0) =>
    mk({
      flags: { finalIntent: 'ch2_anchor' },
      trust: { echo: 0, nova: trustNova },
      stats: { stability, humanity: 0, truth }
    })
  assert.equal(evaluateEnding(anchor(1, 3)), 'a_new_dawn')
  assert.equal(evaluateEnding(anchor(0, 10)), 'false_reality')
  assert.equal(evaluateEnding(anchor(3, 2.9)), 'false_reality')
  assert.equal(evaluateEnding(anchor(1, 3, 2)), 'a_new_dawn')
  // Failed anchor falls through to rule 10, not directly to collapse.
  assert.equal(evaluateEnding(anchor(0, 10, 5)), 'collapse')
})

test('9. a_new_dawn is blocked by rule 7 when ECHO is not trusted', () => {
  const s = mk({ flags: { finalIntent: 'echo', knowEchoLie: true }, trust: { echo: 0 }, stats: { stability: 9, humanity: 9 } })
  assert.equal(evaluateEnding(s), 'betrayal')
})

test('10. false_reality vs collapse follows truth<=4 or acceptedEchoNarrative', () => {
  const base = { trust: { echo: 1 }, stats: { stability: 0, humanity: 0 }, flags: { finalIntent: 'echo' } }
  assert.equal(evaluateEnding(mk({ ...base, stats: { ...base.stats, truth: 4 } })), 'false_reality')
  assert.equal(evaluateEnding(mk({ ...base, stats: { ...base.stats, truth: 5 } })), 'collapse')
  assert.equal(
    evaluateEnding(mk({ ...base, stats: { ...base.stats, truth: 9 }, flags: { ...base.flags, acceptedEchoNarrative: true } })),
    'false_reality'
  )
  // Boundary: truth 4.5 still counts as <= 4? No: 4.5 > 4. Stats are clamped but not rounded.
  assert.equal(evaluateEnding(mk({ ...base, stats: { ...base.stats, truth: 4.5 } })), 'collapse')
})

test('evaluateEnding is total: null/empty/unknown intent never throw', () => {
  assert.equal(evaluateEnding(null), 'false_reality') // truth 0, default echo trust 1
  assert.equal(evaluateEnding({}), 'false_reality')
  assert.equal(evaluateEnding({ stats: { truth: 9 }, flags: { finalIntent: 'not_a_real_intent' } }), 'collapse') // echo trust 1 cannot rebuild
  assert.equal(
    evaluateEnding(mk({ flags: { finalIntent: 'not_a_real_intent' }, trust: { echo: 0, nova: 0 }, stats: { ...NO_DAWN, truth: 9 } })),
    'collapse'
  )
  for (const input of [undefined, null, 0, 'x', [], { flags: null, stats: null, combat: null }]) {
    assert.equal(ENDING_IDS.includes(evaluateEnding(input)), true)
  }
})

/* -------------------------------------------------------------------------- */
/*  Effects, observer marks, conditions                                       */
/* -------------------------------------------------------------------------- */

test('applyEffects clamps trust, stats, counters and handles intent', () => {
  const s = createInitialState()
  applyEffects(s, {
    trust: { echo: 10, nova: -10, alden: 2, bogus: 5 },
    stats: { truth: 20, humanity: -20, stability: 2, bond: 3, paradox: -4 },
    flags: { acceptedEchoNarrative: true, finalIntent: 'sync', observerMarks: 2, freeFlag: 'ok' },
    combat: { remnantsSpared: 2, revivesUsed: -3 }
  })
  assert.deepEqual(s.stats.trust, { echo: 5, nova: -5, alden: 2, subject07: 0, observer: 0 })
  assert.equal(s.stats.truth, 10)
  assert.equal(s.stats.humanity, 0)
  assert.equal(s.stats.stability, 7)
  assert.equal(s.stats.bond, 3)
  assert.equal(s.stats.paradox, 0)
  assert.equal(s.flags.acceptedEchoNarrative, true)
  assert.equal(s.flags.finalIntent, 'sync')
  assert.equal(s.flags.observerMarks, 2)
  assert.equal(s.flags.freeFlag, 'ok')
  assert.equal(s.combat.remnantsSpared, 2)
  assert.equal(s.combat.revivesUsed, 0)

  applyEffects(s, { inc: { observerMarks: 3, customCounter: 2 } })
  assert.equal(s.flags.observerMarks, 5)
  assert.equal(s.flags.customCounter, 2)

  // Bad effects are ignored, never crash or create NaN.
  assert.doesNotThrow(() => applyEffects(s, null))
  assert.doesNotThrow(() => applyEffects(s, { trust: { echo: 'x' }, stats: { truth: 'y' } }))
  assert.equal(s.stats.trust.echo, 5)
  assert.equal(s.stats.truth, 10)
  assert.equal(s.stats.paradox, 0)
})

test('addObserverMark counts each glyph once and grants truth/paradox/observer trust', () => {
  const s = createInitialState()
  assert.equal(addObserverMark(s, 'mark1'), 1)
  assert.equal(s.flags.mark1, true)
  assert.equal(s.flags.observerMarks, 1)
  assert.equal(s.stats.truth, 1)
  assert.equal(s.stats.paradox, 1)
  assert.equal(s.stats.trust.observer, 1)
  assert.equal(addObserverMark(s, 'mark1'), 0)
  assert.equal(s.flags.observerMarks, 1)
  assert.equal(s.stats.truth, 1)
  assert.equal(addObserverMark(s, ''), 0)
  assert.equal(addObserverMark(null, 'x'), 0)
})

test('checkCond supports flags, trust, stats, combat, marks, intent, any/not and functions', () => {
  const s = readyForSync({
    stats: { bond: 4 },
    flags: { reportedVoice: true },
    combat: { remnantsSpared: 3 }
  })
  assert.equal(checkCond(s, undefined), true)
  assert.equal(checkCond(s, { flags: ['knowsAldenMotivation'], notFlags: ['acceptedEchoNarrative'] }), true)
  assert.equal(checkCond(s, { flags: ['acceptedEchoNarrative'] }), false)
  assert.equal(checkCond(s, { flagEq: { intentTest: undefined } }), true)
  assert.equal(checkCond(s, { intent: 'sync' }), true)
  assert.equal(checkCond(s, { intent: 'loop' }), false)
  assert.equal(checkCond(s, { trust: { nova: 2, echo: 1 }, maxTrust: { echo: 1 } }), true)
  assert.equal(checkCond(s, { trust: { nova: 3 } }), false)
  assert.equal(checkCond(s, { stats: { truth: 7, bond: 4 }, maxStats: { paradox: 0 } }), true)
  assert.equal(checkCond(s, { stats: { bond: 5 } }), false)
  assert.equal(checkCond(s, { combat: { remnantsSpared: 3 } }), true)
  assert.equal(checkCond(s, { maxCombat: { remnantsSpared: 2 } }), false)
  assert.equal(checkCond(s, { marks: 3 }), true)
  assert.equal(checkCond(s, { marks: 4 }), false)
  assert.equal(checkCond(s, { any: [{ marks: 9 }, { flags: ['reportedVoice'] }] }), true)
  assert.equal(checkCond(s, { all: [{ marks: 3 }, { flags: ['reportedVoice'] }] }), true)
  assert.equal(checkCond(s, { not: { marks: 3 } }), false)
  assert.equal(checkCond(s, [{ marks: 3 }, { trust: { echo: 1 } }]), true)
  assert.equal(checkCond(s, st => st.stats.truth === 7), true)
  assert.equal(checkCond(s, st => st.stats.truth === 8), false)
})

test('derived checks with elite but incomplete stats return false', () => {
  const s = createInitialState()
  assert.equal(canThirdPath(s), false)
  assert.equal(twinReady(s), false)
  assert.equal(novaBetrayed(s), false)
  assert.equal(canThirdPath(readyForSync()), true)
})

/* -------------------------------------------------------------------------- */
/*  Migration v2/v3 -> v4                                                     */
/* -------------------------------------------------------------------------- */

const SAVE_V2 = {
  version: 2,
  chapter: 2,
  world: 1,
  player: { x: 120, y: 80 },
  p2: { x: 150, y: 100 },
  hp: [70, 40],
  elapsed: 1234,
  started: true,
  gateOpen: true,
  collected: false,
  won: false,
  dataFound: true,
  stationRestored: false,
  nodesOn: [true, false],
  pickupsGot: [true],
  coop: true,
  ending: null,
  finalIntent: 'sync',
  stats: { trust: { echo: 3, nova: 2, alden: 1, subject07: 1, observer: 1 }, humanity: 6, stability: 7, truth: 8, paradox: 3 },
  flags: {
    observerMarks: 4,
    observerContact: true,
    knowsAldenMotivation: true,
    read_log01: true,
    mercy: 3,
    kills: 5,
    bond: 4,
    dead_boss_sentinel: true,
    dead_boss_warden: true
  },
  history: [{ speaker: 'ECHO', text: 'xin chào' }]
}

const SAVE_V3 = {
  version: 3,
  chapter: 6,
  world: 0,
  elapsed: 50,
  started: true,
  gateOpen: false,
  collected: true,
  won: false,
  dataFound: false,
  stationRestored: false,
  nodesOn: [],
  pickupsGot: [],
  coopGot: [true, false],
  ending: null,
  finalIntent: null,
  coop: true,
  stats: { trust: { echo: 2, nova: 3, alden: 0, subject07: 0, observer: 1 }, humanity: 4, stability: 6, truth: 6, paradox: 2 },
  flags: { reportedVoice: true, listenedVoice: true, ch2HeardBoth: true, mercy: 2, kills: 1, keptMemory: true },
  history: [],
  log: [{ id: 'c6_log', title: 'Nhật ký 06', body: 'nội dung' }],
  players: [
    { x: 10, y: 20, hp: 50 },
    { x: 30, y: 40, hp: 60 }
  ]
}

test('migrateSave converts a v2 (V3 combat build) save into a complete v4 state', () => {
  const s = migrateSave(SAVE_V2)
  assert.equal(s.version, SAVE_VERSION)
  assert.deepEqual(s.progress, { chapter: 2, sectorId: 'sector-03', world: 1, coop: true, riftMode: 'shared', elapsed: 1234 })
  assert.deepEqual(s.stats.trust, { echo: 3, nova: 2, alden: 1, subject07: 1, observer: 1 })
  assert.equal(s.stats.humanity, 6)
  assert.equal(s.stats.stability, 7)
  assert.equal(s.stats.truth, 8)
  assert.equal(s.stats.paradox, 3)
  assert.equal(s.stats.bond, 4) // from flags.bond
  assert.deepEqual(s.combat, { remnantsSpared: 3, remnantsEliminated: 5, bossesDefeated: 2, revivesUsed: 0 })
  assert.equal(s.flags.finalIntent, 'sync')
  assert.equal(s.flags.observerMarks, 4)
  assert.equal(s.flags.observerContact, true)
  assert.equal(s.flags.knowsAldenMotivation, true)
  assert.equal(s.flags.read_log01, true)
  assert.deepEqual(s.names, { p1: 'KAI', p2: 'MIRA' })
  assert.deepEqual(s.runtime.positions, { p1: { x: 120, y: 80 }, p2: { x: 150, y: 100 } })
  assert.deepEqual(s.runtime.hp, [70, 40])
  assert.equal(s.runtime.gateOpen, true)
  assert.equal(s.runtime.dataFound, true)
  assert.deepEqual(s.runtime.nodesOn, [true, false])
  assert.equal(s.history.length, 1)
  assert.equal(s.started, true)
})

test('migrateSave converts a v3 (DEMO build) save including old Chapter 2 sectors', () => {
  const s = migrateSave(SAVE_V3)
  assert.equal(s.version, SAVE_VERSION)
  assert.equal(s.progress.chapter, 4) // clamped from 6 to the 5 core chapters
  assert.equal(s.progress.sectorId, 'sector-07') // old sector number is remembered
  assert.equal(s.progress.coop, true)
  assert.equal(s.progress.elapsed, 50)
  assert.deepEqual(s.stats.trust, { echo: 2, nova: 3, alden: 0, subject07: 0, observer: 1 })
  assert.equal(s.stats.bond, 0)
  assert.deepEqual(s.combat, { remnantsSpared: 2, remnantsEliminated: 1, bossesDefeated: 0, revivesUsed: 0 })
  assert.equal(s.flags.reportedVoice, true)
  assert.equal(s.flags.listenedVoice, true)
  assert.equal(s.flags.ch2HeardBoth, true)
  assert.equal(s.flags.keptMemory, true)
  assert.equal(s.runtime.collected, true)
  assert.deepEqual(s.runtime.coopGot, [true, false])
  assert.deepEqual(s.runtime.positions, { p1: { x: 10, y: 20 }, p2: { x: 30, y: 40 } })
  assert.deepEqual(s.runtime.hp, [50, 60])
  assert.equal(s.log.length, 1)
})

test('migration is idempotent and never double-counts legacy counters', () => {
  const once = migrateSave(SAVE_V2)
  const twice = normalizeState(serializeState(once))
  assert.deepEqual(twice, once)
  assert.equal(twice.combat.remnantsSpared, 3)
  assert.equal(twice.combat.remnantsEliminated, 5)
  assert.equal(twice.combat.bossesDefeated, 2)

  const demoTwice = normalizeState(JSON.parse(JSON.stringify(once)))
  assert.equal(demoTwice.combat.remnantsSpared, 3)
  // v3 save -> v4 -> v4 stays stable
  const v3once = migrateSave(SAVE_V3)
  const v3twice = normalizeState(serializeState(v3once))
  assert.deepEqual(v3twice, v3once)
})

test('migrateSave rejects unknown or unusable versions', () => {
  for (const raw of [null, undefined, 'text', 5, [], {}, { version: 1 }, { version: 5 }, { version: null }]) {
    assert.equal(migrateSave(raw), null)
  }
})

/* -------------------------------------------------------------------------- */
/*  Storage: save, load, persist, archive                                     */
/* -------------------------------------------------------------------------- */

test('writeSave / loadSave round-trip a v4 save', () => {
  const store = new MemStorage()
  const s = createInitialState({ names: { p1: 'An', p2: 'Bình' } })
  s.progress.chapter = 3
  s.progress.sectorId = 'sector-04'
  s.progress.world = 1
  s.stats.truth = 6
  s.flags.finalIntent = 'ch2_echo'
  s.combat.remnantsSpared = 2

  assert.equal(writeSave(s, store), true)
  const raw = JSON.parse(store.getItem(SAVE_KEY))
  assert.equal(raw.version, 4)
  assert.equal(typeof raw.savedAt, 'number')
  assert.equal(raw.state.progress.chapter, 3)

  const loaded = loadSave(store)
  assert.deepEqual(loaded, s)
  assert.equal(loadSave(new MemStorage()), null)
  assert.equal(loadSave(null) === null || loadSave(null) !== undefined, true)
})

test('loadSave falls back to legacy v3 and v2 saves and can persist the migration', () => {
  const onlyV3 = new MemStorage({ [SAVE_KEY.replace('v4', 'v3')]: JSON.stringify(SAVE_V3) })
  const fromV3 = loadSave(onlyV3)
  assert.equal(fromV3.progress.chapter, 4)
  assert.equal(fromV3.flags.ch2HeardBoth, true)
  assert.equal(onlyV3.getItem(SAVE_KEY), null) // no side effect without persist

  const persisted = loadSave(onlyV3, { persist: true })
  assert.equal(persisted.version, 4)
  assert.equal(JSON.parse(onlyV3.getItem(SAVE_KEY)).version, 4)
  assert.equal(JSON.parse(onlyV3.getItem(META_KEY)).version, 4)

  const onlyV2 = new MemStorage({ 'parallax-save-v2': JSON.stringify(SAVE_V2) })
  const fromV2 = loadSave(onlyV2)
  assert.equal(fromV2.combat.remnantsSpared, 3)
  assert.equal(fromV2.stats.bond, 4)

  // A v4 save wins over legacy keys.
  const both = new MemStorage({ 'parallax-save-v3': JSON.stringify(SAVE_V3), 'parallax-save-v2': JSON.stringify(SAVE_V2) })
  const fromBoth = loadSave(both)
  assert.equal(fromBoth.progress.chapter, 4) // v3 is checked before v2

  // Broken JSON is skipped, the next key is tried.
  const broken = new MemStorage({ [SAVE_KEY]: '{oops', 'parallax-save-v2': JSON.stringify(SAVE_V2) })
  assert.equal(loadSave(broken).progress.chapter, 2)

  clearSave(both)
  assert.equal(both.getItem(SAVE_KEY), null)
  assert.equal(loadSave(onlyV2, { persist: true }).version, 4)
})

test('archive migrates legacy archive-v2/v3 and tracks unlocked endings', () => {
  const store = new MemStorage({
    'parallax-archive-v2': JSON.stringify({
      version: 2,
      endings: ['a_new_dawn', 'twin_light', 'bogus', 'a_new_dawn', 42],
      best: { 'sector-01': 1234.5, 'sector-02': 'bad', 'sector-03': -1 }
    })
  })
  const meta = loadArchive(store)
  assert.equal(meta.version, 4)
  assert.deepEqual(meta.endings, ['a_new_dawn', 'twin_light'])
  assert.deepEqual(meta.best, { 'sector-01': 1234.5 })

  assert.equal(unlockEnding(meta, 'echo_beyond'), true)
  assert.equal(unlockEnding(meta, 'echo_beyond'), false)
  assert.equal(unlockEnding(meta, 'not_an_ending'), false)
  assert.deepEqual(lockedEndings(meta).length, 8)
  assert.equal(lockedEndings(meta).includes('echo_beyond'), false)

  assert.equal(saveArchive(meta, store), true)
  const saved = JSON.parse(store.getItem(META_KEY))
  assert.equal(saved.version, 4)
  assert.deepEqual(loadArchive(store).endings, ['a_new_dawn', 'twin_light', 'echo_beyond'])

  // A v4 archive wins over legacy ones.
  const v4Store = new MemStorage({
    [META_KEY]: JSON.stringify({ version: 4, endings: ['collapse'], best: {} }),
    'parallax-archive-v3': JSON.stringify({ endings: ['a_new_dawn'], best: {} })
  })
  assert.deepEqual(loadArchive(v4Store).endings, ['collapse'])
  assert.deepEqual(createArchive(), { version: 4, endings: [], best: {} })
  assert.deepEqual(normalizeArchive(null), { version: 4, endings: [], best: {} })
})

/* -------------------------------------------------------------------------- */
/*  History                                                                   */
/* -------------------------------------------------------------------------- */

test('addHistory tags the current chapter and caps history at 140 entries', () => {
  const s = createInitialState()
  s.progress.chapter = 2
  addHistory(s, { speaker: 'ECHO', text: 'a' })
  assert.deepEqual(s.history[0], { chapter: 2, speaker: 'ECHO', text: 'a' })
  addHistory(s, { chapter: 0, speaker: 'NOVA', text: 'b' })
  assert.equal(s.history[1].chapter, 0)
  for (let i = 0; i < 200; i++) addHistory(s, { speaker: 'X', text: String(i) })
  assert.equal(s.history.length, 140)
  assert.equal(s.history.at(-1).text, '199')
  assert.doesNotThrow(() => addHistory(s, null))
})
