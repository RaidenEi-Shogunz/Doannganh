import { semesterAliases, semesterOrder, semesterResults, weightedGrade } from './semester-results';
import { requireActiveLecturers, supervisesLearner } from '../common/academic-access';
import { dateInVietnam } from '../common/academic-dates';
import { TERM_CREDIT_LIMIT } from './registration-policy';
import { recordDecision } from '../common/academic-audit';
import { MinhChungBaoVe } from '../de-tai/entities/minh-chung-bao-ve.entity';
import { LoaiMinhChungBaoVe, TrangThaiMinhChung, TrangThaiTaiKhoan } from '../common/enums';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
import { courseGrade } from './course-grade';
import { evaluateCourseRequirements, getCohortCurriculum } from './course-requirements';
import { NguoiDung } from '../users/entities/nguoi-dung.entity';
import { NotificationService } from '../notification/notification.service';
import { LoaiThongBao, TrangThaiDeTai, VaiTro } from '../common/enums';
import { MonHoc } from './entities/mon-hoc.entity';
import { DangKyMonHoc } from './entities/dangky-monhoc.entity';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { MoLopDto, CreateMonHocDto, DangKyMonHocDto, CapNhatDiemDto, PhanCongGiangDayDto } from './dto';
import { TrangThaiDangKy, TrangThaiHocVien } from '../common/enums';
import { PhanCongGiangDay } from './entities/phan-cong-giang-day.entity';
import { GiangVien } from '../users/entities/giang-vien.entity';
import { DeTai } from '../de-tai/entities/de-tai.entity';

type CourseMutation = DangKyMonHoc & { canhBaoThongBao?: string };
type CourseActor = { maNd: string; vaiTro: VaiTro };

@Injectable()
export class MonHocService {
  private readonly logger = new Logger(MonHocService.name);
  constructor(
    @InjectRepository(MonHoc)
    private readonly monHocRepo: Repository<MonHoc>,
    @InjectRepository(DangKyMonHoc)
    private readonly dangKyRepo: Repository<DangKyMonHoc>,
    @InjectRepository(HocVien)
    private readonly hocVienRepo: Repository<HocVien>,
    @InjectRepository(NguoiDung)
    private readonly nguoiDungRepo: Repository<NguoiDung>,
    private readonly notificationService: NotificationService,
    private readonly dataSource: DataSource,
  ) {}

  async kiemTraQuyenXemBangDiem(maHv: string, user: CourseActor) {
    if (user.vaiTro !== VaiTro.GiangVien) return;
    const isSupervisor = await supervisesLearner(this.dataSource.getRepository(DeTai), maHv, user.maNd);
    if (!isSupervisor) throw new ForbiddenException('Bạn chỉ được xem bảng điểm của học viên mình hướng dẫn');
  }

  async phanCongGiangDay(dto: PhanCongGiangDayDto) {
    if (!await this.monHocRepo.existsBy({ maMh: dto.maMh })) {
      throw new NotFoundException('Không tìm thấy học phần');
    }
    await this.dataSource.transaction(async manager => {
      await requireActiveLecturers(manager, [dto.maGv]);
      if (!await manager.existsBy(GiangVien, { maGv: dto.maGv })) {
        throw new NotFoundException('Không tìm thấy giảng viên');
      }
      const terms = semesterAliases(dto.hocKyNamHoc);
      const repo = manager.getRepository(PhanCongGiangDay);
      if (await repo.existsBy({ maMh: dto.maMh, maGv: dto.maGv, hocKyNamHoc: In(terms) })) return;
      await repo.createQueryBuilder().insert().values({ ...dto, hocKyNamHoc: terms[0] }).orIgnore().execute();
    });
  }

  async huyPhanCongGiangDay(dto: PhanCongGiangDayDto) {
    await this.dataSource.getRepository(PhanCongGiangDay).delete({
      maMh: dto.maMh, maGv: dto.maGv, hocKyNamHoc: In(semesterAliases(dto.hocKyNamHoc)),
    });
  }

