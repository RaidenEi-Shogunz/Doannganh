import { OutcomeValidationService } from './outcome-validation.service';
import { Actor, ReviewSupport, StartSupport, SupportService } from './support.service';
import { BadRequestException, Controller, Param, Patch, ParseUUIDPipe, Query, Get, Post, Body, UseGuards, Res, Header } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { PlagiarismService } from './plagiarism.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { VaiTro } from '../common/enums';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class PlagiarismCheckDto {
  @IsOptional()
  @IsString()
  @MaxLength(250000)
  text?: string;
  @IsOptional()
  @IsString()
  @MaxLength(250000)
  noiDung?: string;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string;
  @IsOptional()
  @IsString()
  @MaxLength(300)
  tieuDe?: string;
  @IsOptional()
  @IsBoolean()
  queryCrossref?: boolean;
}

@ApiTags('analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly validation:OutcomeValidationService,
    private readonly support:SupportService,
    private readonly analyticsService: AnalyticsService,
    private readonly plagiarismService: PlagiarismService,
  ) {}

  @Roles(VaiTro.Admin)
  @Get('doi-chieu-canh-bao')
  measureRisk(@Query('khoang') window?: string,@Query('khoa') cohort?:string) {
    return this.validation.evaluate(window,cohort);
  }

  @Roles(VaiTro.Admin)
  @Post('doi-chieu-canh-bao')
  snapshotRisk(@CurrentUser() actor:Actor) { return this.validation.freeze(actor.maNd); }

  @Get('ho-tro')
  listSupport(@CurrentUser() user:Actor) { return this.support.list(user); }

  @Get('ho-tro/:id')
  topicSupport(@Param('id', ParseUUIDPipe) id:string,@CurrentUser() user:Actor) {
    return this.support.list(user,id);
  }

  @Roles(VaiTro.Admin)
  @Get('canh-bao-de-tai/:id')
  async topicRisk(@Param('id', ParseUUIDPipe) id:string) {
    const [risk] = await this.analyticsService.getPredictiveRiskAnalysis(id);
    return { risk:risk ?? null };
  }

  @Roles(VaiTro.Admin)
  @Post('ho-tro')
  startSupport(@Body() dto:StartSupport,@CurrentUser() user:Actor) { return this.support.start(dto,user); }

  @Roles(VaiTro.GiangVien,VaiTro.HocVien)
  @Patch('ho-tro/:id')
  advanceSupport(@Param('id', ParseUUIDPipe) id:string,@Body() dto:ReviewSupport,@CurrentUser() user:Actor) {
    return this.support.advance(id,dto,user);
  }

  @ApiOperation({ summary: 'Kết quả đào tạo theo ngành, bậc và khóa' })
  @Roles(VaiTro.Admin)
  @Get('ket-qua-theo-khoa')
  outcomes() { return this.analyticsService.cohortOutcomes(); }

  @Roles(VaiTro.Admin)
  @Get('overview')
  async getOverview() {
    return this.analyticsService.getOverview();
  }

  @ApiOperation({ summary: 'Lấy danh sách cảnh báo sớm nguy cơ quá hạn đào tạo (theo hồ sơ đào tạo)' })
  @Roles(VaiTro.Admin, VaiTro.GiangVien)
  @Get('sla-warning')
  async getSlaWarnings(@CurrentUser() user: { maNd: string; vaiTro: VaiTro }) {
    return this.analyticsService.getSlaWarnings(user.vaiTro === VaiTro.GiangVien ? user.maNd : undefined);
  }

  @ApiOperation({ summary: 'Lấy danh sách cảnh báo sớm nguy cơ quá hạn đào tạo (theo hồ sơ đào tạo - Alias)' })
  @Roles(VaiTro.Admin, VaiTro.GiangVien)
  @Get('sla-warnings')
  async getSlaWarningsAlias(@CurrentUser() user: { maNd: string; vaiTro: VaiTro }) {
    return this.getSlaWarnings(user);
  }

  @ApiOperation({ summary: 'Điểm cảnh báo học vụ theo quy tắc và các yếu tố giải thích (0–100)' })
  @Roles(VaiTro.Admin)
  @Get('predictive-risk')
  async getPredictiveRisk() {
    return this.analyticsService.getPredictiveRiskAnalysis();
  }

  @ApiOperation({ summary: 'Phân tích tương quan Pearson giữa điểm đánh giá tiến độ định kỳ và điểm bảo vệ Hội đồng' })
  @Roles(VaiTro.Admin)
  @Get('progress-defense-correlation')
  async getProgressDefenseCorrelation() {
    return this.analyticsService.getProgressDefenseCorrelation();
  }

  @ApiOperation({ summary: 'Phân tích năng suất công bố khoa học và tỷ lệ bài báo ISI/Scopus' })
  @Roles(VaiTro.Admin)
  @Get('publication-productivity')
  async getPublicationProductivity() {
    return this.analyticsService.getPublicationProductivity();
  }

  @ApiOperation({ summary: 'Thống kê xu hướng công bố bài báo khoa học qua các năm' })
  @Roles(VaiTro.Admin)
  @Get('publications')
  async getPublicationTrends() {
    return this.analyticsService.getPublicationTrends();
  }

  @ApiOperation({ summary: 'Thống kê phân bố đề tài theo chuyên ngành đào tạo' })
  @Roles(VaiTro.Admin)
  @Get('majors')
  async getMajorsDistribution() {
    return this.analyticsService.getMajorsDistribution();
  }

  @ApiOperation({ summary: 'Thống kê tải và định mức hướng dẫn của Giảng viên' })
  @Roles(VaiTro.Admin)
  @Get('workload')
  async getSupervisorWorkload() {
    return this.analyticsService.getSupervisorWorkload();
  }

  @ApiOperation({ summary: 'Đối sánh với tiêu đề nội bộ và tùy chọn tra cứu tiêu đề qua Crossref' })
  @ApiBody({ type: PlagiarismCheckDto })
  @Roles(VaiTro.Admin)
  @Post('plagiarism-check')
  async checkPlagiarism(@Body() dto: PlagiarismCheckDto) {
    const textToScan = dto.text || dto.noiDung || '';
    const titleToUse = dto.title || dto.tieuDe;
    return this.plagiarismService.scanDocument(textToScan, titleToUse, dto.queryCrossref);
  }

  @ApiOperation({
    summary: 'Mặc định tổng hợp. Chọn scope=detail cho báo cáo có danh tính hoặc deadlines cho lịch theo dõi.',
  })
  @Roles(VaiTro.Admin)
  @Header('Content-Type', 'application/json')
  @Header('Content-Disposition', 'attachment; filename="dashboard_export.json"')
  @Get('export')
  async exportDashboard(@Res() res: Response, @CurrentUser() actor: Actor, @Query('scope') scope = 'summary') {
    if (scope !== 'summary' && scope !== 'detail' && scope !== 'deadlines') {
      throw new BadRequestException('Phạm vi báo cáo không hợp lệ.');
    }
    const data = await this.analyticsService.exportDashboardReport(actor.maNd, scope);
    res.json(data);
  }
}
