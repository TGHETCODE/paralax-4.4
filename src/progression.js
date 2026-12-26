/* ==========================================================================
   PARALLAX v4.0 // progression.js
   Single source of truth for sector / room / final-choice progression gates,
   state sanitising on save/load, checkpoint filtering and per-sector reset.
   ========================================================================== */

import { normalizeState, cloneState, ENDING_IDS } from './state.js'
import { riftFlags } from './data/rift-rooms.js'

export const FINAL_SECTOR = 'sector-09'

const COMBAT_RULES = {
  'sector-01': {
    gate: s => !!s.flags.switchOn
  },
  'sector-03': {
    gate: (s, lv) => !!s.runtime.dataFound && !!s.runtime.stationRestored && nodesAll(s, lv)
  },
  'sector-05': {
    gate: (s, lv) => pickupsAll(s, lv) && !!s.flags.dead_boss_sentinel,
    exit: s => !!s.flags.metSubject07,
    boss: 'boss_sentinel'
  },
  'sector-07': {
    gate: s => !!s.flags.relayA && !!s.flags.relayB,
    exit: s => echoWingComplete(s)
  },
  'sector-09': {
    gate: s => !!(s.flags.seal1 && s.flags.seal2 && s.flags.seal3),
    boss: 'boss_warden'
  }
}

function nodesAll(s, lv) {
  const need = lv?.quest?.nodes?.length || 0
  const arr = s.runtime?.nodesOn
  if (!Array.isArray(arr) || arr.length === 0) return false
  const count = need > 0 ? need : arr.length
  return arr.length >= count && arr.slice(0, count).every(Boolean)
}

function pickupsAll(s, lv) {
  const need = lv?.pickups?.length || 3
  const arr = s.runtime?.pickupsGot
  return Array.isArray(arr) && arr.length >= need && arr.slice(0, need).every(Boolean)
}

/**
 * True only when the Khu Echo was completed inside the minigame AND the code
 * was granted. When the nested echoWing object is absent/undefined (legacy or
 * checkpoint saves), the flat flags remain the source of truth instead of
 * being overwritten with false.
 */
export function echoWingComplete(state) {
  const f = state?.flags
  if (!f) return false
  const nestedDefined = typeof f.echoWing?.flags?.echoWingDone === 'boolean'
  if (nestedDefined) {
    return f.echoWing.flags.echoWingDone === true && f.echoWingDone === true && f.aldenCode === true
  }
  return f.echoWingDone === true && f.aldenCode === true
}

/** True when the Prism Wing (Observation Room) mirror puzzle is complete. */
export function prismWingComplete(state) {
  const f = state?.flags
  if (!f) return false
  const nested = f.prismWing?.flags
  const nestedVal =
    nested && typeof nested.prismWingDone === 'boolean'
      ? nested.prismWingDone
      : nested && typeof nested.prismSolved === 'boolean'
        ? nested.prismSolved
        : undefined
  if (nestedVal === false) return false
  return f.fpEchoSolved === true || f.prismWingDone === true || f.prismSolved === true
}

/**
 * Single source of truth for unlock flags (v4.9). Syncs the flat flags and the
 * nested wing objects in both directions at write and hydrate/load time:
 *   - Echo Wing: echoWingDone + aldenCode  <-> echoWing.flags.echoWingDone
 *   - Prism Wing: fpEchoSolved + prismWingDone + prismSolved
 *                 <-> prismWing.flags.prismWingDone / prismSolved
 * A nested value that is absent or undefined never overwrites a flat flag.
 */
export function deriveUnlockFlags(state) {
  const f = state?.flags
  if (!f || typeof f !== 'object') return state

  // Echo Wing
  const ew = f.echoWing
  const nestedEcho =
    ew && typeof ew === 'object' && ew.flags && typeof ew.flags === 'object' && typeof ew.flags.echoWingDone === 'boolean'
      ? ew.flags.echoWingDone
      : undefined
  if (nestedEcho !== undefined) {
    f.echoWingDone = nestedEcho
    f.aldenCode = nestedEcho
  } else if (f.echoWingDone === true && f.aldenCode === true) {
    if (!f.echoWing || typeof f.echoWing !== 'object' || Array.isArray(f.echoWing)) f.echoWing = {}
    if (!f.echoWing.flags || typeof f.echoWing.flags !== 'object' || Array.isArray(f.echoWing.flags)) {
      f.echoWing.flags = {}
    }
    f.echoWing.flags.echoWingDone = true
  }

  // Prism Wing (Observation Room / Phong Quan Sat)
  const pw = f.prismWing
  const nestedPrism =
    pw && typeof pw === 'object' && pw.flags && typeof pw.flags === 'object'
      ? typeof pw.flags.prismWingDone === 'boolean'
        ? pw.flags.prismWingDone
        : typeof pw.flags.prismSolved === 'boolean'
          ? pw.flags.prismSolved
          : undefined
      : undefined
  const prismDone =
    nestedPrism !== undefined
      ? nestedPrism
      : f.fpEchoSolved === true || f.prismWingDone === true || f.prismSolved === true
  f.fpEchoSolved = prismDone
  f.prismWingDone = prismDone
  f.prismSolved = prismDone
  if (prismDone) {
    if (!f.prismWing || typeof f.prismWing !== 'object' || Array.isArray(f.prismWing)) f.prismWing = {}
    if (!f.prismWing.flags || typeof f.prismWing.flags !== 'object' || Array.isArray(f.prismWing.flags)) {
      f.prismWing.flags = {}
    }
    f.prismWing.flags.prismWingDone = true
    f.prismWing.flags.prismSolved = true
  }
  return state
}

