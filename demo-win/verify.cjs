// A single disposable cluster, a fresh database for each scenario.
const fs = require('node:fs');
const path = require('node:path');
const {randomBytes} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const bin = path.join(__dirname,'node_modules','@embedded-postgres','windows-x64','native','bin');
const jobs = {
  fresh: ['backend/e2e_real_test.js'],
  upgrade: ['backend/e2e_real_test.js','--upgrade'],
  controls: ['backend/e2e_real_test.js','--from-controls'],
  browser: ['backend/e2e_real_test.js','--from-release','--browser','--sla-benchmark'],
  integration: ['node_modules/jest/bin/jest.js','--config','./test/jest-workflows.cjs','--runInBand',
    '--coverage','--coverageReporters=text-summary']
};
const filter = process.argv.slice(2);
if (filter.some(key=>!Object.hasOwn(jobs,key))) throw Error('Chọn fresh, upgrade, controls, browser hoặc integration.');
const port = process.env.QLDT_VERIFY_PORT || '56598';
if (!/^\d{4,5}$/.test(port) || Number(port)<1024 || Number(port)>65535) throw Error('Cổng kiểm thử không hợp lệ.');
const isolate = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'qldt-verify-'));
const data = path.join(isolate,'data');
const env = {...process.env, DB_HOST:'127.0.0.1',DB_PORT:port,DB_USER:'review',DB_NAME:'postgres',
  DB_PASSWORD:randomBytes(32).toString('hex'),NODE_ENV:'test',JWT_SECRET:randomBytes(40).toString('hex'),
  E2E_REQUIRE_PGVECTOR:'0',PLAYWRIGHT_CHANNEL:process.env.PLAYWRIGHT_CHANNEL||'msedge',
  OPENROUTER_API_KEY:'',TUTOR_EXTERNAL_ENABLED:'false',UPLOAD_DIR:path.join(isolate,'uploads')};
function run(command,args,cwd=root) {
  execFileSync(command,args,{env,cwd,windowsHide:true,stdio:'inherit'});
}
const control = args => run(path.join(bin,'pg_ctl.exe'),['-D',data,'-w',...args]);
let started=false;
try {
  const secret=path.join(isolate,'init');
  fs.writeFileSync(secret,env.DB_PASSWORD+'\n',{flag:'wx'});
  run(path.join(bin,'initdb.exe'),['-D',data,'--encoding=UTF8','--locale=C','-U','review','--auth=scram-sha-256','--pwfile='+secret]);
  fs.unlinkSync(secret);
  control(['-l',path.join(isolate,'pg.log'),'-o','-h 127.0.0.1 -p '+env.DB_PORT,'start']);
  started=true;
  for (const [name,args] of Object.entries(jobs)) {
    if (filter.length && !filter.includes(name)) continue;
    console.log('BEGIN '+name);
    run(process.execPath,args,name==='integration'?path.join(root,'backend'):root);
    console.log('PASS '+name);
  }
} finally {
  if(started) control(['-m','fast','stop']);
  if(!fs.existsSync(path.join(data,'postmaster.pid'))) fs.rmSync(isolate,{recursive:true,force:true,maxRetries:5});
}
