import { BadRequestException } from '@nestjs/common';
import { addCalendarMonths } from './academic-dates';
import { activeStudyMonths } from '../don-hoc-vu/leave-duration';
import type { HocVien } from '../users/entities/hoc-vien.entity';

type Plan = Pick<HocVien, 'ngayCongNhan'|'ngayNhapHoc'|'ngayThongBaoTuyenSinh'|'thangChuan'|'thangToiDa'|'canCuDaoTao'>;

export function validateDoctoralPlan(plan: Plan, today: string, useNewPolicy = false) {
  const { ngayCongNhan, thangChuan, thangToiDa } = plan;
  const canCuDaoTao = plan.canCuDaoTao?.trim();
  const modern = useNewPolicy || (plan.ngayThongBaoTuyenSinh ?? '') >= '2027-01-01';
  if (ngayCongNhan && (ngayCongNhan > today || ngayCongNhan < (plan.ngayThongBaoTuyenSinh ?? ''))) {
    throw new BadRequestException('Kiểm tra ngày hiệu lực quyết định công nhận nghiên cứu sinh.');
  }
  if (modern || thangChuan != null || thangToiDa != null || ngayCongNhan || canCuDaoTao) {
    if (!ngayCongNhan || !canCuDaoTao || !thangChuan || !thangToiDa) {
      throw new BadRequestException('Cần ngày công nhận, thời gian chuẩn, hạn tối đa và căn cứ áp dụng.');
    }
    if (thangChuan < 36 || thangChuan > 48 || thangToiDa < thangChuan || thangToiDa > 2.5 * thangChuan) {
      throw new BadRequestException('Thời gian chuẩn từ 36 đến 48 tháng. Hạn tối đa từ thời gian chuẩn tới 2,5 lần thời gian chuẩn.');
    }
    if (!modern && thangToiDa > 72) {
      throw new BadRequestException('Khóa cũ đang dùng trần 72 tháng. Trường hợp chuyển tiếp phải được phòng đào tạo thẩm định riêng.');
    }
  }
  return { ngayCongNhan, thangChuan, thangToiDa, canCuDaoTao };
}

// Calendar deadlines and periods of active study serve different decisions.
export function doctoralClock(hv: Plan, today: string, planned?: string) {
  const start = hv.ngayCongNhan || hv.ngayNhapHoc;
  if (!start) throw new BadRequestException('Cần cập nhật ngày bắt đầu đào tạo.');
  const limit = hv.thangToiDa ?? 72;
  const maximum = addCalendarMonths(start, limit);
  const deadline = planned && planned < maximum ? planned : maximum;
  const elapsed = activeStudyMonths(start, today, 0);
  const monthsLeft = activeStudyMonths(today, maximum, 0);
  const daysLeft = Math.ceil((Date.parse(deadline) - Date.parse(today)) / 86400000);
  const urgent = elapsed >= limit * 0.75 || daysLeft <= 90;
  const watch = elapsed >= limit * 0.5 || daysLeft <= 180;
  const level = urgent ? 'BaoDongDo' as const : watch ? 'CanDayNhanh' as const : 'AnToan' as const;
  return { start, maximum, deadline, daysLeft, limit, monthsLeft, elapsed, level,
    provisional: !hv.ngayCongNhan || !hv.canCuDaoTao || !hv.thangToiDa };
}
