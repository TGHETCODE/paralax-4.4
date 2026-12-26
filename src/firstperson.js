/* ==========================================================================
   PARALLAX v4.5 // firstperson.js — PHÒNG QUAN SÁT (first-person pixel room)
   A Cube Escape / Rusty Lake style 2D pixel-art first-person room.
   - 4 views (North / East / South / West), rotate with on-screen arrows or
     A/D and Left/Right.
   - Click objects to open a pixel-art close-up; use the shared 9-slot Echo
     Wing inventory and combining (echoWingState / echoSelect / echoCombine).
   - Finishing the mirror puzzle unlocks the memory shard / Alden correction
     code used by the TRUE PARALLAX route (handled by onSolve in main.js).
   ========================================================================== */

import { applyEffects } from './state.js'
import { deriveUnlockFlags, prismWingComplete } from './progression.js'
import {
  ECHO_ITEMS,
  RUNE_ORDER,
  ECHO_CODE,
  echoWingState,
  echoSelect,
  echoCombine
} from './escape.js'

const W = 360
const H = 224
// One shared position for the diamond socket: drawing, hit region and prism
// effects all read these numbers, so a piece can never land off target.
const SOCKET_POS = Object.freeze({ x: 180, y: 172 })
const SOCKET_HALF = 18
const SOCKET_REGION = Object.freeze({
  id: 'socket',
  x: SOCKET_POS.x - 68,
  y: SOCKET_POS.y - 60,
  w: 136,
  h: 96
})
const VIEWS = ['north', 'east', 'south', 'west']
const VIEW_NAMES = { north: 'TƯỜNG BẮC', east: 'TƯỜNG ĐÔNG', south: 'TƯỜNG NAM', west: 'TƯỜNG TÂY' }
const RUNE_VI = { wave: 'SÓNG', eye: 'MẮT', sun: 'MẶT TRỜI', moon: 'TRĂNG' }

const PAL = {
  void: '#05080f',
  wall: '#1a2330',
  wallHi: '#27364a',
  wallLo: '#0e141d',
  mortar: '#070b11',
  floor: '#121820',
  floorHi: '#1c2630',
  trim: '#8a6f3a',
  trimHi: '#d8b45e',
  glass: '#0b1622',
  glassHi: '#163247',
  teal: '#40e0d0',
  purple: '#d78aff',
  orange: '#ff9d6c',
  bone: '#e6dfcc',
  red: '#e05b65',
  gold: '#ffe66d',
  wood: '#3a2718',
  woodHi: '#5a3e26'
}

/* -------------------------------------------------------------------------- */
/*  State helpers                                                             */
/* -------------------------------------------------------------------------- */

export function fpState(state) {
  if (!state?.flags) return {}
  let r = state.flags.fpRoom
  if (!r || typeof r !== 'object' || Array.isArray(r)) r = state.flags.fpRoom = {}
  if (!VIEWS.includes(r.view)) r.view = 'north'
  if (typeof r.closeup !== 'string' || !r.closeup) r.closeup = null
  if (!Array.isArray(r.runes)) r.runes = []
  if (typeof r.lensPlaced !== 'boolean') r.lensPlaced = false
  if (typeof r.lockOpen !== 'boolean') r.lockOpen = false
  if (typeof r.drawerOpen !== 'boolean') r.drawerOpen = false
  if (typeof r.painted !== 'boolean') r.painted = false
  if (typeof r.clockRead !== 'boolean') r.clockRead = false
  return r
}

export function fpSolved(state) {
  return prismWingComplete(state)
}

function addItem(state, id) {
  const ew = echoWingState(state)
  if (ECHO_ITEMS[id] && !ew.items.includes(id)) ew.items.push(id)
  ew.selected = null
}

function removeItem(state, id) {
  const ew = echoWingState(state)
  const i = ew.items.indexOf(id)
  if (i >= 0) ew.items.splice(i, 1)
  if (ew.selected === id) ew.selected = null
  return i >= 0
}

/** Pure keypad action for the desk drawer. Opening the drawer gives fp_lens once. */
export function fpKeypad(state, code) {
  const r = fpState(state)
  const entered = String(code)
  if (r.drawerOpen) {
    return { ok: true, title: 'NGĂN KÉO', text: 'Ngăn kéo trống không.' }
  }
  if (entered === ECHO_CODE) {
    r.drawerOpen = true
    addItem(state, 'fp_lens')
    return {
      ok: true,
      title: 'NGĂN KÉO BẬT MỞ',
      text: 'Chốt số nhả ra một tiếng khô khốc. Trong ngăn kéo chỉ có một mảnh kính vỡ, vẫn còn lạnh như vừa chạm vào nước đá.',
      sfx: 'unlock'
    }
  }
  return { ok: false, title: 'SAI MÃ', text: 'Chốt số kêu lên một tiếng rồi im bặt. Ba chữ số vẫn tối om.', sfx: 'blocked' }
}

/**
 * Pure action for a click inside a close-up of the Observation Room.
 * Handles: mirror socket (lens -> shard -> solved flag), door runes (gives the
 * fp_shard memory shard), desk drawer (opens the keypad), painting eye.
 * Returns { title, text, sfx, solved, keypad } or null when nothing happens.
 */
