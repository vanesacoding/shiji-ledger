(function (root,factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Installation=api;
})(typeof globalThis!=='undefined'?globalThis:this,function () {
  'use strict';
  function create(onChange=()=>{}) {
    let event=null,pending=false,installed=false;
    const state=()=>({canPrompt:!!event&&!pending&&!installed,pending,installed});
    function offer(value){
      value.preventDefault();
      if(installed)return;
      event=value;onChange(state());
    }
    function markInstalled(){installed=true;event=null;onChange(state());}
    async function install(){
      if(installed)return {outcome:'installed'};
      if(pending)return {outcome:'busy'};
      if(!event)return {outcome:'unavailable'};
      const promptEvent=event;event=null;pending=true;onChange(state());
      try {
        // Invoke immediately within the user's click, before any await.
        const promptResult=await promptEvent.prompt();
        const choice=promptEvent.userChoice?await promptEvent.userChoice:promptResult;
        return {outcome:choice?.outcome==='accepted'?'accepted':'dismissed'};
      } catch {return {outcome:'error'};}
      finally {pending=false;onChange(state());}
    }
    return {state,offer,install,markInstalled};
  }
  return {create};
});
