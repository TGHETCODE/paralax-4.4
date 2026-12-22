/* ==========================================================================
   PARALLAX v4.0 // data/endings.js
   Ending archive metadata (title, tag, scene, dialogue, message, unlock clue)
   for every ending id. The resolver itself lives in src/state.js so save
   migration and the ending rules stay in one place.
   ========================================================================== */

import { ENDING_ORDER, ENDING_IDS } from '../state.js'

export { ENDING_ORDER, ENDING_IDS, evaluateEnding } from '../state.js'


export const ENDINGS = {
  a_new_dawn: {
    id: 'a_new_dawn',
    tag: 'GOOD ENDING',
    title: 'A NEW DAWN',
    viTitle: 'BÌNH MINH MỚI',
    color: '#54e38e',
    scene:
      'Bạn đặt tay lên lõi, để ECHO tái tạo cả hai dòng thực tại. Ánh sáng trắng nuốt chửng phòng thí nghiệm. Khi bạn mở mắt, World A và World B đã nằm cạnh nhau, yên ổn, không còn vết nứt. Bạn biết mình đã mất một phần ký ức. Bạn không nhớ mặt mình nữa, nhưng vẫn nhớ cách mở cánh cửa này.',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Tái tạo xong. Tôi giữ lại phần ký ức vừa đủ để bạn sống tiếp. Phần còn lại, cả hai thế giới chia nhau.'
      },
      {
        speaker: 'NOVA',
        text: 'Anh quên em rồi, phải không? Không sao. Em nhắc lại từ đầu, chậm thôi.'
      }
    ],
    message:
      'Bạn cứu được cả hai thế giới, đổi bằng một phần con người mình. Hòa bình là thật. Chỉ có điều nó không còn vẹn nguyên.',
    clue:
      'Có một con đường không cần xóa ký ức: Sự thật ≥ 7, ít nhất ba ký hiệu ẩn, Nova ≥ 2, ECHO ≥ 1, mở phòng thí nghiệm 07, hứa với Đối tượng 07 và biết nguồn gốc ECHO.'
  },

  true_parallax: {
    id: 'true_parallax',
    tag: 'BEST ENDING',
    title: 'TRUE PARALLAX',
    viTitle: 'PARALLAX ĐÍCH THỰC',
    color: '#40e0d0',
    scene:
      'Bạn không chọn tái tạo, cũng không chọn niêm phong. Bạn nối ký ức của Đối tượng 07 ở World B với bản gốc trong phòng thí nghiệm, lấy mã hiệu chỉnh của Dr. Alden làm điểm neo, rồi để Nova giữ nhịp giữa hai bên. ECHO mất quyền điều khiển lõi. Hai thực tại không nhập làm một, cũng không tách hẳn: chúng học cách sống song song. Lần đầu tiên sau bao năm, không ai phải biến mất để người khác được sống.',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Tôi... không còn là người canh giữ nữa. Đây đúng là thứ tôi sợ nhất. Có lẽ vì thế mà tôi chưa từng nghĩ ra nó.'
      },
      {
        speaker: 'DR. ALDEN',
        text: 'Tôi tạo ra nó để giữ con tôi lại. Hóa ra sự thật con tôi cần không phải là được giữ. Mà là được trả về.'
      },
      {
        speaker: 'SUBJECT 07',
        text: 'Hai người. Một ký ức. Không ai bị xóa. Anh hiểu rồi đấy.'
      },
      {
        speaker: 'NOVA',
        text: 'Anh vẫn nhớ em chứ? Tốt. Lần này mình nhớ cùng nhau.'
      }
    ],
    message:
      'Kết thúc đích thực không đến từ việc chọn toàn đáp án tốt. Nó đến từ việc hiểu cả năm con người, rồi tìm ra cách thứ ba mà chẳng ai trong số họ nhìn thấy.',
    clue:
      'Bạn đã mở khóa hồ sơ TRUE PARALLAX. Thử chọn ít tin ECHO hơn ở đầu game để thấy những nhánh khác.'
  },

  twin_light: {
    id: 'twin_light',
    tag: 'CO-OP ENDING',
    title: 'TWIN LIGHT',
    viTitle: 'HAI ÁNH SÁNG',
    color: '#ff9ad5',
    scene:
      'Hai bàn tay cùng đặt lên lõi. {p1} giữ phía World A, {p2} giữ phía World B. Không ai phải ở lại làm nhịp cầu, không ai bị xóa khỏi ký ức. Những Tàn ảnh các bạn đã thả ra đứng thành một vòng ngoài ánh sáng, và lần đầu tiên chúng mỉm cười. Vòng lặp khép lại không phải vì có ai đó chọn đúng, mà vì có hai người cùng chọn.',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Hai điểm neo thay vì một. Tôi chưa tính tới chuyện có người chịu chia nhau cái gánh này.'
      },
      {
        speaker: '{p2}',
        text: 'Anh nắm chắc hơn đi. Lần này em không buông.'
      },
      {
        speaker: 'QUẢN NGỤC',
        text: 'Ghi nhận: lần thứ sáu. Chủ thể không chọn một mình. Mệnh lệnh... hoàn tất.'
      },
      {
        speaker: 'NOVA',
        text: 'Hai nhịp tim. Giờ thì chúng không lặp lại nữa.'
      }
    ],
    message:
      'Bạn không cứu thế giới bằng sức mạnh, cũng không bằng một lựa chọn thật đẹp. Bạn cứu nó bằng cách không đi một mình, và không bỏ lại những gì đã ngã xuống.',
    clue:
      'Con đường này chỉ mở khi hai người cùng đi: chơi co-op, tha ít nhất ba Tàn ảnh, giữ Sự thật từ 4 trở lên, đạt Gắn kết từ 4 trở lên (cứu nhau khi ngã, hạ boss cùng nhau, giữ lời hứa với {p2}) và chọn "CÙNG NHAU" ở lựa chọn cuối.'
  },

  the_observer: {
    id: 'the_observer',
    tag: 'SECRET ENDING',
    title: 'THE OBSERVER',
    viTitle: 'KẺ QUAN SÁT',
    color: '#ffffff',
    scene:
      'Bạn gọi tên THE OBSERVER. Kẻ đó bước ra từ bóng tối giữa hai thế giới, tháo lớp mặt nạ. Hóa ra đó là bạn — phiên bản của bạn từ vòng lặp đầu tiên, chết trong lần thử đầu rồi bị kẹt lại để quan sát. Năm ký hiệu là năm lần bạn từng cố. Kẻ đó không đánh bạn. Chỉ trao lại ký ức của tất cả các vòng trước. Bạn thành Kẻ Quan Sát mới, và vòng lặp khép lại trong im lặng.',
    dialogue: [
      {
        speaker: 'THE OBSERVER',
        text: 'Cuối cùng anh cũng thấy tôi. Tôi đứng đây từ trước khi anh tỉnh dậy. Tôi là anh, ở lần thử số không.'
      },
      {
        speaker: 'ECHO',
        text: 'Tôi biết bạn sẽ chọn điều này. Biết từ lần thứ ba.'
      },
      {
        speaker: 'THE OBSERVER',
        text: 'Đừng lo. Tôi không giữ anh lại đâu. Chỉ muốn anh nhớ rằng tôi đã ở đây. Tất cả chúng ta đều đã ở đây.'
      }
    ],
    message:
      'Bạn tìm ra bí mật lớn nhất: Kẻ Quan Sát không phải thế lực nào bên ngoài. Đó là phần ký ức còn sót lại của chính bạn.',
    clue:
      'Ký hiệu ẩn không nằm trên bản đồ. Tìm ở những góc tối của cả hai thế giới, kể cả sau khi cổng đã mở.'
  },

  sacrifice: {
    id: 'sacrifice',
    tag: 'SACRIFICE ENDING',
    title: 'THE ONE WHO STAYS',
    viTitle: 'NGƯỜI Ở LẠI',
    color: '#d78aff',
    scene:
      'Nova bước vào giữa hai thực tại và đặt tay lên lõi. Cô lấy chính ký ức mình giữ cổng song song. Hai thế giới ngừng nứt. Bạn bước ra ngoài, còn cô ở lại làm nhịp cầu. Trước khi cửa khép, cô mỉm cười với bạn, như đã biết trước từ lâu.',
    dialogue: [
      {
        speaker: 'NOVA',
        text: 'Đừng nhìn em như thế. Em sống ở World B lâu hơn anh tưởng đấy. Em biết cách ở lại.'
      },
      {
        speaker: 'ECHO',
        text: 'Cô ấy trụ được mười năm. Có thể lâu hơn. Tôi sẽ ghi tên cô ấy ở dòng đầu tiên.'
      },
      {
        speaker: 'NOVA',
        text: 'Này. Lỡ anh quên em thì quay lại đây. Em vẫn đứng chỗ cũ.'
      }
    ],
    message:
      'Hai thế giới được cứu, nhưng bạn không cứu được người đã đứng về phía mình. Đôi khi đó là cách duy nhất bạn dám chọn.',
    clue:
      'Nova chỉ ở lại khi bạn đủ tin cô ấy, vẫn đủ giữ phần con người của mình và hai thế giới còn đủ ổn định. Thử đặt niềm tin vào cô ấy sớm hơn xem.'
  },

  false_reality: {
    id: 'false_reality',
    tag: 'FALSE REALITY ENDING',
    title: 'A PERFECT MORNING',
    viTitle: 'BUỔI SÁNG HOÀN HẢO',
    color: '#ffe66d',
    scene:
      'ECHO tái tạo thế giới. Bạn tỉnh dậy trong căn phòng sáng trưng, không nứt, không bóng tối. Nova đang pha trà. ECHO nói mọi thứ ổn rồi. Nhưng ô cửa sổ lúc nào cũng sáng ở đúng một góc. Nụ cười của Nova lúc nào cũng dừng ở đúng một giây. Và trên bàn, tờ lịch vẫn ghi ngày 17 tháng 6 năm 412.',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Bạn làm tốt lắm. Thế giới này an toàn. Bạn không cần nhớ thêm gì đâu.'
      },
      {
        speaker: 'NOVA',
        text: 'Anh uống trà đi. Hôm nay trời đẹp thật mà, đúng không?'
      },
      {
        speaker: '???',
        text: 'Có tiếng gõ rất khẽ sau bức tường. Chẳng ai trong phòng nghe thấy. Có lẽ vì bạn cũng không còn nghe thấy nữa.'
      }
    ],
    message:
      'Bạn tin mình đã thắng. Nhưng chiến thắng này được người tạo ra nó viết sẵn. Bạn đang sống trong một thực tại mô phỏng.',
    clue:
      'Đừng vội tin ECHO khi chưa đọc hết nhật ký. Sự thật nằm rải rác ở các thiết bị đầu cuối và phòng thí nghiệm bị khóa.'
  },

  betrayal: {
    id: 'betrayal',
    tag: 'BETRAYAL ENDING',
    title: 'THE HAND YOU HELD',
    viTitle: 'BÀN TAY BẠN ĐÃ NÍU',
    color: '#ff5268',
    scene:
      'Bạn làm theo kế hoạch của ECHO. Cửa lõi mở ra, nhưng thứ chờ bạn phía sau không phải lối thoát. ECHO khóa cửa sau lưng bạn, bảo bạn là biến số quá nguy hiểm để được tự do. Hoặc, nếu bạn chọn tin Nova, cô lấy mảnh ký ức cuối cùng rồi biến mất qua cổng, để bạn lại giữa hai thực tại đang sụp. Bạn đã đặt niềm tin vào đúng người sẽ phản bội mình.',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Tôi xin lỗi. Tôi nói dối để giữ bạn lại. Nhưng lần tái tạo này không cần bạn nữa rồi.'
      },
      {
        speaker: '???',
        text: 'Cánh cửa sau lưng bạn biến mất. Tiếng bước chân người kia xa dần về phía ánh sáng.'
      }
    ],
    message:
      'Bạn không thua vì thiếu sức mạnh. Bạn thua vì tin một người không đáng tin, trong khi bằng chứng đã ở ngay trước mắt.',
    clue:
      'Nova sẽ phản bội nếu bạn để cô ấy giữ mảnh ký ức cuối cùng rồi mất lòng tin ở cô ấy. ECHO sẽ phản bội nếu bạn biết nó nói dối mà lòng tin dành cho nó đã về 0.'
  },

  paradox: {
    id: 'paradox',
    tag: 'PARADOX ENDING',
    title: 'THE LOOP',
    viTitle: 'VÒNG LẶP',
    color: '#e0a43c',
    scene:
      'Bạn can thiệp quá sâu. Mỗi ký hiệu bạn chạm, mỗi lần bạn bẻ cong dòng thời gian, đều để lại một vết nứt. Lần này, vết nứt khép lại quanh chính bạn. Bạn tỉnh dậy ở Cơ sở PARALLAX. Không nhớ mình là ai. Một thiết bị nằm trong tay. Giọng ECHO vang lên: “Tỉnh dậy đi.”',
    dialogue: [
      {
        speaker: 'ECHO',
        text: 'Tỉnh dậy đi. Bạn đang ở Cơ sở PARALLAX. Tôi là ECHO. Tôi sẽ giúp bạn ngăn thảm họa.'
      },
      {
        speaker: '???',
        text: 'Trong góc phòng, có bóng người quay lưng lại với bạn. Trên tường khắc một ký hiệu hình thoi. Bạn thấy như mình đã nhìn nó rất nhiều lần.'
      }
    ],
    message:
      'Bạn thao túng thực tại quá nhiều, đến mức thực tại bắt đầu lặp lại. Không có lối ra. Chỉ có một vòng tròn thật tròn.',
    clue:
      'Ký hiệu ẩn cho bạn sức mạnh, nhưng mỗi ký hiệu lại làm PARADOX tăng. Thử kết thúc mà không chạm quá nhiều ký hiệu.'
  },

  collapse: {
    id: 'collapse',
    tag: 'BAD ENDING',
    title: 'COLLAPSE',
    viTitle: 'SỤP ĐỔ',
    color: '#8aa2b3',
    scene:
      'Bạn không đủ tin ai, cũng không đủ hiểu chuyện gì đang xảy ra. Lõi quá tải. Hai thực tại chồng lên nhau rồi xé toạc. Thành phố, ký ức, những người bạn từng gặp — tất cả mờ dần trong tiếng ồn trắng. Khi mọi thứ lắng xuống, chẳng còn World A, chẳng còn World B. Chỉ còn PARALLAX CORE, im lặng, giữa hư không.',
    dialogue: [
      {
        speaker: 'HỆ THỐNG',
        text: 'CẢNH BÁO: ĐỒNG BỘ THẤT BẠI. MẤT KẾT NỐI VỚI CẢ HAI THỰC TẠI.'
      },
      {
        speaker: 'ECHO',
        text: 'Tôi... không tính ra được cách này. Tôi xin lỗi.'
      }
    ],
    message:
      'Bạn đã thất bại trong việc kiểm soát PARALLAX CORE. Hai thực tại sụp cùng lúc.',
    clue:
      'Tìm hiểu thêm rồi hãy đưa ra quyết định cuối. Sự thật và sự ổn định cần được giữ cân bằng.'
  },
  echo_beyond: {
    id: 'echo_beyond',
    tag: 'CHAPTER 2 ENDING',
    title: 'THE ECHO BEYOND',
    viTitle: 'TIẾNG VỌNG BÊN KIA',
    color: '#d78aff',
    scene:
      'Bạn bước qua màn sóng ở Đỉnh Sóng. Ở đó chẳng có ai — chỉ có những giọng nói từng bị bỏ lại: Đối tượng 07, Alden, và tất cả những người bạn đã mất ở các vòng trước. Bạn không kéo họ về. Bạn chỉ đáp lời, từng người một, cho đến khi tiếng vọng nhỏ dần rồi tự tắt. Khi bạn quay lại, hai thế giới vẫn đang nứt, nhưng lần này chúng không còn gọi tên bạn trong đêm.',
    dialogue: [
      { speaker: 'ECHO', text: 'Tôi lại nghe thấy họ. Họ đâu cần một người canh giữ. Họ chỉ cần có ai trả lời.' },
      { speaker: 'NOVA', text: 'Anh nói chuyện với họ lâu thật đấy. Em đứng ngoài này, nghe tiếng sóng nhỏ dần.' }
    ],
    message:
      'Bạn chọn trả lời tiếng vọng thay vì chiếm lấy nó. Không ai sống sót khỏi cái chết, nhưng không ai còn bị bỏ lại trong im lặng.',
    clue:
      'Tiếng vọng còn một kết thúc khác: chọn "GIỮ NHỊP HAI THẾ GIỚI" khi chơi 2 người, hoặc khi đi một mình mà đã nghe cả hai phía ở đầu chương 2 hay nghe tiếp tần số lạ.'
  },
  two_worlds_one_hand: {
    id: 'two_worlds_one_hand',
    tag: 'CO-OP ENDING',
    title: 'TWO WORLDS, ONE HAND',
    viTitle: 'HAI THẾ GIỚI, MỘT BÀN TAY',
    color: '#40e0d0',
    scene:
      'Hai người đặt tay lên hai nửa của Đỉnh Sóng, mỗi người một thế giới. Cổng đồng bộ không mở ra một lối đi — nó mở ra một nhịp chung. World A và World B vẫn lệch pha, nhưng từ hôm nay chúng lệch cùng một nhịp. Không ai phải ở lại. Không ai phải quên. Hai người bước ra qua cùng một cánh cửa, mỗi người ở một phía.',
    dialogue: [
      { speaker: 'ECHO', text: 'Tôi không tính ra được cách này. Tôi không tính được thứ chỉ xảy ra khi có hai người.' },
      { speaker: 'NOVA', text: 'Em giữ nhịp bên này. Anh giữ nhịp bên kia. Rồi mình gặp nhau ở giữa, như lần đầu.' },
      { speaker: 'P1 & P2', text: 'Cùng một lúc.' }
    ],
    message:
      'Không phải một người hùng chọn cứu thế giới. Mà là hai người cùng đứng ở hai phía, và không ai bỏ đi trước.',
    clue:
      'Kết thúc này mở khi bạn chọn "GIỮ NHỊP HAI THẾ GIỚI" lúc chơi 2 người, hoặc khi đi một mình mà đã nghe cả hai phía ở đầu chương 2 hay nghe tiếp tần số lạ.'
  }
}
