import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { HocVien } from '../../users/entities/hoc-vien.entity';
import { GiangVien } from '../../users/entities/giang-vien.entity';
import { QuyCheBaoVe, TrangThaiDeTai } from '../../common/enums';
import { TienDo } from '../../tien-do/entities/tien-do.entity';

@Entity('de_tai')
export class DeTai {
  @PrimaryGeneratedColumn('uuid', { name: 'ma_dt' })
  maDt: string;

  @Column({ name: 'ten_dt', length: 300 })
  tenDt: string;

  @Column({ name: 'ten_dt_en', length: 300, nullable: true })
  tenDtEn?: string;

  @Column({ name: 'thuyet_minh', type: 'text', nullable: true })
  thuyetMinh?: string;

  @Column({ name: 'file_de_cuong', length: 255, nullable: true })
  fileDeCuong?: string;

  @Column({ name: 'ngay_xac_nhan_bao_ve', type: 'timestamptz', nullable: true })
  ngayXacNhanBaoVe?: Date;

  @Column({ name: 'ma_hv', type: 'uuid' })
  maHv: string;

  @Column({ name: 'ma_gvhd', type: 'uuid' })
  maGvhd: string;

  @Column({ name: 'ma_gvhd2', type: 'uuid', nullable: true })
  maGvhd2?: string;

  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiDeTai,
    default: TrangThaiDeTai.ChoDuyet,
  })
  trangThai: TrangThaiDeTai;

  @Column({ name: 'ngay_dang_ky', type: 'date', default: () => 'CURRENT_DATE' })
  ngayDangKy: string;

  @Column({ name: 'quy_che_dao_tao', type: 'varchar', length: 15, nullable: true })
  quyCheDaoTao?: QuyCheBaoVe;

  @Column({ name: 'ngay_trinh_luan_an', type: 'date', nullable: true })
  ngayTrinhLuanAn?: string;

  @Column({ name: 'tin_chi_de_an', type: 'smallint', nullable: true })
  tinChiDeAn?: number | null;

  @Column({ name: 'dinh_huong', type: 'varchar', length: 16, nullable: true })
  dinhHuong?: 'NghienCuu' | 'UngDung';

  @Column({ name: 'ngay_giao_de_tai', type: 'date', nullable: true })
  ngayGiaoDeTai?: string;

  @Column({ name: 'thang_luan_van', type: 'smallint', nullable: true })
  thangLuanVan?: number;

  @Column({ name: 'can_cu_giao', length: 300, nullable: true })
  canCuGiao?: string;

  @Column({ name: 'ngay_du_kien_bao_ve', type: 'date', nullable: true })
  ngayDuKienBaoVe?: string;

  @Column({ name: 'han_nop_luan_an', type: 'date', nullable: true })
  hanNopLuanAn?: string;

  @Column({ name: 'tong_so_thang_gia_han', type: 'int', default: 0 })
  tongSoThangGiaHan: number;

  @Column({ name: 'ngay_gia_han_cuoi', type: 'date', nullable: true })
  ngayGiaHanCuoi?: string;

  @ManyToOne(() => HocVien)
  @JoinColumn({ name: 'ma_hv' })
  hocVien: HocVien;

  @ManyToOne(() => GiangVien)
  @JoinColumn({ name: 'ma_gvhd' })
  giangVienHuongDan: GiangVien;

  @ManyToOne(() => GiangVien, { nullable: true })
  @JoinColumn({ name: 'ma_gvhd2' })
  giangVienHuongDan2?: GiangVien;

  @OneToMany(() => TienDo, (td) => td.deTai)
  tienDo?: TienDo[];
}
