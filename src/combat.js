/* ==========================================================================
   PARALLAX // systems/combat.js
   Real-time combat for one or two local players.

   - KAI fights with the Phase Blade (3-hit combo, reflects projectiles).
   - MIRA fights with the Pulse Pistol (ranged, auto-aim assist). Five clean
     shots overcharge the cell; the next shot fires LIỆT QUANG, a hit-scan
     plasma beam that pierces every enemy in its path and burns them.
   - Both can dash (invulnerable), revive each other and break crystals.
   - Combat is bound to worlds: things only touch each other when they are
     in the same world. Phantoms and the Warden shift between worlds.
   - "Afterimages" (shards, phantoms) kneel instead of dying. The player can
     release them (mercy) or finish them (kill). Machines just explode.

   All timers are 60 Hz steps. No DOM access here.
   ========================================================================== */

import { game, gameState, playerName } from './state.js'
import { blockedAt, lineClear } from './world.js'
import { crateAt, pushCrate, hitCrystals } from './puzzle.js'
import { spark, ring, floater, shake, stopHit, trail, dust, rise, flash, ember, streak, shards, smoke, ash } from './fx.js'
import {
  lastStandSwingMul,
  updateLastStandFlag,
  awakenSwingMul,
  awakenBurstMul,
  awakenBurstActive,
  updateAwakenBurstFlag,
  outgoingDmgMul,
  awakenBuffActive,
  awakenAddCharge,
  TRUE_AWAKENING,
  jailerStartExecution,
  JAILER_EXECUTION
} from './ascension.js'
import {
  HARDCORE,
  isHardcore,
  hcEnemySpeed,
  hcDamage,
  hcWind,
  hcHeal,
  hcReviveHp,
  hcOrbChance,
  hcBossEnraged
} from './hardcore.js'
import {
  JAILER,
  voidSlashDmg,
  phantomRushDmg,
  chainDmg,
  canStartPrison,
  prisonChargeFrames,
  prisonLifeFrames,
  prisonCooldownFrames,
  chainTargetCount,
  voidSlashCount,
  rushDashCount,
  WARDEN_EXTRA_SEQ
} from './jailer.js'

export const PLAYER_MAX_HP = 100
const R = 11
const SPEED = 3
const TAU = Math.PI * 2

export const cb = {
  players: [],
  enemies: [],
  bullets: [],
  beams: [],
  orbs: [],
  slashes: [],
  boss: null,
  coop: false,
  over: false,
  t: 0
}

const TYPES = {
  shard: { name: 'TÀN ẢNH', r: 12, hp: 24, aggro: 250, mercy: true, orb: 0.22 },
  phantom: { name: 'BÓNG LẠC', r: 12, hp: 22, aggro: 290, mercy: true, orb: 0.25 },
  turret: { name: 'THÁP CANH', r: 14, hp: 34, aggro: 440, mercy: false, orb: 0.35 },
  sentinel: { name: 'SENTINEL-9', r: 30, hp: 360, boss: true },
  warden: { name: 'QUẢN NGỤC', r: 34, hp: 900, boss: true }
}

// Boss states that open a critical window when the player strikes during a
// wind-up. Stunned targets already take 1.5x from damageEnemy instead.
const CRIT_STATES = new Set([
  'wind', 'cwind', 'bwind', 'bwind2', 'bwind3', 'qwind', 'swipeWind',
  'breaker', 'barrage', 'overload', 'slam', 'volley', 'rings', 'umbra',
  'void', 'hand', 'strike', 'lance', 'rain',
  'voidslash', 'phantomrush', 'chain', 'prisonCharge', 'prisonCollapse'
])
const CRIT_MULT = 1.35

// Armor and light colors for each machine's death debris.
const METAL = {
  shard: ['#eef3fb', '#93a1b8', '#39455a', '#ff5268'],
  phantom: ['#f1ecff', '#9a90c4', '#3c3363', '#d78aff'],
  turret: ['#eaf1fb', '#8898b0', '#334155', '#ffb347'],
  sentinel: ['#eef3fb', '#8a99b0', '#2a3648', '#ffb347'],
  warden: ['#f1ecff', '#9a90c4', '#3c3363', '#c06bff']
}

function rand(a, b) {
  return a + Math.random() * (b - a)
}

function angleDiff(a, b) {
  let d = a - b
  while (d > Math.PI) d -= TAU
  while (d < -Math.PI) d += TAU
  return d
}

/* ---------- Creation ----------------------------------------------------- */

export function makePlayer(id, x, y, hp = PLAYER_MAX_HP) {
  return {
    id,
    sprite: id === 0 ? 'kai' : 'mira',
    weapon: id === 0 ? 'blade' : 'pistol',
    name: playerName(gameState, id === 0 ? 'p1' : 'p2'),
    x, y,
    facing: 1,
    aim: { x: 1, y: 0 },
    hp,
    maxHp: PLAYER_MAX_HP,
    atkT: 0,
    atkCd: 0,
    combo: 0,
    comboT: 0,
    swing: null,
    swingFx: null,
    shotT: 0,
    shotA: 0,
    charge: 0,
    chargeT: 0,
    skillT: 0,
    dashT: 0,
    dashCd: 0,
    dashX: 0,
    dashY: 0,
    ghosts: [],
    inv: 0,
    hurtT: 0,
    kbx: 0,
    kby: 0,
    kbT: 0,
    downed: hp <= 0,
    downT: 0,
    reviveP: 0,
    lost: false,
    moving: false,
    anim: 0,
    stepT: 0,
    parryT: 0,

    // Effect 1: Last Stand
    lastStand: false,
    // Effect 5: Awakening Burst (HP < 20%, outgoing damage x2)
    awakenBurst: false,
    // Hardcore / Chain Execution: rooted feet while chains hold the hero.
    rootT: 0,

    // Effect 2: True Awakening
    awakenCharge: 0,
    awakenActive: false,
    awakenCinematic: false,
    awakenCinematicFrame: 0,
    awakenInputLock: 0,
    awakenBuffRemaining: 0,
    awakenSwingMul: 1
  }
}

export function makeEnemy(def) {
  const cfg = TYPES[def.type]
  const scale = cfg.boss ? (cb.coop ? 1.7 : 1) : cb.coop ? 1.25 : 1
  const hp = Math.round((def.hp || cfg.hp) * scale)

  return {
    id: def.id,
    type: def.type,
    name: cfg.name,
    boss: !!cfg.boss,
    x: def.x,
    y: def.y,
    world: def.world,
    r: cfg.r,
    hp,
    maxHp: hp,
    face: 1,
    hitT: 0,
    state: 'idle',
    t: 0,
    wind: 0,
    cd: Math.floor(rand(20, 70)),
    burn: 0,
    burnFx: '',
    kb: 0,
    kbx: 0,
    kby: 0,
    stuck: 0,
    steerT: 0,
    steerDir: 1,
    shiftT: Math.floor(rand(150, 260)),
    downed: false,
    downT: 0,
    downGrace: 0,
    dead: false,
    tel: null,
    phase: 1,
    cycle: 0,
    invuln: false,
    drag: 0,
    contactCd: 0,
    aimA: 0,
    ang: 0,
    hitSet: null,
    tels: [],
    summonN: 0,
    summonT: 0,
    skillT: 50,
    skillCd: { breaker: 70, quantum: 60, barrage: 50, overload: 130, swipe: 30 },
    qClones: [],
    fx: null,
    zones: [],
    hand: null,
    strike: null,
    clones: [],
    dashHit: null,
    // Warden dark ascension (one-way, one time per fight)
    transformed: false,
    formScale: 1,
    armor: 0,
    armorMax: 0,
    armorBroken: false,
    lanceFx: [],
    chain: 0,
    summonT: 0,
    // Jailer overhaul (v4.9): ultimate + new skills
    prisonCd: def.type === 'warden' ? JAILER.prison.firstDelay : 0,
    prisonUses: 0,
    prison: null,
    prisonActive: false,
    rush: null,
    vSlash: null,
    chainFx: [],
    voidFx: [],
    enrage: false,
    flags: {}
  }
}

export function spawnEnemies(defs) {
  for (const def of defs || []) {
    if (def.id && game.flags['dead_' + def.id]) continue
    if (cb.enemies.some(e => e.id === def.id && !e.dead)) continue
    const e = makeEnemy(def)
    cb.enemies.push(e)
    if (e.boss) cb.boss = e
    spark(e.x, e.y, e.boss ? '#ffffff' : '#ff7a90', e.boss ? 30 : 10, 3, 26)
    ring(e.x, e.y, '#ff7a90', 6, e.boss ? 90 : 40, 24)
  }
}

export function initCombat({ coop, positions, hp, enemies }) {
  cb.coop = !!coop
  cb.enemies = []
  cb.bullets = []
  cb.beams = []
  cb.orbs = []
  cb.slashes = []
  cb.boss = null
  cb.over = false
  cb.t = 0

  cb.players = [makePlayer(0, positions[0].x, positions[0].y, hp?.[0] ?? PLAYER_MAX_HP)]
  if (coop) {
    cb.players.push(makePlayer(1, positions[1].x, positions[1].y, hp?.[1] ?? PLAYER_MAX_HP))
  }

  spawnEnemies(enemies)
}

export function resetPlayersFull() {
  for (const p of cb.players) {
    p.hp = p.maxHp
    p.downed = false
    p.lost = false
    p.inv = 60
    p.reviveP = 0
    // Clear every transient pose so a restored hero is never stuck in a
    // half-finished animation or hidden behind a stale state.
    p.swing = null
    p.swingFx = null
    p.moving = false
    p.dashT = 0
    p.hurtT = 0
    p.atkT = 0
    p.shotT = 0
    p.combo = 0
    p.comboT = 0
    p.ghosts.length = 0
  }
  cb.over = false
}

/** Standard heal amount restored by every heal station / heal event (v4.9). */
export const HEAL_AMOUNT = 100

/**
 * Heal living players. `opts.raw` (used by heal stations) restores the exact
 * standardized amount without the hardcore reduction: min(maxHp, hp + 100).
 */
export function healPlayers(amount, opts = {}) {
  if (!opts.raw) amount = hcHeal(amount)
  for (const p of cb.players) {
    if (p.lost) continue
    if (p.downed) {
      p.downed = false
      p.reviveP = 0
      p.hp = 1
      p.inv = 60
    }
    p.hp = Math.min(p.maxHp ?? HEAL_AMOUNT, p.hp + amount)
    p.hp = Math.max(1, Math.round(p.hp))
    updateLastStandFlag(p)
    updateAwakenBurstFlag(p)
    rise(p.x, p.y, '#54e38e', 10, 40)
  }
}

export function livingEnemies() {
  return cb.enemies.filter(e => !e.dead)
}

/* ---------- Query helpers ------------------------------------------------ */

function alivePlayers() {
  return cb.players.filter(p => !p.downed && !p.lost)
}

function nearestPlayer(e, maxD = Infinity, needLos = false) {
  if (e.world !== game.world) return null
  let best = null
  let bd = maxD

  for (const p of alivePlayers()) {
    const d = Math.hypot(p.x - e.x, p.y - e.y)
    if (d >= bd) continue
    if (needLos && !lineClear(e.x, e.y, p.x, p.y, e.world)) continue
    bd = d
    best = p
  }

  return best
}

export function findDownedEnemy(x, y, range = 52) {
  let best = null
  let bd = range

  for (const e of cb.enemies) {
    if (e.dead || !e.downed || e.world !== game.world) continue
    const d = Math.hypot(x - e.x, y - e.y)
    if (d < bd) {
      bd = d
      best = e
    }
  }

  return best
}

export function findDownedPlayer(forPlayer, range = 50) {
  for (const p of cb.players) {
    if (p === forPlayer || !p.downed || p.lost) continue
    if (Math.hypot(p.x - forPlayer.x, p.y - forPlayer.y) < range) return p
  }
  return null
}

/* ---------- Damage ------------------------------------------------------- */

export function hurtPlayer(p, dmg, kx, ky, hooks) {
  if (p.downed || p.lost || p.inv > 0) return false

  // Hardcore: every enemy hit is heavier (one place, never double-scaled).
  dmg = hcDamage(dmg)
  p.hp -= dmg
  updateLastStandFlag(p)
  updateAwakenBurstFlag(p)
  p.inv = 42
  p.hurtT = 14
  p.kbx = kx * 4
  p.kby = ky * 4
  p.kbT = 7
  p.swing = null
  p.swingFx = null
  p.comboT = 0
  p.charge = 0
  p.chargeT = 0
  p.skillT = 0

  floater(p.x, p.y - 34, '-' + dmg, '#ff5268')
  spark(p.x, p.y - 6, '#ff5268', 9, 3.4, 20)
  shake(5)
  stopHit(3)
  flash('#ff5268', 0.22)
  hooks.sfx.hurt()

  if (p.hp <= 0) {
    p.hp = 0
    p.downed = true
    p.downT = 1500
    p.reviveP = 0
    p.dashT = 0
    ring(p.x, p.y, '#ff5268', 8, 70, 30, 3)
    hooks.sfx.down()
    hooks.onPlayerDown?.(p)
  }

  return true
}

function dropOrb(x, y, world, chance) {
  if (Math.random() > hcOrbChance(chance)) return
  // v4.9: every healing drop restores the standardized +100 HP.
  cb.orbs.push({ x, y, world, life: 600, v: HEAL_AMOUNT })
}

export function addOrb(x, y, world) {
  cb.orbs.push({ x, y, world, life: 900, v: HEAL_AMOUNT })
}

function killEnemy(e, hooks, countKill = true) {
  e.dead = true
  e.tel = null
  if (e.id) game.flags['dead_' + e.id] = true

  const cfg = TYPES[e.type]
  const colors = METAL[e.type] || METAL.shard
  const floor = e.y + (e.boss ? 32 : 15)
  const power = e.boss ? 5.4 : 3.6

  // Shattered armor plates, hot sparks, embers and a shock ring.
  shards(e.x, e.y, colors, e.boss ? 34 : 13, power, e.boss ? 72 : 48, floor)
  shards(e.x - 8, e.y - 6, [colors[0], colors[3]], e.boss ? 10 : 5, power * 0.75, e.boss ? 60 : 40, floor)
  spark(e.x, e.y, e.boss ? '#ffffff' : '#ff7a90', e.boss ? 60 : 18, e.boss ? 6 : 4, e.boss ? 50 : 28, 3)
  spark(e.x, e.y, '#ffb347', e.boss ? 46 : 12, e.boss ? 5 : 3.4, e.boss ? 44 : 24, 2.6)
  ember(e.x, e.y - 4, '#ff8a3c', e.boss ? 18 : 6, e.boss ? 46 : 28, e.boss ? 1.5 : 1)
  ring(e.x, e.y, '#ffffff', 8, e.boss ? 130 : 50, e.boss ? 40 : 22, 3)
  ring(e.x, e.y, colors[3], e.boss ? 10 : 5, e.boss ? 96 : 38, e.boss ? 34 : 20, 2)
  shake(e.boss ? 12 : 4)
  stopHit(e.boss ? 10 : 3)
  hooks.sfx.enemyDie(e.boss)

  if (e.type === 'warden' && e.prisonActive) hooks.onPrisonEnd?.(e)

  if (e.boss) {
    flash('#ffffff', 0.7)
    addOrb(e.x - 20, e.y, e.world)
    addOrb(e.x + 20, e.y, e.world)
    if (cb.boss === e) cb.boss = null
    hooks.onBossDown?.(e)
    return
  }

  dropOrb(e.x, e.y, e.world, cfg.orb || 0)
  if (countKill) hooks.onKill?.(e)
}

function downEnemy(e, hooks) {
  e.hp = 0
  e.downed = true
  e.downT = 300
  e.downGrace = 26
  e.state = 'down'
  e.wind = 0
  e.tel = null
  spark(e.x, e.y, '#d78aff', 12, 2.2, 28)
  ring(e.x, e.y, '#d78aff', 6, 36, 20)
  hooks.sfx.down()
  hooks.onDown?.(e)
}

export function releaseEnemy(e, hooks) {
  if (!e.downed || e.dead) return false
  e.dead = true
  if (e.id) game.flags['dead_' + e.id] = true
  rise(e.x, e.y, '#9be7ff', 22, 70)
  ring(e.x, e.y, '#9be7ff', 6, 56, 34, 2)
  floater(e.x, e.y - 30, 'ĐƯỢC GIẢI PHÓNG', '#9be7ff')
  addOrb(e.x, e.y, e.world)
  hooks.sfx.release()
  hooks.onRelease?.(e)
  return true
}

/**
 * Damage the Warden's virtual dark armor first. While the armor still has
 * points, no damage reaches the real HP bar. Overkill from a single hit spills
 * to HP only after the armor hits 0. Returns what happened.
 */
export function applyVirtualArmor(e, dmg) {
  if (!e || !(e.armor > 0) || !(dmg > 0)) return { armorHit: 0, hpDmg: dmg > 0 ? dmg : 0, broke: false }
  const absorbed = Math.min(e.armor, dmg)
  e.armor -= absorbed
  if (e.armor < 0) e.armor = 0
  const broke = e.armor <= 0 && !e.armorBroken
  if (broke) e.armorBroken = true
  return { armorHit: absorbed, hpDmg: dmg - absorbed, broke }
}

/** Break flourish when the Warden's dark armor shatters. */
function armorBreakFx(e, hooks) {
  shake(14)
  flash('#c9a8ff', 0.34)
  ring(e.x, e.y, '#ffffff', 10, 172, 30, 4)
  ring(e.x, e.y, '#c06bff', 14, 132, 34, 5)
  ring(e.x, e.y, '#2a0a44', 20, 98, 40, 8)
  spark(e.x, e.y, '#e2b6ff', 40, 6, 34, 3)
  spark(e.x, e.y, '#ffffff', 20, 4.6, 24, 2.4)
  ember(e.x, e.y, '#7a3cff', 18, 40, 1.6)
  shards(e.x, e.y, ['#f1ecff', '#c9a8ff', '#7a3cff', '#3c3363'], 22, 5.2, 56, e.y + 38)
  smoke(e.x, e.y + 8, 'rgba(18,4,32,0.6)', 8, 42, 20, 1.6)
  floater(e.x, e.y - e.r - 28, 'GIÁP BÓNG TỐI VỠ', '#e2b6ff', true)
  stopHit(6)
  hooks.sfx.armorBreak?.()
  hooks.toast?.('GIÁP BÓNG TỐI VỠ // QUẢN NGỤC LỘ LÕI')
}

