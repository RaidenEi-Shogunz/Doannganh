import { fold } from './tutor-context';

// A regulation can identify a role or deadline but cannot supply local logistics.
// Keep the policy shared by retrieval, non-streamed chat and SSE. No user text
// or inferred contact details are included in the response.
const guidance = {
  software: 'Kho chưa xác nhận nền tảng hay phần mềm tổ chức buổi họp. Hãy xem thông báo của đơn vị tổ chức.',
  review: 'Cần hồ sơ học viên để xem trạng thái đánh giá báo cáo trong mục Tiến độ.',
  procedure: 'Kho chưa có hướng dẫn nộp hồ sơ của đơn vị. Hãy tra thông báo về biểu mẫu, cổng nộp, số bản và quy cách tệp.',
  schedule: 'Kho chỉ có quy định chung, chưa có lịch cụ thể của lớp. Hãy đối chiếu lịch do đơn vị đào tạo công bố.',
  personal: 'Tôi không thể xác nhận thông tin cá nhân hay phân công hướng dẫn của người học khác.',
  fees: 'Kho chưa có mức thu của cơ sở đào tạo. Hãy kiểm tra thông báo thu của trường hoặc hỏi phòng tài chính.',
  contact: 'Kho quy chế không có danh bạ liên hệ. Hãy tra danh bạ chính thức của đơn vị đào tạo hoặc nhờ giáo vụ kết nối với người phụ trách.',
  payment: 'Kho quy chế không xác nhận số tài khoản nhận tiền. Hãy đối chiếu thông báo thu của trường với phòng tài chính trước khi chuyển khoản.',
  location: 'Kho quy chế chưa có thông tin về nơi tiếp nhận hồ sơ hoặc địa điểm cụ thể. Hãy xem thông báo của đơn vị đào tạo hoặc hỏi giáo vụ về địa chỉ, số phòng và giờ tiếp nhận.',
  transport: 'Kho quy chế chưa có lịch hoặc chính sách đưa đón. Hãy hỏi đơn vị tổ chức về phương tiện và điểm đón.',
  supplies: 'Kho quy chế chưa có hướng dẫn đăng ký, mua hoặc thuê lễ phục. Hãy xem thông báo tổ chức buổi lễ của trường.',
  services: 'Kho quy chế chưa có thông báo về dịch vụ này. Hãy kiểm tra thông tin do đơn vị phụ trách công bố.',
} as const;

