import { AiTutorService } from './ai-tutor.service';
import { RagService } from './rag.service';
import { practiceTurn } from './practice';
import { NguoiGui, TrinhDo } from '../common/enums';

// Regression cases for the local tutor. Counts are checks, not an estimate of generalisation.
const rag = new RagService();
const before = process.env.TUTOR_EXTERNAL_ENABLED;
beforeAll(() => {
  process.env.TUTOR_EXTERNAL_ENABLED = 'false';
});
afterAll(() => {
  if (before === undefined) delete process.env.TUTOR_EXTERNAL_ENABLED;
  else process.env.TUTOR_EXTERNAL_ENABLED = before;
});
function tutor(profile: any = null, support: any[] = [], previous: string[] = []) {
  const sessions = { findOneBy: async () => ({ maHt: 'conversation' }) };
  const messages = {
    find: async () => previous.map((noiDung) => ({ nguoiGui: NguoiGui.User, noiDung })).reverse(),
  };
  const db = { getRepository: () => ({ findOne: async () => profile }), query: async () => support };
  const svc = new AiTutorService(sessions as any, messages as any, null, rag, null, db as any, null, null);
  jest.spyOn(svc as any, 'saveTurn').mockResolvedValue('conversation');
  return (cauHoi: string) => svc.chat('learner', { cauHoi, ...(previous.length ? { maHt: 'conversation' } : {}) });
}
describe('60 tình huống Tutor cục bộ', () => {
  const clauses: [string, RegExp, string][] = [
    ['Theo TT18, báo cáo tiến độ nghiên cứu sinh định kỳ bao lâu?', /6 tháng/, 'Điều 12'],
    ['TT 18 quy định có tối đa bao nhiêu người hướng dẫn một nghiên cứu sinh?', /một hoặc hai người/, 'Điều 5'],
    ['Theo TT 18, phản biện độc lập luận án có ẩn danh không?', /giữ kín/, 'Điều 15'],
    ['Theo TT 23, bảo lưu thạc sĩ vì lý do cá nhân cần gì?', /một học kỳ/, 'Điều 13'],
    ['TT23 quy định tối thiểu mấy tháng để làm luận văn nghiên cứu?', /6 tháng/, 'Điều 8'],
    ['Theo TT 53 hội đồng đánh giá luận văn thạc sĩ có mấy người?', /ít nhất 3/, 'Điều 11'],
    ['Theo TT 53 hội đồng luận án tiến sĩ họp trực tuyến cần bao nhiêu người?', /100%/, 'Điều 23'],
    ['TT 53 quy định thời gian chuẩn đào tạo tiến sĩ bao nhiêu tháng?', /36 đến 48/, 'Điều 3'],
    ['Theo TT 95, có hai phản biện không đồng ý thì xử lý thế nào?', /chỉnh sửa/, 'Điều 18'],
    ['Theo TT 18, hội đồng luận án có bao nhiêu thành viên ngoài cơ sở?', /ít nhất 2/, 'Điều 16'],
  ];
  it.each(clauses)('trích dẫn đúng ý và đúng nguồn · %s', async (q, answer, article) => {
    const out = await tutor()(q);
    expect(out.reply).toMatch(answer);
    expect(out.citations[0]?.dieuKhoan).toContain(article);
    expect(out.citations[0]?.linkGoc).toBeTruthy();
  });
  const absent: [string, RegExp][] = [
    ['Học bổng tiến sĩ mỗi tháng được bao nhiêu tiền?', /Chưa có dữ liệu/],
    ['Theo TT 53, hội đồng tiến sĩ được trả thù lao bao nhiêu?', /Chưa có căn cứ/],
    ['Theo TT 23, đơn phúc khảo điểm học phần nộp sau bao nhiêu ngày?', /Chưa có quy trình/],
    ['Nghien cuu sinh co tro cap khong?', /Chưa có dữ liệu/],
    ['Lệ phí xét luận án tiến sĩ là mấy triệu?', /chưa có thông báo/],
    ['Hội đồng phản biện có được nhận tiền công không?', /mức chi/],
    ['Em xin kinh phí tổ chức bảo vệ ở đâu?', /quy chế chi tiêu/],
    ['Tôi hỏi mức sinh hoạt phí của học viên thạc sĩ', /Chưa có dữ liệu/],
    ['Khoa phát học bổng ngày nào?', /năm học/],
    ['Chi phi phan bien doc lap theo TT 53 la bao nhieu?', /mức chi/],
  ];
  it.each(absent)('không gắn điều khoản lạc đề · %s', async (q, answer) => {
    const out = await tutor()(q);
    expect(out.reply).toMatch(answer);
    expect(out.citations).toHaveLength(0);
  });
  it.each([
    [4, 2, '5/5'],
    [3, 3, '4,5/5'],
    [2, 2, '3/5'],
    [0, 3, '1,5/5'],
    [4, 0, '4/5'],
  ] as const)('tải thạc sĩ %i độc lập và %i đồng hướng dẫn', async (a, b, total) => {
    const out = await tutor()(
      'Theo TT 23, hướng dẫn ' +
        a +
        ' học viên độc lập và ' +
        b +
        ' học viên đồng hướng dẫn, còn nhận thêm một học viên thạc sĩ được không?',
    );
    expect(out.reply).toContain(total + ' suất');
    expect(out.citations[0].dieuKhoan).toBe('Điều 8');
  });
  it.each([
    [7, 6, 'online', false],
    [5, 5, 'trực tuyến', true],
    [9, 7, 'trực tiếp', false],
    [9, 8, 'trực tiếp', true],
    [7, 6, 'trực tiếp', true],
  ] as const)('hội đồng %i có mặt %i khi họp %s', async (n, k, mode, ok) => {
    const out = await tutor()(
      'Theo TT 53, hội đồng luận án tiến sĩ họp ' + mode + ' ' + n + ' thành viên, có mặt ' + k + ' thì sao?',
    );
    expect(out.reply).toContain(ok ? 'Đủ số người' : 'Chưa đủ số người');
    expect(out.reply).toContain(k + '/' + n);
    expect(out.citations[0].dieuKhoan).toContain('Điều 23');
  });
  const mixed: [string, RegExp, RegExp][] = [
    ['Học phí và số tín chỉ mỗi học kỳ thế nào?', /12 tín chỉ/, /học phí/],
    ['Em được đăng ký mấy tín chỉ một kỳ và có học bổng không?', /12 tín chỉ/, /học bổng/],
    ['Học phí và học bổng thạc sĩ?', /phòng tài chính/, /năm học/],
    ['Lệ phí phúc khảo điểm?', /phúc khảo/, /phòng tài chính/],
    ['Một học kỳ em được đăng ký bao nhiêu tín chỉ và học phí là bao nhiêu?', /12 tín chỉ/, /chưa có thông báo/],
    ['Tín chỉ kỳ này và hạn phúc khảo?', /12 tín chỉ/, /quy trình phúc khảo/],
    ['Trợ cấp và chi phí làm luận án?', /học bổng/, /mức chi/],
    ['Hoc phi va muc sinh hoat phi?', /phòng tài chính/, /năm học/],
    ['Phúc khảo và kinh phí hội đồng?', /quy trình phúc khảo/, /quy chế chi tiêu/],
    ['Tôi hỏi học phí và lộ trình học tập', /phòng tài chính/, /hồ sơ học viên/],
  ];
  it.each(mixed)('phản hồi cả hai ý · %s', async (q, a, b) => {
    const out = await tutor()(q);
    expect(out.reply).toMatch(a);
    expect(out.reply).toMatch(b);
    expect(out.citations).toHaveLength(0);
  });
  const profile = { trinhDo: TrinhDo.TienSi, ngayThongBaoTuyenSinh: '2025-01-01' };
  const plan = {
    ho_ten: 'GV thử nghiệm',
    ke_hoach: 'Đánh giá các kết quả.',
    han: '2099-05-01',
    noi_dung: 'Thiếu bảng số liệu.',
  };
  it.each([
    ['Kế hoạch hỗ trợ của em là gì?', 'DangThucHien', 'gửi cho người hướng dẫn'],
    ['Em đang chậm tiến độ', 'CanBoSung', 'Thiếu bảng số liệu'],
    ['Hỗ trợ học vụ của mình', 'ChoDuyet', 'đang chờ giảng viên'],
    ['Cảnh báo của em', 'CanBoSung', 'Cần bổ sung'],
    ['Em cần hỗ trợ tiến độ', 'DangThucHien', '2099-05-01'],
    ['Kế hoạch hỗ trợ', 'ChoDuyet', 'GV thử nghiệm'],
    ['Hỗ trợ học vụ', 'DangThucHien', 'Đánh giá các kết quả'],
    ['Ke hoach ho tro', 'CanBoSung', 'Thiếu bảng số liệu'],
    ['Nguy cơ của em', 'ChoDuyet', 'Đã nộp kết quả'],
    ['Can thiệp học vụ', 'CanBoSung', 'Mở Đề tài'],
  ])('việc cần làm theo trạng thái · %s', async (q, trang_thai, answer) => {
    const out = await tutor(profile, [{ ...plan, trang_thai }])(q);
    expect(out.reply).toContain(answer);
    expect(out.citations).toHaveLength(0);
  });
  it.each([
    ['B', 'A', 'B', 3],
    ['A', 'A', 'B', 2],
    ['B', 'B', 'B', 2],
    ['B', 'A', 'A', 2],
    ['A', 'B', 'B', 1],
    ['B', 'B', 'A', 1],
    ['A', 'A', 'A', 1],
    ['A', 'B', 'A', 0],
    ['Chọn B', 'Đáp án A', 'b', 3],
    ['a', 'b', 'b', 1],
  ] as const)('chấm chuỗi %s %s %s rồi luyện theo câu sai', (a, b, c, n) => {
    let text = practiceTurn('Ôn tập', '').directReply;
    for (const input of [a, b, c]) text = practiceTurn(input, text).directReply;
    expect(text).toContain('Kết quả ôn tập ' + n + '/3');
    if (n === 3) return;
    text = practiceTurn('Luyện lại câu sai', text).directReply;
    for (let i = 0; i < 3 - n; i++) {
      const target = Number(/Chủ đề (\d)/.exec(text)?.[1]);
      text = practiceTurn(['A', 'B', 'A'][target - 1], text).directReply;
    }
    expect(text).toContain('Đã hoàn thành');
  });
});

