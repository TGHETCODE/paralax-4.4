/* Regression tests for the v4.8 upgrade:
   prism fusion, fire slash art, Warden dark arts + 1.4x second form,
   virtual armor, level manager / session-only admin unlock, idle-invisible fix. */

import test from 'node:test'
import assert from 'node:assert/strict'

import { createInitialState, writeSave, loadSave } from '../src/state.js'
import { levels } from '../src/levels.js'
import {
  ADMIN_UNLOCK_CODE,
  isAdminCode,
  markLevelCleared,
  saveClearedLevels,
  loadClearedLevels,
  levelStatusList
} from '../src/levelProgress.js'
import { echoWingState, echoSelect, echoCombine } from '../src/escape.js'
import { fpState, fpSolved } from '../src/firstperson.js'
import {
  cb,
  initCombat,
  makeEnemy,
  aiWarden,
  damageEnemy,
  updateCombat,
  applyVirtualArmor
} from '../src/combat.js'
import { game } from '../src/state.js'
import { setWorldRuntime } from '../src/world.js'
import { drawEnemy, drawTelegraphs, drawSlashes } from '../src/entities.js'
import { levelsHTML } from '../src/ui.js'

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

function arena() {
  game.world = 0
  game.flags.gateOpen = false
  setWorldRuntime({ worlds: [{}, {}], redBlocks: [], barriers: [], gate: null })
}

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

/* ------------------------------- Admin code ------------------------------ */

test('admin code: exact match, wrong codes rejected, never stored in level progress', () => {
  assert.equal(isAdminCode(ADMIN_UNLOCK_CODE), true)
  assert.equal(isAdminCode('  ' + ADMIN_UNLOCK_CODE + '  '), true)
  for (const wrong of ['', 'admin', '/PARALAXX.VIP', 'PARALAXX.VIP#', '/paralaxx.vip#', '/PARALAXX.VIP# ', '/PARALAXX.VIP##']) {
    if (wrong === '/PARALAXX.VIP# ') continue // outer whitespace is ignored on purpose
    assert.equal(isAdminCode(wrong), false, 'wrong code rejected: ' + JSON.stringify(wrong))
  }
})

test('level progress: cleared levels persist separately; admin unlock is session only', () => {
  const store = new MemStorage()
  const ids = levels.map(l => l.sectorId)
  assert.deepEqual(loadClearedLevels(ids, store), [])

  const cleared = []
  assert.equal(markLevelCleared(cleared, 'sector-01', levels), true)
  assert.equal(markLevelCleared(cleared, 'sector-01', levels), false, 'no duplicates')
  assert.equal(markLevelCleared(cleared, 'sector-99', levels), false, 'unknown sector ignored')
  assert.equal(markLevelCleared(cleared, 'sector-02', levels), true)
  assert.equal(saveClearedLevels(cleared, store), true)
  assert.deepEqual(loadClearedLevels(ids, store), ['sector-01', 'sector-02'])

  // Without admin, only cleared / current / next level are open.
  const normal = levelStatusList(levels, cleared, 2, false)
  assert.equal(normal[0].cleared, true)
  assert.equal(normal[1].cleared, true)
  assert.equal(normal[2].current, true)
  assert.equal(normal[2].unlocked, true)
  assert.equal(normal[8].unlocked, false, 'later levels stay locked')
  assert.equal(normal[8].locked, true)

  // Admin unlock opens every level for this session.
  const admin = levelStatusList(levels, cleared, 2, true)
  assert.ok(admin.every(s => s.unlocked), 'admin opens all levels')
  assert.equal(admin[8].cleared, false, 'admin unlock does not fake completion')

  // Nothing about the admin unlock is written to storage.
  const raw = store.getItem('parallax-levels-v4')
  assert.ok(!raw.includes(ADMIN_UNLOCK_CODE), 'code is never stored')
  assert.ok(!/admin/i.test(raw), 'no admin flag stored')
  // After a reload (adminUnlocked false again) the later levels are locked again
  // while normal cleared progress is intact.
  const reloaded = loadClearedLevels(ids, store)
  assert.deepEqual(reloaded, ['sector-01', 'sector-02'])
  assert.equal(levelStatusList(levels, reloaded, 2, false)[8].unlocked, false)

  // Save file does not carry the admin flag either.
  const st = createInitialState()
  writeSave(st, store)
  const saved = loadSave(store)
  assert.equal(JSON.stringify(saved).includes(ADMIN_UNLOCK_CODE), false)
})

