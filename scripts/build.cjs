const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const files=JSON.parse(sw.match(/const APP_FILES=(\[[^;]+\]);/)[1].replaceAll("'",'"')).filter(file=>file!=='./');
const hash=crypto.createHash('sha256');
for(const file of files)hash.update(file).update(fs.readFileSync(path.join(root,file)));
hash.update(sw);
const version=hash.digest('hex').slice(0,16),target=path.join(root,'_site');
if(path.dirname(target)!==root||path.basename(target)!=='_site')throw new Error('发布目录无效');
fs.rmSync(target,{recursive:true,force:true});
fs.mkdirSync(target,{recursive:true});
for(const file of [...files,'.nojekyll']){fs.mkdirSync(path.dirname(path.join(target,file)),{recursive:true});fs.copyFileSync(path.join(root,file),path.join(target,file));}
fs.writeFileSync(path.join(target,'sw.js'),sw.replace(/const CACHE_VERSION='[^']+';/,`const CACHE_VERSION='shiji-${version}';`));
console.log(`网站已准备好：${files.length+2} 个文件，版本 ${version}`);
