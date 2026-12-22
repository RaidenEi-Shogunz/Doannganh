import {explainGpa,gpaScenario} from './gpa-plan';

describe('Mô phỏng GPA',()=>{
  const prompt='Muốn đạt GPA 8,0/10 với 6 tín chỉ mới cần bao nhiêu điểm?';
  it('hiểu dấu phẩy, câu nối tiếp và tín chỉ viết tắt',()=>{
    expect(gpaScenario(prompt)).toEqual({target:8,credits:6});
    expect(gpaScenario('Còn 9 TC thì sao?',prompt)).toEqual({target:8,credits:9});
    expect(gpaScenario('GPA của em là bao nhiêu?')).toBeNull();
  });
  it('giữ mục tiêu khi thay tín chỉ liên tiếp và dừng khi đổi chủ đề',()=>{
    const turns=[prompt,'Còn 3 TC thì sao?'];
    expect(gpaScenario('Vậy 9 TC?',turns)).toEqual({target:8,credits:9});
    expect(gpaScenario('Vậy 9 TC?',[...turns,'Hạn nộp luận văn?'])).toBeNull();
    expect(gpaScenario('3 TC bị nợ có ảnh hưởng bảo vệ?',turns)).toBeNull();
    expect(gpaScenario('GPA 3,2/10 với 6 TC')).toEqual({target:3.2,credits:6});
  });
  it.each(['GPA 3,2 với 4 tín chỉ','GPA 8 hoặc 9 với 6 TC','GPA 3/4 với 4 tín chỉ','GPA 8 với 3 tín chỉ học lại','GPA 11 với 6 TC',
    'GPA 8 với -3 TC','GPA 8 với 2,5 TC','GPA 8 với 6 TC hoặc 9 TC','GPA 8 với 0 TC'])('%s cần hỏi lại',question=>{
    expect(gpaScenario(question)).toHaveProperty('clarify');
  });
  it('tính từ điểm gốc và làm tròn lên',()=>{
    expect(explainGpa([{soTinChi:1,diem10:7}],{target:8,credits:3})).toContain('8,34/10');
    expect(explainGpa([{soTinChi:9,diem10:4.5}],{target:9,credits:3})).toContain('Chưa thể đạt');
    expect(explainGpa([{soTinChi:9,diem10:10}],{target:4,credits:1})).toContain('vẫn đạt');
    expect(explainGpa([],{target:8,credits:3})).toContain('Chưa có điểm');
  });
});
