import './style.css'

import {
  game,
  gameState,
  adoptState,
  playerName,
  setPlayerName,
  sanitizeName,
  checkCond,
  applyEffects,
  addObserverMark,
  resetRun,
  loadSave,
  writeSave,
  loadArchive,
  saveArchive,
  unlockEnding,
  writeCheckpoint,
  loadCheckpoint,
  clearCheckpoint
} from './state.js'
import { levels, levelIndexFor } from './levels.js'
import {
  echoWingComplete,
  sanitizeStateForLevel,
  expectedGateOpen,
  syncGateOpen,
  canCompleteCombatSector,
  canUseFinalCore,
  canCompleteRift,
  canAdvanceSector,
  clearSectorProgress,
  sanitizeCheckpoint
} from './progression.js'
import { ENDINGS, ENDING_ORDER, evaluateEnding } from './data/endings.js'
import { getExtras } from './data/encounters.js'
import { PROLOGUE_SOLO, PROLOGUE_COOP } from './data/story-extra.js'
import './data/story-rift.js'
import { createDialogueSystem } from './dialogue.js'
import { createCutscene } from './cutscene.js'
import {
  getAudio,
  sfx,
  setMood,
  setBossMusic,
  toggleMute,
  isMuted
} from './audio.js'
import { setWorldRuntime, blockedAt } from './world.js'
import {
  fx,
  resetFx,
  updateFx,
  drawFx,
  initMotes,
  updateMotes,
  drawMotes,
  spark,
  ring,
  rise,
  floater,
  shake,
  flash
} from './fx.js'
import { pz, initPuzzles, updatePuzzles, useHeal } from './puzzle.js'
import {
  cb,
  initCombat,
  updateCombat,
  spawnEnemies,
  makePlayer,
  findDownedEnemy,
  findDownedPlayer,
  releaseEnemy,
  healPlayers,
  addOrb,
  PLAYER_MAX_HP
} from './combat.js'
import {
  keys,
  tapped,
  readIntents,
  releaseAll,
  shouldPreventDefault,
  clearEdges,
  padConnected
} from './input.js'
import {
  drawHero,
  drawEnemy,
  drawGhost,
  drawBullet,
  drawOrb,
  drawSlashes,
  drawTelegraphs,
  drawCrate,
  drawPlate,
  drawDoor,
  drawCrystal,
  drawHealStation,
  drawReviveRing
} from './entities.js'
import { shellHTML, archiveHTML, historyHTML, fillNames, bondProfileHTML } from './ui.js'
import { npcFrame, HERO_FRAME_W, HERO_FRAME_H } from './heroSprites.js'
import { createEchoWing } from './escape.js'
import { createFirstPerson } from './firstperson.js'
import { rift, initRift, updateRift, drawRift, syncRiftCoop } from './puzzles.js'
import { settings, saveSettings, t, applyI18n, applyBodySettings, rpgDetail } from './settings.js'
import {
  brickWall,
  drawArenaBackdrop,
  drawTorchFlame,
  TORCHES,
  TORCH_Y,
  drawRedBlock,
  drawGateProp,
  drawExitDoorProp,
  drawTerminalProp,
  drawSwitchProp,
  setRpgWorld
} from './rpg.js'

document.querySelector('#app').innerHTML = shellHTML()
applyI18n()
applyBodySettings()

const canvas = document.querySelector('#game')
const ctx = canvas.getContext('2d')
const worldText = document.querySelector('#world')
const statusText = document.querySelector('#status')
const crystalText = document.querySelector('#crystal')
const timerText = document.querySelector('#timer')
const questEl = document.querySelector('#quest')
const chapterLabel = document.querySelector('#chapter-label')
const archiveCount = document.querySelector('#archive-count')
const endingEl = document.querySelector('#ending')
const toastEl = document.querySelector('#toast')
const modal = document.querySelector('#modal')
const modalTitle = document.querySelector('#modal-title')
const modalBody = document.querySelector('#modal-body')
const playersHud = document.querySelector('#players-hud')
const bossBar = document.querySelector('#boss-bar')
const bossName = document.querySelector('#boss-name')
const bossFill = document.querySelector('#boss-fill')
const footerEl = document.querySelector('#footer')
const coopBtn = document.querySelector('#btn-coop')
const menuEl = document.querySelector('#menu')
const gameoverEl = document.querySelector('#gameover')
const menuContinue = document.querySelector('#menu-continue')
const meta = loadArchive()
const nameP1Input = document.querySelector('#name-p1')
const nameP2Input = document.querySelector('#name-p2')


/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */

function val(x) {
  return typeof x === 'function' ? x() : x
}

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function formatTime(ms) {
  const total = Math.floor(ms / 100)
  const tenths = total % 10
  const secs = Math.floor(total / 10) % 60
  const mins = Math.floor(total / 600)
  return (
    String(mins).padStart(2, '0') + ':' +
    String(secs).padStart(2, '0') + '.' + tenths
  )
}

let toastTimer = null

function showToast(text, ms = 2200) {
  toastEl.textContent = text
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms)
}

function updateArchiveUI() {
  archiveCount.textContent = `${meta.endings.length}/${ENDING_ORDER.length}`
}

function updateSoundLabel() {
  if (soundText) soundText.textContent = t(isMuted() ? 'sound.off' : 'sound.on')
}


/* ------------------------------------------------------------------ */
/*  RUNTIME STATE                                                      */
/* ------------------------------------------------------------------ */

let levelIndex = 0
let level = null
let extras = getExtras(0)
let worlds = []
let terminals = []
let redBlocks = []
let relays = []
let barriers = []
let npcs = []
let glyphs = []
let backdrops = []

let frame = 0
let acc = 0
let blockedTimer = 0
let coreHintTimer = 0
let shiftEffect = 0
let newRecord = false
let lastTime = performance.now()
let ds = null
let cs = null
let echoWing = null
let firstPerson = null
let menuOpen = false
let gameOverTimer = 0
let gameOverShown = false
let soundText = null
let loadedFromSave = false

const STEP = 1000 / 60
const levelTimes = []

// Off-screen helpers for rendering
const prevFrame = document.createElement('canvas')
prevFrame.width = 900
prevFrame.height = 560
const prevCtx = prevFrame.getContext('2d')

const vignette = (() => {
  const c = document.createElement('canvas')
  c.width = 900
  c.height = 560
  const g = c.getContext('2d')
  const r = g.createRadialGradient(450, 280, 220, 450, 280, 620)
  r.addColorStop(0, 'rgba(0,0,0,0)')
  r.addColorStop(1, 'rgba(0,0,0,0.62)')
  g.fillStyle = r
  g.fillRect(0, 0, 900, 560)
  return c
})()

/* ------------------------------------------------------------------ */
/*  FOOTER / PLAYER HUD                                                */
/* ------------------------------------------------------------------ */

function renderFooter() {
  const n1 = esc(playerName(gameState, 'p1'))
  const n2 = esc(playerName(gameState, 'p2'))
  const p1 = '<span class="f-p1"><b>' + n1 + '</b> ' + esc(t('footer.p1')) + '</span>'
  const p2 = game.coop
    ? '<span class="f-p2"><b>' + n2 + '</b> ' + esc(t('footer.p2')) + '</span>'
    : ''
  footerEl.innerHTML =
    p1 + p2 +
    '<span>' + esc(t('footer.retry')) + '</span><span>' + esc(t('footer.menu')) + '</span><span>' + esc(t('footer.soundKey')) + '</span><span id="sound"></span>'
  soundText = footerEl.querySelector('#sound')
  updateSoundLabel()
  coopBtn.textContent = t(game.coop ? 'topbar.coopOn' : 'topbar.coopOff')
  coopBtn.classList.toggle('on', game.coop)
}

let hudSig = ''

function buildPlayersHud() {
  playersHud.innerHTML =
    cb.players
      .map(
        p => `
      <div class="ph ph-${p.id}" data-id="${p.id}">
        <div class="ph-top">
          <span class="ph-name">P${p.id + 1} // ${p.name}</span>
          <span class="ph-hp">100</span>
        </div>
        <div class="ph-bar"><i></i></div>
        <div class="ph-dash"><i></i></div>
      </div>`
      )
      .join('') +
    '<div class="ph-stats" id="ph-stats"></div>'
  hudSig = ''
}

function updatePlayersHud() {
  if (playersHud.children.length !== cb.players.length + 1) buildPlayersHud()

  const sig = cb.players
    .map(p => [Math.ceil(p.hp), p.downed ? 1 : 0, p.lost ? 1 : 0, p.dashCd <= 0 ? 1 : 0].join('.'))
    .join('|') +
    '|' + (game.combat.remnantsSpared || 0) + '|' + (game.combat.remnantsEliminated || 0) + '|' + (game.stats.bond || 0)

  if (sig !== hudSig) {
    hudSig = sig
    for (const p of cb.players) {
      const el = playersHud.querySelector('.ph-' + p.id)
      if (!el) continue
      el.querySelector('.ph-bar i').style.width = (p.hp / p.maxHp) * 100 + '%'
      el.querySelector('.ph-hp').textContent = p.lost ? t('hud.lost') : p.downed ? t('hud.down') : Math.ceil(p.hp)
      el.classList.toggle('down', p.downed || p.lost)
      el.classList.toggle('low', !p.downed && p.hp <= 30)
    }
    const stats = playersHud.querySelector('#ph-stats')
    stats.innerHTML =
      `<span title="${esc(t('hud.sparedTitle'))}">${esc(t('hud.spared'))} <b>${game.combat.remnantsSpared || 0}</b></span>` +
      `<span title="${esc(t('hud.killedTitle'))}">${esc(t('hud.killed'))} <b>${game.combat.remnantsEliminated || 0}</b></span>` +
      (game.coop ? `<span title="${esc(t('hud.bondTitle'))}">${esc(t('hud.bond'))} <b>${game.stats.bond || 0}</b></span>` : '')
  }

  for (const p of cb.players) {
    const el = playersHud.querySelector('.ph-' + p.id + ' .ph-dash i')
    if (el) el.style.width = (1 - Math.max(0, p.dashCd) / 56) * 100 + '%'
  }

  const boss = cb.boss
  if (boss && !boss.dead) {
    bossBar.classList.remove('hidden')
    bossName.textContent = boss.name + (boss.invuln ? '  //  ' + t('hud.invuln') : '')
    bossFill.style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%'
    bossBar.classList.toggle('shielded', !!boss.invuln)
  } else {
    bossBar.classList.add('hidden')
  }
}

/* ------------------------------------------------------------------ */
/*  STORY HELPERS                                                      */
/* ------------------------------------------------------------------ */

// Start a dialogue once per run, waiting politely if another is open.
function storyOnce(flag, dialogueId, delay = 500) {
  if (game.flags[flag]) return
  game.flags[flag] = true

  const tryStart = () => {
    if (game.won) return
    if (ds.isOpen() || cs.isOpen() || menuOpen) {
      setTimeout(tryStart, 600)
      return
    }
    ds.start(dialogueId, handleDialogueEnd)
  }

  setTimeout(tryStart, delay)
}

function coopStory(index) {
  if (!game.coop) return
  const ch = levels[index]?.chapter ?? 0
  storyOnce('coopSeen_' + (ch + 1), 'coop_ch' + (ch + 1), 350)
}

function showChapterHint(index) {
  const lv = levels[index]
  const hint = lv?.kind === 'rift' ? lv.hint : getExtras(lv?.chapter ?? index).hint
  if (hint) setTimeout(() => showToast(hint, 4200), 500)
}

function bumpOnce(idFlag, fxSpec) {
  if (game.flags[idFlag]) return false
  game.flags[idFlag] = true
  applyEffects(gameState, fxSpec)
  return true
}

