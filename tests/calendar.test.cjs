const test=require('node:test'),assert=require('node:assert/strict'),C=require('../calendar-tools.js'),S=require('../social-core.js'),L=require('../core.js');
test('日历快捷链接正确编码中文和特殊字符，不改变日期或提前提醒说明',()=>{
  const reminder={...S.demo('2026-12-08').reminders[0],title:'生日 & <准备>',note:'杯子\nA&B'};const google=new URL(C.google(reminder));assert.equal(google.origin,'https://calendar.google.com');assert.equal(google.searchParams.get('text'),reminder.title);assert.equal(google.searchParams.get('dates'),'20261211T090000/20261211T091500');assert.ok(google.searchParams.get('details').includes('提前 7 天'));const outlook=new URL(C.outlook(reminder));assert.equal(outlook.origin,'https://outlook.live.com');assert.equal(outlook.searchParams.get('startdt'),'2026-12-11T09:00:00');assert.equal(outlook.searchParams.get('subject'),reminder.title);
});
test('农历快捷链接只添加本次，不生成错误的阳历重复',()=>{
  const reminder={...S.demo('2026-12-08').reminders[0],calendar:'lunar'};const url=new URL(C.google(reminder));assert.equal(url.searchParams.has('recur'),false);assert.match(url.searchParams.get('details'),/只添加本次/);
});
test('录入时间按实际时间比较时区，同毫秒记录按加入顺序倒序',()=>{
  const rows=[{id:'utc',date:'2026-12-08',createdAt:'2026-12-08T02:00:00Z'},{id:'local',date:'2026-12-01',createdAt:'2026-12-08T09:00:00+08:00'},{id:'latest',date:'2026-11-01',createdAt:'2026-12-08T02:00:00Z'}];assert.deepEqual(L.sortEntries(rows).map(item=>item.id),['latest','utc','local']);assert.equal(rows[0].id,'utc');
});
