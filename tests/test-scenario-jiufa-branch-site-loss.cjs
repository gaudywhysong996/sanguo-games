const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',H='jf_shu_branch_hanzhong_lost',Y='jf_shu_branch_yangping_lost',B='jf_shu_branch_baishui_lost';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:5200};return s;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s,id,newOwner='wei',oldOwner='shu'){const c=E.city(s,id);c.owner=newOwner;c.governor=null;for(const h of s.heroes)if(h.city===id&&h.owner!==newOwner)h.city='chengdu';X.awardFactionCaptureTech(s,{owner:newOwner,troops:100},c,oldOwner);X.cleanupSkillEvents(s);}
{
  const s=choose(pending());assert.deepEqual(s.jiufaBranchLossEligibility,{hanzhong:true,yangping:true,baishui:true,jiameng:true});
  s.time=5201;capture(s,'yangping');assert(s.research.shu.completed.includes(Y));assert(!s.research.shu.completed.includes(H));assert.equal(s.research.shu.eventAt[Y],5201);
  s.time=5202;capture(s,'hanzhong');assert(s.research.shu.completed.includes(H));assert.equal(s.research.shu.eventAt[H],5202);
  capture(s,'yangping');assert.equal(s.research.shu.completed.filter(id=>id===Y).length,1);assert.equal(s.research.shu.eventAt[Y],5201);
  const save=E.validate(copy(s)),again=E.validate(copy(save));assert.equal(again.research.shu.eventAt[H],5202);
}
{
  const s=pending();E.city(s,'hanzhong').owner='wei';choose(s);
  assert.deepEqual(s.jiufaBranchLossEligibility,{hanzhong:false,yangping:true,baishui:true,jiameng:true});
  capture(s,'hanzhong');capture(s,'yangping');assert(!s.research.shu.completed.includes(H));assert(s.research.shu.completed.includes(Y));
  E.city(s,'hanzhong').owner='shu';capture(s,'hanzhong');assert(!s.research.shu.completed.includes(H));
}
{
  const s=pending();E.city(s,'yangping').owner='wei';choose(s);capture(s,'hanzhong');capture(s,'yangping');assert(s.research.shu.completed.includes(H));assert(!s.research.shu.completed.includes(Y));
  const normal=choose(pending(),'normal');capture(normal,'hanzhong');assert(!normal.research.shu.completed.includes(H));
  const old=choose(pending());delete old.jiufaBranchLossEligibility;capture(old,'hanzhong');assert(!old.research.shu.completed.includes(H));assert.equal(E.validate(copy(old)).jiufaBranchLossEligibility,undefined);
}
{
  const s=pending();E.city(s,'baishui').owner='wei';choose(s);
  assert.equal(s.jiufaBranchLossEligibility.baishui,false);
  capture(s,'baishui','shu','wei');capture(s,'baishui');
  assert(!s.research.shu.completed.includes(B),'选线前白水已失守，收复再失守也不应触发');
}
{
  const old=choose(pending());delete old.jiufaBranchLossEligibility.baishui;delete old.jiufaBranchLossEligibility.jiameng;
  const loaded=E.validate(copy(old)),again=E.validate(copy(loaded));
  assert.deepEqual(again.jiufaBranchLossEligibility,{hanzhong:true,yangping:true});
  capture(again,'baishui');assert(!again.research.shu.completed.includes(B),'旧档不得猜测白水当时的归属');
}
{
  for(const value of [null,{},[],{hanzhong:true,yangping:0},{hanzhong:true,yangping:true,extra:true},{hanzhong:true,yangping:true,baishui:0},{hanzhong:true,yangping:true,baishui:true,extra:true}]){const s=choose(pending());s.jiufaBranchLossEligibility=value;assert.throws(()=>E.validate(copy(s)),/资格/);}
  const s=choose(pending());capture(s,'hanzhong');s.research.shu.eventAt[H]=5199;assert.throws(()=>E.validate(copy(s)),/时间/);
  s.research.shu.eventAt[H]=5200;s.jiufaBranchLossEligibility.hanzhong=false;assert.throws(()=>E.validate(copy(s)),/资格/);
}
{
  for(const [from,to,merit] of [['ziwugu','hanzhong',H],['chencang','yangping',Y]]){
    const s=choose(pending()),origin=E.city(s,from),target=E.city(s,to);
    Object.assign(origin,{owner:'wei',governor:null,troops:1000,grain:10000,money:5000});Object.assign(target,{troops:0,governor:null});
    assert(E.send(s,origin.id,target.id,.4,null,[],null,true));s.armies.at(-1).progress=1;E.tick(s,0);
    assert.equal(target.owner,'wei');assert(s.research.shu.completed.includes(merit),`真实攻城占领应触发${to}失守`);
  }
}
console.log('PASS 路线二独立失守资格、实际占领、旧档与校验');
