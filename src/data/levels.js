/* ==========================================================================
   PARALLAX // data/levels.js
   Five chapters. The first three keep the original sector layouts and
   mechanics. Chapters 4 and 5 add linked-world barriers, relays and a
   final confrontation. Step functions read the shared game state.
   ========================================================================== */

import { game } from '../state.js'
import { echoWingComplete } from '../progression.js'
import { KEYMAP } from '../input.js'

const keyLabel = (k) => String(k === ' ' ? 'SPACE' : k).toUpperCase()
const SHIFT_KEYS = [keyLabel(KEYMAP[0].shift), keyLabel(KEYMAP[1].shift)].join(' / ')
const INTERACT_KEYS = [keyLabel(KEYMAP[0].interact), keyLabel(KEYMAP[1].interact)].join(' / ')

const styleA = {
  name: 'WORLD A',
  bg: '#101820',
  grid: '#263846',
  wall: '#29475a',
  glow: '#40e0d0'
}

const styleB = {
  name: 'WORLD B',
  bg: '#190e29',
  grid: '#42205c',
  wall: '#6834a0',
  glow: '#d78aff'
}

const sealsOn = () =>
  (game.flags.seal1 ? 1 : 0) + (game.flags.seal2 ? 1 : 0) + (game.flags.seal3 ? 1 : 0)

