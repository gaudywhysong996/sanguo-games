const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','awardFactionControlTechs','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',LOSS='jf_shu_branch_baishui_lost',EVENT='jf_shu_branch_nanzhong_revolt';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);(s.research.shu.eventAt??={})[ROUTE]=s.time;return s;}
function select(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function move(s,id,owner){const c=E.city(s,id);c.owner=owner;c.governor=null;for(const h of s.heroes)if(h.city===id&&h.owner!==owner)h.city='chengdu';}
function capture(s){const c=E.city(s,'baishui');move(s,'baishui','wei');X.awardFactionCaptureTech(s,{owner:'wei',troops:100},c,'shu');X.cleanupSkillEvents(s);}
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('选线时白水关已失守立即授予，不触发失守功业，读档不重复',()=>{
  const s=pending();move(s,'baishui','wei');s.time=5300;select(s);
  assert.equal(s.jiufaBranchLossEligibility.baishui,false);assert(!s.research.shu.completed.includes(LOSS));
  assert(s.research.shu.completed.includes(EVENT));assert.equal(s.research.shu.eventAt[EVENT],s.time);
  const loaded=E.validate(copy(E.validate(copy(s))));X.awardFactionControlTechs(loaded);
  assert.equal(loaded.research.shu.completed.filter(id=>id===EVENT).length,1);
});
test('选线后白水失守满30秒才授予，收复不会取消，不重复结算',()=>{
  const s=select(pending());s.time=5201;capture(s);assert(s.research.shu.completed.includes(LOSS));
  assert(!s.research.shu.completed.includes(EVENT));move(s,'baishui','shu');
  s.time=5230.99;X.awardFactionControlTechs(s);assert(!s.research.shu.completed.includes(EVENT));
  s.time=5231;X.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(EVENT));
  assert.equal(s.research.shu.eventAt[EVENT],5231);
  const loaded=E.validate(copy(s));X.awardFactionControlTechs(loaded);assert.equal(loaded.research.shu.completed.filter(id=>id===EVENT).length,1);
});
test('实际游戏推进在白水失守约30秒后触发',()=>{
  const s=select(pending());capture(s);E.tick(s,29.75);assert(!s.research.shu.completed.includes(EVENT));
  E.tick(s,.25);assert(s.research.shu.completed.includes(EVENT));assert.equal(s.research.shu.eventAt[EVENT],5230);
});
test('路线一和缺失选线快照的旧档不触发，不依据现有归属猜测',()=>{
  const normal=pending();move(normal,'baishui','wei');select(normal,'normal');X.awardFactionControlTechs(normal);assert(!normal.research.shu.completed.includes(EVENT));
  const s=select(pending());delete s.jiufaBranchLossEligibility.baishui;move(s,'baishui','wei');
  const loaded=E.validate(copy(E.validate(copy(s))));X.awardFactionControlTechs(loaded);
  assert(!loaded.research.shu.completed.includes(EVENT));assert(!Object.hasOwn(loaded.jiufaBranchLossEligibility,'baishui'));
});
test('旧档已有明确选线前失守快照时下一次结算补授',()=>{
  const s=pending();move(s,'baishui','wei');select(s);
  s.research.shu.completed=s.research.shu.completed.filter(id=>id!==EVENT);delete s.research.shu.eventAt[EVENT];
  const loaded=E.validate(copy(s));X.awardFactionControlTechs(loaded);
  assert(loaded.research.shu.completed.includes(EVENT));assert.equal(loaded.research.shu.eventAt[EVENT],loaded.time);
});
test('旧档已记录选线后失守且超过30秒时下一次结算补授',()=>{
  const s=select(pending());s.time=5201;capture(s);s.time=5260;
  const loaded=E.validate(copy(s));X.awardFactionControlTechs(loaded);
  assert(loaded.research.shu.completed.includes(EVENT));assert.equal(loaded.research.shu.eventAt[EVENT],5260);
});
test('拒绝伪造缺失资格、缺前置或早于30秒的功业记录',()=>{
  const s=select(pending());s.time=5201;capture(s);s.time=5231;X.awardFactionControlTechs(s);assert(s.research.shu.completed.includes(EVENT));
  for(const alter of [x=>delete x.jiufaBranchLossEligibility.baishui,x=>{x.research.shu.completed=x.research.shu.completed.filter(id=>id!==LOSS);delete x.research.shu.eventAt[LOSS];},x=>{x.research.shu.eventAt[EVENT]=5230;},x=>delete x.research.shu.eventAt[EVENT]]){
    const bad=copy(s);alter(bad);assert.throws(()=>E.validate(bad));
  }
});
console.log(`${passed} 项南中复叛触发检查通过`);
