const assert=require('node:assert/strict');
const {engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('aiResearchDemand');
function make(){
  const s=E.createGame({rulers:{leaders:{shu:null,wei:null,wu:null}}});s.time=60;
  for(const c of s.cities)Object.assign(c,{owner:'wei',troops:400,governor:null,publicSupport:100,grain:E.cityGrainCapacity(c,s)*.5,money:E.cityMoneyCapacity(c,s)*.5});
  s.research.wei.completed=['households','drillground','wellfields','market'];
  return s;
}
const needs=(s,defense=[])=>E.aiResearchDemand(s,'wei',s.cities.filter(c=>c.owner==='wei'),defense);
{
  const s=make(),before=JSON.stringify(s),d=needs(s);
  assert.equal(JSON.stringify(s),before,'需求规划只读，包括随机序列');
  assert.equal(d.grainCapacity,.6);assert.equal(d.support,.6);assert.equal(d.trainingMoney,.6);
  for(const c of s.cities){c.grain=E.cityGrainCapacity(c,s)*.95;c.money=E.cityMoneyCapacity(c,s)*.95;c.publicSupport=55;c.cavalry=c.troops/4;}
  const urgent=needs(s);for(const key of ['grainCapacity','moneyCapacity','support','trainingMoney'])assert.equal(urgent[key],-.6,key);
  assert(Object.values(urgent).every(v=>v>=-.6&&v<=.6));
}
{
  const s=make();for(const c of s.cities)c.grain=E.cityGrainCapacity(c,s)*.95;
  const rng=s.rngState;E.aiResearch(s,'wei');assert.equal(s.research.wei.active?.id,'granary','接近满粮优先扩容');assert.equal(s.rngState,rng);
  E.validate(s);const copy=JSON.parse(JSON.stringify(s));E.validate(copy);assert.deepEqual(copy,s);
}
for(const support of [55,100]){
  const s=make();for(const c of s.cities)c.publicSupport=support;
  E.aiResearch(s,'wei');assert(s.research.wei.active);
  if(support===55)assert.equal(s.research.wei.active.id,'office','低民心优先恢复');
  else assert.notEqual(s.research.wei.active.id,'office','满民心不急于研究恢复');
}
{
  const s=make(),home=E.city(s,'jiangling');home.owner='shu';
  assert(E.send(s,'xiangyang',home.id,.5,null));
  assert.equal(needs(s).besiegingDamageBonus,-.6,'进攻部队在途时提升攻城研究权重');
  const defend=needs(s,[{attack:100}]);assert.equal(defend.wear,-.6);assert.equal(defend.besiegingDamageBonus,.4,'受攻时更重视城防');
}
{
  const s=make();for(const c of s.cities)c.money=0;
  E.aiResearch(s,'wei');assert.equal(s.research.wei.active,null,'需求权重不绕过金钱留存规则');
  const j=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17}),rear=E.city(j,'wei-rear');
  assert.equal(E.aiResearchDemand(j,'wei',[rear],[]).support,.6,'无民心后方节点不构成恢复需求');
}
console.log('PASS AI研究需求只读、仓储与民心选项、兵种配置、攻守权重、资源约束和存档兼容');
