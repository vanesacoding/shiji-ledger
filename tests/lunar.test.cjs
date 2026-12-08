const test=require('node:test'),assert=require('node:assert/strict');
const Lunar=require('../lunar.js'),S=require('../social-core.js'),L=require('../core.js');
const birthday=(spec={month:1,day:1,leap:false},year=2026)=>({...S.demo('2026-12-08').reminders[0],date:Lunar.toSolar(spec,year),calendar:'lunar',lunar:spec});
test('农历识别包含春节、中秋与闰月，结果不受设备时区影响',()=>{
  for(const [date,year,month,day,leap] of [['2024-02-10',2024,1,1,false],['2025-01-29',2025,1,1,false],['2026-02-17',2026,1,1,false],['2026-09-25',2026,8,15,false],['2025-07-25',2025,6,1,true]]){const result=Lunar.fromSolar(date);assert.deepEqual([result.year,result.month,result.day,result.leap],[year,month,day,leap]);}
  assert.equal(Lunar.fromSolar('2026-02-30'),null);assert.equal(Lunar.fromSolar('2026-12-08').text,'十月三十');
});
test('农历生日每年按农历换算，不按去年的阳历月日重复',()=>{
  const original=birthday(),done=S.completeReminder(original,'2026-02-17',original.date);assert.equal(done.date,'2027-02-06');assert.equal(Lunar.fromSolar(done.date).text,'正月初一');assert.deepEqual(S.undoReminder(done),original);assert.throws(()=>S.completeReminder(done,'2026-02-17',original.date),/完成或改期/);
});
test('腊月生日正确投影到下一阳历年的一月',()=>{
  const original=birthday({month:12,day:1,leap:false},2025),date=Lunar.toSolar(original.lunar,2025);assert.equal(date,'2026-01-19');assert.equal(S.anniversaryMonth([original],'2026-01','2026-01-01')[0].date,date);const done=S.completeReminder(original,'2026-01-19');assert.equal(S.anniversaryMonth([done],'2026-01','2026-01-20')[0].done,true);
});
test('闰月优先取闰月，没有对应闰月时取同名普通月',()=>{
  const spec={month:6,day:1,leap:true};assert.equal(Lunar.toSolar(spec,2025),'2025-07-25');const next=Lunar.toSolar(spec,2026);assert.equal(Lunar.fromSolar(next).month,6);assert.equal(Lunar.fromSolar(next).leap,false);
});
test('农历三十遇小月取廿九，原始三十规则保持以便下一年恢复',()=>{
  const spec={month:12,day:30,leap:false};assert.equal(Lunar.toSolar(spec,2026),'2027-02-05');assert.equal(Lunar.fromSolar(Lunar.toSolar(spec,2026)).day,29);assert.equal(Lunar.fromSolar(Lunar.toSolar(spec,2029)).day,30);const reminder=birthday(spec,2026),done=S.completeReminder(reminder,reminder.date);assert.equal(done.lunar.day,30);
});
test('农历提醒备份往返保留历法，拒绝损坏的月日与阳历对应',()=>{
  const state=L.makeDemo('2026-12-08');state.reminders[0]=birthday();assert.deepEqual(L.validateState(JSON.parse(JSON.stringify(state))).reminders[0],state.reminders[0]);state.reminders[0].lunar.month=13;assert.throws(()=>L.validateState(state),/农历/);state.reminders[0]=birthday();state.reminders[0].date='2026-02-18';assert.throws(()=>L.validateState(state),/农历/);
});
test('农历导出使用真实日期列表，不错误使用阳历年度重复规则',()=>{
  const file=S.calendar([birthday()]);assert.match(file,/DTSTART:20260217T090000/);assert.match(file,/RDATE:20270206T090000/);assert.doesNotMatch(file,/RRULE:FREQ=YEARLY/);assert.match(file,/TRIGGER:-P7D/);
});
