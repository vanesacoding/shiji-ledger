(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./core.js'):root.Ledger,typeof module==='object'&&module.exports?require('./social-core.js'):root.Social);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.Backup=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(L,S){
  'use strict';
  const HEADERS=['记录类型','编号','日期','名称','方向','分类','金额（元）','联系人','联系人编号','主要项目','主要项目编号','类型','事项','关系','备注','关联流水编号','录入时间','重复','历法','原始月日','农历月','农历日','闰月','提前天数','预算（元）','完成日期','同时记账','账户','配色','示例','数据版本'];
  const enumValue=(map,value)=>{if(!Object.hasOwn(map,value))throw new Error('CSV 中有不支持的选项');return map[value];};
  const entryDirection={income:'收入',expense:'支出'},favorDirection={received:'收入',given:'送出'},forms={cash:'礼金',gift:'礼物'},repeats={none:'不重复',yearly:'每年'},calendars={solar:'阳历',lunar:'农历'};
  const invert=map=>Object.fromEntries(Object.entries(map).map(([key,value])=>[value,key]));
  const money=value=>value===null?'':(value/100).toFixed(2);
  function cell(value){let text=String(value??'');if(text.startsWith("'")||/^[\s\u0000-\u001f]*[=+\-@]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';}
  function unescape(text){const rest=text.slice(1);return text.startsWith("'")&&(rest.startsWith("'")||/^[\s\u0000-\u001f]*[=+\-@]/.test(rest))?rest:text;}
  function toCsv(input){
    const state=L.validateState(input),rows=[];
    const add=row=>rows.push(HEADERS.map(name=>row[name]??''));
    const personName=id=>state.people.find(item=>item.id===id)?.name||'',projectName=id=>state.favorProjects.find(item=>item.id===id)?.name||'';
    add({'记录类型':'账本','名称':state.bookName,'配色':state.theme,'示例':state.demo?'1':'0','数据版本':L.VERSION});
    for(const entry of state.entries)add({'记录类型':'流水','编号':entry.id,'日期':entry.date,'名称':L.CATEGORIES.find(item=>item.id===entry.category).name,'方向':entryDirection[entry.type],'分类':entry.category,'金额（元）':money(entry.amount),'备注':entry.note,'录入时间':entry.createdAt,'账户':entry.account});
    for(const project of state.favorProjects)add({'记录类型':'主要项目','编号':project.id,'日期':project.date,'名称':project.name,'方向':favorDirection[project.direction],'分类':S.PROJECT_CATEGORIES.find(item=>item.id===project.category).name,'备注':project.note});
    for(const person of state.people)add({'记录类型':'联系人','编号':person.id,'名称':person.name,'关系':person.relationship,'备注':person.note});
    for(const favor of state.favors)add({'记录类型':'人情','编号':favor.id,'日期':favor.date,'名称':favor.description,'方向':favorDirection[favor.direction],'金额（元）':money(favor.amount),'联系人':personName(favor.personId),'联系人编号':favor.personId,'主要项目':projectName(favor.projectId),'主要项目编号':favor.projectId,'类型':forms[favor.form],'事项':favor.occasion,'备注':favor.note,'关联流水编号':favor.ledgerEntryId});
    for(const item of state.reminders)add({'记录类型':'提醒','编号':item.id,'日期':item.date,'名称':item.title,'联系人':personName(item.personId),'联系人编号':item.personId,'事项':item.kind,'备注':item.note,'重复':repeats[item.repeat],'历法':calendars[item.calendar],'原始月日':item.monthDay,'农历月':item.lunar?.month,'农历日':item.lunar?.day,'闰月':item.lunar?(item.lunar.leap?'1':'0'):'','提前天数':item.advanceDays,'预算（元）':money(item.budget),'完成日期':item.completedDates.join(';'),'同时记账':item.syncLedger?'1':'0'});
    for(const [month,budget] of Object.entries(state.budgets)){
      add({'记录类型':'月度预算','日期':month,'金额（元）':money(budget.total)});
      for(const [category,amount] of Object.entries(budget.categories))if(amount)add({'记录类型':'分类预算','日期':month,'分类':category,'金额（元）':money(amount)});
    }
    return '\uFEFF'+[HEADERS,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  function parse(text){
    if(typeof text!=='string'||text.length>20*1024*1024)throw new Error('CSV 文件过大或格式不正确');
    text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],value='',quoted=false,closed=false;
    const field=()=>{row.push(value);value='';closed=false;};
    const line=()=>{field();if(row.some(item=>item!==''))rows.push(row);row=[];if(rows.length>200000)throw new Error('CSV 记录过多');};
    for(let i=0;i<text.length;i++){
      const char=text[i];
      if(quoted){if(char==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=char;continue;}
      if(char===','){field();continue;}
      if(char==='\r'||char==='\n'){line();if(char==='\r'&&text[i+1]==='\n')i++;continue;}
      if(closed)throw new Error('CSV 引号后有无效内容');
      if(char==='"'){if(value)throw new Error('CSV 引号格式不正确');quoted=true;}else value+=char;
    }
    if(quoted)throw new Error('CSV 引号未闭合');if(value||row.length||closed)line();return rows;
  }
  function fromCsv(text){
    const rows=parse(text);if(!rows.length||rows[0].length!==HEADERS.length||!HEADERS.every((name,index)=>rows[0][index]===name))throw new Error('请选择拾记导出的完整 CSV 备份');
    const state=L.makeEmpty(),budgetRows=new Set();let books=0;
    const cents=(value,nullable=false,zero=false)=>{if(nullable&&value==='')return null;if(zero&&/^0(?:\.0{1,2})?$/.test(value))return 0;return L.parseMoney(value);};
    const integer=value=>{if(!/^\d+$/.test(value))throw new Error('CSV 数字格式不正确');return Number(value);};
    const flag=value=>{if(!['0','1'].includes(value))throw new Error('CSV 开关格式不正确');return value==='1';};
    for(const values of rows.slice(1)){
      if(values.length!==HEADERS.length)throw new Error('CSV 列数不正确');
      const r=Object.fromEntries(HEADERS.map((name,index)=>[name,unescape(values[index])])),id=r['编号'],date=r['日期'],name=r['名称'],note=r['备注'];
      switch(r['记录类型']){
        case '账本':if(++books>1||integer(r['数据版本'])!==L.VERSION)throw new Error('CSV 账本版本不受支持');state.bookName=name;state.theme=r['配色'];state.demo=flag(r['示例']);break;
        case '流水':state.entries.push({id,date,type:enumValue(invert(entryDirection),r['方向']),category:r['分类'],amount:cents(r['金额（元）']),account:r['账户'],note,createdAt:r['录入时间']});break;
        case '主要项目':{const category=S.PROJECT_CATEGORIES.find(item=>item.name===r['分类']);if(!category)throw new Error('CSV 人情大类无效');state.favorProjects.push({id,name,date,category:category.id,direction:enumValue(invert(favorDirection),r['方向']),note});break;}
        case '联系人':state.people.push({id,name,relationship:r['关系'],note});break;
        case '人情':state.favors.push({id,date,personId:r['联系人编号'],projectId:r['主要项目编号']||null,direction:enumValue(invert(favorDirection),r['方向']),form:enumValue(invert(forms),r['类型']),occasion:r['事项'],amount:cents(r['金额（元）'],true),description:name,note,ledgerEntryId:r['关联流水编号']||null});break;
        case '提醒':{const calendar=enumValue(invert(calendars),r['历法']);state.reminders.push({id,title:name,personId:r['联系人编号']||null,date,monthDay:r['原始月日'],calendar,lunar:calendar==='lunar'?{month:integer(r['农历月']),day:integer(r['农历日']),leap:flag(r['闰月'])}:null,repeat:enumValue(invert(repeats),r['重复']),kind:r['事项'],advanceDays:integer(r['提前天数']),budget:cents(r['预算（元）'],true),note,completedDates:r['完成日期']?r['完成日期'].split(';'):[],syncLedger:flag(r['同时记账'])});break;}
        case '月度预算':case '分类预算':{
          const key=r['记录类型']+date+r['分类'];if(budgetRows.has(key))throw new Error('CSV 预算记录重复');budgetRows.add(key);
          if(!Object.hasOwn(state.budgets,date))Object.defineProperty(state.budgets,date,{value:{total:0,categories:{}},writable:true,enumerable:true,configurable:true});
          if(r['记录类型']==='月度预算')state.budgets[date].total=cents(r['金额（元）'],false,true);
          else{if(!L.CATEGORIES.some(item=>item.type==='expense'&&item.id===r['分类']))throw new Error('CSV 预算分类无效');state.budgets[date].categories[r['分类']]=cents(r['金额（元）'],false,true);}break;
        }
        default:throw new Error('CSV 中有未知记录类型');
      }
    }
    if(books!==1)throw new Error('CSV 缺少账本信息');return L.validateState(state);
  }
  return {toCsv,fromCsv,parse};
});
