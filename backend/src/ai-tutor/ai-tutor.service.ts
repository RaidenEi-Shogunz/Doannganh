import { passingReviews } from '../tien-do/report-periods';
import { localInformation, scopeReply, regulationPart, partialGuidance } from './information-scope';
import { MonHocService } from '../mon-hoc/mon-hoc.service';
import { asksAboutTerms, termAdvice } from './semester-advice';
import { gpaScenario, explainGpa } from './gpa-plan';
import { practiceTurn } from './practice';
import { DefenseReadinessService } from '../de-tai/defense-readiness.service';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { studyOptions } from './study-options';
import { schoolQuestions, explainCalculation } from './academic-advice';
import { evaluateCourseRequirements } from '../mon-hoc/course-requirements';
import { doctoralClock } from '../common/doctoral-plan';
import { dateInVietnam } from '../common/academic-dates';
import { Not } from 'typeorm';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Response } from 'express';
import { DataSource, Repository } from 'typeorm';
import { HocVien } from '../users/entities/hoc-vien.entity';
import { HoiDong } from '../hoi-dong/entities/hoi-dong.entity';
import { fold, resolveTutorQuestion } from './tutor-context';
import { CapDanhGia, NguoiGui, TrangThaiDeTai, VaiTro, TrinhDo } from '../common/enums';
import { ChatAiDto } from './dto/chat-ai.dto';
import { CustomKbChunk } from './entities/custom-kb-chunk.entity';
import { HoithoaiAi } from './entities/hoithoai-ai.entity';
import { TinnhanAi } from './entities/tinnhan-ai.entity';
import { KNOWLEDGE_BASE_QUY_CHE, QuyCheChunk } from './knowledge-base.data';
import { OpenRouterService } from './openrouter.service';
import { RagService, ScoredChunk } from './rag.service';

type Citation = Omit<ScoredChunk, 'tuKhoa' | 'maTl'>;
type SourceInput = Omit<QuyCheChunk, 'id' | 'coQuan' | 'tuKhoa'> & { coQuan?: string; tuKhoa?: string[] };
const disabledPrefix = '_disabled_';

// Capture the curated public corpus before loading institution-specific records.
// Only fixed fields from these copies may be included in an external summary.
const publicCorpus = new Map(KNOWLEDGE_BASE_QUY_CHE.map(c => [c.id,{...c}]));
function publicSummary(sources:ScoredChunk[], question:string) {
  const references:ScoredChunk[] = [];
  for(const source of sources) {
    const ref=publicCorpus.get(source.id);
    if(!ref || ref.noiDung!==source.noiDung || ref.soHieu!==source.soHieu) return null;
    references.push({...ref,confidence:source.confidence,similarityScore:source.similarityScore});
  }
  if(!references.length) return null;
  const focus = /thang|ngay|thoi han|bao lau/.test(question) ? 'thời hạn và mốc bắt đầu'
    : /thanh vien|bao nhieu nguoi/.test(question) ? 'số lượng và vai trò thành viên'
    : /diem|tin chi/.test(question) ? 'điểm và tín chỉ' : 'điều kiện và phạm vi áp dụng';
  return {references,instruction:'Tóm tắt '+focus+' của điều khoản đầu tiên. Chỉ bổ sung điều khoản thứ hai khi trực tiếp liên quan.'};
}
const toCitation = ({ tuKhoa, maTl, ...citation }: ScoredChunk): Citation => citation;

@Injectable()
export class AiTutorService {
  constructor(
    @InjectRepository(HoithoaiAi) private readonly conversations: Repository<HoithoaiAi>,
    @InjectRepository(TinnhanAi) private readonly messages: Repository<TinnhanAi>,
    @InjectRepository(CustomKbChunk) private readonly documents: Repository<CustomKbChunk>,
    private readonly rag: RagService,
    private readonly provider: OpenRouterService,
    private readonly dataSource: DataSource,
    private readonly readiness: DefenseReadinessService,
    private readonly courses: MonHocService,
  ) {}