export function damageEnemy(e, dmg, kx, ky, hooks, opts = {}) {
  if (e.dead) return false

  if (e.downed) {
    if (e.downGrace > 0) return false
    killEnemy(e, hooks, true)
    return true
  }

  if (e.invuln) {
    spark(e.x, e.y, '#ffffff', 4, 2, 12)
    return false
  }

  if (e.state === 'stun') dmg = Math.round(dmg * 1.5)
  // Critical hits reward reading the boss: strike while it winds up a skill.
  const crit = !opts.noCrit && e.state !== 'stun' && CRIT_STATES.has(e.state)
  if (crit) dmg = Math.round(dmg * CRIT_MULT)

  // Virtual armor soaks damage before the real HP bar is touched.
  let toHp = dmg
  let armorOnly = false
  if (e.boss && e.armor > 0) {
    const res = applyVirtualArmor(e, dmg)
    toHp = res.hpDmg
    armorOnly = res.armorHit > 0 && toHp <= 0
    if (res.broke) armorBreakFx(e, hooks)
    if (res.armorHit > 0) {
      spark(e.x, e.y, '#c9a8ff', 8, 3.4, 16, 2.4)
      ring(e.x, e.y, '#9b6bff', 4, 28, 12, 2)
    }
  }

  e.hp -= toHp
  e.hitT = 7
  if (!e.boss) {
    e.kb = 8
    e.kbx = kx * 3.4
    e.kby = ky * 3.4
    if (e.state === 'wind' || e.state === 'lunge') {
      e.state = 'recover'
      e.t = 0
    }
  }

  if (crit) {
    floater(e.x, e.y - e.r - 10, (armorOnly ? 'GIÁP ' : 'CHÍ MẠNG ') + dmg, armorOnly ? '#c9a8ff' : '#ffe66d', true)
    spark(e.x, e.y, '#ffe66d', 12, 4.2, 22, 2.8)
    spark(e.x, e.y, '#ffffff', 8, 3.4, 16, 2.2)
    ring(e.x, e.y, '#ffe66d', 5, 44, 16, 2.5)
    streak(e.x, e.y, rand(0, TAU), '#ffffff', 22, 10)
    shake(e.boss ? 4 : 3)
    stopHit(2)
    hooks.sfx.crit?.()
  } else {
    const col = armorOnly ? '#c9a8ff' : e.state === 'stun' ? '#ffe66d' : '#ffffff'
    floater(e.x, e.y - e.r - 10, String(dmg), col, dmg >= 15)
    spark(e.x, e.y, '#ffffff', 5, 3, 14)
    hooks.sfx.hit()
  }

  if (e.hp <= 0) {
    if (e.type === 'warden' && e.jailerExecution === undefined) startJailerFall(e, hooks)
    else if (e.boss) killEnemy(e, hooks)
    else if (TYPES[e.type].mercy) downEnemy(e, hooks)
    else killEnemy(e, hooks, false)
  }

  return true
}

/** Warden at 0 HP: lock the AI and start the Jailer Execution cinematic.
 *  The boss is NOT marked dead here; finalize happens when the cinematic ends. */
function startJailerFall(e, hooks) {
  e.hp = 0
  e.flags = e.flags || {}
  e.flags.prisonUsed = !!(e.flags.prisonUsed || e.prisonUses > 0 || e.prisonActive)
  if (e.prisonActive || e.state === 'prisonCharge' || e.state === 'prisonCollapse') hooks.onPrisonEnd?.(e)
  e.prisonActive = false
  e.prison = null
  e.rush = null
  e.vSlash = null
  e.invuln = true
  jailerStartExecution(e, hooks)
  // Final Impact: heavy shockwave, short hit-stop and a bright core flash.
  shake(22)
  stopHit(JAILER_EXECUTION.hitStop)
  flash('#ffffff', 0.55)
  ring(e.x, e.y, '#ffffff', 14, 240, 40, 7)
  ring(e.x, e.y, '#c06bff', 10, 190, 36, 6)
  ring(e.x, e.y, '#ff4060', 8, 140, 30, 4)
  spark(e.x, e.y, '#ffffff', 44, 7.5, 38, 3.4)
  spark(e.x, e.y, '#c06bff', 36, 5.6, 34, 2.8)
  ember(e.x, e.y - 6, '#7a3cff', 22, 48, 1.8)
  hooks.sfx.jailerImpact?.()
  hooks.onJailerFall?.(e)
}

/** Compact impact flourish: hot core flash, shards of light, a fast ring. */
function impactBurst(x, y, color, power = 1) {
  spark(x, y, '#ffffff', Math.round(6 * power), 3.6 * power, 16, 2.6)
  spark(x, y, color, Math.round(8 * power), 4.4 * power, 20, 2.4)
  ring(x, y, color, 5, Math.round(32 * power), 12, 2)
  streak(x, y, rand(0, TAU), '#ffffff', 14 * power, 8)
  if (power >= 1.4) {
    streak(x, y, rand(0, TAU), '#ffe9a8', 20 * power, 10)
    shake(2.4)
  }
}

/** Blazing fire explosion when the LIỆT HỎA crescent lands on a target. */
function fireImpact(x, y, power = 1) {
  const p = Math.max(0.6, Math.min(2.2, power))
  ring(x, y, '#ff8a2f', 8, Math.round(50 * p), 18, 3.6)
  ring(x, y, '#ffd166', 5, Math.round(36 * p), 15, 2.6)
  ring(x, y, '#fff3c4', 3, Math.round(22 * p), 11, 2)
  spark(x, y, '#ffd166', Math.round(16 * p), 4.8 * p, 24, 3)
  spark(x, y, '#ff7a1f', Math.round(14 * p), 5.4 * p, 26, 2.8)
  spark(x, y, '#ffffff', Math.round(8 * p), 3.8 * p, 16, 2.2)
  ember(x, y - 6, '#ff7a1f', Math.round(14 * p), 36, 1.5)
  ember(x, y - 6, '#ffd166', Math.round(8 * p), 32, 1.2)
  ash(x, y - 4, Math.round(8 * p), 44, 1.2)
  smoke(x, y, 'rgba(42,16,8,0.5)', Math.round(4 * p), 34, 14 * p, 1.2)
  streak(x, y, rand(0, TAU), '#ffe9a8', 26 * p, 12)
  streak(x, y, rand(0, TAU), '#ff9b3c', 20 * p, 10)
}

/* ---------- Bullets ------------------------------------------------------ */

function fireBullet(e, ang, speed, dmg, color = '#ff8a5c', r = 5, life = 150) {
  // Hard cap so a summon swarm can never flood the projectile array.
  if (cb.bullets.length >= 240) cb.bullets.shift()
  cb.bullets.push({
    x: e.x + Math.cos(ang) * (e.r + 4),
    y: e.y + Math.sin(ang) * (e.r + 4),
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    world: e.world,
    owner: 'enemy',
    dmg,
    r,
    life,
    color
  })
}

function ringBurst(e, n, speed, dmg, offset = 0, color) {
  for (let i = 0; i < n; i++) fireBullet(e, offset + (i / n) * TAU, speed, dmg, color)
}

function updateBullets(hooks) {
  for (let i = cb.bullets.length - 1; i >= 0; i--) {
    const b = cb.bullets[i]
    b.x += b.vx
    b.y += b.vy
    b.life--

    let remove = b.life <= 0

    if (!remove && blockedAt(b.x, b.y, 2, 2, b.world, { ignoreCrates: false })) {
      remove = true
      spark(b.x, b.y, b.color, 4, 2, 12)
    }

    if (!remove && b.world === game.world) {
      if (b.kind === 'lance') {
        // Plasma lance: thick glowing trail that lingers behind the shot.
        trail(b.x, b.y, '#7fe7ff', 10, 12)
        trail(b.x, b.y, '#ffffff', 4.5, 8)
        if (Math.random() < 0.6) trail(b.x + rand(-5, 5), b.y + rand(-5, 5), '#ff8fb0', 5, 12)
      } else if (b.owner === 'enemy') {
        if (Math.random() < 0.5) trail(b.x, b.y, b.color, b.r, 10)
      } else {
        // Pulse bolts leave a bright tail so every shot reads clearly.
        trail(b.x, b.y, '#ff8fb0', 6, 9)
        trail(b.x, b.y, '#ffffff', 3, 6)
      }

      if (b.owner === 'enemy') {
        for (const p of cb.players) {
          if (p.downed || p.lost) continue
          if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 10) {
            const n = Math.hypot(b.vx, b.vy) || 1
            if (hurtPlayer(p, b.dmg, b.vx / n, b.vy / n, hooks)) {
              remove = true
              break
            }
          }
        }
      } else {
        if (hitCrystals(b.x, b.y, b.r, b.crystal || 1, hooks) && !b.pierce) remove = true

        if (!remove) {
          for (const e of cb.enemies) {
            if (e.dead || e.world !== b.world) continue
            if (b.hits && b.hits.includes(e)) continue
            if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
              const n = Math.hypot(b.vx, b.vy) || 1
              if (damageEnemy(e, b.dmg, b.vx / n, b.vy / n, hooks)) {
                if (b.burn) {
                  e.burn = Math.max(e.burn, b.burn)
                  e.burnFx = b.kind === 'lance' ? 'plasma' : 'fire'
                }
                if (b.pierce) {
                  // The lance passes through and keeps going.
                  if (!b.hits) b.hits = []
                  b.hits.push(e)
                  spark(e.x, e.y, '#7fe7ff', 18, 5, 24, 3)
                  spark(e.x, e.y, '#ffffff', 8, 4, 18, 2)
                  ring(e.x, e.y, '#7fe7ff', 8, 58, 18, 3)
                  ring(e.x, e.y, '#ff8fb0', 5, 36, 14, 2)
                  rise(e.x, e.y - 4, '#bff4ff', 8, 34)
                } else {
                  spark(e.x, e.y, b.color, 8, 3.4, 18, 2.6)
                  ring(e.x, e.y, b.color, 5, 28, 12, 2)
                  remove = true
                  break
                }
              }
            }
          }
        }
      }
    }

    if (remove) cb.bullets.splice(i, 1)
  }
}

/* ---------- Players ------------------------------------------------------ */

function tryAxis(p, dx, dy, hooks) {
  if (!dx && !dy) return false

  const nx = p.x + dx
  const ny = p.y + dy
  const wi = game.world

  if (blockedAt(nx, ny, R, R, wi, { ignoreCrates: true })) return false

  const crate = crateAt(nx, ny, R, R, wi)
  if (crate) {
    if (!pushCrate(crate, dx, dy, cb.players, p)) return false
    if (cb.t % 12 === 0) hooks.sfx.push()
    if (cb.t % 6 === 0) dust(crate.x, crate.y)
  }

  p.x = nx
  p.y = ny
  return true
}

function stepPlayer(p, dx, dy, hooks) {
  tryAxis(p, dx, 0, hooks)
  tryAxis(p, 0, dy, hooks)
}

function assistAim(p, range, cone, needLos) {
  const base = Math.atan2(p.aim.y, p.aim.x)
  let best = null
  let bd = range

  for (const e of cb.enemies) {
    if (e.dead || e.world !== game.world) continue
    const d = Math.hypot(e.x - p.x, e.y - p.y)
    if (d >= bd) continue
    const a = Math.atan2(e.y - p.y, e.x - p.x)
    if (Math.abs(angleDiff(a, base)) > cone / 2) continue
    if (needLos && !lineClear(p.x, p.y, e.x, e.y, game.world)) continue
    bd = d
    best = a
  }

  return best === null ? base : best
}

// KAI's blade hits softer than before: the Warden is the heavy fight now.
export const SWINGS = [
  // 1: fast right-to-left cut
  { span: 2.15, r: 52, dmg: 7, cd: 16, crystal: 1, windup: 3, lunge: 5, dir: 1, life: 15, kind: 'light' },
  // 2: reverse rising cut that pulls the target closer in
  { span: 2.35, r: 56, dmg: 8, cd: 16, crystal: 1, windup: 3, lunge: 7, dir: -1, life: 15, kind: 'light' },
  // 3: heavy fire finisher that sweeps a blazing crescent
  { span: 3.55, r: 94, dmg: 22, cd: 30, crystal: 4, windup: 5, lunge: 11, dir: 1, life: 32, kind: 'fire' }
]

// Extra finisher unlocked by the Awakening Burst: the 4th consecutive basic
// attack releases two crossing fire crescents (see doSwing).
export const BURST_FINISHER = Object.freeze({
  span: 2.9, r: 88, dmg: 20, cd: 34, crystal: 3, windup: 5, lunge: 10, dir: -1, life: 26, kind: 'fire'
})

/** Swing definition for a combo step (1..3 normal, 4 = burst double fire). */
export function swingDef(combo) {
  if (combo === 4) return BURST_FINISHER
  const i = Math.max(0, Math.min(SWINGS.length - 1, (combo | 0) - 1))
  return SWINGS[i]
}

function startSwing(p, hooks) {
  const maxCombo = awakenBurstActive(p) ? 4 : 3
  p.combo = p.comboT > 0 ? (p.combo % maxCombo) + 1 : 1
  if (p.combo > maxCombo) p.combo = 1
  p.comboT = p.combo === 4 ? 60 : p.combo === 3 ? 50 : 40
  const s = swingDef(p.combo)
  const fire = s.kind === 'fire'
  p.atkCd = s.cd
  p.atkT = fire ? 18 : 12
  const ang = assistAim(p, fire ? (p.combo === 4 ? 112 : 104) : 80, fire ? 2.6 : 2.2, false)
  p.swing = { delay: s.windup, combo: p.combo, ang, kind: s.kind, dir: s.dir, span: s.span }
  p.aim = { x: Math.cos(ang), y: Math.sin(ang) }
  if (Math.abs(p.aim.x) > 0.2) p.facing = p.aim.x < 0 ? -1 : 1
  hooks.sfx.slash(Math.min(3, p.combo))

  // Weighty anticipation: dust under the boots and a glint as the blade loads.
  dust(p.x, p.y + 8)
  if (p.combo === 2) dust(p.x - Math.cos(ang) * 6, p.y + 8)
  const gx = p.x + Math.cos(ang) * 14
  const gy = p.y - 10 + Math.sin(ang) * 14
  streak(gx, gy, ang + Math.PI, p.combo === 2 ? '#d78aff' : '#ffffff', 10 + p.combo * 2, 8)

  if (fire) {
    // Charge tell: embers gather at the blade before the finisher lands.
    const bx = p.x + Math.cos(ang) * 16
    const by = p.y - 12 + Math.sin(ang) * 16
    ember(bx, by, '#ff8a2f', 12, 24, 0.9)
    ring(bx, by, '#ff9a3c', 4, 26, 11, 2)
    ring(p.x, p.y, '#ffd166', 6, 34, 9, 1.5)
  }
}

