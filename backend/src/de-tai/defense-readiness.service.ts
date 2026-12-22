import { BaiBaoKhoaHoc } from '../bai-bao/entities/bai-bao-khoa-hoc.entity';
import { doctoralClock } from '../common/doctoral-plan';
import { reportPeriods } from '../tien-do/report-periods';
import { recordDecision } from '../common/academic-audit';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  CapDanhGia, LoaiMinhChungBaoVe, TrangThaiDeTai, TrangThaiHocVien, TrangThaiMinhChung, TrinhDo, VaiTro,
} from '../common/enums';
import { evaluateCourseRequirements } from '../mon-hoc/course-requirements';
import { dateInVietnam } from '../common/academic-dates';
import { activeStudyMonths, leaveDuration, loadLeaveHistory } from '../don-hoc-vu/leave-duration';
import { DonHocVu } from '../don-hoc-vu/entities/don-hoc-vu.entity';
import { TienDo } from '../tien-do/entities/tien-do.entity';
import { UploadService } from '../upload/upload.service';
import { defenseTime, minimumMonths, verifyPolicy } from './defense-time';
import { FinalReviewDto, FinalSubmissionDto, MasterPlanDto, DuyetMinhChungBaoVeDto, NopMinhChungBaoVeDto } from './dto';
import { DeTai } from './entities/de-tai.entity';
import { MinhChungBaoVe } from './entities/minh-chung-bao-ve.entity';
import { HoiDong } from '../hoi-dong/entities/hoi-dong.entity';

type Actor = { maNd: string; vaiTro: VaiTro };

export const editableDefenseStatuses = [
  TrangThaiDeTai.DaDuyet, TrangThaiDeTai.DangThucHien, TrangThaiDeTai.KhongDat,
];

const evidenceLabels: Record<LoaiMinhChungBaoVe, string> = {
  BanThao: 'Bản thảo được người hướng dẫn thông qua',
  NgoaiNgu: 'Minh chứng ngoại ngữ theo chương trình',
  CongBo: 'Kết quả nghiên cứu hoặc công bố theo quy chế áp dụng',
  DanhGiaDonVi: 'Kết quả đánh giá tại đơn vị chuyên môn',
  PhanBien: 'Kết quả phản biện độc lập hoặc văn bản xác nhận miễn theo quy chế',
  LiemChinh: 'Kết quả rà soát liêm chính học thuật',
};

const commonEvidence = [LoaiMinhChungBaoVe.BanThao, LoaiMinhChungBaoVe.NgoaiNgu, LoaiMinhChungBaoVe.LiemChinh];
const doctoralEvidence = [LoaiMinhChungBaoVe.CongBo, LoaiMinhChungBaoVe.DanhGiaDonVi, LoaiMinhChungBaoVe.PhanBien];
const studentEvidence = [LoaiMinhChungBaoVe.BanThao, LoaiMinhChungBaoVe.NgoaiNgu];

function isEditable(topic: DeTai) {
  return topic.hocVien.trangThai === TrangThaiHocVien.DangHoc &&
    (editableDefenseStatuses.includes(topic.trangThai) ||
      (!topic.ngayXacNhanBaoVe && [TrangThaiDeTai.DuDKBaoVe, TrangThaiDeTai.DuDieuKienBaoVe].includes(topic.trangThai)));
}

@Injectable()
export class DefenseReadinessService {
  constructor(private readonly dataSource: DataSource, private readonly uploads: UploadService) {}

  private async getTopic(maDt: string, manager: EntityManager, lock = false) {
    const query = manager.getRepository(DeTai).createQueryBuilder('dt')
      .innerJoinAndSelect('dt.hocVien', 'hv')
      .leftJoinAndSelect('hv.chuyenNganh', 'cn')
      .where('dt.maDt = :maDt', { maDt });
    if (lock) query.setLock('pessimistic_write', undefined, ['dt']);
    const topic = await query.getOne();
    if (!topic) throw new NotFoundException('Không tìm thấy đề tài');
    return topic;
  }

  private checkAccess(topic: DeTai, user: Actor) {
    if (user.vaiTro === VaiTro.Admin) return;
    const allowed = user.vaiTro === VaiTro.HocVien
      ? topic.maHv === user.maNd
      : topic.maGvhd === user.maNd || topic.maGvhd2 === user.maNd;
    if (!allowed) throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ bảo vệ này');
  }

