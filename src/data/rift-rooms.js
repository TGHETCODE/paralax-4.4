/* ==========================================================================
   PARALLAX v4.0 // data/rift-rooms.js
   Four "Phase Rift" puzzle sectors. They sit between the five combat arenas.

   A rift room has two layouts (World A / World B) in a shared 420 x 520
   logical space. World-specific solids are the Phase Platforms: they exist
   in one world only. Doors are Sync Gate halves (open when their flag is
   set), lasers turn off / redirect when their flag flips, and a switch in
   one world can set flags that change the other world.

   In co-op the screen splits: P1 is fixed in World A, P2 is fixed in World B.
   In solo the single player presses E to switch worlds.
   All flags are prefixed r<room>_ so a restart can clear them safely.

   Layout rule (so every room is solvable):
   - The void bands span the full width, except for one crossing corridor per
     world: World A can cross at x 176..240, World B at x 296..360.
   - No solid may sit inside a crossing corridor.
   ========================================================================== */

export const RIFT_W = 420
export const RIFT_H = 520
export const RIFT_BOUNDS = Object.freeze({ x0: 16, y0: 36, x1: 404, y1: 500 })

/** Void strip y..y+h split around the world's crossing corridor. */
function band(y, h, gap0, gap1) {
  return [
    { x: 16, y, w: gap0 - 16, h },
    { x: gap1, y, w: RIFT_BOUNDS.x1 - gap1, h }
  ]
}

/* World A crosses the bands at x 176..240; World B at x 296..360. */
const GAP_A = [176, 240]
const GAP_B = [296, 360]

/* ---------------- SECTOR 02 // BẾN PHA (Phase Platforms + cross switch) --- */
const RIFT_1 = {
  kind: 'rift',
  chapter: 0,
  sectorId: 'sector-02',
  sector: 'SECTOR 02 // BẾN PHA',
  title: 'BẾN PHA',
  introDialogue: 'rift1_intro',
  epilogue: 'Bạn qua được bến pha. Bậc đá chỉ hiện ở một phía, và bạn bắt đầu tin nó là thật.',
  hint: 'SÀN PHA: ĐỔI THẾ GIỚI (E) ĐỂ ĐI QUA CÂY CẦU CHỈ HIỆN Ở MỘT PHÍA',
  rift: {
    starts: [{ x: 48, y: 452 }, { x: 48, y: 452 }],
    worlds: [
      {
        name: 'WORLD A',
        glow: '#40e0d0',
        solids: [
          { x: 40, y: 120, w: 70, h: 14, label: 'SÀN PHA A' },
          { x: 260, y: 36, w: 22, h: 160, label: 'TƯỜNG PHA' }
        ],
        hazards: band(300, 52, ...GAP_A)
      },
      {
        name: 'WORLD B',
        glow: '#d78aff',
        solids: [{ x: 40, y: 150, w: 70, h: 14, label: 'SÀN PHA B' }],
        hazards: band(300, 52, ...GAP_B)
      }
    ],
    doors: [{ id: 'dock', world: 0, x: 260, y: 196, w: 22, h: 98, flag: 'r1_dockGate', label: 'CỔNG BẾN PHA' }],
    lasers: [],
    switches: [
      {
        id: 'dock_sw',
        world: 1,
        x: 350,
        y: 250,
        flag: 'r1_dockGate',
        flags: { r1_dockGate: true },
        label: 'CÔNG TẮC ĐỐI PHA',
        text: 'CÔNG TẮC ĐỐI PHA // CỔNG BẾN PHA (WORLD A) ĐÃ MỞ'
      }
    ],
    core: { x: 330, y: 140, r: 36 },
    exit: { x: 298, y: 46, w: 64, h: 44 }
  }
}

