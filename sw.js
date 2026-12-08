'use strict';
const CACHE_VERSION='shiji-shell-dev-0.4.0-2';
const APP_FILES=['./','index.html','styles.css','sketch.css','heytea.css','core.js','icons.js','paper.js','render.js','app.js','social-core.js','social-render.js','social.js','install-core.js','pwa.js','favicon.svg','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable.png','icons/apple-touch-icon.png'];
const SCOPE=new URL(self.registration.scope);
const CACHE_PREFIX='shiji-shell:'+SCOPE.pathname+':';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const urls=APP_FILES.map(file=>new URL(file,SCOPE).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();await Promise.all(names.filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME).map(name=>caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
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
