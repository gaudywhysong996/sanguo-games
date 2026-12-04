const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',ID='jf_shu_branch_jiameng_lost',MIND='jf_shu_mindlow';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);(s.research.shu.eventAt??={})[ROUTE]=s.time;return s;}
function move(s,id,owner){const c=E.city(s,id);c.owner=owner;c.governor=null;for(const h of s.heroes)if(h.city===id&&h.owner!==owner)h.city='chengdu';return c;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s,id){const c=move(s,id,'wei');X.awardFactionCaptureTech(s,{owner:'wei',troops:100},c,'shu');X.cleanupSkillEvents(s);}
function mind(s){return E.technologyEffects(s,'shu',T.find(MIND)).supportRecovery;}
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('路线二选线后首次失守授予，民心修正降低5个百分点且不直接扣民心',()=>{
  const s=choose(pending()),base=mind(s),rng=s.rngState,c=E.city(s,'chengdu');c.publicSupport=50;
  assert.equal(s.jiufaBranchLossEligibility.jiameng,true);s.time=5201;capture(s,'jiameng');
  assert(s.research.shu.completed.includes(ID));assert.equal(s.research.shu.eventAt[ID],5201);
  near(mind(s),base-.05);assert.equal(c.publicSupport,50);assert.equal(s.rngState,rng);
  move(s,'jiameng','shu');s.time=5202;capture(s,'jiameng');near(mind(s),base-.05);
  const loaded=E.validate(copy(E.validate(copy(s))));assert.equal(loaded.research.shu.completed.filter(id=>id===ID).length,1);assert.equal(loaded.research.shu.eventAt[ID],5201);near(mind(loaded),base-.05);
});
test('四处失守功业各扣5个百分点，独立叠加',()=>{
  const s=choose(pending()),base=mind(s);
  for(const id of ['hanzhong','yangping','baishui','jiameng']){s.time++;capture(s,id);}
  near(mind(s),base-.2);assert(s.research.shu.completed.includes(ID));
  near(mind(E.validate(copy(E.validate(copy(s))))),base-.2);
});
test('路线一或选线前葭萌已失守均跳过，收复再失守不补发',()=>{
  const normal=choose(pending(),'normal');capture(normal,'jiameng');assert(!normal.research.shu.completed.includes(ID));
  const s=pending();move(s,'jiameng','wei');choose(s);assert.equal(s.jiufaBranchLossEligibility.jiameng,false);
  move(s,'jiameng','shu');capture(s,'jiameng');assert(!s.research.shu.completed.includes(ID));
  assert(!E.validate(copy(s)).research.shu.completed.includes(ID));
});
test('旧档可独立缺少白水和葭萌资格，不推测也不补发',()=>{
  for(const removed of [[],['jiameng'],['baishui'],['baishui','jiameng']]){
    const s=choose(pending());for(const k of removed)delete s.jiufaBranchLossEligibility[k];
    const loaded=E.validate(copy(E.validate(copy(s))));
    for(const k of removed)assert(!Object.hasOwn(loaded.jiufaBranchLossEligibility,k));
    capture(loaded,'jiameng');assert.equal(loaded.research.shu.completed.includes(ID),!removed.includes('jiameng'));
  }
  const old=choose(pending());delete old.jiufaBranchLossEligibility;const loaded=E.validate(copy(old));capture(loaded,'jiameng');assert(!loaded.research.shu.completed.includes(ID));
});
test('拒绝非法资格值、额外键以及伪造功业资格或时间',()=>{
  for(const bad of [null,0,'true',{},[]]){const s=choose(pending());s.jiufaBranchLossEligibility.jiameng=bad;assert.throws(()=>E.validate(copy(s)),/资格/);}
  const extra=choose(pending());extra.jiufaBranchLossEligibility.extra=true;assert.throws(()=>E.validate(copy(extra)),/资格/);
  const s=choose(pending());s.time=5201;capture(s,'jiameng');
  for(const alter of [x=>delete x.jiufaBranchLossEligibility.jiameng,x=>{x.jiufaBranchLossEligibility.jiameng=false;},x=>{x.research.shu.eventAt[ID]=5199;},x=>delete x.research.shu.eventAt[ID]]){const bad=copy(s);alter(bad);assert.throws(()=>E.validate(bad));}
});
test('实际进攻葭萌并夺关也触发功业',()=>{
  const s=choose(pending()),origin=move(s,'baishui','wei'),target=E.city(s,'jiameng');
  Object.assign(origin,{troops:1000,grain:10000,money:5000});Object.assign(target,{troops:0,governor:null});
  assert(E.send(s,origin.id,target.id,.4,null,[],null,true));s.armies.at(-1).progress=1;E.tick(s,0);
  assert.equal(target.owner,'wei');assert(s.research.shu.completed.includes(ID));
});
console.log(`${passed} 项葭萌关失守专项通过`);
