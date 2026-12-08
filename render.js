(function () {
  'use strict';
  const L = window.Ledger;
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const currency = amount => `<span class="currency">¥</span>${L.money(amount)}`;
  const category = id => L.CATEGORIES.find(item => item.id === id);
  const categoryIcon = item => `<span class="category-icon" style="--category:${item.color}">${icon(item.icon)}</span>`;
  const getBudget = (state, month) => state.budgets[month] || { total:0, categories:{} };
  const sortEntries = entries => [...entries].sort((a,b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const percent = (amount,total) => total > 0 ? Math.round(amount / total * 100) : 0;
  const track = (amount,total,color = '') => `<div class="progress-track"><div class="progress-fill ${total > 0 && amount > total ? 'over' : ''}" style="--progress:${Math.min(percent(amount,total),100)}%;${color ? `background:${color}` : ''}"></div></div>`;
  const empty = (title = '暂无账单', description = '点击“记一笔”新增收支。', action = true) => `<div class="empty-state">${icon('book')}<h3>${title}</h3><p>${description}</p>${action ? `<button class="button primary" data-action="new-entry">${icon('plus')}记一笔</button>` : ''}</div>`;
  function comparison(current, previous, label) {
    if (!previous) return current ? '上月无同期数据' : '等待第一笔记录';
    const rate = (current - previous) / previous * 100;
    return `${label} ${rate > 0 ? '↑' : rate < 0 ? '↓' : '→'} ${Math.abs(rate).toFixed(1)}%`;
  }
  function summary(state, month) {
    const entries = L.monthEntries(state.entries, month);
    const stats = L.totals(entries);
    const today = L.localDate();
    const current = month === today.slice(0,7);
    const days = current ? Number(today.slice(-2)) : new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
    const previousEntries = L.monthEntries(state.entries, L.shiftMonth(month,-1)).filter(entry => !current || Number(entry.date.slice(-2)) <= days);
    const previous = L.totals(previousEntries);
    const label = current ? '较上月同期' : '较上月';
    return `<div class="summary-grid">
      <article class="summary-card"><div class="summary-label">${icon('downLeft')}本月收入</div><div class="summary-amount">${currency(stats.income)}</div><div class="summary-foot"><span>已记录的收入</span><span class="value">${comparison(stats.income,previous.income,label)}</span></div></article>
      <article class="summary-card featured"><div class="summary-label">${icon('upRight')}本月支出</div><span class="card-decoration">${icon('leaf')}</span><div class="summary-amount">${currency(stats.expense)}</div><div class="summary-foot"><span>共 ${stats.expenseCount} 笔 · 日均 ¥${L.money(Math.round(stats.expense/days))}</span><span class="value">${comparison(stats.expense,previous.expense,label)}</span></div></article>
      <article class="summary-card"><div class="summary-label">${icon('wallet')}本月结余</div><div class="summary-amount">${currency(stats.balance)}</div><div class="summary-foot"><span>收入 − 支出</span><span class="value">${stats.income ? `结余率 ${percent(stats.balance,stats.income)}%` : '收入 − 支出'}</span></div></article>
    </div>`;
  }
  function trend(entries, month) {
    const today = L.localDate();
    const end = month === today.slice(0,7) ? Number(today.slice(-2)) : new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
    const start = Math.max(1,end-6);
    const dates = Array.from({length:end-start+1},(_,index) => `${month}-${L.pad(start+index)}`);
    const amounts = dates.map(date => entries.filter(entry => entry.date === date && entry.type === 'expense').reduce((sum,entry) => sum+entry.amount,0));
    const max = Math.max(...amounts,10000);
    const magnitude = 10 ** Math.floor(Math.log10(max / 3));
    const step = [1,2,2.5,5,10].find(value => value*magnitude >= max/3) * magnitude;
    const scaleMax = step*3;
    const left = 46, right = 620, top = 14, bottom = 155;
    const points = amounts.map((amount,index) => ({ x:dates.length === 1 ? (left+right)/2 : left+index*(right-left)/(dates.length-1), y:bottom-amount/scaleMax*(bottom-top), amount, date:dates[index] }));
    let path = `M${points[0].x},${points[0].y}`;
    for (let index=1; index<points.length; index++) { const a=points[index-1], b=points[index], mid=(a.x+b.x)/2; path+=` C${mid},${a.y} ${mid},${b.y} ${b.x},${b.y}`; }
    const area = `${path} L${points.at(-1).x},${bottom} L${points[0].x},${bottom} Z`;
    const sum = amounts.reduce((a,b) => a+b,0);
    return `<article class="panel"><div class="panel-head"><h2>支出趋势</h2><span class="hint">${dates[0].slice(5).replace('-','/')} — ${dates.at(-1).slice(5).replace('-','/')}</span></div><div class="trend-meta"><span class="legend-dot"></span><span>每日支出</span><span class="average">近 ${dates.length} 天日均 <strong>¥${L.money(Math.round(sum/dates.length))}</strong></span></div><div class="trend-chart">
      <svg viewBox="0 0 640 191" role="img" aria-labelledby="trend-title"><title id="trend-title">最近 ${dates.length} 天的每日支出：${points.map(point => `${point.date}，${L.money(point.amount)}元`).join('；')}</title><defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity=".3"/><stop offset="100%" stop-color="var(--accent)" stop-opacity=".025"/></linearGradient></defs>
      ${[0,1,2,3].map(index => { const y=bottom-index*(bottom-top)/3; return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#e9eee3" stroke-dasharray="3 5"/><text class="chart-axis" x="${left-12}" y="${y+3}" text-anchor="end">${L.money(step*index,0)}</text>`; }).join('')}
      <path d="${area}" fill="url(#trend-fill)"/><path d="${path}" fill="none" stroke="var(--green)" stroke-width="2.2" stroke-linecap="round"/>
      ${points.map((point,index) => `<circle class="trend-point" cx="${point.x}" cy="${point.y}" r="${index === points.length-1 ? 4 : 3}" fill="${index === points.length-1 ? 'var(--green)' : 'white'}" stroke="var(--green)" stroke-width="1.7"><title>${point.date}：¥${L.money(point.amount)}</title></circle><text class="chart-axis" x="${point.x}" y="179" text-anchor="middle">${point.date.slice(5).replace('-','/')}</text>`).join('')}
      </svg></div></article>`;
  }
  function distribution(entries) {
    const stats = L.totals(entries);
    let groups = L.categoryTotals(entries).filter(item => item.amount>0);
    if (groups.length>5) groups = [...groups.slice(0,4),{ id:'combined', name:'其他分类', color:'#bdc3b3', amount:groups.slice(4).reduce((sum,item) => sum+item.amount,0) }];
    let stop = 0;
    const background = groups.map(item => { const start = stop; stop+=item.amount/stats.expense*100; return `${item.color} ${start}% ${stop}%`; }).join(',');
    return `<article class="panel"><div class="panel-head"><h2>支出分类</h2><a href="#transactions" class="text-button">查看明细${icon('arrow')}</a></div>${groups.length ? `<div class="category-chart"><div class="donut" role="img" aria-label="${esc(groups.map(item => `${item.name} ${percent(item.amount,stats.expense)}%`).join('，'))}" style="background:conic-gradient(${background})"><div class="donut-label"><span>本月共记录</span><strong>${stats.expenseCount} <small>笔支出</small></strong></div></div><div class="category-legend">${groups.map(item => `<div><span class="legend-dot" style="background:${item.color}"></span><span class="category-name">${item.name}</span><span class="category-value">${L.money(item.amount)}</span><span class="category-percent">${percent(item.amount,stats.expense)}%</span></div>`).join('')}</div></div>` : `<div class="no-chart">第一笔支出后，这里会出现你的消费分布。</div>`}</article>`;
  }
  function rows(entries, full = false) {
    return `<div class="table-wrap"><table class="ledger-table ${full ? 'full-table' : ''}"><thead><tr><th>账单</th><th>分类</th><th class="account-cell">账户</th><th>金额</th></tr></thead><tbody>${entries.map(entry => {
      const item = category(entry.category);
      return `<tr data-entry-id="${esc(entry.id)}"><td><div class="transaction-name">${categoryIcon(item)}<span><span class="transaction-note">${esc(entry.note || item.name)}</span><span class="transaction-date">${entry.date.replaceAll('-','.')} · ${entry.type === 'income' ? '收入' : '支出'}</span></span></div></td><td><span class="category-tag">${item.name}</span></td><td class="account-cell">${entry.account}</td><td><span class="entry-amount ${entry.type}">${entry.type === 'income' ? '+' : '−'} ${L.money(entry.amount)}</span><button class="edit-row" data-action="edit-entry" data-id="${esc(entry.id)}" aria-label="编辑${esc(entry.note || item.name)}" title="编辑账单">${icon('edit')}</button></td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function budgetPreview(state, month, entries) {
    const budget = getBudget(state,month), spent = L.totals(entries).expense;
    const remaining = budget.total-spent;
    const categories = L.categoryTotals(entries).filter(item => item.amount>0 || budget.categories[item.id]>0).slice(0,3);
    return `<article class="panel budget-panel"><div class="panel-head"><h2>本月预算</h2><button class="text-button" data-action="edit-budget">${budget.total ? '调整预算' : '设置预算'}${icon('edit')}</button></div><div class="budget-intro"><div><span class="muted">${budget.total ? remaining>=0 ? '剩余预算' : '已超出预算' : '月度预算'}</span><div class="remaining">${budget.total ? currency(Math.abs(remaining)) : '未设置'}</div></div><div class="budget-orbit">${budget.total ? `${percent(spent,budget.total)}%` : '—'}</div></div><div class="overall-progress">${track(spent,budget.total)}<div class="progress-label"><span>已用 ¥${L.money(spent)}</span><span>${budget.total ? `预算 ¥${L.money(budget.total,0)}` : '暂未设置预算'}</span></div></div><div class="budget-categories">${categories.map(item => `<div class="mini-budget"><div class="mini-budget-head"><span>${item.name}</span><strong>${L.money(item.amount)} / ${budget.categories[item.id] ? L.money(budget.categories[item.id],0) : '未设置'}</strong></div>${track(item.amount,budget.categories[item.id] || 0)}</div>`).join('')}</div><p class="budget-note">可按分类查看预算使用情况</p></article>`;
  }
  function overview(state, month) {
    const entries = L.monthEntries(state.entries,month);
    return `${summary(state,month)}<div class="chart-grid">${trend(entries,month)}${distribution(entries)}</div><div class="lower-grid"><article class="panel recent-panel"><div class="panel-head"><h2>最近几笔<span class="badge">${state.demo ? '示例数据' : '日常记录'}</span></h2><a href="#transactions" class="text-button">查看全部${icon('arrow')}</a></div>${entries.length ? rows(sortEntries(entries).slice(0,5)) : empty()}</article>${budgetPreview(state,month,entries)}</div>`;
  }
  function filteredEntries(state,month,filters) {
    const search=filters.search.toLocaleLowerCase().trim();
    return sortEntries(L.monthEntries(state.entries,month).filter(entry => (!filters.date || entry.date===filters.date) && (!filters.type || entry.type===filters.type) && (!filters.category || entry.category===filters.category) && (!filters.account || entry.account===filters.account) && (!search || [entry.note,category(entry.category).name,entry.account,entry.date,L.money(entry.amount),(entry.amount/100).toFixed(2)].join(' ').toLocaleLowerCase().includes(search))));
  }
  function transactions(state,month,filters,page) {
    const entries=filteredEntries(state,month,filters), pages=Math.max(1,Math.ceil(entries.length/10)), current=Math.min(page,pages), stats=L.totals(entries);
    const hasFilters=filters.type||filters.category||filters.account||filters.search||filters.date;
    return `<article class="panel">${filters.date?`<div class="chart-result-filter"><span>${esc(filters.date.replaceAll('-','.'))} · 当天账单</span><button class="text-button" data-action="clear-chart-date">${icon('close')}清除日期</button></div>`:''}<div class="filters"><label class="search-field">${icon('search')}<input id="search-input" type="search" value="${esc(filters.search)}" placeholder="搜索备注、分类或金额" aria-label="搜索账单"></label><div class="filter-types" role="group" aria-label="收支筛选">${[['','全部'],['expense','支出'],['income','收入']].map(([value,label]) => `<button class="${filters.type===value?'active':''}" data-filter-type="${value}" aria-pressed="${filters.type===value}">${label}</button>`).join('')}</div><select id="category-filter" aria-label="筛选分类"><option value="">全部分类</option>${L.CATEGORIES.map(item => `<option value="${item.id}" ${filters.category===item.id?'selected':''}>${item.name}</option>`).join('')}</select><select id="account-filter" aria-label="筛选账户"><option value="">全部账户</option>${L.ACCOUNTS.map(account => `<option ${filters.account===account?'selected':''}>${account}</option>`).join('')}</select><button class="button secondary" data-action="export-csv">${icon('download')}导出明细</button></div>${entries.length ? rows(entries.slice((current-1)*10,current*10),true) : empty(hasFilters?'没有匹配的账单':'本月暂无账单',hasFilters?'请尝试其他关键词或筛选条件。':'点击“记一笔”添加收支。',!hasFilters)}<div class="transactions-summary"><span>共 ${entries.length} 笔<span class="muted"> · ${hasFilters?'筛选结果':'本月合计'}</span> <strong>收入 ¥${L.money(stats.income)}</strong> <strong>支出 ¥${L.money(stats.expense)}</strong></span><div class="pagination"><button class="icon-button" data-action="previous-page" ${current===1?'disabled':''} aria-label="上一页">${icon('left')}</button><span>${current} / ${pages}</span><button class="icon-button" data-action="next-page" ${current===pages?'disabled':''} aria-label="下一页">${icon('right')}</button></div></div></article>`;
  }
  function budgets(state,month) {
    const budget=getBudget(state,month), entries=L.monthEntries(state.entries,month), spent=L.totals(entries).expense;
    const remaining=budget.total-spent;
    return `<article class="panel budget-overview"><div><div class="budget-stat-label">月度总预算</div><div class="budget-stat-value">${budget.total ? `<small>¥</small>${L.money(budget.total)}` : '暂未设置'}</div></div><div><div class="budget-stat-label">${budget.total ? remaining<0?'已超出预算':'本月剩余预算':'本月已支出'}</div><div class="budget-stat-value ${remaining<0&&budget.total?'danger':''}"><small>¥</small>${L.money(budget.total?Math.abs(remaining):spent)}</div></div><div>${track(spent,budget.total)}<div class="progress-label"><span>已花费 ¥${L.money(spent)}</span><span>${budget.total ? `已使用 ${percent(spent,budget.total)}%` : '尚未设置预算'}</span></div><button class="text-button" data-action="edit-budget" style="margin-top:13px">${icon('edit')}${budget.total?'调整本月预算':'设置本月预算'}</button></div></article><div class="budget-grid">${L.categoryTotals(entries).sort((a,b) => L.CATEGORIES.findIndex(item=>item.id===a.id)-L.CATEGORIES.findIndex(item=>item.id===b.id)).map(item => {
      const limit=budget.categories[item.id]||0, remaining=limit-item.amount;
      return `<article class="panel category-budget"><div class="category-budget-top"><h3>${item.name}</h3>${categoryIcon(item)}</div><div class="category-budget-amount">${L.money(item.amount)}</div><p class="category-budget-total">${limit ? `预算 ¥${L.money(limit)}` : '暂未设置分类预算'}</p>${track(item.amount,limit,item.amount>limit&&limit?'#c6987a':item.color)}<div class="progress-label"><span class="${limit&&remaining<0?'danger':''}">${limit ? `${remaining<0?'超出':'还剩'} ¥${L.money(Math.abs(remaining))}` : '尚未设置预算'}</span><button class="text-button" data-action="edit-budget" aria-label="调整${item.name}预算">${icon('edit')}</button></div></article>`;
    }).join('')}</div><p class="section-note">预算按月独立设置。未分配到分类的金额保留在总预算中。</p>`;
  }
  function settings(state,month) {
    const entries=L.monthEntries(state.entries,month);
    return `<div class="settings-stack"><section class="panel settings-section"><div class="settings-heading"><h2>基本设置</h2><p>设置账本名称与页面配色。</p></div><div class="settings-row"><div><h3>账本名称</h3><p>显示在导航栏与备份文件中。</p></div><form id="book-name-form" class="name-form"><input name="bookName" aria-label="账本名称" value="${esc(state.bookName)}" maxlength="20" required><button class="button secondary" type="submit">保存</button></form></div><div class="settings-row"><div><h3>页面配色</h3><p>浅色背景，统一墨色线条。</p></div><div class="theme-options" role="group" aria-label="选择配色">${[['sage','纸白','#f8f8f4'],['blue','冷白','#eef2f6'],['sand','米黄','#f5f0df']].map(([id,name,color]) => `<button class="theme-option ${state.theme===id?'active':''}" data-theme-option="${id}" aria-pressed="${state.theme===id}"><span class="theme-swatch" style="background:${color}"></span>${name}</button>`).join('')}</div></div></section><section class="panel settings-section"><div class="settings-heading"><h2>记账账户</h2><p>记录每笔收支来自哪里；以下为本月的记账笔数。</p></div><div class="accounts-grid">${L.ACCOUNTS.map((account,index) => `<div class="account-card">${icon(index===3?'coins':index===2?'card':'wallet')}<strong>${account}</strong><small>本月记录 ${entries.filter(entry=>entry.account===account).length} 笔</small></div>`).join('')}</div></section><section class="panel settings-section"><div class="settings-heading"><h2>备份与导出</h2><p>数据保存在当前浏览器中，不会自动同步到其他设备。清除浏览器数据也会清除账本。</p></div><div class="settings-row"><div><h3>备份与恢复</h3><p>包含全部账单、人情往来、联系人、提醒和预算。</p></div><div class="data-buttons"><button class="button secondary" data-action="export-json">${icon('download')}下载备份</button><button class="button secondary" data-action="import-json">${icon('upload')}导入备份</button></div></div><div class="settings-row"><div><h3>导出本月明细</h3><p>导出 CSV 表格，可以用 Excel 打开。</p></div><button class="button secondary" data-action="export-month-csv">${icon('download')}导出 CSV</button></div></section><section class="panel settings-section"><div class="settings-heading"><h2>账本数据</h2><p>${state.demo?'你正在体验演示账本，其中包含示例数据。':'清空与重新载入示例需要确认。'}</p></div><div class="settings-row"><div><h3>清空账本</h3><p>清空账单、人情、联系人、提醒与预算，保留名称和配色。</p></div><button class="button secondary danger" data-action="clear-data">清空账本</button></div><div class="settings-row"><div><h3>演示账本</h3><p>载入示例账单、人情和提醒，替换当前账本。</p></div><button class="text-button" data-action="reset-demo">重新体验演示${icon('arrow')}</button></div></section></div>`;
  }
  window.UI={ esc, category, getBudget, sortEntries, overview, transactions, budgets, settings, filteredEntries, summary, trend, distribution, rows, empty };
})();
