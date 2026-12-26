/* ==========================================================================
   PARALLAX v4.8 // levelProgress.js
   Persistent per-level completion (separate from the run save so a new game
   never erases which sectors the player has cleared) and the session-only
   admin unlock.

   - Cleared sectors are stored under their own localStorage key.
   - The admin code is checked exactly and is NEVER stored in the save file
     or in localStorage. Unlocking with it lasts only for the current page
     session (the caller keeps that flag in memory).
   ========================================================================== */

export const LEVELS_KEY = 'parallax-levels-v4'

/** Exact admin code. Never shown in UI text or error messages. */
export const ADMIN_UNLOCK_CODE = '/PARALAXX.VIP#'

function getStorage(storage) {
  if (storage) return storage
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function validIds(levelsOrIds) {
  if (!Array.isArray(levelsOrIds)) return []
  return levelsOrIds
    .map(l => (typeof l === 'string' ? l : l && l.sectorId))
    .filter(id => typeof id === 'string' && id.length > 0)
}

/** Keep only known sector ids, in order, no duplicates. */
export function normalizeClearedLevels(raw, levelsOrIds = null) {
  const valid = validIds(levelsOrIds)
  const allow = valid.length ? new Set(valid) : null
  const out = []
  const list = Array.isArray(raw) ? raw : []
  for (const id of list) {
    if (typeof id !== 'string' || !id || out.includes(id)) continue
    if (allow && !allow.has(id)) continue
    out.push(id)
  }
  return out
}

/** Read the persistent cleared list. Falls back to an empty list. */
export function loadClearedLevels(levelsOrIds = null, storage = null) {
  const store = getStorage(storage)
  if (!store) return []
  try {
    const parsed = JSON.parse(store.getItem(LEVELS_KEY) || 'null')
    const raw = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.cleared) ? parsed.cleared : []
    return normalizeClearedLevels(raw, levelsOrIds)
  } catch {
    return []
  }
}

/** Write the cleared list. Returns true on success. Never throws. */
export function saveClearedLevels(cleared, storage = null) {
  const store = getStorage(storage)
  if (!store) return false
  try {
    store.setItem(LEVELS_KEY, JSON.stringify({ version: 4, cleared: normalizeClearedLevels(cleared) }))
    return true
  } catch {
    return false
  }
}

/** Add one sector to the cleared list (mutates the array). True when added. */
export function markLevelCleared(cleared, sectorId, levelsOrIds = null) {
  if (!Array.isArray(cleared) || typeof sectorId !== 'string' || !sectorId) return false
  const valid = validIds(levelsOrIds)
  if (valid.length && !valid.includes(sectorId)) return false
  if (cleared.includes(sectorId)) return false
  cleared.push(sectorId)
  return true
}

/** Exact admin-code check (outer whitespace ignored, inner text exact). */
export function isAdminCode(code) {
  return String(code ?? '').trim() === ADMIN_UNLOCK_CODE
}

/**
 * Compute the state of every level.
 * Normally a level is open when it was cleared, or it is at/before the normal
 * frontier (the longest cleared run from the start, or the saved run
 * position). Scattered out-of-order clears (for example from an admin-only
 * jump) never open the levels before them. The admin unlock opens every level
 * for this session only.
 */
export function levelStatusList(levels, cleared = [], currentIndex = 0, adminUnlocked = false) {
  const list = Array.isArray(levels) ? levels : []
  const clearedSet = new Set(Array.isArray(cleared) ? cleared : [])
  let prefix = 0
  while (prefix < list.length && clearedSet.has(list[prefix]?.sectorId)) prefix++
  const cur = Number.isFinite(currentIndex)
    ? Math.min(list.length - 1, Math.max(0, currentIndex))
    : 0
  const frontier = Math.max(0, Math.min(list.length - 1, Math.max(prefix, cur)))
  return list.map((lv, index) => {
    const done = clearedSet.has(lv?.sectorId)
    const current = index === cur
    const unlocked = !!adminUnlocked || done || index <= frontier
    return { index, cleared: done, current, unlocked, locked: !unlocked }
  })
}