export function fpUse(state, id) {
  const r = fpState(state)
  const ew = echoWingState(state)

  if (r.closeup === 'mirror' && id === 'socket') {
    if (state.flags.fpEchoSolved) {
      return { title: 'GƯƠNG THỨC GIẤC', text: 'Bạn đã nhìn qua nó. Nó cũng đã nhìn lại bạn.' }
    }
    if (!r.lensPlaced) {
      if (ew.selected === 'fp_lens') {
        removeItem(state, 'fp_lens')
        r.lensPlaced = true
        r.closeup = 'mirror'
        return {
          title: 'TRONG GƯƠNG',
          text: 'Mảnh kính vừa khít hốc hình thoi. Bốn dấu hiệu hiện lên mờ trong gương, xếp thành một hàng: Sóng — Mắt — Mặt trời — Trăng.',
          sfx: 'unlock',
          fx: 1
        }
      }
      if (ew.items.includes('fp_lens')) {
        return {
          title: 'HỐC HÌNH THOI',
          text: 'Hốc hình thoi viền đồng, bên trong trống rỗng. Trong túi đồ có một mảnh kính vỡ — hãy chọn nó rồi bấm lại vào hốc.',
          sfx: 'blocked'
        }
      }
      return {
        title: 'HỐC HÌNH THOI',
        text: 'Một hốc nhỏ hình thoi, viền đồng đã xỉn màu. Bên trong trống rỗng.',
        sfx: 'blocked'
      }
    }
    if (ew.selected === 'fp_shard') {
      return fpSolve(state)
    }
    if (ew.items.includes('fp_shard')) {
      return {
        title: 'TRONG GƯƠNG',
        text: 'Bốn dấu hiệu hiện lên mờ trong gương: Sóng — Mắt — Mặt trời — Trăng. Trong túi đồ có Mảnh ký ức 07 — hãy chọn nó rồi bấm vào hốc hình thoi.',
        sfx: 'blocked'
      }
    }
    return {
      title: 'TRONG GƯƠNG',
      text: 'Bốn dấu hiệu hiện lên mờ trong gương, xếp thành một hàng: Sóng — Mắt — Mặt trời — Trăng. Hốc hình thoi phía dưới vẫn còn trống.'
    }
  }

  if (r.closeup === 'door' && id.startsWith('rune:')) {
    if (r.lockOpen) {
      return { title: 'CỬA SẮT', text: 'Cửa đã mở. Không còn gì để chạm nữa.' }
    }
    const rune = id.slice(5)
    r.runes.push(rune)
    const ok = r.runes.every((k, i) => k === RUNE_ORDER[i])
    if (!ok) {
      r.runes = []
      return {
        title: 'SAI THỨ TỰ',
        text: `Bạn chạm vào ${RUNE_VI[rune]}. Cả bốn bản khắc tối sầm lại.`,
        sfx: 'blocked'
      }
    }
    if (r.runes.length >= RUNE_ORDER.length) {
      r.lockOpen = true
      addItem(state, 'fp_shard')
      return {
        title: 'CỬA SẮT // MỞ',
        text: 'Bốn bản khắc sáng lên theo đúng thứ tự. Cánh cửa sắt rung lên rồi hé ra. Trong hốc tối bên trong có một mảnh ký ức hình thoi, ấm như hơi người.',
        sfx: 'unlock'
      }
    }
    return { title: 'ẤN KÝ', text: `Bạn chạm vào ${RUNE_VI[rune]}. Nó lạnh buốt dưới đầu ngón tay.`, sfx: 'open' }
  }

  if (r.closeup === 'desk' && id === 'drawer') {
    if (r.drawerOpen) {
      return { title: 'NGĂN KÉO', text: 'Ngăn kéo trống không, chỉ còn lớp bụi in hình một mảnh kính.' }
    }
    return { keypad: true }
  }

  if (r.closeup === 'painting' && id === 'paint_eye') {
    if (!r.painted) {
      r.painted = true
      applyEffects(state, { stats: { truth: 1 } })
      return {
        title: 'SAU HỐC MẮT',
        text: 'Bạn ấn vào hốc mắt trong tranh. Lớp sơn bong ra, để lộ một dòng chữ viết tay: "Ai nhìn vào gương cũng sẽ bị gương nhìn lại."',
        sfx: 'data'
      }
    }
    return { title: 'SAU HỐC MẮT', text: 'Dòng chữ vẫn ở đó: "Ai nhìn vào gương cũng sẽ bị gương nhìn lại."' }
  }

  return null
}

/** Place the memory shard in the diamond socket and awaken the mirror. */
function fpSolve(state) {
  const r = fpState(state)
  const already = !!(state.flags && state.flags.fpEchoSolved)
  // Idempotent: an already-awake mirror never consumes another shard.
  if (already) {
    r.closeup = 'mirror'
    return {
      title: 'GƯƠNG THỨC GIẤC',
      text: 'Bạn đã nhìn qua nó. Nó cũng đã nhìn lại bạn.'
    }
  }
  removeItem(state, 'fp_shard')
  r.lensPlaced = true
  r.closeup = 'mirror'
  applyEffects(state, {
    stats: { truth: 1 },
    flags: {
      fpEchoSolved: true,
      prismWingDone: true,
      prismSolved: true,
      aldenCorrection: true,
      knowsEchoOrigin: true
    }
  })
  deriveUnlockFlags(state)
  return {
    title: 'GƯƠNG THỨC GIẤC',
    text: 'Bạn đặt mảnh ký ức vào hốc hình thoi. Mặt gương rạn ra thành những vệt sáng, rồi mở ra một khoảng tối sâu hơn căn phòng.\n\nMột dòng mã hiện lên trên mặt kính: 07-NOVA-PARALLAX.\n\nBốn bức tường khẽ thở. Bạn đã nhìn thấy thứ ECHO giấu sau tất cả.',
    sfx: 'win',
    solved: true,
    fx: 1.5
  }
}

/* -------------------------------------------------------------------------- */
/*  Hit regions per view / close-up                                           */
/* -------------------------------------------------------------------------- */

const VIEW_HOTSPOTS = {
  north: [{ id: 'mirror', x: 98, y: 20, w: 164, h: 142 }],
  east: [{ id: 'door', x: 88, y: 18, w: 184, h: 164 }],
  south: [
    { id: 'clock', x: 268, y: 24, w: 62, h: 72 },
    { id: 'desk', x: 108, y: 146, w: 142, h: 52 }
  ],
  west: [{ id: 'painting', x: 102, y: 24, w: 156, h: 138 }]
}

