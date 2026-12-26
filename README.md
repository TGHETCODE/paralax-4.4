# PARALLAX — THE FRACTURED REALITY (v4.9.0 — HARDCORE DIMENSION OVERHAUL)

Bản hợp nhất: combat/co-op của v3 + giải đố không gian **Phase Rift** + hệ thống hồ sơ kết thúc + **Khu Echo** (giải đố túi đồ, bản đồ 5 phòng) + **Khu Lăng Kính / Phòng Quan Sát** (góc nhìn thứ nhất, túi đồ dùng chung) + **Hồ sơ Nhân vật** (tình cảm, kỷ niệm) + **HARDCORE Nightmare Protocol**, **Jailer Execution**, **Dimensional Prison**.
Vite + Vanilla JS (ES Modules) + Canvas + Web Audio tự tổng hợp. **Không dùng asset ảnh ngoài:** toàn bộ Khu Echo và Khu Lăng Kính được vẽ thủ tục bằng Canvas (không có tệp `echo-*.png` nào được nạp); `vite.config.js` đặt `assetsInlineLimit` lớn để mọi asset (nếu thêm sau này) được nhúng thẳng vào `PARALLAX_V4.html` khi build đơn tệp.

## Thay đổi v4.9.0 — Hardcore Dimension Overhaul

- **Khu Lăng Kính (Prism Wing / Phòng Quan Sát) — vá lỗi toàn diện:**
  - Cờ hoàn thành được đồng bộ hai chiều vào `state.flags`: `fpEchoSolved`, `prismWingDone`, `prismSolved` và object lồng `prismWing.flags.prismWingDone/prismSolved`, đi qua `deriveUnlockFlags(state)` (nguồn chân lý duy nhất) ở cả lúc ghi và lúc tải/khôi phục. Hoàn thành Khu Lăng Kính được giữ nguyên qua save/load, checkpoint và tua lại bước ngoặt.
  - Khóa cổng vào: `fpGate` chỉ mở khi `echoWingComplete(state)` thật sự đúng (không nhận cờ phẳng giả khi object lồng `echoWing.flags.echoWingDone = false`).
  - Thứ tự thoát: nút `◫ RỜI PHÒNG` và phím `Esc` đều đóng bàn phím số → cận cảnh → mới thoát phân khu; khi thoát luôn dọn `fpRoom.closeup`, khóa `releaseAll()/clearEdges()` và bật cooldown chống spam tái vào.
  - Chống nhảy cóc: hai mảnh lăng kính (`fp_lens` + `fp_shard`) chỉ ghép được khi đang mở cận cảnh gương trong Khu Lăng Kính (không ghép được từ túi đồ Khu Echo/menu chính); đổi WORLD A/B bị chặn khi overlay mở; cổng khóa chặn cả hai thế giới nên không thể dịch chuyển xuyên tường.
  - Hitbox canvas tính theo `getBoundingClientRect()` nên không lệch khi đổi kích thước cửa sổ; không dùng ảnh rời nên bản đơn tệp không gãy ảnh.
