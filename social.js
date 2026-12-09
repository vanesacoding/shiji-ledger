(function () {
  'use strict';
  const B=window.BookApp,L=window.Ledger,S=window.Social,U=window.UI,V=window.SocialView,e=U.esc;
  const $=selector=>document.querySelector(selector);
  let editingFavor=null,editingPerson=null,editingReminder=null,editingProject=null,originReminder=null,originOccurrence=null,searchTimer;
  const uid=prefix=>prefix+'-'+(crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2));
  const options=(values,selected)=>values.map(value=>`<option ${value===selected?'selected':''}>${e(value)}</option>`).join('');
  const nextProjectName=(state,id)=>state.favorProjects.find(item=>item.id===id)?.name||'未分项目';
  const projectOptions=(state,selected)=>`<option value="">未分项目</option>${state.favorProjects.map(item=>`<option value="${e(item.id)}" ${selected===item.id?'selected':''}>${e(item.name)}</option>`).join('')}<option value="__new">＋ 新建项目</option>`;
  const closeButton=id=>`<button class="icon-button" type="button" data-social-close="${id}" aria-label="关闭窗口">${icon('close')}</button>`;
  const personOptions=(state,selected,allowNew=false)=>`<option value="">${allowNew?'选择联系人':'不关联联系人'}</option>${state.people.map(person=>`<option value="${e(person.id)}" ${selected===person.id?'selected':''}>${e(person.name)}${person.relationship?` · ${e(person.relationship)}`:''}</option>`).join('')}${allowNew?'<option value="__new">＋ 新建联系人</option>':''}`;
  document.body.insertAdjacentHTML('beforeend',`
    <dialog id="favor-dialog" class="favor-dialog"><form id="favor-form" novalidate>
      <div class="dialog-header"><div><h2 id="favor-title">记人情</h2></div>${closeButton('favor-dialog')}</div>
      <p id="favor-reminder-context" class="social-form-hint" hidden></p><div id="favor-direction-switch" class="type-switch" role="group" aria-label="人情收送"><button type="button" data-favor-type="given" aria-pressed="true" class="active">我送出的</button><button type="button" data-favor-type="received" aria-pressed="false">我收到的</button></div><p id="favor-project-direction" class="social-form-hint" hidden></p>
      <div class="form-columns"><label class="field-label">联系人<select id="favor-person" required></select></label><label class="field-label">事项<select id="favor-occasion">${options(S.OCCASIONS,'生日')}</select></label></div>
      <label class="field-label project-field">主要项目（选填）<select id="favor-project"></select></label><div id="favor-new-project" class="new-person-fields" hidden><label class="field-label">人情大类<select id="favor-project-category">${S.PROJECT_CATEGORIES.map(item=>`<option value="${item.id}">${item.name}</option>`).join('')}</select></label><label class="field-label">主要项目<input id="favor-project-name" maxlength="40" placeholder="例如：我结婚、孩子满月"></label></div><div id="favor-new-person" class="new-person-fields" hidden><label class="field-label">姓名<input id="favor-person-name" maxlength="30" placeholder="联系人姓名"></label><label class="field-label">关系<select id="favor-person-relation">${options(S.RELATIONS,'朋友')}</select></label></div>
      <div class="form-columns"><label class="field-label">类型<select id="favor-kind"><option value="cash">礼金 / 红包</option><option value="gift">实物礼物</option></select></label><label class="field-label">日期<input id="favor-date" type="date" min="1900-01-01" max="9999-12-31" required></label></div>
      <label class="field-label" id="favor-amount-label" for="favor-amount">金额（元）</label><input id="favor-amount" type="text" inputmode="decimal" maxlength="11" placeholder="0.00" style="width:100%">
      <p id="favor-value-hint" class="social-form-hint">只记录人情往来；可选择同时计入收支。</p>
      <label class="field-label" for="favor-description" id="favor-description-label">事项说明（选填）</label><input id="favor-description" type="text" maxlength="100" placeholder="例如：生日红包" style="width:100%">
      <details id="favor-extra-fields" class="extra-fields"><summary>备注${icon('down')}</summary><label class="field-label" for="favor-note" style="margin-top:16px">备注（选填）</label><input id="favor-note" type="text" maxlength="200" placeholder="补充信息" style="width:100%">
      </details><div id="favor-sync-row" class="ledger-sync-option"><label class="check-label"><input id="favor-sync" type="checkbox">同时计入日常账本</label><p class="social-form-hint">按实际金额记账，修改与删除同步。</p></div>
      <p id="favor-error" class="form-error" role="alert"></p><div class="dialog-footer"><button class="text-button danger" id="favor-delete" type="button" data-action="delete-favor">${icon('trash')}删除记录</button><button class="button primary" type="submit" id="favor-save">保存人情</button></div>
    </form></dialog>
    <dialog id="person-dialog" class="person-dialog"><form id="person-form" novalidate><div class="dialog-header"><div><h2 id="person-title">添加联系人</h2></div>${closeButton('person-dialog')}</div><label class="field-label">姓名<input id="person-name" maxlength="30" required placeholder="联系人姓名"></label><label class="field-label" style="margin-top:16px">关系<select id="person-relation">${options(S.RELATIONS,'朋友')}</select></label><label class="field-label" style="margin-top:16px">备注（选填）<input id="person-note" maxlength="200" placeholder="例如：大学室友；同名时便于区分"></label><p id="person-error" class="form-error" role="alert"></p><div class="dialog-footer"><button class="text-button danger" type="button" id="person-delete" data-action="delete-person">${icon('trash')}删除联系人</button><button class="button primary" type="submit">保存联系人</button></div></form></dialog>
    <dialog id="reminder-dialog" class="reminder-dialog"><form id="reminder-form" novalidate><div class="dialog-header"><div><h2 id="reminder-title">新建提醒</h2></div>${closeButton('reminder-dialog')}</div><div class="occasion-presets" aria-label="快捷填写"><button type="button" data-date-preset="朋友生日">朋友生日</button><button type="button" data-date-preset="结婚纪念日">结婚纪念日</button><button type="button" data-date-preset="孩子生日">孩子生日</button></div><label class="field-label">名称<input id="reminder-name" maxlength="80" required placeholder="例如：妈妈爸爸的结婚纪念日"></label><div class="form-columns" style="margin-top:16px"><label class="field-label">关联联系人<select id="reminder-person"></select></label><label class="field-label">事项类型<select id="reminder-kind">${options(S.REMINDER_KINDS,'生日')}</select></label></div><div id="reminder-new-person" class="new-person-fields" hidden><label class="field-label">姓名<input id="reminder-person-name" maxlength="30" placeholder="例如：妈妈、朵朵"></label><label class="field-label">关系<select id="reminder-person-relation">${options(S.RELATIONS,'家人')}</select></label></div><div class="form-columns"><label class="field-label">历法<select id="reminder-calendar"><option value="solar">阳历</option><option value="lunar">农历</option></select></label><label class="field-label">重复<select id="reminder-repeat"><option value="none">不重复</option><option value="yearly">每年重复</option></select></label></div><div id="solar-date-fields"><label class="field-label">下一次日期<input id="reminder-date" type="date" min="1900-01-01" max="9998-12-31" required></label><p class="social-form-hint" id="solar-lunar-preview"></p></div><div id="lunar-date-fields" hidden><div class="lunar-date-columns"><label class="field-label">农历年份<input id="reminder-lunar-year" type="number" min="1900" max="2100"></label><label class="field-label">月份<select id="reminder-lunar-month">${window.Lunar.MONTHS.map((name,index)=>`<option value="${index+1}">${name}</option>`).join('')}</select></label><label class="field-label">日<select id="reminder-lunar-day">${window.Lunar.DAYS.map((name,index)=>`<option value="${index+1}">${name}</option>`).join('')}</select></label></div><label class="check-label"><input id="reminder-lunar-leap" type="checkbox">按闰月过生日</label><p class="social-form-hint" id="lunar-solar-preview"></p><p class="social-form-hint">无对应闰月时取同名月；三十遇小月取廿九。支持 1900—2100 农历年。</p></div><div class="form-columns"><label class="field-label">提前提醒<select id="reminder-advance">${S.ADVANCES.map(days=>`<option value="${days}">${days?`提前 ${days} 天`:'当天'}</option>`).join('')}</select></label><label class="field-label">礼物预算（元，选填）<input id="reminder-budget" inputmode="decimal" maxlength="11" placeholder="例如：300"></label></div><label class="field-label">备忘（选填）<input id="reminder-note" maxlength="200" placeholder="例如：准备咖啡杯，提前寄出"></label><div class="ledger-sync-option"><label class="check-label"><input id="reminder-sync" type="checkbox">同时计入日常账本</label><p class="social-form-hint">实际送礼时填金额入账，预算不计入支出。</p></div><p id="reminder-error" class="form-error" role="alert"></p><div class="dialog-footer"><button class="text-button danger" id="reminder-delete" type="button" data-action="delete-reminder">${icon('trash')}删除提醒</button><button class="button primary" type="submit">保存提醒</button></div></form></dialog>
    <dialog id="project-dialog" class="project-dialog" aria-labelledby="project-title"><form id="project-form" novalidate><div class="dialog-header"><h2 id="project-title">新建主要项目</h2>${closeButton('project-dialog')}</div><div class="form-columns"><label class="field-label">人情大类<select id="project-category">${S.PROJECT_CATEGORIES.map(item=>`<option value="${item.id}">${item.name}</option>`).join('')}</select></label><label class="field-label">项目方向<select id="project-direction"><option value="received">收入</option><option value="given">送出</option></select></label></div><label class="field-label">主要项目<input id="project-name" maxlength="40" required placeholder="例如：我结婚、孩子满月"></label><label class="field-label" style="margin-top:16px">日期（选填）<input id="project-date" type="date" min="1900-01-01" max="9999-12-31"></label><label class="field-label" style="margin-top:16px">备注（选填）<input id="project-note" maxlength="200"></label><p id="project-error" class="form-error" role="alert"></p><div class="dialog-footer"><button class="text-button danger" id="project-delete" type="button" data-action="delete-project">删除项目</button><button class="button primary" type="submit">保存项目</button></div><p id="project-delete-note" class="social-form-hint"></p></form></dialog>
    <dialog id="person-detail-dialog" class="person-detail-dialog"></dialog>
    <dialog id="day-detail-dialog" class="day-detail-dialog" aria-labelledby="day-detail-title"></dialog>
  `);
  const dialogIds=['favor-dialog','person-dialog','reminder-dialog','person-detail-dialog','day-detail-dialog','project-dialog'];
  function closeSocial() { dialogIds.forEach(id=>{if($('#'+id).open) $('#'+id).close();}); }
  const mobileDates=()=>window.matchMedia('(max-width: 700px)').matches&&B.getView()==='reminders'&&V.reminderTab==='dates';
  function openDayDetails() {
    if(!mobileDates()||!V.reminderDay)return;
    closeSocial(); $('#day-detail-dialog').innerHTML=U.anniversaryAgenda(B.getState(),true); $('#day-detail-dialog').showModal();
  }
  $('#day-detail-dialog').addEventListener('close',()=>{
    if(B.getView()==='reminders'&&V.reminderDay&&!document.querySelector('dialog[open]'))$(`[data-calendar-day="${V.reminderDay}"]`)?.focus({preventScroll:true});
  });
  function canEdit() { if(!B.isWritable()) { B.toast('请先恢复数据或重建账本'); return false; } return true; }
  function lunarSpec(){return {month:Number($('#reminder-lunar-month').value),day:Number($('#reminder-lunar-day').value),leap:$('#reminder-lunar-leap').checked};}
  function updateLunarFields(){
    const lunar=$('#reminder-calendar').value==='lunar';$('#solar-date-fields').hidden=lunar;$('#lunar-date-fields').hidden=!lunar;
    if(lunar){
      try{const date=window.Lunar.toSolar(lunarSpec(),Number($('#reminder-lunar-year').value));$('#reminder-date').value=date;$('#lunar-solar-preview').textContent='对应阳历 '+date+' · 农历 '+window.Lunar.describe(lunarSpec());}
      catch(error){$('#reminder-date').value='';$('#lunar-solar-preview').textContent=error.message;}
    }else $('#solar-lunar-preview').textContent=window.Lunar.fromSolar($('#reminder-date').value)?'农历 '+window.Lunar.fromSolar($('#reminder-date').value).text:'';
  }
  function openProject(id=null){
    if(!canEdit())return;const project=id?B.getState().favorProjects.find(item=>item.id===id):null;if(id&&!project)return;
    closeSocial();editingProject=id;$('#project-form').reset();$('#project-title').textContent=id?'编辑主要项目':'新建主要项目';
    $('#project-category').value=project?.category||V.projectCategory||'wedding';$('#project-direction').value=project?.direction||'received';$('#project-name').value=project?.name||'';$('#project-date').value=project?.date||'';$('#project-note').value=project?.note||'';$('#project-error').textContent='';
    const hasRecords=!!id&&B.getState().favors.some(item=>item.projectId===id);$('#project-delete').hidden=!id;$('#project-delete').disabled=hasRecords;$('#project-direction').disabled=hasRecords;$('#project-delete-note').textContent=hasRecords?'已有记录，方向已固定；移出记录后可修改或删除。':'';
    $('#project-dialog').showModal();$('#project-name').focus();
  }
  function saveProject(){
    try{
      const next=L.clone(B.getState()),name=$('#project-name').value.trim(),date=$('#project-date').value;
      if(!name)throw new Error('请输入项目名称');if(date&&!L.validDate(date))throw new Error('请选择有效日期');
      if(next.favorProjects.some(item=>item.id!==editingProject&&item.name===name))throw new Error('已有同名项目，请换个名称');
      const project={id:editingProject||uid('project'),name,category:$('#project-category').value,direction:$('#project-direction').value,date,note:$('#project-note').value.trim()};
      if(editingProject){const index=next.favorProjects.findIndex(item=>item.id===editingProject);if(index<0)throw new Error('项目已不存在');next.favorProjects[index]=project;}else next.favorProjects.push(project);
      B.persist(next);$('#project-dialog').close();Object.assign(V,{project:project.id,tab:'records',person:'',direction:'',period:'all',search:'',page:1});B.render();B.toast('主要项目已保存');
    }catch(error){$('#project-error').textContent=error.message;}
  }
  function favorFields() {
    const gift=$('#favor-kind').value==='gift';
    $('#favor-new-person').hidden=$('#favor-person').value!=='__new';
    $('#favor-amount-label').textContent=gift?($('#favor-sync').checked?'实际花费（元）':'花费 / 估值（元，选填）'):'金额（元）';
    $('#favor-description-label').textContent=gift?'礼物名称':'事项说明（选填）';
    $('#favor-description').placeholder=gift?'例如：咖啡杯、摄影集':'例如：生日红包';
    $('#favor-value-hint').textContent=gift?'不填估值也可以记录，未估价礼物按件展示。':'礼金可选关联日常账本，避免重复录入。';
    $('#favor-sync-row').hidden=false;
    $('#favor-value-hint').hidden=!gift;
    $('#favor-new-project').hidden=$('#favor-project').value!=='__new';
  }
  function syncProjectDirection(){
    const project=B.getState().favorProjects.find(item=>item.id===$('#favor-project').value);
    if(project)$('#favor-form').dataset.direction=project.direction;
    $('#favor-direction-switch').hidden=!!project;
    $('#favor-project-direction').hidden=!project;
    $('#favor-project-direction').textContent=project?`${project.name} · 只记${project.direction==='received'?'收入':'送出'}`:'';
    document.querySelectorAll('[data-favor-type]').forEach(button=>{const active=button.dataset.favorType===$('#favor-form').dataset.direction;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  }
  function openFavor(id=null,preset={}) {
    if(!canEdit()) return;
    const state=B.getState(),favor=id?state.favors.find(item=>item.id===id):null;
    if(id&&!favor) { B.toast('记录已不存在'); return; }
    closeSocial(); editingFavor=id; originReminder=preset.reminderId||null;
    originOccurrence=originReminder?(preset.reminderDate||state.reminders.find(item=>item.id===originReminder)?.date):null;
    $('#favor-form').reset();
    $('#favor-title').textContent=favor?'编辑人情记录':originReminder?'记送礼':'记人情';
    const sourceReminder=originReminder?state.reminders.find(item=>item.id===originReminder):null;
    $('#favor-reminder-context').hidden=!sourceReminder;
    $('#favor-reminder-context').textContent=sourceReminder?`${sourceReminder.title} · ${originOccurrence}${sourceReminder.budget!==null?` · 预算 ¥${L.money(sourceReminder.budget,0)}`:''}`:'';
    $('#favor-form').dataset.direction=favor?.direction||preset.direction||'given';
    $('#favor-person').innerHTML=personOptions(state,favor?.personId||preset.personId,true);
    if(!state.people.length) $('#favor-person').value='__new';
    $('#favor-project').innerHTML=projectOptions(state,favor?favor.projectId:(B.getView()==='favors'&&V.tab==='records'&&V.project!=='__none'?V.project:null));
    $('#favor-kind').value=favor?.form||preset.form||'cash';
    $('#favor-occasion').value=favor?.occasion||preset.occasion||'生日';
    $('#favor-date').value=favor?.date||L.localDate();
    $('#favor-amount').value=favor?.amount!=null?(favor.amount/100).toFixed(2):preset.amount!=null?(preset.amount/100).toFixed(2):'';
    $('#favor-description').value=favor?.description||preset.description||'';
    $('#favor-note').value=favor?.note||'';
    $('#favor-error').textContent=''; $('#favor-delete').hidden=!favor;
    $('#favor-sync').checked=!!favor?.ledgerEntryId||(!favor&&sourceReminder?.syncLedger===true);
    $('#favor-extra-fields').open=!!favor?.note;
    $('#favor-save').textContent=originReminder?'保存并完成提醒':'保存人情';
    document.querySelectorAll('[data-favor-type]').forEach(button=>{
      const active=button.dataset.favorType===$('#favor-form').dataset.direction;
      button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active));
    });
    favorFields(); syncProjectDirection(); $('#favor-dialog').showModal(); $('#favor-person').focus();
  }
  function saveFavor() {
    try {
      const next=L.clone(B.getState()),original=editingFavor?next.favors.find(item=>item.id===editingFavor):null;
      if(editingFavor&&!original) throw new Error('记录已被删除，请重新打开');
      let personId=$('#favor-person').value;
      if(personId==='__new') {
        const name=$('#favor-person-name').value.trim(),relationship=$('#favor-person-relation').value;
        if(!name) throw new Error('请输入联系人姓名');
        if(next.people.some(item=>item.name===name&&item.relationship===relationship)) throw new Error('已有相同姓名与关系的联系人，请从列表选择');
        personId=uid('person'); next.people.push({id:personId,name,relationship,note:''});
      }
      const person=next.people.find(item=>item.id===personId);
      if(!person) throw new Error('请选择或新建联系人');
      const form=$('#favor-kind').value,date=$('#favor-date').value;
      if(!L.validDate(date)) throw new Error('请选择有效的日期');
      const text=$('#favor-amount').value.trim(),value=form==='gift'&&!text?null:L.parseMoney(text);
      const description=$('#favor-description').value.trim();
      if(form==='gift'&&!description) throw new Error('请输入礼物名称');
      let projectId=$('#favor-project').value||null;
      if(projectId==='__new'){
        const name=$('#favor-project-name').value.trim();if(!name)throw new Error('请输入主要项目名称');
        if(next.favorProjects.some(item=>item.name===name))throw new Error('已有同名主要项目，请从列表选择');
        projectId=uid('project');next.favorProjects.push({id:projectId,name,category:$('#favor-project-category').value,direction:$('#favor-form').dataset.direction,date:'',note:''});
      }
      const linkedEntry=next.entries.find(item=>item.id===original?.ledgerEntryId);
      const favor={id:editingFavor||uid('favor'),personId,projectId,direction:$('#favor-form').dataset.direction,form,occasion:$('#favor-occasion').value,date,amount:value,description,note:$('#favor-note').value.trim(),ledgerEntryId:null};
      if(original?.ledgerEntryId) next.entries=next.entries.filter(item=>item.id!==original.ledgerEntryId);
      if($('#favor-sync').checked) {
        if(value===null)throw new Error('请填写实际金额，才能计入日常账本');
        favor.ledgerEntryId=original?.ledgerEntryId||'ledger-'+favor.id;
        next.entries.push({id:favor.ledgerEntryId,type:favor.direction==='received'?'income':'expense',category:favor.direction==='received'?'social-receive':'social-give',amount:value,date,account:linkedEntry?.account||L.ACCOUNTS[0],note:`${person.name} · ${favor.occasion} · ${description||(form==='gift'?'送礼':'人情礼金')}`.slice(0,100),createdAt:linkedEntry?.createdAt||new Date().toISOString()});
      }
      if(editingFavor) next.favors[next.favors.findIndex(item=>item.id===editingFavor)]=favor; else next.favors.push(favor);
      if(originReminder) {
        const index=next.reminders.findIndex(item=>item.id===originReminder);
        if(index===-1) throw new Error('关联提醒已删除，请关闭窗口后单独记录人情');
        if(!next.reminders[index].personId) next.reminders[index].personId=personId;
        next.reminders[index]=S.completeReminder(next.reminders[index],L.localDate(),originOccurrence);
      }
      B.persist(next); if($('#favor-project').value==='__new'&&B.getView()==='favors'){V.project=projectId;V.tab='records';V.page=1;} $('#favor-dialog').close(); B.render(); if(originReminder)openDayDetails(); B.toast(originReminder?'人情已保存，提醒已完成':'人情记录已保存');
    } catch(error) { $('#favor-error').textContent=error.message; }
  }
  function openPerson(id=null) {
    if(!canEdit()) return;
    const person=id?B.getState().people.find(item=>item.id===id):null;
    if(id&&!person) return;
    closeSocial(); editingPerson=id;
    $('#person-form').reset(); $('#person-title').textContent=id?'编辑联系人':'添加联系人';
    $('#person-name').value=person?.name||'';
    const relations=person?.relationship&&!S.RELATIONS.includes(person.relationship)?[...S.RELATIONS,person.relationship]:S.RELATIONS;
    $('#person-relation').innerHTML=options(relations,person?.relationship||'朋友');
    $('#person-note').value=person?.note||''; $('#person-error').textContent='';
    $('#person-delete').hidden=!id;
    $('#person-delete').disabled=!!id&&(B.getState().favors.some(item=>item.personId===id)||B.getState().reminders.some(item=>item.personId===id));
    $('#person-dialog').showModal(); $('#person-name').focus();
  }
  function savePerson() {
    try {
      const name=$('#person-name').value.trim(); if(!name) throw new Error('请输入姓名');
      const next=L.clone(B.getState()),person={id:editingPerson||uid('person'),name,relationship:$('#person-relation').value,note:$('#person-note').value.trim()};
      if(editingPerson) {
        const index=next.people.findIndex(item=>item.id===editingPerson); if(index===-1) throw new Error('联系人已不存在'); next.people[index]=person;
        next.favors.filter(item=>item.personId===editingPerson&&item.ledgerEntryId).forEach(favor=>{
          const entry=next.entries.find(item=>item.id===favor.ledgerEntryId);
          if(entry) entry.note=`${name} · ${favor.occasion} · ${favor.description||(favor.form==='gift'?'送礼':'人情礼金')}`.slice(0,100);
        });
      } else next.people.push(person);
      B.persist(next); $('#person-dialog').close(); B.render(); B.toast('联系人已保存');
    } catch(error) { $('#person-error').textContent=error.message; }
  }
  function openReminder(id=null,preset={}) {
    if(!canEdit()) return;
    const reminder=id?B.getState().reminders.find(item=>item.id===id):null; if(id&&!reminder) return;
    closeSocial(); editingReminder=id; $('#reminder-form').reset();
    $('#reminder-title').textContent=id?'编辑日期与提醒':'添加日期与提醒';
    $('#reminder-name').value=reminder?.title||'';
    $('#reminder-person').innerHTML=personOptions(B.getState(),reminder?.personId||preset.personId,true).replace('选择联系人','不关联联系人');
    $('#reminder-kind').value=reminder?.kind||'生日'; $('#reminder-new-person').hidden=true;
    $('#reminder-date').value=reminder?.date||preset.date||S.addDays(L.localDate(),3);
    $('#reminder-repeat').value=reminder?.repeat||'yearly';
    $('#reminder-calendar').value=reminder?.calendar||'solar';
    const lunar=window.Lunar.fromSolar($('#reminder-date').value),spec=reminder?.lunar||lunar;
    $('#reminder-lunar-year').value=lunar?.year||new Date().getFullYear();$('#reminder-lunar-month').value=spec?.month||1;$('#reminder-lunar-day').value=spec?.day||1;$('#reminder-lunar-leap').checked=spec?.leap||false;updateLunarFields();
    $('#reminder-advance').value=reminder?.advanceDays??7;
    $('#reminder-budget').value=reminder?.budget!=null?(reminder.budget/100).toFixed(2):'';
    $('#reminder-sync').checked=reminder?.syncLedger===true;$('#reminder-note').value=reminder?.note||''; $('#reminder-error').textContent=''; $('#reminder-delete').hidden=!id;
    $('#reminder-dialog').showModal(); $('#reminder-name').focus();
  }
  function saveReminder() {
    try {
      const title=$('#reminder-name').value.trim(); if(!title) throw new Error('请输入提醒内容');
      updateLunarFields();
      const date=$('#reminder-date').value,repeat=$('#reminder-repeat').value,calendar=$('#reminder-calendar').value,lunar=calendar==='lunar'?lunarSpec():null;
      if(!L.validDate(date)||date>'9998-12-31') throw new Error('请选择有效的日期');
      const next=L.clone(B.getState()),original=editingReminder?next.reminders.find(item=>item.id===editingReminder):null;
      if(editingReminder&&!original) throw new Error('提醒已不存在');
      const changed=original&&(date!==original.date||repeat!==original.repeat||calendar!==(original.calendar||'solar')||JSON.stringify(lunar)!==JSON.stringify(original.lunar||null));
      let personId=$('#reminder-person').value||null;
      if(personId==='__new') {
        const name=$('#reminder-person-name').value.trim(),relationship=$('#reminder-person-relation').value;
        if(!name)throw new Error('请输入联系人姓名');
        const existing=next.people.find(item=>item.name===name&&item.relationship===relationship);
        personId=existing?.id||uid('person'); if(!existing)next.people.push({id:personId,name,relationship,note:''});
      }
      const budgetText=$('#reminder-budget').value.trim();
      const reminder={id:editingReminder||uid('reminder'),title,personId,date,monthDay:original&&!changed?original.monthDay:date.slice(5),calendar,lunar,repeat,kind:$('#reminder-kind').value,advanceDays:Number($('#reminder-advance').value),budget:budgetText?L.parseMoney(budgetText):null,note:$('#reminder-note').value.trim(),syncLedger:$('#reminder-sync').checked,completedDates:original&&!changed?original.completedDates:[]};
      if(editingReminder) next.reminders[next.reminders.findIndex(item=>item.id===editingReminder)]=reminder; else next.reminders.push(reminder);
      B.persist(next); $('#reminder-dialog').close();
      if(S.isAnniversary(reminder)){V.reminderTab='dates';V.reminderMonth=reminder.date.slice(0,7);V.reminderDay=reminder.date;}
      else {V.reminderTab='pending';V.reminderDay='';V.reminderScope='all';}
      B.render(); openDayDetails(); B.toast('日期与提醒已保存');
    } catch(error) { $('#reminder-error').textContent=error.message; }
  }
  function complete(id,undo=false,expectedDate) {
    const next=L.clone(B.getState()),index=next.reminders.findIndex(item=>item.id===id); if(index===-1) return;
    next.reminders[index]=undo?S.undoReminder(next.reminders[index],expectedDate):S.completeReminder(next.reminders[index],L.localDate(),expectedDate);
    if(!undo&&next.reminders[index].syncLedger){recordReminderGift(id,expectedDate);return;}
    B.persist(next); B.render(); B.toast(undo?'已撤销完成':next.reminders[index].repeat==='yearly'?`已完成，下一次：${next.reminders[index].date}`:'提醒已完成');
  }
  function recordReminderGift(id,date){
    const reminder=B.getState().reminders.find(item=>item.id===id);if(!reminder)return;
    S.completeReminder(reminder,L.localDate(),date||reminder.date);
    openFavor(null,{personId:reminder.personId,direction:'given',form:'gift',occasion:reminder.kind==='结婚纪念日'?'纪念日':S.OCCASIONS.includes(reminder.kind)?reminder.kind:'其他',reminderId:reminder.id,reminderDate:date||reminder.date});
  }
  function viewPerson(id) {
    const html=U.personDetail(B.getState(),id); if(!html) return;
    closeSocial(); $('#person-detail-dialog').innerHTML=html; $('#person-detail-dialog').dataset.personId=id; $('#person-detail-dialog').showModal();
  }
  function requestDelete(kind,id) {
    if(!canEdit())return;
    const state=B.getState(),next=L.removeRecord(state,kind,id);
    const labels={favor:'人情记录',person:'联系人',reminder:'提醒',project:'空项目'};
    const favor=kind==='favor'?state.favors.find(item=>item.id===id):null;
    const personContext=$('#person-detail-dialog').open?$('#person-detail-dialog').dataset.personId:null;
    const dayContext=$('#day-detail-dialog').open;
    const message=kind==='favor'&&favor.ledgerEntryId?'同时删除已关联的日常收支账单。此操作无法撤销。':kind==='reminder'?'删除整个提醒及其重复安排，人情与日常账单保留。此操作无法撤销。':'仅删除这一项，此操作无法撤销。';
    B.confirmAction(`删除${labels[kind]}？`,message,`删除${labels[kind]}`,()=>{
      B.persist(next);closeSocial();
      if(kind==='project'&&V.project===id)V.project='';
      B.render();
      if(personContext&&next.people.some(item=>item.id===personContext))viewPerson(personContext);
      else if(dayContext)openDayDetails();
      B.toast(`${labels[kind]}已删除`);
    });
  }
  function exportFavors() {
    const state=B.getState(),records=U.filteredFavors(state);
    const cell=value=>{let text=String(value??''); if(/^[\s\u0000-\u001f]*[=+\-@]/.test(text))text="'"+text; return '"'+text.replaceAll('"','""')+'"';};
    const rows=[['日期','项目','姓名','关系','收送','事项','类型','金额或估值（元）','礼物或事项说明','备注','已计入日常账本'],...records.map(favor=>{
      const person=state.people.find(item=>item.id===favor.personId);
      return [favor.date,nextProjectName(state,favor.projectId),person.name,person.relationship,favor.direction==='received'?'收到':'送出',favor.occasion,favor.form==='cash'?'礼金':'实物礼物',favor.amount===null?'':(favor.amount/100).toFixed(2),favor.description,favor.note,favor.ledgerEntryId?'是':'否'];
    })];
    B.download('\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),`拾记-人情往来-${L.localDate()}.csv`,'text/csv;charset=utf-8'); B.toast(`已导出 ${records.length} 笔人情记录`);
  }
  const actions={
    'reminder-prev':()=>{V.reminderPage=Math.max(1,V.reminderPage-1);B.render();},'reminder-next':()=>{V.reminderPage++;B.render();},
    'new-project':()=>openProject(),'edit-project':button=>openProject(button.dataset.id),
    'view-project':button=>{Object.assign(V,{project:button.dataset.id,tab:'records',person:'',direction:'',period:'all',search:'',page:1});B.render();},
    'back-to-projects':()=>{Object.assign(V,{tab:'projects',project:'',direction:'',page:1});B.render();},
    'project-prev':()=>{V.projectPage=Math.max(1,V.projectPage-1);B.render();},'project-next':()=>{V.projectPage++;B.render();},
    'people-prev':()=>{V.peoplePage=Math.max(1,V.peoplePage-1);B.render();},'people-next':()=>{V.peoplePage++;B.render();},
    'delete-project':()=>requestDelete('project',editingProject),
    'new-favor':()=>openFavor(), 'edit-favor':button=>openFavor(button.dataset.id),
    'new-person':()=>openPerson(), 'edit-person':button=>openPerson(button.dataset.id), 'view-person':button=>viewPerson(button.dataset.id),
    'new-reminder':()=>openReminder(), 'edit-reminder':button=>openReminder(button.dataset.id),
    'person-new-favor':button=>openFavor(null,{personId:button.dataset.id}), 'person-new-reminder':button=>openReminder(null,{personId:button.dataset.id}),
    'complete-reminder':button=>complete(button.dataset.id,false,button.dataset.occurrence), 'undo-reminder':button=>complete(button.dataset.id,true,button.dataset.occurrence),
    'reminder-gift':button=>recordReminderGift(button.dataset.id,button.dataset.occurrence),
    'favor-previous':()=>{V.page=Math.max(1,V.page-1);B.render();}, 'favor-next':()=>{V.page++;B.render();},
    'toggle-favor-filters':()=>{V.favorFiltersOpen=!V.favorFiltersOpen;B.render();},
    'stat-view':button=>{if(!['trend','category','comparison'].includes(button.dataset.statView))return;V.statView=button.dataset.statView;B.render();$(`[data-stat-view="${V.statView}"]`).focus({preventScroll:true});},
    'reset-reminder-scope':()=>{V.reminderScope='all';V.reminderDay='';B.render();},
    'reset-favor-filters':()=>{Object.assign(V,{person:'',period:'all',direction:'',search:'',page:1});B.render();},
    'calendar-previous':()=>{if(V.reminderMonth>'1900-01'){V.reminderMonth=L.shiftMonth(V.reminderMonth,-1);V.reminderDay='';B.render();}},
    'calendar-next':()=>{if(V.reminderMonth<'9999-12'){V.reminderMonth=L.shiftMonth(V.reminderMonth,1);V.reminderDay='';B.render();}},
    'calendar-today':()=>{V.reminderMonth=L.localDate().slice(0,7);V.reminderDay='';B.render();},
    'toggle-reminder-calendar':()=>{V.calendarOpen=!V.calendarOpen;B.render();},
    'clear-reminder-day':()=>{V.reminderDay='';B.render();},
    'reminder-due':()=>{V.reminderTab='pending';V.reminderDay='';V.reminderScope=V.reminderScope==='due'?'all':'due';B.render();},
    'day-new-reminder':()=>openReminder(null,{date:V.reminderDay}),
    'export-favors':exportFavors,
    'export-calendar':()=>{
      const reminders=B.getState().reminders,pending=S.remindersWithStatus(reminders,L.localDate()).filter(item=>!item.done);
      if(!pending.length) {B.toast('暂无待办提醒可导出');return;}
      B.download(S.calendar(reminders),`拾记-提醒-${L.localDate()}.ics`,'text/calendar;charset=utf-8');B.toast('日历已下载，导入手机或电脑日历后可接收提醒');
    },
    'delete-favor':()=>requestDelete('favor',editingFavor),
    'delete-person':()=>requestDelete('person',editingPerson),
    'delete-reminder':()=>requestDelete('reminder',editingReminder)
  };
  document.addEventListener('click',event=>{
    const preset=event.target.closest('[data-date-preset]');if(preset){$('#reminder-kind').value=preset.dataset.datePreset==='结婚纪念日'?'结婚纪念日':'生日';$('#reminder-name').value=preset.dataset.datePreset==='结婚纪念日'?'父母结婚纪念日':'';$('#reminder-name').placeholder=preset.dataset.datePreset==='孩子生日'?'例如：朵朵生日':'例如：林晓生日';$('#reminder-repeat').value='yearly';$('#reminder-name').focus();return;}
    const closer=event.target.closest('[data-social-close]');if(closer){$('#'+closer.dataset.socialClose).close();return;}
    const button=event.target.closest('[data-action]');if(button&&actions[button.dataset.action]&&!button.disabled){try{actions[button.dataset.action](button);}catch(error){B.toast(error.message);}return;}
    const type=event.target.closest('[data-favor-type]');if(type){$('#favor-form').dataset.direction=type.dataset.favorType;document.querySelectorAll('[data-favor-type]').forEach(item=>{const active=item===type;item.classList.toggle('active',active);item.setAttribute('aria-pressed',String(active));});return;}
    const tab=event.target.closest('[data-social-tab]');if(tab){V.tab=tab.dataset.socialTab;B.render();return;}
    const category=event.target.closest('[data-project-category]');if(category){V.projectCategory=category.dataset.projectCategory;V.projectPage=1;B.render();return;}
    const direction=event.target.closest('[data-favor-direction]');if(direction){V.direction=direction.dataset.favorDirection;V.page=1;B.render();return;}
    const reminderTab=event.target.closest('[data-reminder-tab]');if(reminderTab){V.reminderTab=reminderTab.dataset.reminderTab;V.reminderPage=1;V.reminderDay='';B.render();return;}
    const calendarDay=event.target.closest('[data-calendar-day]');if(calendarDay){const mobile=mobileDates();V.reminderDay=mobile?calendarDay.dataset.calendarDay:V.reminderDay===calendarDay.dataset.calendarDay?'':calendarDay.dataset.calendarDay;V.reminderScope='all';V.calendarOpen=false;B.render();if(mobile)openDayDetails();return;}
    if(!event.target.closest('button,a')){const row=event.target.closest('[data-favor-id]');if(row)openFavor(row.dataset.favorId);}
  });
  document.addEventListener('change',event=>{
    if(['favor-person','favor-kind','favor-sync','favor-project'].includes(event.target.id)){favorFields();syncProjectDirection();}
    else if(event.target.id==='favor-project-filter'){V.project=event.target.value;V.direction='';V.page=1;B.render();}
    else if(event.target.id==='reminder-calendar'){if(event.target.value==='lunar'){const lunar=window.Lunar.fromSolar($('#reminder-date').value);if(lunar){$('#reminder-lunar-year').value=lunar.year;$('#reminder-lunar-month').value=lunar.month;$('#reminder-lunar-day').value=lunar.day;$('#reminder-lunar-leap').checked=lunar.leap;}}updateLunarFields();}
    else if(['reminder-date','reminder-lunar-year','reminder-lunar-month','reminder-lunar-day','reminder-lunar-leap'].includes(event.target.id))updateLunarFields();
    else if(event.target.id==='favor-person-filter'){V.person=event.target.value;V.page=1;B.render();}
    else if(event.target.id==='favor-period'){V.period=event.target.value;V.page=1;B.render();}
    else if(event.target.id==='reminder-person'){$('#reminder-new-person').hidden=event.target.value!=='__new';}
    else if(event.target.id==='anniversary-month'){try{S.monthGrid(event.target.value);V.reminderMonth=event.target.value;V.reminderDay='';B.render();}catch{B.toast('请选择有效月份');}}
    else if(event.target.id==='reminder-scope'){V.reminderScope=event.target.value;V.reminderDay='';B.render();}
  });
  document.addEventListener('submit',event=>{
    if(event.target.id==='favor-form'){event.preventDefault();saveFavor();}
    else if(event.target.id==='person-form'){event.preventDefault();savePerson();}
    else if(event.target.id==='reminder-form'){event.preventDefault();saveReminder();}
    else if(event.target.id==='project-form'){event.preventDefault();saveProject();}
  });
  function search(event){
    if(event.target.id==='contact-search'&&!event.isComposing){
      V.contactSearch=event.target.value;V.peoplePage=1;const position=event.target.selectionStart;
      B.render();const field=$('#contact-search');field?.focus({preventScroll:true});field?.setSelectionRange(position,position);return;
    }
    if(event.target.id!=='favor-search'||event.isComposing)return;
    V.search=event.target.value;V.page=1;clearTimeout(searchTimer);
    searchTimer=setTimeout(()=>{if(B.getView()!=='favors'||V.tab!=='records')return;const active=document.activeElement?.id==='favor-search',position=active?$('#favor-search').selectionStart:null;B.render();if(active){$('#favor-search').focus({preventScroll:true});if(position!==null)$('#favor-search').setSelectionRange(position,position);}},180);
  }
  document.addEventListener('input',search);document.addEventListener('compositionend',search);
  dialogIds.forEach(id=>$('#'+id).addEventListener('click',event=>{const dialog=$('#'+id);if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}));
  let displayedDate=L.localDate();
  function refreshDate() { const today=L.localDate(); if(today!==displayedDate&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,select,textarea')) { displayedDate=today;B.render(); } }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate();});
  setInterval(refreshDate,60000);
  window.SocialApp={openFavor,openReminder,openPerson,openDayDetails,requestDelete};
})();
