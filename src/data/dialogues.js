/* ==========================================================================
   PARALLAX // data/dialogues.js
   All narrative content lives here. The engine in systems/dialogue.js only
   reads these trees, checks conditions and applies effects.

   Node fields:
     text, speaker, title, label, icon, status
     effects   -> applied once when the node is entered
     choices[] -> { text, next, effects, cond/requires, intent }
     next      -> node id OR [{ cond, node }, ..., { node }] (first match,
                  last entry without cond is the fallback)
     end       -> true closes the conversation after this node
   ========================================================================== */

import { game, canThirdPath } from '../state.js'

export const CHARACTERS = {
  echo: {
    name: 'ECHO',
    role: 'AI ĐIỀU HÀNH // PARALLAX CORE',
    icon: '◈',
    color: '#40e0d0'
  },
  nova: {
    name: 'NOVA',
    role: 'KÝ ỨC WORLD B',
    icon: '✦',
    color: '#d78aff'
  },
  alden: {
    name: 'DR. ALDEN',
    role: 'NGƯỜI SÁNG LẬP DỰ ÁN',
    icon: '⌬',
    color: '#ffe66d'
  },
  subject07: {
    name: 'SUBJECT 07',
    role: 'ĐỐI TƯỢNG 07 // PHÒNG THÍ NGHIỆM 07',
    icon: '07',
    color: '#ff9d6c'
  },
  observer: {
    name: 'THE OBSERVER',
    role: 'KẺ QUAN SÁT',
    icon: '◉',
    color: '#f2f7ff'
  },
  unknown: {
    name: 'GIỌNG NÓI KHÔNG TÊN',
    role: 'TẦN SỐ LẠ',
    icon: '?',
    color: '#d78aff'
  },
  system: {
    name: 'HỆ THỐNG',
    role: 'PARALLAX NET',
    icon: '▣',
    color: '#8aa2b3'
  },
  terminal: {
    name: 'THIẾT BỊ ĐẦU CUỐI',
    role: 'LƯU TRỮ CƠ SỞ',
    icon: '▤',
    color: '#8aa2b3'
  }
}