  async danhSachPhanCong(user: CourseActor) {
    const query = this.dataSource.getRepository(PhanCongGiangDay).createQueryBuilder('pc')
      .innerJoinAndSelect('pc.monHoc', 'mh')
      .innerJoin('pc.giangVien', 'gv')
      .innerJoin('gv.nguoiDung', 'nd')
      .addSelect('nd.hoTen', 'hoTen')
      .orderBy('pc.hocKyNamHoc', 'DESC')
      .addOrderBy('mh.tenMh', 'ASC');
    if (user.vaiTro === VaiTro.GiangVien) query.where('pc.maGv = :maGv', { maGv: user.maNd });
    const { raw, entities } = await query.getRawAndEntities();
    return entities.map((row, index) => ({ ...row, hoTen: raw[index].hoTen as string }));
  }

  async danhSachChamDiem(maMh: number, hocKyNamHoc: string, user: CourseActor) {
    await this.kiemTraPhanCong(maMh, hocKyNamHoc, user);
    return this.dangKyRepo.createQueryBuilder('dk')
      .innerJoin('dk.hocVien', 'hv')
      .innerJoin('hv.nguoiDung', 'nd')
      .select('dk.maHv', 'maHv')
      .addSelect('hv.mshv', 'mshv')
      .addSelect('nd.hoTen', 'hoTen')
      .addSelect('dk.diem', 'diem')
      .addSelect('hv.trangThai', 'trangThaiHocVien')
      .where('dk.maMh = :maMh AND dk.hocKyNamHoc IN (:...terms)', { maMh, terms: semesterAliases(hocKyNamHoc) })
      .andWhere('dk.trangThai <> :huy', { huy: TrangThaiDangKy.Huy })
      .orderBy('nd.hoTen', 'ASC')
      .getRawMany<{ maHv: string; mshv: string; hoTen: string; diem: string | null; trangThaiHocVien: TrangThaiHocVien }>();
  }

  private async kiemTraPhanCong(maMh: number, hocKyNamHoc: string, user: CourseActor, manager?: EntityManager) {
    if (user.vaiTro === VaiTro.Admin) return;
    const repo = (manager ?? this.dataSource).getRepository(PhanCongGiangDay);
    const where = { maGv: user.maNd, maMh, hocKyNamHoc: In(semesterAliases(hocKyNamHoc)) };
    const assigned = manager
      ? await repo.findOne({ where, lock: { mode: 'pessimistic_read' } })
      : await repo.existsBy(where);
    if (user.vaiTro !== VaiTro.GiangVien || !assigned) {
      throw new ForbiddenException('Bạn chưa được phân công học phần này trong học kỳ đã chọn');
    }
  }

  async findAllMonHoc(maCn?: number): Promise<MonHoc[]> {
    if (maCn) {
      return this.monHocRepo.find({
        where: [{ maCn }, { maCn: IsNull() }],
        relations: ['chuyenNganh'],
        order: { tenMh: 'ASC' },
      });
    }
    return this.monHocRepo.find({
      relations: ['chuyenNganh'],
      order: { tenMh: 'ASC' },
    });
  }

  async listForLearner(learner: HocVien) {
    const [courses, curriculum] = await Promise.all([
      this.findAllMonHoc(learner.maChuyenNganh),
      getCohortCurriculum(learner, this.dataSource.manager),
    ]);
    const required = new Set(curriculum?.required.map(course => course.maMh));
    return courses.filter(course => course.maCn == null || course.maCn === learner.maChuyenNganh)
      .map(course => ({ ...course, batBuocTheoKhoa: curriculum ? required.has(course.maMh) : null }));
  }

  async createMonHoc(dto: CreateMonHocDto): Promise<MonHoc> {
    const mh = this.monHocRepo.create(dto);
    return this.monHocRepo.save(mh);
  }

  private async seatsTaken(manager: EntityManager, id: number, term: string) {
    const [row] = await manager.query(`SELECT count(*)::int AS seats FROM dangky_monhoc
      WHERE ma_mh=$1 AND hoc_ky_nam_hoc=ANY($2::text[]) AND trang_thai <> 'Huy'`, [id, semesterAliases(term)]);
    return row.seats as number;
  }