- **Giao diện viết tay kiểu analog terminal (`src/overhaul.css` + `src/ui.js`):** bỏ thẻ bo góc đồng loạt, glow neon, `backdrop-filter`, thanh tiến trình gradient cầu vồng; dùng viền 1px sắc nét, dấu ngoặc góc kỹ thuật, bảng màu nền tối `#090b0f/#0d1117` — chữ `#e6edf3` — phụ `#8b949e` — một màu nhấn cho mỗi chiều không gian (cyan World A / đỏ đồng World B); scanline + nhiễu hạt mờ; lưới tọa độ ở menu; 3 tầng chữ, đoạn thoại tối đa 64–68ch, `tabular-nums` cho số liệu; ký hiệu hình học `◈ ▸ ◫ //` thay emoji trang trí; hover dịch vạch chỉ thị 4px trong ~150ms; HUD tối giản tự mờ khi đứng yên (`body.hud-dim`).
- **Chuẩn hóa hồi máu = 100:** trạm sửa chữa hồi đúng `+100 HP` (bỏ giảm trừ hardcore, kẹp `maxHp`, kèm floating text `+100 HP` và toast `HP: 100`), ghi ngay vào save; orb hồi máu = 100; hồi sinh đồng đội = 100; nhân vật ngã được khôi phục từ save = 100; HUD + checkpoint đồng bộ qua `syncPositions()`.
- **Chuẩn hóa cờ mở khóa (`deriveUnlockFlags`):** đồng bộ hai chiều `echoWingDone`, `aldenCode`, `fpEchoSolved`, `prismWingDone`, `prismSolved` với object lồng; object lồng vắng mặt/`undefined` không bao giờ ghi đè cờ phẳng; cổng `c4_lab` chỉ khóa khi thực sự thiếu điều kiện.
- **Bộ chấm 11 kết thúc:** chuyển sang bảng predicate khai báo `ENDING_RULES` theo đúng thứ tự ưu tiên 1→10; `evaluateEndingDebug(state)` trả `{ ending, winningRuleId, priority }`; giữ nguyên 11 id, `subject07Promise` bền qua đổi thế giới/reload, `finalIntent` không bị xoá trước khi chấm kết thúc.
- **Checkpoint vs Archive:** `parallax-archive-v4` chỉ gom (union-only) ending, mark Observer (`archiveMarks`) và best time — không bị ghi đè khi chơi lại/tua; checkpoint/snapshot được deep-clone khi ghi và khi khôi phục (`cloneState`), `adoptState` nhận bản sao độc lập; chuẩn hóa/migrate chạy trước khi sanitize.
- **Phím động:** `c1_hint` lấy nhãn phím trực tiếp từ `KEYMAP` (không còn `[E]/[F]` cứng).
- **Kiểm thử:** thêm `tests/hardening.test.mjs` (11/11 ending bằng fixture độc lập, round-trip cờ Echo/Prism + `c4_lab`, rewind giữ 2 ending trong archive, hồi máu đúng 100, luồng Khu Lăng Kính + save/load, chống skip/clip, phím động). Tổng **129/129** test đạt (`npm test`).

Các thay đổi v4.8: Hardcore Nightmare Protocol, Dimensional Prison, Jailer Execution, Dimension Shift cooldown 1 giây, Awakening Burst ×2, giao diện dark sci-fi (nền `redesign.css`).

## Chạy game

- **Mở ngay:** nhấp đúp `PARALLAX_V4.html` (một tệp duy nhất, JS + CSS đã nhúng, chạy qua `file://`).
- **Dev:** `npm install` rồi `npm run dev`.
- **Build lại:** `npm run build` → `dist/index.html` (một tệp); chép đè sang `PARALLAX_V4.html` nếu cần.
- **Test:** `npm test` (hoặc `node --test tests/`).

## Điều khiển

