import { recordDecision } from '../common/academic-audit';
import { doctoralLimit } from '../common/advisors';
import { doctoralClock } from '../common/doctoral-plan';
import { validateProgrammeChange } from '../common/programme-change';
import { validateDoctoralPlan } from '../common/doctoral-plan';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, DataSource, In, Not, QueryFailedError, Repository } from 'typeorm';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { GiangVien } from '../users/entities/giang-vien.entity';
import { DonTuyenSinh } from './entities/don-tuyen-sinh.entity';
import { HoSoHocVienDto } from './dto/ho-so-hoc-vien.dto';
import { HoSoGiangVienDto } from './dto/ho-so-giang-vien.dto';
import { CapDanhGia, LoaiMinhChungBaoVe, TrangThaiDeTai, TrangThaiDonTuyenSinh, TrangThaiHocVien, TrinhDo, VaiTro } from '../common/enums';
import { NotificationService } from '../notification/notification.service';

import { NguoiDung } from '../users/entities/nguoi-dung.entity';
import { UploadService } from '../upload/upload.service';
import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { DoiChieuTotNghiepDto, GhiNhanTotNghiepDto, XacNhanNhapHocDto } from './dto/quyet-dinh-hoc-vu.dto';
import { ChuyenNganh } from '../users/entities/chuyen-nganh.entity';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { HoiDong } from '../hoi-dong/entities/hoi-dong.entity';
import { DefenseReadinessService } from '../de-tai/defense-readiness.service';
import { DonHocVu } from '../don-hoc-vu/entities/don-hoc-vu.entity';
import { leaveDuration, loadLeaveHistory } from '../don-hoc-vu/leave-duration';

const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' });

export class NopDonTuyenSinhDto {
  @IsString()
  @Length(2, 150)
  hoTen: string;

  @IsEmail()
  @MaxLength(150)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  soDienThoai?: string;

  @IsOptional()
  @IsDateString()
  ngaySinh?: string;

  @IsEnum(TrinhDo)
  trinhDoDangKy: TrinhDo;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  chuyenNganhDangKy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bangTotNghiepUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bangTiengAnhUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  lyLichKhoaHocUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  ghiChuThem?: string;
}

@Injectable()
export class HoSoService {
  constructor(
    @InjectRepository(HocVien)
    private readonly hocVienRepo: Repository<HocVien>,
    @InjectRepository(GiangVien)
    private readonly giangVienRepo: Repository<GiangVien>,
    @InjectRepository(DonTuyenSinh)
    private readonly donTuyenSinhRepo: Repository<DonTuyenSinh>,
    @InjectRepository(NguoiDung)
    private readonly nguoiDungRepo: Repository<NguoiDung>,
    private readonly notificationService: NotificationService,
    private readonly uploads: UploadService,
    private readonly dataSource: DataSource,
    private readonly readiness: DefenseReadinessService,
  ) {}

  async hoanThienHocVien(userId: string, dto: HoSoHocVienDto, userRole?: string) {
    if (dto.anhDaiDienUrl) await this.uploads.requireOwnedFile(dto.anhDaiDienUrl, userId);
    const existingMshv = await this.hocVienRepo.findOne({ where: { mshv: dto.mshv } });
    if (existingMshv && existingMshv.maHv !== userId) {
      throw new ConflictException('Mã số học viên đã tồn tại trong hệ thống');
    }

    const hv = await this.hocVienRepo.findOne({ where: { maHv: userId } });
    if (!hv) {
      throw new BadRequestException('Phòng đào tạo cần xác lập hồ sơ học viên trước');
    }
    if (hv.mshv && userRole !== 'Admin' && dto.mshv && dto.mshv !== hv.mshv) {
      throw new ConflictException('Mã số học viên đã được cấp chính thức, chỉ Quản trị viên mới có quyền thay đổi.');
    }
    // Update only profile fields: a concurrent graduation or leave decision owns the academic status.
    const patch: Partial<HocVien> = {};
    for (const field of ['ngaySinh', 'gioiTinh', 'soCccd', 'diaChi', 'bangCapDauVao', 'hinhThucDaoTao',
      'coQuanCongTac', 'ngoaiNgu', 'huongNghienCuu', 'anhDaiDienUrl'] as const) {
      if (dto[field] !== undefined) patch[field] = dto[field];
    }
    if (userRole === 'Admin' || !hv.mshv) {
      patch.mshv = dto.mshv;
      patch.trinhDo = dto.trinhDo;
      patch.maChuyenNganh = dto.maChuyenNganh;
      if (dto.ngayNhapHoc !== undefined) patch.ngayNhapHoc = dto.ngayNhapHoc;
      if (dto.khoaHoc) patch.khoaHoc = dto.khoaHoc;
    }

    await this.dataSource.transaction(async manager => {
      if (Object.keys(patch).length) {
        await validateProgrammeChange(manager, userId, patch);
        await manager.update(HocVien, userId, patch);
      }
      if (dto.soDienThoai !== undefined) await manager.update(NguoiDung, userId, { sdt: dto.soDienThoai });
    });
    return this.getHoSoHocVien(userId);
  }