  async sections() {
    return this.dataSource.query(`SELECT l.ma_mh AS "maMh", m.ten_mh AS "tenMh", l.hoc_ky AS "hocKyNamHoc",
      to_char(l.tu_ngay,'YYYY-MM-DD') AS "tuNgay", to_char(l.den_ngay,'YYYY-MM-DD') AS "denNgay", l.si_so AS "siSo",
      count(d.ma_hv)::int AS "daDangKy" FROM lop_hoc_phan l JOIN mon_hoc m ON m.ma_mh=l.ma_mh
      LEFT JOIN dangky_monhoc d ON d.ma_mh=l.ma_mh AND d.trang_thai <> 'Huy'
        AND replace(replace(d.hoc_ky_nam_hoc,' (','_'),')','')=l.hoc_ky
      GROUP BY l.ma_mh,l.hoc_ky,m.ten_mh ORDER BY l.tu_ngay DESC,m.ten_mh`);
  }

  async openSection(dto: MoLopDto, actor: string) {
    if (dto.tuNgay > dto.denNgay) throw new BadRequestException('Ngày mở đăng ký phải trước hoặc trùng ngày đóng.');
    const term = semesterAliases(dto.hocKyNamHoc)[0];
    const [from, until] = term.split('_')[1].split('-').map(Number);
    if (until !== from+1) throw new BadRequestException('Năm học phải gồm hai năm liên tiếp.');
    return this.dataSource.transaction(async manager => {
      const course = await manager.findOne(MonHoc, {where:{maMh:dto.maMh},lock:{mode:'pessimistic_write'}});
      if (!course) throw new NotFoundException('Không tìm thấy học phần.');
      if (await this.seatsTaken(manager,dto.maMh,term) > dto.siSo) throw new ConflictException('Sĩ số mới thấp hơn số đã đăng ký.');
      const [prior] = await manager.query('SELECT * FROM lop_hoc_phan WHERE ma_mh=$1 AND hoc_ky=$2',[dto.maMh,term]);
      await manager.query(`INSERT INTO lop_hoc_phan VALUES ($1,$2,$3,$4,$5) ON CONFLICT (ma_mh,hoc_ky)
        DO UPDATE SET tu_ngay=$3,den_ngay=$4,si_so=$5`, [dto.maMh,term,dto.tuNgay,dto.denNgay,dto.siSo]);
      await recordDecision(manager,actor,'MoLop',dto.maMh+'-'+term,prior,{...dto,hocKyNamHoc:term});
      return { ...dto,hocKyNamHoc:term };
    });
  }

