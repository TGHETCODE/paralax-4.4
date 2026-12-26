/* ==========================================================================
   PARALLAX v4.1 // settings.js
   Persistent settings (language, graphics quality, CRT scanlines, sound)
   and a small two-language (Tiếng Việt / English) dictionary for the
   interface, HUD, menus, prompts and archive. Story dialogue stays in the
   language the story was written in.
   ========================================================================== */

export const SETTINGS_KEY = 'parallax-settings-v4'

const DEFAULTS = Object.freeze({ lang: 'vi', quality: 'high', crt: true, sound: true, fx: 'full' })

function readStore() {
  try {
    if (typeof localStorage === 'undefined') return null
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null')
  } catch {
    return null
  }
}

function normalize(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  return {
    lang: src.lang === 'en' ? 'en' : 'vi',
    quality: src.quality === 'low' ? 'low' : 'high',
    crt: src.crt !== false,
    sound: src.sound !== false,
    fx: src.fx === 'low' ? 'low' : 'full'
  }
}

export const settings = normalize(readStore())

export function saveSettings() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    }
  } catch {
    // storage is optional; keep the in-memory settings
  }
}

/* -------------------------------------------------------------------------- */
/*  Dictionary                                                                */
/* -------------------------------------------------------------------------- */

const STR = {
  vi: {
    'topbar.coopOn': '2P: BẬT',
    'topbar.coopOff': '2P: TẮT',
    'topbar.save': 'LƯU',
    'topbar.load': 'TẢI',
    'topbar.history': 'LỊCH SỬ',
    'topbar.archive': 'HỒ SƠ',
    'topbar.levels': 'MÀN CHƠI',
    'topbar.menu': 'MENU',
    'topbar.settings': '⚙ CÀI ĐẶT',
    'topbar.coopTitle': 'Bật / tắt người chơi thứ hai',

    'hud.time': 'TIME',
    'hud.core': 'CORE',
    'hud.missionComplete': 'MISSION COMPLETE!',
    'hud.missionExit': 'MISSION: ĐẾN LỐI THOÁT',
    'hud.riftCore': 'MISSION: LÕI NĂNG LƯỢNG',
    'hud.riftExit': 'MISSION: ĐẾN LỐI THOÁT',
    'hud.coreChip': 'LÕI',
    'hud.exitChip': 'CỬA THOÁT',
    'hud.spared': 'THA',
    'hud.sparedTitle': 'Tàn ảnh được giải phóng',
    'hud.killed': 'DIỆT',
    'hud.killedTitle': 'Tàn ảnh bị tiêu diệt',
    'hud.bond': 'GẮN KẾT',
    'hud.bondTitle': 'Độ gắn kết của hai người',
    'hud.lost': 'MẤT',
    'hud.down': 'NGÃ',
    'hud.invuln': 'BẤT KHẢ XÂM PHẠM',
    'hud.hardcore': 'HARDCORE',

    'hc.badge': 'HARDCORE',
    'hc.protocol': 'NIGHTMARE PROTOCOL',
    'hc.enraged': 'CUỒNG NỘ',

    'boss.warningTitle': 'DIMENSIONAL PRISON ACTIVATED',
    'boss.warningSub': 'DIMENSIONAL SHIFT: SEALED',
    'boss.chargingTitle': 'DIMENSIONAL PRISON // CHARGING',
    'boss.chargingSub': 'KẾT GIỚI ĐANG HÌNH THÀNH',

    'shift.ready': 'SẴN SÀNG',
    'shift.sealed': 'SEALED',
    'shift.prisonSealed': 'Dimensional Prison đang khóa chuyển thế giới',
    'shift.cooldownTip': 'Đang hồi chuyển thế giới',
    'shift.readyTip': 'Có thể chuyển thế giới',

    'jailer.victoryKicker': 'CINEMATIC EXECUTION COMPLETE',
    'jailer.victoryTitle': 'THE JAILER HAS FALLEN',
    'jailer.victorySub': 'THE PRISON IS NO MORE.',
    'jailer.continueTag': 'VICTORY // EXECUTION',
    'jailer.continueTitle': 'QUẢN NGỤC ĐÃ NGÃ',
    'jailer.continueText': 'THE JAILER HAS FALLEN — THE PRISON IS NO MORE.\n\nNhấn để trở về lối thoát.',
    'jailer.continueBtn': 'QUAY VỀ LỐI THOÁT [R]',

    'footer.p1': 'WASD · SPACE chém · SHIFT lướt · F tương tác · E thế giới',
    'footer.p2': '←↑↓→ · . bắn · / lướt · , tương tác · ; thế giới',
    'footer.retry': 'R : CHƠI LẠI SECTOR',
    'footer.menu': 'ESC : MENU',
    'footer.soundKey': 'M : ÂM THANH',
    'sound.on': 'ÂM THANH: BẬT',
    'sound.off': 'ÂM THANH: TẮT',

    'menu.sub': 'THE FRACTURED REALITY // AWAKENING PROTOCOL',
    'menu.continue': 'TIẾP TỤC',
    'menu.solo': 'CHƠI MỚI // 1 NGƯỜI',
    'menu.coop': 'CHƠI MỚI // 2 NGƯỜI CÙNG MÁY',
    'menu.hardcore': 'HARDCORE // NIGHTMARE',
    'menu.character': 'HỒ SƠ NHÂN VẬT',
    'menu.settings': '⚙ CÀI ĐẶT // NGÔN NGỮ & ĐỒ HỌA',
    'menu.echo': 'KHÁM PHÁ KHU ECHO // GIẢI ĐỐ TÚI ĐỒ',
    'menu.bonds': '♥ HỒ SƠ NHÂN VẬT // TÌNH CẢM',
    'menu.levels': 'MÀN CHƠI // TIẾN TRÌNH',
    'menu.exit': 'THOÁT',
    'menu.exitHint': 'Đang trong trận // nhấn ESC để trở lại',
    'menu.ctl1f': 'xưng thực (khi đủ tích lũy)',
    'menu.ctl2f': 'không có phím xưng thực',
    'menu.kicker': 'DIMENSIONAL CONTAINMENT SYSTEM',
    'menu.hcNote': 'Cực khó: AI nhanh hơn, ít hồi phục hơn, Quản Ngục có thêm giai đoạn.',

    'echo.bonds': '♥ HỒ SƠ NHÂN VẬT',
    'echo.close': 'RỜI KHU ECHO ✕',
    'echo.map': 'BẢN ĐỒ KHU ECHO',
    'echo.inv': 'TÚI ĐỒ',
    'echo.invHint': 'Chọn một món đồ rồi bấm vào cảnh để dùng. Chọn hai món để ghép lại.',
    'echo.speaker': 'KHU ECHO',
    'echo.goalRooms': 'Phòng đã khám phá: {n}/5',
    'echo.goalBonds': 'Kỷ niệm đã thắp: {n}/5',
    'echo.done': '✓ Đã hoàn thành Khu Echo',
    'echo.goalOpen': 'Còn điều gì đó chưa thức giấc.',
    'echo.intro':
      'Bạn bước vào một cánh nhà không có trên bản đồ cơ sở. Không khí lạnh, phảng phất mùi tro và giấy cũ. Có tiếng gì đó rất khẽ, như tiếng thở của một người đã chờ rất lâu.',

    'bonds.open': '♥ HỒ SƠ NHÂN VẬT',
    'bonds.openNote': 'Xem niềm tin và kỷ niệm của 5 nhân vật. Mở kỷ niệm trong Khu Echo.',
    'bonds.title': 'HỒ SƠ NHÂN VẬT // TÌNH CẢM & KỶ NIỆM',
    'bonds.intro':
      'Lựa chọn trong hành trình chính thay đổi Niềm tin của từng người. Trong Khu Echo, bạn có thể tìm món quà và dâng lên Bàn thờ Ký ức để thắp sáng kỷ niệm riêng của họ.',
    'bonds.trust': 'NIỀM TIN',
    'bonds.memoryOn': 'KỶ NIỆM ĐÃ MỞ KHÓA',
    'bonds.memoryLocked': 'KỶ NIỆM CÒN KHÓA',
    'bonds.hint': 'Món quà "{gift}" nằm đâu đó trong Khu Echo. Chọn nó rồi bấm vào Bàn thờ Ký ức ở Đài Quan Sát.',

    'menu.p1Label': 'P1 // Kiếm sĩ',
    'menu.p2Label': 'P2 // Xạ thủ',
    'menu.p1Role': 'Kiếm sĩ',
    'menu.p2Role': 'Xạ thủ',
    'menu.nameAria1': 'Tên người chơi 1',
    'menu.nameAria2': 'Tên người chơi 2',
    'menu.namesHint': 'Tên nhân vật do bạn tự nhập (tối đa 12 ký tự). KAI / MIRA chỉ là tên ví dụ.',
    'menu.ctl1a': 'di chuyển',
    'menu.ctl1b': 'chém (3 nhát liên tiếp, bật lại đạn)',
    'menu.ctl1c': 'lướt (miễn đòn trong chốc lát)',
    'menu.ctl1d': 'tương tác / cứu đồng đội',
    'menu.ctl1e': 'đổi thế giới (1P) · đổi thế giới trong phòng Rift',
    'menu.ctl2a': 'di chuyển',
    'menu.ctl2b': 'bắn (tự ngắm nhẹ)',
    'menu.ctl2c': 'lướt',
    'menu.ctl2d': 'tương tác / cứu đồng đội',
    'menu.ctl2e': 'đổi thế giới (khi không ở phòng Rift)',
    'menu.note':
      '<b>Co-op:</b> mặc định hai người dùng chung một màn hình (riftMode: shared). Trong phòng Phase Rift, màn hình tự chia đôi: P1 giữ World A, P2 giữ World B (riftMode: split).<br>Tay cầm: cắm 1–2 tay cầm rồi nhấn một nút bất kỳ. Cần trái / A chém-bắn / B lướt / X tương tác / Y đổi thế giới.<br>Tàn ảnh ngã xuống có thể bị tiêu diệt hoặc được giải phóng. Bạn chọn cách nào thì câu chuyện đổi theo cách đó.<br>Đánh nhau chỉ có ở vài điểm quan trọng (3 Tàn ảnh đơn độc và 2 boss); phần còn lại là giải đố và khám phá.',
    'menu.pads0': 'Chưa có tay cầm (nhấn một nút trên tay cầm để kết nối).',
    'menu.pads': 'Đã kết nối {n} tay cầm.',

    'gameover.tag': 'ĐỒNG BỘ THẤT BẠI',
    'gameover.title': 'MẤT TÍN HIỆU',
    'gameover.solo': '{p1} ngã xuống rồi. Thử lại nhé: lướt (SHIFT) để né đòn và ghé trạm sửa chữa khi cần.',
    'gameover.coop': 'Cả {p1} và {p2} đều ngã xuống. Thử lại nhé: lướt để né, giữ khoảng cách và cứu nhau khi còn kịp.',
    'gameover.retry': 'THỬ LẠI SECTOR [R]',
    'gameover.load': 'TẢI BẢN LƯU',
    'gameover.menu': 'MENU',

    'dlg.label': 'TRUYỀN TIN MÃ HÓA',
    'dlg.status': 'ĐÃ KẾT NỐI',
    'dlg.hint': '[ SPACE ] ĐÓNG',
    'dlg.hintSkip': '[ SPACE ] BỎ QUA',
    'dlg.hintNext': '[ SPACE ] TIẾP TỤC',
    'dlg.hintChoose': '[ 1 - {n} ] CHỌN',
    'dlg.modeChoose': 'LỰA CHỌN CÓ HẬU QUẢ',
    'dlg.title': 'PARALLAX // THIẾT BỊ ĐẦU CUỐI',
    'cut.hint': 'SPACE // TIẾP TỤC     ESC // BỎ QUA',
    'cut.hintSkip': '[ SPACE ] BỎ QUA DÒNG   [ ESC ] BỎ QUA TẤT CẢ',
    'cut.hintStart': '[ SPACE ] BẮT ĐẦU',
    'cut.hintNext': '[ SPACE ] TIẾP TỤC',

    'ending.newTag': 'HỒ SƠ MỚI',
    'ending.unlockNext': 'MỞ KHÓA CHO LẦN CHƠI SAU',
    'ending.profile': 'HỒ SƠ ĐÃ MỞ: {n}/{total} // PARALLAX ARCHIVE',
    'ending.restart': 'CHƠI LẠI TỪ ĐẦU',
    'ending.checkpoint': 'QUAY LẠI BƯỚC NGOẶT',
    'ending.archive': 'XEM HỒ SƠ KẾT THÚC',

    'modal.close': 'ĐÓNG ✕',
    'modal.historyTitle': 'LỊCH SỬ HỘI THOẠI',
    'modal.archiveTitle': 'HỒ SƠ KẾT THÚC // PARALLAX ARCHIVE',
    'modal.settingsTitle': 'CÀI ĐẶT // NGÔN NGỮ & ĐỒ HỌA',
    'modal.bondsTitle': 'HỒ SƠ NHÂN VẬT // TÌNH CẢM & KỶ NIỆM',
    'modal.levelsTitle': 'MÀN CHƠI // TIẾN TRÌNH & MỞ KHÓA',
    'history.empty': 'Chưa có lời thoại nào. Cứ bắt đầu khám phá đi.',
    'history.chapter': 'CHƯƠNG {n}',

    'archive.intro': 'Đã mở <strong>{n}/{total}</strong> kết thúc. Hồ sơ được lưu trên thiết bị này. Kết thúc nào còn khóa cũng có gợi ý để mở.',
    'archive.routes': 'BẢN ĐỒ NHÁNH KẾT THÚC',
    'archive.routesHint': 'Mỗi nhánh là một hướng để thử. Chơi lại với lựa chọn khác để mở những kết thúc còn lại.',
    'archive.family.light': 'ÁNH SÁNG',
    'archive.family.hold': 'Ở LẠI',
    'archive.family.break': 'VỠ',
    'archive.family.mirage': 'ẢO ẢNH',
    'archive.locked': '??? // CHƯA MỞ KHÓA',
    'archive.lockedShort': 'CHƯA MỞ KHÓA',
    'archive.clueNext': 'GỢI Ý LẦN SAU:',
    'archive.hintUnlock': 'GỢI Ý MỞ KHÓA:',
    'archive.itemClue': 'GỢI Ý LẦN SAU',

    'prompt.read': '[K] ĐỌC',
    'prompt.loadData': '[K] TẢI DỮ LIỆU',
    'prompt.checkLock': '[K] KIỂM TRA KHÓA',
    'prompt.activate': '[K] KÍCH HOẠT',
    'prompt.restore': '[K] KHÔI PHỤC',
    'prompt.talk': '[K] NÓI CHUYỆN',
    'prompt.touch': '[K] CHẠM',
    'prompt.repair': '[K] SỬA CHỮA',
    'prompt.release': '[K] GIẢI PHÓNG  //  CHÉM = TIÊU DIỆT',
    'prompt.revive': 'GIỮ [{k}] ĐỂ CỨU',

    'win.complete': 'SECTOR HOÀN TẤT',
    'win.newRecord': 'KỶ LỤC MỚI!',
    'win.best': 'BEST',
    'win.time': 'TIME',
    'win.next': 'NHẤN ENTER // TIẾP: {title}',
    'win.nextEnd': 'NHẤN ENTER',
    'win.retry': 'NHẤN R ĐỂ CHƠI LẠI SECTOR',

    'rift.objCoreSolo': 'MỤC TIÊU: TÌM LÕI NĂNG LƯỢNG',
    'rift.objCoreCoop': 'MỤC TIÊU: CẢ HAI CÙNG ĐỨNG TRÊN LÕI NĂNG LƯỢNG',
    'rift.objExitSolo': 'MỤC TIÊU: ĐẾN LỐI THOÁT',
    'rift.objExitCoop': 'MỤC TIÊU: CẢ HAI CÙNG ĐỨNG TRÊN LỐI THOÁT',
    'rift.keysSolo': 'WASD di chuyển  ·  E đổi thế giới  ·  F công tắc  ·  R chơi lại',
    'rift.keysCoop': 'P1: WASD + F tương tác   ·   P2: ←↑↓→ + , tương tác   ·   Phím E bị khóa trong vùng phân tách',
    'rift.core': 'LÕI NĂNG LƯỢNG',
    'rift.coreTaken': 'LÕI ĐÃ LẤY',
    'rift.exitActive': 'LỐI THOÁT',
    'rift.exitLocked': 'LỐI THOÁT // KHÓA',

    'set.title': 'CÀI ĐẶT',
    'set.lang': 'Ngôn ngữ',
    'set.langVi': 'Tiếng Việt',
    'set.langEn': 'English',
    'set.langNote': 'Đổi ngôn ngữ cho menu, HUD, gợi ý và hồ sơ kết thúc. Lời thoại và truyện vẫn giữ tiếng Việt.',
    'set.gfx': 'Đồ họa',
    'set.qualityHigh': 'RPG chi tiết (bật)',
    'set.qualityLow': 'Tối giản (tắt chi tiết)',
    'set.qualityNote': 'Chế độ chi tiết vẽ thêm gạch đá, rêu, vết nứt, đuốc và hoa văn cũ. Chế độ tối giản chạy nhẹ hơn.',
    'set.crt': 'Hiệu ứng màn hình CRT',
    'set.crtNote': 'Lớp quét ngang mờ phủ toàn màn hình.',
    'set.sound': 'Âm thanh',
    'set.soundNote': 'Nhạc và hiệu ứng âm thanh tổng hợp trực tiếp trong trình duyệt.',
    'set.fx': 'Cường độ hiệu ứng',
    'set.fxNote': 'Giảm rung màn hình, lóe sáng và hạt để dễ chịu hơn khi chơi lâu.',
    'set.fxFull': 'Đầy đủ',
    'set.fxLow': 'Giảm nhẹ',
    'set.on': 'BẬT',
    'set.off': 'TẮT',
    'set.done': 'XONG',
    'set.savedNote': 'Cài đặt được lưu tự động trên thiết bị này.',

    'toast.saved': 'ĐÃ LƯU TIẾN TRÌNH',
    'toast.saveFail': 'KHÔNG THỂ LƯU',
    'toast.loadFail': 'KHÔNG CÓ BẢN LƯU HỢP LỆ',
    'toast.loaded': 'ĐÃ TẢI BẢN LƯU',
    'toast.checkpoint': 'ĐÃ QUAY LẠI TRƯỚC LỰA CHỌN CUỐI CÙNG',
    'toast.checkpointFail': 'KHÔNG CÒN BƯỚC NGOẶT NÀO ĐỂ QUAY LẠI',
    'toast.soloMode': 'CHẾ ĐỘ 1 NGƯỜI',
    'toast.joinedCoop': '{p2} ĐÃ VÀO CHƠI // CO-OP CÙNG MÁY',
    'toast.joinedRift': '{p2} ĐÃ VÀO CHƠI // CHIA PHA A | B',
    'toast.riftSolo': 'CHẾ ĐỘ 1 NGƯỜI // TỰ ĐỔI THẾ GIỚI BẰNG E',
    'toast.langChanged': 'ĐÃ ĐỔI NGÔN NGỮ // TIẾNG VIỆT'
  },

  en: {
    'topbar.coopOn': '2P: ON',
    'topbar.coopOff': '2P: OFF',
    'topbar.save': 'SAVE',
    'topbar.load': 'LOAD',
    'topbar.history': 'HISTORY',
    'topbar.archive': 'ARCHIVE',
    'topbar.levels': 'LEVELS',
    'topbar.menu': 'MENU',
    'topbar.settings': '⚙ SETTINGS',
    'topbar.coopTitle': 'Turn the second player on / off',

    'hud.time': 'TIME',
    'hud.core': 'CORE',
    'hud.missionComplete': 'MISSION COMPLETE!',
    'hud.missionExit': 'MISSION: REACH THE EXIT',
    'hud.riftCore': 'MISSION: ENERGY CORE',
    'hud.riftExit': 'MISSION: REACH THE EXIT',
    'hud.coreChip': 'CORE',
    'hud.exitChip': 'EXIT',
    'hud.spared': 'SPARED',
    'hud.sparedTitle': 'Remnants set free',
    'hud.killed': 'SLAIN',
    'hud.killedTitle': 'Remnants destroyed',
    'hud.bond': 'BOND',
    'hud.bondTitle': 'Bond between the two players',
    'hud.lost': 'LOST',
    'hud.down': 'DOWN',
    'hud.invuln': 'INVULNERABLE',
    'hud.hardcore': 'HARDCORE',

    'hc.badge': 'HARDCORE',
    'hc.protocol': 'NIGHTMARE PROTOCOL',
    'hc.enraged': 'ENRAGED',

    'boss.warningTitle': 'DIMENSIONAL PRISON ACTIVATED',
    'boss.warningSub': 'DIMENSIONAL SHIFT: SEALED',
    'boss.chargingTitle': 'DIMENSIONAL PRISON // CHARGING',
    'boss.chargingSub': 'THE BARRIER IS FORMING',

    'shift.ready': 'READY',
    'shift.sealed': 'SEALED',
    'shift.prisonSealed': 'Dimensional Prison seals world-shift',
    'shift.cooldownTip': 'World-shift is cooling down',
    'shift.readyTip': 'World-shift is ready',

    'jailer.victoryKicker': 'CINEMATIC EXECUTION COMPLETE',
    'jailer.victoryTitle': 'THE JAILER HAS FALLEN',
    'jailer.victorySub': 'THE PRISON IS NO MORE.',
    'jailer.continueTag': 'VICTORY // EXECUTION',
    'jailer.continueTitle': 'THE JAILER HAS FALLEN',
    'jailer.continueText': 'THE JAILER HAS FALLEN — THE PRISON IS NO MORE.\n\nContinue back to the exit.',
    'jailer.continueBtn': 'RETURN TO THE EXIT [R]',

    'footer.p1': 'WASD · SPACE slash · SHIFT dash · F interact · E world',
    'footer.p2': '←↑↓→ · . shoot · / dash · , interact · ; world',
    'footer.retry': 'R : RETRY SECTOR',
    'footer.menu': 'ESC : MENU',
    'footer.soundKey': 'M : SOUND',
    'sound.on': 'SOUND: ON',
    'sound.off': 'SOUND: OFF',

    'menu.sub': 'THE FRACTURED REALITY // AWAKENING PROTOCOL',
    'menu.continue': 'CONTINUE',
    'menu.solo': 'NEW GAME // 1 PLAYER',
    'menu.hardcore': 'HARDCORE // NIGHTMARE',
    'menu.character': 'CHARACTER',
    'menu.exit': 'EXIT',
    'menu.exitHint': 'In a run // press ESC to return',
    'menu.ctl1f': 'True Awakening (when charged)',
    'menu.ctl2f': 'no awakening key',
    'menu.kicker': 'DIMENSIONAL CONTAINMENT SYSTEM',
    'menu.hcNote': 'Extreme: faster AI, less healing, extra Warden phases.',
    'menu.coop': 'NEW GAME // 2 PLAYERS LOCAL',
    'menu.settings': '⚙ SETTINGS // LANGUAGE & GRAPHICS',
    'menu.echo': 'EXPLORE THE ECHO WING // INVENTORY PUZZLES',
    'menu.bonds': '♥ CHARACTER BONDS // AFFECTION',
    'menu.levels': 'LEVELS // PROGRESS',

    'echo.bonds': '♥ CHARACTER BONDS',
    'echo.close': 'LEAVE THE ECHO WING ✕',
    'echo.map': 'ECHO WING MAP',
    'echo.inv': 'INVENTORY',
    'echo.invHint': 'Select an item, then click the scene to use it. Select two items to combine them.',
    'echo.speaker': 'ECHO WING',
    'echo.goalRooms': 'Rooms explored: {n}/5',
    'echo.goalBonds': 'Memories lit: {n}/5',
    'echo.done': '✓ Echo Wing complete',
    'echo.goalOpen': 'Goal: wake the star projector',
    'echo.intro':
      'You step into the Echo Wing — a side of the facility that is on no map. Five rooms connect through doors and stairs. Click objects to examine them, pick items into your inventory, then use or combine them to open the way. Gifts you find can be offered at the Memory Altar in the Observatory to unlock each character\'s personal memory.',

    'bonds.open': '♥ CHARACTER BONDS',
    'bonds.openNote': 'See the trust and memories of the 5 characters. Unlock memories in the Echo Wing.',
    'bonds.title': 'CHARACTER BONDS // AFFECTION & MEMORIES',
    'bonds.intro':
      'Your choices in the main story change each character\'s Trust. In the Echo Wing you can find gifts and offer them at the Memory Altar to light up their personal memories.',
    'bonds.trust': 'TRUST',
    'bonds.memoryOn': 'MEMORY UNLOCKED',
    'bonds.memoryLocked': 'MEMORY LOCKED',
    'bonds.hint': 'Find the "{gift}" in the Echo Wing, select it and click the Memory Altar in the Observatory to unlock {name}\'s memory.',

    'menu.p1Label': 'P1 // Sword',
    'menu.p2Label': 'P2 // Marksman',
    'menu.p1Role': 'Sword',
    'menu.p2Role': 'Marksman',
    'menu.nameAria1': 'Player 1 name',
    'menu.nameAria2': 'Player 2 name',
    'menu.namesHint': 'Type your own character names (12 characters max). KAI / MIRA are examples only.',
    'menu.ctl1a': 'move',
    'menu.ctl1b': 'slash (3-hit combo, deflect shots)',
    'menu.ctl1c': 'dash (short invulnerability)',
    'menu.ctl1d': 'interact / revive your partner',
    'menu.ctl1e': 'shift world (1P) · switch world inside Rift rooms',
    'menu.ctl2a': 'move',
    'menu.ctl2b': 'shoot (light auto-aim)',
    'menu.ctl2c': 'dash',
    'menu.ctl2d': 'interact / revive your partner',
    'menu.ctl2e': 'shift world (outside Rift rooms)',
    'menu.note':
      '<b>Co-op:</b> both players share one screen by default (riftMode: shared). In Phase Rift rooms the screen splits: P1 holds World A, P2 holds World B (riftMode: split).<br>Gamepad: plug in 1–2 pads, press any button. Left stick / A slash-shoot / B dash / X interact / Y shift world.<br>A fallen Remnant can be destroyed or set free. Your choice changes the story.<br>Combat appears only at key points (3 lone Remnants and 2 bosses); the rest is puzzles and exploration.',
    'menu.pads0': 'No gamepad found (press a button on the pad to connect).',
    'menu.pads': '{n} gamepad(s) connected.',

    'gameover.tag': 'SYNC FAILED',
    'gameover.title': 'SIGNAL LOST',
    'gameover.solo': '{p1} has fallen. Try again: dash (SHIFT) to dodge and use repair stations when needed.',
    'gameover.coop': 'Both {p1} and {p2} have fallen. Try again: dash to dodge, keep distance and revive each other in time.',
    'gameover.retry': 'RETRY SECTOR [R]',
    'gameover.load': 'LOAD SAVE',
    'gameover.menu': 'MENU',

    'dlg.label': 'ENCRYPTED TRANSMISSION',
    'dlg.status': 'CONNECTED',
    'dlg.hint': '[ SPACE ] CLOSE',
    'dlg.hintSkip': '[ SPACE ] SKIP',
    'dlg.hintNext': '[ SPACE ] CONTINUE',
    'dlg.hintChoose': '[ 1 - {n} ] CHOOSE',
    'dlg.modeChoose': 'CONSEQUENTIAL CHOICE',
    'dlg.title': 'PARALLAX // TERMINAL',
    'cut.hint': 'SPACE // CONTINUE     ESC // SKIP',
    'cut.hintSkip': '[ SPACE ] SKIP LINE   [ ESC ] SKIP ALL',
    'cut.hintStart': '[ SPACE ] START',
    'cut.hintNext': '[ SPACE ] CONTINUE',

    'ending.newTag': 'NEW ENTRY',
    'ending.unlockNext': 'UNLOCKS FOR THE NEXT RUN',
    'ending.profile': 'ARCHIVE UNLOCKED: {n}/{total} // PARALLAX ARCHIVE',
    'ending.restart': 'PLAY AGAIN FROM THE START',
    'ending.checkpoint': 'RETURN TO THE TURNING POINT',
    'ending.archive': 'OPEN ENDING ARCHIVE',

    'modal.close': 'CLOSE ✕',
    'modal.historyTitle': 'DIALOGUE HISTORY',
    'modal.archiveTitle': 'ENDING ARCHIVE // PARALLAX ARCHIVE',
    'modal.settingsTitle': 'SETTINGS // LANGUAGE & GRAPHICS',
    'modal.bondsTitle': 'CHARACTER BONDS // AFFECTION & MEMORIES',
    'modal.levelsTitle': 'LEVELS // PROGRESS & UNLOCK',
    'history.empty': 'No dialogue yet. Start exploring.',
    'history.chapter': 'CHAPTER {n}',

    'archive.intro': 'Unlocked <strong>{n}/{total}</strong> endings. The archive stays on this device. Every locked ending shows an unlock hint.',
    'archive.routes': 'ENDING ROUTE MAP',
    'archive.routesHint': 'Each branch is a direction to explore. Play again with other choices to unlock the remaining endings.',
    'archive.family.light': 'LIGHT',
    'archive.family.hold': 'STAY',
    'archive.family.break': 'BREAK',
    'archive.family.mirage': 'MIRAGE',
    'archive.locked': '??? // LOCKED',
    'archive.lockedShort': 'LOCKED',
    'archive.clueNext': 'NEXT-RUN CLUE:',
    'archive.hintUnlock': 'UNLOCK HINT:',
    'archive.itemClue': 'NEXT-RUN CLUE',

    'prompt.read': '[K] READ',
    'prompt.loadData': '[K] DOWNLOAD DATA',
    'prompt.checkLock': '[K] CHECK LOCK',
    'prompt.activate': '[K] ACTIVATE',
    'prompt.restore': '[K] RESTORE',
    'prompt.talk': '[K] TALK',
    'prompt.touch': '[K] TOUCH',
    'prompt.repair': '[K] REPAIR',
    'prompt.release': '[K] SET FREE  //  SLASH = DESTROY',
    'prompt.revive': 'HOLD [{k}] TO REVIVE',

    'win.complete': 'SECTOR COMPLETE',
    'win.newRecord': 'NEW RECORD!',
    'win.best': 'BEST',
    'win.time': 'TIME',
    'win.next': 'PRESS ENTER // NEXT: {title}',
    'win.nextEnd': 'PRESS ENTER',
    'win.retry': 'PRESS R TO RETRY THE SECTOR',

    'rift.objCoreSolo': 'GOAL: FIND THE ENERGY CORE',
    'rift.objCoreCoop': 'GOAL: BOTH PLAYERS STAND ON THE ENERGY CORE',
    'rift.objExitSolo': 'GOAL: REACH THE EXIT',
    'rift.objExitCoop': 'GOAL: BOTH PLAYERS STAND ON THE EXIT',
    'rift.keysSolo': 'WASD move  ·  E shift world  ·  F switch  ·  R retry',
    'rift.keysCoop': 'P1: WASD + F interact   ·   P2: ←↑↓→ + , interact   ·   E is locked in split mode',
    'rift.core': 'ENERGY CORE',
    'rift.coreTaken': 'CORE TAKEN',
    'rift.exitActive': 'EXIT',
    'rift.exitLocked': 'EXIT // LOCKED',

    'set.title': 'SETTINGS',
    'set.lang': 'Language',
    'set.langVi': 'Tiếng Việt',
    'set.langEn': 'English',
    'set.langNote': 'Changes the language of menus, HUD, hints and the ending archive. Story dialogue and narrative text stay in Vietnamese.',
    'set.gfx': 'Graphics',
    'set.qualityHigh': 'Detailed RPG (on)',
    'set.qualityLow': 'Minimal (details off)',
    'set.qualityNote': 'Detailed mode adds stone bricks, moss, cracks, torches and old ornaments. Minimal mode runs lighter.',
    'set.crt': 'CRT screen effect',
    'set.crtNote': 'A faint horizontal scanline layer over the whole screen.',
    'set.sound': 'Sound',
    'set.soundNote': 'Music and sound effects are synthesised live in the browser.',
    'set.fx': 'Effect intensity',
    'set.fxNote': 'Reduces screen shake, flashes and particles for longer sessions.',
    'set.fxFull': 'Full',
    'set.fxLow': 'Reduced',
    'set.on': 'ON',
    'set.off': 'OFF',
    'set.done': 'DONE',
    'set.savedNote': 'Settings are saved automatically on this device.',

    'toast.saved': 'PROGRESS SAVED',
    'toast.saveFail': 'CANNOT SAVE',
    'toast.loadFail': 'NO VALID SAVE FOUND',
    'toast.loaded': 'SAVE LOADED',
    'toast.checkpoint': 'BACK BEFORE THE FINAL CHOICE',
    'toast.checkpointFail': 'NO TURNING POINT TO RETURN TO',
    'toast.soloMode': '1-PLAYER MODE',
    'toast.joinedCoop': '{p2} JOINED // LOCAL CO-OP',
    'toast.joinedRift': '{p2} JOINED // PHASE SPLIT A | B',
    'toast.riftSolo': '1-PLAYER MODE // PRESS E TO SHIFT WORLD',
    'toast.langChanged': 'LANGUAGE CHANGED // ENGLISH'
  }
}