export function localInformation(question: string): keyof typeof guidance | undefined {
  const q = fold(question)
    .replace(/\[da an [^\]]+\]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
  if (/\b(ban cung lop|ban khac|sinh vien khac|hoc vien khac|nguoi khac|ban cua (?:toi|em))\b/.test(q)) return 'personal';
  if (/\b(phan mem|ung dung nao|nen tang nao|ma phong hop|mat khau phong|zoom|google meet|microsoft teams)\b/.test(q)) return 'software';
  if (/\b(bao cao|tien do)\b/.test(q) && /\b(cua em|cua minh|cua toi|em nop|toi nop|minh nop|ky nay|lan gan nhat|bao cao ky \d+)\b/.test(q)
      && /\b(duyet|trang thai|phan hoi chua|cham chua|da dat chua|da danh gia)\b/.test(q)) return 'review';
  if (/\b(bao nhieu tien|bao nhieu dong|muc thu|phi (?:bao ve|phan bien|in an|nop ho so)|dong (?:may|bao nhieu) (?:trieu|nghin))\b/.test(q) && !/\b(hoc phi|le phi|hoc bong|tro cap|sinh hoat phi|kinh phi|chi phi|thu lao)\b/.test(q)) return 'fees';
  if (/\b(ten (?:file|tep)|dat ten|dinh dang|dung luong|bieu mau|mau (?:don|nao|bao cao|luan van|luan an)|ban in|dong bia|kho giay|co chu|duong dan|link|website|cong (?:nao|nop|dang nhap)|tai (?:mau|file|tep)|(?:may|bao nhieu|so) ban (?:cung|giay))\b/.test(q)) return 'procedure';
  if (/\b(tuan (?:sau|nay|toi)|hom nay|ngay mai|ngay nao (?:trong|cua)|lich (?:nop|bao ve|hop|thi)|han nop cu the|lich cu the)\b/.test(q)
    && /\b(lop|khoa|cu the|truong|ngay nao|luc nao|khi nao|thang nay)\b/.test(q)) return 'schedule';
  if (/\b(so tai khoan|stk|tai khoan (?:nhan|ngan hang)|chuyen khoan|ma qr|ngan hang nao)\b/.test(q)) return 'payment';
  if (/\b(xe (?:dua|don|buyt|trung chuyen|cho|dich vu)|dua don|don dua|phuong tien di lai|lich xe|diem don|dua ruoc)\b/.test(q)) return 'transport';
  if (/\b(le phuc|ao (?:choang|cu nhan|tot nghiep|thac si|tien si)|mu tot nghiep|trang phuc du le)\b/.test(q)) return 'supplies';
  if (/\b(e ?mail|hop thu|thu dien tu|sdt|so dien thoai|so lien (?:he|lac)|hotline|duong day nong|so may (?:ban|le)|lien (?:he|lac) (?:voi ai|o dau|bang cach nao)|danh ba)\b/.test(q)) return 'contact';
  if (/\b(gio (?:lam viec|hanh chinh|mo cua|dong cua|tiep nhan)|may gio|thu vien|ky tuc xa|gui xe|can tin|wifi|wi fi|tien in|in an)\b/.test(q)) return 'services';
  if (/\b(kinh phi|chi phi|hoc bong|phuc khao)\b/.test(q)) return undefined;
  if (/\b(toa (?:nha )?nao|giang duong|dia chi|dia diem|so phong|phong (?:nao|so|may|ban nao)|quay (?:nao|so|may)|tang (?:nao|may)|co so nao nhan|noi (?:nop|nhan|tiep nhan)|nop (?:ho so |bao cao |ban cung |ban giay )?(?:tai|o|cho|ve|den) (?:dau|phong|bo phan|don vi)|nop (?:cho ai|ve dau)|don vi nao (?:tiep )?nhan)\b/.test(q)
    || (/\b(o dau|tai dau|cho nao|dau vay|den dau|ve dau|den phong)\b/.test(q)
      && /\b(nop|nhan|gui|bao ve|ho so|ban (?:cung|giay)|bao cao|dang ky|mua|thue|du le)\b/.test(q))) return 'location';
}

export function scopeReply(kind: keyof typeof guidance) {
  return '**Chưa tìm được điều khoản trả lời yêu cầu này**\n\n' + guidance[kind];
}

// Preserve the student's wording in the conversation. Search only a complete,
// independently worded regulation question, never an administrative fragment.
export function regulationPart(question: string): string | undefined {
  const clauses = question.split(/\s+(?:và|va|còn|rồi)\s+|[?;!\n]+|,\s+(?=(?:cho|xin|và|em|trường)\s)/iu)
    .map(part => part.trim()).filter(Boolean);
  const inScope = clauses.filter(part => !localInformation(part));
  if (inScope.length !== 1 || clauses.length !== 2) return;
  const part = inScope[0];
  const q = fold(part);
  if (!/\b(bao lau|bao nhieu|may (?:thang|lan|nguoi|diem|ngay|nam)|toi (?:thieu|da)|co (?:duoc|can|phai)|the nao|dieu kien gi)\b/.test(q)
    || !/\b(luan van|luan an|hoi dong|tien do|bao cao|nguoi huong dan|phan bien|de an|bao luu|thoi gian dao tao|cong bo|danh gia lai)\b/.test(q)) return;
  return part;
}

export function partialGuidance(kind: keyof typeof guidance) {
  return '**Thông tin cần xác nhận riêng tại trường**\n\n' + guidance[kind];
}
