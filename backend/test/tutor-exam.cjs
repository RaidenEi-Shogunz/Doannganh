// Two steps so a teacher can keep the answer key offline until answers are frozen.
// Local synthetic questions only. The prediction step cannot read the label file.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const digest = bytes=>createHash('sha256').update(bytes).digest('hex');
const read = file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const [mode,input,other] = process.argv.slice(2);

async function predict() {
  process.env.TUTOR_EXTERNAL_ENABLED = 'false';
  const {RagService}=require('../dist/ai-tutor/rag.service');
  const {AiTutorService}=require('../dist/ai-tutor/ai-tutor.service');
  const service=new AiTutorService(null,null,null,new RagService(),null,{
    getRepository:()=>({findOne:async()=>null})
  });
  service.saveTurn=async()=> 'exam';
  const questions=read(input);
  assert.ok(Array.isArray(questions) && questions.length>0);
  const rows=[];
  for(const [id,cauHoi] of questions){
    assert.ok(typeof id==='string' && id && !rows.some(row=>row.id===id));
    assert.ok(typeof cauHoi==='string' && cauHoi.length<=3000);
    const {reply,citations}=await service.chat('exam',{cauHoi});
    const sources=citations.map(c=>Array.from(c.dieuKhoan.matchAll(/Điều\s+(\d+)/gi),m=>c.soHieu.split('/')[0]+'/'+m[1]));
    rows.push({id,reply,sources});
  }
  const payload=JSON.stringify({questionsSha256:digest(fs.readFileSync(input)),rows},null,2)+'\n';
  fs.writeFileSync(other,payload,{flag:'wx'});
  console.log('Tutor exam predictions: '+rows.length+' SHA-256 '+digest(payload));
}

function grade() {
  const {rows}=read(input), labels=read(other);
  assert.ok(Array.isArray(rows) && rows.length);
  assert.deepEqual(rows.map(r=>r.id).sort(),Object.keys(labels).sort());
  let n=0,hit=0,anchor=0,abstain=0;
  for (const {id,reply,sources} of rows){
    const label=labels[id];
    if(label===null){
      const ok=!sources.length && /Chưa tìm được điều khoản|chưa có thông báo|chưa có đủ/i.test(reply);
      if(ok) abstain++;
      console.log(id,ok?'abstain':'manual review required');
    }else{
      const [source,fact]=label;
      assert.ok(source && fact);
      const found=sources[0]?.includes(source) || false;
      const factOk=found && reply.toLowerCase().includes(fact.toLowerCase());
      n++;
      if(found) hit++;
      if(factOk) anchor++;
      console.log(id,'source',found,'phrase',factOk);
    }
  }
  console.log('Tutor exam: first source '+hit+'/'+n+', source and phrase '+anchor+'/'+n+', abstain '+abstain+'/'+(rows.length-n));
  console.log('Answer file SHA-256 '+digest(fs.readFileSync(input)));
  if (process.argv.includes('--regression')) {
    assert.deepEqual([hit,anchor,abstain],[n,n,rows.length-n]);
  }
}
if (mode==='predict') predict().catch(e=>{console.error(e.message);process.exitCode=1;});
else if (mode==='grade') grade();
else throw Error('predict questions.json answers.json | grade answers.json labels.json');
