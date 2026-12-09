(function(){
  'use strict';
  const B=window.BookApp,$=selector=>document.querySelector(selector);
  $('.page-title-wrap').insertAdjacentHTML('beforeend',`<button type="button" class="usage-guide-launcher" data-guide="open" aria-haspopup="dialog" aria-controls="usage-guide-dialog"><span aria-hidden="true">?</span>使用指引</button>`);
  $('.book-menu .menu-popover').insertAdjacentHTML('beforeend',`<button type="button" data-guide="open" aria-haspopup="dialog" aria-controls="usage-guide-dialog">${icon('book')}使用指引</button>`);
  const topics=[
    {id:'ledger',title:'记账与统计',hint:'记录收支，看月度变化',steps:[
      '点「记一笔」填金额和分类；日期、备注按需补充。',
      '图表直接展示，点日期或分类查明细。左滑记录可删除，预算在账本菜单。'
    ]},
    {id:'favors',title:'人情与联系人',hint:'先分大类，再按项目记',steps:[
      '「人情往来」选大类、新建主要项目，确定收入或送出；进入项目记人情。',
      '「联系人」点姓名查看双方收送。「同时计入日常账本」按实际金额同步记账。'
    ]},
    {id:'reminders',title:'生日与纪念日',hint:'圈日期，提前备礼',steps:[
      '点「添加日期」，选择阳历或农历、重复与提前天数；点圈日看详情。',
      '「记送礼」保存人情并完成提醒；可同时记账。系统通知需「添加到日历」并确认。'
    ]},
    {id:'storage',title:'安装与备份',hint:'保存到桌面，定期备份',steps:[
      '顶部点「安装」并确认；没有直接安装时，按浏览器步骤添加到桌面。',
      '菜单「备份 CSV」导出完整账本；「账本设置 → 恢复账本」读取 CSV 或旧 JSON。数据仅保存在当前设备。'
    ]}
  ];
  document.body.insertAdjacentHTML('beforeend',`<dialog id="usage-guide-dialog" class="usage-guide-dialog" aria-labelledby="usage-guide-title"><div class="dialog-header"><h2 id="usage-guide-title">使用指引</h2><button type="button" class="icon-button" data-guide="close" aria-label="关闭使用指引" autofocus>${icon('close')}</button></div><div class="usage-guide-body"><p class="usage-guide-intro">首次打开有少量示例；左滑记录显示删除，点删除后确认。</p>${topics.map(topic=>`<details class="usage-topic" name="usage-topic" data-guide-topic="${topic.id}"><summary><span><strong>${topic.title}</strong><small>${topic.hint}</small></span>${icon('down')}</summary><ol>${topic.steps.map(step=>`<li>${step}</li>`).join('')}</ol></details>`).join('')}</div><div class="usage-guide-footer"><button type="button" class="button primary" data-guide="close">知道了</button></div></dialog>`);
  const dialog=$('#usage-guide-dialog');
  function syncLauncher(){$('.usage-guide-launcher').hidden=!['overview','favors','reminders'].includes(B.getView());}
  function open(){
    if(dialog.open)return;
    if(document.querySelector('dialog[open]')){B.toast('请先保存或关闭当前窗口');return;}
    const topic={favors:'favors',reminders:'reminders',settings:'storage'}[B.getView()]||'ledger';
    dialog.querySelectorAll('.usage-topic').forEach(item=>item.open=item.dataset.guideTopic===topic);
    $('.usage-guide-body').scrollTop=0;dialog.showModal();
  }
  dialog.addEventListener('toggle',event=>{
    const target=event.target;if(!target.matches('.usage-topic')||!target.open)return;
    dialog.querySelectorAll('.usage-topic').forEach(item=>{if(item!==target)item.open=false;});
  },true);
  document.addEventListener('click',event=>{
    const action=event.target.closest('[data-guide]')?.dataset.guide;
    if(action==='open')open();else if(action==='close')dialog.close();
  });
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
  window.addEventListener('hashchange',syncLauncher);syncLauncher();
})();
