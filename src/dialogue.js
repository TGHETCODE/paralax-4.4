/* ==========================================================================
   PARALLAX // systems/dialogue.js
   Dialogue tree engine: typewriter, conditional choices, relationships,
   hidden choices, history and consequences. Dialogue data lives in data/.
   ========================================================================== */

import { CHARACTERS, dialogues } from './data/dialogues.js'
import { gameState, applyEffects, checkCond, addHistory } from './state.js'
import { t } from './settings.js'
import { drawPortrait } from './portraits.js'

function val(x) {
  return typeof x === 'function' ? x() : x
}

export function createDialogueSystem({ sfx }) {
  const root = document.querySelector('#dialogue')
  const portraitEl = document.querySelector('#dialogue-portrait')
  const labelEl = document.querySelector('#dialogue-label')
  const titleEl = document.querySelector('#dialogue-title')
  const statusEl = document.querySelector('#dialogue-status')
  const textEl = document.querySelector('#dialogue-text')
  const choicesEl = document.querySelector('#dialogue-choices')
  const modeEl = document.querySelector('#dialogue-mode')
  const hintEl = document.querySelector('#dialogue-hint')

  let open = false
  let dialogueId = null
  let currentDef = null
  let pendingNode = null
  let currentChoices = []
  let typingTimer = null
  let fullText = ''
  let typingDone = true
  let locked = false
  let external = false
  let lastChoice = null
  let onEndCb = null
  let headerTitle = ''

  function setSpeaker(speakerKey, node, def) {
    const speaker = CHARACTERS[speakerKey] || CHARACTERS.system
    const accent = node.color || speaker.color || '#40e0d0'

    const portraitKey = node.portrait || (CHARACTERS[speakerKey] ? speakerKey : 'system')

    root.style.setProperty('--accent', accent)
    drawPortrait(portraitEl, portraitKey, accent)
    labelEl.textContent = val(node.label) || `${speaker.name} // ${speaker.role || 'KÊNH LIÊN LẠC'}`
    titleEl.textContent =
      val(node.title) || val(def?.title) || `${speaker.name} // PARALLAX NET`
    headerTitle = titleEl.textContent
    statusEl.textContent = val(node.status) || speaker.status || 'CONNECTED'
  }

  function startTyping(text) {
    clearInterval(typingTimer)
    fullText = text
    typingDone = false
    locked = false
    root.classList.add('typing')
    choicesEl.classList.add('hidden')
    choicesEl.innerHTML = ''
    hintEl.textContent = t('dlg.hintSkip')
    modeEl.textContent = t('dlg.label')
    textEl.textContent = ''

    if (!fullText) {
      finishTyping()
      return
    }

    let i = 0
    typingTimer = setInterval(() => {
      i++
      textEl.textContent = fullText.slice(0, i)
      if (i >= fullText.length) finishTyping()
    }, 16)
  }

  function finishTyping() {
    clearInterval(typingTimer)
    typingTimer = null
    typingDone = true
    root.classList.remove('typing')
    textEl.textContent = fullText
    renderChoices()
  }

  function renderChoices() {
    choicesEl.innerHTML = ''

    if (currentChoices.length > 0) {
      choicesEl.classList.remove('hidden')
      currentChoices.forEach((choice, i) => {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'choice'
        btn.dataset.index = String(i)

        const key = document.createElement('span')
        key.className = 'choice-key'
        key.textContent = String.fromCharCode(65 + i)

        const label = document.createElement('span')
        label.className = 'choice-text'
        label.textContent = val(choice.text)

        btn.append(key, label)
        btn.addEventListener('click', () => pick(i, btn))
        choicesEl.appendChild(btn)
      })
      hintEl.textContent = t('dlg.hintChoose', { n: currentChoices.length })
      modeEl.textContent = t('dlg.modeChoose')
    } else {
      choicesEl.classList.add('hidden')
      const isEnd = !pendingNode || pendingNode.end || !pendingNode.next
      hintEl.textContent = t(isEnd ? 'dlg.hint' : 'dlg.hintNext')
      modeEl.textContent = t('dlg.label')
    }

    // On short screens the bottom of a long dialogue can sit below the fold.
    // Scroll just enough so the text and all choices stay reachable.
    if (open) {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => {
        if (open) {
          root.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
        }
      })
    }
  }

  function resolveNext(target) {
    if (!target) return null
    if (Array.isArray(target)) {
      const route = target.find(r => checkCond(gameState, r.cond))
      return route ? route.node : null
    }
    return target
  }

  function enterNode(nodeId) {
    const node = currentDef?.nodes?.[nodeId]
    if (!node) {
      finish()
      return
    }

    pendingNode = node
    applyEffects(gameState, val(node.effects))
    setSpeaker(node.speaker || currentDef.speaker || 'system', node, currentDef)

    const text = String(val(node.text) || '')
    addHistory(gameState, {
      speaker: CHARACTERS[node.speaker || currentDef.speaker || 'system']?.name || 'HỆ THỐNG',
      title: headerTitle,
      text
    })

    currentChoices = (node.choices || []).filter(c => checkCond(gameState, c.cond ?? c.requires))
    startTyping(text)
  }

  function advance() {
    if (locked) return
    if (currentChoices.length > 0) return

    if (!pendingNode || pendingNode.end || !pendingNode.next) {
      finish()
      return
    }

    const next = resolveNext(pendingNode.next)
    if (!next) {
      finish()
      return
    }
    enterNode(next)
  }

  function pick(index, btn) {
    if (locked || !typingDone) return
    const choice = currentChoices[index]
    if (!choice) return

    locked = true
    sfx.choose?.(index)

    const buttons = choicesEl.querySelectorAll('.choice')
    buttons.forEach(b => b.classList.remove('selected'))
    const chosenBtn = btn || buttons[index]
    if (chosenBtn) chosenBtn.classList.add('selected')

    addHistory(gameState, {
      speaker: 'LỰA CHỌN',
      title: headerTitle,
      text: val(choice.text),
      choice: true
    })

    applyEffects(gameState, val(choice.effects))
    lastChoice = choice

    const next = resolveNext(choice.next)

    setTimeout(() => {
      locked = false
      if (!open) return
      if (next) enterNode(next)
      else finish()
    }, 190)
  }

  function clearTimers() {
    clearInterval(typingTimer)
    typingTimer = null
  }

  function resetUi() {
    clearTimers()
    open = false
    locked = false
    typingDone = true
    root.classList.add('hidden')
    root.classList.remove('typing')
    choicesEl.classList.add('hidden')
    choicesEl.innerHTML = ''
  }

  function finish() {
    const cb = onEndCb
    const ctx = {
      id: dialogueId,
      choice: lastChoice,
      external
    }
    resetUi()
    onEndCb = null
    currentDef = null
    pendingNode = null
    currentChoices = []
    dialogueId = null
    if (cb) cb(ctx)
  }

  function start(id, onEnd) {
    const def = dialogues[id]
    if (!def) {
      console.warn('[PARALLAX] Missing dialogue:', id)
      return false
    }

    if (open) resetUi()

    open = true
    external = false
    dialogueId = id
    currentDef = def
    lastChoice = null
    onEndCb = onEnd || null
    pendingNode = null
    currentChoices = []

    root.classList.remove('hidden')
    sfx.open?.()
    const startNodeId = typeof def.start === 'function' ? def.start() : def.start
    enterNode(startNodeId)
    return true
  }

  function say(payload) {
    if (open) resetUi()

    const opts = typeof payload === 'string' ? { text: payload } : payload || {}
    const speakerKey = opts.speaker || 'system'

    open = true
    external = true
    dialogueId = opts.id || '__say__'
    currentDef = null
    lastChoice = null
    onEndCb = opts.onClose || null
    pendingNode = { end: true, speaker: speakerKey }
    currentChoices = []

    root.classList.remove('hidden')
    setSpeaker(speakerKey, opts, null)
    headerTitle = titleEl.textContent

    const text = String(val(opts.text) || '')
    addHistory(gameState, {
      speaker: CHARACTERS[speakerKey]?.name || 'HỆ THỐNG',
      title: headerTitle,
      text
    })

    sfx.open?.()
    startTyping(text)
    return true
  }

  function handleKey(e, key) {
    if (!open) return false
    if (e) e.preventDefault()
    if (e && e.repeat) return true

    if (!typingDone) {
      finishTyping()
      return true
    }

    if (currentChoices.length > 0) {
      const n = Number(key)
      if (Number.isInteger(n) && n >= 1 && n <= currentChoices.length) {
        pick(n - 1)
      }
      return true
    }

    if (key === ' ' || key === 'enter' || key === 'escape') {
      advance()
    }
    return true
  }

  function close() {
    resetUi()
    onEndCb = null
    currentDef = null
    pendingNode = null
    currentChoices = []
    dialogueId = null
  }

  textEl.addEventListener('click', () => {
    if (!open) return
    if (!typingDone) finishTyping()
  })

  return {
    start,
    say,
    handleKey,
    close,
    isOpen: () => open,
    get id() {
      return dialogueId
    }
  }
}
