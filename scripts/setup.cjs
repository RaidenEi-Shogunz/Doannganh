// Create only new configuration files. Never echo or replace existing secrets.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const root = path.join(__dirname, '..');
const target = process.argv[2] || 'backend';
if (!['backend','compose'].includes(target)) throw Error('Chọn backend hoặc compose.');
const dest = path.join(root, target === 'backend' ? 'backend' : '', '.env');
const content = fs.readFileSync(dest + '.example', 'utf8')
  .replace(/^(DB_PASSWORD|JWT_SECRET)=[ \t]*$/gm, (_, key) => key + '=' + randomBytes(48).toString('base64url'));
try {
  fs.writeFileSync(dest, content, {flag:'wx', mode:0o600});
  console.log('Đã tạo ' + path.relative(root,dest) + ' với khóa riêng. Giữ tệp này trên máy cục bộ.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('Đã có ' + path.relative(root,dest) + '. Tệp cũ được giữ nguyên.');
}
