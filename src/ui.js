/* ==========================================================================
   PARALLAX v4.4 // ui.js
   DOM shell, archive modal (ending list + route map + unlock hints) and
   history modal. Static labels carry data-i18n keys (see settings.js).
   ========================================================================== */

import { t, settings } from './settings.js'
import { BONDS } from './data/bonds.js'

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/**
 * Short, concrete unlock hints for locked archive entries.
 * The v3 metadata `clue` is shown after unlock (what to try next run).
 */
export const UNLOCK_HINTS = Object.freeze({
  twin_light:
    'Chơi 2 người, tha ít nhất 3 Tàn ảnh, đạt Gắn kết ≥ 4 và Sự thật ≥ 4, rồi chọn "CÙNG NHAU" ở lựa chọn cuối.',
  true_parallax:
    'Hoàn thành Khu Echo để lấy mã hiệu chỉnh, mở phòng thí nghiệm 07; hứa với Đối tượng 07; có Sự thật ≥ 7, ít nhất 3 ký hiệu ẩn Observer, Nova ≥ 2, ECHO ≥ 1; rồi chọn "ĐỒNG BỘ".',
  the_observer:
    'Tìm đủ 5 ký hiệu ẩn Observer, chạm vào THE OBSERVER, rồi chọn "GỌI THE OBSERVER" ở lõi cuối.',
  sacrifice:
    'Chọn "ĐỂ NOVA Ở LẠI GIỮ CỔNG" khi Nova ≥ 1, Nhân tính ≥ 4, Ổn định ≥ 2 và Nova không phản bội bạn.',
  two_worlds_one_hand:
    'Chọn "GIỮ NHỊP HAI THẾ GIỚI" khi chơi 2 người, hoặc khi đi một mình mà đã chọn "Tôi nghe cả hai phía." ở đầu chương 2 hay "Im lặng, nghe tiếp." ở tần số lạ.',
  echo_beyond:
    'Chọn "ĐÁP LỜI TIẾNG VỌNG" và có bằng chứng về giọng nói: báo ECHO, nghe tiếp giọng đó, ECHO ≥ 2 hoặc Sự thật ≥ 7.',
  betrayal:
    'Để Nova lấy ký ức rồi mất lòng tin (Nova ≤ 1 hoặc blamedNova), hoặc biết ECHO nói dối khi ECHO ≤ 0 — rồi chọn lựa chọn cuối không thuộc các nhánh ĐỒNG BỘ, GỌI THE OBSERVER, GIỮ NHỊP hay ĐÁP LỜI TIẾNG VỌNG.',
  paradox:
    'Chọn "PHÁ VỠ VÒNG LẶP" (cần Nghịch lý ≥ 6), hoặc để Nghịch lý ≥ 8 rồi chọn TÁI TẠO hoặc NIÊM PHONG — miễn là Nova và ECHO không phản bội bạn.',
  a_new_dawn:
    'Chọn "TÁI TẠO BẰNG ECHO" khi ECHO ≥ 2, Ổn định ≥ 4, Nhân tính ≥ 3; hoặc chọn "NEO LÕI LẠI" khi Nova ≥ 1 và Ổn định ≥ 3. Cả hai đều không qua được nếu Nova hoặc ECHO đã phản bội bạn.',
  false_reality:
    'Khi không nhánh nào ở trên thắng: kết thúc với Sự thật ≤ 4, đã tin câu chuyện của ECHO (acceptedEchoNarrative), hoặc trượt nhánh GỌI THE OBSERVER hay ĐÁP LỜI TIẾNG VỌNG.',
  collapse:
    'Chọn ĐỒNG BỘ khi thiếu điều kiện và Nghịch lý < 6; chọn ĐỂ NOVA Ở LẠI khi thiếu Nhân tính ≥ 4 hoặc Ổn định ≥ 2; hoặc kết thúc với Sự thật > 4 mà không đủ tin cậy, nhân tính hay ổn định và không rơi vào nhánh nào ở trên.'
})