  async onModuleInit() {
    const stored = await this.documents.find();
    for (const row of stored) {
      const builtin = KNOWLEDGE_BASE_QUY_CHE.find((chunk) => chunk.id === row.chunkId);
      if (builtin) {
        if (!row.isActive) builtin.id = disabledPrefix + row.chunkId;
      } else {
        const { chunkId, soHieu, tenVanBan, coQuan, dieuKhoan, tieuDe, noiDung, tuKhoa, linkGoc } = row;
        KNOWLEDGE_BASE_QUY_CHE.push({
          id: row.isActive ? chunkId : disabledPrefix + chunkId,
          soHieu, tenVanBan, coQuan, dieuKhoan, tieuDe, noiDung, tuKhoa, linkGoc,
        });
      }
    }
    this.rag.buildVectorIndex();
  }

  async listSessions(userId: string) {
    const sessions = await this.conversations.createQueryBuilder('ht')
      .select('ht.maHt', 'maHt')
      .addSelect('ht.chuDe', 'chuDe')
      .addSelect('ht.thoiGianBatDau', 'thoiGianBatDau')
      .leftJoin('ht.tinNhan', 'tn')
      .addSelect('COUNT(tn.maTn)::int', 'soTinNhan')
      .addSelect('COALESCE(MAX(tn.thoiGian), ht.thoiGianBatDau)', 'capNhatLuc')
      .where('ht.maNd = :userId', { userId })
      .groupBy('ht.maHt')
      .orderBy('COALESCE(MAX(tn.thoiGian), ht.thoiGianBatDau)', 'DESC').addOrderBy('ht.maHt', 'DESC')
      .limit(50)
      .getRawMany<{ maHt: string; chuDe: string | null; thoiGianBatDau: Date; capNhatLuc: Date; soTinNhan: number }>();
    return sessions.map(item => ({...item, chuDe:item.chuDe ? this.rag.redactSensitivePii(item.chuDe) : null}));
  }

  async readSession(userId: string, maHt: string) {
    await this.requireSession(userId, maHt);
    const messages = await this.recentMessages(maHt, 100);
    return messages.map(message => ({...message, noiDung:this.rag.redactSensitivePii(message.noiDung)}));
  }

  async deleteSession(userId: string, maHt: string) {
    const result = await this.conversations.delete({ maHt, maNd: userId });
    if (!result.affected) throw new NotFoundException('Không tìm thấy hội thoại');
  }

  async clearSessions(userId: string) {
    await this.conversations.delete({ maNd: userId });
  }

  async chat(userId: string, dto: ChatAiDto) {
    const turn = await this.prepareTurn(userId, dto);
    const request = turn.allowExternal && !turn.directReply && publicSummary(turn.sources,fold(turn.question));
    const generated = request
      ? await this.provider.generateChatCompletion(this.rag.buildSystemPrompt(request.references), request.instruction, turn.model, [])
      : null;
    const reply = this.rag.redactSensitivePii(generated || turn.directReply || this.rag.generateLocalSynthesizedAnswer(turn.query, turn.sources, turn.cohortNote));
    const citations = turn.sources.map(toCitation);
    const maHt = await this.saveTurn(userId, dto.maHt, turn.question, reply, citations, turn.sources[0]?.maTl);
    return {
      reply, citations, maHt, modelUsed: generated ? 'OpenRouter' : turn.label,
      time: new Date().toISOString(),
    };
  }

  async chatStream(userId: string, dto: ChatAiDto, res: Response) {
    const turn = await this.prepareTurn(userId, dto);
    const citations = turn.sources.map(toCitation);
    const send = (payload: object) => {
      if (!res.destroyed) res.write('data: ' + JSON.stringify(payload) + '\n\n');
    };
    send({ citations, safeQuestion: turn.question });
    let reply = '';
    let modelUsed = turn.label;
    const request = turn.allowExternal && !turn.directReply && publicSummary(turn.sources,fold(turn.question));
    if (request) {
      const stream = this.provider.generateChatCompletionStream(
        this.rag.buildSystemPrompt(request.references), request.instruction, turn.model, [],
      );
      for await (const token of stream) {
        if (res.destroyed) return;
        if (token === '[STREAMING_UNAVAILABLE]' || token === '[STREAM_ERROR]') {
          reply = '';
          break;
        }
        reply += token;
        // Buffer partial tokens until redaction is complete.
      }
      if (reply) modelUsed = 'OpenRouter';
    }
    reply = this.rag.redactSensitivePii(reply || turn.directReply || this.rag.generateLocalSynthesizedAnswer(turn.query, turn.sources, turn.cohortNote));
    if (res.destroyed) return;
    const maHt = await this.saveTurn(userId, dto.maHt, turn.question, reply, citations, turn.sources[0]?.maTl);
    send({ done: true, maHt, reply, modelUsed });
    if (!res.destroyed) res.write('data: [DONE]\n\n');
  }

