(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CalendarTools=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function details(reminder){return [reminder.note,reminder.advanceDays?`请提前 ${reminder.advanceDays} 天提醒（在日历中确认提醒设置）`:'请在日历中确认提醒设置',reminder.calendar==='lunar'?'农历事项：此快捷链接只添加本次日期；日历文件包含未来 10 年的换算日期。':'从拾记添加；之后修改拾记不会自动同步。'].filter(Boolean).join('\n');}
  function google(reminder){
    const date=reminder.date.replaceAll('-',''),url=new URL('https://calendar.google.com/calendar/render');
    const params={action:'TEMPLATE',text:reminder.title,dates:date+'T090000/'+date+'T091500',details:details(reminder)};
    if(reminder.repeat==='yearly'&&reminder.calendar!=='lunar')params.recur=reminder.monthDay==='02-29'?'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1':'RRULE:FREQ=YEARLY';
    url.search=new URLSearchParams(params);return url.href;
  }
  function outlook(reminder){
    const url=new URL('https://outlook.live.com/calendar/0/deeplink/compose');
    url.search=new URLSearchParams({path:'/calendar/action/compose',rru:'addevent',subject:reminder.title,startdt:reminder.date+'T09:00:00',enddt:reminder.date+'T09:15:00',body:details(reminder)+'\n此快捷链接添加本次日期，重复和提醒请在日历中设置。'});return url.href;
  }
  return {details,google,outlook};
});
