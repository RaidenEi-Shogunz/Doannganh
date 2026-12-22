// Cold-copy rehearsal for the disposable --check cluster only. No input paths
// or credentials are taken from the developer's database configuration.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {Client} = require('../backend/node_modules/pg');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const snapshot = `SELECT h.ma_hv, d.ma_dt, t.ma_td, t.ky_bao_cao, t.file_bao_cao_url, f.ten_tep, f.ma_chu_so_huu
  FROM hoc_vien h JOIN de_tai d ON d.ma_hv=h.ma_hv JOIN tien_do t ON t.ma_dt=d.ma_dt
  LEFT JOIN tep_tin_hoc_vu f ON '/api/v1/upload/files/'||f.ten_tep=t.file_bao_cao_url
  WHERE h.mshv='DEMO60' ORDER BY t.ky_bao_cao`;

exports.prepare = async function prepare(origin,db) {
  const api = origin+'/api/v1';
  const auth = await fetch(api+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:'ncs60@example.test',matKhau:'password123'})});
  assert.equal(auth.status,200);
  const sample = path.join(__dirname,'../backend/test/fixtures/admission-sample.pdf');
  const form = new FormData();
  form.append('file',new Blob([fs.readFileSync(sample)],{type:'application/pdf'}),'sample.pdf');
  const response = await fetch(api+'/upload/single',{method:'POST',body:form,
    headers:{Authorization:'Bearer '+(await auth.json()).accessToken}});
  assert.equal(response.status,201);
  const uploaded = await response.json();
  // Fixture setup only. The normal application keeps its review workflow.
  await db.query(`UPDATE tien_do t SET file_bao_cao_url=$1 FROM de_tai d JOIN hoc_vien h ON d.ma_hv=h.ma_hv
    WHERE h.mshv='DEMO60' AND t.ma_dt=d.ma_dt AND t.ky_bao_cao=1`,[uploaded.url]);
  const rows = await db.query(snapshot);
  assert.equal(rows.length,10);
  assert.equal(rows[0].ten_tep,uploaded.filename);
  assert.equal(rows[0].ma_hv,rows[0].ma_chu_so_huu);
  assert.match(uploaded.filename,/^[\w-]+\.pdf$/);
  return {rows, hash:digest(sample)};
};

exports.verify = async function verify(state,command,port,expected) {
  const archive = path.join(state,'archive');
  const restore = path.join(state,'restored');
  const pg = path.join(restore,'data');
  assert.ok(!fs.existsSync(path.join(state,'data','postmaster.pid')));
  const start = performance.now();
  fs.mkdirSync(archive);
  for(const item of ['data','uploads']) {
    fs.cpSync(path.join(state,item),path.join(archive,item),{recursive:true,errorOnExist:true,force:false});
  }
  const copied = performance.now();
  fs.cpSync(archive,restore,{recursive:true,errorOnExist:true,force:false});
  command('pg_ctl',['-D',pg,'-l',path.join(restore,'pg.log'),'-o','-h 127.0.0.1 -p '+port,'-w','start']);
  try {
    const client = new Client({host:'127.0.0.1',port,user:'demo',database:'postgres',password:process.env.DB_PASSWORD});
    await client.connect();
    try {
      const actual = (await client.query(snapshot)).rows;
      assert.deepEqual(actual,expected.rows);
      assert.equal(digest(path.join(restore,'uploads',actual[0].ten_tep)),expected.hash);
      console.log('Recovery passed: 10 reports, owner, attachment URL and SHA-256 match. Cold copy %d ms, restore and verification %d ms.',
        Math.round(copied-start),Math.round(performance.now()-copied));
    } finally { await client.end(); }
  } finally { command('pg_ctl',['-D',pg,'-m','fast','-w','stop']); }
};
