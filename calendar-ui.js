(function(){
  'use strict';
  const B=window.BookApp,S=window.Social,L=window.Ledger,e=window.UI.esc,C=window.CalendarTools,$=selector=>document.querySelector(selector);
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let selected='',returnDay=false,pending=false;
  document.body.insertAdjacentHTML('beforeend',`<dialog id="calendar-dialog" class="calendar-dialog" aria-labelledby="calendar-title"><div class="dialog-header"><h2 id="calendar-title">添加到日历</h2><button class="icon-button" data-calendar-close aria-label="关闭日历添加">${icon('close')}</button></div><label class="field-label">选择事项<select id="calendar-event"></select></label><div id="calendar-preview" class="calendar-event-preview"></div><button class="button primary native-calendar-button" data-calendar-native>${icon('calendar')}打开系统日历</button><p class="calendar-handoff-note">iPhone 请用 Safari 打开，在日历预览中确认添加；安卓请选择日历应用。若手机浏览器显示下载，可使用下方备用方式。</p><p id="calendar-result" class="form-error" role="status"></p><details class="calendar-other"><summary>其他添加方式 ${icon('down')}</summary><button class="text-button calendar-preview-alternative" data-calendar-preview>${icon('calendar')}打开日历文件预览</button><div id="calendar-links"></div><button class="text-button" data-calendar-download>${icon('download')}下载日历文件（备用）</button></details><p class="calendar-privacy-note">仅在你选择后，将事项名称、日期和备忘交给日历。此处单向添加，不会自动同步后续修改；再次添加请留意重复。</p></dialog>`);
  const dialog=$('#calendar-dialog');
  const events=()=>S.remindersWithStatus(B.getState().reminders,L.localDate()).filter(item=>!item.done);
  const chosen=()=>selected==='all'?events():events().filter(item=>item.id===selected);
  function render(){
    const list=events();if(!list.some(item=>item.id===selected)&&selected!=='all')selected=list[0]?.id||'';
    $('#calendar-event').innerHTML=list.map(item=>`<option value="${e(item.id)}" ${selected===item.id?'selected':''}>${e(item.title)}</option>`).join('')+(list.length>1?`<option value="all" ${selected==='all'?'selected':''}>全部 ${list.length} 项待办</option>`:'');
    const items=chosen(),one=items.length===1?items[0]:null;
    $('#calendar-preview').innerHTML=one?`<strong>${e(one.title)}</strong><span>${one.date} · 上午 9 点${one.advanceDays?' · 提前 '+one.advanceDays+' 天提醒':''}</span>${one.calendar==='lunar'?'<small>农历年度事项：日历文件包含未来 10 年的实际日期，到期后需重新添加。</small>':''}`:`<strong>${items.length} 项待办</strong><span>一起交给系统日历，确认后添加。</span>`;
    $('#calendar-links').innerHTML=one?`<a class="button secondary" href="${e(C.google(one))}" target="_blank" rel="noopener noreferrer">Google 日历 ${icon('arrow')}</a><a class="button secondary" href="${e(C.outlook(one))}" target="_blank" rel="noopener noreferrer">Outlook 日历 ${icon('arrow')}</a><p class="social-form-hint">快捷链接已填好内容，请确认日期、重复与提前提醒后保存。</p>`:'<p class="social-form-hint">Google / Outlook 快捷添加请先选择单个事项。</p>';
    $('#calendar-result').textContent='';
  }
  function open(id){
    if(!events().length){B.toast('暂无待办提醒可添加');return;}
    if(document.querySelector('dialog[open] form')){B.toast('请先保存或关闭当前表单');return;}
    returnDay=!!$('#day-detail-dialog')?.open;
    document.querySelectorAll('dialog[open]').forEach(item=>item.close());selected=id||events()[0].id;render();dialog.showModal();
  }
  function prepare(controller,content,token){
    return new Promise((resolve,reject)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(new Error('日历暂未就绪，请重试'));},4000);
      channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();event.data?.ready?resolve():reject(new Error('日历暂未就绪，请重试'));};
      controller.postMessage({type:'PREPARE_CALENDAR',content,token},[channel.port2]);
    });
  }
  async function handoff(preview=false){
    if(pending)return;const items=chosen();if(!items.length){B.toast('请选择待办事项');return;}
    const content=S.calendar(items),file=new File([content],'shiji-reminders.ics',{type:'text/calendar'});
    let popup;pending=true;$('#calendar-result').textContent='';const button=$('[data-calendar-native]');button.disabled=true;button.innerHTML=icon('calendar')+'正在打开…';
    try{
      if(!preview&&!apple&&navigator.share&&navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file]});$('#calendar-result').textContent='已交给系统，请在日历中确认是否添加。';
      }else{
        popup=window.open('','_blank');if(!popup)throw new Error('浏览器未允许打开新窗口，请重试或使用备用方式');
        popup.opener=null;
        if(navigator.serviceWorker?.controller){
          const token=crypto.randomUUID();await prepare(navigator.serviceWorker.controller,content,token);
          popup.location.href=new URL('calendar-event.ics?token='+encodeURIComponent(token),document.baseURI).href;
        }else{
          const url=URL.createObjectURL(file);popup.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),60000);
        }
        $('#calendar-result').textContent='已打开日历文件，请在系统预览中确认添加。若显示下载，请使用备用方式。';
      }
    }catch(error){if(error.name!=='AbortError'){popup?.close();$('#calendar-result').textContent=error.name==='NotAllowedError'?'当前浏览器未允许打开系统日历，请用 Safari 或安卓系统浏览器打开，再重试；也可使用下方备用方式。':/[\u4e00-\u9fff]/.test(error.message||'')?error.message:'此浏览器暂不支持直接打开日历，请用系统浏览器或下方备用方式添加。';$('.calendar-other').open=true;}}
    finally{pending=false;button.disabled=false;button.innerHTML=icon('calendar')+'打开系统日历';}
  }
  document.addEventListener('click',event=>{
    const opener=event.target.closest('[data-action="add-calendar"]');if(opener){open(opener.dataset.id);return;}
    if(event.target.closest('[data-calendar-close]'))dialog.close();
    else if(event.target.closest('[data-calendar-native]'))handoff();
    else if(event.target.closest('[data-calendar-preview]'))handoff(true);
    else if(event.target.closest('[data-calendar-download]')){const items=chosen();if(items.length)B.download(S.calendar(items),'拾记-提醒.ics','text/calendar;charset=utf-8');}
  });
  $('#calendar-event').addEventListener('change',event=>{selected=event.target.value;render();});
  dialog.addEventListener('close',()=>{if(returnDay&&!document.querySelector('dialog[open]'))window.SocialApp.openDayDetails();returnDay=false;});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
})();