  async hoanThienGiangVien(userId: string, dto: HoSoGiangVienDto, userRole?: string) {
    return this.dataSource.transaction(async manager => {
      const gv = await manager.findOne(GiangVien, { where: { maGv: userId }, lock: { mode: 'pessimistic_write' } });
      if (!gv) throw new BadRequestException('Phòng đào tạo cần tạo hồ sơ giảng viên trước.');
      if (userRole !== 'Admin' && ((dto.hocHam !== undefined && dto.hocHam !== gv.hocHam) ||
          (dto.hocVi !== undefined && dto.hocVi !== gv.hocVi))) {
        throw new ConflictException('Thay đổi học hàm, học vị cần được phòng đào tạo xác nhận.');
      }
      if (dto.hocHam !== undefined) gv.hocHam = dto.hocHam;
      if (dto.hocVi !== undefined) gv.hocVi = dto.hocVi;
      if (dto.chuyenMon !== undefined) gv.chuyenMon = dto.chuyenMon;
      if (Number(gv.soNcsDangHd) > doctoralLimit(gv.hocHam,gv.hocVi)) {
        throw new ConflictException('Tải hướng dẫn hiện tại vượt định mức mới.');
      }
      return manager.save(GiangVien,gv);
    });
  }

  async getHoSoHocVien(userId: string) {
    const hv = await this.hocVienRepo.createQueryBuilder('hv')
      .leftJoinAndSelect('hv.nguoiDung', 'nd')
      .leftJoinAndSelect('hv.chuyenNganh', 'cn')
      .addSelect(['hv.soCccd', 'hv.diaChi', 'hv.fileQuyetDinhTotNghiep'])
      .where('hv.maHv = :userId', { userId }).getOne();
    if (!hv) throw new NotFoundException('Chưa có thông tin hồ sơ học viên');
    const history = await loadLeaveHistory(this.dataSource.getRepository(DonHocVu), [userId]);
    const today = localDate.format(new Date());
    const thoiHan = hv.trinhDo === TrinhDo.TienSi && (hv.ngayCongNhan || hv.ngayNhapHoc) ? doctoralClock(hv,today) : undefined;
    return { ...hv, thoiHan, ...leaveDuration(hv, history.get(userId), today) };
  }

  async getHoSoGiangVien(userId: string) {
    const gv = await this.giangVienRepo.findOne({
      where: { maGv: userId },
      relations: ['nguoiDung'],
    });
    if (!gv) throw new NotFoundException('Chưa có thông tin hồ sơ giảng viên');
    return gv;
  }

