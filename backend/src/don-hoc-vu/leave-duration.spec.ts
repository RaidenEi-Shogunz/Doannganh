import { LoaiDonHocVu, TrangThaiHocVien } from '../common/enums';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { activeStudyMonths, leaveDuration } from './leave-duration';

const leave = (date: string, months: number) => ({ loaiDon: LoaiDonHocVu.BaoLuu, ngayDuyet: date, soThang: months });
const resume = (date: string) => ({ loaiDon: LoaiDonHocVu.QuayLaiHoc, ngayDuyet: date, soThang: 0 });
const student = (values: Partial<HocVien>) => Object.assign(new HocVien(), {
  ngayNhapHoc: '2024-01-31', trangThai: TrangThaiHocVien.DangHoc,
}, values);

describe('Thời gian nghỉ thực tế', () => {
  it('cộng các đợt đã nghỉ, gồm ngày nhuận và không tính hai lần đợt cuối trong hồ sơ', () => {
    const hv = student({ tongSoThangBaoLuu: 3, ngayBatDauBaoLuu: '2024-04-10', ngayKetThucBaoLuu: '2024-04-12' });
    const decisions = [leave('2024-02-28', 2), resume('2024-03-01'), leave('2024-04-10', 1), resume('2024-04-12')];
    expect(leaveDuration(hv, decisions, '2024-05-04')).toEqual({ soNgayBaoLuuThucTe: 4, thieuLichSuBaoLuu: false });
    expect(activeStudyMonths(hv.ngayNhapHoc, '2024-05-04', 4)).toBe(3);
    expect(activeStudyMonths(hv.ngayNhapHoc, '2024-05-03', 4)).toBe(2);
  });

  it('đợt nghỉ đang mở chỉ tính đến hôm nay', () => {
    const hv = student({ trangThai: TrangThaiHocVien.BaoLuu, tongSoThangBaoLuu: 2,
      ngayBatDauBaoLuu: '2024-02-28', ngayKetThucBaoLuu: '2024-04-28' });
    expect(leaveDuration(hv, [leave('2024-02-28', 2)], '2024-02-29').soNgayBaoLuuThucTe).toBe(1);
  });

  it('hồ sơ cũ chỉ có hạn mức đã duyệt phải được đối chiếu', () => {
    expect(leaveDuration(student({ tongSoThangBaoLuu: 4 }), [], '2024-08-30'))
      .toEqual({ soNgayBaoLuuThucTe: 0, thieuLichSuBaoLuu: true });
  });

  it('đánh dấu hồ sơ đang bảo lưu mà thiếu ngày bắt đầu', () => {
    const hv = student({ trangThai: TrangThaiHocVien.BaoLuu });
    expect(leaveDuration(hv, [], '2024-08-30')).toEqual({ soNgayBaoLuuThucTe: 0, thieuLichSuBaoLuu: true });
  });
});
