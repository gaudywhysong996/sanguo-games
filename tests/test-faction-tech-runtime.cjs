const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js'),U=require('../src/units.js'),W=require('../src/world-map');
const trees=['yellowTurbans','hanCourt','liangzhou','xiliang','bingzhou','sunjian'];
assert(trees.every(profile=>T.factionTrees[profile].every(t=>t.implementation==='runtime')),'all previously previewed trees must run');
const units=U.persisted.filter(t=>t.runtimeReady);assert.equal(units.length,6);
for(const unit of units){
  const s=E.createGame({factionTechnologyProfiles:{shu:unit.profile}});for(const c of s.cities){c.grain=10000;c.money=10000;}
  const completed=new Set();function add(id){if(completed.has(id))return;const tech=T.common.find(t=>t.id===id)||T.factionTrees[unit.profile].find(t=>t.id===id);assert(tech,id);tech.requires.forEach(add);completed.add(id);}
  add(unit.requires);s.research.shu.completed=[...completed];
  const composition=Object.fromEntries(E.unitCatalogue.persisted.filter(t=>t.runtimeReady||t.configurable).map(t=>[t.id,t.id===unit.id?100:0]));
  const quote=E.previewExpedition(s,'jiangling',.5,null,composition);assert(quote.ok,`${unit.id} was not dispatchable: ${quote.reason}`);assert.equal(quote[unit.id],100);assert(quote.trainingCost>=0);assert(quote.cost>=200);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(loaded.cities[0][unit.countField],0);
  const old=JSON.parse(JSON.stringify(s));old.version=20;for(const row of [...old.cities,...old.armies]){delete row[unit.countField];delete row[unit.woundedField];}const migrated=E.validate(old);assert(migrated.cities.every(c=>c[unit.countField]===0&&c[unit.woundedField]===0),`${unit.id} legacy migration granted units`);
}
for(const id of ['yt_luoyang','han_restoration','dz_capital','mt_guanlong','dy_holdLine','sj_pobai','yt_heaven','han_factions','dz_guard','mt_qiang','dy_might','gs_breakSiege','ly_peace','sj_veterans'])assert.equal(T.find(id).acquisition,'event');
console.log(`PASS all ${trees.length} faction trees are runtime and all ${units.length} special units can be configured after unlock`);

// 厚赏养士：完成后的新出征部队带普攻+10%标记，随队保留；未研究者不带标记。
function rewardsSortie(withTech){
  const s=E.createGame({factionTechnologyProfiles:{shu:'liangzhou'}});
  for(const c of s.cities){c.grain=10000;c.money=10000;}
  const done=new Set(),add=id=>{if(done.has(id))return;const t=T.common.find(x=>x.id===id)||T.factionTrees.liangzhou.find(x=>x.id===id);assert(t,id);t.requires.forEach(add);done.add(id);};
  add('dz_rewards');if(!withTech)done.delete('dz_rewards');
  s.research.shu.completed=[...done];
  const src=E.city(s,'jiangling');src.troops=4000;src.morale=100;
  assert(E.send(s,'jiangling','xiangyang',.5,null),'应能从江陵出兵');
  const a=s.armies.at(-1);Object.assign(a,{troops:3000,morale:100,progress:.5});
  const foe=JSON.parse(JSON.stringify(a));
  Object.assign(foe,{id:'foe',owner:'wei',troops:3000,from:a.to,to:a.from,progress:.5,morale:100});
  for(const k of ['march','eventWatch','effectBattle','statuses','sjRaidBonus','banner','dzRewardAttack','dzReliefAttack','bingzhouMight'])delete foe[k];
  foe.hero=null;foe.deputies=[];
  s.armies.push(foe);s.rngState=24680;
  for(let i=0;i<15;i++){s.aiClock=0;E.tick(s,1);}
  return {s,a,loss:3000-foe.troops};
}
const plain=rewardsSortie(false),paid=rewardsSortie(true);
assert.equal(plain.a.dzRewardAttack,undefined,'未研究厚赏养士的新军不带普攻标记');
assert.equal(paid.a.dzRewardAttack,true,'研究后新出征部队带普攻标记');
assert(plain.loss>0&&paid.loss>plain.loss,`出征普攻兵损 ${plain.loss} vs ${paid.loss}`);
assert(Math.abs(paid.loss/plain.loss-1.1)<.03,`厚赏养士普攻倍率 ${plain.loss}→${paid.loss} 应约 1.10`);
const reloaded=E.validate(JSON.parse(JSON.stringify(paid.s)));
assert.equal(reloaded.armies.find(a=>a.id===paid.a.id).dzRewardAttack,true,'重复读档保留标记且不报错');
const notBoolean=JSON.parse(JSON.stringify(paid.s));notBoolean.armies.find(a=>a.id===paid.a.id).dzRewardAttack='yes';
assert.throws(()=>E.validate(notBoolean),/厚赏养士加成记录无效/);
const wrongFaction=JSON.parse(JSON.stringify(paid.s));wrongFaction.armies.find(a=>a.id===paid.a.id).owner='wei';
assert.throws(()=>E.validate(wrongFaction),/厚赏养士加成记录无效/);
console.log('PASS 厚赏养士 grants the +10% normal-attack marker to newly dispatched Dong Zhuo armies');

