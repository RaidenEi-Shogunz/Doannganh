import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class GvhdDuyetDonDto {
  @ApiProperty({
    description: 'Ý kiến nhận xét và xác nhận của Cán bộ / Giảng viên hướng dẫn',
    example: 'Đồng ý cho NCS tạm dừng học tập để tham gia chương trình trao đổi học thuật quốc tế.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  yKienGvhd: string;
}

export class AdminDuyetDonDto {
  @ApiPropertyOptional({
    description: 'Số Quyết định của Hiệu trưởng / Cơ sở đào tạo',
    example: 'QĐ-SĐH-2026/89',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  quyetDinhSo?: string;

  @ApiPropertyOptional({
    description: 'Ghi chú phê duyệt',
    example: 'Phòng Đào tạo Sau Đại học đã thẩm tra đủ điều kiện và trình Hiệu trưởng ký duyệt.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  ghiChu?: string;
}

export class TuChoiDonDto {
  @ApiProperty({
    description: 'Lý do từ chối đơn học vụ',
    example: 'Chưa đủ điều kiện tạm dừng hoặc chưa có minh chứng hợp lệ.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  lyDoTuChoi: string;
}