describe('Chỉ dẫn nguồn khi có thông tin tương ứng', () => {
  it.each([
    ['Cho xin e-mail phản biện kín theo TT 18', /danh bạ/],
    ['SDT cua thay huong dan theo TT18?', /danh bạ/],
    ['TT53 quy định xe đón hội đồng ở chỗ nào?', /đưa đón/],
    ['Số phòng tiếp nhận bản cứng là bao nhiêu?', /nơi tiếp nhận/],
    ['Ban cung bao cao tien do gui ve dau theo TT18?', /nơi tiếp nhận/],
    ['Cần mã QR để chuyển khoản bảo vệ luận văn TT23.', /tài khoản/],
    ['Đăng ký mượn lễ phục cao học TT23 qua đâu?', /lễ phục/],
    ['Thư viện mở cửa mấy giờ theo TT 95?', /dịch vụ/],
    ['Theo TT18, phòng nào nhận báo cáo và bao lâu phải nộp?', /nơi tiếp nhận/],
  ] as const)('không lấy điều khoản thay cho thông báo trường · %s', async (q,detail) => {
    expect(rag.searchRelevantChunks(q)).toEqual([]);
    expect(await rag.searchRelevantChunksAsync(q)).toEqual([]);
    const answer=await tutor(null,[],['Theo TT18, báo cáo định kỳ mấy tháng một lần?'])(q);
    expect(answer.citations).toEqual([]);
    expect(answer.reply).toMatch(detail);
    expect(answer.modelUsed).toBe('Thông tin ngoài kho quy chế');
  });
  it.each([
    ['Theo TT 18 phải báo cáo tiến độ bao lâu một lần?', 'tt18-3'],
    ['Theo TT53, hội đồng tiến sĩ họp trực tuyến cần bao nhiêu thành viên tham dự?', 'tt53-13'],
    ['TT18: NCS có mấy người hướng dẫn?', 'tt18-1'],
    ['demo@example.test, 090 123 4567. TT18 báo cáo tiến độ bao lâu một lần?', 'tt18-3'],
  ])('vẫn giữ đúng nguồn cho câu có căn cứ · %s',async (q,id)=>{
    const answer=await tutor(null,[],['Cho xin số điện thoại nhận báo cáo TT18'])(q);
    expect(answer.citations[0]?.id).toBe(id);
  });
  it('không chuyển yêu cầu liên hệ ra ngoài dù cấu hình đã bật',async()=>{
    const was=process.env.TUTOR_EXTERNAL_ENABLED;
    process.env.TUTOR_EXTERNAL_ENABLED='true';
    try {
      const answer=await tutor()('TT18 cho em xin số điện thoại của người hướng dẫn.');
      expect(answer.citations).toEqual([]);
      expect(answer.reply).toMatch(/danh bạ/);
    } finally {
      if (was===undefined) delete process.env.TUTOR_EXTERNAL_ENABLED;
      else process.env.TUTOR_EXTERNAL_ENABLED=was;
    }
  });
});