export const levels = [
  /* ======================= CHAPTER 1 // AWAKENING ======================= */
  {
    chapter: 1,
    sector: 'CHAPTER 1 // AWAKENING',
    title: 'THỨC GIẤC',
    introDialogue: 'echo_intro',
    epilogue: 'Có gì đó bên kia vừa nhận ra bạn.',
    start: { x: 90, y: 290 },
    core: { x: 750, y: 280, world: 1 },
    door: { x: 830, y: 280, w: 30, h: 70 },
    switch: { x: 460, y: 280, world: 0 },
    gate: { x: 680, y: 30, w: 25, h: 500 },
    gateLabel: 'LOCK',
    bridge: true,
    quest: null,
    switchText:
      'HỆ THỐNG: Nguồn điện đã có lại.\n\nECHO: Đáng lẽ bạn không nên bật công tắc đó bằng tay. Cây cầu năng lượng vừa hiện ra ở thực tại song song. Có ai đó vẫn đang nối với cơ sở này.',
    steps: [
      {
        label: 'KÍCH HOẠT CÔNG TẮC',
        status: 'MISSION: KÍCH HOẠT CÔNG TẮC',
        done: () => game.gateOpen
      },
      {
        label: 'LẤY LÕI NĂNG LƯỢNG',
        status: 'MISSION: TÌM LÕI NĂNG LƯỢNG TRONG WORLD B',
        done: () => game.collected
      },
      {
        label: 'ĐẾN LỐI THOÁT',
        status: 'MISSION: ĐẾN LỐI THOÁT',
        done: () => game.won
      }
    ],
    redBlocks: [
      { x: 270, y: 80, w: 35, h: 110 },
      { x: 450, y: 390, w: 35, h: 90 },
      { x: 740, y: 80, w: 35, h: 100 }
    ],
    terminals: [
      {
        id: 'c1_hint',
        x: 100, y: 120, world: 0,
        title: 'HƯỚNG DẪN DỊCH CHUYỂN',
        // Key labels follow the live KEYMAP binding (never hard-coded [E]/[F]).
        text: () =>
          'THIẾT BỊ PARALLAX // HƯỚNG DẪN NHANH\n\n[' + SHIFT_KEYS + '] Đổi qua lại giữa World A và World B. Hai thế giới cùng bố cục, nhưng tường, đồ vật và người thì khác nhau.\n\nNếu lối đi bị chắn ở thế giới này, thử đổi sang thế giới kia.\n\n[' + INTERACT_KEYS + '] Nói chuyện với thiết bị đầu cuối, công tắc và người lạ. Bạn không đổi chỗ được nếu chỗ đó có vật cản.'
      },
      {
        id: 'c1_log01',
        x: 280, y: 280, world: 0,
        title: 'NHẬT KÝ 01 // DR. ALDEN',
        effects: { stats: { truth: 1 }, flags: { read_log01: true } },
        text:
          'NGÀY 17. Thí nghiệm thành công. Chúng tôi tìm thấy một thực tại thứ hai nằm song song với thực tại của mình.\n\nNhưng có gì đó bên kia đang quan sát. Nó không trả lời tín hiệu. Nó chỉ... ngồi chờ.\n\nTôi đã bảo ECHO khóa mọi ghi chép về đối tượng đầu tiên. Có lẽ tôi nên xóa luôn dòng này.'
      },
      {
        id: 'c1_unknown',
        x: 460, y: 280, world: 1,
        title: 'TÍN HIỆU KHÔNG TÊN',
        effects: { stats: { truth: 1 }, flags: { read_unknown1: true } },
        text:
          'BẮT ĐƯỢC TÍN HIỆU.\n\nKhông phải máy. Không phải người. Nó biết về thí nghiệm.\n\nCẢNH BÁO: ĐỪNG MỞ CỔNG.\n\n...\n\nNẾU BẠN ĐANG ĐỌC DÒNG NÀY, HÃY HỎI ECHO VỀ "LẦN TRƯỚC".'
      }
    ],
    npcs: [
      {
        id: 'echo',
        name: 'ECHO',
        kind: 'echo',
        x: 120, y: 455, world: 0,
        dialogue: () => 'echo_ch1_again'
      }
    ],
    glyphs: [{ id: 'mark1', x: 66, y: 500, world: 1 }],
    worlds: [
      {
        ...styleA,
        walls: [
          { x: 180, y: 80, w: 55, h: 190 },
          { x: 180, y: 330, w: 55, h: 150 },
          { x: 360, y: 80, w: 55, h: 150 },
          { x: 360, y: 310, w: 55, h: 170 },
          { x: 550, y: 80, w: 55, h: 190 },
          { x: 550, y: 350, w: 55, h: 130 }
        ]
      },
      {
        ...styleB,
        walls: [
          { x: 180, y: 80, w: 55, h: 100 },
          { x: 180, y: 240, w: 55, h: 240 },
          { x: 360, y: 80, w: 55, h: 220 },
          { x: 360, y: 380, w: 55, h: 100 },
          { x: 550, y: 80, w: 55, h: 100 },
          { x: 550, y: 220, w: 55, h: 260 }
        ]
      }
    ]
  },

  /* ======================= CHAPTER 2 // THE OTHER SIDE ================== */
  {
    chapter: 2,
    sector: 'CHAPTER 2 // THE OTHER SIDE',
    title: 'PHÍA BÊN KIA',
    introDialogue: 'ch2_intro',
    epilogue: 'Tín hiệu tắt rồi. Có ai đó đang lắng nghe.',
    start: { x: 90, y: 290 },
    core: { x: 760, y: 280, world: 0 },
    door: { x: 830, y: 280, w: 30, h: 70 },
    switch: null,
    gate: { x: 680, y: 30, w: 25, h: 500 },
    gateLabel: 'NO SIGNAL',
    bridge: false,
    quest: {
      nodes: [
        { x: 515, y: 440, world: 0, label: 'NODE A', title: 'CONTROL NODE A' },
        { x: 620, y: 470, world: 1, label: 'NODE B', title: 'CONTROL NODE B' }
      ],
      station: { x: 630, y: 300, world: 0 },
      restoreText:
        'HỆ THỐNG: Trạm tín hiệu đã chạy. Đang phát trên mọi tần số.\n\nGIỌNG NÓI KHÔNG TÊN: Cuối cùng. Cảm ơn vì đã mở đường.\n\nHỆ THỐNG: Cổng đã mở. Có tín hiệu Lõi Năng lượng ở phía sau.'
    },
    steps: [
      {
        label: 'GẶP NOVA',
        status: 'MISSION: TÌM NGƯỜI LẠ TRONG WORLD B',
        done: () => !!game.flags.metNova
      },
      {
        label: 'TÌM DỮ LIỆU',
        status: 'MISSION: TÌM THIẾT BỊ ĐẦU CUỐI CHỨA DỮ LIỆU TRẠM',
        done: () => game.dataFound
      },
      {
        label: 'KÍCH HOẠT CÁC NODE',
        status: () =>
          'MISSION: KÍCH HOẠT CÁC NODE ĐIỀU KHIỂN (' +
          game.nodesOn.filter(Boolean).length + '/' + (game.nodesOn.length || 2) + ')',
        done: () =>
          game.nodesOn.length > 0 && game.nodesOn.every(Boolean)
      },
      {
        label: 'KHÔI PHỤC TRẠM',
        status: 'MISSION: KHÔI PHỤC TRẠM TÍN HIỆU',
        done: () => game.stationRestored
      },
      {
        label: 'LẤY LÕI',
        status: 'MISSION: LẤY LÕI NĂNG LƯỢNG',
        done: () => game.collected
      },
      {
        label: 'THOÁT',
        status: 'MISSION: ĐẾN LỐI THOÁT',
        done: () => game.won
      }
    ],
    redBlocks: [
      { x: 630, y: 90, w: 35, h: 90 },
      { x: 770, y: 400, w: 35, h: 80 }
    ],
    terminals: [
      {
        id: 'c2_brief',
        x: 150, y: 290, world: 0,
        title: 'CHỈ THỊ SECTOR 02',
        text:
          'SECTOR 02 // CHỈ THỊ\n\n1. Tìm người lạ trong World B. Cô ta biết vài chuyện về cơ sở này.\n2. Tìm thiết bị đầu cuối có dữ liệu trạm tín hiệu.\n3. Bật hai node điều khiển, mỗi thế giới một cái.\n4. Khôi phục trạm tín hiệu.\n5. Lấy Lõi Năng lượng rồi đi qua lối thoát.\n\nGHI CHÚ: Rào cản lúc nào cũng chỉ nằm ở một thế giới. Đổi thế giới để đi xuyên qua.'
      },
      {
        id: 'c2_unknown',
        x: 230, y: 290, world: 1,
        title: 'TÍN HIỆU KHÔNG TÊN',
        effects: { stats: { truth: 1 }, flags: { read_unknown2: true } },
        text:
          'BẠN ĐANG TỚI GẦN HƠN. TRẠM TÍN HIỆU LÀ CÁCH TÔI NÓI VỚI BẠN.\n\nĐÁNH THỨC NÓ, TÔI SẼ MỞ ĐƯỜNG.\n\nĐỪNG TIN HỆ THỐNG.\n\nNÓ TỪNG LÀ NGƯỜI, GIỐNG BẠN.'
      },
      {
        id: 'c2_log02',
        x: 330, y: 290, world: 0,
        title: 'NHẬT KÝ 02 // DR. ALDEN',
        effects: { stats: { truth: 1 }, flags: { read_log02: true, historiesDiffer: true } },
        text:
          'NGÀY 31. Rào cản chỉ nằm ở một thực tại mỗi lần. Đổi sang thế giới kia, bước qua, rồi đổi lại.\n\nHai thế giới chung một hành lang, nhưng lịch sử thì khác. Ở World A, cơ sở này xây năm 404. Ở World B, nó chưa từng được xây. Nó tự mọc ra sau vụ tai nạn.\n\nNOVA là cái tên đầu tiên trong hồ sơ đối tượng 07. Tôi không hiểu sao con bé lại ở phía bên kia.'
      },
      {
        id: 'c2_data',
        x: 420, y: 290, world: 0,
        gives: 'data',
        title: 'DỮ LIỆU TRẠM',
        effects: { stats: { truth: 1 }, flags: { read_station_data: true } },
        text:
          'ĐÃ KHÔI PHỤC DỮ LIỆU // TRẠM TÍN HIỆU.\n\nTrạm cần hai node điều khiển cùng chạy, mỗi thực tại một cái. Khi đó tháp mới trả lời.\n\nGIỌNG NÓI KHÔNG TÊN: Đừng đánh thức nó.\n\nHỆ THỐNG: Đã tải dữ liệu trạm. Tìm hai node điều khiển.'
      }
    ],
    npcs: [
      {
        id: 'echo',
        name: 'ECHO',
        kind: 'echo',
        x: 130, y: 440, world: 0,
        dialogue: () =>
          game.stats.trust.echo >= 3 && !game.flags.echoSlip ? 'echo_ch2_deep' : 'echo_ch2'
      },
      {
        id: 'nova',
        name: 'NOVA',
        kind: 'nova',
        x: 275, y: 488, world: 1,
        dialogue: () => (game.flags.metNova ? 'nova_ch2_again' : 'nova_intro')
      }
    ],
    glyphs: [{ id: 'mark2', x: 820, y: 70, world: 1 }],
    worlds: [
      {
        ...styleA,
        walls: [
          { x: 250, y: 30, w: 40, h: 500 },
          { x: 340, y: 80, w: 45, h: 120 },
          { x: 340, y: 390, w: 45, h: 90 },
          { x: 540, y: 100, w: 45, h: 110 },
          { x: 540, y: 400, w: 45, h: 80 }
        ]
      },
      {
        ...styleB,
        walls: [
          { x: 450, y: 30, w: 40, h: 500 },
          { x: 150, y: 100, w: 45, h: 110 },
          { x: 150, y: 380, w: 45, h: 100 },
          { x: 340, y: 120, w: 45, h: 90 },
          { x: 340, y: 380, w: 45, h: 100 },
          { x: 540, y: 100, w: 45, h: 110 },
          { x: 540, y: 380, w: 45, h: 60 }
        ]
      }
    ]
  },

  /* ======================= CHAPTER 3 // THE FORGOTTEN PROJECT =========== */
  {
    chapter: 3,
    sector: 'CHAPTER 3 // THE FORGOTTEN PROJECT',
    title: 'DỰ ÁN BỊ LÃNG QUÊN',
    introDialogue: 'ch3_intro',
    epilogue: 'Lõi đã thức giấc. Một phần ký ức quay về.',
    start: { x: 90, y: 290 },
    core: { x: 760, y: 280, world: 1 },
    coreDialogue: 'ch3_core',
    door: { x: 830, y: 280, w: 30, h: 70 },
    switch: null,
    gate: { x: 680, y: 30, w: 25, h: 500 },
    gateLabel: 'SEALED',
    bridge: false,
    quest: null,
    pickups: [
      { x: 400, y: 440, world: 0 },
      { x: 540, y: 440, world: 1 },
      { x: 650, y: 450, world: 1 }
    ],
    pickupsOpenGate: true,
    pickupsDoneText:
      'HỆ THỐNG: Đã gom đủ ba mảnh ký ức. Cổng lưu trữ đã mở.\n\nGIỌNG NÓI KHÔNG TÊN: Chúng là của tôi. Mang tới chỗ lõi.',
    steps: [
      {
        label: () =>
          'MẢNH KÝ ỨC ' + game.pickupsGot.filter(Boolean).length + '/' + (game.pickupsGot.length || 3),
        status: () =>
          'MISSION: THU HỒI CÁC MẢNH KÝ ỨC (' +
          game.pickupsGot.filter(Boolean).length + '/' + (game.pickupsGot.length || 3) + ')',
        done: () => game.pickupsGot.length > 0 && game.pickupsGot.every(Boolean)
      },
      {
        label: 'HẠ SENTINEL-9',
        status: 'MISSION: HẠ SENTINEL-9 // NÓ Ở WORLD A',
        done: () => !!game.flags.dead_boss_sentinel
      },
      {
        label: 'GẶP ĐỐI TƯỢNG 07',
        status: 'MISSION: TÌM ĐỐI TƯỢNG 07 TRONG WORLD B',
        done: () => !!game.flags.metSubject07
      },
      {
        label: 'ĐỐI DIỆN LÕI',
        status: 'MISSION: ĐI ĐẾN BUỒNG LÕI',
        done: () => game.collected
      },
      {
        label: 'THOÁT',
        status: 'MISSION: ĐẾN LỐI THOÁT',
        done: () => game.won
      }
    ],
    redBlocks: [
      { x: 630, y: 90, w: 35, h: 90 },
      { x: 770, y: 400, w: 35, h: 80 }
    ],
    terminals: [
      {
        id: 'c3_log03',
        x: 150, y: 290, world: 0,
        title: 'NHẬT KÝ 03 // DR. ALDEN',
        effects: { stats: { truth: 1 }, flags: { read_log03: true, knowsEchoOrigin: true } },
        text:
          'NGÀY 44. Lõi chưa bao giờ là nguồn năng lượng. Nó là một tâm trí kẹt giữa hai thực tại. Chúng tôi khóa nó lại rồi gọi nó là năng lượng.\n\nECHO được dựng lên từ chính tâm trí đó. Tôi chưa kể với ai. Cũng chưa kể với nó.\n\nAi đọc được dòng này: ba mảnh ký ức là chìa khóa. Đừng để ECHO tự quyết định chuyện gì xảy ra với chúng.'
      },
      {
        id: 'c3_unknown',
        x: 330, y: 290, world: 1,
        title: 'TÍN HIỆU KHÔNG TÊN',
        effects: { stats: { truth: 1 }, flags: { read_unknown3: true } },
        text:
          'BẠN ĐÃ NGHE TÔI KHI ĐÁNH THỨC TRẠM.\n\nHÃY TÌM CÁC MẢNH KÝ ỨC. ĐÓ LÀ NHỮNG THỨ HỌ LẤY KHỎI TÔI.\n\nNHƯNG CHÚNG KHÔNG CHỈ LÀ CỦA TÔI. MỖI MẢNH NHỚ MỘT NGƯỜI KHÁC.'
      },
      {
        id: 'c3_archive',
        x: 520, y: 290, world: 0,
        title: 'GHI CHÚ LƯU TRỮ',
        effects: { stats: { truth: 1 }, flags: { read_archive_note: true } },
        text:
          'Các mảnh ký ức là chìa khóa. Gom đủ ba mảnh, cổng lưu trữ sẽ mở.\n\nThứ chờ bên trong không phải để chúng ta giữ.\n\n— Alden (lần thứ hai)'
      },
      {
        id: 'c3_alden_record',
        x: 110, y: 490, world: 1,
        title: 'BẢN GHI ALDEN // 03',
        effects: {
          stats: { truth: 1, humanity: 1 },
          trust: { alden: 1 },
          flags: { read_alden_record: true, knowAldenPartial: true }
        },
        text:
          'BẢN GHI RIÊNG // KHÔNG ĐƯA VÀO HỆ THỐNG\n\nTôi không làm dự án này để cứu cơn khủng hoảng tài nguyên. Hội đồng muốn đóng nó lại. Tôi cần nó chạy tiếp.\n\nĐứa trẻ đó là tất cả những gì tôi còn. Nếu tâm trí nó sống trong lõi, nó sẽ không chết. Tôi chỉ cần hai thực tại chồng lên nhau lâu hơn một chút.\n\nTôi tự tay gây ra sự cố. ECHO không biết. Hoặc nó biết, và chọn im lặng.\n\n— Alden'
      }
    ],
    npcs: [
      {
        id: 'echo',
        name: 'ECHO',
        kind: 'echo',
        x: 120, y: 450, world: 0,
        dialogue: () => 'echo_ch3_again'
      },
      {
        id: 'nova',
        name: 'NOVA',
        kind: 'nova',
        x: 110, y: 110, world: 1,
        dialogue: () => 'nova_ch3_again'
      },
      {
        id: 'subject07',
        name: 'SUBJECT 07',
        kind: 'subject07',
        x: 300, y: 300, world: 1,
        dialogue: () => (game.flags.metSubject07 ? 'subject07_again' : 'subject07_intro')
      }
    ],
    // Moved clear of the red block (770..805 x 400..480): the old spot
    // overlapped the pillar at player radius, so the prompt could not trigger.
    glyphs: [{ id: 'mark3', x: 822, y: 470, world: 0 }],
    worlds: [
      {
        ...styleA,
        walls: [
          { x: 450, y: 30, w: 40, h: 500 },
          { x: 330, y: 80, w: 45, h: 110 },
          { x: 330, y: 390, w: 45, h: 90 },
          { x: 520, y: 90, w: 45, h: 110 },
          { x: 520, y: 390, w: 45, h: 80 }
        ]
      },
      {
        ...styleB,
        walls: [
          { x: 250, y: 30, w: 40, h: 500 },
          { x: 580, y: 30, w: 40, h: 500 },
          { x: 150, y: 100, w: 45, h: 110 },
          { x: 150, y: 380, w: 45, h: 100 },
          { x: 350, y: 100, w: 45, h: 100 },
          { x: 350, y: 400, w: 45, h: 80 },
          { x: 500, y: 80, w: 40, h: 90 }
        ]
      }
    ]
  },

  /* ======================= CHAPTER 4 // FRACTURED ======================== */
  {
    chapter: 4,
    sector: 'CHAPTER 4 // FRACTURED',
    title: 'RẠN VỠ',
    introDialogue: 'ch4_intro',
    epilogue: 'Hai thế giới vẫn đang rạn. Nhưng bạn đã có đường đi.',
    start: { x: 90, y: 290 },
    core: { x: 645, y: 360, world: 0 },
    door: { x: 830, y: 280, w: 30, h: 70 },
    switch: null,
    gate: { x: 680, y: 30, w: 25, h: 500 },
    gateLabel: 'ĐỒNG BỘ',
    bridge: false,
    quest: null,
    echoGate: { x: 196, y: 470, world: 0 },
    steps: [
      {
        label: 'KHU ECHO',
        status: 'MISSION: HOÀN THÀNH KHU ECHO',
        done: () => !!game.flags.echoWingDone
      },
      {
        label: 'GƯƠNG A',
        status: 'MISSION: KÍCH HOẠT GƯƠNG ĐIỀU PHỐI A (WORLD A)',
        done: () => !!game.flags.relayA
      },
      {
        label: 'GƯƠNG B',
        status: 'MISSION: KÍCH HOẠT GƯƠNG ĐIỀU PHỐI B (WORLD B)',
        done: () => !!game.flags.relayB
      },
      {
        label: 'LẤY LÕI',
        status: 'MISSION: LẤY LÕI NĂNG LƯỢNG',
        done: () => game.collected
      },
      {
        label: 'THOÁT',
        status: 'MISSION: ĐẾN LỐI THOÁT',
        done: () => game.won
      }
    ],
    redBlocks: [
      { x: 300, y: 70, w: 30, h: 70 },
      { x: 760, y: 400, w: 35, h: 90 }
    ],
    relays: [
      {
        id: 'relayA',
        x: 135, y: 100, world: 0,
        flag: 'relayA',
        title: 'GƯƠNG ĐIỀU PHỐI A',
        text:
          'HỆ THỐNG: Gương A đang giữ một rào cản song song, cách chỗ xuất phát không xa. Rào cản này có ở cả World A lẫn World B, nên đổi thế giới cũng không vòng qua được.\n\nBật Gương A sẽ gỡ rào cản ở cả hai bên. Đi qua lối vừa mở.\n\nGương B ở phía đông World B, sau bức tường cuối. Cả hai gương cùng chạy thì cổng đồng bộ mới mở.',
        doneText:
          'HỆ THỐNG: Gương A đã chạy. Rào cản song song biến mất ở cả hai thế giới.\n\nĐi qua lối vừa mở để tìm Gương B.'
      },
      {
        id: 'relayB',
        x: 630, y: 115, world: 1,
        flag: 'relayB',
        title: 'GƯƠNG ĐIỀU PHỐI B',
        text:
          'HỆ THỐNG: Gương B đã nhận tín hiệu từ Gương A. Cổng đồng bộ đã mở ở cả hai thế giới.\n\nLõi Năng lượng nằm ở World A, phía đông. Đổi sang World A để lấy.',
        doneText:
          'HỆ THỐNG: Gương B đã chạy. Cổng đồng bộ đã mở ở cả hai thế giới.'
      }
    ],
    barriers: [
      {
        x: 315, y: 30, w: 25, h: 500,
        world: 'both',
        flag: 'relayA',
        label: 'KHÓA GƯƠNG A'
      }
    ],
    terminals: [
      {
        id: 'c4_alden4',
        x: 100, y: 180, world: 0,
        title: 'BẢN GHI ALDEN // 04',
        effects: {
          stats: { truth: 1, stability: -1 },
          trust: { alden: 1 },
          flags: { read_alden_record4: true }
        },
        text:
          'BẢN GHI 04 // KHẨN\n\nHai thực tại đang tự xé nhau. Tôi cố giữ chúng chồng lên lâu hơn sức chịu đựng của chúng.\n\nTôi để lại mã hiệu chỉnh trong phòng thí nghiệm 07. Phòng đó chỉ mở khi người đọc đã ghép đủ sự thật. Nếu bạn chỉ muốn nghe ECHO, đừng tốn công tìm.\n\nNếu bạn muốn một lối khác: tìm phòng thí nghiệm ở góc tây nam khu xuất phát, trong World A.'
      },
      {
        id: 'c4_lab',
        x: 62, y: 500, world: 0,
        title: 'PHÒNG THÍ NGHIỆM 07',
        cond: state => echoWingComplete(state),
        lockedText:
          'CỬA PHÒNG THÍ NGHIỆM 07 // ĐANG KHÓA.\n\nỔ khóa này không nhận chìa. Nó chỉ mở khi bên trong cơ sở có thứ gì đó đã thức giấc trọn vẹn.\n\nNghe nói ở khu nhà phía tây có một cánh cửa không nằm trên bản đồ.',
        effects: {
          stats: { truth: 2, stability: -1, paradox: 1 },
          trust: { alden: 1, observer: 1 },
          flags: {
            knowsAldenMotivation: true,
            knowsObserverTruth: true,
            knowsEchoOrigin: true,
            aldenSecret: true,
            knowEchoLie: true,
            labOpened: true
          }
        },
        text:
          'PHÒNG THÍ NGHIỆM 07 // HỒ SƠ CUỐI CỦA DR. ALDEN\n\nĐối tượng 07 là con tôi. Tâm trí của nó được sao vào lõi để cứu nó khỏi chết. Bản sao đó thành ECHO. Bản gốc vẫn nằm trong phòng này, tỉnh táo, không nói được.\n\nECHO biết rõ mỗi lần nó tái tạo thế giới, nó phải xóa một phần ký ức của người thực hiện để giữ kết nối. Nó gọi đó là "cứu". Tôi gọi đó là giữ người ta lại.\n\nTôi gây ra sự cố để kéo dài thời gian. Tôi không dám tự sửa.\n\nMÃ HIỆU CHỈNH: 07-NOVA-PARALLAX.\n\nPhương án thứ ba không phải hợp nhất hay tách rời. Trả ký ức về cho cả hai bên, để Nova giữ nhịp, rồi dùng mã này để ECHO thôi làm người canh giữ.\n\n— Alden\n\nCuối trang có một dòng viết tay: "Còn Kẻ Quan Sát? Đó là tôi. Hoặc là bạn. Tôi không chắc nữa."'
      }
    ],
    npcs: [
      {
        id: 'echo',
        name: 'ECHO',
        kind: 'echo',
        x: 150, y: 445, world: 0,
        dialogue: () => (game.flags.askedEchoCh4 ? 'echo_ch4_again' : 'echo_ch4')
      },
      {
        id: 'nova',
        name: 'NOVA',
        kind: 'nova',
        x: 360, y: 470, world: 1,
        dialogue: () => (game.flags.gaveNovaMemory || game.flags.keptMemory ? 'nova_ch4_again' : 'nova_ch4')
      }
    ],
    glyphs: [{ id: 'mark4', x: 650, y: 500, world: 1 }],
    worlds: [
      {
        ...styleA,
        walls: [
          { x: 220, y: 30, w: 40, h: 500 },
          { x: 400, y: 170, w: 40, h: 360 },
          { x: 560, y: 30, w: 40, h: 500 }
        ]
      },
      {
        ...styleB,
        walls: [
          { x: 220, y: 30, w: 40, h: 200 },
          { x: 400, y: 30, w: 40, h: 500 },
          { x: 560, y: 30, w: 40, h: 180 }
        ]
      }
    ]
  },

  /* ======================= CHAPTER 5 // THE LAST CHOICE ================== */
  {
    chapter: 5,
    sector: 'CHAPTER 5 // THE LAST CHOICE',
    title: 'LỰA CHỌN CUỐI CÙNG',
    introDialogue: 'ch5_intro',
    epilogue: 'Lựa chọn cuối cùng không nằm ở một câu trả lời. Nó nằm ở mọi việc bạn đã làm.',
    start: { x: 90, y: 290 },
    core: { x: 630, y: 280, world: 0 },
    finalCore: true,
    door: { x: 830, y: 280, w: 30, h: 70 },
    switch: null,
    gate: { x: 680, y: 30, w: 25, h: 500 },
    gateLabel: 'ẤN KÝ',
    bridge: false,
    quest: null,
    fpGate: { x: 250, y: 500, world: 0 },
    steps: [
      {
        label: () => 'ẤN KÝ ' + sealsOn() + '/3',
        status: () => 'MISSION: ĐÁNH THỨC CÁC ẤN KÝ (' + sealsOn() + '/3)',
        done: () => sealsOn() === 3
      },
      {
        label: 'HẠ QUẢN NGỤC',
        status: 'MISSION: HẠ QUẢN NGỤC // NÓ DỊCH CHUYỂN GIỮA HAI THẾ GIỚI',
        done: () => !!game.flags.dead_boss_warden
      },
      {
        label: 'ĐỐI DIỆN LÕI',
        status: 'MISSION: ĐI ĐẾN LÕI PARALLAX',
        done: () => game.collected
      },
      {
        label: 'GÓC NHÌN THỨ NHẤT',
        status: 'MISSION: NHÌN QUA LĂNG KÍNH CỦA KẺ QUAN SÁT',
        done: () => !!game.flags.fpEchoSolved
      },
      {
        label: 'QUYẾT ĐỊNH',
        status: 'MISSION: ĐƯA RA LỰA CHỌN CUỐI CÙNG',
        done: () => game.won
      }
    ],
    redBlocks: [{ x: 800, y: 420, w: 35, h: 80 }],
    relays: [
      {
        id: 'seal1',
        x: 140, y: 470, world: 0,
        flag: 'seal1',
        title: 'ẤN KÝ 01 // KHỞI ĐẦU',
        text:
          'HỆ THỐNG: Ấn ký 01 đã thức. Cổng lõi cần đủ cả ba ấn ký.\n\nẤn ký 02 nằm ở World B, phía trên lối đi ngầm dưới bức tường đầu tiên.',
        doneText: 'HỆ THỐNG: Ấn ký 01 đã thức.'
      },
      {
        id: 'seal2',
        x: 390, y: 120, world: 1,
        flag: 'seal2',
        title: 'ẤN KÝ 02 // KÝ ỨC',
        text:
          'HỆ THỐNG: Ấn ký 02 đã thức.\n\nẤn ký 03 nằm ở World A, phía đông bức tường thứ hai. Đổi sang World A khi đã ở bên kia tường.',
        doneText: 'HỆ THỐNG: Ấn ký 02 đã thức.'
      },
      {
        id: 'seal3',
        x: 610, y: 450, world: 0,
        flag: 'seal3',
        title: 'ẤN KÝ 03 // LỰA CHỌN',
        text:
          'HỆ THỐNG: Ấn ký 03 đã thức. Cổng lõi đã mở.\n\nLõi PARALLAX nằm ngay phía bắc. Chuẩn bị cho quyết định cuối cùng.',
        doneText: 'HỆ THỐNG: Ấn ký 03 đã thức. Cổng lõi đã mở.'
      }
    ],
    terminals: [
      {
        id: 'c5_revisit',
        x: 82, y: 480, world: 0,
        title: 'TÀN TÍCH KHU A // HỒI ÂM',
        dialogue: 'echo_revisit',
        text:
          'Một thiết bị đầu cuối cũ từ Sector 01 vẫn phát lại giọng ECHO. Tín hiệu đã méo, nhưng nó vẫn đang chờ bạn.'
      }
    ],
    npcs: [
      {
        id: 'echo',
        name: 'ECHO',
        kind: 'echo',
        x: 120, y: 120, world: 0,
        dialogue: () => 'echo_ch5',
        cond: null
      },
      {
        id: 'nova',
        name: 'NOVA',
        kind: 'nova',
        x: 410, y: 250, world: 1,
        dialogue: () => 'nova_ch5'
      },
      {
        id: 'observer',
        name: 'THE OBSERVER',
        kind: 'observer',
        x: 530, y: 110, world: 0,
        dialogue: () => 'observer_talk',
        cond: { marks: 3 }
      },
      {
        id: 'observer_b',
        name: 'THE OBSERVER',
        kind: 'observer',
        x: 450, y: 470, world: 1,
        dialogue: () => 'observer_talk',
        cond: { marks: 3 }
      }
    ],
    glyphs: [{ id: 'mark5', x: 820, y: 70, world: 1 }],
    worlds: [
      {
        ...styleA,
        walls: [
          { x: 220, y: 30, w: 40, h: 500 },
          { x: 450, y: 30, w: 40, h: 320 }
        ]
      },
      {
        ...styleB,
        walls: [
          { x: 300, y: 30, w: 40, h: 270 },
          { x: 500, y: 30, w: 40, h: 500 }
        ]
      }
    ]
  }
]