  async nopDonTuyenSinh(maNd: string, dto: NopDonTuyenSinhDto): Promise<DonTuyenSinh> {
    const majorName = dto.chuyenNganhDangKy?.trim();
    if (!majorName || !dto.bangTotNghiepUrl?.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('Cần chọn chuyên ngành và đính kèm bằng tốt nghiệp PDF');
    }
    const saved = await this.dataSource.transaction(async (manager) => {
      const account = await manager.findOne(NguoiDung, { where: { maNd }, lock: { mode: 'pessimistic_write' } });
      if (!account || account.vaiTro !== VaiTro.HocVien || account.email.toLowerCase() !== dto.email.toLowerCase()) {
        throw new BadRequestException('Email dự tuyển phải trùng với email tài khoản đang đăng nhập');
      }
      if (await manager.existsBy(HocVien, { maHv: maNd })) {
        throw new ConflictException('Tài khoản đã có hồ sơ học viên');
      }
      if (!await manager.existsBy(ChuyenNganh, { tenCn: majorName, trinhDoDaoTao: dto.trinhDoDangKy })) {
        throw new BadRequestException('Chuyên ngành dự tuyển không thuộc trình độ đã chọn');
      }
      const repo = manager.getRepository(DonTuyenSinh);
      if (await repo.existsBy({ maNd, trangThai: In([
        TrangThaiDonTuyenSinh.ChoDuyet, TrangThaiDonTuyenSinh.DaDuyet, TrangThaiDonTuyenSinh.DaNhapHoc,
      ]) })) throw new ConflictException('Tài khoản đã có hồ sơ tuyển sinh đang xử lý hoặc đã nhập học');

      await Promise.all([
        this.uploads.requireOwnedFile(dto.bangTotNghiepUrl, maNd, manager),
        this.uploads.requireOwnedFile(dto.bangTiengAnhUrl, maNd, manager),
        this.uploads.requireOwnedFile(dto.lyLichKhoaHocUrl, maNd, manager),
      ]);
      return repo.save(repo.create({
        ...dto, maNd, hoTen: account.hoTen, email: account.email, chuyenNganhDangKy: majorName,
        trangThai: TrangThaiDonTuyenSinh.ChoDuyet,
      }));
    });

    if (maNd) {
      try {
        await this.notificationService.create({
          maNdNhan: maNd,
          loaiTb: 'TuyenSinh' as any,
          tieuDe: '📋 Đơn tuyển sinh đã được tiếp nhận',
          noiDung: `Hệ thống đã tiếp nhận đơn dự tuyển ${dto.trinhDoDangKy} chuyên ngành "${dto.chuyenNganhDangKy || 'chưa xác định'}".`,
          maLienQuan: saved.maDon,
        });
      } catch { }
    }

    return saved;
  }

  async getDanhSachDon(
    maNd: string,
    vaiTro: string,
    trangThai?: TrangThaiDonTuyenSinh,
  ): Promise<DonTuyenSinh[]> {
    const where: any = {};
    if (vaiTro !== 'Admin') {
      where.maNd = maNd;
    }
    if (trangThai) {
      where.trangThai = trangThai;
    }
    return this.donTuyenSinhRepo.find({
      where,
      order: { ngayNop: 'DESC' },
    });
  }

  async getDonById(maDon: string, maNd: string, vaiTro: string): Promise<DonTuyenSinh> {
    const don = await this.donTuyenSinhRepo.findOne({ where: { maDon } });
    if (!don) throw new NotFoundException('Không tìm thấy đơn tuyển sinh');
    if (vaiTro !== 'Admin' && don.maNd !== maNd) {
      throw new ForbiddenException('Bạn không có quyền xem đơn này');
    }
    return don;
  }

  async duyetDon(
    maDon: string,
    adminId: string,
    fileQuyetDinhUrl?: string,
    ghiChuAdmin?: string,
  ): Promise<DonTuyenSinh> {
    if (typeof fileQuyetDinhUrl !== 'string' || !fileQuyetDinhUrl.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('Cần đính kèm tệp PDF của quyết định trúng tuyển');
    }
    const don = await this.donTuyenSinhRepo.findOne({ where: { maDon } });
    if (!don) throw new NotFoundException('Không tìm thấy đơn tuyển sinh');

    if (don.trangThai !== TrangThaiDonTuyenSinh.ChoDuyet) {
      throw new BadRequestException(
        `Đơn đang ở trạng thái "${don.trangThai}", không thể duyệt lại.`,
      );
    }

    don.trangThai = TrangThaiDonTuyenSinh.DaDuyet;
    don.ghiChuAdmin = ghiChuAdmin;
    don.maAdminKy = adminId;
    don.ngayKyDuyet = new Date();

    if (fileQuyetDinhUrl) {
      await this.uploads.requireOwnedFile(fileQuyetDinhUrl, adminId);
      don.fileQuyetDinhUrl = fileQuyetDinhUrl;
      don.hashQuyetDinh = await this.uploads.sha256(fileQuyetDinhUrl);
    }

    const result = await this.donTuyenSinhRepo.update({ maDon, trangThai: TrangThaiDonTuyenSinh.ChoDuyet }, {
      trangThai: don.trangThai, ghiChuAdmin: don.ghiChuAdmin, maAdminKy: adminId, ngayKyDuyet: don.ngayKyDuyet,
      fileQuyetDinhUrl: don.fileQuyetDinhUrl, hashQuyetDinh: don.hashQuyetDinh,
    });
    if (!result.affected) throw new ConflictException('Đơn vừa được xử lý');

    if (don.maNd) {
      try {
        await this.notificationService.notifyTuyenSinhResult(don.maNd, 'DaDuyet', maDon);
      } catch { }
    }

    return don;
  }

