import { QuyCheBaoVe, TrinhDo } from '../common/enums';
import { RegulationTags, regulationSources } from './official-regulations';

export interface ReferenceScope {
  documents: string[];
  degree?: TrinhDo;
  stage?: RegulationTags['chuDeTraCuu'];
}

type Profile = { trinhDo?: TrinhDo; ngayThongBaoTuyenSinh?: string; quyChe?: QuyCheBaoVe };
const { tt18, tt23, tt53, tt95 } = regulationSources;
export const fold = (input: string) => input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Verify the complete identifier before applying aliases or related amendments.
// A calendar date in the question must not be interpreted as a document number.
export function unsupportedReference(text: string): boolean {
  const input = fold(text);
  const references = input.matchAll(/\b(?:thong tu|tt)\s*(?:so\s*)?(\d+)\b(?:\s*\/\s*(\d{4})\b)?|(?<![\d/])\b(\d+)\/(\d{4})\/tt-bgddt\b/g);
  for (const hit of references) {
    const number = hit[1] || hit[3];
    const year = hit[2] || hit[4];
    if (!Object.values(regulationSources).some(([symbol]) => {
      const [n,y] = symbol.split('/');
      return n === number && (!year || year === y);
    })) return true;
  }
  return false;
}

export function articleNumbers(text: string): string[] {
  const ids = new Set<string>();
  for (const hit of fold(text).matchAll(/\bdieu\s+(\d+[a-z]?)\b/g)) ids.add(hit[1]);
  return [...ids];
}

export function explicitDocuments(text: string): string[] {
  if (unsupportedReference(text)) return [];
  const input = fold(text).replace(/\bthong tu so\b/g, 'thong tu').replace(/\btt so\b/g,'tt');
  const matches = Object.values(regulationSources).filter(([symbol]) => {
    const [number, year] = symbol.split('/');
    return new RegExp('\\b(?:(?:thong tu|tt)\\s*' + number + '\\b|' + number + '/' + year + '\\b)').test(input);
  }).map(([symbol]) => symbol);
  if (matches.includes(tt53[0]) && !matches.includes(tt95[0])) matches.push(tt95[0]);
  return matches;
}

function policyYear(text: string) {
  return /\b(?:quy che|chuyen tiep) (?:nam )?(2021|2026)\b/.exec(text)?.[1]
    ?? /^(?:nam )?(2021|2026)[.! ]*$/.exec(text)?.[1];
}

export function degreeIn(text: string) {
  const master = /\b(thac si|luan van|de an|do an|du an tot nghiep)\b/.test(text);
  const doctoral = /\b(tien si|nghien cuu sinh|ncs|luan an)\b/.test(text);
  if (master !== doctoral) return master ? TrinhDo.ThacSi : TrinhDo.TienSi;
}

export function regulationIntent(text: string) {
  if (/\b(de an|do an|du an tot nghiep|dinh huong ung dung)\b/.test(text)) return 'application';
  if (/\bluan van\b/.test(text) && /\b(diem|cham dat|dat muc nao)\b/.test(text)) return 'grading';
  if (/\bluan van\b/.test(text) && /\b(thang (?:de )?lam luan van|thoi gian thuc hien|thoi gian lam|may thang|bao nhieu thang|lam trong bao lau|danh bao lau)\b/.test(text)
      && !/\b(hoi dong|bao ve lai|danh gia lai|chinh sua|cap bang|tot nghiep)\b/.test(text)) return 'researchTime';
  if (/\b(72 thang|thang 72|trinh luan an|thoi gian dao tao|thoi gian chuan|chuan \d+ thang)\b/.test(text)) return 'training';
  if (/\b(tien do|nua nam|bao cao dinh ky)\b/.test(text) && !/\b(bao luu|nghi hoc)\b/.test(text)) return 'report';
  if (/\b(tam nghi|bao luu|nghi hoc)\b/.test(text)) return 'leave';
}

