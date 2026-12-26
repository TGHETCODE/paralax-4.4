/* ==========================================================================
   PARALLAX // systems/ascension.js
   Effect 1 (Last Stand), Effect 2 (True Awakening), Effect 3 (Jailer Execution),
   Effect 4 (Victory presentation), plus the prism-fusion bridge state.
   Pure logic: no DOM, no audio. Used by combat.js, entities.js and main.js.
   ========================================================================== */

import { gameState } from './state.js'

/* --------------------------------------------------------------------------
   Effect 1 — LAST STAND (Death's Edge), HP < 10%
   -------------------------------------------------------------------------- */

export const LAST_STAND = Object.freeze({
  enterRatio: 0.095,
  exitRatio: 0.135,
  swingMul: 1.07,
  // Input-locked cinematic heartbeat in ms, drives the pulse effect in draw().
  pulseMs: 620
})

export function lastStandActive(p) {
  if (!p) return false
  if (p.hp <= 0) return false
  const ratio = p.hp / p.maxHp
  return ratio < LAST_STAND.exitRatio
}

export function lastStandEntering(p, prevActive) {
  if (!p) return false
  if (!prevActive && lastStandActive(p)) return true
  return false
}

export function lastStandExiting(p, prevActive) {
  if (!p) return false
  if (prevActive && !lastStandActive(p)) return true
  return false
}

export function updateLastStandFlag(p) {
  if (!p) return
  const now = lastStandActive(p)
  if (p.lastStand !== now) {
    p.lastStand = now
  }
}

export function lastStandSwingMul(p) {
  if (!p || !p.lastStand) return 1
  return LAST_STAND.swingMul
}

export function lastStandPulseFps(p, frame) {
  if (!p || !p.lastStand) return 0
  const beats = Math.round(LAST_STAND.pulseMs / (1000 / 60))
  return (frame % beats) / beats
}

/* --------------------------------------------------------------------------
   Effect 2 — TRUE AWAKENING (Limit Break)
   -------------------------------------------------------------------------- */

export const TRUE_AWAKENING = Object.freeze({
  maxCharge: 100,
  chargePerHit: 8,
  chargePerKill: 14,
  cinematicFrames: 78,
  buffFrames: 540,
  swingMul: 1.30
})

export function awakenCharge(p) {
  return (p && typeof p.awakenCharge === 'number') ? p.awakenCharge : 0
}

export function awakenSetCharge(p, v) {
  if (!p) return
  p.awakenCharge = Math.max(0, Math.min(TRUE_AWAKENING.maxCharge, v))
}

export function awakenAddCharge(p, delta) {
  if (!p) return
  awakenSetCharge(p, awakenCharge(p) + delta)
}

export function awakenCanTrigger(p) {
  if (!p || p.downed || p.lost || p.hp <= 0) return false
  if (p.awakenActive || p.awakenCinematic) return false
  return awakenCharge(p) >= TRUE_AWAKENING.maxCharge
}

export function awakenStartCinematic(p) {
  if (!awakenCanTrigger(p)) return false
  p.awakenCharge = 0
  p.awakenCinematic = true
  p.awakenCinematicFrame = 0
  p.awakenInputLock = TRUE_AWAKENING.cinematicFrames
  return true
}

export function awakenCinematicPhase(p) {
  if (!p || !p.awakenCinematic) return null
  const f = p.awakenCinematicFrame
  const total = TRUE_AWAKENING.cinematicFrames
  if (f < total * 0.34) return 'suppress'
  if (f < total * 0.66) return 'awakening'
  if (f < total) return 'trueForm'
  return 'combat'
}

export function awakenAdvanceCinematic(p, steps = 1) {
  if (!p || !p.awakenCinematic) return
  p.awakenCinematicFrame += steps
  if (p.awakenCinematicFrame >= TRUE_AWAKENING.cinematicFrames) {
    p.awakenCinematic = false
    p.awakenActive = true
    p.awakenBuffRemaining = TRUE_AWAKENING.buffFrames
  }
}

