const assert=require('node:assert/strict');
const {engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('attackDamage','troopLossHit'),C=E.technologyCatalogue;
const cover=C.find('siegeCover'),tactics=C.find('siegeTactics');
assert.deepEqual([cover.branch,cover.requires,cover.cost,cover.moneyCost,cover.duration,cover.column],['military',['drillground'],800,450,120,1]);
assert.deepEqual([tactics.branch,tactics.requires,tactics.cost,tactics.moneyCost,tactics.duration,tactics.column],['military',['siegeCover'],1300,700,180,2]);
for(const mapId of ['world','jiufa']){
  const s=mapId==='jiufa'?E.createMapGame({mapId,player:'shu',rngState:17}):E.createGame();
  const from=mapId==='jiufa'?'hanzhong':'jiangling',to=mapId==='jiufa'?'shangyong':'xiangyang';
  const home=E.city(s,from),target=E.city(s,to);
  Object.assign(home,{troops:1400,grain:10000,money:10000});target.troops=1400;
  assert(E.send(s,from,to,.4,null));
  const army=s.armies.at(-1);army.progress=1;
  s.heroes=[];for(const c of s.cities)c.governor=null;
  const hit=(a,b)=>E.attackDamage(s,a,b,0,()=>.99,false).amount;
  const beforeAttack=hit(army,target),beforeDefense=hit(target,army);
  s.research.shu.completed=[...new Set([...s.research.shu.completed,'drillground','siegeCover','siegeTactics'])];
  const context={battle:'siege',damageKind:'normal',opponent:target};
  assert.equal(E.skillValue(s,army,'damage','damageTaken',1,context),.95);
  assert.equal(E.skillValue(s,army,'damage','damageDealt',1,context),1.1);
  assert(Math.abs(hit(army,target)-beforeAttack*1.1)<=1,'攻城普通伤害增加，允许最终整数舍入');
  assert(Math.abs(hit(target,army)-beforeDefense*.95)<=1,'守军反击减伤');
  assert.equal(E.troopLossHit(s,army,1000,target).amount,950,'攻城部队也减免技能兵损');
  assert.equal(E.troopLossHit(s,target,1000,army).amount,1100,'围城部队技能伤害也增加');
  assert.equal(E.troopLossHit(s,army,1000,target,{true:true}).amount,1000,'真实伤害沿用原有豁免');
  assert.equal(E.skillValue(s,target,'damage','damageTaken',1,{...context,opponent:army}),1,'守城方不享受攻城研究');
  army.statuses=[{id:'test',type:null,expiresAt:999999,negative:false,modifiers:[{hook:'damage',stat:'damageTaken',operation:'percent',value:-.2}]}];
  assert.equal(E.skillValue(s,army,'damage','damageTaken',1,context),.75,'免伤按百分点叠加');
  army.statuses=[];
  for(const change of [()=>{army.progress=.5;},()=>{army.progress=1;army.fieldTarget='enemy';},()=>{delete army.fieldTarget;target.owner='shu';}]){
    change();
    assert.equal(E.skillValue(s,army,'damage','damageTaken',1,context),1,'行军、野战、友方据点不享受免伤');
    assert.equal(E.troopLossHit(s,target,1000,army).amount,1000,'非攻城状态不增加技能伤害');
  }
}
{
  const s=E.createGame(),home=E.city(s,'jiangling');home.grain=10000;home.money=10000;
  assert.equal(E.researchQuote(s,'shu','siegeCover',home.id).ok,false);
  s.research.shu.completed=['drillground'];
  assert(E.startResearch(s,'shu','siegeCover',home.id).ok);
  s.aiClock=-10000;E.tick(s,120);
  assert(s.research.shu.completed.includes('siegeCover'));
  assert(E.startResearch(s,'shu','siegeTactics',home.id).ok);
  E.tick(s,180);assert(s.research.shu.completed.includes('siegeTactics'));
  s.aiClock=0;const copy=JSON.parse(JSON.stringify(s));E.validate(copy);E.validate(copy);assert.deepEqual(copy,s);
}
console.log('PASS 通用攻城科技档位、费用、研究前置、普攻技能攻防、百分点叠加、适用边界与存档往返');

const rams=C.find('siegeRams'),ramPrerequisites=['drillground','training','workshop','siegeCover'];
assert.deepEqual([rams.branch,rams.requires,rams.cost,rams.moneyCost,rams.duration,rams.column],['military',['workshop','siegeCover'],1100,600,130,3]);
{
  const s=E.createGame(),home=E.city(s,'jiangling');
  Object.assign(home,{grain:10000,money:10000});
  for(const id of rams.requires){
    s.research.shu.completed=ramPrerequisites.filter(t=>t!==id);
    assert.equal(E.researchQuote(s,'shu',rams.id,home.id).ok,false,id);
  }
  s.research.shu.completed=[...ramPrerequisites];
  const quote=E.startResearch(s,'shu',rams.id,home.id);
  assert(quote.ok);assert.equal(quote.duration,130);
  assert.equal(home.grain,8900);assert.equal(home.money,9400);
  s.aiClock=-10000;E.tick(s,129.75);
  assert(!s.research.shu.completed.includes(rams.id));
  E.tick(s,.25);
  assert(s.research.shu.completed.includes(rams.id));
  s.aiClock=0;
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(E.technologyBonus(loaded,'shu',rams.effect),.2);
  assert.equal(E.technologyBonus(loaded,'wei',rams.effect),0);
}

function ramSiege(mapId,counts,researched){
  const s=mapId==='jiufa'?E.createMapGame({mapId,player:'shu',rngState:17}):E.createGame();
  const from=mapId==='jiufa'?'hanzhong':'jiangling',to=mapId==='jiufa'?'shangyong':'xiangyang';
  const home=E.city(s,from),target=E.city(s,to);
  s.rngState=17;s.aiClock=-10000;s.heroes=[];
  for(const c of s.cities)c.governor=null;
  Object.assign(home,{troops:2000,grain:10000,money:10000});
  Object.assign(target,{troops:1400,rate:0,durability:E.cityMaxDurability(target,s)});
  for(const troops of counts){
    assert(E.send(s,from,to,(troops+.5)/home.troops,null));
    const army=s.armies.at(-1);
    assert.equal(army.troops,troops);
    army.progress=1;
  }
  s.research.shu.completed.push(...ramPrerequisites);
  if(researched)s.research.shu.completed.push(rams.id);
  const wall=target.durability,defenders=target.troops;
  E.tick(s,1);
  return {wear:wall-target.durability,defenderLoss:defenders-target.troops,
    attackerLoss:s.armies.map((a,i)=>counts[i]-a.troops)};
}

const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
for(const mapId of ['world','jiufa']){
  const weak=ramSiege(mapId,[149],false),strong=ramSiege(mapId,[150],false);
  assert(weak.wear>0&&strong.wear>0);
  assert.deepEqual(ramSiege(mapId,[149],true),weak);
  const ram=ramSiege(mapId,[150],true);
  near(ram.wear,strong.wear*1.2);
  assert.equal(ram.defenderLoss,strong.defenderLoss);
  assert.deepEqual(ram.attackerLoss,strong.attackerLoss);
  const mixed=ramSiege(mapId,[149,150],false);
  near(ramSiege(mapId,[149,150],true).wear,mixed.wear+strong.wear*.2);
}
console.log('PASS 冲车攻垒的双前置、130秒、存档与逐队150人门槛，只提高实际城防损耗');