  private async prepareTurn(userId: string, dto: ChatAiDto) {
    const raw = dto.cauHoi.trim();
    if (!raw) throw new BadRequestException('Câu hỏi không được để trống');
    if (dto.maHt) await this.requireSession(userId, dto.maHt);
    const question = this.rag.redactSensitivePii(raw);
    const probe = this.rag.checkSecurityOrModelProbe(raw);
    const configured = process.env.OPENROUTER_MODEL || 'openrouter/free';
    const model = dto.model || configured;
    if (dto.model && dto.model!==configured && dto.model!=='openrouter/free' &&
        (!dto.model.endsWith(':free') || !(await this.getAvailableModels()).some(m=>m.id===dto.model && m.isFree))) {
      throw new BadRequestException('Chỉ có thể chọn mô hình miễn phí từ danh mục');
    }
    const gap = !probe && localInformation(question);
    if (gap === 'review') return {
      directReply: await this.progressReview(userId, fold(question)), sources: [],
      label: 'Hồ sơ cá nhân · xử lý tại trường', allowExternal: false, model, history: [],
      question, query: question, cohortNote: '', scopeNote: '',
    };
    const academicPart = gap ? regulationPart(question) : undefined;
    if (gap && !academicPart) return {
      directReply: scopeReply(gap), sources: [], label: 'Thông tin ngoài kho quy chế',
      allowExternal: false, model, history: [], question, query: question, cohortNote: '', scopeNote: '',
    };
    const previous = dto.maHt && !probe ? await this.recentMessages(dto.maHt, 12) : [];
    const lastAnswer = previous[previous.length - 1];
    const practice = !probe && !gap && practiceTurn(question, lastAnswer?.nguoiGui === NguoiGui.AI ? lastAnswer.noiDung : '');
    if (practice) return { ...practice, allowExternal:false, question, label: 'Ôn tập quy chế', model, history: [], cohortNote: '', query: question, scopeNote: '' };
    const learner = probe ? null : await this.dataSource.getRepository(HocVien).findOne({
      where: { maHv: userId }, select: { maHv:true, maChuyenNganh:true, khoaHoc:true, trangThai:true, trinhDo: true, ngayThongBaoTuyenSinh: true, ngayNhapHoc: true, ngayCongNhan: true, thangToiDa: true, canCuDaoTao: true },
    });
    const questions = previous.filter((message) => message.nguoiGui === NguoiGui.User).map((message) => message.noiDung).filter((text) => !localInformation(text));
    const scenario = !probe && !gap && gpaScenario(question,questions);
    if (scenario) {
      const directReply = 'clarify' in scenario ? scenario.clarify : !learner
        ? 'Cần hồ sơ học viên để mô phỏng GPA của bạn.'
        : explainGpa((await this.courses.tinhGpaHocVien(userId)).chiTiet,scenario);
      return {directReply, allowExternal:false, sources:[],question,label:'Mô phỏng từ bảng điểm tại trường',
        model,history:[],cohortNote:'',query:question,scopeNote:''};
    }
    const inquiry = academicPart ?? question;
    let context = resolveTutorQuestion(inquiry, questions, learner ?? undefined);
    if (learner && context.clarification && context.scope.stage === 'hoiDong' && context.scope.degree === learner.trinhDo) {
      const council = await this.dataSource.getRepository(HoiDong).findOne({
        where: { deTai: { maHv: userId }, capDanhGia: CapDanhGia.CapTruong },
        select: { maHd: true, quyChe: true, ngayBaoVe: true, lanBaoVe: true }, order: { ngayBaoVe: 'DESC', lanBaoVe: 'DESC', maHd: 'DESC' },
      });
      if (council?.quyChe) context = resolveTutorQuestion(inquiry, questions, { ...learner, quyChe: council.quyChe });
    }
    let matchedPlan = false;
    if (learner && context.scope.degree === learner.trinhDo && (context.clarification || context.scope.stage === 'hoiDong')) {
      const topic = await this.dataSource.getRepository(DeTai).findOne({
        where:{maHv:userId,trangThai:Not(TrangThaiDeTai.TuChoi)},
        select:{maDt:true,quyCheDaoTao:true,dinhHuong:true}, order:{ngayDangKy:'DESC',maDt:'DESC'},
      });
      if (topic?.quyCheDaoTao && context.clarification) {
        context = resolveTutorQuestion(inquiry,questions,{...learner,quyChe:topic.quyCheDaoTao});
        matchedPlan = true;
      }
      if (topic?.dinhHuong === 'UngDung' && context.scope.stage === 'hoiDong' &&
          !/\b(luan van|nghien cuu|de an|do an)\b/.test(fold(context.query))) {
        context.query += ' đề án ứng dụng';
        context.scope.stage = undefined;
        matchedPlan = true;
      }
    }
    const words = fold(inquiry);
    const personal = /\b(em|toi|minh)\b/.test(words) && /\b(bao ve|tot nghiep)\b/.test(words)
      && /\b(con thieu|thieu gi|ho so|du dieu kien|con can|da du|san sang)\b/.test(words);
    const support = /\b(ho tro hoc vu|ke hoach ho tro|can thiep|cham tien do|nguy co cua|canh bao cua|ho tro tien do)\b/.test(words);
    const pathway = /\b(lo trinh|ke hoach hoc tap|mon con thieu|thieu mon|hoc phan con thieu|con thieu (?:may|bao nhieu) tin chi|gpa cua|diem trung binh cua|nen dang ky mon|lop dang mo|nen hoc mon)\b/.test(words);
    const byTerm = !probe && asksAboutTerms(words);
    const parts = probe ? [] : schoolQuestions(words);
    if (byTerm) parts.unshift(learner ? termAdvice(await this.courses.tinhGpaHocVien(userId))
      : 'Cần hồ sơ học viên để xem kết quả học kỳ của bạn.');
    if (!probe && support) parts.push(await this.supportAdvice(userId,learner));
    if (!probe && pathway && !byTerm) parts.push(await this.studyPath(userId,learner));
    if (!probe && personal) parts.push(await this.personalReadiness(userId, learner, words.includes('tot nghiep')));
    const local = parts.join('\n\n');
    const label = local ? personal || support || pathway || byTerm ? 'Hồ sơ cá nhân · xử lý tại trường' : 'Tra cứu nội bộ' : 'Tra cứu trong kho quy chế';
    const candidates = local || probe || context.clarification ? [] : await this.rag.searchRelevantChunksAsync(context.query, 3, context.scope);
    const calculation = explainCalculation(words,candidates);
    const compare = /\b(so sanh|phan biet|khac nhau|ca hai|doi chieu)\b/.test(words);
    const amendment = candidates[0]?.id === 'tt53-9' ? 'tt95-14'
      : candidates[0]?.id === 'tt53-12' && /\b(khong dong y|lan hai|lan thu hai|phan doi)\b/.test(words) ? 'tt95-15' : undefined;
    const sources = candidates.slice(0, !calculation && compare ? 2 : 1);
    const linked = amendment && candidates.find(c=>c.id===amendment);
    if (!calculation && linked && !sources.includes(linked) && sources.length < 2) sources.push(linked);
    const allowExternal = !gap && !local && process.env.TUTOR_EXTERNAL_ENABLED === 'true' && question === raw && !matchedPlan &&
      !context.previousTurns && !context.cohortNote && !/\b(em|cua toi|ho so|ma so|mshv|dia chi|ho ten|so dien thoai)\b/.test(words);
    // Do not forward dialogue text, previous turns, cohort notes or custom sources.
    const history: {role: 'user' | 'assistant'; content: string}[] = [];
    const missingRepeatRule = context.repeatCouncil && sources.length && !sources.some((source) => /đánh giá lại|bảo vệ lại/i.test(source.noiDung));
    const mainReply = probe || local || context.clarification || calculation || (missingRepeatRule
      ? 'Điều khoản về hội đồng trong kho hiện chưa nêu điều kiện bảo vệ lần hai cho trường hợp này. Bạn cần đối chiếu văn bản đầy đủ và quy định của cơ sở đào tạo.'
      : undefined);
    const directReply = gap
      ? (mainReply || this.rag.generateLocalSynthesizedAnswer(context.query, sources, context.cohortNote))
        + '\n\n' + partialGuidance(gap)
      : mainReply;
    return { question, allowExternal, label: label as string, directReply, model, sources, history, cohortNote: context.cohortNote,
      query: context.query, scopeNote: context.scopeNote };
  }

