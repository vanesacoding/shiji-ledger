(function () {
  'use strict';
  const e=window.UI.esc,B=window.BookApp,$=selector=>document.querySelector(selector);
  const base=new URL('./',document.baseURI);
  const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const shareURL=local?'https://vanesacoding.github.io/shiji-ledger/':base.href;
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const embedded=/MicroMessenger|QQ\/|Weibo|DingTalk/.test(navigator.userAgent);
  const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const smallScreen=window.matchMedia('(max-width: 700px)'),displayMode=window.matchMedia('(display-mode: standalone)');
  let device=apple?'ios':'android',registration=null,offlineReady=false,cacheFailed=false,updateAvailable=false,reloadRequested=false,snoozedUntil=0;
  let controlled=!!navigator.serviceWorker?.controller;
  try{snoozedUntil=Number(localStorage.getItem('shiji-install-snoozed-until'))||0;}catch{}
  const installer=window.Installation.create(syncInstallUI);
  const installed=()=>standalone()||installer.state().installed;
  const canInstall=()=>installer.state().canPrompt&&!embedded&&!installed();
  const status=()=>!('serviceWorker' in navigator)?'此浏览器暂不支持离线保存':local&&!new URLSearchParams(location.search).has('offline')?'本地预览；手机请打开下方正式网址':offlineReady?'离线资源已就绪，断网也可打开':cacheFailed?'离线资源暂未就绪，请联网后重试；仍可正常记账。':navigator.onLine?'正在准备离线资源':'首次使用请先联网打开一次';
  $('.sidebar-bottom').insertAdjacentHTML('afterbegin',`<button class="install-launcher" data-pwa="install" aria-label="安装拾记 App">${icon('download')}<span>安装 App</span></button>`);
  $('.book-menu .menu-popover').insertAdjacentHTML('beforeend',`<button data-pwa="guide">${icon('download')}安装到手机</button>`);
  $('#view-content').insertAdjacentHTML('beforebegin',`<section id="pwa-invite" class="pwa-invite" aria-label="安装拾记" hidden><img src="./icons/icon-192.png" alt="" width="38" height="38"><div class="install-promo-copy"><strong>把拾记放到手机桌面</strong><p id="install-promo-hint">下次直接打开，断网也能记。</p></div><button class="button primary" data-pwa="install" id="install-promo-button">安装 App</button><button class="icon-button" data-pwa="dismiss" aria-label="暂时收起安装提示">${icon('close')}</button></section>`);
  $('.footer').insertAdjacentHTML('beforebegin',`<div id="pwa-update" class="pwa-update" hidden role="status"><span>新版本已就绪</span><button class="text-button" data-pwa="update">更新</button><button class="icon-button" data-pwa="hide-update" aria-label="稍后更新">${icon('close')}</button></div>`);
  document.body.insertAdjacentHTML('beforeend',`<dialog id="install-dialog" class="install-dialog" aria-labelledby="install-title"><div class="dialog-header"><h2 id="install-title">安装拾记</h2><button class="icon-button" data-pwa="close" aria-label="关闭安装引导">${icon('close')}</button></div><div class="install-identity"><img src="./icons/icon-192.png" alt="拾记图标" width="52" height="52"><div><strong>拾记</strong><p>记账 · 人情 · 纪念日</p></div><span>添加到主屏幕</span></div><div id="install-content"></div><div class="install-link"><label for="install-url">用手机打开这个网址</label><div><input id="install-url" readonly value="${e(shareURL)}" aria-label="手机访问网址"><button class="text-button" data-pwa="copy">复制</button></div></div><div class="install-data-note"><p>数据保存在当前设备，不会自动同步。安装或换设备前先备份；主屏幕 App 若是空账本，可在设置中导入备份。</p><button class="text-button" data-action="export-json">${icon('download')}备份当前账本</button></div><p id="pwa-status" class="pwa-status" aria-live="polite"></p></dialog>`);
  const dialog=$('#install-dialog');
  function manualSteps(){
    return `<div class="underlined-tabs install-tabs" role="group" aria-label="手机类型"><button data-pwa-device="ios" class="${device==='ios'?'active':''}" aria-pressed="${device==='ios'}">iPhone / iPad</button><button data-pwa-device="android" class="${device==='android'?'active':''}" aria-pressed="${device==='android'}">安卓手机</button></div><ol class="install-steps">${device==='ios'?'<li><span>1</span><p>用 Safari 打开拾记，点浏览器的<strong>分享</strong>按钮。</p></li><li><span>2</span><p>选择<strong>添加到主屏幕</strong>；没有看到时，在更多操作中查找。</p></li><li><span>3</span><p>若显示<strong>作为网页 App 打开</strong>，保持开启，再点<strong>添加</strong>。</p></li>':'<li><span>1</span><p>在 Chrome、Edge 或系统浏览器中打开拾记。</p></li><li><span>2</span><p>点浏览器菜单，选择<strong>安装应用</strong>或<strong>添加到主屏幕</strong>。</p></li><li><span>3</span><p>确认添加，以后从桌面的拾记图标进入。</p></li>'}</ol>`;
  }
  function renderGuide(){
    const alternativesOpen=$('.install-alternatives')?.open;
    let content;
    if(installed())content=`<p class="install-success">${icon('check')}${standalone()?'当前已在主屏幕 App 中打开':'已添加，请从桌面的拾记图标打开'}</p>`;
    else if(canInstall())content=`<div class="native-install-offer"><p>从桌面直接打开，离线也能记账。</p><button class="button primary install-now" data-pwa="install">${icon('download')}一键安装拾记</button><small>点一下唤起系统安装窗口，再确认即可。</small></div><details class="install-alternatives"${alternativesOpen?' open':''}><summary>其他安装方式 ${icon('down')}</summary>${manualSteps()}</details>`;
    else content=`${embedded?'<p class="install-browser-note">请先点右上角菜单，在系统浏览器中打开，再添加到手机桌面。</p>':''}${manualSteps()}`;
    $('#install-content').innerHTML=content;$('#pwa-status').textContent=status();
  }
  function syncInstallUI(){
    const state=installer.state(),done=installed(),native=canInstall();
    document.body.dataset.appInstalled=String(done);
    const launcher=$('.install-launcher');launcher.hidden=done;launcher.disabled=state.pending;
    launcher.querySelector('span').textContent=smallScreen.matches?'安装':'安装 App';
    launcher.title=native?'点击后直接打开系统安装窗口':'查看添加到手机桌面的方式';
    $('#pwa-invite').hidden=done||!smallScreen.matches||snoozedUntil>Date.now();
    $('#install-promo-button').textContent=state.pending?'正在打开…':native?'一键安装':apple?'添加到桌面':'安装 App';
    $('#install-promo-button').disabled=state.pending;
    $('#install-promo-hint').textContent=embedded?'在系统浏览器打开后添加':native?'点一下，确认后安装到桌面':'下次直接打开，断网也能记。';
    if(dialog.open)renderGuide();
  }
  function openGuide(){
    if(dialog.open){renderGuide();return;}
    if(document.querySelector('dialog[open]')){B.toast('请先保存或关闭当前窗口');return;}
    renderGuide();dialog.showModal();
  }
  async function requestInstall(){
    if(document.querySelector('dialog[open]:not(#install-dialog)')){B.toast('请先保存或关闭当前窗口');return;}
    if(installer.state().pending)return;
    if(!canInstall()){openGuide();return;}
    const result=await installer.install();
    if(result.outcome==='accepted'){if(dialog.open)dialog.close();B.toast('已确认安装，请按系统提示完成');}
    else if(result.outcome==='dismissed')B.toast('这次先跳过，顶部安装入口会保留');
    else if(result.outcome==='error'){B.toast('暂时无法打开安装窗口，请按浏览器步骤添加');openGuide();}
  }
  function showUpdate(){updateAvailable=true;$('#pwa-update').hidden=false;}
  window.addEventListener('beforeinstallprompt',event=>installer.offer(event));
  window.addEventListener('appinstalled',()=>{installer.markInstalled();B.toast('已添加，请从桌面图标打开拾记');});
  document.addEventListener('click',async event=>{
    const deviceButton=event.target.closest('[data-pwa-device]');if(deviceButton){device=deviceButton.dataset.pwaDevice;renderGuide();return;}
    const action=event.target.closest('[data-pwa]')?.dataset.pwa;if(!action)return;
    if(action==='guide')openGuide();
    else if(action==='install')await requestInstall();
    else if(action==='close')dialog.close();
    else if(action==='dismiss'){snoozedUntil=Date.now()+7*86400000;try{localStorage.setItem('shiji-install-snoozed-until',String(snoozedUntil));}catch{}syncInstallUI();}
    else if(action==='copy'){try{await navigator.clipboard.writeText(shareURL);B.toast('网址已复制，用手机浏览器打开即可');}catch{$('#install-url').select();B.toast('请复制选中的网址');}}
    else if(action==='hide-update')$('#pwa-update').hidden=true;
    else if(action==='update'&&updateAvailable){if(document.querySelector('dialog[open]')){B.toast('请先保存或关闭当前窗口，再更新');return;}if(registration?.waiting){reloadRequested=true;registration.waiting.postMessage({type:'SKIP_WAITING'});}else location.reload();}
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  function updateStatus(){if(dialog.open)$('#pwa-status').textContent=status();}
  window.addEventListener('online',updateStatus);window.addEventListener('offline',updateStatus);
  smallScreen.addEventListener('change',syncInstallUI);displayMode.addEventListener('change',syncInstallUI);window.addEventListener('pageshow',syncInstallUI);
  syncInstallUI();
  if('serviceWorker' in navigator&&window.isSecureContext&&(!local||new URLSearchParams(location.search).has('offline'))){
    navigator.serviceWorker.addEventListener('controllerchange',()=>{offlineReady=true;updateStatus();if(reloadRequested)location.reload();else if(controlled)showUpdate();controlled=true;});
    navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.pathname,updateViaCache:'none'}).then(value=>{
      registration=value;if(value.waiting)showUpdate();
      value.addEventListener('updatefound',()=>{const worker=value.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)showUpdate();});});
      navigator.serviceWorker.ready.then(()=>{offlineReady=true;updateStatus();});
    }).catch(()=>{if(navigator.serviceWorker.controller)offlineReady=true;else cacheFailed=true;updateStatus();});
  }
})();
