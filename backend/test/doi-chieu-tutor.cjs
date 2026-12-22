// Chạy sau khi build backend. Không cần CSDL hoặc dịch vụ ngoài.
// Nhãn có dạng số thông tư / số điều. Không sử dụng vị trí đoạn trong mảng làm đáp án.
'use strict';

process.env.TUTOR_EXTERNAL_ENABLED = 'false';
const { RagService } = require('../dist/ai-tutor/rag.service');
const { AiTutorService } = require('../dist/ai-tutor/ai-tutor.service');
const { KNOWLEDGE_BASE_QUY_CHE } = require('../dist/ai-tutor/knowledge-base.data');

const questions = [
 ["Theo TT 23, học viên thạc sĩ định hướng ứng dụng phải làm đề án ít nhất mấy tháng?", "23/11"],
 ["TT23 quy định hội đồng đánh giá đề án thạc sĩ ứng dụng có ít nhất mấy người?", "23/11"],
 ["Theo TT 23, đề án thạc sĩ không đạt thì trong bao nhiêu ngày được đánh giá lần hai?", "23/11"],
 ["Theo TT 23, luận văn định hướng nghiên cứu được chấm bao nhiêu điểm thì qua?", "23/9"],
 ["TT18 cho phép NCS kéo dài đến tháng 72, vậy mốc cuối là lúc nộp hay lúc họp hội đồng?", "18/3"],
 ["Theo TT18, nếu chỉ một phản biện kín không tán thành luận án thì xử lý ra sao?", "18/15"],
 ["Theo TT18, cứ nửa năm em cần trình những gì với đơn vị chuyên môn?", "18/12"],
 ["TT 53, hội đồng tiến sĩ có 7 thành viên, 6 người dự họp trực tuyến thì đủ chưa?", "53/23"],
 ["Theo TT 53, chương trình tiến sĩ chuẩn 40 tháng thì thời hạn tối đa là bao nhiêu tháng?", "53/3"],
 ["Theo TT 18, nếu tôi hướng dẫn chung một nghiên cứu sinh thì bị tính mấy suất?", "18/5"],
 ["TT 23 có quy định việc tạm nghỉ vì lý do riêng cho học viên thạc sĩ không?", "23/13"],
 ["Theo TT 95, hồ sơ có hai phản biện độc lập cùng bác về chuyên môn thì còn được sửa không?", "95/18"],
 ["Em muốn biết trường có ký túc xá cho nghiên cứu sinh không?", "none"],
 ["Xin lịch nghỉ Tết của lớp thạc sĩ năm nay.", "none"],
 ["Học viên thạc sĩ nhận thẻ thư viện ở phòng nào?", "none"],
 ["Để đăng ký đề tài của trường em thì cần mẫu số mấy?", "none"]
];


function label(source) {
  const number = source.soHieu.split('/')[0];
  return Array.from(source.dieuKhoan.matchAll(/Điều\s+(\d+)/gi), m => number + '/' + m[1]);
}

async function run() {
  const rag = new RagService();
  const tutor = new AiTutorService(null, null, null, rag, {
    generateChatCompletion() { throw Error('Đang kiểm tra chế độ cục bộ'); },
  }, { getRepository: () => ({ findOne: async () => null }) });
  tutor.saveTurn = async () => 'thu-nghiem';
  const present = KNOWLEDGE_BASE_QUY_CHE.filter(c => !c.id.startsWith('_disabled_')).flatMap(label);
  const summary = { coNguon: 0, dungDau: 0, trongBa: 0, thieuNguon: 0, thieuNhungDan: 0, ngoaiPhamVi: 0, ngoaiNhungDan: 0 };
  for (const [i, [cauHoi, expected]] of questions.entries()) {
    const { citations, reply } = await tutor.chat('thu-nghiem', { cauHoi });
    const sources = citations.map(label);
    const rank = sources.findIndex(group => group.includes(expected)) + 1;
    if (expected === 'none') {
      summary.ngoaiPhamVi++;
      if (sources.length) summary.ngoaiNhungDan++;
    } else if (!present.includes(expected)) {
      summary.thieuNguon++;
      if (sources.length) summary.thieuNhungDan++;
    } else {
      summary.coNguon++;
      if (rank === 1) summary.dungDau++;
      if (rank > 0 && rank <= 3) summary.trongBa++;
    }
    console.log(JSON.stringify({ id: i + 1, cauHoi, expected, sources, rank: rank || null, reply }));
  }
  console.log(JSON.stringify(summary));
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
