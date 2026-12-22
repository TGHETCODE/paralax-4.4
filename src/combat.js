/* ==========================================================================
   PARALLAX // systems/combat.js
   Real-time combat for one or two local players.

   - KAI fights with the Phase Blade (3-hit combo, reflects projectiles).
   - MIRA fights with the Pulse Pistol (ranged, auto-aim assist).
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
import { spark, ring, floater, shake, stopHit, trail, dust, rise, flash } from './fx.js'

export const PLAYER_MAX_HP = 100
const R = 11
const SPEED = 3
const TAU = Math.PI * 2

export const cb = {
  players: [],
  enemies: [],
  bullets: [],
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
  sentinel: { name: 'SENTINEL-9', r: 30, hp: 260, boss: true },
  warden: { name: 'QUẢN NGỤC', r: 34, hp: 440, boss: true }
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
    shotT: 0,
    dashT: 0,
    dashCd: 0,
    dashX: 0,
    dashY: 0,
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
    stepT: 0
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
    hitSet: null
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
  }
  cb.over = false
}

export function healPlayers(amount) {
  for (const p of cb.players) {
    if (p.lost) continue
    if (p.downed) {
      p.downed = false
      p.reviveP = 0
      p.hp = 1
      p.inv = 60
    }
    p.hp = Math.min(p.maxHp, p.hp + amount)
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

  p.hp -= dmg
  p.inv = 42
  p.hurtT = 14
  p.kbx = kx * 4
  p.kby = ky * 4
  p.kbT = 7
  p.swing = null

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
  if (Math.random() > chance) return
  cb.orbs.push({ x, y, world, life: 600, v: 18 })
}

export function addOrb(x, y, world) {
  cb.orbs.push({ x, y, world, life: 900, v: 22 })
}

function killEnemy(e, hooks, countKill = true) {
  e.dead = true
  e.tel = null
  if (e.id) game.flags['dead_' + e.id] = true

  const cfg = TYPES[e.type]
  spark(e.x, e.y, e.boss ? '#ffffff' : '#ff7a90', e.boss ? 60 : 18, e.boss ? 6 : 4, e.boss ? 50 : 28, 3)
  ring(e.x, e.y, '#ffffff', 8, e.boss ? 130 : 50, e.boss ? 40 : 22, 3)
  shake(e.boss ? 12 : 4)
  stopHit(e.boss ? 10 : 3)
  hooks.sfx.enemyDie(e.boss)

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

export function damageEnemy(e, dmg, kx, ky, hooks) {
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

  e.hp -= dmg
  e.hitT = 7
  if (!e.boss) {
    e.kb = 8
    e.kbx = kx * 3.4
    e.kby = ky * 3.4
    e.wind = 0
    if (e.state === 'wind' || e.state === 'lunge') {
      e.state = 'recover'
      e.t = 0
    }
  }

  floater(e.x, e.y - e.r - 10, String(dmg), e.state === 'stun' ? '#ffe66d' : '#ffffff', dmg >= 15)
  spark(e.x, e.y, '#ffffff', 5, 3, 14)
  hooks.sfx.hit()

  if (e.hp <= 0) {
    if (e.boss) killEnemy(e, hooks)
    else if (TYPES[e.type].mercy) downEnemy(e, hooks)
    else killEnemy(e, hooks, false)
  }

  return true
}

/* ---------- Bullets ------------------------------------------------------ */

