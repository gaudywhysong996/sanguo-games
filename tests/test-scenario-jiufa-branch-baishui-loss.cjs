const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',B='jf_shu_branch_baishui_lost',M='jf_shu_mindlow';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};return s;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s,newOwner='wei',oldOwner='shu'){
  const c=E.city(s,'baishui');c.owner=newOwner;c.governor=null;
  for(const h of s.heroes)if(h.city===c.id&&h.owner!==newOwner)h.city='chengdu';
  X.awardFactionCaptureTech(s,{owner:newOwner,troops:100},c,oldOwner);X.cleanupSkillEvents(s);
}
function mind(s){return E.technologyEffects(s,'shu',T.find(M)).supportRecovery;}
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}

test('路线二实际失守授予功业，独立于汉中与阳平，民心减益只生效一次',()=>{
  const s=choose(pending()),before=mind(s),city=E.city(s,'chengdu');
  city.publicSupport=50;s.time=5201;capture(s);
  assert(s.research.shu.completed.includes(B));
  for(const id of ['jf_shu_branch_hanzhong_lost','jf_shu_branch_yangping_lost'])assert(!s.research.shu.completed.includes(id));
  assert.equal(s.research.shu.eventAt[B],5201);assert.equal(city.publicSupport,50);
  near(mind(s),before-.05);
  const loaded=E.validate(copy(s)),again=E.validate(copy(loaded));near(mind(again),before-.05);
  again.time=5202;capture(again,'shu','wei');capture(again);
  assert.equal(again.research.shu.completed.filter(id=>id===B).length,1);
  assert.equal(again.research.shu.eventAt[B],5201);near(mind(again),before-.05);
});
test('正常路线、选线前失守和两键旧档不授予或补发',()=>{
  const normal=choose(pending(),'normal');capture(normal);assert(!normal.research.shu.completed.includes(B));
  const early=pending();E.city(early,'baishui').owner='wei';choose(early);
  assert.equal(early.jiufaBranchLossEligibility.baishui,false);
  capture(early,'shu','wei');capture(early);assert(!early.research.shu.completed.includes(B));
  const old=choose(pending());delete old.jiufaBranchLossEligibility.baishui;delete old.jiufaBranchLossEligibility.jiameng;
  const loaded=E.validate(copy(old)),again=E.validate(copy(loaded));
  assert.deepEqual(again.jiufaBranchLossEligibility,{hanzhong:true,yangping:true});
  capture(again);assert(!again.research.shu.completed.includes(B));
});
test('实际行军攻占白水关也能触发失守功业',()=>{
  const s=choose(pending()),origin=E.city(s,'yangping'),target=E.city(s,'baishui');
  Object.assign(origin,{owner:'wei',governor:null,troops:1000,grain:10000,money:5000});
  Object.assign(target,{troops:0,governor:null});
  assert(E.send(s,origin.id,target.id,.4,null,[],null,true));s.armies.at(-1).progress=1;E.tick(s,0);
  assert.equal(target.owner,'wei');assert(s.research.shu.completed.includes(B));
});
test('军报兼顾掩护和后方处置，不预设夺关势力与具名将领',()=>{
  const t=T.find(B),dialog=t.eventDialog,body=dialog.body.join('');
  assert.equal(dialog.caption,'蜀汉 · 白水关急报');assert(dialog.body.length>=10);
  assert(body.includes('掩护'));assert(body.includes('伤兵'));assert(body.includes('军令'));assert(body.includes('葭萌'));
  assert(!body.includes('魏军'));assert(!body.includes('战死'));
});
console.log(`${count} 项白水关失守检查通过`);