function doSwing(p, hooks) {
  const { combo, ang } = p.swing
  const s = swingDef(combo)
  const fire = s.kind === 'fire'
  const doubleFire = combo === 4
  const color = fire ? '#ff8a2f' : game.world === 0 ? '#40e0d0' : '#d78aff'
  const cx = p.x + Math.cos(ang) * (fire ? 12 : 8)
  const cy = p.y + Math.sin(ang) * (fire ? 12 : 8)

  if (cb.slashes.length >= 48) cb.slashes.shift()
  cb.slashes.push({
    x: cx,
    y: cy,
    ang,
    span: s.span,
    r: s.r - 6,
    t: 0,
    life: s.life,
    color,
    kind: s.kind,
    dir: s.dir,
    seed: Math.random() * 10
  })
  if (doubleFire) {
    // Awakening Burst 4th hit: a second, crossing fire crescent.
    cb.slashes.push({
      x: cx, y: cy, ang: ang - s.dir * 0.36, span: s.span * 0.86, r: s.r * 0.94,
      t: 0, life: s.life, color: '#ffd166', kind: 'fire', dir: -s.dir, seed: Math.random() * 10
    })
    if (cb.slashes.length > 48) cb.slashes.shift()
  }

  p.swingFx = { kind: s.kind, ang, dir: s.dir, span: s.span, t: 0, life: s.life + 4 }

  // Fire finisher leaves blazing afterimages of the hero along the cut.
  if (fire) {
    for (let i = 1; i <= 3; i++) {
      const a = ang - s.span / 2 + (s.span * i) / 4
      p.ghosts.push({
        x: p.x + Math.cos(a) * 16,
        y: p.y + Math.sin(a) * 12,
        facing: p.facing,
        sprite: p.sprite,
        frame: p.anim,
        color: i % 2 ? '#ff8a2f' : '#ffd166',
        life: 15 + i * 3,
        max: 24
      })
    }
    if (p.ghosts.length > 16) p.ghosts.splice(0, p.ghosts.length - 16)
  }

  // lunge
  stepPlayer(p, Math.cos(ang) * s.lunge, Math.sin(ang) * s.lunge, hooks)

  let landed = false

  for (const e of cb.enemies) {
    if (e.dead || e.world !== game.world) continue
    const d = Math.hypot(e.x - cx, e.y - cy)
    if (d > s.r + e.r) continue
    const a = Math.atan2(e.y - cy, e.x - cx)
    if (Math.abs(angleDiff(a, ang)) > s.span / 2 + 0.15 && d > e.r + 14) continue

    const n = d || 1
    // Awakening Burst (HP < 20%) sets x2 on every hit; otherwise Last Stand
    // (+7%) and True Awakening (+30%) combine, once per swing (never stacked
    // per hit).
    const dmg = Math.max(1, Math.round(s.dmg * outgoingDmgMul(p)))
    if (damageEnemy(e, dmg, (e.x - cx) / n, (e.y - cy) / n, hooks)) {
      landed = true
      // Impact flourish at the struck enemy.
      impactBurst(e.x, e.y, color, fire ? 1.6 : 1)
      // Awakening Combat: a bright energy trail follows the cut and a small
      // shockwave blooms at the contact point (synced with the damage frame).
      if ((awakenBuffActive(p) || p.awakenBurst) && !fire) {
        cb.slashes.push({
          x: cx, y: cy, ang: ang + 0.22, span: s.span * 0.9, r: s.r + 2, t: 0, life: 12,
          color: '#9be7ff', kind: 'light', dir: -s.dir, seed: Math.random() * 10
        })
        if (cb.slashes.length > 48) cb.slashes.shift()
        ring(e.x, e.y, '#7fe7ff', 5, 44, 14, 2.4)
        ring(e.x, e.y, '#ffffff', 3, 24, 10, 1.6)
        spark(e.x, e.y, '#bfefff', 8, 4.2, 16, 2.4)
        streak(e.x, e.y, ang, '#dff8ff', 26, 9)
      }
      // True Awakening charge builds from real blade hits and kills.
      awakenAddCharge(p, TRUE_AWAKENING.chargePerHit + (e.dead ? TRUE_AWAKENING.chargePerKill : 0))
      if (fire) {
        e.burn = 96
        e.burnFx = 'fire'
        fireImpact(e.x, e.y, 1.55)
        hooks.sfx.fireHit?.()
      } else {
        spark(e.x, e.y, '#ffffff', 8, 3.4, 16)
        ring(e.x, e.y, color, 5, 30, 12, 2)
        // Second cut reels the target in, keeping the combo connected.
        if (combo === 2 && !e.boss && !e.dead) {
          const pd = Math.hypot(p.x - e.x, p.y - e.y) || 1
          moveEnemy(e, ((p.x - e.x) / pd) * 7, ((p.y - e.y) / pd) * 7)
        }
      }
    }
  }

  // Reflect enemy bullets
  for (const b of cb.bullets) {
    if (b.owner !== 'enemy' || b.world !== game.world) continue
    const d = Math.hypot(b.x - cx, b.y - cy)
    if (d > s.r + 8) continue
    const a = Math.atan2(b.y - cy, b.x - cx)
    if (Math.abs(angleDiff(a, ang)) > s.span / 2 + 0.2) continue
    const sp = Math.max(Math.hypot(b.vx, b.vy), 4.2) * (fire ? 1.85 : 1.6)
    b.vx = Math.cos(ang) * sp
    b.vy = Math.sin(ang) * sp
    b.owner = 'player'
    b.dmg = Math.round((fire ? 14 : 10) * awakenBurstMul(p))
    b.color = fire ? '#ffb347' : '#ffe66d'
    b.life = 90
    // A clean parry: brief grace window, shock ring and a bright deflect.
    p.parryT = 18
    p.inv = Math.max(p.inv, 12)
    spark(b.x, b.y, b.color, fire ? 12 : 8, 3.4, 18)
    ring(p.x, p.y, '#ffffff', 8, 52, 14, 2.5)
    ring(b.x, b.y, b.color, 4, 30, 12, 2)
    floater(b.x, b.y - 12, 'PHẢN ĐÒN', b.color)
    stopHit(4)
    shake(3)
    hooks.sfx.parry?.()
    landed = true
  }

  // Awakening finisher crescent: an extra energy arc lags behind the cut.
  if ((awakenBuffActive(p) || p.awakenBurst) && fire) {
    cb.slashes.push({
      x: cx, y: cy, ang, span: s.span * 0.92, r: s.r + 8, t: 0, life: 20,
      color: '#9be7ff', kind: 'light', dir: s.dir, seed: Math.random() * 10
    })
    if (cb.slashes.length > 48) cb.slashes.shift()
  }

  // Break crystals
  const px = p.x + Math.cos(ang) * (fire ? 38 : 32)
  const py = p.y + Math.sin(ang) * (fire ? 38 : 32)
  if (hitCrystals(px, py, fire ? 22 : 16, s.crystal, hooks)) landed = true

  if (fire) {
    // Third hit: a wide blazing crescent cut that burns everything it touches.
    const fx0 = p.x + Math.cos(ang) * 26
    const fy0 = p.y + Math.sin(ang) * 26
    ring(fx0, fy0, '#ff8a2f', 10, 100, 22, 5)
    ring(fx0, fy0, '#ffd166', 5, 64, 16, 3)
    ring(fx0, fy0, '#fff3c4', 3, 36, 12, 2)
    spark(fx0, fy0, '#ffd166', 24, 5.5, 28, 3)
    spark(fx0, fy0, '#ff5a1a', 16, 6.2, 26, 2.6)
    ember(fx0, fy0, '#ff7a1f', 26, 42, 1.8)
    ash(fx0, fy0, 12, 44, 1.4)

    // Fire embers scattered along the whole arc of the cut.
    for (let i = 0; i < 14; i++) {
      const a = ang - s.span / 2 + (s.span * (i + 0.5)) / 14
      const rr = s.r * (0.35 + Math.random() * 0.6)
      ember(
        p.x + Math.cos(a) * rr,
        p.y + Math.sin(a) * rr,
        i % 2 ? '#ffd166' : '#ff7a1f',
        2,
        34,
        1.3
      )
    }

    floater(p.x, p.y - 46, doubleFire ? 'SONG HỎA TRẢM' : 'LIỆT HỎA', '#ffb347', true)
    // Smooth finisher: a soft rumble instead of a harsh camera jolt.
    shake(1.8)
    hooks.sfx.fireSlash()
  } else {
    const tx = p.x + Math.cos(ang) * 28
    const ty = p.y + Math.sin(ang) * 28
    spark(tx, ty, color, 6, 3, 14)
    dust(p.x, p.y + 8)
  }

  if (landed) {
    if (fire) {
      stopHit(5)
      shake(3.2)
    } else {
      stopHit(3)
      shake(2.5)
    }
  }
}

const SHOT_CD = 19
const CHARGE_NEED = 5
const CHARGE_HOLD = 96
const BEAM_RANGE = 560
const BEAM_STEP = 7
const BEAM_DMG = 34
const BEAM_HALF = 11
const BEAM_LIFE = 26

/** March a ray from (sx, sy) along `ang` until a wall or prop blocks it. */
export function traceBeam(sx, sy, ang, range = BEAM_RANGE) {
  const dx = Math.cos(ang)
  const dy = Math.sin(ang)
  let dist = 0
  while (dist + BEAM_STEP <= range) {
    const nx = sx + dx * (dist + BEAM_STEP)
    const ny = sy + dy * (dist + BEAM_STEP)
    if (blockedAt(nx, ny, 2, 2, game.world, { ignoreCrates: false })) break
    dist += BEAM_STEP
  }
  return { x: sx + dx * dist, y: sy + dy * dist, dist }
}

/** Shortest distance from point P to segment AB. */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax
  const vy = by - ay
  const l2 = vx * vx + vy * vy
  let t = l2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t))
}

export function firePistol(p, hooks) {
  const charged = (p.charge || 0) >= CHARGE_NEED
  const ang = assistAim(p, charged ? 540 : 400, charged ? 1.35 : 1.1, true)
  p.aim = { x: Math.cos(ang), y: Math.sin(ang) }
  if (Math.abs(p.aim.x) > 0.2) p.facing = p.aim.x < 0 ? -1 : 1

  const sx = p.x + Math.cos(ang) * 20
  const sy = p.y - 4 + Math.sin(ang) * 20

  if (charged) {
    // Sixth shot: LIỆT QUANG, an instant hit-scan plasma beam. It pierces
    // every enemy on the line, burns them and shatters crystals in its path.
    const end = traceBeam(sx, sy, ang)
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    const dist = end.dist

    let beamHits = 0
    for (const e of cb.enemies) {
      if (e.dead || e.world !== game.world) continue
      if (distanceToSegment(e.x, e.y, sx, sy, end.x, end.y) > e.r + BEAM_HALF) continue
      const hit = damageEnemy(e, Math.round(BEAM_DMG * awakenBurstMul(p)), dx * 4, dy * 4, hooks)
      if (hit) {
        beamHits++
        e.burn = 90
        e.burnFx = 'plasma'
        spark(e.x, e.y - 4, '#bff4ff', 14, 4, 22, 2.6)
        ring(e.x, e.y, '#ffe08a', 6, 40, 18, 2)
        impactBurst(e.x, e.y, '#bff4ff', 1.3)
      }
    }
    if (beamHits > 0) {
      stopHit(3)
      shake(3.2)
    }

    // Enemy shots caught on the beam are wiped out.
    for (let i = cb.bullets.length - 1; i >= 0; i--) {
      const b = cb.bullets[i]
      if (b.owner !== 'enemy' || b.world !== game.world) continue
      if (distanceToSegment(b.x, b.y, sx, sy, end.x, end.y) <= b.r + 12) {
        spark(b.x, b.y, '#7fe7ff', 6, 2.6, 14, 2)
        cb.bullets.splice(i, 1)
      }
    }

    // Crystals are sampled along the ray.
    for (let d = 18; d < Math.max(18, dist); d += 14) {
      hitCrystals(sx + dx * d, sy + dy * d, 12, 5, hooks)
    }

    if (!Array.isArray(cb.beams)) cb.beams = []
    cb.beams.push({
      x1: sx,
      y1: sy,
      x2: end.x,
      y2: end.y,
      ang,
      t: 0,
      life: BEAM_LIFE,
      seed: rand(0, 1000)
    })

    p.atkCd = 32
    p.atkT = 14
    p.shotT = 10
    p.shotA = ang
    p.skillT = 20
    p.charge = 0
    p.chargeT = 0

    // Light recoil kick backwards, no hit-stop.
    stepPlayer(p, -dx * 3, -dy * 3, hooks)

    // Muzzle burst + impact bloom at the far end of the beam.
    ring(sx, sy, '#7fe7ff', 6, 66, 18, 3)
    ring(sx, sy, '#ff8fb0', 4, 42, 14, 2)
    ring(sx, sy, '#ffffff', 3, 26, 10, 1.5)
    spark(sx, sy, '#bff4ff', 26, 6, 28, 3)
    spark(sx, sy, '#ffe08a', 12, 4.2, 22, 2.4)
    const hitWall = dist < BEAM_RANGE - BEAM_STEP
    ring(end.x, end.y, '#ffe08a', 6, hitWall ? 54 : 30, 20, 3)
    ring(end.x, end.y, '#7fe7ff', 4, hitWall ? 34 : 18, 14, 2)
    spark(end.x, end.y, '#ffffff', hitWall ? 28 : 10, hitWall ? 5.5 : 3, 26, 2.8)
    if (hitWall) {
      spark(end.x, end.y, '#ffd36b', 14, 4, 24, 2.2)
      ember(end.x, end.y, '#7fe7ff', 6, 30, 1.2)
    }
    for (let i = 0; i < 7; i++) {
      const u = 0.14 + i * 0.12
      const px = sx + dx * dist * u
      const py = sy + dy * dist * u
      streak(px, py + rand(-6, 6), ang + (i % 2 ? 0.5 : -0.5), i % 2 ? '#7fe7ff' : '#ffe08a', 14 + Math.random() * 10, 12)
    }

    floater(p.x, p.y - 46, 'LIỆT QUANG', '#bff4ff', true)
    shake(2)
    hooks.sfx.overcharge()
    return
  }

  cb.bullets.push({
    x: sx,
    y: sy,
    vx: Math.cos(ang) * 10.2,
    vy: Math.sin(ang) * 10.2,
    world: game.world,
    owner: 'player',
    dmg: Math.round(8 * awakenBurstMul(p)),
    r: 4,
    life: 64,
    color: '#ff8fb0',
    kind: 'pulse'
  })

  p.atkCd = SHOT_CD
  p.shotT = 5
  p.shotA = ang
  p.atkT = 6
  p.charge = Math.min(CHARGE_NEED, (p.charge || 0) + 1)
  p.chargeT = CHARGE_HOLD

  // Muzzle spray: pink plasma flakes, a cyan spark and a short smoke puff.
  spark(sx, sy, '#ffd0e0', 5, 2.4, 10)
  spark(sx, sy, '#7fe7ff', 3, 2, 9, 1.8)
  streak(sx, sy, ang + Math.PI, '#ff8fb0', 12, 7)
  smoke(sx, sy, 'rgba(255,143,176,0.16)', 1, 16, 4, 0.4)
  // Tiny recoil shove on the body for a sense of kick.
  stepPlayer(p, -Math.cos(ang) * 0.9, -Math.sin(ang) * 0.9, hooks)
  if (p.charge >= CHARGE_NEED) {
    // Cell full: tell the player the skill shot is ready.
    ring(sx, sy, '#ffe08a', 4, 30, 13, 2)
    spark(sx, sy, '#ffe08a', 6, 2.6, 14, 2)
  }
  hooks.sfx.shoot()
}

function updatePlayer(p, it, hooks) {
  p.anim += 0.35
  if (p.atkCd > 0) p.atkCd--
  if (p.atkT > 0) p.atkT--
  if (p.swingFx) {
    p.swingFx.t++
    if (p.swingFx.t >= p.swingFx.life) p.swingFx = null
  }
  if (p.comboT > 0) p.comboT--
  if (p.shotT > 0) p.shotT--
  if (p.skillT > 0) p.skillT--
  if (p.chargeT > 0) {
    p.chargeT--
    if (p.chargeT === 0) p.charge = 0
  }
  if (p.dashCd > 0) p.dashCd--
  if (p.inv > 0) p.inv--
  if (p.hurtT > 0) p.hurtT--
  if (p.parryT > 0) p.parryT--
  for (let i = p.ghosts.length - 1; i >= 0; i--) {
    p.ghosts[i].life--
    if (p.ghosts[i].life <= 0) p.ghosts.splice(i, 1)
  }

  if (p.lost && p.downed) return
  if (p.lost) {
    // Inconsistent state (e.g. after a teleport or level switch): never keep a
    // standing hero hidden. Bring the model, collision and HP back in sync.
    p.lost = false
    p.downed = false
    p.hp = Math.max(1, p.hp)
    p.inv = Math.max(p.inv, 60)
  }

  // Hardcore: recovery is weaker; revive HP is lower (still fair).
  if (p.rootT > 0) p.rootT--

  if (p.downed) {
    p.moving = false
    p.swing = null
    p.swingFx = null
    p.combo = 0
    p.ghosts.length = 0
    p.downT--
    if (cb.players.some(q => q.__reviving === p)) {
      p.reviveP++
    } else if (p.reviveP > 0) {
      p.reviveP = Math.max(0, p.reviveP - 2)
    }

    if (p.reviveP >= 72) {
      p.downed = false
      p.hp = hcReviveHp()
      p.inv = 100
      p.reviveP = 0
      rise(p.x, p.y, '#54e38e', 18, 60)
      ring(p.x, p.y, '#54e38e', 8, 70, 28, 3)
      floater(p.x, p.y - 36, 'HỒI SINH', '#54e38e', true)
      hooks.sfx.revive()
      hooks.onRevive?.(p)
    } else if (p.downT <= 0) {
      // In co-op a fallen hero stays downed (visible, revivable) while the
      // partner still stands. Only a truly lost run hides the hero.
      const mateAlive = cb.players.some(q => q !== p && !q.downed && !q.lost)
      if (mateAlive) {
        p.downT = 90
      } else {
        p.lost = true
        p.moving = false
        p.swing = null
        p.swingFx = null
        p.ghosts.length = 0
      }
    }
    return
  }

  // Knockback
  if (p.kbT > 0) {
    p.kbT--
    stepPlayer(p, p.kbx, p.kby, hooks)
    p.kbx *= 0.8
    p.kby *= 0.8
  }

  // Movement
  let mx = it.mx || 0
  let my = it.my || 0
  let len = Math.hypot(mx, my)
  if (len > 1) {
    mx /= len
    my /= len
  }

  p.moving = len > 0.15 && p.dashT <= 0

  if (len > 0.15) {
    const al = Math.hypot(mx, my) || 1
    p.aim = { x: mx / al, y: my / al }
    if (Math.abs(mx) > 0.2) p.facing = mx < 0 ? -1 : 1
  }

  // Chain Execution: roots the feet. The hero can still strike, not walk/dash.
  if (p.rootT > 0) {
    mx = 0
    my = 0
    len = 0
    p.dashT = 0
    p.moving = false
    if (p.rootT === 1) {
      floater(p.x, p.y - 34, 'THOÁT XIỀNG', '#c8b3ff')
      ring(p.x, p.y, '#c06bff', 6, 40, 16, 2)
    }
  }

  // Dash: a fast burst that leaves a trail of afterimages behind.
  const dashColor = game.world === 0 ? '#40e0d0' : '#d78aff'
  if (it.dash && p.dashCd <= 0 && p.dashT <= 0 && p.rootT <= 0) {
    const dl = len > 0.15 ? 1 : 0
    p.dashX = dl ? mx / len : p.aim.x
    p.dashY = dl ? my / len : p.aim.y
    p.dashT = 8
    p.dashCd = 44
    p.inv = Math.max(p.inv, 18)
    p.swing = null
    p.swingFx = null
    p.ghosts.length = 0
    ring(p.x, p.y, dashColor, 6, 42, 15, 3)
    ring(p.x, p.y, '#ffffff', 4, 24, 10, 1.5)
    spark(p.x, p.y - 4, dashColor, 10, 2.8, 16)
    hooks.sfx.dash()
  }

  if (p.dashT > 0) {
    p.dashT--
    if (p.dashT === 0) {
      // Dash end: short settling burst so the dodge has a clear finish.
      ring(p.x, p.y, dashColor, 4, 28, 10, 2)
      dust(p.x, p.y + 8)
    }
    const ang = Math.atan2(p.dashY, p.dashX)
    stepPlayer(p, p.dashX * 13.5, p.dashY * 13.5, hooks)
    if (p.ghosts.length > 14) p.ghosts.shift()
    p.ghosts.push({
      x: p.x,
      y: p.y,
      facing: p.facing,
      sprite: p.sprite,
      frame: p.anim,
      color: dashColor,
      life: 22,
      max: 22
    })
    if (p.dashT === 6) smoke(p.x, p.y + 6, 'rgba(10,14,30,0.38)', 2, 18, 6, 0.5)
    trail(p.x, p.y, dashColor, 16, 15)
    trail(p.x, p.y - 2, '#ffffff', 7, 9)
    streak(p.x, p.y - 6 + rand(-10, 10), ang + Math.PI, dashColor, 16 + Math.random() * 8, 13)
    streak(p.x + rand(-6, 6), p.y - 2 + rand(-12, 12), ang + Math.PI, '#ffffff', 10 + Math.random() * 6, 9)
    return
  }

  // Attack
  if (it.attack && p.atkCd <= 0) {
    if (p.weapon === 'blade') startSwing(p, hooks)
    else firePistol(p, hooks)
  }

  if (p.swing) {
    p.swing.delay--
    if (p.swing.delay <= 0) {
      doSwing(p, hooks)
      p.swing = null
    }
  }

  const slow = p.atkT > 0 ? 0.55 : 1
  if (len > 0.15) {
    stepPlayer(p, mx * SPEED * slow, my * SPEED * slow, hooks)
    p.stepT++
    if (p.stepT % 9 === 0) dust(p.x, p.y)
    // Last Stand: unstable afterimages slide off the hero as it moves.
    if (p.lastStand && p.stepT % 5 === 0) {
      p.ghosts.push({
        x: p.x, y: p.y, facing: p.facing, sprite: p.sprite, frame: p.anim,
        color: '#ff5268', life: 14, max: 14
      })
      if (p.ghosts.length > 16) p.ghosts.shift()
    }
  }
}