export const UNLOCK_HINTS_EN = Object.freeze({
  twin_light:
    'Play co-op, spare at least 3 Remnants, reach Bond ≥ 4 and Truth ≥ 4, then pick "TOGETHER" at the final choice.',
  true_parallax:
    'Finish the Echo Wing to get the correction code and open Lab 07; promise Subject 07; have Truth ≥ 7, ≥ 3 Observer marks, Nova ≥ 2, ECHO ≥ 1; then pick "SYNC".',
  the_observer:
    'Find all 5 Observer marks, touch THE OBSERVER, then pick "CALL THE OBSERVER" at the final core.',
  sacrifice:
    'Pick "LET NOVA HOLD THE GATE" with Nova ≥ 1, Humanity ≥ 4, Stability ≥ 2 and no Nova betrayal.',
  two_worlds_one_hand:
    'Pick "HOLD BOTH WORLDS" in co-op, or solo after picking "I hear both sides" at the start of Chapter 2 or "Stay silent and listen" on the strange frequency.',
  echo_beyond:
    'Pick "ANSWER THE ECHO" with voice evidence: report the voice to ECHO, keep listening, ECHO ≥ 2 or Truth ≥ 7.',
  betrayal:
    'Let Nova take a memory and lose her trust (Nova ≤ 1 or blamedNova), or learn ECHO lied while ECHO ≤ 0 — then pick a final choice outside SYNC, CALL THE OBSERVER, HOLD BOTH or ANSWER THE ECHO.',
  paradox:
    'Pick "BREAK THE LOOP" (needs Paradox ≥ 6), or reach Paradox ≥ 8 and pick REBUILD or SEAL — as long as Nova and ECHO did not betray you.',
  a_new_dawn:
    'Pick "REBUILD WITH ECHO" with ECHO ≥ 2, Stability ≥ 4, Humanity ≥ 3; or "ANCHOR THE CORE" with Nova ≥ 1 and Stability ≥ 3. Neither works if Nova or ECHO betrayed you.',
  false_reality:
    'When no branch above wins: end with Truth ≤ 4, believe ECHO’s story (acceptedEchoNarrative), or miss CALL THE OBSERVER or ANSWER THE ECHO.',
  collapse:
    'Pick SYNC without its requirements and Paradox < 6; pick LET NOVA HOLD THE GATE with Humanity < 4 or Stability < 2; or end with Truth > 4 without enough trust, humanity or stability and no branch above.'
})

/** Smallest ending hint used in menus / archived cards. */
export function endingHint(id) {
  const table = settings.lang === 'en' ? UNLOCK_HINTS_EN : UNLOCK_HINTS
  return table[id] || (settings.lang === 'en' ? 'No hint yet.' : 'Chưa có gợi ý.')
}

/** Ending route families (directions to explore, Kindergarten-style map). */
export const ENDING_FAMILIES = Object.freeze([
  { id: 'light', ids: ['a_new_dawn', 'true_parallax', 'twin_light', 'two_worlds_one_hand', 'echo_beyond'] },
  { id: 'hold', ids: ['sacrifice', 'the_observer'] },
  { id: 'break', ids: ['betrayal', 'paradox'] },
  { id: 'mirage', ids: ['false_reality', 'collapse'] }
])

