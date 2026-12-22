import { QuyCheBaoVe, TrinhDo } from '../common/enums';
import { RagService } from './rag.service';
import { resolveTutorQuestion } from './tutor-context';

describe('Phạm vi tra cứu quy chế của một lượt hội thoại', () => {
  const question = 'Hội đồng của em cần bao nhiêu thành viên?';
  const master = { trinhDo: TrinhDo.ThacSi, ngayThongBaoTuyenSinh: '2026-12-31' };
  const doctoral = { trinhDo: TrinhDo.TienSi, ngayThongBaoTuyenSinh: '2027-01-01' };
  const rag = new RagService();

  it('hỏi lựa chọn của cơ sở đối với khóa trước mốc chuyển tiếp', () => {
    expect(resolveTutorQuestion(question, [], master).clarification).toContain('cơ sở');
    expect(resolveTutorQuestion(question, [], { ...master, quyChe: QuyCheBaoVe.ThongTu53 }).scope.documents[0]).toMatch(/^53\//);
  });

  it('dùng ngày thông báo ngay tại mốc và không dùng ngày nhập học để suy ra khóa', () => {
    expect(resolveTutorQuestion(question, [], doctoral).scope.documents[0]).toMatch(/^53\//);
    const context = resolveTutorQuestion('Em nhập học năm 2027. ' + question, [], { trinhDo: TrinhDo.TienSi });
    expect(context.clarification).toContain('ngày thông báo');
  });

  it('nhận câu trả lời về bậc và quy chế qua hai lượt làm rõ', () => {
    expect(resolveTutorQuestion(question, []).clarification).toContain('bậc');
    const context = resolveTutorQuestion('2021', [question, 'Em học thạc sĩ']);
    expect(context.clarification).toBeUndefined();
    expect(rag.searchRelevantChunks(context.query, 3, context.scope).map((source) => source.dieuKhoan)).toEqual(['Điều 9 và Điều 12']);
  });

  it('chỉ dùng hồ sơ cùng bậc và làm rõ bậc khi tra hội đồng theo TT 53', () => {
    const general = 'Hội đồng theo TT 53 cần bao nhiêu thành viên?';
    expect(resolveTutorQuestion(general, [], master).scope.degree).toBe(TrinhDo.ThacSi);
    expect(resolveTutorQuestion(general, []).clarification).toContain('bậc');
    const other = resolveTutorQuestion('Hội đồng thạc sĩ cần bao nhiêu thành viên?', [], doctoral);
    expect(other.clarification).toContain('ngày thông báo');
  });

  it('tách phản biện lần hai khỏi lần đánh giá lại trước hội đồng', () => {
    const followup = 'Thế còn lần hai thì sao?';
    const council = resolveTutorQuestion(followup, [question], doctoral);
    const review = resolveTutorQuestion(followup, ['Phản biện độc lập của em cần mấy người?'], doctoral);
    expect(rag.searchRelevantChunks(council.query, 3, council.scope)[0].dieuKhoan).toBe('Điều 23 và Điều 25');
    const sources = rag.searchRelevantChunks(review.query, 3, review.scope);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every((source) => source.chuDeTraCuu === 'phanBien')).toBe(true);
  });

  it('giữ phạm vi văn bản người dùng chỉ định khi đổi chủ đề hoặc so sánh', () => {
    const context = resolveTutorQuestion('Theo TT 23, điều kiện bảo lưu là gì?', [question], doctoral);
    expect(context.previousTurns).toBe(0);
    expect(rag.searchRelevantChunks(context.query, 3, context.scope)[0].dieuKhoan).toBe('Điều 13');
    const both = resolveTutorQuestion('So sánh hội đồng theo TT 18 và TT 23.', [], master);
    expect(rag.searchRelevantChunks(both.query, 3, both.scope).map((source) => source.soHieu).sort())
      .toEqual(['18/2021/TT-BGDĐT', '23/2021/TT-BGDĐT']);
  });
});