export function awakenCombatExpiration(p, steps = 1) {
  if (!p || !p.awakenActive) return
  p.awakenBuffRemaining -= steps
  if (p.awakenBuffRemaining <= 0) {
    p.awakenActive = false
    p.awakenBuffRemaining = 0
  }
}

export function awakenBuffActive(p) {
  return !!(p && p.awakenActive)
}

export function awakenSwingMul(p) {
  if (!awakenBuffActive(p)) return 1
  return TRUE_AWAKENING.swingMul
}

export function syncAwakenStateToGameState(p) {
  if (!p || !gameState.players) return
  const idx = p.id
  if (!gameState.players[idx]) return
  gameState.players[idx].awakenActive = p.awakenActive
  gameState.players[idx].awakenCinematic = p.awakenCinematic
  gameState.players[idx].awakenCharge = awakenCharge(p)
  gameState.players[idx].awakenBurst = !!p.awakenBurst
}

/* --------------------------------------------------------------------------
   Effect 5 — AWAKENING BURST (HP < 30%): automatic awakening burst, the hero
   transforms, outgoing damage x2 and the 4th basic hit becomes a double fire
   slash. Hysteresis: turns on below 30% HP, stays on until HP is back at 34%.
   -------------------------------------------------------------------------- */

export const AWAKEN_BURST = Object.freeze({
  enterRatio: 0.30,
  exitRatio: 0.34,
  dmgMul: 2,
  comboHits: 4
})

/** Refresh p.awakenBurst. Returns true only on the frame the burst turns on. */
export function updateAwakenBurstFlag(p) {
  if (!p) return false
  const prev = !!p.awakenBurst
  if (p.downed || p.lost || p.hp <= 0) {
    p.awakenBurst = false
    return false
  }
  const ratio = p.hp / p.maxHp
  if (!prev && ratio < AWAKEN_BURST.enterRatio) p.awakenBurst = true
  else if (prev && ratio >= AWAKEN_BURST.exitRatio) p.awakenBurst = false
  return !prev && !!p.awakenBurst
}

export function awakenBurstActive(p) {
  return !!(p && p.awakenBurst && !p.downed && !p.lost && p.hp > 0)
}

/** Damage multiplier from the Awakening Burst: exactly x2 (never stacks). */
export function awakenBurstMul(p) {
  return awakenBurstActive(p) ? AWAKEN_BURST.dmgMul : 1
}

/** Outgoing hero damage multiplier: burst x2, otherwise Last Stand x Awakening. */
export function outgoingDmgMul(p) {
  if (!p) return 1
  const base = lastStandSwingMul(p) * awakenSwingMul(p)
  return Math.max(base, awakenBurstMul(p))
}

export function anyAwakenCinematic() {
  return gameState.players?.some(p => !!p?.awakenCinematic) ?? false
}

export function anyAwakenActive() {
  return gameState.players?.some(p => !!p?.awakenActive) ?? false
}

export function anyAwakenBurst() {
  return gameState.players?.some(p => !!p?.awakenBurst) ?? false
}

/* --------------------------------------------------------------------------
   Effect 3 — JAILER EXECUTION (cinematic boss defeat)
   -------------------------------------------------------------------------- */

export const JAILER_EXECUTION = Object.freeze({
  finalImpact: 10,
  hitStop: 7,
  armorCollapse: 28,
  dimensionalCollapse: 18,
  disintegrate: 38,
  victory: 30,
  total: 10 + 7 + 28 + 18 + 38 + 30
})

export function jailerExecutionActive(boss) {
  return boss && boss.jailerExecution !== undefined && boss.jailerExecution < JAILER_EXECUTION.total
}

