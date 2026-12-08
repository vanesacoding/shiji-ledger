(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Social = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const Lunar=typeof module==='object'&&module.exports?require('./lunar.js'):globalThis.Lunar;
  const OCCASIONS = ['生日','婚礼','满月','周岁','纪念日','乔迁','探望','节日','其他'];
  const RELATIONS = ['朋友','家人','同事','同学','其他'];
  const REMINDER_KINDS = ['生日','结婚纪念日','纪念日','婚礼','其他'];
  const ADVANCES = [0,1,3,7,14,30];
  const pad = value => String(value).padStart(2,'0');
  const dateText = date => `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
  function addDays(value,amount) { const date=new Date(`${value}T12:00:00`); date.setDate(date.getDate()+amount); return dateText(date); }
  function daysBetween(from,to) { return Math.round((Date.parse(`${to}T12:00:00Z`)-Date.parse(`${from}T12:00:00Z`))/86400000); }
  function dateInYear(monthDay,year) {
    const [month,day]=monthDay.split('-').map(Number);
    const last=new Date(year,month,0).getDate();
    return `${year}-${pad(month)}-${pad(Math.min(day,last))}`;
  }
  function occurrenceInYear(reminder,year){return reminder.calendar==='lunar'?Lunar.toSolar(reminder.lunar,year):dateInYear(reminder.monthDay,year);}
  function monthGrid(month) {
    if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'1900-01'||month>'9999-12') throw new Error('月份无效');
    const [year,number]=month.split('-').map(Number);
    const start=(new Date(Date.UTC(year,number-1,1)).getUTCDay()+6)%7;
    const count=new Date(Date.UTC(year,number,0)).getUTCDate();
    return Array.from({length:Math.ceil((start+count)/7)*7},(_,index)=>index<start||index>=start+count?null:`${month}-${pad(index-start+1)}`);
  }
  function completeReminder(reminder,today=dateText(new Date()),expectedDate) {
    const result=JSON.parse(JSON.stringify(reminder));
    if(expectedDate!==undefined&&(expectedDate!==result.date||result.completedDates.includes(expectedDate))) throw new Error('这次提醒已完成或改期，请刷新后查看最新事项');
    if (result.completedDates.includes(result.date)) return result;
    result.completedDates.push(result.date);
    if (result.repeat==='yearly') {
      let year=(result.calendar==='lunar'?Lunar.fromSolar(result.date).year:Number(result.date.slice(0,4)))+1;
      while(year<=(result.calendar==='lunar'?Lunar.MAX_YEAR:9999)) {
        const next=occurrenceInYear(result,year);
        if(next>today) { result.date=next; return result; }
        year++;
      }
      throw new Error('日期超出支持范围');
    }
    return result;
  }
  const isAnniversary = reminder => ['生日','结婚纪念日','纪念日'].includes(reminder.kind);
  function anniversaryMonth(reminders,month,today=dateText(new Date())) {
    monthGrid(month);
    const year=Number(month.slice(0,4));
    const occurrences=reminders.filter(isAnniversary).flatMap(reminder=>{
      let dates=[reminder.date];
      if(reminder.repeat==='yearly')dates=reminder.calendar==='lunar'?[year-1,year].filter(value=>value>=Lunar.MIN_YEAR&&value<=Lunar.MAX_YEAR).map(value=>occurrenceInYear(reminder,value)):[dateInYear(reminder.monthDay||reminder.date.slice(5),year)];
      return dates.map(date=>{const done=reminder.completedDates.includes(date),days=daysBetween(today,date);
        return {...reminder,date,days,done,remindOn:addDays(date,-reminder.advanceDays),due:!done&&days<=reminder.advanceDays,overdue:!done&&days<0,actionable:date===reminder.date&&!done};});
    });
    return occurrences.filter(item=>item.date.slice(0,7)===month).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  }
  function undoReminder(reminder,expectedDate) {
    const result=JSON.parse(JSON.stringify(reminder));
    if(expectedDate!==undefined&&result.completedDates.at(-1)!==expectedDate) throw new Error('完成记录已更新，请刷新后重试');
    const previous=result.completedDates.pop();
    if(previous) result.date=previous;
    return result;
  }
  function remindersWithStatus(reminders,today=dateText(new Date())) {
    return reminders.map(reminder=>{
      const done=reminder.repeat==='none'&&reminder.completedDates.includes(reminder.date);
      const days=daysBetween(today,reminder.date);
      const remindOn=addDays(reminder.date,-reminder.advanceDays);
      return {...reminder,done,days,remindOn,due:!done&&remindOn<=today,overdue:!done&&days<0};
    }).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  }
  function favorTotals(favors) {
    const totals={received:0,given:0,receivedCount:0,givenCount:0,unvalued:0};
    for(const favor of favors) { totals[favor.direction]+=favor.amount||0; totals[favor.direction+'Count']++; if(favor.amount===null) totals.unvalued++; }
    totals.difference=totals.received-totals.given;
    return totals;
  }
  function validate(input,validDate,entries) {
    const people=input.people, favors=input.favors, reminders=input.reminders;
    if(!Array.isArray(people)||people.length>10000||!Array.isArray(favors)||favors.length>50000||!Array.isArray(reminders)||reminders.length>10000) throw new Error('人情或提醒数据格式不正确');
    const ids=new Set();
    const validId=id=>typeof id==='string'&&id.length>0&&id.length<=100;
    const text=(value,max)=>typeof value==='string'&&value.length<=max;
    const money=value=>Number.isSafeInteger(value)&&value>0&&value<=9999999999;
    const cleanPeople=people.map(person=>{
      if(!person||!validId(person.id)||ids.has(person.id)||!text(person.name,30)||!person.name.trim()||!text(person.relationship,20)||!text(person.note,200)) throw new Error('联系人数据无效或编号重复');
      ids.add(person.id); return {id:person.id,name:person.name.trim(),relationship:person.relationship,note:person.note};
    });
    const personIds=new Set(ids); ids.clear(); const linkedIds=new Set();
    const projects=input.favorProjects===undefined?[]:input.favorProjects;
    if(!Array.isArray(projects)||projects.length>10000)throw new Error('人情项目数据无效');
    const projectNames=new Set();
    const cleanProjects=projects.map(project=>{
      if(!project||!validId(project.id)||ids.has(project.id)||!text(project.name,40)||!project.name.trim()||projectNames.has(project.name.trim())||!text(project.note,200)||!(project.date===''||validDate(project.date)))throw new Error('人情项目名称、日期或编号无效');
      ids.add(project.id);projectNames.add(project.name.trim());return {id:project.id,name:project.name.trim(),date:project.date,note:project.note};
    });
    const projectIds=new Set(ids);ids.clear();
    const cleanFavors=favors.map(favor=>{
      if(!favor||!validId(favor.id)||ids.has(favor.id)||!personIds.has(favor.personId)||!['received','given'].includes(favor.direction)||!['cash','gift'].includes(favor.form)||!OCCASIONS.includes(favor.occasion)||!validDate(favor.date)||!(money(favor.amount)||(favor.form==='gift'&&favor.amount===null))||!text(favor.description,100)||!text(favor.note,200)||(favor.form==='gift'&&!favor.description.trim())) throw new Error('人情记录格式不正确');
      ids.add(favor.id);
      const ledgerEntryId=favor.ledgerEntryId||null;
      if(ledgerEntryId) {
        const entry=entries.find(item=>item.id===ledgerEntryId);
        if(favor.form!=='cash'||linkedIds.has(ledgerEntryId)||!entry||entry.amount!==favor.amount||entry.date!==favor.date||entry.type!==(favor.direction==='received'?'income':'expense')||entry.category!==(favor.direction==='received'?'social-receive':'social-give')) throw new Error('关联的人情账单不一致');
        linkedIds.add(ledgerEntryId);
      }
      const projectId=favor.projectId??null;if(projectId!==null&&!projectIds.has(projectId))throw new Error('人情记录关联的项目不存在');
      return {id:favor.id,personId:favor.personId,projectId,direction:favor.direction,form:favor.form,occasion:favor.occasion,date:favor.date,amount:favor.amount,description:favor.description,note:favor.note,ledgerEntryId};
    });
    ids.clear();
    const cleanReminders=reminders.map(reminder=>{
      if(!reminder||!validId(reminder.id)||ids.has(reminder.id)||!text(reminder.title,80)||!reminder.title.trim()||!(reminder.personId===null||personIds.has(reminder.personId))||!validDate(reminder.date)||!['none','yearly'].includes(reminder.repeat)||!REMINDER_KINDS.includes(reminder.kind)||!ADVANCES.includes(reminder.advanceDays)||!(reminder.budget===null||money(reminder.budget))||!text(reminder.note,200)||!Array.isArray(reminder.completedDates)||reminder.completedDates.length>1000||!reminder.completedDates.every(validDate)||new Set(reminder.completedDates).size!==reminder.completedDates.length) throw new Error('提醒数据格式不正确');
      const monthDay=reminder.monthDay||reminder.date.slice(5);
      if(!validDate(`2024-${monthDay}`)) throw new Error('重复提醒日期无效');
      const calendar=reminder.calendar??'solar',lunar=calendar==='lunar'?reminder.lunar:null;
      if(!['solar','lunar'].includes(calendar))throw new Error('提醒历法无效');
      if(calendar==='lunar'&&(!Lunar.validSpec(lunar)||!Lunar.fromSolar(reminder.date)||Lunar.toSolar(lunar,Lunar.fromSolar(reminder.date).year)!==reminder.date))throw new Error('农历日期与阳历日期不一致');
      if(reminder.repeat==='yearly'&&((calendar==='solar'&&reminder.date!==dateInYear(monthDay,Number(reminder.date.slice(0,4))))||reminder.completedDates.some(date=>date>=reminder.date))) throw new Error('重复提醒日期与完成记录不一致');
      if(reminder.repeat==='none'&&reminder.completedDates.some(date=>date!==reminder.date)) throw new Error('提醒完成日期无效');
      ids.add(reminder.id);
      return {id:reminder.id,title:reminder.title.trim(),personId:reminder.personId,date:reminder.date,monthDay,calendar,lunar:lunar?{month:lunar.month,day:lunar.day,leap:lunar.leap}:null,repeat:reminder.repeat,kind:reminder.kind,advanceDays:reminder.advanceDays,budget:reminder.budget,note:reminder.note,completedDates:[...reminder.completedDates].sort()};
    });
    return {people:cleanPeople,favors:cleanFavors,favorProjects:cleanProjects,reminders:cleanReminders};
  }
  function demo(today=dateText(new Date())) {
    const year=today.slice(0,4);
    const people=[
      {id:'person-lin',name:'林晓',relationship:'朋友',note:'大学室友'},
      {id:'person-chen',name:'陈宇',relationship:'同学',note:''},
      {id:'person-zhou',name:'周宁',relationship:'同事',note:''},
      {id:'person-zhang',name:'张婷',relationship:'家人',note:'表姐'}
    ];
    const favors=[
      {id:'favor-1',personId:'person-lin',direction:'received',form:'cash',occasion:'生日',date:addDays(today,-20),amount:50000,description:'生日红包',note:'',ledgerEntryId:null},
      {id:'favor-2',personId:'person-lin',direction:'given',form:'gift',occasion:'乔迁',date:addDays(today,-15),amount:32000,description:'一套餐具',note:'礼物价值为估算',ledgerEntryId:null},
      {id:'favor-3',personId:'person-chen',direction:'given',form:'cash',occasion:'婚礼',date:addDays(today,-7),amount:100000,description:'结婚礼金',note:'',ledgerEntryId:null},
      {id:'favor-4',personId:'person-zhou',direction:'received',form:'gift',occasion:'生日',date:addDays(today,-5),amount:null,description:'一本摄影集',note:'未估价',ledgerEntryId:null},
      {id:'favor-5',personId:'person-zhang',direction:'received',form:'cash',occasion:'节日',date:addDays(today,-3),amount:80000,description:'节日红包',note:'',ledgerEntryId:null},
      {id:'favor-6',personId:'person-zhou',direction:'given',form:'cash',occasion:'乔迁',date:addDays(today,-1),amount:60000,description:'乔迁红包',note:'',ledgerEntryId:null}
    ].map(favor=>({...favor,projectId:null}));
    const reminders=[
      {id:'reminder-lin',title:'林晓生日 · 准备礼物',personId:'person-lin',date:addDays(today,3),repeat:'yearly',kind:'生日',advanceDays:7,budget:30000,note:'先看看她收藏的咖啡杯。',completedDates:[]},
      {id:'reminder-chen',title:'陈宇结婚周年 · 问候',personId:'person-chen',date:addDays(today,8),repeat:'yearly',kind:'纪念日',advanceDays:3,budget:null,note:'发个消息。',completedDates:[]},
      {id:'reminder-zhang',title:'张婷生日 · 选礼物',personId:'person-zhang',date:addDays(today,17),repeat:'yearly',kind:'生日',advanceDays:7,budget:50000,note:'',completedDates:[]}
    ].map(reminder=>({...reminder,monthDay:reminder.date.slice(5),calendar:'solar',lunar:null}));
    return {people,favors,favorProjects:[],reminders};
  }
  function calendar(reminders,now=new Date()) {
    const escape=value=>String(value).replaceAll('\\','\\\\').replace(/\r?\n|\r/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,');
    const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shiji//Reminders//ZH','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
    for(const reminder of reminders) {
      if(reminder.repeat==='none'&&reminder.completedDates.includes(reminder.date)) continue;
      const date=reminder.date.replaceAll('-','');
      lines.push('BEGIN:VEVENT',`UID:${encodeURIComponent(reminder.id)}@shiji.local`,`DTSTAMP:${stamp}`,`DTSTART:${date}T090000`,`DTEND:${date}T091500`,`SUMMARY:${escape(reminder.title)}`,`DESCRIPTION:${escape(reminder.note||'拾记备忘提醒')}`);
      if(reminder.repeat==='yearly'&&reminder.calendar==='lunar'){
        const year=Lunar.fromSolar(reminder.date).year;
        const dates=Array.from({length:Math.min(10,Lunar.MAX_YEAR-year)},(_,index)=>Lunar.toSolar(reminder.lunar,year+index+1).replaceAll('-','')+'T090000');
        if(dates.length)lines.push('RDATE:'+dates.join(','));
      }else if(reminder.repeat==='yearly') {
        const [month,day]=reminder.monthDay.split('-').map(Number);
        lines.push(reminder.monthDay==='02-29'?'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1':`RRULE:FREQ=YEARLY;BYMONTH=${month};BYMONTHDAY=${day}`);
      }
      lines.push('BEGIN:VALARM',`TRIGGER:${reminder.advanceDays?`-P${reminder.advanceDays}D`:'PT0S'}`,'ACTION:DISPLAY',`DESCRIPTION:${escape(reminder.title)}`,'END:VALARM','END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const encoder=new TextEncoder();
    return lines.map(line=>{
      const chunks=[]; let current='',bytes=0;
      for(const char of line) { const size=encoder.encode(char).length; if(bytes+size>75) { chunks.push(current); current=' '; bytes=1; } current+=char; bytes+=size; }
      chunks.push(current); return chunks.join('\r\n');
    }).join('\r\n')+'\r\n';
  }
  return {OCCASIONS,RELATIONS,REMINDER_KINDS,ADVANCES,addDays,daysBetween,dateInYear,occurrenceInYear,monthGrid,isAnniversary,anniversaryMonth,completeReminder,undoReminder,remindersWithStatus,favorTotals,validate,demo,calendar};
});
