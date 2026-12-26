/* ==========================================================================
   PARALLAX — THE FRACTURED REALITY (v4.0 FLAGSHIP)
   src/state.js — Step 1: state schema, v2/v3 -> v4 save migration,
   hidden stats, conditions/effects, persistent archive, ending resolver.

   Design rules:
   - One plain-JSON state object (`gameState`) holds everything a save needs.
   - Every normalizer is total: bad, missing or NaN input becomes a safe default.
   - `evaluateEnding(state)` is a pure function. It follows the priority order
     from the design spec, so no branch can shadow an earlier one.

   State shape (version 4):
   {
     version: 4,
     progress: { chapter, sectorId, world, coop, riftMode, elapsed },
     combat:   { remnantsSpared, remnantsEliminated, bossesDefeated, revivesUsed },
     stats:    { trust: { echo, nova, alden, subject07, observer },
                 humanity, stability, truth, paradox, bond },
     flags:    { observerMarks, finalIntent, ...boolean story flags },
     names:    { p1, p2 },              // player-typed names; defaults are examples
     runtime:  { gateOpen, collected, won, dataFound, stationRestored,
                 nodesOn, pickupsGot, coopGot, positions, hp },
     ending, started, history[], log[]
   }
   ========================================================================== */

export const SAVE_VERSION = 4
export const SAVE_KEY = 'parallax-save-v4'
export const META_KEY = 'parallax-archive-v4'
export const CHECKPOINT_KEY = 'parallax-checkpoint-v4'
export const LEGACY_SAVE_KEYS = ['parallax-save-v3', 'parallax-save-v2']
export const LEGACY_META_KEYS = ['parallax-archive-v3', 'parallax-archive-v2']

export const CHAPTER_COUNT = 5
export const MAX_NAME_LENGTH = 12
export const TRUST_KEYS = ['echo', 'nova', 'alden', 'subject07', 'observer']
export const STAT_KEYS = ['humanity', 'stability', 'truth', 'paradox', 'bond']

/** Example names only. The new-game screen lets each player type their own. */
export const DEFAULT_NAMES = Object.freeze({ p1: 'KAI', p2: 'MIRA' })

/** Boolean story flags. `observerMarks` (counter) and `finalIntent` (string) are separate. */
export const BOOLEAN_FLAGS = Object.freeze([
  'observerContact',
  'knowsAldenMotivation',
  'knowsEchoOrigin',
  'knowsObserverTruth',
  'subject07Promise',
  'novaTookMemory',
  'novaReturned',
  'blamedNova',
  'knowEchoLie',
  'acceptedEchoNarrative',
  'reportedVoice',
  'listenedVoice',
  'ch2HeardBoth',
  'labOpened'
])

/* Every ending id the resolver can return. The design list has 10 rules,
   but rule 10 splits into two distinct endings (false_reality and collapse),
   so the archive tracks 11 ids. */
export const ENDING_ORDER = Object.freeze([
  'a_new_dawn',
  'true_parallax',
  'twin_light',
  'two_worlds_one_hand',
  'echo_beyond',
  'the_observer',
  'sacrifice',
  'betrayal',
  'paradox',
  'false_reality',
  'collapse'
])
export const ENDING_IDS = ENDING_ORDER

export const RIFT_MODES = Object.freeze(['shared', 'split'])

/* -------------------------------------------------------------------------- */
/*  Small safe-value helpers                                                  */
/* -------------------------------------------------------------------------- */

function isObj(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n))
}

/** Finite number from a number or a non-empty numeric string, else fallback. */
function toFinite(value, fallback) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : fallback
  }
  return fallback
}

function toClamped(value, min, max, fallback) {
  return clamp(toFinite(value, fallback), min, max)
}

function toNonNegInt(value, fallback = 0) {
  return Math.floor(clamp(toFinite(value, fallback), 0, 1e9))
}

function toPosInt(value, fallback = 0) {
  return Math.floor(Math.max(0, toFinite(value, fallback)))
}

/* -------------------------------------------------------------------------- */
/*  Defaults                                                                  */
/* -------------------------------------------------------------------------- */

export function freshTrust() {
  return { echo: 1, nova: 0, alden: 0, subject07: 0, observer: 0 }
}

export function freshStats() {
  return {
    trust: freshTrust(),
    humanity: 5,
    stability: 5,
    truth: 0,
    paradox: 0,
    bond: 0
  }
}

export function freshFlags() {
  const flags = { observerMarks: 0, finalIntent: null }
  for (const key of BOOLEAN_FLAGS) flags[key] = false
  return flags
}

export function freshCombat() {
  return { remnantsSpared: 0, remnantsEliminated: 0, bossesDefeated: 0, revivesUsed: 0 }
}

export function freshNames() {
  return { p1: DEFAULT_NAMES.p1, p2: DEFAULT_NAMES.p2 }
}