/* ---------- Enemies ------------------------------------------------------ */

function moveEnemy(e, dx, dy) {
  const hw = e.r - 3
  let moved = false
  if (dx && !blockedAt(e.x + dx, e.y, hw, hw, e.world)) {
    e.x += dx
    moved = true
  }
  if (dy && !blockedAt(e.x, e.y + dy, hw, hw, e.world)) {
    e.y += dy
    moved = true
  }
  return moved
}

function chase(e, tgt, speed) {
  let dx = tgt.x - e.x
  let dy = tgt.y - e.y
  const d = Math.hypot(dx, dy) || 1
  dx /= d
  dy /= d

  if (e.steerT > 0) {
    e.steerT--
    const a = e.steerDir * 1.2
    const nx = dx * Math.cos(a) - dy * Math.sin(a)
    const ny = dx * Math.sin(a) + dy * Math.cos(a)
    dx = nx
    dy = ny
  }

  if (!moveEnemy(e, dx * speed, dy * speed)) {
    e.stuck++
    if (e.stuck > 18) {
      e.steerT = 34
      e.steerDir = Math.random() < 0.5 ? -1 : 1
      e.stuck = 0
    }
  } else {
    e.stuck = 0
  }

  if (Math.abs(dx) > 0.15) e.face = dx < 0 ? -1 : 1
}

function separate(e) {
  for (const o of cb.enemies) {
    if (o === e || o.dead || o.world !== e.world || o.boss || e.boss) continue
    const dx = e.x - o.x
    const dy = e.y - o.y
    const d = Math.hypot(dx, dy)
    const min = (e.r + o.r) * 0.9
    if (d > 0 && d < min) moveEnemy(e, (dx / d) * 0.7, (dy / d) * 0.7)
  }
}

function aiMelee(e, hooks) {
  const cfg = TYPES[e.type]
  const phantom = e.type === 'phantom'
  const hc = isHardcore()
  const speed = (phantom ? 2.0 : 1.55) * hcEnemySpeed()

  if (e.cd > 0) e.cd--

  // Phantoms drift between worlds on their own.
  if (phantom && e.state !== 'wind' && e.state !== 'lunge' && e.state !== 'pshift') {
    e.shiftT--
    if (e.shiftT <= 0) {
      e.state = 'pshift'
      e.t = 0
      e.wind = 30
    }
  }

  switch (e.state) {
    case 'idle': {
      const tgt = nearestPlayer(e, cfg.aggro, true)
      if (tgt) e.state = 'chase'
      break
    }
    case 'chase': {
      const tgt = nearestPlayer(e, cfg.aggro * 1.5, false)
      if (!tgt) {
        e.state = 'idle'
        break
      }
      const d = Math.hypot(tgt.x - e.x, tgt.y - e.y)
      if (hc && d > 66) {
        // Hardcore coordination: pack members flank from alternating sides
        // instead of walking in a straight line into the same lane.
        const idx = cb.enemies.indexOf(e)
        const side = Math.abs(idx + e.x) % 2 < 1 ? 1 : -1
        const a = Math.atan2(tgt.y - e.y, tgt.x - e.x) + side * 0.95
        chase(e, { x: tgt.x + Math.cos(a) * 54, y: tgt.y + Math.sin(a) * 54 }, speed)
      } else {
        chase(e, tgt, speed)
      }
      if (d < 50 && e.cd <= 0) {
        e.state = 'wind'
        e.wind = Math.round((phantom ? 22 : 26) * (hc ? HARDCORE.bossWind : 1))
        e.ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
      }
      break
    }
    case 'wind': {
      e.wind--
      if (e.wind <= 0) {
        e.state = 'lunge'
        e.t = 0
        e.hitSet = new Set()
      }
      break
    }
    case 'lunge': {
      e.t++
      const sp = phantom ? 5.2 : 6.2
      if (!moveEnemy(e, Math.cos(e.ang) * sp, Math.sin(e.ang) * sp)) e.t = 99
      trail(e.x, e.y, phantom ? '#d78aff' : '#ff7a90', 10, 10)

      if (e.world === game.world) {
        for (const p of cb.players) {
          if (p.downed || p.lost || e.hitSet.has(p)) continue
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R + 2) {
            e.hitSet.add(p)
            hurtPlayer(p, phantom ? 10 : 12, Math.cos(e.ang), Math.sin(e.ang), hooks)
          }
        }
      }

      if (e.t >= 12) {
        e.state = 'recover'
        e.t = 0
      }
      break
    }
    case 'recover': {
      e.t++
      if (e.t > Math.round(34 * (hc ? HARDCORE.enemyCd : 1))) {
        e.state = 'chase'
        e.cd = Math.round(40 * (hc ? HARDCORE.enemyCd : 1))
      }
      break
    }
    case 'pshift': {
      e.wind--
      if (e.wind <= 0) {
        const target = 1 - e.world
        if (!blockedAt(e.x, e.y, e.r - 3, e.r - 3, target)) {
          spark(e.x, e.y, '#d78aff', 14, 3, 24)
          ring(e.x, e.y, '#d78aff', 6, 44, 20)
          e.world = target
          spark(e.x, e.y, '#d78aff', 14, 3, 24)
          hooks.sfx.phantom()
        }
        e.shiftT = Math.floor(rand(190, 300))
        e.state = 'idle'
        e.wind = 0
      }
      break
    }
  }

  separate(e)
}

function aiTurret(e, hooks) {
  const tgt = nearestPlayer(e, TYPES.turret.aggro, true)

  if (tgt) {
    const want = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    e.aimA += angleDiff(want, e.aimA) * 0.15
  }

  if (e.cd > 0) e.cd--

  if (e.state === 'wind') {
    e.wind--
    if (tgt) e.aimA = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    if (e.wind <= 0) {
      fireBullet(e, e.aimA, 4.4, 10, '#ff8a5c', 5, 170)
      hooks.sfx.shoot()
      e.state = 'idle'
      e.cd = Math.round(105 * (isHardcore() ? HARDCORE.enemyCd : 1))
    }
    return
  }

  if (tgt && e.cd <= 0) {
    e.state = 'wind'
    e.wind = hcWind(30, 18)
  }
}

function summon(defs, hooks) {
  spawnEnemies(defs)
  hooks.sfx.boss()
}

/** Sentinel form from current HP: 1 = guard, 2 = rage (<=50%), 3 = berserk (<=30%). */
export function sentinelStage(hp, maxHp) {
  if (hp <= maxHp * 0.3) return 3
  if (hp <= maxHp * 0.5) return 2
  return 1
}

function sentinelCdMul(stage) {
  const base = stage >= 3 ? 0.64 : stage >= 2 ? 0.82 : 1
  return base * (isHardcore() ? HARDCORE.bossCd : 1)
}

function setSentinelCd(e, key, base, stage) {
  if (!e.skillCd) e.skillCd = {}
  e.skillCd[key] = Math.round(base * sentinelCdMul(stage))
}

function hitPlayersInCircle(x, y, r, dmg, knock, hooks, world) {
  if (world !== game.world) return 0
  let hits = 0
  for (const p of cb.players) {
    if (p.downed || p.lost) continue
    const dx = p.x - x
    const dy = p.y - y
    const d = Math.hypot(dx, dy)
    if (d < r + R) {
      const n = d || 1
      if (hurtPlayer(p, dmg, (dx / n) * (knock || 1), (dy / n) * (knock || 1), hooks)) hits++
    }
  }
  return hits
}

function hitPlayersOnSegment(x1, y1, x2, y2, half, dmg, hooks, world) {
  if (world !== game.world) return 0
  let hits = 0
  const dx = x2 - x1
  const dy = y2 - y1
  const n = Math.hypot(dx, dy) || 1
  for (const p of cb.players) {
    if (p.downed || p.lost) continue
    if (distanceToSegment(p.x, p.y, x1, y1, x2, y2) > half + R) continue
    if (hurtPlayer(p, dmg, dx / n, dy / n, hooks)) hits++
  }
  return hits
}

