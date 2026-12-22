type Annual = { nam: string | number; isiScopus: number; hdgsnn: number };
type Series = 'isiScopus' | 'hdgsnn';

// fit() receives at least three consecutive full calendar years. The independent
// variable is the index in that interval to avoid subtracting large year values.
function fit(rows: Annual[], key: Series, horizon: number) {
  const center = (rows.length - 1) / 2;
  const mean = rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  const covariance = rows.reduce((sum, row, i) => sum + (i - center) * (row[key] - mean), 0);
  const variance = rows.reduce((sum, _, i) => sum + (i - center) ** 2, 0);
  return Math.max(0, Math.round((mean + covariance / variance * (center + horizon)) * 10) / 10);
}

export function publicationForecast(trends: Annual[], currentYear: number) {
  const full = trends.filter(row => Number(row.nam) < currentYear)
    .sort((a,b) => Number(a.nam) - Number(b.nam));
  const consecutive: Annual[] = [];
  for (let i=full.length-1; i>=0; i--) {
    const row = full[i];
    if (Number(row.nam) !== currentYear - consecutive.length - 1) break;
    consecutive.unshift(row);
  }
  // The current year is still open. The next two calendar years are 2 and 3
  // steps beyond the last complete year. Test the same horizons using only past years.
  const estimates = consecutive.length < 3 ? [] : [2,3].map(horizon => {
    const series = (key: Series) => {
      let sum = 0, previous = 0, n = 0;
      for (let end=3; end+horizon<=consecutive.length; end++) {
        const actual = consecutive[end+horizon-1][key];
        sum += Math.abs(actual - fit(consecutive.slice(0,end),key,horizon));
        previous += Math.abs(actual - consecutive[end-1][key]);
        n++;
      }
      return { value: fit(consecutive,key,horizon), n,
        mae: n ? sum/n : null, previousMae: n ? previous/n : null };
    };
    return { year: currentYear-1+horizon, horizon, isi: series('isiScopus'), hd: series('hdgsnn') };
  });
  return { estimates, used: consecutive.length, excluded: full.length - consecutive.length };
}