function stageIn(text: string): ReferenceScope['stage'] {
  if (regulationIntent(text)) return undefined;
  const council = /\b(hoi dong|cong bo thong tin|bieu quyet|phien bao ve|bao ve lai|bao ve truc tuyen|danh gia truc tuyen)\b/.test(text);
  const review = /\b(phan bien doc lap|phan bien kin)\b/.test(text);
  if (council !== review) return council ? 'hoiDong' : 'phanBien';
}

function isContinuation(text: string) {
  // A short answer can fill a missing degree, regulation, or notice date.
  const subject = /\b(hoi dong|phan bien|bao luu|bao ve|ngoai ngu|cong bo|huong dan|tien do|tot nghiep|hoc phan|tuyen sinh|dao van|thoi gian dao tao)\b/;
  if (/^(?:(?:ngay )?thong bao tuyen sinh[: ]+)?(?:ngay )?(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})[.! ]*$/.test(text)) return true;
  if (/^(?:nam )?(?:2021|2026)[.! ]*$/.test(text)) return true;
  if (subject.test(text)) return false;
  if (/^(?:the |vay )?(?:con )?(?:lan (?:hai|thu hai|2)|truong hop do|khi do|neu vay|bao nhieu nguoi|mat bao lau)/.test(text)) return true;
  const facts = text.replace(/\b(?:thong tu|tt)\s*(?:18|23|53|95)(?:\/\d{4})?(?:\/tt-bgddt)?\b/g, '')
    .replace(/\b(?:quy che|chuyen tiep)\s*(?:nam )?(?:2021|2026)\b/g, '')
    .replace(/\b(?:thac si|tien si|nghien cuu sinh)\b/g, '')
    .replace(/\b(?:the con|con|thi sao|thi the nao)\b/g, '')
    .replace(/\b(?:em|toi|hoc|bac|theo|truong|ap dung|dung|he|la|co so|cua|nhe|a)\b/g, '')
    .replace(/[\s,.!?]/g, '');
  return !facts;
}

