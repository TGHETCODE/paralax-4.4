/* ==========================================================================
   PARALLAX // systems/jailer.js
   THE JAILER — boss combat overhaul tuning + Dimensional Prison ultimate.

   Pure data / small helpers shared by combat.js (AI), entities.js (art) and
   main.js (HUD). Nothing here touches the DOM or the DOM shell, so the skill
   table is easy to read and to test.
   ========================================================================== */

import { HARDCORE } from './hardcore.js'

/** Skill / ultimate tuning for the Warden overhaul. */
export const JAILER = Object.freeze({
  /* Skill 1 — Void Slash: fast void-energy cut with a lingering streak. */
  voidSlash: {
    wind: 30,          // anticipation frames (phase 1 / normal)
    gap: 14,           // extra beams in a multi-slash
    len: 300,          // reach of the cut (long void crescent)
    span: 1.15,        // cone of the cut (radians)
    half: 34,          // core lane half-width
    recover: 14,
    dmg: [20, 22, 26, 30] // by Warden stage (1..4)
  },
  /* Skill 2 — Phantom Rush: up to 3 homing dashes + ground shockwave. */
  phantomRush: {
    wind: 24,
    dash: 14,          // frames per dash
    speed: 8.6,
    hcSpeed: 9.6,
    dashes: 3,
    hcDashes: 4,
    gap: 6,            // re-aim gap between dashes
    shockR: 78,
    shockDmg: [18, 20, 24, 28]
  },
  /* Skill 3 — Chain Execution: telegraphed chains rise and root the target. */
  chain: {
    wind: 44,
    gap: 9,
    r: 42,
    root: 44,          // frames of rooted feet on hit
    hcRoot: 56,
    life: 62,          // visual lifetime of a risen chain
    dmg: [14, 16, 18, 22]
  },
  /* Ultimate — DIMENSIONAL PRISON: charge, confinement, collapse. */
  prison: {
    charge: 66,
    hcCharge: HARDCORE.prisonCharge,
    active: 600,
    hcActive: HARDCORE.prisonLife,
    collapse: 46,
    cd: 840,
    hcCd: HARDCORE.prisonCd,
    maxUses: 2,
    hcMaxUses: HARDCORE.prisonMaxUses,
    riftR: 52,
    riftWind: 58,
    riftDmg: 14,
    firstDelay: 300,   // frames before the first ultimate is primed
    arenaR: 250        // visual radius of the barrier around the Warden
  }
})

/** Void Slash damage for a Warden stage (1..4). */
export function voidSlashDmg(stage) {
  const t = JAILER.voidSlash.dmg
  return t[Math.max(0, Math.min(t.length - 1, (stage | 0) - 1))]
}

/** Phantom Rush shockwave damage for a Warden stage (1..4). */
export function phantomRushDmg(stage) {
  const t = JAILER.phantomRush.shockDmg
  return t[Math.max(0, Math.min(t.length - 1, (stage | 0) - 1))]
}

/** Chain Execution damage for a Warden stage (1..4). */
export function chainDmg(stage) {
  const t = JAILER.chain.dmg
  return t[Math.max(0, Math.min(t.length - 1, (stage | 0) - 1))]
}

/** Can the Warden start Dimensional Prison right now? */
export function canStartPrison(e, hc = false) {
  if (!e || e.dead || e.jailerExecution !== undefined) return false
  if (e.prisonActive) return false
  if (e.state === 'phaseup' || e.state === 'shift' || e.state === 'prisonCharge' || e.state === 'prisonCollapse') return false
  if ((e.phase || 1) < 2) return false
  const max = hc ? JAILER.prison.hcMaxUses : JAILER.prison.maxUses
  if ((e.prisonUses || 0) >= max) return false
  return (e.prisonCd || 0) <= 0
}

export function prisonChargeFrames(hc = false) {
  return hc ? JAILER.prison.hcCharge : JAILER.prison.charge
}

export function prisonLifeFrames(hc = false) {
  return hc ? JAILER.prison.hcActive : JAILER.prison.active
}

export function prisonCooldownFrames(hc = false) {
  return hc ? JAILER.prison.hcCd : JAILER.prison.cd
}

/** Is the Warden's barrier currently active (charge, held or collapsing)? */
export function prisonBarrierActive(e) {
  if (!e) return false
  return !!(e.prisonActive || e.state === 'prisonCharge' || e.state === 'prisonCollapse')
}

/** Number of chain markers for a stage / hardcore run. */
export function chainTargetCount(stage, hc = false, berserk = false) {
  const base = berserk ? 4 : stage >= 3 ? 3 : 2
  return base + (hc ? 1 : 0)
}

/** Number of Void Slash cuts. */
export function voidSlashCount(stage, hc = false, berserk = false) {
  return (berserk || stage >= 4 ? 2 : stage >= 3 ? 2 : 1) + (hc && stage >= 2 ? 1 : 0)
}

/** Dash count for Phantom Rush. */
export function rushDashCount(hc = false) {
  return hc ? JAILER.phantomRush.hcDashes : JAILER.phantomRush.dashes
}

/** Skill sequence extension indices (always appended after the legacy table). */
export const WARDEN_EXTRA_SEQ = Object.freeze({
  1: ['voidslash', 'phantomrush', 'chain'],
  2: ['voidslash', 'phantomrush', 'chain'],
  3: ['chain', 'voidslash', 'phantomrush'],
  4: ['phantomrush', 'chain', 'voidslash']
})

/** States that belong to the overhauled combat loop. */
export const WARDEN_NEW_STATES = Object.freeze([
  'voidslash', 'phantomrush', 'chain', 'prisonCharge', 'prisonCollapse'
])
