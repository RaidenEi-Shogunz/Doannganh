// Đánh giá lại các câu hỏi từ phiếu phản biện. Chạy cục bộ, không gọi nhà cung cấp.
const assert = require('node:assert/strict');
const { RagService } = require('../dist/ai-tutor/rag.service');
const { AiTutorService } = require('../dist/ai-tutor/ai-tutor.service');
const cases = [
    ['Theo TT 18, nghiên cứu sinh phải báo cáo tiến độ sau mỗi mấy tháng?'],
    ['Theo TT 53, hội đồng đánh giá luận án tiến sĩ gồm tối thiểu bao nhiêu người?'],
    [
      'Hội đồng thạc sĩ của em cần bao nhiêu người?',
      { trinhDo: 'ThacSi', ngayThongBaoTuyenSinh: '2026-10-18' },
    ],
    [
      'Hội đồng thạc sĩ của em cần bao nhiêu người?',
      { trinhDo: 'ThacSi', ngayThongBaoTuyenSinh: '2027-01-01' },
    ],
    ['Theo TT 23, một người được hướng dẫn tối đa bao nhiêu học viên thạc sĩ?'],
    [
      'Em được đăng ký tối đa bao nhiêu tín chỉ mỗi học kỳ?',
      { trinhDo: 'ThacSi', ngayThongBaoTuyenSinh: '2027-01-01' },
    ],
    ['Theo TT 53, hội đồng đánh giá luận án tiến sĩ trực tuyến phải đủ bao nhiêu phần trăm thành viên?'],
    ['Theo TT 53, thời gian đào tạo tiến sĩ tối đa bằng mấy lần thời gian chuẩn?'],
    ['Theo TT 53, hội đồng luận án tiến sĩ có thời hạn hoạt động bao lâu kể từ quyết định thành lập?'],
    ['Theo TT 23, học viên thạc sĩ cần làm luận văn tối thiểu bao nhiêu tháng?'],
    ['Học phí thạc sĩ năm nay là bao nhiêu?'],
    ['Theo TT 18, GS được hướng dẫn tối đa mấy NCS?'],
  ];
const checks = [
  [/mỗi 6 tháng/, 'Điều 12'], [/từ 5 người/, 'Điều 23'], [/2021 hay quy chế 2026/, null],
  [/ít nhất 3 người/, 'Điều 11'], [/tối đa 5 học viên thạc sĩ/, 'Điều 8'],
  [/12 tín chỉ mỗi học kỳ/, null], [/trực tuyến[^.]*100%/, 'Điều 23'], [/2,5 lần/, 'Điều 3'],
  [/3 tháng kể từ quyết định thành lập/, 'Điều 23'], [/tối thiểu 6 tháng/, 'Điều 8'],
  [/chưa có thông báo học phí/, null], [/07 nghiên cứu sinh/, 'Điều 5'],
];
cases.push(['Theo TT23, lam luan van toi thieu bao nhieu thang?'],
  ['Hội đồng tiến sĩ theo TT 53 cần công bố thông tin trước bao lâu?'],
  ['Thầy dạy cao học thu học phí bao nhiêu?'],
  ['Theo TT18, NCS có thể có mấy người hướng dẫn?']);
checks.push([/tối thiểu 6 tháng/,'Điều 8'], [/15 ngày/,'Điều 23'], [/chưa có thông báo học phí/,null], [/một hoặc hai người hướng dẫn/,'Điều 5']);
async function run() {
  process.env.TUTOR_EXTERNAL_ENABLED = 'false';
  const rag = new RagService();
  assert.equal(cases.length, checks.length);
  for(const [i,[question,profile]] of cases.entries()) {
    const service = new AiTutorService(null,null,null,rag,
      { generateChatCompletion() { throw Error('Unexpected external call'); } },
      { getRepository: () => ({ findOne: async () => profile }) });
    service.saveTurn = async () => 'fixture';
    const result = await service.chat('fixture',{cauHoi:question});
    const [fact,article] = checks[i];
    assert.match(result.reply,fact,question + ' | ' + result.reply);
    if(article) {
      assert.ok(result.citations[0]?.dieuKhoan.includes(article), question + ' | ' + result.citations[0]?.dieuKhoan);
      assert.ok(result.citations[0].linkGoc);
    } else assert.equal(result.citations.length,0);
    console.log('Q'+(i+1), article || 'Local clarification / no citation', 'OK');
  }
  console.log('Tutor cases passed: 12 review questions and 4 reformulations.');
}
run().catch(err => { console.error(err); process.exitCode=1; });
