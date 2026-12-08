const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core.js'),S=require('../social-core.js');
const birthday=()=>({...L.makeDemo('2026-12-08').reminders[0]});
test('每年的纪念日在查看的年份圈出，完成不会抹掉当年日期',()=>{
  const item=S.completeReminder(birthday(),'2026-12-08','2026-12-11');
  const december=S.anniversaryMonth([item],'2026-12','2026-12-08');
  assert.equal(december[0].date,'2026-12-11');assert.equal(december[0].done,true);assert.equal(december[0].actionable,false);
  const next=S.anniversaryMonth([item],'2027-12','2026-12-08');
  assert.equal(next[0].done,false);assert.equal(next[0].actionable,true);
});
test('跨年、闰日、同日多个生日按实际月历展示',()=>{
  const leap={...birthday(),date:'2028-02-29',monthDay:'02-29'};
  assert.equal(S.anniversaryMonth([leap],'2027-02')[0].date,'2027-02-28');
  assert.equal(S.anniversaryMonth([leap],'2028-02')[0].date,'2028-02-29');
  assert.equal(S.anniversaryMonth([birthday(),{...birthday(),id:'second'}],'2026-12').length,2);
  assert.equal(S.anniversaryMonth([birthday()],'2027-01').length,0);
});
test('一次性纪念日不跨年，普通待办不混入纪念日日历',()=>{
  const once={...birthday(),repeat:'none'},todo={...birthday(),id:'todo',kind:'其他'};
  assert.equal(S.anniversaryMonth([once,todo],'2026-12').length,1);
  assert.equal(S.anniversaryMonth([once],'2027-12').length,0);
});
test('提前准备阈值、结婚纪念日和人情事项在备份往返后保留',()=>{
  const state=L.makeDemo('2026-12-08');
  state.reminders[0].kind='结婚纪念日';state.reminders[0].advanceDays=14;state.favors[0].occasion='纪念日';
  const restored=L.validateState(JSON.parse(JSON.stringify(state)));
  const event=S.anniversaryMonth(restored.reminders,'2026-12','2026-11-27').find(item=>item.id===state.reminders[0].id);
  assert.equal(event.due,true);assert.equal(event.remindOn,'2026-11-27');
  assert.equal(restored.favors[0].occasion,'纪念日');
});
test('预览未来年份不会提前完成或顺延当前待办',()=>{
  const original=birthday(),before=JSON.stringify(original);
  const future=S.anniversaryMonth([original],'2028-12','2026-12-08')[0];
  assert.equal(future.actionable,false);assert.equal(JSON.stringify(original),before);
});
