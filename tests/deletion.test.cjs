const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../core.js'),S=require('../social-core.js');
const sample=()=>L.makeDemo('2026-12-08');

test('删除单笔流水只改变该笔记录，不修改传入账本或其他模块',()=>{
  const state=sample(),before=L.clone(state),id=state.entries[0].id;
  const next=L.validateState(L.removeRecord(state,'entry',id));
  assert.equal(next.entries.length,state.entries.length-1);
  assert.ok(next.entries.every(item=>item.id!==id));
  for(const field of ['people','favors','reminders','budgets'])assert.deepEqual(next[field],state[field]);
  assert.deepEqual(state,before);
});

test('从流水或人情入口删除已关联礼金，都同步移除配对记录且不影响其他账',()=>{
  for(const kind of ['entry','favor']){
    const state=sample(),favor=state.favors[0];
    favor.ledgerEntryId='linked-gift';
    state.entries.push({id:favor.ledgerEntryId,type:'income',category:'social-receive',amount:favor.amount,date:favor.date,account:'微信支付',note:'关联礼金',createdAt:favor.date+'T12:00:00'});
    const before=L.validateState(state),next=L.validateState(L.removeRecord(before,kind,kind==='entry'?favor.ledgerEntryId:favor.id));
    assert.ok(next.entries.every(item=>item.id!==favor.ledgerEntryId));
    assert.ok(next.favors.every(item=>item.id!==favor.id));
    assert.equal(next.entries.length,3);assert.equal(next.favors.length,1);
    assert.deepEqual(next.people,before.people);assert.deepEqual(next.reminders,before.reminders);
    assert.equal(before.entries.length,4);assert.equal(before.favors.length,2);
  }
});

test('删除重复提醒会移除整个提醒，已记录的人情和流水不受影响',()=>{
  const state=sample();state.reminders[0]=S.completeReminder(state.reminders[0],'2026-12-08');
  const next=L.validateState(L.removeRecord(state,'reminder',state.reminders[0].id));
  assert.deepEqual(next.reminders,[]);
  assert.deepEqual(next.favors,state.favors);assert.deepEqual(next.entries,state.entries);assert.deepEqual(next.people,state.people);
});

test('联系人存在人情或提醒关联时不允许删除，解除后可以删除',()=>{
  for(const remaining of ['favors','reminders']){
    const state=sample();state[remaining==='favors'?'reminders':'favors']=[];
    const before=L.clone(state);
    assert.throws(()=>L.removeRecord(state,'person',state.people[0].id),/关联/);
    assert.deepEqual(state,before);
  }
  const state=sample();state.favors=[];state.reminders=[];
  assert.deepEqual(L.validateState(L.removeRecord(state,'person',state.people[0].id)).people,[]);
});

test('有记录的项目不允许删除，移出记录后只删除该项目',()=>{
  const state=sample();state.favors.forEach(item=>item.projectId=null);state.favorProjects=[{id:'project-demo',name:'孩子满月',category:'parenting',direction:'received',date:'',note:''}];state.favors[0].projectId='project-demo';
  const before=L.clone(state);assert.throws(()=>L.removeRecord(state,'project','project-demo'),/移出/);assert.deepEqual(state,before);
  state.favors[0].projectId=null;
  const next=L.validateState(L.removeRecord(state,'project','project-demo'));
  assert.deepEqual(next.favorProjects,[]);assert.deepEqual(next.favors,state.favors);
});

test('失效编号和未知类型不会静默删除或改变账本',()=>{
  const state=sample(),before=L.clone(state);
  assert.throws(()=>L.removeRecord(state,'entry','missing'),/不存在/);
  assert.throws(()=>L.removeRecord(state,'unknown','demo-0'),/未知/);
  assert.throws(()=>L.removeRecord(state,'__proto__','demo-0'),/未知/);
  assert.deepEqual(state,before);
});