  async finalVersions(maDt:string,user:Actor) {
    const topic=await this.getTopic(maDt,this.dataSource.manager);
    this.checkAccess(topic,user);
    return this.dataSource.query(`SELECT phien_ban AS "phienBan",file_url AS "fileUrl",sha256,
      giai_trinh AS "giaiTrinh",ngay_nop AS "ngayNop",ket_qua AS "ketQua",nhan_xet AS "nhanXet",
      ngay_duyet AS "ngayDuyet" FROM ban_sau_bao_ve WHERE ma_dt=$1 ORDER BY phien_ban DESC`,[maDt]);
  }

  async finalSubmission(maDt:string,user:Actor,dto:FinalSubmissionDto|FinalReviewDto) {
    return this.dataSource.transaction(async m=>{
      const topic=await this.getTopic(maDt,m,true);
      this.checkAccess(topic,user);
      if (topic.trangThai!==TrangThaiDeTai.DaBaoVe || topic.hocVien.trangThai!==TrangThaiHocVien.DangHoc) {
        throw new BadRequestException('Chỉ tiếp nhận bản cuối sau khi bảo vệ đạt và trước quyết định tốt nghiệp.');
      }
      const [prev]=await m.query('SELECT * FROM ban_sau_bao_ve WHERE ma_dt=$1 ORDER BY phien_ban DESC LIMIT 1',[maDt]);
      if ('fileUrl' in dto) {
        if (user.vaiTro!==VaiTro.HocVien) throw new ForbiddenException();
        if (prev && prev.ket_qua!=='CanBoSung') throw new BadRequestException('Chỉ nộp lại khi có yêu cầu bổ sung.');
        await this.uploads.requireOwnedFile(dto.fileUrl,user.maNd,m);
        const digest=await this.uploads.sha256(dto.fileUrl);
        const version=(prev?.phien_ban ?? 0)+1;
        await m.query(`INSERT INTO ban_sau_bao_ve(ma_dt,phien_ban,file_url,sha256,giai_trinh)
          VALUES ($1,$2,$3,$4,$5)`,[maDt,version,dto.fileUrl,digest,dto.giaiTrinh.trim()]);
        await recordDecision(m,user.maNd,'NopBanCuoi',maDt,null,{phienBan:version,sha256:digest});
        return {phienBan:version};
      }
      if (user.vaiTro!==VaiTro.GiangVien || user.maNd===topic.maHv) throw new ForbiddenException();
      if (!prev || prev.phien_ban!==dto.phienBan || prev.ket_qua) throw new BadRequestException('Chỉ duyệt bản mới nhất đang chờ nhận xét.');
      if (prev.sha256!==await this.uploads.sha256(prev.file_url)) throw new BadRequestException('Tệp không còn khớp với bản học viên đã nộp.');
      await m.query(`UPDATE ban_sau_bao_ve SET ngay_duyet=now(),nguoi_duyet=$1,ket_qua=$2,nhan_xet=$3
         WHERE ma_dt=$4 AND phien_ban=$5`,[user.maNd,dto.ketQua,dto.nhanXet.trim(),maDt,dto.phienBan]);
      await recordDecision(m,user.maNd,'DuyetBanCuoi',maDt,null,{phienBan:dto.phienBan,ketQua:dto.ketQua},dto.nhanXet);
      return {phienBan:dto.phienBan,ketQua:dto.ketQua};
    });
  }

