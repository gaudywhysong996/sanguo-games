const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');

const merit=T.find('jf_jiangwei_general'),fatigue=T.find('jf_shu_fatigue'),heroId='s_jiangwei';
const dueOf=s=>((merit.trigger.year-s.startYear)*12+merit.trigger.month-s.startMonth)*100;
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('目录设定姜维督军、239年1月门槛和蜀国归属要求',()=>{
  assert.equal(merit.id,'jf_jiangwei_general');assert.equal(merit.name,'姜维督军');
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:239,month:1,once:true,requiresHero:{id:heroId,owner:'shu'}});
  assert.equal(dueOf(make('shu')),5100);assert.equal(merit.eventDialog.caption,'成都 · 大将军府');
  assert.equal(merit.eventDialog.confirmLabel,'谨奉军令，整军备战');assert.equal(merit.eventDialog.body.length,4);
  assert.deepEqual(merit.effects.heroAttributes,{heroId,attributes:{command:2}});
  assert.deepEqual(merit.improves,{jf_shu_fatigue:{attack:.05}});
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
  assert.equal(T.treeFor('jiufaShu','jiufa-253').includes(merit),true);
});

test('日期到达时姜维不属蜀则等待，归蜀后授予一次并按当前疲敝数值减轻5个百分点',()=>{
  const s=make('shu'),hero=s.heroes.find(h=>h.id===heroId),beforeCommand=hero.command,due=dueOf(s);
  hero.owner='wei';s.time=due-.25;E.tick(s,0);
  assert(!s.research.shu.completed.includes(merit.id),'239年1月前不提前授予');
  E.tick(s,.25);assert.equal(s.time,due);assert(!s.research.shu.completed.includes(merit.id),'日期到达但姜维不在蜀时等待');
  assert.equal(hero.command,beforeCommand,'等待期间不先加统率');
  const fatigueBefore=E.technologyEffects(s,'shu',fatigue).attack,rng=s.rngState;
  hero.owner='shu';E.tick(s,0);
  assert(s.research.shu.completed.includes(merit.id));assert.equal(s.research.shu.eventAt[merit.id],due);
  assert.equal(hero.command,beforeCommand+2,'授予时姜维统率永久+2');
  near(E.technologyEffects(s,'shu',fatigue).attack,fatigueBefore+.05,'按兵困马乏当前值直接加5个百分点');
  assert.equal(s.rngState,rng,'等待与授予都不额外消耗随机数');
  const once=copy(s);E.tick(s,0);assert.deepEqual(s,once,'重复结算不重授、不重复加属性');
  E.validate(copy(s));
});

test('日期已过的旧档在姜维仍属蜀时补授，并记录实际授予时刻',()=>{
  const s=make(null),hero=s.heroes.find(h=>h.id===heroId),command=hero.command,due=dueOf(s);s.time=due+123.5;
  E.tick(s,0);
  assert(s.research.shu.completed.includes(merit.id));assert.equal(s.research.shu.eventAt[merit.id],due+123.5);
  const westBonus=s.research.shu.eventChoices?.jf_xixiang==='west'?2:0;
  assert.equal(hero.command,command+2+westBonus);assert.equal(s.research.wei.completed.includes(merit.id),false);
  E.validate(copy(s));
});

test('完成时间戳不能早于239年1月，校验与重复读档幂等',()=>{
  const s=make('shu'),due=dueOf(s);s.time=due;E.tick(s,0);
  const bad=copy(s);bad.research.shu.eventAt[merit.id]=due-.01;
  assert.throws(()=>E.validate(bad),/延时功业时间无效/);
  const once=copy(s);E.validate(s);assert.deepEqual(s,once);
});

console.log(`PASS ${passed} 姜维督军专项`);
