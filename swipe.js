(function(){
  'use strict';
  const B=window.BookApp;
  let active=null;
  function close(row=active){
    if(row?.isConnected)row.scrollTo({left:0,behavior:'auto'});
    if(active===row)active=null;
  }
  document.addEventListener('scroll',event=>{
    const row=event.target;
    if(!row.hasAttribute?.('data-swipe-row')||row.scrollLeft<4)return;
    if(active&&active!==row)close(active);
    active=row;
  },true);
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-swipe-delete]');
    if(button){
      event.preventDefault();event.stopImmediatePropagation();close();
      if(button.disabled)return;
      try{
        if(button.dataset.swipeDelete==='entry')B.requestDeleteEntry(button.dataset.id);
        else window.SocialApp.requestDelete(button.dataset.swipeDelete,button.dataset.id);
      }catch(error){B.toast(error.message);}
      return;
    }
    const row=event.target.closest('[data-swipe-row]');
    if(row&&row.scrollLeft>4){event.preventDefault();event.stopImmediatePropagation();close(row);return;}
    if(active&&row!==active)close();
  },true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]'))close();});
  window.addEventListener('hashchange',()=>close());
})();