function fireBullet(e, ang, speed, dmg, color = '#ff8a5c', r = 5, life = 150) {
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
      if (Math.random() < 0.5) trail(b.x, b.y, b.color, b.r, 10)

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
        if (hitCrystals(b.x, b.y, b.r, 1, hooks)) remove = true

        if (!remove) {
          for (const e of cb.enemies) {
            if (e.dead || e.world !== b.world) continue
            if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
              const n = Math.hypot(b.vx, b.vy) || 1
              if (damageEnemy(e, b.dmg, b.vx / n, b.vy / n, hooks)) {
                remove = true
                break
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

const SWINGS = [
  { span: 1.95, r: 46, dmg: 10, kb: 1, cd: 17, crystal: 1 },
  { span: 1.95, r: 46, dmg: 10, kb: 1, cd: 17, crystal: 1 },
  { span: 2.9, r: 60, dmg: 17, kb: 2, cd: 30, crystal: 2 }
]

function startSwing(p, hooks) {
  p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1
  p.comboT = 36
  const s = SWINGS[p.combo - 1]
  p.atkCd = s.cd
  p.atkT = 12
  p.swing = { delay: 4, combo: p.combo, ang: assistAim(p, 72, 2.1, false) }
  p.aim = { x: Math.cos(p.swing.ang), y: Math.sin(p.swing.ang) }
  if (Math.abs(p.aim.x) > 0.2) p.facing = p.aim.x < 0 ? -1 : 1
  hooks.sfx.slash(p.combo)
}

function doSwing(p, hooks) {
  const { combo, ang } = p.swing
  const s = SWINGS[combo - 1]
  const color = game.world === 0 ? '#40e0d0' : '#d78aff'
  const cx = p.x + Math.cos(ang) * 8
  const cy = p.y + Math.sin(ang) * 8

  cb.slashes.push({ x: cx, y: cy, ang, span: s.span, r: s.r - 6, t: 0, life: 12, color })

  // lunge
  stepPlayer(p, Math.cos(ang) * 5, Math.sin(ang) * 5, hooks)

  let landed = false

  for (const e of cb.enemies) {
    if (e.dead || e.world !== game.world) continue
    const d = Math.hypot(e.x - cx, e.y - cy)
    if (d > s.r + e.r) continue
    const a = Math.atan2(e.y - cy, e.x - cx)
    if (Math.abs(angleDiff(a, ang)) > s.span / 2 + 0.15 && d > e.r + 14) continue

    const n = d || 1
    if (damageEnemy(e, s.dmg, (e.x - cx) / n, (e.y - cy) / n, hooks)) landed = true
  }

  // Reflect enemy bullets
  for (const b of cb.bullets) {
    if (b.owner !== 'enemy' || b.world !== game.world) continue
    const d = Math.hypot(b.x - cx, b.y - cy)
    if (d > s.r + 8) continue
    const a = Math.atan2(b.y - cy, b.x - cx)
    if (Math.abs(angleDiff(a, ang)) > s.span / 2 + 0.2) continue
    const sp = Math.hypot(b.vx, b.vy) * 1.5
    b.vx = Math.cos(ang) * sp
    b.vy = Math.sin(ang) * sp
    b.owner = 'player'
    b.dmg = 14
    b.color = '#ffe66d'
    b.life = 90
    spark(b.x, b.y, '#ffe66d', 6, 3, 16)
    floater(b.x, b.y - 10, 'PHẢN', '#ffe66d')
    hooks.sfx.reflect()
    landed = true
  }

  // Break crystals
  const px = p.x + Math.cos(ang) * 32
  const py = p.y + Math.sin(ang) * 32
  if (hitCrystals(px, py, 16, s.crystal, hooks)) landed = true

  if (landed) {
    stopHit(combo === 3 ? 6 : 3)
    shake(combo === 3 ? 6 : 2.5)
  }
}

const SHOT_CD = 19

function firePistol(p, hooks) {
  const ang = assistAim(p, 400, 1.1, true)
  p.aim = { x: Math.cos(ang), y: Math.sin(ang) }
  if (Math.abs(p.aim.x) > 0.2) p.facing = p.aim.x < 0 ? -1 : 1

  cb.bullets.push({
    x: p.x + Math.cos(ang) * 18,
    y: p.y - 4 + Math.sin(ang) * 18,
    vx: Math.cos(ang) * 8.6,
    vy: Math.sin(ang) * 8.6,
    world: game.world,
    owner: 'player',
    dmg: 8,
    r: 4,
    life: 58,
    color: '#ff8fb0'
  })

  p.atkCd = SHOT_CD
  p.shotT = 5
  p.atkT = 6
  spark(p.x + Math.cos(ang) * 22, p.y - 4 + Math.sin(ang) * 22, '#ffd0e0', 4, 2.2, 10)
  hooks.sfx.shoot()
}

function updatePlayer(p, it, hooks) {
  p.anim += 0.35
  if (p.atkCd > 0) p.atkCd--
  if (p.atkT > 0) p.atkT--
  if (p.comboT > 0) p.comboT--
  if (p.shotT > 0) p.shotT--
  if (p.dashCd > 0) p.dashCd--
  if (p.inv > 0) p.inv--
  if (p.hurtT > 0) p.hurtT--

  if (p.lost) return

  if (p.downed) {
    p.moving = false
    p.downT--
    if (cb.players.some(q => q.__reviving === p)) {
      p.reviveP++
    } else if (p.reviveP > 0) {
      p.reviveP = Math.max(0, p.reviveP - 2)
    }

    if (p.reviveP >= 72) {
      p.downed = false
      p.hp = 40
      p.inv = 100
      p.reviveP = 0
      rise(p.x, p.y, '#54e38e', 18, 60)
      ring(p.x, p.y, '#54e38e', 8, 70, 28, 3)
      floater(p.x, p.y - 36, 'HỒI SINH', '#54e38e', true)
      hooks.sfx.revive()
      hooks.onRevive?.(p)
    } else if (p.downT <= 0) {
      p.lost = true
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
  const len = Math.hypot(mx, my)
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

  // Dash
  if (it.dash && p.dashCd <= 0 && p.dashT <= 0) {
    const dl = len > 0.15 ? 1 : 0
    p.dashX = dl ? mx / len : p.aim.x
    p.dashY = dl ? my / len : p.aim.y
    p.dashT = 9
    p.dashCd = 56
    p.inv = Math.max(p.inv, 20)
    p.swing = null
    ring(p.x, p.y, game.world === 0 ? '#40e0d0' : '#d78aff', 6, 38, 14)
    hooks.sfx.dash()
  }

  if (p.dashT > 0) {
    p.dashT--
    stepPlayer(p, p.dashX * 9.5, p.dashY * 9.5, hooks)
    trail(p.x, p.y, game.world === 0 ? '#40e0d0' : '#d78aff', 14, 12)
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
  const speed = phantom ? 2.0 : 1.55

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
      chase(e, tgt, speed)
      const d = Math.hypot(tgt.x - e.x, tgt.y - e.y)
      if (d < 50 && e.cd <= 0) {
        e.state = 'wind'
        e.wind = phantom ? 22 : 26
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
      if (e.t > 34) {
        e.state = 'chase'
        e.cd = 40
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
      e.cd = 105
    }
    return
  }

  if (tgt && e.cd <= 0) {
    e.state = 'wind'
    e.wind = 30
  }
}

function summon(defs, hooks) {
  spawnEnemies(defs)
  hooks.sfx.boss()
}

function aiSentinel(e, hooks) {
  if (e.contactCd > 0) e.contactCd--

  const rage = e.hp <= e.maxHp * 0.5

  if (rage && e.phase === 1) {
    e.phase = 2
    e.state = 'roar'
    e.t = 0
    e.tel = null
    e.wind = 1
    shake(10)
    flash('#ff8a5c', 0.35)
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

  const tgt = nearestPlayer(e)
  if (!tgt) {
    e.wind = 0
    e.tel = null
    return
  }

  e.t++
  const face = tgt.x < e.x ? -1 : 1
  e.face = face

  if (e.state !== 'charge' && e.state !== 'stun') {
    // body contact
    if (e.contactCd <= 0) {
      for (const p of cb.players) {
        if (p.downed || p.lost) continue
        if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R) {
          const n = Math.hypot(p.x - e.x, p.y - e.y) || 1
          if (hurtPlayer(p, 10, (p.x - e.x) / n, (p.y - e.y) / n, hooks)) e.contactCd = 50
        }
      }
    }
  }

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
      }
      break

    case 'chase': {
      chase(e, tgt, rage ? 1.55 : 1.15)
      if (e.t > (rage ? 55 : 85)) {
        e.cycle++
        e.t = 0
        if (e.cycle % 2 === 1) {
          e.state = 'cwind'
          e.ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
          e.tel = { kind: 'line', ang: e.ang, len: 460, w: 40 }
        } else {
          e.state = 'bwind'
        }
      }
      break
    }

    case 'cwind': {
      e.wind = 1
      if (e.t < 32) e.ang = Math.atan2(tgt.y - e.y, tgt.x - e.x)
      e.tel.ang = e.ang
      if (e.t >= 46) {
        e.state = 'charge'
        e.t = 0
        e.tel = null
        e.wind = 0
        e.hitSet = new Set()
        hooks.sfx.charge()
      }
      break
    }

    case 'charge': {
      const sp = rage ? 9 : 7.6
      const moved = moveEnemy(e, Math.cos(e.ang) * sp, Math.sin(e.ang) * sp)
      trail(e.x, e.y, '#e0a43c', 26, 14)

      for (const p of cb.players) {
        if (p.downed || p.lost || e.hitSet.has(p)) continue
        if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + R) {
          e.hitSet.add(p)
          hurtPlayer(p, 20, Math.cos(e.ang), Math.sin(e.ang), hooks)
        }
      }

      if (!moved || e.t > 46) {
        if (!moved) {
          e.state = 'stun'
          e.t = 0
          shake(9)
          spark(e.x, e.y, '#ffe66d', 20, 4, 30)
          ring(e.x, e.y, '#ffe66d', 10, 80, 26, 3)
          hooks.sfx.slam()
          floater(e.x, e.y - 50, 'LỘ SƠ HỞ!', '#ffe66d', true)
        } else {
          e.state = 'chase'
          e.t = 0
        }
      }
      break
    }

    case 'stun':
      e.wind = 0
      if (e.t > 80) {
        e.state = 'chase'
        e.t = 0
      }
      break

    case 'bwind': {
      e.wind = 1
      if (e.t >= 32) {
        ringBurst(e, rage ? 14 : 10, 3.2, 9, e.t * 0.1, '#ffb36b')
        hooks.sfx.shoot()
        shake(3)
        if (rage) {
          e.state = 'bwind2'
          e.t = 0
        } else {
          e.wind = 0
          e.state = 'chase'
          e.t = 0
        }
      }
      break
    }

    case 'bwind2':
      if (e.t >= 22) {
        ringBurst(e, 14, 3.2, 9, 0.22, '#ffb36b')
        hooks.sfx.shoot()
        e.wind = 0
        e.state = 'chase'
        e.t = 0
      }
      break
  }
}

function aiWarden(e, hooks) {
  if (e.world !== game.world) {
    e.drag++
    if (e.drag > 190 && e.drag % 30 === 0) hooks.requestShift?.()
  } else {
    e.drag = 0
  }

  const ph = e.hp > e.maxHp * 0.66 ? 1 : e.hp > e.maxHp * 0.33 ? 2 : 3
  if (ph > e.phase) {
    e.phase = ph
    e.state = 'phaseup'
    e.t = 0
    e.tel = null
    e.invuln = true
    e.wind = 1
    shake(12)
    flash('#ffffff', 0.5)
    ring(e.x, e.y, '#ffffff', 10, 160, 40, 4)
    hooks.onBossPhase?.(e, ph)
    if (ph === 3) {
      summon(
        [
          { id: e.id + '_p1', type: 'phantom', x: e.x - 100, y: e.y, world: e.world },
          { id: e.id + '_p2', type: 'phantom', x: e.x + 100, y: e.y, world: e.world }
        ],
        hooks
      )
    }
  }

  const tgt = nearestPlayer(e)
  e.t++

  if (!tgt && e.state !== 'shift' && e.state !== 'phaseup') {
    e.tel = null
    e.wind = 0
    return
  }

  if (tgt) e.face = tgt.x < e.x ? -1 : 1
  const fast = e.phase === 3 ? 0.75 : 1

  switch (e.state) {
    case 'idle':
      e.state = 'hover'
      e.t = 0
      break

    case 'phaseup':
      if (e.t > 80) {
        e.invuln = false
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break

    case 'hover': {
      const d = Math.hypot(tgt.x - e.x, tgt.y - e.y)
      const away = Math.atan2(e.y - tgt.y, e.x - tgt.x)
      if (d < 150) moveEnemy(e, Math.cos(away) * 1.1, Math.sin(away) * 1.1)
      else if (d > 250) chase(e, tgt, 1.0)
      else moveEnemy(e, Math.cos(away + 1.57) * 0.7, Math.sin(away + 1.57) * 0.7)

      if (e.t > 70 * fast) {
        e.cycle++
        e.t = 0
        const seq =
          e.phase === 1
            ? ['volley', 'slam']
            : e.phase === 2
              ? ['volley', 'slam', 'shift', 'volley']
              : ['slam', 'rings', 'volley', 'shift']
        e.state = seq[e.cycle % seq.length]
        if (e.state === 'slam') {
          e.tel = { kind: 'circle', x: tgt.x, y: tgt.y, r: 90, t: Math.round(56 * fast), max: Math.round(56 * fast) }
        }
      }
      break
    }

    case 'volley': {
      e.wind = 1
      if (e.t === 22) {
        const base = Math.atan2(tgt.y - e.y, tgt.x - e.x)
        const n = e.phase === 3 ? 5 : 3
        for (let i = 0; i < n; i++) {
          fireBullet(e, base + (i - (n - 1) / 2) * 0.22, 4.6, 10, '#ffd0ff', 5, 170)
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
          shake(11)
          ring(x, y, '#ff5268', 10, r + 20, 24, 4)
          spark(x, y, '#ff8a9a', 30, 5, 30, 3)
          hooks.sfx.slam()

          if (e.world === game.world) {
            for (const p of cb.players) {
              if (p.downed || p.lost) continue
              const d = Math.hypot(p.x - x, p.y - y)
              if (d < r + R) hurtPlayer(p, 22, (p.x - x) / (d || 1), (p.y - y) / (d || 1), hooks)
            }
          }

          if (e.phase >= 2) {
            const src = { x, y, r: 4, world: e.world }
            ringBurst(src, 8, 3.4, 9, 0.4, '#ffd0ff')
          }
          e.state = 'recover'
          e.t = 0
        }
      }
      break
    }

    case 'recover':
      e.wind = 0
      if (e.t > Math.round(40 * fast)) {
        e.state = 'hover'
        e.t = 0
      }
      break

    case 'rings': {
      e.wind = 1
      if (e.t === 26) ringBurst(e, 12, 3.2, 9, 0, '#ffd0ff')
      if (e.t === 48) ringBurst(e, 12, 3.2, 9, 0.26, '#ffd0ff')
      if (e.t === 26 || e.t === 48) {
        hooks.sfx.shoot()
        shake(3)
      }
      if (e.t > 74) {
        e.wind = 0
        e.state = 'hover'
        e.t = 0
      }
      break
    }

    case 'shift': {
      e.wind = 1
      e.invuln = true
      if (e.t >= 44) {
        const target = 1 - e.world
        let nx = e.x
        let ny = e.y
        if (blockedAt(nx, ny, e.r - 3, e.r - 3, target)) {
          nx = 770
          ny = 280
        }
        if (!blockedAt(nx, ny, e.r - 3, e.r - 3, target)) {
          spark(e.x, e.y, '#ffffff', 22, 4, 28)
          ring(e.x, e.y, '#ffffff', 8, 80, 26, 3)
          e.world = target
          e.x = nx
          e.y = ny
          spark(e.x, e.y, '#ffffff', 22, 4, 28)
          hooks.sfx.phantom()
          hooks.toast?.('QUẢN NGỤC DỊCH CHUYỂN // NHẤN E ĐỂ ĐUỔI THEO')
        }
        e.invuln = false
        e.wind = 0
        e.drag = 0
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
  updateSlashes()

  if (cb.enemies.length > 60) cb.enemies = cb.enemies.filter(e => !e.dead)

  if (!cb.over && cb.players.every(p => p.downed || p.lost)) {
    cb.over = true
    hooks.onAllDown?.()
  }
}
