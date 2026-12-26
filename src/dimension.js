/* ==========================================================================
   PARALLAX // systems/dimension.js
   One shared world-shift cooldown per run (1 second, timestamp-based) and the
   Dimensional Prison seal that can override it. Co-op players share the same
   cooldown clock because they share one world.
   ========================================================================== */

import { gameState } from './state.js'

export const SHIFT_COOLDOWN = 1000 // ms

// Per-run clock. Reset on run start / level load so stale timers cannot carry
// into a new session.
export function createShiftClock() {
  return {
    allowedAt: 0,          // performance.now() when the next shift is legal
    prison: false          // Dimensional Prison seal
  }
}

export function defaultShiftClock() {
  return createShiftClock()
}

// Initialise / reset the canonical clock that main.js owns.
export function resetShiftClock() {
  if (!gameState.shiftClock) {
    gameState.shiftClock = createShiftClock()
  } else {
    gameState.shiftClock.allowedAt = 0
    gameState.shiftClock.prison = false
  }
}

// True when the player can shift right now (no cooldown AND no prison seal).
export function canShift(now) {
  const c = gameState.shiftClock
  if (!c) return true
  if (c.prison) return false
  if (now < c.allowedAt) return false
  return true
}

// Attempt a shift. Returns true only when the shift actually happens; rejected
// attempts (cooldown or prison) are not counted as a successful shift.
export function tryShift(now) {
  if (!canShift(now)) return false
  gameState.shiftClock.allowedAt = now + SHIFT_COOLDOWN
  return true
}

// How much cooldown remains (0..1), for the HUD cooldown ring.
export function cooldownRemaining(now) {
  const c = gameState.shiftClock
  if (!c) return 0
  if (c.prison) return 1    // visually "locked" by prison
  const remain = c.allowedAt - now
  if (remain <= 0) return 0
  return Math.min(1, remain / SHIFT_COOLDOWN)
}

// Why a shift was blocked, for UI / feedback. One of: 'ok' | 'cooldown' | 'prison'
export function shiftBlockReason(now) {
  const c = gameState.shiftClock
  if (!c) return 'ok'
  if (c.prison) return 'prison'
  if (now < c.allowedAt) return 'cooldown'
  return 'ok'
}

// Dimensional Prison seal. Used by the Warden ultimate and cleared on boss death
// / run reset. It overrides cooldown and blocks all shifts while active.
export function prisonSealOn() {
  if (!gameState.shiftClock) resetShiftClock()
  gameState.shiftClock.prison = true
}

export function prisonSealOff() {
  if (!gameState.shiftClock) resetShiftClock()
  gameState.shiftClock.prison = false
}

export function prisonActive() {
  return !!(gameState.shiftClock && gameState.shiftClock.prison)
}
