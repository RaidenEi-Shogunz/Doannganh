import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { VaiTro, LoaiThongBao } from '../common/enums';
import { databaseIdPattern } from '../common/database-id';
import { dateInVietnam } from '../common/academic-dates';
import { recordDecision } from '../common/academic-audit';
import { ThongBao } from '../notification/entities/thong-bao.entity';
import { passingReviews } from '../tien-do/report-periods';
import { AnalyticsService, PredictiveRiskItem } from './analytics.service';

export type Actor = { maNd: string; vaiTro: VaiTro };
export class StartSupport {
  @Matches(databaseIdPattern) maDt: string;
  @Matches(databaseIdPattern) maGv: string;
  @IsString() @MaxLength(1500) @Matches(/\S/) keHoach: string;
  @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) han: string;
}
export class ReviewSupport {
  @IsInt() @Min(1) phienBan: number;
  @IsIn(['Nop', 'BoSung', 'XacNhan']) thaoTac: 'Nop' | 'BoSung' | 'XacNhan';
  @IsString() @MaxLength(1500) @Matches(/\S/) noiDung: string;
  @IsOptional() @Matches(databaseIdPattern) maTd?: string;
}
type State = 'DangThucHien' | 'CanBoSung' | 'ChoDuyet' | 'HoanTat';
type Assignment = {
  id: string;
  ma_hv: string;
  ma_gv: string;
  ma_dt: string;
  trang_thai: State;
  phien_ban: number;
};
export function nextSupportState(current: Assignment, actor: Actor, dto: ReviewSupport): State {
  const submitting = dto.thaoTac === 'Nop';
  const allowed = submitting
    ? actor.vaiTro === VaiTro.HocVien && current.ma_hv === actor.maNd
    : actor.vaiTro === VaiTro.GiangVien && current.ma_gv === actor.maNd && actor.maNd !== current.ma_hv;
  if (!allowed)
    throw new ForbiddenException(
      'Chỉ học viên phụ trách hồ sơ được nộp và giảng viên được giao mới được đánh giá.',
    );
  if (
    current.phien_ban !== dto.phienBan ||
    (submitting ? !['DangThucHien', 'CanBoSung'].includes(current.trang_thai) : current.trang_thai !== 'ChoDuyet')
  ) {
    throw new ConflictException('Kế hoạch đã thay đổi hoặc chưa đến bước này. Hãy tải lại.');
  }
  if (!submitting && dto.maTd) throw new BadRequestException('Chỉ học viên được gắn báo cáo khi nộp.');
  return submitting ? 'ChoDuyet' : dto.thaoTac === 'BoSung' ? 'CanBoSung' : 'HoanTat';
}

function snapshot(r: PredictiveRiskItem) {
  const { diemRuiRo, mucDoRuiRo, soKyDat, soKyDenHan, diemThanhPhan, phienBanQuyTac, congBoDaDuyet } = r;
  return { diemRuiRo, mucDoRuiRo, soKyDat, soKyDenHan, diemThanhPhan, phienBanQuyTac, congBoDaDuyet };
}

@Injectable()
export class SupportService {
  constructor(
    private readonly db: DataSource,
    private readonly analytics: AnalyticsService,
  ) {}

  list(actor: Actor, topicId?: string) {
    return this.db.query(
      `
      SELECT h.id, h.ma_dt AS "maDt", h.ma_gv AS "maGv", h.ke_hoach AS "keHoach", h.han::text,
        hv.mshv, hv.khoa_hoc AS "khoaHoc", gv.ho_ten AS "giangVien", nd.ho_ten AS "hocVien",
        h.trang_thai AS "trangThai", h.phien_ban AS "phienBan", h.truoc, h.sau,
        h.tao_luc AS "taoLuc", h.hoan_tat_luc AS "hoanTatLuc",
        (COALESCE((h.hoan_tat_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,$3::date) > h.han) AS "treHan",
        (COALESCE((h.hoan_tat_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,$3::date)
          -(h.tao_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS "soNgay",
        (SELECT jsonb_agg(jsonb_build_object('buoc',e.thao_tac,'luc',e.tao_luc,'noiDung',e.noi_dung,
          'ky',td.ky_bao_cao,'ban',td.phien_ban) ORDER BY e.phien_ban)
          FROM su_kien_ho_tro e LEFT JOIN tien_do td ON td.ma_td=e.ma_td WHERE e.ma_ho_tro=h.id) AS "lichSu"
      FROM ho_tro_hoc_vu h JOIN de_tai dt ON dt.ma_dt=h.ma_dt JOIN hoc_vien hv ON hv.ma_hv=dt.ma_hv
      JOIN nguoi_dung gv ON gv.ma_nd=h.ma_gv JOIN nguoi_dung nd ON nd.ma_nd=dt.ma_hv
      WHERE ($1='Admin' OR ($1='HocVien' AND dt.ma_hv=$2) OR ($1='GiangVien' AND h.ma_gv=$2))
        AND ($4::uuid IS NULL OR h.ma_dt=$4)
      ORDER BY h.hoan_tat_luc IS NULL DESC,h.han,h.tao_luc DESC`,
      [actor.vaiTro, actor.maNd, dateInVietnam(), topicId ?? null],
    );
  }