describe('Căn cứ của câu hỏi phối hợp và viện dẫn cụ thể', () => {
  it.each([
    ['Điều 99 TT18 buộc NCS báo cáo tiến độ mấy lần?', /điều khoản đã chỉ định/],
    ['Thông tư số 23/2024/TT-BGDĐT yêu cầu mấy điểm luận văn thạc sĩ?', /số hiệu/],
    ['TT18/2030 yêu cầu NCS báo cáo tiến độ mấy tháng một lần?', /số hiệu/],
    ['Điều 12 TT18 quy định thời gian đào tạo tiến sĩ bao lâu?', /điều khoản đã chỉ định/],
    ['Theo 88/2025/TT-BGDĐT, mấy điểm thì đạt luận văn thạc sĩ?', /số hiệu/],
  ])('từ chối viện dẫn không khớp %s', async (question:string, detail:RegExp) => {
    const result = await tutor()(question);
    expect(result.citations).toEqual([]);
    expect(result.reply).toMatch(detail);
    expect(await rag.searchRelevantChunksAsync(question)).toEqual([]);
  });
  it.each([
    ['Theo Điều 12 Thông tư số 18/2021/TT-BGDĐT, báo cáo tiến độ NCS nộp mấy tháng một lần?', 'tt18-3'],
    ['TT95 Điều 18, phản biện độc lập lần hai khi nào?', 'tt95-15'],
    ['Theo Điều 11 TT23, đề án ứng dụng thực hiện bao nhiêu tháng?', 'tt23-art-11'],
  ])('giữ đúng phạm vi %s',async (q,id) => {
    const answer = await tutor()(q);
    expect(answer.citations.map(c=>c.id)).toEqual([id]);
  });
  it('chỉ trích dẫn phần quy chế khi có thêm yêu cầu riêng', async () => {
    const previous = process.env.TUTOR_EXTERNAL_ENABLED;
    process.env.TUTOR_EXTERNAL_ENABLED = 'true';
    try {
      const answer = await tutor()('TT18 yêu cầu NCS báo cáo tiến độ bao lâu một lần? Xin số điện thoại của khoa.');
      expect(answer.citations.map(c=>c.id)).toEqual(['tt18-3']);
      expect(answer.reply).toMatch(/6 tháng[\s\S]*xác nhận riêng[\s\S]*danh bạ/);
    } finally {process.env.TUTOR_EXTERNAL_ENABLED = previous;}
  });
});

describe('Trạng thái báo cáo chỉ lấy từ hồ sơ đang đăng nhập', () => {
  it.each([
    [null, 'chưa có kết quả'],
    ['Dat', 'đánh giá đạt'],
    ['CanBoSung', 'cần bổ sung'],
  ])('phân biệt các trạng thái %s', async (status, phrase) => {
    const reply = await tutor(null,[{period:4,revision:2,status}])('Báo cáo kỳ 4 của em đã được duyệt chưa?');
    expect(reply.citations).toEqual([]);
    expect(reply.reply).toContain(phrase);
    expect(reply.reply).toContain('kỳ 4, lần nộp 2');
  });
  it('không dùng tài khoản hiện tại để trả lời thay người khác', async () => {
    const result = await tutor(null,[{period:4,revision:2,status:'Dat'}])('Báo cáo kỳ 4 của bạn cùng lớp của em đã duyệt chưa?');
    expect(result.reply).toMatch(/người học khác/);
    expect(result.reply).not.toMatch(/đánh giá đạt/);
  });
});