export function aiSentinel(e, hooks) {
  if (e.contactCd > 0) e.contactCd--
  if (!e.skillCd) e.skillCd = { breaker: 60, quantum: 50, barrage: 50, overload: 120, swipe: 30 }
  for (const k of Object.keys(e.skillCd)) if (e.skillCd[k] > 0) e.skillCd[k]--
  if (e.skillT > 0) e.skillT--
  if (!Array.isArray(e.qClones)) e.qClones = []
  for (let i = e.qClones.length - 1; i >= 0; i--) {
    const c = e.qClones[i]
    c.t++
    if (c.t >= c.life) e.qClones.splice(i, 1)
  }
  if (e.fx) {
    e.fx.t++
    if (e.fx.t >= e.fx.life) e.fx = null
  }

  const stage = sentinelStage(e.hp, e.maxHp)
  const rage = stage >= 2
  const berserk = stage >= 3
  const hc = isHardcore()
  const fast = (berserk ? 0.62 : rage ? 0.8 : 1) * (hc ? HARDCORE.bossWind : 1)

  if (stage > e.phase) {
    e.phase = stage
    e.state = 'roar'
    e.t = 0
    e.tel = null
    e.wind = 1
    e.invuln = false
    e.skillT = 46
    e.qClones.length = 0
    e.fx = null
    e.skillCd.quantum = 28
    e.skillCd.breaker = 46
    e.skillCd.barrage = 38
    e.skillCd.overload = 68
    e.skillCd.swipe = 18
    if (berserk) {
      // Below 30% HP the Sentinel goes berserk and changes form: the armor
      // splits open, extra blades unfold and every attack speeds up.
      shake(14)
      flash('#ff3c3c', 0.45)
      ring(e.x, e.y, '#ff3c3c', 10, 170, 34, 4)
      ring(e.x, e.y, '#ffe66d', 6, 110, 26, 3)
      spark(e.x, e.y, '#ff6a4a', 40, 6, 36, 3)
      ember(e.x, e.y, '#ff5c3c', 16, 40, 1.6)
      smoke(e.x, e.y + 8, 'rgba(60,10,10,0.42)', 6, 34, 14, 1.2)
      shards(e.x, e.y, METAL.sentinel, 16, 4.2, 46, e.y + 30)
      hooks.toast?.('SENTINEL-9 // PHÁT ĐIÊN — BIẾN HÌNH')
      hooks.onBossPhase?.(e, 3)
      summon(
        [
          { id: e.id + '_b1', type: 'shard', x: e.x - 110, y: e.y - 40, world: e.world },
          { id: e.id + '_b2', type: 'shard', x: e.x + 110, y: e.y + 40, world: e.world },
          { id: e.id + '_b3', type: 'shard', x: e.x, y: e.y - 120, world: e.world }
        ],
        hooks
      )
    } else {
      shake(10)
      flash('#ff8a5c', 0.35)
      ring(e.x, e.y, '#ff8a5c', 10, 150, 32, 4)
      ring(e.x, e.y, '#ffe66d', 6, 96, 24, 3)
      spark(e.x, e.y, '#ffb36b', 26, 4.6, 30, 3)
      ember(e.x, e.y, '#ff8a5c', 10, 34, 1.2)
      hooks.toast?.('SENTINEL-9 // GIAO THỨC DIỆT TRỪ')
      hooks.onBossPhase?.(e, 2)
      summon(
        [
          { id: e.id + '_s1', type: 'shard', x: e.x - 90, y: e.y - 70, world: e.world },
          { id: e.id + '_s2', type: 'shard', x: e.x + 90, y: e.y + 70, world: e.world }
        ],
        hooks
      )
    }
  }

  const tgt = nearestPlayer(e)
  if (!tgt) {
    e.wind = 0
    e.tel = null
    return
  }

  e.t++
  e.face = tgt.x < e.x ? -1 : 1
  if (!e.steerDir) e.steerDir = 1

  const busy =
    e.state === 'breaker' ||
    e.state === 'qdash' ||
    e.state === 'overload' ||
    e.state === 'barrage' ||
    e.state === 'swipeWind' ||
    e.state === 'roar'

  if (!busy && e.contactCd <= 0) {
    // body contact
    for (const p of cb.players) {
      if (p.downed || p.lost) continue
      if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R) {
        const n = Math.hypot(p.x - e.x, p.y - e.y) || 1
        if (hurtPlayer(p, berserk ? 16 : rage ? 14 : 12, (p.x - e.x) / n, (p.y - e.y) / n, hooks)) {
          e.contactCd = berserk ? 30 : rage ? 36 : 44
        }
      }
    }
  }

  const dxT = tgt.x - e.x
  const dyT = tgt.y - e.y
  const distT = Math.hypot(dxT, dyT)
  const angT = Math.atan2(dyT, dxT)

  switch (e.state) {
    case 'idle':
      e.state = 'chase'
      e.t = 0
      break

    case 'roar':
      if (e.t > 60) {
        e.wind = 0
        e.state = 'chase'
        e.t = 0
        e.skillT = 12
      }
      break

    case 'chase': {
      const sp = berserk ? 1.95 : rage ? 1.55 : 1.2
      if (distT > 130 && distT < 270 && e.skillT > 8) {
        // Circle the target while skills cool down: the Sentinel reads as an
        // agile hunter instead of a straight-line chase bot.
        const a = angT + (Math.PI / 2) * (e.steerDir || 1)
        if (!moveEnemy(e, Math.cos(a) * sp * 0.82, Math.sin(a) * sp * 0.82)) e.steerDir = -(e.steerDir || 1)
        e.face = dxT < 0 ? -1 : 1
      } else {
        chase(e, tgt, distT < 95 ? sp * 0.55 : sp)
      }

      if (e.skillT <= 0) {
        const cd = e.skillCd
        let pick = null
        if (distT < 105) {
          if (cd.swipe <= 0) pick = 'swipe'
          else if (cd.overload <= 0) pick = 'overload'
          else if (cd.breaker <= 0) pick = 'breaker'
          else if (cd.barrage <= 0) pick = 'barrage'
        } else if (distT < 250) {
          if (cd.breaker <= 0) pick = 'breaker'
          else if (cd.barrage <= 0) pick = 'barrage'
          else if (cd.quantum <= 0 && distT > 130) pick = 'quantum'
          else if (cd.swipe <= 0 && distT < 145) pick = 'swipe'
          else if (cd.overload <= 0 && distT < 150) pick = 'overload'
        } else {
          if (cd.quantum <= 0) pick = 'quantum'
          else if (cd.barrage <= 0) pick = 'barrage'
          else if (cd.breaker <= 0) pick = 'breaker'
        }
        if (!pick) {
          e.skillT = 8
          break
        }
        e.t = 0
        e.tel = null
        e.wind = 0
        e.ang = angT
        if (pick === 'swipe') {
          e.state = 'swipeWind'
          const fx0 = e.x + Math.cos(e.ang) * 48
          const fy0 = e.y + Math.sin(e.ang) * 48
          const wind = Math.max(14, Math.round(24 * fast))
          e.tel = { kind: 'circle', x: fx0, y: fy0, r: 54, t: wind, max: wind }
          e.wind = 1
          setSentinelCd(e, 'swipe', 96, stage)
        } else if (pick === 'breaker') {
          e.state = 'breaker'
          const wind = Math.max(24, Math.round(44 * fast))
          e.tel = { kind: 'breaker', ang: e.ang, len: 300, w: 36, t: wind, max: wind }
          e.wind = 1
          setSentinelCd(e, 'breaker', 170, stage)
          hooks.sfx.charge?.()
        } else if (pick === 'barrage') {
          e.state = 'barrage'
          e.barrageWaves = [18, 34, 50].map(v => Math.max(10, Math.round(v * fast)))
          e.barrageDone = 0
          e.wind = 1
          setSentinelCd(e, 'barrage', 190, stage)
        } else if (pick === 'overload') {
          e.state = 'overload'
          const wind = Math.max(34, Math.round(62 * fast))
          e.tel = { kind: 'overload', x: e.x, y: e.y, r: 170, t: wind, max: wind }
          e.wind = 1
          setSentinelCd(e, 'overload', 250, stage)
          hooks.sfx.charge?.()
        } else {
          e.state = 'qwind'
          e.ang = angT
          const wind = Math.max(14, Math.round(26 * fast))
          e.tel = { kind: 'line', ang: e.ang, len: 380, w: 34, t: wind, max: wind }
          e.qWind = wind
          e.wind = 1
          setSentinelCd(e, 'quantum', 145, stage)
        }
        e.skillT = 10
      }
      break
    }

    case 'swipeWind': {
      e.wind = 1
      if (e.tel) e.tel.t = Math.max(1, e.tel.max - e.t)
      if (e.t >= (e.tel ? e.tel.max : 20)) {
        const tx = e.tel ? e.tel.x : e.x + Math.cos(e.ang) * 48
        const ty = e.tel ? e.tel.y : e.y + Math.sin(e.ang) * 48
        e.tel = null
        e.wind = 0
        const dmg = berserk ? 20 : rage ? 18 : 16
        hitPlayersInCircle(tx, ty, 58, dmg, 1.2, hooks, e.world)
        cb.slashes.push({
          x: e.x + Math.cos(e.ang) * 16,
          y: e.y - 6 + Math.sin(e.ang) * 16,
          ang: e.ang,
          span: 2.1,
          r: 68,
          t: 0,
          life: 14,
          color: berserk ? '#ff6a4a' : '#ffb36b',
          kind: 'light',
          dir: e.cycle % 2 ? -1 : 1,
          seed: rand(0, 10)
        })
        e.fx = { kind: 'swipe', ang: e.ang, t: 0, life: 14 }
        shake(6)
        stopHit(3)
        spark(tx, ty, '#ffd166', 14, 4, 20, 2.6)
        ring(tx, ty, '#ffb36b', 6, 54, 16, 2.5)
        hooks.sfx.swipe?.()
        e.state = 'recover'
        e.t = 0
        e.cycle++
      }
      break
    }

    case 'breaker': {
      e.wind = 1
      const wind = e.tel ? e.tel.max : 40
      if (e.t < Math.round(wind * 0.62) && e.tel) {
        e.ang = angT
        e.tel.ang = e.ang
      }
      if (e.tel) e.tel.t = Math.max(1, wind - e.t)
      if (e.t >= wind) {
        e.tel = null
        e.wind = 0
        const len = 300
        const dmg = berserk ? 32 : rage ? 28 : 24
        const ex = e.x + Math.cos(e.ang) * len
        const ey = e.y + Math.sin(e.ang) * len
        hitPlayersOnSegment(e.x, e.y, ex, ey, 36, dmg, hooks, e.world)
        e.fx = { kind: 'breaker', ang: e.ang, t: 0, life: 20, len }
        for (let i = 1; i <= 9; i++) {
          const u = i / 9
          const px = e.x + (ex - e.x) * u
          const py = e.y + (ey - e.y) * u
          spark(px, py, i % 2 ? '#ffe66d' : '#ff8a5c', 4, 3.4, 18, 2.4)
          if (i % 3 === 0) streak(px, py, e.ang + Math.PI, '#ffffff', 26, 10)
        }
        const mx = e.x + Math.cos(e.ang) * 130
        const my = e.y + Math.sin(e.ang) * 130
        ring(mx, my, '#ffb36b', 10, 110, 20, 4)
        ring(mx, my, '#ffe66d', 6, 70, 15, 2.5)
        ember(mx, my, '#ff8a3c', 14, 34, 1.3)
        smoke(mx, my, 'rgba(60,24,10,0.3)', 4, 30, 10, 1)
        shake(10)
        stopHit(6)
        flash('#ffd166', 0.2)
        hooks.sfx.breaker?.()
        e.state = 'recover'
        e.t = 0
        e.cycle++
      }
      break
    }

    case 'barrage': {
      e.wind = 1
      const waves = e.barrageWaves || [18, 34, 50]
      if (e.barrageDone < waves.length && e.t >= waves[e.barrageDone]) {
        const n = berserk ? 9 : rage ? 7 : 5
        const bd = berserk ? 12 : rage ? 11 : 10
        const base = Math.atan2(tgt.y - e.y, tgt.x - e.x)
        const spread = berserk ? 0.17 : 0.2
        for (let i = 0; i < n; i++) {
          fireBullet(e, base + (i - (n - 1) / 2) * spread, berserk ? 5.4 : 4.9, bd, '#ffb36b', 5, 150)
        }
        if (e.barrageDone === 0) hooks.sfx.barrage?.()
        shake(2.5)
        spark(e.x + Math.cos(base) * (e.r + 8), e.y + Math.sin(base) * (e.r + 8), '#ffd166', 8, 3, 12)
        e.barrageDone++
      }
      if (e.t > (waves[waves.length - 1] || 50) + Math.round(18 * fast)) {
        e.wind = 0
        e.state = 'chase'
        e.t = 0
        e.skillT = 12
        e.cycle++
      }
      break
    }

    case 'overload': {
      e.wind = 1
      if (e.tel) e.tel.t = Math.max(1, e.tel.max - e.t)
      // The Sentinel anchors in place while its core opens.
      if (e.t >= (e.tel ? e.tel.max : 54)) {
        const ox = e.tel ? e.tel.x : e.x
        const oy = e.tel ? e.tel.y : e.y
        const r = 170
        e.tel = null
        e.wind = 0
        const dmg = berserk ? 38 : rage ? 34 : 30
        hitPlayersInCircle(ox, oy, r, dmg, 1.8, hooks, e.world)
        ringBurst({ x: ox, y: oy, r: 6, world: e.world }, berserk ? 22 : rage ? 18 : 14, 3.3, berserk ? 14 : 12, 0.2, '#ffb36b')
        ringBurst({ x: ox, y: oy, r: 6, world: e.world }, berserk ? 11 : rage ? 9 : 7, 4.4, berserk ? 14 : 12, 0.42, '#ffe66d')
        ring(ox, oy, '#ffb36b', 16, r + 34, 26, 5)
        ring(ox, oy, '#ffe66d', 8, r, 20, 4)
        ring(ox, oy, '#ffffff', 6, 90, 14, 2)
        spark(ox, oy, '#ffe66d', 40, 6.2, 32, 3)
        spark(ox, oy, '#ff6a4a', 26, 5, 28, 2.8)
        ember(ox, oy, '#ff8a3c', 18, 40, 1.5)
        shards(ox, oy, METAL.sentinel, 12, 4.4, 40, oy + 26)
        smoke(ox, oy, 'rgba(40,16,8,0.35)', 6, 34, 16, 1.4)
        e.fx = { kind: 'overload', x: ox, y: oy, r, t: 0, life: 26 }
        shake(15)
        stopHit(8)
        flash('#ffe66d', 0.45)
        hooks.sfx.overload?.()
        // The core needs to re-seal: a clear punish window.
        e.state = 'stun'
        e.t = 0
        e.cycle++
      }
      break
    }

    case 'qwind': {
      e.wind = 1
      const wind = e.qWind || 24
      if (e.t < Math.round(wind * 0.55)) {
        e.ang = angT
        if (e.tel) e.tel.ang = e.ang
      }
      if (e.tel) e.tel.t = Math.max(1, wind - e.t)
      if (e.t >= wind) {
        e.tel = null
        e.state = 'qdash'
        e.t = 0
        e.dashHit = new Set()
        hooks.sfx.quantum?.()
        spark(e.x, e.y, '#7fe7ff', 16, 4.4, 20, 2.6)
        ring(e.x, e.y, '#7fe7ff', 8, 60, 16, 3)
        smoke(e.x, e.y + 6, 'rgba(12,24,40,0.4)', 3, 22, 10, 0.9)
      }
      break
    }

    case 'qdash': {
      e.wind = 1
      const sp = berserk ? 17 : rage ? 15 : 13
      const stepX = Math.cos(e.ang) * sp
      const stepY = Math.sin(e.ang) * sp
      const beforeX = e.x
      const beforeY = e.y
      const moved = moveEnemy(e, stepX, stepY)
      // A tiny sideways slide must not hide a full wall stop: measure progress
      // along the dash line so hitting geometry always staggers the Sentinel.
      const progress = (e.x - beforeX) * Math.cos(e.ang) + (e.y - beforeY) * Math.sin(e.ang)
      const slammed = !moved || progress < sp * 0.35
      if (e.t % 2 === 0) {
        e.qClones.push({ x: e.x, y: e.y, t: 0, life: 14, facing: e.face })
        if (e.qClones.length > 16) e.qClones.shift()
      }
      trail(e.x, e.y, '#7fe7ff', 24, 13)
      trail(e.x, e.y - 4, '#ffb36b', 10, 9)
      if (e.t % 3 === 0) streak(e.x + rand(-10, 10), e.y - 4 + rand(-14, 14), e.ang + Math.PI, '#ffffff', 18, 9)
      if (e.world === game.world) {
        for (const p of cb.players) {
          if (p.downed || p.lost || e.dashHit.has(p)) continue
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R + 5) {
            e.dashHit.add(p)
            hurtPlayer(p, berserk ? 24 : rage ? 20 : 18, Math.cos(e.ang), Math.sin(e.ang), hooks)
          }
        }
      }
      if (slammed) {
        e.state = 'stun'
        e.t = 0
        e.wind = 0
        shake(10)
        flash('#ffb36b', 0.22)
        spark(e.x, e.y, '#ffe66d', 24, 5, 30, 3)
        ring(e.x, e.y, '#ffe66d', 10, 86, 26, 3)
        shards(e.x + Math.cos(e.ang) * 18, e.y + Math.sin(e.ang) * 18, METAL.sentinel, 10, 4, 36, e.y + 24)
        hooks.sfx.slam?.()
        floater(e.x, e.y - 52, 'LỘ SƠ HỞ!', '#ffe66d', true)
      } else if (e.t >= 64) {
        e.state = 'chase'
        e.t = 0
        e.wind = 0
        e.skillT = 8
        e.cycle++
      }
      break
    }

    case 'stun':
      e.wind = 0
      e.tel = null
      if (e.t > (berserk ? 50 : 72)) {
        e.state = 'chase'
        e.t = 0
        e.skillT = 10
      }
      break

    case 'recover':
      e.wind = 0
      if (e.t > Math.max(12, Math.round(24 * fast))) {
        e.state = 'chase'
        e.t = 0
        e.skillT = 10
      }
      break

    default:
      e.state = 'chase'
      e.t = 0
  }
}

/** Warden stage from current HP: 1 = guard (>66%), 2 = hunter (<=66%),
 *  3 = final order (<=33%), 4 = berserk / form change (<=30%). */
export function wardenStage(hp, maxHp) {
  if (hp <= maxHp * 0.3) return 4
  if (hp <= maxHp * 0.33) return 3
  if (hp <= maxHp * 0.66) return 2
  return 1
}

// Cap the number of live helpers so summon-heavy phases stay smooth.
const MAX_WARDEN_ADDS = 8

/** Summon shadow helpers in a ring around the Warden (mixed types allowed). */
function summonAround(e, hooks, count, opts = {}) {
  const base = e.summonN || 0
  const list = []
  const pool = Array.isArray(opts.types) && opts.types.length ? opts.types : ['phantom', 'shard']
  const alive = cb.enemies.filter(o => !o.dead && o.id && o.id.startsWith(e.id + '_add')).length
  const room = Math.max(0, MAX_WARDEN_ADDS - alive)
  const want = Math.min(count, room)
  for (let i = 0; i < want; i++) {
    const a = ((base + i) / Math.max(1, want)) * TAU + rand(-0.25, 0.25)
    let sx = e.x + Math.cos(a) * 96
    let sy = e.y + Math.sin(a) * 84
    if (blockedAt(sx, sy, 12, 12, e.world)) {
      sx = e.x + Math.cos(a) * 62
      sy = e.y + Math.sin(a) * 56
    }
    if (blockedAt(sx, sy, 12, 12, e.world)) continue
    list.push({ id: e.id + '_add' + (base + i), type: pool[i % pool.length], x: sx, y: sy, world: e.world })
  }
  e.summonN = base + count
  if (list.length) {
    summon(list, hooks)
    ring(e.x, e.y, '#c06bff', 8, 110, 26, 3)
    ring(e.x, e.y, '#3c1a5c', 12, 152, 34, 4)
    spark(e.x, e.y, '#c06bff', 26, 4.6, 30, 2.6)
    ember(e.x, e.y - 6, '#7a3cff', 12, 34, 1.2)
    smoke(e.x, e.y + 6, 'rgba(18,4,32,0.5)', 4, 28, 14, 1.2)
  }
  return list.length
}

// Skill order per phase. Earlier positions stay stable (existing behaviour
// and tests rely on them); new dark arts are appended at the end.
const WARDEN_SEQ = {
  1: ['volley', 'hand', 'slam', 'strike', ...WARDEN_EXTRA_SEQ[1]],
  2: ['hand', 'volley', 'umbra', 'slam', 'void', 'strike', 'lance', 'rain', ...WARDEN_EXTRA_SEQ[2]],
  3: ['slam', 'umbra', 'void', 'hand', 'strike', 'volley', 'shift', 'rings', 'lance', 'rain', 'lance', ...WARDEN_EXTRA_SEQ[3]],
  4: ['void', 'hand', 'strike', 'slam', 'umbra', 'hand', 'rings', 'volley', 'void', 'shift', 'lance', 'rain', 'lance', 'strike', 'rain', 'umbra', ...WARDEN_EXTRA_SEQ[4]]
}

const WARDEN_STATES = new Set([
  'idle', 'hover', 'phaseup', 'volley', 'slam', 'recover', 'rings', 'umbra',
  'hand', 'void', 'strike', 'shift', 'lance', 'rain', 'voidslash', 'phantomrush',
  'chain', 'prisonCharge', 'prisonCollapse'
])

/** Put the Warden back into a clean, hittable hover state (AI watchdog). */
function resetWardenHover(e, hooks) {
  if (e.prisonActive || e.state === 'prisonCharge' || e.state === 'prisonCollapse') {
    e.prisonActive = false
    e.prison = null
    hooks?.onPrisonEnd?.(e)
  }
  e.state = 'hover'
  e.t = 0
  e.wind = 0
  e.tel = null
  e.tels = []
  e.hand = null
  e.strike = null
  e.invuln = false
  e.chain = 0
  e.rush = null
  e.vSlash = null
}

/** Set up telegraphs / hazards for the skill the Warden just chose. */
function startWardenSkill(e, tgt, hooks, fast, berserk) {
  e.tel = null
  e.tels = []
  if (!tgt) return
  const hc = isHardcore()
  const prison = !!e.prisonActive ? 1 : 0

  if (e.state === 'slam') {
    const delay = Math.round(56 * fast)
    e.tel = { kind: 'circle', x: tgt.x, y: tgt.y, r: prison ? 112 : 96, t: delay, max: delay }
  } else if (e.state === 'umbra') {
    // Shadow pools bloom under the targets before erupting.
    const n = (berserk ? 3 : e.phase === 3 ? 2 : 1) + prison
    const delay = Math.max(34, Math.round(58 * fast))
    const spots = [{ x: tgt.x, y: tgt.y }]
    if (n >= 2) spots.push({ x: e.x, y: e.y })
    if (n >= 3) {
      const mate = cb.players.find(p => p !== tgt && !p.downed && !p.lost)
      spots.push(mate ? { x: mate.x, y: mate.y } : { x: e.x, y: e.y })
    }
    spots.forEach((s, i) => {
      const wait = delay + i * 12
      e.tels.push({ kind: 'umbra', x: s.x, y: s.y, r: 86, t: wait, max: wait, done: false })
    })
    e.umbraBurst = false
    e.umbraEnd = delay + 54
    hooks.sfx.charge?.()
  } else if (e.state === 'hand') {
    // Shadow Hand: a giant claw rises out of the floor under the target.
    const hx = Math.max(80, Math.min(820, tgt.x))
    const hy = Math.max(90, Math.min(500, tgt.y))
    const hang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    const wind = Math.max(36, Math.round(64 * fast))
    e.hand = { x: hx, y: hy, ang: hang, t: 0, wind, r: 80, strike: 0, hit: false }
    e.tel = { kind: 'hand', x: hx, y: hy, ang: hang, r: 80, t: wind, max: wind }
    hooks.sfx.hand?.()
  } else if (e.state === 'void') {
    // Dark Void: a collapsible gravity well with a clear area of effect.
    const tier = e.phase >= 4 ? 4 : e.phase
    const vx = Math.max(110, Math.min(790, tgt.x))
    const vy = Math.max(100, Math.min(490, tgt.y))
    const z = {
      kind: 'void',
      x: vx,
      y: vy,
      r: tier >= 4 ? 108 : tier >= 3 ? 100 : 96,
      t: 0,
      form: 30,
      collapse: 30,
      life: tier >= 4 ? 150 : 165,
      tick: 16,
      every: 24,
      tickDmg: tier >= 4 ? 10 : tier >= 3 ? 8 : tier >= 2 ? 7 : 6,
      pull: tier >= 4 ? 0.7 : tier >= 3 ? 0.6 : 0.55,
      burst: tier >= 4 ? 20 : tier >= 3 ? 16 : tier >= 2 ? 14 : 12
    }
    e.zones.push(z)
    e.voidEnd = z.life
    hooks.sfx.void?.()
    shake(4)
  } else if (e.state === 'strike') {
    // Shadow Strike: vanish and reappear behind the target for a dark cut.
    const ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    let tx = tgt.x - Math.cos(ang) * 76
    let ty = tgt.y - Math.sin(ang) * 76
    tx = Math.max(60, Math.min(840, tx))
    ty = Math.max(60, Math.min(500, ty))
    if (blockedAt(tx, ty, e.r - 3, e.r - 3, e.world)) {
      const side = ang + Math.PI / 2
      const altX = Math.max(60, Math.min(840, tgt.x + Math.cos(side) * 74))
      const altY = Math.max(60, Math.min(500, tgt.y + Math.sin(side) * 74))
      if (!blockedAt(altX, altY, e.r - 3, e.r - 3, e.world)) {
        tx = altX
        ty = altY
      } else {
        tx = e.x
        ty = e.y
      }
    }
    const wind = Math.max(24, Math.round(44 * fast))
    e.strike = { ang, tx: tgt.x, ty: tgt.y, x: tx, y: ty, fromX: e.x, fromY: e.y, t: 0, wind, ported: false, done: false }
    e.tel = { kind: 'strike', x: tx, y: ty, ang, r: 84, t: wind, max: wind }
    hooks.sfx.charge?.()
  } else if (e.state === 'lance') {
    // Hắc Mang — Dark Lance: telegraphed lanes of violet-black energy.
    const n = (berserk ? 3 : e.phase >= 3 ? 2 : 1) + prison
    const base = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    const spread = 0.42
    const delay = Math.max(26, Math.round(40 * fast))
    const gap = berserk ? 10 : 13
    e.lanceTels = []
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread
      const wait = delay + i * gap
      const lane = { kind: 'lance', x: e.x, y: e.y, ang: base + off, len: berserk ? 360 : 320, w: 34, t: wait, max: wait, done: false }
      e.tels.push(lane)
    }
    e.lanceEnd = delay + (n - 1) * gap + 24
    hooks.sfx.charge?.()
  } else if (e.state === 'rain') {
    // Mưa Hắc Ám — Dark Rain: shadow bolts fall around every target.
    const n = (berserk ? 8 : e.phase >= 3 ? 5 : 3) + prison * (hc ? 4 : 2)
    const delay = Math.max(30, Math.round(48 * fast))
    const gap = berserk ? 7 : 10
    const targets = [{ x: tgt.x, y: tgt.y }]
    for (let i = 1; i < n; i++) {
      const a = rand(0, TAU)
      const rr = 34 + rand(0, 1) * 86
      targets.push({
        x: Math.max(54, Math.min(846, tgt.x + Math.cos(a) * rr)),
        y: Math.max(64, Math.min(516, tgt.y + Math.sin(a) * rr))
      })
    }
    targets.forEach((s, i) => {
      const wait = delay + i * gap
      e.tels.push({ kind: 'rain', x: s.x, y: s.y, r: 46, t: wait, max: wait, done: false })
    })
    e.rainEnd = delay + targets.length * gap + 22
    hooks.sfx.charge?.()
  } else if (e.state === 'voidslash') {
    // VOID SLASH — a fast void-energy cut. The lane is marked first, then
    // the crescent lands with a lingering streak and spatial distortion.
    const V = JAILER.voidSlash
    const base = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    const n = voidSlashCount(e.phase || 1, hc, berserk) + (prison && !berserk ? 1 : 0)
    const wind = hcWind(Math.max(20, Math.round(V.wind * fast)), 18)
    e.tels = []
    const fan = n > 1 ? 0.4 : 0
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i - (n - 1) / 2) * fan
      const wait = wind + i * V.gap
      e.tels.push({ kind: 'voidslash', x: e.x, y: e.y, ang: base + off, len: V.len, span: V.span, w: V.half * 2, t: wait, max: wait, done: false })
    }
    e.vSlashEnd = wind + (n - 1) * V.gap + V.recover + 8
    e.vSlash = { base, n, wind }
    hooks.sfx.charge?.()
  } else if (e.state === 'phantomrush') {
    // PHANTOM RUSH — the Warden blinks forward in homing dashes, then slams
    // a small shockwave where it stops. Every dash can re-aim at the target.
    const P = JAILER.phantomRush
    const ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
    const wind = hcWind(Math.max(16, Math.round(P.wind * fast)), 14)
    e.rush = {
      t: 0, ang, wind, dashT: 0, gap: 0, dash: 0,
      dashes: rushDashCount(hc), hits: new Set(), ended: false
    }
    e.tels = [{ kind: 'rush', x: e.x, y: e.y, ang, len: 150, w: 42, t: wind, max: wind, done: false }]
    hooks.sfx.charge?.()
  } else if (e.state === 'chain') {
    // CHAIN EXECUTION — energy chains erupt from marked ground circles.
    // A hit roots the hero's feet for a short, readable window.
    const C = JAILER.chain
    const n = chainTargetCount(e.phase || 1, hc, berserk)
    const wind = hcWind(Math.max(30, Math.round(C.wind * fast)), 28)
    const gap = hc ? 6 : C.gap
    const live = cb.players.filter(p => !p.downed && !p.lost)
    const spots = []
    for (let i = 0; i < n; i++) {
      const p = live.length ? live[i % live.length] : tgt
      const ringOut = i >= live.length ? 36 + ((i * 47) % 64) : 0
      const a = i * 2.399 + (e.cycle || 0) * 0.7
      spots.push({
        x: Math.max(54, Math.min(846, p.x + Math.cos(a) * ringOut)),
        y: Math.max(64, Math.min(516, p.y + Math.sin(a) * ringOut))
      })
    }
    spots.forEach((s, i) => {
      const wait = wind + i * gap
      e.tels.push({ kind: 'chain', x: s.x, y: s.y, r: C.r, t: wait, max: wait, done: false })
    })
    e.chainEnd = wind + spots.length * gap + 46
    hooks.sfx.charge?.()
  }
}