/* ------------------------------------------------------------------ */
/*  COMBAT HOOKS                                                       */
/* ------------------------------------------------------------------ */

const hooks = {
  sfx,
  toast: text => showToast(text),
  dropOrb: (x, y, w) => addOrb(x, y, w),
  spawnEnemies: defs => spawnEnemies(defs),
  requestShift: () => shiftWorld(true),

  onDown() {
    storyOnce('story_remnant_down', 'remnant_first_down', 250)
  },

  onKill(e) {
    if (!bumpOnce('killed_' + e.id, { combat: { remnantsEliminated: 1 } })) return
    const k = game.combat.remnantsEliminated || 0

    if (k % 5 === 0 && (game.flags.killPenalty || 0) < 2) {
      game.flags.killPenalty = (game.flags.killPenalty || 0) + 1
      applyEffects(gameState, { stats: { humanity: -1 } })
      showToast('KÝ ỨC MỜ DẦN // NHÂN TÍNH GIẢM')
    }

    if (k >= 5) storyOnce('story_kills_5', 'kills_5', 700)
    else if (!game.flags.story_remnant_release) storyOnce('story_remnant_kill', 'remnant_first_kill', 700)
    updateHUD()
  },

  onRelease(e) {
    if (!bumpOnce('spared_' + e.id, { combat: { remnantsSpared: 1 } })) return
    const m = game.combat.remnantsSpared || 0

    if (m % 2 === 0 && (game.flags.mercyBonus || 0) < 3) {
      game.flags.mercyBonus = (game.flags.mercyBonus || 0) + 1
      applyEffects(gameState, { stats: { humanity: 1 } })
      showToast('NHÂN TÍNH TĂNG LẠI')
    }

    if (m >= 3) storyOnce('story_mercy_3', 'mercy_3', 800)
    else if (!game.flags.story_remnant_kill) storyOnce('story_remnant_release', 'remnant_first_release', 800)
    updateHUD()
  },

  onFade() {
    applyEffects(gameState, { inc: { faded: 1 } })
  },

  onPlayerDown(p) {
    if (game.coop && cb.players.some(q => q !== p && !q.downed && !q.lost)) {
      showToast(p.name + ' ĐÃ NGÃ // ĐỨNG GẦN VÀ GIỮ ' + (p.id === 0 ? '[,]' : '[F]') + ' ĐỂ CỨU')
    }
  },

  onRevive() {
    applyEffects(gameState, { stats: { bond: 1 }, combat: { revivesUsed: 1 } })
    showToast('ĐỒNG ĐỘI SỐNG LẠI // GẮN KẾT +1')
    autoSave()
  },

  onAllDown() {
    applyEffects(gameState, { inc: { deaths: 1 } })
    gameOverTimer = 70
    gameOverShown = false
  },

  onPlateSolved() {
    showToast('BỆ ĐỒNG BỘ // CỬA KHO ĐÃ MỞ')
    autoSave()
  },

  onBossPhase(e, ph) {
    if (e.type === 'warden') {
      showToast(ph === 2 ? 'QUẢN NGỤC // GIAO THỨC DỊCH CHUYỂN' : 'QUẢN NGỤC // LỆNH CUỐI — TRIỆU HỒI')
    }
  },

  onBossDown(e) {
    setBossMusic(false)
    applyEffects(gameState, { combat: { bossesDefeated: 1 } })
    const b = extras.boss
    const lv = levelIndex
    if (game.coop && bumpOnce('bossbond_' + e.id, { stats: { bond: 1 } })) showToast('HẠ BOSS CÙNG NHAU // GẮN KẾT +1')
    autoSave()

    if (!b) return
    setTimeout(() => {
      const play = () => {
        if (levelIndex !== lv) return
        if (ds.isOpen()) {
          setTimeout(play, 500)
          return
        }
        ds.start(b.outroDialogue, ctx => {
          if (b.opensGate) {
            syncGateFromRelays()
            sfx.station()
            say({
              id: 'archive_open',
              speaker: 'system',
              title: 'ARCHIVE // MỞ KHÓA',
              text: level.pickupsDoneText
            })
          } else {
            showToast('ĐƯỜNG ĐẾN LÕI ĐÃ MỞ')
            handleDialogueEnd(ctx)
          }
        })
      }
      play()
    }, 1100)
  }
}



/* ------------------------------------------------------------------ */
/*  SAVE / LOAD                                                        */
/* ------------------------------------------------------------------ */

function autoSave() {
  if (ds?.isOpen() || cs?.isOpen() || game.won || cb.over) return
  writeSave(gameState)
}

function saveGame({ notify = false, force = false } = {}) {
  if (ds?.isOpen() && !force) {
    if (notify) showToast(t('toast.saveFail'))
    return false
  }
  if (game.won && !game.ending && !force) return false
  if (cb.over && !force) return false
  const ok = writeSave(gameState)
  if (notify) showToast(ok ? t('toast.saved') : t('toast.saveFail'))
  return ok
}

function continueFromSave({ notify = false } = {}) {
  const saved = loadSave()
  if (!saved) {
    if (notify) showToast(t('toast.loadFail'))
    return false
  }
  adoptState(gameState, saved)
  levelTimes.length = 0
  loadLevel(levelIndexFor(gameState.progress.sectorId, gameState.progress.chapter), { restore: true })
  if (notify) showToast(t('toast.loaded'))
  return true
}

function updateRiftHud() {
  if (!level || level.kind !== 'rift') return
  const p = rift.players[0]
  const wi = p ? p.wi : 0
  const coop = rift.players.length > 1
  worldText.textContent = coop ? 'RIFT // SPLIT A | B' : (wi === 0 ? 'WORLD A' : 'WORLD B')
  crystalText.textContent = game.collected ? 'CORE: 1/1' : 'CORE: 0/1'
  chapterLabel.textContent = level.sector
  statusText.textContent = game.collected ? t('hud.riftExit') : t('hud.riftCore')
  const html =
    '<span class="' + (game.collected ? 'done' : 'active') + '">' + (game.collected ? '✓' : '▶') + ' ' + esc(t('hud.coreChip')) + '</span>' +
    '<span class="' + (game.won ? 'done' : game.collected ? 'active' : '') + '">' + (game.won ? '✓' : '○') + ' ' + esc(t('hud.exitChip')) + '</span>'
  if (questEl.innerHTML !== html) questEl.innerHTML = html
}

/* ------------------------------------------------------------------ */
/*  HUD                                                                */
/* ------------------------------------------------------------------ */

function renderQuest() {
  let activeFound = false

  const html = level.steps
    .map(step => {
      let cls = ''
      let icon = '○'

      if (step.done()) {
        cls = 'done'
        icon = '✓'
      } else if (!activeFound) {
        cls = 'active'
        icon = '▶'
        activeFound = true
      }

      return `<span class="${cls}">${icon} ${esc(val(step.label))}</span>`
    })
    .join('')

  if (questEl.innerHTML !== html) questEl.innerHTML = html
}

function updateHUD() {
  if (!level) return
  if (level.kind === 'rift') {
    updateRiftHud()
    return
  }
  worldText.textContent = worlds[game.world].name
  crystalText.textContent = game.collected ? 'CORE: 1/1' : 'CORE: 0/1'
  chapterLabel.textContent = level.sector

  const active = level.steps.find(step => !step.done())
  statusText.textContent = game.won
    ? t('hud.missionComplete')
    : active
      ? val(active.status)
      : t('hud.missionExit')

  renderQuest()
}

function updateTimerHUD() {
  const text = 'TIME ' + formatTime(game.elapsed)
  if (timerText.textContent !== text) timerText.textContent = text
}


/* ------------------------------------------------------------------ */
/*  STATIC BACKDROPS (rendered once per chapter, reused every frame)   */
/* ------------------------------------------------------------------ */

function wallBlock(c, o, w, wi, vault = false) {
  brickWall(c, o.x, o.y, o.w, o.h, wi, {
    vault,
    detail: rpgDetail(),
    seed: 7 + Math.round(o.x + o.y)
  })
}

function renderBackdrop(w, wi) {
  const off = document.createElement('canvas')
  off.width = 900
  off.height = 560
  const c = off.getContext('2d')
  drawArenaBackdrop(c, w, wi, rpgDetail())
  return off
}

function rebuildBackdrops() {
  if (!level || level.kind === 'rift' || !worlds.length) return
  backdrops = worlds.map((w, i) => renderBackdrop(w, i))
}

/* ------------------------------------------------------------------ */
/*  LEVEL LOADING                                                      */
/* ------------------------------------------------------------------ */

function syncGateFromRelays() {
  const lv = level || levels[levelIndex]
  if (lv?.kind === 'combat') syncGateOpen(gameState, lv)
}

// A restarted or freshly entered chapter forgets its enemies, vaults,
// crystals and sector gates, but never the story (stats, trust, promises,
// terminal reads and Khu Echo completion).
function clearChapterProgress(index) {
  clearSectorProgress(gameState, levels[index])
}

function bossDefeated() {
  return !!(extras.boss && game.flags['dead_' + extras.boss.def.id])
}

function bossTriggered() {
  const b = extras.boss
  if (!b) return false
  if (b.trigger === 'pickups') {
    return game.pickupsGot.length > 0 && game.pickupsGot.every(Boolean)
  }
  if (b.trigger === 'seals') {
    return game.gateOpen && relays.length > 0 && relays.every(r => !!game.flags[r.flag])
  }
  return false
}

function spawnBoss() {
  const b = extras.boss
  if (!b || cb.boss || bossDefeated()) return
  spawnEnemies([b.def])
  if (!cb.boss) return
  setBossMusic(true)
  shake(9)
  flash('#ffffff', 0.35)
  sfx.boss()
  showToast('BOSS // ' + cb.boss.name, 3000)
}

function ensureBoss() {
  const b = extras.boss
  if (!b || cb.boss || bossDefeated() || !bossTriggered()) return
  if (ds.isOpen() || cs.isOpen()) return

  const key = 'bossintro_' + b.def.id
  if (!game.flags[key]) {
    game.flags[key] = true
    ds.start(b.introDialogue, ctx => {
      handleDialogueEnd(ctx)
      spawnBoss()
    })
  } else {
    spawnBoss()
  }
}