test('out-of-order admin clears never unlock the levels before them after reload', () => {
  // Session: admin jump to the last sector and clear it, save stays at the
  // pre-jump position. Next session (admin flag gone): only the cleared last
  // sector and the normal frontier are open.
  const cleared = ['sector-09']
  const next = levelStatusList(levels, cleared, 0, false)
  assert.equal(next[0].unlocked, true, 'current sector stays open')
  assert.equal(next[8].cleared, true, 'cleared admin sector is remembered')
  assert.equal(next[8].unlocked, true)
  for (let i = 1; i <= 7; i++) {
    assert.equal(next[i].unlocked, false, 'level ' + (i + 1) + ' is locked again')
    assert.equal(next[i].locked, true)
  }
})

test('level manager HTML lists every level with clear states and a hidden admin box', () => {
  const cleared = ['sector-01']
  const html = levelsHTML(levels, cleared, 1, false, { best: { 'sector-01': 63400 } })
  assert.equal((html.match(/class="level-card/g) || []).length, levels.length)
  assert.ok(/level-card cleared/.test(html), 'cleared card marked')
  assert.ok(/HOÀN THÀNH/.test(html), 'completed label present')
  assert.ok(/CHƯA HOÀN THÀNH|KHÓA/.test(html), 'not completed / locked label present')
  assert.ok(html.includes('id="levels-code"'), 'code input exists')
  assert.ok(html.includes('id="levels-code-btn"'), 'confirm button exists')
  assert.ok(!html.includes(ADMIN_UNLOCK_CODE), 'correct code is never shown')
  assert.ok(!html.includes('PARALAXX.VIP'), 'no code hint is leaked')
  assert.ok(/00:63/.test(html) === false && /01:03\.4/.test(html), 'best time shown')

  const adminHtml = levelsHTML(levels, cleared, 1, true, { animate: true })
  assert.ok(!/class="[^"]*level-card locked/.test(adminHtml), 'admin view has no locked cards')
  assert.ok(/unlock-burst/.test(adminHtml), 'unlock animation class present')
})

/* ------------------------------ Prism fusion ----------------------------- */

test('prism shards fuse from the inventory into the awakened mirror exactly once', () => {
  const s = createInitialState()
  const f = fpState(s)
  f.closeup = 'mirror'
  const ew = echoWingState(s)
  ew.items.push('fp_lens', 'fp_shard')
  echoSelect(s, 'fp_lens')

  const wrong = echoCombine(s, 'fp_lens', 'rusty_key')
  assert.equal(wrong, null, 'unrelated pairs do nothing')

  const res = echoCombine(s, 'fp_lens', 'fp_shard')
  assert.ok(res, 'prism pair combines')
  assert.equal(res.solved, true)
  assert.equal(res.fx, 1.5)
  assert.equal(fpSolved(s), true)
  assert.equal(s.flags.aldenCorrection, true)
  assert.equal(s.flags.knowsEchoOrigin, true)
  assert.equal(s.stats.truth, 1)
  assert.equal(f.lensPlaced, true)
  assert.ok(!ew.items.includes('fp_lens') && !ew.items.includes('fp_shard'), 'both pieces are consumed')

  // Combining again (or solving again) never grants the reward twice.
  ew.items.push('fp_lens', 'fp_shard')
  assert.equal(echoCombine(s, 'fp_lens', 'fp_shard'), null)
  assert.equal(s.stats.truth, 1)
})

/* ------------------------------ Fire slash ------------------------------- */

test('fire slash art draws every frame of its life without errors', () => {
  const ctx = mockCtx()
  for (let t = 0; t < 32; t += 3) {
    const slashes = [
      { x: 200, y: 200, ang: 0.4, span: 3.55, r: 88, t, life: 32, color: '#ff8a2f', kind: 'fire', dir: 1, seed: 3.2 },
      { x: 260, y: 220, ang: -0.3, span: 2.15, r: 46, t, life: 15, color: '#40e0d0', kind: 'light', dir: 1, seed: 1 }
    ]
    assert.doesNotThrow(() => drawSlashes(ctx, slashes), 'slash t=' + t)
  }
})

/* ------------------------- Warden second form + armor -------------------- */

function wardenFight(hpFrac = 0.3) {
  arena()
  initCombat({ coop: false, positions: [{ x: 150, y: 300 }], hp: [100], enemies: [] })
  const boss = makeEnemy({ id: 'boss_warden_up', type: 'warden', x: 420, y: 300, world: 0 })
  boss.hp = Math.floor(boss.maxHp * hpFrac)
  cb.enemies.push(boss)
  cb.boss = boss
  return { boss, kai: cb.players[0] }
}

test('Warden transforms once at 30% HP: 1.4x form, dark armor, more helpers', () => {
  const { boss } = wardenFight(0.3)
  const { sfx, calls } = sfxSpy()
  const phases = []
  const toasts = []
  const hooks = { sfx, onBossPhase: (e, ph) => phases.push(ph), toast: x => toasts.push(x) }

  aiWarden(boss, hooks)
  assert.equal(boss.phase, 4)
  assert.equal(boss.state, 'phaseup')
  assert.equal(boss.transformed, true)
  assert.equal(boss.formScale, 1.4, 'body grows exactly 1.4x')
  assert.ok(boss.armorMax > 0 && boss.armor === boss.armorMax, 'virtual armor is full')
  assert.deepEqual(phases, [4])
  assert.ok(calls.some(c => c[0] === 'transform'), 'transformation sound played')
  assert.ok(toasts.some(x => /BIẾN HÌNH/.test(x)), 'transformation announced')
  const adds = cb.enemies.filter(e => e.id.startsWith(boss.id + '_add'))
  assert.ok(adds.length >= 5, 'more helpers summoned, got ' + adds.length)
  assert.ok(adds.some(e => e.type === 'shard') && adds.some(e => e.type === 'phantom'), 'summon waves are varied')

  // Repeated calls below 30% never re-trigger the transformation or refill armor.
  boss.armor = 123
  for (let i = 0; i < 5; i++) aiWarden(boss, hooks)
  assert.equal(boss.armor, 123, 'armor is not refilled')
  assert.deepEqual(phases, [4], 'transform fires only once')
})

test('virtual armor absorbs all damage before HP and breaks with feedback', () => {
  const { boss } = wardenFight(0.3)
  const { sfx, calls } = sfxSpy()
  const hooks = { sfx }
  aiWarden(boss, hooks)
  assert.equal(boss.transformed, true)
  const hp0 = boss.hp
  const armor0 = boss.armor
  // Finish the phaseup so the boss is hittable.
  boss.state = 'hover'
  boss.invuln = false
  boss.t = 0

  const hit1 = 40
  assert.equal(damageEnemy(boss, hit1, 1, 0, hooks, { noCrit: true }), true)
  assert.equal(boss.armor, armor0 - hit1, 'armor takes the hit')
  assert.equal(boss.hp, hp0, 'HP is untouched while armor remains')

  // A huge hit still goes through the armor first, only the overflow hits HP.
  const big = boss.armor + 25
  damageEnemy(boss, big, 1, 0, hooks, { noCrit: true })
  assert.equal(boss.armor, 0, 'armor is empty')
  assert.equal(boss.hp, hp0 - 25, 'only overflow damage reaches HP')
  assert.ok(calls.some(c => c[0] === 'armorBreak'), 'armor break sound played')

  // Once broken, hits go straight to HP.
  damageEnemy(boss, 10, 1, 0, hooks, { noCrit: true })
  assert.equal(boss.hp, hp0 - 35)
  assert.equal(applyVirtualArmor(boss, 5).hpDmg, 5, 'no armor left means full damage')
})

/* --------------------------- Warden dark arts ---------------------------- */

test('Hắc Mang (lance) telegraphs a lane and hits a standing target for tier damage', () => {
  const { boss, kai } = wardenFight(0.5) // phase 2
  boss.phase = 2
  boss.state = 'hover'
  boss.t = 999
  boss.cycle = 5 // next index 6 of the phase 2 sequence -> 'lance'
  aiWarden(boss, { sfx: sfxSpy().sfx })
  assert.equal(boss.state, 'lance')
  assert.ok(boss.tels.length >= 1 && boss.tels.every(t => t.kind === 'lance'))
  assert.ok(boss.tels[0].w > 0 && boss.tels[0].len >= 300)

  let hit = false
  for (let i = 0; i < 120 && !hit; i++) {
    aiWarden(boss, { sfx: sfxSpy().sfx })
    if (kai.hp < 100) hit = true
  }
  assert.ok(hit, 'the dark lance connects with a player in the lane')
  assert.equal(kai.hp, 100 - 24, 'phase 2 Hắc Mang deals 24')
  for (let i = 0; i < 120 && boss.state === 'lance'; i++) aiWarden(boss, { sfx: sfxSpy().sfx })
  assert.notEqual(boss.state, 'lance', 'the skill ends and never stays stuck')
})

test('second form Mưa Hắc Ám (rain) marks many pools and hits for 26', () => {
  const { boss, kai } = wardenFight(0.3)
  boss.phase = 4
  boss.state = 'hover'
  boss.formScale = 1.4
  boss.transformed = true
  boss.armor = 100
  boss.armorMax = 100
  boss.t = 999
  boss.cycle = 10 // next index 11 of the transformed sequence -> 'rain'
  aiWarden(boss, { sfx: sfxSpy().sfx })
  assert.equal(boss.state, 'rain')
  assert.equal(boss.tels.length, 8, 'transformed form drops 8 shadow bolts')
  assert.ok(boss.tels.every(t => t.kind === 'rain'))

  let hit = false
  for (let i = 0; i < 160 && !hit; i++) {
    aiWarden(boss, { sfx: sfxSpy().sfx })
    if (kai.hp < 100) hit = true
  }
  assert.ok(hit, 'a bolt lands on the target')
  assert.equal(kai.hp, 100 - 26, 'second form Mưa Hắc Ám deals 26')
})

test('Warden AI watchdog recovers from unknown or stale states', () => {
  const { boss } = wardenFight(0.5)
  boss.phase = 2
  boss.state = 'bogus'
  aiWarden(boss, { sfx: sfxSpy().sfx })
  assert.equal(boss.state, 'hover', 'unknown state resets to hover')

  boss.state = 'hand'
  boss.hand = null
  boss.t = 900
  boss.invuln = true
  aiWarden(boss, { sfx: sfxSpy().sfx })
  assert.equal(boss.state, 'hover', 'stale busy state resets')
  assert.equal(boss.invuln, false, 'boss never stays invulnerable')
  assert.equal(boss.wind, 0)
})

test('new Warden forms and telegraphs draw without errors', () => {
  const ctx = mockCtx()
  const w = makeEnemy({ id: 'draw_w_up', type: 'warden', x: 300, y: 300, world: 0 })
  w.phase = 4
  w.formScale = 1.4
  w.armor = 120
  w.armorMax = 270
  w.transformed = true
  w.lanceFx = [{ ang: 0.4, len: 320, w: 34, t: 4, life: 16 }]
  for (const st of ['phaseup', 'lance', 'rain', 'hover']) {
    w.state = st
    w.wind = st === 'phaseup' ? 1 : 0
    assert.doesNotThrow(() => drawEnemy(ctx, w, 120), 'warden form state ' + st)
  }
  w.tel = null
  w.tels = [
    { kind: 'lance', x: 300, y: 300, ang: 0.4, len: 320, w: 34, t: 18, max: 40, done: false },
    { kind: 'rain', x: 200, y: 240, r: 46, t: 18, max: 40, done: false }
  ]
  assert.doesNotThrow(() => drawTelegraphs(ctx, [w], 120), 'dark art telegraphs')
})

/* --------------------------- Idle-invisible fix -------------------------- */

test('co-op: a downed hero never turns into an invisible idle model while a partner lives', () => {
  arena()
  initCombat({ coop: true, positions: [{ x: 120, y: 300 }, { x: 200, y: 300 }], hp: [100, 100], enemies: [] })
  const [a, b] = cb.players
  a.hp = 0
  a.downed = true
  a.downT = 1
  a.swing = { delay: 2, ang: 0, combo: 1, kind: 'light', dir: 1, span: 2 }
  b.hp = 80

  updateCombat([{}, {}], { sfx: sfxSpy().sfx })
  assert.equal(a.lost, false, 'downed partner stays visible / revivable')
  assert.equal(a.downed, true)
  assert.ok(a.downT > 0, 'down timer is extended while the partner lives')
  assert.equal(a.swing, null, 'stale swing pose is cleared')
  assert.equal(a.moving, false)
})
