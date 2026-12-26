/* Regression tests for the v4.5 bug-fix pass + MIRA beam + Sentinel berserk. */

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createInitialState,
  normalizeState,
  serializeState,
  evaluateEnding,
  canThirdPath,
  adoptState,
  writeCheckpoint,
  loadCheckpoint,
  writeSave,
  loadSave,
  addObserverMark,
  ENDING_ORDER
} from '../src/state.js'
import { fpState, fpSolved, fpKeypad, fpUse } from '../src/firstperson.js'
import { echoWingState, echoSelect, ECHO_ITEMS } from '../src/escape.js'
import { dialogues } from '../src/data/dialogues.js'
import '../src/data/story-extra.js'
import '../src/data/story-rift.js'
import { sanitizeCheckpoint } from '../src/progression.js'
import { game } from '../src/state.js'
import {
  cb,
  initCombat,
  makeEnemy,
  firePistol,
  traceBeam,
  aiSentinel,
  sentinelStage,
  aiWarden,
  wardenStage,
  updateCombat,
  SWINGS
} from '../src/combat.js'
import { setWorldRuntime, blockedAt } from '../src/world.js'
import { levels } from '../src/levels.js'
import { drawEnemy, drawTelegraphs } from '../src/entities.js'

class MemStorage {
  constructor() {
    this.map = new Map()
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

const sfxStub = new Proxy(
  {},
  {
    get: () => () => {}
  }
)

function hooks(extra = {}) {
  return { sfx: sfxStub, ...extra }
}

/* -------------------------------------------------------------------------- */
/*  LỖI 1 — Observation Room + inventory persistence                          */
/* -------------------------------------------------------------------------- */

test('Observation Room: lens -> runes -> shard -> socket completes the puzzle', () => {
  const s = createInitialState()
  const r = fpState(s)
  const ew = () => echoWingState(s)

  // Desk drawer: wrong code fails, 417 gives the prism shard.
  r.closeup = 'desk'
  assert.deepEqual(fpUse(s, 'drawer'), { keypad: true })
  assert.equal(fpKeypad(s, '000').ok, false)
  assert.ok(!ew().items.includes('fp_lens'))
  const opened = fpKeypad(s, '417')
  assert.equal(opened.ok, true)
  assert.ok(ew().items.includes('fp_lens'))

  // Mirror socket: hint without selection, then place the lens.
  r.closeup = 'mirror'
  const hint = fpUse(s, 'socket')
  assert.match(hint.text, /chọn nó/i)
  echoSelect(s, 'fp_lens')
  const placed = fpUse(s, 'socket')
  assert.equal(r.lensPlaced, true)
  assert.ok(!ew().items.includes('fp_lens'))
  assert.match(placed.text, /Sóng — Mắt — Mặt trời — Trăng/)

  // Door runes: wrong order resets, correct order hands out the shard.
  r.closeup = 'door'
  fpUse(s, 'rune:moon')
  assert.deepEqual(r.runes, [])
  for (const rune of ['wave', 'eye', 'sun', 'moon']) fpUse(s, 'rune:' + rune)
  assert.equal(r.lockOpen, true)
  assert.ok(ew().items.includes('fp_shard'))

  // Mirror socket: select the shard, place it, flag + stats are set.
  r.closeup = 'mirror'
  const truthBefore = s.stats.truth
  echoSelect(s, 'fp_shard')
  const solved = fpUse(s, 'socket')
  assert.equal(solved.solved, true)
  assert.ok(!solved.text.includes('\\n'))
  assert.equal(fpSolved(s), true)
  assert.equal(s.flags.knowsEchoOrigin, true)
  assert.equal(s.stats.truth, Math.min(10, truthBefore + 1))
  assert.ok(!ew().items.includes('fp_shard'))
  // Clicking again never grants the reward twice.
  assert.equal(fpUse(s, 'socket').solved, undefined)
  assert.equal(s.stats.truth, Math.min(10, truthBefore + 1))

  // Save/load keeps flags, room state and inventory.
  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  assert.equal(round.flags.fpEchoSolved, true)
  assert.equal(round.flags.fpRoom.lensPlaced, true)
  assert.equal(round.flags.fpRoom.lockOpen, true)
})

test('Escape Wing inventory: more than nine items never vanish', () => {
  const s = createInitialState()
  const ew = echoWingState(s)
  const all = ['rusty_key', 'matches', 'lantern', 'lit_lantern', 'brass_key', 'glass_eye', 'memory_shard', 'echo_tape', 'nova_ribbon', 'alden_letter', 'shard07', 'observer_eye', 'fp_lens', 'fp_shard']
  for (const id of all) assert.ok(ECHO_ITEMS[id], 'item exists: ' + id)
  ew.items = [...all]
  const kept = echoWingState(s).items
  assert.deepEqual(kept, all)
  assert.equal(echoSelect(s, 'fp_shard'), 'fp_shard', 'items past slot 9 stay selectable')
  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  assert.deepEqual(round.flags.echoWing.items, all)
})

/* -------------------------------------------------------------------------- */
/*  LỖI 3 — third path conditions, single resolver, all 11 endings            */
/* -------------------------------------------------------------------------- */

function mk(patch = {}) {
  const base = createInitialState()
  const flags = { ...base.flags, ...(patch.flags || {}) }
  return normalizeState({
    ...base,
    progress: { ...base.progress, ...(patch.progress || {}) },
    combat: { ...base.combat, ...(patch.combat || {}) },
    stats: {
      ...base.stats,
      ...(patch.stats || {}),
      trust: { ...base.stats.trust, ...(patch.trust || {}) }
    },
    flags,
    runtime: { ...base.runtime, ...(patch.runtime || {}) }
  })
}

function syncReady(extra = {}) {
  return mk({
    flags: {
      observerMarks: 3,
      labOpened: true,
      subject07Promise: true,
      knowsEchoOrigin: true,
      finalIntent: 'sync',
      ...(extra.flags || {})
    },
    stats: { truth: 7, ...(extra.stats || {}) },
    trust: { nova: 2, echo: 1, ...(extra.trust || {}) },
    combat: extra.combat || {},
    progress: extra.progress || {}
  })
}

test('third path needs exactly: truth>=7, marks>=3, nova>=2, echo>=1, lab 07, promise, ECHO origin', () => {
  assert.equal(canThirdPath(syncReady()), true)
  const missing = [
    { stats: { truth: 6 } },
    { flags: { observerMarks: 2 } },
    { trust: { nova: 1 } },
    { trust: { echo: 0 } },
    { flags: { labOpened: false } },
    { flags: { subject07Promise: false } },
    { flags: { knowsEchoOrigin: false } }
  ]
  for (const patch of missing) {
    const s = syncReady(patch)
    assert.equal(canThirdPath(s), false, JSON.stringify(patch))
    assert.equal(evaluateEnding(s), 'collapse', JSON.stringify(patch))
  }
  // Alden motivation alone is not the gate any more: lab 07 must be opened.
  assert.equal(canThirdPath(syncReady({ flags: { labOpened: false, knowsAldenMotivation: true } })), false)
  // A complete sync with high paradox still resolves to true_parallax (rule 2 first).
  assert.equal(evaluateEnding(syncReady({ stats: { paradox: 10 } })), 'true_parallax')
})

test('all 11 endings are reachable through evaluateEnding (single resolver)', () => {
  const cases = {
    a_new_dawn: mk({ flags: { finalIntent: 'echo' }, trust: { echo: 2 }, stats: { truth: 8, stability: 4, humanity: 3 } }),
    true_parallax: syncReady(),
    twin_light: mk({
      progress: { coop: true },
      combat: { remnantsSpared: 3 },
      stats: { bond: 4, truth: 5 },
      flags: { finalIntent: 'coop_together' }
    }),
    two_worlds_one_hand: mk({ flags: { finalIntent: 'ch2_bridge', listenedVoice: true } }),
    echo_beyond: mk({ flags: { finalIntent: 'ch2_echo', listenedVoice: true } }),
    the_observer: mk({ flags: { finalIntent: 'observer', observerMarks: 5, observerContact: true } }),
    sacrifice: mk({ flags: { finalIntent: 'stay' }, trust: { nova: 1 }, stats: { humanity: 5, stability: 3 } }),
    betrayal: mk({ flags: { finalIntent: 'echo', novaTookMemory: true }, trust: { nova: 0 } }),
    paradox: mk({ flags: { finalIntent: 'loop' } }),
    false_reality: mk({ flags: { finalIntent: 'echo' }, stats: { truth: 2 }, trust: { echo: 1, nova: 0 } }),
    collapse: mk({ flags: { finalIntent: 'echo' }, stats: { truth: 6, stability: 2, humanity: 5 }, trust: { echo: 1, nova: 0 } })
  }
  for (const id of ENDING_ORDER) {
    assert.ok(cases[id], 'case exists for ' + id)
    assert.equal(evaluateEnding(cases[id]), id, 'ending ' + id)
  }
  assert.equal(Object.keys(cases).length, ENDING_ORDER.length)
})

/* -------------------------------------------------------------------------- */
/*  LỖI 2/3 — deep-copy checkpoint, repeated returns, save/load between       */
/* -------------------------------------------------------------------------- */

function finalSectorState(extra = {}) {
  return mk({
    progress: { chapter: 4, sectorId: 'sector-09' },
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
      echoWing: { room: 'lab', items: ['memory_shard'], flags: { echoWingDone: true }, bonds: {}, visited: {}, taken: {} },
      fpEchoSolved: true,
      fpRoom: { view: 'north', closeup: null, runes: [], lensPlaced: true, lockOpen: true, drawerOpen: true, painted: true, clockRead: true },
      finalIntent: 'stay',
      ...(extra.flags || {})
    },
    stats: { truth: 7, humanity: 5, stability: 3, ...(extra.stats || {}) },
    trust: { nova: 2, echo: 2, ...(extra.trust || {}) },
    combat: { remnantsSpared: 3, remnantsEliminated: 1, ...(extra.combat || {}) },
    ...(extra.more || {})
  })
}

test('checkpoint is a deep copy of the whole turning-point state', () => {
  const store = new MemStorage()
  const live = finalSectorState()
  assert.equal(writeCheckpoint(live, store), true)

  // Mutate the live state heavily after the snapshot.
  live.stats.truth = 1
  live.stats.trust.nova = 0
  live.flags.observerMarks = 0
  live.flags.subject07Promise = false
  live.flags.labOpened = false
  live.flags.knowsEchoOrigin = false
  live.combat.remnantsSpared = 0
  live.flags.echoWing.items.push('fp_shard')
  live.flags.fpRoom.lensPlaced = false

  const cp = sanitizeCheckpoint(loadCheckpoint(store))
  assert.ok(cp)
  assert.equal(cp.stats.truth, 7)
  assert.equal(cp.stats.trust.nova, 2)
  assert.equal(cp.flags.observerMarks, 3)
  assert.equal(cp.flags.subject07Promise, true)
  assert.equal(cp.flags.labOpened, true)
  assert.equal(cp.flags.knowsEchoOrigin, true)
  assert.equal(cp.combat.remnantsSpared, 3)
  assert.deepEqual(cp.flags.echoWing.items, ['memory_shard'])
  assert.equal(cp.flags.fpRoom.lensPlaced, true)
  assert.equal(cp.flags.finalIntent, null)
  assert.equal(cp.ending, null)
})

test('repeated return-to-checkpoint + save/load still yields different endings', () => {
  const store = new MemStorage()
  const live = finalSectorState()
  writeCheckpoint(live, store)

  const results = []
  const picks = ['stay', 'echo', 'ch2_echo']
  for (const intent of picks) {
    const cp = sanitizeCheckpoint(loadCheckpoint(store))
    assert.ok(cp, 'checkpoint survives returns')
    adoptState(live, cp)
    // Simulate save/load in the middle of the loop.
    writeSave(live, store)
    const loaded = loadSave(store)
    assert.ok(loaded)
    adoptState(live, loaded)
    // After returning, a new dialogue choice can raise Stability (Nova/ECHO).
    if (intent === 'echo') live.stats.stability = 4
    live.flags.finalIntent = intent
    results.push(evaluateEnding(live))
    // Ending write never touches the checkpoint snapshot.
    writeSave(live, store)
  }
  assert.deepEqual(results, ['sacrifice', 'a_new_dawn', 'echo_beyond'])
  assert.equal(sanitizeCheckpoint(loadCheckpoint(store)).flags.finalIntent, null)
})

/* -------------------------------------------------------------------------- */
/*  LỖI 2 — dialogue choices after returning                                  */
/* -------------------------------------------------------------------------- */

test('Subject 07 lets the promise be chosen again; final choice can be dismissed', () => {
  const again = dialogues.subject07_again.nodes.a.choices
  const promise = again.find(c => c.next === 'promise')
  assert.ok(promise, 'promise choice exists')
  assert.equal(promise.requires, undefined, 'promise is not hidden after it was made')
  const fx = typeof promise.effects === 'function' ? promise.effects() : promise.effects
  assert.equal(fx.flags.subject07Promise, true)

  const finalChoices = dialogues.final_choice.nodes.a.choices
  for (const intent of ['echo', 'seal', 'stay', 'sync', 'observer', 'loop', 'coop_together', 'ch2_bridge', 'ch2_echo', 'ch2_anchor']) {
    assert.ok(finalChoices.some(c => c.intent === intent), 'final choice: ' + intent)
  }
  const cancel = finalChoices.find(c => c.cancel)
  assert.ok(cancel, 'cancel choice exists')
  assert.equal(cancel.intent, undefined, 'cancel never resolves to an ending')
  // SYNC requires the exact third-path condition (lab 07 included).
  const sync = finalChoices.find(c => c.intent === 'sync')
  assert.equal(sync.requires(syncReady({ flags: { labOpened: false } })), false)
  assert.equal(sync.requires(syncReady()), true)
})

/* -------------------------------------------------------------------------- */
/*  MIRA — LIỆT QUANG hit-scan beam                                           */
/* -------------------------------------------------------------------------- */

function arena(redBlocks = []) {
  game.world = 0
  game.flags.gateOpen = false
  setWorldRuntime({ worlds: [{}, {}], redBlocks, barriers: [], gate: null })
}

test('LIỆT QUANG is an instant beam: pierces enemies, burns them, stops at walls', () => {
  arena()
  game.gateOpen = false
  initCombat({ coop: true, positions: [{ x: 100, y: 300 }, { x: 120, y: 300 }], hp: [100, 100], enemies: [] })
  const mira = cb.players[1]
  mira.x = 120
  mira.y = 300
  mira.aim = { x: 1, y: 0 }
  mira.charge = 5

  const e1 = makeEnemy({ id: 'beam_a', type: 'shard', x: 260, y: 300, world: 0 })
  const e2 = makeEnemy({ id: 'beam_b', type: 'shard', x: 380, y: 304, world: 0 })
  const e3 = makeEnemy({ id: 'beam_c', type: 'shard', x: 260, y: 420, world: 0 })
  cb.enemies.push(e1, e2, e3)

  const nHooks = hooks()
  firePistol(mira, nHooks)

  assert.equal(cb.bullets.filter(b => b.kind === 'lance').length, 0, 'no travelling lance projectile')
  assert.equal(cb.beams.length, 1, 'one lingering beam visual pushed')
  assert.ok(cb.beams[0].x2 > 600, 'beam extends across the arena')
  assert.equal(mira.charge, 0, 'charge is consumed')
  assert.ok(e1.hp <= 0 && e1.downed, 'first enemy pierced')
  assert.ok(e2.hp <= 0 && e2.downed, 'second enemy pierced')
  assert.equal(e2.burn, 90)
  assert.equal(e2.burnFx, 'plasma')
  assert.equal(e3.hp, e3.maxHp, 'enemy off the beam is untouched')

  // Wall stops the ray.
  arena([{ x: 400, y: 280, w: 20, h: 60 }])
  const end = traceBeam(120, 300, 0)
  assert.ok(end.x < 400 && end.x > 370, 'trace stops before the wall, got ' + end.x)
})

/* -------------------------------------------------------------------------- */
/*  Sentinel-9 — berserk form below 30% HP                                    */
/* -------------------------------------------------------------------------- */

test('Sentinel-9 berserks and changes form below 30% HP', () => {
  assert.equal(sentinelStage(0.51, 1), 1)
  assert.equal(sentinelStage(0.5, 1), 2)
  assert.equal(sentinelStage(0.31, 1), 2)
  assert.equal(sentinelStage(0.3, 1), 3)

  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_sentinel_test', type: 'sentinel', x: 420, y: 300, world: 0 })
  boss.hp = Math.floor(boss.maxHp * 0.3)
  cb.enemies.push(boss)
  cb.boss = boss

  const toasts = []
  aiSentinel(boss, hooks({ toast: text => toasts.push(text) }))
  assert.equal(boss.phase, 3)
  assert.equal(boss.state, 'roar')
  assert.ok(toasts.some(x => /PHÁT ĐIÊN/.test(x)), 'berserk toast announced')
  assert.ok(cb.enemies.filter(e => e.id.startsWith('boss_sentinel_test_b')).length >= 2, 'extra adds summoned')
})

/* -------------------------------------------------------------------------- */
/*  v4.6 — hidden marks, KAI damage, Warden berserk + shadow skill            */
/* -------------------------------------------------------------------------- */

test('hidden Observer symbols count once each and never pass 5/5', () => {
  const s = createInitialState()
  assert.equal(addObserverMark(s, 'mark1'), 1)
  assert.equal(addObserverMark(s, 'mark1'), 0, 'the same symbol never counts twice')
  assert.equal(s.flags.observerMarks, 1)
  for (const id of ['mark2', 'mark3', 'mark4', 'mark5']) addObserverMark(s, id)
  assert.equal(s.flags.observerMarks, 5)
  assert.equal(addObserverMark(s, 'mark5'), 0)
  assert.equal(addObserverMark(s, 'mark6'), 5, 'a stray id cannot push the counter past 5')
  assert.equal(s.flags.observerMarks, 5)

  // A damaged save with an inflated counter is clamped on the next pickup.
  const bad = createInitialState({ flags: { observerMarks: 9 } })
  assert.equal(addObserverMark(bad, 'mark1'), 5)

  // Save/load keeps the glyph flags, so reloading never re-counts a symbol.
  const round = normalizeState(JSON.parse(JSON.stringify(serializeState(s))))
  assert.equal(round.flags.observerMarks, 5)
  assert.equal(addObserverMark(round, 'mark1'), 0)
  assert.equal(addObserverMark(round, 'mark2'), 0)
})

test('KAI (player 1) hits softer than before', () => {
  assert.deepEqual(SWINGS.map(s => s.dmg), [7, 8, 22])

  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  kai.x = 100
  kai.y = 300
  kai.aim = { x: 1, y: 0 }
  const dummy = makeEnemy({ id: 'kai_dummy', type: 'turret', x: 140, y: 300, world: 0 })
  dummy.hp = 200
  dummy.maxHp = 200
  cb.enemies.push(dummy)

  updateCombat([{ attack: true }], hooks())
  for (let i = 0; i < 10; i++) updateCombat([{}], hooks())
  assert.equal(dummy.hp, 193, 'the first light slash deals 7 damage')
})

test('Warden is tougher and goes berserk below 30% HP with shadow helpers', () => {
  assert.equal(wardenStage(0.67, 1), 1)
  assert.equal(wardenStage(0.66, 1), 2)
  assert.equal(wardenStage(0.34, 1), 2)
  assert.equal(wardenStage(0.33, 1), 3)
  assert.equal(wardenStage(0.31, 1), 3)
  assert.equal(wardenStage(0.3, 1), 4)

  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_warden_test', type: 'warden', x: 420, y: 300, world: 0 })
  assert.equal(boss.maxHp, 900, 'Warden HP was raised')
  boss.hp = Math.floor(boss.maxHp * 0.3)
  cb.enemies.push(boss)
  cb.boss = boss

  const phases = []
  aiWarden(boss, hooks({ onBossPhase: (e, ph) => phases.push(ph) }))
  assert.equal(boss.phase, 4)
  assert.equal(boss.state, 'phaseup')
  assert.deepEqual(phases, [4], 'berserk phase announced once')
  const adds = cb.enemies.filter(e => e.id.startsWith('boss_warden_test_add'))
  assert.ok(adds.length >= 4, 'shadow helpers summoned around the Warden')
  for (const a of adds) {
    const d = Math.hypot(a.x - boss.x, a.y - boss.y)
    assert.ok(d > 30 && d < 140, 'helper spawns around the Warden, got ' + d)
  }
})

test('Warden shadow skill blooms telegraphed pools and hits hard', () => {
  arena()
  initCombat({ coop: false, positions: [{ x: 120, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  const boss = makeEnemy({ id: 'boss_warden_umbra', type: 'warden', x: 420, y: 300, world: 0 })
  boss.hp = Math.floor(boss.maxHp * 0.3)
  boss.phase = 4
  boss.state = 'hover'
  boss.t = 999
  boss.cycle = 3 // next cycle -> index 4 of the berserk sequence -> 'umbra'
  cb.enemies.push(boss)
  cb.boss = boss

  aiWarden(boss, hooks())
  assert.equal(boss.state, 'umbra')
  assert.ok(boss.tels.length >= 2, 'multiple shadow pools in berserk form')
  assert.ok(boss.tels.every(z => z.kind === 'umbra' && z.done === false))

  let hit = false
  for (let i = 0; i < 130 && !hit; i++) {
    aiWarden(boss, hooks())
    if (kai.hp < 100) hit = true
  }
  assert.ok(hit, 'the pool erupts and hits a standing player')
  assert.equal(kai.hp, 100 - 28, 'berserk shadow pool deals 28 damage')
})

function mockCtx() {
  const grad = { addColorStop() {} }
  const state = { globalAlpha: 1, lineWidth: 1, shadowBlur: 0, fillStyle: '#000', strokeStyle: '#000' }
  const target = {
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: () => ({ width: 10 })
  }
  const fn = () => {}
  return new Proxy(target, {
    get(t, p) {
      if (p in t) return t[p]
      if (p in state) return state[p]
      return fn
    },
    set(t, p, v) {
      state[p] = v
      return true
    }
  })
}

test('Sentinel and Warden art draws every form without errors', () => {
  const ctx = mockCtx()

  const sent = makeEnemy({ id: 'draw_sent', type: 'sentinel', x: 100, y: 100, world: 0 })
  for (const ph of [1, 2, 3]) {
    sent.phase = ph
    sent.hitT = 0
    sent.state = 'chase'
    assert.doesNotThrow(() => drawEnemy(ctx, sent, 120), 'sentinel phase ' + ph)
  }
  sent.hitT = 3
  assert.doesNotThrow(() => drawEnemy(ctx, sent, 120), 'sentinel hit flash')
  sent.hitT = 0
  sent.state = 'stun'
  assert.doesNotThrow(() => drawEnemy(ctx, sent, 120), 'sentinel stunned')

  const w = makeEnemy({ id: 'draw_w', type: 'warden', x: 100, y: 100, world: 0 })
  for (const ph of [1, 2, 3, 4]) {
    w.phase = ph
    w.hitT = 0
    for (const st of ['hover', 'phaseup', 'umbra', 'shift']) {
      w.state = st
      w.wind = st === 'phaseup' ? 1 : 0
      assert.doesNotThrow(() => drawEnemy(ctx, w, 120), 'warden phase ' + ph + ' ' + st)
      assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 120), 'warden telegraph ' + ph + ' ' + st)
    }
  }
  w.tels = [{ kind: 'umbra', x: 60, y: 80, r: 86, t: 20, max: 40, done: false }]
  w.tel = { kind: 'circle', x: 60, y: 80, r: 90, t: 10, max: 40 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 120), 'umbra pool + slam circle')
  w.tel = { kind: 'line', ang: 0.5, len: 100, w: 30 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 120), 'line telegraph still works')
})

/* -------------------------------------------------------------------------- */
/*  v4.7 — Secret Marks placement, boss kits, crit & parry                    */
/* -------------------------------------------------------------------------- */

test('every Secret Mark is reachable at player size and persists after reload', () => {
  const found = []
  for (const level of levels) {
    for (const g of level.glyphs || []) {
      found.push(g.id)
      game.gateOpen = false
      setWorldRuntime(level)
      assert.equal(
        blockedAt(g.x, g.y, 11, 11, g.world),
        false,
        `${g.id} spot (${g.x},${g.y}) in world ${g.world} must not be blocked`
      )
      // The glyph sits inside the arena, not on the outer wall border.
      assert.ok(g.x >= 41 && g.x <= 859 && g.y >= 41 && g.y <= 519, `${g.id} stays inside the play field`)
      // A player can walk right onto it from a nearby free tile.
      let canApproach = false
      for (const [ox, oy] of [[18, 0], [-18, 0], [0, 18], [0, -18]]) {
        if (!blockedAt(g.x + ox, g.y + oy, 11, 11, g.world)) canApproach = true
      }
      assert.ok(canApproach, `${g.id} has a free approach tile`)
    }
  }
  assert.deepEqual(found.sort(), ['mark1', 'mark2', 'mark3', 'mark4', 'mark5'])

  // Collecting each one counts once and survives a save / reload cycle.
  const s = createInitialState()
  for (const id of ['mark1', 'mark2', 'mark3', 'mark4', 'mark5']) {
    assert.ok(addObserverMark(s, id) > 0, `${id} pickup counts`)
  }
  assert.equal(s.flags.observerMarks, 5)
  for (const id of ['mark1', 'mark2', 'mark3', 'mark4', 'mark5']) {
    assert.equal(addObserverMark(s, id), 0, `${id} never counts twice`)
  }
  const store = new MemStorage()
  writeSave(s, store)
  const loaded = loadSave(store)
  assert.ok(loaded)
  for (const id of ['mark1', 'mark2', 'mark3', 'mark4', 'mark5']) {
    assert.equal(loaded.flags[id], true, `${id} flag survives reload`)
  }
  assert.equal(loaded.flags.observerMarks, 5)
  assert.equal(addObserverMark(loaded, 'mark3'), 0, 'reloaded marks cannot be collected again')
})

test('crits trigger during boss wind-ups and not on idle targets', () => {
  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  kai.x = 100
  kai.y = 300
  kai.aim = { x: 1, y: 0 }
  const dummy = makeEnemy({ id: 'crit_dummy', type: 'turret', x: 140, y: 300, world: 0 })
  dummy.hp = 200
  dummy.maxHp = 200
  dummy.state = 'wind'
  dummy.wind = 40
  dummy.t = 0
  cb.enemies.push(dummy)

  updateCombat([{ attack: true }], hooks())
  for (let i = 0; i < 10; i++) updateCombat([{}], hooks())
  assert.equal(dummy.hp, 200 - Math.round(7 * 1.35), 'a wind-up target takes crit damage')

  // Stunned targets keep their stun bonus and never double-dip with crit.
  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const kai2 = cb.players[0]
  kai2.x = 100
  kai2.y = 300
  kai2.aim = { x: 1, y: 0 }
  const stunned = makeEnemy({ id: 'crit_stun', type: 'turret', x: 140, y: 300, world: 0 })
  stunned.hp = 200
  stunned.maxHp = 200
  stunned.state = 'stun'
  stunned.stunT = 60
  stunned.t = 0
  cb.enemies.push(stunned)
  updateCombat([{ attack: true }], hooks())
  for (let i = 0; i < 10; i++) updateCombat([{}], hooks())
  assert.equal(stunned.hp, 200 - Math.round(7 * 1.5), 'stun bonus only, no crit stacking')
})

test('KAI parries an enemy bullet into a reflected shot', () => {
  arena()
  initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  kai.x = 100
  kai.y = 300
  kai.aim = { x: 1, y: 0 }
  cb.bullets.push({ x: 138, y: 300, vx: 0.05, vy: 0, dmg: 10, color: '#ffd0ff', r: 5, life: 80, owner: 'enemy', world: 0 })
  updateCombat([{ attack: true }], hooks())
  let reflected = false
  for (let i = 0; i < 14 && !reflected; i++) {
    updateCombat([{}], hooks())
    for (const b of cb.bullets) {
      if (b.owner === 'player') {
        reflected = true
        assert.equal(b.dmg, 10, 'light slash parry reflects for 10')
        assert.ok(b.vx > 1, 'reflected shot flies away from the hero')
        assert.ok(kai.parryT > 0, 'parry window is set')
      }
    }
  }
  assert.ok(reflected, 'the bullet was parried')
})

function sentinelSetup(px = 250) {
  arena()
  initCombat({ coop: false, positions: [{ x: px, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_sentinel_kit', type: 'sentinel', x: 420, y: 300, world: 0 })
  boss.phase = 1
  boss.state = 'chase'
  boss.t = 0
  boss.skillT = 0
  boss.skillCd = { breaker: 999, quantum: 999, barrage: 999, overload: 999, swipe: 999 }
  cb.enemies.push(boss)
  cb.boss = boss
  return { boss, kai: cb.players[0] }
}

test('Sentinel-9 picks situational skills: swipe, Plasma Breaker, Barrage, Overload and Quantum Dash', () => {
  // Close range normal swipe.
  {
    const { boss, kai } = sentinelSetup(350)
    boss.x = 420
    boss.skillCd.swipe = 0
    aiSentinel(boss, hooks())
    assert.equal(boss.state, 'swipeWind')
    assert.equal(boss.tel.kind, 'circle')
    for (let i = 0; i < 30 && boss.state === 'swipeWind'; i++) aiSentinel(boss, hooks())
    assert.equal(boss.state, 'recover')
    assert.equal(kai.hp, 100 - 16, 'normal swipe hits for 16')
  }

  // Plasma Breaker corridor at mid range.
  {
    const { boss, kai } = sentinelSetup(250)
    boss.skillCd.breaker = 0
    aiSentinel(boss, hooks())
    assert.equal(boss.state, 'breaker')
    assert.equal(boss.tel.kind, 'breaker')
    for (let i = 0; i < 50 && boss.state === 'breaker'; i++) aiSentinel(boss, hooks())
    assert.equal(boss.state, 'recover')
    assert.equal(boss.fx.kind, 'breaker')
    assert.equal(kai.hp, 100 - 24, 'Plasma Breaker hits for 24')
    assert.ok(boss.skillCd.breaker > 0, 'Breaker goes on cooldown')
  }

  // Sentinel Barrage fires three waves of bolts.
  {
    const { boss } = sentinelSetup(250)
    boss.skillCd.barrage = 0
    aiSentinel(boss, hooks())
    assert.equal(boss.state, 'barrage')
    for (let i = 0; i < 95 && boss.state === 'barrage'; i++) aiSentinel(boss, hooks())
    assert.equal(boss.state, 'chase')
    assert.equal(boss.barrageDone, 3, 'three barrage waves were released')
    assert.ok(cb.bullets.filter(b => b.owner === 'enemy').length >= 15, 'barrage sprays a wall of bullets')
    assert.ok(boss.skillCd.barrage > 0)
  }

  // Core Overload: big AoE burst then a stunned punish window.
  {
    const { boss, kai } = sentinelSetup(350)
    boss.skillCd.overload = 0
    aiSentinel(boss, hooks())
    assert.equal(boss.state, 'overload')
    assert.equal(boss.tel.kind, 'overload')
    assert.equal(boss.tel.r, 170)
    for (let i = 0; i < 75 && boss.state === 'overload'; i++) aiSentinel(boss, hooks())
    assert.equal(boss.state, 'stun', 'the core re-seal leaves the Sentinel stunned')
    assert.equal(boss.fx.kind, 'overload')
    assert.equal(kai.hp, 100 - 30, 'Core Overload hits for 30')
  }

  // Quantum Dash: far target, leaves afterimages and slams into the arena wall.
  {
    arena()
    initCombat({ coop: false, positions: [{ x: 100, y: 300 }], hp: [100], enemies: [] })
    const boss = makeEnemy({ id: 'boss_sentinel_q', type: 'sentinel', x: 700, y: 300, world: 0 })
    boss.phase = 1
    boss.state = 'chase'
    boss.t = 0
    boss.skillT = 0
    boss.skillCd = { breaker: 999, quantum: 0, barrage: 999, overload: 999, swipe: 999 }
    cb.enemies.push(boss)
    cb.boss = boss
    const kai = cb.players[0]
    aiSentinel(boss, hooks())
    assert.equal(boss.state, 'qwind', 'a distant target pulls Quantum Dash')
    assert.equal(boss.tel.kind, 'line')
    let sawDash = false
    for (let i = 0; i < 85 && boss.state !== 'stun'; i++) {
      aiSentinel(boss, hooks())
      if (boss.state === 'qdash') sawDash = true
    }
    assert.ok(sawDash, 'the Sentinel entered the dash state')
    assert.equal(boss.state, 'stun', 'hitting the arena wall stuns the Sentinel')
    assert.ok(kai.hp < 100, 'Quantum Dash cuts through the player on its path')
    assert.ok(boss.skillCd.quantum > 0, 'Quantum Dash goes on cooldown')
  }
})

function wardenSetup(px = 150, hpFrac = 1) {
  arena()
  initCombat({ coop: false, positions: [{ x: px, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_warden_kit', type: 'warden', x: 420, y: 300, world: 0 })
  boss.hp = Math.floor(boss.maxHp * hpFrac)
  boss.phase = wardenStage(boss.hp, boss.maxHp)
  boss.state = 'hover'
  boss.t = 999
  cb.enemies.push(boss)
  cb.boss = boss
  return { boss, kai: cb.players[0] }
}

test('Warden Shadow Hand rises, warns, slams and hits for tier damage', () => {
  const { boss, kai } = wardenSetup(150, 1)
  boss.cycle = 0 // phase 1 seq: next index 1 -> 'hand'
  aiWarden(boss, hooks())
  assert.equal(boss.state, 'hand')
  assert.ok(boss.hand, 'a Shadow Hand entity exists')
  assert.equal(boss.tel.kind, 'hand')
  assert.ok(boss.tel.t >= 36, 'the hand gives the player a warning window')
  assert.equal(kai.hp, 100, 'no damage during the wind-up')
  for (let i = 0; i < 70 && !boss.hand.hit; i++) aiWarden(boss, hooks())
  assert.equal(boss.hand.hit, true, 'the hand slams down')
  assert.equal(kai.hp, 100 - 24, 'phase 1 Shadow Hand hits for 24')
  for (let i = 0; i < 40 && boss.state === 'hand'; i++) aiWarden(boss, hooks())
  assert.equal(boss.state, 'recover', 'the hand retracts and leaves a recovery window')
})

test('Warden Dark Void forms, drains, pulls and collapses for burst damage', () => {
  const { boss, kai } = wardenSetup(150, 0.5)
  assert.equal(boss.phase, 2)
  boss.cycle = 3 // phase 2 seq: next index 4 -> 'void'
  aiWarden(boss, hooks())
  assert.equal(boss.state, 'void')
  assert.equal(boss.zones.length, 1)
  const z = boss.zones[0]
  assert.equal(z.kind, 'void')
  assert.ok(z.form > 0 && z.collapse > 0 && z.life > z.form + z.collapse)
  assert.equal(z.x, 150)

  let ticked = false
  for (let i = 0; i < 175 && boss.zones.length; i++) {
    kai.inv = 0 // simulate invulnerability frames expiring between hits
    aiWarden(boss, hooks())
    if (!ticked && kai.hp < 100) {
      ticked = true
      assert.ok(100 - kai.hp >= z.tickDmg, 'the void tick deals its drain damage')
    }
  }
  assert.ok(ticked, 'the void drained health at least once')
  assert.equal(boss.zones.length, 0, 'the void collapses and is removed')
  assert.equal(kai.hp, 100 - z.tickDmg * 5 - z.burst, 'five drain ticks plus the collapse burst landed')
})

test('Warden Shadow Strike teleports behind the target, leaves clones and cuts', () => {
  const { boss, kai } = wardenSetup(150, 1)
  boss.cycle = 2 // phase 1 seq: next index 3 -> 'strike'
  aiWarden(boss, hooks())
  assert.equal(boss.state, 'strike')
  assert.ok(boss.strike)
  assert.equal(boss.tel.kind, 'strike')
  const startX = boss.x
  let ported = false
  for (let i = 0; i < 60 && !ported; i++) {
    aiWarden(boss, hooks())
    if (boss.strike && boss.strike.ported) ported = true
  }
  assert.ok(ported, 'the Warden teleported')
  assert.notEqual(boss.x, startX, 'arrival position moved behind the player')
  assert.ok(boss.clones.length >= 3, 'shadow afterimages were left behind')
  for (let i = 0; i < 30 && kai.hp === 100; i++) aiWarden(boss, hooks())
  assert.equal(kai.hp, 100 - 22, 'Shadow Strike hits for 22 in phase 1')
  for (let i = 0; i < 60 && boss.state === 'strike'; i++) aiWarden(boss, hooks())
  assert.equal(boss.state, 'hover', 'the strike ends and returns to hover')
})

test('new hero, boss and telegraph art draws without errors', () => {
  const ctx = mockCtx()
  const sent = makeEnemy({ id: 'draw_sent2', type: 'sentinel', x: 200, y: 200, world: 0 })
  sent.qClones = [{ x: 180, y: 200, t: 2, life: 14, facing: 1 }]
  sent.fx = { kind: 'breaker', ang: 0.3, t: 5, life: 20, len: 300 }
  for (const st of ['swipeWind', 'breaker', 'barrage', 'overload', 'qwind', 'qdash', 'recover']) {
    sent.state = st
    assert.doesNotThrow(() => drawEnemy(ctx, sent, 100), 'sentinel state ' + st)
  }
  sent.fx = { kind: 'overload', x: 200, y: 200, r: 170, t: 5, life: 26 }
  assert.doesNotThrow(() => drawEnemy(ctx, sent, 100), 'sentinel overload fx')
  sent.tel = { kind: 'breaker', ang: 0.3, len: 300, w: 36, t: 10, max: 40 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [sent], 100), 'breaker telegraph')
  sent.tel = { kind: 'overload', x: 200, y: 200, r: 170, t: 10, max: 60 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [sent], 100), 'overload telegraph')

  const w = makeEnemy({ id: 'draw_w2', type: 'warden', x: 200, y: 200, world: 0 })
  w.phase = 4
  w.clones = [{ x: 160, y: 200, t: 4, life: 24, facing: 1 }]
  w.zones = [{ kind: 'void', x: 150, y: 220, r: 100, t: 60, form: 30, collapse: 30, life: 150 }]
  w.hand = { x: 150, y: 230, ang: 1.2, t: 70, wind: 60, r: 80, strike: 8, hit: true }
  for (const st of ['void', 'hand', 'strike']) {
    w.state = st
    assert.doesNotThrow(() => drawEnemy(ctx, w, 100), 'warden state ' + st)
  }
  w.tel = { kind: 'hand', x: 150, y: 230, ang: 1.2, r: 80, t: 20, max: 60 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 100), 'hand telegraph')
  w.tel = { kind: 'strike', x: 170, y: 230, ang: 1.2, r: 84, t: 20, max: 40 }
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 100), 'strike telegraph')
  w.zones[0].t = 148
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 100), 'void collapse telegraph')
})
