import { BadRequestException } from '@nestjs/common';
import { addCalendarMonths } from '../common/academic-dates';
import type { CreateHoiDongDto } from './dto';

export function checkCouncilDates(dto: CreateHoiDongDto, meeting: string, today: string) {
  const { ngayThanhLap, ngayCongBo, ngayPhanBien } = dto;
  if (!ngayThanhLap || !ngayCongBo || !ngayPhanBien ||
      ngayPhanBien > ngayThanhLap || ngayThanhLap > ngayCongBo || ngayCongBo > today) {
    throw new BadRequestException('Kiểm tra thứ tự ngày có kết quả phản biện hoặc miễn, thành lập và công bố. Chỉ dùng mốc đã ghi nhận.');
  }
  if (meeting > addCalendarMonths(ngayThanhLap, 3) || meeting > addCalendarMonths(ngayPhanBien, 3)) {
    throw new BadRequestException('Phiên đánh giá vượt 3 tháng kể từ quyết định thành lập hoặc kết quả phản biện.');
  }
  if (Date.parse(meeting) - Date.parse(ngayCongBo) < 15 * 86400000) {
    throw new BadRequestException('Cần công bố thông tin ít nhất 15 ngày trước ngày đánh giá.');
  }
  if (dto.trucTuyen && !dto.canCuTrucTuyen?.trim()) {
    throw new BadRequestException('Ghi rõ căn cứ cho phép đánh giá trực tuyến và biện pháp bảo đảm điều kiện tổ chức.');
  }
}

export const doctoralQuorum = (total: number, online: boolean) => online ? total : Math.ceil(total * 0.8);