// 并州雄武：达成后每支新出征部队带普攻+8%与受伤−5%标记，随队保留；未达成不带标记，旧档军旗载入时清除。
function mightSortie(withTech){
  const s=E.createGame({factionTechnologyProfiles:{shu:'bingzhou'}});
  for(const c of s.cities){c.grain=10000;c.money=10000;}
  const done=new Set(),add=id=>{if(done.has(id))return;const t=T.common.find(x=>x.id===id)||T.factionTrees.bingzhou.find(x=>x.id===id);assert(t,id);t.requires.forEach(add);done.add(id);};
  add('dy_veterans');if(withTech)done.add('dy_might');
  s.research.shu.completed=[...done];
  const src=E.city(s,'jiangling');src.troops=4000;src.morale=100;
  assert(E.send(s,'jiangling','xiangyang',.5,null),'应能从江陵出兵');
  const a=s.armies.at(-1);Object.assign(a,{troops:3000,morale:100,progress:.5});
  const foe=JSON.parse(JSON.stringify(a));
  Object.assign(foe,{id:'foe',owner:'wei',troops:3000,from:a.to,to:a.from,progress:.5,morale:100});
  for(const k of ['march','eventWatch','effectBattle','statuses','sjRaidBonus','banner','dzRewardAttack','dzReliefAttack','bingzhouMight'])delete foe[k];
  foe.hero=null;foe.deputies=[];
  s.armies.push(foe);s.rngState=13579;
  for(let i=0;i<15;i++){s.aiClock=0;E.tick(s,1);}
  return {s,a,foeLoss:3000-foe.troops,ownLoss:3000-a.troops};
}
const idle=mightSortie(false),gloried=mightSortie(true);
assert.equal(idle.a.bingzhouMight,undefined,'未达成并州雄武的新军不带标记');
assert.equal(gloried.a.bingzhouMight,true,'达成后新出征部队带并州雄武标记');
assert(idle.foeLoss>0&&gloried.foeLoss>idle.foeLoss,`并州雄武普攻兵损 ${idle.foeLoss} vs ${gloried.foeLoss}`);
assert(gloried.ownLoss<idle.ownLoss,`并州雄武受伤兵损 ${idle.ownLoss} vs ${gloried.ownLoss}`);
const reloadedMight=E.validate(JSON.parse(JSON.stringify(gloried.s)));
assert.equal(reloadedMight.armies.find(a=>a.id===gloried.a.id).bingzhouMight,true,'重复读档保留标记且不报错');
const legacyBanner=JSON.parse(JSON.stringify(gloried.s));legacyBanner.armies.find(a=>a.id===gloried.a.id).banner='dy_might';
assert.equal(E.validate(legacyBanner).armies.find(a=>a.id===gloried.a.id).banner,undefined,'旧档军旗在载入时清除');
const badMight=JSON.parse(JSON.stringify(gloried.s));badMight.armies.find(a=>a.id===gloried.a.id).bingzhouMight='yes';
assert.throws(()=>E.validate(badMight),/并州雄武加成记录无效/);
console.log('PASS 并州雄武 grants the +8% attack / −5% damage-taken marker to newly dispatched Bingzhou armies');