  private async event(
    m: EntityManager,
    id: string,
    version: number,
    actor: Actor,
    action: string,
    note: string,
    topic: string,
    recipients: string[],
    maTd?: string,
  ) {
    await m.query(
      `INSERT INTO su_kien_ho_tro(ma_ho_tro,phien_ban,ma_nd,thao_tac,noi_dung,ma_td)
       VALUES($1,$2,$3,$4,$5,$6)`,
      [id, version, actor.maNd, action, note.trim(), maTd ?? null],
    );
    const title = {
      Giao: 'Kế hoạch hỗ trợ mới',
      Nop: 'Học viên đã báo cáo kết quả',
      BoSung: 'Cần bổ sung kết quả hỗ trợ',
      XacNhan: 'Đã xác nhận hoàn tất hỗ trợ',
    }[action];
    await m.insert(
      ThongBao,
      recipients.map((maNdNhan) => ({
        maNdNhan,
        loaiTb: LoaiThongBao.DeTai,
        tieuDe: title,
        noiDung: 'Mở hồ sơ đề tài để xem tiến độ và bước tiếp theo.',
        duongDan: '/de-tai/' + topic,
        maLienQuan: topic,
      })),
    );
  }

  async start(dto: StartSupport, actor: Actor) {
    if (actor.vaiTro !== VaiTro.Admin) throw new ForbiddenException();
    if (dto.han < dateInVietnam()) throw new BadRequestException('Hạn hỗ trợ không thể ở quá khứ.');
    return this.db.transaction(async (m) => {
      const [topic] = await m.query('SELECT ma_dt FROM de_tai WHERE ma_dt=$1 FOR UPDATE', [dto.maDt]);
      if (!topic) throw new NotFoundException('Không tìm thấy đề tài.');
      const [active] = await m.query("SELECT id FROM ho_tro_hoc_vu WHERE ma_dt=$1 AND trang_thai<>'HoanTat'", [
        dto.maDt,
      ]);
      if (active) throw new ConflictException('Đề tài đang có kế hoạch hỗ trợ. Hãy tải lại.');
      const [risk] = await this.analytics.getPredictiveRiskAnalysis(dto.maDt, m);
      if (!risk || risk.mucDoRuiRo === 'AnToan') throw new BadRequestException('Cần một hồ sơ đang có cảnh báo.');
      if (![risk.maGvhd, risk.maGvhd2].includes(dto.maGv))
        throw new BadRequestException('Chọn người hướng dẫn của đề tài.');
      const before = snapshot(risk);
      const [created] = await m.query(
        `INSERT INTO ho_tro_hoc_vu(ma_dt,ma_gv,nguoi_giao,ke_hoach,han,truoc)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [dto.maDt, dto.maGv, actor.maNd, dto.keHoach.trim(), dto.han, before],
      );
      await this.event(m, created.id, 1, actor, 'Giao', dto.keHoach, dto.maDt, [dto.maGv, risk.maHv]);
      await recordDecision(m, actor.maNd, 'GiaoHoTro', dto.maDt, null, {
        id: created.id,
        maGv: dto.maGv,
        han: dto.han,
        truoc: before,
      });
      return created;
    });
  }

  async advance(id: string, dto: ReviewSupport, actor: Actor) {
    return this.db.transaction(async (m) => {
      const [current]: Assignment[] = await m.query(
        `SELECT h.*, d.ma_hv FROM ho_tro_hoc_vu h
        JOIN de_tai d ON d.ma_dt=h.ma_dt WHERE h.id=$1 FOR UPDATE OF h,d`,
        [id],
      );
      if (!current) throw new NotFoundException('Không tìm thấy kế hoạch.');
      const next = nextSupportState(current, actor, dto);
      const closing = next === 'HoanTat';
      if (dto.maTd || closing) {
        const [attachment] = await m.query(
          `SELECT ma_td FROM su_kien_ho_tro WHERE ma_ho_tro=$1 AND phien_ban=$2`,
          [id, dto.phienBan],
        );
        const report = dto.maTd || (closing && attachment?.ma_td);
        if (report) {
          const [row] = await m.query(
            `SELECT danh_gia_kq FROM tien_do td WHERE ma_td=$1 AND ma_dt=$2 AND ky_bao_cao IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM tien_do t WHERE t.ma_dt=td.ma_dt AND t.ky_bao_cao=td.ky_bao_cao AND t.phien_ban>td.phien_ban)
            FOR UPDATE`,
            [report, current.ma_dt],
          );
          if (!row || (closing && !passingReviews.includes(row.danh_gia_kq))) {
            throw new BadRequestException(
              'Chọn bản mới nhất của kỳ thuộc đề tài. Báo cáo đính kèm phải được đánh giá đạt trước khi hoàn tất.',
            );
          }
        }
      }
      const risk = closing ? (await this.analytics.getPredictiveRiskAnalysis(current.ma_dt, m))[0] : undefined;
      const after = risk ? snapshot(risk) : null;
      await m.query(
        `UPDATE ho_tro_hoc_vu SET trang_thai=$1,phien_ban=phien_ban+1,
        sau=$2,hoan_tat_luc=CASE WHEN $3 THEN now() END WHERE id=$4`,
        [next, after, closing, id],
      );
      await this.event(
        m,
        id,
        dto.phienBan + 1,
        actor,
        dto.thaoTac,
        dto.noiDung,
        current.ma_dt,
        [dto.thaoTac === 'Nop' ? current.ma_gv : current.ma_hv],
        dto.maTd,
      );
      await recordDecision(
        m,
        actor.maNd,
        'HoTro' + dto.thaoTac,
        current.ma_dt,
        { id, trangThai: current.trang_thai },
        { id, trangThai: next, phienBan: dto.phienBan + 1, sau: after },
      );
      return { id, trangThai: next, sau: after };
    });
  }
}