  private async progressReview(userId: string, words: string) {
    // Authorize through ownership. Read no attachments, grades, comments or reviewer identifiers.
    const period = /\bky(?: bao cao)? (\d{1,3})\b/.exec(words)?.[1];
    const [report] = await this.dataSource.query<Array<{period:number; revision:number; status:string|null}>>(
      `WITH topic AS (
          SELECT ma_dt FROM de_tai WHERE ma_hv=$1 AND trang_thai<>$2
          ORDER BY ngay_dang_ky DESC, ma_dt DESC LIMIT 1
       )
       SELECT t.ky_bao_cao AS period, t.phien_ban AS revision, t.danh_gia_kq AS status
         FROM tien_do t JOIN topic d USING (ma_dt)
         WHERE t.ky_bao_cao IS NOT NULL AND ($3::int IS NULL OR t.ky_bao_cao=$3)
         ORDER BY t.ky_bao_cao DESC, t.phien_ban DESC, t.lan_bao_cao DESC LIMIT 1`,
      [userId, TrangThaiDeTai.TuChoi, period ? Number(period) : null],
    );
    if (!report) return 'Chưa có báo cáo được gán kỳ phù hợp trong hồ sơ của bạn. Hãy kiểm tra mục Tiến độ.';
    const result = !report.status ? 'chưa có kết quả đánh giá'
      : passingReviews.includes(report.status) ? 'đã được đánh giá đạt'
        : report.status === 'CanBoSung' ? 'cần bổ sung' : 'đã có kết quả, cần kiểm tra chi tiết';
    return '**Tiến độ trong hồ sơ của bạn**\n\n' + (period ? 'Kỳ được hỏi' : 'Kỳ có số thứ tự cao nhất đã nộp')
      + ' là kỳ ' + report.period + ', lần nộp ' + report.revision + '. Báo cáo ' + result
      + '. Xem mục Tiến độ để đối chiếu. Trạng thái đánh giá không xác nhận chữ ký trên tệp.';
  }

