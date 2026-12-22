// Called from CHAY-DEMO.cmd. Exit 1 means rebuild, 2 indicates an unexpected error.
const fs = require('node:fs');
const path = require('node:path');
function outdated(app, entry, config) {
  const dir = path.resolve(__dirname,'..',app);
  const output = path.join(dir,'dist',entry);
  if (!fs.existsSync(output)) return true;
  const stamp = app === 'backend' ? path.join(dir,'dist','.built') : output;
  if (!fs.existsSync(stamp)) return true;
  const built = fs.statSync(stamp).mtimeMs;
  const inputs = ['package.json','package-lock.json','tsconfig.json',...config];
  for(const item of fs.readdirSync(path.join(dir,'src'),{recursive:true})) inputs.push(path.join('src',item));
  return inputs.some(name => {
    const stat = fs.statSync(path.join(dir,name));
    return stat.mtimeMs>built;
  });
}
try {
  process.exitCode = outdated('backend','main.js',['tsconfig.build.json','nest-cli.json']) ||
    outdated('frontend','index.html',['index.html','vite.config.ts','tailwind.config.js','postcss.config.js']) ? 1 : 0;
} catch(error) {
  console.error(error.message);
  process.exitCode = 2;
}
