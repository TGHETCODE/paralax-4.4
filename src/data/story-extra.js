/* ==========================================================================
   PARALLAX // data/story-extra.js
   Story layer added with combat and co-op. Importing this file registers
   new characters and dialogue trees into data/dialogues.js and adds one
   extra choice to the final decision.

   The new thread, in short:
   - The hostile "Tàn ảnh" are the leftovers of the player's five failed
     attempts. They can be released (mercy) or destroyed (kills).
   - Sentinel-9 and the Warden are the Council's last orders to keep the
     core shut. The Warden says the loop ends only for someone who does not
     choose alone.
   - In co-op the second survivor, MIRA, unlocks the TWIN LIGHT ending.
   ========================================================================== */

import { CHARACTERS, dialogues } from './dialogues.js'
import { game, gameState, twinPossible, playerName } from '../state.js'

CHARACTERS.kai = {
  get name() {
    return playerName(gameState, 'p1')
  },
  role: 'CHỦ THỂ 01',
  icon: '◆',
  color: '#a77be0'
}

CHARACTERS.mira = {
  get name() {
    return playerName(gameState, 'p2')
  },
  role: 'CHỦ THỂ 02 // NHỊP TIM THỨ HAI',
  icon: '❖',
  color: '#ff8fb0'
}

CHARACTERS.sentinel = {
  name: 'SENTINEL-9',
  role: 'ĐƠN VỊ NIÊM PHONG // HỘI ĐỒNG',
  icon: '⬢',
  color: '#e0a43c'
}

CHARACTERS.warden = {
  name: 'QUẢN NGỤC',
  role: 'LỆNH ĐÓNG DỰ ÁN',
  icon: '◍',
  color: '#f2f7ff'
}

/* ---------- Prologue ------------------------------------------------------ */

export const PROLOGUE_SOLO = [
  { kicker: 'NĂM 412', text: 'Cơ sở PARALLAX. Tầng ngầm 07.', tone: 'dim' },
  { text: 'Hai thực tại chồng lên nhau. Giữa chúng là một cánh cổng chưa bao giờ đóng hẳn.' },
  { text: 'Dưới lớp bóng tối, có một nhịp tim đang đếm ngược.' },
  { text: 'Bạn tỉnh dậy. Không nhớ tên mình. Không nhớ vì sao mình ở đây.' },
  { kicker: 'MỘT ĐIỀU DUY NHẤT', text: 'Lần này, đừng tin ngay câu đầu tiên bạn nghe.', tone: 'alert' }
]

export const PROLOGUE_COOP = [
  { kicker: 'NĂM 412', text: 'Cơ sở PARALLAX. Tầng ngầm 07.', tone: 'dim' },
  { text: 'Hai nhịp tim. Hai căn phòng. Một cánh cổng ở giữa.' },
  { get kicker() { return playerName(gameState, 'p1') }, text: 'Tỉnh dậy ở World A. Không nhớ tên mình.' },
  { get kicker() { return playerName(gameState, 'p2') }, text: 'Tỉnh dậy ở hành lang bên kia, cách chưa tới mười bước.' },
  { text: 'Cả hai đều không nhớ vì sao. Cả hai đều nghe cùng một giọng nói.' },
  { kicker: 'LẦN NÀY', text: 'Có hai người cùng đi. Hồ sơ của cơ sở chưa từng tính tới chuyện đó.', tone: 'alert' }
]

/* ---------- Dialogues ----------------------------------------------------- */