export function freshRuntime() {
  return {
    gateOpen: false,
    collected: false,
    won: false,
    dataFound: false,
    stationRestored: false,
    nodesOn: [],
    pickupsGot: [],
    coopGot: [false, false],
    positions: { p1: { x: 90, y: 290 }, p2: { x: 60, y: 330 } },
    hp: [100, 100]
  }
}

/** Clean a player-typed name: printable, single-spaced, trimmed, max 12 chars. */
export function sanitizeName(raw, fallback = '') {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH)
    .trim()
  return cleaned || fallback
}

/* -------------------------------------------------------------------------- */
/*  Normalizers (total: never throw, never return NaN/undefined)              */
/* -------------------------------------------------------------------------- */

function normalizeStats(raw) {
  const base = freshStats()
  const src = isObj(raw) ? raw : {}
  const trustSrc = isObj(src.trust) ? src.trust : {}
  const trust = {}
  // Trust can go negative (v3 behaviour: -5..5). Visibility stats are 0..10.
  for (const key of TRUST_KEYS) {
    trust[key] = clamp(toFinite(trustSrc[key], base.trust[key]), -5, 5)
  }
  return {
    trust,
    humanity: toClamped(src.humanity, 0, 10, base.humanity),
    stability: toClamped(src.stability, 0, 10, base.stability),
    truth: toClamped(src.truth, 0, 10, base.truth),
    paradox: toClamped(src.paradox, 0, 10, base.paradox),
    bond: toClamped(src.bond, 0, 10, base.bond)
  }
}

function normalizeFlags(rawFlags, rawFinalIntent) {
  const flags = freshFlags()
  const src = isObj(rawFlags) ? rawFlags : {}
  // Keep extra story flags from old saves (read_log01, dead_boss_*, seal1, ...).
  Object.assign(flags, src)

  for (const key of BOOLEAN_FLAGS) flags[key] = !!src[key]
  flags.observerMarks = toNonNegInt(src.observerMarks, 0)

  const intent = src.finalIntent !== undefined ? src.finalIntent : rawFinalIntent
  flags.finalIntent = typeof intent === 'string' && intent.trim() ? intent.trim() : null
  return flags
}

function normalizeNames(raw) {
  const src = isObj(raw) ? raw : {}
  const p1 = src.p1 ?? src.player1 ?? (Array.isArray(raw) ? raw[0] : undefined)
  const p2 = src.p2 ?? src.player2 ?? (Array.isArray(raw) ? raw[1] : undefined)
  return {
    p1: sanitizeName(p1, DEFAULT_NAMES.p1),
    p2: sanitizeName(p2, DEFAULT_NAMES.p2)
  }
}

function normalizeCombat(rawCombat, rawFlags, rawTop) {
  const base = freshCombat()
  const c = isObj(rawCombat) ? rawCombat : {}
  const f = isObj(rawFlags) ? rawFlags : {}

  let bosses = c.bossesDefeated ?? rawTop.bossesDefeated
  if (Array.isArray(bosses)) bosses = bosses.length
  if (bosses === undefined || bosses === null) {
    // Legacy v2/v3 saves only had per-boss flags such as dead_boss_sentinel.
    bosses = Object.keys(f).filter(k => k.startsWith('dead_boss_') && f[k]).length
  }

  return {
    remnantsSpared: toNonNegInt(c.remnantsSpared ?? rawTop.remnantsSpared ?? f.mercy, base.remnantsSpared),
    remnantsEliminated: toNonNegInt(
      c.remnantsEliminated ?? rawTop.remnantsEliminated ?? f.kills,
      base.remnantsEliminated
    ),
    bossesDefeated: toNonNegInt(bosses, base.bossesDefeated),
    revivesUsed: toNonNegInt(c.revivesUsed ?? rawTop.revivesUsed, base.revivesUsed)
  }
}

function normalizePoint(raw, fallback) {
  const src = isObj(raw) ? raw : {}
  return {
    x: toFinite(src.x, fallback.x),
    y: toFinite(src.y, fallback.y)
  }
}

