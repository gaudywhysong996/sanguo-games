const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const ID='jf_shu_branch_burn_plank',ROUTE='jf_shu_route_choice';
const roads=[['yangping','baishui'],['baishui','jiameng'],['jiameng','jiange']];
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function state(option='alternate'){
  const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);
  s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};
  if(option)assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);
  for(const c of s.cities){c.grain=50000;c.money=50000;}
  return s;
}
function army(owner,from,to,extra={}){return {id:'plank-test',owner,from,to,troops:300,morale:100,progress:.5,statuses:[],hero:null,deputies:[],...extra};}
function openResearch(s){s.research.shu.completed.push(ID);}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('蜀国路线二专属研究，前置与三条受影响道路',()=>{
  const tech=T.find(ID);assert(tech);assert.equal(tech.profile,'jiufaShu');assert.equal(tech.acquisition,'research');assert.equal(tech.jiufaBranchExclusive,true);
  assert.deepEqual(tech.researchGate.chosenOption,{owner:'shu',tech:ROUTE,option:'alternate'});
  assert.deepEqual(tech.effects.enemyRoadDisruption,{affectedProfile:'jiufaWei',roads,speedPenalty:.2,grainIncrease:.2});
  for(const option of [null,'normal']){
    const s=state(option);assert(!E.researchQuote(s,'shu',ID,'chengdu').ok);
    const bad=copy(s);bad.research.shu.completed.push(ID);assert.throws(()=>E.validate(bad),/科技前置缺失/);
  }
  const s=state();assert(E.researchQuote(s,'shu',ID,'chengdu').ok);
  assert(!T.treeFor('jiufaWei','jiufa-253').some(t=>t.id===ID));
  assert(!T.forFaction({technologyProfile:'jiufaShu'},'coalition-190').some(t=>t.id===ID));
});

test('研究前后已有部队逐段实时减速，正反方向、增援与回撤均适用',()=>{
  const before=state(),after=E.validate(copy(before));openResearch(after);
  for(const [a,b] of roads)for(const [from,to] of [[a,b],[b,a]])for(const extra of [{},{withdrawal:{route:[from,to]}},{support:{destination:to}}]){
    const unit=army('wei',from,to,extra),normal=E.armyTravelTime(before,unit),slowed=E.armyTravelTime(after,unit);
    near(slowed,normal/.8);
    const shu=army('shu',from,to,extra);near(E.armyTravelTime(after,shu),E.armyTravelTime(before,shu));
  }
  for(const [from,to] of [['chencang','yangping'],['jiange','zitong']]){
    const unit=army('wei',from,to);near(E.armyTravelTime(after,unit),E.armyTravelTime(before,unit));
  }
  const marching=state();Object.assign(E.city(marching,'yangping'),{owner:'wei',troops:1000,grain:50000,money:50000,governor:null});
  assert(E.send(marching,'yangping','baishui',.3,null,[],null,true));
  const active=E.validate(copy(marching)),id=active.armies.at(-1).id;openResearch(active);
  marching.aiClock=active.aiClock=1e9;
  E.tick(marching,.25);E.tick(active,.25);
  near(active.armies.find(a=>a.id===id).progress,marching.armies.find(a=>a.id===id).progress*.8);
  const restored=E.validate(copy(E.validate(copy(after))));
  near(E.armyTravelTime(restored,army('wei','yangping','baishui')),E.armyTravelTime(after,army('wei','yangping','baishui')));
  restored.research.shu.completed=restored.research.shu.completed.filter(id=>id!==ID);
  near(E.armyTravelTime(restored,army('wei','yangping','baishui')),E.armyTravelTime(before,army('wei','yangping','baishui')));
});

