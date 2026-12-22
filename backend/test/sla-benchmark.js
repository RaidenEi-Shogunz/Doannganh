const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { AnalyticsService } = require('../dist/analytics/analytics.service');

// Called only from the isolated E2E database, before it is dropped.
async function checkSlaQueryBudget(app, db) {
  const [advisor] = await db.query(`
    WITH account AS (
      INSERT INTO nguoi_dung (ho_ten, email, mat_khau_hash, vai_tro)
      VALUES ('SLA fixture', 'sla-advisor@example.test', 'fixture-no-login', 'GiangVien') RETURNING ma_nd
    ) INSERT INTO giang_vien (ma_gv) SELECT ma_nd FROM account RETURNING ma_gv
  `);
  const service = app.get(AnalyticsService);
  let previous = 0;
  for (const size of [1, 500]) {
    await db.query(`
      WITH accounts AS (
        INSERT INTO nguoi_dung (ho_ten, email, mat_khau_hash, vai_tro)
        SELECT 'SLA ' || n, 'sla' || n || '@example.test', 'fixture-no-login', 'HocVien'
        FROM generate_series($1::int, $2::int) AS n RETURNING ma_nd, email
      ), learners AS (
        INSERT INTO hoc_vien (ma_hv, mshv, trinh_do, ngay_nhap_hoc)
        SELECT ma_nd, split_part(email, '@', 1), 'TienSi', CURRENT_DATE - 450 FROM accounts RETURNING ma_hv
      )
      INSERT INTO de_tai (ten_dt, ma_hv, ma_gvhd)
      SELECT 'SLA fixture', ma_hv, $3 FROM learners
    `, [previous + 1, size, advisor.ma_gv]);
    previous = size;
    await service.getSlaWarnings(advisor.ma_gv);
    const durations = [];
    const original = db.logger.logQuery;
    let count = 0;
    try {
      db.logger.logQuery = function (...args) { count++; return original.apply(this, args); };
      for (let run = 0; run < 5; run++) {
        count = 0;
        const start = performance.now();
        const rows = await service.getSlaWarnings(advisor.ma_gv);
        durations.push(performance.now() - start);
        assert.equal(rows.length, size);
        assert.ok(count > 0 && count <= 4, 'Unexpected SQL count: ' + count);
      }
    } finally { db.logger.logQuery = original; }
    durations.sort((a, b) => a - b);
    console.log('SLA benchmark: %d topics, %d SQL queries, median of 5 warm runs %d ms',
      size, count, Math.round(durations[2]));
    if (size === 500) {
      const elapsed = [];
      await Promise.all(Array.from({length: 5}, async () => {
        for (let i = 0; i < 5; i++) {
          const start = performance.now();
          const rows = await service.getSlaWarnings(advisor.ma_gv);
          elapsed.push(performance.now()-start);
          assert.equal(rows.length, size);
        }
      }));
      elapsed.sort((a,b) => a-b);
      console.log('SLA service: 500 topics, 5 concurrent readers, %d calls, p50 %d ms, p95 %d ms',
        elapsed.length, Math.round(elapsed[12]), Math.round(elapsed[Math.ceil(elapsed.length*.95)-1]));
    }
  }
}

module.exports = { checkSlaQueryBudget };