  async tuChoiDon(maDon: string, adminId: string, lyDo: string): Promise<DonTuyenSinh> {
    if (typeof lyDo !== 'string' || !lyDo.trim() || lyDo.length > 4000) {
      throw new BadRequestException('Lý do từ chối phải có nội dung và tối đa 4000 ký tự');
    }
    const don = await this.donTuyenSinhRepo.findOne({ where: { maDon } });
    if (!don) throw new NotFoundException('Không tìm thấy đơn tuyển sinh');

    if (don.trangThai !== TrangThaiDonTuyenSinh.ChoDuyet) {
      throw new BadRequestException(
        `Đơn đang ở trạng thái "${don.trangThai}", không thể từ chối.`,
      );
    }

    don.trangThai = TrangThaiDonTuyenSinh.TuChoi;
    don.ghiChuAdmin = lyDo.trim();
    don.maAdminKy = adminId;
    don.ngayKyDuyet = new Date();

    const result = await this.donTuyenSinhRepo.update({ maDon, trangThai: TrangThaiDonTuyenSinh.ChoDuyet }, {
      trangThai: don.trangThai, ghiChuAdmin: don.ghiChuAdmin, maAdminKy: adminId, ngayKyDuyet: don.ngayKyDuyet,
    });
    if (!result.affected) throw new ConflictException('Đơn vừa được xử lý');

    if (don.maNd) {
      try {
        await this.notificationService.notifyTuyenSinhResult(don.maNd, 'TuChoi', maDon);
      } catch { }
    }

    return don;
  }

