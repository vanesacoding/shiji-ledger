const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function harness(){
  const handlers={},events={},calls=[],toasts=[];let dialog=false;
  const context={window:{BookApp:{requestDeleteEntry(id){calls.push(['entry',id]);},toast(message){toasts.push(message);}},SocialApp:{requestDelete(kind,id){if(id==='protected')throw new Error('请先解除关联');calls.push([kind,id]);}},addEventListener(name,fn){events[name]=fn;}},document:{addEventListener(name,fn){handlers[name]=fn;},querySelector(){return dialog?{}:null;}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../swipe.js'),'utf8'),context);
  const row=()=>({isConnected:true,scrollLeft:0,hasAttribute:name=>name==='data-swipe-row',scrollTo({left}){this.scrollLeft=left;}});
  const scroll=target=>handlers.scroll({target});
  function click(target){const event={target,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};handlers.click(event);return event;}
  return {row,scroll,click,calls,toasts,events,handlers,setDialog(value){dialog=value;}};
}
test('打开另一行的删除按钮时，前一行自动关闭',()=>{
  const h=harness(),first=h.row(),second=h.row();first.scrollLeft=72;h.scroll(first);second.scrollLeft=72;h.scroll(second);
  assert.equal(first.scrollLeft,0);assert.equal(second.scrollLeft,72);assert.deepEqual(h.calls,[]);
});
test('点击已经滑开的正文只关闭按钮，不触发编辑或删除',()=>{
  const h=harness(),row=h.row();row.scrollLeft=72;h.scroll(row);
  const target={closest:selector=>selector==='[data-swipe-row]'?row:null};
  const closing=h.click(target);assert.equal(row.scrollLeft,0);assert.equal(closing.prevented,true);assert.equal(closing.stopped,true);assert.deepEqual(h.calls,[]);
  const normal=h.click(target);assert.equal(normal.prevented,false);assert.equal(normal.stopped,false);
});
test('删除按钮只交给对应模块确认，不向原来的行点击事件继续传递',()=>{
  const h=harness();
  for(const kind of ['entry','favor','reminder','person','project']){
    const button={dataset:{swipeDelete:kind,id:kind+'-1'},disabled:false,closest:selector=>selector==='[data-swipe-delete]'?button:null};
    const event=h.click(button);assert.equal(event.prevented,true);assert.equal(event.stopped,true);
  }
  assert.deepEqual(h.calls,[['entry','entry-1'],['favor','favor-1'],['reminder','reminder-1'],['person','person-1'],['project','project-1']]);
});
test('受关联保护的记录反馈原因，禁用按钮不会触发删除',()=>{
  const h=harness();
  const button={dataset:{swipeDelete:'person',id:'protected'},disabled:false,closest:()=>button};
  h.click(button);assert.deepEqual(h.toasts,['请先解除关联']);assert.deepEqual(h.calls,[]);
  button.disabled=true;h.click(button);assert.equal(h.toasts.length,1);assert.deepEqual(h.calls,[]);
});
test('离开页面或按 Escape 收起滑动，有弹窗时保留弹窗自己的 Escape 行为',()=>{
  const h=harness(),row=h.row();row.scrollLeft=72;h.scroll(row);h.setDialog(true);h.handlers.keydown({key:'Escape'});assert.equal(row.scrollLeft,72);
  h.setDialog(false);h.handlers.keydown({key:'Escape'});assert.equal(row.scrollLeft,0);
  row.scrollLeft=72;h.scroll(row);h.events.hashchange();assert.equal(row.scrollLeft,0);
});
