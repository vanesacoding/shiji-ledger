const test=require('node:test'),assert=require('node:assert/strict');
const L=require('../core.js'),Lunar=require('../lunar.js'),Backup=require('../backup.js');
function sample(){
  const state=L.makeDemo('2026-12-08'),gift=state.favors[1];state.bookName='我的 CSV 账本';state.people[0].name="'林晓";
  gift.ledgerEntryId='gift-ledger';state.entries.push({id:'gift-ledger',date:gift.date,type:'expense',category:'social-give',amount:gift.amount,account:'现金',note:'咖啡杯，含运费\r\n备注有"引号"',createdAt:'2026-12-08T09:00:00Z'});
  const reminder=state.reminders[0],lunar=Lunar.fromSolar(reminder.date);reminder.calendar='lunar';reminder.lunar={month:lunar.month,day:lunar.day,leap:lunar.leap};reminder.syncLedger=true;
  state.budgets['2027-01']={total:0,categories:{}};return L.validateState(state);
}
function serialize(rows){return rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n');}

test('完整 CSV 备份往返保留流水、单方向项目、联系人、实物关联、农历与预算',()=>{
  const state=sample(),csv=Backup.toCsv(state);assert.ok(csv.startsWith('\uFEFF'));assert.deepEqual(Backup.fromCsv(csv),state);assert.ok(csv.includes('今年生日送礼'));assert.ok(csv.includes('农历'));
});

test('CSV 备注支持中文、逗号、双引号和换行，公式保护可以无损恢复',()=>{
  for(const note of ['=SUM(1,2)','\t@命令',"'=保留原来的引号","''连续引号",'  +危险开头','普通，备注\n含"引号"']){
    const state=sample();state.entries[0].note=note;const csv=Backup.toCsv(state);assert.equal(Backup.fromCsv(csv).entries[0].note,note);
    if(/^[\s]*[=+\-@]/.test(note))assert.ok(csv.includes('"\''+note.replaceAll('"','""')+'"'));
  }
});

test('空白账本和未估价礼物仍能从 CSV 恢复，不把空值变成零元礼物',()=>{
  assert.deepEqual(Backup.fromCsv(Backup.toCsv(L.makeEmpty())),L.makeEmpty());
  const state=sample();state.entries=state.entries.filter(item=>item.id!==state.favors[1].ledgerEntryId);state.favors[1].ledgerEntryId=null;state.favors[1].amount=null;
  assert.equal(Backup.fromCsv(Backup.toCsv(state)).favors[1].amount,null);
});

test('不把普通流水 CSV 当完整备份，也拒绝未闭合引号和未知列',()=>{
  assert.throws(()=>Backup.fromCsv(L.csv(sample().entries)),/完整 CSV/);
  for(const text of ['a,"未闭合','"a"x,b','a"b,c'])assert.throws(()=>Backup.parse(text),/引号/);
  assert.throws(()=>Backup.fromCsv('随意,表头\n1,2'),/完整 CSV/);
});

test('CSV 丢失联系人、项目方向不一致和重复账本信息不能部分恢复',()=>{
  const rows=Backup.parse(Backup.toCsv(sample())),header=rows[0],type=header.indexOf('记录类型'),direction=header.indexOf('方向');
  assert.throws(()=>Backup.fromCsv(serialize(rows.filter(row=>row[type]!=='联系人'))),/人情|联系人/);
  const conflict=rows.map(row=>[...row]);conflict.find(row=>row[type]==='主要项目')[direction]='收入';assert.throws(()=>Backup.fromCsv(serialize(conflict)),/方向/);
  assert.throws(()=>Backup.fromCsv(serialize([...rows,rows[1]])),/版本/);
});

test('CSV 中重复预算或损坏的关联礼物金额不允许静默覆盖',()=>{
  const rows=Backup.parse(Backup.toCsv(sample())),type=rows[0].indexOf('记录类型'),amount=rows[0].indexOf('金额（元）');
  assert.throws(()=>Backup.fromCsv(serialize([...rows,rows.find(row=>row[type]==='月度预算') ])),/重复/);
  rows.find(row=>row[type]==='人情'&&row[rows[0].indexOf('类型')]==='礼物')[amount]='';assert.throws(()=>Backup.fromCsv(serialize(rows)),/关联/);
});
