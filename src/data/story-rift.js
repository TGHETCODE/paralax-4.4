/* ==========================================================================
   PARALLAX v4.0 // data/story-rift.js
   Dialogue nodes for the four Phase Rift sectors and the extended final
   decision. Importing this file registers everything into data/dialogues.js.
   ========================================================================== */

import { dialogues } from './dialogues.js'
import { gameState } from '../state.js'

const extra = {
  rift1_intro: {
    title: 'BẾN PHA // SECTOR 02',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          (gameState.progress.coop
            ? 'ECHO: Vùng Phân Tách Pha ở phía trước. Màn hình sẽ chia đôi: P1 ở lại World A, P2 sang World B.\n\nBên nào cũng có bậc đá riêng — bên này thấy, bên kia không. Tìm cây cầu của mình đi.'
            : 'ECHO: Vùng Phân Tách Pha ở phía trước. Ở đây có những bậc đá chỉ hiện ra ở một thế giới.\n\nNhấn E để đổi bên. Không thấy đường thì đổi thế giới rồi hãy tính tiếp.'),
        next: 'b'
      },
      b: {
        text: () =>
          (gameState.progress.coop
            ? 'ECHO: Có công tắc nối sang thế giới kia. Một người bấm, người kia đi qua. Cả hai phải cùng đứng trên lõi, rồi cùng đứng ở cửa thoát mới tính.'
            : 'ECHO: Công tắc ở thế giới này mở cổng ở thế giới kia. Nhấn F để tương tác. Lấy lõi rồi ra cửa thoát.'),
        end: true
      }
    }
  },

  rift2_intro: {
    title: 'THƯ VIỆN LỆCH PHA // SECTOR 04',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: 'NOVA: Cổng đồng bộ trước mặt có hai nửa. Một nửa ở World A, một nửa ở World B. Thiếu một bên là nó không chịu mở.\n\nCòn tia laser đằng kia đổi hướng khi có người bấm gương điều phối. Tìm công tắc trước đã rồi hãy bước qua.',
        end: true
      }
    }
  },

  rift3_intro: {
    title: 'XƯỞNG ĐỒNG BỘ // SECTOR 06',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: 'ECHO: Đây từng là xưởng sửa chữa. Hai bên sửa giúp nhau. Bên A hỏng thì bên B gánh.\n\nCông tắc ở đây nối sang tận thế giới kia. Một người mở cổng cho người kia, rồi người kia lại mở cổng cho người này.\n\nĐi một mình thì cứ đổi qua đổi lại thôi. Coi chừng rơi xuống vực pha.',
        end: true
      }
    }
  },

  rift4_intro: {
    title: 'ĐỈNH SÓNG // SECTOR 08',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: 'NOVA: Đỉnh Sóng đây rồi. Không khí ở đây đặc đến mức anh nghe được nhịp tim mình vọng lại, chậm hơn một chút.\n\nCó hai dải vực và hai lớp cổng. Sàn pha, cổng đồng bộ, laser đổi hướng, công tắc chéo — gói hết vào một chỗ.\n\nECHO: Phía sau nữa là lõi cuối. Tôi không biết nên gọi thứ đang chờ ở đó là gì. Cứ qua Đỉnh Sóng trước đã.',
        end: true
      }
    }
  }
}

Object.assign(dialogues, extra)

/* ---------- Final decision: endings 5, 6 and the anchor route -------------- */

const finalChoices = dialogues.final_choice?.nodes?.a?.choices
if (finalChoices) {
  const add = (choice) => {
    if (!finalChoices.some(c => c.intent === choice.intent)) finalChoices.push(choice)
  }

  add({
    text: 'GIỮ NHỊP HAI THẾ GIỚI — để cả hai phía cùng nghe tiếng vọng.',
    intent: 'ch2_bridge',
    requires: (state) => !!(state?.progress?.coop || state?.flags?.ch2HeardBoth || state?.flags?.listenedVoice)
  })

  add({
    text: 'ĐÁP LỜI TIẾNG VỌNG — đi vào tiếng gọi, nghe từng người một.',
    intent: 'ch2_echo'
  })

  add({
    text: 'NEO LÕI LẠI — trả ký ức về, để Nova giữ nhịp.',
    intent: 'ch2_anchor',
    requires: { trust: { nova: 1 } }
  })
}
