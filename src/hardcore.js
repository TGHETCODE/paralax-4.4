/* ==========================================================================
   PARALLAX // systems/hardcore.js
   HARDCORE — NIGHTMARE PROTOCOL tuning. One source of truth for the
   difficulty multipliers. Reads the run flag (game.flags.hc) so a reset or a
   new run can never leak hardcore rules into a normal run.
   ========================================================================== */

import { game } from './state.js'

export const HARDCORE = Object.freeze({
  enemySpeed: 1.18,   // melee enemies close in faster
  enemyCd: 0.78,      // shorter rest between enemy attacks
  enemyDmg: 1.22,     // every enemy hit hurts more (applied in hurtPlayer)
  bossWind: 0.86,     // Warden wind-ups are shorter (still readable)
  bossFast: 0.88,     // Warden skill loop runs faster
  bossCd: 0.78,       // Warden hover wait is shorter
  healMul: 0.55,      // legacy scaling helper (heal stations now use raw +100)
  reviveHp: 100,      // v4.9: co-op revive restores the standardized 100 HP
  orbChance: 0.7,     // fewer healing orbs drop
  enrageAt: 0.15,     // final hardcore enrage threshold
  prisonMaxUses: 3,   // Dimensional Prison uses per fight (normal: 2)
  prisonCd: 600,      // frames between prisons (normal: 840)
  prisonCharge: 46,   // charge frames (normal: 66)
  prisonLife: 720     // active frames (normal: 600)
})

export function isHardcore() {
  return !!(game && game.flags && game.flags.hc)
}

export function hcEnemySpeed() {
  return isHardcore() ? HARDCORE.enemySpeed : 1
}

export function hcCdMul() {
  return isHardcore() ? HARDCORE.enemyCd : 1
}

/** Scale a raw damage value for hardcore runs. */
export function hcDamage(dmg) {
  if (!(dmg > 0)) return dmg
  return isHardcore() ? Math.round(dmg * HARDCORE.enemyDmg) : dmg
}

/** Scale a wind-up frame count (never below a readable minimum). */
export function hcWind(frames, min = 16) {
  const f = Math.round(frames)
  if (!isHardcore()) return f
  return Math.max(min, Math.round(f * HARDCORE.bossWind))
}

export function hcHeal(amount) {
  if (!(amount > 0)) return amount
  return isHardcore() ? Math.max(1, Math.round(amount * HARDCORE.healMul)) : amount
}

export function hcReviveHp() {
  // v4.9 heal standardization: every revive restores 100 HP.
  return HARDCORE.reviveHp
}

export function hcOrbChance(chance) {
  return isHardcore() ? chance * HARDCORE.orbChance : chance
}

/** Warden enrage in hardcore: active only under the final HP threshold. */
export function hcBossEnraged(e) {
  return !!(isHardcore() && e && !e.dead && e.hp > 0 && e.hp <= e.maxHp * HARDCORE.enrageAt)
}

export function hcBossStageLabel(e) {
  if (!e) return ''
  if (e.phase >= 4) return 'ABSOLUTE PRISON // DARK FORM'
  if (e.phase === 3) return 'ABSOLUTE PRISON'
  if (e.phase === 2) return 'UNCHAINED'
  return 'THE WARDEN'
}