function loadLevel(index, opts = {}) {
  const { restore = false, announce = false } = opts

  levelIndex = index
  level = levels[index]
  game.chapter = level.chapter
  game.sectorId = level.sectorId
  game.riftMode = 'shared'

  ds?.close()
  hideEnding()
  hideGameOver()
  closeModal()

  if (level.kind === 'rift') {
    extras = getExtras(-1)
    worlds = []
    terminals = []
    redBlocks = []
    relays = []
    barriers = []
    npcs = []
    glyphs = []
    backdrops = []

    if (!restore) {
      clearChapterProgress(index)
      game.world = 0
      game.collected = false
      game.won = false
      game.ending = null
      game.finalIntent = null
      game.gateOpen = false
      game.elapsed = 0
      game.started = false
      levelTimes[index] = undefined
    }

    releaseAll()
    clearEdges()
    resetFx()
    const started = initRift(level, { coop: game.coop, restore })
    if (restore) sanitizeStateForLevel(gameState, level)

    cb.players = []
    cb.enemies = []
    cb.bullets = []
    cb.orbs = []
    cb.slashes = []
    cb.boss = null
    cb.over = false

    frame = 0
    acc = 0
    blockedTimer = 0
    coreHintTimer = 0
    shiftEffect = 0
    newRecord = false
    gameOverTimer = 0
    gameOverShown = false

    playersHud.classList.add('hidden')
    bossBar.classList.add('hidden')
    renderFooter()
    buildPlayersHud()
    updateRiftHud()
    updateArchiveUI()
    updateSoundLabel()
    setMood(level.chapter, game.world, game.ending)
    setBossMusic(false)

    if (restore && game.ending && game.won) {
      showEnding(game.ending, false)
      return
    }
    if (restore) showChapterHint(index)
    else if (announce && level.introDialogue) startIntro(index)
    else showChapterHint(index)
    return
  }

  /* ---------- combat sector (v3 arena) ---------- */
  extras = getExtras(level.chapter)
  worlds = level.worlds
  terminals = [...(level.terminals || []), ...extras.terminals]
  redBlocks = level.redBlocks || []
  relays = level.relays || []
  barriers = level.barriers || []
  npcs = level.npcs || []
  glyphs = level.glyphs || []
  backdrops = worlds.map((w, i) => renderBackdrop(w, i))
  playersHud.classList.remove('hidden')
  questEl.classList.remove('hidden')

  if (!restore) {
    clearChapterProgress(index)

    game.world = 0
    game.player = { x: level.start.x, y: level.start.y }
    game.p2 = { x: level.start.x, y: level.start.y + 44 }
    game.hp = [PLAYER_MAX_HP, PLAYER_MAX_HP]

    game.dataFound = false
    game.stationRestored = false
    game.nodesOn = level.quest ? level.quest.nodes.map(() => false) : []
    game.pickupsGot = (level.pickups || []).map(() => false)
    game.collected = false
    game.won = false
    game.ending = null
    game.finalIntent = null
    game.gateOpen = false
    syncGateFromRelays()

    game.elapsed = 0
    game.started = false
    levelTimes[index] = undefined
  } else {
    if (level.quest) {
      const prev = game.nodesOn
      game.nodesOn = level.quest.nodes.map((_, i) => !!prev[i])
    }
    if (level.pickups) {
      const prev = game.pickupsGot
      game.pickupsGot = level.pickups.map((_, i) => !!prev[i])
    }
    game.hp = game.hp.map(h => (h <= 0 ? 40 : h))
  }

  // Re-derive gates and validate the restored runtime from central rules so
  // a restore can never keep a wrong gate, collected or won flag.
  if (restore) sanitizeStateForLevel(gameState, level)
  syncGateFromRelays()

  game.flags.coop = game.coop

  setWorldRuntime(level)
  initPuzzles(extras)
  resetFx()
  initMotes()
  initCombat({
    coop: game.coop,
    positions: [game.player, game.p2],
    hp: game.hp,
    enemies: extras.enemies
  })
  setBossMusic(false)

  frame = 0
  acc = 0
  blockedTimer = 0
  coreHintTimer = 0
  shiftEffect = 0
  newRecord = false
  gameOverTimer = 0
  gameOverShown = false
  releaseAll()
  clearEdges()

  renderFooter()
  buildPlayersHud()
  updateHUD()
  updateTimerHUD()
  updateArchiveUI()
  updateSoundLabel()
  setMood(level.chapter, game.world, game.ending)

  if (restore && game.ending && game.won) {
    showEnding(game.ending, false)
    return
  }

  if (restore) ensureBossSilently()
  else if (announce && level.introDialogue) startIntro(index)
  else showChapterHint(index)
}

function ensureBossSilently() {
  const b = extras.boss
  if (!b || bossDefeated() || !bossTriggered()) return
  game.flags['bossintro_' + b.def.id] = true
  spawnBoss()
}

function startIntro(index) {
  const lv = levels[index]
  if (!lv?.introDialogue) return

  setTimeout(() => {
    if (levelIndex !== index || ds.isOpen() || cs.isOpen() || game.won || menuOpen) return
    ds.start(lv.introDialogue, ctx => {
      handleDialogueEnd(ctx)
      if (game.coop) coopStory(index)
      showChapterHint(index)
    })
  }, 420)
}

function startNewGame(opts = {}) {
  const coop = !!opts.coop
  const useInputs = !menuEl.classList.contains('hidden')
  const typedP1 = useInputs ? nameP1Input?.value : undefined
  const typedP2 = useInputs ? nameP2Input?.value : undefined

  clearCheckpoint()
  resetRun(gameState, { keepNames: true })
  if (useInputs) {
    setPlayerName(gameState, 'p1', typedP1)
    setPlayerName(gameState, 'p2', typedP2)
  }
  game.coop = coop
  game.flags.coop = coop

  levelTimes.length = 0
  hideEnding()
  hideGameOver()
  closeModal()
  hideMenu()
  loadedFromSave = true
  loadLevel(0, { announce: false })
  writeSave(gameState)

  cs.play(coop ? PROLOGUE_COOP : PROLOGUE_SOLO, () => {
    showToast('SECTOR 01 // THỨC GIẤC')
    startIntro(0)
  })
}

function restartLevel() {
  sfx.open()
  loadLevel(levelIndex, { announce: false })
  writeSave(gameState)
  showToast('CHƠI LẠI ' + level.sector)
}

function nextLevel() {
  if (levelIndex >= levels.length - 1) return
  const cur = levels[levelIndex]
  if (!game.won) return
  if (!canAdvanceSector(gameState, cur, cur.kind === 'rift' ? rift.players : null)) return
  clearSectorProgress(gameState, cur)
  const next = levelIndex + 1
  loadLevel(next, { announce: true })
  writeSave(gameState)
  showToast(levels[next].sector + ' // ' + levels[next].title)
}

/* ---------- Co-op on / off at any time ---------- */

function findFreeSpot(x, y) {
  const offsets = [[0, 40], [0, -40], [40, 0], [-40, 0], [40, 40], [-40, 40], [40, -40], [-40, -40], [0, 70], [70, 0]]
  for (const [dx, dy] of offsets) {
    if (!blockedAt(x + dx, y + dy, 11, 11, game.world)) return { x: x + dx, y: y + dy }
  }
  return { x, y }
}

function toggleCoop() {
  if (ds.isOpen() || cs.isOpen() || game.won || cb.over || menuOpen) return

  const next = !game.coop

  if (level?.kind === 'rift') {
    syncRiftCoop(next)
    game.coop = next
    game.flags.coop = next
    renderFooter()
    updateRiftHud()
    showToast(
      next
        ? t('toast.joinedRift', { p2: playerName(gameState, 'p2') })
        : t('toast.riftSolo')
    )
    writeSave(gameState)
    return
  }

  game.coop = next
  game.flags.coop = next

  if (game.coop) {
    const spot = findFreeSpot(cb.players[0].x, cb.players[0].y)
    game.p2 = { x: spot.x, y: spot.y }
    game.hp[1] = PLAYER_MAX_HP
    cb.coop = true
    cb.players[1] = makePlayer(1, spot.x, spot.y, PLAYER_MAX_HP)
    ring(spot.x, spot.y, '#ff8fb0', 8, 60, 26, 3)
    rise(spot.x, spot.y, '#ff8fb0', 14, 50)
    sfx.revive()
    showToast(t('toast.joinedCoop', { p2: playerName(gameState, 'p2') }))
    storyOnce('coopSeen_1', 'coop_ch1', 700)
  } else {
    cb.coop = false
    cb.players.length = 1
    showToast(t('toast.soloMode'))
  }

  renderFooter()
  buildPlayersHud()
  autoSave()
}

/* ---------- Menu / game over ---------- */

function showMenu() {
  menuOpen = true
  menuContinue.disabled = !loadedFromSave
  if (nameP1Input) nameP1Input.value = playerName(gameState, 'p1')
  if (nameP2Input) nameP2Input.value = playerName(gameState, 'p2')
  updateMenuNames(false)
  menuEl.classList.remove('hidden')
  const pads = [0, 1].filter(padConnected).length
  const padsEl = document.querySelector('#menu-pads')
  if (padsEl) padsEl.textContent = pads > 0 ? t('menu.pads', { n: pads }) : t('menu.pads0')
}

function updateMenuNames(previewOnly = true) {
  const n1 = sanitizeName(nameP1Input?.value, playerName(gameState, 'p1'))
  const n2 = sanitizeName(nameP2Input?.value, playerName(gameState, 'p2'))
  const t1 = document.querySelector('#mc-title-p1')
  const t2 = document.querySelector('#mc-title-p2')
  if (t1) t1.innerHTML = 'P1 // ' + esc(n1) + ' <small>' + esc(t('menu.p1Role')) + '</small>'
  if (t2) t2.innerHTML = 'P2 // ' + esc(n2) + ' <small>' + esc(t('menu.p2Role')) + '</small>'
  if (!previewOnly) {
    setPlayerName(gameState, 'p1', n1)
    setPlayerName(gameState, 'p2', n2)
  }
}

function hideMenu() {
  menuOpen = false
  menuEl.classList.add('hidden')
  clearEdges()
}

function showGameOver() {
  gameOverShown = true
  const n1 = playerName(gameState, 'p1')
  const n2 = playerName(gameState, 'p2')
  const text = game.coop ? t('gameover.coop', { p1: n1, p2: n2 }) : t('gameover.solo', { p1: n1 })
  document.querySelector('#gameover-text').textContent = text
  gameoverEl.classList.remove('hidden')
}

function hideGameOver() {
  gameoverEl.classList.add('hidden')
}


/* ------------------------------------------------------------------ */
/*  INTERACTION                                                        */
/* ------------------------------------------------------------------ */

// Nearest interactable object for one player, within 48px, in the current world.
function findInteractable(p) {
  let found = null
  let bestDist = 48

  const consider = (type, obj, index) => {
    if (!obj || obj.world !== game.world) return
    const d = Math.hypot(p.x - obj.x, p.y - obj.y)
    if (d < bestDist) {
      bestDist = d
      found = { type, obj, index }
    }
  }

  consider('switch', level.switch)

  if (level.quest) {
    level.quest.nodes.forEach((n, i) => consider('node', n, i))
    consider('station', level.quest.station)
  }

  relays.forEach((r, i) => consider('relay', r, i))
  terminals.forEach(t => consider('terminal', t))
  npcs.forEach((n, i) => {
    if (checkCond(gameState, n.cond)) consider('npc', n, i)
  })
  glyphs.forEach((g, i) => {
    if (!game.flags[g.id] && checkCond(gameState, g.cond)) consider('glyph', g, i)
  })
  pz.heals.forEach(h => {
    if (!h.used) consider('heal', h)
  })
  if (level.echoGate) consider('echoGate', level.echoGate)
  if (level.fpGate) consider('fpGate', level.fpGate)
  cb.enemies.forEach(e => {
    if (e.downed && !e.dead) consider('remnant', e)
  })

  return found
}

function handleInteract(p) {
  // Holding interact next to a fallen partner revives them (see combat.js).
  if (findDownedPlayer(p)) return
  const target = findInteractable(p)
  if (target) interact(target)
}


function say(payload, onClose) {
  ds.say({ ...payload, onClose: onClose || handleDialogueEnd })
}

function handleDialogueEnd() {
  updateHUD()
  autoSave()
}

function touchGlyph(g) {
  if (game.flags[g.id]) return
  const marks = addObserverMark(g.id)
  game.started = true
  sfx.glyph()
  updateHUD()

  let text =
    `KÝ HIỆU ẨN ${marks}/5\n\n` +
    'Một dấu hình thoi khắc thẳng vào không khí. Nó không thuộc World A, cũng không thuộc World B. Chạm vào, nó rung lên như mạch đập.\n\n' +
    `THE OBSERVER: ... Ngươi đã thấy ${marks} trong 5 dấu.`

  if (marks === 2) {
    text += '\n\nKhẽ có tiếng cười. Rồi im.'
  }
  if (marks === 3) {
    text += '\n\nTHE OBSERVER: Ba rồi. Chương cuối, ta sẽ đứng ở World A, sau bức tường thứ hai. Tới gặp ta... nếu ngươi muốn biết ta là ai.'
  }
  if (marks === 4) {
    text += '\n\nTHE OBSERVER: Còn một dấu nữa. Nó nằm sau cánh cổng cuối, trong bóng tối của World B. Ngươi đi xa hơn ta tưởng.'
  }
  if (marks === 5) {
    text += '\n\nTHE OBSERVER: Đủ năm. Ngươi đã thấy hết những gì ta để lại. Ở lõi cuối, gọi tên ta. Ta sẽ trả lời.'
  }

  say({
    speaker: 'observer',
    title: `KÝ HIỆU ẨN // 0${marks}`,
    label: `THE OBSERVER // DẤU VẾT ${marks}/5`,
    text
  })
}