export function resolveTutorQuestion(current: string, previousQuestions: string[], profile?: Profile) {
  const turns = [current];
  for (let i = previousQuestions.length - 1; i >= 0 && isContinuation(fold(turns[0]).trim()); i--) {
    turns.unshift(previousQuestions[i]);
  }
  const query = turns.join('\n');
  const words = fold(query);
  const recent = [...turns].reverse();
  const currentWords = fold(current);
  const comparingDegrees = /\b(thac si|luan van)\b/.test(words) && /\b(tien si|luan an|nghien cuu sinh)\b/.test(words)
    && /\b(so sanh|khac nhau|ca hai|phan biet)\b/.test(words);
  const mainQuestion = fold(turns[0]);
  const asksApplicability = /\b(chuyen tiep|khoa ap dung|hieu luc|quy che nao|thong tu nao|khoa nao)\b/.test(mainQuestion);
  const stage = stageIn(words) ?? (asksApplicability ? 'chuyenTiep' : undefined);
  const personal = /\b(em|toi|minh)\b/.test(words);
  const academic = !!stage || !!regulationIntent(words) || /\b(bao luu|bao ve|hoc phan|ngoai ngu|cong bo|huong dan|tien do|tot nghiep|gia han|dao tao|luan van|luan an)\b/.test(words);
  const contextual = !comparingDegrees && (personal && academic || stage === 'hoiDong' || stage === 'phanBien');
  const policyTurn = recent.find((turn) => explicitDocuments(turn).length || policyYear(fold(turn)));
  let documents = explicitDocuments(policyTurn || '');
  const bothDegrees = comparingDegrees || (documents.includes(tt18[0]) && documents.includes(tt23[0]));
  const degree = bothDegrees ? undefined : recent.map((turn) => degreeIn(fold(turn))).find(Boolean)
    ?? (documents.includes(tt18[0]) ? TrinhDo.TienSi : documents.includes(tt23[0]) ? TrinhDo.ThacSi : undefined)
    ?? (contextual ? profile?.trinhDo : undefined);
  const statedYear = policyTurn && policyYear(fold(policyTurn));
  const statedDate = /\b(?:thong bao tuyen sinh(?: cua khoa)?(?: la| ngay| vao)?[: ]+|^)(?:(\d{4})-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/(\d{4}))\b/m.exec(words);
  const sameProgramme = !degree || degree === profile?.trinhDo;
  const noticeYear = statedDate?.[1] || statedDate?.[2] || (sameProgramme ? profile?.ngayThongBaoTuyenSinh?.slice(0, 4) : undefined);
  const councilPolicy = sameProgramme && contextual ? profile?.quyChe : undefined;
  let clarification: string | undefined;
  const needDegree = 'Bạn muốn tra cho bậc thạc sĩ hay tiến sĩ?';
  if (stage === 'hoiDong' && documents.includes(tt53[0]) && !degree && !bothDegrees) {
    clarification = needDegree;
  } else if (stage === 'chuyenTiep' && !documents.length) {
    documents = [tt53[0], tt95[0]];
    if (personal && !noticeYear) clarification = 'Ngày thông báo tuyển sinh của khóa bạn là ngày nào?';
  } else if (!documents.length && (contextual || statedYear)) {
    const year = statedYear || (noticeYear && noticeYear >= '2027' ? '2026' :
      councilPolicy === QuyCheBaoVe.ThongTu53 ? '2026' : councilPolicy === QuyCheBaoVe.ChuyenTiep2021 ? '2021' : undefined);
    if (!degree && !comparingDegrees && (contextual || year === '2021')) {
      clarification = needDegree;
    } else if (year === '2021') {
      documents = bothDegrees ? [tt18[0], tt23[0]] : [degree === TrinhDo.ThacSi ? tt23[0] : tt18[0]];
    } else if (year === '2026') {
      documents = [tt53[0], tt95[0]];
    } else if (noticeYear) {
      clarification = 'Với khóa có thông báo tuyển sinh trước năm 2027, cơ sở của bạn đã chọn quy chế 2021 hay quy chế 2026 cho nội dung này?';
    } else {
      clarification = 'Bạn cho biết ngày thông báo tuyển sinh của khóa hoặc quy chế cơ sở áp dụng (2021 hay 2026) được không?';
    }
  }
  if (isContinuation(currentWords.trim()) && turns.length === 1 && !policyTurn && !degreeIn(currentWords)) {
    clarification = 'Bạn muốn hỏi tiếp về nội dung nào, chẳng hạn phiên bảo vệ trước hội đồng hay phản biện độc lập?';
  }
  if (unsupportedReference(query)) clarification = 'Kho chưa có đúng số hiệu và năm của văn bản bạn nêu. Bạn hãy kiểm tra lại số thông tư và năm ban hành.';
  const scope: ReferenceScope = { documents, degree, stage };
  const degreeName = degree === TrinhDo.ThacSi ? 'thạc sĩ' : degree === TrinhDo.TienSi ? 'tiến sĩ' : '';
  const cohortNote = stage === 'chuyenTiep' && personal && noticeYear
    ? (noticeYear >= '2027' ? 'Khóa có thông báo tuyển sinh từ 01/01/2027.' : 'Khóa có thông báo tuyển sinh trước 01/01/2027.')
    : '';
  const scopeNote = [cohortNote, degreeName && 'Bậc đang tra: ' + degreeName, documents.length && 'Văn bản đang tra: ' + documents.join(', ')]
    .filter(Boolean).join('. ');
  const repeatCouncil = stage === 'hoiDong' && /\b(lan (?:thu )?(?:hai|2)|bao ve lai|danh gia lai)\b/.test(words);
  return { query, scope, scopeNote, cohortNote, clarification, repeatCouncil, previousTurns: turns.length - 1 };
}