  private async supportAdvice(userId:string, learner:HocVien | null) {
    if (!learner) return 'Hãy đăng nhập bằng tài khoản học viên để xem kế hoạch hỗ trợ.';
    const rows = await this.dataSource.query<Array<{ke_hoach:string; han:string; trang_thai:string; ho_ten:string; noi_dung:string}>>(`
      SELECT h.ke_hoach, h.han::text, h.trang_thai, g.ho_ten, e.noi_dung
      FROM ho_tro_hoc_vu h JOIN de_tai d ON d.ma_dt=h.ma_dt JOIN nguoi_dung g ON g.ma_nd=h.ma_gv
      JOIN su_kien_ho_tro e ON e.ma_ho_tro=h.id AND e.phien_ban=h.phien_ban
      WHERE d.ma_hv=$1 AND h.trang_thai<>'HoanTat' ORDER BY h.han`,[userId]);
    if (!rows.length) return 'Bạn chưa có kế hoạch hỗ trợ đang mở. Gõ “Em còn thiếu gì để bảo vệ?” để kiểm tra từng tiêu chí, sau đó trao đổi với người hướng dẫn.';
    return rows.map(r=>['**Kế hoạch hỗ trợ của bạn** · ' + r.ho_ten,
      r.ke_hoach, (r.han<dateInVietnam()?'Đã quá hạn ':'Hạn hoàn thành ') + r.han + '.',
      r.trang_thai==='ChoDuyet' ? 'Đã nộp kết quả, đang chờ giảng viên đánh giá.' :
      (r.trang_thai==='CanBoSung' ? 'Cần bổ sung theo nhận xét của giảng viên. ' + r.noi_dung + '\n' : '') +
        'Mở Đề tài, chọn Kế hoạch hỗ trợ, ghi kết quả và gửi cho người hướng dẫn.'].join('\n\n')).join('\n\n');
  }

