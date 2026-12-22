import { MASTER_LIMIT } from '../common/advisors';
import { TERM_CREDIT_LIMIT } from '../mon-hoc/registration-policy';
import type { ScoredChunk } from './rag.service';

export function schoolQuestions(words: string) {
  const lines: string[] = [];
  if (/\btin chi\b/.test(words) && /\b(hoc ky|moi ky|mot ky|ky nay)\b/.test(words)) {
    lines.push(
      '**Đăng ký học phần** · Hệ thống mẫu giới hạn ' +
        TERM_CREDIT_LIMIT +
        ' tín chỉ mỗi học kỳ. Kho tra cứu chưa có văn bản trường xác nhận hạn mức này. Hãy đối chiếu quy định của khóa.',
    );
  }
  if (/\ble phi\b/.test(words) && !/\b(hoc phi|hoc phan)\b/.test(words))
    lines.push('**Lệ phí** · Kho chưa có thông báo thu khoản phí này. Hãy đối chiếu biểu phí của đơn vị phụ trách hoặc liên hệ phòng tài chính.');
  if (/\b(hoc phi|le phi hoc phan)\b/.test(words))
    lines.push(
      '**Học phí** · Kho quy chế chưa có thông báo học phí áp dụng cho khóa của bạn. Hãy tra thông báo thu đúng ngành và khóa hoặc liên hệ phòng tài chính.',
    );
  if (/\b(hoc bong|tro cap|sinh hoat phi)\b/.test(words))
    lines.push(
      '**Học bổng và trợ cấp** · Chưa có dữ liệu để xác nhận hạn nộp, điều kiện hay mức hỗ trợ. Nếu trường chưa có thông báo cho năm học này, hãy liên hệ đơn vị quản lý học bổng của chương trình.',
    );
  if (/\b(thu lao|tien cong|kinh phi|tien boi duong|chi phi)\b/.test(words))
    lines.push(
      '**Kinh phí** · Chưa có căn cứ về mức chi. Hãy tra quy chế chi tiêu nội bộ và quyết định của trường.',
    );
  if (/\bphuc khao\b/.test(words))
    lines.push(
      '**Phúc khảo** · Chưa có quy trình phúc khảo của trường trong kho. Hãy kiểm tra thông báo công bố điểm và liên hệ phòng đào tạo để xác nhận hạn nộp.',
    );
  return lines;
}

// Calculate only with a matching, active clause returned for the current question.
export function explainCalculation(words: string, sources: ScoredChunk[]) {
  const rule = sources[0];
  if (!rule) return;
  const cite = '\n\nCăn cứ ' + rule.soHieu + ' · ' + rule.dieuKhoan + '.';
  if (rule.id === 'tt23-16') {
    const solo = /(?:huong dan doc lap\s+(\d+)|(\d+)(?: hoc vien(?: thac si)?)? doc lap)\b/.exec(words);
    const co = /(?:dong huong dan\s+(\d+)|(\d+)(?: hoc vien(?: thac si)?)? dong huong dan)\b/.exec(words);
    if (!solo || !co) return;
    const a = Number(solo[1] ?? solo[2]),
      b = Number(co[1] ?? co[2]);
    if (a > 99 || b > 99) return;
    const used = a + b / 2;
    const fmt = (n: number) => n.toLocaleString('vi-VN');
    return (
      '**' +
      (used >= MASTER_LIMIT ? 'Đã hết suất hướng dẫn.' : 'Còn ' + fmt(MASTER_LIMIT - used) + ' suất hướng dẫn.') +
      '**\n\n' +
      a +
      ' + ' +
      b +
      ' × 0,5 = ' +
      fmt(used) +
      '/' +
      MASTER_LIMIT +
      ' suất. ' +
      (used + 1 <= MASTER_LIMIT
        ? 'Đủ định mức nhận thêm 1 học viên độc lập.'
        : 'Không đủ định mức nhận thêm 1 học viên độc lập.') +
      cite
    );
  }
  if (rule.id === 'tt53-13' && /\b(online|truc tuyen|truc tiep)\b/.test(words)) {
    const total = Number(/\b(\d+) (?:thanh vien|nguoi)\b/.exec(words)?.[1]);
    const count =
      /(?:(?:co mat|tham du|tham gia)\s+(\d+)|(\d+)(?: nguoi| thanh vien)? (?:co mat|tham du|tham gia))\b/.exec(
        words,
      );
    const present = Number(count?.[1] ?? count?.[2]);
    if (!total || !count) return;
    if (present > total || total < 5 || total % 2 === 0)
      return (
        'Hãy kiểm tra lại số người có mặt và tổng số thành viên. Theo nguồn đang xét, hội đồng có số thành viên lẻ từ 5 người.' +
        cite
      );
    const online = /\b(online|truc tuyen)\b/.test(words);
    const needed = online ? total : Math.ceil(0.8 * total);
    return (
      '**' +
      (present >= needed ? 'Đủ số người tham dự.' : 'Chưa đủ số người tham dự.') +
      '**\n\nCó mặt ' +
      present +
      '/' +
      total +
      '. ' +
      (online
        ? 'Phiên trực tuyến cần được phép và đủ 100%'
        : 'Phiên trực tiếp cần chủ tịch, thư ký và ít nhất 80%') +
      ', tức ' +
      needed +
      ' người. Cần kiểm tra các điều kiện còn lại trước khi họp.' +
      cite
    );
  }
  if (rule.id === 'tt53-17') {
    const n = Number(
      /(?:thoi gian chuan|thoi luong chuan|chuan) (?:la |cua chuong trinh la )?(\d+) thang/.exec(words)?.[1],
    );
    if (n >= 36 && n <= 48)
      return (
        '**Trần theo thời gian chuẩn** · ' +
        n +
        ' × 2,5 = ' +
        (n * 2.5).toLocaleString('vi-VN') +
        ' tháng. Thời hạn cụ thể còn phụ thuộc quyết định của chương trình.' +
        cite
      );
  }
}