  async recordMasterPlan(maDt: string, dto: MasterPlanDto, user: Actor) {
    if (user.vaiTro !== VaiTro.Admin) throw new ForbiddenException('Chỉ phòng đào tạo ghi nhận quyết định.');
    return this.dataSource.transaction(async manager => {
      const topic = await this.getTopic(maDt, manager, true);
      this.requireEditable(topic);
      if (topic.hocVien.trinhDo !== TrinhDo.ThacSi || topic.ngayXacNhanBaoVe) {
        throw new BadRequestException('Chỉ cập nhật trước lần xác nhận hồ sơ thạc sĩ đầu tiên.');
      }
      if (!topic.hocVien.ngayNhapHoc || dto.ngayGiaoDeTai < topic.hocVien.ngayNhapHoc || dto.ngayGiaoDeTai > dateInVietnam()) {
        throw new BadRequestException('Ngày giao phải từ ngày nhập học đến hôm nay.');
      }
      verifyPolicy(topic.hocVien.ngayThongBaoTuyenSinh, dto.quyCheDaoTao);
      const min = minimumMonths(dto.dinhHuong, dto.quyCheDaoTao);
      if (dto.thangLuanVan < min) throw new BadRequestException('Thời gian thực hiện tối thiểu ' + min + ' tháng.');
      if (dto.dinhHuong === 'UngDung' && !dto.tinChiDeAn)
        throw new BadRequestException('Cần số tín chỉ đề án từ 6 đến 9.');
      const { dinhHuong, ngayGiaoDeTai, thangLuanVan, canCuGiao } = topic;
      const plan = { ...dto, tinChiDeAn: dto.dinhHuong === 'UngDung' ? dto.tinChiDeAn : null, canCuGiao:dto.canCuGiao.trim() };
      await manager.update(DeTai, maDt, plan);
      await recordDecision(manager,user.maNd,'GiaoDeTai',maDt,
        { dinhHuong, ngayGiaoDeTai, thangLuanVan, canCuGiao, quyCheDaoTao:topic.quyCheDaoTao, tinChiDeAn:topic.tinChiDeAn }, plan, plan.canCuGiao);
      return plan;
    });
  }

  async getChecklist(maDt: string, user: Actor) {
    const topic = await this.getTopic(maDt, this.dataSource.manager);
    this.checkAccess(topic, user);
    return this.build(topic, user, this.dataSource.manager);
  }

  async build(topic: DeTai, user: Actor, manager: EntityManager) {
    const isDoctoral = topic.hocVien.trinhDo === TrinhDo.TienSi;
    const canEdit = isEditable(topic);
    const entries = [{
      id: 'HocPhan',
      ten: 'Hoàn thành học phần',
      ...await evaluateCourseRequirements(topic.hocVien, manager),
      evidence: null as Partial<MinhChungBaoVe> | null,
      canSubmit: false,
      canReview: false,
    }];

    entries.push({ id:'ThoiGian', ten:'Thời gian thực hiện đề tài',
      ...defenseTime(topic, dateInVietnam()), evidence:null, canSubmit:false, canReview:false });

    if (isDoctoral) {
      const reports = await manager.getRepository(TienDo).findBy({ maDt: topic.maDt });
      const today = dateInVietnam();
      const confirmed = topic.ngayXacNhanBaoVe && !editableDefenseStatuses.includes(topic.trangThai);
      const cutoff = topic.ngayTrinhLuanAn || (confirmed ? dateInVietnam(topic.ngayXacNhanBaoVe) : today);
      const start = topic.hocVien.ngayCongNhan || topic.hocVien.ngayNhapHoc;
      const history = await loadLeaveHistory(manager.getRepository(DonHocVu), [topic.maHv]);
      const leave = leaveDuration(topic.hocVien, history.get(topic.maHv), today, cutoff);
      const months = start ? activeStudyMonths(start, cutoff, leave.soNgayBaoLuuThucTe) : 0;
      const status = reportPeriods(reports, months);
      entries.push({
        id: 'TienDo', ten: 'Báo cáo tiến độ định kỳ',
        dat: Boolean(start) && status.complete,
        chiTiet: start
          ? `${status.detail}. Chốt đến ${cutoff}.`
          : 'Hồ sơ cần ngày nhập học để xác định kỳ báo cáo.',
        evidence: null, canSubmit: false, canReview: false,
      });
    }

    const evidenceRows = await manager.getRepository(MinhChungBaoVe).findBy({ maDt: topic.maDt });
    const types = isDoctoral ? [...commonEvidence, ...doctoralEvidence] : commonEvidence;
    for (const loai of types) {
      const row = evidenceRows.find((item) => item.loai === loai);
      const confidential = loai === LoaiMinhChungBaoVe.PhanBien && user.vaiTro !== VaiTro.Admin;
      const studentCanSubmit = user.vaiTro === VaiTro.HocVien && studentEvidence.includes(loai)
        && row?.trangThai !== TrangThaiMinhChung.DaDuyet;
      entries.push({
        id: loai, ten: evidenceLabels[loai],
        dat: row?.trangThai === TrangThaiMinhChung.DaDuyet,
        chiTiet: confidential ? '' : row?.ghiChu || '',
        evidence: row ? { trangThai: row.trangThai, maBb: row.maBb,
          vaiTroXacMinh: row.vaiTroXacMinh, canCuThayThe: row.canCuThayThe, fileUrl: confidential ? undefined : row.fileUrl } : null,
        canSubmit: canEdit && (user.vaiTro === VaiTro.Admin || studentCanSubmit),
        canReview: canEdit && user.vaiTro === VaiTro.Admin,
      });
    }
    const thoiHan = isDoctoral && (topic.hocVien.ngayCongNhan || topic.hocVien.ngayNhapHoc)
      ? doctoralClock(topic.hocVien, dateInVietnam(), topic.hanNopLuanAn) : undefined;
    return { thoiHan, duDieuKien: entries.every((entry) => entry.dat), coTheXacNhan: canEdit && user.vaiTro !== VaiTro.HocVien, tieuChi: entries };
  }

