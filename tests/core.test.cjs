const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../core.js');

test('金额使用整数分，避免小数累计误差', () => {
  assert.equal(L.parseMoney('0.10') + L.parseMoney('0.20'), 30);
  assert.equal(L.parseMoney('12.3'), 1230);
  assert.equal(L.parseMoney('0001.01'), 101);
  assert.equal(L.parseMoney('99999999.99'), L.MAX_CENTS);
  assert.equal(L.parseMoney('0', true), 0);
});
test('拒绝空值、负数、指数、超额与多余小数位', () => {
  for (const value of ['', '0', '-1', '0.001', '1e3', 'Infinity', '1,000', '100000000', 'abc']) assert.throws(() => L.parseMoney(value));
});
test('日期校验覆盖闰年与不存在的日期', () => {
  assert.equal(L.validDate('2024-02-29'), true);
  for (const value of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-1', '1899-12-31']) assert.equal(L.validDate(value), false);
});
test('跨年切换月份', () => {
  assert.equal(L.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(L.shiftMonth('2026-01', -1), '2025-12');
});
test('示例数据按当前日期生成，不放入未来的记录', () => {
  const state = L.makeDemo('2026-12-03');
  assert.ok(state.entries.length > 0);
  assert.ok(state.entries.every(entry => entry.date <= '2026-12-03'));
  assert.equal(L.validateState(state).demo, true);
});
test('收入、支出、结余和分类金额保持一致', () => {
  const entries = L.monthEntries(L.makeDemo('2026-12-08').entries, '2026-12');
  const totals = L.totals(entries);
  assert.equal(totals.income, 800000);
  assert.equal(totals.balance, totals.income - totals.expense);
  assert.equal(L.categoryTotals(entries).reduce((sum, item) => sum + item.amount, 0), totals.expense);
  assert.equal(totals.count, 3);
  assert.equal(totals.expenseCount, 2);
});
test('备份导入导出往返保留所有账单与预算', () => {
  const state = L.makeDemo('2026-12-08');
  assert.deepEqual(L.validateState(JSON.parse(JSON.stringify(state))), state);
});
test('导入时拒绝重复编号和分类与类型不匹配', () => {
  const state = L.makeDemo('2026-12-08');
  state.entries.push({ ...state.entries[0] });
  assert.throws(() => L.validateState(state), /编号/);
  state.entries.pop();
  state.entries[0].type = state.entries[0].type==='income'?'expense':'income';
  assert.throws(() => L.validateState(state), /账单/);
});
test('导入时拒绝非法日期、浮点分与负数', () => {
  for (const change of [{date:'2026-02-30'}, {amount:1.5}, {amount:-1}, {account:'未知账户'}]) {
    const state = L.makeDemo('2026-12-08');
    Object.assign(state.entries[0], change);
    assert.throws(() => L.validateState(state));
  }
});
test('预算不能被无效值或超额分类预算污染', () => {
  const state = L.makeDemo('2026-12-08');
  state.budgets['2026-12'].total = 1;
  assert.throws(() => L.validateState(state), /分类预算/);
  state.budgets['2026-12'].total = NaN;
  assert.throws(() => L.validateState(state), /预算数据/);
});
test('CSV 支持中文、引号、换行，并避免备注被识别成公式', () => {
  const state = L.makeDemo('2026-12-08');
  state.entries[0].note = '=SUM(1,2)';
  assert.ok(L.csv(state.entries).startsWith('\uFEFF'));
  assert.ok(L.csv(state.entries).includes('"\'=SUM(1,2)"'));
  state.entries[0].note = '一杯"咖啡"\n和面包';
  assert.ok(L.csv(state.entries).includes('"一杯""咖啡""\n和面包"'));
});
test('空账本保持为空，不会被再次填充示例', () => {
  const state = L.validateState(L.makeEmpty());
  assert.deepEqual(state.entries, []);
  assert.equal(state.demo, false);
  assert.deepEqual(L.totals(state.entries), {income:0,expense:0,count:0,expenseCount:0,balance:0});
});

test('按需体验的示例保持精简，月初和跨年也不会增加历史流水', () => {
  for (const today of ['2026-12-01','2026-12-08','2026-12-31','2027-01-01','2028-02-29']) {
    const state=L.validateState(L.makeDemo(today));
    assert.equal(state.entries.length,3);
    assert.ok(state.entries.every(entry=>entry.date.startsWith(today.slice(0,7))&&entry.date<=today));
    assert.equal(state.favors.length,2);
    assert.equal(state.people.length,1);
    assert.equal(state.reminders.length,1);
    assert.equal(state.demo,true);
  }
});

test('旧版大示例与用户后来新增、修改的记录在升级时完整保留', () => {
  const legacy=L.clone(require('./fixtures/legacy-demo.json'));
  legacy.entries[0].note='我后来改过的房租';
  legacy.entries.push({...legacy.entries[0],id:'my-own-entry',amount:1234,note:'我自己的账单'});
  legacy.people[0].name='我自己的联系人';
  legacy.reminders[0].note='我自己填写的备忘';
  const upgraded=L.validateState(legacy);
  assert.equal(upgraded.version,L.VERSION);
  for(const field of ['entries','people','favors','budgets'])assert.deepEqual(upgraded[field],legacy[field]);
  legacy.reminders.forEach((item,index)=>{for(const [key,value] of Object.entries(item))assert.deepEqual(upgraded.reminders[index][key],value);});
});