export function jailerStartExecution(boss, hooks) {
  if (!boss || boss.dead) return false
  if (boss.jailerExecution !== undefined && boss.jailerExecution > 0) return false
  boss.jailerExecution = 0
  boss.jailerPhase = 0
  boss.state = 'exec'
  boss.wind = 0
  boss.tel = null
  boss.tels = []
  boss.zones = []
  boss.invuln = false
  boss.hp = Math.max(0, boss.hp)
  hooks.sfx?.jailerImpact?.()
  return true
}

export function jailerAdvance(boss, steps = 1) {
  if (!boss || boss.dead) return
  if (boss.jailerExecution === undefined) return
  boss.jailerExecution += steps
  if (boss.jailerExecution <= JAILER_EXECUTION.finalImpact) boss.jailerPhase = 0
  else if (boss.jailerExecution <= JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop) boss.jailerPhase = 1
  else if (boss.jailerExecution <= JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse) boss.jailerPhase = 2
  else if (boss.jailerExecution <= JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse) boss.jailerPhase = 3
  else if (boss.jailerExecution <= JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse + JAILER_EXECUTION.disintegrate) boss.jailerPhase = 4
  else boss.jailerPhase = 5
}

export function jailerDone(boss) {
  if (!boss || boss.dead) return true
  if (boss.jailerExecution === undefined) return false
  return boss.jailerExecution >= JAILER_EXECUTION.total
}

export function jailerFinalize(boss, hooks) {
  if (!boss || boss.dead) return
  boss.dead = true
  boss.jailerDone = true
  boss.jailerExecution = JAILER_EXECUTION.total
  if (boss.id) gameState.flags['dead_' + boss.id] = true
  hooks.sfx?.jailerVictory?.()
}

export function jailerPhaseOf(boss) {
  if (!boss) return -1
  if (boss.jailerExecution === undefined) return -1
  const e = boss.jailerExecution
  if (e < JAILER_EXECUTION.finalImpact) return 0
  if (e < JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop) return 1
  if (e < JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse) return 2
  if (e < JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse) return 3
  if (e < JAILER_EXECUTION.finalImpact + JAILER_EXECUTION.hitStop + JAILER_EXECUTION.armorCollapse + JAILER_EXECUTION.dimensionalCollapse + JAILER_EXECUTION.disintegrate) return 4
  return 5
}

export function jailerNeedsDimensionalCollapse(boss) {
  if (!boss) return false
  return !!(boss.flags?.prisonUsed)
}

/* --------------------------------------------------------------------------
   Effect 4 — Victory presentation (export text keys as JSON-like plain objects)
   -------------------------------------------------------------------------- */

export const jailbreakVictoryJSON = {
  kicker: 'CINEMATIC EXECUTION COMPLETE',
  title: 'THE JAILER HAS FALLEN',
  sub: 'THE PRISON IS NO MORE',
  continueLabel: 'THÀNH VỐN // QUAY VỀ LỐI THOÁT',
  continueKey: '[R]',
  continueText: 'THE PRISON IS NO MORE.'
}

export const finalCinematicJSON = {
  fadeIn: 24,
  textHold: 130,
  textFade: 24
}

/* --------------------------------------------------------------------------
   Prism fusion bridge (inventory -> awakened mirror)
   -------------------------------------------------------------------------- */

export const FUSION = Object.freeze({
  durationFrames: 420
})

export function fusionActive(enemy) {
  return enemy && enemy.fusion
}

export function fusionStart(enemy) {
  if (!enemy) return
  enemy.fusion = true
  enemy.fusionT = FUSION.durationFrames
  enemy.fusionGlow = 0
}

export function fusionAdvance(enemy, steps = 1) {
  if (!enemy || !enemy.fusion) return
  enemy.fusionT -= steps
  if (enemy.fusionT <= 0) {
    enemy.fusion = false
    enemy.fusionT = 0
  } else {
    enemy.fusionGlow = Math.min(1, enemy.fusionGlow + 0.02 * steps)
  }
}

export function fusionGlow(enemy) {
  if (!enemy || !enemy.fusion) return 0
  return Math.min(1, enemy.fusionT / FUSION.durationFrames) * enemy.fusionGlow
}

