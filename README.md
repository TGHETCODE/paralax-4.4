# PARALLAX — THE FRACTURED REALITY (v4.4 FLAGSHIP)

Bản hợp nhất: combat/co-op của v3 + giải đố không gian **Phase Rift** + hệ thống hồ sơ kết thúc + **Khu Echo** (giải đố túi đồ, bản đồ 5 phòng) + **Hồ sơ Nhân vật** (tình cảm, kỷ niệm).
Vite + Vanilla JS (ES Modules) + Canvas + Web Audio tự tổng hợp, không dùng asset ngoài.

## Chạy game

- **Mở ngay:** nhấp đúp `PARALLAX_V4.html` (một tệp duy nhất, JS + CSS đã nhúng, chạy qua `file://`).
- **Dev:** `npm install` rồi `npm run dev`.
- **Build lại:** `npm run build` → `dist/index.html` (một tệp); chép đè sang `PARALLAX_V4.html` nếu cần.
- **Test:** `npm test` (hoặc `node --test tests/`).

## Điều khiển

| | 1P (World A) | 2P (World B) |
|---|---|---|
| Di chuyển | W A S D | ← ↑ ↓ → |
| Đòn đánh | SPACE (KAI // Đấu Kiếm: chém 3 đòn, phản đạn) | . (MIRA // Xạ Kích: bắn xa) |
| Lướt | SHIFT | / |
| Tương tác | F | , |
| Đổi thế giới (chỉ khi 1P) | E | ; |

ESC: menu · R: chơi lại sector · M: tắt/bật âm · 1–9: chọn đáp án hội thoại.
Trong phòng Rift: 1P đổi thế giới bằng E; 2P màn hình chia đôi (P1 World A, P2 World B).

## Nội dung

- **9 sector** xen kẽ:
  1. sector-01 combat (chương 1)
  2. sector-02 Rift **Bến Pha** — sàn pha + công tắc chéo
  3. sector-03 combat (chương 2)
  4. sector-04 Rift **Thư Viện Lệch Pha** — cổng đồng bộ A/B + laser đổi hướng
  5. sector-05 combat (chương 3, boss Sentinel-9)
  6. sector-06 Rift **Xưởng Đồng Bộ** — công tắc tác động chéo mở cổng cho người kia
  7. sector-07 combat (chương 4)
  8. sector-08 Rift **Đỉnh Sóng** — kết hợp cả bốn cơ chế
  9. sector-09 combat (chương 5, boss Warden + lõi cuối)
- **Combat (v4.3):** chỉ xuất hiện ở điểm quan trọng — 3 Tàn ảnh đơn độc (chương 1, 2, 4) và 2 boss (Sentinel-9 chương 3, Quản Ngục chương 5). Các chương còn lại là khám phá và giải đố. KAI cận chiến + phản đạn, MIRA bắn xa; Tàn ảnh chọn **Tha** hoặc **Diệt**; hồi sinh đồng đội.
- **Phase Rift:** lõi cần TẤT CẢ người chơi đứng gần; cửa thoát cần TẤT CẢ đứng trên bệ. Rơi vực / trúng laser: −10 HP (tối thiểu 1) và về điểm xuất phát.
  - World A băng qua dải vực ở hành lang x 176..240; World B ở x 296..360.
- **Tên nhân vật:** nhập ở menu (tối đa 12 ký tự). KAI / MIRA chỉ là tên ví dụ; HUD, prologue, hội thoại, kết thúc đều dùng tên đã nhập.
- **11 kết thúc** (10 mục quy tắc, mục 10 tách `false_reality` / `collapse`) theo thứ tự ưu tiên 1→10; hồ sơ lưu các kết thúc đã mở và hiển thị gợi ý mở khóa cho kết thúc còn khóa.

## Thay đổi v4.3

- **Bỏ block vô hình:** tường tĩnh của đấu trường và vách hầm (vault) không còn chặn người chơi vì không được vẽ; giới hạn dưới phòng Rift nới tới mép sàn.
- **Giảm combat:** bỏ Tháp Canh (turret), ổ phục kích ở bệ áp lực và toàn bộ quái thường; chỉ còn 3 Tàn ảnh đơn độc và 2 boss. Co-op tập trung giải đố, chiến đấu chỉ bật ở điểm quan trọng.
- **Mốc thời gian:** đổi 2189/2181 thành **năm 412 / năm 404** (lịch không gắn với Trái Đất) cho hợp với kiến trúc đá cổ lẫn máy móc.
- **Tên vai trò:** P1 = **Đấu Kiếm** (Sword), P2 = **Xạ Kích** (Marksman).
- **Model nhân vật:** KAI/MIRA dùng sprite pixel 20×30 lấy từ PARALLAX DEMO (phóng 2×, có idle / chạy / tương tác / lướt / trúng đòn), thay cho hình khối cũ.

## Thay đổi v4.4

- **Model ECHO và nhân vật khác:** ECHO, NOVA, Subject 07, The Observer dùng sprite pixel 20×30 của PARALLAX DEMO (phóng 2×), thay cho hình khối cũ. ECHO có đế máy chiếu, nón ảnh ba chiều và vạch quét như bản DEMO.
- **Chân dung hội thoại:** khung hội thoại dùng chân dung pixel 16×16 (phóng 2×) của PARALLAX DEMO cho ECHO, NOVA, Dr. Alden, Subject 07, The Observer, Giọng nói không tên, Hệ thống và Thiết bị đầu cuối.
- **Khu Echo:** chân dung Dr. Alden ở Sảnh Đông dùng tranh pixel của PARALLAX DEMO.

## Cài đặt (v4.1)

Nút **⚙ CÀI ĐẶT** ở thanh trên (và trong menu) mở bảng cài đặt, lưu tự động vào `localStorage` `parallax-settings-v4`:

- **Ngôn ngữ:** Tiếng Việt / English — đổi menu, HUD, nút, gợi ý, hồ sơ kết thúc, nhãn câu đố Rift. Lời thoại và văn bản cốt truyện giữ nguyên tiếng Việt.
- **Đồ họa:** RPG chi tiết (bật) / Tối giản (tắt chi tiết) — tắt gạch đá, rêu, vết nứt, hoa văn để nhẹ máy hơn.
- **Hiệu ứng CRT:** bật/tắt lớp quét ngang.
- **Âm thanh:** bật/tắt (giống phím M).

## Đồ họa RPG (v4.1)

- Tường và cột đá xếp gạch có vát sáng/tối, vết nứt, rêu, rune mờ, khung chạm khắc và đường phát sáng.
- Sàn đá lát flagstone, thảm đỏ viền vàng, vòng ấn ký giữa sảnh, đuốc tường có lửa động, cờ treo, tháp canh ở hai cạnh.
- Cổng sắt (portcullis) có ổ khóa rune đỏ; cửa thoát vòm đá có cánh gỗ bọc sắt; bệ thiết bị đầu cuối, công tắc gạt đòn bẩy, trụ rune đỏ.
- Phòng Rift dùng cùng ngôn ngữ đá cổ: tường gạch, sàn đá, cột hai bên, ấn ký, bệ pha chạm khắc, dải vực có viền đá răng cưa.
- Hồ sơ kết thúc có thêm **Bản đồ nhánh kết thúc** (4 nhánh: Ánh sáng / Ở lại / Vỡ / Ảo ảnh) để định hướng khám phá các kết thúc còn khóa.

## Khu Echo — giải đố túi đồ (v4.2)

Mở từ menu **KHÁM PHÁ KHU ECHO // GIẢI ĐỐ TÚI ĐỒ** (hoặc nút **♥ HỒ SƠ NHÂN VẬT** trong Khu Echo / menu / hồ sơ kết thúc). Đây là nội dung phụ, không bắt buộc để hoàn thành chiến dịch; tiến trình lưu trong `flags.echoWing` cùng bản lưu game.

- **5 phòng nối nhau** (bản đồ nhỏ hiển thị phòng đã khám phá): Sảnh Đông → Thư phòng / Hầm tối → Phòng thí nghiệm 08 → Đài Quan Sát.
- **Túi đồ 9 ô:** bấm vào đồ vật để xem/nhặt; chọn vật phẩm (bấm ô hoặc phím 1–9) rồi bấm vào cảnh để dùng; chọn hai vật phẩm để **ghép** (hộp diêm + đèn bão = đèn bão đã thắp).
- **Chuỗi khóa:** chìa gỉ mở cửa thư phòng → ổ khóa số 3 chữ số (mã lấy từ chân dung/đồng hồ) → hộp diêm, ruy băng → thắp đèn → xuống hầm → chìa đồng mở rương → 4 ấn ký đúng thứ tự (gợi ý ở kệ sách) mở phòng thí nghiệm → thủy tinh thể khởi động máy → mảnh ký ức → máy chiếu sao ở Đài Quan Sát.
- **Di chuột** để thấy tên vật thể. Chỉ những lối đi đã mở mới có dấu vàng nhỏ; đồ vật, manh mối và câu đố không còn bị đánh dấu. `Esc` rời Khu Echo (hoặc đóng bàn phím số trước).

## Hồ sơ Nhân vật — tình cảm & kỷ niệm (v4.2)

- **Niềm tin** của 5 nhân vật (ECHO, NOVA, DR. ALDEN, SUBJECT 07, THE OBSERVER) thay đổi theo lựa chọn trong chiến dịch chính (thang −5..+5) và được hiển thị bằng thanh + điểm trong **Hồ sơ Nhân vật**.
- **Quà tặng trong Khu Echo** (bản ghi giọng nói, ruy băng tím, lá thư chưa gửi, mảnh gương vỡ, ấn ký quan sát): chọn quà rồi bấm vào **Bàn thờ Ký ức** ở Đài Quan Sát để tăng Niềm tin và mở **kỷ niệm riêng** của từng nhân vật (lưu bằng cờ `aff_<tên>`).
- Hoàn thành máy chiếu sao (`echoWingDone`) tặng thêm Sự thật / Nhân tính / Ổn định cho hành trình chính.

## Lưu trữ

- `localStorage` `parallax-save-v4` (bản lưu tiến trình), `parallax-archive-v4` (hồ sơ kết thúc + kỷ lục sector) và `parallax-settings-v4` (cài đặt).
- Tự động lưu ở ranh giới sector, sau hội thoại và khi hoàn thành phòng Rift.
- `migrateSave` đọc được bản lưu v2/v3 cũ; mọi giá trị được chuẩn hóa (không `NaN`/`undefined`), stats kẹp 0..10.

## Cấu trúc

```
src/
  main.js          vòng lặp 60 Hz, HUD, chuyển sector, kết thúc, hook QA window.__PARALLAX__
  state.js         schema v4, chuẩn hóa, evaluateEnding, migration, archive, adapter game
  escape.js        Khu Echo: dữ liệu phòng/vật phẩm, logic túi đồ, vẽ phòng, giao diện overlay
  levels.js        9 sector (combat + rift)
  puzzles.js       engine + vẽ phòng Phase Rift
  ui.js            DOM shell, ô nhập tên, hồ sơ kết thúc + bản đồ nhánh + gợi ý, Hồ sơ Nhân vật, lịch sử hội thoại
  settings.js      cài đặt (ngôn ngữ, đồ họa, CRT, âm thanh) + từ điển vi/en cho giao diện
  rpg.js           lớp vẽ RPG: tường gạch đá, sàn đá, đuốc, cổng sắt, cửa vòm, ấn ký rune
  combat.js entities.js audio.js input.js fx.js world.js puzzle.js dialogue.js cutscene.js style.css
  data/
    endings.js     11 hồ sơ kết thúc (màu, lời thoại, thông điệp, gợi ý)
    rift-rooms.js  4 phòng Rift
    story-rift.js  hội thoại Rift + 3 lựa chọn cuối mở rộng
    dialogues.js story-extra.js encounters.js levels.js
    bonds.js       5 hồ sơ nhân vật: tiểu sử, quà tặng, kỷ niệm (vi/en)
tests/
  state.test.mjs   36 test state / migration / 11 kết thúc
  rift.test.mjs    13 test phòng Rift (gồm chứng minh giải được ở 1P và 2P)
  escape.test.mjs  5 test Khu Echo (dữ liệu, chuẩn hóa, chuỗi giải đố đầy đủ, quà & niềm tin)
```
