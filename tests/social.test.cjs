const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core.js'),S=require('../social-core.js');
const sample=()=>L.validateState(L.clone(require('./fixtures/legacy-demo.json')));

test('旧版私人账本升级时不注入联系人、示例人情或提醒',()=>{
  const old={version:1,bookName:'旧账本',theme:'sage',entries:sample().entries,budgets:{},demo:false};
  const upgraded=L.validateState(old);
  assert.equal(upgraded.version,L.VERSION);assert.equal(upgraded.entries.length,old.entries.length);
  assert.deepEqual(upgraded.people,[]);assert.deepEqual(upgraded.reminders,[]);assert.deepEqual(upgraded.favors,[]);
});
test('旧版演示账本升级带有明确演示身份的新模块',()=>{
  const old={version:1,bookName:'示例',theme:'sage',entries:[],budgets:{},demo:true};
  const upgraded=L.validateState(old);assert.ok(upgraded.favors.length);assert.ok(upgraded.reminders.length);assert.equal(upgraded.demo,true);
});
test('未估价实物保留为 null，收送汇总不把它当现金',()=>{
  const stats=S.favorTotals(sample().favors);
  assert.equal(stats.received,130000);assert.equal(stats.given,192000);assert.equal(stats.unvalued,1);assert.equal(stats.difference,-62000);
  assert.equal(stats.receivedCount,3);assert.equal(stats.givenCount,3);
});
test('独立人情不会修改日常收支汇总',()=>{
  const state=sample(),before=L.totals(state.entries);
  state.favors[0].amount=88888;
  assert.deepEqual(L.totals(L.validateState(state).entries),before);
});
test('人情必须关联存在的联系人，联系人编号不可重复',()=>{
  const state=sample();state.favors[0].personId='missing';assert.throws(()=>L.validateState(state),/人情/);
  const duplicate=sample();duplicate.people.push({...duplicate.people[0]});assert.throws(()=>L.validateState(duplicate),/联系人/);
});
test('礼金必须有正金额，实物礼物必须有名称',()=>{
  const state=sample();state.favors[0].amount=null;assert.throws(()=>L.validateState(state),/人情/);
  const gift=sample();gift.favors[1].description='';assert.throws(()=>L.validateState(gift),/人情/);
});
test('备份包含联系人、人情、提醒及年度完成记录',()=>{
  const state=sample();state.reminders[0]=S.completeReminder(state.reminders[0],'2026-12-08');
  assert.deepEqual(L.validateState(JSON.parse(JSON.stringify(state))),state);
});
test('关联收支金额必须与人情一致，避免双重或失联账单',()=>{
  const state=sample(),favor=state.favors[0];favor.ledgerEntryId='linked-1';
  state.entries.push({id:'linked-1',type:'income',category:'social-receive',amount:favor.amount,date:favor.date,account:'微信支付',note:'关联人情',createdAt:favor.date});
  assert.equal(L.validateState(state).favors[0].ledgerEntryId,'linked-1');
  state.entries.at(-1).amount++;assert.throws(()=>L.validateState(state),/关联/);
});
test('提前提醒在阈值当天生效，逾期事项不会消失',()=>{
  const reminder={...sample().reminders[0],date:'2026-12-11',advanceDays:3};
  assert.equal(S.remindersWithStatus([reminder],'2026-12-07')[0].due,false);
  assert.equal(S.remindersWithStatus([reminder],'2026-12-08')[0].due,true);
  const overdue=S.remindersWithStatus([reminder],'2026-12-20')[0];assert.equal(overdue.overdue,true);assert.equal(overdue.days,-9);
});
test('一次性提醒完成后退出待办，撤销可以恢复',()=>{
  const reminder={...sample().reminders[0],repeat:'none'};
  const done=S.completeReminder(reminder,'2026-12-08');assert.equal(S.remindersWithStatus([done],'2026-12-12')[0].done,true);
  assert.deepEqual(S.undoReminder(done),reminder);
});
test('年度提醒完成后顺延，跨年与逾期补做不会反复创建旧事项',()=>{
  const reminder={...sample().reminders[0],date:'2025-12-11',monthDay:'12-11'};
  const result=S.completeReminder(reminder,'2026-12-20');assert.equal(result.date,'2027-12-11');assert.deepEqual(result.completedDates,['2025-12-11']);
  assert.deepEqual(S.undoReminder(result),reminder);
});
test('2 月 29 日在平年按 2 月 28 日，并保留原始月日',()=>{
  assert.equal(S.dateInYear('02-29',2027),'2027-02-28');assert.equal(S.dateInYear('02-29',2028),'2028-02-29');
  const reminder={...sample().reminders[0],date:'2024-02-29',monthDay:'02-29'};
  const next=S.completeReminder(reminder,'2026-12-08');assert.equal(next.date,'2027-02-28');assert.equal(next.monthDay,'02-29');
  assert.equal(S.completeReminder(next,'2027-02-28').date,'2028-02-29');
});

