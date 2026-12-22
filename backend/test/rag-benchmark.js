// Small, fixed Vietnamese retrieval set. Run after compiling the backend.
const assert = require('node:assert/strict');
const { RagService } = require('../dist/ai-tutor/rag.service');
const { KNOWLEDGE_BASE_QUY_CHE } = require('../dist/ai-tutor/knowledge-base.data');

const cases = [
  ['Theo TT 18, từ khi nhận quyết định công nhận nghiên cứu sinh đến khi trình luận án được bao lâu?', 'tt18', 'Điều 3'],
  ['Một phó giáo sư đồng hướng dẫn hai người thì tính định mức thế nào theo TT 18?', 'tt18', 'Điều 5 và Điều 6'],
  ['Dự tuyển tiến sĩ theo TT 18, tôi phải chứng minh ngoại ngữ bằng gì?', 'tt18', 'Điều 7'],
  ['NCS phải nộp báo cáo tiến độ sau mấy tháng theo TT 18?', 'tt18', 'Điều 12'],
  ['Theo TT 18, công bố khoa học của tôi cần đạt mấy điểm để đánh giá tại đơn vị chuyên môn?', 'tt18', 'Điều 14'],
  ['Theo TT 18, trường gửi luận án tới mấy phản biện độc lập ngoài trường?', 'tt18', 'Điều 15'],
  ['Theo TT 18, bao nhiêu thành viên hội đồng được bỏ phiếu không đồng ý?', 'tt18', 'Điều 16'],
  ['Theo TT 23, điều kiện tốt nghiệp thạc sĩ và điểm luận văn tối thiểu là gì?', 'tt23', 'Điều 9 và Điều 12'],
  ['Tôi đang học thạc sĩ và muốn nghỉ học một thời gian theo TT 23, có được bảo lưu không?', 'tt23', 'Điều 13'],
  ['Theo TT 53, hội đồng luận văn thạc sĩ phải có những ai?', 'tt53', 'Điều 11'],
  ['Theo TT 53, cần điều kiện gì để làm người hướng dẫn nghiên cứu sinh?', 'tt53', 'Điều 17'],
  ['Theo TT 53, bao nhiêu thành viên hội đồng đánh giá luận án tiến sĩ?', 'tt53', 'Điều 23 và Điều 25'],
  ['Theo TT 95, nếu trường đã ra thông báo tuyển sinh cuối năm 2026 thì dùng quy chế nào?', 'tt95', 'Điều 19'],
  ['Theo TT 95, có hai phản biện không đồng ý về chất lượng chuyên môn thì phải làm gì?', 'tt95', 'Điều 18'],
  ['Khóa nào được chuyển tiếp theo ngày ra thông báo tuyển sinh?', 'tt95', 'Điều 19'],
  ['Phải sửa luận án và gửi phản biện lần hai khi nào?', 'tt95', 'Điều 18'],
  ['Một nghiên cứu sinh nhờ hai thầy cùng hướng dẫn thì mỗi người được tính bao nhiêu suất?', 'tt18', 'Điều 5 và Điều 6'],
  ['Tôi cần trình bày tiến độ nghiên cứu của mình thường xuyên đến mức nào?', 'tt18', 'Điều 12'],
  ['Trước khi đưa luận án ra đơn vị chuyên môn, những bài báo nào được tính?', 'tt18', 'Điều 14'],
  ['Tôi đang học cao học, muốn tạm nghỉ vì chuyện gia đình thì phải làm sao?', 'tt23', 'Điều 13'],
  ['Bảo vệ xong luận văn, cần nộp thêm giấy tờ ngoại ngữ để được công nhận tốt nghiệp không?', 'tt23', 'Điều 9 và Điều 12'],
  ['Khóa theo quy chế mới có thể tổ chức lại buổi đánh giá luận án trong trường hợp nào?', 'tt53', 'Điều 23 và Điều 25'],
  ['Trường đã thông báo tuyển sinh vào tháng 12 năm 2026, học viên đến tháng 2 năm 2027 mới nhập học.', 'tt95', 'Điều 19'],
  ['Nếu hai người đọc kín đều yêu cầu sửa vì chuyên môn thì bản chỉnh sửa được gửi đi mấy lần?', 'tt95', 'Điều 18'],
];