  private async studyPath(userId:string, learner:HocVien | null) {
    if (!learner) return 'Cần hồ sơ học viên để lập lộ trình cá nhân.';
    const [progress, grades] = await Promise.all([
      evaluateCourseRequirements(learner,this.dataSource.manager),this.courses.tinhGpaHocVien(userId),
    ]);
    const eligible = learner.trangThai==='DangHoc' && !progress.dat;
    const options = eligible ? await studyOptions(learner,this.dataSource.manager) : [];
    const retry = grades.chiTiet.filter(item=>item.trangThai==='Không đạt').map(item=>item.tenMh);
    return ['**Lộ trình học tập của bạn** · ' + (grades.tongMonCoDiem ? 'GPA ' + grades.gpa10 + '/10' : 'Chưa có điểm'),
      progress.chiTiet, eligible && retry.length ? 'Trao đổi với cố vấn về học lại hoặc học thay thế. ' + retry.join(', ') : '',
      learner.trangThai==='BaoLuu' ? 'Bạn đang bảo lưu. Hãy nộp đơn quay lại học và chờ quyết định trước khi đăng ký học phần.' :
      learner.trangThai==='TotNghiep' ? 'Bạn đã tốt nghiệp chương trình này.' :
      learner.trangThai==='ThoiHoc' ? 'Hồ sơ đã thôi học. Liên hệ phòng đào tạo nếu cần đối chiếu.' :
      progress.dat ? 'Đã đạt yêu cầu học phần. Hãy kiểm tra hồ sơ bảo vệ và thời hạn đề tài.' :
        'Ưu tiên môn bắt buộc còn thiếu. Đối chiếu lớp đang mở và lịch đăng ký ở mục Học phần trước khi chọn môn tự chọn.',
      eligible ? (options.length ? '**Lớp có thể cân nhắc** · Ưu tiên học phần bắt buộc, còn chỗ và trong giới hạn tín chỉ. Mỗi kỳ là một phương án.\n' + options.join('\n') +
        '\nChỗ trống được kiểm tra lại khi đăng ký.' : 'Chưa thấy lớp đang mở phù hợp với số tín chỉ còn lại.') : '',
      'Nguồn từ bảng điểm và chương trình theo khóa của bạn.'].filter(Boolean).join('\n\n');
  }