const CLOSEUP_HOTSPOTS = {
  mirror: [SOCKET_REGION],
  door: [
    { id: 'rune:wave', x: 36, y: 82, w: 62, h: 62 },
    { id: 'rune:eye', x: 112, y: 82, w: 62, h: 62 },
    { id: 'rune:sun', x: 188, y: 82, w: 62, h: 62 },
    { id: 'rune:moon', x: 264, y: 82, w: 62, h: 62 }
  ],
  painting: [{ id: 'paint_eye', x: 136, y: 56, w: 88, h: 58 }],
  desk: [{ id: 'drawer', x: 108, y: 136, w: 144, h: 58 }],
  clock: []
}

/* -------------------------------------------------------------------------- */
/*  Pixel-art drawing helpers                                                 */
/* -------------------------------------------------------------------------- */

function rect(c, x, y, w, h, col) {
  c.fillStyle = col
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function hash(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function bricks(c, x, y, w, h, base, hi, lo, mortar) {
  rect(c, x, y, w, h, base)
  const bw = 26
  const bh = 11
  for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
    const off = row % 2 ? bw / 2 : 0
    for (let xx = x - off; xx < x + w; xx += bw) {
      const x0 = Math.max(x, xx)
      const x1 = Math.min(x + w, xx + bw - 1)
      if (x1 <= x0) continue
      const tone = hash(xx, yy)
      rect(c, x0, yy, x1 - x0, bh - 1, tone > 0.6 ? hi : tone < 0.32 ? lo : base)
      if (tone > 0.78) rect(c, x0, yy, x1 - x0, 1, hi)
    }
    rect(c, x, yy + bh - 1, w, 1, mortar)
  }
}

function drawFloor(c) {
  rect(c, 0, 156, W, H - 156, PAL.floor)
  for (let i = 0; i < 9; i++) {
    const y = 156 + i * i * 1.05 + i * 2
    rect(c, 0, y, W, 1, i % 2 ? PAL.wallHi : PAL.wallLo)
  }
  for (let i = -6; i <= 6; i++) {
    const xTop = 180 + i * 22
    const xBot = 180 + i * 46
    c.strokeStyle = 'rgba(0,0,0,0.45)'
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(xTop + 0.5, 156)
    c.lineTo(xBot + 0.5, H)
    c.stroke()
  }
  rect(c, 0, 154, W, 4, PAL.wallLo)
  rect(c, 0, 158, W, 1, PAL.wallHi)
}

function drawBase(c) {
  c.imageSmoothingEnabled = false
  rect(c, 0, 0, W, H, PAL.void)
  rect(c, 0, 0, W, 12, PAL.wallLo)
  bricks(c, 0, 10, W, 148, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
  // side pillars
  for (const x of [0, W - 18]) {
    rect(c, x, 0, 18, 158, PAL.wallLo)
    rect(c, x + 2, 8, 4, 146, PAL.wallHi)
    rect(c, x, 6, 18, 4, PAL.trim)
    rect(c, x, 8, 18, 1, PAL.trimHi)
  }
  // ceiling beam shadow
  rect(c, 18, 14, W - 36, 6, 'rgba(0,0,0,0.45)')
  drawFloor(c)
}

function runeGlyph(c, key, cx, cy, s, col) {
  c.save()
  c.strokeStyle = col
  c.fillStyle = col
  c.lineWidth = Math.max(2, Math.round(s / 10))
  c.lineCap = 'square'
  c.shadowColor = col
  c.shadowBlur = 6
  const u = s / 12
  c.beginPath()
  if (key === 'wave') {
    for (let k = 0; k < 2; k++) {
      const y = cy - u * 2 + k * u * 4
      c.moveTo(cx - u * 5, y)
      c.lineTo(cx - u * 2.5, y - u * 2)
      c.lineTo(cx, y)
      c.lineTo(cx + u * 2.5, y - u * 2)
      c.lineTo(cx + u * 5, y)
    }
    c.stroke()
  } else if (key === 'eye') {
    c.moveTo(cx - u * 5, cy)
    c.quadraticCurveTo(cx, cy - u * 4, cx + u * 5, cy)
    c.quadraticCurveTo(cx, cy + u * 4, cx - u * 5, cy)
    c.stroke()
    c.beginPath()
    c.arc(cx, cy, u * 1.6, 0, Math.PI * 2)
    c.fill()
  } else if (key === 'sun') {
    c.arc(cx, cy, u * 2.6, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      c.beginPath()
      c.moveTo(cx + Math.cos(a) * u * 3.6, cy + Math.sin(a) * u * 3.6)
      c.lineTo(cx + Math.cos(a) * u * 5.2, cy + Math.sin(a) * u * 5.2)
      c.stroke()
    }
  } else {
    c.arc(cx, cy, u * 4, Math.PI * 0.25, Math.PI * 1.55)
    c.stroke()
  }
  c.restore()
}

function drawMirrorProp(c, r, solved) {
  // frame
  rect(c, 96, 18, 168, 146, PAL.trim)
  rect(c, 99, 21, 162, 140, PAL.trimHi)
  rect(c, 102, 24, 156, 134, PAL.wallLo)
  // glass
  rect(c, 108, 30, 144, 122, PAL.glass)
  for (let i = 0; i < 4; i++) {
    c.globalAlpha = 0.25 - i * 0.05
    c.fillStyle = PAL.glassHi
    c.beginPath()
    c.moveTo(112 + i * 22, 152)
    c.lineTo(140 + i * 22, 30)
    c.lineTo(160 + i * 22, 30)
    c.lineTo(132 + i * 22, 152)
    c.closePath()
    c.fill()
  }
  c.globalAlpha = 1
  if (solved) {
    rect(c, 118, 40, 124, 102, 'rgba(64,224,208,0.25)')
    runeGlyph(c, 'wave', 150, 70, 18, PAL.teal)
    runeGlyph(c, 'eye', 176, 70, 18, PAL.teal)
    runeGlyph(c, 'sun', 202, 70, 18, PAL.teal)
    runeGlyph(c, 'moon', 228, 70, 18, PAL.teal)
    rect(c, 150, 100, 60, 3, PAL.bone)
  } else if (r.lensPlaced) {
    const keys = ['wave', 'eye', 'sun', 'moon']
    keys.forEach((k, i) => runeGlyph(c, k, 136 + i * 30, 86, 16, i % 2 ? PAL.purple : PAL.teal))
  }
  // diamond socket
  c.save()
  c.translate(180, 142)
  c.rotate(Math.PI / 4)
  rect(c, -9, -9, 18, 18, r.lensPlaced ? (solved ? PAL.teal : PAL.glassHi) : PAL.wallLo)
  rect(c, -6, -6, 12, 12, r.lensPlaced ? PAL.bone : PAL.wall)
  c.restore()
}

function drawDoorProp(c, r) {
  rect(c, 84, 14, 192, 170, PAL.wallLo)
  rect(c, 88, 18, 184, 162, '#263241')
  rect(c, 94, 24, 172, 150, '#1b2532')
  for (let y = 30; y < 174; y += 24) rect(c, 94, y, 172, 2, PAL.wallLo)
  // rivets
  for (let y = 34; y < 170; y += 24) {
    for (const x of [100, 256]) rect(c, x, y, 4, 4, PAL.trim)
  }
  // rune lock plates
  const keys = ['wave', 'eye', 'sun', 'moon']
  keys.forEach((k, i) => {
    const x = 108 + i * 38
    rect(c, x, 72, 34, 44, r.lockOpen ? '#12352f' : '#0b1018')
    rect(c, x + 2, 74, 30, 40, r.lockOpen ? '#1c5548' : '#141c28')
    runeGlyph(c, k, x + 17, 94, 14, r.lockOpen ? PAL.teal : PAL.trimHi)
  })
  if (r.lockOpen) {
    rect(c, 142, 130, 76, 34, PAL.glass)
    rect(c, 146, 134, 68, 26, '#0e2a33')
    rect(c, 160, 142, 40, 10, PAL.teal)
  } else {
    rect(c, 166, 134, 28, 20, PAL.trim)
    rect(c, 174, 140, 12, 8, PAL.wallLo)
  }
}

function drawClockProp(c, r, big) {
  const cx = big ? 180 : 298
  const cy = big ? 96 : 56
  const s = big ? 120 : 58
  rect(c, cx - s / 2 - 6, cy - s / 2 - 6, s + 12, s + 12, PAL.wood)
  rect(c, cx - s / 2 - 3, cy - s / 2 - 3, s + 6, s + 6, PAL.trimHi)
  rect(c, cx - s / 2, cy - s / 2, s, s, PAL.bone)
  c.strokeStyle = '#2a1f12'
  c.lineWidth = big ? 3 : 2
  c.beginPath()
  c.arc(cx, cy, s * 0.42, 0, Math.PI * 2)
  c.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    rect(
      c,
      cx + Math.sin(a) * s * 0.37 - 1,
      cy - Math.cos(a) * s * 0.37 - 1,
      2,
      2,
      '#2a1f12'
    )
  }
  // 4:17 — hour hand near 4, minute hand at 17 minutes past
  const ha = ((4 + 17 / 60) / 12) * Math.PI * 2
  const ma = (17 / 60) * Math.PI * 2
  c.strokeStyle = '#1a130b'
  c.lineWidth = big ? 5 : 3
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(cx + Math.sin(ha) * s * 0.24, cy - Math.cos(ha) * s * 0.24)
  c.stroke()
  c.lineWidth = big ? 3 : 2
  c.beginPath()
  c.moveTo(cx, cy)
  c.lineTo(cx + Math.sin(ma) * s * 0.34, cy - Math.cos(ma) * s * 0.34)
  c.stroke()
  rect(c, cx - 3, cy - 3, 6, 6, PAL.red)
}

function drawDeskProp(c, r) {
  rect(c, 52, 118, 256, 44, PAL.wood)
  rect(c, 52, 118, 256, 4, PAL.woodHi)
  rect(c, 64, 162, 10, 42, PAL.wood)
  rect(c, 286, 162, 10, 42, PAL.wood)
  // drawer
  rect(c, 112, 132, 128, 28, '#24170e')
  rect(c, 116, 136, 120, 20, r.drawerOpen ? '#0c1118' : '#3a2718')
  if (r.drawerOpen) rect(c, 122, 140, 108, 10, PAL.teal)
  else rect(c, 162, 144, 28, 5, PAL.trimHi)
  // papers
  rect(c, 74, 108, 46, 12, PAL.bone)
  rect(c, 80, 104, 36, 6, '#cfc6ae')
}

function drawPaintingProp(c, r) {
  rect(c, 100, 22, 160, 142, PAL.trim)
  rect(c, 103, 25, 154, 136, PAL.trimHi)
  rect(c, 106, 28, 148, 130, '#101722')
  // portrait silhouette
  rect(c, 150, 46, 60, 66, '#1b2836')
  rect(c, 158, 52, 44, 44, PAL.bone)
  rect(c, 166, 66, 8, 6, PAL.void)
  rect(c, 186, 66, 8, 6, PAL.void)
  rect(c, 172, 82, 16, 3, '#5a3b2a')
  rect(c, 136, 100, 88, 50, '#22323f')
  rect(c, 176, 112, 8, 30, PAL.red)
  // frame plaque
  rect(c, 150, 152, 60, 8, PAL.trim)
}

function drawEchoDust(c, frame) {
  for (let i = 0; i < 14; i++) {
    const x = (i * 53 + frame * (0.15 + (i % 3) * 0.05)) % W
    const y = 20 + ((i * 37) % 150) + Math.sin(frame * 0.03 + i) * 4
    c.globalAlpha = 0.12 + 0.08 * Math.sin(frame * 0.05 + i * 2)
    rect(c, x, y, 2, 2, PAL.bone)
  }
  c.globalAlpha = 1
}

function drawRoomView(c, view, r, flags, frame) {
  drawBase(c)
  if (view === 'north') {
    drawMirrorProp(c, r, !!flags.fpEchoSolved)
  } else if (view === 'east') {
    drawDoorProp(c, r)
  } else if (view === 'south') {
    drawClockProp(c, r, false)
    drawDeskProp(c, r)
  } else {
    drawPaintingProp(c, r)
  }
  drawEchoDust(c, frame)
  // view label in corner
  c.font = 'bold 10px ui-monospace, Consolas, monospace'
  c.textAlign = 'left'
  c.textBaseline = 'top'
  c.fillStyle = 'rgba(0,0,0,0.55)'
  c.fillRect(6, 6, 90, 14)
  c.fillStyle = PAL.trimHi
  c.fillText(VIEW_NAMES[view], 12, 9)
  c.textBaseline = 'alphabetic'
}

function drawCloseup(c, id, r, flags, frame, extra = {}) {
  rect(c, 0, 0, W, H, PAL.void)
  if (id === 'mirror') {
    bricks(c, 0, 0, W, H, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
    rect(c, 36, 10, 288, 204, PAL.trim)
    rect(c, 40, 14, 280, 196, PAL.trimHi)
    rect(c, 44, 18, 272, 188, PAL.wallLo)
    rect(c, 52, 26, 256, 172, PAL.glass)
    for (let i = 0; i < 6; i++) {
      c.globalAlpha = 0.22 - i * 0.025
      c.fillStyle = PAL.glassHi
      c.beginPath()
      c.moveTo(60 + i * 28, 198)
      c.lineTo(100 + i * 28, 26)
      c.lineTo(124 + i * 28, 26)
      c.lineTo(84 + i * 28, 198)
      c.closePath()
      c.fill()
    }
    c.globalAlpha = 1
    if (flags.fpEchoSolved) {
      rect(c, 60, 34, 240, 156, 'rgba(64,224,208,0.18)')
      runeGlyph(c, 'wave', 110, 90, 30, PAL.teal)
      runeGlyph(c, 'eye', 158, 90, 30, PAL.teal)
      runeGlyph(c, 'sun', 206, 90, 30, PAL.teal)
      runeGlyph(c, 'moon', 254, 90, 30, PAL.teal)
      rect(c, 130, 130, 100, 4, PAL.bone)
    } else if (r.lensPlaced) {
      const keys = ['wave', 'eye', 'sun', 'moon']
      keys.forEach((k, i) => runeGlyph(c, k, 96 + i * 56, 96, 34, i % 2 ? PAL.purple : PAL.teal))
    }
    c.save()
    c.translate(SOCKET_POS.x, SOCKET_POS.y)
    // Copper bezel around the diamond socket (same centre as the hit region).
    c.strokeStyle = PAL.trim
    c.lineWidth = 2
    c.beginPath()
    c.arc(0, 0, 28, 0, Math.PI * 2)
    c.stroke()
    c.strokeStyle = PAL.trimHi
    c.lineWidth = 1
    c.beginPath()
    c.arc(0, 0, 25, 0, Math.PI * 2)
    c.stroke()
    // Drop-target pulse while a compatible prism piece is held in the hand.
    if (extra.selected === 'fp_shard' && !flags.fpEchoSolved) {
      const pulse = 0.5 + 0.4 * Math.sin(frame * 0.12)
      c.strokeStyle = PAL.gold
      c.globalAlpha = pulse
      c.lineWidth = 2
      c.beginPath()
      c.arc(0, 0, 33 + Math.sin(frame * 0.1) * 2, 0, Math.PI * 2)
      c.stroke()
      c.globalAlpha = 1
    }
    c.rotate(Math.PI / 4)
    rect(c, -SOCKET_HALF, -SOCKET_HALF, SOCKET_HALF * 2, SOCKET_HALF * 2, r.lensPlaced ? (flags.fpEchoSolved ? PAL.teal : PAL.glassHi) : '#0d131a')
    if (r.lensPlaced) {
      // The little prism sits in the socket; it turns white-hot once fused.
      rect(c, -11, -11, 22, 22, flags.fpEchoSolved ? PAL.bone : '#9fe8ff')
      rect(c, -5, -5, 10, 10, '#ffffff')
      if (!flags.fpEchoSolved) {
        c.strokeStyle = PAL.bone
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(-11, 0)
        c.lineTo(11, 0)
        c.moveTo(0, -11)
        c.lineTo(0, 11)
        c.stroke()
      }
    } else {
      rect(c, -11, -11, 22, 22, '#2b3a4d')
    }
    c.restore()
  } else if (id === 'door') {
    bricks(c, 0, 0, W, H, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
    rect(c, 20, 10, 320, 204, PAL.wallLo)
    rect(c, 26, 16, 308, 192, '#263241')
    rect(c, 34, 24, 292, 176, '#1b2532')
    drawDoorPropClose(c, r)
  } else if (id === 'painting') {
    bricks(c, 0, 0, W, H, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
    rect(c, 70, 8, 220, 208, PAL.trim)
    rect(c, 76, 14, 208, 196, PAL.trimHi)
    rect(c, 82, 20, 196, 184, '#101722')
    rect(c, 136, 46, 88, 96, '#1b2836')
    rect(c, 148, 54, 64, 68, PAL.bone)
    rect(c, 160, 74, 10, 9, PAL.void)
    rect(c, 190, 74, 10, 9, PAL.void)
    rect(c, 168, 98, 24, 4, '#5a3b2a')
    rect(c, 116, 138, 128, 56, '#22323f')
    rect(c, 172, 152, 16, 42, PAL.red)
    rect(c, 150, 198, 60, 8, PAL.trim)
  } else if (id === 'desk') {
    bricks(c, 0, 0, W, H, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
    rect(c, 24, 92, 312, 84, PAL.wood)
    rect(c, 24, 92, 312, 6, PAL.woodHi)
    rect(c, 42, 176, 14, 40, PAL.wood)
    rect(c, 304, 176, 14, 40, PAL.wood)
    rect(c, 108, 136, 144, 58, '#24170e')
    rect(c, 114, 142, 132, 46, r.drawerOpen ? '#0c1118' : '#3a2718')
    if (r.drawerOpen) rect(c, 124, 150, 112, 16, PAL.teal)
    else {
      rect(c, 166, 158, 28, 8, PAL.trimHi)
      c.font = 'bold 8px ui-monospace, Consolas, monospace'
      c.fillStyle = PAL.trimHi
      c.textAlign = 'center'
      c.fillText('· · ·', 180, 176)
    }
    rect(c, 64, 70, 70, 20, PAL.bone)
  } else if (id === 'clock') {
    bricks(c, 0, 0, W, H, PAL.wall, PAL.wallHi, PAL.wallLo, PAL.mortar)
    drawClockProp(c, r, true)
    c.font = 'bold 12px ui-monospace, Consolas, monospace'
    c.textAlign = 'center'
    c.fillStyle = PAL.trimHi
    c.fillText('4 : 17', 180, 190)
  } else {
    rect(c, 0, 0, W, H, PAL.void)
  }
  drawEchoDust(c, frame)
  drawPrismFx(c, extra.fx)
  c.textBaseline = 'alphabetic'
}

/** Lightweight prism resonance particles (rings, flare, glass sparks). */
function drawPrismFx(c, list) {
  if (!Array.isArray(list) || !list.length) return
  c.save()
  for (const f of list) {
    const k = Math.max(0, 1 - f.t / f.life)
    if (f.kind === 'ring') {
      c.globalAlpha = k * 0.9
      c.strokeStyle = f.color
      c.lineWidth = f.w
      c.beginPath()
      c.arc(SOCKET_POS.x, SOCKET_POS.y, f.r0 + (f.r1 - f.r0) * (1 - k), 0, Math.PI * 2)
      c.stroke()
    } else if (f.kind === 'flash') {
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = k * 0.7
      c.fillStyle = '#c8f6ff'
      c.beginPath()
      c.arc(SOCKET_POS.x, SOCKET_POS.y, 10 + (1 - k) * 46, 0, Math.PI * 2)
      c.fill()
      c.globalCompositeOperation = 'source-over'
    } else if (f.kind === 'dot') {
      c.globalAlpha = k
      c.fillStyle = f.color
      c.fillRect(Math.round(f.x - f.size / 2), Math.round(f.y - f.size / 2), f.size, f.size)
    }
  }
  c.restore()
}

function drawDoorPropClose(c, r) {
  // big 4 rune plates
  const keys = ['wave', 'eye', 'sun', 'moon']
  keys.forEach((k, i) => {
    const x = 36 + i * 76
    rect(c, x, 78, 66, 70, r.lockOpen ? '#12352f' : PAL.wallLo)
    rect(c, x + 3, 81, 60, 64, r.lockOpen ? '#1c5548' : PAL.trim)
    rect(c, x + 6, 84, 54, 58, r.lockOpen ? '#0f332c' : '#0b1018')
    runeGlyph(c, k, x + 33, 110, 24, r.lockOpen ? PAL.teal : PAL.trimHi)
  })
  if (r.lockOpen) {
    rect(c, 116, 158, 128, 38, PAL.glass)
    rect(c, 122, 164, 116, 26, '#0e2a33')
    rect(c, 148, 172, 64, 10, PAL.teal)
  } else {
    const shown = r.runes || []
    c.font = 'bold 10px ui-monospace, Consolas, monospace'
    c.textAlign = 'center'
    c.fillStyle = shown.length ? PAL.gold : 'rgba(200,200,200,0.5)'
    const txt = shown.length ? shown.map(k => RUNE_VI[k]).join('  ') : '· · · ·'
    c.fillText(txt, 180, 180)
  }
}

/* -------------------------------------------------------------------------- */
/*  Overlay controller                                                        */
/* -------------------------------------------------------------------------- */

export function createFirstPerson({ sfx, onChange, onSolve, onExit } = {}) {
  const root = document.querySelector('#fp-room')
  const canvas = document.querySelector('#fp-canvas')
  const roomEl = document.querySelector('#fp-room-name')
  const titleEl = document.querySelector('#fp-title')
  const textEl = document.querySelector('#fp-text')
  const itemsEl = document.querySelector('#fp-items')
  const keypadEl = document.querySelector('#fp-keypad')
  const kpDisplay = document.querySelector('#fp-kp-display')
  const backBtn = document.querySelector('#fp-back')
  const closeBtn = document.querySelector('#fp-close')
  const leftBtn = document.querySelector('#fp-left')
  const rightBtn = document.querySelector('#fp-right')
  const helpEl = document.querySelector('#fp-help')

  if (!root || !canvas || !canvas.getContext) {
    return { open() {}, close() {}, isOpen: () => false, handleKey: () => false, refresh() {}, bindState() {} }
  }

  const c = canvas.getContext('2d')
  let open = false
  let hoverId = null
  let keypadOpen = false
  let kpValue = ''
  let raf = 0
  let frame = 0
  let currentState = null
  // Anti-skip: a freshly closed room cannot be re-entered on the same key
  // repeat / within a short guard window.
  let closedAt = 0
  const REOPEN_GUARD_MS = 250
  const prismFx = []
  const PRISM_FX_MAX = 80

  function burstPrismFx(strength = 1) {
    const s = Math.max(0.6, Math.min(2, Number(strength) || 1))
    prismFx.push({ kind: 'flash', t: 0, life: 16 })
    prismFx.push({ kind: 'ring', t: 0, life: 26, r0: 8, r1: 78 * s, color: '#7fe3ff', w: 2.5 })
    prismFx.push({ kind: 'ring', t: 0, life: 34, r0: 4, r1: 58 * s, color: '#ffe66d', w: 1.8 })
    prismFx.push({ kind: 'ring', t: 0, life: 42, r0: 2, r1: 40 * s, color: '#ffffff', w: 1.4 })
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.random() * 0.4
      const sp = (0.8 + Math.random() * 2.2) * s
      prismFx.push({
        kind: 'dot',
        t: 0,
        life: 22 + Math.random() * 20,
        x: SOCKET_POS.x,
        y: SOCKET_POS.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 1.5 + Math.random() * 2,
        color: i % 2 ? '#7fe3ff' : '#ffe66d'
      })
    }
    if (prismFx.length > PRISM_FX_MAX) prismFx.splice(0, prismFx.length - PRISM_FX_MAX)
  }

  function updatePrismFx() {
    for (let i = prismFx.length - 1; i >= 0; i--) {
      const f = prismFx[i]
      f.t++
      if (f.kind === 'dot') {
        f.x += f.vx
        f.y += f.vy
        f.vx *= 0.93
        f.vy *= 0.93
        f.vy += 0.02
      }
      if (f.t >= f.life) prismFx.splice(i, 1)
    }
  }

  function state() {
    return currentState
  }

  function playSfx(name) {
    if (!name || !sfx) return
    const fn = sfx[name]
    if (typeof fn === 'function') {
      try {
        fn()
      } catch {
        /* optional */
      }
    }
  }

  function setMsg(title, text, sfxName) {
    if (titleEl) titleEl.textContent = title || ''
    if (textEl) textEl.textContent = text || ''
    if (sfxName) playSfx(sfxName)
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  }

  function itemName(id) {
    const it = ECHO_ITEMS[id]
    if (!it) return id
    return it.vi
  }

  function renderInventory() {
    const st = state()
    if (!st || !itemsEl) return
    const ew = echoWingState(st)
    const slots = []
    const slotCount = Math.max(9, ew.items.length)
    for (let i = 0; i < slotCount; i++) {
      const id = ew.items[i]
      if (!id) {
        slots.push(`<div class="echo-slot empty"><span class="slot-key">${i + 1}</span></div>`)
        continue
      }
      const it = ECHO_ITEMS[id]
      if (!it) continue
      slots.push(
        `<button type="button" class="echo-slot ${ew.selected === id ? 'sel' : ''}" data-fp-item="${id}" title="${escapeHtml(it.viDesc)}" style="--item-color:${it.color}">
          <span class="slot-key">${i + 1}</span>
          <span class="slot-icon">${it.icon}</span>
          <span class="slot-name">${escapeHtml(it.vi)}</span>
        </button>`
      )
    }
    itemsEl.innerHTML = slots.join('')
    itemsEl.querySelectorAll('[data-fp-item]').forEach(btn => {
      btn.addEventListener('click', () => clickItem(btn.dataset.fpItem))
    })
  }

  function clickItem(id) {
    const st = state()
    if (!st) return
    const ew = echoWingState(st)
    if (ew.selected && ew.selected !== id) {
      const combo = echoCombine(st, ew.selected, id)
      if (combo) {
        setMsg(combo.title, combo.text, combo.sfx)
        if (combo.fx) burstPrismFx(combo.fx)
        if (combo.solved) {
          playSfx('prism')
          try {
            onSolve?.()
          } catch {
            /* listener errors must not break the overlay */
          }
        }
        afterChange()
        return
      }
    }
    echoSelect(st, id)
    playSfx('open')
    afterChange()
  }

  function renderKeypad() {
    if (kpDisplay) kpDisplay.textContent = (kpValue + '___').slice(0, 3).replace(/_/g, '·')
  }

  function openKeypad() {
    keypadOpen = true
    kpValue = ''
    renderKeypad()
    keypadEl?.classList.remove('hidden')
  }

  function closeKeypad() {
    keypadOpen = false
    kpValue = ''
    keypadEl?.classList.add('hidden')
  }

  function submitKeypad() {
    const st = state()
    if (!st) return
    const res = fpKeypad(st, kpValue)
    closeKeypad()
    setMsg(res.title, res.text, res.sfx)
    afterChange()
  }

  function hotspots() {
    const st = state()
    if (!st) return []
    const r = fpState(st)
    return r.closeup ? CLOSEUP_HOTSPOTS[r.closeup] || [] : VIEW_HOTSPOTS[r.view] || []
  }

  function hitTest(ev) {
    const st = state()
    if (!st) return null
    const rectBox = canvas.getBoundingClientRect()
    if (!rectBox.width || !rectBox.height) return null
    const x = ((ev.clientX - rectBox.left) * W) / rectBox.width
    const y = ((ev.clientY - rectBox.top) * H) / rectBox.height
    const list = hotspots()
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i]
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h
    }
    return null
  }

  function updateHover(ev) {
    const h = hitTest(ev)
    hoverId = h ? h.id : null
    canvas.style.cursor = h ? 'pointer' : 'default'
  }

  function rotate(dir) {
    const st = state()
    if (!st) return
    const r = fpState(st)
    if (r.closeup) return
    const i = VIEWS.indexOf(r.view)
    r.view = VIEWS[(i + dir + VIEWS.length) % VIEWS.length]
    r.closeup = null
    playSfx('shift')
    setMsg(VIEW_NAMES[r.view], '', null)
    afterChange()
  }

  function openCloseup(id) {
    const st = state()
    if (!st) return
    const r = fpState(st)
    r.closeup = id
    playSfx('open')
    if (id === 'mirror') {
      if (st.flags.fpEchoSolved) {
        setMsg('GƯƠNG ĐÃ THỨC', 'Mặt kính không còn phản chiếu căn phòng. Nó phản chiếu một nơi không có ở đây.')
      } else if (r.lensPlaced) {
        setMsg(
          'TRONG GƯƠNG',
          'Bốn dấu hiệu hiện lên mờ trong gương, xếp thành một hàng: Sóng — Mắt — Mặt trời — Trăng.'
        )
      } else {
        setMsg('GƯƠNG LỚN', 'Mặt gương tối om. Giữa mép dưới có một hốc hình thoi nhỏ, trống rỗng.')
      }
    } else if (id === 'door') {
      setMsg('CỬA SẮT', r.lockOpen ? 'Cửa đã hé mở. Bên trong tối và có mùi giấy cháy.' : 'Bốn bản khắc nằm trên cánh cửa sắt. Chúng chờ được chạm đúng thứ tự.')
    } else if (id === 'painting') {
      setMsg('CHÂN DUNG', 'Người trong tranh nhìn thẳng ra ngoài khung. Hai hốc mắt tối đến mức như có thể thò tay vào.')
    } else if (id === 'clock') {
      setMsg('ĐỒNG HỒ', 'Quả lắc đứng yên. Hai kim dừng ở 4 giờ 17 phút.')
    } else if (id === 'desk') {
      setMsg('BÀN GỖ', r.drawerOpen ? 'Ngăn kéo đã mở, trống không.' : 'Một ngăn kéo khóa số ba chữ số. Trên mặt bàn có một tờ giấy đã ố vàng.')
    }
    afterChange()
  }

  function closeCloseup() {
    const st = state()
    if (!st) return
    const r = fpState(st)
    if (!r.closeup) return
    r.closeup = null
    closeKeypad()
    playSfx('open')
    setMsg(VIEW_NAMES[r.view], '', null)
    afterChange()
  }

  function clickHotspot(id) {
    const st = state()
    if (!st) return
    const r = fpState(st)
    if (!r.closeup) {
      openCloseup(id)
      return
    }
    const res = fpUse(st, id)
    if (!res) return
    if (res.keypad) {
      openKeypad()
      return
    }
    setMsg(res.title, res.text, res.sfx)
    if (res.fx) burstPrismFx(res.fx)
    if (res.solved) {
      playSfx('prism')
      try {
        onSolve?.()
      } catch {
        /* listener errors must not break the overlay */
      }
    }
    afterChange()
  }

  function clickScene(ev) {
    const h = hitTest(ev)
    if (!h) return
    playSfx('open')
    clickHotspot(h.id)
  }

  function afterChange() {
    try {
      onChange?.()
    } catch {
      /* ignore */
    }
    renderAll()
  }

  function renderAll() {
    const st = state()
    if (!st) return
    const r = fpState(st)
    if (roomEl) {
      roomEl.textContent = '// ' + (r.closeup ? 'CẬN CẢNH' : VIEW_NAMES[r.view])
    }
    renderInventory()
    if (helpEl && !helpEl.textContent) {
      helpEl.textContent = 'A/D hoặc ←/→: xoay 90°  ·  Click: phóng to / dùng đồ  ·  1–9: chọn đồ  ·  ESC: lùi / rời phòng'
    }
  }

  function frameTick() {
    if (!open) return
    frame++
    updatePrismFx()
    const st = state()
    if (st) {
      c.imageSmoothingEnabled = false
      const r = fpState(st)
      if (r.closeup) {
        const ew = echoWingState(st)
        drawCloseup(c, r.closeup, r, st.flags, frame, { selected: ew.selected, fx: prismFx })
      } else drawRoomView(c, r.view, r, st.flags, frame)
    }
    raf = requestAnimationFrame(frameTick)
  }

  function refresh() {
    renderAll()
  }

  function openWing() {
    if (open || !state()) return
    if (Date.now() - closedAt < REOPEN_GUARD_MS) return
    open = true
    hoverId = null
    keypadOpen = false
    prismFx.length = 0
    keypadEl?.classList.add('hidden')
    root.classList.remove('hidden')
    const st = state()
    const r = fpState(st)
    setMsg(
      VIEW_NAMES[r.view],
      st.flags.fpEchoSolved
        ? 'Căn phòng đã lặng đi. Mặt gương vẫn còn sáng.'
        : 'Căn phòng bốn bức tường, không cửa sổ. Không khí đặc quánh mùi kim loại cũ.'
    )
    renderAll()
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(frameTick)
  }

  function closeWing() {
    if (!open) return
    open = false
    closedAt = Date.now()
    cancelAnimationFrame(raf)
    root.classList.add('hidden')
    closeKeypad()
    hoverId = null
    // Leaving the wing always closes the active close-up so the main map is
    // restored in a clean state and prism fusion cannot leak outside.
    const st = state()
    if (st) {
      const r = fpState(st)
      r.closeup = null
    }
    try {
      onChange?.()
    } catch {
      /* ignore */
    }
    onExit?.()
  }

  function back() {
    const st = state()
    if (!st) return
    if (keypadOpen) {
      closeKeypad()
      return
    }
    const r = fpState(st)
    if (r.closeup) closeCloseup()
    else closeWing()
  }

  function handleKey(key) {
    if (!open) return false
    if (key === 'escape') {
      back()
      return true
    }
    if (keypadOpen) {
      if (/^[0-9]$/.test(key)) {
        if (kpValue.length < 3) kpValue += key
        renderKeypad()
      } else if (key === 'backspace') {
        kpValue = kpValue.slice(0, -1)
        renderKeypad()
      } else if (key === 'enter') {
        submitKeypad()
      }
      return true
    }
    const st = state()
    if (!st) return true
    const r = fpState(st)
    if (r.closeup) return true
    if (key === 'a' || key === 'arrowleft') {
      rotate(-1)
      return true
    }
    if (key === 'd' || key === 'arrowright') {
      rotate(1)
      return true
    }
    if (/^[1-9]$/.test(key)) {
      const ew = echoWingState(st)
      const id = ew.items[Number(key) - 1]
      if (id) clickItem(id)
      return true
    }
    return false
  }

  canvas.addEventListener('mousemove', updateHover)
  canvas.addEventListener('mouseleave', () => {
    hoverId = null
    canvas.style.cursor = 'default'
  })
  canvas.addEventListener('click', clickScene)
  leftBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    rotate(-1)
  })
  rightBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    rotate(1)
  })
  backBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    back()
  })
  closeBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    // Same order as ESC: close keypad -> close-up -> exit the wing.
    back()
  })

  keypadEl?.querySelectorAll('[data-fk]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.fk
      if (k === 'ok') submitKeypad()
      else if (k === 'c') {
        kpValue = ''
        renderKeypad()
      } else if (kpValue.length < 3) {
        kpValue += k
        renderKeypad()
      }
    })
  })

  return {
    open: openWing,
    close: closeWing,
    back,
    isOpen: () => open,
    handleKey,
    refresh,
    bindState(st) {
      currentState = st
    }
  }
}