function normalizeRuntime(rawRuntime, rawTop, rawPlayers) {
  const base = freshRuntime()
  const r = isObj(rawRuntime) ? rawRuntime : {}
  const coopGotSrc = Array.isArray(r.coopGot) ? r.coopGot : Array.isArray(rawTop.coopGot) ? rawTop.coopGot : []
  const nodesOn = Array.isArray(r.nodesOn) ? r.nodesOn : Array.isArray(rawTop.nodesOn) ? rawTop.nodesOn : []
  const pickupsGot = Array.isArray(r.pickupsGot)
    ? r.pickupsGot
    : Array.isArray(rawTop.pickupsGot)
      ? rawTop.pickupsGot
      : []

  // Positions: v4 runtime.positions -> DEMO v3 players[] -> V3 player/p2.
  const legacyP1 = Array.isArray(rawPlayers) ? rawPlayers[0] : rawTop.player
  const legacyP2 = Array.isArray(rawPlayers) ? rawPlayers[1] : rawTop.p2
  const posSrc = isObj(r.positions) ? r.positions : {}

  const hpSrc = Array.isArray(r.hp) ? r.hp : Array.isArray(rawTop.hp) ? rawTop.hp : []
  // DEMO v3 saves keep each player's HP on the player entry itself.
  const legacyHp = Array.isArray(rawPlayers) ? rawPlayers.map(p => (isObj(p) ? p.hp : undefined)) : []
  const hp0 = hpSrc.length ? hpSrc[0] : legacyHp[0]
  const hp1 = hpSrc.length ? hpSrc[1] : legacyHp[1]

  return {
    gateOpen: !!(r.gateOpen ?? rawTop.gateOpen),
    collected: !!(r.collected ?? rawTop.collected),
    won: !!(r.won ?? rawTop.won),
    dataFound: !!(r.dataFound ?? rawTop.dataFound),
    stationRestored: !!(r.stationRestored ?? rawTop.stationRestored),
    nodesOn: nodesOn.map(Boolean),
    pickupsGot: pickupsGot.map(Boolean),
    coopGot: [!!coopGotSrc[0], !!coopGotSrc[1]],
    positions: {
      p1: normalizePoint(posSrc.p1 ?? legacyP1, base.positions.p1),
      p2: normalizePoint(posSrc.p2 ?? legacyP2, base.positions.p2)
    },
    hp: [toClamped(hp0, 0, 100, base.hp[0]), toClamped(hp1, 0, 100, base.hp[1])]
  }
}

/**
 * Normalize any save/state object into a complete v4 state.
 * Accepts a v4 envelope ({ version: 4, state }), a v4 state, or a legacy
 * v2/v3 snapshot. Missing or corrupt fields fall back to safe defaults.
 */
export function normalizeState(raw) {
  const envelope = isObj(raw) && raw.version === SAVE_VERSION && isObj(raw.state) ? raw.state : raw
  const src = isObj(envelope) ? envelope : {}

  // v4 states keep progress nested; v2/v3 snapshots keep it at top level.
  const progress = isObj(src.progress) ? src.progress : {}

  // Legacy DEMO saves carry chapter 5..8 (old Chapter 2). Keep 5 core chapters,
  // but remember the old sector number in sectorId.
  const rawChapter = Math.floor(toFinite(progress.chapter ?? src.chapter, 0))
  const chapter = clamp(rawChapter, 0, CHAPTER_COUNT - 1)
  const rawSector = progress.sectorId ?? src.sectorId
  const sectorId =
    typeof rawSector === 'string' && rawSector.trim()
      ? rawSector.trim()
      : 'sector-' + String(Math.max(0, rawChapter) + 1).padStart(2, '0')

  const rawFlags = isObj(src.flags) ? { ...src.flags } : {}
  // DEMO v3 kept finalIntent top-level; v3 kept it in flags only.
  if (rawFlags.finalIntent === undefined && src.finalIntent !== undefined) {
    rawFlags.finalIntent = src.finalIntent
  }
  // Older saves kept bond as a counter flag. Move it to stats.bond.
  const statsSrc = isObj(src.stats) ? { ...src.stats } : {}
  if (statsSrc.bond === undefined && rawFlags.bond !== undefined) {
    statsSrc.bond = rawFlags.bond
  }

  return {
    version: SAVE_VERSION,
    progress: {
      chapter,
      sectorId,
      world: src.world === 1 || progress.world === 1 ? 1 : 0,
      coop: !!(src.coop ?? progress.coop),
      riftMode: (src.riftMode ?? progress.riftMode) === 'split' ? 'split' : 'shared',
      elapsed: Math.max(0, toFinite(src.elapsed ?? progress.elapsed, 0))
    },
    combat: normalizeCombat(src.combat, rawFlags, src),
    stats: normalizeStats(statsSrc),
    flags: normalizeFlags(rawFlags, src.finalIntent),
    names: normalizeNames(src.names),
    runtime: normalizeRuntime(src.runtime, src, src.players),
    ending: typeof src.ending === 'string' && src.ending ? src.ending : null,
    started: !!src.started,
    history: Array.isArray(src.history) ? src.history.filter(isObj).slice(-140) : [],
    log: Array.isArray(src.log) ? src.log.filter(isObj).slice(-80) : []
  }
}

/** Build a brand-new run state. `overrides` are merged before normalization. */
export function createInitialState(overrides = {}) {
  const o = isObj(overrides) ? overrides : {}
  return normalizeState({
    version: SAVE_VERSION,
    progress: { chapter: 0, sectorId: 'sector-01', world: 0, coop: false, riftMode: 'shared', elapsed: 0 },
    ...o,
    names: { ...freshNames(), ...(isObj(o.names) ? o.names : {}) }
  })
}

/** The live run. Modules read and mutate this object through the helpers below. */
export const gameState = createInitialState()

