import { KNOWLEDGE_BASE_QUY_CHE } from './knowledge-base.data';
import { fold } from './tutor-context';
import type { ScoredChunk } from './rag.service';

// Only a question issued by the assistant in the current user's conversation can be graded.
const tasks = [
  {
    source: 'tt53-13',
    answer: 'B',
    question:
      'Theo TT 53, phiên đánh giá luận án tiến sĩ trực tuyến được phép tổ chức với 7 thành viên. Nếu 6 người tham dự, phiên họp có đủ số lượng không?',
    a: 'Đủ vì vượt 80%.',
    b: 'Chưa đủ vì cần cả 7 người.',
    why: 'Phiên trực tuyến yêu cầu 100% thành viên. Ngưỡng có mặt 80% áp dụng cho phiên trực tiếp, còn phải có chủ tịch và thư ký.',
  },
  {
    source: 'tt23-16',
    answer: 'A',
    question:
      'Theo TT 23, một giảng viên hướng dẫn độc lập 4 học viên thạc sĩ và đồng hướng dẫn 2 học viên. Còn nhận thêm được một học viên độc lập không?',
    a: 'Không, đã dùng hết 5 suất.',
    b: 'Được, vì chỉ có 4 học viên độc lập.',
    why: 'Bốn suất độc lập cộng hai lần 0,5 suất đồng hướng dẫn bằng 5 suất.',
  },
  {
    source: 'tt53-17',
    answer: 'B',
    question:
      'Một chương trình tiến sĩ theo TT 53 có thời gian chuẩn 36 tháng. Cơ sở đào tạo có thể đặt hạn tối đa 96 tháng không?',
    a: 'Có thể, vì thời gian chuẩn nằm trong khoảng 36–48 tháng.',
    b: 'Không, giới hạn trên là 90 tháng.',
    why: 'Giới hạn là 2,5 × 36 = 90 tháng. Hạn chính thức còn phụ thuộc quyết định của cơ sở.',
  },
];
const followUp = [
  {
    question:
      'Hội đồng 9 người họp trực tiếp, chủ tịch và thư ký có mặt. Nếu đủ 8 người thì đã đạt yêu cầu về số người có mặt chưa?',
    a: 'Đã đạt.',
    b: 'Phải đủ 9 người.',
    answer: 'A',
    why: '8/9 vượt mức 80% của phiên trực tiếp. Những điều kiện khác vẫn cần được kiểm tra.',
  },
  {
    question:
      'Một người hướng dẫn độc lập 3 học viên và đồng hướng dẫn 3 học viên. Còn đủ suất cho một học viên độc lập không?',
    a: 'Còn đủ một suất.',
    b: 'Chỉ còn nửa suất.',
    answer: 'B',
    why: '3 + 3 × 0,5 = 4,5 suất. Phần còn lại chỉ đủ 0,5 suất.',
  },
  {
    question: 'Thời gian chuẩn là 40 tháng. Trần tính theo hệ số 2,5 là bao nhiêu?',
    a: '100 tháng.',
    b: '120 tháng.',
    answer: 'A',
    why: '40 × 2,5 = 100 tháng. Còn cần đối chiếu hạn trường quy định.',
  },
];
const hints = [
  'Xác định hình thức họp trước. Phân biệt tỷ lệ tham dự với tỷ lệ bỏ phiếu tán thành.',
  'Quy đổi từng trường hợp đồng hướng dẫn thành nửa suất rồi cộng với số suất độc lập.',
  'Nhân thời gian chuẩn với hệ số tối đa, sau đó so với thời hạn đề xuất.',
];
const themes = ['số người dự họp', 'suất hướng dẫn', 'thời gian đào tạo'];

