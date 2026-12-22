// Defensive preflight for files in the Git index or reachable history.
// Only filenames and rule names are reported, never the matching values.
const {execFileSync} = require('node:child_process');
const git = (...args) => execFileSync('git',args,{cwd:require('node:path').resolve(__dirname,'..'),encoding:'utf8',maxBuffer:64*1024*1024});
const blobs = new Map();
const findings = new Set();
const reject = (file,reason)=>findings.add(file+' / '+reason);
function track(file,oid) {
  const sample = ['.env.example','backend/.env.example'].includes(file);
  if (!sample && /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.netrc|\.git-credentials|\.demo-local|\.verification|\.artifacts|Tai_lieu_goc|Ban_nop|node_modules|uploads|pgdata|phan-bien|\.tools|\.agents|\.ssh|credentials[^/]*\.json)(?:\/|$)/i.test(file)) reject(file,'private path');
  if (/\.(?:env|pem|key|p12|pfx|jks|crt|dump|bak|sqlite3?|csv|xlsx?|zip|7z|docx?|log|sql|pdf)$/i.test(file)
      && !['database/seed.sql','database/schema.sql','backend/test/fixtures/admission-sample.pdf'].includes(file)) reject(file,'unexpected data file');
  if (!blobs.has(oid)) blobs.set(oid,new Set());
  blobs.get(oid).add(file);
}
if (process.argv.includes('--history')) {
  for(const revision of git('rev-list','--all').trim().split(/\s+/).filter(Boolean)){
    for(const line of git('ls-tree','-rz',revision).split('\0').filter(Boolean)){
      const [meta,file]=line.split('\t');
      track(file,meta.split(' ')[2]);
    }
  }
} else {
  for(const row of git('ls-files','--stage','-z').split('\0').filter(Boolean)){
    const [meta,file]=row.split('\t');
    track(file,meta.split(' ')[1]);
  }
}
if(!blobs.size) throw Error('Chưa có tệp trong Git để kiểm tra.');
const data=execFileSync('git',['cat-file','--batch'],{cwd:require('node:path').resolve(__dirname,'..'),input:[...blobs.keys()].join('\n')+'\n',maxBuffer:64*1024*1024});
let pos=0;
for (const [oid,names] of blobs){
  const end=data.indexOf(10,pos);
  const [id,type,n]=data.toString('ascii',pos,end).split(' ');
  if(id!==oid || type!=='blob') throw Error('Không đọc được tệp Git.');
  pos=end+1;
  const content=data.toString('utf8', pos, pos+Number(n));
  pos+=Number(n)+1;
  for (const file of names) {
    if (/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_|sk-(?:or-v1-)?|AIza)[\w-]{24,}|AKIA[A-Z0-9]{16}|npm_[a-z0-9]{30,}/i.test(content)) reject(file,'credential pattern');
    if (/https?:\/\/[^/\s:@]+:[^/\s@]+@|postgres(?:ql)?:\/\/\S+:\S+@|_authToken\s*=\s*[^$\s]/i.test(content)) reject(file,'credential in URL/config');
    if (/(?:[a-z]:[\\/]+Users[\\/]|\/(?:home|Users)\/[^/\s]+\/(?:Desktop|Documents)\/)/i.test(content)) reject(file,'local profile path');
    if (file.endsWith('.env.example') && /^(?:DB_PASSWORD|JWT_SECRET|OPENROUTER_API_KEY)=.+$/m.test(content)) reject(file,'non-empty example');
    if (file==='database/seed.sql' && (/'\d{10,12}'/.test(content) || /@(?!(?:example\.test)\b)[\w.-]+\.[a-z]+/i.test(content))) reject(file,'check sample identities');
  }
}
if(findings.size){
  for(const finding of findings)console.error(finding);
  process.exitCode=1;
} else console.log('Đã kiểm tra '+blobs.size+' đối tượng Git. Không khớp mẫu dữ liệu cấm.');