test('月历周一开头，完整保留当月日期并填齐周末空位',()=>{
  const december=S.monthGrid('2026-12');
  assert.equal(december.length,35);assert.equal(december[0],null);
  assert.equal(december[1],'2026-12-01');assert.equal(december[31],'2026-12-31');
  assert.equal(december.filter(Boolean).length,31);assert.deepEqual(december.slice(32),[null,null,null]);
  const sundayStart=S.monthGrid('2026-02');
  assert.equal(sundayStart.length,35);assert.equal(sundayStart[6],'2026-02-01');
  assert.equal(sundayStart.filter(Boolean).length,28);
});

test('月历兼容闰月、整四周和跨六周的月份',()=>{
  assert.ok(S.monthGrid('2024-02').includes('2024-02-29'));
  assert.deepEqual(S.monthGrid('2021-02'),Array.from({length:28},(_,i)=>'2021-02-'+String(i+1).padStart(2,'0')));
  const sixWeeks=S.monthGrid('2026-08');assert.equal(sixWeeks.length,42);assert.equal(sixWeeks[35],'2026-08-31');
});

test('月历拒绝无效月份，并支持日期范围的两端',()=>{
  for(const value of [null,202612,'2026-2','2026-00','2026-13','2026-02-01','1899-12','10000-01']) assert.throws(()=>S.monthGrid(value),/月份无效/);
  assert.equal(S.monthGrid('1900-01')[0],'1900-01-01');
  assert.equal(S.monthGrid('9999-12').filter(Boolean).at(-1),'9999-12-31');
});

test('过时的年度完成操作不能把下年的提醒再次顺延',()=>{
  const original=sample().reminders[0],snapshot=L.clone(original);
  const done=S.completeReminder(original,'2026-12-08',original.date);
  assert.equal(done.date,'2027-12-11');
  assert.throws(()=>S.completeReminder(done,'2026-12-08',original.date),/已完成或改期/);
  assert.deepEqual(original,snapshot);assert.deepEqual(done.completedDates,['2026-12-11']);
  assert.equal(done.personId,original.personId);assert.equal(done.note,original.note);
});

test('重复完成一次性事项或提交已经改期的提醒都会被拒绝',()=>{
  const original={...sample().reminders[0],repeat:'none'};
  const done=S.completeReminder(original,'2026-12-08',original.date);
  assert.throws(()=>S.completeReminder(done,'2026-12-08',original.date),/已完成或改期/);
  const changed={...original,date:'2026-12-12',monthDay:'12-12'};
  assert.throws(()=>S.completeReminder(changed,'2026-12-08',original.date),/已完成或改期/);
});

test('撤销只接受当前最新的完成记录，避免撤销另一个年份',()=>{
  const original=sample().reminders[0];
  const first=S.completeReminder(original,'2026-12-08',original.date);
  const second=S.completeReminder(first,'2027-12-11',first.date);
  assert.throws(()=>S.undoReminder(second,original.date),/完成记录已更新/);
  assert.deepEqual(S.undoReminder(second,first.date),first);
  assert.deepEqual(S.undoReminder(first,original.date),original);
  assert.deepEqual(second.completedDates,['2026-12-11','2027-12-11']);
});
test('提醒拒绝非法完成日期、无效关联与篡改的年度日期',()=>{
  for(const patch of [{completedDates:['bad']},{personId:'missing'},{date:'2026-12-12',monthDay:'12-11'}]) {
    const state=sample();Object.assign(state.reminders[0],patch);assert.throws(()=>L.validateState(state));
  }
});
test('日历导出包含年度规则、提前闹钟，不导出已完成的一次性事项',()=>{
  const state=sample(),done=S.completeReminder({...state.reminders[0],id:'done',repeat:'none'},'2026-12-08');
  const ics=S.calendar([...state.reminders,done],new Date('2026-12-08T00:00:00Z'));
  assert.ok(ics.includes('BEGIN:VCALENDAR\r\nVERSION:2.0'));assert.ok(ics.includes('RRULE:FREQ=YEARLY'));assert.ok(ics.includes('TRIGGER:-P7D'));assert.ok(!ics.includes('UID:done@'));
  assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,3);
});
test('日历文本防换行注入，UTF-8 每行不超过 75 字节且不破坏中文',()=>{
  const reminder={...sample().reminders[0],title:'这是很长的中文提醒'.repeat(12),note:'说明\nBEGIN:VEVENT;恶意,文本\\结束'};
  const ics=S.calendar([reminder]);
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));
  assert.equal((ics.match(/\r\nBEGIN:VEVENT/g)||[]).length,1);
  assert.ok(ics.replace(/\r\n /g,'').includes('SUMMARY:'+reminder.title));
  assert.ok(ics.includes('\\nBEGIN:VEVENT\\;'));
});
