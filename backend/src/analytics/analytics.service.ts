import { randomUUID } from 'node:crypto';
import { recordDecision } from '../common/academic-audit';
import { doctoralClock } from '../common/doctoral-plan';
import { doctoralLimit, MASTER_LIMIT } from '../common/advisors';
import { reportPeriods, PeriodEntry, periodDeadline } from '../tien-do/report-periods';
import { MinhChungBaoVe } from '../de-tai/entities/minh-chung-bao-ve.entity';
import { assessRisk } from './risk-rules';
import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { GiangVien } from '../users/entities/giang-vien.entity';
import { BaiBaoKhoaHoc } from '../bai-bao/entities/bai-bao-khoa-hoc.entity';
import { ChuyenNganh } from '../users/entities/chuyen-nganh.entity';
import { TienDo } from '../tien-do/entities/tien-do.entity';
import { HoiDong } from '../hoi-dong/entities/hoi-dong.entity';
import { CapDanhGia, TrangThaiHocVien } from '../common/enums';
import { dateInVietnam } from '../common/academic-dates';
import { DonHocVu } from '../don-hoc-vu/entities/don-hoc-vu.entity';
import { activeStudyMonths, leaveDuration, loadLeaveHistory } from '../don-hoc-vu/leave-duration';

function deadlines(clock: ReturnType<typeof doctoralClock>) {
  return { hanToiDa: clock.maximum, hanTheoDoi: clock.deadline, thangToiDa: clock.limit,
    soNgayConLai: clock.daysLeft, tamTinh: clock.provisional };
}
export interface SlaWarningItem extends ReturnType<typeof deadlines> {
  id: string;
  mshv: string;
  hoTen: string;
  tenDt: string;
  chuyenNganh: string;
  soThangDaDaoTao: number;
  soNgayBaoLuuThucTe: number;
  thieuLichSuBaoLuu: boolean;
  mucDoCanhBao: 'AnToan' | 'CanDayNhanh' | 'BaoDongDo';
  soBaiBaoIsiScopus: number;
  lanBaoCaoGanNhat: number;
  gvhd: string;
}

export interface OverviewStats {
  tongHocVien: number;
  tongNcsTienSi: number;
  tongThacSi: number;
  tongDeTai: number;
  deTaiChoDuyet: number;
  deTaiDangLam: number;
  deTaiDuDKBaoVe: number;
  deTaiDaBaoVe: number;
  tongBaiBaoIsiScopus: number;
  tongBaiBaoHdgsnn: number;
  soBaiThieuNgay: number;
  soBaiSauNgayChot: number;
  ngayChotCongBo: string;
  tyLeDaBaoVe: number;
}

export interface PredictiveRiskItem extends ReturnType<typeof deadlines>, ReturnType<typeof assessRisk> {
  maDt: string;
  maGvhd: string;
  maGvhd2?: string;
  hanKyTiep:string;
  khoaHoc: string;
  maHv: string;
  mshv: string;
  hoTen: string;
  tenDt: string;
  chuyenNganh: string;
  soThangThucTe: number;
  soThangBaoLuu: number;
  soNgayBaoLuuThucTe: number;
  thieuLichSuBaoLuu: boolean;
  soThangConLaiToiDa: number;
  soBaiBaoIsiScopus: number;
  soBaoCaoTienDo: number;
  diemTbTienDo: number | null;
  diemRuiRo: number;
  mucDoRuiRo: 'AnToan' | 'NguyCoTrungBinh' | 'NguyCoCao';
  khuyenNghiHocVu: string;
}

export interface ProgressDefenseCorrelationData {
  soMauLoai: number;
  theoBac: { bac: string; soMau: number; r: number | null }[];
  heSoTuongQuan: number | null;
  doTinCay: string | null;
  phuongTrinhHoiQuy: string | null;
  heSoGoc: number | null;
  heSoChan: number | null;
  tongSoDeTaiMau: number;
  chuDuMau?: boolean;
  soMauHienCo?: number;
  soMauCanThiet?: number;
  thongBao?: string;
  duLieuDiem: Array<{
    maDt: string;
    tenDt: string;
    hoTen: string;
    chuyenNganh: string;
    diemTbTienDo: number;
    diemBaoVeHoiDong: number;
    duBaoDiemBaoVe: number | null;
  }>;
}