  async dangKyHocPhan(maHv: string, dto: DangKyMonHocDto): Promise<CourseMutation> {
    const year = /_(\d{4})-(\d{4})$/.exec(semesterAliases(dto.hocKyNamHoc)[0]);
    if (year && Number(year[2])!==Number(year[1])+1) throw new BadRequestException('Năm học phải gồm hai năm liên tiếp.');
    const { saved, mh } = await this.dataSource.transaction(async (manager) => {
      const hv = await manager.findOne(HocVien, { where: { maHv }, lock: { mode: 'pessimistic_write' } });
      if (!hv) throw new NotFoundException('Học viên chưa hoàn thiện hồ sơ học vụ');
      if (hv.trangThai !== TrangThaiHocVien.DangHoc) {
        throw new BadRequestException(`Học viên đang ở trạng thái "${hv.trangThai}", không được phép đăng ký học phần`);
      }

      const mh = await manager.getRepository(MonHoc).findOne({ where: { maMh: dto.maMh }, lock: { mode: 'pessimistic_write' } });
      if (!mh) throw new NotFoundException('Môn học không tồn tại');
      if (mh.maCn != null && mh.maCn !== hv.maChuyenNganh) {
        throw new BadRequestException('Học phần không thuộc chương trình của học viên');
      }

      // The course row serializes the final seat and concurrent changes to the registration window.
      const windows: Array<{ hoc_ky: string; active: boolean; si_so: number }> =
        await manager.query('SELECT hoc_ky,si_so,($2::date BETWEEN tu_ngay AND den_ngay) AS active FROM lop_hoc_phan WHERE ma_mh=$1',[dto.maMh,dateInVietnam()]);
      if (windows.length || process.env.REQUIRE_OPEN_SECTION === 'true') {
        const section = windows.find(w => w.hoc_ky === semesterAliases(dto.hocKyNamHoc)[0]);
        if (!section?.active) {
          throw new BadRequestException('Học phần chưa mở hoặc đã đóng đăng ký cho học kỳ này.');
        }
        if (await this.seatsTaken(manager,dto.maMh,section.hoc_ky) >= section.si_so) {
          throw new ConflictException('Lớp học phần đã đủ sĩ số.');
        }
      }
      const repo = manager.getRepository(DangKyMonHoc);
      const rows = await repo.find({
        where: { maHv, hocKyNamHoc: In(semesterAliases(dto.hocKyNamHoc)) }, relations: ['monHoc'],
      });
      const active = rows.filter((row) => row.trangThai !== TrangThaiDangKy.Huy);
      if (active.some((row) => row.maMh === dto.maMh)) {
        throw new ConflictException('Học viên đã đăng ký môn học này trong học kỳ');
      }
      const pending = await repo.findOne({
        where: {maHv, maMh:dto.maMh, trangThai:TrangThaiDangKy.DaDangKy, diem:IsNull()},
      });
      if (pending) throw new ConflictException('Học phần đang chờ điểm ở kỳ khác. Vui lòng đối chiếu bảng điểm trước khi đăng ký lại.');
      const credits = new Map(active.map((row) => [row.maMh, row.tinChiDangKy ?? row.monHoc.soTinChi]));
      const total = [...credits.values()].reduce((sum, value) => sum + value, mh.soTinChi);
      if (total > TERM_CREDIT_LIMIT) {
        throw new BadRequestException(`Vượt quá giới hạn tín chỉ học kỳ: ${total}/${TERM_CREDIT_LIMIT} tín chỉ.`);
      }
      const row = rows.find((item) => item.maMh === dto.maMh) || repo.create({ maHv, ...dto });
      row.trangThai = TrangThaiDangKy.DaDangKy;
      row.diem = null;
      const saved = await repo.save(row);
      await recordDecision(manager,maHv,'DangKyHocPhan',maHv,null,
        {maMh:mh.maMh,hocKy:saved.hocKyNamHoc,trangThai:saved.trangThai});
      return { saved, mh };
    });

    return this.withNotice(saved, async () => {
      const admins = await this.nguoiDungRepo.find({
        where: { vaiTro: VaiTro.Admin, trangThai: TrangThaiTaiKhoan.Active },
        select: ['maNd'],
      });
      const result = await this.notificationService.broadcast(admins.map(a=>a.maNd), {
        loaiTb:LoaiThongBao.HeThong, tieuDe:'Phiếu đăng ký học phần mới',
        noiDung:`Có đăng ký mới cho học phần "${mh.tenMh}" · ${saved.hocKyNamHoc}.`,
        duongDan:'/hoc-phan',
      });
      return !result?.failed;
    });
  }

  // An error in a post-commit notification must not turn a successful write into a failed request.
  private async withNotice(row:DangKyMonHoc, notify:()=>Promise<boolean>): Promise<CourseMutation> {
    try {
      if (await notify()) return row;
    } catch {
      this.logger.warn('Chưa gửi được thông báo sau khi lưu học phần.');
    }
    return {...row,canhBaoThongBao:'Đã lưu thay đổi. Chưa gửi được đầy đủ thông báo.'};
  }

  async listDangKyByHocVien(maHv: string) {
    const rows = await this.dangKyRepo.find({
      where: { maHv },
      relations: ['monHoc', 'monHoc.chuyenNganh'],
      order: { hocKyNamHoc: 'DESC' },
    });
    return rows.map((row) => ({
      ...row,
      ketQua: row.trangThai === TrangThaiDangKy.Huy || row.diem == null ? null : courseGrade(Number(row.diem), row.nguongDat),
    }));
  }

