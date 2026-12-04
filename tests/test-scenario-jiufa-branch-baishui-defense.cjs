const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const C=engineExposing('attackDamage','siteSiegeDefenseDamageFactor','completeResearch');
const ID='jf_shu_branch_baishui_defense',ROUTE='jf_shu_route_choice';
function state(option){
  const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);
  s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};
  if(option)assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);
  for(const c of s.cities.filter(c=>c.owner==='shu')){c.grain=6000;c.money=3000;}
  return s;
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function hit(s,site){
  const target=E.city(s,site);target.troops=4000;
  const attacker={id:'baishui-defense-test',owner:'wei',from:site==='jiameng'?'baishui':'yangping',to:site,troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
  E.applyNamedStatus(s,attacker,'berserk',30);
  return C.attackDamage(s,attacker,target,0,()=>.999,false,false).amount;
}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('目录、路线门槛、持关条件和专属标记',()=>{
  const t=T.find(ID);assert.equal(t.name,'白水固守');assert.equal(t.profile,'jiufaShu');assert.equal(t.jiufaBranchExclusive,true);
  assert.deepEqual(t.requires,[]);assert.deepEqual([t.cost,t.moneyCost,t.duration],[1300,1000,60]);
  assert.deepEqual(t.researchGate,{chosenOption:{owner:'shu',tech:ROUTE,option:'alternate'},siteOwner:{site:'baishui',owner:'shu'}});
  assert.deepEqual(t.effects,{siteSiegeDefenseReduction:{baishui:.1}});
  assert.deepEqual(t.improves,{jf_shu_laomin:{grain:-.05,money:-.05}});
  for(const option of [null,'normal']){
    const s=state(option);assert(!E.researchQuote(s,'shu',ID,'chengdu').ok);
    const bad=copy(s);bad.research.shu.completed.push(ID);assert.throws(()=>E.validate(bad),/科技前置缺失/);
  }
  const s=state('alternate'),pass=E.city(s,'baishui');
  assert(E.researchQuote(s,'shu',ID,'chengdu').ok);
  for(const owner of ['wei',null]){pass.owner=owner;assert.match(E.researchQuote(s,'shu',ID,'chengdu').reason,/控制白水关/);}
  assert(!T.treeFor('jiufaWei','jiufa-253').some(t=>t.id===ID));
});
test('新研究耗时60秒，旧在研期限和折扣期限按原记录保留',()=>{
  const s=state('alternate'),q=E.researchQuote(s,'shu',ID,'chengdu');
  assert.equal(q.duration,60);assert(E.startResearch(s,'shu',ID,'chengdu').ok);
  assert.equal(s.research.shu.active.readyAt,s.time+60);
  const old=copy(s);old.research.shu.active.readyAt=old.time+70;delete old.research.shu.active.duration;
  const discounted=copy(old);discounted.research.shu.active.duration=63;discounted.research.shu.active.readyAt=discounted.time+63;
  assert.equal(E.validate(copy(discounted)).research.shu.active.readyAt,discounted.time+63);
  const invalid=copy(old);invalid.research.shu.active.duration=71;invalid.research.shu.active.readyAt=invalid.time+71;
  assert.throws(()=>E.validate(invalid),/正在研究的科技无效/);
  const loaded=E.validate(copy(E.validate(copy(old))));assert.equal(loaded.research.shu.active.readyAt,old.time+70);
  loaded.time=loaded.research.shu.active.readyAt-.01;C.completeResearch(loaded);assert(!loaded.research.shu.completed.includes(ID));
  loaded.time+=.01;C.completeResearch(loaded);assert(loaded.research.shu.completed.includes(ID));
});
test('研究完成才加重劳民伤财，失守和收复后持续且不影响魏国',()=>{
  const s=state('alternate'),shu=T.find('jf_shu_laomin'),wei=T.find('jf_wei_fatigue');
  const initial=E.technologyEffects(s,'shu',shu),weiInitial=E.technologyEffects(s,'wei',wei);
  assert(E.startResearch(s,'shu',ID,'chengdu').ok);
  const pending=E.technologyEffects(s,'shu',shu);near(pending.grain,initial.grain);near(pending.money,initial.money);
  s.time=s.research.shu.active.readyAt;C.completeResearch(s);
  let after=E.technologyEffects(s,'shu',shu);near(after.grain,initial.grain-.05);near(after.money,initial.money-.05);
  assert.deepEqual(E.technologyEffects(s,'wei',wei),weiInitial);
  for(const owner of ['wei','shu']){
    E.city(s,'baishui').owner=owner;E.city(s,'baishui').governor=null;
    after=E.technologyEffects(s,'shu',shu);near(after.grain,initial.grain-.05);near(after.money,initial.money-.05);
  }
  const loaded=E.validate(copy(E.validate(copy(s))));
  after=E.technologyEffects(loaded,'shu',shu);near(after.grain,initial.grain-.05);near(after.money,initial.money-.05);
  assert.equal(loaded.research.shu.completed.filter(id=>id===ID).length,1);
});
test('路线二正常扣费并研究，立项后失关不取消，存读档保留',()=>{
  const s=state('alternate'),c=E.city(s,'chengdu'),q=E.researchQuote(s,'shu',ID,c.id),money=E.factionMoney(s,'shu'),grain=c.grain;
  assert(q.ok,q.reason);assert(E.startResearch(s,'shu',ID,c.id).ok);near(c.grain,grain-q.cost);near(E.factionMoney(s,'shu'),money-q.moneyCost);
  E.city(s,'baishui').owner='wei';E.city(s,'baishui').governor=null;
  const loaded=E.validate(copy(s));assert.equal(loaded.research.shu.active.id,ID);
  E.tick(loaded,q.duration);assert(loaded.research.shu.completed.includes(ID));
  const again=E.validate(copy(E.validate(copy(loaded))));assert.equal(again.research.shu.completed.filter(id=>id===ID).length,1);
});
test('白水守军普攻免伤生效、与既有科技叠加，易主停效收复恢复',()=>{
  const before=state('alternate'),after=E.validate(copy(before));after.research.shu.completed.push(ID);
  const base=C.siteSiegeDefenseDamageFactor(before,'shu','baishui'),enhanced=C.siteSiegeDefenseDamageFactor(after,'shu','baishui');
  assert(enhanced<base);assert(hit(after,'baishui')<hit(before,'baishui'));
  assert.equal(hit(after,'jiameng'),hit(before,'jiameng'),'只增强白水关');
  for(const s of [before,after])s.research.shu.completed.push('jf_shu_qinling_garrisons','jf_shu_baishui_defense');
  near(E.technologyBonus(before,'shu','siteSiegeDefenseReduction:baishui'),.2);
  near(E.technologyBonus(after,'shu','siteSiegeDefenseReduction:baishui'),.3);
  near(C.siteSiegeDefenseDamageFactor(after,'wei','baishui'),C.siteSiegeDefenseDamageFactor(before,'wei','baishui'));
  for(const s of [before,after]){E.city(s,'baishui').owner='wei';E.city(s,'baishui').governor=null;}
  assert.equal(hit(after,'baishui'),hit(before,'baishui'),'魏国控制时不继承蜀国科技');
  for(const s of [before,after])E.city(s,'baishui').owner='shu';
  assert(C.siteSiegeDefenseDamageFactor(after,'shu','baishui')<C.siteSiegeDefenseDamageFactor(before,'shu','baishui'),'蜀国收复后恢复');
  assert(hit(after,'baishui')<=hit(before,'baishui'),'实际伤害经取整可能相同');
});
console.log(`${passed} 项路线二白水固守检查通过`);
