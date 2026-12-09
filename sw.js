'use strict';
const CACHE_VERSION='shiji-shell-dev-0.5.5-1';
const APP_FILES=['./','index.html','styles.css','sketch.css','heytea.css','lunar-data.js','lunar.js','LICENSE.lunar-data.txt','core.js','backup.js','icons.js','paper.js','render.js','app.js','social-core.js','social-render.js','social.js','calendar-tools.js','calendar-ui.js','install-core.js','pwa.js','guide.js','swipe.js','compact-select.js','favicon.svg','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png','icons/apple-touch-icon.png'];
const SCOPE=new URL(self.registration.scope);
const CACHE_PREFIX='shiji-shell:'+SCOPE.pathname+':';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const urls=APP_FILES.map(file=>new URL(file,SCOPE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();await Promise.all(names.filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME).map(name=>caches.delete(name)));
  await self.clients.claim();
})()));
const calendarFiles=new Map();
self.addEventListener('message',event=>{
  if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
  if(event.data?.type!=='PREPARE_CALENDAR')return;
  const {content,token}=event.data;
  if(!event.source?.url?.startsWith(SCOPE.href)||typeof content!=='string'||!content.startsWith('BEGIN:VCALENDAR')||content.length>2000000||typeof token!=='string'||!(/^[a-z0-9-]{30,80}$/i.test(token)))return;
  for(const [key,value] of calendarFiles)if(value.expires<Date.now())calendarFiles.delete(key);
  if(calendarFiles.size>=20)calendarFiles.delete(calendarFiles.keys().next().value);
  calendarFiles.set(token,{content,expires:Date.now()+60000});event.ports?.[0]?.postMessage({ready:true});
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  if(url.pathname===new URL('calendar-event.ics',SCOPE).pathname){
    const token=url.searchParams.get('token'),file=calendarFiles.get(token);calendarFiles.delete(token);
    event.respondWith(Promise.resolve(file&&file.expires>=Date.now()?new Response(file.content,{headers:{'Content-Type':'text/calendar;charset=utf-8','Content-Disposition':'inline; filename="shiji-reminders.ics"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}):new Response('日历链接已过期，请返回拾记重新点“添加到日历”。',{status:410,headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}})));return;
  }
  const isHome=url.pathname===SCOPE.pathname||url.pathname===new URL('index.html',SCOPE).pathname;
  if(request.mode==='navigate'&&!isHome)return;
  if(request.mode!=='navigate'&&!urls.includes(url.origin+url.pathname))return;
  // Keep a whole app version together. A new worker waits for an explicit update.
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME),key=isHome?new URL('index.html',SCOPE).href:url.origin+url.pathname;
    const cached=await cache.match(key);if(cached)return cached;
    return fetch(request);
  })());
});
