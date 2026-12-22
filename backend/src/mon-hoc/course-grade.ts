const bands = [
  [9, 'A', 4], [8, 'B+', 3.5], [7, 'B', 3], [6, 'C+', 2.5],
  [4, 'D+', 1.5], [3.5, 'D', 1], [0, 'F', 0],
] as const;

export function courseGrade(score: number, threshold = 5.5) {
  const pass = Number(threshold);
  if (score >= pass && score < 6) return { diemChu: 'C', diem4: 2, dat: true };
  const band = bands.find(([minimum]) => score >= minimum);
  if (!band || score > 10) throw new RangeError('Điểm nằm ngoài thang 10.');
  const [, diemChu, diem4] = band;
  return { diemChu, diem4, dat: score >= pass };
}
