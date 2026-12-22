import { EntityManager } from 'typeorm';
import { dateInVietnam } from '../common/academic-dates';
import { TERM_CREDIT_LIMIT } from '../mon-hoc/registration-policy';
import type { HocVien } from '../users/entities/hoc-vien.entity';

interface Section {
  term: string;
  name: string;
  required: boolean;
  credits: number;
  used: number;
  seats: number;
  until: string;
}

// This is advice only. Registration revalidates eligibility and locks the last seat.
export function selectOptions(rows: Section[]) {
  const remaining = new Map<string, number>();
  const chosen: string[] = [];
  for (const r of rows) {
    const available = remaining.get(r.term) ?? TERM_CREDIT_LIMIT - r.used;
    if (r.seats <= 0 || r.credits > available || r.credits <= 0) continue;
    remaining.set(r.term, available - r.credits);
    chosen.push(
      '- ' +
        r.term.replace('_', ' ') +
        ' · ' +
        r.name +
        (r.required ? ' (bắt buộc)' : '') +
        ' · ' +
        r.credits +
        ' tín chỉ · còn ' +
        r.seats +
        ' chỗ · đăng ký đến ' +
        r.until,
    );
    if (chosen.length === 4) break;
  }
  return chosen;
}

export async function studyOptions(learner: HocVien, manager: EntityManager) {
  const rows: Section[] = await manager.query(
    `
    WITH enrolled AS (
      SELECT d.*,replace(replace(d.hoc_ky_nam_hoc,' (','_'),')','') AS term
      FROM dangky_monhoc d WHERE d.trang_thai<>'Huy'
    ), seats AS (
      SELECT ma_mh, term, count(*)::int AS taken FROM enrolled GROUP BY ma_mh,term
    ), current_credits AS (
      SELECT term,sum(tin_chi_dang_ky)::int AS used FROM enrolled WHERE ma_hv=$1 GROUP BY term
    )
    SELECT l.hoc_ky AS term,m.ten_mh AS name,m.so_tin_chi AS credits,l.den_ngay::text AS until,
      l.si_so-coalesce(s.taken,0) AS seats,coalesce(c.used,0) AS used,
      EXISTS (SELECT 1 FROM chuong_trinh_khoa k CROSS JOIN LATERAL jsonb_array_elements(k.mon_bat_buoc) subject
        WHERE k.ma_cn=$2 AND k.khoa=lower(btrim($3)) AND (subject->>'maMh')::int=m.ma_mh) AS required
    FROM lop_hoc_phan l JOIN mon_hoc m ON m.ma_mh=l.ma_mh
    LEFT JOIN seats s ON s.ma_mh=m.ma_mh AND s.term=l.hoc_ky
    LEFT JOIN current_credits c ON c.term=l.hoc_ky
    WHERE (m.ma_cn IS NULL OR m.ma_cn=$2) AND $4::date BETWEEN l.tu_ngay AND l.den_ngay
    AND NOT EXISTS (SELECT 1 FROM enrolled d WHERE d.ma_hv=$1 AND d.ma_mh=m.ma_mh
      AND (d.term=l.hoc_ky OR (d.trang_thai='DaDangKy' AND d.diem IS NULL) OR d.diem>=d.nguong_dat))
    ORDER BY required DESC, l.den_ngay, m.ten_mh, l.hoc_ky`,
    [learner.maHv, learner.maChuyenNganh, learner.khoaHoc ?? '', dateInVietnam()],
  );
  return selectOptions(rows);
}
