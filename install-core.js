(function (root,factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Installation=api;
})(typeof globalThis!=='undefined'?globalThis:this,function () {
  'use strict';
  function create(onChange=()=>{}) {
    let event=null,pending=false,installed=false,requested=false;
    const state=()=>({canPrompt:!!event&&!pending&&!installed,pending,installed,requested});
    function offer(value){
      value.preventDefault();
      if(installed)return;
      event=value;requested=false;onChange(state());
    }
    function markInstalled(){installed=true;event=null;requested=false;onChange(state());}
    async function install(){
      if(installed)return {outcome:'installed'};
      if(pending)return {outcome:'busy'};
      if(!event)return {outcome:'unavailable'};
      const promptEvent=event;event=null;pending=true;onChange(state());
      try {
        // Invoke immediately within the user's click, before any await.
        const promptResult=await promptEvent.prompt();
        const choice=promptEvent.userChoice?await promptEvent.userChoice:promptResult;
        const accepted=choice?.outcome==='accepted';
        requested=accepted&&!installed;
        return {outcome:accepted?'accepted':'dismissed'};
      } catch {return {outcome:'error'};}
      finally {pending=false;onChange(state());}
    }
    return {state,offer,install,markInstalled};
  }
  function presentation({canPrompt=false,pending=false,installed=false,requested=false,apple=false,embedded=false}={}) {
    if(installed)return {launcher:'已添加',button:'已添加',hint:'从桌面的拾记图标打开'};
    if(pending)return {launcher:'正在打开…',button:'正在打开…',hint:'请在系统窗口中确认安装'};
    if(canPrompt&&!embedded)return {launcher:'安装',button:'安装到桌面',hint:'点后唤起系统安装窗口，确认即可'};
    if(requested)return {launcher:'安装已确认',button:'查看说明',hint:'请等待系统完成，再从桌面的新图标打开'};
    if(embedded)return {launcher:'桌面指引',button:'查看步骤',hint:'先在系统浏览器中打开，再添加到桌面'};
    if(apple)return {launcher:'添加桌面',button:'查看步骤',hint:'Safari 分享 → 添加到主屏幕'};
    return {launcher:'安装说明',button:'查看方式',hint:'浏览器尚未提供直接安装，请查看添加方式'};
  }
  return {create,presentation};
});
