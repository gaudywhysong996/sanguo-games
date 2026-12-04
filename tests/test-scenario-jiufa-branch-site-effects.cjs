const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',H='jf_shu_branch_hanzhong_lost',Y='jf_shu_branch_yangping_lost',M='jf_shu_mindlow',S='jf_shu_hanzhong_shock';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};return s;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s,id){const c=E.city(s,id);c.owner='wei';c.governor=null;for(const h of s.heroes)if(h.city===id&&h.owner!=='wei')h.city='chengdu';X.awardFactionCaptureTech(s,{owner:'wei',troops:100},c,'shu');X.cleanupSkillEvents(s);}
function without(s,...ids){const result=copy(s),removed=new Set(ids);if(removed.has(Y))removed.add('jf_shu_branch_fuqian_fallen');result.research.shu.completed=result.research.shu.completed.filter(x=>!removed.has(x));for(const id of removed)delete result.research.shu.eventAt[id];return E.validate(result);}
function mind(s){return E.technologyEffects(s,'shu',T.find(M)).supportRecovery;}
for(const [lost,merit] of [['hanzhong',H],['yangping',Y]]){
  const s=choose(pending());s.time=5201;const city=E.city(s,'chengdu');city.publicSupport=50;capture(s,lost);
  assert(s.research.shu.completed.includes(merit));assert.equal(city.publicSupport,50,'功业不直接降低民心');
  const base=without(s,merit);near(mind(s),mind(base)-.05);
  assert(E.publicSupportRate(s,city)<E.publicSupportRate(base,E.city(base,'chengdu')),'和平民心恢复速度应降低');
  near(E.technologyBonus(s,'shu','recruitSpeed'),E.technologyBonus(base,'shu','recruitSpeed'));
  for(const site of ['yangping','baishui'])near(E.technologyBonus(s,'shu',`siteSiegeDefenseReduction:${site}`),E.technologyBonus(base,'shu',`siteSiegeDefenseReduction:${site}`));
  const first=E.validate(copy(s));near(mind(first),mind(s));assert.equal(first.research.shu.eventAt[merit],5201);
  first.time=5400;const again=E.validate(copy(first));near(mind(again),mind(s));assert.equal(again.research.shu.eventAt[merit],5201);
  E.city(again,lost).owner='shu';capture(again,lost);near(mind(again),mind(s));assert.equal(again.research.shu.completed.filter(x=>x===merit).length,1);
}
{
  const s=choose(pending());s.time=5201;capture(s,'hanzhong');s.time=5202;capture(s,'yangping');
  const base=without(s,H,Y);near(mind(s),mind(base)-.1);
  const reread=E.validate(copy(E.validate(copy(s))));near(mind(reread),mind(s));
  assert.equal(reread.research.shu.eventAt[H],5201);assert.equal(reread.research.shu.eventAt[Y],5202);
}
{
  const s=pending();E.city(s,'hanzhong').owner='wei';E.city(s,'yangping').owner='wei';choose(s);
  assert.deepEqual(s.jiufaBranchLossEligibility,{hanzhong:false,yangping:false,baishui:true,jiameng:true});
  for(const id of ['hanzhong','yangping']){E.city(s,id).owner='shu';capture(s,id);}
  assert(!s.research.shu.completed.includes(H));assert(!s.research.shu.completed.includes(Y));near(mind(s),T.find(M).effects.supportRecovery);
  const normal=choose(pending(),'normal');capture(normal,'hanzhong');capture(normal,'yangping');
  assert(!normal.research.shu.completed.includes(H));assert(!normal.research.shu.completed.includes(Y));
}
{
  const s=choose(pending());s.research.wei.completed.push('jf_wei_caoshuang_shu');s.research.wei.eventAt={...(s.research.wei.eventAt??{}),jf_wei_caoshuang_shu:5400};s.time=5401;capture(s,'hanzhong');
  assert(s.research.shu.completed.includes(H));assert(s.research.shu.completed.includes(S));
  const base=without(s,H,S);near(mind(s),mind(base)-.25);
  const amount=mind(s);E.city(s,'hanzhong').owner='shu';capture(s,'hanzhong');near(mind(s),amount);
  assert.equal(s.research.shu.completed.filter(id=>id===S).length,1);
}
console.log('PASS 失守功业民心恢复、叠加、资格与存档');