  async submit(maDt: string, dto: NopMinhChungBaoVeDto, user: Actor) {
    await this.dataSource.transaction(async (manager) => {
      const topic = await this.getTopic(maDt, manager, true);
      this.checkAccess(topic, user);
      this.requireEditable(topic);
      this.requireApplicableType(topic, dto.loai);
      if (dto.loai === LoaiMinhChungBaoVe.PhanBien && !defenseTime(topic, dateInVietnam()).dat)
        throw new BadRequestException('Cần ngày trình luận án hợp lệ trước phản biện độc lập.');
      if (user.vaiTro !== VaiTro.Admin &&
        (user.vaiTro !== VaiTro.HocVien || !studentEvidence.includes(dto.loai))) {
        throw new ForbiddenException('Minh chứng này do Phòng đào tạo ghi nhận');
      }
      const repo = manager.getRepository(MinhChungBaoVe);
      const current = await repo.findOneBy({ maDt, loai: dto.loai });
      if (user.vaiTro === VaiTro.HocVien && current?.trangThai === TrangThaiMinhChung.DaDuyet) {
        throw new BadRequestException('Minh chứng đã duyệt. Liên hệ Phòng đào tạo nếu cần thay tệp.');
      }
      if (current && !dto.lyDoThay?.trim()) throw new BadRequestException('Cần ghi lý do thay minh chứng đã nộp.');
      await this.uploads.requireOwnedFile(dto.fileUrl, user.maNd, manager);
      const changed = await repo.save({
        maDt, loai: dto.loai, fileUrl: dto.fileUrl, trangThai: TrangThaiMinhChung.ChoDuyet,
        maBb: null, vaiTroXacMinh: null, canCuThayThe: null,
        ghiChu: null, maNguoiDuyet: null, ngayDuyet: null,
      });
      await recordDecision(manager, user.maNd, 'NopMinhChung', maDt, current, changed, dto.lyDoThay);
    });
    return this.getChecklist(maDt, user);
  }

