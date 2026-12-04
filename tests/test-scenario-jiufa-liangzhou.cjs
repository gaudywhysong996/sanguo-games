const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const internal=engineExposing('awardFactionControlTechs'),id='jf_shu_liangzhou',merit=T.find(id);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function ready(player='shu',held=[]){
  const s=make(player);s.time=3899.75;E.tick(s,0);
  for(const site of ['wudu','chencang']){const c=E.city(s,site);c.owner=held.includes(site)?'shu':'wei';c.governor=null;delete c.skillEvents;}
  return s;
}
test('遥望凉州声明238年起任意一处归属门槛、完整五段剧情与永久改善',()=>{
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:238,month:1,once:true,requiresAnyOwnedSite:['wudu','chencang']});
  assert.equal(merit.eventDialog.caption,'汉中 · 军议');assert.equal(merit.eventDialog.confirmLabel,'探查陇右，筹备粮道');assert.equal(merit.eventDialog.body.length,5);
  assert.equal(merit.eventDialog.effectText,'姜维留意西北局势，蜀军重新筹划陇右粮道。日后出兵的粮草负担有所减轻。');
  assert.deepEqual(merit.improves,{jf_shu_expedition:{sortieGrainReduction:.15}});assert.deepEqual(merit.effects,{});
  assert.equal(merit.windowEffects,undefined);assert.equal(merit.choice,undefined);assert(T.visibleMerit(merit));
});
test('日期未到、两处均失守或中立时等待，之后取得任意一处才触发',()=>{
  const early=ready('shu',['wudu','chencang']);internal.awardFactionControlTechs(early);assert(!early.research.shu.completed.includes(id));
  const s=ready();s.time=3900;internal.awardFactionControlTechs(s);assert(!s.research.shu.completed.includes(id));
  for(const site of ['wudu','chencang'])E.city(s,site).owner=null;
  internal.awardFactionControlTechs(s);assert(!s.research.shu.completed.includes(id));
  E.city(s,'chencang').owner='shu';internal.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(id));assert.equal(s.research.shu.eventAt[id],3900);
});
test('三种视角控制武都、陈仓任一或两者均可达成，只改善蜀国粮耗且不扣资源',()=>{
  for(const player of ['shu','wei',null])for(const held of [['wudu'],['chencang'],['wudu','chencang']]){
    const s=ready(player,held),expedition=T.find('jf_shu_expedition'),before=E.technologyEffects(s,'shu',expedition),stock=s.cities.map(c=>[c.troops,c.grain,c.money]),rng=s.rngState;
    s.time=3900;internal.awardFactionControlTechs(s);assert.equal(s.research.shu.eventAt[id],3900);assert(!s.research.wei.completed.includes(id));assert.equal(s.rngState,rng);assert.deepEqual(s.cities.map(c=>[c.troops,c.grain,c.money]),stock);
    const after=E.technologyEffects(s,'shu',expedition);near(after.sortieGrainReduction-before.sortieGrainReduction,.15);near(after.marchMoneyIncrease,before.marchMoneyIncrease);
    const base=E.validate(copy(s));base.research.shu.completed=base.research.shu.completed.filter(x=>x!==id);delete base.research.shu.eventAt[id];
    const c=E.city(s,'hanzhong'),b=E.city(base,'hanzhong');c.governor=b.governor=null;
    near(E.expeditionGrain(100,base,b)-E.expeditionGrain(100,s,c),30);near(E.technologyBonus(s,'wei','sortieGrainReduction'),E.technologyBonus(base,'wei','sortieGrainReduction'));
    const saved=E.validate(copy(s)),stable=copy(saved);internal.awardFactionControlTechs(saved);E.validate(saved);assert.deepEqual(saved,stable);
  }
});
test('引擎推进接入触发，失守后改善保留，旧档到期补授且拒绝过早时间戳',()=>{
  const s=ready('shu',['wudu']);E.tick(s,.25);assert.equal(s.time,3900);assert(s.research.shu.completed.includes(id));
  const value=E.technologyEffects(s,'shu',T.find('jf_shu_expedition')).sortieGrainReduction;
  E.city(s,'wudu').owner='wei';E.city(s,'wudu').governor=null;delete E.city(s,'wudu').skillEvents;internal.awardFactionControlTechs(s);near(E.technologyEffects(s,'shu',T.find('jf_shu_expedition')).sortieGrainReduction,value);
  const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  const old=ready('shu',['chencang']);old.time=4000;E.tick(old,0);assert.equal(old.research.shu.eventAt[id],4000);
  const bad=copy(old);bad.research.shu.eventAt[id]=3899.75;assert.throws(()=>E.validate(bad),/功业时间/);
});
console.log(`${passed} Liangzhou tests passed`);