/** Advance one Dark Void zone: form, pull + drain ticks, then collapse. */
function stepVoidZone(e, z, hooks) {
  z.t++
  const activeStart = z.form || 30
  const collapseStart = z.life - (z.collapse || 30)
  if (z.t > activeStart && z.t < collapseStart && e.world === game.world) {
    const every = z.every || 24
    for (const p of cb.players) {
      if (p.downed || p.lost) continue
      const dx = z.x - p.x
      const dy = z.y - p.y
      const d = Math.hypot(dx, dy)
      if (d > 20 && d < z.r * 1.75) {
        // Gravity well: gentle pull that a walking hero can escape.
        stepPlayer(p, (dx / d) * (z.pull || 0.55), (dy / d) * (z.pull || 0.55), hooks)
      }
    }
    z.tick = (z.tick || 0) + 1
    if (z.tick >= every) {
      z.tick = 0
      for (const p of cb.players) {
        if (p.downed || p.lost || p.inv > 0) continue
        const dx = p.x - z.x
        const dy = p.y - z.y
        const d = Math.hypot(dx, dy)
        if (d < z.r * 0.94) {
          hurtPlayer(p, z.tickDmg || 7, (dx / (d || 1)) * 0.3, (dy / (d || 1)) * 0.3, hooks)
          spark(p.x, p.y, '#b06bff', 8, 3, 18)
        }
      }
    }
  }
  return z.t >= z.life
}