  async capNhatDiem(dto: CapNhatDiemDto, user: CourseActor): Promise<CourseMutation> {
    const diem = Number(dto.diem);
    if (isNaN(diem) || diem < 0.0 || diem > 10.0) {
      throw new BadRequestException('Điểm học phần phải nằm trong thang điểm từ 0.0 đến 10.0');
    }

    const { dk, changed } = await this.dataSource.transaction(async (manager) => {
      await this.kiemTraPhanCong(dto.maMh, dto.hocKyNamHoc, user, manager);
      // Graduation locks the same learner before checking course results.
      const learner = await manager.findOne(HocVien, { where: { maHv: dto.maHv }, lock: { mode: 'pessimistic_write' } });
      if (!learner) throw new NotFoundException('Không tìm thấy học viên');
      if (learner.trangThai === TrangThaiHocVien.TotNghiep) {
        throw new ConflictException('Bảng điểm đã khóa vì học viên đã tốt nghiệp.');
      }
      const repo = manager.getRepository(DangKyMonHoc);
      let registration = await repo.findOne({
        where: { maHv: dto.maHv, maMh: dto.maMh, hocKyNamHoc: dto.hocKyNamHoc },
        lock: { mode: 'pessimistic_write' },
      });
      const alternate = semesterAliases(dto.hocKyNamHoc).find((term) => term !== dto.hocKyNamHoc);
      if ((!registration || registration.trangThai === TrangThaiDangKy.Huy) && alternate) {
        registration = await repo.findOne({
          where: { maHv: dto.maHv, maMh: dto.maMh, hocKyNamHoc: alternate },
          lock: { mode: 'pessimistic_write' },
        }) ?? registration;
      }
      if (!registration) throw new NotFoundException('Không tìm thấy thông tin đăng ký học phần này');
      if (registration.trangThai === TrangThaiDangKy.Huy) throw new BadRequestException('Đăng ký đã hủy. Không thể nhập điểm.');
      const previous = registration.diem == null ? null : Number(registration.diem);
      if (dto.diemHienTai !== undefined && dto.diemHienTai !== previous) {
        throw new ConflictException('Điểm đã thay đổi từ khi mở danh sách. Hãy tải lại để đối chiếu.');
      }
      if (previous === diem) return { dk: registration, changed: false };
      if (previous != null && !dto.lyDoSua?.trim()) {
        throw new BadRequestException('Cần ghi lý do điều chỉnh điểm đã công bố.');
      }
      if (previous != null && dto.diemHienTai === undefined) {
        throw new ConflictException('Cần đối chiếu điểm đã công bố trước khi sửa. Hãy tải lại bảng điểm.');
      }
      registration.diem = Number(diem.toFixed(2));
      registration.trangThai = courseGrade(registration.diem, registration.nguongDat).dat ? TrangThaiDangKy.DaHoanThanh : TrangThaiDangKy.DaDangKy;
      const saved = await repo.save(registration);
      if (previous !== registration.diem) {
        await recordDecision(manager, user.maNd, 'DiemHocPhan', dto.maHv, { diem: previous },
          { maMh: dto.maMh, hocKy: registration.hocKyNamHoc, diem: Number(saved.diem), nguongDat: Number(saved.nguongDat ?? 5.5), canCuDiem: registration.canCuDiem }, dto.lyDoSua);
      }
      return { dk: saved, changed: true };
    });

    if (!changed) return dk;
    return this.withNotice(dk,async () => {
      await this.notificationService.create({
        maNdNhan: dto.maHv,
        loaiTb: LoaiThongBao.HeThong,
        tieuDe: 'Công bố điểm học phần',
        noiDung: `Học phần MH-${dto.maMh} · ${dto.hocKyNamHoc} đã cập nhật điểm. Mở bảng điểm để xem kết quả.`,
        duongDan: '/hoc-phan',
      });
      return true;
    });
  }

  async huyDangKy(maHv: string, maMh: number, hocKyNamHoc: string): Promise<void> {
    await this.dataSource.transaction(async manager => {
      const learner = await manager.findOne(HocVien, { where: { maHv }, lock: { mode: 'pessimistic_write' } });
      if (!learner || learner.trangThai !== TrangThaiHocVien.DangHoc) {
        throw new ConflictException('Chỉ học viên đang học được thay đổi đăng ký.');
      }
      const repo = manager.getRepository(DangKyMonHoc);
      const lock = {mode:'pessimistic_write' as const};
      let dk = await repo.findOne({where:{maHv,maMh,hocKyNamHoc},lock});
      const alternate=semesterAliases(hocKyNamHoc).find(key=>key!==hocKyNamHoc);
      if ((!dk || dk.trangThai===TrangThaiDangKy.Huy) && alternate) {
        dk=await repo.findOne({where:{maHv,maMh,hocKyNamHoc:alternate},lock}) ?? dk;
      }
      if (!dk) throw new NotFoundException('Không tìm thấy bản ghi đăng ký');
      if (dk.diem != null) throw new BadRequestException('Không thể hủy môn học đã được giảng viên ghi nhận điểm số');
      if (dk.trangThai === TrangThaiDangKy.Huy) return;
      await repo.update({ maHv, maMh, hocKyNamHoc:dk.hocKyNamHoc }, { trangThai: TrangThaiDangKy.Huy });
      await recordDecision(manager,maHv,'HuyDangKyHocPhan',maHv,{trangThai:dk.trangThai},
        {maMh,hocKy:dk.hocKyNamHoc,trangThai:TrangThaiDangKy.Huy});
    });
  }