export function shellHTML() {
  return `
  <div class="game">
    <header>
      <div class="logo">PARALLAX<span>.</span></div>
      <div id="world">WORLD A</div>
    </header>

    <div class="topbar">
      <span id="chapter-label">SECTOR 01 // THỨC GIẤC</span>
      <div class="tools">
        <button id="btn-coop" type="button" data-i18n-title="topbar.coopTitle" data-i18n="topbar.coopOff">2P: TẮT</button>
        <button id="btn-save" type="button" data-i18n="topbar.save">LƯU</button>
        <button id="btn-load" type="button" data-i18n="topbar.load">TẢI</button>
        <button id="btn-history" type="button" data-i18n="topbar.history">LỊCH SỬ</button>
        <button id="btn-archive" type="button"><span data-i18n="topbar.archive">HỒ SƠ</span> <span id="archive-count">0/11</span></button>
        <button id="btn-settings" type="button" data-i18n="topbar.settings">⚙ CÀI ĐẶT</button>
        <button id="btn-menu" type="button" data-i18n="topbar.menu">MENU</button>
      </div>
    </div>

    <div class="hud">
      <span id="status">MISSION: KÍCH HOẠT CÔNG TẮC</span>
      <span id="timer">TIME 00:00.0</span>
      <span id="crystal">CORE: 0/1</span>
    </div>

    <div id="players-hud" class="players-hud"></div>
    <div id="quest" class="quest"></div>

    <main>
      <canvas id="game" width="900" height="560"></canvas>

      <div id="boss-bar" class="boss-bar hidden">
        <div class="boss-name" id="boss-name">BOSS</div>
        <div class="boss-track"><i id="boss-fill"></i></div>
      </div>

      <div id="dialogue" class="dialogue hidden" role="dialog" aria-live="polite">
        <div class="dialogue-header">
          <canvas id="dialogue-portrait" class="dialogue-portrait" width="32" height="32" aria-hidden="true"></canvas>
          <div class="dialogue-heading">
            <div id="dialogue-label" class="dialogue-label">INCOMING TRANSMISSION</div>
            <div id="dialogue-title" class="dialogue-title">PARALLAX // TERMINAL</div>
          </div>
          <div id="dialogue-status" class="dialogue-status">CONNECTED</div>
        </div>

        <div class="dialogue-line"></div>

        <div id="dialogue-text"></div>
        <div id="dialogue-choices" class="dialogue-choices hidden"></div>

        <div class="dialogue-footer">
          <span id="dialogue-mode" data-i18n="dlg.label">TRUYỀN TIN MÃ HÓA</span>
          <span id="dialogue-hint" class="dialogue-hint" data-i18n="dlg.hint">[ SPACE ] CLOSE</span>
        </div>
      </div>

      <div id="ending" class="ending hidden" aria-live="polite"></div>

      <div id="cutscene" class="cutscene hidden" data-tone="normal">
        <div class="cs-inner">
          <div class="cs-kicker"></div>
          <div class="cs-text"></div>
        </div>
        <div class="cs-hint" data-i18n="cut.hint">SPACE // TIẾP TỤC     ESC // BỎ QUA</div>
        <div class="cs-track"><i class="cs-bar"></i></div>
      </div>

      <div id="gameover" class="overlay gameover hidden">
        <div class="gameover-card">
          <div class="gameover-tag" data-i18n="gameover.tag">ĐỒNG BỘ THẤT BẠI</div>
          <h2 data-i18n="gameover.title">MẤT TÍN HIỆU</h2>
          <p id="gameover-text">Cả hai tín hiệu sinh học đã tắt.</p>
          <div class="menu-buttons">
            <button id="go-retry" class="btn-primary" type="button" data-i18n="gameover.retry">THỬ LẠI SECTOR [R]</button>
            <button id="go-load" type="button" data-i18n="gameover.load">TẢI BẢN LƯU</button>
            <button id="go-menu" type="button" data-i18n="gameover.menu">MENU</button>
          </div>
        </div>
      </div>

      <div id="menu" class="overlay menu hidden">
        <div class="menu-card">
          <div class="menu-logo">PARALLAX<span>.</span></div>
          <div class="menu-sub" data-i18n="menu.sub">THE FRACTURED REALITY // v4.4 FLAGSHIP</div>

          <div class="menu-buttons">
            <button id="menu-continue" class="btn-primary" type="button" data-i18n="menu.continue">TIẾP TỤC</button>
            <button id="menu-solo" type="button" data-i18n="menu.solo">CHƠI MỚI // 1 NGƯỜI</button>
            <button id="menu-coop" type="button" data-i18n="menu.coop">CHƠI MỚI // 2 NGƯỜI CÙNG MÁY</button>
            <button id="menu-settings" type="button" data-i18n="menu.settings">⚙ CÀI ĐẶT // NGÔN NGỮ &amp; ĐỒ HỌA</button>
            <button id="menu-echo" type="button" data-i18n="menu.echo">KHÁM PHÁ KHU ECHO // GIẢI ĐỐ TÚI ĐỒ</button>
            <button id="menu-bonds" type="button" data-i18n="menu.bonds">♥ HỒ SƠ NHÂN VẬT // TÌNH CẢM</button>
          </div>

          <div class="menu-names">
            <label class="mn-field" for="name-p1">
              <span data-i18n="menu.p1Label">P1 // Kiếm sĩ</span>
              <input id="name-p1" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="KAI" data-i18n-ph="menu.p1Label" data-i18n-aria="menu.nameAria1" aria-label="Tên người chơi 1" />
            </label>
            <label class="mn-field mn-p2" for="name-p2">
              <span data-i18n="menu.p2Label">P2 // Xạ thủ</span>
              <input id="name-p2" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="MIRA" data-i18n-ph="menu.p2Label" data-i18n-aria="menu.nameAria2" aria-label="Tên người chơi 2" />
            </label>
          </div>
          <div class="menu-names-hint" data-i18n="menu.namesHint">
            Tên nhân vật do bạn tự nhập (tối đa 12 ký tự). KAI / MIRA chỉ là tên ví dụ.
          </div>

          <div class="menu-controls">
            <div class="mc-col mc-p1">
              <div class="mc-title" id="mc-title-p1">P1 // KAI <small>Kiếm sĩ</small></div>
              <div><b>W A S D</b> <span data-i18n="menu.ctl1a">di chuyển</span></div>
              <div><b>SPACE</b> <span data-i18n="menu.ctl1b">chém (3 nhát liên tiếp, bật lại đạn)</span></div>
              <div><b>SHIFT</b> <span data-i18n="menu.ctl1c">lướt (miễn đòn trong chốc lát)</span></div>
              <div><b>F</b> <span data-i18n="menu.ctl1d">tương tác / cứu đồng đội</span></div>
              <div><b>E</b> <span data-i18n="menu.ctl1e">chuyển thế giới (1P) · đổi thế giới trong phòng Rift</span></div>
            </div>
            <div class="mc-col mc-p2">
              <div class="mc-title" id="mc-title-p2">P2 // MIRA <small>Xạ thủ</small></div>
              <div><b>← ↑ ↓ →</b> <span data-i18n="menu.ctl2a">di chuyển</span></div>
              <div><b>.</b> <span data-i18n="menu.ctl2b">bắn (tự ngắm nhẹ)</span></div>
              <div><b>/</b> <span data-i18n="menu.ctl2c">lướt</span></div>
              <div><b>,</b> <span data-i18n="menu.ctl2d">tương tác / cứu đồng đội</span></div>
              <div><b>;</b> <span data-i18n="menu.ctl2e">đổi thế giới (khi không ở phòng Rift)</span></div>
            </div>
          </div>

          <div class="menu-note" data-i18n="menu.note" data-i18n-html></div>
          <div class="menu-pads" id="menu-pads"></div>
        </div>
      </div>

      <div id="toast" class="toast" role="status"></div>
    </main>

    <footer id="footer"></footer>
  </div>

  <div id="echo-wing" class="echo-wing hidden" role="dialog" aria-modal="true" aria-label="Khu Echo">
    <div class="echo-panel">
      <div class="echo-head">
        <div class="echo-brand">KHU ECHO <span>// ECHO WING</span></div>
        <div class="echo-room" id="echo-room-name"></div>
        <div class="echo-actions">
          <button id="echo-bonds" type="button" data-i18n="echo.bonds">♥ HỒ SƠ NHÂN VẬT</button>
          <button id="echo-close" type="button" data-i18n="echo.close">RỜI KHU ECHO ✕</button>
        </div>
      </div>
      <div class="echo-body">
        <div class="echo-stage">
          <canvas id="echo-canvas" width="900" height="560"></canvas>
          <div id="echo-hover" class="echo-hover"></div>
        </div>
        <aside class="echo-side">
          <div class="echo-map-head" data-i18n="echo.map">BẢN ĐỒ KHU ECHO</div>
          <canvas id="echo-map" width="300" height="150"></canvas>
          <div class="echo-goal" id="echo-goal"></div>
          <div class="echo-msg">
            <div class="echo-speaker" id="echo-speaker"></div>
            <div class="echo-title" id="echo-title"></div>
            <div class="echo-text" id="echo-text"></div>
          </div>
          <div id="echo-keypad" class="echo-keypad hidden">
            <div class="ek-display" id="ek-display">···</div>
            <div class="ek-grid">
              <button type="button" data-k="1">1</button><button type="button" data-k="2">2</button><button type="button" data-k="3">3</button>
              <button type="button" data-k="4">4</button><button type="button" data-k="5">5</button><button type="button" data-k="6">6</button>
              <button type="button" data-k="7">7</button><button type="button" data-k="8">8</button><button type="button" data-k="9">9</button>
              <button type="button" data-k="c">C</button><button type="button" data-k="0">0</button><button type="button" data-k="ok" class="ek-ok">OK</button>
            </div>
          </div>
        </aside>
      </div>
      <div class="echo-inv">
        <div class="echo-inv-head">
          <span data-i18n="echo.inv">TÚI ĐỒ</span>
          <small data-i18n="echo.invHint">Chọn một món đồ rồi bấm vào cảnh để dùng. Chọn hai món để ghép lại.</small>
        </div>
        <div id="echo-items" class="echo-items"></div>
      </div>
    </div>
  </div>

  <div id="fp-room" class="echo-wing fp-wing hidden" role="dialog" aria-modal="true" aria-label="Phòng Quan Sát">
    <div class="echo-panel">
      <div class="echo-head">
        <div class="echo-brand">PHÒNG QUAN SÁT <span>// GÓC NHÌN THỨ NHẤT</span></div>
        <div class="echo-room" id="fp-room-name"></div>
        <div class="echo-actions">
          <button id="fp-back" type="button">← LÙI</button>
          <button id="fp-close" type="button">RỜI PHÒNG ✕</button>
        </div>
      </div>
      <div class="echo-body">
        <div class="echo-stage fp-stage">
          <canvas id="fp-canvas" width="360" height="224"></canvas>
          <button id="fp-left" class="fp-arrow fp-left" type="button" aria-label="Xoay trái">◀</button>
          <button id="fp-right" class="fp-arrow fp-right" type="button" aria-label="Xoay phải">▶</button>
          <div id="fp-help" class="fp-help"></div>
        </div>
        <aside class="echo-side">
          <div class="echo-msg">
            <div class="echo-speaker">PHÒNG QUAN SÁT</div>
            <div class="echo-title" id="fp-title"></div>
            <div class="echo-text" id="fp-text"></div>
          </div>
          <div id="fp-keypad" class="echo-keypad hidden">
            <div class="ek-display" id="fp-kp-display">···</div>
            <div class="ek-grid">
              <button type="button" data-fk="1">1</button><button type="button" data-fk="2">2</button><button type="button" data-fk="3">3</button>
              <button type="button" data-fk="4">4</button><button type="button" data-fk="5">5</button><button type="button" data-fk="6">6</button>
              <button type="button" data-fk="7">7</button><button type="button" data-fk="8">8</button><button type="button" data-fk="9">9</button>
              <button type="button" data-fk="c">C</button><button type="button" data-fk="0">0</button><button type="button" data-fk="ok" class="ek-ok">OK</button>
            </div>
          </div>
        </aside>
      </div>
      <div class="echo-inv">
        <div class="echo-inv-head">
          <span>TÚI ĐỒ</span>
          <small>Chọn một món đồ rồi bấm vào cảnh để dùng. Chọn hai món để ghép lại.</small>
        </div>
        <div id="fp-items" class="echo-items"></div>
      </div>
    </div>
  </div>

  <div id="modal" class="modal hidden" role="dialog" aria-modal="true">
    <div class="modal-panel">
      <div class="modal-head">
        <div id="modal-title" class="modal-title"></div>
        <button id="modal-close" type="button" data-i18n="modal.close">ĐÓNG ✕</button>
      </div>
      <div id="modal-body" class="modal-body"></div>
    </div>
  </div>`
}

