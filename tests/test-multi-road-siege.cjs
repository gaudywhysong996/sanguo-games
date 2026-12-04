const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=7;for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=6000;c.money=6000;c.governor=null;c.publicSupport=100;c.durability=E.cityMaxDurability(c,s);}for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});return s;}
function place(s,id,city,stats=75){Object.assign(s.heroes.find(h=>h.id===id),{owner:E.city(s,city).owner,city,command:stats,might:stats,intelligence:stats,politics:stats});}
function column(s,cityId,heroId,stats){
  const c=E.city(s,cityId);Object.assign(c,{owner:E.city(s,cityId).owner,troops:1200,grain:6000,money:6000});
  place(s,heroId,cityId,stats);
  assert(E.send(s,cityId,'wan',(400+1e-7)/c.troops,heroId),`send ${heroId}`);
  s.armies.at(-1).progress=1;
  return s.armies.at(-1);
}
// 荆襄版图中宛城直接连接襄阳、江夏与武关三条来路。
function siege(){const s=game(),target=E.city(s,'wan');Object.assign(target,{owner:'wei',troops:1500,morale:100,defense:0});E.city(s,'xiangyang').owner='shu';E.city(s,'jiangxia').owner='shu';column(s,'xiangyang','huang');column(s,'jiangxia','zhou');return s;}
function thirdRoad(s){E.city(s,'wuguan').owner='shu';return column(s,'wuguan','xu');}
function clone(s){return JSON.parse(JSON.stringify(s));}
function step(s){E.tick(s,.25);}

test('two columns from different roads count as two siege roads',()=>{
  const s=siege(),c=E.city(s,'wan');
  assert.equal(E.multiRoadSiegeRoads(s,c),2);
  thirdRoad(s);
  assert.equal(E.multiRoadSiegeRoads(s,c),3);
  E.validate(s);
});
test('same road, under 150 troops, marching or friendly columns do not add a road',()=>{
  const s=siege(),c=E.city(s,'wan'),second=s.armies[1];
  second.from='xiangyang';assert.equal(E.multiRoadSiegeRoads(s,c),1);
  second.from='jiangxia';second.troops=149;assert.equal(E.multiRoadSiegeRoads(s,c),1);
  second.troops=150;assert.equal(E.multiRoadSiegeRoads(s,c),2);
  second.progress=.99;assert.equal(E.multiRoadSiegeRoads(s,c),1);
  second.progress=1;second.owner='wei';assert.equal(E.multiRoadSiegeRoads(s,c),1);
  second.owner='shu';second.fieldTarget=s.armies[0].id;assert.equal(E.multiRoadSiegeRoads(s,c),1);
  delete second.fieldTarget;assert.equal(E.multiRoadSiegeRoads(s,c),2);
});
test('siege support decline grows by 10% for each extra road',()=>{
  const s=siege(),c=E.city(s,'wan'),rate=()=>E.publicSupportRate(s,c);
  s.armies[1].from='xiangyang';assert(Math.abs(rate()-(-.4))<1e-9,rate());
  s.armies[1].from='jiangxia';assert(Math.abs(rate()-(-.44))<1e-9,rate());
  thirdRoad(s);assert(Math.abs(rate()-(-.48))<1e-9,rate());
  s.armies[2].troops=149;assert(Math.abs(rate()-(-.44))<1e-9,rate());
});
test('the extra road lowers public support in the tick and stops when only one road remains',()=>{
  const s=siege(),c=E.city(s,'wan');
  for(let i=0;i<4;i++)step(s);
  assert(Math.abs(c.publicSupport-(100-.44))<1e-6,c.publicSupport);
  s.armies[1].from='xiangyang';
  const before=c.publicSupport;
  for(let i=0;i<4;i++)step(s);
  assert(Math.abs(before-c.publicSupport-.4)<1e-6,before-c.publicSupport);
});
test('every besieging column deals 5% more damage to the city per extra road',()=>{
  const two=siege(),one=clone(two);
  for(const h of two.heroes)if(h.army)Object.assign(h,{command:110,might:110,intelligence:110});
  for(const h of one.heroes)if(h.army)Object.assign(h,{command:110,might:110,intelligence:110});
  one.armies[1].from='xiangyang';
  for(let i=0;i<4;i++){step(two);step(one);}
  const city=side=>E.city(side,'wan');
  assert.equal(city(two).owner,'wei');assert.equal(city(one).owner,'wei');
  assert(city(two).troops<city(one).troops,`two-road ${city(two).troops} vs one-road ${city(one).troops}`);
  assert(E.multiRoadSiegeRoads(two,city(two))===2);
  E.validate(two);
});
test('a besieging column below 150 does not unlock the bonus for the others',()=>{
  const s=siege(),c=E.city(s,'wan');
  s.armies[1].troops=149;
  assert.equal(E.multiRoadSiegeRoads(s,c),1);
  assert(Math.abs(E.publicSupportRate(s,c)-(-.4))<1e-9);
});
process.on('exit',()=>console.log(`${passed} passed`));
