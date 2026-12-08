const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'sw.js'),'utf8');
function worker(scope='https://example.com/shiji-ledger/') {
  const handlers={},cached=new Map(),removed=[],network=[],stores=new Map();let claimed=0,skipped=0,networkDown=false;
  const cache={async addAll(requests){requests.forEach(request=>cached.set(request.url,{body:'cached '+request.url}));},async match(key){return cached.get(key);}};
  const context={URL,Request,Response,self:{registration:{scope},clients:{async claim(){claimed++;}},skipWaiting(){skipped++;},addEventListener(name,handler){handlers[name]=handler;}},caches:{async open(name){stores.set(name,cache);return cache;},async keys(){return [...stores.keys()];},async delete(name){removed.push(name);return stores.delete(name);}},async fetch(request){network.push(request.url);if(networkDown)throw new Error('offline');return {body:'network'};}};
  vm.runInNewContext(source,context);
  async function lifecycle(name){let promise;handlers[name]({waitUntil(value){promise=value;}});await promise;}
  function request(url,options={}){let promise;handlers.fetch({request:{url,method:'GET',mode:'cors',...options},respondWith(value){promise=value;}});return promise;}
  return {handlers,cached,removed,network,stores,request,lifecycle,prepare(data,url=scope+'index.html'){let ack;handlers.message({data,source:{url},ports:[{postMessage(value){ack=value;}}]});return ack;},setOffline(){networkDown=true;},get claimed(){return claimed;},get skipped(){return skipped;}};
}
test('安装资源和图标全部存在，支持 GitHub Pages 子目录',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
  const base='https://example.com/shiji-ledger/';
  assert.equal(new URL(manifest.scope,base).pathname,'/shiji-ledger/');
  assert.equal(new URL(manifest.start_url,base).pathname,'/shiji-ledger/');
  for(const icon of manifest.icons){const data=fs.readFileSync(path.join(root,icon.src));assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));}
  assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const files=JSON.parse(source.match(/const APP_FILES=(\[[^;]+\]);/)[1].replaceAll("'",'"'));
  for(const [,url] of html.matchAll(/(?:src|href)="\.\/([^"#]+)"/g))assert.ok(files.includes(url),url+' 必须缓存');
  for(const file of files.filter(file=>file!=='./'))assert.ok(fs.statSync(path.join(root,file)).isFile());
});
test('离线打开首页、带参数导航和静态资源均命中已安装版本',async()=>{
  const w=worker();await w.lifecycle('install');w.setOffline();
  const home=await w.request('https://example.com/shiji-ledger/?source=home',{mode:'navigate'});
  assert.match(home.body,/cached .*index.html/);
  const js=await w.request('https://example.com/shiji-ledger/app.js');assert.match(js.body,/cached .*app.js/);
  assert.equal(w.network.length,0);
});
test('不拦截私人备份、外部请求、其他仓库和非 GET 请求',()=>{
  const w=worker();
  assert.equal(w.request('https://example.com/shiji-ledger/backup.json'),undefined);
  assert.equal(w.request('https://example.com/other/app.js'),undefined);
  assert.equal(w.request('https://another.example/shiji-ledger/app.js'),undefined);
  assert.equal(w.request('https://example.com/shiji-ledger/app.js',{method:'POST'}),undefined);
  assert.equal(w.request('https://example.com/shiji-ledger/tests/',{mode:'navigate'}),undefined);
});
test('系统日历使用同设备的一次性临时文件，不上传或缓存私人日历',async()=>{
  const w=worker(),token='12345678-1234-1234-1234-123456789abc',content='BEGIN:VCALENDAR\r\nSUMMARY:生日\r\nEND:VCALENDAR';
  assert.equal(w.prepare({type:'PREPARE_CALENDAR',token,content}).ready,true);
  const response=await w.request('https://example.com/shiji-ledger/calendar-event.ics?token='+token,{mode:'navigate'});
  assert.equal(response.status,200);assert.equal(await response.text(),content);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.match(response.headers.get('Content-Disposition'),/^inline/);assert.equal(w.network.length,0);assert.equal(w.cached.size,0);
  const expired=await w.request('https://example.com/shiji-ledger/calendar-event.ics?token='+token,{mode:'navigate'});assert.equal(expired.status,410);
});
test('其他作用域不能生成日历文件，未准备的链接不会请求网络',async()=>{
  const w=worker(),token='12345678-1234-1234-1234-123456789abc';assert.equal(w.prepare({type:'PREPARE_CALENDAR',token,content:'BEGIN:VCALENDAR'},'https://example.com/other/index.html'),undefined);
  assert.equal((await w.request('https://example.com/shiji-ledger/calendar-event.ics?token='+token,{mode:'navigate'})).status,410);assert.equal(w.network.length,0);
});
test('更新只清理自己作用域的旧缓存，等待用户操作后才激活',async()=>{
  const w=worker();await w.lifecycle('install');
  w.stores.set('shiji-shell:/shiji-ledger/:old',{});w.stores.set('shiji-shell:/other/:old',{});w.stores.set('another-app',{});
  assert.equal(w.skipped,0);
  await w.lifecycle('activate');
  assert.deepEqual(w.removed,['shiji-shell:/shiji-ledger/:old']);assert.equal(w.claimed,1);
  w.handlers.message({data:{type:'OTHER'}});assert.equal(w.skipped,0);
  w.handlers.message({data:{type:'SKIP_WAITING'}});assert.equal(w.skipped,1);
});
