// Windows x64 development demo. Only binds local interfaces and uses a separate data directory.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname,'..');
const checking = process.argv.includes('--check');
const state = checking ? fs.mkdtempSync(path.join(require('node:os').tmpdir(),'qldt-check-')) : path.join(root,'.demo-local');
const data = path.join(state,'data');
const secret = path.join(state,'pg-password');
const bin = path.join(__dirname,'node_modules','@embedded-postgres','windows-x64','native','bin');
const host = '127.0.0.1';
const port = 56574;
const random = () => randomBytes(36).toString('base64url');
const command = (name,args) => execFileSync(path.join(bin,name+'.exe'), args, {windowsHide:true,stdio:'inherit'});
let app, server, recoveryFixture, started = false, closing = false;

async function close() {
  if (closing) return;
  closing = true;
  try {
    if (server) await server.close();
    if (app) {
      app.getHttpServer().closeAllConnections();
      await app.close();
    }
  } finally {
    if (started) command('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    if (checking && recoveryFixture) {
      await require('./recovery-check.cjs').verify(state,command,port,recoveryFixture);
    }
    if (checking) fs.rmSync(state,{recursive:true,force:true,maxRetries:5});
  }
}

async function main() {
  if (!fs.existsSync(path.join(bin,'initdb.exe'))) throw Error('Cần chạy npm.cmd --prefix demo-win ci trên Windows x64.');
  for (const file of ['backend/dist/main.js','frontend/dist/index.html']) {
    if (!fs.existsSync(path.join(root,file))) throw Error('Cần chạy npm.cmd run build:all trước khi mở demo.');
  }
  fs.mkdirSync(state,{recursive:true});
  if (!fs.existsSync(path.join(data,'PG_VERSION'))) {
    if (!fs.existsSync(secret)) fs.writeFileSync(secret,random()+'\n',{flag:'wx'});
    command('initdb',['-D',data,'--encoding=UTF8','--locale=C','-U','demo','--auth=scram-sha-256','--pwfile='+secret]);
  }
  Object.assign(process.env, { DB_HOST:host, DB_PORT:String(port), DB_USER:'demo',
    DB_PASSWORD:fs.readFileSync(secret,'utf8').trim(), DB_NAME:'postgres', DB_MIGRATIONS_RUN:'true',
    NODE_ENV:'test', JWT_SECRET:random(), UPLOAD_DIR:path.join(state,'uploads'),
    OPENROUTER_API_KEY:'', TUTOR_EXTERNAL_ENABLED:'false', REQUIRE_OPEN_SECTION:'false',
    CORS_ORIGIN:'http://127.0.0.1:5178' });
  command('pg_ctl',['-D',data,'-l',path.join(state,'postgres.log'),'-o','-h '+host+' -p '+port,'-w','start']);
  started = true;
  process.once('SIGINT',close);
  process.once('SIGTERM',close);
  const { bootstrap } = require('../backend/dist/main');
  app = await bootstrap(0,host);
  const db = app.get(require('../backend/node_modules/typeorm').DataSource);
  if (!(await db.query('SELECT 1 FROM nguoi_dung LIMIT 1')).length) {
    await db.transaction(manager => manager.query(fs.readFileSync(path.join(root,'database/seed.sql'),'utf8')));
  }
  await require('./reviewer.cjs').seedReviewer(db);
  const firstCase = await require('./case-study.cjs').seedCase(db,{semesters:!checking || process.argv.includes('--semesters')});
  const { preview } = await import(pathToFileURL(path.join(root,'frontend/node_modules/vite/dist/node/index.js')).href);
  server = await preview({ configFile:false, root:path.join(root,'frontend'), logLevel:'error',
    preview:{host,port:5178,strictPort:true,open:!checking && process.argv.includes('--open'),proxy:{'/api':{target:await app.getUrl(),changeOrigin:true}}} });
  const origin = 'http://127.0.0.1:5178';
  console.log('Mở '+origin+'  |  Ctrl+C để đóng cả ứng dụng và PostgreSQL demo.');
  if (process.argv.includes('--check')) {
    const home = await fetch(origin);
    if (!home.ok || !(await home.text()).includes('id="root"')) throw Error('Không đọc được frontend.');
    const auth = await fetch(origin+'/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
      body: JSON.stringify({email:'admin1@example.test',matKhau:'password123'})});
    const token = (await auth.json()).accessToken;
    if (!token) throw Error('Không đăng nhập được quản trị viên mẫu.');
    const response = await fetch(origin+'/api/v1/analytics/predictive-risk',{headers:{Authorization:'Bearer '+token}});
    const record = (await response.json()).find(r => r.mshv === 'DEMO60');
    if (firstCase && (record?.diemRuiRo !== 93 || record.soKyChoDuyet !== 10 || record.mucDoRuiRo !== 'NguyCoCao')) {
      throw Error('Dữ liệu mô phỏng tháng 60 chưa khớp kết quả chuẩn.');
    }
    if (record) console.log('DEMO60', record.diemRuiRo, record.mucDoRuiRo, 'pending', record.soKyChoDuyet);
    console.log('Demo frontend, API proxy and seed login passed.');
    if (process.argv.includes('--portal')) await require('./portal-review.cjs')(origin);
    if (process.argv.includes('--screenshots')) await require('./screenshots.cjs')(origin);
    if (process.argv.includes('--recovery')) recoveryFixture = await require('./recovery-check.cjs').prepare(origin,db);
    await close();
  }
}
main().catch(async err => {console.error(err.message); process.exitCode=1; await close();});
