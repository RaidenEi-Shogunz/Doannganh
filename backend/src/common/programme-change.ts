import { BadRequestException, ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { ChuyenNganh } from '../users/entities/chuyen-nganh.entity';

export async function validateProgrammeChange(manager: EntityManager, maHv: string, patch: Partial<HocVien>) {
  const hv = await manager.findOneOrFail(HocVien, { where: { maHv }, lock: { mode: 'pessimistic_write' } });
  const changed = (['trinhDo', 'maChuyenNganh', 'khoaHoc', 'ngayNhapHoc'] as const)
    .some(key => patch[key] !== undefined && patch[key] !== hv[key]);
  if (!changed) return;
  const [record] = await manager.query(`
    SELECT EXISTS(SELECT 1 FROM de_tai WHERE ma_hv=$1)
      OR EXISTS(SELECT 1 FROM dangky_monhoc WHERE ma_hv=$1)
      OR EXISTS(SELECT 1 FROM don_hoc_vu WHERE ma_hv=$1) AS used`, [maHv]);
  if (record.used || hv.soQuyetDinhTotNghiep) {
    throw new ConflictException('Hồ sơ đã có dữ liệu học vụ. Không thể đổi bậc, ngành, khóa hoặc ngày nhập học bằng sửa thông tin cá nhân.');
  }
  const major = patch.maChuyenNganh === undefined ? hv.maChuyenNganh : patch.maChuyenNganh;
  if (major && !await manager.existsBy(ChuyenNganh, { maCn: major, trinhDoDaoTao: patch.trinhDo ?? hv.trinhDo })) {
    throw new BadRequestException('Chuyên ngành không thuộc trình độ đã chọn.');
  }
}
