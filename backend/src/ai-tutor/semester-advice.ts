import type { semesterResults } from '../mon-hoc/semester-results';

export function asksAboutTerms(text: string) {
  return /\b(gpa|diem|ket qua|hoc luc|tin chi da dat|tin chi tich luy)\b/.test(text)
    && /\b(tung ky|theo ky|tung hoc ky|theo hoc ky|giua cac ky|ky gan nhat|ky vua roi|ky truoc|ky nay|cac hoc ky|hai ky|2 ky|hai hoc ky|2 hoc ky|xu huong diem)\b/.test(text);
}

export function termAdvice(results: ReturnType<typeof semesterResults>) {
  const {hocKy,soSanh}=results;
  if(!hocKy.length) return 'Chưa có học phần đã đăng ký để tổng hợp. Bạn có thể xem lịch mở lớp ở mục Học phần.';
  const name=(term:string)=>term.replace('_',' ');
  const fmt=(score:number)=>score.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2});
  const lines=hocKy.slice(0,6).map(item=>{
    const grade=item.gpa10==null?'Chưa có điểm':'GPA '+fmt(item.gpa10)+'/10'+(item.choDiem?' (tạm tính)':'');
    const credits=item.daCham ? 'Đạt '+item.dat+'/'+item.daCham+' tín chỉ đã chấm. ' : '';
    return '- '+name(item.hocKy)+' · '+grade+'. '+credits+
      [item.khongDat ? item.khongDat+' môn chưa đạt.' : '',item.choDiem ? item.choDiem+' môn chờ điểm.' : ''].filter(Boolean).join(' ');
  });
  const comparison=soSanh ? name(soSanh.kyMoi)+' so với '+name(soSanh.kyTruoc)+' · '+
    (soSanh.chenhLech===0 ? 'GPA không đổi.' :
      'GPA '+(soSanh.chenhLech>0?'tăng ':'giảm ')+fmt(Math.abs(soSanh.chenhLech))+' điểm.')
    : 'Cần hai học kỳ đã chấm đủ mới so sánh được.';
  return ['**Kết quả theo học kỳ**',comparison,lines.join('\n'),
    'Nguồn từ bảng điểm của bạn. GPA từng kỳ tính các lượt học trong kỳ theo tín chỉ, bỏ môn đã hủy. GPA tích lũy chỉ chọn một kết quả mỗi môn.',
    hocKy.length>6 ? 'Xem các kỳ cũ hơn ở mục Học phần.' : ''].filter(Boolean).join('\n\n');
}
