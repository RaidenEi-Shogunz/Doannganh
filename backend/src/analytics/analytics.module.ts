import { OutcomeValidationService } from './outcome-validation.service';
import { SupportService } from './support.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { PlagiarismService } from './plagiarism.service';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { GiangVien } from '../users/entities/giang-vien.entity';
import { BaiBaoKhoaHoc } from '../bai-bao/entities/bai-bao-khoa-hoc.entity';
import { ChuyenNganh } from '../users/entities/chuyen-nganh.entity';
import { TienDo } from '../tien-do/entities/tien-do.entity';
import { HoiDong } from '../hoi-dong/entities/hoi-dong.entity';
import { DonHocVu } from '../don-hoc-vu/entities/don-hoc-vu.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DeTai,
      HocVien,
      GiangVien,
      BaiBaoKhoaHoc,
      ChuyenNganh,
      TienDo,
      HoiDong,
        DonHocVu,
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [OutcomeValidationService, SupportService, AnalyticsService, PlagiarismService],
  exports: [AnalyticsService, PlagiarismService],
})
export class AnalyticsModule {}
