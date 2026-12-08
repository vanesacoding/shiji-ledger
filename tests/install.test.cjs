const test=require('node:test');
const assert=require('node:assert/strict');
const Installation=require('../install-core.js');
const offer=(outcome='accepted')=>({prevented:0,calls:0,preventDefault(){this.prevented++;},prompt(){this.calls++;return Promise.resolve({outcome});},userChoice:Promise.resolve({outcome})});

test('没有原生安装能力时返回明确状态，供入口展示浏览器步骤',async()=>{
  const installer=Installation.create();assert.equal(installer.state().canPrompt,false);
  assert.deepEqual(await installer.install(),{outcome:'unavailable'});
});
test('一次点击立即唤起系统安装窗口，同一请求不能再次调用',async()=>{
  const event=offer(),installer=Installation.create();installer.offer(event);
  assert.equal(event.prevented,1);assert.equal(installer.state().canPrompt,true);
  const result=installer.install();assert.equal(event.calls,1);assert.equal(installer.state().pending,true);
  assert.deepEqual(await result,{outcome:'accepted'});
  assert.equal(installer.state().pending,false);assert.equal(installer.state().canPrompt,false);
  await installer.install();assert.equal(event.calls,1);
});
test('快速连点只打开一次系统窗口',async()=>{
  let resolve;const event=offer();event.userChoice=new Promise(value=>{resolve=value;});
  const installer=Installation.create();installer.offer(event);const first=installer.install();
  assert.deepEqual(await installer.install(),{outcome:'busy'});assert.equal(event.calls,1);
  resolve({outcome:'accepted'});assert.deepEqual(await first,{outcome:'accepted'});
});
test('取消后等待浏览器提供新请求，不能反复弹出旧请求',async()=>{
  const installer=Installation.create(),first=offer('dismissed');installer.offer(first);
  assert.deepEqual(await installer.install(),{outcome:'dismissed'});
  assert.deepEqual(await installer.install(),{outcome:'unavailable'});
  const second=offer();installer.offer(second);assert.equal(installer.state().canPrompt,true);
  assert.deepEqual(await installer.install(),{outcome:'accepted'});assert.equal(first.calls,1);assert.equal(second.calls,1);
});
test('系统窗口失败后恢复可操作状态，供界面切回手动引导',async()=>{
  const event=offer();event.prompt=()=>{throw new Error('unsupported');};const installer=Installation.create();installer.offer(event);
  assert.deepEqual(await installer.install(),{outcome:'error'});assert.equal(installer.state().pending,false);assert.equal(installer.state().canPrompt,false);
});
test('用户接受安装不冒充安装完成，实际完成事件才隐藏入口',async()=>{
  const installer=Installation.create(),event=offer();installer.offer(event);await installer.install();
  assert.equal(installer.state().installed,false);assert.equal(installer.state().requested,true);installer.markInstalled();
  assert.equal(installer.state().requested,false);
  assert.equal(installer.state().installed,true);assert.equal(installer.state().canPrompt,false);
  const later=offer();installer.offer(later);assert.equal(installer.state().canPrompt,false);
  assert.deepEqual(await installer.install(),{outcome:'installed'});assert.equal(later.calls,0);
});
