import type { doctoralClock } from '../common/doctoral-plan';
import type { reportPeriods } from '../tien-do/report-periods';

export function assessRisk(
  clock: ReturnType<typeof doctoralClock>,
  reports: ReturnType<typeof reportPeriods>,
  papers: number,
  approved: boolean,
  missingLeave: boolean,
) {
  // Stage weights are transparent triage rules, not probabilities.
  const stage = clock.elapsed / clock.limit;
  const publicationWeight = stage >= 0.75 ? 35 : stage >= 0.5 ? 25 : stage >= 0.25 ? 15 : 5;
  const diemThanhPhan = {
    thoiGian: Math.min(40, Math.round((40 * clock.elapsed) / clock.limit)),
    congBo: approved ? 0 : publicationWeight,
    tienDo: reports.due ? Math.round((25 * (reports.due - reports.passed.length)) / reports.due) : 0,
  };
  const diemRuiRo = Object.values(diemThanhPhan).reduce((sum, value) => sum + value, 0);
  const red = clock.level === 'BaoDongDo' || diemRuiRo >= 65;
  const watch = clock.level === 'CanDayNhanh' || diemRuiRo >= 40 || !reports.complete || missingLeave;
  const mucDoRuiRo = red ? ('NguyCoCao' as const) : watch ? ('NguyCoTrungBinh' as const) : ('AnToan' as const);
  const actions: string[] = [];
  if (clock.level !== 'AnToan') actions.push('Đối chiếu hạn ' + clock.deadline + ' với phòng đào tạo.');
  if (reports.missing.length) actions.push('Nghiên cứu sinh cần nộp kỳ ' + reports.missing.join(', ') + '.');
  if (reports.revise.length) actions.push('Nghiên cứu sinh cần sửa kỳ ' + reports.revise.join(', ') + '.');
  if (reports.pending.length) actions.push('Người hướng dẫn cần duyệt kỳ ' + reports.pending.join(', ') + '.');
  if (reports.unassigned) actions.push('Phòng đào tạo cần xác nhận kỳ cho báo cáo cũ.');
  if (!approved)
    actions.push(
      papers ? 'Đối chiếu minh chứng công bố đã kê khai.' : 'Trao đổi kế hoạch công bố với người hướng dẫn.',
    );
  if (clock.provisional) actions.push('Xác minh ngày công nhận và hạn đang tạm tính.');
  if (missingLeave) actions.push('Bổ sung lịch sử bảo lưu.');
  return {
    phienBanQuyTac: 'HV2',
    soKyNopSomChoDuyet: reports.earlyPending.length,
    lyDoUuTien:
      clock.level === 'BaoDongDo'
        ? 'Đã dùng từ 75% thời hạn hoặc còn tối đa 90 ngày'
        : diemRuiRo >= 65
          ? 'Từ 65 điểm'
          : clock.level === 'CanDayNhanh'
            ? 'Đã dùng từ 50% thời hạn hoặc còn tối đa 180 ngày'
            : !reports.complete
              ? 'Chưa hoàn tất kỳ đến hạn'
              : missingLeave
                ? 'Thiếu lịch sử bảo lưu'
                : diemRuiRo >= 40
                  ? 'Từ 40 điểm'
                  : 'Chưa chạm ngưỡng cảnh báo',
    diemThanhPhan,
    diemRuiRo,
    mucDoRuiRo,
    khuyenNghiHocVu: (red ? 'CẢNH BÁO ĐỎ. ' : '') + (actions.join(' ') || 'Duy trì kế hoạch nghiên cứu.'),
    soKyDat: reports.passed.length,
    soKyDenHan: reports.due,
    soKyChoDuyet: reports.pending.length,
    soKyChuaNop: reports.missing.length,
    soKyCanSua: reports.revise.length,
    canhBaoThoiGian: clock.level !== 'AnToan',
    congBoDaDuyet: approved,
    chiTietTienDo: reports.detail,
  };
}
