const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const L=require('../core.js');
const context={window:{Ledger:L},icon:()=>''};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../render.js'),'utf8'),context);
const filter=context.window.UI.filteredEntries;

test('图表按真实记账日期筛选，不把备注中的日期当成当天账单',()=>{
  const entry={type:'expense',category:'food',amount:1200,account:'微信支付',createdAt:'2026-12-08T12:00:00'};
  const state={entries:[
    {...entry,id:'today',date:'2026-12-08',note:'午餐'},
    {...entry,id:'other-day',date:'2026-12-07',note:'补记说明：2026-12-08'},
    {...entry,id:'income',date:'2026-12-08',type:'income',category:'salary',note:'工资'}
  ]};
  const filters={search:'',date:'2026-12-08',type:'expense',category:'',account:''};
  assert.equal(filter(state,'2026-12',filters).map(item=>item.id).join(','),'today');
  assert.equal(filter(state,'2026-12',{...filters,category:'home'}).length,0);
  assert.equal(filter(state,'2026-12',{...filters,date:''}).length,2);
  assert.equal(filter(state,'2026-11',filters).length,0);
});
