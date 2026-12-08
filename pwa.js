(function () {
  'use strict';
  const e=window.UI.esc,B=window.BookApp;
  const base=new URL('./',document.baseURI);
  const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const shareURL=local?'https://vanesacoding.github.io/shiji-ledger/':base.href;
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const embedded=/MicroMessenger|QQ\/|Weibo|DingTalk/.test(navigator.userAgent);
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  let device=apple?'ios':'android',installEvent=null,registration=null,offlineReady=false,updateAvailable=false,reloadRequested=false;
  let controlled=!!navigator.serviceWorker?.controller;
  const status=()=>!('serviceWorker' in navigator)?'此浏览器暂不支持离线保存':local&&!new URLSearchParams(location.search).has('offline')?'本地预览；手机请打开下方正式网址':offlineReady?'离线资源已就绪，断网也可打开':navigator.onLine?'正在准备离线资源':'首次使用请先联网打开一次';
  document.querySelector('.book-menu .menu-popover').insertAdjacentHTML('beforeend','<button data-pwa="guide">'+icon('download')+'安装到手机</button>');
  document.querySelector('.footer').insertAdjacentHTML('beforebegin',`<div id="pwa-invite" class="pwa-invite" hidden><span>${icon('book')}放到手机桌面，下次直接打开</span><button class="text-button" data-pwa="guide">查看步骤</button><button class="icon-button" data-pwa="dismiss" aria-label="不再提示安装">${icon('close')}</button></div><div id="pwa-update" class="pwa-update" hidden role="status"><span>新版本已就绪</span><button class="text-button" data-pwa="update">更新</button><button class="icon-button" data-pwa="hide-update" aria-label="稍后更新">${icon('close')}</button></div>`);
  document.body.insertAdjacentHTML('beforeend',`<dialog id="install-dialog" class="install-dialog" aria-labelledby="install-title"><div class="dialog-header"><h2 id="install-title">安装到手机</h2><button class="icon-button" data-pwa="close" aria-label="关闭安装引导">${icon('close')}</button></div><div class="install-identity"><img src="./icons/icon-192.png" alt="拾记图标" width="52" height="52"><div><strong>拾记</strong><p>记账 · 人情 · 纪念日</p></div><span>添加到主屏幕</span></div><div id="install-content"></div><div class="install-link"><label for="install-url">用手机打开这个网址</label><div><input id="install-url" readonly value="${e(shareURL)}" aria-label="手机访问网址"><button class="text-button" data-pwa="copy">复制</button></div></div><div class="install-data-note"><p>数据保存在当前设备，不会自动同步。安装或换设备前先备份；主屏幕 App 若是空账本，可在设置中导入备份。</p><button class="text-button" data-action="export-json">${icon('download')}备份当前账本</button></div><p id="pwa-status" class="pwa-status" aria-live="polite"></p></dialog>`);
  const dialog=document.getElementById('install-dialog');
  function renderGuide() {
    const installed=standalone();
    document.getElementById('install-content').innerHTML=installed?'<p class="install-success">'+icon('check')+'当前已在主屏幕 App 中打开</p>':`${embedded?'<p class="install-browser-note">请先点右上角菜单，在系统浏览器中打开，再按下面的步骤添加。</p>':''}<div class="underlined-tabs install-tabs" role="group" aria-label="手机类型"><button data-pwa-device="ios" class="${device==='ios'?'active':''}" aria-pressed="${device==='ios'}">iPhone / iPad</button><button data-pwa-device="android" class="${device==='android'?'active':''}" aria-pressed="${device==='android'}">安卓手机</button></div><ol class="install-steps">${device==='ios'?'<li><span>1</span><p>用 Safari 打开拾记，点浏览器的<strong>分享</strong>按钮。</p></li><li><span>2</span><p>找到<strong>添加到主屏幕</strong>；没有看到时，可在更多操作中查找。</p></li><li><span>3</span><p>若显示<strong>作为网页 App 打开</strong>，保持开启，再点<strong>添加</strong>。</p></li>':'<li><span>1</span><p>用 Chrome、Edge 或系统浏览器打开拾记。</p></li><li><span>2</span><p>点浏览器菜单，选择<strong>安装应用</strong>或<strong>添加到主屏幕</strong>。</p></li><li><span>3</span><p>确认添加，以后从手机桌面的拾记图标进入。</p></li>'}</ol>${installEvent&&!embedded?'<button class="button primary install-now" data-pwa="install">'+icon('download')+'安装到当前设备</button>':''}`;
    document.getElementById('pwa-status').textContent=status();
  }
  function showInvite() {
    let dismissed=false;try{dismissed=localStorage.getItem('shiji-install-dismissed')==='1';}catch{}
    document.getElementById('pwa-invite').hidden=standalone()||dismissed||!window.matchMedia('(max-width: 640px)').matches;
  }
  function showUpdate() {updateAvailable=true;document.getElementById('pwa-update').hidden=false;}
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;if(dialog.open)renderGuide();});
  window.addEventListener('appinstalled',()=>{installEvent=null;document.getElementById('pwa-invite').hidden=true;if(dialog.open){renderGuide();B.toast('已添加，请从桌面图标打开拾记');}});
  document.addEventListener('click',async event=>{
    const deviceButton=event.target.closest('[data-pwa-device]');if(deviceButton){device=deviceButton.dataset.pwaDevice;renderGuide();return;}
    const action=event.target.closest('[data-pwa]')?.dataset.pwa;if(!action)return;
    if(action==='guide'){if(document.querySelector('dialog[open]')){B.toast('请先保存或关闭当前窗口');return;}renderGuide();dialog.showModal();}
    else if(action==='close')dialog.close();
    else if(action==='dismiss'){document.getElementById('pwa-invite').hidden=true;try{localStorage.setItem('shiji-install-dismissed','1');}catch{}}
    else if(action==='copy'){try{await navigator.clipboard.writeText(shareURL);B.toast('网址已复制，用手机浏览器打开即可');}catch{document.getElementById('install-url').select();B.toast('请复制选中的网址');}}
    else if(action==='install'&&installEvent){const prompt=installEvent;installEvent=null;try{await prompt.prompt();const choice=await prompt.userChoice;B.toast(choice.outcome==='accepted'?'已确认安装，请按系统提示完成':'可随时从账本菜单重新安装');}catch{B.toast('请使用浏览器菜单添加到主屏幕');}renderGuide();}
    else if(action==='hide-update')document.getElementById('pwa-update').hidden=true;
    else if(action==='update'&&updateAvailable){if(document.querySelector('dialog[open]')){B.toast('请先保存或关闭当前窗口，再更新');return;}if(registration?.waiting){reloadRequested=true;registration.waiting.postMessage({type:'SKIP_WAITING'});}else location.reload();}
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  function updateStatus(){if(dialog.open)document.getElementById('pwa-status').textContent=status();}
  window.addEventListener('online',updateStatus);window.addEventListener('offline',updateStatus);
  window.matchMedia('(display-mode: standalone)').addEventListener('change',()=>{showInvite();if(dialog.open)renderGuide();});
  showInvite();
  if('serviceWorker' in navigator&&window.isSecureContext&&(!local||new URLSearchParams(location.search).has('offline'))) {
    navigator.serviceWorker.addEventListener('controllerchange',()=>{offlineReady=true;updateStatus();if(reloadRequested)location.reload();else if(controlled)showUpdate();controlled=true;});
    navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.pathname,updateViaCache:'none'}).then(value=>{
      registration=value;if(value.waiting)showUpdate();
      value.addEventListener('updatefound',()=>{const worker=value.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showUpdate();});});
      navigator.serviceWorker.ready.then(()=>{offlineReady=true;updateStatus();});
    }).catch(()=>{if(navigator.serviceWorker.controller){offlineReady=true;updateStatus();}else document.getElementById('pwa-status').textContent='离线资源暂未准备好，请联网后重试；仍可正常记账。';});
  }
})();