/** Reset a run in place (keeps the same object reference). Names stay unless replaced. */
export function resetRun(target = gameState, opts = {}) {
  const keepNames = opts.keepNames !== false
  const names = keepNames ? normalizeNames(target?.names) : freshNames()
  const fresh = createInitialState({ names })
  for (const key of Object.keys(target)) delete target[key]
  Object.assign(target, fresh)
  return target
}

/** Set one player's display name (slot 'p1' | 'p2'). Returns the clean name. */
export function setPlayerName(state, slot, raw) {
  if (!state || !isObj(state.names) || (slot !== 'p1' && slot !== 'p2')) return ''
  const clean = sanitizeName(raw, DEFAULT_NAMES[slot])
  state.names[slot] = clean
  return clean
}

/** Name of a player slot, with a safe fallback if the state is damaged. */
export function playerName(state, slot) {
  const key = slot === 'p2' ? 'p2' : 'p1'
  return sanitizeName(state?.names?.[key], DEFAULT_NAMES[key])
}

/* -------------------------------------------------------------------------- */
/*  Conditions, effects, derived checks                                       */
/* -------------------------------------------------------------------------- */

/**
 * Data-driven condition check.
 * cond examples:
 *   { flags: ['a'], notFlags: ['b'], flagEq: { x: 'y' } }
 *   { trust: { nova: 2 }, maxTrust: { echo: 0 } }
 *   { stats: { truth: 5, bond: 4 }, maxStats: { paradox: 4 } }
 *   { combat: { remnantsSpared: 3 }, maxCombat: { ... } }
 *   { marks: 3 }, { intent: 'sync' }, { any: [...] }, { not: ... }, function(state)
 * Arrays mean AND. `cond` may also be a function (state) => boolean.
 */
export function checkCond(state, cond) {
  if (cond === undefined || cond === null) return true
  if (typeof cond === 'function') return !!cond(state)
  if (Array.isArray(cond)) return cond.every(c => checkCond(state, c))
  if (!isObj(cond)) return !!cond

  const s = normalizeState(state)
  const f = s.flags

  if (cond.any && !cond.any.some(c => checkCond(s, c))) return false
  if (cond.all && !cond.all.every(c => checkCond(s, c))) return false
  if (cond.not && checkCond(s, cond.not)) return false

  if (cond.flags && !cond.flags.every(k => !!f[k])) return false
  if (cond.notFlags && cond.notFlags.some(k => !!f[k])) return false
  if (isObj(cond.flagEq)) {
    for (const [k, v] of Object.entries(cond.flagEq)) {
      if (f[k] !== v) return false
    }
  }
  if (cond.intent !== undefined && f.finalIntent !== cond.intent) return false
  if (cond.trust && !Object.entries(cond.trust).every(([k, v]) => (s.stats.trust[k] ?? 0) >= v)) {
    return false
  }
  if (cond.maxTrust && !Object.entries(cond.maxTrust).every(([k, v]) => (s.stats.trust[k] ?? 0) <= v)) {
    return false
  }
  if (cond.stats && !Object.entries(cond.stats).every(([k, v]) => (s.stats[k] ?? 0) >= v)) {
    return false
  }
  if (cond.maxStats && !Object.entries(cond.maxStats).every(([k, v]) => (s.stats[k] ?? 0) <= v)) {
    return false
  }
  if (isObj(cond.combat)) {
    if (!Object.entries(cond.combat).every(([k, v]) => (s.combat[k] ?? 0) >= v)) return false
  }
  if (isObj(cond.maxCombat)) {
    if (!Object.entries(cond.maxCombat).every(([k, v]) => (s.combat[k] ?? 0) <= v)) return false
  }
  if (cond.marks !== undefined && f.observerMarks < cond.marks) return false
  return true
}

/**
 * Apply a dialogue/level effect to a state.
 * fx examples:
 *   { trust: { echo: 1, nova: -1 }, stats: { truth: 1, bond: 1, humanity: -1 },
 *     flags: { metNova: true, finalIntent: 'sync' }, inc: { observerMarks: 1 },
 *     combat: { remnantsSpared: 1 } }
 * Trust is clamped to -5..5, visibility stats to 0..10, counters to >= 0.
 */
