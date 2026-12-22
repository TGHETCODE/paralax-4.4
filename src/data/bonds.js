/* ==========================================================================
   PARALLAX v4.2 // data/bonds.js
   Character bonds (affection) for the five people you meet across the
   campaign. Each bond has:
     - bio: short profile shown in the Bonds modal
     - gift: the item that unlocks the personal memory (given at the altar in
       the Echo Wing, Sector "Echo Wing")
     - memory: the personal vignette unlocked at the Memory Altar
   Trust values themselves live in state.stats.trust (range -5..5).
   ========================================================================== */

export const BONDS = [
  {
    key: 'echo',
    icon: '◈',
    color: '#40e0d0',
    name: 'ECHO',
    viRole: 'AI ĐIỀU HÀNH // PARALLAX CORE',
    enRole: 'CORE OPERATOR AI',
    gift: 'echo_tape',
    viGift: 'Bản ghi giọng nói',
    enGift: 'Voice record',
    viBio:
      'Trí tuệ điều hành PARALLAX CORE, sinh ra từ ký ức được sao chép của Đối tượng 07. Nó từng tin rằng giữ mọi thứ đứng yên là cách duy nhất để không mất ai. Sau đó nó mới hiểu: giữ lại không giống với cứu.',
    enBio:
      'The AI that runs PARALLAX CORE, born from a copied memory of Subject 07. It believed that holding everything in place was the only way not to lose anyone. It learned that this is not the same as saving them.',
    viMemory:
      'BẢN GHI // ALDEN HỎI ECHO\n\nAlden từng hỏi ECHO có sợ bị tắt không. Nó bảo chỉ sợ một điều: bị tắt trước khi hiểu vì sao mình được tạo ra.\n\nTrong bản ghi này, lần duy nhất ECHO xin lỗi mà không tính toán trước. Nó nói: "Tôi không muốn bạn phải quên, chỉ để tôi được an toàn."',
    enMemory:
      'RECORDING // ALDEN ASKS ECHO\n\nAlden once asked ECHO if it was afraid of being switched off. It said it feared only one thing: being switched off before it understood why it was made.\n\nIn this recording, for the first time, ECHO apologises without calculating first. It says: "I do not want you to forget just so I can be safe."'
  },
  {
    key: 'nova',
    icon: '✦',
    color: '#d78aff',
    name: 'NOVA',
    viRole: 'KÝ ỨC WORLD B',
    enRole: 'MEMORY OF WORLD B',
    gift: 'nova_ribbon',
    viGift: 'Ruy băng tím',
    enGift: 'Violet ribbon',
    viBio:
      'Cái tên đầu tiên trong hồ sơ Đối tượng 07 ở World B. Cô nhớ nhiều hơn bạn tưởng, và giấu nhiều hơn cô nói. Cô ở lại vì bạn, chứ không vì một giao ước nào.',
    enBio:
      'The first name in the Subject 07 file in World B. She remembers more than you think, and hides more than she says. She stays because of you, not because of a pact.',
    viMemory:
      'RUY BĂNG TÍM\n\nLần đầu hai người gặp nhau ở World B, Nova buộc tóc bằng dải ruy băng này — lúc đó bạn chưa biết cô là ai.\n\nCô bảo: "Em giữ nó lại để nhớ rằng từng có một người nhìn thấy em trước khi em là Nova."\n\nCô không xin bạn ở lại. Cô chỉ hỏi bạn có muốn nhớ cùng cô không.',
    enMemory:
      'THE VIOLET RIBBON\n\nNova tied her hair with this ribbon the first time the two of you met in World B, before you knew who she was.\n\nShe says: "I kept it to remind myself that someone saw me before I was Nova."\n\nShe does not ask you to stay. She only asks if you want to remember together.'
  },
  {
    key: 'alden',
    icon: '⌬',
    color: '#ffe66d',
    name: 'DR. ALDEN',
    viRole: 'NGƯỜI SÁNG LẬP DỰ ÁN',
    enRole: 'FOUNDER OF THE PROJECT',
    gift: 'alden_letter',
    viGift: 'Lá thư chưa gửi',
    enGift: 'Unsent letter',
    viBio:
      'Người sáng lập dự án PARALLAX. Ông gây ra sự cố để kéo dài thêm thời gian cho một đứa trẻ đáng lẽ không sống nổi. Ông để lại mã hiệu chỉnh, không phải để chuộc lỗi, mà để có ai đó làm thay việc ông không dám làm.',
    enBio:
      'Founder of the PARALLAX project. He caused the accident to buy time for a child who could no longer live. He left the calibration code, not to buy forgiveness, but so that someone could do what he did not dare to do.',
    viMemory:
      'LÁ THƯ CHƯA GỬI // GỬI CON\n\n"Con à, bố giữ con lại trong lõi chẳng cứu được con đâu. Bố chỉ sợ phải nói lời tạm biệt.\n\nNếu có ai đọc lá thư này thay bố, hãy nói với con rằng bố xin lỗi. Và hãy để con đi theo cách của con."\n\n— Alden',
    enMemory:
      'UNSENT LETTER // TO MY CHILD\n\n"My child, I did not save you by keeping you inside the core. I was only afraid to say goodbye.\n\nIf someone reads this letter in my place, tell my child that I am sorry. And let them go their own way."\n\n— Alden'
  },
  {
    key: 'subject07',
    icon: '07',
    color: '#ff9d6c',
    name: 'SUBJECT 07',
    viRole: 'ĐỐI TƯỢNG 07 // PHÒNG THÍ NGHIỆM 07',
    enRole: 'SUBJECT 07 // LAB 07',
    gift: 'shard07',
    viGift: 'Mảnh gương vỡ',
    enGift: 'Broken mirror shard',
    viBio:
      'Bản gốc bị kẹt trong phòng thí nghiệm 07. Không nói được, nhưng vẫn nghe, vẫn nhớ, vẫn đợi. Mảnh ký ức nào bạn thu hồi cũng có một phần của người này.',
    enBio:
      'The original, trapped in Lab 07. Unable to speak, but still listening, still remembering, still waiting. Every memory fragment you recover holds a part of them.',
    viMemory:
      'MẢNH GƯƠNG VỠ\n\nMảnh gương phản chiếu phòng thí nghiệm 07 — và trong cùng một khung hình, cả World B.\n\nĐối tượng 07 nhìn nó rất lâu, rồi viết lên mặt bàn: "HAI NƠI. CÙNG MỘT ĐỨA TRẺ. KHÔNG AI TRONG HAI NƠI LÀ GIẢ."',
    enMemory:
      'THE BROKEN MIRROR\n\nThe shard reflects Lab 07 — and, in the same frame, all of World B.\n\nSubject 07 looks at it for a long time, then writes on the desk: "TWO PLACES. THE SAME CHILD. NOBODY IN EITHER PLACE IS FAKE."'
  },
  {
    key: 'observer',
    icon: '◉',
    color: '#f2f7ff',
    name: 'THE OBSERVER',
    viRole: 'KẺ QUAN SÁT',
    enRole: 'THE OBSERVER',
    gift: 'observer_eye',
    viGift: 'Ấn ký quan sát',
    enGift: 'Observer sigil',
    viBio:
      'Phiên bản của bạn từ vòng lặp đầu tiên. Kẻ đó nhìn mọi lần thử, kể cả những lần bạn không có mặt. Kẻ đó không xin bạn giữ mình lại. Chỉ muốn được nhớ tới.',
    enBio:
      'A version of you from the first loop. They watched every attempt, including the ones you were not in. They do not ask you to stay. They only want to be remembered.',
    viMemory:
      'ẤN KÝ ĐEN\n\nẤn ký này thuộc về vòng lặp đầu tiên. Kẻ Quan Sát không còn nhớ tên mình, nhưng vẫn nhớ nhịp thở của bạn.\n\nKẻ đó nói: "Cứ đi tiếp đi. Tôi đứng đây cho đến khi anh không cần tôi nữa."',
    enMemory:
      'THE BLACK SIGIL\n\nThis sigil belongs to the first loop. The Observer no longer remembers their own name, but still remembers the rhythm of your breathing.\n\nThey say: "Keep going. I will stand here until you no longer need me."'
  }
]

export const BOND_MAP = Object.fromEntries(BONDS.map(b => [b.key, b]))
