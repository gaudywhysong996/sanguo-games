const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech');
const weiId='jf_wei_hanzhong_advantage',shuId='jf_shu_hanzhong_shock';
const merit=T.find(weiId),shock=T.find(shuId);
assert.equal(merit.trigger.tech,'jf_wei_caoshuang_shu');
assert.equal(merit.eventDialog.confirmLabel,'稳住后方，收拢守军');
assert.equal(shock.meritHidden,true);
function setup(){const s=make('wei');s.time=9001;s.research.wei.completed.push('jf_wei_caoshuang_shu');s.research.wei.eventAt={jf_wei_caoshuang_shu:9000};return s;}
{
  const s=setup(),han=E.city(s,'hanzhong');s.research.wei.completed=s.research.wei.completed.filter(id=>id!=='jf_wei_caoshuang_shu');
  han.owner='wei';X.awardFactionCaptureTech(s,{owner:'wei',troops:100},han,'shu');assert(!s.research.wei.completed.includes(weiId));
}
{
  const s=setup(),han=E.city(s,'hanzhong'),chengdu=E.city(s,'chengdu');chengdu.publicSupport=60;
  const grain=E.technologyBonus(s,'wei','sortieGrainReduction'),recovery=E.technologyBonus(s,'shu','supportRecovery');
  han.owner='wei';X.awardFactionCaptureTech(s,{owner:'wei',troops:100},han,'shu');
  assert(s.research.wei.completed.includes(weiId));assert(s.research.shu.completed.includes(shuId));
  assert.equal(chengdu.publicSupport,35);
  assert(Math.abs(E.technologyBonus(s,'wei','sortieGrainReduction')-grain-.15)<1e-9);
  assert(Math.abs(E.technologyBonus(s,'shu','supportRecovery')-recovery+.2)<1e-9);
  X.awardFactionCaptureTech(s,{owner:'wei',troops:100},han,'shu');assert.equal(chengdu.publicSupport,35);
}
console.log('PASS 汉中得势：曹爽前置、魏军实占汉中、蜀方冲击与减益、重复结算');