  private async personalReadiness(userId: string, learner: HocVien | null, graduation: boolean) {
    if (!learner) return 'Bạn cần đăng nhập bằng tài khoản học viên có hồ sơ đào tạo để đối chiếu điều kiện bảo vệ.';
    if (graduation) {
      const outcome = await this.courses.kiemTraDieuKienTotNghiep(userId);
      return ['**Xét tốt nghiệp** · ' + outcome.ketLuan, ...outcome.dieuKienList.map(c =>
        '- ' + c.tieu_chi + ' · ' + (c.dat ? 'Đạt' : 'Chưa đạt') + '. ' + c.chi_tiet),
        'Nguồn từ bảng điểm, kết quả hội đồng và hồ sơ ngoại ngữ của bạn.'].join('\n\n');
    }
    const topic = await this.dataSource.getRepository(DeTai).findOne({
      where: { maHv: userId, trangThai: Not(TrangThaiDeTai.TuChoi) },
      select: { maDt: true, hanNopLuanAn: true, ngayTrinhLuanAn:true, trangThai: true }, order: { ngayDangKy: 'DESC', maDt: 'DESC' },
    });
    if (!topic) return 'Bạn chưa có đề tài đang xử lý. Hãy mở mục Đề tài để đăng ký và chọn người hướng dẫn.';
    const { tieuChi } = await this.readiness.getChecklist(topic.maDt, { maNd: userId, vaiTro: VaiTro.HocVien });
    const missing = tieuChi.filter(item => !item.dat);
    const result = ['**Điều kiện bảo vệ của bạn** · Đạt ' + (tieuChi.length - missing.length) + '/' + tieuChi.length + ' tiêu chí.'];
    const owner = (item: typeof missing[number]) => item.evidence?.trangThai === 'ChoDuyet' ? 'Đang chờ duyệt'
      : item.canSubmit || item.id === 'HocPhan' ? 'Bạn cần thực hiện'
      : item.id === 'TienDo' ? 'Đối chiếu với người hướng dẫn' : 'Phòng đào tạo đối chiếu';
    for (const group of ['Bạn cần thực hiện','Đối chiếu với người hướng dẫn','Đang chờ duyệt','Phòng đào tạo đối chiếu']) {
      const items = missing.filter(item=>owner(item)===group);
      if (!items.length) continue;
      result.push('**' + group + '**');
      for (const item of items) {
      const detail = ['HocPhan', 'TienDo','ThoiGian'].includes(item.id) ? item.chiTiet
        : item.evidence?.trangThai === 'ChoDuyet' ? 'Đã nộp, đang chờ duyệt.'
        : item.canSubmit ? 'Nộp minh chứng tại trang chi tiết đề tài.' : 'Liên hệ phòng đào tạo để đối chiếu.';
        result.push('- ' + item.ten + '. ' + detail);
      }
    }
    if (!missing.length) result.push('Các tiêu chí đã đạt. Kiểm tra bước xác nhận của người hướng dẫn và quyết định của phòng đào tạo.');
    if (learner.trinhDo === TrinhDo.TienSi && learner.ngayNhapHoc) {
      const clock = doctoralClock(learner, dateInVietnam(), topic.hanNopLuanAn);
      result.push(topic.ngayTrinhLuanAn ? 'Đã trình luận án ngày ' + topic.ngayTrinhLuanAn + '.' : 'Hạn theo dõi ' + clock.deadline + ', hạn tối đa trình luận án ' + clock.maximum + (clock.provisional ? ' (tạm tính, cần đối chiếu quyết định công nhận).' : '.'));
    }
    result.push('Nguồn từ hồ sơ đề tài của bạn. Phòng đào tạo xét tốt nghiệp theo thủ tục riêng.');
    return result.join('\n\n');
  }

  private async requireSession(userId: string, maHt: string) {
    const row = await this.conversations.findOneBy({ maHt, maNd: userId });
    if (!row) throw new NotFoundException('Không tìm thấy hội thoại');
    return row;
  }

  private async recentMessages(maHt: string, take: number) {
    const messages = await this.messages.find({ where: { maHt }, order: { thoiGian: 'DESC', maTn: 'DESC' }, take });
    return messages.reverse();
  }

  private async saveTurn(userId: string, maHt: string | undefined, question: string, reply: string, citations: Citation[], source?: string) {
    return this.dataSource.transaction(async (manager) => {
      let session = maHt ? await manager.findOne(HoithoaiAi, {
        where: { maHt, maNd: userId }, lock: { mode: 'pessimistic_write' },
      }) : null;
      if (maHt && !session) throw new NotFoundException('Không tìm thấy hội thoại');
      if (!session) session = await manager.save(HoithoaiAi, { maNd: userId, chuDe: question.slice(0, 80) });
      const timestamp = new Date();
      await manager.insert(TinnhanAi, [
        { maHt: session.maHt, nguoiGui: NguoiGui.User, noiDung: question, thoiGian: timestamp },
        { maHt: session.maHt, nguoiGui: NguoiGui.AI, noiDung: reply,
          thoiGian: new Date(timestamp.getTime() + 1), citations, maTlThamchieu: source },
      ]);
      return session.maHt;
    });
  }

