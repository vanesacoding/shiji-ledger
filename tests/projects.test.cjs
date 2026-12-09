const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const L=require('../core.js'),S=require('../social-core.js'),Lunar=require('../lunar.js');
function sample(){const state=L.validateState(L.clone(require('./fixtures/legacy-demo.json')));state.favorProjects=[{id:'wedding',name:'我结婚',category:'wedding',direction:'received',date:'2026-10-01',note:''},{id:'baby',name:'孩子满月',category:'parenting',direction:'given',date:'2026-12-01',note:''}];state.favors[0].projectId='wedding';state.favors[1].projectId='baby';return state;}
function ui(){const context={window:{Ledger:L,Social:S,Lunar},icon:()=>''};for(const file of ['render.js','social-render.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);return context.window;}
test('旧版私人账本正常迁移为空项目，原记录保留在未分项目中',()=>{
  const state=L.makeDemo('2026-12-08');state.version=2;delete state.favorProjects;state.favors.forEach(item=>delete item.projectId);state.demo=false;const result=L.validateState(state);assert.deepEqual(result.favorProjects,[]);assert.ok(result.favors.every(item=>item.projectId===null));assert.equal(result.favors.length,state.favors.length);assert.equal(result.version,L.VERSION);
});
test('项目与归属在备份往返后保留，失联项目不能被静默丢弃',()=>{
  const state=sample();assert.deepEqual(L.validateState(JSON.parse(JSON.stringify(state))),state);state.favorProjects=state.favorProjects.filter(item=>item.id!=='wedding');assert.throws(()=>L.validateState(state),/项目/);
});
test('不接受重复项目编号、同名项目和非法项目日期',()=>{
  for(const change of [{id:'wedding'},{name:'我结婚'},{date:'2026-02-30'}]){const state=sample();Object.assign(state.favorProjects[1],change);assert.throws(()=>L.validateState(state),/项目/);}
});
test('按具体项目统计与筛选，可与联系人和收送方向组合',()=>{
  const w=ui(),state=sample();w.SocialView.project='wedding';let list=w.UI.filteredFavors(state);assert.equal(list.length,1);assert.equal(S.favorTotals(list).received,50000);w.SocialView.direction='given';assert.equal(w.UI.filteredFavors(state).length,0);w.SocialView.direction='';w.SocialView.project='__none';assert.equal(w.UI.filteredFavors(state).length,4);w.SocialView.project='';w.SocialView.search='孩子满月';assert.equal(w.UI.filteredFavors(state)[0].id,state.favors[1].id);
});
test('最近流水按录入顺序展示，补记旧日期也在最前且不会按日期重新合并',()=>{
  const w=ui(),state=L.makeDemo('2026-12-08');state.entries=[{...state.entries[0],id:'old',date:'2026-12-08',createdAt:'2026-12-08T01:00:00Z'},{...state.entries[0],id:'middle',date:'2026-12-01',createdAt:'2026-12-08T02:00:00Z'},{...state.entries[0],id:'new',date:'2026-12-08',createdAt:'2026-12-08T03:00:00Z'}];const html=w.UI.overview(state,'2026-12');assert.ok(html.indexOf('data-id="new"')<html.indexOf('data-id="middle"'));assert.ok(html.indexOf('data-id="middle"')<html.indexOf('data-id="old"'));
});

test('主要项目固定收入或送出，方向冲突不能写入或通过修改项目绕过',()=>{
  const state=sample();state.favors[0].direction='given';assert.throws(()=>L.validateState(state),/方向/);
  const changed=sample();changed.favorProjects[0].direction='given';assert.throws(()=>L.validateState(changed),/方向/);
  const invalid=sample();invalid.favorProjects[0].category='未知大类';assert.throws(()=>L.validateState(invalid),/大类/);
});

test('旧版混合收送项目迁移为两个单方向项目，记录和旧输入不丢失',()=>{
  const state=L.makeDemo('2026-12-08');state.version=3;state.favorProjects=[{id:'old-project',name:'旧人情账',date:'',note:'保留的说明'}];state.favors.forEach(item=>item.projectId='old-project');
  const before=L.clone(state),next=L.validateState(state);assert.deepEqual(state,before);assert.equal(next.favorProjects.length,2);assert.equal(next.favors.length,2);
  for(const favor of next.favors){const project=next.favorProjects.find(item=>item.id===favor.projectId);assert.equal(project.direction,favor.direction);assert.equal(project.note,'保留的说明');}
  assert.equal(next.favors[0].projectId,'old-project');assert.equal(next.favorProjects[0].direction,'received');assert.equal(next.version,4);
});

test('旧版单方向项目不改编号或名字，新增大类和方向可再次完整备份',()=>{
  const state=sample();state.version=3;state.favorProjects.forEach(item=>{delete item.category;delete item.direction;});
  const next=L.validateState(state);assert.deepEqual(next.favorProjects.map(item=>item.id),state.favorProjects.map(item=>item.id));assert.deepEqual(next.favors,state.favors);assert.deepEqual(L.validateState(next),next);
});