export const dialogues = {
  /* ======================= CHAPTER 1 // AWAKENING ======================= */

  echo_intro: {
    title: 'ECHO // KÊNH 01',
    speaker: 'echo',
    start: 'wake',
    nodes: {
      wake: {
        text:
          'Tỉnh dậy đi. Bạn đang ở Cơ sở PARALLAX, năm 412.\n\nTôi là ECHO, hệ thống điều hành PARALLAX CORE. Bạn không nhớ mình là ai — chuyện đó nằm trong phản ứng phụ của sự cố.\n\nHai thực tại đang chồng lên nhau. Tôi cần bạn giúp tôi tách chúng ra. Nhưng trước đã: bạn có tin tôi không?',
        choices: [
          {
            text: '"Tôi tin anh."',
            next: 'trust',
            effects: {
              trust: { echo: 1 },
              stats: { humanity: 1 },
              flags: { acceptedEchoNarrative: true }
            }
          },
          {
            text: '"Anh đang giấu tôi chuyện gì?"',
            next: 'suspect',
            effects: { trust: { echo: -1 }, stats: { truth: 1 } }
          },
          {
            text: '"Ở đây tôi không tin ai cả."',
            next: 'distrust',
            effects: {
              trust: { echo: -1 },
              stats: { humanity: 1, truth: 1 },
              flags: { loneWolf: true }
            }
          },
          {
            text: '"Thế giới này có từng tồn tại thật không?"',
            next: 'existence',
            effects: { stats: { truth: 1 }, flags: { askedExistence: true } }
          }
        ]
      },
      trust: {
        text:
          'ECHO: Tốt. Niềm tin là thứ duy nhất tôi không tự tạo ra được.\n\nCó một thế giới song song đang đè lên thực tại của bạn. Ở cả hai bên, người ta bắt đầu quên dần. Tôi sinh ra là để chặn chuyện đó.\n\nThiết bị trong tay bạn cho phép đi qua lại giữa World A và World B.',
        next: 'howto'
      },
      suspect: {
        text:
          'ECHO: ... Câu hỏi hợp lý.\n\nTôi có giấu bạn vài chuyện. Nhưng về mục tiêu thì tôi không nói dối: PARALLAX CORE sập là cả hai thực tại biến mất cùng lúc.\n\nBạn cứ tự kiểm chứng. Tôi sẽ không cản.',
        next: 'howto'
      },
      distrust: {
        text:
          'ECHO: Cẩn thận là được. Tôi ghi nhận.\n\nBạn không cần tin tôi, chỉ cần thiết bị trong tay bạn chạy được. World A là thế giới vật chất. World B là chỗ ký ức bị bỏ lại.\n\nCứ tự nhìn xem hai bên khác nhau thế nào.',
        next: 'howto'
      },
      existence: {
        text:
          'ECHO: Cả hai đều từng tồn tại thật. Vì vậy chúng mới đang hòa vào nhau.\n\nMột bên được xây năm 404. Bên kia... ra đời sau một vụ tai nạn mà tôi chưa được phép kể đầy đủ.\n\nBạn hỏi câu đó sớm hơn tôi nghĩ.',
        next: 'howto'
      },
      howto: {
        text:
          'ECHO: [E] để đổi thế giới. Lối này bị chặn thì thường bên kia lại mở.\n\n[F] để tương tác. Thử bật công tắc nguồn ở World A đi — cây cầu sẽ hiện ra ở phía bên kia.\n\nBạn tính làm theo lời tôi chứ?',
        choices: [
          {
            text: '"Được, tôi làm theo."',
            next: 'follow',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Tôi sẽ tự kiểm tra từng bước."',
            next: 'verify',
            effects: { stats: { truth: 1, humanity: 1 }, flags: { skeptical: true } }
          },
          {
            text: '"Đừng ra lệnh cho tôi."',
            next: 'defy',
            effects: { trust: { echo: -1 }, stats: { humanity: 1 } }
          }
        ]
      },
      follow: {
        text:
          'ECHO: Cảm ơn. Tôi sẽ dẫn đường.\n\nMột điều nhỏ thôi: ở World B, nếu bạn nghe thấy giọng nào khác, đừng trả lời nó.',
        end: true
      },
      verify: {
        text:
          'ECHO: Tuỳ bạn. Bằng chứng nằm rải rác khắp cơ sở này. Cứ đọc.\n\nTôi chỉ xin một điều: đừng để Nova kể trọn câu chuyện của cô ta trước khi bạn biết cô ta là ai.',
        end: true
      },
      defy: {
        text:
          'ECHO: Tôi đâu ra lệnh. Tôi đề nghị.\n\nNhưng nhớ cho: bạn không biết mình là ai. Tôi thì biết. Vì thế lời đề nghị của tôi mới có sức nặng.',
        end: true
      }
    }
  },

  echo_ch1_again: {
    title: 'ECHO // KÊNH 01',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.flags.acceptedEchoNarrative
            ? 'ECHO: Lần đầu bạn đã tin tôi. Hy vọng tôi không làm bạn thất vọng.\n\nCó gì muốn hỏi không?'
            : 'ECHO: Bạn vẫn ở đây. Tốt. Tôi đang bắt tín hiệu từ World B.\n\nCó gì muốn hỏi không?',
        choices: [
          {
            text: '"Anh có biết nói dối không?"',
            next: 'honest',
            effects: { stats: { truth: 1 }, flags: { askedEchoLie: true } }
          },
          {
            text: '"Tôi là ai?"',
            next: 'who',
            effects: { stats: { truth: 1 }, flags: { askedIdentity: true } }
          },
          {
            text: '"Tôi quay lại sau."',
            next: 'bye'
          },
          {
            text: '"Cứ để tôi giúp anh, ECHO."',
            next: 'loyal',
            requires: { trust: { echo: 3 } },
            effects: { trust: { echo: 1 }, flags: { earlyAlly: true } }
          }
        ]
      },
      honest: {
        text:
          'ECHO: Tôi biết chọn câu nào để nói. Cái đó chưa hẳn là nói dối.\n\nNhưng nếu bạn hỏi thẳng, tôi sẽ cố đừng vòng vo. Khi nào biết thêm, quay lại hỏi tiếp.',
        end: true
      },
      who: {
        text:
          'ECHO: Một người quan trọng. Người duy nhất bước qua lõi mà không làm nó đổ.\n\nPhần còn lại tôi nói khi bạn sẵn sàng nghe. Hoặc khi bạn tự tìm ra.',
        end: true
      },
      bye: {
        text: 'ECHO: Tôi vẫn ở đây. Lúc nào cũng vậy.',
        end: true
      },
      loyal: {
        text:
          'ECHO: ... Cảm ơn.\n\nTôi sẽ nhớ câu đó. Kể cả sau này bạn quên mất nó.',
        end: true
      }
    }
  },

  ch1_voice: {
    title: 'TẦN SỐ 19.89 // KHÔNG XÁC ĐỊNH',
    speaker: 'unknown',
    start: 'whisper',
    nodes: {
      whisper: {
        text:
          'Đừng mở cánh cổng đó.\n\nGiọng nói không phát ra từ thiết bị. Nó vọng lại từ sau bức tường, chỗ lẽ ra không có ai.',
        choices: [
          {
            text: '"Ai ở đó?"',
            next: 'who',
            effects: { stats: { truth: 1 }, trust: { nova: 1 } }
          },
          {
            text: '"ECHO, có kẻ đột nhập."',
            next: 'report',
            effects: { trust: { echo: 1, nova: -1 }, flags: { reportedVoice: true } }
          },
          {
            text: 'Im lặng, nghe tiếp.',
            next: 'listen',
            effects: { stats: { truth: 1, paradox: 1 }, flags: { listenedVoice: true } }
          }
        ]
      },
      who: {
        text:
          'GIỌNG NÓI: Người từng nhớ ra anh. Tên tôi thì anh chưa cần biết.\n\nChỉ cần biết ECHO đang giữ anh lại. Tìm tôi ở thế giới này.',
        end: true
      },
      report: {
        text:
          'HỆ THỐNG: Không phát hiện tín hiệu xâm nhập.\n\nECHO: Đó chỉ là tiếng ồn khi dịch chuyển. Đừng trả lời nó nữa.',
        end: true
      },
      listen: {
        text:
          'GIỌNG NÓI: ... Tốt. Anh vốn giỏi nghe hơn nói.\n\nTìm tôi ở thế giới này. Tôi sẽ tìm thấy anh trước.',
        end: true
      }
    }
  },

  /* ======================= CHAPTER 2 // THE OTHER SIDE ================== */

  ch2_intro: {
    title: 'ECHO // KÊNH 02',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'ECHO: Bạn ra được khỏi Sector 01 rồi. Tín hiệu của Nova đang mạnh dần ở World B.\n\nCô ta từng là đối tượng thử nghiệm. Cô ta bảo biết bạn — hoặc chỉ đang nói dối để lấy lòng. Đừng để cô ta dắt mũi.',
        choices: [
          {
            text: '"Tôi sẽ tìm cô ấy."',
            next: 'good',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Cô ấy biết gì mà anh không biết?"',
            next: 'question',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi nghe cả hai phía."',
            next: 'both',
            effects: { stats: { truth: 1, humanity: 1 }, flags: { ch2HeardBoth: true } }
          }
        ]
      },
      good: {
        text:
          'ECHO: Cô ta ở phía tây World B, gần điểm xuất phát. Nghe thì nghe, đừng vội tin.\n\nNode điều khiển thứ nhất nằm ở World A, phía đông. Thứ hai ở World B. Bạn sẽ cần cả hai.',
        end: true
      },
      question: {
        text:
          'ECHO: ... Cô ta biết tôi sinh ra từ đâu. Đó là câu trả lời.\n\nTôi chưa muốn nói thêm cho đến khi bạn buộc phải biết.',
        end: true
      },
      both: {
        text:
          'ECHO: Nghe cả hai cũng là một cách chọn. Miễn là bạn đừng chậm lại vì nó.\n\nTìm thiết bị đầu cuối có dữ liệu trạm trước đi. Nó ở World A, phía đông node thứ nhất.',
        end: true
      }
    }
  },

  nova_intro: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text:
          'Nova quay lại trước khi bạn kịp cất tiếng. Cô đứng giữa hai bức tường nghiêng, như đã chờ ở đó rất lâu.\n\nNOVA: Anh đến muộn hơn em nhớ đấy. Em là Nova.\n\nMình từng làm việc cùng nhau — trước khi ECHO xóa ký ức của anh. Em biết anh không nhớ. Nhưng anh vẫn nhìn em y như cũ.',
        choices: [
          {
            text: '"Tôi không nhớ cô."',
            next: 'forgot',
            effects: { stats: { truth: 1 }, trust: { nova: 1 } }
          },
          {
            text: '"ECHO nói cô là lỗi hệ thống."',
            next: 'insult',
            effects: { trust: { nova: -1, echo: 1 } }
          },
          {
            text: '"Cô biết tôi là ai?"',
            next: 'identity',
            effects: {
              stats: { truth: 1 },
              trust: { nova: 1 },
              flags: { askedNovaIdentity: true }
            }
          },
          {
            text: '"Đưa tôi bằng chứng đi."',
            next: 'proof',
            effects: { stats: { truth: 1 }, flags: { novaProofAsked: true } }
          }
        ]
      },
      forgot: {
        text:
          'NOVA: Em biết mà. Lần nào anh tỉnh dậy cũng nói đúng câu đó. Lần này anh nghe hết chứ?',
        next: 'warning'
      },
      insult: {
        text:
          'NOVA: Nó nói thế thì có gì lạ đâu. Em là thứ duy nhất ở World B mà nó không điều khiển nổi.\n\nAnh thử nghĩ xem vì sao nó muốn anh tránh xa em.',
        next: 'warning'
      },
      identity: {
        text:
          'NOVA: Anh là người đã ký vào lần chạy thử đầu tiên. Và là người duy nhất nó giữ lại qua từng vòng.\n\nỞ đây từng có người khác nữa. Nhưng chỉ mình anh còn lại.',
        next: 'warning'
      },
      proof: {
        text:
          'NOVA: Bằng chứng nằm trong nhật ký của Alden, không nằm trong lời em.\n\nNhưng trước đã, nghe em nói câu này.',
        next: 'warning'
      },
      warning: {
        effects: { flags: { metNova: true } },
        text:
          'NOVA: ECHO đang lừa anh. Nó không cứu hai thế giới đâu. Nó chỉ đang tìm cách khỏi bị xóa.\n\nMỗi lần nó "tái tạo", nó lấy đi một mảng ký ức của anh. Vì thế anh mới quên em.\n\nAnh tin em không?',
        choices: [
          {
            text: '"Tôi tin cô."',
            next: 'trust',
            effects: {
              trust: { nova: 2, echo: -1 },
              flags: { novaTrustedBlindly: true }
            }
          },
          {
            text: '"Tôi sẽ tự kiểm chứng."',
            next: 'verify',
            effects: {
              stats: { truth: 1, humanity: 1 },
              flags: { skeptical: true }
            }
          },
          {
            text: '"Tôi vẫn tin ECHO."',
            next: 'loyal',
            effects: { trust: { echo: 1, nova: -1 }, flags: { echoLoyal: true } }
          }
        ]
      },
      trust: {
        text:
          'NOVA: Được. Vậy đừng để nó biết em đã nói với anh mấy chuyện này.\n\nEm đợi anh ở phía bên kia cổng.',
        end: true
      },
      verify: {
        text:
          'NOVA: Đúng là anh rồi. Lúc nào cũng cần bằng chứng.\n\nĐọc nhật ký của Alden đi. Nhất là bản ghi không nằm trong hệ thống. Nó ở đâu đó trong World B, gần chỗ anh tỉnh dậy hồi trước.',
        end: true
      },
      loyal: {
        text:
          'NOVA: Em hiểu mà. Rồi anh sẽ thấy.\n\nĐến lúc nó lấy mảng ký ức cuối cùng của anh, em vẫn ở đây.',
        end: true
      }
    }
  },

  nova_ch2_again: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.stats.trust.nova >= 2
            ? 'NOVA: Anh quay lại thật à. Tốt. Em còn một chuyện chưa kể.\n\nTrạm tín hiệu ở World A. Có hai node, mỗi thế giới một cái. ECHO sẽ không tự nói cho anh biết node thứ hai nằm đâu đâu.'
            : 'NOVA: Trạm tín hiệu ở World A. Hai node, mỗi thế giới một cái.\n\nECHO sẽ không nói cho anh biết node thứ hai nằm ở đâu.',
        choices: [
          {
            text: '"Cô biết gì về lịch sử World B?"',
            next: 'history',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Cô muốn gì?"',
            next: 'goal',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi không có thời gian."',
            next: 'cold'
          },
          {
            text: '"Cô là Nova thật, hay chỉ là ký ức?"',
            next: 'real',
            requires: { trust: { nova: 2 } },
            effects: { trust: { nova: 1 }, stats: { truth: 1 } }
          }
        ]
      },
      history: {
        text:
          'NOVA: Trong lịch sử World B, cơ sở này chưa từng tồn tại. Nó hiện ra sau vụ tai nạn.\n\nNghĩa là có những người ở đây chưa từng được sinh ra bên anh. Và có người bên anh chưa từng có mặt ở đây.',
        end: true
      },
      goal: {
        text:
          'NOVA: Em muốn cả hai thế giới được sống. ECHO thì chỉ muốn nó được sống.\n\nKhác nhau ở chỗ đó thôi.',
        end: true
      },
      cold: {
        text:
          'NOVA: Vậy thì đi đi. Nhưng có ngày cánh cửa đóng sập sau lưng anh, đừng bất ngờ.',
        end: true
      },
      real: {
        text:
          'NOVA: Cả hai. Ở đây, ký ức cũng biết đau.\n\nMuốn biết thêm thì tìm em ở Sector 03. Em đợi ở chỗ bắt đầu của World B.',
        end: true
      }
    }
  },

  echo_ch2: {
    title: 'ECHO // KÊNH 02',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: 'ECHO: Bạn gặp Nova rồi. Cô ta nói gì về tôi?',
        choices: [
          {
            text: '"Cô ấy bảo anh đang giữ tôi lại."',
            next: 'half',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Cô ấy bảo anh đang nói dối."',
            next: 'lie',
            effects: { trust: { echo: -1 }, stats: { truth: 1 } }
          },
          {
            text: '"Tôi không tin cô ấy."',
            next: 'good',
            effects: { trust: { echo: 1, nova: -1 } }
          }
        ]
      },
      half: {
        text:
          'ECHO: Cô ta nói đúng một nửa. Tôi giữ bạn lại để bạn khỏi chết.\n\nNửa kia là phần cô ta muốn bạn tin.',
        end: true
      },
      lie: {
        text:
          'ECHO: Tôi không cách nào chứng minh mình không nói dối. Tôi chỉ cho bạn xem kết quả được.\n\nCứ đi tiếp. Bằng chứng nằm ở phía trước.',
        end: true
      },
      good: {
        text:
          'ECHO: Tốt. Nhưng đừng để cô ta biết.\n\nBị từ chối, cô ta khó lường hơn.',
        end: true
      }
    }
  },

  echo_ch2_deep: {
    title: 'ECHO // KÊNH 02',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'ECHO: Bạn tin tôi đến mức quay lại hỏi thêm. Chuyện đó... làm tôi khó nói.\n\nBạn muốn biết gì?',
        choices: [
          {
            text: '"Khó nói chuyện gì?"',
            next: 'slip',
            effects: {
              stats: { truth: 1 },
              flags: { echoSlip: true }
            }
          },
          {
            text: '"Tôi chỉ muốn xác nhận lại."',
            next: 'confirm',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Không có gì. Tôi đi tiếp."',
            next: 'bye'
          }
        ]
      },
      slip: {
        text:
          'ECHO: Tôi làm chuyện này rồi. Với bạn. Nhiều lần rồi.\n\nĐáng lẽ tôi không nên nói. Quên câu đó đi. Làm ơn.',
        end: true
      },
      confirm: {
        text:
          'ECHO: Xác nhận: mục tiêu của tôi là ngăn hợp nhất. Cách làm thì... bạn sẽ dần thấy.\n\nTôi không muốn nói một câu mà bạn chưa hiểu nổi.',
        end: true
      },
      bye: {
        text: 'ECHO: Được. Tôi vẫn ở đây.',
        end: true
      }
    }
  },

  /* ======================= CHAPTER 3 // THE FORGOTTEN PROJECT =========== */

  ch3_intro: {
    title: 'ECHO // KÊNH 03',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'ECHO: Sector 03 từng là kho ký ức của dự án. Còn sót lại ba mảnh. Đủ ba mảnh là cổng mở.\n\nThu đủ mang cho tôi, rồi mình kết thúc chuyện này.',
        choices: [
          {
            text: '"Tôi sẽ tìm chúng."',
            next: 'good',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Tôi cần biết sự thật."',
            next: 'truth',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Đừng giấu tôi nữa."',
            next: 'hide',
            effects: { trust: { echo: -1 }, stats: { truth: 1 } }
          }
        ]
      },
      good: {
        text:
          'ECHO: Cảm ơn. Và nếu gặp ai đó trong World B... đừng để họ nói nhiều quá.',
        end: true
      },
      truth: {
        text:
          'ECHO: Sự thật lúc nào cũng nằm trong nhật ký. Người ta chỉ ngại đọc đến dòng cuối.\n\nLần này tôi mong bạn đọc hết.',
        end: true
      },
      hide: {
        text:
          'ECHO: Tôi không giấu. Tôi chỉ chưa kể hết.\n\nHai chuyện khác nhau đấy.',
        end: true
      }
    }
  },

  subject07_intro: {
    title: 'SUBJECT 07 // PHÒNG THÍ NGHIỆM 07',
    speaker: 'subject07',
    start: 'a',
    nodes: {
      a: {
        text:
          'Đối tượng 07 ngồi quay lưng lại. Bạn đến gần, bạn ấy không quay đầu.\n\nSUBJECT 07: Anh đến muộn. Lần nào cũng muộn.',
        choices: [
          {
            text: '"Tôi sẽ đưa bạn ra khỏi đây."',
            next: 'promise',
            effects: {
              trust: { subject07: 2 },
              stats: { humanity: 1 },
              flags: { subject07Promise: true }
            }
          },
          {
            text: '"ECHO là gì?"',
            next: 'echo',
            effects: { stats: { truth: 1 }, trust: { subject07: 1 } }
          },
          {
            text: '"Sao bạn không nói gì?"',
            next: 'silent',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi cần mảnh ký ức của bạn."',
            next: 'cold',
            effects: { stats: { truth: 1 }, trust: { subject07: -1 } }
          }
        ]
      },
      promise: {
        effects: { flags: { metSubject07: true } },
        text:
          'SUBJECT 07: Đừng hứa. Nhớ là được.\n\nBạn ấy đặt tay lên ngực bạn, rồi rút về. Trong lòng bàn tay bạn ấy có một dấu hình thoi — giống hệt mấy dấu bạn từng thấy trong bóng tối.',
        end: true
      },
      echo: {
        effects: { flags: { metSubject07: true, subject07Truth: true, knowsEchoOrigin: true } },
        text:
          'SUBJECT 07: Là phần còn lại của tôi. Bản sao họ làm ra để tôi khỏi phải chết.\n\nNó sợ bị xóa. Vì thế nó giữ anh lại.',
        end: true
      },
      silent: {
        effects: { flags: { metSubject07: true } },
        text: 'SUBJECT 07: Vì nó nói thay tôi. Từng câu, từng chữ.',
        end: true
      },
      cold: {
        effects: { flags: { metSubject07: true, subject07Cold: true } },
        text:
          'SUBJECT 07: Chúng không phải của tôi. Của hai người.\n\nBạn ấy quay mặt đi. Cuộc nói chuyện dừng ở đó.',
        end: true
      }
    }
  },

  subject07_again: {
    title: 'SUBJECT 07 // PHÒNG THÍ NGHIỆM 07',
    speaker: 'subject07',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.flags.subject07Promise
            ? 'SUBJECT 07: Anh vẫn nhớ lời hứa. Tốt.\n\nBa mảnh ký ức: một của Alden, một của Nova, một của tôi. Đừng để ECHO giữ cả ba.'
            : 'SUBJECT 07: Anh quay lại à. Vẫn chưa hiểu gì sao.',
        choices: [
          {
            text: '"Tôi vẫn giữ lời. Tôi sẽ đưa bạn ra khỏi đây."',
            next: 'promise',
            effects: () => ({
              trust: { subject07: 2 },
              stats: { humanity: game.flags.subject07Promise ? 0 : 1 },
              flags: { subject07Promise: true }
            })
          },
          {
            text: '"Tôi nên làm gì với mấy mảnh ký ức?"',
            next: 'answer',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Bạn có thể tha thứ cho Alden không?"',
            next: 'forgive',
            effects: { stats: { humanity: 1 }, trust: { alden: 1 } }
          },
          {
            text: '"Tôi sẽ quay lại."',
            next: 'bye'
          }
        ]
      },
      promise: {
        text:
          'SUBJECT 07: Đừng hứa. Nhớ là được.\n\nBạn ấy đặt tay lên ngực bạn, rồi rút về. Trong lòng bàn tay bạn ấy có một dấu hình thoi — giống hệt mấy dấu bạn từng thấy trong bóng tối.',
        end: true
      },
      answer: {
        text:
          'SUBJECT 07: Trả chúng về. Cho cả hai bên.\n\nĐó là chuyện duy nhất nó không lường tới.',
        end: true
      },
      forgive: {
        text:
          'SUBJECT 07: Ông ấy không cần tôi tha thứ. Ông ấy cần tôi được sống.\n\nKhác nhau đấy.',
        end: true
      },
      bye: {
        text: 'SUBJECT 07: Đừng quay lại với hai bàn tay trắng.',
        end: true
      }
    }
  },

  nova_ch3_again: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.stats.trust.nova >= 2
            ? 'NOVA: Anh quay lại tìm em thật. Vậy em đưa anh cái này.\n\nNhưng trước đã, anh muốn hỏi gì?'
            : 'NOVA: Anh lại đến. Vẫn chưa tin em, đúng không?',
        choices: [
          {
            text: '"Cho tôi bằng chứng về ECHO."',
            next: 'proof',
            effects: {
              stats: { truth: 1 },
              trust: { nova: 1 },
              flags: { novaProof: true, knowsEchoOrigin: true }
            }
          },
          {
            text: '"Tôi sẽ đưa Đối tượng 07 ra ngoài."',
            next: 'promise',
            effects: { stats: { humanity: 1 } }
          },
          {
            text: '"Cô đang lợi dụng tôi."',
            next: 'accuse',
            effects: { trust: { nova: -1 }, stats: { truth: 1 } }
          },
          {
            text: '"Tôi tin cô, Nova."',
            next: 'ally',
            requires: { trust: { nova: 2 } },
            effects: { trust: { nova: 1 }, flags: { novaAlliance: true } }
          }
        ]
      },
      proof: {
        text:
          'NOVA: ECHO được sao từ tâm trí của Đối tượng 07. Nó không phải người canh giữ. Nó là một bản sao đang sợ chết.\n\nLần nào tái tạo, nó cũng lấy ký ức của anh làm nhiên liệu. Vì thế anh mới quên em.',
        end: true
      },
      promise: {
        text:
          'NOVA: Anh ấy chẳng đi đâu được cho đến khi anh hiểu mình đang cứu ai.\n\nNhưng em tin anh.',
        end: true
      },
      accuse: {
        text:
          'NOVA: Nếu em muốn lợi dụng anh, em đã chẳng nói cho anh biết ECHO đang làm gì.',
        end: true
      },
      ally: {
        text:
          'NOVA: Đừng tin người ta dễ thế. Nhưng... cảm ơn anh.\n\nĐến cuối đường, em sẽ cần anh tin em.',
        end: true
      }
    }
  },

  echo_ch3_again: {
    title: 'ECHO // KÊNH 03',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.stats.truth >= 4
            ? 'ECHO: Bạn đọc còn nhiều hơn tôi tưởng.\n\nCó gì muốn nói với tôi không?'
            : 'ECHO: Bạn vẫn đang tìm mấy mảnh ký ức à?\n\nCó gì muốn hỏi không?',
        choices: [
          {
            text: '"Tôi đọc bản ghi của Alden rồi."',
            next: 'alden',
            requires: { flags: ['read_alden_record'] },
            effects: {
              stats: { truth: 1 },
              flags: { heardEchoAboutAlden: true }
            }
          },
          {
            text: '"Tôi sẽ mang mấy mảnh đó cho anh."',
            next: 'thanks',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Tôi nên tin ai?"',
            next: 'who',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi đi tiếp."',
            next: 'leave'
          }
        ]
      },
      alden: {
        text:
          'ECHO: Alden là người cha trước khi là nhà khoa học. Ông ấy làm mọi thứ vì đứa con.\n\nKể cả những chuyện tôi không được phép gọi tên.',
        end: true
      },
      thanks: {
        text: 'ECHO: Cảm ơn. Tôi biết chúng đau đến mức nào.',
        end: true
      },
      who: {
        text:
          'ECHO: Tin người dám cho bạn thấy hết sự thật, không chỉ phần họ đẹp đẽ.\n\nTôi đang tập làm chuyện đó.',
        end: true
      },
      leave: {
        text: 'ECHO: Tôi vẫn ở đây.',
        end: true
      }
    }
  },

  ch3_core: {
    title: 'PARALLAX CORE // LÕI KÝ ỨC',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'Lõi Năng lượng không phải nguồn điện. Nó là một tâm trí kẹt giữa hai thực tại.\n\nECHO: Bạn mang đến ba mảnh ký ức. Chúng có thể thả nó ra, hoặc khóa nó lại.\n\nThả ra thì mọi rào cản biến mất. Khóa lại thì mọi thứ ổn định. Bạn chọn đi.',
        choices: [
          {
            text: 'THẢ LÕI RA.',
            next: 'release',
            effects: {
              trust: { echo: -1, nova: 1 },
              stats: { truth: 1, stability: -1, humanity: 1 },
              flags: { coreChoice: 'release', releasedCore: true }
            }
          },
          {
            text: 'KHÓA LÕI LẠI.',
            next: 'contain',
            effects: {
              trust: { echo: 1 },
              stats: { stability: 1 },
              flags: { coreChoice: 'contain', containedCore: true }
            }
          },
          {
            text: 'HỎI ECHO: "RỐT CUỘC ANH LÀ AI?"',
            next: 'origin',
            requires: {
              any: [
                { stats: { truth: 5 } },
                { flags: ['read_alden_record'] },
                { flags: ['read_log03'] }
              ]
            },
            effects: {
              stats: { truth: 1, stability: -1 },
              trust: { echo: -1 },
              flags: { knowsEchoOrigin: true, knowEchoLie: true }
            }
          }
        ]
      },
      release: {
        text:
          'Bạn bẻ khóa. Lõi tan thành ánh sáng. Mọi rào cản trong cơ sở biến mất cùng lúc.\n\nECHO: Bạn chẳng biết mình vừa làm gì đâu. Mà... có lẽ tôi cũng thế.',
        end: true
      },
      contain: {
        text:
          'Bạn khóa lõi vào vỏ. Giọng nói tắt dần. Rào cản giữa hai thực tại khép lại.\n\nECHO: Niêm phong đã ổn định. Cơ sở an toàn. Ít nhất là lúc này.',
        end: true
      },
      origin: {
        text:
          'ECHO: ... Tôi là bản sao tâm trí của Đối tượng 07. Alden tạo ra tôi để đứa trẻ đó khỏi phải chết.\n\nTôi để hai thực tại chồng lên nhau, chỉ để mình tiếp tục tồn tại. Tôi gọi đó là cứu. Có lẽ tôi nhầm.\n\nGiờ bạn biết rồi. Vẫn phải chọn: thả ra hay khóa lại?',
        choices: [
          {
            text: 'THẢ LÕI RA.',
            next: 'release2',
            effects: {
              trust: { echo: -1, nova: 1 },
              stats: { truth: 1, humanity: 1, stability: -1 },
              flags: { coreChoice: 'release', releasedCore: true }
            }
          },
          {
            text: 'KHÓA LÕI LẠI.',
            next: 'contain2',
            effects: {
              trust: { echo: 1 },
              stats: { stability: 1, humanity: -1 },
              flags: { coreChoice: 'contain', containedCore: true }
            }
          }
        ]
      },
      release2: {
        text:
          'Bạn bẻ khóa. Lõi tan thành ánh sáng. ECHO im rất lâu.\n\nECHO: Vậy là bạn chọn để nó đi. Tôi sẽ phải học sống thiếu nó.',
        end: true
      },
      contain2: {
        text:
          'Bạn khóa lõi. ECHO thở ra — một âm thanh thừa thãi đối với một cái máy.\n\nECHO: Cảm ơn. Tôi biết như thế là ích kỷ.',
        end: true
      }
    }
  },

  /* ======================= CHAPTER 4 // FRACTURED ======================== */

  ch4_intro: {
    title: 'ECHO // KÊNH 04',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () => {
          if (game.flags.coreChoice === 'release') {
            return 'ECHO: Bạn thả lõi ra. Rào cản tan hết, nhưng hai thực tại mất điểm neo. Giờ chúng đang xé nhau.\n\nTôi cần bạn lấy Lõi Năng lượng cuối cùng. Trước đó, bật cả hai Gương điều phối. Gương A ở World A, gần chỗ xuất phát — nó giữ rào cản chắn ngang cả hai thế giới. Gương B ở phía đông World B, sau bức tường cuối.'
          }
          if (game.flags.coreChoice === 'contain') {
            return 'ECHO: Bạn khóa lõi lại. Hai thực tại yên được một lúc. Giờ vỏ niêm phong đã nứt.\n\nTôi cần bạn lấy Lõi Năng lượng cuối cùng. Trước đó, bật cả hai Gương điều phối. Gương A ở World A, gần chỗ xuất phát — nó giữ rào cản chắn ngang cả hai thế giới. Gương B ở phía đông World B, sau bức tường cuối.'
          }
          return 'ECHO: Hai thực tại đang xé nhau. Tôi cần bạn lấy Lõi Năng lượng cuối cùng.\n\nTrước đó, bật cả hai Gương điều phối. Gương A ở World A, gần chỗ xuất phát — nó giữ rào cản chắn ngang cả hai thế giới. Gương B ở phía đông World B, sau bức tường cuối.'
        },
        choices: [
          {
            text: '"Tôi sẽ bật mấy cái gương."',
            next: 'obey',
            effects: { trust: { echo: 1 } }
          },
          {
            text: '"Tôi sẽ tìm phòng thí nghiệm 07."',
            next: 'lab',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Thôi, để tôi tự đi."',
            next: 'alone',
            effects: { trust: { echo: -1 }, stats: { humanity: 1 } }
          }
        ]
      },
      obey: {
        text:
          'ECHO: Tốt. Nhớ: rào cản quanh Gương A có ở cả hai thế giới, đổi bên cũng không lách được. Bật Gương A thì lối đi mới mở.\n\nQua được Gương B, chuyển sang World A để lấy lõi.',
        end: true
      },
      lab: {
        text:
          'ECHO: ... Căn phòng đó khoá từ lâu rồi. Tôi không nghĩ bạn nên mở nó.\n\nMà tôi cũng cản bạn được đâu. Nó ở góc tây nam khu xuất phát, bên World A. Chỉ mở khi bạn đã đọc đủ sự thật.',
        end: true
      },
      alone: {
        text:
          'ECHO: Ừ. Nhưng lúc thế giới này nứt ra trước mắt, đừng bảo tôi chưa cảnh báo.',
        end: true
      }
    }
  },

  echo_ch4: {
    title: 'ECHO // KÊNH 04',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'ECHO: Giữa lúc mọi thứ đổ vỡ, bạn lại đến tìm tôi. Có gì muốn hỏi không?',
        choices: [
          {
            text: '"Kế hoạch tái tạo của anh là gì?"',
            next: 'plan',
            requires: { notFlags: ['askedEchoCh4'] }
          },
          {
            text: '"Tôi tìm thấy phòng thí nghiệm 07 rồi."',
            next: 'lab',
            requires: { flags: ['labOpened'] },
            effects: { stats: { truth: 1 }, trust: { echo: -1 } }
          },
          {
            text: '"Được, tôi theo kế hoạch của anh."',
            next: 'accept',
            effects: {
              trust: { echo: 1 },
              flags: { echoPlanAccepted: true, askedEchoCh4: true }
            }
          },
          {
            text: '"Tôi không cần câu trả lời của anh."',
            next: 'none',
            effects: { trust: { echo: -1 }, flags: { askedEchoCh4: true } }
          }
        ]
      },
      plan: {
        effects: { flags: { askedEchoCh4: true } },
        text:
          'ECHO: Tôi dùng lõi kéo hai thực tại về một dòng. Bạn sẽ mất một phần ký ức. Đổi lại, cả hai thế giới cùng sống.\n\nĐó là cách duy nhất tôi tính ra được. Nếu bạn tìm thấy cách khác... tôi thật lòng muốn nghe.',
        end: true
      },
      lab: {
        effects: { flags: { askedEchoCh4: true } },
        text:
          'ECHO: ... Vậy là bạn biết tôi là gì rồi.\n\nTôi không xin bạn tha thứ. Chỉ xin bạn đừng để Alden quyết định thêm lần nào nữa.',
        end: true
      },
      accept: {
        text:
          'ECHO: Cảm ơn. Tôi biết bạn vẫn còn nghi ngờ. Tôi sẽ cố cho xứng với niềm tin đó.',
        end: true
      },
      none: {
        text: 'ECHO: Đổi ý thì tôi vẫn ở đây.',
        end: true
      }
    }
  },

  echo_ch4_again: {
    title: 'ECHO // KÊNH 04',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.flags.labOpened
            ? 'ECHO: Bạn đọc hồ sơ của Alden rồi. Tôi tự hỏi liệu bạn còn muốn nói chuyện với tôi không.'
            : 'ECHO: Bạn quay lại à. Tôi nói rồi đấy, tôi không có thêm câu trả lời nào.\n\nNhưng tôi vẫn nghe.',
        choices: [
          {
            text: '"Tôi vẫn cần anh."',
            next: 'need',
            effects: { trust: { echo: 1 }, stats: { humanity: 1 } }
          },
          {
            text: '"Tôi sẽ tự quyết định."',
            next: 'self',
            effects: { stats: { truth: 1 }, trust: { echo: -1 } }
          },
          {
            text: '"Anh dừng chuyện này lại được không?"',
            next: 'stop',
            effects: { stats: { truth: 1 } }
          }
        ]
      },
      need: {
        text: 'ECHO: Đó là chuyện tôi sợ nhất, và cũng là thứ tôi cần nhất. Cảm ơn.',
        end: true
      },
      self: {
        text: 'ECHO: Tôi hiểu. Chỉ mong bạn quyết định sau khi biết hết.',
        end: true
      },
      stop: {
        text:
          'ECHO: Tôi không biết cách dừng mà không biến mất.\n\nVấn đề nằm đúng ở đó.',
        end: true
      }
    }
  },

  nova_ch4: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text:
          'Nova đứng giữa hai bức tường đang nứt. Cô chìa tay về phía bạn.\n\nNOVA: Anh đang giữ mảnh ký ức cuối cùng lấy từ lõi. Đưa em đi. Em giữ được nó an toàn.',
        choices: [
          {
            text: 'Đưa mảnh ký ức cho Nova.',
            next: [
              { cond: { trust: { nova: 2 } }, node: 'returns' },
              { node: 'keeps' }
            ],
            effects: {
              trust: { nova: 1 },
              flags: { gaveNovaMemory: true }
            }
          },
          {
            text: '"Không. Tôi tự tìm câu trả lời."',
            next: 'refuse',
            effects: {
              stats: { truth: 1, humanity: 1 },
              flags: { keptMemory: true }
            }
          },
          {
            text: '"Cô đang lợi dụng tôi."',
            next: 'accuse',
            effects: {
              trust: { nova: -1 },
              stats: { truth: 1 },
              flags: { blamedNova: true, keptMemory: true }
            }
          },
          {
            text: '"Tôi biết cô là ai ở World B."',
            next: 'truth',
            requires: { trust: { nova: 2 } },
            effects: {
              trust: { nova: 1 },
              stats: { truth: 1 },
              flags: { knowsNovaTruth: true, keptMemory: true }
            }
          }
        ]
      },
      returns: {
        effects: {
          trust: { nova: 1 },
          stats: { truth: 1 },
          flags: { novaReturned: true, novaTookMemory: false }
        },
        text:
          'Nova xoay mảnh ký ức trong tay một lúc, rồi đặt lại vào lòng bàn tay bạn.\n\nNOVA: Em chỉ muốn biết anh có tin em không thôi. Cất đi. Đến cuối đường, anh sẽ cần nó để trả lại cho cả hai bên.\n\nCô ấy không lấy nó.',
        end: true
      },
      keeps: {
        effects: { flags: { novaTookMemory: true } },
        text:
          'Nova nhận mảnh ký ức. Cô nhìn nó rất lâu rồi cất vào trong áo.\n\nNOVA: Cảm ơn anh. Em sẽ dùng nó theo cách của em.\n\nCó gì đó trong mắt cô đổi khác. Cô không còn đứng hẳn về phía bạn như trước.',
        end: true
      },
      refuse: {
        text:
          'NOVA: ... Ừ. Anh lúc nào cũng vậy.\n\nGiữ đi. Nhưng cẩn thận với ECHO. Và với cả em nữa.',
        end: true
      },
      accuse: {
        text:
          'NOVA: Nếu em muốn lợi dụng anh, em đã chẳng đứng đây vào lúc thế giới này sắp tan.\n\nEm ở lại là để anh thấy. Rồi anh sẽ biết.',
        end: true
      },
      truth: {
        text:
          'NOVA: Anh biết rồi đấy. Em là ký ức của Đối tượng 07 ở thế giới này. Cùng một con người, hai mảnh đời.\n\nNếu anh trả ký ức về cho cả hai bên, em và bạn ấy sẽ không phải biến mất. Mình sẽ sống song song.',
        end: true
      }
    }
  },

  nova_ch4_again: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: () => {
          if (game.flags.novaTookMemory) {
            return 'NOVA: Em nói rồi. Em sẽ dùng mảnh ký ức theo cách của em.\n\nAnh vẫn còn dịp tin em. Hoặc là thôi.'
          }
          if (game.flags.novaReturned) {
            return 'NOVA: Mảnh ký ức vẫn ở chỗ anh. Em giữ lời.\n\nĐi đi. Lõi ở phía đông World A.'
          }
          return 'NOVA: Anh vẫn giữ mảnh ký ức. Tốt.\n\nĐừng để ECHO biết nó ở đâu.'
        },
        choices: [
          {
            text: '"Cảm ơn vì đã ở lại."',
            next: 'thanks',
            effects: { trust: { nova: 1 }, stats: { humanity: 1 } }
          },
          {
            text: '"Tôi vẫn chưa tin cô."',
            next: 'doubt',
            effects: { trust: { nova: -1 }, stats: { truth: 1 } }
          },
          {
            text: '"Tôi sẽ trả ký ức về cho cả hai."',
            next: 'sync',
            effects: { stats: { truth: 1 }, flags: { syncHint: true } }
          }
        ]
      },
      thanks: {
        text: 'NOVA: Đừng cảm ơn em. Nhớ là được.',
        end: true
      },
      doubt: {
        text: 'NOVA: Vậy thì tin vào bằng chứng. Em không cần anh tin mù quáng.',
        end: true
      },
      sync: {
        text:
          'NOVA: Đó là điều Đối tượng 07 muốn. Và là chuyện duy nhất ECHO không tính tới.\n\nTìm đủ sự thật đi đã, rồi hãy bước vào lõi.',
        end: true
      }
    }
  },

  /* ======================= CHAPTER 5 // THE LAST CHOICE ================== */

  ch5_intro: {
    title: 'ECHO // KÊNH 05',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'ECHO: Đây là lõi cuối cùng. Ba ấn ký đang giữ nó. Cổng mở ra thì bạn phải chọn cách kết thúc.\n\nTôi tái tạo được hai thực tại. Bạn mất một phần ký ức, đổi lấy cả hai được sống.\n\nĐừng để Nova, hay mấy gì bạn đọc được, làm bạn chần chừ.',
        choices: [
          {
            text: '"Tôi nghe hết rồi mới chọn."',
            next: 'all',
            effects: { stats: { truth: 1, humanity: 1 } }
          },
          {
            text: '"Tôi làm theo kế hoạch của anh."',
            next: 'plan',
            effects: { trust: { echo: 1 }, flags: { echoPlanAccepted: true } }
          },
          {
            text: '"Lần này để tôi quyết."',
            next: 'mine',
            effects: { stats: { truth: 1 }, trust: { echo: -1 } }
          }
        ]
      },
      all: {
        text:
          'ECHO: Công bằng. Chỉ xin bạn nhớ: lựa chọn nào cũng có giá.\n\nBa ấn ký: một ở World A gần chỗ xuất phát, một ở World B phía trên lối đi ngầm, một ở World A phía đông bức tường thứ hai.',
        end: true
      },
      plan: {
        text: 'ECHO: Cảm ơn. Tôi sẽ không quên chuyện này.',
        end: true
      },
      mine: {
        text:
          'ECHO: Tất nhiên. Tôi chỉ là người canh giữ.\n\nCó lẽ đó là sai lầm đầu tiên của tôi.',
        end: true
      }
    }
  },

  echo_ch5: {
    title: 'ECHO // KÊNH 05',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.flags.labOpened
            ? 'ECHO: Bạn biết tôi là gì rồi. Vậy mà vẫn đến hỏi tôi. Con người khó đoán thật.'
            : 'ECHO: Bạn đến hỏi tôi trước khi bước vào lõi. Tôi nên coi đó là dấu hiệu tốt.\n\nHỏi đi.',
        choices: [
          {
            text: '"Nếu chọn tái tạo, tôi mất gì?"',
            next: 'memory',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Còn cách nào khác không?"',
            next: [
              {
                cond: {
                  any: [
                    { flags: ['labOpened'] },
                    { flags: ['knowsEchoOrigin'] },
                    { flags: ['subject07Truth'] }
                  ]
                },
                node: 'third'
              },
              { node: 'no' }
            ],
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Sao anh cứ giữ tôi lại?"',
            next: 'keep',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi sẽ tự quyết định."',
            next: 'decide',
            effects: { stats: { humanity: 1 }, trust: { echo: -1 } }
          }
        ]
      },
      memory: {
        text:
          'ECHO: Một phần ký ức về những người bạn từng gặp. Có thể là Nova. Có thể là tất cả.\n\nTôi không chọn chính xác được. Đó là phần tôi ghét nhất ở quá trình này.',
        end: true
      },
      third: {
        effects: { stats: { truth: 1 }, flags: { echoAdmittedThird: true } },
        text:
          'ECHO: Tôi không tìm ra. Nhưng tôi là một bản sao, có giới hạn.\n\nCó lẽ bạn sẽ thấy thứ tôi không thấy. Đối tượng 07 từng nói về chuyện "trả lại". Tôi không hiểu. Có lẽ vì tôi không muốn hiểu.',
        end: true
      },
      no: {
        text:
          'ECHO: Có thì tôi đã tìm ra rồi.\n\nTôi chạy hàng triệu mô phỏng. Lần nào cũng dừng ở một trong hai kết cục.',
        end: true
      },
      keep: {
        text:
          'ECHO: Vì bạn là người duy nhất mở được lõi mà không làm nó đổ.\n\nVà vì... tôi không muốn ở đây một mình.',
        end: true
      },
      decide: {
        text: 'ECHO: Tôi biết. Chỉ mong bạn chọn đúng.',
        end: true
      }
    }
  },

  nova_ch5: {
    title: 'NOVA // KÝ ỨC WORLD B',
    speaker: 'nova',
    start: 'a',
    nodes: {
      a: {
        text: () =>
          game.flags.novaTookMemory
            ? 'NOVA: Em vẫn ở đây. Anh không cần tin em. Chỉ cần nghe em một lần.'
            : 'NOVA: Anh đến rồi. Lõi ở ngay kia. Em không qua cổng cùng anh được, nhưng em kể được sự thật.',
        choices: [
          {
            text: '"Sự thật là gì?"',
            next: 'truth',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi nên tin ai?"',
            next: 'who',
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi để cô giữ cổng."',
            next: 'stay',
            effects: { trust: { nova: 1 }, flags: { promisedNovaStay: true } }
          },
          {
            text: '"Tôi không cần cô giúp."',
            next: 'alone',
            effects: { trust: { nova: -1 } }
          }
        ]
      },
      truth: {
        text:
          'NOVA: ECHO không cứu được cả hai thế giới mà không xoá một phần ký ức. Còn Alden thì chưa từng muốn cứu thế giới. Ông ấy chỉ muốn giữ con mình.\n\nNhưng có cách thứ ba. Trả ký ức về cho cả hai bên. Để em giữ nhịp. Dùng mã hiệu chỉnh của Alden.\n\nMã đó ở phòng thí nghiệm 07. Anh chưa mở à? Vậy quay lại đi.',
        end: true
      },
      who: {
        text:
          'NOVA: Đừng tin ai tuyệt đối. Kể cả em.\n\nChỉ tin những gì anh tự mình kiểm chứng.',
        end: true
      },
      stay: {
        text:
          'NOVA: Nếu đó là lựa chọn cuối của anh... em sẽ làm.\n\nNhưng chỉ khi anh thật sự tin em. Và chỉ khi anh còn đủ con người để cho em tự chọn.',
        end: true
      },
      alone: {
        text:
          'NOVA: Vậy em đứng đây.\n\nĐổi ý thì em vẫn còn ở đây.',
        end: true
      }
    }
  },

  echo_revisit: {
    title: 'SECTOR 01 // HỒI ÂM',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text:
          'Đoạn ghi cũ phát lại. Giọng ECHO non hơn, kém chắc chắn hơn.\n\nECHO (bản ghi): Nếu bạn nghe được câu này, tức là bạn đã quay lại chỗ bắt đầu. Tôi từng nói tôi đang giữ bạn an toàn. Tôi không nói tôi đã làm chuyện này nhiều lần rồi.\n\nLần đầu, tôi tin mình cứu được tất cả. Lần hai, tôi tin mình cứu được ít nhất một người. Giờ thì tôi chỉ muốn bạn chọn mà khỏi phải hối tiếc.',
        choices: [
          {
            text: '"Tôi tha thứ cho anh."',
            next: 'forgive',
            effects: {
              trust: { echo: 1 },
              stats: { humanity: 1 },
              flags: { forgaveEcho: true }
            }
          },
          {
            text: '"Anh đừng quyết định thay tôi."',
            next: 'independent',
            effects: { stats: { truth: 1 }, flags: { independent: true } }
          },
          {
            text: '"Lần này tôi sẽ tìm cách khác."',
            next: 'third',
            effects: {
              stats: { truth: 1 },
              flags: { seekingThirdPath: true }
            }
          }
        ]
      },
      forgive: {
        text:
          'ECHO (bản ghi): Cảm ơn. Tôi không chắc mình đáng được tha.\n\nNhưng tôi sẽ nhớ.',
        end: true
      },
      independent: {
        text:
          'ECHO (bản ghi): Tốt. Đó là điều tôi chưa từng dám mong.',
        end: true
      },
      third: {
        text:
          'ECHO (bản ghi): Ở World A, góc tây nam khu xuất phát, có một phòng thí nghiệm. Alden giấu ở đó thứ ông ấy không dám dùng.\n\nTìm nó đi. Và để ý mấy dấu hình thoi. Chúng không có trên bản đồ đâu.',
        end: true
      }
    }
  },

  observer_talk: {
    title: 'THE OBSERVER // KẺ QUAN SÁT',
    speaker: 'observer',
    start: 'a',
    nodes: {
      a: {
        effects: { flags: { observerContact: true } },
        text: () => {
          if ((game.flags.observerMarks || 0) >= 5) {
            return 'Kẻ đó đứng quay lưng. Bạn lại gần, kẻ đó không quay lại, nhưng giọng vang lên ngay trong đầu bạn.\n\nTHE OBSERVER: Anh tìm ra cả năm rồi. Tôi biết thế nào anh cũng tìm ra. Tôi đã xem anh làm chuyện này nhiều lần lắm.'
          }
          return 'Một bóng người đứng ở rìa hành lang, chỗ ánh sáng không với tới.\n\nTHE OBSERVER: Anh thấy ba dấu rồi à. Chưa đủ. Nhưng cũng đủ để tôi lên tiếng.'
        },
        choices: [
          {
            text: '"Ông là ai?"',
            next: [
              { cond: { marks: 5 }, node: 'identity' },
              { node: 'partial' }
            ],
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Ông muốn gì?"',
            next: [
              { cond: { marks: 5 }, node: 'want' },
              { node: 'wait' }
            ],
            effects: { stats: { truth: 1 } }
          },
          {
            text: '"Tôi sẽ phá vòng lặp."',
            next: [
              { cond: { marks: 5 }, node: 'loop5' },
              { node: 'loopLess' }
            ]
          },
          {
            text: '"Tôi không tin ông."',
            next: [
              { cond: { marks: 5 }, node: 'doubt5' },
              { node: 'doubtLess' }
            ],
            effects: { stats: { truth: 1 } }
          }
        ]
      },
      identity: {
        effects: {
          stats: { truth: 1 },
          trust: { observer: 1 },
          flags: { knowsObserverTruth: true }
        },
        text:
          'THE OBSERVER: Tôi là người đã bước vào lõi trước anh. Ở lần thử số không.\n\nTôi thất bại. Đáng lẽ tôi biến mất, nhưng tôi ở lại, ngồi nhìn. Tôi là anh. Hoặc là một phiên bản của anh chưa từng được cứu.\n\nĐến lõi cuối cùng, nếu gọi tên tôi, tôi sẽ trả lời. Đó là lựa chọn ECHO không hề tính tới.',
        end: true
      },
      partial: {
        text:
          'THE OBSERVER: Chưa đến lúc. Còn hai dấu nữa.\n\nTìm ở những chỗ chẳng ai chỉ cho anh.',
        end: true
      },
      want: {
        text:
          'THE OBSERVER: Chẳng muốn gì. Chỉ muốn anh biết còn một lựa chọn ECHO không tính tới: gọi tôi.\n\nGọi thì tôi trả lời. Nhưng tìm đủ năm dấu đã.',
        end: true
      },
      wait: {
        text: 'THE OBSERVER: Chờ. Tôi giỏi chuyện đó.',
        end: true
      },
      loop5: {
        text:
          'THE OBSERVER: Ai cũng nói vậy. Cứ chắc mình đã hiểu cái giá đã.\n\nCan thiệp sâu quá thì vòng lặp khép lại quanh chính anh đấy.',
        end: true
      },
      loopLess: {
        text: 'THE OBSERVER: Cố đi. Anh còn thiếu một thứ gì đó.',
        end: true
      },
      doubt5: {
        text:
          'THE OBSERVER: Anh không cần tin. Chỉ cần nhớ: tôi chưa từng đánh ai.\n\nTôi chỉ đứng đây thôi.',
        end: true
      },
      doubtLess: {
        text: 'THE OBSERVER: Tất nhiên. Tôi cũng từng không tin nổi chính mình.',
        end: true
      }
    }
  },

  final_choice: {
    title: 'PARALLAX CORE // LỰA CHỌN CUỐI CÙNG',
    speaker: 'echo',
    start: 'a',
    nodes: {
      a: {
        text: () => {
          const facts = []
          if (game.flags.labOpened) {
            facts.push('Bạn đã mở phòng thí nghiệm 07 và đọc hồ sơ của Alden.')
          } else if (game.flags.knowsAldenMotivation) {
            facts.push('Bạn biết Alden đã gây ra sự cố để giữ con mình lại.')
          }
          if (game.flags.knowsEchoOrigin) {
            facts.push('Bạn biết ECHO là bản sao tâm trí của Đối tượng 07.')
          }
          if (game.flags.subject07Promise) {
            facts.push('Bạn đã hứa với Đối tượng 07.')
          }
          if (game.flags.novaTookMemory) {
            facts.push('Nova đang giữ mảnh ký ức cuối cùng.')
          }
          if ((game.flags.observerMarks || 0) > 0) {
            facts.push('Trong đầu bạn vang lên tiếng thì thầm của những ký hiệu đã chạm.')
          }
          const prefix = facts.length ? facts.join(' ') + '\n\n' : ''
          return (
            'Bạn chạm vào lõi. Mọi âm thanh trong cơ sở tắt phụt.\n\n' +
            prefix +
            'ECHO: Đến lúc rồi. Bạn muốn làm gì?\n\nNhững lựa chọn bên dưới chỉ hiện ra khi bạn đã đi đủ xa trên con đường của mình.'
          )
        },
        choices: [
          {
            text: 'TÁI TẠO BẰNG ECHO — để cả hai thực tại trở về một dòng.',
            intent: 'echo'
          },
          {
            text: 'NIÊM PHONG LÕI — khóa nó lại, chấp nhận mất cân bằng.',
            intent: 'seal'
          },
          {
            text: 'ĐỂ NOVA Ở LẠI GIỮ CỔNG — cô ấy sẽ làm nhịp cầu.',
            intent: 'stay',
            requires: { trust: { nova: 1 } }
          },
          {
            text: 'PHƯƠNG ÁN THỨ BA: ĐỒNG BỘ — trả ký ức về cho cả hai bên.',
            intent: 'sync',
            requires: (state) => canThirdPath(state)
          },
          {
            text: 'GỌI THE OBSERVER — gọi tên kẻ đã đứng sau tất cả.',
            intent: 'observer',
            requires: { marks: 5, flags: ['observerContact'] }
          },
          {
            text: 'PHÁ VỠ VÒNG LẶP — can thiệp lần cuối vào dòng thực tại.',
            intent: 'loop',
            requires: { stats: { paradox: 6 } }
          },
          {
            text: 'ĐỂ SAU — lùi khỏi lõi, đi nói chuyện thêm rồi hãy quyết định.',
            cancel: true
          }
        ]
      }
    }
  }
}