  async review(maDt: string, dto: DuyetMinhChungBaoVeDto, user: Actor) {
    if (user.vaiTro !== VaiTro.Admin) throw new ForbiddenException('Chỉ Phòng đào tạo được duyệt minh chứng');
    if (dto.trangThai === TrangThaiMinhChung.ChoDuyet || !dto.ghiChu.trim()) {
      throw new BadRequestException('Chọn kết quả và ghi căn cứ xét duyệt');
    }
    await this.dataSource.transaction(async (manager) => {
      const topic = await this.getTopic(maDt, manager, true);
      this.requireEditable(topic);
      this.requireApplicableType(topic, dto.loai);
      if (dto.loai === LoaiMinhChungBaoVe.PhanBien && !defenseTime(topic, dateInVietnam()).dat)
        throw new BadRequestException('Cần ngày trình luận án hợp lệ trước phản biện độc lập.');
      const repo = manager.getRepository(MinhChungBaoVe);
      const current = await repo.findOneBy({ maDt, loai: dto.loai });
      if (!current) throw new NotFoundException('Tiêu chí chưa có tệp minh chứng');
      if (dto.trangThai === TrangThaiMinhChung.DaDuyet && dto.loai === LoaiMinhChungBaoVe.PhanBien) {
        const evaluated = await repo.existsBy({
          maDt, loai: LoaiMinhChungBaoVe.DanhGiaDonVi, trangThai: TrangThaiMinhChung.DaDuyet,
        });
        if (!evaluated) throw new BadRequestException('Cần ghi nhận đánh giá của đơn vị chuyên môn trước');
      }
      const publication = dto.loai === LoaiMinhChungBaoVe.CongBo && dto.trangThai === TrangThaiMinhChung.DaDuyet;
      const substitute = dto.canCuThayThe?.trim();
      if (publication) {
        if (!!dto.maBb === !!substitute) throw new BadRequestException('Chọn bài báo hoặc ghi căn cứ chấp nhận sản phẩm thay thế.');
        if (dto.maBb && (!dto.vaiTroXacMinh?.trim() || !await manager.existsBy(BaiBaoKhoaHoc, { maBb: dto.maBb, maHv: topic.maHv }))) {
          throw new BadRequestException('Cần chọn bài báo của đúng học viên và xác minh vai trò tác giả.');
        }
      }
      const changed = await repo.save({
        ...current, maBb: publication && dto.maBb || null,
        vaiTroXacMinh: publication && dto.maBb && dto.vaiTroXacMinh?.trim() || null,
        canCuThayThe: publication && substitute || null, trangThai: dto.trangThai, ghiChu: dto.ghiChu.trim(),
        maNguoiDuyet: user.maNd, ngayDuyet: new Date(),
      });
      await recordDecision(manager, user.maNd, 'DuyetMinhChung', maDt, current, changed, dto.ghiChu);
    });
    return this.getChecklist(maDt, user);
  }

  async confirm(maDt: string, user: Actor) {
    return this.dataSource.transaction(async (manager) => {
      const topic = await this.getTopic(maDt, manager, true);
      this.checkAccess(topic, user);
      if (user.vaiTro === VaiTro.HocVien) throw new ForbiddenException('Bạn không có quyền xác nhận điều kiện bảo vệ');
      this.requireEditable(topic);
      if (topic.trangThai === TrangThaiDeTai.KhongDat) {
        const previous = await manager.findOne(HoiDong, {
          where: { maDt, capDanhGia: CapDanhGia.CapTruong }, order: { lanBaoVe: 'DESC' },
        });
        if (!previous?.kienNghiBaoVeLai || previous.lanBaoVe >= 2) {
          throw new BadRequestException('Hồ sơ chưa được phép đánh giá lại');
        }
      }
      const checklist = await this.build(topic, user, manager);
      const missing = checklist.tieuChi.filter((entry) => !entry.dat).map((entry) => entry.ten);
      if (missing.length) throw new BadRequestException(`Hồ sơ còn thiếu: ${missing.join(', ')}.`);
      await manager.update(DeTai, { maDt }, {
        trangThai: TrangThaiDeTai.DuDKBaoVe, ngayXacNhanBaoVe: new Date(),
      });
      await recordDecision(manager,user.maNd,'XacNhanBaoVe',maDt,
        { trangThai:topic.trangThai },{ trangThai:TrangThaiDeTai.DuDKBaoVe, tieuChi:checklist.tieuChi.map(e=>e.id) });
      return { maDt: topic.maDt, maHv: topic.maHv, tenDt: topic.tenDt, trangThai: TrangThaiDeTai.DuDKBaoVe };
    });
  }

  private requireEditable(topic: DeTai) {
    if (!isEditable(topic)) {
      throw new BadRequestException('Chỉ cập nhật minh chứng khi học viên đang học và đề tài đang chuẩn bị bảo vệ');
    }
  }

  private requireApplicableType(topic: DeTai, type: LoaiMinhChungBaoVe) {
    if (doctoralEvidence.includes(type) && topic.hocVien.trinhDo !== TrinhDo.TienSi) {
      throw new BadRequestException('Minh chứng này chỉ áp dụng cho hồ sơ tiến sĩ');
    }
  }
}
