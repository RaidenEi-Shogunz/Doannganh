// Smoke test for a fresh demo. Never print session data or response bodies.
const assert = require('node:assert/strict');
const base = process.argv.includes('--windows') ? 'http://127.0.0.1:5178' : 'http://127.0.0.1:8080';
async function request(path, options) {
  const response = await fetch(base + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  return response;
}
async function main() {
  const page = await request('/');
  assert.ok((await page.text()).includes('id="root"'), 'Thiếu giao diện demo.');
  for (const account of ['admin1', 'ncs60', 'gv60', 'doichieu']) {
    const response = await request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account + '@example.test', matKhau: 'password123' }),
    });
    const { accessToken } = await response.json();
    assert.ok(accessToken, 'Không đăng nhập được tài khoản mẫu.');
    if (account === 'admin1') {
      const report = await request('/api/v1/analytics/predictive-risk', {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const learner = (await report.json()).find(row => row.mshv === 'DEMO60');
      assert.equal(learner?.diemRuiRo, 93);
      assert.equal(learner?.soKyChoDuyet, 10);
    }
  }
  console.log('Đạt kiểm tra giao diện, đăng nhập 4 tài khoản và số liệu DEMO60 ban đầu.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
