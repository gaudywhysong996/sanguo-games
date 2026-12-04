const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const ID='jf_wei_chongwenguan',FATIGUE='jf_wei_fatigue',DUE=1800;
const fire=(player='shu')=>{const s=make(player);s.time=DUE;E.tick(s,0);return s;};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('目录登记魏国236年4月功业与原文，只有魏树列出',()=>{
  const t=T.find(ID),tree=T.treeFor('jiufaWei','jiufa-253');
  assert.equal(t.name,'崇文观');assert.equal(t.profile,'jiufaWei');assert.equal(t.acquisition,'event');
  assert.equal(t.conditionText,'236年4月自动完成');assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:236,month:4,once:true});
  assert.deepEqual(t.effects,{researchTime:.1});assert.deepEqual(t.improves,{[FATIGUE]:{recruit:.05}});
  assert.equal(t.eventDialog.caption,'成都 · 魏境消息');assert.equal(t.eventDialog.effectText,'魏廷设置崇文观，征召文士');assert.equal(t.eventDialog.confirmLabel,'知晓了');
  assert.deepEqual(t.eventDialog.body,[
    '从北方回来的商旅带来消息：魏主曹叡下诏设置崇文观，征召善于文章的人入观。洛阳城中，前来应召的文士陆续抵达，官吏也开始整理典籍与旧日文章。',
    '朝会上，有人听后说道：“去年洛阳大兴宫室，如今又设崇文观。魏主倒有闲心，顾及这些事情。”',
    '蒋琬翻看着一同送来的关中军报，摇了摇头：“宫室与文事虽耗钱粮，魏国的州郡仍在运转，关中的守备也没有放松。”',
    '费祎接过军报。信中说，魏国仍在核查各地上报的钱粮和兵员，西边诸郡的军务一如往常。',
    '魏廷在洛阳安排何事，蜀汉无法左右，但边境的粮道与守军，却须时刻留心。'
  ]);
  assert.equal(T.visibleMerit(t),true);assert(tree.includes(t));assert(!T.treeFor('jiufaShu','jiufa-253').some(x=>x.id===ID));
  assert.equal(T.treeFor('jiufaWei','coalition-190'),null);assert.equal(T.treeFor('jiufaWei','yellow-184'),null);
});

test('236年4月只授魏国一次，不消耗随机数，读档保持幂等',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player),rng=s.rngState;s.time=DUE;E.tick(s,0);
    assert.equal(s.research.wei.completed.filter(id=>id===ID).length,1);
    assert.equal(s.research.wei.eventAt[ID],DUE);assert.equal(s.rngState,rng);
    assert(!s.research.shu.completed.includes(ID));
    const saved=E.validate(copy(s));E.tick(saved,0);
    assert.equal(saved.research.wei.completed.filter(id=>id===ID).length,1);
    assert.equal(saved.research.wei.eventAt[ID],DUE);
  }
  const early=make('shu');early.time=DUE-.25;E.tick(early,0);assert(!early.research.wei.completed.includes(ID),'到点前不提前授予');
});

test('兵困马乏只缓解魏国征兵减益，研究加速只属于魏国并永久生效',()=>{
  const before=make('shu'),after=fire('shu'),fatigue=T.find(FATIGUE);
  assert.equal(fatigue.improvable,true);
  assert.deepEqual(E.technologyEffects(before,'wei',fatigue),{recruit:-.25,grain:-.25,attack:-.3,movementSpeed:-.35});
  assert.deepEqual(E.technologyEffects(after,'wei',fatigue),{recruit:-.2,grain:-.25,attack:-.3,movementSpeed:-.35});
  assert.equal(E.technologyBonus(after,'wei','researchTime'),.1);
  assert.equal(E.technologyBonus(after,'shu','researchTime'),0);
  assert.equal(E.technologyBonus(before,'wei','researchTime'),0);
  const saved=E.validate(copy(after));
  assert.deepEqual(E.technologyEffects(saved,'wei',fatigue),E.technologyEffects(after,'wei',fatigue));
  assert.equal(E.technologyBonus(saved,'wei','researchTime'),.1);
  const reverted=copy(after);reverted.research.wei.completed=reverted.research.wei.completed.filter(id=>id!==ID);
  assert.equal(E.technologyBonus(reverted,'wei','researchTime'),0);
  assert.deepEqual(E.technologyEffects(reverted,'wei',fatigue),E.technologyEffects(before,'wei',fatigue));
});

console.log(`${passed} 崇文观 tests passed`);