  async xacNhanNhapHoc(maDon: string, dto: XacNhanNhapHocDto = {}): Promise<DonTuyenSinh> {
    let saved: DonTuyenSinh;
    try {
      saved = await this.dataSource.transaction(async (manager) => {
        const don = await manager.findOne(DonTuyenSinh, { where: { maDon }, lock: { mode: 'pessimistic_write' } });
        if (!don) throw new NotFoundException('Không tìm thấy đơn tuyển sinh');
        if (don.trangThai !== TrangThaiDonTuyenSinh.DaDuyet || !don.maNd) {
          throw new BadRequestException('Cần đơn đã được phê duyệt và có tài khoản dự tuyển');
        }
        const account = await manager.findOne(NguoiDung, { where: { maNd: don.maNd }, lock: { mode: 'pessimistic_write' } });
        if (account?.vaiTro !== VaiTro.HocVien) throw new BadRequestException('Tài khoản dự tuyển không còn hợp lệ');
        const existing = await manager.findOne(HocVien, { where: { maHv: don.maNd }, lock: { mode: 'pessimistic_write' } });
        if (existing && (existing.trinhDo !== don.trinhDoDangKy || existing.trangThai !== TrangThaiHocVien.DangHoc)) {
          throw new ConflictException('Tài khoản đã có hồ sơ học viên khác trình độ hoặc đã ngừng học');
        }
        const mshv = dto.mshv?.trim() || existing?.mshv;
        const maChuyenNganh = dto.maChuyenNganh ?? existing?.maChuyenNganh;
        const khoaHoc = dto.khoaHoc?.trim() || existing?.khoaHoc;
        const ngayNhapHoc = dto.ngayNhapHoc || existing?.ngayNhapHoc;
        const ngayThongBaoTuyenSinh = dto.ngayThongBaoTuyenSinh ?? existing?.ngayThongBaoTuyenSinh;
        if (!mshv || !maChuyenNganh || !khoaHoc || !ngayNhapHoc) {
          throw new BadRequestException('Nhập mã học viên, chuyên ngành, khóa và ngày nhập học');
        }
        if (ngayNhapHoc > localDate.format(new Date())) throw new BadRequestException('Ngày nhập học không được ở tương lai');
        if (ngayThongBaoTuyenSinh && ngayThongBaoTuyenSinh > ngayNhapHoc) {
          throw new BadRequestException('Ngày thông báo tuyển sinh phải trước hoặc trùng ngày nhập học');
        }
        if (existing && (existing.mshv !== mshv ||
          (existing.ngayThongBaoTuyenSinh && existing.ngayThongBaoTuyenSinh !== ngayThongBaoTuyenSinh) ||
          (existing.maChuyenNganh != null && existing.maChuyenNganh !== maChuyenNganh) ||
          (existing.khoaHoc && existing.khoaHoc !== khoaHoc) ||
          (existing.ngayNhapHoc && existing.ngayNhapHoc !== ngayNhapHoc))) {
          throw new ConflictException('Thông tin nhập học khác hồ sơ hiện có');
        }
        const major = await manager.findOneBy(ChuyenNganh, { maCn: maChuyenNganh });
        if (major?.trinhDoDaoTao !== don.trinhDoDangKy) {
          throw new BadRequestException('Chuyên ngành không thuộc trình độ của đơn tuyển sinh');
        }
        if (don.chuyenNganhDangKy && major.tenCn !== don.chuyenNganhDangKy.trim()) {
          throw new BadRequestException('Chuyên ngành nhập học phải khớp hồ sơ trúng tuyển');
        }
        const training = don.trinhDoDangKy === TrinhDo.TienSi
          ? validateDoctoralPlan({ ...dto, ngayNhapHoc, ngayThongBaoTuyenSinh }, localDate.format(new Date()))
          : { thangChuanThacSi: dto.thangChuanThacSi };
        if (existing) {
          await manager.update(HocVien, don.maNd, { ...training, maChuyenNganh, khoaHoc, ngayNhapHoc, ngayThongBaoTuyenSinh });
        } else {
          await manager.insert(HocVien, {
            ...training, maHv: don.maNd, mshv, trinhDo: don.trinhDoDangKy, maChuyenNganh, khoaHoc, ngayNhapHoc, ngayThongBaoTuyenSinh,
            ngaySinh: don.ngaySinh, trangThai: TrangThaiHocVien.DangHoc,
          });
        }
        don.trangThai = TrangThaiDonTuyenSinh.DaNhapHoc;
        return manager.save(DonTuyenSinh, don);
      });
    } catch (error) {
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505') {
        throw new ConflictException('Mã học viên đã được sử dụng');
      }
      throw error;
    }

