const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const L=require('../core.js'),S=require('../social-core.js'),Lunar=require('../lunar.js');
function app(view='favors'){
  let state=L.validateState(L.makeDemo('2026-12-08')),sequence=0;const nodes=new Map(),handlers={},toasts=[];
  class Element{
    constructor(id){this.id=id;this.value='';this.dataset={};this.hidden=false;this.checked=false;this.disabled=false;this.open=false;this.textContent='';this.classList={toggle(){}};}
    set innerHTML(html){this.html=html;const options=[...html.matchAll(/<option\b([^>]*)>/g)];if(options.length){const option=options.find(item=>/\bselected\b/.test(item[1]))||options[0];this.value=option[1].match(/value="([^"]*)"/)?.[1]||'';}}
    get innerHTML(){return this.html||'';}
    reset(){} addEventListener(){} setAttribute(){} focus(){} setSelectionRange(){} showModal(){this.open=true;}close(){this.open=false;}
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
  const types=['given','received'].map(value=>{const node=new Element('type-'+value);node.dataset.favorType=value;return node;});
  const document={body:{insertAdjacentHTML(){}},querySelector(selector){if(selector==='dialog[open]')return [...nodes.values()].find(node=>node.open)||null;return selector.startsWith('#')?get(selector.slice(1)):null;},querySelectorAll(selector){return selector==='[data-favor-type]'?types:[];},addEventListener(name,handler){(handlers[name]??=[]).push(handler);}};
  const V={tab:'records',project:'',projectCategory:'',reminderTab:'dates',reminderDay:''};
  const context={document,crypto:{randomUUID:()=>'test-'+String(++sequence)},setInterval(){},setTimeout(){},clearTimeout(){},icon:()=>'',window:{Ledger:L,Social:S,Lunar,UI:{esc:String},SocialView:V,matchMedia:()=>({matches:false}),addEventListener(){},BookApp:{getState:()=>state,getView:()=>view,isWritable:()=>true,persist(next){state=L.validateState(next);},render(){},toast(message){toasts.push(message);},confirmAction(){}}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../social.js'),'utf8'),context);
  const event=(name,target)=>handlers[name]?.forEach(fn=>fn({target,preventDefault(){}}));
  const action=(name,id,occurrence)=>{const target={dataset:{action:name,id,occurrence},closest(selector){return selector==='[data-action]'?this:null;}};event('click',target);};
  return {get,state:()=>state,V,toasts,api:context.window.SocialApp,change:id=>event('change',get(id)),submit:id=>event('submit',get(id)),action};
}

test('提醒勾选同时记账只保存偏好，不把礼物预算提前计入支出',()=>{
  const a=app('reminders'),before=L.totals(a.state().entries);a.api.openReminder(a.state().reminders[0].id);a.get('reminder-sync').checked=true;a.submit('reminder-form');
  assert.equal(a.state().reminders[0].syncLedger,true);assert.deepEqual(L.totals(a.state().entries),before);assert.equal(a.state().reminders[0].budget,30000);assert.deepEqual(a.toasts,['日期与提醒已保存']);
});

test('从提醒记实物送礼默认带入记账偏好，只按实际金额记一笔并完成本次提醒',()=>{
  const a=app('reminders'),reminder=a.state().reminders[0];reminder.syncLedger=true;const count=a.state().entries.length,occurrence=reminder.date;
  a.action('reminder-gift',reminder.id,occurrence);assert.equal(a.get('favor-sync').checked,true);assert.equal(a.get('favor-sync-row').hidden,false);assert.equal(a.get('favor-amount').value,'');
  a.get('favor-description').value='生日咖啡杯';a.submit('favor-form');assert.equal(a.state().entries.length,count);assert.match(a.get('favor-error').textContent,/实际金额/);
  a.get('favor-amount').value='129.90';a.submit('favor-form');assert.equal(a.state().entries.length,count+1,a.get('favor-error').textContent);const favor=a.state().favors.at(-1),entry=a.state().entries.find(item=>item.id===favor.ledgerEntryId);
  assert.equal(favor.form,'gift');assert.equal(favor.direction,'given');assert.equal(entry.amount,12990);assert.equal(a.state().entries.length,count+1);assert.equal(a.state().reminders[0].completedDates.filter(date=>date===occurrence).length,1);
  a.action('reminder-gift',reminder.id,occurrence);assert.equal(a.state().entries.length,count+1);assert.match(a.toasts.at(-1),/完成或改期/);
});

test('勾选带记账的提醒完成按钮也先填实际送礼金额，取消不会完成或入账',()=>{
  const a=app('reminders'),reminder=a.state().reminders[0];reminder.syncLedger=true;const before=L.clone(a.state());
  a.action('complete-reminder',reminder.id,reminder.date);assert.equal(a.get('favor-dialog').open,true);assert.deepEqual(a.state(),before);a.get('favor-dialog').close();assert.deepEqual(a.state(),before);
});

test('选主要项目后自动锁定收送方向，提交篡改方向被拒绝，重新选择后正常保存',()=>{
  const a=app();a.state().favorProjects.push({id:'my-wedding',name:'2024我结婚',category:'wedding',direction:'received',date:'2024-05-01',note:''});a.V.project='my-wedding';a.api.openFavor();
  assert.equal(a.get('favor-form').dataset.direction,'received');assert.equal(a.get('favor-direction-switch').hidden,true);assert.match(a.get('favor-project-direction').textContent,/只记收入/);assert.equal(a.get('favor-sync-row').hidden,false);
  a.get('favor-person').value=a.state().people[0].id;a.get('favor-amount').value='500';a.get('favor-form').dataset.direction='given';const before=a.state().favors.length;a.submit('favor-form');assert.equal(a.state().favors.length,before);assert.match(a.get('favor-error').textContent,/方向/);
  a.change('favor-project');a.submit('favor-form');assert.equal(a.state().favors.length,before+1);assert.equal(a.state().favors.at(-1).direction,'received');assert.equal(a.state().favors.at(-1).projectId,'my-wedding');
});
