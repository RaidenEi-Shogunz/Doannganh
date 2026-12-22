import { addCalendarMonths, dateInVietnam } from '../common/academic-dates';
import { QuyCheBaoVe } from '../common/enums';
import { BadRequestException } from '@nestjs/common';
import { LoaiMinhChungBaoVe, TrangThaiDeTai, TrangThaiHocVien, TrangThaiMinhChung, TrinhDo, VaiTro } from '../common/enums';
import { DangKyMonHoc } from '../mon-hoc/entities/dangky-monhoc.entity';
import { DonHocVu } from '../don-hoc-vu/entities/don-hoc-vu.entity';
import { TienDo } from '../tien-do/entities/tien-do.entity';
import { DefenseReadinessService } from './defense-readiness.service';
import { DeTai } from './entities/de-tai.entity';
import { MinhChungBaoVe } from './entities/minh-chung-bao-ve.entity';

describe('Xác nhận đủ điều kiện bảo vệ', () => {
  const student = { maHv: 'hv', trinhDo: TrinhDo.TienSi, trangThai: TrangThaiHocVien.DangHoc, maChuyenNganh: 1, chuyenNganh: { soTinChiHocPhan: 3 },
    ngayNhapHoc: addCalendarMonths(dateInVietnam(),-25), ngayCongNhan:addCalendarMonths(dateInVietnam(),-25),
    thangChuan:36,thangToiDa:72,canCuDaoTao:'QĐ thử' };
  const topic = { quyCheDaoTao:QuyCheBaoVe.ChuyenTiep2021, ngayTrinhLuanAn:dateInVietnam(), maDt: 'dt', maHv: 'hv', maGvhd: 'gv', trangThai: TrangThaiDeTai.DaDuyet, hocVien: student };
  const allEvidence = Object.values(LoaiMinhChungBaoVe).map((loai) => ({
    loai, trangThai: TrangThaiMinhChung.DaDuyet, fileUrl: '/api/v1/upload/files/file.pdf', ghiChu: 'Kết quả đối chiếu',
  }));
  const evidence = { findBy: jest.fn() };
  const registrations = { find: jest.fn() };
  const manager = {
    update: jest.fn(),
    query: jest.fn(),
    getRepository: (entity: Function) => {
      if (entity === MinhChungBaoVe) return evidence;
      if (entity === DonHocVu) return { find: async () => [] };
      if (entity === DangKyMonHoc) return registrations;
      if (entity === TienDo) return { findBy: async () => [1,2,3,4].map(kyBaoCao=>({kyBaoCao,danhGiaKq:'Dat'})) };
      if (entity === DeTai) {
        const qb = { innerJoinAndSelect: () => qb, leftJoinAndSelect: () => qb, where: () => qb, setLock: () => qb, getOne: async () => topic };
        return { createQueryBuilder: () => qb };
      }
      throw new Error('Repository unexpected');
    },
  };
  const db = { manager, transaction: (work: (m: typeof manager) => unknown) => work(manager) };
  const service = new DefenseReadinessService(db as any, {} as any);
  const admin = { maNd: 'admin', vaiTro: VaiTro.Admin };

  beforeEach(() => {
    jest.clearAllMocks();
    manager.query.mockResolvedValue([{ target: 3, required: [{ maMh: 1, tenMh: 'Học phần bắt buộc' }] }]);
    registrations.find.mockResolvedValue([{ maMh: 1, diem: 8, monHoc: { maCn: 1, soTinChi: 3 } }]);
    evidence.findBy.mockResolvedValue(allEvidence);
  });

  it('chặn hồ sơ thiếu minh chứng và tín chỉ', async () => {
    registrations.find.mockResolvedValue([]);
    evidence.findBy.mockResolvedValue(allEvidence.filter((entry) => entry.loai !== LoaiMinhChungBaoVe.PhanBien));
    await expect(service.confirm('dt', admin)).rejects.toThrow(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('chỉ chuyển trạng thái khi đạt đầy đủ các tiêu chí', async () => {
    const result = await service.confirm('dt', admin);
    expect(result.trangThai).toBe(TrangThaiDeTai.DuDKBaoVe);
    expect(manager.update).toHaveBeenCalledWith(DeTai, { maDt: 'dt' }, expect.objectContaining({
      ngayXacNhanBaoVe: expect.any(Date),
    }));
  });

  it('chốt kỳ theo ngày trình, chỉ dùng ngày xác nhận cho hồ sơ cũ chưa có ngày trình', async () => {
    const confirmed = { ...topic, ngayTrinhLuanAn: null as string | null, ngayXacNhanBaoVe: new Date('2024-05-30T10:00:00Z'),
      hocVien: { ...student, ngayCongNhan:'2024-01-01', ngayNhapHoc: '2024-01-01' }, trangThai: TrangThaiDeTai.DuDKBaoVe };
    jest.useFakeTimers().setSystemTime(new Date('2024-07-05T10:00:00Z'));
    try {
      const repo = manager.getRepository;
      const context = { ...manager, getRepository:(entity:Function)=>entity===TienDo?{findBy:async()=>[]}:repo(entity) };
      const progress = async (record: typeof confirmed) => (await service.build(record as DeTai, admin, context as any))
        .tieuChi.find(row => row.id === 'TienDo').dat;
      const submitted = { ...confirmed, ngayTrinhLuanAn: '2024-05-29', ngayXacNhanBaoVe: new Date('2024-07-03T10:00:00Z') };
      expect(await progress(submitted)).toBe(true);
      expect(await progress({ ...submitted, trangThai: TrangThaiDeTai.KhongDat })).toBe(true);
      expect(await progress({ ...submitted, ngayTrinhLuanAn:'2024-07-02' })).toBe(false);
      expect(await progress(confirmed)).toBe(true);
      expect(await progress({ ...confirmed, trangThai: TrangThaiDeTai.KhongDat })).toBe(false);
    } finally { jest.useRealTimers(); }
  });

  it('ẩn tệp và ghi chú phản biện độc lập với học viên', async () => {
    const result = await service.getChecklist('dt', { maNd: 'hv', vaiTro: VaiTro.HocVien });
    const review = result.tieuChi.find((row) => row.id === LoaiMinhChungBaoVe.PhanBien);
    expect(review).toMatchObject({ dat: true, chiTiet: '', canSubmit: false, canReview: false });
    expect(review?.evidence?.fileUrl).toBeUndefined();
  });
});
