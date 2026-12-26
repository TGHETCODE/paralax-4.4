/* ==========================================================================
   PARALLAX v4.2 // escape.js — KHU ECHO (ECHO WING)
   A Cube Escape / Rusty Lake style inventory puzzle wing, connected to the
   main campaign state (trust, stats, flags) and fully optional.

   - 5 linked rooms: Hall -> Study / Cellar -> Lab -> Observatory
   - Inventory items, combining, a 3-digit lock, a 4-rune sequence
   - 5 "bond gifts" offered at the Memory Altar unlock personal memories and
     raise the characters' trust (the affection / relationship layer)
   - Progress is stored in state.flags.echoWing, so it saves and loads with
     the normal save game and migrates safely (missing/corrupt data resets).

   This module also draws the rooms (procedural canvas art, no assets) and
   drives the overlay UI.
   ========================================================================== */

import { applyEffects } from './state.js'
import { deriveUnlockFlags } from './progression.js'
import { BOND_MAP } from './data/bonds.js'
import { settings, t } from './settings.js'
import { drawPortrait } from './portraits.js'

/* -------------------------------------------------------------------------- */
/*  Items                                                                     */
/* -------------------------------------------------------------------------- */

export const ECHO_ITEMS = {
  rusty_key: {
    vi: 'Chìa khóa gỉ', en: 'Rusty key', icon: '🗝', color: '#b98a5a',
    viDesc: 'Chiếc chìa sắt phủ gỉ, nhặt được dưới tấm thảm.',
    enDesc: 'A rusty iron key found under the rug.'
  },
  matches: {
    vi: 'Hộp diêm', en: 'Matchbox', icon: '🔥', color: '#ffb454',
    viDesc: 'Hộp diêm cũ, còn vài que khô.',
    enDesc: 'An old matchbox with a few dry matches left.'
  },
  lantern: {
    vi: 'Đèn bão', en: 'Storm lantern', icon: '🏮', color: '#9fb7c9',
    viDesc: 'Đèn bão cũ, bấc còn nguyên nhưng chưa có lửa.',
    enDesc: 'An old storm lantern, wick intact but unlit.'
  },
  lit_lantern: {
    vi: 'Đèn bão đã thắp', en: 'Lit lantern', icon: '🪔', color: '#ffe66d',
    viDesc: 'Ngọn lửa vàng ấm, đủ sức soi một lối đi tối.',
    enDesc: 'Warm golden light, enough for a dark passage.'
  },
  brass_key: {
    vi: 'Chìa khóa đồng', en: 'Brass key', icon: '🔑', color: '#e0b45a',
    viDesc: 'Chìa đồng còn ấm, vớt lên từ đống tro.',
    enDesc: 'A warm brass key pulled from the ashes.'
  },
  glass_eye: {
    vi: 'Thủy tinh thể', en: 'Glass eye', icon: '🔮', color: '#7fe3ff',
    viDesc: 'Thủy tinh thể hình con ngươi, lạnh và trong.',
    enDesc: 'A glass eye shaped like a pupil, cold and clear.'
  },
  memory_shard: {
    vi: 'Mảnh ký ức', en: 'Memory shard', icon: '💠', color: '#ffe66d',
    viDesc: 'Mảnh ký ức đầu tiên, ấm như hơi người.',
    enDesc: 'The first memory shard, warm as a hand.'
  },
  echo_tape: {
    vi: 'Bản ghi giọng nói', en: 'Voice record', icon: '📼', color: '#40e0d0',
    viDesc: 'Quà cho ECHO. Một cuộn băng ghi giọng của Alden.',
    enDesc: 'A gift for ECHO. A tape with Alden\'s voice.'
  },
  nova_ribbon: {
    vi: 'Ruy băng tím', en: 'Violet ribbon', icon: '🎀', color: '#d78aff',
    viDesc: 'Quà cho NOVA. Dải ruy băng tím cô từng đeo.',
    enDesc: 'A gift for NOVA. The violet ribbon she once wore.'
  },
  alden_letter: {
    vi: 'Lá thư chưa gửi', en: 'Unsent letter', icon: '✉', color: '#ffe66d',
    viDesc: 'Quà cho Alden. Lá thư chưa kịp gửi cho con.',
    enDesc: 'A gift for ALDEN. A letter never sent to his child.'
  },
  shard07: {
    vi: 'Mảnh gương vỡ', en: 'Mirror shard', icon: '🪞', color: '#ff9d6c',
    viDesc: 'Quà cho Đối tượng 07. Nó phản chiếu cả hai thế giới.',
    enDesc: 'A gift for SUBJECT 07. It reflects both worlds.'
  },
  observer_eye: {
    vi: 'Ấn ký quan sát', en: 'Observer sigil', icon: '◉', color: '#f2f7ff',
    viDesc: 'Quà cho Kẻ Quan Sát. Dấu vết của vòng lặp đầu tiên.',
    enDesc: 'A gift for THE OBSERVER. A mark from the first loop.'
  },
  fp_lens: {
    vi: 'Mảnh kính lăng kính', en: 'Prism shard', icon: '💎', color: '#7fe3ff',
    viDesc: 'Mảnh kính vỡ còn lạnh, một mặt phản chiếu căn phòng, mặt kia phản chiếu chính bạn.',
    enDesc: 'A cold shard of glass. One face reflects the room, the other reflects you.'
  },
  fp_shard: {
    vi: 'Mảnh ký ức 07', en: 'Memory shard 07', icon: '🔹', color: '#40e0d0',
    viDesc: 'Mảnh ký ức hình thoi, bên trong có một nhịp đập rất chậm.',
    enDesc: 'A diamond-shaped memory shard with a very slow pulse inside.'
  }
}

export const ECHO_GIFTS = Object.freeze({
  echo_tape: 'echo',
  nova_ribbon: 'nova',
  alden_letter: 'alden',
  shard07: 'subject07',
  observer_eye: 'observer'
})

const GIFT_TRUST = { echo: 1, nova: 2, alden: 2, subject07: 2, observer: 1 }

/* -------------------------------------------------------------------------- */
/*  Rooms, hotspots, map                                                      */
/* -------------------------------------------------------------------------- */

function h(id, x, y, w, hh, vi, en) {
  return { id, x, y, w, h: hh, vi, en }
}

export const ECHO_ROOMS = [
  {
    id: 'hall',
    vi: 'SẢNH ĐÔNG',
    en: 'EAST HALL',
    viSub: 'Nơi mọi cánh cửa bắt đầu.',
    enSub: 'Where every door begins.',
    hotspots: [
      h('hall_portrait', 88, 66, 112, 148, 'Chân dung bác sĩ Alden', "Dr. Alden's portrait"),
      h('hall_door_study', 296, 108, 124, 224, 'Cửa thư phòng', 'Study door'),
      h('hall_clock', 500, 58, 92, 244, 'Đồng hồ quả lắc', 'Grandfather clock'),
      h('hall_stairs_cellar', 676, 100, 186, 232, 'Cầu thang xuống hầm', 'Stairs to the cellar'),
      h('hall_rug', 320, 392, 260, 86, 'Tấm thảm đỏ', 'Red rug')
    ]
  },
  {
    id: 'study',
    vi: 'THƯ PHÒNG',
    en: 'STUDY',
    viSub: 'Mùi giấy cũ và tro lạnh.',
    enSub: 'Old paper and cold ash.',
    hotspots: [
      h('study_bookshelf', 54, 74, 210, 258, 'Kệ sách', 'Bookshelf'),
      h('study_fireplace', 296, 140, 178, 192, 'Lò sưởi', 'Fireplace'),
      h('study_drawer', 516, 236, 178, 96, 'Ngăn kéo bàn', 'Desk drawer'),
      h('study_lantern', 704, 104, 78, 118, 'Móc treo đèn', 'Lantern hook'),
      h('study_door_hall', 800, 128, 92, 204, 'Cửa ra sảnh', 'Door to the hall')
    ]
  },
  {
    id: 'cellar',
    vi: 'HẦM TỐI',
    en: 'DARK CELLAR',
    viSub: 'Nước nhỏ giọt sau những bức tường đá.',
    enSub: 'Water drips behind the stone walls.',
    hotspots: [
      h('cellar_stairs_hall', 28, 122, 116, 210, 'Cầu thang lên sảnh', 'Stairs up to the hall'),
      h('cellar_rune_sun', 330, 112, 62, 84, 'Ấn ký Mặt trời', 'Sun rune'),
      h('cellar_rune_moon', 400, 112, 62, 84, 'Ấn ký Trăng', 'Moon rune'),
      h('cellar_rune_wave', 470, 112, 62, 84, 'Ấn ký Sóng', 'Wave rune'),
      h('cellar_rune_eye', 540, 112, 62, 84, 'Ấn ký Mắt', 'Eye rune'),
      h('cellar_door_lab', 656, 116, 140, 216, 'Cửa phòng thí nghiệm', 'Lab door'),
      h('cellar_chest', 84, 372, 160, 116, 'Rương gỗ', 'Wooden chest')
    ]
  },
  {
    id: 'lab',
    vi: 'PHÒNG THÍ NGHIỆM 08',
    en: 'LAB 08',
    viSub: 'Cỗ máy vẫn chờ ai đó bật nó lên.',
    enSub: 'The machine still waits for someone to wake it.',
    hotspots: [
      h('lab_door_cellar', 28, 136, 106, 196, 'Cầu thang xuống hầm', 'Stairs down to the cellar'),
      h('lab_machine', 160, 126, 176, 206, 'Cỗ máy (hốc tròn)', 'Machine (round socket)'),
      h('lab_shelf', 360, 76, 144, 156, 'Kệ lọ thí nghiệm', 'Lab shelf'),
      h('lab_desk', 520, 236, 152, 96, 'Bàn ghi âm', 'Recording desk'),
      h('lab_core', 690, 142, 116, 190, 'Trụ thủy tinh', 'Glass column'),
      h('lab_door_tower', 814, 124, 80, 208, 'Cầu thang lên đài', 'Stairs to the observatory')
    ]
  },
  {
    id: 'tower',
    vi: 'ĐÀI QUAN SÁT',
    en: 'OBSERVATORY',
    viSub: 'Bầu trời ở đây có hai lớp sao.',
    enSub: 'The sky here has two layers of stars.',
    hotspots: [
      h('tower_telescope', 66, 140, 196, 190, 'Kính viễn vọng', 'Telescope'),
      h('tower_pedestal', 296, 300, 96, 172, 'Bệ đá', 'Stone pedestal'),
      h('tower_altar', 438, 298, 176, 174, 'Bàn thờ Ký ức', 'Memory Altar'),
      h('tower_projector', 632, 168, 130, 164, 'Máy chiếu sao', 'Star projector'),
      h('tower_door_lab', 786, 122, 92, 210, 'Cầu thang xuống phòng thí nghiệm', 'Stairs down to the lab')
    ]
  }
]

export const ECHO_ROOM_MAP = Object.fromEntries(ECHO_ROOMS.map(r => [r.id, r]))
export const ECHO_EDGES = [
  ['hall', 'study'],
  ['hall', 'cellar'],
  ['cellar', 'lab'],
  ['lab', 'tower']
]
export const ECHO_MAP_POS = {
  hall: { x: 46, y: 78 },
  study: { x: 46, y: 26 },
  cellar: { x: 122, y: 122 },
  lab: { x: 200, y: 122 },
  tower: { x: 270, y: 62 }
}

const HOTSPOT_MAP = {}
for (const room of ECHO_ROOMS) {
  for (const hs of room.hotspots) HOTSPOT_MAP[hs.id] = { ...hs, room: room.id }
}

export const ECHO_CODE = '417'
export const RUNE_ORDER = Object.freeze(['wave', 'eye', 'sun', 'moon'])

/* -------------------------------------------------------------------------- */
/*  State helpers (pure logic, also used by tests)                            */
/* -------------------------------------------------------------------------- */

const EW_KEY = 'echoWing'

export function echoWingState(state) {
  const flags = state.flags
  let ew = flags[EW_KEY]
  if (!ew || typeof ew !== 'object' || Array.isArray(ew)) ew = flags[EW_KEY] = {}

  if (!ECHO_ROOM_MAP[ew.room]) ew.room = 'hall'
  if (!Array.isArray(ew.items)) ew.items = []
  ew.items = ew.items.filter((id, i) => !!ECHO_ITEMS[id] && ew.items.indexOf(id) === i)
  if (!ew.taken || typeof ew.taken !== 'object' || Array.isArray(ew.taken)) ew.taken = {}
  if (!ew.flags || typeof ew.flags !== 'object' || Array.isArray(ew.flags)) ew.flags = {}
  if (!Array.isArray(ew.runes)) ew.runes = []
  if (!ew.bonds || typeof ew.bonds !== 'object' || Array.isArray(ew.bonds)) ew.bonds = {}
  if (!ew.visited || typeof ew.visited !== 'object' || Array.isArray(ew.visited)) ew.visited = {}
  if (typeof ew.selected !== 'string' || !ew.items.includes(ew.selected)) ew.selected = null
  ew.visited[ew.room] = true
  return ew
}

function addItem(ew, id) {
  if (!ECHO_ITEMS[id]) return false
  if (!ew.items.includes(id)) ew.items.push(id)
  return true
}

function removeItem(ew, id) {
  const i = ew.items.indexOf(id)
  if (i >= 0) ew.items.splice(i, 1)
  if (ew.selected === id) ew.selected = null
  return i >= 0
}

function itemName(id) {
  const it = ECHO_ITEMS[id]
  if (!it) return id
  return settings.lang === 'en' ? it.en : it.vi
}

function roomName(id) {
  const r = ECHO_ROOM_MAP[id]
  return settings.lang === 'en' ? r.en : r.vi
}

function hotspotName(hs) {
  return settings.lang === 'en' ? hs.en : hs.vi
}

/** Which hotspots still deserve a small "look here" glint. */
export function echoGlint(ew, id) {
  const tk = ew.taken
  const fl = ew.flags
  switch (id) {
    // Only open passages get a glint. Items, clues and puzzles stay unmarked.
    case 'hall_door_study': return !!fl.studyOpen
    case 'hall_stairs_cellar': return !!fl.cellarOpen
    case 'cellar_door_lab': return !!fl.labOpen
    case 'lab_door_tower': return !!fl.machineOn
    default: return false
  }
}

/** Select (or deselect) an inventory item. */
export function echoSelect(state, id) {
  const ew = echoWingState(state)
  if (id === null || id === undefined) {
    ew.selected = null
    return null
  }
  if (!ew.items.includes(id)) return ew.selected
  ew.selected = ew.selected === id ? null : id
  return ew.selected
}

/** Combine two inventory items. Returns a result object or null. */
export function echoCombine(state, a, b) {
  const ew = echoWingState(state)
  const pair = [a, b].sort().join('+')
  if (pair === ['lantern', 'matches'].sort().join('+') && ew.items.includes('lantern') && ew.items.includes('matches')) {
    removeItem(ew, 'matches')
    removeItem(ew, 'lantern')
    addItem(ew, 'lit_lantern')
    ew.selected = null
    return {
      title: 'ĐÈN ĐÃ THẮP',
      text: 'Bạn quẹt diêm, thắp vào bấc đèn. Ánh sáng vàng tràn ra, đủ để nhìn xuống cầu thang hầm tối.',
      sfx: 'unlock'
    }
  }
  // Prism pieces: the cold prism shard + memory shard 07. When both pieces are
  // in the inventory they lock together into the diamond socket and awaken the
  // mirror, exactly once. The socket-click flow in the Observation Room stays
  // available as well (lens first, then the memory shard).
  if (
    pair === ['fp_lens', 'fp_shard'].sort().join('+') &&
    ew.items.includes('fp_lens') &&
    ew.items.includes('fp_shard') &&
    !state.flags.fpEchoSolved &&
    // Anti-skip: the two pieces only fuse at the mirror in the Prism Wing,
    // never from the Echo Wing inventory or the main menu.
    state.flags.fpRoom &&
    state.flags.fpRoom.closeup === 'mirror'
  ) {
    removeItem(ew, 'fp_lens')
    removeItem(ew, 'fp_shard')
    ew.selected = null
    let room = state.flags.fpRoom
    if (!room || typeof room !== 'object' || Array.isArray(room)) room = state.flags.fpRoom = {}
    room.lensPlaced = true
    room.closeup = 'mirror'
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
      title: 'GƯƠNG THỨC GIẬC',
      text: 'Hai mảnh lăng kính khép vào nhau, vừa khít hốc hình thoi. Một vòng sáng chạy dọc mặt gương, rồi bốn dấu hiệu hiện lên rõ nét: Sóng — Mắt — Mặt trời — Trăng.\n\nMặt gương rạn ra thành những vệt sáng và mở ra một khoảng tối sâu hơn căn phòng. Một dòng mã hiện lên trên mặt kính: 07-NOVA-PARALLAX.',
      sfx: 'win',
      solved: true,
      fx: 1.5
    }
  }
  return null
}

