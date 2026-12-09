(function () {
  'use strict';
  const U=window.UI,L=window.Ledger,S=window.Social,e=U.esc;
  const V=window.SocialView={period:'all',direction:'',person:'',project:'',search:'',tab:'projects',projectCategory:'',contactSearch:'',page:1,peoplePage:1,projectPage:1,favorFiltersOpen:false,reminderTab:'dates',reminderPage:1,reminderScope:'all',reminderMonth:L.localDate().slice(0,7),reminderDay:'',calendarOpen:false,statView:'trend'};
  const smallScreen=()=>!!window.matchMedia?.('(max-width: 700px)').matches;
  const pageSize=()=>smallScreen()?6:10;
  const personName=(state,id)=>state.people.find(person=>person.id===id)?.name||'未关联联系人';
  const projectName=(state,id)=>state.favorProjects.find(project=>project.id===id)?.name||'未分项目';
  const lunarText=date=>window.Lunar?.fromSolar(date)?.text||'';
  const lunarShort=date=>window.Lunar?.fromSolar(date)?.short||'';
  const reminderDateText=item=>`${item.date}${item.calendar==='lunar'?' · 农历 '+window.Lunar.describe(item.lunar):''}${item.repeat==='yearly'?' · 每年':''}`;
  const amount=value=>value===null?'<span class="muted">未估价</span>':`¥ ${L.money(value)}`;
  function sketch(kind) {
    const drawings={
      book:'<path fill="#eee6bd" stroke="none" d="M35 25q38-12 70 0l-5 62q-30 10-67-1Z"/><path d="m30 22 67-4 4 68-67 3Zm10 9 47-3M43 43l37-1M44 54l23-1M44 66l32-1M25 30l-4 63 68-1M106 23l9 3-11 47-7 7-2-10Zm-9 47 7 3M113 10l3-7M127 20l7-3M119 36l8 2"/>',
      gift:'<path fill="#e5e9dc" stroke="none" d="m24 30 76-2 3 52-78 2Z"/><path d="m23 32 78-3 2 53-79 1Zm1 1 40 29 36-32M24 82l28-27m49 25L75 54M116 39l21 1 2 43-32-1 1-42Zm-10 13 34 1m-19-12 1 41M123 40c-26-5-16-23-7-16 4 4 6 11 7 16Zm0 0c19-4 20-22 12-18-6 2-10 11-12 18Z"/>',
      calendar:'<path fill="#eee6bd" stroke="none" d="m37 25 65 3-4 60-65-4Z"/><path d="m34 25 68 3-3 61-68-4Zm-1 18 68 3M49 19l-1 15m37-13-1 15M47 58l10-2-5 16m16-16 8 1-2 17M24 37l-4 54 66 7M115 51c-8 0-11 6-11 14l-4 6 27 2-4-6c1-8-1-14-8-15Zm-1 25 5 0M114 42l1-4m15 10 5-2"/>'
    };
    return `<svg viewBox="0 0 160 110" class="sketch-drawing" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[kind]||drawings.book}</svg>`;
  }
  function filteredFavors(state) {
    const today=L.localDate(),query=V.search.trim().toLocaleLowerCase();
    return state.favors.filter(favor=>(V.period==='all'||(V.period==='year'?favor.date.slice(0,4)===today.slice(0,4):favor.date.slice(0,7)===today.slice(0,7)))&&(!V.project||(V.project==='__none'?!favor.projectId:favor.projectId===V.project))&&(!V.direction||favor.direction===V.direction)&&(!V.person||favor.personId===V.person)&&(!query||[personName(state,favor.personId),projectName(state,favor.projectId),favor.description,favor.occasion,favor.note].join(' ').toLocaleLowerCase().includes(query))).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  }
  function favorProjects(state){
    const projects=state.favorProjects.filter(item=>!V.projectCategory||item.category===V.projectCategory);
    const size=smallScreen()?6:12,pages=Math.max(1,Math.ceil(projects.length/size));V.projectPage=Math.min(V.projectPage,pages);
    const categories=`<div class="project-category-tabs" role="group" aria-label="人情大类">${[{id:'',name:'全部'},...S.PROJECT_CATEGORIES].map(item=>`<button class="${V.projectCategory===item.id?'active':''}" data-project-category="${item.id}" aria-pressed="${V.projectCategory===item.id}">${item.name}</button>`).join('')}</div>`;
    return categories+(projects.length?`<div class="project-grid">${projects.slice((V.projectPage-1)*size,V.projectPage*size).map(project=>{
      const records=state.favors.filter(item=>item.projectId===project.id),totals=S.favorTotals(records),category=S.PROJECT_CATEGORIES.find(item=>item.id===project.category);
      return U.swipeRow('project',project.id,'项目：'+project.name,`<button class="project-card" data-action="view-project" data-id="${e(project.id)}"><span class="project-card-label">${category?.name||'其他人情'} · ${project.direction==='received'?'收入':'送出'}</span><span class="project-card-title">${e(project.name)}${icon('arrow')}</span><span class="project-card-total">¥ ${L.money(totals[project.direction]||0)}<small>${records.length} 笔${totals.unvalued?' · '+totals.unvalued+' 件未估价':''}</small></span></button>`);
    }).join('')}</div>${pages>1?`<div class="project-pagination"><button class="text-button" data-action="project-prev" ${V.projectPage===1?'disabled':''}>上一页</button><span>${V.projectPage} / ${pages}</span><button class="text-button" data-action="project-next" ${V.projectPage===pages?'disabled':''}>下一页</button></div>`:''}`:socialEmpty('还没有主要项目','先选人情大类，再新建主要项目。','new-project','新建主要项目'));
  }
  function favorTable(state,favors) {
    return `<div class="favor-list">${favors.map(favor=>U.swipeRow('favor',favor.id,'人情：'+personName(state,favor.personId)+' · '+(favor.description||favor.occasion),`<article class="favor-row" data-favor-id="${e(favor.id)}"><div class="favor-copy"><div><button class="person-link" data-action="view-person" data-id="${e(favor.personId)}">${e(personName(state,favor.personId))}</button><span>${e(favor.description||favor.occasion)}</span></div><small>${favor.date}${favor.projectId?' · '+e(projectName(state,favor.projectId)):''} · ${favor.occasion} · ${favor.form==='cash'?'礼金':'礼物'}${favor.ledgerEntryId?' · 已计入收支':''}</small></div><div class="favor-value"><strong>${amount(favor.amount)}</strong><small class="${favor.direction}">${favor.direction==='received'?'收到':'送出'}</small></div><button class="icon-button favor-edit" data-action="edit-favor" data-id="${e(favor.id)}" aria-label="编辑${e(personName(state,favor.personId))}的${favor.occasion}记录">${icon('edit')}</button></article>`)).join('')}</div>`;
  }
  function contacts(state) {
    const query=V.contactSearch.trim().toLocaleLowerCase(),people=state.people.filter(person=>[person.name,person.relationship,person.note].join(' ').toLocaleLowerCase().includes(query));
    const size=smallScreen()?6:12,pages=Math.max(1,Math.ceil(people.length/size));V.peoplePage=Math.min(V.peoplePage,pages);
    return `<label class="search-field contact-search">${icon('search')}<input id="contact-search" type="search" placeholder="找联系人" aria-label="搜索联系人" value="${e(V.contactSearch)}"></label>${!people.length?'<p class="scope-note">没有找到联系人</p>':''}<div class="contacts-grid">${people.slice((V.peoplePage-1)*size,V.peoplePage*size).map(person=>{
      const favors=state.favors.filter(item=>item.personId===person.id),totals=S.favorTotals(favors);
      return U.swipeRow('person',person.id,'联系人：'+person.name,`<article class="panel contact-card"><div class="contact-card-top"><button class="contact-identity" data-action="view-person" data-id="${e(person.id)}"><span class="person-avatar">${e(person.name.slice(0,1))}</span><span><strong>${e(person.name)}</strong><small>${e(person.relationship||'其他')}</small></span></button><button class="icon-button" data-action="edit-person" data-id="${e(person.id)}" aria-label="编辑${e(person.name)}资料">${icon('edit')}</button></div><div class="contact-totals"><span>我收到<strong>¥ ${L.money(totals.received)}</strong></span><span>我送出<strong>¥ ${L.money(totals.given)}</strong></span></div><div class="contact-card-foot"><span>${favors.length} 笔人情${totals.unvalued?` · ${totals.unvalued} 件未估价`:''}</span><button class="text-button" data-action="view-person" data-id="${e(person.id)}">查看往来${icon('arrow')}</button></div></article>`);
    }).join('')}</div>${pages>1?`<div class="project-pagination"><button class="text-button" data-action="people-prev" ${V.peoplePage===1?'disabled':''}>上一页</button><span>${V.peoplePage} / ${pages}</span><button class="text-button" data-action="people-next" ${V.peoplePage===pages?'disabled':''}>下一页</button></div>`:''}`;
  }
  function favors(state) {
    if(V.person&&!state.people.some(person=>person.id===V.person))V.person='';
    if(V.project&&V.project!=='__none'&&!state.favorProjects.some(project=>project.id===V.project))V.project='';
    const project=state.favorProjects.find(item=>item.id===V.project);
    const size=pageSize(),records=filteredFavors(state),totals=S.favorTotals(records),pages=Math.max(1,Math.ceil(records.length/size));V.page=Math.min(V.page,pages);
    const filterCount=Number(!!V.person)+Number(V.period!=='all')+Number(!!V.search);
    const toolbar=`<div class="section-toolbar social-tabs"><div class="underlined-tabs" role="group" aria-label="人情页面">${[['projects','人情往来'],['records','人情明细'],['people','联系人']].map(([id,name])=>`<button class="${V.tab===id?'active':''}" data-social-tab="${id}" aria-pressed="${V.tab===id}">${name}</button>`).join('')}</div>${V.tab==='people'?`<button class="text-button" data-action="new-person">${icon('plus')}添加</button>`:V.tab==='projects'?`<button class="text-button" data-action="new-project">${icon('plus')}新建</button>`:''}</div>`;
    if(V.tab==='people')return toolbar+(state.people.length?contacts(state):socialEmpty('暂无联系人','按人查看双方收送与人情明细。','new-person','添加联系人'));
    if(V.tab==='projects')return toolbar+favorProjects(state);
    const balance=project?`<section class="social-balance project-balance"><div><span>${project.direction==='received'?'收入':'送出'} <small>${records.length} 笔</small></span><strong>¥ ${L.money(totals[project.direction])}</strong></div></section>`:`<section class="social-balance" aria-label="人情收送合计"><div><span>收到 <small>${totals.receivedCount} 笔</small></span><strong>¥ ${L.money(totals.received)}</strong></div><div><span>送出 <small>${totals.givenCount} 笔</small></span><strong>¥ ${L.money(totals.given)}</strong></div></section>`;
    return `${toolbar}<div class="project-query">${project?`<button class="text-button" data-action="back-to-projects">${icon('left')}返回人情往来</button>`:''}<select id="favor-project-filter" aria-label="按主要项目查询"><option value="">全部主要项目</option><option value="__none" ${V.project==='__none'?'selected':''}>未分项目</option>${S.PROJECT_CATEGORIES.map(category=>`<optgroup label="${category.name}">${state.favorProjects.filter(item=>item.category===category.id).map(item=>`<option value="${e(item.id)}" ${V.project===item.id?'selected':''}>${e(item.name)} · ${item.direction==='received'?'收入':'送出'}</option>`).join('')}</optgroup>`).join('')}</select>${project?`<button class="text-button" data-action="edit-project" data-id="${e(project.id)}">编辑</button>`:''}</div>${balance}
      <div class="balance-caption"><span>${e(project?project.name:V.project==='__none'?'未分项目':'全部人情')}${V.person?' · '+e(personName(state,V.person)):''}</span>${totals.unvalued?`<span>${totals.unvalued} 件未估价</span>`:''}</div><section class="favor-records"><div class="favor-filters"><div class="favor-filter-row">${project?`<span class="project-direction-tag">只记${project.direction==='received'?'收入':'送出'}</span>`:`<div class="filter-types" role="group" aria-label="筛选人情方向">${[['','全部'],['received','收到'],['given','送出']].map(([value,name])=>`<button class="${V.direction===value?'active':''}" data-favor-direction="${value}" aria-pressed="${V.direction===value}">${name}</button>`).join('')}</div>`}<button class="text-button favor-filter-toggle" data-action="toggle-favor-filters" aria-expanded="${V.favorFiltersOpen}" aria-controls="favor-advanced-filters">${icon('search')}筛选${filterCount?`<span class="filter-count">${filterCount}</span>`:''}</button></div><div id="favor-advanced-filters" class="favor-advanced-filters ${V.favorFiltersOpen?'open':''}"><label class="search-field">${icon('search')}<input id="favor-search" type="search" placeholder="姓名、事项或礼物" aria-label="搜索人情记录" value="${e(V.search)}"></label><select id="favor-person-filter" aria-label="按联系人筛选"><option value="">所有联系人</option>${state.people.map(person=>`<option value="${e(person.id)}" ${V.person===person.id?'selected':''}>${e(person.name)}</option>`).join('')}</select><select id="favor-period" aria-label="人情统计时间">${[['all','全部时间'],['year','今年'],['month','本月']].map(([value,name])=>`<option value="${value}" ${V.period===value?'selected':''}>${name}</option>`).join('')}</select><button class="text-button" data-action="export-favors">${icon('download')}导出</button></div>${filterCount?`<div class="favor-filter-summary"><span>已筛选</span><button class="text-button" data-action="reset-favor-filters">${icon('close')}清除</button></div>`:''}</div>${records.length?favorTable(state,records.slice((V.page-1)*size,V.page*size)):socialEmpty('暂无人情明细','','new-favor','记人情')}<div class="transactions-summary"><span>${records.length} 笔人情</span>${pages>1?`<div class="pagination"><button class="icon-button" data-action="favor-previous" ${V.page===1?'disabled':''} aria-label="人情上一页">${icon('left')}</button><span>${V.page} / ${pages}</span><button class="icon-button" data-action="favor-next" ${V.page===pages?'disabled':''} aria-label="人情下一页">${icon('right')}</button></div>`:''}</div></section>`;
  }
  function socialEmpty(title,description,action,label) { return `<div class="empty-state">${icon('book')}<h3>${title}</h3><p>${description}</p><button class="button primary" data-action="${action}">${icon('plus')}${label}</button></div>`; }
  function statusText(item) { return item.done?'已完成':item.overdue?`逾期 ${-item.days} 天`:item.days===0?'今天':item.days===1?'明天':`${item.days} 天后`; }
  function reminderRows(state,items,compact=false) {
    return `<div class="reminder-list ${compact?'compact':''}">${items.map(item=>U.swipeRow('reminder',item.id,'提醒：'+item.title,`<article class="reminder-row ${item.done?'done':''}"><button class="task-check ${item.done?'checked':''}" data-action="${item.done?'undo-reminder':'complete-reminder'}" data-id="${e(item.id)}" data-occurrence="${item.date}" aria-label="${item.done?'撤销完成':'完成'}${e(item.title)}">${item.done?icon('check'):''}</button><div class="reminder-body"><div class="reminder-title"><button data-action="edit-reminder" data-id="${e(item.id)}">${e(item.title)}</button><span class="reminder-status ${item.overdue?'overdue':item.due?'due':''}">${statusText(item)}</span></div><p>${item.personId?e(personName(state,item.personId))+' · ':''}${reminderDateText(item)}${item.budget!==null?` · 预算 ¥${L.money(item.budget,0)}`:''}</p>${item.note&&!compact?`<small>${e(item.note)}</small>`:''}</div>${!item.done?`<button class="text-button reminder-gift" data-action="reminder-gift" data-id="${e(item.id)}" data-occurrence="${item.date}">${icon('gift')}记送礼</button>`:''}</article>`)).join('')}</div>`;
  }
  function reminderCalendar(items) {
    const today=L.localDate(),month=V.reminderMonth,cells=S.monthGrid(month);
    const count=items.filter(item=>item.date.startsWith(month+'-')).length;
    return `<section class="reminder-calendar" aria-label="提醒月历">
      <div class="calendar-heading"><h2 class="hand-note">${month.slice(0,4)} 年 ${Number(month.slice(5))} 月</h2><div><button class="icon-button" data-action="calendar-previous" aria-label="月历上个月" ${month==='1900-01'?'disabled':''}>${icon('left')}</button><button class="icon-button" data-action="calendar-next" aria-label="月历下个月" ${month==='9999-12'?'disabled':''}>${icon('right')}</button></div></div>
      <div class="calendar-weekdays" aria-hidden="true">${['一','二','三','四','五','六','日'].map(day=>`<span>${day}</span>`).join('')}</div>
      <div class="calendar-grid">${cells.map(date=>{
        if(!date) return '<span class="calendar-blank"></span>';
        const events=items.filter(item=>item.date===date),selected=V.reminderDay===date;
        return `<button class="calendar-day ${date===today?'today':''} ${selected?'selected':''} ${events.length?'has-events':''}" data-calendar-day="${date}" aria-pressed="${selected}" ${date===today?'aria-current="date"':''} aria-label="${date}，${events.length?`${events.length} 项${V.reminderTab==='completed'?'已完成':'待办'}`:'无事项'}" title="${e(events.map(item=>item.title).join('；')||date)}"><span class="calendar-number">${Number(date.slice(-2))}</span><span class="calendar-dots" aria-hidden="true">${events.slice(0,3).map(()=>'<i></i>').join('')}</span></button>`;
      }).join('')}</div>
      <div class="calendar-foot"><span>本月 ${count} 项${V.reminderTab==='completed'?'已完成':'待办'}</span><button class="text-button" data-action="calendar-today">回到今天</button></div>
      <p class="calendar-hint">点选日期查看事项，再点一次取消。</p>
    </section>`;
  }
  function anniversaryAgenda(state,sheet=false) {
    const today=L.localDate(),month=V.reminderMonth,events=S.anniversaryMonth(state.reminders,month,today);
    const upcoming=S.remindersWithStatus(state.reminders,today).filter(item=>S.isAnniversary(item)&&!item.done);
    const items=V.reminderDay?events.filter(item=>item.date===V.reminderDay):upcoming;
    const title=V.reminderDay?V.reminderDay.slice(5).replace('-',' 月 ')+' 日':'接下来';
    const heading=sheet?`<div class="dialog-header day-detail-heading"><div><h2 id="day-detail-title">${title}</h2><p>${V.reminderDay.slice(0,4)} 年 · 农历 ${lunarText(V.reminderDay)||'—'} · ${items.length} 项安排</p></div><button type="button" class="icon-button" data-social-close="day-detail-dialog" aria-label="关闭日期详情">${icon('close')}</button></div>`:`<div class="agenda-heading"><h2>${title}</h2>${V.reminderDay?'<button class="text-button" data-action="clear-reminder-day">查看全部</button>':'<span>按日期排列</span>'}</div>`;
    return `${heading}<div class="day-detail-items">
      ${items.length?items.map(item=>{const person=state.people.find(person=>person.id===item.personId),actionable=item.actionable??true;return U.swipeRow('reminder',item.id,'提醒：'+item.title,`<article class="anniversary-item ${item.done?'done':''}"><div class="anniversary-item-top"><span class="anniversary-kind">${e(item.kind)}</span><span class="reminder-status ${item.overdue&&!item.done?'overdue':item.due&&!item.done?'due':''}">${statusText(item)}</span></div><button class="anniversary-name" data-action="edit-reminder" data-id="${e(item.id)}">${e(item.title)}</button><p class="anniversary-meta">${reminderDateText(item).replaceAll('-','.') }${item.advanceDays?' · 提前 '+item.advanceDays+' 天准备':' · 当天提醒'}</p>${item.note?`<p class="anniversary-note">${e(item.note)}</p>`:''}<div class="anniversary-item-foot"><button class="text-button add-calendar-inline" data-action="add-calendar" data-id="${e(item.id)}" ${item.done?'hidden':''}>${icon('calendar')}添加到日历</button><span>${item.budget!==null?'礼物预算 ¥'+L.money(item.budget,0):'未设礼物预算'}</span><div>${actionable?`<button class="text-button gift-plan" data-action="reminder-gift" data-id="${e(item.id)}" data-occurrence="${item.date}">${icon('gift')}记送礼</button>`:item.done?'<span class="anniversary-finished">已完成准备</span>':`<button class="text-button" data-action="edit-reminder" data-id="${e(item.id)}">查看安排</button>`}</div></div></article>`);}).join(''):`<div class="anniversary-empty">${icon('calendar')}<p>${V.reminderDay?'这一天还没有纪念日':'还没有安排重要日子'}</p></div>`}
      </div><button class="text-button add-important-date" data-action="day-new-reminder">${icon('plus')}${V.reminderDay?'为这一天添加纪念日':'添加生日或纪念日'}</button><p class="calendar-delivery-note">需要锁屏提醒？点事项中的「添加到日历」。</p>`;
  }
  function anniversaryView(state) {
    const today=L.localDate(),month=V.reminderMonth,events=S.anniversaryMonth(state.reminders,month,today);
    const cells=S.monthGrid(month);
    return `<div class="anniversary-layout"><section class="anniversary-calendar" aria-label="重要纪念日月历">
      <div class="anniversary-heading"><label><span class="sr-only">纪念日月份</span><input id="anniversary-month" type="month" min="1900-01" max="9999-12" value="${month}"></label><div><button class="text-button" data-action="calendar-today">今天</button><button class="icon-button" data-action="calendar-previous" aria-label="月历上个月" ${month==='1900-01'?'disabled':''}>${icon('left')}</button><button class="icon-button" data-action="calendar-next" aria-label="月历下个月" ${month==='9999-12'?'disabled':''}>${icon('right')}</button></div></div>
      <div class="calendar-weekdays" aria-hidden="true">${['一','二','三','四','五','六','日'].map(day=>`<span>${day}</span>`).join('')}</div>
      <div class="calendar-grid">${cells.map(date=>{if(!date)return '<span></span>';const days=events.filter(item=>item.date===date),selected=date===V.reminderDay;return `<button class="anniversary-day ${days.length?'circled':''} ${selected?'selected':''} ${date===today?'today':''}" data-calendar-day="${date}" aria-pressed="${selected}" ${date===today?'aria-current="date"':''} aria-label="${date}，农历${lunarText(date)}，${days.length?e(days.map(item=>item.title).join('、')):'无纪念日'}"><span class="date-number">${Number(date.slice(-2))}<svg viewBox="0 0 44 40" aria-hidden="true"><path d="M35 7C24-2 5 5 4 20s20 20 31 10S42 9 29 5"/></svg></span><span class="date-caption ${days.length?'has-date-event':''}">${days.length>1?days.length+' 项':days[0]?e(days[0].kind==='结婚纪念日'?'周年':days[0].kind):lunarShort(date)}</span></button>`;}).join('')}</div>
      <p class="anniversary-legend"><span class="legend-ring"></span>本月 ${events.length} 个重要日子<span>阳历 / 农历</span></p>
    </section><section class="anniversary-agenda" aria-label="纪念日安排">${anniversaryAgenda(state)}</section></div>`;
  }
  function reminders(state) {
    const today=L.localDate(),all=S.remindersWithStatus(state.reminders,today),pending=all.filter(item=>!item.done);
    const completed=all.filter(item=>item.completedDates.length).map(item=>({...item,date:item.completedDates.at(-1),done:true,due:false,overdue:false})).sort((a,b)=>b.date.localeCompare(a.date));
    const group=V.reminderTab==='completed'?completed:pending;
    let items=group;
    if(V.reminderTab==='pending'&&V.reminderScope==='30') items=items.filter(item=>item.days<=30);
    if(V.reminderTab==='pending'&&V.reminderScope==='due') items=items.filter(item=>item.due);
    if(V.reminderDay) items=items.filter(item=>item.date===V.reminderDay);
    const due=pending.filter(item=>item.due).length,size=pageSize(),pages=Math.max(1,Math.ceil(items.length/size));V.reminderPage=Math.min(V.reminderPage,pages);
    return `<div class="section-toolbar reminder-controls"><div class="underlined-tabs" role="group" aria-label="提醒状态"><button class="${V.reminderTab==='dates'?'active':''}" data-reminder-tab="dates" aria-pressed="${V.reminderTab==='dates'}">纪念日</button><button class="${V.reminderTab==='pending'?'active':''}" data-reminder-tab="pending" aria-pressed="${V.reminderTab==='pending'}">待办 <small>${pending.length}</small></button><button class="${V.reminderTab==='completed'?'active':''}" data-reminder-tab="completed" aria-pressed="${V.reminderTab==='completed'}">已完成 <small>${completed.length}</small></button></div><div class="inline-tools"><button ${V.reminderTab==='dates'?'hidden':''} class="text-button calendar-toggle ${V.calendarOpen?'active':''}" data-action="toggle-reminder-calendar" aria-expanded="${V.calendarOpen}" aria-controls="reminder-aside">${icon('calendar')}月历</button><details class="inline-menu"><summary class="icon-button" aria-label="提醒选项">${icon('more')}</summary><div class="menu-popover">${V.reminderTab==='pending'?`<label class="menu-field">时间范围<select id="reminder-scope" aria-label="提醒时间范围">${[['all','全部日期'],['due','需要提醒'],['30','未来 30 天及逾期']].map(([value,label])=>`<option value="${value}" ${V.reminderScope===value?'selected':''}>${label}</option>`).join('')}</select></label>`:''}<button data-action="add-calendar">${icon('calendar')}添加到日历</button><p>导入手机日历后，关闭页面也能收到提醒。</p></div></details></div></div>
      ${V.reminderTab==='dates'?anniversaryView(state):''}${V.reminderTab==='pending'&&(due||V.reminderScope!=='all')?`<div class="reminder-scope-line"><button class="due-shortcut ${V.reminderScope==='due'?'active':''}" data-action="${V.reminderScope==='30'?'reset-reminder-scope':'reminder-due'}" aria-pressed="${V.reminderScope==='due'}"><span class="ink-dot"></span>${V.reminderScope==='30'?'未来 30 天及逾期':`${due} 项进入提醒期`}${V.reminderScope!=='all'?icon('close'):''}</button></div>`:''}
      <div ${V.reminderTab==='dates'?'hidden':''} class="reminder-layout ${V.calendarOpen?'calendar-open':''}"><section class="reminder-panel">
        ${V.reminderDay?`<div class="selected-day-note"><span>${V.reminderDay.replaceAll('-','.')} · ${items.length} 项</span><button class="text-button" data-action="clear-reminder-day">${icon('close')}查看全部</button></div>`:''}
        ${items.length?reminderRows(state,items.slice((V.reminderPage-1)*size,V.reminderPage*size)):socialEmpty(V.reminderDay?'当天暂无事项':V.reminderTab==='completed'?'暂无已完成事项':'暂无待办',V.reminderDay?'为这一天添加生日或其他提醒。':'添加生日、纪念日或送礼备忘。',V.reminderDay?'day-new-reminder':'new-reminder','新建提醒')}
      ${pages>1?`<div class="project-pagination"><button class="text-button" data-action="reminder-prev" ${V.reminderPage===1?'disabled':''}>上一页</button><span>${V.reminderPage} / ${pages}</span><button class="text-button" data-action="reminder-next" ${V.reminderPage===pages?'disabled':''}>下一页</button></div>`:''}</section><aside id="reminder-aside" class="reminder-aside">${reminderCalendar(group)}</aside></div>`;
  }
  function dailyRows(entries) {
    return `<div class="daily-list">${entries.map(entry=>{
      const category=U.category(entry.category);
      return U.swipeRow('entry',entry.id,'账单：'+(entry.note||category.name),`<button class="daily-row" data-action="edit-entry" data-id="${e(entry.id)}" aria-label="编辑${e(entry.note||category.name)}，${entry.type==='income'?'收入':'支出'} ${L.money(entry.amount)} 元"><span class="daily-icon">${icon(category.icon)}</span><span class="daily-description"><span>${e(entry.note||category.name)}</span><small>${entry.date.slice(5).replace('-','.')} · ${category.name}</small></span><span class="daily-amount ${entry.type}">${entry.type==='income'?'+':'−'} ${L.money(entry.amount)}</span></button>`);
    }).join('')}</div>`;
  }
  function quickTrend(entries,month,stats) {
    if(!stats.expenseCount) return '<div class="quick-chart-empty">本月暂无支出<span>记录支出后显示每日趋势</span></div>';
    const today=L.localDate(),monthDays=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
    const lastRecorded=entries.reduce((last,entry)=>entry.type==='expense'?Math.max(last,Number(entry.date.slice(-2))):last,0);
    const end=month===today.slice(0,7)?Math.max(Number(today.slice(-2)),lastRecorded):monthDays;
    const totals=new Map();
    entries.filter(entry=>entry.type==='expense').forEach(entry=>totals.set(entry.date,(totals.get(entry.date)||0)+entry.amount));
    const days=Array.from({length:end},(_,index)=>`${month}-${L.pad(index+1)}`);
    const amounts=days.map(date=>totals.get(date)||0),peak=Math.max(...amounts,0);
    const left=38,right=390,top=14,bottom=116,scale=Math.max(2,Math.ceil(peak*1.12));
    const axisMoney=value=>value>=1e10?(value/1e10).toFixed(1)+'亿':value>=1e6?(value/1e6).toFixed(1)+'万':L.money(Math.round(value),scale<1000?2:0);
    const points=days.map((date,index)=>({date,amount:amounts[index],x:end===1?(left+right)/2:left+index*(right-left)/(end-1),y:bottom-amounts[index]/scale*(bottom-top)}));
    const path=points.map((point,index)=>`${index?'L':'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
    const ticks=[...new Set([0,Math.floor((end-1)/2),end-1])];
    return `<div class="quick-chart-caption"><span>每日支出 · ${days[0].slice(5).replace('-','.')}–${days.at(-1).slice(5).replace('-','.')}</span><span>日均 ¥${L.money(Math.round(stats.expense/end))}</span></div>
      <svg class="quick-trend" viewBox="0 0 408 145" role="group" aria-label="${e(`${month}每日支出趋势，最高 ¥${L.money(peak)}，日均 ¥${L.money(Math.round(stats.expense/end))}`)}">
        ${[0,0.5,1].map(fraction=>{const y=bottom-(bottom-top)*fraction;return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="quick-grid"/><text x="${left-8}" y="${y+3}" text-anchor="end" class="quick-axis">${fraction?axisMoney(scale*fraction):'0'}</text>`;}).join('')}
        <path d="${path} L${points.at(-1).x},${bottom} L${points[0].x},${bottom} Z" class="quick-area"/><path d="${path}" class="quick-line"/>
        ${ticks.map(index=>`<text x="${points[index].x}" y="138" text-anchor="middle" class="quick-axis">${days[index].slice(5).replace('-','/')}</text>`).join('')}
        ${points.map((point,index)=>{const halfWidth=end===1?22:(right-left)/(end-1)/2,hitLeft=Math.max(left,point.x-halfWidth),hitRight=Math.min(right,point.x+halfWidth);const label=point.date.slice(5).replace('-','/')+' · ¥'+L.money(point.amount),labelWidth=Math.max(116,Math.min(240,label.length*6+20)),labelX=Math.max(left+labelWidth/2,Math.min(right-labelWidth/2,point.x));return `<g class="quick-point ${index===end-1?'last':''}" tabindex="0" role="button" data-action="chart-day" data-date="${point.date}" aria-label="查看 ${point.date} 支出 ¥${L.money(point.amount)} 的账单"><rect x="${hitLeft}" y="${top-8}" width="${hitRight-hitLeft}" height="${bottom-top+16}" class="point-hit"/><circle cx="${point.x}" cy="${point.y}" r="${index===end-1?3.4:2.4}" class="point-dot"/></g><g class="point-tooltip" aria-hidden="true"><rect x="${labelX-labelWidth/2}" y="${Math.max(0,point.y-33)}" width="${labelWidth}" height="22" rx="4"/><text x="${labelX}" y="${Math.max(0,point.y-33)+14}" text-anchor="middle">${e(label)}</text></g>`;}).join('')}
      </svg>`;
  }
  function quickCategories(entries,stats) {
    const categories=L.categoryTotals(entries).filter(item=>item.amount>0);
    if(!categories.length) return '<div class="quick-chart-empty">本月暂无支出<span>记录支出后显示分类占比</span></div>';
    return `<div class="quick-chart-caption"><span>本月支出分类</span><button class="text-button" data-action="chart-type" data-type="expense">${categories.length>5?'前 5 类 · ':''}查看明细 ${icon('arrow')}</button></div><div class="quick-category-list">${categories.slice(0,5).map(item=>{
      const percent=item.amount/stats.expense*100;
      return `<button class="quick-category" data-action="chart-category" data-category="${item.id}" aria-label="查看${item.name}账单，支出 ${L.money(item.amount)} 元，占 ${percent.toFixed(1)}%"><span class="quick-category-name">${item.name}<small>${percent.toFixed(1)}%</small></span><span class="quick-category-track"><i style="width:${percent}%"></i></span><span class="quick-category-amount">${L.money(item.amount)}</span></button>`;
    }).join('')}</div>`;
  }
  function quickComparison(stats) {
    if(!stats.count) return '<div class="quick-chart-empty">本月还没有记录<span>记一笔后查看收支对比</span></div>';
    const max=Math.max(stats.income,stats.expense,1);
    return `<div class="quick-chart-caption"><span>本月收入与支出</span><span>${stats.income?`结余率 ${(stats.balance/stats.income*100).toFixed(1)}%`:'暂无收入'}</span></div><div class="quick-comparison">${[['income','收入',stats.income],['expense','支出',stats.expense]].map(([type,label,value])=>`<button class="comparison-row ${type}" data-action="chart-type" data-type="${type}" aria-label="查看${label}账单，${L.money(value)} 元"><span>${label}</span><strong>¥ ${L.money(value)}</strong><span class="comparison-track"><i style="width:${value/max*100}%"></i></span></button>`).join('')}</div>`;
  }
  function overview(state,month) {
    const entries=U.sortEntries(L.monthEntries(state.entries,month)),stats=L.totals(entries);
    const limit=smallScreen()?6:8;
    const graph=V.statView==='category'?quickCategories(entries,stats):V.statView==='comparison'?quickComparison(stats):quickTrend(entries,month,stats);
    return `<div class="ledger-snapshot with-stats"><section class="ledger-balance" aria-label="本月收支"><div class="balance-primary"><span>本月支出</span><strong>¥ ${L.money(stats.expense)}</strong></div><div class="balance-secondary"><span>收入 <strong>¥ ${L.money(stats.income)}</strong></span><span>结余 <strong>¥ ${L.money(stats.balance)}</strong></span></div></section>
      <section id="monthly-insights" class="quick-stats" aria-label="记账可视化统计"><div class="quick-stat-tabs" role="group" aria-label="统计图表类型">${[['trend','支出趋势'],['category','分类占比'],['comparison','收支对比']].map(([value,label])=>`<button class="${V.statView===value?'active':''}" data-action="stat-view" data-stat-view="${value}" aria-pressed="${V.statView===value}">${label}</button>`).join('')}</div><div class="quick-stat-body">${graph}</div></section></div>
      <section class="activity-section"><div class="activity-heading"><h2>最近流水 <small>按记录时间</small></h2><a href="#transactions" class="text-button">全部账单 ${icon('arrow')}</a></div>${entries.length?dailyRows(entries.slice(0,limit)):U.empty()}${entries.length>limit?`<a href="#transactions" class="more-records">查看全部 ${entries.length} 笔 ${icon('arrow')}</a>`:''}</section>`;
  }
  function personDetail(state,id) {
    const person=state.people.find(item=>item.id===id);
    if(!person) return '';
    const favors=state.favors.filter(item=>item.personId===id).sort((a,b)=>b.date.localeCompare(a.date)),totals=S.favorTotals(favors);
    const reminders=S.remindersWithStatus(state.reminders,L.localDate()).filter(item=>item.personId===id&&!item.done);
    return `<div class="dialog-header"><div class="person-detail-title"><span class="person-avatar">${e(person.name.slice(0,1))}</span><div><h2>${e(person.name)}</h2><p class="muted">${e(person.relationship||'其他')}${person.note?` · ${e(person.note)}`:''}</p></div></div><button class="icon-button" data-social-close="person-detail-dialog" aria-label="关闭联系人详情">${icon('close')}</button></div><div class="person-stats"><div>收到<strong>${amount(totals.received)}</strong></div><div>送出<strong>${amount(totals.given)}</strong></div><div>差额<strong>${amount(totals.difference)}</strong></div></div><p class="scope-note">金额包含已估价礼物${totals.unvalued?`；另有 ${totals.unvalued} 件未估价礼物`:''}。差额仅供参考。</p><div class="person-detail-actions"><button class="button primary" data-action="person-new-favor" data-id="${e(id)}">${icon('plus')}记人情</button><button class="button secondary" data-action="person-new-reminder" data-id="${e(id)}">${icon('calendar')}添加提醒</button><button class="text-button" data-action="edit-person" data-id="${e(id)}">编辑资料</button></div><h3 class="detail-section-title">人情明细 · ${favors.length} 笔</h3>${favors.length?favorTable(state,favors):'<p class="scope-note">暂无人情明细</p>'}`;
  }
  Object.assign(U,{sketch,filteredFavors,favorTable,favors,reminders,anniversaryAgenda,overview,personDetail,pageSize,dailyRows});
})();