  async tinhGpaHocVien(maHv: string) {
    const hv = await this.hocVienRepo.findOne({
      where: { maHv },
      relations: ['nguoiDung', 'chuyenNganh'],
    });
    if (!hv) throw new NotFoundException('Không tìm thấy học viên');

    const allDks = await this.dangKyRepo.find({
      where: { maHv },
      relations: ['monHoc'],
    });

    const hocTap = { ...semesterResults(allDks), gioiHanTinChi: TERM_CREDIT_LIMIT,
      canLopMo:process.env.REQUIRE_OPEN_SECTION==='true', ngayChot:dateInVietnam() };
    // Use the best graded attempt for GPA. Earn credits once per passed course.
    const bestAttempts = new Map<number, DangKyMonHoc>();
    for (const dk of allDks) {
      if (dk.trangThai === TrangThaiDangKy.Huy || dk.diem == null) continue;
      const previous = bestAttempts.get(dk.maMh);
      const passed = courseGrade(Number(dk.diem),dk.nguongDat).dat;
      const previousPassed = previous && courseGrade(Number(previous.diem),previous.nguongDat).dat;
      if (!previous || (passed && !previousPassed) || (passed === previousPassed && (Number(dk.diem) > Number(previous.diem) ||
          (Number(dk.diem) === Number(previous.diem) && semesterOrder(dk.hocKyNamHoc)>semesterOrder(previous.hocKyNamHoc))))) {
        bestAttempts.set(dk.maMh, dk);
      }
    }
    const graded = [...bestAttempts.values()];

    if (graded.length === 0) {
      return {
        maHv,
        hoTen: hv.nguoiDung?.hoTen || 'Học viên',
        ...hocTap,
        gpa10: 0,
        gpa4: 0,
        xepLoai: 'Chưa có điểm',
        tongTinChiTichLuy: 0,
        tongMonHoanThanh: 0,
        tongMonCoDiem: 0,
        chiTiet: [] as Array<{tenMh:string; soTinChi:number; diem10:number; diem4:number; diemChu:string; trangThai:string; hocKyNamHoc:string}>,
      };
    }

    let tongTichSo10 = 0;
    let tongTichSo4 = 0;
    let tongTinChi = 0;
    let tinChiDat = 0;

    let monDat = 0;
    const chiTiet = graded.map((dk) => {
      const tc = dk.tinChiDangKy ?? dk.monHoc?.soTinChi ?? 1;
      const d10 = Number(dk.diem);
      const { diemChu, diem4: d4, dat } = courseGrade(d10, dk.nguongDat);
      tongTichSo10 += Math.round(d10 * 100) * tc;
      tongTichSo4 += Math.round(d4 * 100) * tc;
      tongTinChi += tc;
      if (dat) {
        tinChiDat += tc;
        monDat++;
      }
      return {
        tenMh: dk.monHoc?.tenMh || 'Môn học',
        soTinChi: tc,
        diem10: d10,
        diem4: d4,
        diemChu,
        trangThai: dat ? 'Đạt' : 'Không đạt',
        hocKyNamHoc: dk.hocKyNamHoc,
      };
    });

    const gpa10 = weightedGrade(tongTichSo10,tongTinChi) ?? 0;
    const gpa4 = weightedGrade(tongTichSo4,tongTinChi) ?? 0;

    let xepLoai: string;
    if (gpa4 >= 3.6) xepLoai = 'Xuất sắc';
    else if (gpa4 >= 3.2) xepLoai = 'Giỏi';
    else if (gpa4 >= 2.5) xepLoai = 'Khá';
    else if (gpa4 >= 2.0) xepLoai = 'Trung bình';
    else xepLoai = 'Trung bình yếu';

    return {
      maHv,
      hoTen: hv.nguoiDung?.hoTen || 'Học viên',
      trinhDo: hv.trinhDo,
      chuyenNganh: hv.chuyenNganh?.tenCn,
      gpa10,
      gpa4,
      xepLoai,
      tongTinChiTichLuy: tinChiDat,
      tongMonHoanThanh: monDat,
      ...hocTap,
      tongMonCoDiem: graded.length,
      chiTiet,
    };
  }

