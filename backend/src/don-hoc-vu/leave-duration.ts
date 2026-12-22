import { In, Repository } from 'typeorm';
import { addCalendarMonths } from '../common/academic-dates';
import { LoaiDonHocVu, TrangThaiDonHocVu, TrangThaiHocVien } from '../common/enums';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { DonHocVu } from './entities/don-hoc-vu.entity';

type Decision = Pick<DonHocVu, 'loaiDon' | 'ngayDuyet' | 'soThang'>;
const dayMs = 86_400_000;

export async function loadLeaveHistory(repo: Repository<DonHocVu>, learners: string[]) {
  const byLearner = new Map<string, Decision[]>();
  if (!learners.length) return byLearner;
  const decisions = await repo.find({
    select: { maHv: true, loaiDon: true, ngayDuyet: true, soThang: true },
    where: { maHv: In(learners), trangThai: TrangThaiDonHocVu.DaDuyet,
      loaiDon: In([LoaiDonHocVu.BaoLuu, LoaiDonHocVu.QuayLaiHoc]) },
    order: { ngayDuyet: 'ASC', ngayCapNhat: 'ASC', ngayTao: 'ASC', maDon: 'ASC' },
  });
  for (const decision of decisions) {
    const list = byLearner.get(decision.maHv) ?? [];
    list.push(decision);
    byLearner.set(decision.maHv, list);
  }
  return byLearner;
}

export function leaveDuration(learner: HocVien, decisions: Decision[] = [], today: string, countThrough = today) {
  const periods: [string, string][] = [];
  let start: string | undefined;
  let approvedMonths = 0;
  let incomplete = false;
  for (const decision of decisions) {
    const date = decision.ngayDuyet;
    if (!date || date > today) {
      incomplete = true;
      continue;
    }
    if (decision.loaiDon === LoaiDonHocVu.BaoLuu) {
      if (start) incomplete = true;
      start = date;
      approvedMonths += decision.soThang;
    } else if (start) {
      periods.push([start, date]);
      start = undefined;
    } else {
      incomplete = true;
    }
  }
  // Older records can have the latest period on the profile without both decisions.
  const profileStart = learner.ngayBatDauBaoLuu;
  const profileEnd = learner.trangThai === TrangThaiHocVien.BaoLuu ? today : learner.ngayKetThucBaoLuu;
  if (profileStart && profileEnd && profileStart <= profileEnd) periods.push([profileStart, profileEnd]);
  else if (profileStart || learner.ngayKetThucBaoLuu) incomplete = true;
  if (learner.trangThai === TrangThaiHocVien.BaoLuu && !profileStart && !start) incomplete = true;
  if (start && learner.trangThai === TrangThaiHocVien.BaoLuu) periods.push([start, today]);
  else if (start && !(profileStart === start && profileEnd)) incomplete = true;

  // Count the union of dated periods. The day of return is a day of study.
  let countedThrough = learner.ngayCongNhan || learner.ngayNhapHoc || '';
  let days = 0;
  for (const [from, until] of periods.sort(([a], [b]) => a.localeCompare(b))) {
    const first = from > countedThrough ? from : countedThrough;
    const end = until < countThrough ? until : countThrough;
    if (end > first) {
      days += (Date.parse(end) - Date.parse(first)) / dayMs;
      countedThrough = end;
    }
  }
  return {
    soNgayBaoLuuThucTe: days,
    thieuLichSuBaoLuu: incomplete || approvedMonths !== (learner.tongSoThangBaoLuu || 0),
  };
}

export function activeStudyMonths(enrolled: string, today: string, leaveDays: number) {
  const effectiveEnd = new Date(Date.parse(today) - leaveDays * dayMs).toISOString().slice(0, 10);
  if (effectiveEnd <= enrolled) return 0;
  const months = (Number(effectiveEnd.slice(0, 4)) - Number(enrolled.slice(0, 4))) * 12
    + Number(effectiveEnd.slice(5, 7)) - Number(enrolled.slice(5, 7));
  return months - Number(addCalendarMonths(enrolled, months) > effectiveEnd);
}