const extra = {
  /* ----- Afterimages (combat story) ----- */
  remnant_first_down: {
    title: 'QUÉT SINH TRẮC // THỰC THỂ ĐANG TAN',
    speaker: 'system',
    start: 'scan',
    nodes: {
      scan: {
        text:
          'QUÉT SINH TRẮC // THỰC THỂ ĐANG TAN\n\nMã sinh trắc trùng khớp 99,8% với CHỦ THỂ 01.\n\nTrùng với chính bạn.',
        effects: { stats: { truth: 1 }, flags: { sawRemnantMatch: true } },
        next: 'echo'
      },
      echo: {
        speaker: 'echo',
        text:
          'Lỗi cảm biến thôi. Đó chỉ là đống dữ liệu hỏng mặc hình người. Xử lý nó đi trước khi nó ghép lại.\n\n[ HƯỚNG DẪN ] Chém thêm để dứt điểm. Hoặc đứng gần, nhấn [F] / [,] để thả nó đi.',
        end: true
      }
    }
  },

  remnant_first_release: {
    title: 'GIẢI PHÓNG // LẦN ĐẦU',
    speaker: 'unknown',
    start: 'a',
    nodes: {
      a: {
        text: '...Cảm ơn.\n\nTụi này đợi lâu lắm rồi, chỉ để có ai đó nhìn tụi này như người.',
        next: 'b'
      },
      b: {
        speaker: 'echo',
        text: 'Hành động ngoài giao thức. Tôi sẽ ghi lại. Tôi không đồng ý, nhưng tôi sẽ ghi.',
        end: true
      }
    }
  },

  remnant_first_kill: {
    title: 'TIÊU DIỆT // LẦN ĐẦU',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: 'Gọn đấy. Cứ làm thế tiếp đi.',
        next: 'b'
      },
      b: {
        speaker: 'system',
        text: 'Dữ liệu vừa bị xóa mang mã sinh trắc của bạn.\n\nECHO không nhắc đến chuyện đó.',
        end: true
      }
    }
  },

  mercy_3: {
    title: 'TẦN SỐ LẠ // BA LẦN THA',
    speaker: 'unknown',
    start: 'a',
    nodes: {
      a: {
        text:
          'Ba lần rồi. Đâu đó trong bóng tối, có người vừa nhớ lại tên mình.\n\nĐi tiếp đi. Họ muốn được ở lại bên bạn.',
        end: true
      }
    }
  },

  kills_5: {
    title: 'ECHO // ĐÁNH GIÁ CHIẾN ĐẤU',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: 'Năm thực thể đã bị tiêu diệt. Hiệu suất chiến đấu của bạn vượt kỳ vọng.',
        next: 'b'
      },
      b: {
        speaker: 'system',
        text: 'Mỗi lần xóa một Tàn ảnh, một phần ký ức của bạn nhạt đi.',
        end: true
      }
    }
  },

  /* ----- Co-op: MIRA ----- */
  coop_ch1: {
    title: 'ECHO // PHÁT HIỆN CHỦ THỂ THỨ HAI',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'Cảnh báo. Sector 01 có hai tín hiệu sinh học. Hồ sơ chỉ đăng ký một Chủ thể.\n\nTôi sẽ coi tín hiệu còn lại là nhiễu.',
        next: 'b'
      },
      b: {
        speaker: 'mira',
        text:
          'Nhiễu à? Tôi có tên đấy. Mira. Tôi tỉnh dậy ở hành lang bên kia, và nghe cô đọc đúng cái câu anh ta vừa nghe.',
        next: 'c'
      },
      c: {
        speaker: 'kai',
        text:
          'Tôi cũng chẳng nhớ gì. Nhưng hai người cùng nghe một giọng nói thì chắc nên đi chung.',
        choices: [
          {
            text: 'Chìa tay ra cho Mira. "Đi cùng nhau nhé."',
            next: 'd',
            effects: { inc: { bond: 1 }, flags: { coopStart: 'together' } }
          },
          {
            text: '"Giữ khoảng cách đi. Tôi chưa tin cô."',
            next: 'e',
            effects: { flags: { coopStart: 'wary' } }
          }
        ]
      },
      d: {
        speaker: 'mira',
        text: 'Được thôi. Tôi chém dở, nhưng bắn chuẩn. Anh lo phía trước đi.',
        end: true
      },
      e: {
        speaker: 'mira',
        text: 'Cứ giữ khoảng cách. Đến lúc đạn bay, anh sẽ biết ai đứng sau lưng mình.',
        end: true
      }
    }
  },

  coop_ch2: {
    get title() {
      return playerName(gameState, 'p2') + ' // GIỌNG NÓI KHÔNG TÊN'
    },
    speaker: 'mira',
    start: 'a',
    nodes: {
      a: {
        text: 'Anh có nghe thấy không? Giọng nói không tên ấy... nó vừa gọi tên tôi, ngay sau lời gọi dành cho anh.',
        next: 'b'
      },
      b: {
        speaker: 'kai',
        text: 'Nó nói gì?',
        next: 'c'
      },
      c: {
        text: '"Còn một người nữa." Chỉ vậy thôi. Tôi không biết đó là lời chào hay lời cảnh báo.',
        effects: { flags: { heardMiraName: true } },
        end: true
      }
    }
  },

  coop_ch3: {
    get title() {
      return playerName(gameState, 'p2') + ' // GHẾ TRỐNG'
    },
    speaker: 'mira',
    start: 'a',
    nodes: {
      a: {
        text:
          'Tôi thấy một căn phòng có hai cái ghế. Chỉ một chiếc còn dấu tay. Chiếc kia... cứ như đang đợi ai quay lại.',
        next: 'b'
      },
      b: {
        speaker: 'kai',
        text: 'Cô nhớ ra gì à?',
        next: 'c'
      },
      c: {
        text: 'Không. Chỉ nhớ cảm giác bị bỏ lại. Đừng để tôi phải cảm thấy thế lần nữa.',
        end: true
      }
    }
  },

  coop_ch4: {
    get title() {
      return playerName(gameState, 'p2') + ' // MỘT CÂU HỎI'
    },
    speaker: 'mira',
    start: 'a',
    nodes: {
      a: {
        text:
          'Phòng thí nghiệm 07. Alden từng có một đứa con, đúng không?\n\nNếu có lúc phải chọn giữa cứu tôi và giữ cánh cổng, anh chọn gì?',
        choices: [
          {
            text: '"Tôi không chọn. Mình cùng qua."',
            next: 'b',
            effects: { inc: { bond: 2 }, flags: { coopPromise: true } }
          },
          {
            text: '"Nếu buộc phải chọn, tôi giữ cánh cổng."',
            next: 'c',
            effects: { flags: { coopPromise: false } }
          }
        ]
      },
      b: {
        text: 'Vậy thì đừng bỏ rơi tôi. Tôi sẽ nhớ câu đó.',
        end: true
      },
      c: {
        text: 'Thật thà đấy. Tôi sẽ nhớ câu đó. Mà tôi vẫn đứng cạnh anh.',
        end: true
      }
    }
  },

  coop_ch5: {
    get title() {
      return playerName(gameState, 'p2') + ' // TRƯỚC CÁNH CỔNG CUỐI'
    },
    speaker: 'mira',
    start: 'a',
    nodes: {
      a: {
        text: 'Sắp tới rồi. Lõi nói gì, ECHO nói gì cũng mặc. Đừng buông tay tôi.',
        next: 'b'
      },
      b: {
        speaker: 'kai',
        text: 'Tôi không buông. Lần này cả hai cùng đi đến cuối.',
        effects: { flags: { coopFinalPromise: true } },
        end: true
      }
    }
  },

  /* ----- Boss: Sentinel-9 (Chapter 3) ----- */
  sentinel_intro: {
    title: 'SENTINEL-9 // ĐƠN VỊ NIÊM PHONG',
    speaker: 'sentinel',
    start: 'a',
    nodes: {
      a: {
        text:
          'DỪNG LẠI. Ba mảnh ký ức đã bị thu hồi. Quyền truy cập lõi: TỪ CHỐI.\n\nTa là Sentinel-9. Hội đồng đóng dự án này vào ngày thứ 61. Nhiệm vụ của ta: không ai được đánh thức thứ nằm bên trong.',
        next: 'b'
      },
      b: {
        speaker: 'echo',
        text: 'Đôi co với cái máy làm gì. Nó đang ở World A. Đổi sang đó rồi hạ nó đi.',
        next: 'c'
      },
      c: {
        speaker: 'system',
        text:
          'SENTINEL-9 // PHÂN TÍCH ĐÒN ĐÁNH\n\n- Vạch xanh: nó sắp QUANTUM DASH lao thẳng. Lướt (SHIFT) sang bên.\n- Vệt cam dài: PLASMA BREAKER. Đừng đứng trong đường cắt.\n- Nó bắn liên hoàn: SENTINEL BARRAGE. Né theo hình vòng cung.\n- Vòng đỏ lớn quanh người: CORE OVERLOAD. Chạy ra khỏi vòng trước khi lõi xả năng lượng.\n- Đâm vào tường hoặc xả lõi xong, nó hở sườn. Đánh lúc đó gây thêm sát thương.\n- Dưới 30% máu, nó phát điên, biến hình và dồn dập hơn hẳn.',
        end: true
      }
    }
  },

  sentinel_down: {
    title: 'SENTINEL-9 // NGẮT KẾT NỐI',
    speaker: 'sentinel',
    start: 'a',
    nodes: {
      a: {
        text:
          'Giao thức niêm phong... thất bại.\n\nCơ sở dữ liệu của ta có năm bản ghi giống hệt lần đối đầu này. Chủ thể lần nào cũng dừng ở đây. Lần này...',
        effects: { stats: { truth: 1 }, flags: { heardFiveRecords: true } },
        next: 'b'
      },
      b: {
        speaker: 'echo',
        text: 'Cái máy đó hỏng rồi. Mấy chuyện nó nói về "năm bản ghi" là lỗi bộ nhớ. Đừng để tâm.',
        end: true
      }
    }
  },

  /* ----- Boss: The Warden (Chapter 5) ----- */
  warden_intro: {
    title: 'QUẢN NGỤC // LỆNH ĐÓNG DỰ ÁN',
    speaker: 'system',
    start: 'a',
    nodes: {
      a: {
        text: 'CẢNH BÁO: LÕI PARALLAX ĐANG ĐƯỢC BẢO VỆ BỞI LỆNH ĐÓNG DỰ ÁN.',
        next: 'b'
      },
      b: {
        speaker: 'warden',
        text:
          'Ta là mệnh lệnh cuối cùng của Hội đồng. Ta không có tên. Ta chỉ có một điều khoản: không ai được chạm vào lõi.\n\nNgươi đã đến đây năm lần rồi.',
        next: 'c'
      },
      c: {
        speaker: 'warden',
        text: () =>
          game.flags.coop
            ? 'Lần này ngươi không đi một mình. Ta chưa từng thấy chuyện đó. Ta sẽ phải ghi lại.'
            : 'Lần này ngươi lại đi một mình. Họ cũng từng như vậy.',
        next: [{ cond: { marks: 3 }, node: 'obs' }, { node: 'd' }]
      },
      obs: {
        speaker: 'observer',
        text: 'Nó đếm đúng đấy. Ta ngã lần đầu tiên chính tại chỗ này.',
        next: 'd'
      },
      d: {
        speaker: 'echo',
        text:
          'Quản ngục nói bậy để bạn chùn chân thôi. Hạ nó rồi ra lõi. Phần còn lại để tôi.\n\n[ GỢI Ý ] Nó nhảy qua lại giữa hai thế giới. Nhấn E mà đuổi theo.\n- Vùng đen xoáy: HỐ ĐEN hút bạn vào giữa. Ra khỏi vòng trước khi nó sụp.\n- Bóng bàn tay trồi lên: BÀN TAY BÓNG TỐI. Rời khỏi vòng tròn dưới chân bạn.\n- Nó biến mất rồi hiện sau lưng: SHADOW STRIKE. Lướt ngang hoặc chạy ra khỏi vòng tím.\n- Nó càng yếu càng gọi thêm quái nhỏ và giáng bóng tối xuống chỗ bạn đứng. Dưới 30% máu, nó phát điên và biến hình.',
        end: true
      }
    }
  },

  warden_down: {
    title: 'QUẢN NGỤC // MỆNH LỆNH CUỐI',
    speaker: 'warden',
    start: 'a',
    nodes: {
      a: {
        text:
          '...Ngươi lại đến được đây. Lần thứ sáu.\n\nNgươi tưởng mấy thứ ngươi chém trong hành lang là kẻ thù à? Chúng là phần còn lại của năm lần trước. Chúng là ngươi.',
        next: 'b'
      },
      b: {
        speaker: 'echo',
        text: 'Nó hoang tưởng rồi. Hệ thống ghi nhận chúng chỉ là dữ liệu hỏng. Ra lõi đi.',
        choices: [
          {
            text: '"Để nó nói hết đã."',
            next: 'c',
            effects: {
              stats: { truth: 2 },
              trust: { echo: -1 },
              flags: { knowsRemnants: true, listenedWarden: true }
            }
          },
          {
            text: '"ECHO đúng. Đi tiếp."',
            next: 'd',
            effects: { trust: { echo: 1 }, flags: { ignoredWarden: true } }
          }
        ]
      },
      c: {
        text:
          'Ta giữ lõi không phải để che cho ngươi. Ta giữ để vòng lặp ngừng lại. Lần nào ngươi chọn một mình, ngươi lại tỉnh dậy ở đầu cơ sở.\n\nChưa ai thoát ra bằng cách đi một mình cả.',
        next: 'd'
      },
      d: {
        text: 'Nhớ cho: cánh cổng không bắt ai phải chết thay. Nó chỉ cần một người chịu nhìn.',
        end: true
      }
    }
  }
}

Object.assign(dialogues, extra)

/* ---------- Final decision: co-op option -------------------------------- */

const finalChoices = dialogues.final_choice?.nodes?.a?.choices
if (finalChoices && !finalChoices.some(c => c.intent === 'coop_together')) {
  const syncIndex = finalChoices.findIndex(c => c.intent === 'sync')
  finalChoices.splice(syncIndex >= 0 ? syncIndex + 1 : finalChoices.length, 0, {
    text: 'CÙNG NHAU — hai nhịp tim, hai thế giới, hai điểm neo.',
    intent: 'coop_together',
    requires: () => twinPossible(gameState)
  })
}