function interact(target) {
  const { type, obj, index } = target
  game.started = true

  switch (type) {
    case 'remnant': {
      if (releaseEnemy(obj, hooks)) {
        updateHUD()
        autoSave()
      }
      break
    }

    case 'heal': {
      if (!useHeal(obj)) break
      healPlayers(100)
      sfx.heal()
      ring(obj.x, obj.y, '#54e38e', 10, 110, 30, 3)
      rise(obj.x, obj.y, '#54e38e', 20, 60)
      showToast('TRẠM SỬA CHỮA // HỒI ĐẦY')
      autoSave()
      break
    }

    case 'terminal': {
      if (obj.cond && !checkCond(gameState, obj.cond)) {
        sfx.blocked()
        say({
          id: 'locked_' + obj.id,
          speaker: 'system',
          title: (obj.title || 'KHÓA TRUY CẬP') + ' // KHÓA',
          text: obj.lockedText || 'HỆ THỐNG: Bạn chưa đủ điều kiện truy cập.'
        })
        return
      }

      if (obj.gives === 'data' && !game.dataFound) {
        game.dataFound = true
        sfx.data()
        updateHUD()
      }

      const readKey = 'read_' + obj.id
      if (!game.flags[readKey]) {
        applyEffects(gameState, obj.effects)
        game.flags[readKey] = true
        sfx.data()
        updateHUD()
      }

      if (obj.dialogue) {
        ds.start(obj.dialogue, handleDialogueEnd)
      } else {
        say({
          id: 'terminal_' + obj.id,
          speaker: obj.speaker || 'terminal',
          title: obj.title,
          text: val(obj.text)
        })
      }
      break
    }

    case 'npc': {
      ds.start(val(obj.dialogue), handleDialogueEnd)
      break
    }

    case 'echoGate': {
      game.flags.echoWingEntered = true
      sfx.open()
      echoWing.open()
      break
    }

    case 'fpGate': {
      if (!echoWingComplete(gameState)) {
        sfx.blocked()
        say({
          id: 'fp_locked',
          speaker: 'system',
          title: 'LĂNG KÍNH QUAN SÁT // KHÓA',
          text: 'Mặt kính phủ một lớp bụi dày, không phản chiếu gì ngoài bóng bạn.\n\nBên trong cơ sở có gì đó còn chưa thức giấc.'
        })
        break
      }
      sfx.open()
      firstPerson.open()
      break
    }

    case 'relay': {
      if (game.flags[obj.flag]) {
        say({
          id: 'relay_' + obj.id,
          speaker: 'system',
          title: obj.title,
          text: obj.doneText || 'HỆ THỐNG: Thiết bị đã chạy.'
        })
        break
      }

      applyEffects(gameState, obj.effects)
      game.flags[obj.flag] = true
      sfx.switchOn()

      const wasOpen = game.gateOpen
      syncGateFromRelays()
      if (!wasOpen && game.gateOpen) sfx.station()

      updateHUD()
      say({
        id: 'relay_' + obj.id,
        speaker: 'system',
        title: obj.title,
        text: val(obj.text)
      })
      break
    }

    case 'glyph': {
      touchGlyph(obj)
      break
    }

    case 'switch': {
      if (game.gateOpen) break
      game.flags.switchOn = true
      syncGateFromRelays()
      sfx.switchOn()
      updateHUD()
      say({
        id: 'switch',
        title: 'ENERGY SWITCH',
        text: level.switchText
      })
      break
    }

    case 'node': {
      if (game.nodesOn[index]) {
        say({
          id: 'node_on',
          title: obj.title,
          text: 'HỆ THỐNG: Node điều khiển này đang chạy.'
        })
        break
      }

      if (!game.dataFound) {
        sfx.blocked()
        say({
          id: 'node_denied',
          speaker: 'system',
          title: 'ACCESS DENIED',
          text: 'HỆ THỐNG: Node điều khiển đang khóa.\n\nChưa có dữ liệu trạm. Tìm thiết bị đầu cuối có dữ liệu trước đã.'
        })
        break
      }

      game.nodesOn[index] = true
      sfx.switchOn()
      updateHUD()

      const n = game.nodesOn.filter(Boolean).length
      const total = game.nodesOn.length

      say({
        id: 'node_ok_' + index,
        speaker: 'system',
        title: obj.title + ' ONLINE',
        text:
          'HỆ THỐNG: ' + obj.title + ' đã chạy.\n\n' +
          n + '/' + total + ' node điều khiển đang trực tuyến.' +
          (n === total
            ? '\n\nHỆ THỐNG: Trạm tín hiệu sẵn sàng để khôi phục.'
            : '\n\nHỆ THỐNG: Node còn lại nằm ở thực tại bên kia.')
      })
      break
    }

    case 'station': {
      if (game.stationRestored) {
        say({
          id: 'station_on',
          title: 'SIGNAL STATION',
          text: 'HỆ THỐNG: Trạm đang chạy. Tín hiệu ổn định.'
        })
        break
      }

      if (!game.dataFound) {
        sfx.blocked()
        say({
          id: 'station_denied_data',
          speaker: 'system',
          title: 'ACCESS DENIED',
          text: 'HỆ THỐNG: Trạm tín hiệu đang khóa.\n\nChưa có dữ liệu trạm. Tìm thiết bị đầu cuối có dữ liệu trước đã.'
        })
        break
      }

      const n = game.nodesOn.filter(Boolean).length
      if (n < game.nodesOn.length) {
        sfx.blocked()
        say({
          id: 'station_denied_nodes',
          speaker: 'system',
          title: 'ACCESS DENIED',
          text:
            'HỆ THỐNG: Chưa khôi phục được trạm tín hiệu.\n\nNode đang chạy: ' +
            n + '/' + game.nodesOn.length + '. Bật cả hai node trước đã.'
        })
        break
      }

      game.stationRestored = true
      syncGateFromRelays()
      sfx.station()
      updateHUD()
      say({
        id: 'station_restored',
        speaker: 'system',
        title: 'SIGNAL STATION // ONLINE',
        text: level.quest.restoreText
      })
      break
    }
  }
}

/* ------------------------------------------------------------------ */
/*  WORLD SHIFT                                                        */
/* ------------------------------------------------------------------ */

// Both players share one world. A shift needs every living player's spot to
// be free in the other world; otherwise reality is blocked.
function shiftWorld(forced = false) {
  const target = 1 - game.world
  const blocker = cb.players.find(p => !p.lost && blockedAt(p.x, p.y, 11, 11, target))

  if (blocker) {
    if (!forced) {
      blockedTimer = 60
      sfx.blocked()
    }
    return false
  }

  // Keep the last frame for the glitch transition
  prevCtx.clearRect(0, 0, 900, 560)
  prevCtx.drawImage(canvas, 0, 0)

  game.world = target
  shiftEffect = 26
  game.started = true
  sfx.shift()
  setMood(levelIndex, game.world, game.ending)
  updateHUD()

  const color = target === 0 ? '#40e0d0' : '#d78aff'
  for (const p of cb.players) {
    ring(p.x, p.y, color, 10, 90, 24, 3)
    spark(p.x, p.y, color, 16, 3.6, 26)
  }
  shake(3)

  if (forced) showToast('THỰC TẠI BỊ KÉO THEO QUẢN NGỤC')

  if (levelIndex === 0 && target === 1 && !game.flags.heardVoice) {
    setTimeout(() => {
      if (levelIndex !== 0 || ds.isOpen() || game.won || game.flags.heardVoice) return
      game.flags.heardVoice = true
      ds.start('ch1_voice', handleDialogueEnd)
    }, 300)
  }

  autoSave()
  return true
}


/* ------------------------------------------------------------------ */
/*  ENDINGS / MODALS                                                   */
/* ------------------------------------------------------------------ */

function finishGame(ctx) {
  if (!level || level.kind !== 'combat' || !level.finalCore || !canUseFinalCore(gameState, level)) {
    showToast('LÕI CHƯA SẴN SÀNG // KHÔNG THỂ HOÀN THÀNH')
    return
  }
  const intent = ctx?.choice?.intent || 'echo'
  game.finalIntent = intent

  const id = evaluateEnding(gameState)
  game.ending = id
  game.collected = true
  game.won = true

  const isNew = unlockEnding(meta, id)
  saveArchive(meta)
  updateArchiveUI()
  updateHUD()
  updateTimerHUD()

  writeSave(gameState)
  sfx.ending(['collapse', 'betrayal', 'paradox', 'false_reality'].includes(id))
  setMood(level.chapter, game.world, id)
  showEnding(id, isNew)
}

function showEnding(id, isNew = false) {
  const end = ENDINGS[id]
  if (!end) return

  endingEl.style.setProperty('--ending-color', end.color)
  endingEl.innerHTML = `
    <div class="ending-card">
      <div class="ending-tag">${esc(end.tag)}${isNew ? ' // ' + esc(t('ending.newTag')) : ''}</div>
      <h2 class="ending-title">${esc(end.title)}</h2>
      <div class="ending-vi">${esc(end.viTitle)}</div>

      <p class="ending-scene">${esc(fillNames(end.scene, gameState.names))}</p>

      <div class="ending-lines">
        ${end.dialogue
          .map(
            line => `
              <div class="ending-line">
                <span class="ending-speaker">${esc(fillNames(line.speaker, gameState.names))}</span>
                <p>${esc(fillNames(line.text, gameState.names))}</p>
              </div>`
          )
          .join('')}
      </div>

      <p class="ending-message">${esc(fillNames(end.message, gameState.names))}</p>

      <div class="ending-clue">
        <span>${esc(t('ending.unlockNext'))}</span>
        <p>${esc(fillNames(end.clue, gameState.names))}</p>
      </div>

      <div class="ending-meta">
        ${esc(t('ending.profile', { n: meta.endings.length, total: ENDING_ORDER.length }))}
      </div>

      <div class="ending-actions">
        <button id="ending-restart" class="btn-primary" type="button">${esc(t('ending.restart'))}</button>
        ${getReturnableCheckpoint() ? `<button id="ending-checkpoint" type="button">${esc(t('ending.checkpoint'))}</button>` : ''}
        <button id="ending-archive" type="button">${esc(t('ending.archive'))}</button>
      </div>
    </div>
  `

  endingEl.classList.remove('hidden')
  endingEl.querySelector('#ending-restart')?.addEventListener('click', () => {
    getAudio()
    startNewGame({ coop: game.coop })
  })
  endingEl.querySelector('#ending-checkpoint')?.addEventListener('click', () => {
    getAudio()
    returnToCheckpoint()
  })
  endingEl.querySelector('#ending-archive')?.addEventListener('click', () => {
    getAudio()
    openArchiveModal()
  })
}

/** Validated turning-point snapshot: no future-branch flags may leak in. */
function getReturnableCheckpoint() {
  return sanitizeCheckpoint(loadCheckpoint(), levels[levels.length - 1])
}