    if (saved.maNd) {
      try {
        await this.notificationService.notifyTuyenSinhResult(saved.maNd, 'DaNhapHoc', maDon);
      } catch { }
    }
    return saved;
  }

  async danhSachDoiChieu(actor:string) {
    return this.dataSource.query(`WITH latest AS (
        SELECT DISTINCT ON (ma_dt) ma_dt,ma_hv,nguoi_lap,ngay_lap,trang_thai
        FROM doi_chieu_tot_nghiep ORDER BY ma_dt, ngay_lap DESC,id DESC
      ) SELECT r.ma_dt AS "maDt",h.mshv,r.ngay_lap AS "ngayLap",r.trang_thai AS "trangThai",
        (r.trang_thai='ChoDuyet' AND r.nguoi_lap<>$1) AS "duocDuyet"
        FROM latest r JOIN hoc_vien h ON h.ma_hv=r.ma_hv
        WHERE r.trang_thai IN ('ChoDuyet','TraLai') AND h.trang_thai='DangHoc'
        ORDER BY "duocDuyet" DESC,r.ngay_lap,r.ma_dt`,[actor]);
  }

  async xemDoiChieu(maDt:string, actor:string) {
    const [latest] = await this.dataSource.query(`SELECT d.id,d.trang_thai AS "trangThai",
      d.so_quyet_dinh AS "soQuyetDinh", d.ngay_quyet_dinh::text AS "ngayQuyetDinh",d.file_url AS "fileUrl",
      d.hash_quyet_dinh AS "sha256", n.ho_ten AS "nguoiLap",d.ngay_lap AS "ngayLap",
      d.nhan_xet AS "nhanXet", (d.nguoi_lap <> $2 AND d.trang_thai='ChoDuyet') AS "duocDuyet"
      FROM doi_chieu_tot_nghiep d JOIN nguoi_dung n ON n.ma_nd=d.nguoi_lap
      WHERE ma_dt=$1 ORDER BY ngay_lap DESC,id DESC LIMIT 1`,[maDt,actor]);
    return {phieu:latest ?? null};
  }

  async ghiNhanTotNghiep(maDt: string, dto: GhiNhanTotNghiepDto, adminId: string) {
    const decision = dto.soQuyetDinh.trim();
    if (!decision || !dto.daDoiChieu || !dto.fileUrl.toLowerCase().endsWith('.pdf')) {
      throw new BadRequestException('Cần số quyết định, tệp PDF và xác nhận đã đối chiếu hồ sơ');
    }
    return this.dataSource.transaction(async manager => {
      const {learner,final} = await this.kiemTraTotNghiep(manager,maDt,dto.ngayQuyetDinh,adminId);
      const [pending] = await manager.query(`SELECT id FROM doi_chieu_tot_nghiep
        WHERE ma_hv=$1 AND trang_thai IN ('ChoDuyet','XacNhan')`,[learner.maHv]);
      if (pending) throw new ConflictException('Đã có phiếu đối chiếu tốt nghiệp đang hiệu lực.');
      await this.uploads.requireOwnedFile(dto.fileUrl,adminId,manager);
      const hash = await this.uploads.sha256(dto.fileUrl);
      const [row] = await manager.query(`INSERT INTO doi_chieu_tot_nghiep
        (ma_dt,ma_hv,nguoi_lap,so_quyet_dinh,ngay_quyet_dinh,file_url,hash_quyet_dinh,hash_ban_cuoi)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [maDt,learner.maHv,adminId,decision,dto.ngayQuyetDinh,dto.fileUrl,hash,final.sha256]);
      await recordDecision(manager,adminId,'LapPhieuTotNghiep',learner.maHv,null,
        {id:row.id,maDt,soQuyetDinh:decision,sha256:hash,banCuoi:final.sha256},decision);
      return {id:row.id,trangThai:'ChoDuyet'};
    });
  }

  async doiChieuTotNghiep(maDt: string, dto: DoiChieuTotNghiepDto, actor: string) {
    const note = dto.nhanXet.trim();
    if (note.length < 8) throw new BadRequestException('Cần ghi rõ căn cứ đối chiếu, tối thiểu 8 ký tự.');
    return this.dataSource.transaction(async manager => {
      const [row] = await manager.query(`SELECT *,ngay_quyet_dinh::text AS ngay
        FROM doi_chieu_tot_nghiep WHERE id=$1 AND ma_dt=$2 FOR UPDATE`,[dto.id,maDt]);
      if (!row || row.trang_thai!=='ChoDuyet') throw new ConflictException('Phiếu đã được xử lý hoặc không còn hiệu lực.');
      if (row.nguoi_lap === actor) throw new ForbiddenException('Cần tài khoản cán bộ khác đối chiếu phiếu.');
      const before = {id:row.id,nguoiLap:row.nguoi_lap,trangThai:row.trang_thai};
      if (dto.ketQua==='XacNhan') {
        const {learner,final} = await this.kiemTraTotNghiep(manager,maDt,row.ngay,actor);
        await this.uploads.requireOwnedFile(row.file_url,row.nguoi_lap,manager);
        if (learner.maHv!==row.ma_hv || final.sha256!==row.hash_ban_cuoi ||
            await this.uploads.sha256(row.file_url)!==row.hash_quyet_dinh) {
          throw new ConflictException('Hồ sơ thay đổi sau khi lập phiếu. Cần trả lại để đối chiếu.');
        }
        await manager.update(HocVien, learner.maHv, {
          trangThai: TrangThaiHocVien.TotNghiep, soQuyetDinhTotNghiep: row.so_quyet_dinh,
          ngayQuyetDinhTotNghiep: row.ngay, fileQuyetDinhTotNghiep: row.file_url, maNguoiGhiNhanTotNghiep: actor,
        });
        await recordDecision(manager,actor,'TotNghiep',learner.maHv,{...before,trangThai:learner.trangThai},
          {trangThai:TrangThaiHocVien.TotNghiep,maDt,soQuyetDinh:row.so_quyet_dinh,ngayQuyetDinh:row.ngay,
            sha256:row.hash_quyet_dinh,id:row.id,nguoiLap:row.nguoi_lap},note);
      } else {
        await recordDecision(manager,actor,'TraPhieuTotNghiep',row.ma_hv,before,{maDt,id:row.id,trangThai:'TraLai'},note);
      }
      await manager.query(`UPDATE doi_chieu_tot_nghiep SET trang_thai=$2,nguoi_duyet=$3,ngay_duyet=now(),nhan_xet=$4
        WHERE id=$1`,[row.id,dto.ketQua,actor,note]);
      return {maHv:row.ma_hv,id:row.id,trangThai:dto.ketQua};
    });
  }

  private async kiemTraTotNghiep(manager:EntityManager, maDt:string, ngay:string, adminId:string) {
    if (ngay > localDate.format(new Date())) throw new BadRequestException('Ngày quyết định không được ở tương lai');
    const owner = await manager.findOneBy(DeTai, { maDt });
    if (!owner) throw new NotFoundException('Không tìm thấy đề tài');
    const learner = await manager.findOne(HocVien, {
      where: { maHv: owner.maHv }, lock: { mode: 'pessimistic_write' },
    });
    const topic = await manager.findOne(DeTai, { where: { maDt }, lock: { mode: 'pessimistic_write' } });
    if (learner?.trangThai !== TrangThaiHocVien.DangHoc || topic?.trangThai !== TrangThaiDeTai.DaBaoVe) {
      throw new BadRequestException('Cần học viên đang học và đề tài đã bảo vệ đạt');
    }
    if (await manager.existsBy(DeTai, {maHv: owner.maHv, maDt: Not(maDt), trangThai: Not(TrangThaiDeTai.TuChoi)})) {
      throw new BadRequestException('Cần xử lý đề tài khác còn hiệu lực trước khi ghi nhận tốt nghiệp.');
    }
    const council = await manager.findOneBy(HoiDong, {
      maDt, capDanhGia: CapDanhGia.CapTruong, ketQua: In(['Thông qua', 'Đạt yêu cầu cấp bằng']),
    });
    if (!council?.ngayBaoVe || ngay < localDate.format(council.ngayBaoVe)) {
      throw new BadRequestException('Cần kết quả hội đồng đạt và ngày quyết định từ ngày bảo vệ trở đi');
    }
    learner.chuyenNganh = learner.maChuyenNganh
      ? (await manager.findOneBy(ChuyenNganh, { maCn: learner.maChuyenNganh })) ?? undefined : undefined;
    topic.hocVien = learner;
    const checklist = await this.readiness.build(topic, { maNd: adminId, vaiTro: VaiTro.Admin }, manager);
    if (checklist.tieuChi.some((item) => ['HocPhan', LoaiMinhChungBaoVe.NgoaiNgu].includes(item.id) && !item.dat)) {
      throw new BadRequestException('Cần hoàn thành học phần và có minh chứng ngoại ngữ được duyệt');
    }
    const [final]=await manager.query("SELECT sha256,file_url,ngay_duyet FROM ban_sau_bao_ve WHERE ma_dt=$1 AND ket_qua='DaDuyet'",[maDt]);
    if (!final || ngay < localDate.format(final.ngay_duyet) || await this.uploads.sha256(final.file_url)!==final.sha256) {
      throw new BadRequestException('Cần bản cuối đúng tệp đã duyệt và quyết định từ ngày duyệt bản cuối trở đi.');
    }
    return {learner,final};
  }

  async verifyQuyetDinhHash(don: DonTuyenSinh): Promise<boolean> {
    if (!don.hashQuyetDinh || !don.fileQuyetDinhUrl) return false;
    try {
      return await this.uploads.sha256(don.fileQuyetDinhUrl) === don.hashQuyetDinh;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) return false;
      throw error;
    }
  }
}
