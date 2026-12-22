/* ==========================================================================
   PARALLAX // systems/cutscene.js
   Full-stage text cutscenes (prologue, interludes). Lines type out; SPACE or
   a click advances; ESC skips the rest.
   ========================================================================== */

import { t } from './settings.js'

export function createCutscene({ sfx }) {
  const root = document.querySelector('#cutscene')
  const kickerEl = root.querySelector('.cs-kicker')
  const textEl = root.querySelector('.cs-text')
  const hintEl = root.querySelector('.cs-hint')
  const barEl = root.querySelector('.cs-bar')

  let open = false
  let script = []
  let index = 0
  let timer = null
  let full = ''
  let typing = false
  let onDone = null

  function showLine() {
    const line = script[index]
    if (!line) {
      finish()
      return
    }

    root.dataset.tone = line.tone || 'normal'
    kickerEl.textContent = line.kicker || ''
    barEl.style.width = ((index + 1) / script.length) * 100 + '%'
    full = line.text
    textEl.textContent = ''
    typing = true
    hintEl.textContent = t('cut.hintSkip')

    let i = 0
    clearInterval(timer)
    timer = setInterval(() => {
      i++
      textEl.textContent = full.slice(0, i)
      if (i % 3 === 0) sfx.tick?.()
      if (i >= full.length) endTyping()
    }, line.speed || 28)
  }

  function endTyping() {
    clearInterval(timer)
    timer = null
    typing = false
    textEl.textContent = full
    hintEl.textContent = t(index >= script.length - 1 ? 'cut.hintStart' : 'cut.hintNext')
  }

  function next() {
    if (typing) {
      endTyping()
      return
    }
    index++
    if (index >= script.length) finish()
    else showLine()
  }

  function finish() {
    clearInterval(timer)
    timer = null
    open = false
    root.classList.add('hidden')
    const cb = onDone
    onDone = null
    if (cb) cb()
  }

  function play(lines, done) {
    script = lines
    index = 0
    onDone = done || null
    open = true
    root.classList.remove('hidden')
    showLine()
  }

  function handleKey(e, key) {
    if (!open) return false
    if (e) e.preventDefault()
    if (e && e.repeat) return true

    if (key === 'escape') {
      finish()
      return true
    }
    if (key === ' ' || key === 'enter') next()
    return true
  }

  root.addEventListener('click', () => {
    if (open) next()
  })

  return {
    play,
    handleKey,
    isOpen: () => open
  }
}