export function aiWarden(e, hooks) {
  if (!Array.isArray(e.tels)) e.tels = []
  if (!Array.isArray(e.zones)) e.zones = []
  if (!Array.isArray(e.clones)) e.clones = []
  if (!Array.isArray(e.lanceFx)) e.lanceFx = []
  if (!Array.isArray(e.chainFx)) e.chainFx = []
  if (!Array.isArray(e.voidFx)) e.voidFx = []
  if (!e.flags || typeof e.flags !== 'object') e.flags = {}
  if (typeof e.formScale !== 'number' || !(e.formScale > 0)) e.formScale = 1
  if (typeof e.armor !== 'number') e.armor = 0
  if (typeof e.armorMax !== 'number') e.armorMax = 0
  if (typeof e.summonT !== 'number') e.summonT = 0
  if (typeof e.chain !== 'number') e.chain = 0
  if (typeof e.prisonCd !== 'number') e.prisonCd = JAILER.prison.firstDelay
  if (typeof e.prisonUses !== 'number') e.prisonUses = 0

  // Jailer Execution: the cinematic owns the boss now. No AI, no attacks.
  if (e.jailerExecution !== undefined) {
    e.wind = 0
    e.invuln = true
    e.tel = null
    e.tels = []
    return
  }

  const hc = isHardcore()

  // Watchdog: never let the boss freeze in a stale state or stay invulnerable.
  const holdInvuln =
    e.state === 'phaseup' || e.state === 'shift' || e.state === 'prisonCharge' || e.state === 'prisonCollapse'
  if (!holdInvuln && e.invuln && e.state !== 'prisonCharge') e.invuln = false
  if (!WARDEN_STATES.has(e.state)) resetWardenHover(e, hooks)
  else if (e.state !== 'idle' && e.state !== 'hover' && e.state !== 'phaseup' && e.t > 520) resetWardenHover(e, hooks)
  else if (e.state === 'phaseup' && e.t > 260) resetWardenHover(e, hooks)
  else if (e.state === 'prisonCharge' && e.t > prisonChargeFrames(hc) + 40) resetWardenHover(e, hooks)
  else if (e.state === 'prisonCollapse' && e.t > JAILER.prison.collapse + 40) resetWardenHover(e, hooks)

  // Dimensional Prison timers + live barrier upkeep.
  if (e.prisonCd > 0) e.prisonCd--
  for (let i = e.chainFx.length - 1; i >= 0; i--) {
    const c = e.chainFx[i]
    c.t++
    if (c.t >= c.life) e.chainFx.splice(i, 1)
  }
  for (let i = e.voidFx.length - 1; i >= 0; i--) {
    const v = e.voidFx[i]
    v.t++
    if (v.t >= v.life) e.voidFx.splice(i, 1)
  }
  if (e.prisonActive && e.prison && e.state !== 'prisonCharge' && e.state !== 'prisonCollapse') {
    const pr = e.prison
    pr.t++
    if (e.world === game.world) {
      // Danger rifts open on the ground inside the barrier; each one is marked
      // before it erupts so a moving hero can always dodge it.
      pr.riftT = (pr.riftT || 0) - 1
      if (pr.riftT <= 0) {
        const live = cb.players.filter(p => !p.downed && !p.lost)
        const pool = live.length ? live : []
        if (pool.length) {
          const p = pool[(pr.rifts.length || 0) % pool.length]
          const a = rand(0, TAU)
          const d = 26 + rand(0, 1) * 44
          const x = Math.max(70, Math.min(830, p.x + Math.cos(a) * d))
          const y = Math.max(80, Math.min(500, p.y + Math.sin(a) * d))
          const wait = hcWind(JAILER.prison.riftWind, 34)
          pr.rifts.push({ x, y, r: JAILER.prison.riftR, t: wait, max: wait, done: false })
          if (pr.rifts.length > 4) pr.rifts.shift()
        }
        pr.riftT = hc ? 78 : 104
      }
      for (const z of pr.rifts) {
        if (z.done) continue
        z.t--
        if (z.t <= 0) {
          z.done = true
          shake(7)
          ring(z.x, z.y, '#c06bff', 8, z.r + 26, 24, 4)
          ring(z.x, z.y, '#ff4060', 5, z.r, 18, 2.4)
          spark(z.x, z.y, '#c06bff', 22, 4.4, 26, 2.6)
          ember(z.x, z.y - 6, '#7a3cff', 10, 30, 1.2)
          if (e.world === game.world) {
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const dx = p.x - z.x
              const dy = p.y - z.y
              const d = Math.hypot(dx, dy)
              if (d < z.r + R * 0.6) hurtPlayer(p, JAILER.prison.riftDmg, (dx / (d || 1)) * 0.8, (dy / (d || 1)) * 0.8, hooks)
            }
          }
          hooks.sfx.slam?.()
        }
      }
    }
    if (pr.t >= pr.life - pr.collapse) {
      // The barrier cracks: the Warden drops its attack loop to watch it fall.
      e.state = 'prisonCollapse'
      e.t = 0
      e.wind = 1
      e.invuln = true
      e.tel = null
      e.tels = []
      e.hand = null
      e.strike = null
      e.rush = null
      e.vSlash = null
      e.zones = []
      hooks.sfx.prisonBreak?.()
      shake(12)
      hooks.onPrisonCollapse?.(e)
    }
  }

  // Hardcore final enrage: one-way flag under 15% HP.
  if (hc && !e.enrage && e.hp > 0 && e.hp <= e.maxHp * HARDCORE.enrageAt) {
    e.enrage = true
    e.prisonCd = Math.min(e.prisonCd, 30)
    shake(14)
    flash('#ff4060', 0.35)
    ring(e.x, e.y, '#ff4060', 10, 170, 34, 5)
    spark(e.x, e.y, '#ff4060', 30, 5.6, 30, 3)
    hooks.sfx.transform?.()
    hooks.toast?.('QUẢN NGỤC // CUỒNG NỘ — GIAI ĐOẠN CUỐI')
  }

  // Age lingering dark-lance beams.
  for (let i = e.lanceFx.length - 1; i >= 0; i--) {
    const l = e.lanceFx[i]
    l.t++
    if (l.t >= l.life) e.lanceFx.splice(i, 1)
  }

  if (e.world !== game.world) {
    e.drag++
    if (e.drag > 190 && e.drag % 30 === 0 && e.state !== 'shift') hooks.requestShift?.()
  } else {
    e.drag = 0
  }

  const stage = wardenStage(e.hp, e.maxHp)
  const berserk = stage >= 4

  if (stage > e.phase) {
    const ph = stage
    e.phase = ph
    e.state = 'phaseup'
    e.t = 0
    e.tel = null
    e.tels = []
    e.zones = []
    e.hand = null
    e.strike = null
    e.clones.length = 0
    e.lanceFx.length = 0
    e.chainFx.length = 0
    e.rush = null
    e.vSlash = null
    e.invuln = true
    e.wind = 1
    // Prime the Dimensional Prison ultimate for the new phase. The first
    // window opens shortly after a phase change, then follows its cooldown.
    if (!e.prisonActive) e.prisonCd = Math.min(e.prisonCd <= 0 ? JAILER.prison.firstDelay : e.prisonCd, ph >= 4 ? 20 : ph === 3 ? 40 : 90)
    if (ph >= 4) {
      // Below 30% HP the Warden enters its second form — exactly once per
      // fight. The body grows to exactly 1.4x, darkness erupts and a separate
      // virtual armor bar is born.
      if (!e.transformed) {
        e.transformed = true
        e.formScale = 1.4
        e.armorMax = Math.max(120, Math.round(e.maxHp * 0.3))
        e.armor = e.armorMax
        e.armorBroken = false
        shake(18)
        flash('#b24dff', 0.5)
        ring(e.x, e.y, '#ff3c3c', 8, 190, 40, 5)
        ring(e.x, e.y, '#c06bff', 10, 150, 36, 4)
        ring(e.x, e.y, '#2a0a44', 16, 112, 44, 8)
        ring(e.x, e.y, '#ffffff', 6, 92, 26, 2)
        spark(e.x, e.y, '#c06bff', 48, 6.4, 40, 3)
        spark(e.x, e.y, '#ffffff', 22, 4.8, 28, 2.4)
        ember(e.x, e.y, '#7a3cff', 22, 46, 1.8)
        smoke(e.x, e.y + 10, 'rgba(18,4,32,0.55)', 10, 46, 22, 1.7)
        shards(e.x, e.y, ['#f1ecff', '#9a90c4', '#3c3363', '#7a3cff'], 18, 4.6, 52, e.y + 34)
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU
          trail(e.x + Math.cos(a) * 54, e.y + Math.sin(a) * 44, i % 2 ? '#c06bff' : '#ff4060', 12, 20)
        }
        e.chain = 0
        summonAround(e, hooks, 5, { types: ['shard', 'phantom', 'phantom', 'shard', 'phantom'] })
        e.summonT = 0
        hooks.sfx.transform?.()
        hooks.toast?.('QUẢN NGỤC // BIẾN HÌNH — GIÁP BÓNG TỐI')
      }
    } else {
      shake(12)
      flash('#ffffff', 0.45)
      ring(e.x, e.y, '#ffffff', 10, 160, 40, 4)
      ring(e.x, e.y, '#9b6bff', 6, 110, 28, 3)
      if (ph === 3) summonAround(e, hooks, 4, { types: ['phantom', 'shard', 'phantom', 'shard'] })
    }
    hooks.onBossPhase?.(e, ph)
  }

  // Age Shadow Strike afterimages.
  for (let i = e.clones.length - 1; i >= 0; i--) {
    const c = e.clones[i]
    c.t++
    if (c.t >= c.life) e.clones.splice(i, 1)
  }

  // Advance standing Dark Void zones even while the Warden switches skills.
  for (let i = e.zones.length - 1; i >= 0; i--) {
    const z = e.zones[i]
    if (stepVoidZone(e, z, hooks)) {
      const dmg = z.burst || 14
      shake(berserk ? 12 : 9)
      ring(z.x, z.y, '#c06bff', 10, z.r + 46, 28, 5)
      ring(z.x, z.y, '#2a0a44', z.r * 0.9, z.r + 14, 34, 7)
      ring(z.x, z.y, '#ffffff', 6, z.r * 0.7, 18, 2)
      spark(z.x, z.y, '#b06bff', 36, 5, 34, 3)
      ember(z.x, z.y, '#6a2bd9', 16, 40, 1.4)
      smoke(z.x, z.y, 'rgba(20,6,36,0.5)', 8, 42, 18, 1.5)
      if (e.world === game.world) {
        for (const p of cb.players) {
          if (p.downed || p.lost) continue
          const dx = p.x - z.x
          const dy = p.y - z.y
          const d = Math.hypot(dx, dy)
          if (d < z.r + 10) hurtPlayer(p, dmg, (dx / (d || 1)) * 1.3, (dy / (d || 1)) * 1.3, hooks)
        }
      }
      hooks.sfx.slam?.()
      e.zones.splice(i, 1)
    }
  }

  // Berserk keeps a varied pack of small helpers alive around the Warden,
  // capped by MAX_WARDEN_ADDS so the arena never floods.
  if (
    berserk &&
    e.state !== 'phaseup' &&
    e.state !== 'shift' &&
    e.state !== 'umbra' &&
    e.state !== 'void' &&
    e.state !== 'hand' &&
    e.state !== 'strike' &&
    e.state !== 'lance' &&
    e.state !== 'rain' &&
    e.state !== 'voidslash' &&
    e.state !== 'phantomrush' &&
    e.state !== 'chain' &&
    e.state !== 'prisonCharge' &&
    e.state !== 'prisonCollapse'
  ) {
    e.summonT++
    const alive = cb.enemies.filter(o => !o.dead && o.id && o.id.startsWith(e.id + '_add')).length
    if (e.summonT >= 240 && alive < 5) {
      e.summonT = 0
      summonAround(e, hooks, 2, { types: ['phantom', 'shard'] })
    }
  }

  const tgt = nearestPlayer(e)
  e.t++
  const busy =
    e.state === 'shift' ||
    e.state === 'phaseup' ||
    e.state === 'umbra' ||
    e.state === 'void' ||
    e.state === 'hand' ||
    e.state === 'strike' ||
    e.state === 'lance' ||
    e.state === 'rain' ||
    e.state === 'voidslash' ||
    e.state === 'phantomrush' ||
    e.state === 'chain' ||
    e.state === 'prisonCharge' ||
    e.state === 'prisonCollapse'

  if (!tgt && !busy) {
    e.tel = null
    e.tels = []
    e.wind = 0
    return
  }

  if (tgt) e.face = tgt.x < e.x ? -1 : 1
  // Speed curve: stage -> skill wind-ups, Dimensional Prison -> faster loop,
  // Hardcore -> another step faster, final enrage -> fastest.
  let fast = berserk ? 0.55 : e.phase === 3 ? 0.72 : e.phase === 2 ? 0.86 : 1
  if (e.prisonActive) fast *= hc ? 0.68 : 0.8
  if (hc) fast *= HARDCORE.bossFast
  if (e.enrage) fast *= 0.74

  switch (e.state) {
    case 'idle':
      e.state = 'hover'
      e.t = 0
      break

    case 'phaseup':
      if (e.t > (berserk ? 110 : 80)) {
        e.invuln = false
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break

    case 'hover': {
      if (!tgt) {
        e.state = 'idle'
        e.t = 0
        break
      }
      const d = Math.hypot(tgt.x - e.x, tgt.y - e.y)
      const away = Math.atan2(e.y - tgt.y, e.x - tgt.x)
      const sp = berserk ? 1.5 : e.phase === 3 ? 1.25 : 1.0
      if (d < 150) moveEnemy(e, Math.cos(away) * 1.1 * sp, Math.sin(away) * 1.1 * sp)
      else if (d > 250) chase(e, tgt, sp)
      else moveEnemy(e, Math.cos(away + 1.57) * 0.7 * sp, Math.sin(away + 1.57) * 0.7 * sp)

      const wait = (e.phase >= 4 ? 40 : e.phase === 3 ? 48 : 56) * (hc ? HARDCORE.bossCd : 1)
      if (e.t > wait * fast) {
        // Ultimate: DIMENSIONAL PRISON takes priority once primed.
        if (canStartPrison(e, hc)) {
          e.t = 0
          e.state = 'prisonCharge'
          e.tel = null
          e.tels = []
          e.hand = null
          e.strike = null
          e.rush = null
          e.vSlash = null
          e.wind = 1
          e.invuln = true
          const frames = prisonChargeFrames(hc)
          hooks.sfx.prisonCharge?.()
          shake(8)
          hooks.onPrisonCharge?.(e, frames)
          break
        }
        e.cycle++
        e.t = 0
        const seq = WARDEN_SEQ[e.phase] || WARDEN_SEQ[1]
        // Prison variants: inside the barrier, lead with the three new skills
        // so the confined fight feels different from the open arena.
        if (e.prisonActive && e.cycle % 3 === 0) {
          const special = ['voidslash', 'phantomrush', 'chain', 'voidslash', 'chain'][(e.prisonUses + e.cycle) % 5]
          e.state = special
        } else {
          e.state = seq[e.cycle % seq.length]
        }
        // Later stages chain skills: after a recovery the Warden can launch
        // the next dark art straight away instead of drifting back to hover.
        e.chain = berserk ? (e.cycle % 3 === 0 ? 2 : 1) : e.phase >= 3 && e.cycle % 2 === 0 ? 1 : 0
        if (e.prisonActive) e.chain = Math.max(e.chain, 1)
        startWardenSkill(e, tgt, hooks, fast, berserk)
      }
      break
    }

    case 'volley': {
      e.wind = 1
      if (tgt && e.t === 22) {
        const base = Math.atan2(tgt.y - e.y, tgt.x - e.x)
        const n = berserk ? 7 : e.phase === 3 ? 5 : 3
        const bd = berserk ? 18 : e.phase === 3 ? 15 : e.phase === 2 ? 13 : 12
        for (let i = 0; i < n; i++) {
          fireBullet(e, base + (i - (n - 1) / 2) * 0.22, 4.9, bd, '#ffd0ff', 5, 170)
        }
        hooks.sfx.shoot()
      }
      if (e.t > 46) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'slam': {
      e.wind = 1
      if (e.tel) {
        e.tel.t--
        if (e.tel.t <= 0) {
          const { x, y, r } = e.tel
          e.tel = null
          shake(berserk ? 14 : 11)
          ring(x, y, '#ff5268', 10, r + 20, 24, 4)
          ring(x, y, '#c06bff', 6, r + 42, 28, 2)
          spark(x, y, '#ff8a9a', 30, 5, 30, 3)
          ember(x, y, '#7a3cff', 8, 30, 1.1)
          hooks.sfx.slam()

          if (e.world === game.world) {
            const dmg = berserk ? 36 : e.phase === 3 ? 30 : e.phase === 2 ? 28 : 26
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const d = Math.hypot(p.x - x, p.y - y)
              if (d < r + R) hurtPlayer(p, dmg, (p.x - x) / (d || 1), (p.y - y) / (d || 1), hooks)
            }
          }

          if (e.phase >= 2) {
            const src = { x, y, r: 4, world: e.world }
            const cnt = berserk ? 12 : e.phase >= 3 ? 10 : 8
            const bd = berserk ? 14 : e.phase >= 3 ? 12 : 10
            ringBurst(src, cnt, 3.6, bd, 0.4, '#ffd0ff')
          }
          e.state = 'recover'
          e.t = 0
        }
      }
      break
    }

    case 'recover':
      e.wind = 0
      if (e.t > Math.round(34 * fast)) {
        if (tgt && e.chain > 0 && e.phase >= 2) {
          // Combo chain: launch straight into the next dark art.
          e.chain--
          e.cycle++
          e.t = 0
          const seq = WARDEN_SEQ[e.phase] || WARDEN_SEQ[1]
          e.state = seq[e.cycle % seq.length]
          startWardenSkill(e, tgt, hooks, fast, berserk)
        } else {
          e.state = 'hover'
          e.t = 0
        }
      }
      break

    case 'rings': {
      e.wind = 1
      const rd = berserk ? 14 : e.phase >= 3 ? 12 : 10
      const shots = berserk ? [20, 38, 56] : [26, 48]
      if (shots.includes(e.t)) {
        const idx = shots.indexOf(e.t)
        ringBurst(e, berserk ? 14 : 12, 3.2 + idx * 0.15, rd, idx * 0.21, idx % 2 ? '#e2b6ff' : '#ffd0ff')
        hooks.sfx.shoot()
        shake(3)
      }
      if (e.t > (berserk ? 76 : 74)) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'umbra': {
      e.wind = 1
      if (!e.umbraBurst && e.t >= 18) {
        e.umbraBurst = true
        const n = berserk ? 16 : e.phase >= 3 ? 12 : 8
        const bd = berserk ? 14 : e.phase >= 3 ? 12 : 11
        ringBurst(e, n, 2.7, bd, e.cycle * 0.37, '#9b6bff')
        ringBurst(e, Math.round(n / 2), 3.4, bd, e.cycle * 0.37 + 0.2, '#e2b6ff')
        hooks.sfx.phantom()
        shake(3)
      }
      for (const z of e.tels) {
        if (z.done) continue
        z.t--
        if (z.t <= 0) {
          z.done = true
          shake(9)
          ring(z.x, z.y, '#c06bff', 8, z.r + 28, 26, 4)
          ring(z.x, z.y, '#2a0a44', 14, z.r + 10, 34, 6)
          ring(z.x, z.y, '#ff6ad5', 5, z.r, 20, 2)
          spark(z.x, z.y, '#b06bff', 34, 5, 32, 3)
          ember(z.x, z.y, '#6a2bd9', 16, 40, 1.4)
          if (e.world === game.world) {
            const dmg = berserk ? 28 : e.phase >= 3 ? 24 : 20
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const d = Math.hypot(p.x - z.x, p.y - z.y)
              if (d < z.r + R) hurtPlayer(p, dmg, (p.x - z.x) / (d || 1), (p.y - z.y) / (d || 1), hooks)
            }
          }
          hooks.sfx.slam()
        }
      }
      if (e.t > (e.umbraEnd || 120)) {
        e.wind = 0
        e.tels = []
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'hand': {
      e.wind = 1
      const h = e.hand
      if (!h) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
        break
      }
      h.t++
      if (e.tel) e.tel.t = Math.max(1, h.wind - h.t)
      if (!h.hit && h.t >= h.wind) {
        h.hit = true
        h.strike = 1
        e.tel = null
        const dmg = berserk ? 34 : e.phase >= 3 ? 30 : e.phase === 2 ? 26 : 24
        shake(berserk ? 15 : 12)
        ring(h.x, h.y, '#c06bff', 12, h.r + 34, 26, 5)
        ring(h.x, h.y, '#2a0a44', 20, h.r + 10, 34, 7)
        ring(h.x, h.y, '#ff6ad5', 6, h.r, 20, 2.5)
        spark(h.x, h.y, '#b06bff', 32, 5.2, 30, 3)
        ember(h.x, h.y, '#6a2bd9', 14, 38, 1.4)
        smoke(h.x, h.y, 'rgba(18,4,32,0.55)', 8, 40, 18, 1.4)
        hooks.sfx.slam?.()
        if (e.world === game.world) {
          for (const p of cb.players) {
            if (p.downed || p.lost) continue
            const dx = p.x - h.x
            const dy = p.y - h.y
            const d = Math.hypot(dx, dy)
            if (d < h.r + 6) hurtPlayer(p, dmg, (dx / (d || 1)) * 1.4, (dy / (d || 1)) * 1.4, hooks)
          }
        }
        if (e.phase >= 3) {
          ringBurst({ x: h.x, y: h.y, r: 5, world: e.world }, berserk ? 10 : 7, 3.0, berserk ? 13 : 11, h.ang, '#9b6bff')
        }
      }
      if (h.hit) {
        h.strike++
        if (h.strike >= 28) {
          e.hand = null
          e.wind = 0
          e.state = 'recover'
          e.t = 0
        }
      }
      break
    }

    case 'void': {
      e.wind = 1
      if (!e.zones.length && e.t > 4) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
        break
      }
      if (e.zones.length && e.t % 6 === 0) {
        const z = e.zones[0]
        trail(z.x + rand(-z.r * 0.55, z.r * 0.55), z.y + rand(-z.r * 0.45, z.r * 0.45), '#3a1266', 10, 16)
        if (e.t % 12 === 0) spark(z.x + rand(-z.r, z.r) * 0.7, z.y + rand(-z.r, z.r) * 0.6, '#b06bff', 1, 1.2, 26, 1.8)
      }
      if (e.t > (e.voidEnd || 130) + 4) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'strike': {
      e.wind = 1
      const st = e.strike
      if (!st) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
        break
      }
      st.t++
      if (e.tel) e.tel.t = Math.max(1, st.wind - st.t)
      if (st.t < st.wind) {
        if (st.t % 3 === 0) {
          trail(e.x + rand(-18, 18), e.y + rand(-24, 24), '#7a3cff', 22, 16)
          ember(e.x + rand(-14, 14), e.y + rand(-16, 16), '#c06bff', 1, 22, 0.8)
        }
      }
      if (st.t >= st.wind && !st.ported) {
        st.ported = true
        const ox = e.x
        const oy = e.y
        if (!blockedAt(st.x, st.y, e.r - 3, e.r - 3, e.world)) {
          e.x = st.x
          e.y = st.y
        }
        st.fromX = ox
        st.fromY = oy
        st.ang = Math.atan2(st.ty - e.y, st.tx - e.x)
        e.face = st.tx < e.x ? -1 : 1
        // Shadow afterimages strung between the old and new position.
        const cx = (ox + e.x) / 2
        const cy = (oy + e.y) / 2
        e.clones.push({ x: ox, y: oy, t: 0, life: 24, facing: st.fromX < e.x ? -1 : 1 })
        e.clones.push({ x: (ox + cx) / 2 + rand(-10, 10), y: (oy + cy) / 2 + rand(-10, 10), t: 0, life: 22, facing: e.face })
        e.clones.push({ x: cx, y: cy, t: 0, life: 20, facing: e.face })
        spark(ox, oy, '#c06bff', 22, 4.4, 28, 2.8)
        ring(ox, oy, '#2a0a44', 10, 90, 26, 5)
        ring(ox, oy, '#e2b6ff', 6, 64, 22, 2)
        smoke(ox, oy, 'rgba(22,6,40,0.55)', 6, 34, 16, 1.2)
        spark(e.x, e.y, '#ffffff', 18, 4, 24, 2.6)
        ring(e.x, e.y, '#c06bff', 8, 76, 22, 3)
        hooks.sfx.strike?.()
        shake(5)
        // Short read window on the arrival spot before the cut lands.
        e.tel = { kind: 'circle', x: e.x + Math.cos(st.ang) * 46, y: e.y + Math.sin(st.ang) * 46, r: 64, t: 8, max: 8 }
      }
      if (st.ported && !st.done) {
        if (e.tel) e.tel.t = Math.max(1, st.wind + 8 - st.t)
        if (st.t >= st.wind + 8) {
          st.done = true
          e.tel = null
          const ang = st.ang
          const cx = e.x + Math.cos(ang) * 34
          const cy = e.y + Math.sin(ang) * 34
          const dmg = berserk ? 30 : e.phase >= 3 ? 26 : e.phase === 2 ? 24 : 22
          cb.slashes.push({
            x: e.x + Math.cos(ang) * 14,
            y: e.y - 8 + Math.sin(ang) * 14,
            ang,
            span: 2.7,
            r: 88,
            t: 0,
            life: 18,
            color: '#c06bff',
            kind: 'light',
            dir: e.cycle % 2 ? -1 : 1,
            seed: rand(0, 10)
          })
          cb.slashes.push({
            x: e.x + Math.cos(ang) * 14,
            y: e.y - 8 + Math.sin(ang) * 14,
            ang,
            span: 2.3,
            r: 72,
            t: 0,
            life: 16,
            color: '#e2b6ff',
            kind: 'light',
            dir: e.cycle % 2 ? 1 : -1,
            seed: rand(0, 10)
          })
          ring(cx, cy, '#c06bff', 8, 98, 22, 4)
          ring(cx, cy, '#2a0a44', 14, 74, 28, 5)
          spark(cx, cy, '#e2b6ff', 28, 5, 30, 2.8)
          ember(cx, cy, '#7a3cff', 14, 36, 1.3)
          smoke(cx, cy, 'rgba(20,6,36,0.5)', 5, 32, 16, 1.2)
          shake(9)
          stopHit(5)
          flash('#b24dff', 0.2)
          hooks.sfx.slam?.()
          if (e.world === game.world) {
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const dx = p.x - e.x
              const dy = p.y - e.y
              const d = Math.hypot(dx, dy)
              if (d > 112) continue
              const a = Math.atan2(dy, dx)
              if (d < 48 || Math.abs(angleDiff(a, ang)) <= 1.45) {
                hurtPlayer(p, dmg, (dx / (d || 1)) * 1.3, (dy / (d || 1)) * 1.3, hooks)
              }
            }
          }
        }
      }
      if (st.t >= st.wind + 42) {
        e.strike = null
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'lance': {
      // Hắc Mang — Dark Lance: each telegraphed lane fires a violet-black beam.
      e.wind = 1
      for (const l of e.tels) {
        if (l.done) continue
        l.t--
        if (l.t <= 0) {
          l.done = true
          const ox = e.x
          const oy = e.y
          e.lanceFx.push({ ang: l.ang, len: l.len, w: l.w, t: 0, life: 16 })
          if (e.lanceFx.length > 6) e.lanceFx.shift()
          const ex = ox + Math.cos(l.ang) * l.len
          const ey = oy + Math.sin(l.ang) * l.len
          streak(ox + Math.cos(l.ang) * 34, oy + Math.sin(l.ang) * 34, l.ang, '#e2b6ff', l.len * 0.82, 14)
          streak(ox + Math.cos(l.ang) * 30, oy + Math.sin(l.ang) * 30, l.ang, '#7a3cff', l.len * 0.6, 12)
          for (let k = 0; k < 5; k++) {
            const u = 0.25 + k * 0.16
            spark(
              ox + Math.cos(l.ang) * l.len * u + rand(-8, 8),
              oy + Math.sin(l.ang) * l.len * u + rand(-8, 8),
              '#9b6bff',
              3,
              2.6,
              20,
              2.4
            )
          }
          smoke(ox + Math.cos(l.ang) * 42, oy + Math.sin(l.ang) * 42, 'rgba(16,4,30,0.5)', 4, 28, 14, 1.0)
          ring(ex, ey, '#c06bff', 6, 54, 20, 3)
          ring(ex, ey, '#2a0a44', 10, 40, 24, 5)
          shake(berserk ? 9 : 7)
          hooks.sfx.lance?.()
          if (e.world === game.world) {
            const dmg = berserk ? 32 : e.phase >= 3 ? 28 : 24
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              if (distanceToSegment(p.x, p.y, ox, oy, ex, ey) <= l.w * 0.5 + R) {
                hurtPlayer(p, dmg, Math.cos(l.ang) * 1.2, Math.sin(l.ang) * 1.2, hooks)
              }
            }
          }
        }
      }
      if (e.t > (e.lanceEnd || 100)) {
        e.wind = 0
        e.tels = []
        e.state = 'recover'
        e.t = 0
      }
      break
    }

    case 'rain': {
      // Mưa Hắc Ám — Dark Rain: shadow bolts fall on every marked circle.
      e.wind = 1
      for (const z of e.tels) {
        if (z.done) continue
        z.t--
        if (z.t <= 0) {
          z.done = true
          shake(berserk ? 8 : 6)
          ring(z.x, z.y, '#c06bff', 6, z.r + 22, 22, 3)
          ring(z.x, z.y, '#2a0a44', 12, z.r, 28, 5)
          spark(z.x, z.y, '#b06bff', 22, 4.2, 26, 2.6)
          spark(z.x, z.y, '#ffffff', 8, 3, 16, 2)
          ember(z.x, z.y - 6, '#6a2bd9', 12, 32, 1.2)
          smoke(z.x, z.y, 'rgba(18,4,32,0.5)', 4, 32, 16, 1.2)
          if (berserk) hooks.sfx.slam?.()
          if (e.world === game.world) {
            const dmg = berserk ? 26 : e.phase >= 3 ? 22 : 18
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const d = Math.hypot(p.x - z.x, p.y - z.y)
              if (d < z.r + R * 0.6) hurtPlayer(p, dmg, (p.x - z.x) / (d || 1), (p.y - z.y) / (d || 1), hooks)
            }
          }
        }
      }
      if (e.t > (e.rainEnd || 140)) {
        e.wind = 0
        e.tels = []
        e.state = 'recover'
        e.t = 0
      }
      break
    }

    case 'voidslash': {
      // VOID SLASH — fast void cut, telegraphed lane then a bright crescent.
      e.wind = 1
      for (const l of e.tels) {
        if (l.kind !== 'voidslash' || l.done) continue
        l.t--
        if (l.t > 0) continue
        l.done = true
        const ox = e.x
        const oy = e.y
        const ex = ox + Math.cos(l.ang) * l.len
        const ey = oy + Math.sin(l.ang) * l.len
        cb.slashes.push({
          x: ox, y: oy - 8, ang: l.ang, span: l.span, r: l.len * 0.82, t: 0, life: 16,
          color: '#b48cff', kind: 'void', dir: e.cycle % 2 ? -1 : 1, seed: rand(0, 10)
        })
        if (cb.slashes.length > 48) cb.slashes.shift()
        e.voidFx.push({ x: ox, y: oy, ang: l.ang, len: l.len, t: 0, life: 18 })
        streak(ox + Math.cos(l.ang) * 26, oy + Math.sin(l.ang) * 26, l.ang, '#e2d0ff', l.len * 0.9, 12)
        streak(ox + Math.cos(l.ang) * 20, oy + Math.sin(l.ang) * 20, l.ang, '#2a0a44', l.len * 0.7, 14)
        ring(ox + Math.cos(l.ang) * l.len * 0.62, oy + Math.sin(l.ang) * l.len * 0.62, '#c06bff', 6, 54, 18, 3)
        spark(ex + rand(-10, 10), ey + rand(-10, 10), '#e2b6ff', 12, 4.2, 22, 2.6)
        shake(berserk ? 8 : 6)
        hooks.sfx.voidSlash?.()
        if (e.world === game.world) {
          const dmg = voidSlashDmg(e.phase || 1)
          for (const p of cb.players) {
            if (p.downed || p.lost) continue
            const dx = p.x - ox
            const dy = p.y - oy
            const d = Math.hypot(dx, dy)
            if (d > l.len + 26) continue
            const a = Math.atan2(dy, dx)
            if (d < 34 || Math.abs(angleDiff(a, l.ang)) <= l.span * 0.5 + 0.1) {
              hurtPlayer(p, dmg, Math.cos(l.ang) * 1.15, Math.sin(l.ang) * 1.15, hooks)
            }
          }
        }
      }
      if (e.t > (e.vSlashEnd || 90)) {
        e.wind = 0
        e.tels = []
        e.vSlash = null
        e.state = 'recover'
        e.t = 0
      }
      break
    }

    case 'phantomrush': {
      // PHANTOM RUSH — homing dashes with afterimages + landing shockwave.
      e.wind = 1
      const r = e.rush
      if (!r) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
        break
      }
      r.t++
      if (r.t < r.wind) {
        if (tgt && r.t % 2 === 0) r.ang += angleDiff(Math.atan2(tgt.y - e.y, tgt.x - e.x), r.ang) * 0.1
        if (r.t % 3 === 0) {
          trail(e.x + rand(-16, 16), e.y + rand(-22, 22), '#7a3cff', 20, 16)
          ember(e.x + rand(-12, 12), e.y + rand(-14, 10), '#c06bff', 1, 22, 0.9)
        }
        if (e.tels[0]) {
          e.tels[0].x = e.x
          e.tels[0].y = e.y
          e.tels[0].ang = r.ang
          e.tels[0].t = Math.max(1, r.wind - r.t)
        }
        break
      }
      if (r.gap > 0) {
        r.gap--
        if (r.gap === 0) {
          // Re-aim at the target's current spot for the next dash.
          if (tgt) r.ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
        }
        break
      }
      if (r.dash >= r.dashes) {
        // Landing shockwave.
        r.ended = true
        e.rush = null
        e.tels = []
        const sr = JAILER.phantomRush.shockR + (e.prisonActive ? 14 : 0)
        shake(berserk ? 12 : 9)
        ring(e.x, e.y, '#c06bff', 10, sr + 26, 24, 4)
        ring(e.x, e.y, '#ff4060', 6, sr, 18, 2.6)
        ring(e.x, e.y, '#ffffff', 4, sr * 0.6, 12, 2)
        spark(e.x, e.y, '#e2b6ff', 24, 5, 28, 2.8)
        ember(e.x, e.y - 4, '#7a3cff', 12, 34, 1.3)
        hooks.sfx.slam?.()
        if (e.world === game.world) {
          const dmg = phantomRushDmg(e.phase || 1)
          for (const p of cb.players) {
            if (p.downed || p.lost) continue
            const dx = p.x - e.x
            const dy = p.y - e.y
            const d = Math.hypot(dx, dy)
            if (d < sr + R) hurtPlayer(p, dmg, (dx / (d || 1)) * 1.2, (dy / (d || 1)) * 1.2, hooks)
          }
        }
        e.wind = 0
        e.state = 'recover'
        e.t = 0
        break
      }
      // Dash step.
      const sp = hc ? JAILER.phantomRush.hcSpeed : JAILER.phantomRush.speed
      const moved = moveEnemy(e, Math.cos(r.ang) * sp, Math.sin(r.ang) * sp)
      r.dashT++
      trail(e.x, e.y, '#7a3cff', 22, 16)
      trail(e.x - Math.cos(r.ang) * 14, e.y - Math.sin(r.ang) * 14, '#e2b6ff', 10, 12)
      if (r.dashT % 3 === 0) {
        e.clones.push({ x: e.x, y: e.y, t: 0, life: 18, facing: r.ang > Math.PI / 2 || r.ang < -Math.PI / 2 ? -1 : 1 })
        if (e.clones.length > 20) e.clones.shift()
      }
      if (e.world === game.world) {
        for (const p of cb.players) {
          if (p.downed || p.lost || r.hits.has(p)) continue
          if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R + 8) {
            r.hits.add(p)
            if (hurtPlayer(p, phantomRushDmg(e.phase || 1) - 4, Math.cos(r.ang), Math.sin(r.ang), hooks)) {
              spark(p.x, p.y, '#c06bff', 14, 4.2, 22, 2.6)
              ring(p.x, p.y, '#e2b6ff', 5, 44, 14, 2)
            }
          }
        }
      }
      if (!moved || r.dashT >= JAILER.phantomRush.dash) {
        r.dash++
        r.dashT = 0
        r.gap = JAILER.phantomRush.gap
        if (r.dash < r.dashes) {
          if (tgt) r.ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
          e.tels = [{ kind: 'rush', x: e.x, y: e.y, ang: r.ang, len: 150, w: 42, t: r.gap, max: r.gap, done: false }]
        }
      }
      break
    }

    case 'chain': {
      // CHAIN EXECUTION — energy chains rise from marked ground circles and
      // root the feet of anyone still inside when they close.
      e.wind = 1
      for (const z of e.tels) {
        if (z.kind !== 'chain' || z.done) continue
        z.t--
        if (z.t > 0) continue
        z.done = true
        const rootFrames = hc ? JAILER.chain.hcRoot : JAILER.chain.root
        e.chainFx.push({ x: z.x, y: z.y, r: z.r, t: 0, life: JAILER.chain.life })
        if (e.chainFx.length > 10) e.chainFx.shift()
        shake(berserk ? 9 : 7)
        ring(z.x, z.y, '#c06bff', 8, z.r + 22, 22, 3)
        ring(z.x, z.y, '#ff4060', 5, z.r, 16, 2)
        spark(z.x, z.y, '#e2b6ff', 20, 4.6, 24, 2.6)
        ember(z.x, z.y - 6, '#7a3cff', 10, 28, 1.1)
        hooks.sfx.chain?.()
        if (e.world === game.world) {
          const dmg = chainDmg(e.phase || 1)
          for (const p of cb.players) {
            if (p.downed || p.lost) continue
            const dx = p.x - z.x
            const dy = p.y - z.y
            const d = Math.hypot(dx, dy)
            if (d >= z.r + R * 0.5) continue
            if (hurtPlayer(p, dmg, (dx / (d || 1)) * 0.35, (dy / (d || 1)) * 0.35, hooks)) {
              p.rootT = Math.max(p.rootT || 0, rootFrames)
              p.dashT = 0
              floater(p.x, p.y - 36, 'XIỀNG KHÓA', '#c8b3ff', true)
            }
          }
        }
      }
      if (e.t > (e.chainEnd || 140)) {
        e.wind = 0
        e.tels = []
        e.state = 'recover'
        e.t = 0
      }
      break
    }

    case 'prisonCharge': {
      // DIMENSIONAL PRISON — phase 1: the Warden gathers void energy.
      e.wind = 1
      e.invuln = true
      const frames = prisonChargeFrames(hc)
      if (e.t % 3 === 0) {
        const a = rand(0, TAU)
        trail(e.x + Math.cos(a) * rand(20, 64), e.y + Math.sin(a) * rand(20, 52), '#7a3cff', 20, 18)
        if (e.t % 6 === 0) ember(e.x + rand(-30, 30), e.y + rand(-34, 24), '#c06bff', 2, 26, 1)
      }
      if (e.t % 12 === 0) {
        ring(e.x, e.y, '#c06bff', 20, 96 + (e.t % 24) * 3, 22, 2.4)
      }
      if (e.t >= frames) {
        // Phase 2: the barrier ignites and world-shift is sealed.
        e.prisonActive = true
        e.prisonUses = (e.prisonUses || 0) + 1
        e.flags = e.flags || {}
        e.flags.prisonUsed = true
        e.prison = {
          t: 0,
          life: prisonLifeFrames(hc),
          collapse: JAILER.prison.collapse,
          rifts: [],
          riftT: 46,
          seed: rand(0, 10)
        }
        e.state = 'hover'
        e.t = 0
        e.wind = 0
        e.invuln = false
        e.tels = []
        shake(16)
        flash('#c06bff', 0.34)
        ring(e.x, e.y, '#ff4060', 12, JAILER.prison.arenaR, 34, 5)
        ring(e.x, e.y, '#c06bff', 16, JAILER.prison.arenaR + 26, 40, 4)
        ring(e.x, e.y, '#ffffff', 6, 120, 22, 2)
        spark(e.x, e.y, '#c06bff', 36, 5.6, 34, 3)
        hooks.sfx.prisonSeal?.()
        hooks.onPrisonStart?.(e)
      }
      break
    }

    case 'prisonCollapse': {
      // Phase 4: the barrier cracks, shards fade and the seal is released.
      e.wind = 1
      e.invuln = true
      if (e.t % 2 === 0) {
        const a = rand(0, TAU)
        const rr = rand(40, JAILER.prison.arenaR)
        spark(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr * 0.82, '#e2b6ff', 3, 3.4, 22, 2.2)
        if (e.t % 6 === 0) trail(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr * 0.82, '#7a3cff', 16, 16)
      }
      if (e.t >= JAILER.prison.collapse) {
        e.prison = null
        e.prisonActive = false
        e.wind = 0
        e.invuln = false
        e.t = 0
        e.pendingCollapseToast = false
        e.prisonCd = prisonCooldownFrames(hc)
        e.state = 'hover'
        hooks.onPrisonEnd?.(e)
      }
      break
    }

    case 'shift': {
      e.wind = 1
      e.invuln = true
      if (e.t % 3 === 0 && e.t < 44) {
        trail(e.x + rand(-16, 16), e.y + rand(-22, 22), '#7a3cff', 24, 18)
        trail(e.x + rand(-10, 10), e.y + rand(-18, 18), '#e2b6ff', 8, 12)
      }
      if (e.t >= 44) {
        const target = 1 - e.world
        let nx = e.x
        let ny = e.y
        if (blockedAt(nx, ny, e.r - 3, e.r - 3, target)) {
          nx = 770
          ny = 280
        }
        if (!blockedAt(nx, ny, e.r - 3, e.r - 3, target)) {
          spark(e.x, e.y, '#c06bff', 26, 4.4, 30, 2.8)
          ring(e.x, e.y, '#2a0a44', 10, 96, 28, 5)
          ring(e.x, e.y, '#e2b6ff', 6, 70, 24, 2)
          ember(e.x, e.y, '#7a3cff', 10, 30, 1.1)
          e.world = target
          e.x = nx
          e.y = ny
          spark(e.x, e.y, '#ffffff', 22, 4, 28)
          ring(e.x, e.y, '#c06bff', 8, 86, 26, 3)
          hooks.sfx.phantom()
          hooks.toast?.('QUẢN NGỤC DỊCH CHUYỂN // NHẤN E ĐỂ ĐUỔI THEO')
        }
        e.invuln = false
        e.wind = 0
        e.drag = 0
        e.tels = []
        e.state = 'hover'
        e.t = 0
      }
      break
    }
  }
}

