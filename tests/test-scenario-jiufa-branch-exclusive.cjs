const assert=require('node:assert/strict');
const {readBrowserSource}=require('./browser-source.cjs');
const vm=require('node:vm');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const CHOICE='jf_shu_route_choice';
const known=['jf_wei_branch_mobilization','jf_wei_branch_logistics','jf_wei_branch_gate_assault'];
const copy=s=>JSON.parse(JSON.stringify(s));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}

test('魏蜀科技树中路线二研究自动带专属标记，其余条目不误标',()=>{
  const found=[];
  for(const [profile,owner] of [['jiufaWei','wei'],['jiufaShu','shu']]){
    for(const tech of T.treeFor(profile,'jiufa-253')){
      const gate=tech.researchGate?.chosenOption;
      const expected=tech.acquisition==='research'&&(gate?.owner??owner)==='shu'&&gate?.tech===CHOICE&&gate?.option==='alternate';
      assert.equal(tech.jiufaBranchExclusive===true,expected,`${profile}: ${tech.id}`);
      if(expected)found.push(tech.id);
    }
  }
  for(const id of known)assert(found.includes(id),`缺少已实装的路线二科技 ${id}`);
  for(const catalogue of [T.common,...Object.values(T.factionTrees),...Object.values(T.factionTrees190)]){
    for(const tech of catalogue)assert.notEqual(tech.jiufaBranchExclusive,true,`其他剧本误标 ${tech.id}`);
  }
});

test('新增科技沿用门槛即可自动派生标记，事件和无关条件不标记',()=>{
  const source=readBrowserSource('technologies.js');
  const original='  const api=Object.freeze({common,';
  assert(source.includes(original),'测试工厂导出位置发生变化');
  const context={UnitCatalogue:require('../src/units.js')};
  vm.runInNewContext(source.replace(original,'  root.__testFactionTech=factionTech;\n'+original),context);
  const make=(profile,gate,acquisition)=>context.__testFactionTech(profile,{
    id:'test_new_branch_technology',name:'测试科技',requires:[],effects:{},
    researchGate:{chosenOption:gate},...(acquisition?{acquisition}:{})
  });
  const gate={owner:'shu',tech:CHOICE,option:'alternate'};
  for(const profile of ['jiufaWei','jiufaShu'])assert.equal(make(profile,gate).jiufaBranchExclusive,true);
  assert.equal(make('jiufaShu',{tech:CHOICE,option:'alternate'}).jiufaBranchExclusive,true,'蜀国可以省略本方 owner');
  assert.notEqual(make('jiufaWei',{tech:CHOICE,option:'alternate'}).jiufaBranchExclusive,true,'魏国省略 owner 指魏国');
  assert.notEqual(make('jiufaShu',gate,'event').jiufaBranchExclusive,true);
  assert.notEqual(make('jiufaWei',{...gate,option:'normal'}).jiufaBranchExclusive,true);
  assert.notEqual(make('jiufaWei',{...gate,tech:'another_choice'}).jiufaBranchExclusive,true);
  assert.notEqual(make('hanCourt',gate).jiufaBranchExclusive,true);
});

test('选线、专属科技数值与重复读档不因标记变化，存档不保存标记',()=>{
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:31}),g=T.find(CHOICE).trigger;
  s.time=((g.year-s.startYear)*12+g.month-s.startMonth)*100;
  s.research.shu.completed.push(CHOICE);
  (s.research.shu.eventAt??={})[CHOICE]=s.time;
  const rng=s.rngState;
  assert.equal(E.chooseEventOption(s,'shu',CHOICE,'alternate').ok,true);
  assert.equal(s.rngState,rng);
  s.research.wei.completed.push('jf_wei_branch_logistics','jf_wei_branch_gate_assault');
  const saved=JSON.stringify(s);
  assert(!saved.includes('jiufaBranchExclusive'));
  const loaded=E.validate(JSON.parse(saved)),again=E.validate(copy(loaded));
  assert.equal(again.rngState,rng);
  assert.equal(again.research.shu.eventChoices[CHOICE],'alternate');
  for(const id of known)assert(again.research.wei.completed.includes(id));
  near(E.technologyBonus(again,'wei','recruitSpeed'),E.technologyBonus(s,'wei','recruitSpeed'));
  near(E.technologyBonus(again,'wei','siteSiegeAttackBonusAgainstProfileByKind:jiufaShu:pass'),.2);
  near(E.technologyEffects(again,'wei',T.find('jf_wei_fatigue')).grain,E.technologyEffects(s,'wei',T.find('jf_wei_fatigue')).grain);
  assert(!JSON.stringify(again).includes('jiufaBranchExclusive'));
});

test('未选路线的旧战局可正常读取且不消耗随机数、不凭空获得路线科技',()=>{
  const old=E.createMapGame({mapId:'jiufa',player:'shu',rngState:31});
  const rng=old.rngState;
  const loaded=E.validate(copy(old)),again=E.validate(copy(loaded));
  assert.equal(again.rngState,rng);
  for(const id of known)assert(!again.research.wei.completed.includes(id));
  assert(!JSON.stringify(again).includes('jiufaBranchExclusive'));
});
console.log(`${count} 项路线专属科技标记检查通过`);