/** Submit the 3-digit drawer code. Returns a result object. */
export function echoKeypad(state, code) {
  const ew = echoWingState(state)
  if (ew.flags.drawerOpen) return { ok: true, title: 'NGĂN KÉO', text: 'Ngăn kéo đã mở từ trước.', sfx: 'data' }
  if (String(code) !== ECHO_CODE) {
    return {
      ok: false,
      title: 'SAI MÃ',
      text: 'Ổ khóa kêu "tách" một tiếng rồi im bặt. Ba chữ số vẫn không nhúc nhích.',
      sfx: 'blocked'
    }
  }
  ew.flags.drawerOpen = true
  addItem(ew, 'matches')
  addItem(ew, 'nova_ribbon')
  ew.selected = null
  return {
    ok: true,
    title: 'NGĂN KÉO MỞ',
    text: 'Chốt số bật ra. Trong ngăn kéo có một hộp diêm cũ và một dải ruy băng tím được gấp rất ngay ngắn, như của một người từng rất trân trọng nó.',
    sfx: 'unlock'
  }
}

function travel(ew, room, title, text) {
  ew.room = room
  ew.selected = null
  ew.visited[room] = true
  return { moved: true, title: title || roomName(room), text: text || '', sfx: 'use' }
}

/**
 * Click a hotspot in the current room.
 * Returns { title, text, speaker?, sfx?, keypad?, moved? } or null when the
 * hotspot is not in the current room.
 */
export function echoClick(state, hotspotId) {
  const ew = echoWingState(state)
  const hs = HOTSPOT_MAP[hotspotId]
  if (!hs || hs.room !== ew.room) return null

  const sel = ew.selected ? ew.selected : null
  const fl = ew.flags
  const tk = ew.taken
  const R = (title, text, extra = {}) => ({ speaker: 'echo-wing', title, text, ...extra })

  switch (hotspotId) {
    /* ----------------------------- HALL ----------------------------- */
    case 'hall_rug': {
      if (tk.rug)       return R('TẤM THẢM', 'Dưới thảm chỉ còn lớp bụi mỏng và một vệt xước hình thoi trên sàn đá.')
      tk.rug = true
      addItem(ew, 'rusty_key')
      ew.selected = null
      return R('DƯỚI TẤM THẢM', 'Bạn nhấc góc thảm lên. Một chiếc chìa sắt phủ gỉ nằm ép trên sàn, lạnh và nặng, như đã nằm đó rất lâu.', { sfx: 'pick' })
    }
    case 'hall_portrait': {
      fl.readPortrait = true
      return R(
        'CHÂN DUNG // DR. ALDEN',
        'Người đàn ông trong tranh mặc áo trắng, ánh mắt lệch sang phải như đang lắng nghe ai đó nói. Dưới khung, một dòng chữ đã bợt màu:\n\n"NGÀY 4 — THÁNG 17"'
      )
    }
    case 'hall_clock': {
      fl.readClock = true
      return R(
        'ĐỒNG HỒ QUẢ LẮC',
        'Quả lắc đã đứng yên từ lâu. Hai kim dừng ở 4 giờ 17 phút. Đâu đó trong hộp đồng hồ có tiếng gõ rất khẽ, đều đặn, rồi lặng hẳn đi.'
      )
    }
    case 'hall_door_study': {
      if (fl.studyOpen) return travel(ew, 'study', 'THƯ PHÒNG', 'Bạn bước vào thư phòng. Mùi giấy cũ và tro lạnh đón bạn.')
      if (sel === 'rusty_key') {
        fl.studyOpen = true
        removeItem(ew, 'rusty_key')
        return travel(ew, 'study', 'CỬA MỞ KHÓA', 'Chiếc chìa gỉ vừa khít ổ khóa. Cánh cửa thư phòng kẽo kẹt mở ra.', { sfx: 'unlock' })
      }
      return R('CỬA THƯ PHÒNG', 'Cánh cửa khoá ngoài bằng một ổ sắt đã gỉ sét, lắc thử thấy chắc cứng.', { sfx: 'blocked' })
    }
    case 'hall_stairs_cellar': {
      if (fl.cellarOpen) return travel(ew, 'cellar', 'HẦM TỐI', 'Bạn xuống hầm. Ánh đèn run rẩy trên những bức tường đá ẩm.')
      if (sel === 'lit_lantern' || ew.items.includes('lit_lantern')) {
        fl.cellarOpen = true
        return travel(ew, 'cellar', 'CẦU THANG HẦM', 'Bạn giơ đèn bão lên. Bóng tối rút lui khỏi từng bậc đá, để lộ lối xuống hầm.', { sfx: 'unlock' })
      }
      if (sel === 'lantern') return R('CẦU THANG HẦM', 'Bạn giơ chiếc đèn chưa thắp lên. Bóng tối nuốt gọn nó. Phải có lửa trước đã.', { sfx: 'blocked' })
      if (sel === 'matches') return R('CẦU THANG HẦM', 'Một que diêm không đủ soi nổi cầu thang.', { sfx: 'blocked' })
      return R('CẦU THANG HẦM', 'Bên dưới tối đến mức không nhìn ra cả bậc đầu tiên.', { sfx: 'blocked' })
    }

    /* ---------------------------- STUDY ----------------------------- */
    case 'study_bookshelf': {
      fl.readBook = true
      return R(
        'KỆ SÁCH',
        'Toàn sách về thực tại song song. Một cuốn về Đối tượng 07 đã bị rút khỏi kệ, để lại một khe tối. Trên gáy cuốn bên cạnh có dòng chữ viết tay:\n\n"SÓNG — MẮT — MẶT TRỜI — TRĂNG"\n\nKhông có thêm dòng nào khác.'
      )
    }
    case 'study_drawer': {
      if (fl.drawerOpen) return R('NGĂN KÉO BÀN', 'Ngăn kéo trống không, chỉ còn lớp bụi in hình chữ nhật nơi hộp diêm từng nằm.')
      return R('Ổ KHÓA SỐ', 'Ngăn kéo bị khóa bằng một ổ số ba chữ số. Hãy nhập mã.', { keypad: true })
    }
    case 'study_lantern': {
      if (tk.lantern) return R('MÓC TREO ĐÈN', 'Trên móc giờ chỉ còn lại một vệt sáng nhỏ trong bụi.')
      tk.lantern = true
      addItem(ew, 'lantern')
      ew.selected = null
      return R('ĐÈN BÃO', 'Một chiếc đèn bão cũ treo trên móc. Bạn gỡ nó xuống. Đèn còn lành, chỉ thiếu lửa.', { sfx: 'pick' })
    }
    case 'study_fireplace': {
      if (tk.brass_key) return R('LÒ SƯỞI', 'Tro trong lò đã nguội từ lâu. Không còn gì khác.')
      tk.brass_key = true
      addItem(ew, 'brass_key')
      ew.selected = null
      return R('TRO LÒ SƯỞI', 'Trong lớp tro lạnh có một vật ánh vàng. Bạn thổi bụi phủ: một chiếc chìa đồng, không hiểu sao vẫn còn ấm.', { sfx: 'pick' })
    }
    case 'study_door_hall': return travel(ew, 'hall', 'SẢNH ĐÔNG', 'Bạn quay lại sảnh. Tấm thảm đỏ vẫn nằm nguyên chỗ cũ.')

    /* ---------------------------- CELLAR ---------------------------- */
    case 'cellar_stairs_hall': return travel(ew, 'hall', 'SẢNH ĐÔNG', 'Bạn leo lên sảnh. Ánh sáng trở lại dịu hơn.')
    case 'cellar_chest': {
      if (fl.chestOpen) return R('RƯƠNG GỖ', 'Rương trống, chỉ còn mùi gỗ ẩm và một lớp vải lót đã mục.')
      if (sel === 'brass_key') {
        fl.chestOpen = true
        removeItem(ew, 'brass_key')
        addItem(ew, 'glass_eye')
        addItem(ew, 'alden_letter')
        return R(
          'RƯƠNG GỖ // MỞ',
          'Chìa đồng vừa khít ổ khóa. Trong rương có một thủy tinh thể hình con ngươi, lạnh như nước giếng, và một lá thư dán kín đề "GỬI CON".',
          { sfx: 'unlock' }
        )
      }
      return R('RƯƠNG GỖ', 'Một chiếc rương gỗ đóng đai sắt, khoá bằng ổ đồng đã xỉn màu.', { sfx: 'blocked' })
    }
    case 'cellar_rune_sun':
    case 'cellar_rune_moon':
    case 'cellar_rune_wave':
    case 'cellar_rune_eye': {
      if (fl.labOpen) return R('ẤN KÝ ĐÃ THỨC', 'Bốn ấn ký vẫn sáng, nối thành một vệt mờ dẫn về phía cửa phòng thí nghiệm.')
      const symbol = hotspotId.replace('cellar_rune_', '')
      const symbolVi = { sun: 'MẶT TRỜI', moon: 'TRĂNG', wave: 'SÓNG', eye: 'MẮT' }[symbol]
      const seq = ew.runes
      seq.push(symbol)
      const okSoFar = seq.every((s, i) => s === RUNE_ORDER[i])
      if (!okSoFar) {
        ew.runes = []
        return R('ẤN KÝ // SAI THỨ TỰ', `Bạn chạm vào ấn ký ${symbolVi}. Ngay lập tức cả bốn ấn ký tối sầm lại.`, { sfx: 'blocked' })
      }
      if (seq.length >= RUNE_ORDER.length) {
        fl.labOpen = true
        return R('BỐN ẤN KÝ // THỨC GIẤC', 'Sóng, Mắt, Mặt trời, Trăng. Bốn ấn ký sáng lên theo đúng thứ tự, và cánh cửa phòng thí nghiệm rung lên rồi mở ra.', { sfx: 'unlock' })
      }
      return R('ẤN KÝ', `Bạn chạm vào ấn ký ${symbolVi}. Nó sáng lên, lạnh buốt dưới đầu ngón tay.`) 
    }
    case 'cellar_door_lab': {
      if (fl.labOpen) return travel(ew, 'lab', 'PHÒNG THÍ NGHIỆM 08', 'Cánh cửa đá mở sang một căn phòng tím sẫm, nồng mùi ô-dôn.')
      return R('CỬA PHÒNG THÍ NGHIỆM', 'Cánh cửa đá không có tay nắm. Trên mặt đá khắc bốn ấn ký đang tối — mặt trời, trăng, sóng, mắt — và một dòng chữ mờ: "HÃY ĐÁNH THỨC ĐÚNG THỨ TỰ."', { sfx: 'blocked' })
    }

    /* ------------------------------ LAB ------------------------------ */
    case 'lab_door_cellar': return travel(ew, 'cellar', 'HẦM TỐI', 'Bạn xuống lại hầm. Bốn ấn ký vẫn sáng phía sau.')
    case 'lab_machine': {
      if (fl.machineOn) return R('CỖ MÁY // ĐANG CHẠY', 'Cỗ máy rì rầm, mấy vòng kim loại xoay chậm. Hốc tròn giờ đã có thủy tinh thể nằm gọn bên trong.')
      if (sel === 'glass_eye') {
        fl.machineOn = true
        removeItem(ew, 'glass_eye')
        applyEffects(state, { stats: { truth: 1 } })
        return R(
          'CỖ MÁY // KHỞI ĐỘNG',
          'Thủy tinh thể vừa khít hốc tròn. Cỗ máy khẽ rùng mình, rồi các vòng kim loại bắt đầu xoay. Trên bảng điều khiển bật lên một dòng: "KÝ ỨC ĐẦU TIÊN ĐÃ SẴN SÀNG."',
          { sfx: 'unlock' }
        )
      }
      return R('CỖ MÁY', 'Một cỗ máy đồ sộ với những vòng kim loại xếp lớp. Giữa máy là một hốc tròn rỗng, viền đồng.', { sfx: 'blocked' })
    }
    case 'lab_shelf': {
      if (tk.shard07) return R('KỆ LỌ', 'Những lọ thủy tinh rỗng, dán nhãn "07-A", "07-B". Không còn gì khác.')
      tk.shard07 = true
      addItem(ew, 'shard07')
      ew.selected = null
      return R('KỆ LỌ THÍ NGHIỆM', 'Sau hàng lọ rỗng có một mảnh gương vỡ. Trong nó, căn phòng thí nghiệm hiện lên hai lần — một lần tím, một lần xanh.', { sfx: 'pick' })
    }
    case 'lab_desk': {
      if (tk.echo_tape) return R('BÀN GHI ÂM', 'Máy ghi âm đã ngừng quay. Cuộn băng đã biến mất khỏi khe.')
      tk.echo_tape = true
      addItem(ew, 'echo_tape')
      ew.selected = null
      return R('MÁY GHI ÂM', 'Một cuộn băng còn nguyên tem: "ALDEN // GỬI ECHO". Bạn gỡ nó ra khỏi máy ghi âm.', { sfx: 'pick' })
    }
    case 'lab_core': {
      if (tk.memory_shard) return R('TRỤ THỦY TINH', 'Trụ thủy tinh giờ trống rỗng, chỉ còn vài vệt sáng bám chậm trên thành.')
      if (!fl.machineOn) return R('TRỤ THỦY TINH', 'Một trụ thủy tinh cao, rỗng và tối. Bên trong chưa có gì.', { sfx: 'blocked' })
      tk.memory_shard = true
      addItem(ew, 'memory_shard')
      ew.selected = null
      return R('TRỤ THỦY TINH // SÁNG', 'Khi cỗ máy chạy, một mảnh ký ức hình thoi hiện ra trong trụ thủy tinh. Bạn thò tay vào — nó ấm như một bàn tay.', { sfx: 'pick' })
    }
    case 'lab_door_tower': {
      if (fl.machineOn) return travel(ew, 'tower', 'ĐÀI QUAN SÁT', 'Bạn leo lên đài. Bầu trời mở ra phía trên, có hai lớp sao chồng lên nhau.')
      return R('CẦU THANG LÊN ĐÀI', 'Một thanh chắn điện chạy ngang lối lên đài, rung lên khe khẽ.', { sfx: 'blocked' })
    }

    /* ----------------------------- TOWER ----------------------------- */
    case 'tower_door_lab': return travel(ew, 'lab', 'PHÒNG THÍ NGHIỆM 08', 'Bạn xuống lại phòng thí nghiệm. Cỗ máy vẫn đang chạy.')
    case 'tower_telescope': {
      if (fl.readTelescope) {
        return R('KÍNH VIỄN VỌNG', 'Hai lớp sao vẫn chồng lên nhau. Ở giữa chúng, một khoảng trống nhỏ hình người — chỗ ai đó đã từng đứng quan sát bạn.')
      }
      fl.readTelescope = true
      applyEffects(state, { stats: { truth: 1 } })
      return R(
        'KÍNH VIỄN VỌNG',
        'Bạn nhìn qua thị kính. World A và World B nằm trong cùng một khung hình, lệch nhau đúng một nhịp thở. Ở giữa, nơi hai lớp sao giao nhau, có một bóng người đang nhìn lại bạn.',
        { sfx: 'data' }
      )
    }
    case 'tower_pedestal': {
      if (tk.observer_eye) return R('BỆ ĐÁ', 'Bệ đá trống, chỉ còn một vòng tròn khắc trên mặt đá lạnh.')
      tk.observer_eye = true
      addItem(ew, 'observer_eye')
      ew.selected = null
      return R('BỆ ĐÁ', 'Một ấn ký đen lơ lửng trên bệ đá, xoay chậm rãi. Khi bạn chạm vào, nó co lại, nằm gọn trong lòng bàn tay.', { sfx: 'pick' })
    }
    case 'tower_altar': {
      const giftId = sel && ECHO_GIFTS[sel] ? sel : null
      if (!giftId) {
        return R(
          'BÀN THỜ KÝ ỨC',
          'Năm ngọn nến đứng thành vòng tròn, mỗi ngọn mang một màu: xanh, tím, vàng, cam, trắng. Chúng chưa cháy.\n\nHãy chọn một món quà trong túi đồ rồi bấm vào bàn thờ.',
          { sfx: sel ? 'blocked' : undefined }
        )
      }
      const key = ECHO_GIFTS[giftId]
      const bond = BOND_MAP[key]
      if (ew.bonds[key]) return R('BÀN THỜ KÝ ỨC', 'Ngọn nến này đã cháy rồi.')
      ew.bonds[key] = true
      removeItem(ew, giftId)
      const trust = GIFT_TRUST[key] || 1
      applyEffects(state, {
        trust: { [key]: trust },
        stats: { truth: 1, humanity: trust >= 2 ? 1 : 0 },
        flags: { ['aff_' + key]: true }
      })
      const memory = settings.lang === 'en' ? bond.enMemory : bond.viMemory
      return {
        speaker: key,
        title: 'KỶ NIỆM // ' + bond.name,
        text: memory + `\n\n[ Niềm tin với ${bond.name} tăng ${trust}. Kỷ niệm đã được ghi vào Hồ sơ Nhân vật. ]`,
        sfx: 'unlock'
      }
    }
    case 'tower_projector': {
      if (fl.echoWingDone) {
        return R('MÁY CHIẾU SAO', 'Bầu trời trong máy chiếu đã khép lại. Khu Echo giờ chỉ còn là một căn nhà yên tĩnh với năm ngọn nến đã cháy.')
      }
      if (sel !== 'memory_shard') {
        return R('MÁY CHIẾU SAO', 'Một đĩa tinh tú quay chậm sau lớp kính. Giữa đĩa, một khe hình thoi bỏ trống, chờ được lấp đầy.', { sfx: 'blocked' })
      }
      fl.echoWingDone = true
      removeItem(ew, 'memory_shard')
      applyEffects(state, {
        stats: { truth: 1, humanity: 1, stability: 1 },
        flags: { echoWingDone: true, aldenCode: true }
      })
      return R(
        'KHU ECHO // HOÀN THÀNH',
        'Bạn đặt mảnh ký ức vào khe. Máy chiếu bừng sáng, và lần đầu tiên bạn nhìn thấy toàn bộ Khu Echo từ trên cao: năm căn phòng, năm người, nối với nhau bằng những sợi chỉ ánh sáng.\n\nTrong ánh sáng có một dòng mã khắc ngược, run rẩy như bị cháy vào không khí: 07-NOVA-PARALLAX.\n\nMột giọng nói — không phải ECHO, cũng không phải Kẻ Quan Sát — thì thầm: "Cảm ơn vì đã không bỏ đi khi mọi cánh cửa đều đã mở."\n\nNhững kỷ niệm này sẽ theo bạn vào hành trình chính. Mở Hồ sơ Nhân vật để xem lại.',
        { sfx: 'win' }
      )
    }
    default:
      return R(hotspotName(hs), 'Không có gì đặc biệt ở đây.')
  }
}

