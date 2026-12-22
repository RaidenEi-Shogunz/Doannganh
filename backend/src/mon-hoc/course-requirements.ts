import { EntityManager } from 'typeorm';
import { TrangThaiDangKy } from '../common/enums';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { DangKyMonHoc } from './entities/dangky-monhoc.entity';
import { courseGrade } from './course-grade';

export async function getCohortCurriculum(learner: Pick<HocVien, 'maChuyenNganh' | 'khoaHoc'>, manager: EntityManager) {
  const [curriculum] = await manager.query<{ target: number | null; required: { maMh: number; tenMh: string }[] }[]>(
    `SELECT tin_chi AS target, mon_bat_buoc AS required FROM chuong_trinh_khoa
     WHERE ma_cn = $1 AND khoa = lower(btrim(coalesce($2::text, '')))`, [learner.maChuyenNganh, learner.khoaHoc],
  );
  return curriculum;
}

export async function evaluateCourseRequirements(learner: HocVien, manager: EntityManager) {
  const major = learner.maChuyenNganh;
  const curriculum = await getCohortCurriculum(learner, manager);
  const target = curriculum?.target;
  const required = curriculum?.required ?? [];
  const registrations = await manager.getRepository(DangKyMonHoc).find({
    where: { maHv: learner.maHv, trangThai: TrangThaiDangKy.DaHoanThanh },
    relations: { monHoc: true },
  });
  const earned = new Map(registrations
    .filter(({ diem, monHoc, nguongDat }) => diem != null && courseGrade(Number(diem), nguongDat).dat && monHoc &&
      (monHoc.maCn == null || monHoc.maCn === major))
    .sort((a,b) => Number(a.diem) - Number(b.diem) || (a.hocKyNamHoc ?? '').localeCompare(b.hocKyNamHoc ?? ''))
    .map(({ maMh, monHoc, tinChiDangKy }) => [maMh, tinChiDangKy ?? monHoc.soTinChi]));
  const credits = [...earned.values()].reduce((sum, value) => sum + value, 0);
  const missing = required.filter(({ maMh }) => !earned.has(maMh)).map(({ tenMh }) => tenMh).sort();
  const detail = target == null ? 'Phòng đào tạo cần cấu hình số tín chỉ học phần của chương trình.'
    : `${credits}/${target} tín chỉ đạt`;
  return {
    dat: target != null && credits >= target && missing.length === 0,
    chiTiet: detail + (missing.length ? '. Còn thiếu ' + missing.join(', ') : ''),
  };
}