/** Replace {p1}/{p2} in ending texts with the names the players typed. */
export function fillNames(text, names) {
  const p1 = names?.p1 || 'KAI'
  const p2 = names?.p2 || 'MIRA'
  return String(text ?? '').replaceAll('{p1}', p1).replaceAll('{p2}', p2)
}

/** Archive modal: route map, then all ending ids (message + clue or hint). */
export function archiveHTML(meta, endings, order, names) {
  const unlockedList = Array.isArray(meta?.endings) ? meta.endings : []
  // archive-bonds button is wired in main.js openArchiveModal()
  const total = order.length
  const count = order.filter(id => unlockedList.includes(id)).length
  const pct = total ? Math.round((count / total) * 100) : 0

  const routes = ENDING_FAMILIES.map(fam => {
    const ids = fam.ids.filter(id => !!endings[id])
    const got = ids.filter(id => unlockedList.includes(id)).length
    const chips = ids
      .map(id => {
        const end = endings[id]
        const on = unlockedList.includes(id)
        return `<span class="route-chip ${on ? 'on' : ''}" style="--ending-color:${end.color}" title="${esc(on ? end.title : t('archive.locked'))}">
          <i></i>${on ? esc(end.viTitle) : '???'}
        </span>`
      })
      .join('')
    return `
      <div class="route-card ${got === ids.length ? 'complete' : ''}">
        <div class="route-head">
          <span class="route-name">${esc(t('archive.family.' + fam.id))}</span>
          <span class="route-count">${got}/${ids.length}</span>
        </div>
        <div class="route-chips">${chips}</div>
      </div>`
  }).join('')

  const cards = order
    .map(id => {
      const end = endings[id]
      if (!end) return ''
      const unlocked = unlockedList.includes(id)
      return `
        <div class="archive-item ${unlocked ? 'unlocked' : 'locked'}" style="--ending-color:${end.color}">
          <div class="archive-tag">${esc(end.tag)} ${unlocked ? '' : '// ' + esc(t('archive.lockedShort'))}</div>
          <div class="archive-name">${unlocked ? esc(end.title) + ' // ' + esc(end.viTitle) : esc(t('archive.locked'))}</div>
          ${
            unlocked
              ? `<p>${esc(fillNames(end.message, names))}</p>
                 <p class="archive-clue"><span>${esc(t('archive.clueNext'))}</span> ${esc(fillNames(end.clue, names))}</p>`
              : `<p class="archive-hint"><span>${esc(t('archive.hintUnlock'))}</span> ${esc(fillNames(endingHint(id), names))}</p>`
          }
        </div>`
    })
    .join('')

  return `
    <div class="archive-intro">
      ${t('archive.intro', { n: count, total })}
      <div class="archive-progress"><i style="width:${pct}%"></i></div>
      <div class="archive-bonds-row">
        <button id="archive-bonds" type="button">${esc(t('bonds.open'))}</button>
        <span>${esc(t('bonds.openNote'))}</span>
      </div>
    </div>
    <div class="archive-routes">
      <div class="archive-routes-head">
        <span>${esc(t('archive.routes'))}</span>
        <small>${esc(t('archive.routesHint'))}</small>
      </div>
      <div class="archive-routes-grid">${routes}</div>
    </div>
    ${cards}`
}