export function echoProgress(state) {
  const ew = echoWingState(state)
  const bonds = Object.keys(ew.bonds).filter(k => ew.bonds[k]).length
  const rooms = Object.keys(ew.visited).filter(k => ew.visited[k]).length
  return { bonds, rooms, done: !!ew.flags.echoWingDone, items: ew.items.length }
}

/* -------------------------------------------------------------------------- */
/*  Procedural art (no assets)                                                */
/* -------------------------------------------------------------------------- */

function hash(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

const ROOM_ART = {
  hall: { wall: '#31576a', wall2: '#284856', mortar: '#0b1b24', trim: '#c9a35a', trimHi: '#f0d38d', floorA: '#2a3d44', floorB: '#223238', floorC: '#31474f', accent: '#40e0d0', dark: '#081218' },
  study: { wall: '#4b3426', wall2: '#3d2a1e', mortar: '#1a110c', trim: '#d9a45a', trimHi: '#f7d79c', floorA: '#3b2a1d', floorB: '#2f2117', floorC: '#453224', accent: '#ffb454', dark: '#140c08' },
  cellar: { wall: '#2f3f3e', wall2: '#263433', mortar: '#0c1414', trim: '#7f9b86', trimHi: '#c2dcc6', floorA: '#263231', floorB: '#1d2727', floorC: '#2e3b3a', accent: '#7fe3b0', dark: '#080f0f' },
  lab: { wall: '#3c3060', wall2: '#30264f', mortar: '#130e26', trim: '#c9a35a', trimHi: '#f0d38d', floorA: '#2c2447', floorB: '#231c3a', floorC: '#342b53', accent: '#d78aff', dark: '#0c0818' },
  tower: { wall: '#1b2848', wall2: '#151f3a', mortar: '#070b18', trim: '#d9c07a', trimHi: '#fff1b8', floorA: '#232c4a', floorB: '#1b233c', floorC: '#2b3557', accent: '#ffe66d', dark: '#050813' }
}

/** Soft elliptical pool of light (rgb triple, no '#'). */
function glowSpot(c, cx, cy, rx, ry, rgb, a) {
  if (!rx || !ry) return
  c.save()
  c.translate(cx, cy)
  c.scale(1, ry / rx)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx)
  g.addColorStop(0, `rgba(${rgb},${a})`)
  g.addColorStop(0.45, `rgba(${rgb},${a * 0.42})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  c.fillStyle = g
  c.beginPath()
  c.arc(0, 0, rx, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

/** Tiny floating dust specks for depth. */
function dust(c, time, color, count = 26) {
  c.save()
  for (let i = 0; i < count; i++) {
    const x = (hash(i, 3, 71) * 900 + time * (0.004 + hash(i, 5, 73) * 0.008)) % 900
    const y = (hash(i, 7, 79) * 520 - time * (0.006 + hash(i, 9, 83) * 0.006) + 5200) % 520
    const tw = 0.25 + 0.75 * Math.abs(Math.sin(time / 900 + i * 1.3))
    c.fillStyle = `rgba(${color},${0.12 + tw * 0.22})`
    c.fillRect(x, y, 1.6 + (i % 3), 1.6 + (i % 2))
  }
  c.restore()
}

/* -------------------------------------------------------------------------- */
/*  Texture cache + realism helpers (ECHO Wing rooms)                         */
/* -------------------------------------------------------------------------- */

const TEX_CACHE = new Map()

/** Build an offscreen canvas once and reuse it (static wall / floor textures). */
function cachedTex(key, w, h, paint) {
  if (typeof document === 'undefined' || !document.createElement) return null
  let cv = TEX_CACHE.get(key)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    paint(cv.getContext('2d'))
    TEX_CACHE.set(key, cv)
  }
  return cv
}

function drawFloorTex(c, room, p, kind) {
  const tex = cachedTex('echo-floor:' + room + ':' + kind, 900, 230, g => {
    g.translate(0, -330)
    floor(g, p, kind)
  })
  if (tex) c.drawImage(tex, 0, 330)
  else floor(c, p, kind)
}

/** Soft ambient shadow cast onto the wall behind a frame / door / prop. */
function castShadow(c, x, y, w, h, size = 16, a = 0.34) {
  c.save()
  let g = c.createLinearGradient(x, y + h, x, y + h + size)
  g.addColorStop(0, `rgba(0,0,0,${a})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(x - size * 0.3, y + h, w + size * 0.6, size)
  g = c.createLinearGradient(x + w, y, x + w + size, y)
  g.addColorStop(0, `rgba(0,0,0,${a * 0.7})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(x + w, y + size * 0.2, size, h + size * 0.8)
  g = c.createLinearGradient(x, y, x - size * 0.5, y)
  g.addColorStop(0, `rgba(0,0,0,${a * 0.4})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = g
  c.fillRect(x - size * 0.5, y, size * 0.5, h)
  c.fillStyle = `rgba(0,0,0,${a * 0.55})`
  c.fillRect(x - 1, y - 1, w + 2, 3)
  c.restore()
}

/** Diagonal reflections across glass / polished metal. */
function glassSheen(c, x, y, w, h, a = 0.1) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = `rgba(255,255,255,${a})`
  c.beginPath()
  c.moveTo(x + w * 0.12, y + h)
  c.lineTo(x + w * 0.42, y)
  c.lineTo(x + w * 0.56, y)
  c.lineTo(x + w * 0.26, y + h)
  c.closePath()
  c.fill()
  c.fillStyle = `rgba(255,255,255,${a * 0.6})`
  c.beginPath()
  c.moveTo(x + w * 0.62, y + h)
  c.lineTo(x + w * 0.92, y)
  c.lineTo(x + w * 0.98, y)
  c.lineTo(x + w * 0.68, y + h)
  c.closePath()
  c.fill()
  c.restore()
}

/** Faint wavy fibres + one knot so wood reads as timber instead of flat brown. */
function woodGrain(c, x, y, w, h, seed = 3, vertical = false, a = 0.16) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const n = Math.max(5, Math.round((vertical ? w : h) / 5))
  c.lineWidth = 1
  for (let i = 0; i < n; i++) {
    const t = hash(i, seed, 5)
    c.strokeStyle = i % 3 === 0 ? `rgba(255,225,180,${a * 0.45})` : `rgba(0,0,0,${a * (0.5 + t * 0.6)})`
    c.beginPath()
    if (vertical) {
      const gx = x + 4 + (w - 8) * hash(i, seed + 2, 9)
      const wob = 2 + hash(i, seed + 4, 13) * 4
      c.moveTo(gx, y)
      c.bezierCurveTo(gx + wob, y + h * 0.33, gx - wob, y + h * 0.66, gx + (t - 0.5) * 4, y + h)
    } else {
      const gy = y + 3 + (h - 6) * hash(i, seed + 2, 9)
      const wob = 2 + hash(i, seed + 4, 13) * 4
      c.moveTo(x, gy)
      c.bezierCurveTo(x + w * 0.33, gy + wob, x + w * 0.66, gy - wob, x + w, gy + (t - 0.5) * 4)
    }
    c.stroke()
  }
  if (w > 30 && h > 30) {
    const kx = x + w * (0.25 + hash(seed, 7, 17) * 0.5)
    const ky = y + h * (0.25 + hash(seed, 11, 19) * 0.5)
    c.strokeStyle = `rgba(0,0,0,${a})`
    c.lineWidth = 1.2
    c.beginPath()
    c.ellipse(kx, ky, 5, 3, 0.4, 0, Math.PI * 2)
    c.stroke()
  }
  c.restore()
}

function bricks(c, x, y, w, h, p, seed = 5) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  const base = c.createLinearGradient(0, y, 0, y + h)
  base.addColorStop(0, p.mortar)
  base.addColorStop(1, p.dark)
  c.fillStyle = base
  c.fillRect(x, y, w, h)
  const bw = 46
  const bh = 23
  for (let row = 0; row * bh < h + bh; row++) {
    const oy = y + row * bh
    const off = row % 2 ? -bw / 2 : 0
    for (let col = -1; col * bw < w + bw; col++) {
      const ox = x + col * bw + off
      const rnd = hash(col + 99, row + 31, seed)
      const r2 = hash(col + 17, row + 57, seed + 3)
      const r3 = hash(col + 41, row + 13, seed + 11)
      c.fillStyle = rnd > 0.62 ? p.wall : rnd > 0.3 ? p.wall2 : p.wall
      c.fillRect(ox + 1.5, oy + 1.5, bw - 3, bh - 3)
      // every brick has its own tone (some warmer, some darker / worn)
      c.fillStyle = r3 > 0.55
        ? `rgba(255,255,255,${0.02 + (r3 - 0.55) * 0.14})`
        : `rgba(0,0,0,${0.05 + (0.55 - r3) * 0.28})`
      c.fillRect(ox + 1.5, oy + 1.5, bw - 3, bh - 3)
      // top light and bottom shade give every block volume
      const bg = c.createLinearGradient(0, oy + 1.5, 0, oy + bh - 1.5)
      bg.addColorStop(0, 'rgba(255,255,255,0.14)')
      bg.addColorStop(0.24, 'rgba(255,255,255,0.03)')
      bg.addColorStop(0.72, 'rgba(0,0,0,0)')
      bg.addColorStop(1, 'rgba(0,0,0,0.32)')
      c.fillStyle = bg
      c.fillRect(ox + 1.5, oy + 1.5, bw - 3, bh - 3)
      c.fillStyle = 'rgba(255,255,255,0.14)'
      c.fillRect(ox + 3, oy + 2, bw - 8, 1.4)
      c.fillStyle = 'rgba(0,0,0,0.32)'
      c.fillRect(ox + 3, oy + bh - 4.5, bw - 6, 1.8)
      c.fillStyle = 'rgba(0,0,0,0.28)'
      c.fillRect(ox + bw - 3.2, oy + 2, 1.6, bh - 5)
      // mottled stone blotches + pores
      for (let k = 0; k < 3; k++) {
        const mx = ox + 5 + hash(col * 7 + k, row * 3 + k, seed + 21) * (bw - 12)
        const my = oy + 4 + hash(col * 5 + k, row * 9 + k, seed + 27) * (bh - 9)
        const mr = 2 + hash(col + k, row + k, seed + 33) * 4
        c.fillStyle = k % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.055)'
        c.beginPath()
        c.ellipse(mx, my, mr * 1.6, mr * 0.75, 0, 0, Math.PI * 2)
        c.fill()
      }
      for (let k = 0; k < 2; k++) {
        const px = ox + 4 + hash(col * 11 + k, row * 5 + k, seed + 41) * (bw - 9)
        const py = oy + 4 + hash(col * 3 + k, row * 7 + k, seed + 47) * (bh - 9)
        c.fillStyle = 'rgba(0,0,0,0.18)'
        c.fillRect(px, py, 1.4, 1.4)
      }
      // occasional crack or chipped corner
      if (r2 > 0.8) {
        c.strokeStyle = 'rgba(0,0,0,0.32)'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(ox + 8 + r2 * 10, oy + 4)
        c.lineTo(ox + 16 + r2 * 14, oy + 11)
        c.lineTo(ox + 12 + r2 * 18, oy + 18)
        c.stroke()
      } else if (r2 < 0.13) {
        c.fillStyle = 'rgba(0,0,0,0.22)'
        c.beginPath()
        c.moveTo(ox + bw - 2, oy + 1.5)
        c.lineTo(ox + bw - 12, oy + 1.5)
        c.lineTo(ox + bw - 2, oy + 10)
        c.closePath()
        c.fill()
      }
    }
  }
  // grime streaks running down from the ceiling
  for (let i = 0; i < 16; i++) {
    const sx = x + hash(i, 3, seed + 71) * w
    const sw = 12 + hash(i, 5, seed + 73) * 48
    const sh = 40 + hash(i, 7, seed + 79) * 150
    const sg = c.createLinearGradient(0, y, 0, y + sh)
    sg.addColorStop(0, `rgba(0,0,0,${0.14 + hash(i, 9, seed + 83) * 0.12})`)
    sg.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = sg
    c.fillRect(sx, y, sw, sh)
  }
  // damp / soot patches low on the wall
  for (let i = 0; i < 8; i++) {
    const gx = x + hash(i, 11, seed + 89) * w
    const gy = y + h * (0.35 + hash(i, 13, seed + 97) * 0.55)
    c.fillStyle = `rgba(0,0,0,${0.07 + hash(i, 15, seed + 101) * 0.1})`
    c.beginPath()
    c.ellipse(gx, gy, 40 + hash(i, 17, seed + 103) * 70, 18 + hash(i, 19, seed + 107) * 30, 0, 0, Math.PI * 2)
    c.fill()
  }
  // fine grain noise
  for (let i = 0; i < 1400; i++) {
    const nx = x + hash(i, 1, seed + 131) * w
    const ny = y + hash(i, 2, seed + 137) * h
    c.fillStyle = hash(i, 3, seed + 139) > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)'
    c.fillRect(nx, ny, 1.6, 1.6)
  }
  // ambient occlusion at ceiling and skirting
  const aoTop = c.createLinearGradient(0, y, 0, y + 60)
  aoTop.addColorStop(0, 'rgba(0,0,0,0.35)')
  aoTop.addColorStop(1, 'rgba(0,0,0,0)')
  c.fillStyle = aoTop
  c.fillRect(x, y, w, 60)
  const aoBot = c.createLinearGradient(0, y + h - 46, 0, y + h)
  aoBot.addColorStop(0, 'rgba(0,0,0,0)')
  aoBot.addColorStop(1, 'rgba(0,0,0,0.38)')
  c.fillStyle = aoBot
  c.fillRect(x, y + h - 46, w, 46)
  c.restore()
}