/** Backward-compatible alias: sync Echo flags (and Prism flags) both ways. */
export function normalizeEchoFlags(state) {
  return deriveUnlockFlags(state)
}

/** Backward-compatible alias for the Prism Wing normaliser. */
export function normalizePrismFlags(state) {
  return deriveUnlockFlags(state)
}

/** Every flag a rift room's switches can turn on (the room's mandatory objectives). */
export function requiredRiftFlags(level) {
  const r = level?.rift
  if (!r) return []
  const out = []
  for (const sw of r.switches || []) {
    if (sw.flag) out.push(sw.flag)
    for (const k of Object.keys(sw.flags || {})) out.push(k)
  }
  return [...new Set(out)]
}

export function missingRiftFlags(flags, level) {
  return requiredRiftFlags(level).filter(f => !flags?.[f])
}

function knownRiftFlags(level) {
  return new Set(riftFlags(level))
}

/** Expected gate state from real story flags, never from the stored gateOpen boolean. */
export function expectedGateOpen(state, level) {
  if (!level || level.kind !== 'combat') return false
  const rule = COMBAT_RULES[level.sectorId]
  if (!rule) return false
  return !!rule.gate(state, level)
}

/** Overwrite runtime.gateOpen from story flags. */
export function syncGateOpen(state, level) {
  if (!state?.runtime) return false
  state.runtime.gateOpen = expectedGateOpen(state, level)
  state.runtime.gateOpen = !!state.runtime.gateOpen
  return state.runtime.gateOpen
}

/** Final core can be used only with all seals lit and the Warden defeated. */
export function canUseFinalCore(state, level) {
  if (!level || level.kind !== 'combat' || level.sectorId !== FINAL_SECTOR || !level.finalCore) return false
  const rule = COMBAT_RULES[FINAL_SECTOR]
  return !!rule.gate(state, level) && !!state.flags['dead_' + rule.boss]
}

/** A non-final combat sector is complete only with core + mandatory flags + valid gate. */
export function canCompleteCombatSector(state, level) {
  if (!level || level.kind !== 'combat' || level.finalCore) return false
  const rule = COMBAT_RULES[level.sectorId]
  if (!rule) return false
  if (!state.runtime?.collected) return false
  if (!expectedGateOpen(state, level)) return false
  if (rule.exit && !rule.exit(state, level)) return false
  if (rule.boss && !state.flags['dead_' + rule.boss]) return false
  return true
}

function onExitPad(room, x, y) {
  const ex = room?.exit
  if (!ex) return false
  const hw = 9
  const hh = 9
  return x + hw > ex.x && x - hw < ex.x + ex.w && y + hh > ex.y && y - hh < ex.y + ex.h
}

/**
 * A rift room is complete only when its core, all switch objectives, the done
 * flag and every player standing on the exit pad agree.
 */
export function canCompleteRift(state, level, players = null) {
  if (!level || level.kind !== 'rift' || !level.rift) return false
  const flags = state?.flags || {}
  const coreKey = 'rift_' + level.sectorId + '_core'
  const doneKey = 'rift_' + level.sectorId + '_done'
  if (!flags[coreKey] || !flags[doneKey]) return false
  if (!state.runtime?.collected) return false
  if (missingRiftFlags(flags, level).length > 0) return false
  const room = level.rift
  if (Array.isArray(players) && players.length > 0) {
    return players.every(p => onExitPad(room, Number(p.x), Number(p.y)))
  }
  const pos = state.runtime?.positions || {}
  if (!onExitPad(room, Number(pos.p1?.x), Number(pos.p1?.y))) return false
  if (state.runtime?.coop && !onExitPad(room, Number(pos.p2?.x), Number(pos.p2?.y))) return false
  return true
}

/** Can the win screen advance to the next sector? */
export function canAdvanceSector(state, level, players = null) {
  if (!level) return false
  if (!state.runtime?.won) return false
  if (level.kind === 'rift') return canCompleteRift(state, level, players)
  if (level.finalCore) return false
  return canCompleteCombatSector(state, level)
}