/** Jump back to the moment before the final choice, keeping archive unlocks. */
function returnToCheckpoint() {
  const cp = getReturnableCheckpoint()
  if (!cp) {
    showToast(t('toast.checkpointFail'))
    return false
  }
  adoptState(gameState, cp)
  levelTimes.length = 0
  hideEnding()
  hideGameOver()
  closeModal()
  loadLevel(levelIndexFor(gameState.progress.sectorId, gameState.progress.chapter), { restore: true })
  writeSave(gameState)
  showToast(t('toast.checkpoint'))
  return true
}

function hideEnding() {
  endingEl.classList.add('hidden')
  endingEl.innerHTML = ''
}

function openModal(title, html) {
  modalTitle.textContent = title
  modalBody.innerHTML = html
  modal.classList.remove('hidden')
  modalBody.scrollTop = 0
}

function closeModal() {
  modal.classList.add('hidden')
  modalBody.innerHTML = ''
}

function openHistoryModal() {
  openModal(t('modal.historyTitle'), historyHTML(game.history, levels))
  if (game.history.length) modalBody.scrollTop = modalBody.scrollHeight
}

function openArchiveModal() {
  openModal(t('modal.archiveTitle'), archiveHTML(meta, ENDINGS, ENDING_ORDER, gameState.names))
  modalBody.querySelector('#archive-bonds')?.addEventListener('click', () => openBondsModal())
}

function openBondsModal() {
  openModal(t('modal.bondsTitle'), bondProfileHTML(gameState))
}

/* ---------- Settings: language, graphics quality, CRT, sound ---------- */

function openSettingsModal() {
  const seg = (name, options, cur) =>
    `<div class="seg" data-set="${name}">` +
    options
      .map(([val, lab]) => `<button type="button" data-val="${val}" class="${cur === val ? 'on' : ''}">${esc(lab)}</button>`)
      .join('') +
    '</div>'
  const row = (label, note, control) =>
    `<div class="set-row"><div class="set-info"><div class="set-label">${esc(label)}</div><small class="set-note">${esc(note)}</small></div>${control}</div>`

  const html = `
    <div class="settings">
      ${row(
        t('set.lang'),
        t('set.langNote'),
        seg('lang', [['vi', t('set.langVi')], ['en', t('set.langEn')]], settings.lang)
      )}
      ${row(
        t('set.gfx'),
        t('set.qualityNote'),
        seg('quality', [['high', t('set.qualityHigh')], ['low', t('set.qualityLow')]], settings.quality)
      )}
      ${row(
        t('set.crt'),
        t('set.crtNote'),
        seg('crt', [['1', t('set.on')], ['0', t('set.off')]], settings.crt ? '1' : '0')
      )}
      ${row(
        t('set.sound'),
        t('set.soundNote'),
        seg('sound', [['1', t('set.on')], ['0', t('set.off')]], settings.sound ? '1' : '0')
      )}
      <div class="settings-foot">${esc(t('set.savedNote'))}</div>
    </div>`

  openModal(t('modal.settingsTitle'), html)

  modalBody.querySelectorAll('.seg button').forEach(btn => {
    btn.addEventListener('click', () => {
      getAudio()
      const group = btn.parentElement.dataset.set
      const val = btn.dataset.val
      if (group === 'lang') settings.lang = val === 'en' ? 'en' : 'vi'
      else if (group === 'quality') settings.quality = val === 'low' ? 'low' : 'high'
      else if (group === 'crt') settings.crt = val === '1'
      else if (group === 'sound') {
        settings.sound = val === '1'
        if (isMuted() === settings.sound) toggleMute()
      }
      saveSettings()
      if (group === 'quality') rebuildBackdrops()
      applyLanguage()
      if (group === 'lang') showToast(t('toast.langChanged'))
      openSettingsModal()
    })
  })
}

/** Re-apply every translated label after a language or settings change. */
function applyLanguage() {
  applyI18n()
  applyBodySettings()
  renderFooter()
  updateMenuNames(false)
  updateTimerHUD()
  updateArchiveUI()
  updateSoundLabel()
  if (level) {
    if (level.kind === 'rift') updateRiftHud()
    else updateHUD()
  }
  echoWing?.refresh()
  firstPerson?.refresh()
  hudSig = ''
  if (cb.players.length) updatePlayersHud()
  const pads = [0, 1].filter(padConnected).length
  const padsEl = document.querySelector('#menu-pads')
  if (padsEl) padsEl.textContent = pads > 0 ? t('menu.pads', { n: pads }) : t('menu.pads0')
}

/* ------------------------------------------------------------------ */
/*  INPUT                                                              */
/* ------------------------------------------------------------------ */

function isBlockedByOverlay() {
  return (
    menuOpen ||
    echoWing?.isOpen() ||
    firstPerson?.isOpen() ||
    cs.isOpen() ||
    !modal.classList.contains('hidden') ||
    !endingEl.classList.contains('hidden') ||
    !gameoverEl.classList.contains('hidden')
  )
}

window.addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  const key = e.key.toLowerCase()
  getAudio()

  if (key === 'm' && !e.repeat) {
    e.preventDefault()
    toggleMute()
    updateSoundLabel()
    return
  }

  if (!modal.classList.contains('hidden')) {
    if (key === 'escape') {
      e.preventDefault()
      closeModal()
    }
    return
  }

  if (firstPerson?.isOpen()) {
    if (firstPerson.handleKey(key)) e.preventDefault()
    return
  }

  if (echoWing?.isOpen()) {
    if (echoWing.handleKey(key)) e.preventDefault()
    return
  }

  if (menuOpen) {
    if (key === 'escape' && loadedFromSave && !e.repeat) {
      e.preventDefault()
      hideMenu()
    }
    return
  }

  if (cs.isOpen()) {
    cs.handleKey(e, key)
    return
  }

  if (!endingEl.classList.contains('hidden')) {
    if (key === 'enter' && !e.repeat) {
      // Let a focused ending button handle its own Enter press (keyboard users
      // tabbing to "XEM HỒ SƠ KẾT THÚC" must not be forced into a new run).
      const focused = document.activeElement
      if (focused && focused.tagName === 'BUTTON' && endingEl.contains(focused)) return
      e.preventDefault()
      startNewGame({ coop: game.coop })
    }
    return
  }

  if (!gameoverEl.classList.contains('hidden')) {
    if ((key === 'r' || key === 'enter') && !e.repeat) {
      const focused = document.activeElement
      if (key === 'enter' && focused && focused.tagName === 'BUTTON' && gameoverEl.contains(focused)) return
      e.preventDefault()
      restartLevel()
    }
    return
  }

  if (ds.isOpen()) {
    ds.handleKey(e, key)
    return
  }

  if (key === 'escape' && !e.repeat) {
    e.preventDefault()
    showMenu()
    return
  }

  keys[key] = true
  if (!e.repeat) tapped[key] = true

  if (shouldPreventDefault(key)) e.preventDefault()

  if (key === 'enter' && game.won && !e.repeat) {
    nextLevel()
    return
  }

  if (key === 'r' && !e.repeat) {
    restartLevel()
  }
})

window.addEventListener('keyup', e => {
  keys[e.key.toLowerCase()] = false
})

window.addEventListener('blur', () => {
  releaseAll()
})

window.addEventListener('pointerdown', () => {
  getAudio()
})

/* ------------------------------------------------------------------ */
/*  UPDATE (fixed 60 Hz step)                                          */
/* ------------------------------------------------------------------ */

function anyNear(x, y, r) {
  return cb.players.some(p => !p.downed && !p.lost && Math.hypot(p.x - x, p.y - y) < r)
}

function touchesRect(p, r) {
  return p.x + 11 > r.x && p.x - 11 < r.x + r.w && p.y + 11 > r.y && p.y - 11 < r.y + r.h
}

function syncPositions() {
  const [a, b] = cb.players
  if (a) {
    game.player.x = a.x
    game.player.y = a.y
    game.hp[0] = Math.round(a.hp)
  }
  if (b) {
    game.p2.x = b.x
    game.p2.y = b.y
    game.hp[1] = Math.round(b.hp)
  }
}

function update(dt) {
  if (menuOpen || cs.isOpen() || echoWing?.isOpen() || firstPerson?.isOpen()) return

  if (fx.hitStop > 0) {
    fx.hitStop--
    return
  }

  frame++
  updateFx()
  updateMotes(game.world)

  if (blockedTimer > 0) blockedTimer--
  if (shiftEffect > 0) shiftEffect--
  if (coreHintTimer > 0) coreHintTimer--

  if (cb.over) {
    if (gameOverTimer > 0) {
      gameOverTimer--
      if (gameOverTimer === 0 && !gameOverShown) showGameOver()
    }
    return
  }

  if (game.won || ds.isOpen()) return

  const intents = readIntents(level?.kind === 'rift' ? (game.coop ? 2 : 1) : cb.players.length)

  if (intents.some(it => it.mx || it.my || it.attack)) game.started = true
  if (game.started) game.elapsed += dt

  if (level?.kind === 'rift') {
    const done = updateRift(intents, { toast: text => showToast(text, 2600) })
    if (ds.isOpen()) return
    if (done) completeRift()
    return
  }

  ensureBoss()
  if (ds.isOpen()) return

  // Shift world / interact (edge-triggered)
  let shifted = false
  for (let i = 0; i < cb.players.length; i++) {
    const p = cb.players[i]
    const it = intents[i]
    if (p.downed || p.lost) continue
    if (it.shift && !shifted) shifted = shiftWorld()
    if (it.interact) handleInteract(p)
  }
  if (ds.isOpen()) return

  updateCombat(intents, hooks)
  updatePuzzles(cb.players, hooks)
  syncPositions()

  // Memory fragments (Chapter 3)
  ;(level.pickups || []).forEach((p, i) => {
    if (game.pickupsGot[i] || p.world !== game.world) return
    if (!anyNear(p.x, p.y, 25)) return

    game.pickupsGot[i] = true
    sfx.core()
    spark(p.x, p.y, worlds[game.world].glow, 14, 3, 26)
    ring(p.x, p.y, worlds[game.world].glow, 6, 50, 22)

    if (game.pickupsGot.every(Boolean) && level.pickupsOpenGate) {
      if (extras.boss) {
        updateHUD()
        say({
          id: 'archive_sealed',
          speaker: 'system',
          title: 'ARCHIVE // BỊ NIÊM PHONG',
          text:
            'HỆ THỐNG: Đã gom đủ ba mảnh ký ức.\n\nCổng lưu trữ vẫn khóa vì còn một đơn vị niêm phong. Phát hiện SENTINEL-9 ở WORLD A.'
        })
      } else {
        syncGateFromRelays()
        sfx.station()
        updateHUD()
        say({
          id: 'archive_open',
          speaker: 'system',
          title: 'ARCHIVE // MỞ KHÓA',
          text: level.pickupsDoneText
        })
      }
    } else {
      updateHUD()
    }
  })

  if (ds.isOpen()) return

  // Core
  const core = level.core
  if (!game.collected && game.world === core.world && anyNear(core.x, core.y, 25)) {
    if (level.finalCore) {
      if (!canUseFinalCore(gameState, level)) {
        if (coreHintTimer <= 0) {
          coreHintTimer = 180
          sfx.blocked()
          if (!expectedGateOpen(gameState, level)) showToast('LÕI ĐANG NGỦ // CẦN ĐÁNH THỨC ĐỦ 3 ẤN KÝ')
          else showToast('QUẢN NGỤC VẪN CÒN // HẠ NÓ TRƯỚC KHI CHẠM LÕI')
        }
      } else {
        // Turning-point snapshot: lets the player return here after any ending.
        writeCheckpoint(gameState)
        ds.start('final_choice', c => finishGame(c))
        return
      }
    } else if (level.coreDialogue) {
      ds.start(level.coreDialogue, c => {
        game.collected = true
        game.flags.coreDialogueDone = true
        sfx.core()
        handleDialogueEnd(c)
      })
      return
    } else {
      game.collected = true
      sfx.core()
      ring(core.x, core.y, '#ffe66d', 8, 90, 28, 3)
      spark(core.x, core.y, '#ffe66d', 24, 4, 34, 3)
      updateHUD()
      autoSave()
    }
  }

  // Exit — only opens when the central progression rule confirms the sector.
  const door = level.door
  const doorReady = game.collected && canCompleteCombatSector(gameState, level)
  const atDoor = cb.players.some(p => !p.downed && !p.lost && touchesRect(p, door))
  if (game.collected && !level.finalCore && atDoor && !doorReady) {
    if (coreHintTimer <= 0) {
      coreHintTimer = 180
      sfx.blocked()
      showToast('LỐI THOÁT ĐANG KHÓA // HOÀN THÀNH NHIỆM VỤ TRƯỚC')
    }
  }
  if (doorReady && !level.finalCore && atDoor) {
    game.won = true
    levelTimes[levelIndex] = game.elapsed

    if (game.coop && cb.players.every(p => !p.downed && !p.lost)) {
      bumpOnce('bondch_' + levelIndex, { stats: { bond: 1 } })
    }

    const prev = meta.best[level.sectorId]
    newRecord = prev !== undefined && game.elapsed < prev
    if (prev === undefined || game.elapsed < prev) {
      meta.best[level.sectorId] = game.elapsed
      saveArchive(meta)
    }

    setBossMusic(false)
    updateHUD()
    sfx.win()
    writeSave(gameState)
  }
}