// 抚羌安边与长驱驰援：数值只写在目录，引擎按目录取民心征兵加成与铁骑首击冲撞倍率，184／190 两棵马腾树同值。
function xiliangCompleted(ids){
  const done=new Set(),add=id=>{if(done.has(id))return;const t=T.common.find(x=>x.id===id)||T.factionTrees.xiliang.find(x=>x.id===id);assert(t,id);t.requires.forEach(add);done.add(id);};
  ids.forEach(add);return [...done];
}
{
  const s=E.createGame({factionTechnologyProfiles:{shu:'xiliang'}});
  for(const c of s.cities){c.grain=10000;c.money=10000;c.rate=2;}
  const before=xiliangCompleted(['office']),after=xiliangCompleted(['mt_frontier']),c=E.city(s,'jiangling');
  c.troops=1000;c.publicSupport=80;
  s.research.shu.completed=before;
  const other=E.technologyBonus(s,'shu','recruit');
  assert.equal(E.technologyBonus(s,'shu','recruitAtSupport80'),0,'未研究抚羌安边时不带走民心征兵通道');
  const plain=E.recruitmentRate(s,c);
  s.research.shu.completed=after;
  assert.equal(E.technologyBonus(s,'shu','recruitAtSupport80'),.15,'抚羌安边的+15%只来自科技目录');
  const hot=E.recruitmentRate(s,c);
  assert(Math.abs(hot/plain-(1+other+.15)/(1+other))<1e-9,`民心80城市自动征兵 ${plain}→${hot} 应按加法通道提高15个百分点`);
  c.publicSupport=79;const coldHot=E.recruitmentRate(s,c);
  s.research.shu.completed=before;
  assert(Math.abs(coldHot/E.recruitmentRate(s,c)-1)<1e-9,'民心不足80时抚羌安边不加成');
  const road=(()=>{for(const [from,to] of W.roads){const r=W.travel(from,to);if(r.terrainId==='plain'&&!r.waterType)return r;}throw Error('no dry plain road');})();
  const charge=(ids,troops,xiliang)=>{const t=E.createGame({factionTechnologyProfiles:{shu:'xiliang'}});t.research.shu.completed=ids;return E.attachmentEffects({owner:'shu',troops,xiliangCavalry:xiliang},road,t).charge;};
  assert.equal(charge([],400,400),1.7,'西凉铁骑满编首击冲撞仍是+70%');
  assert.equal(charge(xiliangCompleted(['mt_relief']),400,400),2,'长驱驰援把满编首击冲撞提高到+100%');
  assert.equal(charge(xiliangCompleted(['mt_relief']),400,200),1.5,'半编铁骑按可战人数占比折到+50%');
  for(const id of ['mt_frontier','mt_relief'])assert.deepEqual(T.factionTrees190.xiliang.find(t=>t.id===id).effects,T.factionTrees.xiliang.find(t=>t.id===id).effects,`${id} 的184／190数值必须同值`);
  assert.equal(T.factionTrees190.xiliang.find(t=>t.id==='mt_relief').description,T.factionTrees.xiliang.find(t=>t.id==='mt_relief').description,'两棵树的说明同文');
}
console.log('PASS 抚羌安边 grants +15% recruitment at 民心≥80 and 长驱驰援 raises the first charge to +100%');
