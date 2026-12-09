(function(){
  'use strict';
  const controls=new WeakMap();let current=null,queued=false;
  const dialog=document.createElement('dialog');dialog.id='compact-select-dialog';dialog.className='compact-select-dialog';dialog.setAttribute('aria-labelledby','compact-select-title');
  dialog.innerHTML='<div class="compact-select-heading"><span id="compact-select-title"></span><button type="button" class="icon-button" aria-label="关闭选项">'+icon('close')+'</button></div><div class="compact-select-list" role="listbox"></div>';
  document.body.append(dialog);
  const list=dialog.querySelector('.compact-select-list'),title=dialog.querySelector('#compact-select-title');
  function label(select){const source=select.labels?.[0];return select.getAttribute('aria-label')||(source?[...source.childNodes].filter(node=>node.nodeType===3).map(node=>node.textContent).join('').trim():'')||'选择选项';}
  function sync(select){
    const control=controls.get(select);if(!control)return;
    const text=select.type==='month'?(select.value?select.value.replace('-',' 年 ')+' 月':'选择月份'):select.selectedOptions[0]?.label||'请选择';if(control.text.textContent!==text)control.text.textContent=text;
    control.button.disabled=select.disabled;control.button.setAttribute('aria-label',label(select)+'：'+text);control.wrapper.hidden=select.hidden;
  }
  function refresh(){
    for(const select of document.querySelectorAll('select:not([multiple]),input[type="month"]')){
      if(!controls.has(select)){
        const wrapper=document.createElement('span'),button=document.createElement('button'),text=document.createElement('span');
        wrapper.className='compact-select';wrapper.dataset.selectId=select.id;button.type='button';button.className='compact-select-trigger';button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-controls','compact-select-dialog');button.setAttribute('aria-expanded','false');button.dataset.compactSelect='';
        button.append(text);button.insertAdjacentHTML('beforeend',icon('down'));select.before(wrapper);wrapper.append(select,button);select.classList.add('compact-select-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
        controls.set(select,{wrapper,button,text});button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(select.type==='month')openMonth(select);else open(select);});
      }
      sync(select);
    }
    if(current&&!current.isConnected)close();
  }
  function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;refresh();});}
  function close(){if(dialog.open)dialog.close();if(current)controls.get(current)?.button.setAttribute('aria-expanded','false');current=null;}
  function choose(target,value){
    const button=controls.get(target)?.button,id=target.id;target.value=value;close();target.dispatchEvent(new Event('change',{bubbles:true}));refresh();
    const replacement=id?document.getElementById(id):null,focus=button?.isConnected?button:replacement?controls.get(replacement)?.button:null;focus?.focus({preventScroll:true});
  }
  function place(select,height){
    const control=controls.get(select),rect=control.button.getBoundingClientRect(),width=Math.min(Math.max(rect.width,210),360,window.innerWidth-24);
    dialog.style.width=width+'px';dialog.style.left=Math.max(12,Math.min(rect.left,window.innerWidth-width-12))+'px';dialog.style.top=Math.max(12,Math.min(rect.bottom+5,window.innerHeight-height-12))+'px';
    control.button.setAttribute('aria-expanded','true');dialog.showModal();const selected=list.querySelector('[aria-selected="true"]:not(:disabled)')||list.querySelector('button:not(:disabled)');if(selected){selected.tabIndex=0;selected.focus({preventScroll:true});selected.scrollIntoView({block:'nearest'});}
  }
  function openMonth(input){
    close();current=input;title.textContent=input.getAttribute('aria-label')||'选择月份';list.setAttribute('aria-label',title.textContent);
    const minimum=input.min||'1900-01',maximum=input.max||'9999-12';let year=Number((input.value||window.Ledger.localDate()).slice(0,4));
    function draw(){
      list.replaceChildren();const nav=document.createElement('div');nav.className='compact-month-nav';
      const previous=document.createElement('button'),next=document.createElement('button'),number=document.createElement('input');previous.type=next.type='button';previous.textContent='‹';next.textContent='›';previous.setAttribute('aria-label','上一年');next.setAttribute('aria-label','下一年');number.type='number';number.inputMode='numeric';number.value=year;number.min=minimum.slice(0,4);number.max=maximum.slice(0,4);number.setAttribute('aria-label','年份');
      previous.disabled=year<=Number(number.min);next.disabled=year>=Number(number.max);previous.onclick=()=>{year--;draw();};next.onclick=()=>{year++;draw();};number.onchange=()=>{const value=Number(number.value);if(Number.isInteger(value)&&value>=Number(number.min)&&value<=Number(number.max))year=value;draw();};nav.append(previous,number,next);list.append(nav);
      const grid=document.createElement('div');grid.className='compact-month-grid';for(let month=1;month<=12;month++){
        const value=year+'-'+String(month).padStart(2,'0'),button=document.createElement('button');button.type='button';button.className='compact-select-option';button.textContent=month+' 月';button.setAttribute('role','option');button.setAttribute('aria-selected',String(value===input.value));button.disabled=value<minimum||value>maximum;button.onclick=()=>choose(input,value);grid.append(button);
      }list.append(grid);
    }
    draw();place(input,275);
  }
  function open(select){
    if(select.disabled)return;close();current=select;const control=controls.get(select);title.textContent=label(select);list.setAttribute('aria-label',label(select));list.replaceChildren();
    let group='';
    for(const option of select.options){
      if(option.hidden)continue;const parent=option.parentElement,heading=parent?.tagName==='OPTGROUP'?parent.label:'';
      if(heading&&heading!==group){const element=document.createElement('div');element.className='compact-select-group';element.textContent=heading;list.append(element);}group=heading;
      const item=document.createElement('button');item.type='button';item.className='compact-select-option';item.setAttribute('role','option');item.setAttribute('aria-selected',String(option.selected));item.textContent=option.label;item.disabled=option.disabled||!!(parent?.tagName==='OPTGROUP'&&parent.disabled);item.tabIndex=option.selected?0:-1;
      item.addEventListener('click',()=>{
        choose(current,option.value);
      });list.append(item);
    }
    place(select,Math.min(select.options.length*40+45,330,window.innerHeight-32));
  }
  dialog.querySelector('.compact-select-heading button').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',()=>{if(dialog.open)return;if(current)controls.get(current)?.button.setAttribute('aria-expanded','false');current=null;});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();});
  list.addEventListener('keydown',event=>{
    if(event.target.tagName==='INPUT'||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;event.preventDefault();const options=[...list.querySelectorAll('[role="option"]:not(:disabled)')];if(!options.length)return;
    const index=options.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    options.forEach(item=>item.tabIndex=-1);options[next].tabIndex=0;options[next].focus();
  });
  const fields='select,input[type="month"]';
  const observer=new MutationObserver(records=>{if(records.some(record=>record.type==='attributes'?record.target.matches(fields+',option,optgroup'):record.target.matches?.('select,optgroup')||[...record.addedNodes].some(node=>node.nodeType===1&&(node.matches(fields)||node.querySelector(fields)))))schedule();});
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','selected','hidden','label']});
  document.addEventListener('click',schedule,true);document.addEventListener('change',schedule,true);document.addEventListener('reset',()=>setTimeout(refresh,0));
  window.addEventListener('hashchange',close);window.addEventListener('resize',()=>{if(!dialog.contains(document.activeElement)||document.activeElement.tagName!=='INPUT')close();});refresh();
  window.CompactSelect={refresh,close};
})();