/* ---------------- SECTOR 04 // THƯ VIỆN LỆCH PHA (Sync Gates + Laser) ----- */
const RIFT_2 = {
  kind: 'rift',
  chapter: 1,
  sectorId: 'sector-04',
  sector: 'SECTOR 04 // THƯ VIỆN LỆCH PHA',
  title: 'THƯ VIỆN LỆCH PHA',
  introDialogue: 'rift2_intro',
  epilogue: 'Hai nửa cổng đồng bộ đã sáng. Thư viện vẫn lệch pha, nhưng lối đi thì hết lệch.',
  hint: 'CỔNG ĐỒNG BỘ CẦN CẢ HAI NỬA // TÌM GƯƠNG ĐIỀU PHỐI LASER',
  rift: {
    starts: [{ x: 48, y: 452 }, { x: 48, y: 452 }],
    worlds: [
      {
        name: 'WORLD A',
        glow: '#40e0d0',
        solids: [{ x: 40, y: 180, w: 56, h: 14, label: 'SÀN PHA A' }],
        hazards: band(300, 52, ...GAP_A)
      },
      {
        name: 'WORLD B',
        glow: '#d78aff',
        solids: [{ x: 40, y: 180, w: 56, h: 14, label: 'SÀN PHA B' }],
        hazards: band(300, 52, ...GAP_B)
      }
    ],
    doors: [
      { id: 'syncA', world: 0, x: 260, y: 36, w: 26, h: 258, flag: ['r2_syncA', 'r2_syncB'], label: 'CỔNG ĐỒNG BỘ A' },
      { id: 'syncB', world: 1, x: 260, y: 36, w: 26, h: 258, flag: ['r2_syncA', 'r2_syncB'], label: 'CỔNG ĐỒNG BỘ B' }
    ],
    lasers: [
      { id: 'laserA', world: 0, x: 150, y: 36, w: 9, h: 255, flag: 'r2_redir', value: false, label: 'LASER A' },
      { id: 'laserB', world: 1, x: 150, y: 36, w: 9, h: 255, flag: 'r2_redir', value: true, label: 'LASER B' }
    ],
    switches: [
      {
        id: 'swA',
        world: 0,
        x: 80,
        y: 250,
        flag: 'r2_syncA',
        flags: { r2_syncA: true },
        label: 'NỬA CỔNG A',
        text: 'NỬA CỔNG A ĐÃ SÁNG // CẦN NỬA B NỮA'
      },
      {
        id: 'swB',
        world: 1,
        x: 350,
        y: 250,
        flag: 'r2_syncB',
        flags: { r2_syncB: true },
        label: 'NỬA CỔNG B',
        text: 'NỬA CỔNG B ĐÃ SÁNG // CỔNG ĐỒNG BỘ ĐỦ HAI NỬA'
      },
      {
        id: 'swRedir',
        world: 0,
        x: 350,
        y: 376,
        flag: 'r2_redir',
        flags: { r2_redir: true },
        label: 'GƯƠNG ĐIỀU PHỐI',
        text: 'GƯƠNG ĐIỀU PHỐI // LASER A TẮT, LASER B BẬT'
      }
    ],
    core: { x: 330, y: 260, r: 34 },
    exit: { x: 290, y: 48, w: 70, h: 48 }
  }
}

/* ---------------- SECTOR 06 // XƯỞNG ĐỒNG BỘ (Cross switches + gates) ---- */
const RIFT_3 = {
  kind: 'rift',
  chapter: 2,
  sectorId: 'sector-06',
  sector: 'SECTOR 06 // XƯỞNG ĐỒNG BỘ',
  title: 'XƯỞNG ĐỒNG BỘ',
  introDialogue: 'rift3_intro',
  epilogue: 'Xưởng chạy lại rồi. Công tắc nào ở đây cũng nối sang một thế giới khác.',
  hint: 'CÔNG TẮC TÁC ĐỘNG CHÉO: MỖI NGƯỜI MỞ CỔNG CHO NGƯỜI KIA',
  rift: {
    starts: [{ x: 48, y: 452 }, { x: 48, y: 452 }],
    worlds: [
      {
        name: 'WORLD A',
        glow: '#40e0d0',
        solids: [{ x: 60, y: 220, w: 56, h: 14, label: 'SÀN PHA A' }],
        hazards: band(300, 52, ...GAP_A)
      },
      {
        name: 'WORLD B',
        glow: '#d78aff',
        solids: [{ x: 40, y: 220, w: 56, h: 14, label: 'SÀN PHA B' }],
        hazards: band(300, 52, ...GAP_B)
      }
    ],
    doors: [
      { id: 'gateA', world: 0, x: 260, y: 36, w: 26, h: 258, flag: 'r3_gateA', label: 'CỔNG A' },
      { id: 'gateB', world: 1, x: 260, y: 36, w: 26, h: 258, flag: 'r3_gateB', label: 'CỔNG B' }
    ],
    lasers: [],
    switches: [
      {
        id: 'swGateB',
        world: 0,
        x: 350,
        y: 420,
        flag: 'r3_gateB',
        flags: { r3_gateB: true },
        label: 'KHÓA CỔNG B',
        text: 'KHÓA CỔNG B (WORLD B) ĐÃ MỞ'
      },
      {
        id: 'swGateA',
        world: 1,
        x: 70,
        y: 420,
        flag: 'r3_gateA',
        flags: { r3_gateA: true },
        label: 'KHÓA CỔNG A',
        text: 'KHÓA CỔNG A (WORLD A) ĐÃ MỞ'
      }
    ],
    core: { x: 110, y: 140, r: 34 },
    exit: { x: 298, y: 48, w: 68, h: 46 }
  }
}

