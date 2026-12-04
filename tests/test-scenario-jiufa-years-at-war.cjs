const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy}=require('./jiufa-fixtures.cjs');

const s=make('shu'),legacy=copy(s);
for(const [owner,site] of [['shu','chengdu'],['wei','changan']]){
  const id='jf_'+owner+'_years_at_war';
  const r=s.research[owner],old=legacy.research[owner];
  assert(r.completed.includes(id));
  assert.equal(r.active,null);
  old.completed=old.completed.filter(x=>x!==id);
  assert(Math.abs(E.technologyBonus(s,owner,'recruit')+.45)<1e-9);
  for(const state of [s,legacy])Object.assign(E.city(state,site),{troops:0,publicSupport:100});
  const baseline=E.recruitmentRate(legacy,E.city(legacy,site));
  assert(baseline>0);
  assert(Math.abs(E.recruitmentRate(s,E.city(s,site))/baseline-.55/.75)<1e-9);
}
const loaded=E.validate(copy(legacy));
for(const owner of ['shu','wei'])assert.deepEqual(new Set(loaded.research[owner].completed),new Set(s.research[owner].completed));
assert.deepEqual(E.validate(copy(loaded)).research,loaded.research);

const siegeTime=make('wei');
for(const time of [800,1800,3900,4100]){
  siegeTime.time=time;
  E.tick(siegeTime,0);
}
const rear=E.city(siegeTime,'wei-rear');
assert(E.technologyBonus(siegeTime,'wei','recruit')+E.technologyBonus(siegeTime,'wei','rearProduction')<-1);
assert.equal(E.recruitmentRate(siegeTime,rear),0);
const troops=rear.troops;
E.tick(siegeTime,.25);
assert.equal(rear.troops,troops);
console.log('PASS 连年征战：两国开局生效、按百分点叠加、读档补登记及征兵下限');
