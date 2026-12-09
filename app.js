(function () {
  'use strict';
  const L=window.Ledger, U=window.UI, KEY='shiji-ledger-v1';
  const $=selector=>document.querySelector(selector);
  let state, lastRaw=null, corruptRaw=null, temporary=false;
  let month=L.localDate().slice(0,7), view='overview', page=1;
  let filters={search:'',type:'',category:'',account:''};
  let editingId=null, entryType='expense', entryCategory='food';
  let pendingConfirm=null, toastTimer, searchTimer;
  document.querySelectorAll('[data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon));
  try {
    lastRaw=localStorage.getItem(KEY);
    if (lastRaw===null) {
      state=L.makeDemo();
      try { const raw=JSON.stringify(state); localStorage.setItem(KEY,raw); lastRaw=raw; }
      catch { temporary=true; }
    } else {
      try { state=L.validateState(JSON.parse(lastRaw)); }
      catch { corruptRaw=lastRaw; state=L.makeEmpty(); }
    }
  } catch { temporary=true; state=L.makeDemo(); }

  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent=message;
    $('#toast').classList.add('visible');
    toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);
  }
  function syncExternal() {
    const raw=localStorage.getItem(KEY);
    if (raw===lastRaw) return false;
    lastRaw=raw;
    if (raw===null) { state=L.makeEmpty(); corruptRaw=null; }
    else {
      try { state=L.validateState(JSON.parse(raw)); corruptRaw=null; }
      catch { corruptRaw=raw; state=L.makeEmpty(); }
    }
    render();
    return true;
  }
  function persist(next, replace=false) {
    if (corruptRaw!==null&&!replace) throw new Error('请先在页面上恢复数据，或重建空白账本');
    const valid=L.validateState(next);
    if (!temporary) {
      if (!replace&&localStorage.getItem(KEY)!==lastRaw) {
        syncExternal();
        throw new Error('账本已在另一页面更新，请检查后重新操作');
      }
      const raw=JSON.stringify(valid);
      try { localStorage.setItem(KEY,raw); }
      catch { throw new Error('浏览器未能保存。请先下载备份，检查可用存储空间后重试'); }
      lastRaw=raw;
    }
    state=valid;
    corruptRaw=null;
  }
  const viewInfo={
    overview:['记账','记账'],
    transactions:['全部账单','全部账单'],
    favors:['人情','人情往来'],
    reminders:['提醒','备忘提醒'],
    budgets:['预算管理','预算管理','设置本月总预算与分类额度。','MONTHLY BUDGET'],
    settings:['账本设置','账本设置','名称、配色与数据备份。','PREFERENCES']
  };
  function render() {
    view=Object.hasOwn(viewInfo,location.hash.slice(1))?location.hash.slice(1):'overview';
    const info=viewInfo[view];
    document.body.dataset.theme=state.theme;
    document.body.dataset.view=view;
    document.title=`${info[0]} · 拾记`;
    $('#sidebar-book-name').textContent=state.bookName;
    $('#demo-label').hidden=!state.demo;
    $('#demo-notice').hidden=!state.demo||view==='settings';
    $('#page-title').innerHTML=window.Paper?window.Paper.heading(view,info[1]):U.esc(info[1]);
    let doodle=$('#page-doodle');
    if(!doodle){doodle=document.createElement('span');doodle.id='page-doodle';doodle.setAttribute('aria-hidden','true');$('.page-title-wrap').append(doodle);}
    doodle.innerHTML=window.Paper?.scene(view)||'';
    $('.month-control').hidden=['favors','reminders','settings'].includes(view);
    $('#back-to-ledger').hidden=!['transactions','budgets','settings'].includes(view);
    const mainAction=$('#main-action-button');
    mainAction.hidden=view==='settings';
    mainAction.dataset.action=view==='favors'?'new-favor':view==='reminders'?'new-reminder':'new-entry';
    mainAction.innerHTML=icon('plus')+(view==='favors'?'记人情':view==='reminders'?(window.SocialView?.reminderTab==='dates'?'添加日期':'新建提醒'):'记一笔');
    const dueCount=Social.remindersWithStatus(state.reminders,L.localDate()).filter(item=>item.due).length;
    $('#reminder-count').textContent=dueCount; $('#reminder-count').hidden=!dueCount;
    $('#month-text').textContent=`${month.slice(0,4)} 年 ${Number(month.slice(5))} 月`;
    $('#month-picker').value=month;
    $('[data-action="previous-month"]').disabled=month==='1900-01';
    $('[data-action="next-month"]').disabled=month==='9999-12';
    document.querySelectorAll('[data-view]').forEach(link=>{
      const active=link.dataset.view===view||(link.dataset.view==='overview'&&view==='transactions');
      link.classList.toggle('active',active);
      if (active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
    });
    if (view==='transactions') page=Math.min(page,Math.max(1,Math.ceil(U.filteredEntries(state,month,filters).length/(U.pageSize?.()||10))));
    $('#view-content').innerHTML=U[view](state,month,filters,page);
    $('#storage-status').innerHTML=`<i></i>${corruptRaw!==null?'数据待恢复':temporary?'临时模式 · 请导出备份':'已存于此浏览器'}`;
    $('#recovery-banner').hidden=corruptRaw===null;
    if (corruptRaw!==null) $('#recovery-banner').innerHTML='本地数据暂时无法读取，原始内容已保留。<button data-action="export-raw">下载原始数据</button><button data-action="import-json">导入备份</button><button data-action="rebuild-data">重建空白账本</button>';
  }
  function changeMonth(next) {
    if (!L.validMonth(next)) return;
    month=next; filters.date=''; page=1; render();
  }
  function resetBookView() {
    month=L.localDate().slice(0,7); page=1; filters={search:'',type:'',category:'',account:''};
    Object.assign(window.SocialView,{period:'all',direction:'',person:'',project:'',search:'',tab:'records',page:1,peoplePage:1,projectPage:1,favorFiltersOpen:false,reminderTab:'dates',reminderPage:1,reminderScope:'all',reminderMonth:month,reminderDay:''});
  }
  function drawCategories() {
    $('#category-picker').innerHTML=L.CATEGORIES.filter(item=>item.type===entryType).map(item=>`<button type="button" class="category-option ${entryCategory===item.id?'active':''}" data-category-id="${item.id}" aria-pressed="${entryCategory===item.id}">${icon(item.icon)}<span>${item.name}</span></button>`).join('');
    document.querySelectorAll('[data-entry-type]').forEach(button=>{
      button.classList.toggle('active',button.dataset.entryType===entryType);
      button.setAttribute('aria-pressed',String(button.dataset.entryType===entryType));
    });
  }
  function openEntry(id) {
    if (corruptRaw!==null) { toast('请先恢复数据，或重建空白账本'); return; }
    const entry=id?state.entries.find(item=>item.id===id):null;
    const linkedFavor=id?state.favors.find(item=>item.ledgerEntryId===id):null;
    if(linkedFavor&&window.SocialApp) { window.SocialApp.openFavor(linkedFavor.id); return; }
    if (id&&!entry) { toast('这笔账单已经不存在'); return; }
    editingId=entry?.id||null;
    entryType=entry?.type||'expense'; entryCategory=entry?.category||'food';
    $('#entry-form').reset();
    $('#entry-title').textContent=entry?'编辑账单':'记一笔';
    $('#entry-amount').value=entry?(entry.amount/100).toFixed(2):'';
    const day=Math.min(Number(L.localDate().slice(-2)),new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate());
    $('#entry-date').value=entry?.date||`${month}-${L.pad(day)}`;
    $('#entry-note').value=entry?.note||'';
    $('#entry-error').textContent='';
    $('#entry-extra-fields').open=!!entry;
    $('#delete-entry').hidden=!entry;
    drawCategories();
    $('#entry-dialog').showModal();
    $('#entry-amount').focus();
  }
  function saveEntry(another=false) {
    try {
      const amount=L.parseMoney($('#entry-amount').value);
      const date=$('#entry-date').value, account=(editingId?state.entries.find(item=>item.id===editingId)?.account:null)||L.ACCOUNTS[0], note=$('#entry-note').value.trim();
      if (!L.validDate(date)) throw new Error('请选择有效的日期');
      if (!L.ACCOUNTS.includes(account)) throw new Error('请选择一个账户');
      const original=editingId?state.entries.find(item=>item.id===editingId):null;
      if (editingId&&!original) throw new Error('这笔账单已被删除，请关闭窗口后重新记账');
      const entry={ id:editingId||(window.crypto?.randomUUID?window.crypto.randomUUID():`entry-${Date.now()}-${Math.random().toString(36).slice(2)}`), type:entryType, category:entryCategory, amount, date, account, note, createdAt:original?.createdAt||new Date().toISOString() };
      const next=L.clone(state);
      if (editingId) next.entries[next.entries.findIndex(item=>item.id===editingId)]=entry;
      else next.entries.push(entry);
      persist(next);
      month=date.slice(0,7); page=1; render();
      toast(temporary?'已记录，请导出备份保留数据':editingId?'账单已更新':'账单已保存');
      if (another) {
        editingId=null;
        $('#entry-title').textContent='记一笔';
        $('#entry-amount').value=''; $('#entry-note').value='';
        $('#entry-error').textContent=''; $('#delete-entry').hidden=true;
        $('#entry-amount').focus();
      } else $('#entry-dialog').close();
    } catch(error) { $('#entry-error').textContent=error.message; }
  }
  function openBudget() {
    if (corruptRaw!==null) { toast('请先恢复数据，或重建空白账本'); return; }
    const budget=U.getBudget(state,month);
    $('#budget-month-label').textContent=`${month.slice(0,4)} 年 ${Number(month.slice(5))} 月`;
    $('#budget-total').value=budget.total?(budget.total/100).toFixed(2):'';
    $('#budget-fields').innerHTML=L.CATEGORIES.filter(item=>item.type==='expense').map(item=>`<label class="field-label"><span>${icon(item.icon)}${item.name}</span><input name="${item.id}" type="text" inputmode="decimal" maxlength="11" value="${budget.categories[item.id]?(budget.categories[item.id]/100).toFixed(2):''}" placeholder="0.00" autocomplete="off"></label>`).join('');
    $('#budget-error').textContent='';
    $('#budget-dialog').dataset.month=month;
    $('#budget-dialog').showModal(); $('#budget-total').focus();
  }
  function saveBudget() {
    try {
      const data=new FormData($('#budget-form'));
      const total=L.parseMoney(data.get('total').trim()||'0',true), categories={};
      for (const item of L.CATEGORIES.filter(item=>item.type==='expense')) categories[item.id]=L.parseMoney(data.get(item.id).trim()||'0',true);
      if (Object.values(categories).reduce((sum,amount)=>sum+amount,0)>total) throw new Error('分类预算合计不能超过总预算，请调整后再保存');
      const next=L.clone(state); next.budgets[$('#budget-dialog').dataset.month]={total,categories};
      persist(next); $('#budget-dialog').close(); render(); toast('预算已更新');
    } catch(error) { $('#budget-error').textContent=error.message; }
  }
  function confirmAction(title,message,label,callback,destructive=true) {
    pendingConfirm=callback;
    $('#confirm-title').textContent=title;
    $('#confirm-message').textContent=message;
    $('#confirm-backup').hidden=true;
    $('#confirm-button').textContent=label;
    $('#confirm-button').className=destructive?'button destructive':'button primary';
    $('#confirm-dialog').showModal();
    $('[data-action="cancel-confirm"]').focus();
  }
  function download(content,name,type) {
    const url=URL.createObjectURL(new Blob([content],{type})), anchor=document.createElement('a');
    anchor.href=url; anchor.download=name; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportJson() {
    if (corruptRaw!==null) { download(corruptRaw,`拾记-原始数据-${L.localDate()}.json`,'application/json;charset=utf-8'); return; }
    download(JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2),`拾记-账本备份-${L.localDate()}.json`,'application/json;charset=utf-8');
    toast('备份已下载');
  }
  function exportCsv(filtered=true) {
    const entries=filtered&&view==='transactions'?U.filteredEntries(state,month,filters):U.sortEntries(L.monthEntries(state.entries,month));
    download(L.csv(entries),`拾记-${month}${filtered&&view==='transactions'?'-筛选明细':'-收支明细'}.csv`,'text/csv;charset=utf-8');
    toast(`已导出 ${entries.length} 笔账单`);
  }
  function exportBackup(){
    if(corruptRaw!==null){exportJson();return;}
    download(window.Backup.toCsv(state),`拾记-完整账本-${L.localDate()}.csv`,'text/csv;charset=utf-8');
    toast('完整账本 CSV 已导出');
  }
  function showChartEntries(options={}) {
    filters={search:'',date:options.date||'',type:options.type||'expense',category:options.category||'',account:''};
    page=1;
    location.hash='transactions';
  }
  function requestDeleteEntry(id) {
    if(corruptRaw!==null){toast('请先恢复数据，或重建空白账本');return;}
    const entry=state.entries.find(item=>item.id===id);
    if(!entry){toast('这笔账单已不存在');return;}
    const linked=state.favors.find(item=>item.ledgerEntryId===id);
    if(linked){window.SocialApp.requestDelete('favor',linked.id);return;}
    confirmAction('删除这一笔？',`${entry.date} · ${entry.note||U.category(entry.category).name}\n${entry.type==='expense'?'支出':'收入'} ¥${L.money(entry.amount)}。删除后无法撤销。`,'确认删除',()=>{
      persist(L.removeRecord(state,'entry',id));
      if($('#entry-dialog').open)$('#entry-dialog').close();
      render();toast('这笔账单已删除');
    });
  }
  const actions={
    'new-entry':()=>openEntry(), 'close-entry':()=>$('#entry-dialog').close(),
    'save-another':()=>saveEntry(true), 'edit-entry':button=>openEntry(button.dataset.id),
    'previous-month':()=>changeMonth(L.shiftMonth(month,-1)), 'next-month':()=>changeMonth(L.shiftMonth(month,1)),
    'previous-page':()=>{ page=Math.max(1,page-1); render(); }, 'next-page':()=>{ page++; render(); },
    'edit-budget':openBudget, 'close-budget':()=>$('#budget-dialog').close(),
    'chart-day':button=>showChartEntries({date:button.dataset.date}),
    'chart-category':button=>showChartEntries({category:button.dataset.category}),
    'chart-type':button=>showChartEntries({type:button.dataset.type}),
    'clear-chart-date':()=>{filters.date='';page=1;render();$('#search-input').focus({preventScroll:true});},
    'export-backup':exportBackup, 'export-json':exportJson, 'export-csv':()=>exportCsv(), 'export-month-csv':()=>exportCsv(false),
    'import-json':()=>$('#import-file').click(),
    'export-raw':()=>download(corruptRaw||'',`拾记-原始数据-${L.localDate()}.json`,'application/json;charset=utf-8'),
    'cancel-confirm':()=>{ pendingConfirm=null; $('#confirm-dialog').close(); },
    'delete-entry':()=>requestDeleteEntry(editingId),
    'clear-data':()=>{
      confirmAction('开始空白账本？','将清空当前全部账单、人情、联系人、提醒和预算，包括示例及你新增的记录。账本名称和配色保留。需要保留的内容请先下载备份，清空后无法撤销。','清空并开始',()=>{
        const next=L.makeEmpty(); next.bookName=state.bookName; next.theme=state.theme;
        persist(next); resetBookView(); render(); toast('空白账本已就绪，可以开始记录');
      });
      $('#confirm-backup').hidden=false;
    },
    'rebuild-data':()=>confirmAction('重建空白账本？','这会替换当前无法读取的数据。请先下载原始数据，以便保留恢复的机会。','重建账本',()=>{
      persist(L.makeEmpty(),true); render(); toast('空白账本已创建');
    }),
    'reset-demo':()=>{
      confirmAction('体验精简示例？','载入 3 笔流水、2 笔人情、1 位联系人、1 项提醒及示例预算。会替换当前全部账本内容，请先备份需要保留的数据。','载入示例',()=>{
        const next=L.makeDemo(); next.bookName=state.bookName; next.theme=state.theme;
        persist(next); resetBookView(); location.hash='overview'; render(); toast('精简示例已就绪');
      });
      $('#confirm-backup').hidden=false;
    }
  };
  document.addEventListener('click',event=>{
    document.querySelectorAll('details[open]').forEach(menu=>{
      if(!menu.matches('.book-menu,.inline-menu')) return;
      if(!menu.contains(event.target)||event.target.closest('.menu-popover a,.menu-popover button')) menu.open=false;
    });
    const actionButton=event.target.closest('[data-action]');
    if (actionButton&&!actionButton.disabled) {
      try { actions[actionButton.dataset.action]?.(actionButton); }
      catch(error) { toast(error.message); }
      return;
    }
    const typeButton=event.target.closest('[data-entry-type]');
    if (typeButton) {
      entryType=typeButton.dataset.entryType;
      entryCategory=L.CATEGORIES.find(item=>item.type===entryType).id;
      drawCategories(); return;
    }
    const categoryButton=event.target.closest('[data-category-id]');
    if (categoryButton) { entryCategory=categoryButton.dataset.categoryId; drawCategories(); $(`[data-category-id="${entryCategory}"]`).focus({preventScroll:true}); return; }
    const filterButton=event.target.closest('[data-filter-type]');
    if (filterButton) { filters.type=filterButton.dataset.filterType; page=1; render(); return; }
    const themeButton=event.target.closest('[data-theme-option]');
    if (themeButton) {
      try { const next=L.clone(state); next.theme=themeButton.dataset.themeOption; persist(next); render(); }
      catch(error) { toast(error.message); }
      return;
    }
    const row=event.target.closest('[data-entry-id]');
    if (row) openEntry(row.dataset.entryId);
  });
  $('#confirm-button').addEventListener('click',()=>{
    const callback=pendingConfirm; pendingConfirm=null; $('#confirm-dialog').close();
    try { callback?.(); } catch(error) { toast(error.message); }
  });
  $('#confirm-dialog').addEventListener('cancel',()=>pendingConfirm=null);
  document.addEventListener('submit',event=>{
    if (event.target.id==='entry-form') { event.preventDefault(); saveEntry(); }
    else if (event.target.id==='budget-form') { event.preventDefault(); saveBudget(); }
    else if (event.target.id==='book-name-form') {
      event.preventDefault();
      const value=new FormData(event.target).get('bookName').trim();
      if (!value||value.length>20) { toast('请输入 1–20 个字的账本名称'); return; }
      try { const next=L.clone(state); next.bookName=value; persist(next); render(); toast('账本名称已更新'); }
      catch(error) { toast(error.message); }
    }
  });
  function updateSearch(event) {
    if (event.target.id!=='search-input'||event.isComposing) return;
    filters.search=event.target.value; page=1;
    clearTimeout(searchTimer);
    searchTimer=setTimeout(()=>{
      if (view!=='transactions') return;
      const active=document.activeElement?.id==='search-input';
      const position=active?$('#search-input').selectionStart:null;
      render();
      if (active) { $('#search-input').focus({preventScroll:true}); if(position!==null) $('#search-input').setSelectionRange(position,position); }
    },180);
  }
  document.addEventListener('input',updateSearch);
  document.addEventListener('compositionend',updateSearch);
  document.addEventListener('change',event=>{
    if (event.target.id==='month-picker') changeMonth(event.target.value);
    else if (event.target.id==='category-filter') { filters.category=event.target.value; page=1; render(); }
  });
  $('#import-file').addEventListener('change',async event=>{
    const file=event.target.files[0]; event.target.value='';
    if (!file) return;
    try {
      if (file.size>20*1024*1024) throw new Error('文件超过 20 MB，请选择较小的拾记备份');
      let backup;
      try {const text=(await file.text()).replace(/^\uFEFF/,'');backup=text.trimStart().startsWith('{')?L.validateState(JSON.parse(text)):window.Backup.fromCsv(text);}
      catch(error) { throw new Error(error instanceof SyntaxError?'请选择拾记导出的 CSV 或 JSON 备份':error.message); }
      confirmAction('用备份恢复账本？',`包含 ${backup.entries.length} 笔账单、${backup.favors.length} 笔人情、${backup.people.length} 位联系人、${backup.reminders.length} 项提醒。导入会替换当前所有数据，建议先下载备份。`,'确认恢复',()=>{
        persist(backup,true); page=1; filters={search:'',type:'',category:'',account:''};
        const latest=U.sortEntries(state.entries)[0]; month=latest?.date.slice(0,7)||L.localDate().slice(0,7);
        render(); toast(`已恢复 ${state.entries.length} 笔记录`);
      });
    } catch(error) { toast(error.message); }
  });
  window.addEventListener('hashchange',()=>{ clearTimeout(searchTimer); page=1; render(); window.scrollTo({top:0,behavior:'instant'}); });
  window.addEventListener('storage',event=>{
    if ((event.key===KEY||event.key===null)&&!temporary) {
      if (document.querySelector('dialog[open]')) { toast('账本已在另一页面更新，保存前会检查最新数据'); return; }
      try { if(syncExternal()) toast('已同步另一页面的最新账本'); } catch { toast('暂时无法读取本地账本'); }
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.target.matches('.quick-point')&&(event.key==='Enter'||event.key===' ')) { event.preventDefault();showChartEntries({date:event.target.dataset.date});return; }
    if (event.key.toLowerCase()==='n'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.repeat&&!event.target.closest('input,select,textarea,[contenteditable="true"]')&&!document.querySelector('dialog[open]')) { event.preventDefault(); if(view==='favors') window.SocialApp?.openFavor(); else if(view==='reminders') window.SocialApp?.openReminder(); else openEntry(); }
  });
  document.querySelectorAll('dialog').forEach(dialog=>{
    dialog.addEventListener('click',event=>{
      if (event.target!==dialog) return;
      const rect=dialog.getBoundingClientRect();
      if (event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) { dialog.close(); if(dialog.id==='confirm-dialog') pendingConfirm=null; }
    });
  });
  window.BookApp={getState:()=>state,getMonth:()=>month,getView:()=>view,isWritable:()=>corruptRaw===null,persist,render,toast,confirmAction,download,openEntry,requestDeleteEntry};
  render();
  if(temporary) toast('当前浏览器无法持久保存，请下载备份保留记录');
})();
