import { validateDoctoralPlan, doctoralClock } from './doctoral-plan';
import { doctoralLimit } from './advisors';
import { checkCouncilDates, doctoralQuorum } from '../hoi-dong/session-policy';
import { CreateHoiDongDto } from '../hoi-dong/dto';
import { reportPeriods, submissionPeriod } from '../tien-do/report-periods';
import { assessRisk } from '../analytics/risk-rules';
import { courseGrade } from '../mon-hoc/course-grade';

const plan = { ngayNhapHoc: '2027-02-01', ngayCongNhan: '2027-03-31', ngayThongBaoTuyenSinh: '2027-01-01',
  thangChuan: 36, thangToiDa: 90, canCuDaoTao: 'Quyết định mẫu' };
const date = '2027-04-01';
const council = { ngayPhanBien: '2027-02-01', ngayThanhLap: '2027-02-20', ngayCongBo: '2027-03-17' } as CreateHoiDongDto;
const clock = doctoralClock({ ngayNhapHoc: '2021-12-01', ngayThongBaoTuyenSinh: '2021-10-01' }, '2026-12-01');
const passed = { kyBaoCao: 1, phienBan: 1, danhGiaKq: 'Dat' };
describe('Mốc đào tạo và công tác học vụ', () => {
  it('giới hạn theo thời gian chuẩn và ngày công nhận', () => {
    expect(validateDoctoralPlan(plan, date).thangToiDa).toBe(90);
    expect(doctoralClock(plan, date).maximum).toBe('2034-09-30');
    expect(() => validateDoctoralPlan({ ...plan, thangToiDa: 91 }, date)).toThrow('2,5');
    expect(() => validateDoctoralPlan({ ...plan, canCuDaoTao: '  ' }, date)).toThrow('căn cứ');
  });
  it('hạn nội bộ gần hơn làm tăng ưu tiên', () => {
    expect(doctoralClock(plan, date, '2027-06-15')).toMatchObject({ level: 'BaoDongDo', provisional: false });
  });
  it('điểm đã công bố giữ quy tắc trước khi chuyển dữ liệu', () => {
    expect(courseGrade(5, 5).dat).toBe(true);
    expect(courseGrade(5.49).dat).toBe(false);
    expect(courseGrade(5.5).dat).toBe(true);
  });
  it.each([['GS','TS',7],['PGS','TS',5],['','Tiến sĩ khoa học',5],['','TSKH',5],['','TS',3]])(
    'phân loại %s %s', (ham,vi,n) => expect(doctoralLimit(String(ham), String(vi))).toBe(n));
  it('mười dòng chưa chia kỳ không được tính là mười kỳ đạt', () => {
    const legacy = Array.from({ length: 10 }, () => ({ ...passed, kyBaoCao: null }));
    expect(reportPeriods(legacy, 60)).toMatchObject({ complete: false, unassigned: 10, passed: [] });
    expect(reportPeriods(Array(10).fill(passed), 60).passed).toEqual([1]);
  });
  it('chỉ nộp lại sau yêu cầu bổ sung và phải ghi lý do nộp bù', () => {
    const revise = { ...passed, danhGiaKq: 'CanBoSung' };
    expect(() => submissionPeriod([passed], 6, 1)).toThrow('đã đạt');
    expect(() => submissionPeriod([revise], 8, 1)).toThrow('lý do');
    expect(() => submissionPeriod([], 8, 3)).toThrow('chưa mở');
    const next = submissionPeriod([revise], 8, 1, 'Xác nhận nộp bù');
    expect(next.phienBan).toBe(2);
    expect(reportPeriods([next,revise], 8).pending).toEqual([1]);
    expect(reportPeriods([{...next,danhGiaKq:'Dat'}, revise], 8).complete).toBe(true);
  });
  it('60 tháng, 2 Scopus và 10 kỳ chờ duyệt vẫn báo đỏ', () => {
    const periods = Array.from({ length: 10 }, (_,i) => ({ kyBaoCao: i+1, phienBan: 1 }));
    expect(assessRisk(clock, reportPeriods(periods, 60), 2, false, false)).toMatchObject({
      mucDoRuiRo:'NguyCoCao', diemRuiRo:93, soKyDat:0, soKyChoDuyet:10,
      diemThanhPhan:{ thoiGian:33, congBo:35, tienDo:25 },
    });
    const complete = periods.map(p => ({ ...p, danhGiaKq:'Dat' }));
    expect(assessRisk(clock, reportPeriods(complete, 60), 2, true, false)).toMatchObject({
      mucDoRuiRo:'NguyCoCao', diemRuiRo:33 });
  });
  it('quorum và mốc thời gian quy chế 2026', () => {
    expect(doctoralQuorum(7, true)).toEqual(7);
    expect(doctoralQuorum(7, false)).toEqual(6);
    expect(() => checkCouncilDates(council, date, '2027-03-17')).not.toThrow();
    expect(() => checkCouncilDates(council, '2027-03-31', '2027-03-17')).toThrow('15 ngày');
    expect(() => checkCouncilDates(council, '2027-05-02', date)).toThrow('3 tháng');
    expect(() => checkCouncilDates({...council, trucTuyen:true}, date, date)).toThrow('căn cứ');
  });
});
