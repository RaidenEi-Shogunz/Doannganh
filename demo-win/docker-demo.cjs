// Only for compose.demo.yaml. Never add demo accounts to another database.
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
async function main(){
  const env=process.env;
  if (env.DEMO_CONTAINER!=='yes' || env.NODE_ENV!=='test' || env.DB_HOST!=='demo-db' ||
     env.DB_NAME!=='qldt_demo' || env.DB_USER!=='qldt_demo' || !env.DB_PASSWORD) throw Error('Cần dùng cấu hình demo độc lập.');
  Object.assign(env,{JWT_SECRET:randomBytes(48).toString('base64url'),OPENROUTER_API_KEY:'',
    TUTOR_EXTERNAL_ENABLED:'false',DB_MIGRATIONS_RUN:'true',API_DOCS:'false',
    CORS_ORIGIN:'http://127.0.0.1:8080,http://localhost:8080',UPLOAD_DIR:'/tmp/qldt-uploads'});
  const {bootstrap}=require('../backend/dist/main');
  const app=await bootstrap(3000,'0.0.0.0');
  const db=app.get(require('../backend/node_modules/typeorm').DataSource);
  if((await db.query('SELECT 1 FROM nguoi_dung LIMIT 1')).length)throw Error('Cần CSDL demo trống.');
  const sql=fs.readFileSync(path.join(__dirname,'../database/seed.sql'),'utf8');
  await db.transaction(manager=>manager.query(sql));
  await require('./reviewer.cjs').seedReviewer(db);
  await require('./case-study.cjs').seedCase(db,{semesters:true});
  fs.writeFileSync('/tmp/qldt-ready','ready');
  console.log('Demo đã sẵn sàng.');
}
main().catch(()=>{ console.error('Không khởi tạo được CSDL demo. Xem README.md.'); process.exit(1); });