function floor(c, p, kind = 'plank') {
  c.fillStyle = p.floorB
  c.fillRect(0, 330, 900, 230)
  // subtle vertical falloff: far floor darker, near floor catches light
  const fg0 = c.createLinearGradient(0, 330, 0, 560)
  fg0.addColorStop(0, 'rgba(255,255,255,0.04)')
  fg0.addColorStop(0.5, 'rgba(0,0,0,0)')
  c.fillStyle = fg0
  c.fillRect(0, 330, 900, 230)
  if (kind === 'stone') {
    // slabs shrink with distance so the floor reads as a receding plane
    const rows = [0, 16, 36, 62, 96, 142, 230]
    for (let row = 0; row < rows.length - 1; row++) {
      const y0 = 330 + rows[row]
      const rh = rows[row + 1] - rows[row]
      const tw = 76 + row * 15
      const off = row % 2 ? tw * 0.5 : 0
      for (let x = -tw + off; x < 900; x += tw) {
        const r = hash(x, row, 13)
        c.fillStyle = r > 0.5 ? p.floorA : p.floorC
        c.fillRect(x + 1.5, y0 + 1.5, tw - 3, rh - 3)
        const tg = c.createLinearGradient(0, y0, 0, y0 + rh)
        tg.addColorStop(0, 'rgba(255,255,255,0.11)')
        tg.addColorStop(0.22, 'rgba(255,255,255,0.02)')
        tg.addColorStop(1, 'rgba(0,0,0,0.32)')
        c.fillStyle = tg
        c.fillRect(x + 1.5, y0 + 1.5, tw - 3, rh - 3)
        c.fillStyle = 'rgba(255,255,255,0.14)'
        c.fillRect(x + 3, y0 + 2, tw - 7, 1.4)
        c.fillStyle = 'rgba(0,0,0,0.32)'
        c.fillRect(x + 2, y0 + rh - 4.5, tw - 4, 1.8)
        for (let k = 0; k < 3; k++) {
          const sx = x + 4 + hash(x + k, row + 3 + k, 23) * (tw - 12)
          const sy = y0 + 4 + hash(x + k + 5, row + k, 29) * Math.max(2, rh - 10)
          c.fillStyle = k % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)'
          c.fillRect(sx, sy, 3 + (k % 3), 1.2)
        }
      }
    }
  } else if (kind === 'wood') {
    const rows = [0, 14, 32, 54, 82, 118, 168, 230]
    for (let row = 0; row < rows.length - 1; row++) {
      const y0 = 330 + rows[row]
      const rh = rows[row + 1] - rows[row]
      const pw = 128 + row * 12
      const off = (row * 37) % pw
      for (let x = -pw + off; x < 900; x += pw) {
        const base = hash(x, row, 17) > 0.5 ? p.floorA : p.floorC
        c.fillStyle = base
        c.fillRect(x, y0, pw - 2, rh - 2)
        const tg = c.createLinearGradient(0, y0, 0, y0 + rh)
        tg.addColorStop(0, 'rgba(255,225,180,0.10)')
        tg.addColorStop(0.3, 'rgba(0,0,0,0)')
        tg.addColorStop(1, 'rgba(0,0,0,0.28)')
        c.fillStyle = tg
        c.fillRect(x, y0, pw - 2, rh - 2)
        // plank seam + grain streak
        c.fillStyle = 'rgba(0,0,0,0.3)'
        c.fillRect(x, y0 + rh - 3, pw - 2, 2)
        c.fillStyle = 'rgba(255,225,180,0.10)'
        c.fillRect(x + 2, y0 + 1, pw - 7, 1.2)
        for (let k = 0; k < 2; k++) {
          const gy = y0 + 3 + hash(x + k, row + k, 31) * Math.max(2, rh - 8)
          c.strokeStyle = k ? 'rgba(0,0,0,0.18)' : 'rgba(255,225,180,0.08)'
          c.lineWidth = 1
          c.beginPath()
          c.moveTo(x + 3, gy)
          c.bezierCurveTo(x + pw * 0.33, gy + 2, x + pw * 0.66, gy - 2, x + pw - 5, gy)
          c.stroke()
        }
      }
    }
  } else {
    // glossy lab tiles with bevels and reflections
    const rows = [0, 26, 54, 86, 122, 166, 230]
    for (let row = 0; row < rows.length - 1; row++) {
      const y0 = 330 + rows[row]
      const rh = rows[row + 1] - rows[row]
      const tw = 92 + row * 12
      const off = (row * 61) % tw
      for (let x = -tw + off; x < 900; x += tw) {
        c.fillStyle = hash(x, row, 19) > 0.5 ? p.floorA : p.floorC
        c.fillRect(x + 1.5, y0 + 1.5, tw - 3, rh - 3)
        const tg = c.createLinearGradient(0, y0, 0, y0 + rh)
        tg.addColorStop(0, 'rgba(255,255,255,0.14)')
        tg.addColorStop(0.3, 'rgba(255,255,255,0.02)')
        tg.addColorStop(1, 'rgba(0,0,0,0.3)')
        c.fillStyle = tg
        c.fillRect(x + 1.5, y0 + 1.5, tw - 3, rh - 3)
        c.fillStyle = 'rgba(255,255,255,0.16)'
        c.fillRect(x + 3, y0 + 2, tw - 7, 1.4)
        c.fillStyle = 'rgba(0,0,0,0.32)'
        c.fillRect(x + 2, y0 + rh - 4.5, tw - 4, 1.6)
        // diagonal gloss on some tiles
        if (hash(x + 7, row + 3, 37) > 0.55) {
          c.fillStyle = 'rgba(220,200,255,0.06)'
          c.beginPath()
          c.moveTo(x + tw * 0.2, y0 + rh - 2)
          c.lineTo(x + tw * 0.55, y0 + 2)
          c.lineTo(x + tw * 0.75, y0 + 2)
          c.lineTo(x + tw * 0.4, y0 + rh - 2)
          c.closePath()
          c.fill()
        }
      }
    }
  }
  const g = c.createLinearGradient(0, 330, 0, 560)
  g.addColorStop(0, 'rgba(0,0,0,0.42)')
  g.addColorStop(0.22, 'rgba(0,0,0,0.04)')
  g.addColorStop(1, 'rgba(0,0,0,0.42)')
  c.fillStyle = g
  c.fillRect(0, 330, 900, 230)
  // broad polish sheen across the middle of the floor
  const sheen = c.createLinearGradient(0, 356, 0, 476)
  sheen.addColorStop(0, 'rgba(255,255,255,0)')
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.055)')
  sheen.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = sheen
  c.fillRect(0, 356, 900, 120)
  // fine dust speckle so the surface is not a flat fill
  for (let i = 0; i < 520; i++) {
    const dx = hash(i, 5, 151) * 900
    const dy = 334 + hash(i, 7, 157) * 224
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)'
    c.fillRect(dx, dy, 1.8, 1.4)
  }
}

function trimLine(c, p) {
  c.fillStyle = p.trim
  c.fillRect(0, 324, 900, 6)
  c.fillStyle = p.trimHi
  c.fillRect(0, 324, 900, 2)
  c.fillStyle = 'rgba(0,0,0,0.4)'
  c.fillRect(0, 330, 900, 6)
  c.fillStyle = 'rgba(0,0,0,0.18)'
  c.fillRect(0, 336, 900, 10)
}

function frameRect(c, x, y, w, h, p, lw = 6, fill = null) {
  // soft ambient shadow cast onto the wall, then a tight drop shadow
  castShadow(c, x, y, w, h, 18, 0.34)
  c.save()
  c.fillStyle = 'rgba(0,0,0,0.35)'
  c.fillRect(x + 4, y + 6, w, h)
  // recessed panel
  c.fillStyle = fill || p.dark
  c.fillRect(x, y, w, h)
  const inner = c.createLinearGradient(0, y, 0, y + h)
  inner.addColorStop(0, 'rgba(0,0,0,0.35)')
  inner.addColorStop(0.18, 'rgba(0,0,0,0)')
  inner.addColorStop(1, 'rgba(255,255,255,0.05)')
  c.fillStyle = inner
  c.fillRect(x, y, w, h)
  // beveled moulding: dark outer lip, lit top/left, shaded bottom/right
  c.strokeStyle = 'rgba(0,0,0,0.55)'
  c.lineWidth = lw + 3
  c.strokeRect(x, y, w, h)
  c.strokeStyle = p.trim
  c.lineWidth = lw
  c.strokeRect(x, y, w, h)
  c.strokeStyle = p.trimHi
  c.lineWidth = Math.max(1.2, lw * 0.22)
  c.beginPath()
  c.moveTo(x - lw / 2, y + h)
  c.lineTo(x - lw / 2, y)
  c.lineTo(x + w, y)
  c.stroke()
  c.strokeStyle = 'rgba(0,0,0,0.45)'
  c.lineWidth = Math.max(1.2, lw * 0.3)
  c.beginPath()
  c.moveTo(x + w + lw / 2, y)
  c.lineTo(x + w + lw / 2, y + h)
  c.lineTo(x, y + h)
  c.stroke()
  c.strokeStyle = p.trimHi
  c.lineWidth = 1.2
  c.strokeRect(x + lw / 2 + 3, y + lw / 2 + 3, w - lw - 6, h - lw - 6)
  c.restore()
}

function archDoor(c, x, y, w, h, p, glow) {
  c.save()
  const r = w / 2
  // soft halo shadow on the wall around the arch
  c.save()
  c.shadowColor = 'rgba(0,0,0,0.6)'
  c.shadowBlur = 26
  c.fillStyle = 'rgba(0,0,0,0.42)'
  c.beginPath()
  c.moveTo(x - 14, y + h + 8)
  c.lineTo(x - 14, y + r - 4)
  c.arc(x + r, y + r - 4, r + 14, Math.PI, 0)
  c.lineTo(x + w + 14, y + h + 8)
  c.closePath()
  c.fill()
  c.restore()
  // stone surround
  c.fillStyle = 'rgba(0,0,0,0.45)'
  c.beginPath()
  c.moveTo(x - 10, y + h + 4)
  c.lineTo(x - 10, y + r - 4)
  c.arc(x + r, y + r - 4, r + 10, Math.PI, 0)
  c.lineTo(x + w + 10, y + h + 4)
  c.closePath()
  c.fill()
  // opening
  c.fillStyle = p.dark
  c.beginPath()
  c.moveTo(x, y + h)
  c.lineTo(x, y + r)
  c.arc(x + r, y + r, r, Math.PI, 0)
  c.lineTo(x + w, y + h)
  c.closePath()
  c.fill()
  if (glow) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, glow + '66')
    g.addColorStop(0.5, glow + '22')
    g.addColorStop(1, glow + '08')
    c.fillStyle = g
    c.fill()
  }
  // inner arch shading
  c.save()
  c.clip()
  c.strokeStyle = 'rgba(0,0,0,0.55)'
  c.lineWidth = 12
  c.stroke()
  c.restore()
  // moulded arch trim
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 10
  c.stroke()
  c.strokeStyle = p.trim
  c.lineWidth = 6.5
  c.stroke()
  c.strokeStyle = p.trimHi
  c.lineWidth = 1.5
  c.stroke()
  // keystone
  c.fillStyle = p.trim
  c.fillRect(x + r - 9, y - 7, 18, 14)
  c.fillStyle = p.trimHi
  c.fillRect(x + r - 9, y - 7, 18, 2)
  c.fillStyle = 'rgba(0,0,0,0.3)'
  c.fillRect(x + r - 9, y + 5, 18, 2)
  c.restore()
}

function stairs(c, x, y, w, h, p, up = true) {
  c.save()
  const bg = c.createLinearGradient(0, y, 0, y + h)
  bg.addColorStop(0, '#03060a')
  bg.addColorStop(1, p.dark)
  c.fillStyle = bg
  c.fillRect(x, y, w, h)
  // back wall shadow inside the stairwell
  c.fillStyle = 'rgba(0,0,0,0.55)'
  c.fillRect(x + 6, y + 6, w - 12, h - 12)
  for (let i = 0; i < 7; i++) {
    const k = i / 7
    const sy = up ? y + h - 26 - i * 26 : y + h - 26 - (6 - i) * 26
    const inset = 10 + k * 14
    if (sy < y + 2) continue
    const stepG = c.createLinearGradient(0, sy, 0, sy + 12)
    stepG.addColorStop(0, `rgba(255,255,255,${0.16 - k * 0.1})`)
    stepG.addColorStop(1, `rgba(0,0,0,${0.3 + k * 0.2})`)
    c.fillStyle = stepG
    c.fillRect(x + inset, sy, w - inset * 2, 11)
    c.fillStyle = 'rgba(0,0,0,0.5)'
    c.fillRect(x + inset, sy + 11, w - inset * 2, 5)
    c.fillStyle = 'rgba(255,255,255,0.07)'
    c.fillRect(x + inset, sy, w - inset * 2, 1.4)
  }
  // side rails
  c.strokeStyle = 'rgba(0,0,0,0.55)'
  c.lineWidth = 10
  c.beginPath()
  c.moveTo(x + 12, y + h)
  c.lineTo(x + 30, y + 40)
  c.moveTo(x + w - 12, y + h)
  c.lineTo(x + w - 30, y + 40)
  c.stroke()
  c.strokeStyle = p.trim
  c.lineWidth = 5
  c.strokeRect(x, y, w, h)
  c.strokeStyle = p.trimHi
  c.lineWidth = 1.4
  c.strokeRect(x + 3, y + 3, w - 6, h - 6)
  c.restore()
}

function drawStarWindow(c, x, y, w, h, time) {
  c.save()
  // soft halo spilling on the wall around the window
  glowSpot(c, x + w / 2, y + h * 0.45, w * 1.15, h * 0.9, '120,150,255', 0.16)
  const sky = c.createLinearGradient(0, y, 0, y + h)
  sky.addColorStop(0, '#0a1233')
  sky.addColorStop(0.55, '#070d24')
  sky.addColorStop(1, '#040818')
  c.fillStyle = sky
  c.beginPath()
  c.moveTo(x, y + h)
  c.lineTo(x, y + w / 2)
  c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0)
  c.lineTo(x + w, y + h)
  c.closePath()
  c.fill()
  c.save()
  c.clip()
  // two faint nebulae
  glowSpot(c, x + w * 0.34, y + h * 0.34, w * 0.45, h * 0.3, '90,120,230', 0.22)
  glowSpot(c, x + w * 0.68, y + h * 0.62, w * 0.4, h * 0.28, '170,120,230', 0.14)
  for (let i = 0; i < 90; i++) {
    const sx = x + hash(i, 3, 7) * w
    const sy = y + hash(i, 9, 11) * h
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time / 700 + i * 1.6))
    const big = i % 11 === 0
    c.fillStyle = i % 3 === 0 ? `rgba(255,230,150,${tw})` : `rgba(200,218,255,${tw * 0.85})`
    if (big) {
      c.shadowColor = 'rgba(255,240,190,0.9)'
      c.shadowBlur = 6
    }
    c.fillRect(sx, sy, big ? 2.6 : 1.3, big ? 2.6 : 1.3)
    c.shadowBlur = 0
  }
  c.restore()
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 11
  c.stroke()
  c.strokeStyle = '#d9c07a'
  c.lineWidth = 7
  c.stroke()
  c.strokeStyle = '#fff1b8'
  c.lineWidth = 1.5
  c.stroke()
  c.beginPath()
  c.moveTo(x + w / 2, y)
  c.lineTo(x + w / 2, y + h)
  c.moveTo(x, y + h * 0.55)
  c.lineTo(x + w, y + h * 0.55)
  c.strokeStyle = '#b99b55'
  c.lineWidth = 3
  c.stroke()
  c.strokeStyle = 'rgba(0,0,0,0.35)'
  c.lineWidth = 1
  c.strokeRect(x + w / 2 - 2, y, 4, h)
  c.restore()
}