/** Bonds modal: character affection, trust meter and unlocked memories. */
export function bondProfileHTML(state) {
  const trust = state?.stats?.trust || {}
  const flags = state?.flags || {}
  const en = settings.lang === 'en'
  const cards = BONDS.map(b => {
    const value = Math.max(-5, Math.min(5, Number(trust[b.key] || 0)))
    const pct = Math.round(((value + 5) / 10) * 100)
    const unlocked = !!flags['aff_' + b.key]
    return `
      <div class="bond-card ${unlocked ? 'unlocked' : ''}" style="--bond-color:${b.color}">
        <div class="bond-head">
          <span class="bond-icon">${esc(b.icon)}</span>
          <div class="bond-id">
            <div class="bond-name">${esc(b.name)}</div>
            <div class="bond-role">${esc(en ? b.enRole : b.viRole)}</div>
          </div>
          <div class="bond-trust" title="${esc(t('bonds.trust'))}">${value > 0 ? '+' : ''}${value}</div>
        </div>
        <div class="bond-meter"><i style="width:${pct}%"></i></div>
        <div class="bond-meter-labels"><span>-5</span><span>${esc(t('bonds.trust'))}</span><span>+5</span></div>
        <p class="bond-bio">${esc(en ? b.enBio : b.viBio)}</p>
        ${
          unlocked
            ? `<div class="bond-memory"><span>${esc(t('bonds.memoryOn'))}</span><p>${esc(en ? b.enMemory : b.viMemory)}</p></div>`
            : `<div class="bond-hint"><span>${esc(t('bonds.memoryLocked'))}</span><p>${esc(
                t('bonds.hint', { gift: en ? b.enGift : b.viGift, name: b.name })
              )}</p></div>`
        }
      </div>`
  }).join('')

  return `
    <div class="bonds">
      <p class="bonds-intro">${esc(t('bonds.intro'))}</p>
      <div class="bonds-grid">${cards}</div>
    </div>`
}

/** History modal: dialogue and choices grouped by chapter. */
export function historyHTML(entries, levels) {
  if (!Array.isArray(entries) || !entries.length) {
    return `<p class="modal-empty">${esc(t('history.empty'))}</p>`
  }
  let html = ''
  let lastChapter = -1

  for (const entry of entries) {
    const ch = Number.isInteger(entry.chapter) ? entry.chapter : 0
    if (ch !== lastChapter) {
      lastChapter = ch
      html += `<div class="history-chapter">${esc(t('history.chapter', { n: ch + 1 }))}</div>`
    }
    html += `
      <div class="history-item ${entry.choice ? 'is-choice' : ''}">
        <div class="history-head">
          <span class="history-speaker">${esc(entry.speaker || 'HỆ THỐNG')}</span>
          <span class="history-title">${esc(entry.title || '')}</span>
        </div>
        <p>${esc(entry.text || '')}</p>
      </div>`
  }
  return html
}
