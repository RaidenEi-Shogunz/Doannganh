import { IsIn, IsUUID, MinLength, Equals, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Max, Min } from 'class-validator';

export class XacNhanNhapHocDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  mshv?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maChuyenNganh?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  khoaHoc?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayNhapHoc?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayThongBaoTuyenSinh?: string;

  @IsOptional() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayCongNhan?: string;

  @IsOptional() @IsInt() @Min(36) @Max(48)
  thangChuan?: number;

  @IsOptional() @IsInt() @Min(1) @Max(120)
  thangChuanThacSi?: number;

  @IsOptional() @IsInt() @Min(36) @Max(120)
  thangToiDa?: number;

  @IsOptional() @IsString() @MaxLength(200)
  canCuDaoTao?: string;
}

export class DoiChieuTotNghiepDto {
  @IsUUID() id: string;

  @IsIn(['XacNhan', 'TraLai']) ketQua: 'XacNhan' | 'TraLai';

  @IsString() @MinLength(8) @MaxLength(500) nhanXet: string;
}

export class GhiNhanTotNghiepDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  soQuyetDinh: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayQuyetDinh: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileUrl: string;

  @Equals(true)
  daDoiChieu: boolean;
}