/** Translate a key. `vars` replaces {name} placeholders. */
export function t(key, vars) {
  const table = STR[settings.lang] || STR.vi
  let out = table[key]
  if (out === undefined) out = STR.vi[key]
  if (out === undefined) return key
  if (vars) {
    for (const k of Object.keys(vars)) out = out.replaceAll('{' + k + '}', String(vars[k]))
  }
  return out
}

/** Detailed art layer on/off (set from Settings). */
export function rpgDetail() {
  return settings.quality !== 'low'
}

/** Update every element that carries data-i18n* attributes. */
export function applyI18n(root) {
  const scope = root || document
  scope.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n')
    const val = t(key)
    if (el.hasAttribute('data-i18n-html')) el.innerHTML = val
    else el.textContent = val
  })
  scope.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')))
  })
  scope.querySelectorAll('[data-i18n-ph]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')))
  })
  scope.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')))
  })
}

/** Reflect CSS-related settings (scanlines, quality) on <body>. */
export function applyBodySettings() {
  if (typeof document === 'undefined' || !document.body) return
  document.body.classList.toggle('no-crt', !settings.crt)
  document.body.classList.toggle('q-low', settings.quality === 'low')
  document.body.classList.toggle('fx-low', settings.fx === 'low')
  // Combat body flags (last-stand / awakened / prison / hc) are owned by the live
  // combat loop in main.js; settings must not touch them.
  document.documentElement.setAttribute('lang', settings.lang)
}
