/* Regression tests for the v4.9 HARDCORE DIMENSION OVERHAUL:
   - Dimension Shift 1s cooldown + Dimensional Prison seal
   - Hardcore Nightmare Protocol scaling
   - Jailer skills: Void Slash, Phantom Rush, Chain Execution
   - Dimensional Prison ultimate lifecycle
   - Jailer Execution cinematic start / finalize
   - Dark sci-fi UI shell hooks + settings effect intensity */

import test from 'node:test'
import assert from 'node:assert/strict'

import { game } from '../src/state.js'
import { setWorldRuntime } from '../src/world.js'
import {
  cb,
  initCombat,
  makeEnemy,
  SWINGS,
  BURST_FINISHER,
  swingDef,
  aiWarden,
  damageEnemy,
  hurtPlayer,
  healPlayers,
  updateCombat
} from '../src/combat.js'
import {
  resetShiftClock,
  canShift,
  tryShift,
  cooldownRemaining,
  shiftBlockReason,
  prisonSealOn,
  prisonSealOff,
  prisonActive,
  SHIFT_COOLDOWN
} from '../src/dimension.js'
import { JAILER, canStartPrison, prisonChargeFrames, prisonLifeFrames } from '../src/jailer.js'
import {
  HARDCORE,
  isHardcore,
  hcDamage,
  hcHeal,
  hcBossStageLabel
} from '../src/hardcore.js'
import {
  AWAKEN_BURST,
  updateAwakenBurstFlag,
  awakenBurstMul,
  outgoingDmgMul,
  JAILER_EXECUTION,
  jailerAdvance,
  jailerDone,
  jailerFinalize,
  jailerPhaseOf
} from '../src/ascension.js'
import { shellHTML } from '../src/ui.js'
import { settings, t } from '../src/settings.js'
import { drawEnemy, drawTelegraphs, drawSlashes, drawDimensionalPrison } from '../src/entities.js'

function arena() {
  game.world = 0
  game.flags.gateOpen = false
  game.flags.hc = false
  setWorldRuntime({ worlds: [{}, {}], redBlocks: [], barriers: [], gate: null })
}

function sfxSpy() {
  const calls = []
  const sfx = new Proxy(
    {},
    {
      get(t, prop) {
        if (prop === 'calls') return calls
        return (...args) => calls.push([prop, ...args])
      }
    }
  )
  return { sfx, calls }
}

