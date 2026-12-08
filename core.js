(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Ledger = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 3;
  const S = typeof module === 'object' && module.exports ? require('./social-core.js') : globalThis.Social;
  const MAX_CENTS = 9999999999;
  const CATEGORIES = [
    { id: 'food', name: '餐饮美食', icon: 'coffee', color: '#73927c', type: 'expense' },
    { id: 'home', name: '居家生活', icon: 'home', color: '#a9b99a', type: 'expense' },
    { id: 'shopping', name: '购物消费', icon: 'bag', color: '#c5ad90', type: 'expense' },
    { id: 'transport', name: '交通出行', icon: 'train', color: '#9eb8bd', type: 'expense' },
    { id: 'fun', name: '休闲娱乐', icon: 'sparkles', color: '#9da5c2', type: 'expense' },
    { id: 'learning', name: '学习成长', icon: 'book', color: '#cfb48c', type: 'expense' },
    { id: 'health', name: '医疗健康', icon: 'heart', color: '#bd9d9c', type: 'expense' },
    { id: 'other', name: '其他支出', icon: 'more', color: '#aeb6b0', type: 'expense' },
    { id: 'salary', name: '工资收入', icon: 'briefcase', color: '#73927c', type: 'income' },
    { id: 'bonus', name: '奖金红包', icon: 'gift', color: '#c5ad90', type: 'income' },
    { id: 'returns', name: '投资收益', icon: 'trend', color: '#9eb8bd', type: 'income' },
    { id: 'other-income', name: '其他收入', icon: 'coins', color: '#9da5c2', type: 'income' },
    { id: 'social-give', name: '人情送礼', icon: 'gift', color: '#c3b884', type: 'expense' },
    { id: 'social-receive', name: '人情收礼', icon: 'gift', color: '#a1ad97', type: 'income' }
  ];
  const ACCOUNTS = ['微信支付', '支付宝', '银行卡', '现金'];
  const DEFAULT_BUDGET = { total: 800000, categories: { food: 150000, home: 320000, shopping: 120000, transport: 50000, fun: 70000, learning: 40000, health: 30000, other: 20000 } };
  const clone = value => JSON.parse(JSON.stringify(value));
  const pad = value => String(value).padStart(2, '0');
  const localDate = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '9999-12-31') return false;
    const date = new Date(`${value}T12:00:00`);
    return !Number.isNaN(date.getTime()) && localDate(date) === value;
  }
  const validMonth = value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= '1900-01' && value <= '9999-12';
  function parseMoney(input, allowZero = false) {
    const value = String(input).trim();
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) throw new Error('请输入正确的金额，最多保留两位小数');
    const [whole, fraction = ''] = value.split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    if (!Number.isSafeInteger(cents) || cents > MAX_CENTS || (allowZero ? cents < 0 : cents <= 0)) throw new Error(allowZero ? '金额不能小于 0' : '金额需要大于 0');
    return cents;
  }
  function money(cents, digits = 2) {
    return (cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }
  function shiftMonth(month, offset) {
    const date = new Date(`${month}-01T12:00:00`);
    date.setMonth(date.getMonth() + offset);
    return localDate(date).slice(0, 7);
  }
  function monthEntries(entries, month) { return entries.filter(entry => entry.date.startsWith(month + '-')); }
  function sortEntries(entries) {
    const stamp=entry=>{const value=Date.parse(entry.createdAt);return Number.isFinite(value)?value:Date.parse(entry.date+'T12:00:00');};
    return entries.map((entry,index)=>({entry,index,time:stamp(entry)})).sort((a,b)=>b.time-a.time||b.index-a.index).map(item=>item.entry);
  }
  function totals(entries) {
    const result = { income: 0, expense: 0, count: entries.length, expenseCount: 0 };
    for (const entry of entries) { result[entry.type] += entry.amount; if (entry.type === 'expense') result.expenseCount++; }
    result.balance = result.income - result.expense;
    return result;
  }
  function categoryTotals(entries) {
    return CATEGORIES.filter(category => category.type === 'expense').map(category => ({ ...category,
      amount: entries.filter(entry => entry.type === 'expense' && entry.category === category.id).reduce((sum, entry) => sum + entry.amount, 0)
    })).sort((a, b) => b.amount - a.amount);
  }
  function makeEmpty() {
    return { version: VERSION, bookName: '我的账本', theme: 'sage', entries: [], budgets: {}, people: [], favors: [], favorProjects: [], reminders: [], demo: false };
  }
  function makeDemo(today = localDate()) {
    const state = makeEmpty();
    const month = today.slice(0, 7);
    const last = Number(today.slice(-2));
    const rows = [
      [1, 'expense', 'home', 280000, '本月房租', '银行卡'],
      [1, 'income', 'salary', 1850000, '认真工作的回报', '银行卡'],
      [1, 'expense', 'food', 2650, '一碗热乎的牛肉面', '微信支付'],
      [2, 'expense', 'food', 3850, '工作日的午饭', '微信支付'],
      [2, 'expense', 'transport', 600, '地铁通勤', '支付宝'],
      [2, 'expense', 'shopping', 28900, '给冬天添一件毛衣', '支付宝'],
      [3, 'expense', 'food', 3200, '楼下的家常菜', '微信支付'],
      [3, 'expense', 'home', 12860, '一周的水果和日用品', '支付宝'],
      [3, 'expense', 'transport', 1800, '下雨天打车回家', '微信支付'],
      [4, 'expense', 'food', 6800, '和朋友一起吃晚饭', '微信支付'],
      [4, 'expense', 'learning', 5900, '买一本想读的书', '支付宝'],
      [4, 'expense', 'food', 2200, '下午茶的小蛋糕', '微信支付'],
      [5, 'expense', 'fun', 8600, '周末看一场电影', '支付宝'],
      [5, 'expense', 'food', 12800, '周末慢慢吃早午餐', '微信支付'],
      [5, 'income', 'returns', 12680, '本月理财收益', '银行卡'],
      [5, 'expense', 'shopping', 15800, '一束花，和好心情', '微信支付'],
      [6, 'expense', 'food', 4500, '一顿简单的晚饭', '微信支付'],
      [6, 'expense', 'transport', 600, '地铁通勤', '支付宝'],
      [6, 'expense', 'health', 3800, '常备的维生素', '支付宝'],
      [7, 'expense', 'food', 2850, '午餐：照烧鸡肉饭', '微信支付'],
      [7, 'expense', 'home', 9900, '换一盏温暖的台灯', '支付宝'],
      [7, 'expense', 'fun', 2500, '喜欢的音乐，续费了', '支付宝'],
      [8, 'expense', 'food', 2200, '午后的一杯咖啡', '微信支付'],
      [8, 'expense', 'food', 3600, '认真吃一顿午饭', '微信支付'],
      [8, 'expense', 'transport', 600, '地铁通勤', '支付宝']
    ];
    state.entries = rows.filter(row => row[0] <= last).map((row, index) => ({ id: `demo-${index}`, date: `${month}-${pad(row[0])}`, type: row[1], category: row[2], amount: row[3], note: row[4], account: row[5], createdAt: `${month}-${pad(row[0])}T${pad(9 + index % 10)}:30:00` }));
    const previous = shiftMonth(month, -1);
    state.entries.push(
      { id: 'demo-previous-1', date: previous + '-01', type: 'income', category: 'salary', amount: 1850000, note: '上月工资', account: '银行卡', createdAt: previous + '-01T10:00:00' },
      { id: 'demo-previous-2', date: previous + '-02', type: 'expense', category: 'home', amount: 280000, note: '上月房租', account: '银行卡', createdAt: previous + '-02T10:00:00' },
      { id: 'demo-previous-3', date: previous + '-03', type: 'expense', category: 'food', amount: 138900, note: '上月餐饮汇总（示例）', account: '微信支付', createdAt: previous + '-03T10:00:00' },
      { id: 'demo-previous-4', date: previous + '-05', type: 'expense', category: 'shopping', amount: 76500, note: '上月购物汇总（示例）', account: '支付宝', createdAt: previous + '-05T10:00:00' }
    );
    state.budgets[month] = clone(DEFAULT_BUDGET);
    state.budgets[month].categories['social-give'] = 0;
    Object.assign(state,S.demo(today));
    state.demo = true;
    return state;
  }
  function validateState(input) {
    if (!input || ![1,2,VERSION].includes(input.version) || !Array.isArray(input.entries) || input.entries.length > 50000) throw new Error('这不是受支持的拾记备份文件');
    const result = makeEmpty();
    if (typeof input.bookName !== 'string' || !input.bookName.trim() || input.bookName.length > 20) throw new Error('账本名称无效');
    result.bookName = input.bookName.trim();
    result.theme = ['sage', 'blue', 'sand'].includes(input.theme) ? input.theme : 'sage';
    result.demo = input.demo === true;
    const ids = new Set();
    result.entries = input.entries.map(entry => {
      if (!entry || typeof entry.id !== 'string' || !entry.id || entry.id.length > 100 || ids.has(entry.id)) throw new Error('账单编号无效或重复');
      ids.add(entry.id);
      const category = CATEGORIES.find(item => item.id === entry.category);
      if (!category || category.type !== entry.type || !Number.isSafeInteger(entry.amount) || entry.amount <= 0 || entry.amount > MAX_CENTS || !validDate(entry.date) || !ACCOUNTS.includes(entry.account) || typeof entry.note !== 'string' || entry.note.length > 100) throw new Error('备份中有格式不正确的账单');
      return { id: entry.id, type: entry.type, category: entry.category, amount: entry.amount, date: entry.date, account: entry.account, note: entry.note, createdAt: typeof entry.createdAt === 'string' ? entry.createdAt.slice(0, 40) : entry.date + 'T12:00:00' };
    });
    if (!input.budgets || typeof input.budgets !== 'object' || Array.isArray(input.budgets)) throw new Error('预算数据无效');
    for (const [month, budget] of Object.entries(input.budgets)) {
      if (!validMonth(month) || !budget || !Number.isSafeInteger(budget.total) || budget.total < 0 || budget.total > MAX_CENTS || !budget.categories || typeof budget.categories !== 'object' || Array.isArray(budget.categories)) throw new Error('预算数据无效');
      const categories = {};
      for (const category of CATEGORIES.filter(item => item.type === 'expense')) {
        const amount = budget.categories[category.id] ?? 0;
        if (!Number.isSafeInteger(amount) || amount < 0 || amount > MAX_CENTS) throw new Error('分类预算金额无效');
        categories[category.id] = amount;
      }
      if (Object.values(categories).reduce((sum, amount) => sum + amount, 0) > budget.total) throw new Error('分类预算合计不能超过月度总预算');
      result.budgets[month] = { total: budget.total, categories };
    }
    const socialInput=input.version===1 ? (input.demo===true?S.demo():{people:[],favors:[],reminders:[]}) : input;
    Object.assign(result,S.validate(socialInput,validDate,result.entries));
    return result;
  }
  function csv(entries) {
    const cell = value => {
      let text = String(value);
      if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const header = ['日期', '类型', '分类', '金额（元）', '备注'];
    return '\uFEFF' + [header, ...entries.map(entry => [entry.date, entry.type === 'expense' ? '支出' : '收入', CATEGORIES.find(category => category.id === entry.category).name, (entry.amount / 100).toFixed(2), entry.note])].map(row => row.map(cell).join(',')).join('\r\n');
  }
  return { VERSION, MAX_CENTS, CATEGORIES, ACCOUNTS, DEFAULT_BUDGET, clone, pad, localDate, validDate, validMonth, parseMoney, money, shiftMonth, monthEntries, sortEntries, totals, categoryTotals, makeEmpty, makeDemo, validateState, csv };
});
