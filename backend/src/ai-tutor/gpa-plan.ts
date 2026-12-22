import { fold } from './tutor-context';

type Grade = {soTinChi:number; diem10:number};
const target = /\bgpa\s*(?:(?:tich luy|muc tieu|dat|la|len|tu|bang|toi thieu|:|=)\s*)*([+-]?\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+))?/;
const credit = /([+-]?\d+(?:[.,]\d+)?)\s*(?:tin chi|tc)\b/g;
const sample = 'Ví dụ “Muốn đạt GPA 8,0/10 với 6 tín chỉ mới, em cần trung bình bao nhiêu điểm?”';
const fmt = (n:number) => n.toLocaleString('vi-VN',{maximumFractionDigits:2});
type Scenario = {target:number; credits:number} | {clarify:string};

// Only inherit a target across an unbroken chain of short credit changes.
const creditChange = /^(?:(?:the|con|neu|vay|doi thanh|thu)\s+)*\d+\s*(?:tin chi|tc)\b(?:\s+(?:moi|thi sao|duoc khong|thi the nao|nua|a))*[?.!\s]*$/;

export function gpaScenario(question:string,previous:string | string[]=''): Scenario | null {
  const words = fold(question).trim();
  let context = words;
  if (creditChange.test(words)) {
    const history = typeof previous==='string' ? [previous] : previous;
    for (let i=history.length-1; i>=0; i--) {
      const turn = fold(history[i]).trim();
      if (creditChange.test(turn)) continue;
      if (!target.test(turn)) return null;
      context = turn;
      break;
    }
    if (context===words) return null;
  } else if (!(/\bgpa\b/.test(words) && (target.test(words) ||
    /\b(muc tieu|muon dat|can dat|tin chi moi|can bao nhieu diem)\b/.test(words)))) return null;
  const goal = target.exec(context);
  const credits = [...words.matchAll(credit)];
  if (/\b(hoc lai|cai thien|thay the|quy doi|he 4|thang 4)\b/.test(words+' '+context) || (goal?.[2] && goal[2]!=='10'))
    return {clarify:'Mô phỏng chỉ dùng thang 10 và tín chỉ học lần đầu. Học lại có quy tắc thay điểm riêng. '+sample};
  const value = Number(goal?.[1].replace(',','.'));
  const n = Number(credits[0]?.[1]);
  if (!goal || (value<=4 && !goal[2] && !/\b(?:thang|he) 10\b/.test(context)) ||
      /^\s*(?:hoac|hay|den|toi|va|[-–])\s*\d/.test(context.slice(goal.index+goal[0].length)) ||
      !(value>0 && value<=10) || Math.abs(value*100-Math.round(value*100))>1e-7 ||
      credits.length!==1 || !Number.isSafeInteger(n) || n<=0 || n>300 || (context.match(/\bgpa\b/g)||[]).length>1)
    return {clarify:'Hãy nêu một mục tiêu GPA trên thang 10 và một số nguyên tín chỉ mới. '+sample};
  return {target:value,credits:n};
}

export function explainGpa(grades:Grade[],plan:{target:number;credits:number}) {
  // Hundredths of a point. Never use the already-rounded GPA displayed on the transcript.
  const current = grades.reduce((n,g)=>n+g.soTinChi,0);
  const total = grades.reduce((n,g)=>n+Math.round(g.diem10*100)*g.soTinChi,0);
  const {credits,target} = plan;
  const required = Math.round(target*100)*(current+credits)-total;
  const avg = Math.ceil(required/credits)/100;
  const max = (total+1000*credits)/(current+credits)/100;
  const answer = required>1000*credits
    ? 'Chưa thể đạt mục tiêu với số tín chỉ này. Nếu tất cả môn mới đạt 10, GPA cao nhất xấp xỉ '+fmt(max)+'/10.'
    : required<=0 ? 'Ngay cả khi điểm trung bình phần mới là 0, GPA vẫn đạt mục tiêu. Vẫn phải đạt từng học phần bắt buộc.'
    : 'Điểm trung bình có trọng số cần đạt ít nhất **'+fmt(avg)+'/10** trên các tín chỉ mới (làm tròn lên đến 0,01).';
  return ['**Mô phỏng GPA tích lũy** · Mục tiêu '+fmt(target)+'/10 với '+credits+' tín chỉ mới.',
    current ? 'Bảng điểm hiện có '+current+' tín chỉ tính GPA, tổng điểm nhân tín chỉ là '+fmt(total/100)+'.'
      : 'Chưa có điểm. Phép tính bắt đầu từ 0 tín chỉ.',
    'Cách tính trung bình cần đạt = ('+fmt(target)+' × '+(current+credits)+' − '+fmt(total/100)+') ÷ '+credits+'.',
    answer, 'Giả định học lần đầu, giữ nguyên điểm cũ. Mô phỏng không thay đổi bảng điểm hay xác nhận điều kiện tốt nghiệp.'].join('\n\n');
}
