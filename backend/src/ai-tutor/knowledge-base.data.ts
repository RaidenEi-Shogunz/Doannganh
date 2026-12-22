import { TrinhDo } from '../common/enums';
import { RegulationTags, regulationSources, regulationSummaries } from './official-regulations';

export interface QuyCheChunk extends RegulationTags {
  id: string;
  soHieu: string;
  tenVanBan: string;
  coQuan: string;
  dieuKhoan: string;
  tieuDe: string;
  noiDung: string;
  tuKhoa: string[];
  linkGoc?: string;
}

// Persisted identifiers stay valid when articles are inserted or reordered.
const referenceIds: Readonly<Record<string, string>> = {
  'tt18:3':'tt18-0', 'tt18:5 và 6':'tt18-1', 'tt18:7':'tt18-2', 'tt18:12':'tt18-3',
  'tt18:14':'tt18-4', 'tt18:15':'tt18-5', 'tt18:16':'tt18-6', 'tt23:9 và 12':'tt23-7',
  'tt23:13':'tt23-8', 'tt53:2 và 34':'tt53-9', 'tt53:11':'tt53-10', 'tt53:17':'tt53-11',
  'tt53:21 và 22':'tt53-12', 'tt53:23 và 25':'tt53-13', 'tt95:19':'tt95-14',
  'tt95:18':'tt95-15', 'tt23:8':'tt23-16', 'tt53:3':'tt53-17',
};

export const KNOWLEDGE_BASE_QUY_CHE: QuyCheChunk[] = regulationSummaries.map(
  ([source, article, tieuDe, noiDung, keywords, tags]) => {
    const [soHieu, tenVanBan, linkGoc] = regulationSources[source];
    const dieuKhoan = source === 'tt53' && article === '2 và 34'
      ? 'Điều 2 Thông tư và Điều 34 Quy chế'
      : 'Điều ' + article.replace(' và ', ' và Điều ');
    const trinhDo = source === 'tt23' ? TrinhDo.ThacSi : source === 'tt18' ? TrinhDo.TienSi : tags?.trinhDo;
    return {
      ...tags, trinhDo,
      id: referenceIds[source + ':' + article] ?? source + '-art-' + article.replace(/\D+/g,'-'), soHieu, tenVanBan, linkGoc, dieuKhoan, tieuDe, noiDung,
      coQuan: 'Bộ Giáo dục và Đào tạo', tuKhoa: [...keywords],
    };
  },
);