export interface PublicationProductivityStats {
  nangSuatBinhQuanMoiNcs: number;
  tyLeIsiScopus: number;
  tyLeTacGiaChinh: number | null;
  soNghienCuuSinh: number;
  soBaiCoNgay: number;
  soBaiCoVaiTro: number;
  soBaiTacGiaChinh: number;
  phanBoTheoChuyenNganh: Array<{
    chuyenNganh: string;
    soBaiBao: number;
    soIsiScopus: number;
    nangSuatNcs: number;
  }>;
  topGiangVienCongBo: Array<{
    maGv: string;
    hoTen: string;
    hocHamHocVi: string;
    soBaiBaoDongTacGia: number;
    soNcsDangHuongDan: number;
  }>;
  coDuLieuDongTacGia: boolean;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(DeTai)
    private readonly deTaiRepo: Repository<DeTai>,
    @InjectRepository(HocVien)
    private readonly hocVienRepo: Repository<HocVien>,
    @InjectRepository(GiangVien)
    private readonly giangVienRepo: Repository<GiangVien>,
    @InjectRepository(BaiBaoKhoaHoc)
    private readonly baiBaoRepo: Repository<BaiBaoKhoaHoc>,
    @InjectRepository(ChuyenNganh)
    private readonly chuyenNganhRepo: Repository<ChuyenNganh>,
    @InjectRepository(TienDo)
    private readonly tienDoRepo: Repository<TienDo>,
    @InjectRepository(HoiDong)
    private readonly hoiDongRepo: Repository<HoiDong>,
    @InjectRepository(DonHocVu)
    private readonly donHocVuRepo: Repository<DonHocVu>,
  ) {}

  async cohortOutcomes() {
    // One row per enrolment. A missing standard is unknown, never counted as on time.
    const groups = await this.hocVienRepo.query(`
      WITH plans AS (
        SELECT hv.ma_hv, coalesce(nullif(upper(btrim(hv.khoa_hoc)),''),'Chưa ghi khóa') AS khoa,
          coalesce(cn.ten_cn,'Chưa ghi ngành') AS nganh,hv.trinh_do AS bac,hv.trang_thai AS status,
          hv.ngay_quyet_dinh_tot_nghiep AS graduated,
          CASE WHEN hv.trinh_do='ThacSi' THEN (hv.ngay_nhap_hoc + make_interval(months=>hv.thang_chuan_thac_si))::date
            ELSE (hv.ngay_cong_nhan + make_interval(months=>hv.thang_chuan))::date END AS target
        FROM hoc_vien hv LEFT JOIN chuyen_nganh cn ON cn.ma_cn=hv.ma_chuyen_nganh
      )
      SELECT khoa,nganh,bac,count(*)::int AS tong,
        count(*) FILTER (WHERE status='TotNghiep')::int AS "totNghiep",
        count(*) FILTER (WHERE status='TotNghiep' AND graduated<=target)::int AS "dungHan",
        count(*) FILTER (WHERE status='TotNghiep' AND graduated>target)::int AS "treHan",
        count(*) FILTER (WHERE status='DangHoc' AND target<$1::date)::int AS "vuotChuan"
      FROM plans GROUP BY khoa,nganh,bac ORDER BY khoa DESC,nganh,bac`,[dateInVietnam()]);
    // Weighted mean of per-student semester scores would favour high-credit learners.
    // Compute GPA within each student first, then give each student one equal vote.
    const terms = await this.hocVienRepo.query(`
      WITH individual AS (
        SELECT coalesce(nullif(upper(btrim(hv.khoa_hoc)),''),'Chưa ghi khóa') AS khoa,
          coalesce(cn.ten_cn,'Chưa ghi ngành') AS nganh,hv.trinh_do AS bac,hv.ma_hv,
          replace(replace(dk.hoc_ky_nam_hoc,' (','_'),')','') AS ky,
          sum(dk.diem*dk.tin_chi_dang_ky)/nullif(sum(dk.tin_chi_dang_ky),0) AS gpa,
          count(*) FILTER (WHERE dk.diem<dk.nguong_dat) AS failed
        FROM dangky_monhoc dk JOIN hoc_vien hv ON hv.ma_hv=dk.ma_hv
        LEFT JOIN chuyen_nganh cn ON cn.ma_cn=hv.ma_chuyen_nganh
        WHERE dk.diem IS NOT NULL AND dk.trang_thai<>'Huy'
        GROUP BY 1,2,3,4,5
      )
      SELECT khoa,nganh,bac,ky,round(avg(gpa),2)::float AS gpa,count(gpa)::int AS mau,
        count(*) FILTER(WHERE failed>0)::int AS "chuaDat"
      FROM individual WHERE gpa IS NOT NULL GROUP BY khoa,nganh,bac,ky ORDER BY right(ky,9),ky,khoa,nganh,bac`);
    return {groups,terms};
  }

  async getOverview(): Promise<OverviewStats> {
    const cutoff = dateInVietnam();
    try {
      const [
        tongHocVien,
        tongNcsTienSi,
        tongThacSi,
        tongDeTai,
        deTaiChoDuyet,
        deTaiDangLam,
        deTaiDuDKBaoVe,
        deTaiDaBaoVe,
        tongBaiBaoIsiScopus,
        tongBaiBaoHdgsnn, soBaiThieuNgay, soBaiSauNgayChot,
      ] = await Promise.all([
        this.hocVienRepo.count(),
        this.hocVienRepo.count({ where: { trinhDo: 'TienSi' as any } }),
        this.hocVienRepo.count({ where: { trinhDo: 'ThacSi' as any } }),
        this.deTaiRepo.count(),
        this.deTaiRepo.count({ where: { trangThai: 'ChoDuyet' as any } }),
        this.deTaiRepo
          .createQueryBuilder('dt')
          .where("dt.trangThai IN ('DaDuyet', 'DangThucHien')")
          .getCount(),
        this.deTaiRepo
          .createQueryBuilder('dt')
          .where("dt.trangThai IN ('DuDKBaoVe', 'DuDieuKienBaoVe')")
          .getCount(),
        this.deTaiRepo.count({ where: { trangThai: 'DaBaoVe' as any } }),
        this.baiBaoRepo
          .createQueryBuilder('bb')
          .where("bb.phanLoai IN ('ISI', 'Scopus')")
          .andWhere('bb.ngayCongBo <= :cutoff', { cutoff }).getCount(),
        this.baiBaoRepo.count({ where: { phanLoai: 'HDGSNN' as any, ngayCongBo: LessThanOrEqual(cutoff) } }),
        this.baiBaoRepo.count({ where: { ngayCongBo: IsNull() } }),
        this.baiBaoRepo.count({ where: { ngayCongBo: MoreThan(cutoff) } }),
      ]);

      return {
        tongHocVien,
        tongNcsTienSi,
        tongThacSi,
        tongDeTai,
        deTaiChoDuyet,
        deTaiDangLam,
        deTaiDuDKBaoVe,
        deTaiDaBaoVe,
        tongBaiBaoIsiScopus,
        tongBaiBaoHdgsnn, soBaiThieuNgay, soBaiSauNgayChot, ngayChotCongBo: cutoff,
        tyLeDaBaoVe: tongDeTai ? Number(((deTaiDaBaoVe / tongDeTai) * 100).toFixed(1)) : 0,
      };
    } catch (err: any) {
      this.logger.error(`Lỗi khi truy vấn getOverview từ database: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể lấy dữ liệu thống kê tổng quan từ cơ sở dữ liệu');
    }
  }

  async getSlaWarnings(maGv?: string): Promise<SlaWarningItem[]> {
    try {
      const topics = this.deTaiRepo
        .createQueryBuilder('dt')
        .innerJoinAndSelect('dt.hocVien', 'hv')
        .innerJoinAndSelect('hv.nguoiDung', 'ndHv')
        .leftJoinAndSelect('hv.chuyenNganh', 'cn')
        .innerJoinAndSelect('dt.giangVienHuongDan', 'gv')
        .innerJoinAndSelect('gv.nguoiDung', 'ndGv')
        .where("hv.trinhDo = 'TienSi'")
        .andWhere('hv.trangThai = :active', { active: TrangThaiHocVien.DangHoc })
        .andWhere('dt.ngayTrinhLuanAn IS NULL')
        .andWhere("dt.trangThai NOT IN ('DaBaoVe', 'TuChoi')")
        .orderBy('hv.ngayNhapHoc', 'ASC');
      if (maGv) topics.andWhere('(dt.maGvhd = :maGv OR dt.maGvhd2 = :maGv)', { maGv });
      const deTais = await topics.getMany();

      if (!deTais || deTais.length === 0) {
        return [];
      }

      const warnings: SlaWarningItem[] = [];
      const today = dateInVietnam();
      const learners = deTais.map(dt => dt.maHv);
      const topicIds = deTais.map(dt => dt.maDt);
      const [history, publications, reports] = await Promise.all([
        loadLeaveHistory(this.donHocVuRepo, learners),
        this.baiBaoRepo.createQueryBuilder('bb')
          .select('bb.maHv', 'maHv').addSelect('COUNT(*)::int', 'count')
          .where('bb.maHv IN (:...learners)', { learners })
          .andWhere('bb.ngayCongBo <= :today', { today })
          .andWhere("bb.phanLoai IN ('ISI', 'Scopus')").groupBy('bb.maHv')
          .getRawMany<{ maHv: string; count: number }>(),
        this.tienDoRepo.createQueryBuilder('td')
          .select('td.maDt', 'maDt').addSelect('MAX(td.lanBaoCao)', 'latest')
          .where('td.maDt IN (:...topicIds)', { topicIds }).groupBy('td.maDt')
          .getRawMany<{ maDt: string; latest: number }>(),
      ]);
      const papersByLearner = new Map(publications.map(row => [row.maHv, row.count]));
      const latestByTopic = new Map(reports.map(row => [row.maDt, row.latest]));

      for (const dt of deTais) {
        const hv = dt.hocVien;
        const leave = leaveDuration(hv, history.get(dt.maHv), today);
        const clock = doctoralClock({ ...hv, ngayNhapHoc: hv.ngayNhapHoc || dt.ngayDangKy }, today, dt.hanNopLuanAn);
        const effectiveMonths = activeStudyMonths(clock.start, today, leave.soNgayBaoLuuThucTe);
        warnings.push({
          id: dt.maDt,
          mshv: hv.mshv || 'NCS-ChuaCapMS',
          hoTen: hv.nguoiDung?.hoTen || 'Nghiên cứu sinh',
          tenDt: dt.tenDt,
          chuyenNganh: hv.chuyenNganh?.tenCn || 'Chưa phân chuyên ngành',
          soThangDaDaoTao: effectiveMonths,
          ...leave,
          mucDoCanhBao: clock.level, ...deadlines(clock),
          soBaiBaoIsiScopus: papersByLearner.get(dt.maHv) ?? 0,
          lanBaoCaoGanNhat: latestByTopic.get(dt.maDt) ?? 0,
          gvhd: `${dt.giangVienHuongDan?.hocHam || ''} ${dt.giangVienHuongDan?.hocVi || ''} ${dt.giangVienHuongDan?.nguoiDung?.hoTen || ''}`.trim(),
        });
      }

      return warnings;
    } catch (err: any) {
      this.logger.error(`Lỗi khi truy vấn getSlaWarnings từ database: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể tính toán danh sách cảnh báo SLA đào tạo từ cơ sở dữ liệu');
    }
  }

  async getPredictiveRiskAnalysis(topicId?: string, manager?: EntityManager): Promise<PredictiveRiskItem[]> {
    try {
      const query = (manager?.getRepository(DeTai) ?? this.deTaiRepo)
        .createQueryBuilder('dt')
        .innerJoinAndSelect('dt.hocVien', 'hv')
        .innerJoinAndSelect('hv.nguoiDung', 'ndHv')
        .leftJoinAndSelect('hv.chuyenNganh', 'cn')
        .leftJoinAndMapOne('dt.approvedPublication', MinhChungBaoVe, 'mc',
          "mc.maDt = dt.maDt AND mc.loai = 'CongBo' AND mc.trangThai = 'DaDuyet'")
        .where("hv.trinhDo = 'TienSi'")
        .andWhere('hv.trangThai = :active', { active: TrangThaiHocVien.DangHoc })
        .andWhere('dt.ngayTrinhLuanAn IS NULL')
        .andWhere("dt.trangThai NOT IN ('DaBaoVe', 'TuChoi')");
      if (topicId) query.andWhere('dt.maDt = :topicId', { topicId });
      const deTais = await query.getMany();

      const today = dateInVietnam();
      const results: PredictiveRiskItem[] = [];

      const maHvList = deTais.map((dt) => dt.maHv);
      const history = await loadLeaveHistory(manager?.getRepository(DonHocVu) ?? this.donHocVuRepo, maHvList);
      const maDtList = deTais.map((dt) => dt.maDt);

      const baiBaoMap = new Map<string, { soIsiScopus: number; tongSoBai: number }>();
      if (maHvList.length > 0) {
        const baiBaoRows = await (manager?.getRepository(BaiBaoKhoaHoc) ?? this.baiBaoRepo)
          .createQueryBuilder('bb')
          .select('bb.ma_hv', 'maHv')
          .addSelect(
            "COUNT(*) FILTER (WHERE bb.phan_loai IN ('ISI', 'Scopus'))",
            'soIsiScopus',
          )
          .addSelect('COUNT(*)', 'tongSoBai')
          .where('bb.ma_hv IN (:...ids)', { ids: maHvList })
          .andWhere('bb.ngay_cong_bo <= :today', { today })
          .groupBy('bb.ma_hv')
          .getRawMany<{ maHv: string; soIsiScopus: string; tongSoBai: string }>();
        baiBaoRows.forEach((r) =>
          baiBaoMap.set(r.maHv, {
            soIsiScopus: Number(r.soIsiScopus) || 0,
            tongSoBai: Number(r.tongSoBai) || 0,
          }),
        );
      }

      const tienDoMap = new Map<string, { soBaoCao: number; diemTb: number | null; periods: PeriodEntry[] }>();
      if (maDtList.length > 0) {
        const tienDoRows = await (manager?.getRepository(TienDo) ?? this.tienDoRepo)
          .createQueryBuilder('td')
          .select('td.ma_dt', 'maDt')
          .addSelect('COUNT(*)', 'soBaoCao')
          .addSelect('AVG(td.diem_so)', 'diemTb')
          .addSelect("jsonb_agg(jsonb_build_object('kyBaoCao',td.ky_bao_cao,'phienBan',td.phien_ban,'danhGiaKq',td.danh_gia_kq))", 'periods')
          .where('td.ma_dt IN (:...ids)', { ids: maDtList })
          .andWhere('NOT EXISTS (SELECT 1 FROM tien_do n WHERE n.ma_dt=td.ma_dt AND n.ky_bao_cao=td.ky_bao_cao AND n.phien_ban>td.phien_ban)')
          .groupBy('td.ma_dt')
          .getRawMany<{ maDt: string; soBaoCao: string; diemTb: string | null; periods: PeriodEntry[] }>();
        tienDoRows.forEach((r) =>
          tienDoMap.set(r.maDt, {
            periods: r.periods, soBaoCao: Number(r.soBaoCao) || 0,
            diemTb: r.diemTb == null ? null : Number(r.diemTb),
          }),
        );
      }

      for (const dt of deTais) {
        const hv = dt.hocVien;
        const leave = leaveDuration(hv, history.get(dt.maHv), today);
        const clock = doctoralClock({ ...hv, ngayNhapHoc: hv.ngayNhapHoc || dt.ngayDangKy }, today, dt.hanNopLuanAn);
        const effectiveMonths = activeStudyMonths(clock.start, today, leave.soNgayBaoLuuThucTe);
        const isiScopusCount = baiBaoMap.get(hv.maHv)?.soIsiScopus || 0;
        const progress = tienDoMap.get(dt.maDt);
        const avgScore = progress?.diemTb;
        const reports = reportPeriods(progress?.periods ?? [], effectiveMonths);
        const approved = Boolean((dt as DeTai & { approvedPublication?: MinhChungBaoVe }).approvedPublication);
        const risk = assessRisk(clock, reports, isiScopusCount, approved, leave.thieuLichSuBaoLuu);

        results.push({
          hanKyTiep:periodDeadline(clock.start,reports.due+1,leave.soNgayBaoLuuThucTe),
          maDt: dt.maDt, maGvhd:dt.maGvhd, maGvhd2:dt.maGvhd2,
          maHv: hv.maHv,
          mshv: hv.mshv || 'NCS',
          hoTen: hv.nguoiDung?.hoTen || 'Nghiên cứu sinh',
          tenDt: dt.tenDt,
          chuyenNganh: hv.chuyenNganh?.tenCn || 'Chuyên ngành Sau Đại học',
          soThangThucTe: effectiveMonths,
          ...leave,
          soThangBaoLuu: Number((leave.soNgayBaoLuuThucTe / 30.4375).toFixed(2)),
          soThangConLaiToiDa: clock.monthsLeft, ...deadlines(clock), khoaHoc: hv.khoaHoc || 'Chưa ghi khóa',
          soBaiBaoIsiScopus: isiScopusCount,
          soBaoCaoTienDo: progress?.soBaoCao ?? 0,
          diemTbTienDo: avgScore == null ? null : Number(avgScore.toFixed(1)),
          ...risk,
        });
      }

      const priority = { NguyCoCao: 2, NguyCoTrungBinh: 1, AnToan: 0 };
      results.sort((a, b) => priority[b.mucDoRuiRo] - priority[a.mucDoRuiRo] || b.diemRuiRo - a.diemRuiRo);
      return results;
    } catch (err: any) {
      this.logger.error(`Lỗi khi phân tích dự báo nguy cơ quá hạn: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể thực hiện phân tích chỉ báo học vụ');
    }
  }

  async getProgressDefenseCorrelation(): Promise<ProgressDefenseCorrelationData> {
    try {
      const rows = await this.hoiDongRepo
        .createQueryBuilder('hd')
        .innerJoin('hd.deTai', 'dt')
        .innerJoin('dt.hocVien', 'hv')
        .innerJoin('hv.nguoiDung', 'nd')
        .leftJoin('hv.chuyenNganh', 'cn')
        .select('hd.maDt', 'maDt')
        .addSelect('dt.tenDt', 'tenDt')
        .addSelect('nd.hoTen', 'hoTen')
        .addSelect('cn.tenCn', 'chuyenNganh')
        .addSelect('hd.diemTb', 'diemBaoVe')
        .addSelect('hv.trinhDo', 'bac')
        .addSelect((query) => query.select('AVG(td.diemSo)').from(TienDo, 'td')
          .where('td.maDt = hd.maDt')
          .andWhere("NOT EXISTS (SELECT 1 FROM tien_do n WHERE n.ma_dt=td.ma_dt AND n.ky_bao_cao=td.ky_bao_cao AND n.phien_ban>td.phien_ban AND n.ngay_bao_cao <= (hd.ngayBaoVe AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)")
          .andWhere("td.ngayBaoCao <= (hd.ngayBaoVe AT TIME ZONE 'Asia/Ho_Chi_Minh')::date"),
        'diemTienDo')
        .where('hd.capDanhGia = :cap', { cap: CapDanhGia.CapTruong })
        .andWhere("NULLIF(BTRIM(hd.ketQua), '') IS NOT NULL")
        .andWhere("hd.ketQua <> 'ChuaBaoVe'")
        .andWhere('hd.ngayBaoVe <= CURRENT_TIMESTAMP')
        .distinctOn(['hd.maDt'])
        .orderBy('hd.maDt', 'ASC')
        .addOrderBy('hd.lanBaoVe', 'DESC')
        .getRawMany<{
          maDt: string; tenDt: string; hoTen: string; chuyenNganh: string | null;
          bac: string; diemTienDo: string | null; diemBaoVe: string | null;
        }>();
      const pairs = rows
        .filter((row) => row.diemTienDo != null && row.diemBaoVe != null)
        .map((row) => ({ ...row, x: Number(row.diemTienDo), y: Number(row.diemBaoVe) }));

      const MIN_SAMPLE_SIZE = 3;
      const soMauLoai = rows.length - pairs.length;
      const theoBac = ['ThacSi','TienSi'].map(bac => {
        const group = pairs.filter(p => p.bac === bac);
        const n = group.length;
        return { bac, soMau: n, r: n < MIN_SAMPLE_SIZE ? null : regression(group).r };
      });
      if (pairs.length < MIN_SAMPLE_SIZE) {
        return {
          soMauLoai, theoBac, heSoTuongQuan: null,
          doTinCay: null,
          phuongTrinhHoiQuy: null,
          heSoGoc: null,
          heSoChan: null,
          tongSoDeTaiMau: pairs.length,
          chuDuMau: true,
          soMauHienCo: pairs.length,
          soMauCanThiet: MIN_SAMPLE_SIZE,
          thongBao: `Chưa đủ dữ liệu để tính tương quan thống kê. Cần ít nhất ${MIN_SAMPLE_SIZE} đề tài đã hoàn thành bảo vệ Hội đồng và có điểm tiến độ. Hiện có: ${pairs.length} mẫu.`,
          duLieuDiem: [],
        };
      }

      function regression(sample: typeof pairs) {
        const n = sample.length;
        const sumX = sample.reduce((s, p) => s + p.x, 0);
        const sumY = sample.reduce((s, p) => s + p.y, 0);
        const meanX = sumX / n;
        const meanY = sumY / n;

        let num = 0;
        let denX = 0;
        let denY = 0;

        for (const p of sample) {
          const dx = p.x - meanX;
          const dy = p.y - meanY;
          num += dx * dy;
          denX += dx * dx;
          denY += dy * dy;
        }

        const r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : null;
        const slope = r == null ? null : num / denX;
        const intercept = slope == null ? null : meanY - slope * meanX;

        return { r: r == null ? null : Number(r.toFixed(3)), slope, intercept, n };
      }
      const { r, slope, intercept, n } = regression(pairs);
      const duLieuDiem = pairs.map((p) => ({
        maDt: p.maDt,
        tenDt: p.tenDt,
        hoTen: p.hoTen,
        chuyenNganh: p.chuyenNganh || 'Chưa phân chuyên ngành',
        diemTbTienDo: Number(p.x.toFixed(2)),
        diemBaoVeHoiDong: p.y,
        duBaoDiemBaoVe: slope == null || intercept == null ? null : Number((slope * p.x + intercept).toFixed(2)),
      }));

      const magnitude = Math.abs(r ?? 0);
      const strength = magnitude >= 0.7 ? 'mạnh' : magnitude >= 0.4 ? 'vừa' : 'yếu';
      const doTinCay = r == null
        ? 'Một dãy điểm không có biến thiên nên chưa xác định được hệ số tương quan.'
        : magnitude < 0.001 ? 'Hệ số tương quan tuyến tính gần 0 trên tập mẫu.'
          : `Tương quan ${r < 0 ? 'nghịch' : 'thuận'} ${strength} trên tập mẫu.`;

      return {
        soMauLoai, theoBac, heSoTuongQuan: r == null ? null : Number(r.toFixed(3)),
        doTinCay,
        phuongTrinhHoiQuy: slope == null || intercept == null ? null : `y = ${slope.toFixed(2)}x ${intercept < 0 ? '−' : '+'} ${Math.abs(intercept).toFixed(2)}`,
        heSoGoc: slope == null ? null : Number(slope.toFixed(3)),
        heSoChan: intercept == null ? null : Number(intercept.toFixed(3)),
        tongSoDeTaiMau: n,
        duLieuDiem,
      };
    } catch (err: any) {
      this.logger.error(`Lỗi khi tính toán tương quan tiến độ - bảo vệ: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể tính toán tương quan thống kê học vụ');
    }
  }

  async getPublicationProductivity(): Promise<PublicationProductivityStats> {
    try {
      const [papers, allHvs, allCns] = await Promise.all([
        this.baiBaoRepo.find({select:{maHv:true, phanLoai:true, vaiTroTacGia:true},
          where: { ngayCongBo: LessThanOrEqual(dateInVietnam()) } }),
        this.hocVienRepo.find({ where: { trinhDo: 'TienSi' as any } }),
        this.chuyenNganhRepo.find(),
      ]);

      const ncsIds = new Set(allHvs.map((hv) => hv.maHv));
      const allPapers = papers.filter((paper) => ncsIds.has(paper.maHv));
      const totalPapers = allPapers.length;
      const nangSuatBinhQuanMoiNcs = ncsIds.size ? Number((totalPapers / ncsIds.size).toFixed(2)) : 0;

      const isiScopusCount = allPapers.filter((p) => p.phanLoai === 'ISI' || p.phanLoai === 'Scopus').length;
      const tyLeIsiScopus = totalPapers > 0 ? Number(((isiScopusCount / totalPapers) * 100).toFixed(1)) : 0;

      const withRole = allPapers.filter(p => !!p.vaiTroTacGia?.trim());
      const mainAuthorCount = withRole.filter((paper) =>
        /tác giả chính|thứ nhất|đứng tên đầu|tác giả liên hệ|first author|corresponding author/i.test(paper.vaiTroTacGia || ''),
      ).length;
      const tyLeTacGiaChinh = withRole.length ? Number(((mainAuthorCount / withRole.length) * 100).toFixed(1)) : null;

      const phanBoTheoChuyenNganh = allCns.map((cn) => {
        const ncsInCn = allHvs.filter((h) => h.maChuyenNganh === cn.maCn);
        const learnersInMajor = new Set(ncsInCn.map((h) => h.maHv));
        const papersInCn = allPapers.filter((p) => learnersInMajor.has(p.maHv));
        const isiInCn = papersInCn.filter((p) => p.phanLoai === 'ISI' || p.phanLoai === 'Scopus').length;

        return {
          chuyenNganh: cn.tenCn,
          soBaiBao: papersInCn.length,
          soIsiScopus: isiInCn,
          nangSuatNcs: ncsInCn.length > 0 ? Number((papersInCn.length / ncsInCn.length).toFixed(1)) : 0,
        };
      }).sort((a, b) => b.soBaiBao - a.soBaiBao || a.chuyenNganh.localeCompare(b.chuyenNganh, 'vi'));

      return {
        nangSuatBinhQuanMoiNcs,
        tyLeIsiScopus,
        tyLeTacGiaChinh,
        soNghienCuuSinh: ncsIds.size, soBaiCoNgay: totalPapers,
        soBaiCoVaiTro: withRole.length, soBaiTacGiaChinh: mainAuthorCount,
        phanBoTheoChuyenNganh,
        topGiangVienCongBo: [],
        coDuLieuDongTacGia: false,
      };
    } catch (err: any) {
      this.logger.error(`Lỗi khi tính toán năng suất công bố khoa học: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể tính toán phân tích năng suất công bố');
    }
  }

  async getPublicationTrends() {
    try {
      const raw = await this.baiBaoRepo
        .createQueryBuilder('bb')
        .select("TO_CHAR(bb.ngayCongBo, 'YYYY')", 'nam')
        .addSelect("COUNT(CASE WHEN bb.phanLoai IN ('ISI', 'Scopus') THEN 1 END)", 'isiScopus')
        .addSelect("COUNT(CASE WHEN bb.phanLoai = 'HDGSNN' THEN 1 END)", 'hdgsnn')
        .addSelect("COUNT(CASE WHEN bb.phanLoai = 'TrongNuoc' THEN 1 END)", 'trongNuoc')
        .addSelect("COUNT(bb.maBb)", 'tongCong')
        .where("bb.ngayCongBo <= (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::date")
        .groupBy("TO_CHAR(bb.ngayCongBo, 'YYYY')")
        .orderBy('nam', 'ASC')
        .getRawMany();

      return raw.map((r) => ({
        nam: r.nam || new Date().getFullYear().toString(),
        isiScopus: parseInt(r.isiScopus, 10) || 0,
        hdgsnn: parseInt(r.hdgsnn, 10) || 0,
        trongNuoc: parseInt(r.trongNuoc, 10) || 0,
        tongCong: parseInt(r.tongCong, 10) || 0,
      }));
    } catch (err: any) {
      this.logger.error(`Lỗi khi truy vấn getPublicationTrends từ database: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể lấy thống kê xu hướng xuất bản từ cơ sở dữ liệu');
    }
  }

  async getMajorsDistribution() {
    try {
      const raw = await this.chuyenNganhRepo
        .createQueryBuilder('cn')
        .leftJoin('hoc_vien', 'hv', 'hv.ma_chuyen_nganh = cn.ma_cn')
        .leftJoin('de_tai', 'dt', 'dt.ma_hv = hv.ma_hv')
        .select('cn.ten_cn', 'tenCn')
        .addSelect('COUNT(dt.ma_dt)', 'soLuongDeTai')
        .groupBy('cn.ma_cn')
        .addGroupBy('cn.ten_cn')
        .orderBy('COUNT(dt.ma_dt)', 'DESC')
        .getRawMany();

      const total = raw.reduce((sum, r) => sum + (parseInt(r.soLuongDeTai, 10) || 0), 0);

      if (!raw || raw.length === 0) {
        return [];
      }

      return raw.map((r) => {
        const count = parseInt(r.soLuongDeTai, 10) || 0;
        return {
          tenCn: r.tenCn,
          soLuongDeTai: count,
          tyLe: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
        };
      });
    } catch (err: any) {
      this.logger.error(`Lỗi khi truy vấn getMajorsDistribution từ database: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể lấy phân bổ chuyên ngành từ cơ sở dữ liệu');
    }
  }

  async getSupervisorWorkload() {
    try {
      const gvs = await this.giangVienRepo.find();
      if (!gvs || gvs.length === 0) {
        return [];
      }

      const group = (hocHamVi: string, limit: number, masters = false) => {
        const members = gvs.filter(g => masters || doctoralLimit(g.hocHam, g.hocVi) === limit);
        const loads = members.map(g => Number(masters ? g.soThacSiDangHd : g.soNcsDangHd) || 0);
        const largest = Math.max(0, ...loads);
        return { hocHamVi, dinhMucToiDa: limit, soLuongGv: members.length,
          trungBinhDangHuongDan: Number((loads.reduce((sum, n) => sum + n, 0) / Math.max(1, members.length)).toFixed(2)),
          soDatTran: loads.filter(n => n === limit).length, soVuotTran: loads.filter(n => n > limit).length,
          caoNhat: largest, trangThai: largest > limit ? 'QuaTai' : largest >= limit * 0.8 ? 'CanhBao' : 'AnToan' };
      };
      return [group('GS · NCS', 7), group('PGS / TSKH · NCS', 5), group('TS · NCS', 3),
        group('Thạc sĩ · tất cả GV', MASTER_LIMIT, true)];
    } catch (err: any) {
      this.logger.error(`Lỗi khi truy vấn getSupervisorWorkload từ database: ${err.message}`, err.stack);
      throw new InternalServerErrorException('Không thể lấy thống kê định mức giảng viên từ cơ sở dữ liệu');
    }
  }

  async exportDashboardReport(actorId: string, scope: 'summary' | 'detail' | 'deadlines') {
    // Never send learner rows in the default download. Audit data issued, not a client assertion.
    const reportId = randomUUID();
    const exportedAt = new Date().toISOString();
    const warnings = await this.getSlaWarnings();
    const audit = (riskCount: number) => recordDecision(this.hocVienRepo.manager, actorId,
      'XuatBaoCaoHocVu', reportId, null, { scope, soHoSo: warnings.length, soRuiRo: riskCount });
    if (scope === 'deadlines') {
      await audit(0);
      return { reportId, exportedAt, scope, slaWarnings: warnings };
    }
    const [overview, risk, supervisorWorkload, publicationTrends, publicationProductivity] =
      await Promise.all([
        this.getOverview(), this.getPredictiveRiskAnalysis(), this.getSupervisorWorkload(),
        this.getPublicationTrends(), this.getPublicationProductivity(),
      ]);
    const totals = {
      deadlines: { stable: 0, monitor: 0, urgent: 0 },
      risk: { stable: 0, medium: 0, high: 0 },
    };
    for (const {mucDoCanhBao: level} of warnings) {
      totals.deadlines[level === 'BaoDongDo' ? 'urgent' : level === 'CanDayNhanh' ? 'monitor' : 'stable']++;
    }
    for (const {mucDoRuiRo: level} of risk) {
      totals.risk[level === 'NguyCoCao' ? 'high' : level === 'NguyCoTrungBinh' ? 'medium' : 'stable']++;
    }
    await audit(risk.length);
    return {
      reportId, exportedAt, scope, totals, overview, supervisorWorkload, publicationTrends,
      publicationProductivity: { ...publicationProductivity, topGiangVienCongBo: [] },
      ...(scope === 'detail' ? { slaWarnings: warnings, predictiveRisk: risk } : {}),
    };
  }
}
