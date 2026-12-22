// Reuse the original review questions, labels and dialogue setup verbatim.
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');

const lines = execFileSync(process.execPath,[path.join(__dirname,'doi-chieu-tutor.cjs')],
  {encoding:'utf8'}).trim().split(/\r?\n/).map(line=>JSON.parse(line));
const summary = lines.pop();
assert.equal(lines.length,16);
assert.deepEqual(summary, {coNguon:12,dungDau:12,trongBa:12,thieuNguon:0,thieuNhungDan:0,ngoaiPhamVi:4,ngoaiNhungDan:0});
for (const test of lines) {
  if(test.expected==='none') {
    assert.deepEqual(test.sources,[]);
    assert.match(test.reply,/Chưa tìm được điều khoản/);
  } else {
    assert.equal(test.rank,1,test.cauHoi);
  }
}
for (const [id,pattern] of [[1,/ít nhất 3 tháng/],[2,/ít nhất 3 thành viên/],[3,/45 ngày/],[9,/100 tháng/]]) {
  assert.match(lines.find(row=>row.id===id).reply,pattern);
}
console.log('Review regression passed: 12/12 first citation, 4/4 abstentions, 4 factual checks.');
