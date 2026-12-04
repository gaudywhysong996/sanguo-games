const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const ID='jf_wei_branch_mobilization',CHOICE='jf_shu_route_choice';
const make=()=>E.createMapGame({mapId:'jiufa',player:'shu',rngState:31});
const copy=s=>JSON.parse(JSON.stringify(s));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const tech=T.find(ID),choice=T.find(CHOICE);
function pending(){
  const s=make(),g=choice.trigger;
  s.time=((g.year-s.startYear)*12+g.month-s.startMonth)*100;
  s.research.shu.completed.push(CHOICE);
  (s.research.shu.eventAt??={})[CHOICE]=s.time;
  return s;
}
function decide(s,option){const result=E.chooseEventOption(s,'shu',CHOICE,option);assert.equal(result.ok,true,JSON.stringify(result));return s;}
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}

test('科技属于魏国研究树，不能被当作功业或普通研究',()=>{
  assert(tech && T.treeFor('jiufaWei','jiufa-253').includes(tech));
  assert(!T.treeFor('jiufaShu','jiufa-253').includes(tech));
  assert(!T.forFaction({technologyProfile:'jiufaWei'},'coalition-190').includes(tech));
  assert.equal(tech.acquisition,'research');assert.equal(tech.eventOnly,true);
  assert.deepEqual(tech.researchGate.chosenOption,{owner:'shu',tech:CHOICE,option:'alternate'});
  assert(!T.visibleMerit(tech));
  const s=pending();assert(!E.researchQuote(s,'wei',ID,'changan').ok);
});

test('正常路线不发强化；第二路线瞬时授予一次，不能改变选择',()=>{
  const normal=decide(pending(),'normal'),alternate=pending();
  assert(!normal.research.wei.completed.includes(ID));
  const rng=alternate.rngState,cityBefore=copy(E.city(alternate,'changan'));
  decide(alternate,'alternate');
  assert.equal(alternate.rngState,rng);
  assert.deepEqual(E.city(alternate,'changan'),cityBefore);
  assert.equal(alternate.research.wei.completed.filter(id=>id===ID).length,1);
  assert.equal(E.chooseEventOption(alternate,'shu',CHOICE,'alternate').ok,false);
  assert.equal(E.chooseEventOption(alternate,'shu',CHOICE,'normal').ok,false);
  assert.equal(alternate.research.wei.completed.filter(id=>id===ID).length,1);
});

test('第二路线改善当前值，生产和出兵实际生效，蜀国数值不变',()=>{
  const before=decide(pending(),'normal'),after=decide(pending(),'alternate');
  for(const [key,value] of Object.entries(tech.effects))near(E.technologyBonus(after,'wei',key)-E.technologyBonus(before,'wei',key),value);
  for(const [id,changes] of Object.entries(tech.improves))for(const [key,value] of Object.entries(changes)){
    const target=T.find(id);
    near(E.technologyEffects(after,'wei',target)[key]-E.technologyEffects(before,'wei',target)[key],value);
  }
  near(E.technologyBonus(after,'shu','recruitSpeed'),E.technologyBonus(before,'shu','recruitSpeed'));
  for(const id of ['changan','wei-rear']){
    const a=E.city(after,id),b=E.city(before,id);
    Object.assign(a,{troops:0,grain:100,money:100,publicSupport:100});
    Object.assign(b,{troops:0,grain:100,money:100,publicSupport:100});
    for(const rate of [E.recruitmentRate,E.grainProduction,E.moneyProduction])assert(rate(after,a)>rate(before,b),`${id} 生产未提高`);
  }
  assert(E.expeditionGrain(100,after,E.city(after,'changan'))<E.expeditionGrain(100,before,E.city(before,'changan')));
});

test('其他改善叠加后允许转正，移除科技后只撤销自身贡献',()=>{
  const s=decide(pending(),'alternate');
  for(const id of ['wellfields','terraces','jf_wei_yongliang_farming','jf_wei_frontier_storehouses'])s.research.wei.completed.push(id);
  const fatigue=T.find('jf_wei_fatigue');
  assert(E.technologyEffects(s,'wei',fatigue).grain>0,'改善超过原减益时允许为正值');
  const before=E.technologyEffects(s,'wei',fatigue).grain;
  s.research.wei.completed=s.research.wei.completed.filter(id=>id!==ID);
  near(E.technologyEffects(s,'wei',fatigue).grain,before-.15);
  near(E.technologyBonus(s,'wei','grainSpeed'),0);
  E.tick(s,0);
  assert(!s.research.wei.completed.includes(ID),'选线后移除不自动重发');
  const restored=E.validate(copy(s));
  assert(!restored.research.wei.completed.includes(ID),'读档不重发');
  assert.equal(restored.research.shu.eventChoices[CHOICE],'alternate');
});

test('已授予科技与选择在重复存读档后保持一次，旧档不会自行取得',()=>{
  const s=decide(pending(),'alternate'),saved=E.validate(copy(s)),again=E.validate(copy(saved));
  assert.equal(again.research.wei.completed.filter(id=>id===ID).length,1);
  assert.equal(again.research.shu.eventChoices[CHOICE],'alternate');
  near(E.technologyBonus(again,'wei','grainSpeed'),E.technologyBonus(s,'wei','grainSpeed'));
  const old=E.validate(copy(make()));
  assert(!old.research.wei.completed.includes(ID));
});

test('存档伪造科技而未择定路线二时被拒绝',()=>{
  for(const option of [null,'normal']){
    const s=pending();if(option)decide(s,option);
    s.research.wei.completed.push(ID);
    assert.throws(()=>E.validate(copy(s)),/科技前置缺失/);
  }
});
console.log(`${count} 项路线科技检查通过`);
