export const MASTER_LIMIT = 5;

export function doctoralLimit(hocHam?: string, hocVi?: string) {
  const ham = (hocHam || '').trim().toLowerCase();
  const vi = (hocVi || '').trim().toLowerCase();
  if (ham.includes('phó giáo sư') || /^pgs\b/.test(ham) || ham.includes('associate professor')) return 5;
  if (ham.includes('giáo sư') || /^gs\b/.test(ham) || ham === 'professor') return 7;
  if (vi.includes('tiến sĩ khoa học') || /^tskh\b/.test(vi)) return 5;
  return 3;
}
