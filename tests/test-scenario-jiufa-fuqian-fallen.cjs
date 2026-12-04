const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardFactionCaptureTech','cleanupSkillEvents');
const ROUTE='jf_shu_route_choice',LOSS='jf_shu_branch_yangping_lost',ID='jf_shu_branch_fuqian_fallen';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};return s;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function capture(s){const c=E.city(s,'yangping');c.owner='wei';c.governor=null;X.awardFactionCaptureTech(s,{owner:'wei',troops:100},c,'shu');X.cleanupSkillEvents(s);}
const hero=s=>s.heroes.find(h=>h.id==='fuqian');
assert.equal(T.find(ID).trigger.requiresHeroOwner,'fuqian');
for(const where of ['stationed','army','deputy','transfer']){
  const s=choose(pending()),h=hero(s);
  if(where==='army')assert(E.send(s,'hanzhong','ziwugu',.2,'fuqian',[],null,true));
  if(where==='deputy')assert(E.send(s,'hanzhong','ziwugu',.2,'wangping',['fuqian'],null,true));
  if(where==='transfer')assert(E.transferHero(s,'fuqian','chengdu'));
  s.time+=1;capture(s);
  assert(s.research.shu.completed.includes(ID),where);assert.equal(h.owner,null);assert.equal(h.city,null);assert.equal(h.army,null);assert.equal(h.transfer,null);assert.equal(h.arrival.status,'dead');
  assert(!s.armies.some(a=>a.hero==='fuqian'||a.deputies?.includes('fuqian')));
  if(where==='deputy')assert(s.armies.some(a=>a.hero==='wangping'),'副将离场不应移除主将或军队');
  const saved=E.validate(copy(s)),again=E.validate(copy(saved));assert.equal(hero(again).arrival.status,'dead');assert.equal(again.research.shu.completed.filter(id=>id===ID).length,1);
}
{
  const s=choose(pending()),h=hero(s),origin=E.city(s,'chencang'),target=E.city(s,'yangping');
  h.city='yangping';Object.assign(origin,{owner:'wei',governor:null,troops:1000,grain:10000,money:5000});Object.assign(target,{troops:0,governor:null});
  assert(E.send(s,origin.id,target.id,.4,null,[],null,true));s.armies.at(-1).progress=1;E.tick(s,0);
  assert.equal(target.owner,'wei');assert.equal(h.arrival.status,'dead');assert(s.research.shu.completed.includes(ID));
}
{
  const s=choose(pending(),'normal');capture(s);assert(!s.research.shu.completed.includes(ID));assert.equal(hero(s).owner,'shu');
  const pre=pending();E.city(pre,'yangping').owner='wei';choose(pre);E.city(pre,'yangping').owner='shu';capture(pre);assert(!pre.research.shu.completed.includes(ID));assert.equal(hero(pre).owner,'shu');
  const old=choose(pending());delete old.jiufaBranchLossEligibility;capture(old);assert(!old.research.shu.completed.includes(ID));assert.equal(hero(old).owner,'shu');
}
{
  const s=choose(pending()),h=hero(s);h.owner='wei';h.city='changan';capture(s);assert(!s.research.shu.completed.includes(ID));assert.equal(h.owner,'wei');
  assert(s.research.shu.completed.includes(LOSS));
  h.owner='shu';h.city='chengdu';E.city(s,'yangping').owner='shu';capture(s);
  assert(!s.research.shu.completed.includes(ID),'首次失守未符合归属时，收复再失守也不补发');assert.equal(h.owner,'shu');
}
console.log('PASS 傅佥战死的失守资格、归属、武将状态与存档');