| | 1P (World A) | 2P (World B) |
|---|---|---|
| Di chuyển | W A S D | ← ↑ ↓ → |
| Đòn đánh | SPACE (KAI // Đấu Kiếm: chém 3 đòn, phản đạn) | . (MIRA // Xạ Kích: bắn xa, 5 phát nạp → LIỆT QUANG) |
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

## Thay đổi v4.7 — Đại tu nhân vật, boss, combat & đồ họa

- **Sửa triệt để lỗi Secret Marks:** `touchGlyph()` gọi `addObserverMark(g.id)` thiếu tham số `state`, nên mọi lần nhặt dấu ấn đều trả về 0 và không được tính. Đã sửa thành `addObserverMark(gameState, g.id)`; ưu tiên dấu ấn trong `findInteractable` với tầm tương tác 64 px để thiết bị đầu cuối/NPC gần đó không che mất; dời `mark3` khỏi khối đỏ chồng lấn sang `(822, 470)`. Kiểm thử xác nhận cả 5 dấu ấn (mark1–mark5) đều đứng được ở World tương ứng, không bị chặn, có lối vào, chỉ tính một lần, lưu/khôi phục qua `localStorage` và không nhặt lại sau khi tải. Hiệu ứng nhặt gồm vòng sáng, tia lửa, hạt bay lên, chữ nổi, chớp sáng, rung nhẹ và âm thanh riêng.
- **KAI & MIRA:** sprite có thêm tư thế chém 1/2/3 và bắn; bóng đổ mềm, hào quang lớp, khăn/áo choàng bay theo quán tính, viền sáng, vệt tàn ảnh lướt; kiếm Phase Blade nhiều lớp (vỏ năng lượng, lưỡi thép, lõi trắng, rune phát sáng, lửa LIỆT HỎA, tàn plasma); súng Plasma Pistol bắn nhanh hơn (tốc độ đạn 10,2), có vệt sáng, khói bụi và độ giật lùi; LIỆT QUANG có vầng nổ, hit-stop và rung màn hình khi trúng; hiển thị 3 chấm combo trên đầu KAI.
- **Quản Ngục (Warden) — Dark Fantasy:** HP 620 → **900**, sát thương và tốc độ tăng theo giai đoạn (66% / 33% / ≤30% hóa điên). Ngoại hình mới: ấn ký xoay, xúc tu bóng, áo choàng nhiều lớp, giáp vai gai, mặt nạ nứt, mắt phát sáng, vương miện sừng, 6 lưỡi kiếm bay, lửa bóng tối tím/đỏ khi hóa điên. Kĩ năng bóng tối viết lại toàn bộ:
  - **Dark Void — Hố Đen:** vùng bóp méo không gian có gợn sóng, đĩa hấp dẫn tối, vòng tích tụ tím, bụi sáng bị hút vào tâm, vòng chân trời sự kiện; giai đoạn hình thành → hút nhẹ + sát thương theo nhịp → co lại rồi nổ (12/14/16/20 theo bậc).
  - **Shadow Hand — Bàn Tay Bóng Tối:** vũng bóng cảnh báo, vòng thu nhỏ, bàn tay khổng lồ 4 ngón vuốt hồng trồi lên vươn ra rồi giáng xuống; va chạm có sóng, bụi, rung màn hình; sát thương 24/26/30/34; từ giai đoạn 3 có thêm vòng đạn bóng.
  - **Shadow Strike:** dịch chuyển tức thời sau lưng mục tiêu, để lại 3 phân thân bóng tím, lóe rune cảnh báo rồi chém đôi hình trăng lưỡi liềm; sát thương 22/24/26/30.
  - Giữ lại **Umbra** và các kĩ năng cũ (loạt đạn, đập đất, vòng sóng, dịch chuyển thế giới).
- **Sentinel-9:** HP 260 → **360**, thiết kế lại theo phong cách chiến binh máy móc tối tân (giáp nhiều lớp, lõi phản ứng, cánh quạt, giáp tách khi phát điên). Bộ 4 kĩ năng riêng + đòn cận chiến, mỗi kĩ năng có animation, âm thanh, hiệu ứng, cooldown và AI chọn theo khoảng cách/tình huống:
  - **Plasma Breaker:** hành lang cảnh báo lửa, lưỡi plasma khổng lồ, cung nổ quét ngang; 24/28/32 sát thương.
  - **Quantum Dash:** lách tức thời để lại dư ảnh lam, xuyên qua người chơi; đâm tường thì choáng và hiện “LỘ SƠ HỞ!”.
  - **Sentinel Barrage:** 3 loạt đạn tỏa hình quạt (5/7/9 viên mỗi loạt), hai bệ vai lộ ra.
  - **Core Overload:** nổ diện rộng bán kính 170 kèm 2 vòng đạn, sau đó lõi khóa lại thành cửa sổ choáng để phản công.
  - Đòn quét thường mạnh hơn (16/18/20) và mọi đòn đều có hit-stop, rung, tia lửa, vòng xung kích.
- **Combat:** thêm **chí mạng** (×1,35 khi đánh trúng lúc boss/địch đang lấy đà, không cộng dồn với choáng, hiện “CHÍ MẠNG”, âm thanh riêng); **phản đòn** hoàn tiền đạn mạnh hơn, có thời gian miễn nhiễm ngắn, vòng sáng, “PHẢN ĐÒN”, hit-stop và rung; hit-stop/rung màn hình theo sức nặng đòn; hiệu ứng va chạm nhiều lớp; tổng hạt nâng lên 520 và thêm hệ thống khói.
- **Đồ họa toàn game:** ánh sáng đuốc tạo vũng sáng, chớp lửa và tàn lửa; viền sáng quanh nhân vật; ánh sáng đổi màu theo loại/pha boss; nền đấu trường có cửa sổ lance, dải sáng và vignette chiều sâu; hiệu ứng chuyển thế giới mới với gợn sóng và 10 dải quét; glyph được vẽ chi tiết hơn.
- **Sửa giật/lag:** khi hội thoại, cutscene hoặc menu phủ lên màn hình, game giữ nguyên khung hình cuối và không vẽ lại canvas/cập nhật HUD mỗi khung hình nữa; bỏ `backdrop-filter: blur` trên các lớp phủ (nguyên nhân chính làm chữ hội thoại giật); thay các lệnh `shadowBlur` (làm mờ bằng phần mềm, rất chậm) bằng sprite quầng sáng cache sẵn; cache gradient ánh sáng nền/đuốc và vệt sáng nhân vật thay vì tạo lại mỗi khung hình.
- **Kiểm thử:** nâng lên 93 test (thêm kiểm tra vị trí/tiếp cận 5 Secret Marks, crit, phản đòn, 4 kĩ năng + AI Sentinel, Shadow Hand / Dark Void / Shadow Strike, vẽ mọi trạng thái và telegraph mới). Toàn bộ 93/93 đạt; điều kiện 11 ending và lưu/tải giữ nguyên.

## Thay đổi v4.6

- **Sửa lỗi ký hiệu ẩn ở lăng kính quan sát / Phòng Quan Sát:** mỗi ký hiệu ẩn chỉ được tính **đúng một lần** (đã nhặt thì không bao giờ tăng lại, kể cả sau khi lưu/tải hay quay lại bước ngoặt); bộ đếm bị kẹp ở mức tối đa 5/5 nên save lệch cũng không thể vượt 5. Khi nhặt ký hiệu, game lưu ngay và không còn hiện hội thoại "0/5" nếu ký hiệu đã được tính trước đó.
- **Giảm sát thương nhân vật 1 (KAI):** đòn thường 7 / 8 (trước 10 / 12), đòn kết liễu LIỆT HỎA 22 (trước 32); đạn phản lại 9 / 12 (trước 14 / 18). MIRA giữ nguyên.
- **Quản Ngục mạnh hơn và hóa điên dưới 30% máu:** HP 440 → **620**; sát thương tăng toàn bộ (loạt đạn 11–16, đập đất 26–36, vòng sóng 10–14, bóng tối 20–28). Các giai đoạn: 66% săn đuổi, 33% lệnh cuối (triệu hồi 4 quái nhỏ), **≤ 30% phát điên — biến hình**: nhanh hơn, bắn nhiều đòn hơn, bao phủ bởi hào quang tím/đỏ và liên tục triệu hồi quái nhỏ (Tàn ảnh) vây quanh.
- **Kĩ năng bóng tối mới của Quản Ngục:** `umbra` — các vũng bóng tối hình ấn ký tím mở ra dưới chân người chơi (viền sáng, nan rune xoay, gai bóng mọc lên, vòng sóng thu nhỏ báo thời điểm nổ), kèm loạt đạn bóng tối và vụ nổ bóng tối khi hết thời gian. Ở dạng điên có tới 3 vũng cùng lúc; kĩ năng dịch chuyển thế giới cũng có vệt bóng tối tím đẹp hơn.
- **Ngoại hình:** **Sentinel-9** có thêm vòng năng lượng dưới sàn, hào quang cuồng nộ, trục cánh quạt phát sáng, ống dẫn năng lượng, vòng cổ giáp 6 chốt và vòng mống mắt có vạch chia. **Quản Ngục** được vẽ lại hoàn toàn: ấn ký bóng tối xoay dưới chân, xúc tu bóng, vòng hào quang vỡ, áo choàng nhiều lớp có viền và ấn hình thoi, giáp vai (có gai khi cuồng nộ), mặt nạ nứt, mắt phát sáng, vương miện sừng, lưỡi kiếm bay quanh, quả cầu bóng tối khi niệm phép; dạng phát điên có 6 lưỡi kiếm, 5 sừng, lửa bóng tối tím/đỏ bốc từ gấu áo.
- **Kiểm thử:** thêm 5 test (ký hiệu ẩn đếm một lần/tối đa 5, KAI giảm sát thương, Quản Ngục HP + hóa điên + triệu hồi, kĩ năng bóng tối gây 28 sát thương, vẽ mọi dạng Sentinel/Quản Ngục không lỗi). Tổng 85/85 test đạt.

## Thay đổi v4.5

- **Súng của MIRA & LIỆT QUANG thành tia plasma thật:** súng Plasma Pistol được vẽ lại chi tiết (thân tím chuyển sắc, tay cầm có găng tay, cò bảo vệ, khe năng lượng 5 vạch sáng theo nạp, hai ray nòng với dòng plasma chạy, 3 cuộn từ, đầu nòng vàng có lỗ thoát, kính ngắm ảo, tia sét nạp). **Phát thứ 6 là LIỆT QUANG** — giờ là **tia plasma bắn tức thời (hit-scan)**: quét thẳng từ đầu nòng tới tường/vật cản (tối đa 560 px), xuyên qua mọi địch trên đường, sát thương 34, thiêu đốt plasma, phá tinh thể dọc tia, xóa đạn địch cắt ngang tia. Hình ảnh tia nhiều lớp (quầng cyan, lõi vàng, lõi trắng nóng, gói xung chạy dọc tia, tia điện uốn lượn, lóe đầu nòng, vầng nổ và vòng xung kích tại điểm chạm) tồn lưu 26 nhịp rồi mờ dần.
- **Sentinel-9 hóa điên dưới 30% máu:** ngoài giai đoạn cuồng nộ ở 50%, khi máu còn ≤ 30% nó **biến hình**: 6 tấm giáp tách ra, lộ vòng sáng đỏ, mọc thêm cặp sừng và gai hai bên, mắt lò phản ứng lớn hơn, có vòng lưỡi thứ hai quay ngược, hào quang đỏ và tia điện đỏ. Nó chạy nhanh hơn, lao nhanh hơn, thời gian lấy đà và choáng ngắn hơn, bắn 3 loạt vòng liên tiếp và triệu thêm 3 Tàn ảnh.
- **Sửa lỗi (LỖI 1–4):**
  - *Phòng Quan Sát / giải đố phụ:* tách logic thành hàm thuần (`fpKeypad`, `fpUse`), hướng dẫn rõ khi bấm hốc hình thoi mà chưa chọn món, sửa chuỗi xuống dòng bị in thành `\n`, ngăn kéo Thư phòng luôn mở được bàn phím số dù đang cầm đồ, túi đồ hiển thị đủ mọi món (không còn mất món thứ 10 trở đi khi ghép nhiều).
  - *Quay lại bước ngoặt:* sau khi quay lại, người chơi đứng ở đầu sector, có thể nói chuyện lại với Nova / ECHO, gặp lại Đối tượng 07 vẫn chọn được lời hứa, và tự bấm vào lõi khi sẵn sàng. Hội thoại ở lõi có thêm lựa chọn **"ĐỂ SAU"** để lùi ra; chỉ lựa chọn có `intent` mới chốt ending. Mọi overlay, hội thoại chờ, timer cũ và phím đang giữ đều bị xóa khi quay lại.
  - *Bước ngoặt & ending:* bản chụp bước ngoặt là bản sao sâu (stats, trust, cờ, ký hiệu ẩn, lời hứa, lab 07, nguồn gốc ECHO, Tha/Diệt, túi đồ, mission); `evaluateEnding()` là nơi duy nhất tính ending; điều kiện thứ ba dùng đúng `labOpened` thay cho `knowsAldenMotivation`; giải gương không còn tự mở hồ sơ TRUE PARALLAX (bộ đếm HỒ SƠ chỉ tính ending thật).
  - *Giao diện:* nhãn trong phòng Rift có nền tối và được giới hạn trong sân (LASER, SÀN PHA, LÕI NĂNG LƯỢNG, công tắc không còn đè nhau); phòng Rift thu gọn 92% để dòng HP nằm trên và dòng mục tiêu nằm dưới, không đè tường; Phòng Quan Sát phủ kín HUD (nền đục, z-index cao hơn), dòng hướng dẫn xuống dưới khung vẽ và bỏ chữ `[ESC] LÙI` vẽ đè lên khung; màn hình ending luôn cuộn về đầu trang và tiêu đề dài không bị cắt.
- **Kiểm thử:** thêm `tests/fixes.test.mjs` (9 test) chạy qua cả 11 ending, điều kiện chính xác của đường thứ ba, bản chụp bước ngoặt + quay lại nhiều lần + lưu/tải giữa chừng, luồng Phòng Quan Sát, tia LIỆT QUANG và Sentinel-9 hóa điên. Tổng 80/80 test đạt.

## Thay đổi v4.4

- **Đòn đánh thường của KAI chi tiết hơn:** mỗi nhịp combo có vung kiếm riêng (trái → phải, đảo chiều đi lên), kiếm pixel hiện rõ khi vung kèm vệt chém cong hai lớp và tia lóe ở mũi kiếm. **Đòn thứ 3 liên tiếp** là **LIỆT HỎA**: một vệt chém lửa hình trăng lưỡi liềm cực rộng ngay tại chỗ (4 lớp màu, lưỡi lửa uốn lượn, tia tốc độ, tàn lửa bay lên), thiêu đốt mọi địch trúng đòn (bỏng 3 sát thương mỗi nhịp), đẩy lùi mạnh, phản đạn thành đạn lửa, kèm âm thanh lửa riêng. Đòn 3 được làm mượt: bỏ dừng va chạm và chớp màn hình, chỉ còn rung nhẹ để không giật khung hình.
- **Súng đạn của MIRA và kĩ năng LIỆT QUANG:** MIRA cầm **Súng Plasma** vẽ pixel chi tiết (thân tím, viền hồng, vành vàng, khe năng lượng cyan phát sáng), xoay theo hướng ngắm; mỗi phát bắn có lóe đầu nòng hình sao, đạn plasma kéo dài có lõi trắng nóng và đuôi sáng, va chạm có tia lửa và vòng sáng riêng. **5 phát trúng liên tiếp** (trong 1,6 giây) nạp đầy ắc-quy — hiện 5 chấm năng lượng trên đầu MIRA, chấm đổi vàng khi đầy; **phát thứ 6 là LIỆT QUANG**: mũi lao plasma xuyên qua mọi địch trên đường bay, sát thương 34, thiêu đốt kiểu plasma (3 sát thương mỗi nhịp), phá tinh thể mạnh, kèm vệt sáng dài, tia điện hai bên, âm thanh nạp riêng và rung nhẹ. Bị trúng đòn hoặc ngừng bắn quá lâu sẽ mất nạp.
- **Lướt được trau chuốt:** lướt nhanh hơn (8 nhịp, 13,5 px/nhịp), để lại chuỗi **tàn ảnh** phát sáng phía sau, vệt tốc độ, vòng sáng và bụi lướt.
- **Model ECHO và nhân vật khác:** ECHO, NOVA, Subject 07, The Observer dùng sprite pixel 20×30 của PARALLAX DEMO (phóng 2×), thay cho hình khối cũ. ECHO có đế máy chiếu, nón ảnh ba chiều và vạch quét như bản DEMO.
- **Chân dung hội thoại:** khung hội thoại dùng chân dung pixel 16×16 (phóng 2×) của PARALLAX DEMO cho ECHO, NOVA, Dr. Alden, Subject 07, The Observer, Giọng nói không tên, Hệ thống và Thiết bị đầu cuối.
- **Khu Echo:** chân dung Dr. Alden ở Sảnh Đông dùng tranh pixel của PARALLAX DEMO.
- **Đồ họa Khu Echo chân thực hơn:** năm phòng (Sảnh Đông, Thư phòng, Hầm tối, Phòng thí nghiệm 08, Đài Quan Sát) có tường đá chi tiết (từng viên có sắc độ riêng, vết ố, nứt, hạt đá, bóng tối sát trần và chân tường), sàn có phối cảnh (đá phiến nhỏ dần về xa, vân gỗ, gạch bóng), ánh sáng phản chiếu trên sàn, bóng đổ mềm quanh khung/ cửa/ đồ vật, vân gỗ trên cửa và bàn ghế, phản chiếu kính trên tranh/ đồng hồ/ trụ thủy tinh, lửa lò sưởi lung linh kèm tàn lửa, vũng nước gợn sóng, dải sáng quét trong trụ thí nghiệm, bụi lơ lửng và lớp hạt phim mịn. Kết cấu tĩnh được vẽ một lần vào bộ đệm nên khung hình vẫn mượt.
- **Hiệu ứng hạ quái:** khi quái hoặc Sentinel-9 bị hạ, các mảnh giáp kim loại văng ra có trọng lực và nảy trên sàn, kèm tia lửa trắng/cam, tàn lửa, vòng xung kích và tiếng nổ máy móc (tiếng nổ lớn, tiếng điện xẹt và tiếng mảnh kim loại rơi cho boss; tiếng *pop* kim loại cho quái thường).
- **Quái & boss kiểu máy móc:** Tàn ảnh thành rô-bốt giáp kim loại (mũ cảm biến, mắt quét, chân thủy lực, tay lưỡi plasma); Bóng Lạc thành drone pha lê có vòng pha, thruster và mắt đơn; Tháp Canh có đế giáp bát giác, thân súng xoay, cuộn tản nhiệt và lõi phát sáng; Sentinel-9 thành lõi lục giác nhiều lớp giáp, cánh quạt xoay có nhòe chuyển động, mắt lò phản ứng nhiều vòng, khe tản nhiệt phát sáng ở giai đoạn cuồng nộ. Thanh máu quái và thanh máu boss được đẩy lên cao hơn.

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
