import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { dateInVietnam } from '../common/academic-dates';
import { comparison } from './paired-evaluation';
import { AnalyticsService } from './analytics.service';

@Injectable()
export class OutcomeValidationService {
  constructor(
    private db: DataSource,
    private analytics: AnalyticsService,
  ) {}

  // Keep the first observation only. Include learners without warnings in the denominator.
  freeze(actor: string) {
    return this.db.transaction('REPEATABLE READ', async (manager) => {
      const day = dateInVietnam();
      const all = await this.analytics.getPredictiveRiskAnalysis(undefined, manager);
      const observations = all
        .filter((r) => !r.tamTinh && !r.thieuLichSuBaoLuu && r.hanKyTiep > day && r.hanKyTiep <= r.hanToiDa)
        .map((r) => ({
          id: r.maDt,
          ky: r.soKyDenHan + 1,
          han: r.hanKyTiep,
          alert: r.mucDoRuiRo !== 'AnToan',
          baseline: r.canhBaoThoiGian,
          score: r.diemRuiRo,
          rule: r.phienBanQuyTac,
        }));
      const stored = await manager.query(
        `INSERT INTO doi_chieu_canh_bao
        (ma_dt,ky,quy_tac,ngay_chot,han_bao_cao,ngay_bat_dau,canh_bao,diem,nguoi_chot,canh_bao_thoi_gian,khoa_khi_chot)
        SELECT x.id,x.ky,x.rule,$2,x.han,h.ngay_cong_nhan,x.alert,x.score,$3,x.baseline,NULLIF(upper(btrim(h.khoa_hoc)),'')
        FROM jsonb_to_recordset($1::jsonb) AS x(id uuid,ky int,han date,alert boolean,score int,rule text,baseline boolean)
        JOIN de_tai d ON d.ma_dt=x.id JOIN hoc_vien h ON h.ma_hv=d.ma_hv
        WHERE d.trang_thai IN ('DaDuyet','DangThucHien','KhongDat') AND h.ngay_cong_nhan<=$2
        AND NOT EXISTS (SELECT 1 FROM tien_do t WHERE t.ma_dt=d.ma_dt AND (t.ky_bao_cao=x.ky OR t.ky_bao_cao IS NULL))
        ON CONFLICT DO NOTHING RETURNING ma_dt`,
        [JSON.stringify(observations), day, actor],
      );
      return { saved: stored.length, considered: all.length };
    });
  }

  async evaluate(window = 'all', cohort = '') {
    if (typeof cohort!=='string' || cohort.length>100 || typeof window!=='string')
      throw new BadRequestException('Khoảng đối chiếu hoặc khóa học không hợp lệ.');
    const ranges: Record<string, [number, number]> = { all:[1,2147483647], near:[1,30], mid:[31,90], far:[91,2147483647] };
    if (!Object.prototype.hasOwnProperty.call(ranges,window)) throw new BadRequestException('Khoảng đối chiếu không hợp lệ.');
    const [min,max] = ranges[window];
    // Exclude changed study calendars and periods that ended before the due date.
    const [summary] = await this.db.query(
      `WITH samples AS (
      SELECT s.canh_bao, s.canh_bao_thoi_gian AS baseline, CASE
        WHEN h.ngay_cong_nhan IS DISTINCT FROM s.ngay_bat_dau
          OR (d.ngay_xac_nhan_bao_ve AT TIME ZONE 'Asia/Ho_Chi_Minh')::date<=s.han_bao_cao
          OR d.ngay_trinh_luan_an<=s.han_bao_cao
          OR h.trang_thai='ThoiHoc' OR d.trang_thai='TuChoi'
          OR EXISTS(SELECT 1 FROM don_hoc_vu l WHERE l.ma_hv=h.ma_hv AND l.trang_thai='DaDuyet'
            AND l.loai_don IN ('BaoLuu','QuayLaiHoc') AND l.ngay_duyet>s.ngay_chot AND l.ngay_duyet<=s.han_bao_cao)
          THEN 'excluded'
        WHEN s.han_bao_cao>=$1::date THEN 'waiting'
        WHEN EXISTS(SELECT 1 FROM tien_do t WHERE t.ma_dt=s.ma_dt AND t.ky_bao_cao=s.ky
          AND t.ngay_bao_cao<=s.han_bao_cao) THEN 'timely'
        ELSE 'late' END AS result
      FROM doi_chieu_canh_bao s JOIN de_tai d ON d.ma_dt=s.ma_dt JOIN hoc_vien h ON h.ma_hv=d.ma_hv
      WHERE s.quy_tac='HV2' AND ($4::text='' OR s.khoa_khi_chot=$4::text)
        AND s.han_bao_cao-s.ngay_chot BETWEEN $2::int AND $3::int
    ) SELECT count(*) FILTER(WHERE result='waiting')::int AS waiting,
      count(*) FILTER(WHERE result='excluded')::int AS excluded,
      count(*) FILTER(WHERE result='late' AND canh_bao)::int AS tp,
      count(*) FILTER(WHERE result='late' AND NOT canh_bao)::int AS fn,
      count(*) FILTER(WHERE result='timely' AND canh_bao)::int AS fp,
      count(*) FILTER(WHERE result='timely' AND NOT canh_bao)::int AS tn,
      count(*) FILTER(WHERE result IN ('late','timely') AND baseline IS NOT NULL)::int AS paired,
      count(*) FILTER(WHERE result='late' AND baseline IS NOT NULL)::int AS delayed,
      count(*) FILTER(WHERE result='late' AND baseline)::int AS "timeHits",
      count(*) FILTER(WHERE result='late' AND baseline IS NOT NULL AND canh_bao)::int AS "ruleHits",
      count(*) FILTER(WHERE result IN ('late','timely') AND baseline)::int AS "timeAlerts",
      count(*) FILTER(WHERE result IN ('late','timely') AND baseline IS NOT NULL AND canh_bao)::int AS "ruleAlerts",
      count(*) FILTER(WHERE result='late' AND canh_bao AND NOT baseline)::int AS "addedHits",
      count(*) FILTER(WHERE result='timely' AND canh_bao AND NOT baseline)::int AS "addedFalse",
      count(*) FILTER(WHERE result='late' AND NOT canh_bao AND baseline)::int AS "lostHits",
      count(*) FILTER(WHERE result='timely' AND NOT canh_bao AND baseline)::int AS "removedFalse",
      ARRAY(SELECT DISTINCT khoa_khi_chot FROM doi_chieu_canh_bao WHERE quy_tac='HV2'
        AND khoa_khi_chot IS NOT NULL ORDER BY khoa_khi_chot) AS cohorts
      FROM samples`,
      [dateInVietnam(),min,max,cohort.trim().toUpperCase()],
    );
    return {...summary,comparison:comparison(summary)};
  }
}
