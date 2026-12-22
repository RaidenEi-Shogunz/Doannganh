import {comparison, wilson95} from './paired-evaluation';

describe('Đối chiếu trên cùng các kỳ',()=>{
  const empty={paired:0,delayed:0,ruleHits:0,ruleAlerts:0,timeHits:0,timeAlerts:0,
    addedHits:0,addedFalse:0,lostHits:0,removedFalse:0};
  it('không diễn giải mẫu số rỗng thành tỷ lệ 0',()=>{
    const stats=comparison(empty);
    expect(stats.rule.f1).toBeNull();
    expect(stats.extraPrecision).toBeNull();
    expect(stats.time.falsePositiveRate).toBeNull();
    expect(comparison({...empty,paired:10,delayed:3}).rule.f1).toBe(0);
  });
  it('tách hiệu quả khỏi khối lượng xử lý bổ sung',()=>{
    const stats=comparison({paired:20,delayed:8,ruleHits:6,ruleAlerts:10,timeHits:4,timeAlerts:5,
      addedHits:3,addedFalse:3,lostHits:1,removedFalse:0});
    expect(stats.rule).toMatchObject({precision:0.6,recall:0.75,f1:2/3,falseAlerts:4,missed:2,falsePositiveRate:1/3});
    expect(stats.extraAlerts).toBe(6);
    expect(stats.extraPrecision).toBe(0.5);
    expect(stats.netHits).toBe(2);
    expect(stats.netFalseAlerts).toBe(3);
  });
});

describe('Khoảng Wilson cho kết quả ghép cặp', () => {
  it.each([[4, 8, 0.215216, 0.784784], [4, 5, 0.375535, 0.963776], [2, 5, 0.117621, 0.769276],
    [0, 5, 0, 0.434482], [5, 5, 0.565518, 1]])('giữ đúng cận với %i trên %i', (h,n,a,b) => {
    const range = wilson95(h,n)!;
    expect(range.total).toBe(n);
    expect(range.lower).toBeCloseTo(a,5);
    expect(range.upper).toBeCloseTo(b,5);
  });
  it.each([[0,0],[-1,4],[5,4],[2.5,3]])('bỏ qua cặp không hợp lệ %i trên %i', (a,b) => {
    expect(wilson95(a,b)).toBeNull();
  });
});
