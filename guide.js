(function(){
  'use strict';
  const B=window.BookApp,$=selector=>document.querySelector(selector);
  $('.page-title-wrap').insertAdjacentHTML('beforeend',`<button type="button" class="usage-guide-launcher" data-guide="open" aria-haspopup="dialog" aria-controls="usage-guide-dialog"><span aria-hidden="true">?</span>使用指引</button>`);
  $('.book-menu .menu-popover').insertAdjacentHTML('beforeend',`<button type="button" data-guide="open" aria-haspopup="dialog" aria-controls="usage-guide-dialog">${icon('book')}使用指引</button>`);
  const topics=[
    {id:'ledger',title:'记账与统计',hint:'记一笔，查看每月收支',steps:[
      '点「记一笔」，填金额、选分类后保存；日期和备注按需补充。',
      '首页直接展示图表，可切换趋势、分类占比和收支对比。切换月份看历史，点图表查明细。',
      '流水按录入时间倒序；明细点「返回记账」回首页。月度预算在右上角账本菜单。'
    ]},
    {id:'favors',title:'按项目记人情',hint:'我结婚、孩子满月，各记一本',steps:[
      '打开「人情 → 项目账本」，点「新建」，填项目名称。已有记录可编辑后归入项目。',
      '进入项目点「记人情」，选择联系人、收到或送出，再记礼金或礼物。项目会分别汇总收送。',
      '顶部「项目账本」可切换查询。人情独立统计；礼金如需计入日常收支，展开「备注与记账选项」勾选即可。'
    ]},
    {id:'reminders',title:'生日与纪念日',hint:'圈出重要日子，提前准备礼物',steps:[
      '打开「提醒」，点「添加日期」，填写名称，选择阳历或农历、每年重复和提前天数。',
      '点圈出的日期查看备忘、预算；点「记送礼」并保存，可同时完成人情记录和本次提醒。',
      '需要锁屏提醒时点「添加到日历」，在手机日历中确认。网页本身只在打开时显示站内提醒。'
    ]},
    {id:'storage',title:'安装与备份',hint:'放到手机桌面，保存好账本',steps:[
      '顶部有「安装」时可直接唤起系统确认；显示「添加桌面」或「安装说明」时，按步骤操作。图标角标取决于系统和浏览器。',
      '数据只保存在当前浏览器，不会自动跨设备同步。换设备或清理浏览器前，先从右上角账本菜单「备份账本」。',
      '恢复时打开「账本设置 → 导入备份」。导入会替换当前账本，确认前先备份现有数据。'
    ]}
  ];
  document.body.insertAdjacentHTML('beforeend',`<dialog id="usage-guide-dialog" class="usage-guide-dialog" aria-labelledby="usage-guide-title"><div class="dialog-header"><h2 id="usage-guide-title">使用指引</h2><button type="button" class="icon-button" data-guide="close" aria-label="关闭使用指引" autofocus>${icon('close')}</button></div><div class="usage-guide-body"><p class="usage-guide-intro">新账本从空白开始；需要示例，可在账本设置中体验。</p>${topics.map(topic=>`<details class="usage-topic" name="usage-topic" data-guide-topic="${topic.id}"><summary><span><strong>${topic.title}</strong><small>${topic.hint}</small></span>${icon('down')}</summary><ol>${topic.steps.map(step=>`<li>${step}</li>`).join('')}</ol></details>`).join('')}</div><div class="usage-guide-footer"><button type="button" class="button primary" data-guide="close">知道了</button></div></dialog>`);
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