function completeRift() {
  if (game.won) return
  if (!level || level.kind !== 'rift' || !canCompleteRift(gameState, level, rift.players)) {
    game.won = false
    return
  }
  game.won = true
  levelTimes[levelIndex] = game.elapsed

  if (game.coop) bumpOnce('bondch_' + levelIndex, { stats: { bond: 1 } })

  const prev = meta.best[level.sectorId]
  newRecord = prev !== undefined && game.elapsed < prev
  if (prev === undefined || game.elapsed < prev) {
    meta.best[level.sectorId] = game.elapsed
    saveArchive(meta)
  }

  updateRiftHud()
  sfx.win()
  writeSave(gameState)
}


/* ------------------------------------------------------------------ */
/*  DRAWING                                                            */
/* ------------------------------------------------------------------ */

const NPC_SCALE = 2

// NPC models ported from PARALLAX DEMO: 20 x 30 pixel sprites scaled 2x,
// with the ECHO projector pad, holo cone and scanlines.
function drawNpc(n) {
  const x = n.x
  const t = Date.now() * 0.06 // ms -> 60 Hz frame units (same clock as heroFrame)
  const kind = n.kind || 'echo'
  const isEcho = kind === 'echo'
  const glow = kind === 'observer' ? '#f4f7ff' : kind === 'nova' ? '#d78aff' : kind === 'subject07' ? '#ff9d6c' : '#40e0d0'
  const bob = isEcho && Math.sin(t * 0.15 + x) > 0.86 ? 2 : 0
  const base = n.y + 14
  const w = HERO_FRAME_W * NPC_SCALE
  const h = HERO_FRAME_H * NPC_SCALE

  ctx.save()
  ctx.imageSmoothingEnabled = false

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  ctx.beginPath()
  ctx.ellipse(x, base, 17, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  if (isEcho) {
    // projector pad + holo cone
    ctx.fillStyle = '#0f2433'
    ctx.fillRect(x - 20, base - 8, 40, 8)
    ctx.fillStyle = glow
    ctx.fillRect(x - 16, base - 10, 32, 2)
    ctx.globalAlpha = 0.25
    ctx.fillRect(x - 16, base - h + 12, 32, h - 24)
    ctx.globalAlpha = Math.sin(t * 0.15 + x) > 0.92 ? 0.55 : 0.92
  }

  const spr = npcFrame(kind, 'idle', t)
  ctx.drawImage(spr, Math.round(x - w / 2), Math.round(base - h + bob), w, h)
  ctx.globalAlpha = 1

  if (isEcho) {
    // holo scanlines
    ctx.fillStyle = glow
    ctx.globalAlpha = 0.35
    for (let y = base - h + 4 + bob; y < base - 4; y += 10) ctx.fillRect(x - 18, y, 36, 2)
    ctx.globalAlpha = 1
  }

  ctx.font = '10px monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = glow
  ctx.fillText(n.name, x, base - h - 8)

  ctx.restore()
  ctx.textAlign = 'left'
}

function drawNode(n, i) {
  const on = game.nodesOn[i]
  const color = on ? '#54e38e' : '#e0a43c'

  ctx.save()
  ctx.fillStyle = '#182b40'
  ctx.fillRect(n.x - 14, n.y - 17, 28, 34)

  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(n.x - 14, n.y - 17, 28, 34)

  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = on ? 16 : 6
  ctx.fillRect(n.x - 7, n.y - 10, 14, 14)
  ctx.shadowBlur = 0

  ctx.fillStyle = '#ffffff'
  ctx.font = '11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(n.label + (on ? ' ON' : ''), n.x, n.y - 28)
  ctx.restore()
  ctx.textAlign = 'left'
}

function drawStation(s) {
  const ready = game.dataFound && game.nodesOn.length > 0 && game.nodesOn.every(Boolean)
  const color = game.stationRestored ? '#54e38e' : ready ? '#e0a43c' : '#e05b65'

  ctx.save()

  ctx.fillStyle = '#182b40'
  ctx.fillRect(s.x - 18, s.y + 4, 36, 16)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(s.x - 18, s.y + 4, 36, 16)

  ctx.fillStyle = '#233a52'
  ctx.fillRect(s.x - 5, s.y - 30, 10, 36)
  ctx.strokeRect(s.x - 5, s.y - 30, 10, 36)

  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = game.stationRestored ? 18 : 8
  ctx.beginPath()
  ctx.arc(s.x, s.y - 36, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0

  if (game.stationRestored) {
    const t = (Date.now() / 700) % 1
    for (let k = 0; k < 2; k++) {
      const p = (t + k * 0.5) % 1
      ctx.strokeStyle = `rgba(84,227,142,${(1 - p) * 0.6})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(s.x, s.y - 36, 8 + p * 34, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  ctx.fillStyle = '#ffffff'
  ctx.font = '11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(game.stationRestored ? 'STATION ONLINE' : 'STATION OFFLINE', s.x, s.y - 56)

  ctx.restore()
  ctx.textAlign = 'left'
}

function drawRelay(r) {
  const on = !!game.flags[r.flag]
  const color = on ? '#54e38e' : '#e0a43c'
  const pulse = 1 + Math.sin(Date.now() / 240 + r.x) * (on ? 0.04 : 0.1)

  ctx.save()
  ctx.fillStyle = '#182b40'
  ctx.fillRect(r.x - 17, r.y - 10, 34, 28)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.strokeRect(r.x - 17, r.y - 10, 34, 28)

  ctx.translate(r.x, r.y - 24)
  ctx.scale(pulse, pulse)
  ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = on ? 14 : 6
  ctx.lineWidth = 2
  ctx.strokeRect(-8, -8, 16, 16)
  ctx.beginPath()
  ctx.moveTo(-8, -8)
  ctx.lineTo(8, 8)
  ctx.moveTo(8, -8)
  ctx.lineTo(-8, 8)
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.restore()

  ctx.save()
  ctx.fillStyle = color
  ctx.font = '10px monospace'
  ctx.textAlign = 'center'
  ctx.fillText((on ? '✓ ' : '') + r.title.split('//')[0].trim(), r.x, r.y + 32)
  ctx.restore()
  ctx.textAlign = 'left'
}

function drawBarrier(b) {
  const pulse = 0.55 + Math.sin(Date.now() / 160) * 0.25

  ctx.save()
  ctx.fillStyle = `rgba(224,91,101,${0.28 + pulse * 0.25})`
  ctx.fillRect(b.x, b.y, b.w, b.h)

  ctx.strokeStyle = `rgba(255,130,145,${pulse + 0.2})`
  ctx.lineWidth = 2
  ctx.strokeRect(b.x, b.y, b.w, b.h)

  ctx.beginPath()
  for (let y = b.y + 14; y < b.y + b.h; y += 22) {
    ctx.moveTo(b.x, y)
    ctx.lineTo(b.x + b.w, y - 12)
  }
  ctx.stroke()

  ctx.translate(b.x + b.w / 2, b.y + b.h / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillStyle = '#ffd7dc'
  ctx.font = '10px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(b.label || 'RÀO CẢN', 0, 4)
  ctx.restore()
  ctx.textAlign = 'left'
}

function drawEchoGate(g, frame) {
  const done = !!game.flags.echoWingDone
  const color = done ? '#54e38e' : '#40e0d0'
  ctx.save()
  ctx.fillStyle = '#0c1620'
  ctx.fillRect(g.x - 20, g.y - 34, 40, 40)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.shadowColor = color
  ctx.shadowBlur = 8 + Math.sin(frame * 0.08) * 4
  ctx.strokeRect(g.x - 18, g.y - 32, 36, 36)
  ctx.fillStyle = color
  ctx.globalAlpha = 0.25 + 0.15 * Math.sin(frame * 0.1)
  ctx.fillRect(g.x - 13, g.y - 27, 26, 26)
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.moveTo(g.x, g.y - 22)
  ctx.lineTo(g.x + 9, g.y - 13)
  ctx.lineTo(g.x, g.y - 4)
  ctx.lineTo(g.x - 9, g.y - 13)
  ctx.closePath()
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#cfe9f2'
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(done ? 'KHU ECHO ✓' : 'KHU ECHO', g.x, g.y + 20)
  ctx.restore()
  ctx.textAlign = 'left'
}

function drawFpGate(g, frame) {
  const done = !!game.flags.fpEchoSolved
  const color = done ? '#ffe66d' : '#f2f7ff'
  ctx.save()
  ctx.fillStyle = '#141c24'
  ctx.fillRect(g.x - 16, g.y - 22, 32, 26)
  ctx.strokeStyle = '#8a6f3a'
  ctx.lineWidth = 2
  ctx.strokeRect(g.x - 14, g.y - 20, 28, 22)
  ctx.strokeStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = done ? 14 : 6
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(g.x, g.y - 9, 10, 6 + Math.sin(frame * 0.07) * 0.6, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(g.x, g.y - 9, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#cfe9f2'
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(done ? 'ĐÃ NHÌN THẤY' : 'LĂNG KÍNH', g.x, g.y + 18)
  ctx.restore()
  ctx.textAlign = 'left'
}

function drawGlyph(g) {
  const d = Math.min(...cb.players.map(p => Math.hypot(p.x - g.x, p.y - g.y)))
  const alpha = d < 90 ? 0.8 : d < 220 ? 0.3 : 0.13
  const t = Date.now() / 700

  ctx.save()
  ctx.translate(g.x, g.y)
  ctx.rotate(Math.PI / 4 + t * 0.25)
  ctx.strokeStyle = `rgba(242,247,255,${alpha})`
  ctx.lineWidth = 1.5
  ctx.shadowColor = `rgba(255,255,255,${alpha})`
  ctx.shadowBlur = d < 90 ? 12 : 4
  ctx.strokeRect(-8, -8, 16, 16)
  ctx.strokeRect(-4, -4, 8, 8)
  ctx.shadowBlur = 0
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = `rgba(215,138,255,${alpha * 0.5})`
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(g.x, g.y, 14 + Math.sin(t * 2) * 2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function promptKey(p) {
  return p.id === 0 ? 'F' : ','
}

function promptText(target) {
  const { type, obj, index } = target
  let text = null
  let y = obj.y - 46

  if (type === 'terminal') {
    if (obj.cond && !checkCond(gameState, obj.cond)) {
      text = t('prompt.checkLock')
    } else if (obj.gives === 'data' && !game.dataFound) {
      text = t('prompt.loadData')
    } else {
      text = t('prompt.read')
    }
    y = obj.y - 28
  } else if (type === 'switch') {
    text = game.gateOpen ? null : t('prompt.activate')
  } else if (type === 'node') {
    text = game.nodesOn[index] ? null : t('prompt.activate')
  } else if (type === 'station') {
    text = game.stationRestored ? null : t('prompt.restore')
    y = obj.y - 72
  } else if (type === 'npc') {
    text = t('prompt.talk')
    y = obj.y - 60
  } else if (type === 'relay') {
    text = game.flags[obj.flag] ? null : t('prompt.activate')
    y = obj.y - 52
  } else if (type === 'glyph') {
    text = t('prompt.touch')
    y = obj.y - 34
  } else if (type === 'heal') {
    text = obj.used ? null : t('prompt.repair')
    y = obj.y - 40
  } else if (type === 'remnant') {
    text = t('prompt.release')
    y = obj.y - 40
  } else if (type === 'echoGate') {
    text = game.flags.echoWingDone ? '[K] KHU ECHO' : '[K] BƯỚC VÀO KHU ECHO'
    y = obj.y - 56
  } else if (type === 'fpGate') {
    text = game.flags.fpEchoSolved ? '[K] PHÒNG QUAN SÁT' : '[K] NHÌN QUA LĂNG KÍNH'
    y = obj.y - 56
  }

  return text ? { text, x: obj.x, y } : null
}

function drawPrompts() {
  const alive = cb.players.filter(p => !p.downed && !p.lost)
  const seen = new Map()

  for (const p of alive) {
    const target = findInteractable(p)
    if (!target) continue
    const pt = promptText(target)
    if (!pt) continue

    const keyId = target.obj
    const keyLabel = promptKey(p)
    if (seen.has(keyId)) {
      seen.get(keyId).labels.push(keyLabel)
    } else {
      seen.set(keyId, { pt, labels: [keyLabel] })
    }
  }

  ctx.save()
  ctx.font = '11px monospace'
  ctx.textAlign = 'center'
  ctx.shadowColor = '#000000'
  ctx.shadowBlur = 4
  ctx.fillStyle = '#ffffff'

  for (const { pt, labels } of seen.values()) {
    ctx.fillText(pt.text.replace('K', labels.join('/')), pt.x, pt.y)
  }

  // Revive prompts
  for (const p of cb.players) {
    if (!p.downed || p.lost) continue
    const mate = cb.players.find(q => q !== p && !q.downed && !q.lost)
    if (!mate) continue
    ctx.fillStyle = '#54e38e'
    ctx.fillText(t('prompt.revive', { k: promptKey(mate) }), p.x, p.y - 48)
  }

  ctx.restore()
  ctx.textAlign = 'left'
}


function drawWinScreen() {
  const pulse = 1 + Math.sin(Date.now() / 250) * 0.08

  ctx.fillStyle = 'rgba(5,8,18,0.9)'
  ctx.fillRect(0, 0, 900, 560)

  ctx.save()
  ctx.translate(450, 132)
  ctx.rotate(Math.PI / 4)
  ctx.scale(pulse, pulse)

  ctx.shadowColor = '#ffe66d'
  ctx.shadowBlur = 30
  ctx.fillStyle = '#ffe66d'
  ctx.fillRect(-15, -15, 30, 30)

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-7, -7, 14, 14)
  ctx.restore()

  ctx.textAlign = 'center'

  ctx.shadowColor = '#54e38e'
  ctx.shadowBlur = 20
  ctx.fillStyle = '#54e38e'
  ctx.font = 'bold 30px monospace'
  ctx.fillText(t('win.complete'), 450, 228)

  ctx.shadowBlur = 0
  ctx.fillStyle = '#b8c7d9'
  ctx.font = '13px monospace'
  ctx.fillText(level.sector + ' // ' + level.title, 450, 260)

  const epilogue = val(level.epilogue)
  if (epilogue) {
    ctx.fillStyle = '#ffe66d'
    ctx.font = '12px monospace'
    ctx.fillText(epilogue, 450, 288)
  }

  ctx.fillStyle = '#ffffff'
  ctx.font = '16px monospace'
  ctx.fillText(t('win.time') + '   ' + formatTime(game.elapsed), 450, 326)

  ctx.fillStyle = newRecord ? '#ffe66d' : '#b8c7d9'
  ctx.fillText(
    t('win.best') + '   ' + formatTime(meta.best[level.sectorId] ?? game.elapsed) + (newRecord ? '   ' + t('win.newRecord') : ''),
    450,
    354
  )

  const next = levels[levelIndex + 1]
  ctx.fillStyle = '#ffffff'
  ctx.font = '15px monospace'
  ctx.fillText(next ? t('win.next', { title: next.title }) : t('win.nextEnd'), 450, 416)

  ctx.fillStyle = '#7893a3'
  ctx.font = '12px monospace'
  ctx.fillText(t('win.retry'), 450, 450)

  ctx.textAlign = 'left'
}

function drawVaultLoot() {
  // Soft glow on repair stations and plates so they read as "interactive"
  const current = worlds[game.world]

  pz.heals.forEach(h => {
    if (h.world === game.world) drawHealStation(ctx, h, frame)
  })
  pz.plates.forEach(pl => {
    if (pl.world === game.world) drawPlate(ctx, pl, frame, current.glow)
  })
}

function drawLighting() {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const tint = game.world === 0 ? '64,224,208' : '215,138,255'

  for (const p of cb.players) {
    if (p.lost) continue
    const r = 150
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, r)
    g.addColorStop(0, `rgba(${tint},${p.downed ? 0.05 : 0.15})`)
    g.addColorStop(1, `rgba(${tint},0)`)
    ctx.fillStyle = g
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2)
  }

  const boss = cb.boss
  if (boss && !boss.dead && boss.world === game.world) {
    const g = ctx.createRadialGradient(boss.x, boss.y, 6, boss.x, boss.y, 170)
    g.addColorStop(0, 'rgba(255,120,110,0.16)')
    g.addColorStop(1, 'rgba(255,120,110,0)')
    ctx.fillStyle = g
    ctx.fillRect(boss.x - 170, boss.y - 170, 340, 340)
  }

  ctx.restore()
}

function draw() {
  if (level?.kind === 'rift') {
    ctx.save()
    if (fx.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake)
    }
    updateRiftHud()
    drawRift(ctx, frame)
    ctx.restore()
    if (game.won && !game.ending) drawWinScreen()
    return
  }

  const current = worlds[game.world]

  ctx.save()
  if (fx.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake)
  }

  ctx.drawImage(backdrops[game.world], 0, 0)
  for (const tx of TORCHES) drawTorchFlame(ctx, tx, TORCH_Y, game.world, frame, rpgDetail())
  drawMotes(ctx, game.world, frame)

  // Red blocks: cursed stone pillars, present in both worlds
  redBlocks.forEach(r => drawRedBlock(ctx, r, game.world, frame))

  // Linked-world barriers: exist in one world until their relay is online
  barriers.forEach(b => {
    if ((b.world === game.world || b.world === 'both') && !game.flags[b.flag]) drawBarrier(b)
  })

  // Vault doors and breakable crystals
  pz.doors.forEach(d => {
    if (d.world === game.world || d.world === 'both') {
      drawDoor(ctx, d, frame, !!game.flags['door_' + d.id])
    }
  })
  pz.crystals.forEach(c => {
    if (c.world === game.world || c.world === 'both') drawCrystal(ctx, c, frame)
  })

  // Signal ambience once the Chapter 02 station is online
  if (game.stationRestored) {
    const off = (Date.now() / 40) % 40

    ctx.save()
    ctx.beginPath()
    ctx.rect(30, 30, 840, 500)
    ctx.clip()
    ctx.fillStyle = 'rgba(84,227,142,0.05)'
    for (let y = -40 + off; y < 560; y += 40) {
      ctx.fillRect(30, y, 840, 6)
    }
    ctx.restore()
  }

  // Hidden glyphs (not marked on the HUD or map)
  glyphs.forEach(g => {
    if (g.world !== game.world || game.flags[g.id] || !checkCond(gameState, g.cond)) return
    drawGlyph(g)
  })

  drawVaultLoot()

  // Terminals: stone lecterns with a glowing rune tablet
  setRpgWorld(game.world)
  terminals.forEach(tm => {
    if (tm.world !== game.world) return
    const locked = tm.cond && !checkCond(gameState, tm.cond)
    const color = locked ? '#9a8ab5' : current.glow
    const read = !!game.flags['read_' + tm.id]
    drawTerminalProp(ctx, tm, color, read, locked, frame)

    if (tm.gives && !game.dataFound) {
      ctx.save()
      ctx.globalAlpha = 0.6 + Math.sin(Date.now() / 200) * 0.4
      ctx.fillStyle = '#ffe66d'
      ctx.shadowColor = '#ffe66d'
      ctx.shadowBlur = 8
      ctx.font = 'bold 16px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('!', tm.x, tm.y - 32)
      ctx.restore()
      ctx.textAlign = 'left'
    }
  })

  // Chapter 01 switch (only in its own world): lever on a carved base
  const sw = level.switch
  if (sw && game.world === sw.world) {
    drawSwitchProp(ctx, sw, game.gateOpen, game.world, frame)
    ctx.save()
    ctx.fillStyle = game.gateOpen ? '#54e38e' : '#ffe66d'
    ctx.font = 'bold 10px monospace'
    ctx.textAlign = 'center'
    ctx.shadowColor = '#000000'
    ctx.shadowBlur = 4
    ctx.fillText(game.gateOpen ? 'ON' : 'SWITCH', sw.x, sw.y - 36)
    ctx.restore()
    ctx.textAlign = 'left'
  }

  // Chapter 02 control nodes and signal station
  if (level.quest) {
    level.quest.nodes.forEach((n, i) => {
      if (n.world === game.world) drawNode(n, i)
    })
    if (level.quest.station.world === game.world) {
      drawStation(level.quest.station)
    }
  }

  // Relays: linked switches for Chapters 04 and 05
  relays.forEach(r => {
    if (r.world === game.world) drawRelay(r)
  })

  // NPCs
  npcs.forEach(n => {
    if (n.world === game.world && checkCond(gameState, n.cond)) drawNpc(n)
  })

  // Echo Wing door (Chapter 4) and the first-person Observer lens (Chapter 5)
  if (level.echoGate && level.echoGate.world === game.world) drawEchoGate(level.echoGate, frame)
  if (level.fpGate && level.fpGate.world === game.world) drawFpGate(level.fpGate, frame)

  // Gate: iron portcullis, blocks both worlds until opened
  if (!game.gateOpen) {
    drawGateProp(ctx, level.gate, level.gateLabel, game.world, frame)
  } else if (level.bridge && game.world === 1) {
    ctx.save()
    ctx.fillStyle = 'rgba(64,224,208,0.16)'
    ctx.fillRect(625, 263, 65, 34)
    ctx.strokeStyle = 'rgba(201,163,90,0.9)'
    ctx.lineWidth = 3
    ctx.strokeRect(625, 263, 65, 34)
    ctx.strokeStyle = 'rgba(64,224,208,0.55)'
    ctx.lineWidth = 1
    for (let x = 633; x < 690; x += 10) {
      ctx.beginPath()
      ctx.moveTo(x, 265)
      ctx.lineTo(x, 295)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Memory fragments
  ;(level.pickups || []).forEach((p, i) => {
    if (game.pickupsGot[i] || p.world !== game.world) return

    const pulse = 1 + Math.sin(Date.now() / 220 + i) * 0.15

    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.PI / 4)
    ctx.scale(pulse, pulse)
    ctx.shadowColor = current.glow
    ctx.shadowBlur = 16
    ctx.fillStyle = current.glow
    ctx.fillRect(-7, -7, 14, 14)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-3, -3, 6, 6)
    ctx.restore()
  })

  // Energy core (only in its own world)
  const core = level.core
  if (!game.collected && game.world === core.world) {
    const dormant = level.finalCore && (!game.gateOpen || (extras.boss && !bossDefeated()))
    const pulse = 1 + Math.sin(Date.now() / 180) * (dormant ? 0.05 : 0.15)

    ctx.save()
    ctx.translate(core.x, core.y)
    ctx.rotate(Math.PI / 4)
    ctx.scale(pulse, pulse)

    ctx.shadowColor = dormant ? '#e05b65' : '#ffe66d'
    ctx.shadowBlur = dormant ? 10 : 24
    ctx.fillStyle = dormant ? '#7a3440' : '#ffe66d'
    ctx.fillRect(-10, -10, 20, 20)

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-5, -5, 10, 10)
    ctx.restore()

    if (!dormant) {
      ctx.save()
      ctx.strokeStyle = 'rgba(255,230,109,0.35)'
      ctx.lineWidth = 1.5
      const k = (frame % 60) / 60
      ctx.beginPath()
      ctx.arc(core.x, core.y, 14 + k * 26, 0, Math.PI * 2)
      ctx.globalAlpha = 1 - k
      ctx.stroke()
      ctx.restore()
    }
  }

  // Exit: arched door with an iron-banded wood leaf, green light when open
  if (!level.finalCore || !game.gateOpen) {
    drawExitDoorProp(ctx, level.door, game.collected, game.world, frame)
  }

  // Crates
  pz.crates.forEach(c => {
    if (c.world === game.world) drawCrate(ctx, c, current.glow)
  })

  // Combat layer: telegraphs, orbs, then characters depth-sorted by y
  drawTelegraphs(
    ctx,
    cb.enemies.filter(e => e.world === game.world),
    frame
  )

  cb.orbs.forEach(o => {
    if (o.world === game.world) drawOrb(ctx, o, frame)
  })

  const ents = []
  cb.enemies.forEach(e => {
    if (e.dead) return
    if (e.world === game.world) ents.push({ y: e.y, draw: () => drawEnemy(ctx, e, frame) })
    else if (e.boss || e.type === 'phantom') ents.push({ y: e.y, draw: () => drawGhost(ctx, e, frame) })
  })
  cb.players.forEach(p => {
    if (p.lost) return
    ents.push({
      y: p.y,
      draw: () => {
        drawHero(ctx, p, frame, current.glow)
        if (p.downed) drawReviveRing(ctx, p, p.reviveP / 72, frame)
      }
    })
  })
  ents.sort((a, b) => a.y - b.y).forEach(e => e.draw())

  cb.bullets.forEach(b => {
    if (b.world === game.world) drawBullet(ctx, b, frame)
  })
  drawSlashes(ctx, cb.slashes)

  drawLighting()
  drawFx(ctx)

  if (!game.won && !ds.isOpen() && endingEl.classList.contains('hidden')) drawPrompts()

  // Player name tags (co-op only)
  if (game.coop) {
    ctx.save()
    ctx.font = 'bold 10px monospace'
    ctx.textAlign = 'center'
    for (const p of cb.players) {
      if (p.lost) continue
      ctx.fillStyle = p.id === 0 ? '#a77be0' : '#ff8fb0'
      ctx.fillText('P' + (p.id + 1), p.x, p.y - (p.downed ? 12 : 54))
    }
    ctx.restore()
  }

  ctx.restore() // end of shaken layer

  ctx.drawImage(vignette, 0, 0)

  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.font = '12px monospace'
  ctx.fillText('PARALLAX // ' + level.title, 45, 550)
  ctx.textAlign = 'right'
  ctx.fillText(current.name, 855, 550)
  ctx.textAlign = 'left'

  if (blockedTimer > 0) {
    ctx.save()
    ctx.globalAlpha = Math.min(1, blockedTimer / 20)
    ctx.textAlign = 'center'
    ctx.font = 'bold 13px monospace'
    ctx.shadowColor = '#ff5268'
    ctx.shadowBlur = 10
    ctx.fillStyle = '#ff5268'
    const lead = cb.players[0]
    const tx = Math.max(110, Math.min(790, lead.x))
    ctx.fillText('REALITY BLOCKED', tx, lead.y - 42)
    ctx.restore()
    ctx.textAlign = 'left'
  }

  // World-shift transition: tint + sliced ghost of the previous frame
  if (shiftEffect > 0) {
    const k = shiftEffect / 26
    ctx.fillStyle =
      game.world === 0 ? `rgba(64,224,208,${k * 0.4})` : `rgba(180,70,255,${k * 0.4})`
    ctx.fillRect(0, 0, 900, 560)

    ctx.save()
    ctx.globalAlpha = k * 0.7
    for (let i = 0; i < 8; i++) {
      const sy = Math.floor(Math.random() * 520)
      const sh = 10 + Math.floor(Math.random() * 40)
      const ox = (Math.random() - 0.5) * 60 * k
      ctx.drawImage(prevFrame, 0, sy, 900, sh, ox, sy, 900, sh)
    }
    ctx.restore()

    for (let i = 0; i < 8; i++) {
      const y = Math.random() * 560
      ctx.fillStyle = 'rgba(255,255,255,0.12)'
      ctx.fillRect(0, y, 900, 2)
    }
  }

  if (fx.flash > 0) {
    ctx.save()
    ctx.globalAlpha = Math.min(0.8, fx.flash)
    ctx.fillStyle = fx.flashColor
    ctx.fillRect(0, 0, 900, 560)
    ctx.restore()
  }

  // Low-health warning
  const lead = cb.players[0]
  if (lead && !lead.downed && lead.hp <= 30) {
    const k = 0.15 + 0.1 * Math.sin(frame * 0.2)
    const g = ctx.createRadialGradient(450, 280, 260, 450, 280, 560)
    g.addColorStop(0, 'rgba(255,40,70,0)')
    g.addColorStop(1, `rgba(255,40,70,${k})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 900, 560)
  }

  if (game.won && !game.ending) drawWinScreen()
}

/* ------------------------------------------------------------------ */
/*  LOOP                                                               */
/* ------------------------------------------------------------------ */

function gameLoop(now) {
  const dt = Math.min(100, now - lastTime)
  lastTime = now

  acc += dt
  let steps = 0
  while (acc >= STEP && steps < 5) {
    update(STEP)
    acc -= STEP
    steps++
  }
  if (steps === 5) acc = 0

  draw()
  updateTimerHUD()
  updatePlayersHud()

  requestAnimationFrame(gameLoop)
}

/* ------------------------------------------------------------------ */
/*  BOOT                                                               */
/* ------------------------------------------------------------------ */

ds = createDialogueSystem({ sfx })
cs = createCutscene({ sfx })
echoWing = createEchoWing({
  sfx,
  onBonds: () => openBondsModal(),
  onChange: () => {
    autoSave()
    updateHUD()
    updateArchiveUI()
    hudSig = ''
    if (cb.players.length) updatePlayersHud()
  }
})
echoWing.bindState(gameState)
firstPerson = createFirstPerson({
  sfx,
  onChange: () => {
    autoSave()
    updateHUD()
    updateArchiveUI()
    hudSig = ''
    if (cb.players.length) updatePlayersHud()
  },
  onSolve: () => {
    const isNew = unlockEnding(meta, 'true_parallax')
    saveArchive(meta)
    updateArchiveUI()
    writeSave(gameState)
    showToast(
      isNew ? 'HỒ SƠ MỚI // TRUE PARALLAX' : 'GÓC NHÌN ĐÃ MỞ KHÓA TRUE PARALLAX',
      3200
    )
  },
  onExit: () => {
    autoSave()
    updateHUD()
  }
})
firstPerson.bindState(gameState)

function bindClick(id, fn) {
  document.querySelector(id).addEventListener('click', e => {
    e.currentTarget.blur()
    getAudio()
    fn()
  })
}

bindClick('#btn-save', () => saveGame({ notify: true }))
bindClick('#btn-load', () => continueFromSave({ notify: true }))
bindClick('#btn-history', () => openHistoryModal())
bindClick('#btn-archive', () => openArchiveModal())
bindClick('#btn-coop', () => toggleCoop())
bindClick('#btn-settings', () => openSettingsModal())
bindClick('#btn-menu', () => showMenu())
bindClick('#menu-settings', () => openSettingsModal())
bindClick('#menu-echo', () => echoWing.open())
bindClick('#menu-bonds', () => openBondsModal())

bindClick('#menu-continue', () => {
  if (loadedFromSave) hideMenu()
})
bindClick('#menu-solo', () => startNewGame({ coop: false }))
bindClick('#menu-coop', () => startNewGame({ coop: true }))

nameP1Input?.addEventListener('input', () => updateMenuNames(true))
nameP2Input?.addEventListener('input', () => updateMenuNames(true))
nameP1Input?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault()
    startNewGame({ coop: false })
  }
})
nameP2Input?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault()
    startNewGame({ coop: true })
  }
})