const rag = new RagService();
// Compare retrieval on identical passages and labels. The two ablations use the
// same tokenizer, with neither the policy scope nor intent rules.
const documents = KNOWLEDGE_BASE_QUY_CHE.filter(c => !c.id.startsWith('_disabled_')).map(c=>({
  id: c.id,
  tokens: new Set(rag.tokenize([c.tieuDe,c.dieuKhoan,...c.tuKhoa,c.noiDung].join(' '))),
  vector: rag.chunkVectors.get(c.id),
}));
const summary = new Map();
function tally(method, results, expected) {
  const rank = results.findIndex(c=>c.id===expected.id)+1;
  const metrics = summary.get(method) || {first:0,three:0,rr:0};
  if (rank===1) metrics.first++;
  if (rank && rank<=3) {metrics.three++;metrics.rr+=1/rank;}
  summary.set(method,metrics);
}
function baseline(score) {
  return documents.map(d=>({id:d.id,score:score(d)})).filter(d=>d.score>0)
    .sort((a,b)=>b.score-a.score).slice(0,3);
}
let topOne = 0;
let topThree = 0;
for (const [question, regulation, article] of cases) {
  const expected = KNOWLEDGE_BASE_QUY_CHE.find((chunk) => chunk.id.startsWith(regulation + '-') && chunk.dieuKhoan === article);
  if (!expected) throw Error('Missing expected source: ' + regulation + ', ' + article);
  const words = rag.tokenize(question);
  const unique = [...new Set(words)];
  const vector = rag.computeTfIdfVector(words);
  tally('Token overlap',baseline(d=>unique.filter(t=>d.tokens.has(t)).length),expected);
  tally('TF-IDF cosine',baseline(d=>rag.computeCosineSimilarity(vector,d.vector)),expected);
  const results = rag.searchRelevantChunks(question, 3);
  tally('Tutor retrieval',results,expected);
  const rank = results.findIndex((entry) => entry.id === expected.id) + 1;
  if (rank === 1) topOne++;
  if (rank > 0) topThree++;
  console.log((rank || 'miss') + ' | ' + question + ' | ' + regulation + ', ' + article);
}
assert.ok(topOne === cases.length && topThree === cases.length, 'Retrieval regression on the fixed benchmark');
const answerChecks = [
  ['Theo TT 18 một PGS cùng hướng dẫn một NCS thì trừ mấy suất?', 'tt18', 'Điều 5 và Điều 6', /0,5 suất/],
  ['Theo TT 18, NCS báo cáo tiến độ cho đơn vị chuyên môn bao lâu một lần?', 'tt18', 'Điều 12', /6 tháng/],
  ['Theo TT 23 điểm luận văn cần đạt bao nhiêu?', 'tt23', 'Điều 9 và Điều 12', /5,5\/10/],
];
for (const [question, document, article, fact] of answerChecks) {
  const sources = rag.searchRelevantChunks(question, 3);
  const answer = rag.generateLocalSynthesizedAnswer(question, sources);
  const reference = sources.slice(0, 2).find(source => source.id.startsWith(document + '-') && source.dieuKhoan === article);
  assert.ok(reference?.linkGoc, 'Missing source for: ' + question);
  assert.ok(answer.includes(reference.noiDung), 'Answer must include the cited passage');
  assert.match(reference.noiDung, fact);
}
for (const question of ['Cách làm bánh mì bơ tỏi?', 'Một trận quần vợt dùng quả bóng màu gì?']) {
  const sources = rag.searchRelevantChunks(question, 3);
  assert.equal(sources.length, 0, 'Unexpected citation for: ' + question);
  assert.match(rag.generateLocalSynthesizedAnswer(question, sources), /Chưa tìm được điều khoản/);
}
console.log('Local answers: 3 reference checks and 2 out-of-scope questions passed.');
for (const [method,m] of summary) {
  console.log(method + ' | Hit@1 ' + m.first + '/' + cases.length + ' | Hit@3 ' + m.three + '/' + cases.length +
    ' | MRR@3 ' + (m.rr/cases.length).toFixed(3));
}