function setup(hpFrac = 1, px = 150) {
  arena()
  initCombat({ coop: false, positions: [{ x: px, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_warden_ov', type: 'warden', x: 420, y: 300, world: 0 })
  boss.hp = Math.floor(boss.maxHp * hpFrac)
  boss.phase = hpFrac <= 0.3 ? 4 : hpFrac <= 0.33 ? 3 : hpFrac <= 0.66 ? 2 : 1
  boss.state = 'hover'
  boss.t = 999
  cb.enemies.push(boss)
  cb.boss = boss
  return { boss, kai: cb.players[0] }
}

/* ------------------------- Dimension Shift cooldown ---------------------- */

test('world shift has a strict 1000ms cooldown; rejected presses never reset it', () => {
  resetShiftClock()
  assert.equal(SHIFT_COOLDOWN, 1000)
  assert.equal(canShift(1000), true)
  assert.equal(tryShift(1000), true, 'first shift is allowed')
  assert.equal(canShift(1001), false)
  assert.equal(canShift(1999), false)
  assert.equal(cooldownRemaining(1500), 0.5)
  assert.equal(shiftBlockReason(1500), 'cooldown')
  // Spam during cooldown is rejected and must NOT move the timer.
  for (let t = 1010; t < 2000; t += 50) assert.equal(tryShift(t), false)
  assert.equal(canShift(1999), false, 'spam did not shorten the cooldown')
  assert.equal(canShift(2000), true, 'exactly 1s later the shift is ready')
  assert.equal(tryShift(2000), true)
})

test('Dimensional Prison seal overrides cooldown and releases cleanly', () => {
  resetShiftClock()
  assert.equal(tryShift(500), true)
  prisonSealOn()
  assert.equal(prisonActive(), true)
  assert.equal(shiftBlockReason(5000), 'prison')
  assert.equal(canShift(5000), false, 'seal blocks even after the cooldown ended')
  assert.equal(tryShift(5000), false, 'a blocked shift is not counted')
  prisonSealOff()
  assert.equal(prisonActive(), false)
  assert.equal(canShift(5000), true, 'once the seal ends, an expired cooldown lets the player shift')
  resetShiftClock()
  assert.equal(canShift(10), true)
})

/* ----------------------------- Hardcore mode ----------------------------- */

test('Hardcore Nightmare Protocol scales damage, healing and boss stages', () => {
  arena()
  initCombat({ coop: false, positions: [{ x: 150, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  assert.equal(isHardcore(), false)
  assert.equal(hcDamage(10), 10)

  const { sfx } = sfxSpy()
  const hooks = { sfx }
  assert.equal(hurtPlayer(kai, 10, 0, 0, hooks), true)
  assert.equal(kai.hp, 90, 'normal run keeps base damage')

  game.flags.hc = true
  assert.equal(isHardcore(), true)
  assert.equal(hcDamage(10), Math.round(10 * HARDCORE.enemyDmg))
  assert.equal(hcHeal(10), Math.round(10 * HARDCORE.healMul))
  kai.inv = 0
  kai.hp = 100
  hurtPlayer(kai, 10, 0, 0, hooks)
  assert.equal(kai.hp, 100 - Math.round(10 * HARDCORE.enemyDmg), 'hardcore hit is heavier')
  kai.hp = 50
  healPlayers(20)
  assert.equal(kai.hp, 50 + Math.round(20 * HARDCORE.healMul), 'hardcore heal is weaker')

  game.flags.hc = false
  assert.equal(hcBossStageLabel({ phase: 1 }), 'THE WARDEN')
  assert.equal(hcBossStageLabel({ phase: 2 }), 'UNCHAINED')
  assert.equal(hcBossStageLabel({ phase: 3 }), 'ABSOLUTE PRISON')
})

test('Hardcore Warden enrages under 15% HP exactly once', () => {
  const { boss } = setup(0.14)
  boss.phase = 4
  boss.state = 'hover'
  boss.t = 999
  game.flags.hc = true
  const { sfx } = sfxSpy()
  aiWarden(boss, { sfx })
  assert.equal(boss.enrage, true)
  game.flags.hc = false
})

test('Awakening Burst: HP under 30% doubles hero damage with hysteresis', () => {
  arena()
  initCombat({ coop: true, positions: [{ x: 150, y: 300 }, { x: 120, y: 420 }], hp: [100, 100], enemies: [] })
  const kai = cb.players[0]
  const mira = cb.players[1]
  const { sfx } = sfxSpy()
  const hooks = { sfx }
  assert.equal(AWAKEN_BURST.dmgMul, 2)
  assert.equal(AWAKEN_BURST.enterRatio, 0.30)
  assert.equal(outgoingDmgMul(kai), 1)

  // 35% is above the threshold.
  kai.hp = 35
  assert.equal(updateAwakenBurstFlag(kai), false)
  assert.equal(kai.awakenBurst, false)

  // Under 30% HP turns the burst on.
  kai.hp = 29
  assert.equal(updateAwakenBurstFlag(kai), true, 'turns on below 30% HP')
  assert.equal(kai.awakenBurst, true)
  assert.equal(awakenBurstMul(kai), 2)
  assert.equal(outgoingDmgMul(kai), 2, 'burst doubles outgoing damage')
  assert.equal(awakenBurstMul(mira), 1, 'co-op partner above 30% HP is unaffected')

  // Hysteresis: 32% keeps it on, 34% turns it off (no flicker around 30%).
  kai.hp = 32
  updateAwakenBurstFlag(kai)
  assert.equal(outgoingDmgMul(kai), 2, 'stays on between 30% and 34%')
  kai.hp = 34
  updateAwakenBurstFlag(kai)
  assert.equal(kai.awakenBurst, false)
  assert.equal(outgoingDmgMul(kai), 1)

  // hurtPlayer flags the burst on the hit that drops HP under 30%.
  kai.hp = 40
  kai.inv = 0
  hurtPlayer(kai, 12, 0, 0, hooks)
  assert.equal(kai.hp, 28)
  assert.equal(kai.awakenBurst, true)
  // Healing back to 34% clears it.
  healPlayers(20)
  assert.equal(kai.hp, 48)
  assert.equal(kai.awakenBurst, false)

  // Real blade swing: 7 -> 14 damage while the burst is on.
  kai.hp = 15
  updateAwakenBurstFlag(kai)
  const dummy = makeEnemy({ id: 'shard_burst', type: 'shard', x: kai.x + 26, y: kai.y, world: 0 })
  dummy.cd = 999
  cb.enemies.push(dummy)
  const hp0 = dummy.hp
  const it = { mx: 0, my: 0, attack: true, dash: false, shift: false, interact: false, interactHeld: false, awaken: false }
  for (let i = 0; i < 10 && dummy.hp === hp0; i++) {
    kai.inv = 999
    dummy.cd = 999
    dummy.state = 'idle'
    updateCombat([it, {}], hooks)
  }
  assert.equal(hp0 - dummy.hp, 14, 'basic swing deals 7 x 2 under 30% HP')

  // Burst does not stack with Last Stand / Awakening: it caps at x2.
  kai.hp = 5
  updateAwakenBurstFlag(kai)
  kai.lastStand = true
  kai.awakenActive = true
  assert.equal(outgoingDmgMul(kai), 2, 'burst x2 never stacks above 2')
  kai.lastStand = false
  kai.awakenActive = false

  // Downed hero loses the burst; reviving at 1 HP re-arms it.
  kai.hp = 12
  updateAwakenBurstFlag(kai)
  kai.inv = 0
  hurtPlayer(kai, 99, 0, 0, hooks)
  assert.equal(kai.downed, true)
  assert.equal(kai.awakenBurst, false)
  healPlayers(10)
  assert.equal(kai.downed, false)
  assert.equal(kai.awakenBurst, true, 'revived at 1 HP: burst is on again')
})

test('Awakening Burst 4th combo hit releases two fire trails; normal combo stays 3 hits', () => {
  arena()
  initCombat({ coop: false, positions: [{ x: 150, y: 300 }], hp: [100], enemies: [] })
  const kai = cb.players[0]
  const { sfx } = sfxSpy()
  const hooks = { sfx }
  assert.deepEqual(SWINGS.map(s => s.dmg), [7, 8, 22], 'legacy 3-hit table is unchanged')
  assert.equal(BURST_FINISHER.kind, 'fire')
  assert.equal(swingDef(4), BURST_FINISHER)

  // One basic attack: returns the combo step and how many fire crescents it made.
  const swingOnce = () => {
    kai.x = 150
    kai.y = 300
    kai.aim = { x: 1, y: 0 }
    kai.facing = 1
    kai.comboT = Math.max(kai.comboT, 8)
    kai.atkCd = 0
    kai.swing = null
    cb.slashes.length = 0
    updateCombat([{ mx: 0, my: 0, attack: true }], hooks)
    const combo = kai.swing?.combo
    for (let i = 0; i < 12 && kai.swing; i++) {
      kai.inv = 999
      updateCombat([{}], hooks)
    }
    const added = cb.slashes.filter(s => s.kind === 'fire').length
    for (let i = 0; i < 44 && kai.atkCd > 0; i++) {
      kai.inv = 999
      kai.comboT = Math.max(kai.comboT, 8)
      updateCombat([{}], hooks)
    }
    return { combo, added }
  }

  // Normal HP: 3-hit combo, the 3rd hit is the single fire finisher.
  kai.hp = 100
  updateAwakenBurstFlag(kai)
  assert.equal(kai.awakenBurst, false)
  const normal = [swingOnce(), swingOnce(), swingOnce(), swingOnce()]
  assert.deepEqual(normal.map(r => r.combo), [1, 2, 3, 1], 'normal combo cycles 1-2-3')
  assert.deepEqual(normal.map(r => r.added), [0, 0, 1, 0], 'only the 3rd hit is fire')

  // Burst (HP < 30%): 4-hit combo, the 4th hit is a double fire slash.
  kai.hp = 25
  updateAwakenBurstFlag(kai)
  assert.equal(kai.awakenBurst, true)
  kai.combo = 0
  kai.comboT = 0
  const burst = [swingOnce(), swingOnce(), swingOnce(), swingOnce(), swingOnce()]
  assert.deepEqual(burst.map(r => r.combo), [1, 2, 3, 4, 1], 'burst combo cycles 1-2-3-4')
  assert.deepEqual(burst.map(r => r.added), [0, 0, 1, 2, 0], 'the 4th hit makes two fire trails')
  assert.equal(BURST_FINISHER.dmg * AWAKEN_BURST.dmgMul, 40, 'double fire hit is x2 under burst')
})

/* ------------------------------ Jailer skills ---------------------------- */

test('Void Slash telegraphs a lane, cuts for tier damage and ends cleanly', () => {
  const { boss, kai } = setup(1)
  boss.cycle = 3 // next index 4 in phase 1 -> 'voidslash'
  const { sfx, calls } = sfxSpy()
  aiWarden(boss, { sfx })
  assert.equal(boss.state, 'voidslash')
  assert.ok(boss.tels.length >= 1 && boss.tels.every(t => t.kind === 'voidslash'))
  assert.equal(kai.hp, 100, 'no damage during the wind-up')

  let hit = false
  for (let i = 0; i < 90 && !hit; i++) {
    aiWarden(boss, { sfx })
    if (kai.hp < 100) hit = true
  }
  assert.ok(hit, 'the void cut connects with a standing target')
  assert.equal(kai.hp, 100 - JAILER.voidSlash.dmg[0], 'phase 1 Void Slash deals its tier damage')
  assert.ok(calls.some(c => c[0] === 'voidSlash'), 'void slash sound played')
  assert.ok(cb.slashes.some(s => s.kind === 'void'), 'a void crescent slash was spawned')
  for (let i = 0; i < 80 && boss.state === 'voidslash'; i++) aiWarden(boss, { sfx })
  assert.notEqual(boss.state, 'voidslash', 'the skill ends and never stays stuck')
})

test('Phantom Rush closes in, shocks the target and never leaves the boss stuck', () => {
  const { boss, kai } = setup(1)
  boss.cycle = 4 // next index 5 in phase 1 -> 'phantomrush'
  const { sfx } = sfxSpy()
  aiWarden(boss, { sfx })
  assert.equal(boss.state, 'phantomrush')
  assert.ok(boss.rush)
  assert.equal(boss.tels[0].kind, 'rush')
  const x0 = boss.x

  let hit = false
  for (let i = 0; i < 160 && !hit; i++) {
    kai.inv = 0
    aiWarden(boss, { sfx })
    if (kai.hp < 100) hit = true
  }
  assert.ok(hit, 'a dash or the landing shockwave hits the target')
  assert.notEqual(boss.x, x0, 'the Warden actually dashed toward the target')
  for (let i = 0; i < 160 && boss.state === 'phantomrush'; i++) aiWarden(boss, { sfx })
  assert.notEqual(boss.state, 'phantomrush', 'the rush finishes')
})

test('Chain Execution marks ground circles, rises chains and roots the feet', () => {
  const { boss, kai } = setup(1)
  boss.cycle = 5 // next index 6 in phase 1 -> 'chain'
  const { sfx } = sfxSpy()
  aiWarden(boss, { sfx })
  assert.equal(boss.state, 'chain')
  assert.ok(boss.tels.length >= 2 && boss.tels.every(t => t.kind === 'chain'))

  let rooted = false
  for (let i = 0; i < 140 && !rooted; i++) {
    kai.inv = 0
    aiWarden(boss, { sfx })
    if (kai.rootT > 0) rooted = true
  }
  assert.ok(rooted, 'the target is rooted when a chain closes on it')
  assert.ok(boss.chainFx.length >= 1, 'chain effect remains for the visual')
  assert.equal(kai.hp, 100 - JAILER.chain.dmg[0], 'phase 1 Chain Execution deals its tier damage')

  // Rooted feet: walking is blocked while the chains hold.
  kai.rootT = 20
  kai.inv = 999
  const px = kai.x
  const py = kai.y
  for (let i = 0; i < 6; i++) updateCombat([{ mx: 1, my: 0 }], { sfx })
  assert.equal(kai.x, px, 'rooted hero cannot walk')
  assert.equal(kai.y, py)
  assert.ok(kai.rootT < 20, 'root timer ticks down')

  for (let i = 0; i < 160 && boss.state === 'chain'; i++) aiWarden(boss, { sfx })
  assert.notEqual(boss.state, 'chain')
})

/* ------------------------- Dimensional Prison --------------------------- */

test('Dimensional Prison: charge -> barrier seal -> active hazards -> collapse release', () => {
  const { boss, kai } = setup(0.5)
  assert.equal(boss.phase, 2)
  assert.equal(canStartPrison(boss, false), false, 'ultimate is not ready at fight start')
  assert.ok(boss.prisonCd > 0, 'first ultimate window is primed, not instant')
  boss.prisonCd = 0
  assert.equal(canStartPrison(boss, false), true)
  boss.state = 'hover'
  boss.t = 999

  const events = []
  const { sfx } = sfxSpy()
  const hooks = {
    sfx,
    onPrisonStart: () => {
      events.push('start')
      prisonSealOn()
    },
    onPrisonEnd: () => {
      events.push('end')
      prisonSealOff()
    }
  }
  aiWarden(boss, hooks)
  assert.equal(boss.state, 'prisonCharge')
  assert.equal(boss.invuln, true, 'the Warden is protected while gathering the barrier')
  assert.equal(prisonActive(), false, 'no seal before the barrier ignites')
  assert.equal(damageEnemy(boss, 50, 0, 0, hooks), false, 'cannot be damaged during the charge')

  for (let i = 0; i < prisonChargeFrames(false) + 2 && boss.state === 'prisonCharge'; i++) aiWarden(boss, hooks)
  assert.notEqual(boss.state, 'prisonCharge')
  assert.equal(boss.prisonActive, true, 'barrier is active')
  assert.equal(boss.prisonUses, 1)
  assert.equal(boss.flags.prisonUsed, true, 'the ultimate is recorded for the Jailer collapse')
  assert.deepEqual(events, ['start'])
  assert.equal(prisonActive(), true, 'world shift is sealed')
  assert.equal(canShift(performance.now() + 999999), false)

  // Inside the barrier the boss keeps attacking and rifts open on the ground.
  kai.inv = 999
  for (let i = 0; i < 140; i++) aiWarden(boss, hooks)
  assert.ok(boss.prison.rifts.length >= 1, 'danger rifts appear during the prison')

  // Run the barrier to its collapse phase.
  boss.prison.t = boss.prison.life - boss.prison.collapse - 1
  boss.state = 'hover'
  aiWarden(boss, hooks)
  assert.equal(boss.state, 'prisonCollapse')

  for (let i = 0; i < JAILER.prison.collapse + 4 && boss.state === 'prisonCollapse'; i++) aiWarden(boss, hooks)
  assert.equal(boss.prisonActive, false, 'barrier is gone')
  assert.equal(boss.prison, null)
  assert.equal(boss.state, 'hover')
  assert.ok(events.includes('end'), 'prison end hook fired')
  assert.equal(prisonActive(), false, 'world shift returns after the barrier ends')
  assert.ok(boss.prisonCd > 0, 'the ultimate goes on cooldown')
  resetShiftClock()
})

test('barrier charge lasts the configured frames and release restores shift rights even mid-cooldown', () => {
  resetShiftClock()
  assert.equal(tryShift(100), true)
  assert.equal(canShift(600), false, 'cooldown still running')
  prisonSealOn()
  prisonSealOff()
  assert.equal(canShift(600), false, 'cooldown is not erased by the seal ending')
  assert.equal(canShift(1100), true)
  assert.equal(prisonChargeFrames(false), JAILER.prison.charge)
  assert.equal(prisonChargeFrames(true), JAILER.prison.hcCharge)
  assert.ok(prisonLifeFrames(true) > prisonLifeFrames(false))
})

/* --------------------- Jailer Execution cinematic ------------------------ */

test('Warden at 0 HP locks into Jailer Execution, does not die early and finalizes once', () => {
  const { boss } = setup(0.5)
  boss.prisonUses = 1
  boss.flags.prisonUsed = true
  boss.prisonActive = true
  const events = []
  const { sfx } = sfxSpy()
  const hooks = { sfx, onPrisonEnd: () => events.push('prisonEnd') }
  damageEnemy(boss, 99999, 0, 0, hooks)
  assert.equal(boss.hp, 0)
  assert.equal(boss.dead, false, 'the boss does not vanish at 0 HP')
  assert.equal(boss.jailerExecution, 0)
  assert.equal(boss.state, 'exec')
  assert.equal(events.includes('prisonEnd'), true, 'an active prison is released on defeat')

  // AI is locked: calling aiWarden must not attack or change state.
  const before = { x: boss.x, tels: boss.tels.length }
  for (let i = 0; i < 40; i++) aiWarden(boss, hooks)
  assert.equal(boss.state, 'exec')
  assert.equal(boss.x, before.x)
  assert.equal(boss.tels.length, 0)

  for (let i = 0; i < JAILER_EXECUTION.total; i++) jailerAdvance(boss, 1)
  assert.equal(jailerDone(boss), true)
  assert.equal(jailerPhaseOf(boss), 5)
  jailerFinalize(boss, hooks)
  assert.equal(boss.dead, true)
  assert.equal(boss.jailerDone, true)
  assert.equal(game.flags['dead_' + boss.id], true)
  assert.deepEqual(events, ['prisonEnd'])
  // Finalizing again is a no-op.
  assert.doesNotThrow(() => jailerFinalize(boss, hooks))
})

/* ------------------------------- UI + art -------------------------------- */

test('UI shell exposes the redesigned menu, HUD, boss warning and dimension widget', () => {
  const html = shellHTML()
  for (const id of [
    'menu-continue', 'menu-solo', 'menu-coop', 'menu-hardcore', 'menu-bonds',
    'menu-echo', 'menu-levels', 'menu-settings', 'menu-exit',
    'shift-cooldown', 'shift-cooldown-icon', 'shift-cooldown-state',
    'boss-warning', 'boss-phase', 'boss-bar', 'hc-badge', 'menu-bg'
  ]) {
    assert.ok(html.includes(`id="${id}"`), 'shell has #' + id)
  }
  assert.ok(html.includes('DIMENSIONAL SHIFT: SEALED'))
  assert.notEqual(t('boss.warningSub'), 'boss.warningSub')
  assert.notEqual(t('jailer.victoryTitle'), 'jailer.victoryTitle')
  assert.notEqual(t('menu.hardcore'), 'menu.hardcore')
  assert.ok(settings.fx === 'full' || settings.fx === 'low')
})

test('new Jailer art (prison, skills, telegraphs, void slash, exec) draws without errors', () => {
  const ctx = mockCtx()
  const { boss } = setup(0.5)
  boss.t = 20
  boss.state = 'prisonCharge'
  assert.doesNotThrow(() => drawEnemy(ctx, boss, 100), 'prison charge boss art')
  assert.doesNotThrow(() => drawDimensionalPrison(ctx, boss, 100, 0), 'prison charge barrier')

  boss.state = 'hover'
  boss.prisonActive = true
  boss.prison = { t: 100, life: 600, collapse: 46, rifts: [{ x: 200, y: 240, r: 52, t: 20, max: 58, done: false }] }
  boss.chainFx = [{ x: 200, y: 240, r: 42, t: 10, life: 62 }]
  boss.voidFx = [{ x: 420, y: 300, ang: 0.4, len: 156, t: 4, life: 18 }]
  boss.tels = [
    { kind: 'voidslash', x: 420, y: 300, ang: 0.4, len: 156, span: 1.15, w: 68, t: 12, max: 30, done: false },
    { kind: 'rush', x: 420, y: 300, ang: 3.0, len: 150, w: 42, t: 10, max: 24, done: false },
    { kind: 'chain', x: 200, y: 240, r: 42, t: 20, max: 44, done: false }
  ]
  assert.doesNotThrow(() => drawDimensionalPrison(ctx, boss, 100, 0), 'active barrier')
  assert.doesNotThrow(() => drawTelegraphs(ctx, [boss], 100), 'new telegraph kinds')

  boss.state = 'prisonCollapse'
  assert.doesNotThrow(() => drawEnemy(ctx, boss, 100), 'collapse boss art')
  assert.doesNotThrow(() => drawDimensionalPrison(ctx, boss, 100, 0), 'collapse barrier')

  boss.prisonActive = false
  boss.state = 'exec'
  boss.jailerExecution = JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + 6
  assert.doesNotThrow(() => drawEnemy(ctx, boss, 100), 'exec boss art')
  boss.jailerExecution = JAILER_EXECUTION.total - 10
  assert.doesNotThrow(() => drawEnemy(ctx, boss, 100), 'exec fade boss art')

  assert.doesNotThrow(() => drawSlashes(ctx, [
    { x: 200, y: 200, ang: 0.4, span: 1.15, r: 120, t: 4, life: 16, color: '#b48cff', kind: 'void', dir: 1, seed: 2 }
  ]), 'void slash art')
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