test('魏军按完整出征路线加收一次粮草，报价和实际扣费一致',()=>{
  const base=state(),enhanced=E.validate(copy(base));openResearch(enhanced);
  for(const s of [base,enhanced]){
    for(const id of ['yangping','baishui','jiameng']){const c=E.city(s,id);Object.assign(c,{owner:'wei',troops:1000,grain:50000,money:50000,governor:null});}
    E.city(s,'jiange').owner='shu';
  }
  const quote=(s,from,target,launch)=>E.previewExpedition(s,from,.3,null,null,[],[],target,launch);
  const via={via:'baishui',direct:false},one={via:'baishui',direct:true};
  const multibase=quote(base,'yangping','jiange',via),multi=quote(enhanced,'yangping','jiange',via);
  assert(multibase.ok&&multi.ok,`${multibase.reason}/${multi.reason}`);
  assert.equal(multi.cost,Math.ceil(multibase.cost*1.2-1e-9),'多段只增收一次');
  const singleBase=quote(base,'yangping','baishui',one),single=quote(enhanced,'yangping','baishui',one);
  assert(singleBase.ok&&single.ok);assert.equal(single.cost,Math.ceil(singleBase.cost*1.2-1e-9));
  const normalBase=quote(base,'changan','mei',{via:'mei',direct:true}),normal=quote(enhanced,'changan','mei',{via:'mei',direct:true});
  assert(normalBase.ok&&normal.ok);assert.equal(normal.cost,normalBase.cost,'未经过指定道路不加耗粮');
  for(const s of [base,enhanced])Object.assign(E.city(s,'baishui'),{owner:'shu',troops:1000,grain:50000,money:50000,governor:null});
  const shuBase=quote(base,'baishui','yangping',{via:'yangping',direct:true}),shu=quote(enhanced,'baishui','yangping',{via:'yangping',direct:true});
  assert(shuBase.ok&&shu.ok);assert.equal(shu.cost,shuBase.cost,'蜀军经过相同道路不加耗粮');
  for(const s of [base,enhanced])E.city(s,'baishui').owner='wei';
  const from=E.city(enhanced,'yangping'),available=from.grain;
  assert(E.send(enhanced,'yangping','baishui',.3,null,[],null,false,[],'jiange'));
  near(available-from.grain,multi.cost);
});

test('旧档兼容，科技必须完成才生效，研究与读档不重复扣费',()=>{
  const s=state(),q=E.researchQuote(s,'shu',ID,'chengdu');assert(q.ok,q.reason);
  const unit=army('wei','yangping','baishui'),before=E.armyTravelTime(s,unit),stock=E.city(s,'chengdu').grain;
  assert(E.startResearch(s,'shu',ID,'chengdu').ok);near(stock-E.city(s,'chengdu').grain,q.cost);
  near(E.armyTravelTime(s,unit),before);
  const loading=E.validate(copy(s));assert.equal(loading.research.shu.active.id,ID);
  E.tick(loading,q.duration);assert(loading.research.shu.completed.includes(ID));
  const restored=E.validate(copy(E.validate(copy(loading))));near(E.armyTravelTime(restored,unit),before/.8);
  assert.equal(restored.research.shu.completed.filter(id=>id===ID).length,1);
  const old=state(null);delete old.jiufaRouteEnabled;old.research.shu.completed=old.research.shu.completed.filter(id=>id!==ROUTE);delete old.research.shu.eventAt[ROUTE];
  assert(!E.researchQuote(E.validate(copy(old)),'shu',ID,'chengdu').ok);
});
test('经过栈道增援仍按增援计算，不附加敌境远征士气损失；粮草不足不出兵',()=>{
  const s=state();openResearch(s);
  for(const id of ['yangping','baishui'])Object.assign(E.city(s,id),{owner:'wei',troops:1000,grain:50000,money:50000,governor:null});
  const q=E.previewExpedition(s,'yangping',.3,null,null,[],[],'baishui');
  assert(q.ok);assert.equal(q.roadGrainFactor,1.2);assert.equal(q.expeditionDistance,undefined);
  const poor=E.validate(copy(s));E.city(poor,'yangping').grain=q.cost-1;
  const before=E.city(poor,'yangping').grain,armies=poor.armies.length;
  assert(!E.send(poor,'yangping','baishui',.3,null,[],null,true));
  assert.equal(E.city(poor,'yangping').grain,before);assert.equal(poor.armies.length,armies);
  assert(E.send(s,'yangping','baishui',.3,null,[],null,true));
  assert.equal(s.armies.at(-1).expeditionKm,undefined);
});
console.log(`${passed} 项烧毁栈道检查通过`);