/* ---------------- SECTOR 08 // ĐỈNH SÓNG (all four mechanics) ------------ */
const RIFT_4 = {
  kind: 'rift',
  chapter: 3,
  sectorId: 'sector-08',
  sector: 'SECTOR 08 // ĐỈNH SÓNG',
  title: 'ĐỈNH SÓNG',
  introDialogue: 'rift4_intro',
  epilogue: 'Đỉnh Sóng im rồi. Cả bốn cơ chế đều mở đường — chỉ còn lõi cuối phía trước.',
  hint: 'KẾT HỢP CẢ BỐN CƠ CHẾ // HAI NGƯỜI MỖI NGƯỜI GIỮ MỘT PHÍA',
  rift: {
    starts: [{ x: 48, y: 452 }, { x: 48, y: 452 }],
    worlds: [
      {
        name: 'WORLD A',
        glow: '#40e0d0',
        solids: [
          { x: 328, y: 240, w: 56, h: 14, label: 'SÀN PHA A' },
          { x: 40, y: 60, w: 56, h: 14, label: 'SÀN PHA A' }
        ],
        hazards: [...band(320, 44, ...GAP_A), ...band(150, 44, ...GAP_A)]
      },
      {
        name: 'WORLD B',
        glow: '#d78aff',
        solids: [
          { x: 40, y: 240, w: 56, h: 14, label: 'SÀN PHA B' },
          { x: 40, y: 60, w: 56, h: 14, label: 'SÀN PHA B' }
        ],
        hazards: [...band(320, 44, ...GAP_B), ...band(150, 44, ...GAP_B)]
      }
    ],
    doors: [
      { id: 'gateMidA', world: 0, x: 260, y: 194, w: 26, h: 126, flag: 'r4_topA', label: 'CỔNG GIỮA A' },
      { id: 'gateMidB', world: 1, x: 260, y: 194, w: 26, h: 126, flag: 'r4_topB', label: 'CỔNG GIỮA B' },
      { id: 'gateTopA', world: 0, x: 260, y: 36, w: 26, h: 114, flag: 'r4_exitA', label: 'CỔNG ĐỈNH A' },
      { id: 'gateTopB', world: 1, x: 260, y: 36, w: 26, h: 114, flag: 'r4_exitB', label: 'CỔNG ĐỈNH B' }
    ],
    lasers: [
      { id: 'laserB', world: 1, x: 150, y: 36, w: 9, h: 114, flag: 'r4_redir', value: false, label: 'LASER B' },
      { id: 'laserA', world: 0, x: 16, y: 68, w: 132, h: 9, flag: 'r4_redir', value: true, label: 'LASER A' }
    ],
    switches: [
      {
        id: 'sw1',
        world: 0,
        x: 350,
        y: 430,
        flag: 'r4_topB',
        flags: { r4_topB: true, r4_redir: true },
        label: 'CẦU NỐI B',
        text: 'CẦU NỐI B // CỔNG GIỮA B MỞ, LASER B ĐỔI HƯỚNG'
      },
      {
        id: 'sw5',
        world: 1,
        x: 70,
        y: 430,
        flag: 'r4_topA',
        flags: { r4_topA: true },
        label: 'CẦU NỐI A',
        text: 'CẦU NỐI A // CỔNG GIỮA A MỞ'
      },
      {
        id: 'sw3',
        world: 1,
        x: 352,
        y: 250,
        flag: 'r4_exitA',
        flags: { r4_exitA: true },
        label: 'KHÓA ĐỈNH A',
        text: 'KHÓA ĐỈNH A // CỔNG ĐỈNH A MỞ'
      },
      {
        id: 'sw6',
        world: 0,
        x: 76,
        y: 250,
        flag: 'r4_exitB',
        flags: { r4_exitB: true },
        label: 'KHÓA ĐỈNH B',
        text: 'KHÓA ĐỈNH B // CỔNG ĐỈNH B MỞ'
      }
    ],
    core: { x: 84, y: 100, r: 34 },
    exit: { x: 300, y: 44, w: 64, h: 46 }
  }
}

export const riftRooms = [RIFT_1, RIFT_2, RIFT_3, RIFT_4]

/** Every flag a room can set (used to clear progress on restart). */
export function riftFlags(room) {
  const flags = []
  const r = room?.rift || room
  if (!r || !Array.isArray(r.switches)) return flags
  for (const door of r.doors || []) {
    if (Array.isArray(door.flag)) flags.push(...door.flag)
    else if (door.flag) flags.push(door.flag)
  }
  for (const sw of r.switches || []) {
    if (sw.flag) flags.push(sw.flag)
    for (const key of Object.keys(sw.flags || {})) flags.push(key)
  }
  if (room && room.sectorId) {
    flags.push('rift_' + room.sectorId + '_core')
    flags.push('rift_' + room.sectorId + '_done')
  }
  return [...new Set(flags)]
}