  getAvailableModels() {
    return this.provider.getAvailableModels();
  }

  getRegulationDocuments() {
    return KNOWLEDGE_BASE_QUY_CHE.filter((chunk) => !chunk.id.startsWith(disabledPrefix));
  }

  getKnowledgeBaseAdmin() {
    const chunks = KNOWLEDGE_BASE_QUY_CHE;
    const totals = new Map<string, number>();
    for (const chunk of chunks) totals.set(chunk.soHieu, (totals.get(chunk.soHieu) || 0) + 1);
    return {
      tongChunk: chunks.length,
      tongVanBan: totals.size,
      tongTuKhoa: new Set(chunks.flatMap((chunk) => chunk.tuKhoa)).size,
      phanBoVanBan: [...totals].map(([soHieu, soChunk]) => ({ soHieu, soChunk })),
      chunks: chunks.map((chunk) => ({ ...chunk, noiDungTomTat: chunk.noiDung.slice(0, 120) })),
    };
  }

  async addKnowledgeBaseChunk(dto: SourceInput) {
    const soHieu = dto.soHieu.trim();
    const dieuKhoan = dto.dieuKhoan.trim();
    if (KNOWLEDGE_BASE_QUY_CHE.some((chunk) => chunk.soHieu === soHieu && chunk.dieuKhoan === dieuKhoan)) {
      throw new ConflictException('Số hiệu và điều khoản này đã có trong kho tri thức');
    }
    const chunk: QuyCheChunk = {
      id: 'custom-' + randomUUID(), soHieu, dieuKhoan, tieuDe: dto.tieuDe.trim(), noiDung: dto.noiDung.trim(),
      tenVanBan: dto.tenVanBan.trim(), coQuan: dto.coQuan?.trim() || 'Cơ sở đào tạo',
      tuKhoa: dto.tuKhoa || [], linkGoc: dto.linkGoc,
    };
    await this.persistChunk(chunk, true);
    KNOWLEDGE_BASE_QUY_CHE.push(chunk);
    this.rag.buildVectorIndex();
    return { success: true, message: 'Đã lưu nguồn tham chiếu vào kho tri thức.', chunk };
  }

  async toggleKnowledgeBaseChunk(id: string) {
    const realId = id.replace(disabledPrefix, '');
    const chunk = KNOWLEDGE_BASE_QUY_CHE.find((item) => item.id.replace(disabledPrefix, '') === realId);
    if (!chunk) throw new NotFoundException('Không tìm thấy nguồn tham chiếu');
    const activate = chunk.id.startsWith(disabledPrefix);
    await this.persistChunk(chunk, activate);
    chunk.id = activate ? realId : disabledPrefix + realId;
    this.rag.buildVectorIndex();
    return { success: true, newStatus: activate ? 'active' : 'disabled', message: 'Đã lưu trạng thái nguồn tham chiếu.' };
  }

  async deleteKnowledgeBaseChunk(id: string) {
    const realId = id.replace(disabledPrefix, '');
    if (!realId.startsWith('custom-')) throw new BadRequestException('Có thể ẩn nguồn quy chế có sẵn trong kho.');
    await this.documents.delete({ chunkId: realId });
    const index = KNOWLEDGE_BASE_QUY_CHE.findIndex((chunk) => chunk.id.replace(disabledPrefix, '') === realId);
    if (index !== -1) KNOWLEDGE_BASE_QUY_CHE.splice(index, 1);
    this.rag.buildVectorIndex();
    return { success: true, message: 'Đã xóa nguồn tham chiếu.' };
  }

  private async persistChunk(chunk: QuyCheChunk, isActive: boolean) {
    const { id, trinhDo, chuDeTraCuu, ...data } = chunk;
    await this.documents.upsert({ ...data, chunkId: id.replace(disabledPrefix, ''), isActive }, ['chunkId']);
  }
}
