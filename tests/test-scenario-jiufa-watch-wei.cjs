const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const internal=engineExposing('eventWindow'),id='jf_shu_watch_wei',merit=T.find(id);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function due(player='shu'){const s=make(player);s.time=4000;E.tick(s,0);return s;}
function effects(s,id){return E.technologyEffects(s,'shu',T.find(id));}
test('238年2月授予一次，原文与选项完整，未选择不生效',()=>{
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:238,month:2,once:true});assert.equal(merit.eventDialog.caption,'成都 · 大将军府');
  assert.equal(merit.eventDialog.effectText,'魏廷新定，蜀汉可派人探查关中，也可暂缓用兵、积蓄粮草。');assert.equal(merit.eventDialog.body.length,4);
  assert.deepEqual(merit.choice.options.map(o=>o.label),['派出斥候，探查关中','暂缓用兵，积蓄粮草']);
  const s=make('shu');assert.equal(E.chooseEventOption(s,'shu',id,'scout').ok,false);s.time=3999.75;E.tick(s,0);assert(!s.research.shu.completed.includes(id));
  s.time=4000;E.tick(s,0);assert(s.research.shu.completed.includes(id));assert.equal(s.research.shu.eventChoices?.[id],undefined);
  assert.equal(s.research.shu.eventAt[id],4000);assert(!internal.eventWindow(s,'shu',id));
  const base=copy(s);base.research.shu.completed=base.research.shu.completed.filter(x=>x!==id);delete base.research.shu.eventAt[id];
  for(const key of ['sortieGrainReduction','grain','money','attack'])near(E.technologyBonus(s,'shu',key),E.technologyBonus(base,'shu',key));
});
test('斥候从实际选择起计200秒，独立粮耗优惠到期，普攻改善永久保留',()=>{
  const s=due(),r=s.research.shu,c=E.city(s,'hanzhong');c.governor=null;s.time=4300;E.tick(s,0);
  const before={grain:E.expeditionGrain(100,s,c),cost:effects(s,'jf_shu_expedition').sortieGrainReduction,attack:effects(s,'jf_shu_fatigue').attack,bonus:E.technologyBonus(s,'shu','sortieGrainReduction')},rng=s.rngState;
  assert.equal(E.chooseEventOption(s,'shu',id,'scout').ok,true);assert.equal(r.eventAt[id],4300);assert.equal(s.rngState,rng);
  near(effects(s,'jf_shu_expedition').sortieGrainReduction,before.cost,'远征自身不变');near(effects(s,'jf_shu_fatigue').attack-before.attack,.05);
  for(const time of [4300,4499.75,4500,4800]){
    s.time=time;const active=time<4500;
    near(E.technologyBonus(s,'shu','sortieGrainReduction')-before.bonus,active?.2:0);
    near(E.expeditionGrain(100,s,c),before.grain-(active?40:0));
    near(effects(s,'jf_shu_fatigue').attack-before.attack,.05);assert.equal(internal.eventWindow(s,'shu',id),active);
  }
  E.tick(s,0);const saved=E.validate(copy(s));assert.equal(saved.research.shu.eventAt[id],4300);
  assert.equal(E.chooseEventOption(saved,'shu',id,'rest').ok,false);assert.equal(saved.research.shu.eventAt[id],4300);
});
test('休养永久改善征粮税收各5个百分点，不给斥候的优惠',()=>{
  const s=due(),before={...effects(s,'jf_shu_laomin')},cost=E.technologyBonus(s,'shu','sortieGrainReduction'),attack=effects(s,'jf_shu_fatigue').attack;
  assert(E.chooseEventOption(s,'shu',id,'rest').ok);near(effects(s,'jf_shu_laomin').grain-before.grain,.05);near(effects(s,'jf_shu_laomin').money-before.money,.05);
  near(effects(s,'jf_shu_laomin').supportRecovery,before.supportRecovery);near(E.technologyBonus(s,'shu','sortieGrainReduction'),cost);near(effects(s,'jf_shu_fatigue').attack,attack);assert(!internal.eventWindow(s,'shu',id));
  s.time=4800;E.tick(s,0);near(effects(s,'jf_shu_laomin').grain-before.grain,.05);near(effects(s,'jf_shu_laomin').money-before.money,.05);
  const saved=E.validate(copy(s)),stable=copy(saved);assert(!E.chooseEventOption(saved,'shu',id,'scout').ok);E.validate(saved);assert.deepEqual(saved,stable);
});
test('AI与旁观按目录选休养，旧档与延迟选择读档不刷新窗口',()=>{
  for(const player of ['wei',null]){const s=due(player);assert.equal(s.research.shu.eventChoices[id],'rest');assert(!internal.eventWindow(s,'shu',id));}
  const s=make('shu');s.time=4100;E.validate(s);E.tick(s,0);assert.equal(s.research.shu.eventChoices?.[id],undefined);
  assert(E.chooseEventOption(s,'shu',id,'scout').ok);s.time=4200;E.tick(s,0);
  const saved=E.validate(copy(s));assert.equal(saved.research.shu.eventAt[id],4100);assert(internal.eventWindow(saved,'shu',id));
  const again=E.validate(copy(saved));assert.equal(again.research.shu.eventAt[id],4100);assert.equal(again.research.shu.completed.filter(x=>x===id).length,1);
  for(const edit of [s=>s.research.shu.eventChoices[id]='invalid',s=>s.research.shu.eventAt[id]=4800]){const bad=copy(saved);edit(bad);assert.throws(()=>E.validate(bad),/功业/);}
});
console.log(`${passed} watch Wei tests passed`);
