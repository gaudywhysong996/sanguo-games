const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const id='jf_jiangwan_illness',tech=T.find(id),due=5600;
assert.deepEqual(tech.trigger,{type:'scenarioCalendar',year:239,month:6,once:true});
assert.deepEqual(tech.effects.removeHeroes,['jiangwan']);
assert.equal(tech.eventDialog.confirmLabel,'安顿军政，静候消息');
for(const player of ['shu','wei',null]){
  const s=make(player),hero=s.heroes.find(h=>h.id==='jiangwan');s.time=due-.5;
  E.tick(s,.25);assert(!s.research.shu.completed.includes(id));
  E.tick(s,.25);assert(s.research.shu.completed.includes(id));
  assert.equal(s.research.shu.eventAt[id],due);assert.equal(hero.owner,null);
  const without=copy(s);without.research.shu.completed=without.research.shu.completed.filter(x=>x!==id);delete without.research.shu.eventAt[id];
  assert(Math.abs(E.technologyBonus(s,'shu','supportRecovery')-E.technologyBonus(without,'shu','supportRecovery')+.2)<1e-9);
  const saved=copy(s);E.validate(saved);E.validate(saved);assert.equal(saved.research.shu.completed.filter(x=>x===id).length,1);
  s.time=without.time=due+100;assert.equal(E.technologyBonus(s,'shu','supportRecovery'),E.technologyBonus(without,'shu','supportRecovery'));
}
console.log('PASS 蒋琬病笃：纪年触发、移除武将、100秒恢复减益、三视角与读档幂等');
