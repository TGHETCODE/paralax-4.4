/* ==========================================================================
   PARALLAX // systems/input.js
   Turns keyboard and gamepad state into one "intent" object per player.

   Keyboard, same machine:
     P1 (KAI)   W A S D move   SPACE attack   SHIFT dash   F interact   E shift world
     P2 (MIRA)  arrows move    .     attack   /     dash   ,   interact ;   shift world
   Gamepads (standard mapping): pad 1 -> P1, pad 2 -> P2
     left stick / d-pad move, A attack, B dash, X interact, Y shift world
   ========================================================================== */

export const KEYMAP = [
  {
    up: 'w', down: 's', left: 'a', right: 'd',
    attack: ' ', dash: 'shift', interact: 'f', shift: 'e', awaken: 'q'
  },
  {
    up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright',
    attack: '.', dash: '/', interact: ',', shift: ';', awaken: 'q'
  }
]

export const keys = {}
// Keys pressed since the last fixed step. A very short tap can start and end
// between two steps, so edges are also recorded here at keydown time.
export const tapped = {}

const prev = [{}, {}]

const BLOCK_DEFAULT = new Set([
  'w', 'a', 's', 'd', ' ', 'shift', 'enter',
  'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '/', ',', '.', ';', "'", 'q'
])

export function shouldPreventDefault(key) {
  return BLOCK_DEFAULT.has(key)
}

export function releaseAll() {
  for (const k of Object.keys(keys)) keys[k] = false
  for (const k of Object.keys(tapped)) tapped[k] = false
}

function readPad(index) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []
  const pad = pads && pads[index]
  if (!pad || !pad.connected) return null

  const dead = 0.22
  let x = pad.axes[0] || 0
  let y = pad.axes[1] || 0
  if (Math.hypot(x, y) < dead) {
    x = 0
    y = 0
  }

  const b = i => !!pad.buttons[i]?.pressed
  if (b(14)) x = -1
  if (b(15)) x = 1
  if (b(12)) y = -1
  if (b(13)) y = 1

  return {
    mx: x,
    my: y,
    attack: b(0) || b(7),
    dash: b(1) || b(5),
    interact: b(2),
    shift: b(3)
  }
}

export function padConnected(index) {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []
    return !!(pads && pads[index] && pads[index].connected)
  } catch {
    return false
  }
}

// Called once per fixed step. Returns an array of intents (index = player).
export const AWAKEN_KEY = 'q'

// True-key trigger for True Awakening (Effect 2). P1 holds Q to build up
// the cinematic; it does not conflict with existing movement/attack keys.
// (P2 has no equivalent key in this build.)

export function readIntents(count) {
  const out = []

  for (let i = 0; i < count; i++) {
    const m = KEYMAP[i]
    let mx = (keys[m.right] ? 1 : 0) - (keys[m.left] ? 1 : 0)
    let my = (keys[m.down] ? 1 : 0) - (keys[m.up] ? 1 : 0)

    const down = {
      attack: !!keys[m.attack],
      dash: !!keys[m.dash],
      interact: !!keys[m.interact],
      shift: !!keys[m.shift],
      awaken: !!keys[m.awaken]
    }

    let pad = null
    try {
      pad = readPad(i)
    } catch {
      pad = null
    }

    if (pad) {
      if (!mx && !my) {
        mx = pad.mx
        my = pad.my
      }
      down.attack = down.attack || pad.attack
      down.dash = down.dash || pad.dash
      down.interact = down.interact || pad.interact
      down.shift = down.shift || pad.shift
      // Q (Effect 2 / True Awakening) — built into intents, edge-triggered.
      down.awaken = !!keys[AWAKEN_KEY] || !!pad.awaken
    }

    // P1's Q key: hold to build True Awakening run; P2 has no awaken key.
    if (i === 0) {
      const m0 = KEYMAP[0]
      down.awaken = !!keys[m0.awaken] || !!tapped[m0.awaken] || down.awaken
    }

    const was = prev[i]
    out.push({
      mx,
      my,
      attack: down.attack,
      dash: (down.dash && !was.dash) || !!tapped[m.dash],
      interact: (down.interact && !was.interact) || !!tapped[m.interact],
      interactHeld: down.interact,
      shift: (down.shift && !was.shift) || !!tapped[m.shift],
      awaken: (down.awaken && !was.awaken) || !!tapped[m.awaken]
    })

    prev[i] = down
  }

  for (const k of Object.keys(tapped)) tapped[k] = false
  return out
}

export function clearEdges() {
  prev[0] = {}
  prev[1] = {}
  for (const k of Object.keys(tapped)) tapped[k] = false
}
