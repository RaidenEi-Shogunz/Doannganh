import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { ExtendedUserView, UsersService } from './users.service';
import { NguoiDung } from './entities/nguoi-dung.entity';
import { HocVien } from './entities/hoc-vien.entity';
import { GiangVien } from './entities/giang-vien.entity';
import { NhatKyThaoTac } from './entities/nhat-ky-thao-tac.entity';
import { KetQuaThaoTac, TrangThaiHocVien, TrangThaiTaiKhoan, TrinhDo, VaiTro } from '../common/enums';

describe('UsersService — Quản trị tài khoản, định mức Điều 13 & Nhật ký thao tác', () => {
  let service: UsersService;
  let ndRepo: jest.Mocked<Repository<NguoiDung>>;
  let gvRepo: jest.Mocked<Repository<GiangVien>>;
  let nhatKyRepo: jest.Mocked<Repository<NhatKyThaoTac>>;
  let dataSource: any;

  const admin = { maNd: 'admin-1', hoTen: 'Quản trị viên', vaiTro: VaiTro.Admin, ip: '192.168.1.10' };

  function mockQb(raw: any[]) {
    const qb: any = {};
    ['select', 'addSelect', 'from', 'innerJoin', 'leftJoin', 'where', 'groupBy', 'addGroupBy'].forEach(
      (m) => (qb[m] = jest.fn().mockReturnValue(qb)),
    );
    qb.getRawMany = jest.fn().mockResolvedValue(raw);
    return qb;
  }

  beforeEach(async () => {
    dataSource = {
      createQueryBuilder: jest.fn(() => mockQb([])),
      transaction: jest.fn(async (cb: any) =>
        cb({
          create: (_e: any, d: any) => d,
          save: (a: any, b?: any) => Promise.resolve({ maNd: 'nd-moi', ...(b ?? a) }),
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(NguoiDung),
          useValue: { find: jest.fn().mockResolvedValue([]), findOne: jest.fn(), save: jest.fn((u) => Promise.resolve(u)), create: jest.fn((d) => d) },
        },
        { provide: getRepositoryToken(HocVien), useValue: { save: jest.fn((d) => Promise.resolve(d)) } },
        { provide: getRepositoryToken(GiangVien), useValue: { find: jest.fn().mockResolvedValue([]), save: jest.fn((d) => Promise.resolve(d)) } },
        {
          provide: getRepositoryToken(NhatKyThaoTac),
          useValue: {
            create: jest.fn((d) => d),
            save: jest.fn((d) => Promise.resolve({ maLog: 'log-1', ...d })),
            find: jest.fn().mockResolvedValue([]),
          },
        },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get(UsersService);
    ndRepo = module.get(getRepositoryToken(NguoiDung));
    gvRepo = module.get(getRepositoryToken(GiangVien));
    nhatKyRepo = module.get(getRepositoryToken(NhatKyThaoTac));
  });

  describe('Định mức hướng dẫn — Điều 13 Thông tư 18/2021', () => {
    it('Giáo sư được hướng dẫn tối đa 07 NCS', () => {
      expect(UsersService.tinhHanMucHuongDan('Giáo sư', 'Tiến sĩ')).toBe(7);
    });

    it('Phó Giáo sư được hướng dẫn tối đa 05 NCS', () => {
      expect(UsersService.tinhHanMucHuongDan('Phó Giáo sư', 'Tiến sĩ')).toBe(5);
    });

    it('Tiến sĩ không có học hàm chỉ được hướng dẫn 03 NCS', () => {
      expect(UsersService.tinhHanMucHuongDan('', 'Tiến sĩ')).toBe(3);
    });

    it('Tiến sĩ khoa học được nâng lên 05 NCS', () => {
      expect(UsersService.tinhHanMucHuongDan(undefined, 'Tiến sĩ khoa học')).toBe(5);
    });
  });

  describe('createUser', () => {
    it('từ chối email đã tồn tại', async () => {
      ndRepo.findOne.mockResolvedValue({ maNd: 'nd-1', email: 'a@example.test' } as NguoiDung);

      await expect(
        service.createUser({ hoTen: 'A', email: 'a@example.test', vaiTro: VaiTro.HocVien, mshv: 'NCS1' } as any),
      ).rejects.toThrow(ConflictException);
    });

    it('bắt buộc MSHV khi tạo tài khoản học viên', async () => {
      ndRepo.findOne.mockResolvedValue(null);

      await expect(
        service.createUser({ hoTen: 'A', email: 'moi@example.test', vaiTro: VaiTro.HocVien } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('băm mật khẩu bằng bcrypt và ghi nhật ký thao tác', async () => {
      ndRepo.findOne.mockResolvedValue(null);
      let hashDaLuu = '';
      dataSource.transaction = jest.fn(async (cb: any) =>
        cb({
          create: (_e: any, d: any) => d,
          save: (a: any, b?: any) => {
            const d = b ?? a;
            if (d?.matKhauHash) hashDaLuu = d.matKhauHash;
            return Promise.resolve({ maNd: 'nd-moi', ...d });
          },
        }),
      );

      const kq = await service.createUser(
        { hoTen: 'NCS Mới', email: 'moi@example.test', vaiTro: VaiTro.HocVien, mshv: 'NCS2026999', trinhDo: TrinhDo.TienSi } as any,
        admin,
      );

      expect(kq.email).toBe('moi@example.test');
      expect(hashDaLuu).not.toBe('password123');
      expect(kq.matKhauKhoiTao).toMatch(/^[a-zA-Z0-9_-]{24}$/);
      expect(await bcrypt.compare(kq.matKhauKhoiTao!, hashDaLuu)).toBe(true);
      expect(await bcrypt.compare('password123', hashDaLuu)).toBe(false);
      expect(nhatKyRepo.save).toHaveBeenCalled();
    });
  });

  describe('phân quyền tài khoản', () => {
    const id = '88888888-0000-0000-0000-000000000001';
    const operator = { ...admin, maNd: 'aaaaaaaa-0000-0000-0000-000000000002' };
    const target = { maNd: id, trangThai: TrangThaiTaiKhoan.Active };
    const update = jest.fn();
    const insert = jest.fn();
    function transaction(rows: unknown[]) {
      const qb = { where: jest.fn().mockReturnThis(), orderBy: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(), getMany: async () => rows };
      dataSource.transaction = (run: any) => run({ createQueryBuilder: () => qb, update, insert });
      jest.spyOn(service, 'findOneExtended').mockResolvedValue(target as ExtendedUserView);
    }
    beforeEach(() => { update.mockClear(); insert.mockClear(); });
    it('khóa tài khoản và ghi nhật ký trong cùng giao dịch', async () => {
      transaction([{ ...operator, trangThai: 'Active' }, target]);
      await service.setAccess(id, TrangThaiTaiKhoan.Locked, operator);
      expect(update).toHaveBeenCalledWith(NguoiDung, id, { trangThai: 'Locked' });
      expect(insert).toHaveBeenCalledWith(NhatKyThaoTac, expect.objectContaining({ ketQua: KetQuaThaoTac.Warning }));
    });
    it('không đảo trạng thái khi gửi lại cùng yêu cầu', async () => {
      transaction([{ ...operator, trangThai: 'Active' }, target]);
      await service.setAccess(id, TrangThaiTaiKhoan.Active, operator);
      expect(update).not.toHaveBeenCalled();
      expect(insert).not.toHaveBeenCalled();
    });
    it('không tự khóa dù mã tài khoản viết hoa', async () => {
      await expect(service.setAccess(operator.maNd.toUpperCase(), TrangThaiTaiKhoan.Locked, operator)).rejects.toThrow(BadRequestException);
    });
    it('không chấp nhận thao tác của quản trị viên vừa bị khóa', async () => {
      transaction([{ ...operator, trangThai: 'Locked' }, target]);
      await expect(service.setAccess(id, TrangThaiTaiKhoan.Locked, operator)).rejects.toThrow(/quản trị/);
      expect(update).not.toHaveBeenCalled();
    });
    it('báo lỗi khi không tìm thấy tài khoản', async () => {
      transaction([{ ...operator, trangThai: 'Active' }]);
      await expect(service.setAccess(id, TrangThaiTaiKhoan.Locked, operator)).rejects.toThrow(NotFoundException);
    });
    it('không dùng cập nhật hồ sơ để thay vai trò hoặc quyền đăng nhập', async () => {
      await expect(service.update(id, { vaiTro: VaiTro.Admin }, operator)).rejects.toThrow(BadRequestException);
      await expect(service.update(id, { trangThai: TrangThaiTaiKhoan.Graduated }, operator)).rejects.toThrow(BadRequestException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('importUsers', () => {
    it('bỏ qua dòng lỗi và báo cáo chi tiết từng dòng', async () => {
      jest
        .spyOn(service, 'createUser')
        .mockResolvedValueOnce({ maNd: 'ok-1' } as any)
        .mockRejectedValueOnce(new ConflictException('Email đã tồn tại'))
        .mockResolvedValueOnce({ maNd: 'ok-2' } as any);

      const kq = await service.importUsers(
        [
          { hoTen: 'A', email: 'a@example.test', vaiTro: VaiTro.GiangVien } as any,
          { hoTen: 'B', email: 'trung@example.test', vaiTro: VaiTro.GiangVien } as any,
          { hoTen: 'C', email: 'c@example.test', vaiTro: VaiTro.GiangVien } as any,
        ],
        admin,
      );

      expect(kq.thanhCong).toBe(2);
      expect(kq.thatBai).toBe(1);
      expect(kq.loi[0]).toMatchObject({ dong: 2, email: 'trung@example.test' });
    });
  });

  describe('findAllExtended', () => {
    it('hiển thị riêng quyền đăng nhập và kết quả tốt nghiệp', async () => {
      (ndRepo.find as jest.Mock).mockResolvedValue([
        {
          maNd: 'hv-1',
          hoTen: 'NCS Tốt nghiệp',
          email: 'tn@example.test',
          vaiTro: VaiTro.HocVien,
          trangThai: TrangThaiTaiKhoan.Active,
          ngayTao: new Date('2021-10-15'),
          hocVien: { maHv: 'hv-1', mshv: 'NCS2021008', trangThai: TrangThaiHocVien.TotNghiep, trinhDo: TrinhDo.TienSi },
        },
      ]);

      const kq = await service.findAllExtended();

      expect(kq[0]).toMatchObject({ trangThai: TrangThaiTaiKhoan.Active, daTotNghiep: true });
      expect(kq[0].ngayTao).toBe('2021-10-15');
    });

    it('gắn tải hướng dẫn và hạn mức cho giảng viên theo số suất hướng dẫn đã quy đổi', async () => {
      (ndRepo.find as jest.Mock).mockResolvedValue([
        {
          maNd: 'gv-1',
          hoTen: 'Trần Văn B',
          email: 'gv1@example.test',
          vaiTro: VaiTro.GiangVien,
          trangThai: TrangThaiTaiKhoan.Active,
          ngayTao: new Date('2020-01-10'),
          giangVien: { maGv: 'gv-1', hocHam: 'Giáo sư', hocVi: 'Tiến sĩ khoa học', soNcsDangHd: '3.5' },
        },
      ]);
      dataSource.createQueryBuilder = jest
        .fn()
        .mockReturnValueOnce(mockQb([]));

      const kq = await service.findAllExtended();

      expect(kq[0].ncsDangHuongDan).toBe(3.5);
      expect(kq[0].hanMucToiDa).toBe(7);
      expect(dataSource.createQueryBuilder).toHaveBeenCalledTimes(1);
    });
  });

  describe('ghiNhatKy', () => {
    it('lỗi ghi nhật ký không làm hỏng nghiệp vụ chính', async () => {
      (nhatKyRepo.save as jest.Mock).mockRejectedValue(new Error('CSDL nhật ký lỗi'));

      await expect(service.ghiNhatKy(admin, 'Thao tác thử')).resolves.toBeUndefined();
    });
  });
});