export function applyEffects(state, fx) {
  if (!state || !isObj(fx)) return state
  const stats = state.stats
  const flags = state.flags
  if (!isObj(stats) || !isObj(flags)) return state

  if (isObj(fx.trust)) {
    for (const [k, v] of Object.entries(fx.trust)) {
      if (TRUST_KEYS.includes(k)) {
        const base = toFinite(stats.trust?.[k], 0)
        stats.trust[k] = clamp(base + toFinite(v, 0), -5, 5)
      }
    }
  }
  if (isObj(fx.stats)) {
    for (const [k, v] of Object.entries(fx.stats)) {
      if (STAT_KEYS.includes(k)) {
        stats[k] = clamp(toFinite(stats[k], 0) + toFinite(v, 0), 0, 10)
      }
    }
  }
  if (isObj(fx.flags)) {
    for (const [k, v] of Object.entries(fx.flags)) {
      if (k === 'observerMarks') flags.observerMarks = toNonNegInt(v, 0)
      else if (k === 'finalIntent') flags.finalIntent = typeof v === 'string' && v ? v : null
      else if (BOOLEAN_FLAGS.includes(k)) flags[k] = !!v
      else flags[k] = v
    }
  }
  if (isObj(fx.inc)) {
    for (const [k, v] of Object.entries(fx.inc)) {
      const next = toFinite(flags[k], 0) + toFinite(v, 0)
      flags[k] = k === 'observerMarks' ? toNonNegInt(next, 0) : next
    }
  }
  if (isObj(fx.combat) && isObj(state.combat)) {
    for (const k of ['remnantsSpared', 'remnantsEliminated', 'bossesDefeated', 'revivesUsed']) {
      if (fx.combat[k] !== undefined) {
        state.combat[k] = Math.max(0, Math.floor(toFinite(state.combat[k], 0) + toFinite(fx.combat[k], 0)))
      }
    }
  }
  return state
}

/**
 * Register an observer glyph once. Returns the new mark count, or 0 if already found.
 * The counter is capped at the five real hidden symbols: every pickup counts
 * once, never twice, and a damaged save can never push it past 5/5.
 */
export function addObserverMark(state, id) {
  if (!state || !isObj(state.flags) || typeof id !== 'string' || !id || state.flags[id] === true) return 0
  state.flags[id] = true
  const found = Object.keys(state.flags).filter(k => /^mark\d+$/.test(k) && state.flags[k] === true).length
  const prev = toNonNegInt(state.flags.observerMarks, 0)
  state.flags.observerMarks = Math.min(5, Math.max(prev + 1, found))
  applyEffects(state, { trust: { observer: 1 }, stats: { truth: 1, paradox: 1 } })
  return state.flags.observerMarks
}

/**
 * Secret third path (TRUE PARALLAX, no memory wipe). The exact conditions:
 * Truth >= 7, at least 3 hidden marks, Nova >= 2, ECHO >= 1, lab 07 opened
 * (labOpened), promise made to Subject 07 (subject07Promise) and the origin
 * of ECHO is known (knowsEchoOrigin).
 */
export function canThirdPath(state) {
  const s = normalizeState(state)
  return (
    s.stats.truth >= 7 &&
    s.flags.observerMarks >= 3 &&
    s.stats.trust.nova >= 2 &&
    s.stats.trust.echo >= 1 &&
    s.flags.labOpened &&
    s.flags.subject07Promise &&
    s.flags.knowsEchoOrigin
  )
}

/** Co-op ending requirements without the final intent (used to show the choice). */
export function twinPossible(state) {
  const s = normalizeState(state)
  return (
    s.progress.coop === true &&
    s.stats.bond >= 4 &&
    s.combat.remnantsSpared >= 3 &&
    s.stats.truth >= 4
  )
}

/** Co-op ending gate (TWIN LIGHT), including the chosen final intent. */
export function twinReady(state) {
  const s = normalizeState(state)
  return twinPossible(s) && s.flags.finalIntent === 'coop_together'
}

/** Nova's betrayal condition, exactly as written in the ending rules. */
export function novaBetrayed(state) {
  const s = normalizeState(state)
  return !!(s.flags.novaTookMemory && (s.stats.trust.nova <= 1 || s.flags.blamedNova))
}

/* -------------------------------------------------------------------------- */
/*  Ending resolver — strict priority order (declarative rule table)          */
/* -------------------------------------------------------------------------- */

function endingContext(s) {
  const stats = s.stats
  const trust = stats.trust
  const f = s.flags
  return {
    stats,
    trust,
    flags: f,
    intent: f.finalIntent,
    betrayedByNova: !!(f.novaTookMemory && (trust.nova <= 1 || f.blamedNova)),
    voiceEvidence: !!(f.reportedVoice || f.listenedVoice || trust.echo >= 2 || stats.truth >= 7),
    wantsBridge: f.finalIntent === 'ch2_bridge'
  }
}

/**
 * Ordered predicate table. Each rule runs from the most specific ending to
 * the default branches; the first rule that returns an id wins. Closed
 * branches return their miss ending directly, exactly like the design spec:
 *   1. twin_light          coop + bond>=4 + spared>=3 + truth>=4 + intent coop_together
 *   2. true_parallax       intent sync + canThirdPath() (miss: paradox>=6 ? paradox : collapse)
 *   3. the_observer        intent observer + marks>=5 + observerContact (miss: false_reality)
 *   4. sacrifice           intent stay + nova>=1 + humanity>=4 + stability>=2
 *                          (Nova betrayal -> betrayal; other miss -> collapse)
 *   5. two_worlds_one_hand intent ch2_bridge + (coop | ch2HeardBoth | listenedVoice)
 *   6. echo_beyond         intent ch2_echo (or unfilled ch2_bridge) + evidence (miss: false_reality)
 *   7. betrayal            Nova betrayal (any other intent) or (knowEchoLie + echo trust<=0)
 *   8. paradox             intent loop or paradox>=8
 *   9. a_new_dawn          (ch2_anchor + nova>=1 + stability>=3) or
 *                          (echo>=2 + stability>=4 + humanity>=3)
 *  10. false_reality       truth<=4 or acceptedEchoNarrative
 *      collapse           everything else
 */
