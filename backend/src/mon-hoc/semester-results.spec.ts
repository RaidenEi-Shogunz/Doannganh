import {semesterOrder, semesterResults, weightedGrade} from './semester-results';
import {asksAboutTerms,termAdvice} from '../ai-tutor/semester-advice';
import type {DangKyMonHoc} from './entities/dangky-monhoc.entity';

const result=(term:string,diem:number|null,credits:number,status='DaDangKy')=>({
  hocKyNamHoc:term,diem,tinChiDangKy:credits,nguongDat:5.5,trangThai:status,monHoc:{soTinChi:9},
}) as unknown as DangKyMonHoc;

describe('Kết quả từng kỳ và tư vấn tại trường',()=>{
  it('ghép tên học kỳ, ưu tiên năm rồi đến kỳ, giữ điểm 0 và bỏ hủy',()=>{
    const data=semesterResults([
      result('HK1_2026-2027',0,1), result('HK1 (2026-2027)',8,3),
      result('HK3_2025-2026',7,2),result('HK2_2026-2027',null,2),
      result('HK2_2026-2027',10,3,'Huy'),
    ]);
    expect(data.hocKy[1]).toMatchObject({gpa10:6,tinChi:4,daCham:4,dat:3,khongDat:1});
    expect(data.soSanh).toEqual({kyMoi:'HK1_2026-2027',kyTruoc:'HK3_2025-2026',chenhLech:-1});
    expect(termAdvice(data)).toContain('giảm 1,00');
    expect(semesterOrder('HK3_2025-2026')).toBeLessThan(semesterOrder('HK1 (2026-2027)'));
  });
  it('phân biệt chưa chấm với 0, không suy ra xu hướng khi còn chờ điểm',()=>{
    const data=semesterResults([result('HK1_2026-2027',7,4),result('HK1_2026-2027',null,1)]);
    expect(data.hocKy[0]).toMatchObject({gpa10:7,choDiem:1,tinChi:5,daCham:4});
    expect(data.soSanh).toBeNull();
    expect(termAdvice(data)).toContain('tạm tính');
    expect(termAdvice(semesterResults([]))).toContain('Chưa có học phần');
    expect(semesterResults([result('HK1_2026-2027',null,3)]).hocKy[0].gpa10).toBeNull();
    expect(termAdvice(semesterResults([result('HK1_2026-2027',null,3)]))).not.toContain('0/0');
    expect(weightedGrade(1401,2)).toBe(7.01);
  });
  it('chỉ nhận diện câu hỏi về kết quả kỳ',()=>{
    expect(asksAboutTerms('so sanh gpa theo hoc ky cua em')).toBe(true);
    expect(asksAboutTerms('bao ve luan an ky nay')).toBe(false);
    expect(asksAboutTerms('tin chi ky nay va han phuc khao')).toBe(false);
  });
});