bindClick('#go-retry', () => restartLevel())
bindClick('#go-load', () => {
  if (!continueFromSave({ notify: true })) restartLevel()
})
bindClick('#go-menu', () => showMenu())

document.querySelector('#modal-close').addEventListener('click', closeModal)
modal.addEventListener('click', e => {
  if (e.target === modal) closeModal()
})

window.addEventListener('gamepadconnected', () => {
  const pads = [0, 1].filter(padConnected).length
  document.querySelector('#menu-pads').textContent = `Đã kết nối ${pads} tay cầm.`
  showToast('ĐÃ KẾT NỐI TAY CẦM')
})

setInterval(autoSave, 8000)
window.addEventListener('beforeunload', autoSave)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') autoSave()
})

updateArchiveUI()
loadedFromSave = continueFromSave()
if (!loadedFromSave) loadLevel(0, { announce: false })
applyLanguage()
showMenu()

/* QA / debug hook (used by automated checks; harmless in normal play). */
window.__PARALLAX__ = {
  state: gameState,
  game,
  settings,
  openSettingsModal,
  openBondsModal,
  echoWing,
  applyLanguage,
  rebuildBackdrops,
  levels,
  meta,
  rift,
  updateRift,
  initRift,
  syncRiftCoop,
  evaluateEnding,
  loadLevel,
  finishGame,
  completeRift,
  showEnding,
  openArchiveModal,
  openHistoryModal,
  firstPerson,
  returnToCheckpoint,
  ds,
  cs,
  get levelIndex() {
    return levelIndex
  },
  get level() {
    return level
  },
  get menuOpen() {
    return menuOpen
  },
  tick(n = 1) {
    for (let i = 0; i < n; i++) update(1000 / 60)
    draw()
    updateTimerHUD()
    updatePlayersHud()
  },
  render() {
    draw()
  },
  key(k) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
  },
  keyUp(k) {
    window.dispatchEvent(new KeyboardEvent('keyup', { key: k }))
  },
  blur() {
    window.dispatchEvent(new Event('blur'))
  },
  startNewGame,
  continueFromSave,
  saveGame,
  showMenu,
  hideMenu,
  toggleCoop,
  refresh() {
    if (level?.kind === 'rift') updateRiftHud()
    else updateHUD()
    updateTimerHUD()
    updatePlayersHud()
    draw()
  }
}

requestAnimationFrame(now => {
  lastTime = now
  requestAnimationFrame(gameLoop)
})
