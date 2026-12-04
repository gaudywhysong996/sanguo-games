const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionControlTechs','awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',LOSS='jf_shu_branch_baishui_lost',ID='jf_shu_branch_jiange_mobilization';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);(s.research.shu.eventAt??={})[ROUTE]=s.time;return s;}
function move(s,id,owner){const c=E.city(s,id);c.owner=owner;c.governor=null;for(const h of s.heroes)if(h.city===id&&h.owner!==owner)h.city='chengdu';}
function select(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s){const c=E.city(s,'baishui');move(s,'baishui','wei');X.awardFactionCaptureTech(s,{owner:'wei',troops:100},c,'shu');X.cleanupSkillEvents(s);}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('白水选线前已失立即授予，记录时刻不依赖失守功业',()=>{
  const s=pending();move(s,'baishui','wei');s.time=5300;const rng=s.rngState;select(s);
  assert(s.research.shu.completed.includes(ID));assert(!s.research.shu.completed.includes(LOSS));
  assert.equal(s.research.shu.eventAt[ID],5300);assert.equal(s.rngState,rng);
  const saved=E.validate(copy(E.validate(copy(s))));X.awardFactionControlTechs(saved);
  assert.equal(saved.research.shu.completed.filter(id=>id===ID).length,1);
});
test('白水选线后失守时按当前归属触发，收复和再失守不重复',()=>{
  const s=select(pending());assert(!s.research.shu.completed.includes(ID));
  s.time=5201;capture(s);X.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(ID));assert.equal(s.research.shu.eventAt[ID],5201);
  move(s,'baishui','shu');X.awardFactionControlTechs(s);move(s,'baishui','wei');X.awardFactionControlTechs(s);
  assert.equal(s.research.shu.completed.filter(id=>id===ID).length,1);assert.equal(E.validate(copy(s)).research.shu.eventAt[ID],5201);
});
test('剑阁不属蜀时等待，夺回后满足条件；路线一不触发',()=>{
  const s=pending();move(s,'baishui','wei');move(s,'jiange','wei');select(s);X.awardFactionControlTechs(s);assert(!s.research.shu.completed.includes(ID));
  move(s,'jiange','shu');X.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(ID));
  const normal=pending();move(normal,'baishui','wei');select(normal,'normal');X.awardFactionControlTechs(normal);assert(!normal.research.shu.completed.includes(ID));
});
test('旧路线二档没有白水资格快照时仍可按当前据点状态触发',()=>{
  const s=select(pending());delete s.jiufaBranchLossEligibility.baishui;move(s,'baishui','wei');
  const old=E.validate(copy(s));X.awardFactionControlTechs(old);
  assert(old.research.shu.completed.includes(ID));assert(!old.research.shu.completed.includes(LOSS));E.validate(copy(old));
});
test('剑阁仍属蜀但被围攻时仍触发',()=>{
  const s=select(pending());move(s,'baishui','wei');move(s,'jiameng','wei');Object.assign(E.city(s,'jiameng'),{troops:1000,grain:50000,money:50000});
  assert(E.send(s,'jiameng','jiange',.3,null,[],null,true));s.armies.at(-1).progress=1;
  assert.equal(E.city(s,'jiange').owner,'shu');X.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(ID));
});
test('旧档缺少选线快照时仍按当前据点归属触发',()=>{
  const s=select(pending());delete s.jiufaBranchLossEligibility;move(s,'baishui','wei');
  const loaded=E.validate(copy(s));X.awardFactionControlTechs(loaded);
  assert(loaded.research.shu.completed.includes(ID));assert(!loaded.research.shu.completed.includes(LOSS));
  assert.equal(E.validate(copy(loaded)).research.shu.completed.filter(id=>id===ID).length,1);
});
test('缺少指定据点不误触发；伪造过早的功业时间被拒绝',()=>{
  const s=pending();s.cities=s.cities.filter(c=>c.id!=='baishui');select(s);assert(!s.research.shu.completed.includes(ID));
  const valid=pending();move(valid,'baishui','wei');select(valid);const invalid=copy(valid);invalid.research.shu.eventAt[ID]=5199;
  assert.throws(()=>E.validate(invalid),/功业前置时间无效/);
});
console.log(`${passed} 项举国赴难触发检查通过`);