  async kiemTraDieuKienTotNghiep(maHv: string) {
    const hv = await this.hocVienRepo.findOne({ where: { maHv }, relations: { chuyenNganh: true } });
    if (!hv) throw new NotFoundException('Không tìm thấy học viên');
    const gpa = await this.tinhGpaHocVien(maHv);
    const defendedTopic = await this.dataSource.getRepository(DeTai).findOneBy({ maHv, trangThai: TrangThaiDeTai.DaBaoVe });
    const defended = !!defendedTopic;
    const language = defended && await this.dataSource.getRepository(MinhChungBaoVe).existsBy({
      maDt: defendedTopic.maDt, loai: LoaiMinhChungBaoVe.NgoaiNgu, trangThai: TrangThaiMinhChung.DaDuyet,
    });
    const confirmed = hv.trangThai === TrangThaiHocVien.TotNghiep;
    const [final] = defended ? await this.dataSource.query(
      'SELECT ket_qua FROM ban_sau_bao_ve WHERE ma_dt=$1 ORDER BY phien_ban DESC LIMIT 1',[defendedTopic.maDt]) : [];
    const accepted = final?.ket_qua==='DaDuyet';
    const [review] = defended && !confirmed ? await this.dataSource.query(
      'SELECT trang_thai FROM doi_chieu_tot_nghiep WHERE ma_dt=$1 ORDER BY ngay_lap DESC,id DESC LIMIT 1',
      [defendedTopic.maDt]) : [];
    const courses = await evaluateCourseRequirements(hv, this.dataSource.manager);
    const dieuKienList = [
      { tieu_chi: 'Tín chỉ học phần đạt', dat: courses.dat, chi_tiet: courses.chiTiet },
      { tieu_chi: 'Kết quả bảo vệ', dat: defended, chi_tiet: defended ? 'Đã bảo vệ đạt' : 'Chưa ghi nhận bảo vệ đạt' },
      ...(!confirmed || final ? [{tieu_chi:'Bản cuối sau bảo vệ',dat:accepted,
        chi_tiet:accepted?'Người hướng dẫn đã nghiệm thu':final?.ket_qua==='CanBoSung'?'Cần bổ sung theo nhận xét':
          final?'Đang chờ người hướng dẫn duyệt':'Nộp bản cuối trên trang đề tài sau khi bảo vệ đạt'}] : []),
      { tieu_chi: 'Minh chứng ngoại ngữ', dat: language, chi_tiet: language ? 'Đã được duyệt' : 'Chưa xác nhận ngoại ngữ trên hồ sơ bảo vệ đạt' },
    ];
    return {
      maHv, hoTen: gpa.hoTen, trinhDo: hv.trinhDo, tatCaDat: dieuKienList.every((item) => item.dat),
      daCongNhan: confirmed,
      ketLuan: confirmed ? 'Đã ghi nhận công nhận tốt nghiệp' : dieuKienList.every(x => x.dat)
        ? review?.trang_thai==='ChoDuyet' ? 'Đang chờ cán bộ thứ hai đối chiếu quyết định, chưa ghi nhận tốt nghiệp'
          : review?.trang_thai==='TraLai' ? 'Phiếu quyết định đang được phòng đào tạo bổ sung, chưa ghi nhận tốt nghiệp'
          : 'Đủ điều kiện trình xét, chờ quyết định' : 'Cần hoàn tất các điều kiện còn thiếu',
      gpa: { gpa10: gpa.gpa10, gpa4: gpa.gpa4, xepLoai: gpa.xepLoai }, dieuKienList,
      canhBao: dieuKienList.filter((item) => !item.dat).map((item) => item.chi_tiet),
    };
  }
}