function drawRuneSymbol(c, cx, cy, sym, color, lit) {
  c.save()
  c.translate(cx, cy)
  c.strokeStyle = color
  c.fillStyle = color
  c.lineWidth = 3
  c.lineCap = 'round'
  if (lit) {
    c.shadowColor = color
    c.shadowBlur = 16
  }
  if (sym === 'sun') {
    c.beginPath()
    c.arc(0, 0, 8, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      c.beginPath()
      c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13)
      c.lineTo(Math.cos(a) * 20, Math.sin(a) * 20)
      c.stroke()
    }
  } else if (sym === 'moon') {
    c.beginPath()
    c.arc(0, 0, 15, 0.5, Math.PI * 2 - 0.5)
    c.arc(7, 0, 12, Math.PI * 2 - 0.9, 0.9, true)
    c.closePath()
    c.fill()
  } else if (sym === 'wave') {
    for (let k = -1; k <= 1; k++) {
      c.beginPath()
      c.moveTo(-20, k * 9)
      c.bezierCurveTo(-10, k * 9 - 10, 0, k * 9 + 10, 20, k * 9)
      c.stroke()
    }
  } else {
    c.beginPath()
    c.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(0, 0, 7, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

/**
 * Draw one Echo Wing room plus interactive glints / hover outline.
 * `hoverId` is the hotspot under the cursor.
 */
let aldenPortrait = null
function aldenPortraitCanvas() {
  if (!aldenPortrait) {
    aldenPortrait = document.createElement('canvas')
    drawPortrait(aldenPortrait, 'alden', '#c9a35a')
  }
  return aldenPortrait
}

export function drawEchoRoom(c, ew, hoverId, time) {
  const room = ew.room
  const p = ROOM_ART[room]
  const fl = ew.flags
  const tk = ew.taken

  c.clearRect(0, 0, 900, 560)
  c.fillStyle = p.dark
  c.fillRect(0, 0, 900, 560)

  const wallTex = cachedTex('echo-wall:' + room, 900, 330, g => bricks(g, 0, 0, 900, 330, p, room.length * 7))
  if (wallTex) c.drawImage(wallTex, 0, 0)
  else bricks(c, 0, 0, 900, 330, p, room.length * 7)
  // dark gradient at the top of the wall
  const topG = c.createLinearGradient(0, 0, 0, 330)
  topG.addColorStop(0, 'rgba(0,0,0,0.5)')
  topG.addColorStop(0.35, 'rgba(0,0,0,0.05)')
  topG.addColorStop(1, 'rgba(0,0,0,0.3)')
  c.fillStyle = topG
  c.fillRect(0, 0, 900, 330)

  // Room mood lighting (drawn over the brickwork, under the objects)
  const flick = 0.5 + 0.5 * Math.sin(time / 170)
  const flick2 = 0.5 + 0.5 * Math.sin(time / 97 + 1.7)
  if (room === 'hall') {
    glowSpot(c, 546, 170, 430, 330, '255,190,110', 0.15 + 0.03 * flick)
    glowSpot(c, 450, 450, 500, 240, '64,224,208', 0.06)
    glowSpot(c, 300, 90, 520, 360, '255,236,200', 0.05)
  } else if (room === 'study') {
    glowSpot(c, 385, 280, 380, 320, '255,140,70', 0.11 + 0.06 * flick)
    glowSpot(c, 676, 210, 320, 300, '255,200,110', 0.18 + 0.03 * flick2)
  } else if (room === 'cellar') {
    glowSpot(c, 460, 220, 440, 330, '110,205,170', 0.11 + 0.025 * flick2)
    glowSpot(c, 730, 240, 300, 320, '175,120,235', fl.labOpen ? 0.16 + 0.04 * flick : 0.10)
  } else if (room === 'lab') {
    glowSpot(c, 250, 250, 400, 340, '190,120,255', fl.machineOn ? 0.17 + 0.05 * flick : 0.10)
    glowSpot(c, 748, 220, 320, 330, '160,110,255', fl.machineOn ? 0.18 + 0.05 * flick2 : 0.10)
  }

  if (room === 'hall') {
    drawFloorTex(c, room, p, 'stone')
    // warm pool from the clock lamp + cool bounce from the teal accents
    glowSpot(c, 546, 442, 250, 90, '255,190,110', 0.10 + 0.03 * flick)
    glowSpot(c, 450, 446, 300, 70, '64,224,208', 0.05)
    // portrait with moulded frame
    frameRect(c, 88, 66, 112, 148, p, 8, '#1a2630')
    const pbg = c.createLinearGradient(100, 78, 100, 202)
    pbg.addColorStop(0, '#2c4858')
    pbg.addColorStop(1, '#162631')
    c.fillStyle = pbg
    c.fillRect(100, 78, 88, 124)
    // Dr. Alden pixel portrait (PARALLAX DEMO portrait art)
    c.imageSmoothingEnabled = false
    c.drawImage(aldenPortraitCanvas(), 104, 84, 80, 80)
    c.imageSmoothingEnabled = true
    glassSheen(c, 100, 78, 88, 124, 0.1)
    // brass nameplate
    const plg = c.createLinearGradient(0, 190, 0, 202)
    plg.addColorStop(0, '#f0d38d')
    plg.addColorStop(1, '#9a7a3c')
    c.fillStyle = plg
    c.fillRect(112, 188, 64, 14)
    c.fillStyle = '#1a1208'
    c.font = 'bold 9px monospace'
    c.textAlign = 'center'
    c.fillText('ALDEN', 144, 199)
    // doors + clock + stairs
    archDoor(c, 296, 108, 124, 224, p, fl.studyOpen ? '#ffd98a' : null)
    const dg = c.createLinearGradient(312, 150, 404, 332)
    dg.addColorStop(0, fl.studyOpen ? '#6b4529' : '#45301f')
    dg.addColorStop(1, fl.studyOpen ? '#3a2414' : '#281a10')
    c.fillStyle = dg
    c.fillRect(312, 152, 92, 180)
    woodGrain(c, 312, 152, 92, 180, 7, true, 0.2)
    // recessed wooden panels on the door
    c.strokeStyle = 'rgba(0,0,0,0.4)'
    c.lineWidth = 2
    c.strokeRect(322, 172, 72, 68)
    c.strokeRect(322, 250, 72, 68)
    c.strokeStyle = 'rgba(255,220,160,0.12)'
    c.lineWidth = 1
    c.strokeRect(325, 175, 66, 62)
    c.strokeRect(325, 253, 66, 62)
    c.fillStyle = p.trim
    c.beginPath()
    c.arc(388, 248, 5, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = p.trimHi
    c.beginPath()
    c.arc(387, 247, 2, 0, Math.PI * 2)
    c.fill()

    // grandfather clock
    const cg = c.createLinearGradient(500, 0, 592, 0)
    cg.addColorStop(0, '#4a3120')
    cg.addColorStop(0.45, '#33210f')
    cg.addColorStop(1, '#24160a')
    c.fillStyle = cg
    c.fillRect(500, 58, 92, 244)
    c.fillStyle = '#1d120a'
    c.fillRect(508, 66, 76, 228)
    c.fillStyle = '#3d2817'
    c.fillRect(498, 52, 96, 12)
    c.fillStyle = '#d9a45a'
    c.fillRect(498, 52, 96, 2)
    c.strokeStyle = p.trim
    c.lineWidth = 4
    c.strokeRect(500, 58, 92, 244)
    c.strokeStyle = p.trimHi
    c.lineWidth = 1.2
    c.strokeRect(504, 62, 84, 236)
    // pendulum glass window
    const pgWin = c.createLinearGradient(524, 146, 568, 268)
    pgWin.addColorStop(0, '#241509')
    pgWin.addColorStop(0.6, '#120b06')
    pgWin.addColorStop(1, '#1e120a')
    c.fillStyle = pgWin
    c.fillRect(524, 146, 44, 122)
    glassSheen(c, 524, 146, 44, 122, 0.09)
    c.strokeStyle = p.trim
    c.lineWidth = 2
    c.strokeRect(524, 146, 44, 122)
    c.fillStyle = p.trimHi
    c.fillRect(543, 172, 5, 64)
    const bob = c.createRadialGradient(542, 238, 2, 546, 242, 12)
    bob.addColorStop(0, '#fff1b8')
    bob.addColorStop(1, '#a37c33')
    c.fillStyle = bob
    c.beginPath()
    c.arc(545, 242, 11, 0, Math.PI * 2)
    c.fill()
    // glass sheen across the window
    c.strokeStyle = 'rgba(255,255,255,0.14)'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(530, 250)
    c.lineTo(542, 160)
    c.stroke()
    // clock face
    const face = c.createRadialGradient(540, 98, 4, 546, 104, 27)
    face.addColorStop(0, '#fffdf2')
    face.addColorStop(1, '#d8caa4')
    c.fillStyle = face
    c.beginPath()
    c.arc(546, 104, 27, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#8a6a2f'
    c.lineWidth = 3
    c.stroke()
    c.fillStyle = '#3a2a12'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      c.fillRect(546 + Math.cos(a) * 22 - 1, 104 + Math.sin(a) * 22 - 1, 2, 2)
    }
    c.strokeStyle = '#1c130b'
    c.lineWidth = 3
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(546, 104)
    c.lineTo(546 - 14, 104 - 8)
    c.moveTo(546, 104)
    c.lineTo(546 + 5, 104 - 19)
    c.stroke()
    c.lineCap = 'butt'
    c.fillStyle = '#c9a35a'
    c.beginPath()
    c.arc(546, 104, 3, 0, Math.PI * 2)
    c.fill()
    if (!tk.rug) glowSpot(c, 566, 470, 120, 48, '255,190,110', 0.14)

    stairs(c, 676, 100, 186, 232, p, false)
    // red rug: shadow, fringe, border, medallion
    c.fillStyle = 'rgba(0,0,0,0.35)'
    c.fillRect(326, 400, 260, 86)
    for (let i = 0; i < 26; i++) {
      c.fillStyle = 'rgba(201,163,90,0.55)'
      c.fillRect(320 + i * 10, 392, 4, 9)
      c.fillRect(320 + i * 10, 469, 4, 9)
    }
    const rugG = c.createLinearGradient(320, 392, 320, 478)
    rugG.addColorStop(0, '#7a2330')
    rugG.addColorStop(0.5, '#5e1b26')
    rugG.addColorStop(1, '#43121c')
    c.fillStyle = rugG
    c.fillRect(320, 392, 260, 86)
    c.fillStyle = 'rgba(124,42,54,0.9)'
    c.fillRect(334, 402, 232, 66)
    c.strokeStyle = '#c9a35a'
    c.lineWidth = 2
    c.strokeRect(334, 402, 232, 66)
    c.strokeStyle = 'rgba(201,163,90,0.35)'
    c.lineWidth = 1
    c.strokeRect(340, 408, 220, 54)
    // diamond medallion
    c.save()
    c.translate(450, 435)
    c.rotate(Math.PI / 4)
    c.strokeStyle = 'rgba(201,163,90,0.55)'
    c.lineWidth = 2
    c.strokeRect(-26, -26, 52, 52)
    c.fillStyle = 'rgba(201,163,90,0.18)'
    c.fillRect(-18, -18, 36, 36)
    c.restore()
    c.fillStyle = 'rgba(0,0,0,0.16)'
    for (let i = 0; i < 5; i++) {
      c.fillRect(352 + i * 40, 410, 2, 50)
    }
    // folded corner near the hidden key
    if (!tk.rug) {
      c.fillStyle = 'rgba(0,0,0,0.25)'
      c.beginPath()
      c.moveTo(580, 478)
      c.lineTo(540, 478)
      c.lineTo(580, 440)
      c.closePath()
      c.fill()
      c.fillStyle = '#8a2c3a'
      c.beginPath()
      c.moveTo(578, 476)
      c.lineTo(544, 476)
      c.lineTo(578, 444)
      c.closePath()
      c.fill()
    }
  } else if (room === 'study') {
    drawFloorTex(c, room, p, 'wood')
    // lamp light and firelight pooling on the planks
    glowSpot(c, 385, 438, 250, 90, '255,130,50', 0.13 + 0.05 * flick)
    glowSpot(c, 676, 416, 230, 80, '255,200,110', 0.15)
    // rug with border
    c.fillStyle = 'rgba(0,0,0,0.3)'
    c.fillRect(336, 406, 260, 100)
    const srug = c.createLinearGradient(330, 400, 330, 500)
    srug.addColorStop(0, '#632833')
    srug.addColorStop(1, '#3f1820')
    c.fillStyle = srug
    c.fillRect(330, 400, 260, 100)
    c.strokeStyle = '#a9823f'
    c.lineWidth = 2
    c.strokeRect(342, 410, 236, 80)
    c.strokeStyle = 'rgba(169,130,63,0.4)'
    c.lineWidth = 1
    c.strokeRect(350, 418, 220, 64)

    // bookshelf
    frameRect(c, 54, 74, 210, 258, p, 8, '#241710')
    for (let s = 0; s < 4; s++) {
      const sh = c.createLinearGradient(0, 74 + s * 51 + 30, 0, 74 + s * 51 + 49)
      sh.addColorStop(0, 'rgba(0,0,0,0.05)')
      sh.addColorStop(1, 'rgba(0,0,0,0.45)')
      c.fillStyle = sh
      c.fillRect(62, 74 + s * 51 + 14, 194, 35)
    }
    const bookColors = ['#8a3b3b', '#3b6a8a', '#6a8a3b', '#8a7a3b', '#6a3b8a', '#3b8a7a', '#9a5a3a', '#4a5a8a']
    for (let s = 0; s < 4; s++) {
      let bx = 66
      while (bx < 246) {
        const bw = 9 + Math.floor(hash(bx, s, 23) * 8)
        const bh = 30 + Math.floor(hash(bx, s + 9, 29) * 14)
        const col = bookColors[Math.floor(hash(bx, s, 31) * bookColors.length)]
        c.fillStyle = col
        c.fillRect(bx, 74 + s * 51 + 49 - bh, bw, bh)
        // gilded spine bands and cream page block
        const topY = 74 + s * 51 + 49 - bh
        c.fillStyle = 'rgba(255,230,170,0.26)'
        c.fillRect(bx + 1, topY + 5, bw - 2, 1.6)
        c.fillRect(bx + 1, topY + bh - 5, bw - 2, 1.6)
        c.fillStyle = 'rgba(244,234,206,0.5)'
        c.fillRect(bx + 1.5, topY - 1.2, bw - 3, 1.8)
        // spine highlight and shadow
        c.fillStyle = 'rgba(255,255,255,0.14)'
        c.fillRect(bx, 74 + s * 51 + 49 - bh, 1.6, bh)
        c.fillStyle = 'rgba(0,0,0,0.3)'
        c.fillRect(bx + bw - 2, 74 + s * 51 + 49 - bh, 2, bh)
        c.fillStyle = 'rgba(255,230,180,0.22)'
        c.fillRect(bx + 2, 74 + s * 51 + 49 - bh + 12, bw - 4, 2)
        bx += bw + 2
      }
    }
    c.strokeStyle = '#7a5533'
    c.lineWidth = 5
    for (let s = 1; s < 5; s++) {
      c.beginPath()
      c.moveTo(62, 74 + s * 51)
      c.lineTo(256, 74 + s * 51)
      c.stroke()
    }
    c.strokeStyle = 'rgba(255,220,160,0.2)'
    c.lineWidth = 1.2
    for (let s = 1; s < 5; s++) {
      c.beginPath()
      c.moveTo(62, 74 + s * 51 - 2)
      c.lineTo(256, 74 + s * 51 - 2)
      c.stroke()
    }
    // pulled book (clue), slightly tilted with a gap behind it
    c.fillStyle = '#120b07'
    c.fillRect(166, 82, 16, 37)
    c.save()
    c.translate(172, 104)
    c.rotate(-0.06)
    c.fillStyle = '#d98a3c'
    c.fillRect(-6, -22, 12, 46)
    c.fillStyle = 'rgba(255,235,190,0.35)'
    c.fillRect(-6, -22, 2, 46)
    c.fillStyle = 'rgba(0,0,0,0.3)'
    c.fillRect(-6, -18, 12, 2)
    c.fillRect(-6, 18, 12, 2)
    c.restore()

    // fireplace
    frameRect(c, 296, 140, 178, 192, p, 8, '#1c130d')
    glowSpot(c, 385, 300, 170, 130, '255,130,50', 0.14 + 0.08 * flick)
    const fire = c.createRadialGradient(385, 320, 8, 385, 280, 100)
    fire.addColorStop(0, '#1a0d08')
    fire.addColorStop(0.6, '#120906')
    fire.addColorStop(1, '#0a0504')
    c.fillStyle = fire
    c.beginPath()
    c.moveTo(318, 332)
    c.lineTo(318, 230)
    c.arc(385, 230, 67, Math.PI, 0)
    c.lineTo(452, 332)
    c.closePath()
    c.fill()
    // inner arch shadow
    c.save()
    c.clip()
    c.strokeStyle = 'rgba(0,0,0,0.7)'
    c.lineWidth = 18
    c.stroke()
    c.restore()
    const hearth = c.createLinearGradient(282, 318, 282, 338)
    hearth.addColorStop(0, '#5a3d28')
    hearth.addColorStop(1, '#2a1c11')
    c.fillStyle = hearth
    c.fillRect(282, 318, 206, 20)
    c.fillStyle = 'rgba(255,255,255,0.1)'
    c.fillRect(282, 318, 206, 2)
    // logs
    c.fillStyle = '#2e2118'
    c.fillRect(330, 306, 60, 12)
    c.fillRect(374, 300, 54, 10)
    c.fillStyle = 'rgba(255,140,60,0.25)'
    c.fillRect(334, 306, 52, 2)
    c.fillStyle = tk.brass_key ? '#2a2420' : '#9a8a70'
    for (let i = 0; i < 9; i++) {
      c.fillRect(322 + hash(i, 2, 5) * 120, 320 - hash(i, 4, 9) * 10, 14, 5)
    }
    if (!tk.brass_key) {
      c.fillStyle = '#ffd76a'
      c.shadowColor = '#ffd76a'
      c.shadowBlur = 10
      c.fillRect(384, 314, 12, 5)
      c.shadowBlur = 0
    }
    // embers drifting up from the logs
    for (let i = 0; i < 9; i++) {
      const ph = (time / 1500 + i / 9) % 1
      const ex = 362 + hash(i, 2, 61) * 54 + Math.sin(time / 260 + i * 2) * 6
      const ey = 312 - ph * 96
      c.fillStyle = `rgba(255,${140 + i * 9},60,${(1 - ph) * 0.75})`
      c.fillRect(ex, ey, 2, 2)
    }
    // mantel items
    c.fillStyle = '#8f5ac8'
    c.fillRect(318, 122, 22, 18)
    c.fillStyle = 'rgba(255,255,255,0.25)'
    c.fillRect(319, 123, 20, 3)
    c.fillStyle = '#c9a35a'
    c.fillRect(420, 126, 30, 14)

    // desk + drawer
    castShadow(c, 490, 226, 234, 110, 16, 0.36)
    const deskG = c.createLinearGradient(500, 236, 500, 336)
    deskG.addColorStop(0, '#5d3c24')
    deskG.addColorStop(1, '#33200f')
    c.fillStyle = deskG
    c.fillRect(500, 236, 214, 100)
    woodGrain(c, 500, 236, 214, 100, 9, false, 0.22)
    const topG2 = c.createLinearGradient(490, 226, 490, 244)
    topG2.addColorStop(0, '#7a5232')
    topG2.addColorStop(1, '#4a2f1c')
    c.fillStyle = topG2
    c.fillRect(490, 226, 234, 18)
    woodGrain(c, 490, 226, 234, 16, 15, false, 0.18)
    c.fillStyle = 'rgba(255,225,170,0.2)'
    c.fillRect(490, 226, 234, 2)
    c.strokeStyle = '#2a1a0e'
    c.lineWidth = 3
    c.strokeRect(516, 240, 178, 92)
    c.fillStyle = '#6b4729'
    c.fillRect(548, 262, 114, 52)
    c.fillStyle = 'rgba(0,0,0,0.25)'
    c.fillRect(548, 306, 114, 8)
    c.strokeStyle = '#2a1a0e'
    c.lineWidth = 2
    c.strokeRect(548, 262, 114, 52)
    // 3-digit lock wheels
    for (let i = 0; i < 3; i++) {
      const wheel = c.createLinearGradient(0, 280, 0, 300)
      wheel.addColorStop(0, fl.drawerOpen ? '#9af2be' : '#f0d38d')
      wheel.addColorStop(1, fl.drawerOpen ? '#3aa862' : '#9a7a3c')
      c.fillStyle = wheel
      c.fillRect(568 + i * 26, 280, 18, 20)
      c.fillStyle = 'rgba(0,0,0,0.3)'
      c.fillRect(568 + i * 26, 297, 18, 3)
      c.fillStyle = '#1a120c'
      c.font = 'bold 12px monospace'
      c.textAlign = 'center'
      c.fillText(fl.drawerOpen ? '0' : '?', 577 + i * 26, 295)
    }
    // desk lamp with warm sheen
    c.fillStyle = '#8a6a2f'
    c.fillRect(672, 196, 6, 32)
    const shade = c.createLinearGradient(656, 176, 696, 200)
    shade.addColorStop(0, '#f0cd86')
    shade.addColorStop(1, '#9a7430')
    c.fillStyle = shade
    c.beginPath()
    c.moveTo(656, 200)
    c.lineTo(696, 200)
    c.lineTo(688, 176)
    c.lineTo(664, 176)
    c.closePath()
    c.fill()
    c.fillStyle = 'rgba(255,248,220,0.55)'
    c.beginPath()
    c.ellipse(676, 201, 14, 3, 0, 0, Math.PI * 2)
    c.fill()
    glowSpot(c, 676, 226, 190, 200, '255,190,90', 0.24)

    // lantern hook
    c.fillStyle = '#2f2012'
    c.fillRect(736, 118, 4, 4)
    c.fillStyle = p.trim
    c.fillRect(736, 110, 14, 6)
    c.fillRect(741, 110, 4, 22)
    if (!tk.lantern) {
      c.fillStyle = '#3a4650'
      c.fillRect(730, 132, 26, 8)
      const glass = c.createLinearGradient(732, 140, 754, 174)
      glass.addColorStop(0, '#a9c4d6')
      glass.addColorStop(0.5, '#5f7a8c')
      glass.addColorStop(1, '#3a4d59')
      c.fillStyle = glass
      c.fillRect(732, 140, 22, 34)
      c.fillStyle = 'rgba(255,233,168,0.55)'
      c.beginPath()
      c.ellipse(743, 158, 6, 11, 0, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = '#2e3840'
      c.lineWidth = 2
      c.strokeRect(732, 140, 22, 34)
      c.fillStyle = '#3a4650'
      c.fillRect(730, 174, 26, 8)
    }

    // door to hall
    archDoor(c, 800, 128, 92, 204, p, '#ffd98a')
    const dh = c.createLinearGradient(812, 164, 812, 332)
    dh.addColorStop(0, '#6b4529')
    dh.addColorStop(1, '#38221a')
    c.fillStyle = dh
    c.fillRect(812, 166, 68, 166)
    woodGrain(c, 812, 166, 68, 166, 11, true, 0.2)
    c.strokeStyle = 'rgba(0,0,0,0.35)'
    c.lineWidth = 2
    c.strokeRect(822, 184, 48, 56)
    c.strokeRect(822, 250, 48, 66)
    c.strokeStyle = p.trim
    c.lineWidth = 2
    c.strokeRect(812, 164, 68, 168)
    c.fillStyle = p.trim
    c.beginPath()
    c.arc(870, 252, 5, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = p.trimHi
    c.beginPath()
    c.arc(869, 251, 2, 0, Math.PI * 2)
    c.fill()
  } else if (room === 'cellar') {
    drawFloorTex(c, room, p, 'stone')
    // rune glow and lab doorway light reflected on the wet flagstones
    glowSpot(c, 460, 440, 300, 90, '110,205,170', 0.07 + 0.02 * flick2)
    glowSpot(c, 726, 440, 270, 90, '175,120,235', fl.labOpen ? 0.11 + 0.04 * flick : 0.05)
    // damp moss patches and small puddles
    for (let i = 0; i < 12; i++) {
      c.fillStyle = `rgba(84,150,104,${0.1 + hash(i, 1, 3) * 0.15})`
      c.beginPath()
      c.ellipse(hash(i, 2, 5) * 900, 330 + hash(i, 4, 7) * 30, 30 + hash(i, 6, 9) * 40, 8, 0, 0, Math.PI * 2)
      c.fill()
    }
    for (const [px, py, pw] of [[250, 520, 70], [600, 505, 50], [830, 455, 40]]) {
      c.fillStyle = 'rgba(120,200,190,0.12)'
      c.beginPath()
      c.ellipse(px, py, pw, pw * 0.22, 0, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = 'rgba(170,240,230,0.2)'
      c.lineWidth = 1
      c.beginPath()
      c.ellipse(px - pw * 0.15, py - 1, pw * 0.5, pw * 0.1, 0, 0, Math.PI * 2)
      c.stroke()
    }
    // slow drips rippling one of the puddles
    for (let i = 0; i < 3; i++) {
      const ph = (time / 2600 + i / 3) % 1
      c.strokeStyle = `rgba(170,240,230,${(1 - ph) * 0.28})`
      c.lineWidth = 1
      c.beginPath()
      c.ellipse(250, 520, 14 + ph * 62, (14 + ph * 62) * 0.22, 0, 0, Math.PI * 2)
      c.stroke()
    }
    // barrel with staves and hoops
    const barG = c.createLinearGradient(770, 0, 854, 0)
    barG.addColorStop(0, '#241a10')
    barG.addColorStop(0.35, '#4a3724')
    barG.addColorStop(0.7, '#33251a')
    barG.addColorStop(1, '#1c140c')
    castShadow(c, 754, 356, 116, 112, 16, 0.36)
    c.fillStyle = barG
    c.fillRect(770, 356, 84, 110)
    woodGrain(c, 770, 356, 84, 110, 13, true, 0.22)
    c.strokeStyle = 'rgba(0,0,0,0.4)'
    c.lineWidth = 1.5
    for (let i = 1; i < 5; i++) {
      c.beginPath()
      c.moveTo(770 + i * 17, 358)
      c.lineTo(770 + i * 17, 466)
      c.stroke()
    }
    const hoop = c.createLinearGradient(0, 380, 0, 392)
    hoop.addColorStop(0, '#6a6f75')
    hoop.addColorStop(1, '#2e3237')
    c.fillStyle = hoop
    c.fillRect(754, 380, 116, 12)
    c.fillRect(754, 430, 116, 12)
    c.fillStyle = 'rgba(255,255,255,0.18)'
    c.fillRect(754, 380, 116, 2)
    c.fillRect(754, 430, 116, 2)
    c.fillStyle = '#4a3826'
    c.beginPath()
    c.ellipse(812, 356, 42, 12, 0, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = 'rgba(0,0,0,0.45)'
    c.lineWidth = 2
    c.stroke()

    // stairs up
    stairs(c, 28, 122, 116, 210, p, true)
    // rune tablets on carved stone plates
    const runes = [
      ['sun', 330],
      ['moon', 400],
      ['wave', 470],
      ['eye', 540]
    ]
    for (const [sym, x] of runes) {
      glowSpot(c, x + 31, 154, 74, 84, '255,225,120', fl.labOpen ? 0.19 + 0.08 * flick : 0.05)
      frameRect(c, x, 112, 62, 84, p, 6, '#1a2726')
      const plate = c.createRadialGradient(x + 31, 154, 3, x + 31, 154, 40)
      plate.addColorStop(0, fl.labOpen ? 'rgba(255,230,109,0.22)' : 'rgba(120,170,150,0.10)')
      plate.addColorStop(1, 'rgba(0,0,0,0.25)')
      c.fillStyle = plate
      c.fillRect(x + 8, 120, 46, 68)
      const lit = fl.labOpen
      drawRuneSymbol(c, x + 31, 154, sym, lit ? '#ffe66d' : '#7fa694', lit)
    }
    // door to lab
    archDoor(c, 656, 116, 140, 216, p, fl.labOpen ? '#d78aff' : null)
    const labDoorG = c.createLinearGradient(672, 158, 672, 332)
    labDoorG.addColorStop(0, fl.labOpen ? '#3a2a5e' : '#4a4a4a')
    labDoorG.addColorStop(1, fl.labOpen ? '#1e1633' : '#2c2c2c')
    c.fillStyle = labDoorG
    c.fillRect(672, 158, 108, 174)
    // carved lines on the stone door
    c.strokeStyle = 'rgba(0,0,0,0.35)'
    c.lineWidth = 2
    c.strokeRect(688, 176, 76, 64)
    c.strokeRect(688, 250, 76, 64)
    c.strokeStyle = fl.labOpen ? '#d78aff' : p.trim
    c.lineWidth = 3
    c.strokeRect(672, 158, 108, 174)
    if (fl.labOpen) glowSpot(c, 726, 245, 130, 170, '215,138,255', 0.26)
    c.fillStyle = fl.labOpen ? '#d78aff' : '#8a8a8a'
    c.fillRect(690, 130, 72, 10)
    c.fillStyle = 'rgba(0,0,0,0.3)'
    c.fillRect(690, 137, 72, 3)

    // chest
    const cx = 84
    const cy = 372
    if (fl.chestOpen) glowSpot(c, cx + 80, cy + 40, 130, 80, '84,227,142', 0.18)
    const chestG = c.createLinearGradient(0, cy + 20, 0, cy + 116)
    chestG.addColorStop(0, '#6b4729')
    chestG.addColorStop(0.4, '#4a2f1c')
    chestG.addColorStop(1, '#2e1d10')
    castShadow(c, cx - 6, cy + 20, 172, 100, 16, 0.36)
    c.fillStyle = chestG
    c.fillRect(cx, cy + 28, 160, 88)
    woodGrain(c, cx, cy + 28, 160, 88, 17, false, 0.2)
    const lidG = c.createLinearGradient(0, cy + 20, 0, cy + 44)
    lidG.addColorStop(0, '#7a5232')
    lidG.addColorStop(1, '#4a2f1c')
    c.fillStyle = lidG
    c.fillRect(cx - 6, cy + 20, 172, 24)
    c.fillStyle = 'rgba(255,220,160,0.2)'
    c.fillRect(cx - 6, cy + 20, 172, 2)
    // iron bands with rivets
    const iron = c.createLinearGradient(0, cy + 22, 0, cy + 116)
    iron.addColorStop(0, '#5a6068')
    iron.addColorStop(1, '#22262b')
    c.fillStyle = iron
    c.fillRect(cx + 16, cy + 22, 14, 98)
    c.fillRect(cx + 130, cy + 22, 14, 98)
    c.fillRect(cx - 6, cy + 44, 172, 8)
    c.fillStyle = '#c9a35a'
    for (const ry of [cy + 32, cy + 76, cy + 106]) {
      c.beginPath()
      c.arc(cx + 23, ry, 2, 0, Math.PI * 2)
      c.arc(cx + 137, ry, 2, 0, Math.PI * 2)
      c.fill()
    }
    c.strokeStyle = '#8a6a2f'
    c.lineWidth = 3
    c.strokeRect(cx, cy + 20, 160, 96)
    if (fl.chestOpen) {
      c.fillStyle = '#2a1c10'
      c.fillRect(cx + 6, cy + 32, 148, 46)
      c.fillStyle = '#6b4729'
      c.beginPath()
      c.moveTo(cx - 6, cy + 20)
      c.lineTo(cx + 8, cy - 34)
      c.lineTo(cx + 152, cy - 34)
      c.lineTo(cx + 166, cy + 20)
      c.closePath()
      c.fill()
      c.strokeStyle = '#8a6a2f'
      c.stroke()
      c.fillStyle = '#54e38e'
      c.fillRect(cx + 70, cy + 44, 20, 16)
    } else {
      c.fillStyle = '#e0a43c'
      c.fillRect(cx + 68, cy + 30, 24, 26)
      c.fillStyle = '#1a110a'
      c.fillRect(cx + 77, cy + 38, 6, 10)
    }
  } else if (room === 'lab') {
    drawFloorTex(c, room, p, 'tile')
    // violet glow from the machine and the glass column on the polished tiles
    glowSpot(c, 248, 440, 260, 90, '190,120,255', fl.machineOn ? 0.12 + 0.04 * flick : 0.06)
    glowSpot(c, 748, 436, 270, 90, '160,110,255', fl.machineOn ? 0.14 + 0.04 * flick2 : 0.06)
    // wall pipes
    c.strokeStyle = '#5a4a85'
    c.lineWidth = 8
    c.beginPath()
    c.moveTo(0, 88)
    c.lineTo(150, 88)
    c.lineTo(150, 120)
    c.moveTo(500, 72)
    c.lineTo(900, 72)
    c.stroke()
    c.strokeStyle = 'rgba(255,255,255,0.15)'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, 85)
    c.lineTo(150, 85)
    c.moveTo(500, 69)
    c.lineTo(900, 69)
    c.stroke()

    stairs(c, 28, 136, 106, 196, p, true)
    // machine with bolted housing and glowing core
    glowSpot(c, 248, 236, 190, 180, fl.machineOn ? '215,138,255' : '120,100,190', fl.machineOn ? 0.3 : 0.12)
    const machG = c.createLinearGradient(160, 160, 336, 332)
    machG.addColorStop(0, '#3a2e63')
    machG.addColorStop(0.5, '#2a2148')
    machG.addColorStop(1, '#1a1430')
    castShadow(c, 148, 146, 200, 186, 18, 0.4)
    c.fillStyle = machG
    c.fillRect(160, 160, 176, 172)
    // brushed metal sheen across the housing
    const mSheen = c.createLinearGradient(160, 160, 336, 332)
    mSheen.addColorStop(0, 'rgba(255,255,255,0.14)')
    mSheen.addColorStop(0.35, 'rgba(255,255,255,0.02)')
    mSheen.addColorStop(0.65, 'rgba(255,255,255,0.06)')
    mSheen.addColorStop(1, 'rgba(0,0,0,0.18)')
    c.fillStyle = mSheen
    c.fillRect(160, 160, 176, 172)
    // panel seams
    c.strokeStyle = 'rgba(0,0,0,0.28)'
    c.lineWidth = 1.5
    c.strokeRect(172, 198, 152, 120)
    c.strokeStyle = 'rgba(255,255,255,0.08)'
    c.lineWidth = 1
    c.strokeRect(173, 199, 150, 118)
    const machTop = c.createLinearGradient(0, 146, 0, 172)
    machTop.addColorStop(0, '#5a4a8c')
    machTop.addColorStop(1, '#33285a')
    c.fillStyle = machTop
    c.fillRect(148, 146, 200, 26)
    c.fillStyle = 'rgba(255,255,255,0.16)'
    c.fillRect(148, 146, 200, 2)
    c.strokeStyle = p.trim
    c.lineWidth = 4
    c.strokeRect(160, 160, 176, 172)
    // rivets on the corners
    c.fillStyle = '#c9a35a'
    for (const [rx, ry] of [[172, 172], [324, 172], [172, 318], [324, 318]]) {
      c.beginPath()
      c.arc(rx, ry, 3, 0, Math.PI * 2)
      c.fill()
    }
    // rings with glow
    c.save()
    c.translate(248, 236)
    const spin = fl.machineOn ? time / 700 : 0
    glowSpot(c, 0, 0, 88, 88, fl.machineOn ? '255,230,109' : '150,130,210', fl.machineOn ? 0.3 : 0.08)
    for (let r = 0; r < 3; r++) {
      c.strokeStyle = fl.machineOn ? '#e5b4ff' : '#6a5a94'
      c.lineWidth = 4
      c.lineCap = 'round'
      if (fl.machineOn) {
        c.shadowColor = '#d78aff'
        c.shadowBlur = 10
      }
      c.beginPath()
      c.arc(0, 0, 62 - r * 14, spin + r, spin + r + Math.PI * 1.4)
      c.stroke()
      c.shadowBlur = 0
    }
    c.lineCap = 'butt'
    const coreG = c.createRadialGradient(0, 0, 2, 0, 0, 19)
    coreG.addColorStop(0, fl.machineOn ? '#fff6c8' : '#2a2048')
    coreG.addColorStop(1, fl.machineOn ? '#ffe66d' : '#120d24')
    c.fillStyle = coreG
    c.beginPath()
    c.arc(0, 0, 18, 0, Math.PI * 2)
    c.fill()
    if (fl.machineOn) {
      c.shadowColor = '#ffe66d'
      c.shadowBlur = 18
      c.beginPath()
      c.arc(0, 0, 10, 0, Math.PI * 2)
      c.fill()
      c.shadowBlur = 0
    }
    c.restore()
    // dials with glass
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#141024'
      c.fillRect(181 + i * 34, 177, 20, 10)
      c.fillStyle = fl.machineOn ? '#54e38e' : '#7a4a5a'
      c.fillRect(182 + i * 34, 178, 18, 8)
      c.fillStyle = 'rgba(255,255,255,0.3)'
      c.fillRect(182 + i * 34, 178, 18, 2)
    }

    // shelf with jars
    c.fillStyle = 'rgba(0,0,0,0.35)'
    c.fillRect(362, 188, 144, 6)
    c.fillStyle = '#3a2d18'
    c.fillRect(360, 182, 144, 8)
    c.fillStyle = 'rgba(255,220,150,0.2)'
    c.fillRect(360, 182, 144, 1.5)
    for (let i = 0; i < 5; i++) {
      const jx = 368 + i * 26
      c.fillStyle = 'rgba(160,220,255,0.22)'
      c.fillRect(jx + 4, 152, 14, 30)
      c.fillStyle = 'rgba(255,255,255,0.22)'
      c.fillRect(jx + 6, 155, 2.5, 23)
      c.strokeStyle = '#9fb7c9'
      c.lineWidth = 1.5
      c.strokeRect(jx + 4, 152, 14, 30)
      const liq = c.createLinearGradient(0, 168, 0, 181)
      liq.addColorStop(0, ['#e5b4ff', '#a9ecff', '#ffc0a0', '#8af0b6', '#ffe9a0'][i])
      liq.addColorStop(1, 'rgba(20,10,40,0.5)')
      c.fillStyle = liq
      c.fillRect(jx + 6, 170, 10, 10)
    }
    if (!tk.shard07) {
      c.save()
      c.translate(486, 148)
      c.rotate(-0.25)
      c.fillStyle = 'rgba(200,240,255,0.75)'
      c.beginPath()
      c.moveTo(-4, -14)
      c.lineTo(12, -8)
      c.lineTo(6, 14)
      c.lineTo(-10, 6)
      c.closePath()
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 1
      c.stroke()
      c.restore()
    }

    // desk + tape recorder
    c.fillStyle = '#2a2148'
    c.fillRect(506, 250, 166, 86)
    c.fillStyle = '#3a2e63'
    c.fillRect(496, 236, 186, 18)
    c.strokeStyle = p.trim
    c.lineWidth = 3
    c.strokeRect(506, 250, 166, 86)
    if (!tk.echo_tape) {
      c.fillStyle = '#1a1428'
      c.fillRect(540, 208, 84, 30)
      c.strokeStyle = '#8a7ab5'
      c.lineWidth = 2
      c.strokeRect(540, 208, 84, 30)
      c.fillStyle = '#40e0d0'
      c.beginPath()
      c.arc(560, 223, 8, 0, Math.PI * 2)
      c.arc(604, 223, 8, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#0c0818'
      c.beginPath()
      c.arc(560, 223, 3, 0, Math.PI * 2)
      c.arc(604, 223, 3, 0, Math.PI * 2)
      c.fill()
    }

    // glass column
    glowSpot(c, 748, 225, 170, 190, fl.machineOn ? '200,130,255' : '110,110,150', fl.machineOn ? 0.24 : 0.08)
    const baseG = c.createLinearGradient(0, 296, 0, 340)
    baseG.addColorStop(0, '#3a2e63')
    baseG.addColorStop(1, '#1a1430')
    c.fillStyle = baseG
    c.fillRect(684, 296, 128, 44)
    c.strokeStyle = p.trim
    c.lineWidth = 3
    c.strokeRect(684, 296, 128, 44)
    const tg = c.createLinearGradient(690, 0, 806, 0)
    tg.addColorStop(0, 'rgba(215,138,255,0.12)')
    tg.addColorStop(0.35, 'rgba(235,190,255,0.42)')
    tg.addColorStop(0.55, 'rgba(215,138,255,0.26)')
    tg.addColorStop(1, 'rgba(150,90,200,0.14)')
    c.fillStyle = fl.machineOn ? tg : 'rgba(120,120,150,0.14)'
    c.fillRect(690, 150, 116, 150)
    glassSheen(c, 690, 150, 116, 150, 0.1)
    if (fl.machineOn) {
      // scanning light band sliding down the glass column
      c.save()
      c.beginPath()
      c.rect(690, 150, 116, 150)
      c.clip()
      const sy = 130 + ((time / 6) % 170)
      const scanG = c.createLinearGradient(0, sy, 0, sy + 26)
      scanG.addColorStop(0, 'rgba(255,235,255,0)')
      scanG.addColorStop(0.5, 'rgba(255,235,255,0.22)')
      scanG.addColorStop(1, 'rgba(255,235,255,0)')
      c.fillStyle = scanG
      c.fillRect(690, sy, 116, 26)
      c.restore()
    }
    if (fl.machineOn) {
      for (let i = 0; i < 7; i++) {
        const by = 280 - ((time / 16 + i * 37) % 120)
        const bx = 706 + hash(i, 2, 3) * 84
        c.fillStyle = `rgba(255,240,255,${0.18 + 0.2 * Math.sin(time / 200 + i)})`
        c.beginPath()
        c.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2)
        c.fill()
      }
    }
    c.fillStyle = 'rgba(255,255,255,0.18)'
    c.fillRect(696, 154, 6, 142)
    c.strokeStyle = fl.machineOn ? '#d78aff' : '#6a6a8a'
    c.lineWidth = 3
    c.strokeRect(690, 150, 116, 150)
    const colTop = c.createLinearGradient(0, 138, 0, 152)
    colTop.addColorStop(0, '#4a3a7a')
    colTop.addColorStop(1, '#2a2148')
    c.fillStyle = colTop
    c.fillRect(676, 138, 144, 14)
    c.fillStyle = 'rgba(255,255,255,0.15)'
    c.fillRect(676, 138, 144, 1.5)
    if (!tk.memory_shard && fl.machineOn) {
      const pulse = 1 + Math.sin(time / 240) * 0.15
      c.save()
      c.translate(748, 226)
      c.rotate(Math.PI / 4)
      c.scale(pulse, pulse)
      c.fillStyle = '#ffe66d'
      c.shadowColor = '#ffe66d'
      c.shadowBlur = 22
      c.fillRect(-13, -13, 26, 26)
      c.fillStyle = '#ffffff'
      c.fillRect(-6, -6, 12, 12)
      c.restore()
    }

    // door to tower
    archDoor(c, 814, 124, 80, 208, p, fl.machineOn ? '#ffe66d' : null)
    c.fillStyle = fl.machineOn ? '#4a3d1e' : '#2a2638'
    c.fillRect(824, 156, 60, 176)
    c.strokeStyle = fl.machineOn ? '#ffe66d' : p.trim
    c.lineWidth = 3
    c.strokeRect(824, 156, 60, 176)
    // energy bar across the door when locked
    if (!fl.machineOn) {
      c.fillStyle = 'rgba(224,91,101,0.75)'
      c.fillRect(812, 236, 84, 10)
      c.fillStyle = 'rgba(255,200,200,0.5)'
      c.fillRect(812, 236, 84, 2)
    }
  } else if (room === 'tower') {
    // night-sky wall with gradient, nebula veil and star layers
    const skyG = c.createLinearGradient(0, 0, 0, 330)
    skyG.addColorStop(0, '#050a1c')
    skyG.addColorStop(0.55, '#0b1533')
    skyG.addColorStop(1, '#121a3a')
    c.fillStyle = skyG
    c.fillRect(0, 0, 900, 330)
    glowSpot(c, 180, 150, 420, 260, '90,120,230', 0.16)
    glowSpot(c, 700, 100, 380, 240, '180,110,230', 0.13)
    // faint milky band
    c.save()
    c.translate(450, 150)
    c.rotate(-0.28)
    const band = c.createLinearGradient(0, -70, 0, 70)
    band.addColorStop(0, 'rgba(160,190,255,0)')
    band.addColorStop(0.5, 'rgba(160,190,255,0.10)')
    band.addColorStop(1, 'rgba(160,190,255,0)')
    c.fillStyle = band
    c.fillRect(-520, -70, 1040, 140)
    c.restore()
    for (let i = 0; i < 160; i++) {
      const sx = hash(i, 1, 41) * 900
      const sy = hash(i, 2, 43) * 330
      const tw = 0.25 + 0.75 * Math.abs(Math.sin(time / 800 + i * 1.7))
      const big = i % 9 === 0
      c.fillStyle = i % 4 === 0 ? `rgba(255,230,150,${tw})` : `rgba(190,210,255,${tw * 0.85})`
      if (big) {
        c.shadowColor = 'rgba(255,240,190,0.9)'
        c.shadowBlur = 7
      }
      c.fillRect(sx, sy, big ? 2.6 : 1.3, big ? 2.6 : 1.3)
      c.shadowBlur = 0
    }
    // two offset "layers" of constellations
    for (let layer = 0; layer < 2; layer++) {
      c.strokeStyle = layer === 0 ? 'rgba(64,224,208,0.22)' : 'rgba(215,138,255,0.22)'
      c.lineWidth = 1
      for (let i = 0; i < 7; i++) {
        const ax = hash(i, layer + 1, 47) * 900
        const ay = hash(i, layer + 2, 49) * 300 + layer * 8
        const bx = hash(i + 3, layer + 1, 53) * 900
        const by = hash(i + 3, layer + 2, 59) * 300 + layer * 8
        c.beginPath()
        c.moveTo(ax, ay)
        c.lineTo(bx, by)
        c.stroke()
      }
    }
    drawFloorTex(c, room, p, 'stone')
    glowSpot(c, 344, 442, 240, 84, '180,200,255', 0.09)
    c.fillStyle = 'rgba(5,8,19,0.45)'
    c.fillRect(0, 0, 900, 330)
    // re-draw the window above the overlay
    drawStarWindow(c, 250, 24, 150, 200, time)
    // faint moonlight shaft from the window to the floor
    c.save()
    const shaft = c.createLinearGradient(325, 224, 450, 430)
    shaft.addColorStop(0, 'rgba(150,180,255,0.16)')
    shaft.addColorStop(1, 'rgba(150,180,255,0)')
    c.fillStyle = shaft
    c.beginPath()
    c.moveTo(272, 220)
    c.lineTo(378, 220)
    c.lineTo(520, 430)
    c.lineTo(330, 430)
    c.closePath()
    c.fill()
    c.restore()

    // telescope with brass gradients
    c.save()
    c.translate(164, 236)
    c.rotate(-0.42)
    const tube = c.createLinearGradient(0, -14, 0, 14)
    tube.addColorStop(0, '#c9a35a')
    tube.addColorStop(0.45, '#8a6a2f')
    tube.addColorStop(1, '#4a3516')
    c.fillStyle = tube
    c.fillRect(-96, -14, 190, 28)
    const front = c.createLinearGradient(0, -19, 0, 19)
    front.addColorStop(0, '#f0d38d')
    front.addColorStop(1, '#8a6a2f')
    c.fillStyle = front
    c.fillRect(80, -19, 26, 38)
    c.fillRect(-96, -18, 16, 36)
    c.fillStyle = 'rgba(64,224,208,0.65)'
    c.shadowColor = '#40e0d0'
    c.shadowBlur = 10
    c.fillRect(100, -15, 8, 30)
    c.shadowBlur = 0
    c.fillStyle = 'rgba(255,255,255,0.22)'
    c.fillRect(-90, -11, 170, 3)
    c.strokeStyle = '#2a1e0e'
    c.lineWidth = 2
    c.strokeRect(-96, -14, 190, 28)
    c.restore()
    c.strokeStyle = 'rgba(0,0,0,0.5)'
    c.lineWidth = 10
    c.beginPath()
    c.moveTo(164, 250)
    c.lineTo(126, 386)
    c.moveTo(164, 250)
    c.lineTo(204, 386)
    c.moveTo(164, 250)
    c.lineTo(164, 394)
    c.stroke()
    c.strokeStyle = '#7a6438'
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(164, 250)
    c.lineTo(126, 386)
    c.moveTo(164, 250)
    c.lineTo(204, 386)
    c.moveTo(164, 250)
    c.lineTo(164, 394)
    c.stroke()
    c.fillStyle = '#c9a35a'
    c.beginPath()
    c.arc(164, 248, 10, 0, Math.PI * 2)
    c.fill()

    // pedestal
    const pedG = c.createLinearGradient(296, 0, 392, 0)
    pedG.addColorStop(0, '#3a4870')
    pedG.addColorStop(0.45, '#2c3759')
    pedG.addColorStop(1, '#1d2541')
    c.fillStyle = pedG
    c.fillRect(296, 372, 96, 100)
    const capG = c.createLinearGradient(0, 356, 0, 378)
    capG.addColorStop(0, '#5a6c9c')
    capG.addColorStop(1, '#33405f')
    c.fillStyle = capG
    c.fillRect(286, 356, 116, 22)
    c.fillStyle = '#4a5a86'
    c.fillRect(282, 458, 124, 16)
    c.strokeStyle = 'rgba(0,0,0,0.35)'
    c.lineWidth = 2
    c.strokeRect(310, 390, 68, 56)
    c.strokeStyle = '#d9c07a'
    c.lineWidth = 2
    c.strokeRect(296, 372, 96, 100)
    if (!tk.observer_eye) glowSpot(c, 344, 322, 90, 80, '220,235,255', 0.24)
    if (!tk.observer_eye) {
      const float = Math.sin(time / 500) * 5
      c.save()
      c.translate(344, 322 + float)
      c.strokeStyle = '#ffffff'
      c.lineWidth = 2
      c.shadowColor = '#ffffff'
      c.shadowBlur = 16
      c.beginPath()
      c.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2)
      c.stroke()
      c.beginPath()
      c.arc(0, 0, 6, 0, Math.PI * 2)
      c.fillStyle = '#ffffff'
      c.fill()
      c.restore()
    }

    // memory altar
    glowSpot(c, 526, 330, 210, 150, '255,225,150', 0.16)
    const altG = c.createLinearGradient(438, 0, 614, 0)
    altG.addColorStop(0, '#3a4870')
    altG.addColorStop(0.45, '#2c3759')
    altG.addColorStop(1, '#1d2541')
    c.fillStyle = altG
    c.fillRect(438, 388, 176, 84)
    const altTop = c.createLinearGradient(0, 370, 0, 392)
    altTop.addColorStop(0, '#5a6c9c')
    altTop.addColorStop(1, '#33405f')
    c.fillStyle = altTop
    c.fillRect(426, 370, 200, 22)
    c.fillStyle = 'rgba(255,255,255,0.14)'
    c.fillRect(426, 370, 200, 2)
    c.strokeStyle = 'rgba(0,0,0,0.3)'
    c.lineWidth = 2
    c.strokeRect(452, 400, 148, 58)
    c.strokeStyle = '#d9c07a'
    c.lineWidth = 2
    c.strokeRect(438, 388, 176, 84)
    c.font = 'bold 10px monospace'
    c.textAlign = 'center'
    c.fillStyle = '#e8d391'
    c.fillText('KÝ ỨC', 526, 440)
    // five candles in bond colours
    const candleCols = [
      ['echo', '#40e0d0'],
      ['nova', '#d78aff'],
      ['alden', '#ffe66d'],
      ['subject07', '#ff9d6c'],
      ['observer', '#ffffff']
    ]
    candleCols.forEach(([key, col], i) => {
      const cx2 = 466 + i * 30
      const lit = !!(ew.bonds && ew.bonds[key])
      const waxG = c.createLinearGradient(cx2 - 4, 0, cx2 + 4, 0)
      waxG.addColorStop(0, '#efe0bd')
      waxG.addColorStop(0.5, '#c9b99a')
      waxG.addColorStop(1, '#8f8368')
      c.fillStyle = waxG
      c.fillRect(cx2 - 4, 336, 8, 34)
      c.fillStyle = 'rgba(0,0,0,0.2)'
      c.fillRect(cx2 - 6, 367, 12, 4)
      const flick = lit ? 0.75 + Math.sin(time / 120 + i) * 0.25 : 0
      if (lit) {
        glowSpot(c, cx2, 326, 54, 60, i === 4 ? '255,255,255' : col.replace('#', '').match(/../g).map(h => parseInt(h, 16)).join(','), 0.3)
        c.fillStyle = col
        c.shadowColor = col
        c.shadowBlur = 16
        c.beginPath()
        c.ellipse(cx2, 327, 5, 9 * flick, 0, 0, Math.PI * 2)
        c.fill()
        c.shadowBlur = 0
        c.fillStyle = 'rgba(255,255,255,0.75)'
        c.beginPath()
        c.ellipse(cx2, 328, 2, 4.5 * flick, 0, 0, Math.PI * 2)
        c.fill()
      } else {
        c.fillStyle = '#4a4a55'
        c.fillRect(cx2 - 1, 332, 2, 4)
      }
    })

    // star projector
    c.fillStyle = '#2f3a5c'
    c.fillRect(656, 288, 86, 44)
    c.strokeStyle = p.trim
    c.lineWidth = 3
    c.strokeRect(656, 288, 86, 44)
    c.save()
    c.translate(698, 222)
    const rot = fl.echoWingDone ? time / 400 : time / 2400
    c.rotate(rot)
    c.fillStyle = fl.echoWingDone ? '#ffe66d' : '#3c4a72'
    c.shadowColor = '#ffe66d'
    c.shadowBlur = fl.echoWingDone ? 24 : 0
    c.beginPath()
    c.arc(0, 0, 44, 0, Math.PI * 2)
    c.fill()
    c.shadowBlur = 0
    c.strokeStyle = '#d9c07a'
    c.lineWidth = 3
    c.stroke()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      c.fillStyle = fl.echoWingDone ? '#1a1428' : '#ffe66d'
      c.beginPath()
      c.arc(Math.cos(a) * 28, Math.sin(a) * 28, 3, 0, Math.PI * 2)
      c.fill()
    }
    c.fillStyle = '#120d24'
    c.beginPath()
    c.moveTo(0, -11)
    c.lineTo(11, 0)
    c.lineTo(0, 11)
    c.lineTo(-11, 0)
    c.closePath()
    c.fill()
    c.restore()
    if (fl.echoWingDone) {
      const g = c.createRadialGradient(698, 222, 10, 698, 222, 160)
      g.addColorStop(0, 'rgba(255,230,109,0.22)')
      g.addColorStop(1, 'rgba(255,230,109,0)')
      c.fillStyle = g
      c.fillRect(538, 62, 320, 320)
    }

    // door to lab
    archDoor(c, 786, 122, 92, 210, p, '#d78aff')
    c.fillStyle = '#2c2148'
    c.fillRect(800, 160, 64, 172)
    c.strokeStyle = p.trim
    c.lineWidth = 3
    c.strokeRect(800, 160, 64, 172)
  }

  trimLine(c, p)

  // film grain + lens texture for a photographic finish
  const grain = cachedTex('echo-grain', 900, 560, g => {
    g.clearRect(0, 0, 900, 560)
    for (let i = 0; i < 9000; i++) {
      const gx = hash(i, 1, 211) * 900
      const gy = hash(i, 2, 223) * 560
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'
      g.fillRect(gx, gy, 1.5, 1.5)
    }
  })
  if (grain) {
    c.save()
    c.globalAlpha = 0.55
    c.drawImage(grain, 0, 0)
    c.restore()
  }

  // drifting dust in the room light
  const dustRgb = room === 'hall' ? '220,230,255' : room === 'study' ? '255,220,170' : room === 'cellar' ? '160,230,210' : room === 'lab' ? '220,180,255' : '200,220,255'
  dust(c, time, dustRgb, 22)

  // Ambient vignette
  const vg = c.createRadialGradient(450, 280, 260, 450, 280, 620)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.55)')
  c.fillStyle = vg
  c.fillRect(0, 0, 900, 560)

  // Interactive glints
  const roomDef = ECHO_ROOM_MAP[room]
  const pulse = 0.5 + 0.5 * Math.sin(time / 300)
  c.save()
  c.textAlign = 'center'
  for (const hs of roomDef.hotspots) {
    if (!echoGlint(ew, hs.id)) continue
    const gx = hs.x + hs.w / 2
    const gy = hs.y + Math.min(hs.h / 2, 40)
    // small diamond of light on open passages
    c.save()
    c.translate(gx, gy)
    c.rotate(Math.PI / 4)
    c.fillStyle = `rgba(255,235,170,${0.35 + pulse * 0.45})`
    c.shadowColor = '#ffe66d'
    c.shadowBlur = 10
    c.fillRect(-3 - pulse, -3 - pulse, 6 + pulse * 2, 6 + pulse * 2)
    c.shadowBlur = 0
    c.restore()
    c.strokeStyle = `rgba(255,235,170,${0.12 + pulse * 0.18})`
    c.lineWidth = 1
    c.beginPath()
    c.arc(gx, gy, 9 + pulse * 4, 0, Math.PI * 2)
    c.stroke()
  }

  // Hover outline + label
  if (hoverId) {
    const hs = HOTSPOT_MAP[hoverId]
    if (hs && hs.room === room) {
      c.fillStyle = 'rgba(255,230,109,0.08)'
      c.fillRect(hs.x, hs.y, hs.w, hs.h)
      c.strokeStyle = 'rgba(255,230,109,0.9)'
      c.lineWidth = 2
      c.setLineDash([6, 4])
      c.strokeRect(hs.x + 1, hs.y + 1, hs.w - 2, hs.h - 2)
      c.setLineDash([])
      const label = hotspotName(hs)
      const lw = Math.max(70, label.length * 7.4 + 20)
      const lx = Math.max(lw / 2 + 8, Math.min(892 - lw / 2, hs.x + hs.w / 2))
      const ly = Math.max(24, hs.y - 12)
      c.fillStyle = 'rgba(8,12,20,0.9)'
      c.fillRect(lx - lw / 2, ly - 16, lw, 20)
      c.strokeStyle = 'rgba(255,230,109,0.6)'
      c.lineWidth = 1
      c.strokeRect(lx - lw / 2, ly - 16, lw, 20)
      c.fillStyle = '#ffe9a8'
      c.font = '11px monospace'
      c.fillText(label, lx, ly - 2)
    }
  }
  c.restore()
  c.textAlign = 'left'
}

function drawMiniMap(c, ew, time) {
  c.clearRect(0, 0, 300, 150)
  const bg = c.createLinearGradient(0, 0, 0, 150)
  bg.addColorStop(0, 'rgba(12,20,32,0.85)')
  bg.addColorStop(1, 'rgba(6,10,18,0.85)')
  c.fillStyle = bg
  c.fillRect(0, 0, 300, 150)
  // faint grid
  c.strokeStyle = 'rgba(80,110,140,0.10)'
  c.lineWidth = 1
  for (let gx = 20; gx < 300; gx += 20) {
    c.beginPath()
    c.moveTo(gx + 0.5, 0)
    c.lineTo(gx + 0.5, 150)
    c.stroke()
  }
  for (let gy = 15; gy < 150; gy += 20) {
    c.beginPath()
    c.moveTo(0, gy + 0.5)
    c.lineTo(300, gy + 0.5)
    c.stroke()
  }
  c.strokeStyle = 'rgba(201,163,90,0.25)'
  c.strokeRect(0.5, 0.5, 299, 149)

  for (const [a, b] of ECHO_EDGES) {
    const pa = ECHO_MAP_POS[a]
    const pb = ECHO_MAP_POS[b]
    c.strokeStyle = 'rgba(0,0,0,0.5)'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pb.x, pb.y)
    c.stroke()
    c.strokeStyle = 'rgba(201,163,90,0.65)'
    c.lineWidth = 1.8
    c.setLineDash([5, 4])
    c.beginPath()
    c.moveTo(pa.x, pa.y)
    c.lineTo(pb.x, pb.y)
    c.stroke()
    c.setLineDash([])
  }

  for (const room of ECHO_ROOMS) {
    const pos = ECHO_MAP_POS[room.id]
    const cur = room.id === ew.room
    const seen = !!ew.visited[room.id]
    if (cur) {
      glowSpot(c, pos.x, pos.y, 34, 34, '255,230,109', 0.35)
    }
    // rounded room tile
    const r = cur ? 11 : 8
    c.fillStyle = cur ? '#ffe66d' : seen ? '#355f6d' : '#151f29'
    c.beginPath()
    c.moveTo(pos.x - r + 3, pos.y - r)
    c.lineTo(pos.x + r - 3, pos.y - r)
    c.quadraticCurveTo(pos.x + r, pos.y - r, pos.x + r, pos.y - r + 3)
    c.lineTo(pos.x + r, pos.y + r - 3)
    c.quadraticCurveTo(pos.x + r, pos.y + r, pos.x + r - 3, pos.y + r)
    c.lineTo(pos.x - r + 3, pos.y + r)
    c.quadraticCurveTo(pos.x - r, pos.y + r, pos.x - r, pos.y + r - 3)
    c.lineTo(pos.x - r, pos.y - r + 3)
    c.quadraticCurveTo(pos.x - r, pos.y - r, pos.x - r + 3, pos.y - r)
    c.closePath()
    c.fill()
    c.strokeStyle = cur ? '#ffffff' : seen ? 'rgba(201,163,90,0.8)' : 'rgba(120,140,160,0.35)'
    c.lineWidth = cur ? 2 : 1.2
    c.stroke()
    if (seen) {
      // tiny room mark in the tile
      c.fillStyle = cur ? '#3a2a08' : 'rgba(255,230,109,0.7)'
      c.fillRect(pos.x - 2.5, pos.y - 2.5, 5, 5)
    }
    const label = seen ? (settings.lang === 'en' ? room.en : room.vi) : '???'
    c.fillStyle = cur ? '#ffe9a8' : seen ? '#b8c9d8' : '#55636e'
    c.font = (cur ? 'bold ' : '') + '8px monospace'
    c.textAlign = 'center'
    c.fillText(label, pos.x, pos.y + (pos.y > 100 ? 24 : -17))
  }
  c.textAlign = 'left'
}

/* -------------------------------------------------------------------------- */
/*  UI controller (overlay)                                                   */
/* -------------------------------------------------------------------------- */

export function createEchoWing({ sfx, onChange, onBonds, onClose } = {}) {
  const root = document.querySelector('#echo-wing')
  const canvas = document.querySelector('#echo-canvas')
  const mapCanvas = document.querySelector('#echo-map')
  const roomEl = document.querySelector('#echo-room-name')
  const goalEl = document.querySelector('#echo-goal')
  const hoverEl = document.querySelector('#echo-hover')
  const speakerEl = document.querySelector('#echo-speaker')
  const titleEl = document.querySelector('#echo-title')
  const textEl = document.querySelector('#echo-text')
  const itemsEl = document.querySelector('#echo-items')
  const keypadEl = document.querySelector('#echo-keypad')
  const kpDisplay = document.querySelector('#ek-display')
  const bondsBtn = document.querySelector('#echo-bonds')
  const closeBtn = document.querySelector('#echo-close')

  if (!root || !canvas) {
    return { open() {}, close() {}, isOpen: () => false, handleKey: () => false, refresh() {}, toggle() {} }
  }

  const c = canvas.getContext('2d')
  const mc = mapCanvas ? mapCanvas.getContext('2d') : null

  let open = false
  let hoverId = null
  let keypadOpen = false
  let kpValue = ''
  let lastTime = performance.now()
  let raf = 0

  // The controller needs the live gameState; set via bindState().
  let currentState = null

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
        /* audio is optional */
      }
    }
  }

  function setMessage(res) {
    if (!res) return
    const speakerNames = {
      'echo-wing': t('echo.speaker'),
      echo: 'ECHO',
      nova: 'NOVA',
      alden: 'DR. ALDEN',
      subject07: 'SUBJECT 07',
      observer: 'THE OBSERVER'
    }
    if (speakerEl) speakerEl.textContent = speakerNames[res.speaker] || res.speaker || t('echo.speaker')
    if (titleEl) titleEl.textContent = res.title || ''
    if (textEl) textEl.textContent = res.text || ''
    playSfx(res.sfx)
  }

  function currentHs() {
    const st = state()
    if (!st) return null
    const data = echoWingState(st)
    return ECHO_ROOM_MAP[data.room]?.hotspots || []
  }

  function renderInventory() {
    const st = state()
    if (!st || !itemsEl) return
    const data = echoWingState(st)
    const slots = []
    const slotCount = Math.max(9, data.items.length)
    for (let i = 0; i < slotCount; i++) {
      const id = data.items[i]
      if (!id) {
        slots.push(`<div class="echo-slot empty"><span class="slot-key">${i + 1}</span></div>`)
        continue
      }
      const it = ECHO_ITEMS[id]
      if (!it) continue
      const name = settings.lang === 'en' ? it.en : it.vi
      const desc = settings.lang === 'en' ? it.enDesc : it.viDesc
      slots.push(
        `<button type="button" class="echo-slot ${data.selected === id ? 'sel' : ''}" data-item="${id}" title="${escapeHtml(desc)}" style="--item-color:${it.color}">
          <span class="slot-key">${i + 1}</span>
          <span class="slot-icon">${it.icon}</span>
          <span class="slot-name">${escapeHtml(name)}</span>
        </button>`
      )
    }
    itemsEl.innerHTML = slots.join('')
    itemsEl.querySelectorAll('.echo-slot[data-item]').forEach(btn => {
      btn.addEventListener('click', () => clickItem(btn.dataset.item))
    })
  }

  function clickItem(id) {
    const st = state()
    if (!st) return
    const data = echoWingState(st)
    if (data.selected && data.selected !== id) {
      const combo = echoCombine(st, data.selected, id)
      if (combo) {
        setMessage(combo)
        afterChange()
        return
      }
    }
    echoSelect(st, id)
    playSfx('open')
    afterChange()
  }

  function renderKeypad() {
    if (!kpDisplay) return
    kpDisplay.textContent = (kpValue + '___').slice(0, 3).replace(/_/g, '·')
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
    const res = echoKeypad(st, kpValue)
    closeKeypad()
    if (res) setMessage(res)
    afterChange()
  }

  function hitTest(ev) {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    const x = ((ev.clientX - rect.left) * canvas.width) / rect.width
    const y = ((ev.clientY - rect.top) * canvas.height) / rect.height
    const st = state()
    if (!st) return null
    const data = echoWingState(st)
    const hsList = ECHO_ROOM_MAP[data.room]?.hotspots || []
    for (let i = hsList.length - 1; i >= 0; i--) {
      const hs = hsList[i]
      if (x >= hs.x && x <= hs.x + hs.w && y >= hs.y && y <= hs.y + hs.h) return hs
    }
    return null
  }

  function updateHover(ev) {
    const hs = hitTest(ev)
    hoverId = hs ? hs.id : null
    canvas.style.cursor = hs ? 'pointer' : 'default'
    if (hoverEl) {
      const st = state()
      const data = st ? echoWingState(st) : null
      if (hs && data) {
        const selName = data.selected ? itemName(data.selected) : ''
        const useHint = data.selected ? (settings.lang === 'en' ? 'Use ' : 'Dùng ') + selName + (settings.lang === 'en' ? ' on ' : ' lên ') : ''
        hoverEl.textContent = useHint + hotspotName(hs)
        hoverEl.classList.add('show')
      } else {
        hoverEl.classList.remove('show')
      }
    }
  }

  function clickScene(ev) {
    const hs = hitTest(ev)
    if (!hs) return
    const st = state()
    if (!st) return
    const res = echoClick(st, hs.id)
    if (!res) return
    if (res.keypad) openKeypad()
    setMessage(res)
    hoverId = null
    if (hoverEl) hoverEl.classList.remove('show')
    afterChange()
  }

  function afterChange() {
    const st = state()
    if (st) echoWingState(st).visited[echoWingState(st).room] = true
    try {
      onChange?.()
    } catch {
      /* listener errors must not break the overlay */
    }
    renderAll()
  }

  function renderAll() {
    const st = state()
    if (!st) return
    const data = echoWingState(st)
    const room = ECHO_ROOM_MAP[data.room]
    if (roomEl) roomEl.textContent = '// ' + (settings.lang === 'en' ? room.en : room.vi)
    if (goalEl) {
      const prog = echoProgress(st)
      goalEl.innerHTML =
        `<span>${escapeHtml(t('echo.goalRooms', { n: prog.rooms }))}</span>` +
        `<span>${escapeHtml(t('echo.goalBonds', { n: prog.bonds }))}</span>` +
        `<span class="${prog.done ? 'done' : ''}">${escapeHtml(prog.done ? t('echo.done') : t('echo.goalOpen'))}</span>`
    }
    renderInventory()
  }

  function frame(now) {
    if (!open) return
    lastTime = now
    const st = state()
    if (st) {
      const data = echoWingState(st)
      drawEchoRoom(c, data, hoverId, now)
      if (mc) drawMiniMap(mc, data, now)
    }
    raf = requestAnimationFrame(frame)
  }

  function openWing() {
    if (open || !state()) return
    open = true
    hoverId = null
    keypadOpen = false
    keypadEl?.classList.add('hidden')
    root.classList.remove('hidden')
    const st = state()
    const data = echoWingState(st)
    // opening message: short room description
    const room = ECHO_ROOM_MAP[data.room]
    setMessage({
      speaker: 'echo-wing',
      title: (settings.lang === 'en' ? room.en : room.vi) + ' // ' + (settings.lang === 'en' ? room.enSub : room.viSub),
      text: t('echo.intro')
    })
    renderAll()
    lastTime = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function closeWing() {
    if (!open) return
    open = false
    hoverId = null
    cancelAnimationFrame(raf)
    root.classList.add('hidden')
    try {
      onChange?.()
    } catch {
      /* ignore */
    }
    onClose?.()
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  }

  canvas.addEventListener('mousemove', updateHover)
  canvas.addEventListener('mouseleave', () => {
    hoverId = null
    canvas.style.cursor = 'default'
    hoverEl?.classList.remove('show')
  })
  canvas.addEventListener('click', clickScene)
  closeBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    closeWing()
  })
  bondsBtn?.addEventListener('click', e => {
    e.currentTarget.blur()
    onBonds?.()
  })

  // keypad buttons
  keypadEl?.querySelectorAll('[data-k]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.k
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

  function handleKey(key) {
    if (!open) return false
    if (key === 'escape') {
      if (keypadOpen) closeKeypad()
      else closeWing()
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
    if (/^[1-9]$/.test(key)) {
      const st = state()
      if (!st) return true
      const data = echoWingState(st)
      const id = data.items[Number(key) - 1]
      if (id) clickItem(id)
      return true
    }
    return false
  }

  function refresh() {
    if (open) renderAll()
  }

  function toggle() {
    if (open) closeWing()
    else openWing()
  }

  return {
    open: openWing,
    close: closeWing,
    toggle,
    isOpen: () => open,
    handleKey,
    refresh,
    bindState(st) {
      currentState = st
    }
  }
}
