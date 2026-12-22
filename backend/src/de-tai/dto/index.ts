import { databaseIdPattern } from '../../common/database-id';
import { IsIn, IsInt, Max, Min, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { LoaiMinhChungBaoVe, TrangThaiDeTai, TrangThaiMinhChung } from '../../common/enums';

export class CreateDeTaiDto {
  @ApiProperty({ example: 'Nghiên cứu ứng dụng Học sâu trong phân tích dữ liệu y tế' })
  @IsNotEmpty({ message: 'Tên đề tài không được để trống' })
  @IsString()
  @MaxLength(300)
  tenDt: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  tenDtEn?: string;

  @IsOptional()
  @IsString()
  @MaxLength(15000)
  thuyetMinh?: string;

  @IsOptional()
  @Matches(/^\/api\/v1\/upload\/files\/[\w.-]+$/)
  @MaxLength(255)
  fileDeCuong?: string;

  @ApiProperty({ example: 'uuid-gvhd-1' })
  @IsNotEmpty({ message: 'Giảng viên hướng dẫn 1 không được để trống' })
  @Matches(databaseIdPattern)
  maGvhd: string;

  @ApiProperty({ example: 'uuid-gvhd-2', required: false })
  @IsOptional()
  @Matches(databaseIdPattern)
  maGvhd2?: string;

  @ApiProperty({ example: '2027-06-30', required: false })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayDuKienBaoVe?: string;
}

export class FinalSubmissionDto {
  @Matches(/^\/api\/v1\/upload\/files\/[\w.-]+\.pdf$/i) @MaxLength(255)
  fileUrl:string;
  @IsString() @Matches(/\S/) @MaxLength(2500)
  giaiTrinh:string;
}
export class FinalReviewDto {
  @IsInt() @Min(1) phienBan:number;
  @IsIn(['CanBoSung','DaDuyet']) ketQua:'CanBoSung'|'DaDuyet';
  @IsString() @Matches(/\S/) @MaxLength(2500) nhanXet:string;
}

import { QuyCheBaoVe } from '../../common/enums';

class PolicyDto {
  @IsEnum(QuyCheBaoVe)
  quyCheDaoTao: QuyCheBaoVe;
}

export class MasterPlanDto extends PolicyDto {
  @IsOptional() @IsInt() @Min(6) @Max(9)
  tinChiDeAn?: number;

  @IsIn(['NghienCuu','UngDung'])
  dinhHuong: 'NghienCuu' | 'UngDung';

  @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayGiaoDeTai: string;

  @IsInt() @Min(1) @Max(36)
  thangLuanVan: number;

  @IsString() @Matches(/\S/) @MaxLength(300)
  canCuGiao: string;
}

export class DoctoralPlanDto extends PolicyDto {
  @IsOptional() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayTrinhLuanAn?: string;

  @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/)
  ngayCongNhan: string;

  @IsInt() @Min(36) @Max(48)
  thangChuan: number;

  @IsInt() @Min(36) @Max(120)
  thangToiDa: number;

  @IsString() @IsNotEmpty() @MaxLength(200)
  canCuDaoTao: string;
}

export class NopMinhChungBaoVeDto {
  @IsOptional() @IsString() @MaxLength(500)
  lyDoThay?: string;

  @IsEnum(LoaiMinhChungBaoVe)
  loai: LoaiMinhChungBaoVe;

  @Matches(/^\/api\/v1\/upload\/files\/[\w.-]+$/)
  @MaxLength(255)
  fileUrl: string;
}

export class DuyetMinhChungBaoVeDto {
  @IsOptional() @Matches(databaseIdPattern)
  maBb?: string;

  @IsOptional() @IsString() @MaxLength(100)
  vaiTroXacMinh?: string;

  @IsOptional() @IsString() @MaxLength(500)
  canCuThayThe?: string;

  @IsEnum(LoaiMinhChungBaoVe)
  loai: LoaiMinhChungBaoVe;

  @IsEnum(TrangThaiMinhChung)
  trangThai: TrangThaiMinhChung;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  ghiChu: string;
}

export class UpdateTrangThaiDeTaiDto {
  @ApiProperty({ enum: TrangThaiDeTai, example: TrangThaiDeTai.DaDuyet })
  @IsEnum(TrangThaiDeTai)
  trangThai: TrangThaiDeTai;
}

export class HanNopLuanAnDto {
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  hanNopLuanAn: string;
}
