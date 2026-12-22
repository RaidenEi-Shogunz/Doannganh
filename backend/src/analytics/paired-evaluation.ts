export interface PairCounts {
  paired:number; delayed:number;
  ruleHits:number; ruleAlerts:number; timeHits:number; timeAlerts:number;
  addedHits:number; addedFalse:number; lostHits:number; removedFalse:number;
}

// Two-sided Wilson score limits. Multiple periods from one learner may
// be correlated, so the dashboard treats these as descriptive ranges.
export function wilson95(hits: number, total: number) {
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(hits) || total <= 0 || hits < 0 || hits > total) return null;
  const z = 1.959963984540054;
  const z2 = z * z;
  const center = hits + z2 / 2;
  const spread = z * Math.sqrt(hits * (1 - hits / total) + z2 / 4);
  return {
    lower: hits === 0 ? 0 : (center - spread) / (total + z2),
    upper: hits === total ? 1 : (center + spread) / (total + z2),
    total,
  };
}

export function comparison(s:PairCounts) {
  const ratio = (n:number,d:number) => d>0 ? n/d : null;
  const metrics = (hits:number,alerts:number) => ({
    hits,alerts,missed:s.delayed-hits,falseAlerts:alerts-hits,
    precision:ratio(hits,alerts),recall:ratio(hits,s.delayed),
    precision95:wilson95(hits,alerts),recall95:wilson95(hits,s.delayed),
    f1:ratio(2*hits,alerts+s.delayed),
    falsePositiveRate:ratio(alerts-hits,s.paired-s.delayed),
  });
  return {
    rule:metrics(s.ruleHits,s.ruleAlerts),
    time:metrics(s.timeHits,s.timeAlerts),
    extraAlerts:s.addedHits+s.addedFalse,
    extraPrecision:ratio(s.addedHits,s.addedHits+s.addedFalse),
    netHits:s.addedHits-s.lostHits,
    netFalseAlerts:s.addedFalse-s.removedFalse,
  };
}
