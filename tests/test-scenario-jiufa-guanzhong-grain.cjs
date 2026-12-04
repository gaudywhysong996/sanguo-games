const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const internal=engineExposing('awardFactionControlTechs','awardEventTech'),id='jf_wei_guanzhong_grain',merit=T.find(id);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function ready(player='shu'){
  const s=make(player);s.time=7499.75;E.tick(s,0);
  for(const [id,minimum] of Object.entries(merit.trigger.requiresSiteGrain)){const c=E.city(s,id);c.owner='wei';c.grain=minimum;}
  return s;
}
test('关中转粮目录声明241年门槛、三处本地库存、一次扣粮及完整剧情',()=>{
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:241,month:1,once:true,requiresSiteGrain:{changan:5000,tianshui:4500,'wei-rear':2000}});
  assert.equal(merit.profile,'jiufaWei');assert(T.visibleMerit(merit));assert.equal(merit.eventDialog.caption,'成都 · 魏境消息');
  assert.equal(merit.eventDialog.confirmLabel,'留意关中粮道');assert.equal(merit.eventDialog.body.length,4);
  assert.equal(merit.eventDialog.effectText,'魏国从后方调拨粮草，改善远征准备；魏军此后出兵的粮草消耗有所减轻。');
  assert.deepEqual(merit.effects,{resourceCost:{city:'wei-rear',grain:1500}});assert.deepEqual(merit.improves,{jf_wei_expedition:{sortieGrainReduction:.15}});
  assert.equal(merit.windowEffects,undefined);assert.equal(merit.choice,undefined);
});
test('日期、每处归属或每份库存任一不足均不触发，不从其他据点补足',()=>{
  const early=ready();internal.awardFactionControlTechs(early);assert(!early.research.wei.completed.includes(id));
  for(const siteId of Object.keys(merit.trigger.requiresSiteGrain))for(const change of ['grain','owner']){
    const s=ready();s.time=7500;const c=E.city(s,siteId);if(change==='grain')c.grain-=.25;else c.owner='shu';
    E.city(s,'luoyang').grain=50000;const stock=s.cities.map(c=>c.grain);internal.awardFactionControlTechs(s);
    assert(!s.research.wei.completed.includes(id),`${siteId} ${change}`);assert.deepEqual(s.cities.map(c=>c.grain),stock,'未满足不提前扣粮');
  }
});
test('三种视角按边界同时达标，后方只扣1500粮，永久改善15个百分点且读档幂等',()=>{
  for(const player of ['shu','wei',null]){
    const s=ready(player),t=T.find('jf_wei_expedition'),before=E.technologyEffects(s,'wei',t),rng=s.rngState;
    E.tick(s,.25);assert.equal(s.time,7500);assert(s.research.wei.completed.includes(id));assert.equal(s.research.wei.eventAt[id],7500);
    assert.equal(E.city(s,'changan').grain,5000+.25*E.grainProduction(s,E.city(s,'changan')),'长安不扣粮，仅正常生产');
    assert(E.city(s,'tianshui').grain>=4500,'天水不扣粮');assert(E.city(s,'wei-rear').grain>=500&&E.city(s,'wei-rear').grain<600);
    near(E.technologyEffects(s,'wei',t).sortieGrainReduction-before.sortieGrainReduction,.15);near(E.technologyEffects(s,'wei',t).marchMoneyIncrease,before.marchMoneyIncrease);
    assert.equal(s.rngState,rng);assert(!s.research.shu.completed.includes(id));
    const saved=E.validate(copy(s)),stable=copy(saved);assert.equal(internal.awardEventTech(saved,'wei',id),false);internal.awardFactionControlTechs(saved);E.validate(saved);assert.deepEqual(saved,stable);
    for(const siteId of Object.keys(merit.trigger.requiresSiteGrain))E.city(saved,siteId).grain=0;
    internal.awardFactionControlTechs(saved);near(E.technologyEffects(saved,'wei',t).sortieGrainReduction-before.sortieGrainReduction,.15);
  }
});
test('分时达标不累计，到期后的旧档满足时补授一次，过早时间戳拒绝',()=>{
  const s=ready();s.time=10000;E.city(s,'tianshui').grain=4499;internal.awardFactionControlTechs(s);assert(!s.research.wei.completed.includes(id));
  E.city(s,'tianshui').grain=4500;E.city(s,'changan').grain=4999;internal.awardFactionControlTechs(s);assert(!s.research.wei.completed.includes(id));
  E.tick(s,0);for(const [siteId,minimum] of Object.entries(merit.trigger.requiresSiteGrain))E.city(s,siteId).grain=minimum;
  E.validate(s);assert(!s.research.wei.completed.includes(id),'读档不提前补授');
  internal.awardFactionControlTechs(s);assert.equal(s.research.wei.eventAt[id],10000);assert.equal(E.city(s,'wei-rear').grain,500);
  const bad=copy(s);bad.research.wei.eventAt[id]=7499.75;assert.throws(()=>E.validate(bad),/功业时间/);
});
console.log(`${passed} Guanzhong grain tests passed`);