export const ENDING_RULES = Object.freeze([
  {
    id: 'twin_light',
    priority: 1,
    match(s, c) {
      return (
        s.progress.coop === true &&
        c.stats.bond >= 4 &&
        s.combat.remnantsSpared >= 3 &&
        c.stats.truth >= 4 &&
        c.intent === 'coop_together'
      )
        ? 'twin_light'
        : null
    }
  },
  {
    id: 'true_parallax',
    priority: 2,
    match(s, c) {
      if (c.intent !== 'sync') return null
      if (canThirdPath(s)) return 'true_parallax'
      return c.stats.paradox >= 6 ? 'paradox' : 'collapse'
    }
  },
  {
    id: 'the_observer',
    priority: 3,
    match(s, c) {
      if (c.intent !== 'observer') return null
      return c.flags.observerMarks >= 5 && c.flags.observerContact ? 'the_observer' : 'false_reality'
    }
  },
  {
    id: 'sacrifice',
    priority: 4,
    match(s, c) {
      if (c.intent !== 'stay') return null
      if (c.betrayedByNova) return 'betrayal'
      return c.trust.nova >= 1 && c.stats.humanity >= 4 && c.stats.stability >= 2 ? 'sacrifice' : 'collapse'
    }
  },
  {
    id: 'two_worlds_one_hand',
    priority: 5,
    match(s, c) {
      if (!c.wantsBridge) return null
      return s.progress.coop || c.flags.ch2HeardBoth || c.flags.listenedVoice ? 'two_worlds_one_hand' : null
    }
  },
  {
    id: 'echo_beyond',
    priority: 6,
    match(s, c) {
      if (c.intent !== 'ch2_echo' && !c.wantsBridge) return null
      return c.voiceEvidence ? 'echo_beyond' : 'false_reality'
    }
  },
  {
    id: 'betrayal',
    priority: 7,
    match(s, c) {
      return c.betrayedByNova || (c.flags.knowEchoLie && c.trust.echo <= 0) ? 'betrayal' : null
    }
  },
  {
    id: 'paradox',
    priority: 8,
    match(s, c) {
      return c.intent === 'loop' || c.stats.paradox >= 8 ? 'paradox' : null
    }
  },
  {
    id: 'a_new_dawn',
    priority: 9,
    match(s, c) {
      const anchored = c.intent === 'ch2_anchor' && c.trust.nova >= 1 && c.stats.stability >= 3
      const rebuilt = c.trust.echo >= 2 && c.stats.stability >= 4 && c.stats.humanity >= 3
      return anchored || rebuilt ? 'a_new_dawn' : null
    }
  },
  {
    id: 'false_reality',
    priority: 10,
    match(s, c) {
      return c.stats.truth <= 4 || c.flags.acceptedEchoNarrative ? 'false_reality' : null
    }
  }
])

/**
 * Evaluate the ending and return the winning rule id too. Used by dev/debug
 * checks (and `evaluateEnding` itself). Total: never throws.
 */
export function evaluateEndingRule(state) {
  const s = normalizeState(state)
  const c = endingContext(s)
  for (const rule of ENDING_RULES) {
    const ending = rule.match(s, c)
    if (ending) return { ending, winningRuleId: rule.id, priority: rule.priority }
  }
  // Rule 10 is the last declared rule; anything unmatched is collapse.
  return { ending: 'collapse', winningRuleId: 'collapse', priority: 10 }
}

/** Public debug helper: returns { ending, winningRuleId, priority }. */
export function evaluateEndingDebug(state) {
  return evaluateEndingRule(state)
}

/** Decide the ending id for a finished run. First matching rule wins. */
export function evaluateEnding(state) {
  return evaluateEndingRule(state).ending
}

/* -------------------------------------------------------------------------- */
/*  Persistent archive (survives new runs)                                    */
/* -------------------------------------------------------------------------- */

/** Archive shape: { version: 4, endings: string[], best: { [sectorId]: ms } } */
export function createArchive() {
  return { version: SAVE_VERSION, endings: [], best: {} }
}

