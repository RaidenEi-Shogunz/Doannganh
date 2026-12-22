const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const root = require('node:path').join(__dirname,'..');
const check = process.argv.includes('--check');
function run(exe, args, env=process.env) {
  const result = spawnSync(exe,args,{cwd:root,env,stdio:'inherit'});
  if (result.error) console.error('Không chạy được '+exe+'. Xem phần cài đặt trong README.md.');
  process.exitCode=result.status ?? 1;
}
if (process.platform==='win32' && process.arch==='x64' && !process.argv.includes('--docker')) {
  run('cmd.exe',['/d','/c','CHAY-DEMO.cmd',...(check?['--check']:[])]);
} else if(check) {
  console.error('Chế độ --check sử dụng PostgreSQL nhúng trên Windows x64. Với Docker, mở http://127.0.0.1:8080 sau khi khởi động.');
  process.exitCode=1;
} else {
  const args=['compose','--project-name','doannganh-demo','-f','compose.demo.yaml'];
  if(process.argv.includes('--stop')) run('docker',[...args,'down'],{...process.env,DEMO_DB_PASSWORD:randomBytes(36).toString('hex')});
  else {
    console.log('Bản mô phỏng tại http://127.0.0.1:8080 dùng dữ liệu tạm. Ctrl+C để dừng.');
    run('docker',[...args,'up','--build','--force-recreate','--abort-on-container-exit'],{...process.env,DEMO_DB_PASSWORD:randomBytes(36).toString('hex')});
  }
}