export function practiceTurn(input: string, previous: string) {
  const words = fold(input).trim();
  const start = /^(?:cho (?:toi|em) )?(?:on tap|luyen tap|trac nghiem)(?: quy che)?[.!?]*$/.test(words);
  const prior = /Ôn tập · Câu (\d+)\/3 · Đúng (\d+) câu/.exec(previous);
  const weak = /Cần ôn thêm · ([^\n]+)/.exec(previous)?.[1].split(', ') ?? [];
  const retry = /^(?:on lai|luyen lai|lam lai)(?: cau sai)?[.!?]*$/.test(words);
  const remedial = /Luyện lại · Chủ đề (\d)\/3/.exec(previous);
  if (!start && (remedial || (retry && weak.length))) {
    let i = remedial ? Number(remedial[1]) - 1 : themes.indexOf(weak[0]);
    if (!followUp[i]) return;
    const sources: ScoredChunk[] = [];
    let feedback = '';
    if (remedial) {
      const choice = /^(?:dap an |chon )?([ab])[.!]?$/.exec(words);
      if (!choice) return;
      const source = KNOWLEDGE_BASE_QUY_CHE.find((chunk) => chunk.id === tasks[i].source);
      if (!source) return { directReply: 'Nguồn của bài ôn đã ngừng sử dụng.', sources };
      sources.push({ ...source, similarityScore: 1, confidence: 'High' });
      const correct = choice[1].toUpperCase() === followUp[i].answer;
      feedback = (correct ? 'Chính xác. ' : 'Hãy xem lại. ') + followUp[i].why + '\n\n';
      if (correct) weak.splice(weak.indexOf(themes[i]), 1);
      if (!weak.length) return { directReply: feedback + 'Đã hoàn thành các chủ đề cần ôn lại.', sources };
      i = themes.indexOf(weak[0]);
    }
    if (!followUp[i] || !KNOWLEDGE_BASE_QUY_CHE.some((chunk) => chunk.id === tasks[i].source)) return;
    const item = followUp[i];
    return {
      directReply:
        feedback +
        'Cần ôn thêm · ' +
        weak.join(', ') +
        '\n\nLuyện lại · Chủ đề ' +
        (i + 1) +
        '/3\n\n' +
        item.question +
        '\n\nA. ' +
        item.a +
        '\n\nB. ' +
        item.b +
        '\n\nTrả lời A hoặc B.',
      sources,
    };
  }
  if (!start && !prior) return;
  if (start) weak.length = 0;
  let index = start || !prior ? 0 : Number(prior[1]) - 1;
  let points = start || !prior ? 0 : Number(prior[2]);
  let feedback = '';
  const sources: ScoredChunk[] = [];
  if (!start) {
    const choice = /^(?:dap an |chon )?([ab])[.!]?$/.exec(words);
    const item = tasks[index];
    if (!item) return;
    if (/^(?:goi y|cho em goi y|xin goi y)[.!?]*$/.test(words)) {
      const prompt = previous.slice(previous.indexOf('Ôn tập · Câu')).split('\n\nGợi ý · ')[0];
      return {
        directReply: (weak.length ? 'Cần ôn thêm · ' + weak.join(', ') + '\n\n' : '') +
          prompt + '\n\nGợi ý · ' + hints[index],
        sources,
      };
    }
    if (!choice) return;
    const source = KNOWLEDGE_BASE_QUY_CHE.find((chunk) => chunk.id === item.source);
    if (!source)
      return { directReply: 'Nguồn của câu hỏi đã ngừng sử dụng. Hãy tra lại quy chế đang áp dụng.', sources };
    const correct = item.answer === choice[1].toUpperCase();
    if (correct) points++;
    else weak.push(themes[index]);
    feedback =
      (correct ? 'Chính xác. ' : 'Đáp án đúng là ' + item.answer + '. ') +
      item.why +
      '\n' +
      source.soHieu +
      ' · ' +
      source.dieuKhoan +
      '\n\n';
    sources.push({ ...source, similarityScore: 1, confidence: 'High' });
    index++;
  }
  if (index === tasks.length)
    return {
      directReply:
        feedback +
        'Kết quả ôn tập ' +
        points +
        '/' +
        tasks.length +
        '. ' +
        (points === tasks.length
          ? 'Bạn đã phân biệt được ba tình huống.'
          : 'Gõ “Luyện lại câu sai” để thử tình huống mới.\n\nCần ôn thêm · ' + weak.join(', ')),
      sources,
    };
  const item = tasks[index];
  if (!KNOWLEDGE_BASE_QUY_CHE.some((chunk) => chunk.id === item.source))
    return { directReply: feedback + 'Bài ôn tập tạm dừng vì thiếu nguồn đang áp dụng.', sources };
  return {
    directReply:
      feedback +
      (weak.length ? 'Cần ôn thêm · ' + weak.join(', ') + '\n\n' : '') +
      'Ôn tập · Câu ' +
      (index + 1) +
      '/3 · Đúng ' +
      points +
      ' câu\n\n' +
      item.question +
      '\n\nA. ' +
      item.a +
      '\n\nB. ' +
      item.b +
      '\n\nTrả lời A hoặc B. Gõ “Gợi ý” để được hướng dẫn từng bước.',
    sources,
  };
}