export function normalizeArchive(raw) {
  const src = isObj(raw) ? raw : {}
  const endings = []
  if (Array.isArray(src.endings)) {
    for (const id of src.endings) {
      if (typeof id === 'string' && ENDING_IDS.includes(id) && !endings.includes(id)) endings.push(id)
    }
  }
  const best = {}
  if (isObj(src.best)) {
    for (const [k, v] of Object.entries(src.best)) {
      const n = toFinite(v, NaN)
      if (Number.isFinite(n) && n >= 0) best[k] = n
    }
  }
  const out = { version: SAVE_VERSION, endings, best }
  // v4.9: optional, union-only collections. They are added only when present
  // so the legacy archive shape stays backward compatible.
  if (Array.isArray(src.marks)) {
    const marks = []
    for (const m of src.marks) {
      if (typeof m === 'string' && m && !marks.includes(m)) marks.push(m)
    }
    if (marks.length) out.marks = marks
  }
  return out
}

/** Unlock one ending in the archive. Returns true only the first time. */
export function unlockEnding(archive, id) {
  if (!archive || !ENDING_IDS.includes(id)) return false
  if (!Array.isArray(archive.endings)) archive.endings = []
  if (archive.endings.includes(id)) return false
  archive.endings.push(id)
  return true
}

/** How many endings of ENDING_ORDER are still locked, in display order. */
export function lockedEndings(archive) {
  const unlocked = new Set(Array.isArray(archive?.endings) ? archive.endings : [])
  return ENDING_ORDER.filter(id => !unlocked.has(id))
}

/* -------------------------------------------------------------------------- */
/*  Save / load, migration v2/v3 -> v4                                        */
/* -------------------------------------------------------------------------- */

