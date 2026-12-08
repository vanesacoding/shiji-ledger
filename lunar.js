(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./lunar-data.js'):root.LunarData);if(typeof module==='object'&&module.exports)module.exports=api;else root.Lunar=api;})(typeof globalThis!=='undefined'?globalThis:this,function(rows){
  'use strict';
  const MIN_YEAR=1900,MAX_YEAR=2100;
  const MONTHS=['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
  const DAYS=['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
  const years=new Map();
  function validSpec(spec){return !!spec&&Number.isInteger(spec.month)&&spec.month>=1&&spec.month<=12&&Number.isInteger(spec.day)&&spec.day>=1&&spec.day<=30&&typeof spec.leap==='boolean';}
  function yearMonths(year){
    if(!Number.isInteger(year)||year<MIN_YEAR||year>MAX_YEAR)return null;if(years.has(year))return years.get(year);
    const [start,leap,mask]=rows[year-MIN_YEAR],months=[];let offset=start,index=0;
    for(let month=1;month<=12;month++)for(const isLeap of (month===leap?[false,true]:[false])){
      const length=(mask&(1<<index++))?30:29;months.push({month,leap:isLeap,start:offset,length});offset+=length;
    }
    years.set(year,months);return months;
  }
  function fromSolar(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
    const stamp=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==value)return null;
    const dayNumber=stamp/86400000;let lo=0,hi=rows.length-1,index=-1;
    while(lo<=hi){const mid=(lo+hi)>>1;if(rows[mid][0]<=dayNumber){index=mid;lo=mid+1;}else hi=mid-1;}
    if(index<0)return null;const year=index+MIN_YEAR,month=yearMonths(year).find(item=>dayNumber>=item.start&&dayNumber<item.start+item.length);if(!month)return null;
    const day=dayNumber-month.start+1,monthText=(month.leap?'闰':'')+MONTHS[month.month-1],dayText=DAYS[day-1];
    return {year,month:month.month,day,leap:month.leap,monthText,dayText,text:monthText+dayText,short:day===1?monthText:dayText};
  }
  function toSolar(spec,year){
    if(!validSpec(spec))throw new Error('请选择有效的农历月日');const months=yearMonths(Number(year));if(!months)throw new Error('农历支持 1900—2100 年，请选择范围内的年份');
    const month=(spec.leap&&months.find(item=>item.month===spec.month&&item.leap))||months.find(item=>item.month===spec.month&&!item.leap);
    return new Date((month.start+Math.min(spec.day,month.length)-1)*86400000).toISOString().slice(0,10);
  }
  const describe=spec=>validSpec(spec)?(spec.leap?'闰':'')+MONTHS[spec.month-1]+DAYS[spec.day-1]:'';
  return {MIN_YEAR,MAX_YEAR,MONTHS,DAYS,supported:()=>true,fromSolar,toSolar,validSpec,describe};
});
