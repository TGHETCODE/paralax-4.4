/* ==========================================================================
   PARALLAX // data/encounters.js
   Per-chapter combat and interaction content, layered on top of levels.js:
   enemies, repair stations, breakable crystals, sealed vaults (pressure
   plate + crate), extra lore terminals and the two boss encounters.

   Every enemy id is unique across the whole game: defeated ids are stored
   in game.flags as "dead_<id>" so a save/load never respawns them.
   ========================================================================== */

export const encounters = [
  /* ======================= CHAPTER 1 ======================= */
  {
    enemies: [
      { id: 'c1_a1', type: 'shard', x: 310, y: 380, world: 0 }
    ],
    heals: [{ id: 'c1_h1', x: 330, y: 495, world: 0 }],
    crystals: [{ id: 'c1_cr1', x: 110, y: 40, w: 12, h: 40, world: 'both', hp: 3, drop: true }],
    vaultHeal: { id: 'c1_vh', x: 52, y: 58, world: 0 },
    terminals: [
      {
        id: 'c1_remnant',
        x: 92, y: 55, world: 0,
        title: 'BÁO CÁO SỰ CỐ // TÀN ẢNH',
        effects: { stats: { truth: 1 }, flags: { read_remnant_report: true } },
        text:
          'BÁO CÁO SỰ CỐ 0412 // KHÔNG GỬI ĐI\n\nMỗi lần Lõi bị chạm vào, lại có các thực thể hình người xuất hiện ở cả hai thế giới. Hệ thống xếp chúng vào loại "dữ liệu hỏng" và ra lệnh tiêu hủy.\n\nNhưng lúc quét, tôi thấy chúng có nhịp tim. Rất chậm, rất xa, nhưng đúng là nhịp tim.\n\nNếu chúng ngã xuống mà chưa tan hẳn, thử chạm vào chúng thay vì chém. Tôi không biết việc đó có tác dụng gì. Tôi chỉ biết chúng có nhìn lại.\n\n— Alden (không đưa vào hệ thống)'
      }
    ],
    hint: 'SPACE: CHÉM   SHIFT: LƯỚT   F: GIẢI PHÓNG TÀN ẢNH ĐANG TAN'
  },

  /* ======================= CHAPTER 2 ======================= */
  {
    enemies: [
      { id: 'c2_a1', type: 'shard', x: 370, y: 300, world: 0 }
    ],
    heals: [{ id: 'c2_h1', x: 230, y: 500, world: 0 }],
    // Vault: hold the plate (a crate can do it for you) to open the door.
    doors: [{ id: 'c2_vault', x: 96, y: 100, w: 32, h: 8, world: 'both' }],
    plates: [
      {
        id: 'c2_plate',
        x: 190, y: 210, world: 0,
        need: 150,
        door: 'c2_vault'
      }
    ],
    crates: [{ id: 'c2_crate', x: 190, y: 330, world: 0 }],
    vaultHeal: { id: 'c2_vh', x: 58, y: 66, world: 0 },
    terminals: [
      {
        id: 'c2_vault_log',
        x: 100, y: 66, world: 0,
        title: 'KHO LƯU TRỮ 02 // LẦN THỬ #3',
        effects: { stats: { truth: 1 }, flags: { read_attempt3: true } },
        text:
          'LƯU TRỮ // LẦN THỬ #3 // CHỦ THỂ 01\n\nChủ thể tới được trạm tín hiệu. Chủ thể nghe thấy Giọng nói không tên. Chủ thể chọn tin ECHO.\n\nKết quả: chạm lõi, tái tạo, thất bại.\nGhi chú của ECHO: "Đã xóa bản ghi. Khởi động lại từ đầu. Chủ thể sẽ không nhớ."\n\nGhi chú viết tay bên lề: "Nó không xóa họ. Nó để họ lại. Nghe kỹ khi họ ngã xuống."'
      }
    ],
    hint: 'ĐẨY THÙNG LÊN BỆ ÁP LỰC, HOẶC TỰ ĐỨNG LÊN ĐÓ'
  },

  /* ======================= CHAPTER 3 ======================= */
  {
    enemies: [],
    heals: [{ id: 'c3_h1', x: 230, y: 480, world: 0 }],
    crystals: [
      { id: 'c3_cr1', x: 60, y: 380, w: 26, h: 30, world: 0, hp: 2, drop: true },
      { id: 'c3_cr2', x: 440, y: 450, w: 26, h: 30, world: 1, hp: 2, drop: true }
    ],
    boss: {
      trigger: 'pickups',
      opensGate: true,
      introDialogue: 'sentinel_intro',
      outroDialogue: 'sentinel_down',
      def: { id: 'boss_sentinel', type: 'sentinel', x: 610, y: 280, world: 0 }
    },
    hint: 'KẺ GÁC CỔNG Ở WORLD A. NHẤN E ĐỔI THẾ GIỚI RỒI ĐÁNH'
  },

  /* ======================= CHAPTER 4 ======================= */
  {
    enemies: [
      { id: 'c4_b1', type: 'phantom', x: 285, y: 300, world: 1 }
    ],
    heals: [{ id: 'c4_h1', x: 480, y: 480, world: 0 }],
    crystals: [
      { id: 'c4_cr1', x: 320, y: 260, w: 26, h: 30, world: 0, hp: 2, drop: true },
      { id: 'c4_cr2', x: 490, y: 440, w: 26, h: 30, world: 1, hp: 2, drop: true }
    ],
    terminals: [
      {
        id: 'c4_mira_log',
        x: 288, y: 380, world: 1,
        title: 'NHẬT KÝ SINH TRẮC // NHỊP TIM THỨ HAI',
        effects: { stats: { truth: 1 }, flags: { read_second_heartbeat: true } },
        text:
          'GIÁM SÁT SINH TRẮC // CƠ SỞ PARALLAX\n\nSố nhịp tim đo được: 2.\nSố chủ thể đã đăng ký: 1.\n\nNhịp tim thứ hai không có trong danh sách nào. Nó xuất hiện từ lần thử thứ tư và lúc nào cũng ở gần Chủ thể 01, cách một cánh cửa, cách một thế giới.\n\nECHO đã nhiều lần đánh dấu nó là "nhiễu". Nhưng nhiễu thì không đập theo nhịp tim của người khác.'
      }
    ],
    hint: 'BÓNG LẠC DỊCH CHUYỂN GIỮA HAI THẾ GIỚI // CHỈ BỊ THƯƠNG KHI Ở CÙNG THẾ GIỚI VỚI BẠN'
  },

  /* ======================= CHAPTER 5 ======================= */
  {
    enemies: [],
    heals: [
      { id: 'c5_h1', x: 300, y: 500, world: 0 },
      { id: 'c5_h2', x: 780, y: 500, world: 0 }
    ],
    crystals: [
      { id: 'c5_cr1', x: 308, y: 440, w: 26, h: 30, world: 0, hp: 2, drop: true },
      { id: 'c5_cr2', x: 348, y: 410, w: 26, h: 30, world: 1, hp: 2, drop: true }
    ],
    boss: {
      trigger: 'seals',
      opensGate: false,
      introDialogue: 'warden_intro',
      outroDialogue: 'warden_down',
      def: { id: 'boss_warden', type: 'warden', x: 770, y: 250, world: 0 }
    },
    hint: 'QUẢN NGỤC DỊCH CHUYỂN GIỮA HAI THẾ GIỚI // NHẤN E ĐỂ ĐUỔI THEO'
  }
]

// Normalised extras for one chapter (vault repair stations folded into heals).
export function getExtras(index) {
  const e = encounters[index] || {}
  return {
    ...e,
    enemies: e.enemies || [],
    heals: [...(e.heals || []), ...(e.vaultHeal ? [e.vaultHeal] : [])],
    crystals: e.crystals || [],
    crates: e.crates || [],
    plates: e.plates || [],
    doors: e.doors || [],
    solids: e.solids || [],
    terminals: e.terminals || []
  }
}
