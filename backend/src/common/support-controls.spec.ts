import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { appliedRetryDeadline, defenseTime, verifyPolicy } from '../de-tai/defense-time';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { doctoralClock } from './doctoral-plan';
import { QuyCheBaoVe, TrinhDo, VaiTro } from './enums';
import { reportPeriods, submissionPeriod } from '../tien-do/report-periods';
import { assessRisk } from '../analytics/risk-rules';
import { nextSupportState, ReviewSupport } from '../analytics/support.service';
import { evaluateCourseRequirements } from '../mon-hoc/course-requirements';

const doctoral = {
  ngayNhapHoc: '2020-12-01',
  ngayCongNhan: '2020-12-01',
  thangChuan: 36,
  thangToiDa: 72,
  canCuDaoTao: 'QĐ',
  trinhDo: TrinhDo.TienSi,
};
describe('Mốc quyết định và kỳ đến hạn', () => {
  it.each([
    ['2022-11-30', false], ['2022-12-01', true],
    ['2026-11-30', true],
    ['2026-12-01', true],
    ['2026-12-02', false],
    ['2026-12-18', false],
  ] as const)('hạn tối đa có tính ngày cuối %s', (day, expected) => {
    const topic = { hocVien: doctoral, quyCheDaoTao:QuyCheBaoVe.ChuyenTiep2021, ngayTrinhLuanAn:day, hanNopLuanAn: '2026-11-01' } as DeTai;
    expect(defenseTime(topic, '2027-02-01').dat).toBe(expected);
  });
  const master = {
    hocVien: { trinhDo: TrinhDo.ThacSi },
    ngayGiaoDeTai: '2024-08-31',
    dinhHuong: 'NghienCuu',
    thangLuanVan: 6,
    canCuGiao: 'Quyết định giao đề tài',
  } as DeTai;
  it('dùng ngày giao và chốt ngày cuối tháng 2', () => {
    expect(defenseTime(master, '2025-02-27').dat).toBe(false);
    expect(defenseTime(master, '2025-02-28').dat).toBe(true);
    expect(defenseTime({ ...master, ngayGiaoDeTai: null }, '2025-05-01').dat).toBe(false);
    expect(defenseTime({ ...master, thangLuanVan: 1 }, '2024-10-01').dat).toBe(false);
    const applied = {...master, dinhHuong:'UngDung' as const, tinChiDeAn:6, thangLuanVan: 1};
    expect(defenseTime(applied, '2024-09-30').dat).toBe(false);
    expect(defenseTime(applied, '2024-11-29').dat).toBe(false);
    expect(defenseTime({...applied,thangLuanVan:3}, '2024-11-30').dat).toBe(true);
    expect(appliedRetryDeadline('2024-01-31')).toBe('2024-03-16');
  });
  it('đối chiếu đúng quy chế và ngày trình, kể cả hội đồng sau hạn', () => {
    expect(()=>verifyPolicy('2027-01-01',QuyCheBaoVe.ChuyenTiep2021)).toThrow();
    const t = {hocVien:{...doctoral,thangChuan:48,thangToiDa:120},quyCheDaoTao:QuyCheBaoVe.ThongTu53} as DeTai;
    expect(defenseTime(t,'2025-01-01').dat).toBe(false);
    expect(defenseTime({...t,ngayTrinhLuanAn:'2023-07-31'},'2025-01-01').dat).toBe(false);
    expect(defenseTime({...t,ngayTrinhLuanAn:'2023-08-01'},'2025-01-01').dat).toBe(true);
    expect(defenseTime({...t,ngayTrinhLuanAn:'2030-12-01'},'2031-01-01').dat).toBe(true);
  });
  it('tách kỳ nộp sớm, chuyển sang chờ duyệt khi đến hạn', () => {
    const first = { kyBaoCao: 1, phienBan: 1, danhGiaKq: 'Dat' };
    const rows = [first, { kyBaoCao: 2, phienBan: 1 }];
    expect(reportPeriods(rows, 6)).toMatchObject({ complete: true, pending: [], earlyPending: [2] });
    expect(reportPeriods(rows, 12)).toMatchObject({ complete: false, pending: [2], earlyPending: [] });
    expect(submissionPeriod([first], 7).kyBaoCao).toBe(2);
    expect(submissionPeriod([first], 18, undefined, 'Nộp bù').kyBaoCao).toBe(2);
  });
  it('chỉ yêu cầu lý do sau ngày đến hạn đã cộng số ngày bảo lưu', () => {
    const schedule = { start: '2025-01-31', today: '2025-08-02', leaveDays: 2 };
    expect(submissionPeriod([], 6, 1, undefined, schedule).kyBaoCao).toBe(1);
    expect(() => submissionPeriod([], 6, 1, undefined, { ...schedule, today: '2025-08-03' })).toThrow('lý do');
  });
  it('tín chỉ đã chốt và lần học lại được tính đúng một lần', async () => {
    const student = { maChuyenNganh: 1, maHv: 'hv' };
    const item = { maMh: 1, monHoc: { soTinChi: 8, maCn: 1 }, tinChiDangKy: 3, diem: 8 };
    const manager = {
      query: async () => [{ target: 4, required: [] }],
      getRepository: () => ({ find: async () => [item, { ...item, diem: 7 }] }),
    };
    expect(await evaluateCourseRequirements(student as any, manager as any)).toMatchObject({
      dat: false,
      chiTiet: '3/4 tín chỉ đạt',
    });
  });
});