/** Sanitise a rift room state: room flags, core/done sync, won flag. */
export function sanitizeRiftState(state, level) {
  const f = state.flags
  const known = knownRiftFlags(level)
  for (const key of Object.keys(f)) {
    if (/^r\d+_/.test(key)) {
      if (!known.has(key)) delete f[key]
      else f[key] = f[key] === true
    }
  }
  const coreKey = 'rift_' + level.sectorId + '_core'
  const doneKey = 'rift_' + level.sectorId + '_done'
  const core = f[coreKey] === true
  const missing = missingRiftFlags(f, level)
  const pos = state.runtime?.positions || {}
  const onPad1 = onExitPad(level.rift, Number(pos.p1?.x), Number(pos.p1?.y))
  const onPad2 = !state.runtime?.coop || onExitPad(level.rift, Number(pos.p2?.x), Number(pos.p2?.y))
  const validDone = core && missing.length === 0 && onPad1 && onPad2
  if (!core) {
    delete f[doneKey]
    state.runtime.collected = false
    state.runtime.won = false
  } else {
    f[coreKey] = true
    if (!validDone) delete f[doneKey]
    else f[doneKey] = true
    state.runtime.collected = true
    state.runtime.won = validDone
  }
  state.ending = null
  if (state.flags.finalIntent !== undefined) state.flags.finalIntent = null
  return state
}

/**
 * Sanitise any loaded/restored state for a level. This runs after save load,
 * checkpoint restore and level restore, so stale/wrong runtime flags cannot
 * open a gate, a door or the win screen.
 */
export function sanitizeStateForLevel(state, level) {
  if (!state) return state
  deriveUnlockFlags(state)
  if (!level) return state

  if (level.kind === 'rift') {
    return sanitizeRiftState(state, level)
  }

  state.runtime.gateOpen = expectedGateOpen(state, level)

  if (level.sectorId === FINAL_SECTOR) {
    const validEnding =
      typeof state.ending === 'string' &&
      ENDING_IDS.includes(state.ending) &&
      canUseFinalCore(state, level)
    if (validEnding) {
      state.runtime.collected = true
      state.runtime.won = true
    } else {
      state.ending = null
      state.flags.finalIntent = null
      state.runtime.collected = false
      state.runtime.won = false
    }
    return state
  }

  state.ending = null
  state.flags.finalIntent = null
  if (state.runtime.won && !canCompleteCombatSector(state, level)) {
    state.runtime.won = false
  }
  return state
}

/**
 * Turning-point snapshot filter. A checkpoint is valid only on the final
 * sector with the final core ready, and it may never carry ending flags,
 * final intent, collected or won from a future branch.
 */
export function sanitizeCheckpoint(rawState, finalLevel = null) {
  if (!rawState) return null
  // Work on an isolated copy so sanitising can never mutate the stored
  // snapshot or a caller's object before the merge into the live state.
  const s = normalizeState(cloneState(rawState))
  const lv = finalLevel || { sectorId: FINAL_SECTOR, kind: 'combat', finalCore: true, chapter: 4 }
  if (lv.sectorId !== FINAL_SECTOR || s.progress.sectorId !== FINAL_SECTOR) return null
  deriveUnlockFlags(s)
  s.ending = null
  s.flags.finalIntent = null
  s.runtime.collected = false
  s.runtime.won = false
  // v4.9: returning to the turning point restores both heroes at 100 HP.
  s.runtime.hp = [100, 100]
  s.runtime.gateOpen = expectedGateOpen(s, lv)
  if (!canUseFinalCore(s, lv)) return null
  if (!echoWingComplete(s)) return null
  return s
}

/**
 * Clear all per-sector progress flags and runtime fields. Story flags
 * (trust, promises, echoWing completion, terminal reads) are preserved.
 */
export function clearSectorProgress(state, level) {
  if (!state || !level) return state
  const f = state.flags
  const runtime = state.runtime

  if (level.kind === 'rift') {
    const valid = knownRiftFlags(level)
    for (const key of Object.keys(f)) {
      if (valid.has(key) || /^r\d+_/.test(key)) delete f[key]
    }
    delete f['rift_' + level.sectorId + '_core']
    delete f['rift_' + level.sectorId + '_done']
    runtime.collected = false
    runtime.won = false
    runtime.gateOpen = false
    state.ending = null
    if (f.finalIntent !== undefined) f.finalIntent = null
    return state
  }

  const chapterNo = (Number(level.chapter) || 0) + 1
  const re = new RegExp('^(dead|broke|plate|door|heal|bossintro)_c' + chapterNo + '_')
  const rule = COMBAT_RULES[level.sectorId]
  const bossId = rule?.boss || null
  for (const key of Object.keys(f)) {
    if (re.test(key)) delete f[key]
    else if (bossId && (key === 'dead_' + bossId || key === 'bossintro_' + bossId)) delete f[key]
  }
  // Relay / seal / barrier flags belong to the sector.
  for (const r of level.relays || []) if (r.flag) delete f[r.flag]
  for (const b of level.barriers || []) if (b.flag) delete f[b.flag]
  // Chapter 1 switch source flag.
  if (level.sectorId === 'sector-01') delete f.switchOn

  runtime.gateOpen = false
  runtime.collected = false
  runtime.won = false
  state.ending = null
  if (f.finalIntent !== undefined) f.finalIntent = null
  return state
}
