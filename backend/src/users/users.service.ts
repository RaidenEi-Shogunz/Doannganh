import { dateInVietnam } from '../common/academic-dates';
import { databaseIdPattern } from '../common/database-id';
import { doctoralLimit, MASTER_LIMIT } from '../common/advisors';
import { validateProgrammeChange } from '../common/programme-change';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { NguoiDung } from './entities/nguoi-dung.entity';
import { HocVien } from './entities/hoc-vien.entity';
import { GiangVien } from './entities/giang-vien.entity';
import { NhatKyThaoTac } from './entities/nhat-ky-thao-tac.entity';
import {
  KetQuaThaoTac,
  TrangThaiDeTai,
  TrangThaiHocVien,
  TrangThaiTaiKhoan,
  TrinhDo,
  VaiTro,
} from '../common/enums';
import { AccountAccessDto, CreateUserDto, UpdateUserDto } from './dto';

export interface ExtendedUserView {
  maNd: string;
  hoTen: string;
  email: string;
  vaiTro: VaiTro;
  trangThai: TrangThaiTaiKhoan;
  daTotNghiep: boolean;
  soDienThoai?: string;
  ngayTao: string;
  mshv?: string;
  trinhDo?: TrinhDo;
  chuyenNganh?: string;
  khoaHoc?: string;
  gvhd?: string;
  hocHam?: string;
  hocVi?: string;
  khoa?: string;
  ncsDangHuongDan?: number;
  hanMucToiDa?: number;
}

export interface AuditActor {
  maNd: string;
  hoTen: string;
  vaiTro: VaiTro | string;
  ip?: string;
}

