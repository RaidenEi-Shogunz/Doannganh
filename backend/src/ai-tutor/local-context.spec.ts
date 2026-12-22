import { AiTutorService } from './ai-tutor.service';
import { RagService } from './rag.service';
import { selectOptions } from './study-options';
import { practiceTurn } from './practice';
import { NguoiGui } from '../common/enums';

describe('Tách hồ sơ học viên khỏi câu hỏi tra cứu', () => {
  const enabled = process.env.TUTOR_EXTERNAL_ENABLED;
  beforeEach(() => { process.env.TUTOR_EXTERNAL_ENABLED = 'true'; });
  afterEach(() => {
    if (enabled === undefined) delete process.env.TUTOR_EXTERNAL_ENABLED;
    else process.env.TUTOR_EXTERNAL_ENABLED = enabled;
  });
  it('chỉ đề xuất lớp còn chỗ và không vượt tổng tín chỉ từng kỳ',()=>{
    const first={term:'HK1_2026-2027',name:'Nghiên cứu',required:true,credits:2,used:9,seats:1,until:'2026-10-30'};
    const options=selectOptions([first,{...first,name:'Quá tải'},{...first,term:'HK2_2026-2027',name:'Đủ chỗ'},
      {...first,name:'Kín lớp',seats:0,credits:1}]);
    expect(options).toHaveLength(2);
    expect(options.join(' ')).toContain('Nghiên cứu (bắt buộc)');
    expect(options.join(' ')).toContain('Đủ chỗ');
  });
  const tutor = () => {
    const remote = jest.fn().mockResolvedValue(null);
    const getChecklist = jest.fn().mockResolvedValue({tieuChi:[
      {id:'PhanBien', ten:'Phản biện độc lập', dat:false, chiTiet:'PRIVATE_REVIEW',
        evidence:{ fileUrl:'PRIVATE_FILE', trangThai:'ChoDuyet' }},
    ]});
    const source = {getRepository: () => ({findOne: async () => ({maDt:'dt-test',trinhDo:'ThacSi'})})};
    const service = new AiTutorService({findOneBy: async()=>({})} as any,
      {find:async()=>[{nguoiGui:NguoiGui.AI,noiDung:'PRIVATE_HISTORY'}]} as any,
      null, new RagService(), { generateChatCompletion:remote } as any, source as any, {getChecklist} as any, null);
    jest.spyOn(service as any,'saveTurn').mockResolvedValue('conversation');
    return { service,remote,getChecklist };
  };
  it('trả về việc cần làm mà không gửi thông tin cá nhân cho mô hình ngoài',async () => {
    const {service,remote,getChecklist} = tutor();
    const answer = await service.chat('learner',{cauHoi:'Em còn thiếu gì để được bảo vệ?'});
    expect(getChecklist).toHaveBeenCalledWith('dt-test',{maNd:'learner',vaiTro:'HocVien'});
    expect(answer.reply).toContain('đang chờ duyệt');
    expect(answer.reply).not.toContain('PRIVATE_');
    expect(remote).not.toHaveBeenCalled();
  });
  it('không chuyển lịch sử cho nhà cung cấp khi tra cứu văn bản',async () => {
    const {service,remote} = tutor();
    await service.chat('learner',{cauHoi:'Theo TT 23, học viên thạc sĩ làm luận văn tối thiểu bao nhiêu tháng?',maHt:'one'});
    expect(remote).toHaveBeenCalledTimes(1);
    expect(remote.mock.calls[0][3]).toEqual([]);
    expect(remote.mock.calls[0][1]).toContain('thời hạn và mốc bắt đầu');
    expect(JSON.stringify(remote.mock.calls)).not.toContain('Theo TT 23, học viên thạc sĩ làm luận văn');
    expect(JSON.stringify(remote.mock.calls)).not.toContain('PRIVATE_');
  });
  it('giữ nguyên câu hỏi tự do tại máy cả khi trả lời theo luồng',async()=>{
    const {service} = tutor();
    const outbound = jest.fn(async function* () { yield 'Tóm tắt minh họa.'; });
    Object.assign((service as any).provider,{generateChatCompletionStream:outbound});
    const res={destroyed:false,write:jest.fn(),end:jest.fn()};
    const prompt='Theo TT 23, học viên thạc sĩ làm luận văn tối thiểu bao nhiêu tháng?';
    await service.chatStream('learner',{cauHoi:prompt},res as any);
    expect(outbound).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(outbound.mock.calls)).not.toContain(prompt);
    expect(res.write).toHaveBeenCalledWith(expect.stringContaining('Tóm tắt minh họa.'));
    expect(res.write).toHaveBeenLastCalledWith('data: [DONE]\n\n');
  });
  it('phần ôn tập chấm theo câu hỏi gần nhất, vẫn cho phép chuyển chủ đề', () => {
    expect(practiceTurn('A','')).toBeUndefined();
    const first = practiceTurn('Ôn tập quy chế','');
    expect(practiceTurn('Học phí bao nhiêu?',first.directReply)).toBeUndefined();
    const second = practiceTurn('B',first.directReply);
    expect(second.directReply).toContain('Đúng 1 câu');
    const third = practiceTurn('A',second.directReply);
    expect(practiceTurn('B',third.directReply).directReply).toContain('3/3');
  });
});
