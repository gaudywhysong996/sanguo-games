const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readBrowserSource}=require('./browser-source.cjs');
const {fundedGame}=require('./testing-fixtures.cjs');

const context=vm.createContext({console,structuredClone});
for(const file of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js']){
  vm.runInContext(readBrowserSource(file),context);
}
vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),context);
const E=context.GameEngine;
const copy=state=>JSON.parse(JSON.stringify(state));
const support=army=>army.statuses?.find(status=>status.skillModifier?.skillId==='weicai'&&status.skillModifier.ruleId==='fieldSupport');
const damageTaken=(s,army,damageKind='normal')=>E.skillValue(s,army,'damage','damageTaken',100,{damageKind,battle:'field'});

function fixture(deputy=false){
  const s=fundedGame(E);
  for(const city of s.cities){
    city.governor=null;
    city.grain=10000;
    city.rate=city.grainRate=city.moneyRate=0;
  }
  E.city(s,'xiangyang').troops=3000;
  s.heroes.find(hero=>hero.id==='cao').city='xiangyang';
  assert(E.send(s,'xiangyang','jiangling',.1,deputy?'xia':'cao',deputy?['cao']:[]));
  for(let i=0;i<3;i++)assert(E.send(s,'xiangyang','jiangling',.1,null));
  assert(E.send(s,'jiangling','xiangyang',.3,'liu'));
  const [cao,small,middle,large,enemy]=s.armies;
  s.time=2;
  for(const army of s.armies){
    Object.assign(army,{progress:.5,fighting:true,fieldJoinedAt:2,fieldTarget:army===enemy?cao.id:enemy.id});
  }
  small.troops=100;
  middle.troops=150;
  large.troops=200;
  return {s,cao,small,middle,large,enemy};
}

function enter(s,battle='field'){
  const [cao,,,,enemy]=s.armies;
  E.advanceCombatSkills(s,cao,.25,.25,battle,battle==='field'?enemy:E.city(s,'jiangling'));
}

{
  const {s,cao,small,middle,large,enemy}=fixture();
  enter(s);
  for(const army of [small,middle]){
    assert.equal(support(army).expiresAt,18);
    assert.equal(damageTaken(s,army),85);
    assert.equal(damageTaken(s,army,'active'),100);
  }
  for(const army of [cao,large,enemy])assert.equal(support(army),undefined);
  large.troops=1;
  s.time=3;
  enter(s);
  assert.equal(support(large),undefined);
  assert.equal(support(small).expiresAt,18);
  s.time=14;
  assert.equal(damageTaken(s,small),85);
  s.time=18;
  assert.equal(damageTaken(s,small),100);
}

{
  const {s,small,middle,large}=fixture();
  small.progress=.4;
  middle.fieldJoinedAt=3;
  enter(s);
  assert.equal(support(small),undefined);
  assert.equal(support(middle),undefined);
  assert.equal(damageTaken(s,large),85);
}

for(const [deputy,battle] of [[true,'field'],[false,'siege']]){
  const {s}=fixture(deputy);
  enter(s,battle);
  assert(s.armies.every(army=>!support(army)));
}

{
  const {s}=fixture();
  enter(s);
  const loaded=E.validate(copy(s));
  assert.deepEqual(copy(E.validate(copy(loaded))),copy(loaded));
  const [cao,small]=loaded.armies;
  const idle=seconds=>{
    loaded.time+=seconds;
    E.advanceCombatSkills(loaded,cao,0,seconds,null);
  };
  idle(4.75);
  enter(loaded);
  assert.equal(support(small).expiresAt,18);
  idle(5);
  enter(loaded);
  assert.equal(support(small).expiresAt,loaded.time+16);

  const olderGrant=copy(s);
  support(olderGrant.armies[1]).expiresAt=14;
  const olderLoaded=E.validate(olderGrant);
  assert.equal(support(olderLoaded.armies[1]).expiresAt,14);

  const legacy=copy(s);
  delete legacy.armies[0].skillEvents;
  for(const army of legacy.armies)army.statuses=army.statuses?.filter(status=>status.skillModifier?.skillId!=='weicai');
  const resumed=E.validate(legacy);
  enter(resumed);
  assert(resumed.armies.every(army=>!support(army)));
}

{
  const {s,small,middle,large}=fixture();
  for(const army of s.armies){
    army.fighting=false;
    delete army.fieldTarget;
    delete army.fieldJoinedAt;
  }
  s.aiClock=0;
  E.tick(s,.25);
  assert.equal(damageTaken(s,small),85);
  assert.equal(damageTaken(s,middle),85);
  assert.equal(support(large),undefined);
}

console.log('PASS 唯才野战保护、同场目标快照、主将限制、到期、脱战重触发与旧档兼容');