function updateEnemy(e, hooks) {
  if (e.dead) return

  if (e.hitT > 0) e.hitT--
  if (e.downGrace > 0) e.downGrace--

  // Burn damage over time from KAI's fire finisher or MIRA's plasma beam.
  if (e.burn > 0 && !e.downed) {
    e.burn--
    if (e.burn % 14 === 0) {
      const plasma = e.burnFx === 'plasma'
      let burnToHp = 3
      if (e.boss && e.armor > 0) {
        const res = applyVirtualArmor(e, burnToHp)
        burnToHp = res.hpDmg
        if (res.broke) armorBreakFx(e, hooks)
      }
      e.hp -= burnToHp
      e.hitT = 4
      const burnCol = e.boss && e.armor > 0 ? '#c9a8ff' : plasma ? '#7fe7ff' : '#ffb347'
      floater(e.x + rand(-8, 8), e.y - e.r - 8, e.boss && e.armor <= 0 && burnToHp === 0 ? '0' : '3', burnCol)
      spark(e.x, e.y - 4, plasma ? '#7fe7ff' : '#ff8a3c', 5, 2.4, 18)
      if (plasma) rise(e.x, e.y - 6, '#bff4ff', 3, 20, 0.8)
      else ember(e.x, e.y - 6, '#ff7a1f', 3, 20, 0.8)
      if (e.hp <= 0) {
        if (e.type === 'warden' && e.jailerExecution === undefined) {
          startJailerFall(e, hooks)
          return
        }
        if (e.boss) killEnemy(e, hooks)
        else if (TYPES[e.type].mercy) downEnemy(e, hooks)
        else killEnemy(e, hooks, false)
        return
      }
    }
  }

  if (e.downed) {
    e.downT--
    if (e.downT <= 0) {
      e.dead = true
      if (e.id) game.flags['dead_' + e.id] = true
      spark(e.x, e.y, '#d78aff', 10, 2, 28)
      floater(e.x, e.y - 24, 'TAN BIẾN', '#c9a8e8')
      hooks.onFade?.(e)
    }
    return
  }

  if (e.kb > 0) {
    e.kb--
    moveEnemy(e, e.kbx, e.kby)
    e.kbx *= 0.82
    e.kby *= 0.82
    if (!e.boss) return
  }

  if (e.type === 'shard' || e.type === 'phantom') aiMelee(e, hooks)
  else if (e.type === 'turret') aiTurret(e, hooks)
  else if (e.type === 'sentinel') aiSentinel(e, hooks)
  else if (e.type === 'warden') aiWarden(e, hooks)
}

/* ---------- Orbs, slashes, loop ----------------------------------------- */

function updateOrbs(hooks) {
  for (let i = cb.orbs.length - 1; i >= 0; i--) {
    const o = cb.orbs[i]
    o.life--
    let take = false

    if (o.world === game.world) {
      for (const p of cb.players) {
        if (p.downed || p.lost) continue
        if (p.hp >= p.maxHp) continue
        if (Math.hypot(p.x - o.x, p.y - o.y) < 22) {
          p.hp = Math.min(p.maxHp, p.hp + o.v)
          floater(p.x, p.y - 34, '+' + o.v, '#54e38e')
          rise(p.x, p.y, '#54e38e', 6, 30)
          hooks.sfx.orb()
          take = true
          break
        }
      }
    }

    if (take || o.life <= 0) cb.orbs.splice(i, 1)
  }
}

function updateSlashes() {
  for (let i = cb.slashes.length - 1; i >= 0; i--) {
    cb.slashes[i].t++
    if (cb.slashes[i].t >= cb.slashes[i].life) cb.slashes.splice(i, 1)
  }
}

function updateBeams() {
  if (!Array.isArray(cb.beams)) {
    cb.beams = []
    return
  }
  for (let i = cb.beams.length - 1; i >= 0; i--) {
    const b = cb.beams[i]
    b.t++
    if (b.t <= 9 && Math.random() < 0.75) {
      const u = Math.random()
      trail(
        b.x1 + (b.x2 - b.x1) * u,
        b.y1 + (b.y2 - b.y1) * u,
        Math.random() < 0.5 ? '#7fe7ff' : '#ffe08a',
        5,
        12
      )
    }
    if (b.t >= b.life) cb.beams.splice(i, 1)
  }
}

export function updateCombat(intents, hooks) {
  cb.t++

  // Who is reviving whom this step
  for (const p of cb.players) p.__reviving = null
  for (const p of cb.players) {
    if (p.downed || p.lost) continue
    const it = intents[p.id]
    if (!it?.interactHeld) continue
    const mate = findDownedPlayer(p)
    if (mate) p.__reviving = mate
  }

  for (const p of cb.players) updatePlayer(p, intents[p.id] || {}, hooks)
  for (const e of cb.enemies) updateEnemy(e, hooks)
  updateBullets(hooks)
  updateOrbs(hooks)
  updateBeams()
  updateSlashes()

  if (cb.enemies.length > 60) cb.enemies = cb.enemies.filter(e => !e.dead)

  if (!cb.over && cb.players.every(p => p.downed || p.lost)) {
    cb.over = true
    hooks.onAllDown?.()
  }
}
