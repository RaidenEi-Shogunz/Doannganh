import { BadRequestException } from '@nestjs/common';
import { addCalendarMonths } from '../common/academic-dates';
import { doctoralClock } from '../common/doctoral-plan';
import { QuyCheBaoVe, TrinhDo } from '../common/enums';
import type { DeTai } from './entities/de-tai.entity';

export function verifyPolicy(notice: string | undefined, policy: QuyCheBaoVe) {
  if (!notice) throw new BadRequestException('Cần ngày thông báo tuyển sinh để xác định quy chế.');
  if (notice >= '2027-01-01' && policy !== QuyCheBaoVe.ThongTu53)
    throw new BadRequestException('Khóa này áp dụng quy chế 2026 đã sửa đổi.');
}

export function minimumMonths(direction: DeTai['dinhHuong'], policy?: QuyCheBaoVe) {
  if (direction === 'NghienCuu') return 6;
  return policy === QuyCheBaoVe.ThongTu53 ? 1 : 3;
}

export function isApplied2021(topic: DeTai, policy?: QuyCheBaoVe) {
  return topic.hocVien.trinhDo === TrinhDo.ThacSi && topic.dinhHuong === 'UngDung'
    && policy === QuyCheBaoVe.ChuyenTiep2021;
}

export function appliedRetryDeadline(first: string) {
  const date = new Date(first + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + 45);
  return date.toISOString().slice(0, 10);
}

export function defenseTime(topic: DeTai, day: string) {
  const hv = topic.hocVien;
  if (hv.trinhDo === TrinhDo.TienSi) {
    if (!hv.ngayCongNhan || !hv.thangChuan || !hv.thangToiDa || !hv.canCuDaoTao || !topic.quyCheDaoTao)
      return { dat: false, chiTiet: 'Cần quyết định công nhận, quy chế và thời hạn chính thức.' };
    const plan = doctoralClock(hv, day, topic.hanNopLuanAn);
    const modern = topic.quyCheDaoTao === QuyCheBaoVe.ThongTu53;
    const first = addCalendarMonths(plan.start, modern ? Math.ceil(2 * hv.thangChuan / 3) : hv.thangChuan - 12);
    const filed = topic.ngayTrinhLuanAn;
    const dat = Boolean(filed && filed <= day && filed >= first && filed <= plan.maximum);
    return { dat, chiTiet: 'Hoàn tất thủ tục trình luận án trước phản biện độc lập từ ' + first +
      ' đến ' + plan.maximum + '. ' + (filed ? 'Đã trình ' + filed + (dat ? '.' : ' ngoài thời hạn hợp lệ.')
      : 'Phòng đào tạo chưa ghi nhận ngày trình.') +
      (plan.deadline < plan.maximum ? ' Hạn theo kế hoạch ' + plan.deadline + '.' : '') };
  }
  if (!topic.ngayGiaoDeTai || !topic.dinhHuong || !topic.thangLuanVan || !topic.canCuGiao?.trim()) {
    return {
      dat: false,
      chiTiet: 'Phòng đào tạo cần ghi nhận quyết định giao đề tài, định hướng và thời gian tối thiểu.',
    };
  }
  if (topic.dinhHuong === 'UngDung' && !topic.tinChiDeAn)
    return { dat: false, chiTiet: 'Cần đối chiếu số tín chỉ đề án với quyết định giao đề tài.' };
  const months = Math.max(minimumMonths(topic.dinhHuong, topic.quyCheDaoTao), topic.thangLuanVan);
  const first = addCalendarMonths(topic.ngayGiaoDeTai, months);
  return {
    dat: day >= first,
    chiTiet:
      (topic.dinhHuong === 'NghienCuu' ? 'Nghiên cứu' : 'Ứng dụng') +
      ' · Giao ngày ' +
      topic.ngayGiaoDeTai +
      ' · Tối thiểu ' +
      months +
      ' tháng. Sớm nhất ' +
      first +
      '. ' +
      topic.canCuGiao,
  };
}