describe('Điểm cảnh báo HV2', () => {
  it.each([
    [0, 5],
    [17, 5],
    [18, 15],
    [35, 15],
    [36, 25],
    [53, 25],
    [54, 35],
    [72, 35],
  ])('tháng %i chưa có chứng nhận', (elapsed, weight) => {
    const clock = { ...doctoralClock(doctoral, '2021-12-01'), elapsed };
    const reports = reportPeriods([], 0);
    const scores = [0, 1, 2, 100].map((n) => assessRisk(clock, reports, n, false, false));
    expect(new Set(scores.map((s) => s.diemRuiRo)).size).toBe(1);
    expect(scores[0].diemThanhPhan.congBo).toEqual(weight);
    expect(assessRisk(clock, reports, 1, true, false).diemThanhPhan.congBo).toBe(0);
  });
  it('hai kỳ đã đạt, kê khai không đổi mức và xác nhận không xóa cảnh báo sát hạn', () => {
    const clock = doctoralClock(doctoral, '2021-12-01');
    const periods = reportPeriods(
      [1, 2].map((kyBaoCao) => ({ kyBaoCao, phienBan: 1, danhGiaKq: 'Dat' })),
      12,
    );
    for (const n of [1, 2])
      expect(assessRisk(clock, periods, n, false, false).diemRuiRo).toBe(
        assessRisk(clock, periods, 0, false, false).diemRuiRo,
      );
    expect(assessRisk(doctoralClock(doctoral, '2026-11-25'), periods, 0, true, false).mucDoRuiRo).toBe(
      'NguyCoCao',
    );
    expect(assessRisk(clock, periods, 0, true, true).mucDoRuiRo).toBe('NguyCoTrungBinh');
  });
});

describe('Chuyển bước hỗ trợ học viên', () => {
  const student = { maNd: 's', vaiTro: VaiTro.HocVien },
    teacher = { maNd: 't', vaiTro: VaiTro.GiangVien };
  const row = {
    ma_hv: 's',
    ma_gv: 't',
    ma_dt: 'topic',
    id: 'plan',
    phien_ban: 2,
    trang_thai: 'ChoDuyet' as const,
  };
  const dto: ReviewSupport = { thaoTac: 'XacNhan', phienBan: 2, noiDung: 'Đã kiểm tra' };
  it('kiểm tra trình tự và phiên bản cả khi hai người mở cùng hồ sơ', () => {
    expect(nextSupportState(row, teacher, dto)).toBe('HoanTat');
    expect(nextSupportState(row, teacher, { ...dto, thaoTac: 'BoSung' })).toBe('CanBoSung');
    expect(nextSupportState({ ...row, trang_thai: 'CanBoSung' }, student, { ...dto, thaoTac: 'Nop' })).toBe(
      'ChoDuyet',
    );
    expect(() => nextSupportState(row, teacher, { ...dto, phienBan: 1 })).toThrow(ConflictException);
    expect(() => nextSupportState(row, teacher, { ...dto, maTd: 'x' })).toThrow(BadRequestException);
    expect(() => nextSupportState({ ...row, trang_thai: 'HoanTat' }, teacher, dto)).toThrow(ConflictException);
    expect(() => nextSupportState(row, student, { ...dto, thaoTac: 'Nop' })).toThrow(ConflictException);
  });
  it.each([student, { ...teacher, maNd: 'other' }, { maNd: 'a', vaiTro: VaiTro.Admin }])(
    'không cho $maNd xác nhận thay giảng viên',
    (actor) => {
      expect(() => nextSupportState(row, actor, dto)).toThrow(ForbiddenException);
    },
  );
});