const VAI_TRO_LABEL: Record<string, string> = {
  HocVien: 'Học viên / NCS',
  GiangVien: 'Giảng viên hướng dẫn',
  Admin: 'Quản trị viên Đào tạo SĐH',
};

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(NguoiDung)
    private readonly nguoiDungRepo: Repository<NguoiDung>,
    @InjectRepository(HocVien)
    private readonly hocVienRepo: Repository<HocVien>,
    @InjectRepository(GiangVien)
    private readonly giangVienRepo: Repository<GiangVien>,
    @InjectRepository(NhatKyThaoTac)
    private readonly nhatKyRepo: Repository<NhatKyThaoTac>,
    private readonly dataSource: DataSource,
  ) {}

  async findByEmail(email: string, includePassword = false): Promise<NguoiDung | null> {
    const query = this.nguoiDungRepo.createQueryBuilder('nguoiDung').setFindOptions({
      where: { email },
      relations: ['hocVien', 'giangVien'],
    });
    if (includePassword) query.addSelect('nguoiDung.matKhauHash');
    return query.getOne();
  }

  async findById(maNd: string): Promise<NguoiDung | null> {
    return this.nguoiDungRepo.findOne({
      where: { maNd },
      relations: ['hocVien', 'giangVien', 'hocVien.chuyenNganh'],
    });
  }

  async findAll(): Promise<Omit<NguoiDung, 'matKhauHash'>[]> {
    const users = await this.nguoiDungRepo.find({
      relations: ['hocVien', 'giangVien', 'hocVien.chuyenNganh'],
      order: { ngayTao: 'DESC' },
    });
    return users.map(({ matKhauHash, ...rest }) => rest as any);
  }

  async create(data: Partial<NguoiDung>): Promise<NguoiDung> {
    const user = this.nguoiDungRepo.create(data);
    return this.nguoiDungRepo.save(user);
  }

  async endSessions(maNd:string, phienDangNhap:number) {
    // The session revision is read-only in entity saves. Only logout and the
    // account trigger may advance it. A delayed logout must leave newer sessions alone.
    await this.nguoiDungRepo.query(
      'UPDATE nguoi_dung SET phien_dang_nhap = phien_dang_nhap + 1 WHERE ma_nd = $1 AND phien_dang_nhap = $2',
      [maNd, phienDangNhap],
    );
  }

  async upgradeLegacyPassword(maNd: string, previous: string, matKhauHash: string) {
    const result = await this.nguoiDungRepo.createQueryBuilder().update()
      .set({ matKhauHash }).where({ maNd, matKhauHash: previous })
      .returning('phien_dang_nhap').execute();
    return result.affected ? { phienDangNhap: Number(result.raw[0].phien_dang_nhap) } : null;
  }

  static tinhHanMucHuongDan(hocHam?: string, hocVi?: string): number {
    return doctoralLimit(hocHam, hocVi);
  }

  async academicHistory(key?: string) {
    return this.dataSource.query(
      `SELECT l.id,l.loai,l.doi_tuong AS "doiTuong",l.truoc,l.sau,l.ly_do AS "lyDo",l.luc,
       COALESCE(n.ho_ten, 'Tài khoản đã lưu trữ') AS "nguoiThucHien" FROM lich_su_hoc_vu l
       LEFT JOIN nguoi_dung n ON l.nguoi_thuc_hien=n.ma_nd
       WHERE ($1::text IS NULL OR l.doi_tuong=$1) ORDER BY l.id DESC LIMIT 100`, [key || null],
    );
  }

  async findAllExtended(): Promise<ExtendedUserView[]> {
    const users = await this.nguoiDungRepo.find({
      relations: ['hocVien', 'hocVien.chuyenNganh', 'giangVien'],
      order: { ngayTao: 'DESC' },
    });

    const gvhdRows = await this.dataSource
      .createQueryBuilder()
      .select('dt.ma_hv', 'maHv')
      .addSelect('nd.ho_ten', 'hoTenGvhd')
      .from('de_tai', 'dt')
      .innerJoin('nguoi_dung', 'nd', 'nd.ma_nd = dt.ma_gvhd')
      .where('dt.trang_thai != :huy', { huy: TrangThaiDeTai.TuChoi })
      .getRawMany<{ maHv: string; hoTenGvhd: string }>();
    const gvhdMap = new Map(gvhdRows.map((r) => [r.maHv, r.hoTenGvhd]));

    return users.map((u) => {
      const hv = u.hocVien;
      const gv = u.giangVien;
      return {
        maNd: u.maNd,
        hoTen: u.hoTen,
        email: u.email,
        vaiTro: u.vaiTro,
        trangThai: u.trangThai === TrangThaiTaiKhoan.Locked ? TrangThaiTaiKhoan.Locked : TrangThaiTaiKhoan.Active,
        daTotNghiep: hv?.trangThai === TrangThaiHocVien.TotNghiep,
        soDienThoai: u.sdt,
        ngayTao: (u.ngayTao instanceof Date ? u.ngayTao.toISOString() : String(u.ngayTao)).slice(0, 10),
        mshv: hv?.mshv,
        trinhDo: hv?.trinhDo,
        chuyenNganh: hv?.chuyenNganh?.tenCn,
        khoaHoc: hv?.khoaHoc,
        gvhd: hv ? gvhdMap.get(hv.maHv) : undefined,
        hocHam: gv?.hocHam,
        hocVi: gv?.hocVi,
        khoa: gv?.chuyenMon,
        ncsDangHuongDan: gv ? Number(gv.soNcsDangHd) : undefined,
        hanMucToiDa: gv ? UsersService.tinhHanMucHuongDan(gv.hocHam, gv.hocVi) : undefined,
      };
    });
  }

  async findGiangVienForSelect(): Promise<
    {
      maGv: string;
      hoTen: string;
      hocHam?: string;
      hocVi?: string;
      chuyenMon?: string;
      soNcsDangHd: number;
      soThacSiDangHd: number;
      hanMucThacSi: number;
      hanMucToiDa: number;
      conTrong: number;
    }[]
  > {
    const rows = await this.giangVienRepo.find({
      where: { nguoiDung: { vaiTro: VaiTro.GiangVien, trangThai: TrangThaiTaiKhoan.Active } },
      relations: ['nguoiDung'],
    });

    return rows
      .map((gv) => {
        const hanMuc = UsersService.tinhHanMucHuongDan(gv.hocHam, gv.hocVi);
        const dangHd = Number(gv.soNcsDangHd);
        return {
          maGv: gv.maGv,
          hoTen: gv.nguoiDung?.hoTen || 'Giảng viên',
          hocHam: gv.hocHam,
          hocVi: gv.hocVi,
          chuyenMon: gv.chuyenMon,
          soNcsDangHd: dangHd, soThacSiDangHd: Number(gv.soThacSiDangHd || 0), hanMucThacSi: MASTER_LIMIT,
          hanMucToiDa: hanMuc,
          conTrong: Math.max(0, hanMuc - dangHd),
        };
      })
      .sort((a, b) => a.hoTen.localeCompare(b.hoTen, 'vi'));
  }

  async createUser(dto: CreateUserDto, actor?: AuditActor): Promise<ExtendedUserView & { matKhauKhoiTao?: string }> {
    const existed = await this.nguoiDungRepo.findOne({ where: { email: dto.email } });
    if (existed) {
      throw new ConflictException(`Email ${dto.email} đã được sử dụng bởi một tài khoản khác`);
    }
    if (dto.vaiTro === VaiTro.HocVien && !dto.mshv) {
      throw new BadRequestException('Tài khoản học viên/NCS bắt buộc phải có Mã số học viên (MSHV)');
    }

    if (dto.matKhau && Buffer.byteLength(dto.matKhau, 'utf8') > 72) {
      throw new BadRequestException('Mật khẩu vượt giới hạn 72 byte');
    }
    const matKhauKhoiTao = dto.matKhau ? undefined : randomBytes(18).toString('base64url');
    const matKhauHash = await bcrypt.hash(dto.matKhau || matKhauKhoiTao!, 10);

    const saved = await this.dataSource.transaction(async (manager) => {
      const nd = manager.create(NguoiDung, {
        hoTen: dto.hoTen,
        email: dto.email,
        matKhauHash,
        vaiTro: dto.vaiTro,
        sdt: dto.sdt,
        trangThai: TrangThaiTaiKhoan.Active,
      });
      const nguoiDung = await manager.save(NguoiDung, nd);

      if (dto.vaiTro === VaiTro.HocVien) {
        await manager.save(
          manager.create(HocVien, {
            maHv: nguoiDung.maNd,
            mshv: dto.mshv!,
            trinhDo: dto.trinhDo || TrinhDo.TienSi,
            maChuyenNganh: dto.maChuyenNganh,
            khoaHoc: dto.khoaHoc,
            trangThai: TrangThaiHocVien.DangHoc,
            ngayNhapHoc: dateInVietnam(),
          }),
        );
      } else if (dto.vaiTro === VaiTro.GiangVien) {
        await manager.save(
          manager.create(GiangVien, {
            maGv: nguoiDung.maNd,
            hocHam: dto.hocHam,
            hocVi: dto.hocVi,
            chuyenMon: dto.chuyenMon,
            soNcsDangHd: 0,
          }),
        );
      }
      return nguoiDung;
    });

    await this.ghiNhatKy(
      actor,
      `Thêm tài khoản mới: ${dto.hoTen} (${dto.email}) — Vai trò: ${VAI_TRO_LABEL[dto.vaiTro] || dto.vaiTro}`,
      KetQuaThaoTac.Success,
    );

    return {
      maNd: saved.maNd,
      hoTen: saved.hoTen,
      email: saved.email,
      vaiTro: saved.vaiTro,
      matKhauKhoiTao,
      trangThai: TrangThaiTaiKhoan.Active,
      soDienThoai: saved.sdt,
      daTotNghiep: false,
      ngayTao: dateInVietnam(),
      mshv: dto.mshv,
      trinhDo: dto.trinhDo,
      khoaHoc: dto.khoaHoc,
      hocHam: dto.hocHam,
      hocVi: dto.hocVi,
      khoa: dto.chuyenMon,
      ncsDangHuongDan: dto.vaiTro === VaiTro.GiangVien ? 0 : undefined,
      hanMucToiDa:
        dto.vaiTro === VaiTro.GiangVien
          ? UsersService.tinhHanMucHuongDan(dto.hocHam, dto.hocVi)
          : undefined,
    };
  }

  async importUsers(
    danhSach: CreateUserDto[],
    actor?: AuditActor,
  ): Promise<{ thanhCong: number; thatBai: number; loi: { dong: number; email: string; lyDo: string }[] }> {
    const loi: { dong: number; email: string; lyDo: string }[] = [];
    let thanhCong = 0;

    for (let i = 0; i < danhSach.length; i++) {
      try {
        await this.createUser(danhSach[i], actor);
        thanhCong++;
      } catch (err: any) {
        loi.push({ dong: i + 1, email: danhSach[i]?.email || '', lyDo: err instanceof BadRequestException || err instanceof ConflictException
          ? err.message : 'Không lưu được tài khoản. Kiểm tra dữ liệu và mã học viên.' });
      }
    }

    await this.ghiNhatKy(
      actor,
      `Nhập khẩu danh sách tài khoản từ tệp CSV/Excel: ${thanhCong}/${danhSach.length} dòng thành công`,
      loi.length ? KetQuaThaoTac.Warning : KetQuaThaoTac.Success,
    );

    return { thanhCong, thatBai: loi.length, loi };
  }

  async update(maNd: string, data: UpdateUserDto, actor?: AuditActor): Promise<ExtendedUserView> {
    if (!databaseIdPattern.test(maNd)) throw new BadRequestException('Mã tài khoản không hợp lệ.');
    if (data.vaiTro !== undefined || data.trangThai !== undefined) {
      throw new BadRequestException('Không sửa vai trò hay quyền đăng nhập qua hồ sơ hành chính.');
    }
    maNd = maNd.toLowerCase();
    const user = await this.dataSource.transaction(async manager => {
      const user = await manager.getRepository(NguoiDung).findOne({
        where: { maNd },
        relations: ['hocVien', 'giangVien'],
      });
      if (!user) throw new NotFoundException('Không tìm thấy người dùng');

      if (data.email && data.email !== user.email) {
        const trung = await manager.getRepository(NguoiDung).findOne({ where: { email: data.email } });
        if (trung) throw new ConflictException(`Email ${data.email} đã được sử dụng`);
        user.email = data.email;
      }
      if (data.hoTen) user.hoTen = data.hoTen;
      if (data.sdt !== undefined) user.sdt = data.sdt;
      // Only write profile fields. A concurrent lock must survive saving an older form.
      await manager.update(NguoiDung, maNd, { hoTen: user.hoTen, email: user.email, sdt: user.sdt });

      if (user.hocVien) {
        const profile: Partial<HocVien> = {};
        if (data.mshv) profile.mshv = data.mshv;
        if (data.trinhDo) profile.trinhDo = data.trinhDo;
        if (data.maChuyenNganh !== undefined) profile.maChuyenNganh = data.maChuyenNganh;
        if (data.khoaHoc !== undefined) profile.khoaHoc = data.khoaHoc;
        if (Object.keys(profile).length) {
          await validateProgrammeChange(manager, maNd, profile);
          await manager.update(HocVien, maNd, profile);
        }
      }
      if (user.giangVien) {
        const gv = await manager.findOneOrFail(GiangVien, { where: { maGv: maNd }, lock: { mode: 'pessimistic_write' } });
        if (data.hocHam !== undefined) gv.hocHam = data.hocHam;
        if (data.hocVi !== undefined) gv.hocVi = data.hocVi;
        if (data.chuyenMon !== undefined) gv.chuyenMon = data.chuyenMon;
        if (Number(gv.soNcsDangHd) > doctoralLimit(gv.hocHam, gv.hocVi)) {
          throw new ConflictException('Định mức mới thấp hơn số nghiên cứu sinh đang hướng dẫn.');
        }
        await manager.save(GiangVien, gv);
      }
      return user;
    });
    await this.ghiNhatKy(
      actor,
      `Cập nhật thông tin hành chính của tài khoản: ${user.hoTen} (${user.email})`,
      KetQuaThaoTac.Success,
    );

    return this.findOneExtended(maNd);
  }

  async setAccess(id: string, next: AccountAccessDto['trangThai'], actor: AuditActor) {
    if (!databaseIdPattern.test(id)) throw new BadRequestException('Mã tài khoản không hợp lệ.');
    const maNd = id.toLowerCase();
    if (actor.maNd.toLowerCase() === maNd) {
      throw new BadRequestException('Không thể tự đổi quyền đăng nhập của tài khoản quản trị.');
    }
    await this.dataSource.transaction(async manager => {
      // Always lock both accounts in the same order. Two administrators cannot lock each other out.
      const records = await manager.createQueryBuilder(NguoiDung, 'nd')
        .where('nd.maNd IN (:...ids)', { ids: [maNd, actor.maNd] })
        .orderBy('nd.maNd', 'ASC').setLock('pessimistic_write').getMany();
      const admin = records.find(row => row.maNd === actor.maNd);
      if (admin?.vaiTro !== VaiTro.Admin || admin.trangThai !== TrangThaiTaiKhoan.Active) {
        throw new ForbiddenException('Tài khoản quản trị không còn hoạt động.');
      }
      const user = records.find(row => row.maNd === maNd);
      if (!user) throw new NotFoundException('Không tìm thấy người dùng');
      if (user.trangThai === next) return;
      const locking = next === TrangThaiTaiKhoan.Locked;
      await manager.update(NguoiDung, maNd, { trangThai: next });
      await manager.insert(NhatKyThaoTac, {
        maNd: admin.maNd, hoTen: admin.hoTen, vaiTro: VAI_TRO_LABEL[admin.vaiTro], diaChiIp: actor.ip,
        hanhDong: (locking ? 'Khóa' : 'Mở khóa') + ' tài khoản ' + maNd,
        ketQua: locking ? KetQuaThaoTac.Warning : KetQuaThaoTac.Success,
      });
    });
    return this.findOneExtended(maNd);
  }

  async resetPassword(
    maNd: string,
    supplied?: string,
    actor?: AuditActor,
  ) {
    if (!databaseIdPattern.test(maNd)) throw new BadRequestException('Mã tài khoản không hợp lệ.');
    const newPassword = supplied ?? randomBytes(18).toString('base64url');
    const user = await this.nguoiDungRepo.findOne({ where: { maNd } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const salt = await bcrypt.genSalt(10);
    if (Buffer.byteLength(newPassword, 'utf8') > 72) throw new BadRequestException('Mật khẩu vượt giới hạn 72 byte');
    const matKhauHash = await bcrypt.hash(newPassword, salt);
    await this.nguoiDungRepo.update(maNd, { matKhauHash });

    await this.ghiNhatKy(
      actor,
      `Cấp lại mật khẩu cho tài khoản: ${user.hoTen} (${user.email})`,
      KetQuaThaoTac.Warning,
    );

    return {
      success: true,
      message: 'Đã cấp lại mật khẩu và kết thúc các phiên đăng nhập cũ.',
      ...(!supplied ? { matKhauKhoiTao: newPassword } : {}),
    };
  }

  async findOneExtended(maNd: string): Promise<ExtendedUserView> {
    const all = await this.findAllExtended();
    const found = all.find((u) => u.maNd === maNd);
    if (!found) throw new NotFoundException('Không tìm thấy người dùng');
    return found;
  }

  async ghiNhatKy(
    actor: AuditActor | undefined,
    hanhDong: string,
    ketQua: KetQuaThaoTac = KetQuaThaoTac.Success,
  ): Promise<void> {
    try {
      await this.nhatKyRepo.save(
        this.nhatKyRepo.create({
          maNd: actor?.maNd,
          hoTen: actor?.hoTen || 'Hệ thống tự động',
          vaiTro: VAI_TRO_LABEL[actor?.vaiTro as string] || String(actor?.vaiTro || 'System Bot'),
          hanhDong,
          diaChiIp: actor?.ip || '127.0.0.1',
          ketQua,
        }),
      );
    } catch (err: any) {
      this.logger.warn('Không ghi được nhật ký thao tác.');
    }
  }

  async getNhatKy(limit = 100): Promise<NhatKyThaoTac[]> {
    return this.nhatKyRepo.find({
      order: { thoiGian: 'DESC' },
      take: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 500) : 100,
    });
  }

  async getThongKe(): Promise<{
    tongSo: number;
    soNcs: number;
    soHocVienThacSi: number;
    soGiangVien: number;
    soQuanTri: number;
    soTaiKhoanBiKhoa: number;
  }> {
    const rows = await this.dataSource
      .createQueryBuilder()
      .select('nd.vai_tro', 'vaiTro')
      .addSelect('nd.trang_thai', 'trangThai')
      .addSelect('hv.trinh_do', 'trinhDo')
      .addSelect('COUNT(*)', 'soLuong')
      .from('nguoi_dung', 'nd')
      .leftJoin('hoc_vien', 'hv', 'hv.ma_hv = nd.ma_nd')
      .groupBy('nd.vai_tro')
      .addGroupBy('nd.trang_thai')
      .addGroupBy('hv.trinh_do')
      .getRawMany<{ vaiTro: string; trangThai: string; trinhDo: string; soLuong: string }>();

    const tk = { tongSo: 0, soNcs: 0, soHocVienThacSi: 0, soGiangVien: 0, soQuanTri: 0, soTaiKhoanBiKhoa: 0 };
    for (const r of rows) {
      const n = Number(r.soLuong);
      tk.tongSo += n;
      if (r.trangThai === TrangThaiTaiKhoan.Locked) tk.soTaiKhoanBiKhoa += n;
      if (r.vaiTro === VaiTro.GiangVien) tk.soGiangVien += n;
      else if (r.vaiTro === VaiTro.Admin) tk.soQuanTri += n;
      else if (r.vaiTro === VaiTro.HocVien) {
        if (r.trinhDo === TrinhDo.TienSi) tk.soNcs += n;
        else tk.soHocVienThacSi += n;
      }
    }
    return tk;
  }
}
