const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const G=engineExposing('attackDamage');
const ID='jf_wei_branch_gate_assault',ROUTE='jf_shu_route_choice',MOB='jf_wei_branch_mobilization';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function state(option){
  const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);
  s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};
  if(option)assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);
  for(const c of s.cities.filter(c=>c.owner==='wei')){c.grain=6000;c.money=3000;}
  return s;
}
function hit(s,owner,site,from){
  const target=E.city(s,site);target.troops=4000;
  const army={id:'branch-gate-test',owner,from,to:site,troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
  E.applyNamedStatus(s,army,'berserk',30);
  return G.attackDamage(s,army,target,0,()=>.999,false,false).amount;
}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('目录、路线选择前置、跨剧本与伪造档隔离',()=>{
  const t=T.find(ID);assert(t);assert.equal(t.acquisition,'research');assert.equal(t.profile,'jiufaWei');
  assert.deepEqual(t.requires,[]);assert.deepEqual([t.cost,t.moneyCost,t.duration],[2500,1800,90]);
  assert.deepEqual(t.researchGate.chosenOption,{owner:'shu',tech:ROUTE,option:'alternate'});
  assert.deepEqual(t.effects,{siteSiegeAttackBonusAgainstProfileByKind:{jiufaShu:{pass:.2}}});
  assert(!T.treeFor('jiufaShu','jiufa-253').includes(t));assert(!T.forFaction({technologyProfile:'jiufaWei'},'coalition-190').includes(t));
  for(const option of [null,'normal']){
    const s=state(option);assert(!E.researchQuote(s,'wei',ID,'changan').ok);
    const bad=copy(s);bad.research.wei.completed.push(ID);assert.throws(()=>E.validate(bad),/科技前置缺失/);
  }
  const old=state();delete old.jiufaRouteEnabled;old.research.shu.completed=old.research.shu.completed.filter(id=>id!==ROUTE);delete old.research.shu.eventAt[ROUTE];
  assert(!E.researchQuote(E.validate(copy(old)),'wei',ID,'changan').ok);
  const active=state('alternate');assert(E.startResearch(active,'wei',ID,'changan').ok);
  active.research.shu.eventChoices={...active.research.shu.eventChoices,[ROUTE]:'normal'};
  active.research.wei.completed=active.research.wei.completed.filter(id=>id!==MOB);
  delete active.jiufaBranchLossEligibility;
  assert.throws(()=>E.validate(copy(active)),/正在研究的科技无效/);
});
test('路线二扣费研究，读档不中断且完成记录幂等',()=>{
  const s=state('alternate'),c=E.city(s,'changan'),q=E.researchQuote(s,'wei',ID,c.id);assert(q.ok,q.reason);
  const before=[c.grain,E.factionMoney(s,'wei')];assert(E.startResearch(s,'wei',ID,c.id).ok);
  near(c.grain,before[0]-q.cost);near(E.factionMoney(s,'wei'),before[1]-q.moneyCost);
  const loaded=E.validate(copy(s));assert.equal(loaded.research.wei.active.id,ID);
  E.tick(loaded,q.duration-.25);assert(!loaded.research.wei.completed.includes(ID));
  E.tick(loaded,.25);assert(loaded.research.wei.completed.includes(ID));
  const again=E.validate(copy(E.validate(copy(loaded))));assert.equal(again.research.wei.completed.filter(x=>x===ID).length,1);
  again.research.wei.completed=again.research.wei.completed.filter(x=>x!==MOB);
  assert(E.validate(copy(again)).research.wei.completed.includes(ID));
});
test('只增伤魏军攻蜀属关隘，涵盖多关、易主及城池',()=>{
  const before=state('alternate'),after=E.validate(copy(before));after.research.wei.completed.push(ID);
  for(const [site,from] of [['yangping','chencang'],['baishui','yangping'],['jiange','jiameng']]){
    const a=hit(after,'wei',site,from),b=hit(before,'wei',site,from);assert(b>0);assert(Math.abs(a-Math.round(b*1.2))<=1,`${site}: ${a}/${b}`);
  }
  assert.equal(hit(after,'wei','hanzhong','ziwugu'),hit(before,'wei','hanzhong','ziwugu'),'普通城市无增伤');
  for(const s of [before,after]){E.city(s,'qishan').owner='shu';E.city(s,'qishan').governor=null;}
  assert.equal(hit(after,'wei','qishan','tianshui'),hit(before,'wei','qishan','tianshui'),'小据点无增伤');
  for(const s of [before,after]){E.city(s,'wuguan').owner='shu';E.city(s,'wuguan').governor=null;}
  assert(hit(after,'wei','wuguan','changan')>hit(before,'wei','wuguan','changan'),'易手后的其他关隘同样生效');
  for(const s of [before,after]){E.city(s,'yangping').owner='wei';E.city(s,'yangping').governor=null;}
  assert.equal(hit(after,'wei','yangping','chencang'),hit(before,'wei','yangping','chencang'),'魏属关隘无增伤');
  for(const s of [before,after])E.city(s,'yangping').owner=null;
  assert.equal(hit(after,'wei','yangping','chencang'),hit(before,'wei','yangping','chencang'),'无主关隘无增伤');
  for(const s of [before,after])E.city(s,'yangping').owner='shu';
  assert(hit(after,'wei','yangping','chencang')>hit(before,'wei','yangping','chencang'),'转回蜀属后恢复增伤');
  for(const s of [before,after])s.factionTechnologyProfiles.shu='jiufaWei';
  assert.equal(hit(after,'wei','yangping','chencang'),hit(before,'wei','yangping','chencang'),'其他势力类型关隘无增伤');
});
test('与已有攻关普攻增伤相加，不影响野战、守城反击和城防损耗',()=>{
  const before=state('alternate'),after=E.validate(copy(before));
  for(const s of [before,after])s.research.wei.completed.push('jf_wei_breach_engines');
  after.research.wei.completed.push(ID);
  const a=hit(after,'wei','yangping','chencang'),b=hit(before,'wei','yangping','chencang');
  assert(Math.abs(a-Math.round(b*1.3/1.1))<=1,`同类加算: ${a}/${b}`);
  const army=owner=>({id:`${owner}-field`,owner,from:owner==='wei'?'chencang':'yangping',to:owner==='wei'?'yangping':'chencang',troops:2000,morale:100,progress:.5,statuses:[],hero:null,deputies:[]});
  const field=s=>G.attackDamage(s,army('wei'),army('shu'),0,()=>.999,false,false).amount;
  const counter=s=>{const c=E.city(s,'yangping');c.troops=4000;return G.attackDamage(s,c,army('wei'),0,()=>.999,false,false).amount;};
  assert.equal(field(after),field(before));assert.equal(counter(after),counter(before));
  near(E.siegeWear(after,E.city(after,'yangping')),E.siegeWear(before,E.city(before,'yangping')));
  near(E.cityMaxDurability(E.city(after,'yangping'),after),E.cityMaxDurability(E.city(before,'yangping'),before));
});
test('AI 只在路线二研究，查询不消耗随机数',()=>{
  for(const option of [null,'normal','alternate']){
    const s=state(option),rng=s.rngState;E.researchQuote(s,'wei',ID,'changan');assert.equal(s.rngState,rng);
    if(option==='alternate')s.research.wei.completed.push('jf_wei_branch_logistics');
    E.aiResearch(s,'wei');if(option==='alternate')assert.equal(s.research.wei.active?.id,ID);else assert.notEqual(s.research.wei.active?.id,ID);
  }
});
test('增伤不新增普攻随机抽取',()=>{
  const before=state('alternate'),after=E.validate(copy(before));after.research.wei.completed.push(ID);
  function rolls(s){const target=E.city(s,'yangping');target.troops=4000;
    const a={id:'rng-test',owner:'wei',from:'chencang',to:'yangping',troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
    let count=0;G.attackDamage(s,a,target,0,()=>{count++;return .999;},false,false);return count;
  }
  assert.equal(rolls(before),rolls(after));
});
console.log(`${passed} 项路线二攻关科技检查通过`);