function getStorage(storage) {
  if (storage) return storage
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function safeParse(text) {
  if (typeof text !== 'string' || !text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Validate + migrate a raw parsed save/checkpoint envelope to the current
 * schema version BEFORE any normalize/sanitize step. Accepts version 2 (V3
 * combat build), version 3 (DEMO build) or version 4. Returns the same raw
 * object on success, or null for unknown/unusable versions.
 */
export function migrateRaw(raw) {
  if (!isObj(raw)) return null
  const version = Number(raw.version ?? raw.state?.version)
  if (version !== 2 && version !== 3 && version !== SAVE_VERSION) return null
  return raw
}

/**
 * Migrate a raw parsed save to a v4 state.
 * Migration/validation runs first (migrateRaw), then normalizeState.
 * Returns null for unknown or unusable versions.
 */
export function migrateSave(raw) {
  const migrated = migrateRaw(raw)
  return migrated ? normalizeState(migrated) : null
}

/** Wrap a state in the v4 save envelope. */
export function serializeState(state) {
  return { version: SAVE_VERSION, savedAt: Date.now(), state: normalizeState(state) }
}

/** Write a save. Returns true on success. Never throws. */
export function writeSave(state, storage) {
  const store = getStorage(storage)
  if (!store) return false
  try {
    store.setItem(SAVE_KEY, JSON.stringify(serializeState(state)))
    return true
  } catch {
    return false
  }
}

/**
 * Read the newest valid save, migrating v3/v2 saves to v4.
 * `persist: true` also writes the migrated v4 save and archive back to storage.
 * Returns a v4 state or null when no valid save exists.
 */
export function loadSave(storage, { persist = false } = {}) {
  const store = getStorage(storage)
  if (!store) return null

  for (const key of [SAVE_KEY, ...LEGACY_SAVE_KEYS]) {
    let raw = null
    try {
      raw = safeParse(store.getItem(key))
    } catch {
      raw = null
    }
    const state = raw ? migrateSave(raw) : null
    if (!state) continue
    if (persist) {
      writeSave(state, store)
      const archive = loadArchive(store)
      saveArchive(archive, store)
    }
    return state
  }
  return null
}

export function clearSave(storage) {
  const store = getStorage(storage)
  if (!store) return
  try {
    store.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}

/**
 * Snapshot the run at the turning point (before the final choice).
 * The snapshot is a deep copy: stats (truth, trust), flags (marks, promise,
 * lab 07, ECHO origin, spared/eliminated), inventory flags (echoWing, fpRoom)
 * and runtime (mission progress) all serialise to JSON, so later changes to
 * the live state can never touch the stored checkpoint.
 */
/** Deep copy of a plain JSON state (never shares nested flag objects). */
export function cloneState(raw) {
  if (raw === null || typeof raw !== 'object') return raw
  try {
    return JSON.parse(JSON.stringify(raw))
  } catch {
    return raw
  }
}

export function writeCheckpoint(state, storage) {
  const store = getStorage(storage)
  if (!store) return false
  try {
    const snapshot = serializeState(cloneState(state))
    store.setItem(CHECKPOINT_KEY, JSON.stringify(snapshot))
    return true
  } catch {
    return false
  }
}

/**
 * Read the turning-point snapshot. Order: deep clone -> schema migration /
 * validation (migrateRaw, accepts v2/v3/v4) -> normalizeState. Sanitising
 * (sanitizeCheckpoint) runs afterwards in main.js, before the snapshot is
 * merged into the live state, so it can never erase story flags.
 */
export function loadCheckpoint(storage) {
  const store = getStorage(storage)
  if (!store) return null
  try {
    const raw = safeParse(store.getItem(CHECKPOINT_KEY))
    const migrated = migrateRaw(raw)
    if (!migrated) return null
    return normalizeState(cloneState(migrated))
  } catch {
    return null
  }
}

export function clearCheckpoint(storage) {
  const store = getStorage(storage)
  if (!store) return
  try {
    store.removeItem(CHECKPOINT_KEY)
  } catch {
    // ignore
  }
}

/** Read the persistent archive, migrating archive-v3 / archive-v2 if needed. */
export function loadArchive(storage) {
  const store = getStorage(storage)
  if (!store) return createArchive()
  for (const key of [META_KEY, ...LEGACY_META_KEYS]) {
    try {
      const raw = safeParse(store.getItem(key))
      if (raw && (raw.endings !== undefined || raw.best !== undefined)) return normalizeArchive(raw)
    } catch {
      // try the next key
    }
  }
  return createArchive()
}

export function saveArchive(archive, storage) {
  const store = getStorage(storage)
  if (!store) return false
  try {
    store.setItem(META_KEY, JSON.stringify(normalizeArchive(archive)))
    return true
  } catch {
    return false
  }
}

/* -------------------------------------------------------------------------- */
/*  History                                                                   */
/* -------------------------------------------------------------------------- */

export function addHistory(state, entry) {
  if (!state || !Array.isArray(state.history) || !isObj(entry)) return state
  const chapter = state.progress?.chapter
  state.history.push({ chapter: Number.isInteger(entry.chapter) ? entry.chapter : chapter ?? 0, ...entry })
  if (state.history.length > 140) state.history.splice(0, state.history.length - 140)
  return state
}

/* -------------------------------------------------------------------------- */
/*  Live-state adapter                                                        */
/* -------------------------------------------------------------------------- */

/** Replace the live state in place with a normalized copy of `incoming`. */
export function adoptState(target, incoming) {
  // Deep copy first: a checkpoint / save never shares nested objects with the
  // live run, so later gameplay cannot mutate the stored snapshot.
  const fresh = normalizeState(cloneState(incoming))
  for (const key of Object.keys(target)) delete target[key]
  Object.assign(target, fresh)
  return target
}

/** Union-only archive marks collection (v4.9). Never removes a found mark. */
export function archiveMarks(archive, state) {
  if (!archive || !isObj(state?.flags)) return archive
  const found = Object.keys(state.flags).filter(k => /^mark\d+$/.test(k) && state.flags[k] === true)
  if (!found.length) return archive
  const cur = Array.isArray(archive.marks) ? archive.marks.slice() : []
  for (const id of found) if (!cur.includes(id)) cur.push(id)
  archive.marks = cur
  return archive
}

/** Field map for the v3-style `game` view. Each entry points into gameState. */
const GAME_PATHS = {
  chapter: ['progress', 'chapter'],
  sectorId: ['progress', 'sectorId'],
  world: ['progress', 'world'],
  coop: ['progress', 'coop'],
  riftMode: ['progress', 'riftMode'],
  elapsed: ['progress', 'elapsed'],
  player: ['runtime', 'positions', 'p1'],
  p2: ['runtime', 'positions', 'p2'],
  hp: ['runtime', 'hp'],
  gateOpen: ['runtime', 'gateOpen'],
  collected: ['runtime', 'collected'],
  won: ['runtime', 'won'],
  dataFound: ['runtime', 'dataFound'],
  stationRestored: ['runtime', 'stationRestored'],
  nodesOn: ['runtime', 'nodesOn'],
  pickupsGot: ['runtime', 'pickupsGot'],
  coopGot: ['runtime', 'coopGot'],
  finalIntent: ['flags', 'finalIntent']
}

function pathRef(root, path) {
  let obj = root
  for (const key of path.slice(0, -1)) {
    if (!isObj(obj[key]) && !Array.isArray(obj[key])) obj[key] = {}
    obj = obj[key]
  }
  return [obj, path[path.length - 1]]
}

/**
 * v3-style live view over `gameState`.
 * `game.world`, `game.flags.foo`, `game.stats.trust.echo`, `game.hp[0]` ... all
 * read and write the canonical v4 state, so old engine modules stay unchanged.
 */
export const game = new Proxy(gameState, {
  get(target, prop) {
    if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(GAME_PATHS, prop)) {
      const [obj, key] = pathRef(target, GAME_PATHS[prop])
      return obj[key]
    }
    return target[prop]
  },
  set(target, prop, value) {
    if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(GAME_PATHS, prop)) {
      const [obj, key] = pathRef(target, GAME_PATHS[prop])
      obj[key] = value
      return true
    }
    target[prop] = value
    return true
  },
  has(target, prop) {
    return (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(GAME_PATHS, prop)) || prop in target
  }
})
