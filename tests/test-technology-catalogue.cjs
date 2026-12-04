const assert=require('node:assert/strict'),C=require('../src/technologies.js'),E=require('../src/engine.js'),S=require('../src/scenario-184.js'),{createHarness}=require('./test-world-map.cjs');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const yellow=S.factions.find(f=>f.name==='张角');
test('common catalogue is shared; faction profiles add only their own trees',()=>{
  assert.equal(C.common,E.TECHNOLOGIES);assert.equal(C.common.length,41);assert.equal(C.forFaction(yellow).length,C.common.length+10);
  const exclusiveCounts={刘焉:8,丁原:8,何进:11,孙坚:9,马腾:10,董卓:9,公孙瓒:10};
  for(const f of S.factions.filter(f=>f!==yellow))assert.equal(C.forFaction(f).length,C.common.length+exclusiveCounts[f.name],f.name);
  assert.equal(C.forFaction({technologyProfile:'unknown'}).length,C.common.length);
  assert.equal(C.forFaction(E.FACTIONS.shu).length,C.common.length);
});
test('common technologies keep branch placement, prices and effect keys',()=>{
  const byBranch=branch=>C.common.filter(t=>t.branch===branch);
  assert.deepEqual([byBranch('interior').length,byBranch('agriculture').length,byBranch('military').length,byBranch('commerce').length],[8,10,12,11]);
  const expected={transport:['commerce',650,450,150,'trainingMoney',.15],relief:['interior',1000,450,150,'support',.25],academy:['interior',1200,500,120,'researchTime',.10],communalGranary:['agriculture',800,350,120,'grainCapacity',.17],ridgeFields:['agriculture',1000,500,150,'grain',.12],militaryLaw:['military',800,400,120,'combatMoraleLossReduction',.15],baggageTrain:['military',1000,350,120,'marchMoney',.1],infirmary:['military',800,350,120,'woundedRecoveryRatio',.06],postRoad:['commerce',650,300,120,'marchSpeed',.08],riverTransport:['commerce',1200,500,180,'sortieGrainReduction',.10]};
  for(const [id,[branch,cost,moneyCost,duration,effect,value]] of Object.entries(expected)){const t=C.find(id);assert(t,id);assert.equal(t.branch,branch,id);assert.equal(t.cost,cost,id);assert.equal(t.moneyCost,moneyCost,id);assert.equal(t.duration,duration,id);assert.equal(t.effect,effect,id);assert.equal(t.value,value,id);assert(Object.isFrozen(t.extraEffects));assert(t.requires.every(id=>C.find(id)),id);}
  assert.equal(C.find('infirmary').extraEffects.woundedRatio,.05);assert.deepEqual(C.find('academy').requires,['office','relief']);assert.deepEqual(C.find('riverTransport').requires,['transport','postRoad']);assert.deepEqual(C.find('communalGranary').requires,['terraces']);assert.deepEqual(C.find('postRoad').requires,['inn']);
});
test('all faction trees are explicitly keyed to their scenario and faction',()=>{
  const expected={yellowTurbans:'张角',hanCourt:'何进',liangzhou:'董卓',xiliang:'马腾',youzhou:'公孙瓒',bingzhou:'丁原',liuyan:'刘焉',sunjian:'孙坚'};
  assert.deepEqual(Object.keys(C.factionTreeInfo).sort(),Object.keys(expected).sort());
  for(const [profile,factionName] of Object.entries(expected)){
    const info=C.factionTreeInfo[profile],tree=C.factionTrees[profile];
    assert.equal(info.scenarioId,'yellow-184');assert.equal(info.scenarioName,'184年黄巾剧本');assert.equal(info.factionName,factionName);
    assert(tree.length>0);assert(tree.every(t=>t.profile===profile));
  }
});
test('exclusive catalogue has valid prerequisites, unique immutable runtime definitions and explicit research prices',()=>{
  const all=C.forFaction(yellow);assert.equal(new Set(all.map(t=>t.id)).size,C.common.length+10);
  for(const t of all){assert(Object.isFrozen(t));for(const id of t.requires)assert(C.find(id));}
  for(const t of C.factionTrees.yellowTurbans){assert.equal(t.implementation,'runtime');assert(Object.isFrozen(t.effects));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}}
});
test('confirmed Yellow Turban effects and event duration are represented accurately',()=>{
  assert.deepEqual(C.find('yt_muster').effects,{recruit:.2,initialLeaderCapacity:200});
  assert.equal(C.find('yt_followers').effects.unlockUnit,'yellowFollowers');
  assert(C.find('yt_districts').description.includes('受到普通伤害增加10%的惩罚保持不变'));
  assert.equal(C.find('yt_mutualAid').effects.woundedRecoveryRatio,.06);assert.equal(C.find('yt_mutualAid').effects.supportRecovery,.3);assert.equal(C.find('yt_mutualAid').effects.grain,.1);
  assert.equal(C.units.yellowFollowers.effects.attack,-.2);assert.equal(C.units.yellowFollowers.effects.taken,.1);assert.equal(C.units.yellowFollowers.marchMoneyPerSoldier,.1);assert.equal(C.find('yt_districts').effects.yellowFollowersAttackPenalty,.1);
  const t=C.find('yt_luoyang');assert.equal(t.acquisition,'event');assert.equal(t.trigger.city,'luoyang');assert.equal(t.trigger.once,true);assert.equal(t.effects.shockDuration,1200);assert.equal(t.effects.otherFactionDispatchMorale,-10);assert.equal(t.effects.captureSupport,50);assert.equal(t.cost+t.moneyCost+t.duration,0);
  const heaven=C.find('yt_heaven');assert.equal(heaven.acquisition,'event');assert.equal(heaven.trigger.type,'simultaneousCityOwnership');assert.equal(heaven.trigger.count,8);assert.deepEqual(heaven.effects,{minimumCities:8,recruitAura:.25,dispatchMoraleAura:3,targetBias:{city:'luoyang',weight:4},capitalCampaign:{target:'luoyang',reserveOperationSlots:1,commitmentRatio:1.4,minimumCommitment:900,pauseOtherNewOperations:true}});assert.equal(heaven.cost+heaven.moneyCost+heaven.duration,0);
});
test('faction technology remains unavailable without its scenario profile',()=>{
  const s=E.createGame(),before=JSON.stringify(s);assert(!E.startResearch(s,'shu','yt_muster','jiangling').ok);assert.equal(JSON.stringify(s),before);
  s.research.shu.completed.push('yt_luoyang');assert.throws(()=>E.validate(s));
});
test('shared panel previews selected scenario faction without mutating battle save',()=>{
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S,'张角'));assert(h.get('research-title').textContent.includes('张角'));assert(h.get('research-funding').hidden);assert(h.get('research-tree').innerHTML.includes('184年黄巾剧本 · 张角势力'));
  for(const t of C.factionTrees.yellowTurbans)assert(h.get('research-tree').innerHTML.includes(t.name));
  assert(!h.get('research-tree').innerHTML.includes('data-research='));assert(h.get('research-tree').innerHTML.includes('480粮 · 240钱 · 90秒'));
  assert(h.get('research-tree').innerHTML.includes('<details class="research-unit-details"><summary>兵种说明</summary><p>'),'兵种说明默认收起并可展开');
  h.get('research-tree').onclick({target:{closest:()=>({dataset:{research:'wellfields'}})}});h.tick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'agriculture'}})}});assert(h.get('research-tree').innerHTML.includes('井田'));assert(!h.get('research-tree').innerHTML.includes('data-research='));
  h.get('research-close').onclick();assert(h.openTechnologyPreview(S,'何进'));assert(!h.get('research-tree').innerHTML.includes('黄旗入洛'));assert(!h.openTechnologyPreview(S,'missing'));
  h.get('research-close').onclick();h.get('research-open').onclick();assert(!h.get('research-funding').hidden);assert(h.get('research-title').textContent.includes('蜀'));assert(h.get('research-tree').innerHTML.includes('井田'));
});
test('Han tree uses independent guards, confirmed prerequisites and latest bonuses',()=>{
  const f=S.factions.find(f=>f.name==='何进'),all=C.forFaction(f);assert.equal(f.technologyProfile,'hanCourt');assert.equal(all.length,C.common.length+11);
  assert.equal(new Set(all.map(t=>t.id)).size,C.common.length+11);for(const t of all)for(const id of t.requires)assert(all.some(x=>x.id===id));
  const coalition=C.find('han_coalition');assert.equal(coalition.implementation,'runtime');assert.equal(coalition.trigger.count,10);assert.equal(coalition.effects.allianceDuration,1200);assert.equal(coalition.effects.attackWillingness,1.5);
  const pact=C.find('han_luoyangPact');assert.equal(pact.implementation,'runtime');assert.equal(pact.acquisition,'event');assert.equal(pact.name,'京师告急');assert.deepEqual(pact.requires,[]);
  assert.deepEqual(pact.trigger,{type:'firstCityCapture',city:'luoyang',cityKind:'city',grantProfile:'hanCourt',excludeProfile:'yellowTurbans',once:true});
  assert.deepEqual(pact.windowEffects,{duration:150,effects:{defenseReduction:.3}});
  assert(pact.description.includes('守城')&&pact.description.includes('普通攻击伤害降低30%'),pact.description);
  assert.deepEqual(pact.effects,{allianceExtension:800,yellowAttackWillingness:1.5});assert.equal(pact.cost+pact.moneyCost+pact.duration,0);
  assert(pact.description.includes('800游戏秒'));assert(pact.description.includes('对黄巾发动攻势的意愿永久提高50%'));assert(pact.details.includes('只在洛阳第一次易主时结算一次'));
  assert.deepEqual(C.find('han_legitimacy').requires,[]);assert.equal(C.find('han_legitimacy').effects.captureRecoveryMultiplier,.5);
  assert.deepEqual(C.find('han_levy').requires,['households']);assert.deepEqual(C.find('han_levy').effects,{money:.1,recruit:.05});
  assert.deepEqual(C.find('han_guards').requires,['han_levy','drillground']);assert.equal(C.find('han_guards').effects.unlockUnit,'imperialGuards');
  assert.deepEqual(C.find('han_guardTraining').requires,['han_guards','training']);assert.deepEqual(C.find('han_guardTraining').effects.unitOverrides.imperialGuards,{attack:.5,taken:-.3});
  assert.deepEqual(C.find('han_supply').requires,['han_levy','granary']);assert.equal(C.find('han_supply').effects.sortieGrainReduction,.15);
  const event=C.find('han_restoration');assert.equal(event.trigger.count,3);assert.equal(event.trigger.previousOwnerProfile,'yellowTurbans');assert.equal(event.trigger.cityKind,'city');assert.equal(event.trigger.once,true);assert.equal(event.effects.benefitDuration,1200);assert.equal(event.effects.supportRecoveryBonus,.5);assert.equal(event.effects.dispatchMorale,5);assert.equal(event.effects.cityScope,'ownedAtTrigger');assert.equal(event.cost+event.moneyCost+event.duration,0);
  const factions=C.find('han_factions');assert.equal(factions.acquisition,'event');assert.equal(factions.trigger.type,'firstOwnCityLost');assert.equal(factions.effects.supportInstant,10);assert.equal(factions.effects.researchDurationWindow,-.25);assert.equal(factions.effects.recruitWindow,.1);assert.equal(factions.effects.benefitDuration,1200);assert.equal(factions.cost+factions.moneyCost+factions.duration,0);
  const u=C.units.imperialGuards;assert.equal(u,require('../src/units.js').byId.imperialGuards);assert.equal(u.attachmentCost,3);assert.equal(u.marchMoneyPerSoldier,.3);assert.deepEqual(u.effects,{attack:.4,taken:-.25});
});
test('Han preview shows its own conditions and does not grant research or soldiers to demo',()=>{
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'何进'));
  const html=h.get('research-tree').innerHTML;for(const t of C.factionTrees.hanCourt)assert(html.includes(t.name));assert(html.includes('1.7粮'));assert(html.includes('普通攻击+40%'));assert(html.includes('受到普通伤害-25%'));assert(html.includes('3座不同'));assert(!html.includes('黄巾首次攻下洛阳'));assert(!html.includes('data-research='));
  h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  const s=E.createGame();assert(!E.startResearch(s,'shu','han_supply','jiangling').ok);s.research.shu.completed.push('han_supply');assert.throws(()=>E.validate(s));
});
test('live shared panel uses supplied faction for funding and research progress',()=>{
  const h=createHarness(true),s=require('./testing-fixtures.cjs').fundedGame(E);E.city(s,'changan').grain=4000;h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();assert(h.openBattleResearch('wei'));assert(h.get('research-title').textContent.includes('魏'));assert(!h.get('research-city').innerHTML.includes('江陵'));
  h.get('research-city').value='changan';h.get('research-tree').onclick({target:{closest:()=>({dataset:{research:'wellfields'}})}});h.get('save').onclick();const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));assert.equal(saved.research.wei.active.id,'wellfields');assert.equal(saved.research.shu.active,null);
});
test('Dong Zhuo catalogue preserves final unit values and once-per-sortie impact contract',()=>{
  const f=S.factions.find(f=>f.name==='董卓'),all=C.forFaction(f),tree=C.factionTrees.liangzhou;
  assert.equal(f.technologyProfile,'liangzhou');assert.equal(all.length,C.common.length+9);assert.equal(new Set(all.map(t=>t.id)).size,C.common.length+9);
  for(const t of tree){assert(Object.isFrozen(t.effects));for(const id of t.requires)assert(all.some(x=>x.id===id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}}
  const u=E.unitCatalogue.byId.flyingBears;assert.equal(C.units.flyingBears,u);assert.equal(u.attachmentCost,3.5);assert.equal(u.marchMoneyPerSoldier,.3);assert.equal(u.grainPerSoldier,2);assert.deepEqual(u.effects,{attack:.4,taken:-.2,speed:.25,charge:.9});assert(!E.unitCatalogue.configurable.includes(u));assert(E.unitCatalogue.persisted.includes(u));
  const impact=C.find('dz_charge').effects.unitSortieImpact;assert.equal(impact.ratio,.15);assert.equal(impact.once,'sortie');assert.equal(impact.base,'minCurrentTroops');assert.equal(impact.timing,'beforeFirstNormalAttack');assert.equal(impact.shieldAbsorbable,true);assert.equal(impact.ignoreNormalModifiers,true);assert.equal(impact.woundedRatio,.35);assert.equal(impact.blockedWater,true);assert.deepEqual(impact.blockedTerrain,['mountain','gorge']);
  assert.deepEqual(C.find('dz_rewards').effects,{dispatchMorale:5,dispatchAttack:.1,marchMoneyIncrease:.2});assert.deepEqual(C.find('dz_stores').effects,{grainCapacity:.2,moneyCapacity:.2});
  const event=C.find('dz_capital');assert.equal(event.trigger.previousOwnerProfile,undefined);assert.equal(event.trigger.city,'luoyang');assert(event.trigger.once);assert.equal(event.effects.moneyGrant,1000);assert.equal(event.effects.attack,.1);assert.equal(event.effects.benefitDuration,1200);assert.equal(event.cost+event.moneyCost+event.duration,0);
  const guard=C.find('dz_guard');assert.equal(guard.acquisition,'event');assert.deepEqual(guard.trigger.cities,['luoyang','hulao','hangu']);assert.equal(guard.trigger.duration,200);assert.equal(guard.effects.recruit,.2);assert.equal(guard.effects.grain,.1);assert.equal(guard.effects.trainingWindow,-.15);assert.equal(guard.effects.benefitDuration,600);assert.equal(guard.cost+guard.moneyCost+guard.duration,0);
});
test('Dong Zhuo preview renders prices, mobility, impact limits and keeps playable state isolated',()=>{
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'董卓'));
  const html=h.get('research-tree').innerHTML;for(const t of C.factionTrees.liangzhou)assert(html.includes(t.name));for(const text of ['3.5钱','行军速度+25%','首次野战冲撞+90%','15%','每次出征','900粮 · 600钱 · 150秒'])assert(html.includes(text),text);assert(!html.includes('data-research='));assert(!html.includes('黄旗入洛'));h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  for(const t of C.factionTrees.liangzhou){const s=E.createGame(),raw=JSON.stringify(s);assert(!E.startResearch(s,'shu',t.id,'jiangling').ok);assert.equal(JSON.stringify(s),raw);s.research.shu.completed.push(t.id);assert.throws(()=>E.validate(s));}
});
test('eight faction trees expose the new event achievements with agreed triggers and effects',()=>{
  const ids=['yt_fourSides','yt_siegeCrowd','yt_recapture','han_capitalDefense','han_jointSiege','dz_relief','mt_gate','mt_shoubian','gs_south','ly_hold','ly_buildWalls','sj_twoCities'];
  for(const id of ids){const t=C.find(id);assert(t,id);assert.equal(t.acquisition,'event',id);assert.equal(t.cost+t.moneyCost+t.duration,0,id);assert(Object.isFrozen(t.effects),id);}
  const four=C.find('yt_fourSides');assert.equal(four.trigger.count,12);assert.equal(four.effects.recruitAura,.2);
  const crowd=C.find('yt_siegeCrowd');assert.deepEqual([crowd.trigger.minimumArmies,crowd.trigger.minimumStrongArmies,crowd.trigger.minimumTroops],[3,2,150]);assert.equal(crowd.effects.siegeWearBonus,.3);assert.equal(crowd.effects.siegeDamageBonus,1);
  const recapture=C.find('yt_recapture');assert.equal(recapture.effects.recaptureSupport,40);assert.equal(recapture.effects.recaptureDurability,30);assert.equal(recapture.effects.recaptureTroops,200);assert.equal(recapture.effects.recoveryReduction,20);
  const capital=C.find('han_capitalDefense');assert.deepEqual(capital.trigger.cities,['luoyang','hulao','hangu']);assert.equal(capital.trigger.minimumEnemyTroops,300);assert.equal(capital.effects.repairInstant,.15);assert.equal(capital.effects.repairWindow,.1);
  const joint=C.find('han_jointSiege');assert.equal(joint.trigger.minimumFactions,2);assert.equal(joint.effects.mutualAffinity,15);assert.equal(joint.effects.dispatchMorale,3);
  const dz=C.find('dz_relief');assert.equal(dz.effects.armyMorale,10);assert.equal(dz.effects.reliefArmyAttack,.5);assert.equal(dz.effects.friendlyReinforcementSpeed,.3);
  const ambition=C.find('dz_ambition');assert.equal(ambition.acquisition,'event');assert.equal(ambition.trigger.type,'factionEliminated');assert.equal(ambition.trigger.profile,'yellowTurbans');assert(ambition.trigger.once);assert.deepEqual(ambition.effects,{targetBias:{city:'luoyang',weight:2}});assert.equal(ambition.windowEffects.duration,300);assert.deepEqual(ambition.windowEffects.effects,{movementSpeed:.2,recruit:.2,grain:.2,attack:.3});assert.equal(Object.hasOwn(ambition.effects.targetBias,'duration'),false);assert.equal(ambition.cost+ambition.moneyCost+ambition.duration,0);
  const mt=C.find('mt_gate');assert.deepEqual(mt.trigger.cities,['changan','tongguan']);assert.equal(mt.trigger.minimumTroops,100);assert.deepEqual(mt.effects.trainingWindow,{cavalry:.08,xiliangCavalry:.08});
  assert.equal(mt.effects.armyMorale,undefined,'凉州出关不再有触发部队士气');assert.deepEqual([mt.effects.gateCaptureSupport,mt.effects.gateCaptureDurability],[20,30]);assert.equal(mt.effects.benefitDuration,600);
  const shoubian=C.find('mt_shoubian');assert.equal(shoubian.trigger.type,'scenarioStart');assert(shoubian.trigger.once);assert.deepEqual(shoubian.effects,{aiOffenseMultiplier:.3,untilAnyCompleted:'han_coalition'});assert(!C.find('mt_guanlong').effects.aiOffenseMultiplier);
  const gsShoubian=C.find('gs_shoubian');assert.equal(gsShoubian.trigger.type,'scenarioStart');assert(gsShoubian.trigger.once);assert.deepEqual(gsShoubian.effects,shoubian.effects);assert.equal(gsShoubian.profile,'youzhou');
  const gs=C.find('gs_south');assert.equal(gs.trigger.minimumTroops,150);assert.equal(gs.effects.whiteHorseDispatchMorale,5);assert.equal(gs.effects.attack,undefined);
  const ly=C.find('ly_hold');assert.equal(ly.trigger.minimumSupport,40);assert.equal(ly.trigger.minimumDurabilityRatio,.2);assert.equal(ly.effects.supportInstant,10);assert.equal(ly.effects.supportRecoveryWindow,.1);assert.deepEqual([ly.effects.durabilityGrant,ly.effects.troopsGrant,ly.effects.grainGrant],[30,200,400]);
  const walls=C.find('ly_buildWalls');assert.equal(walls.trigger.type,'scenarioStart');assert(walls.trigger.once);assert.deepEqual(walls.effects,{defenseReduction:.3,aiOffenseMultiplier:.7,untilCompleted:'ly_saojing'});
  assert.equal(C.find('ly_saojing').effects.recruitWindow,.2);
  const sj=C.find('sj_twoCities');assert.equal(sj.trigger.count,2);assert.equal(sj.effects.attackWindow,.1);assert.deepEqual(sj.windowEffects,{duration:600,atKey:'sjTwoAt',effects:{yellowAttackChance:.2}});
});

console.log(`${passed} technology catalogue tests passed`);

test('Ma Teng preview retains block and uses 30 percent maximum camp reduction',()=>{
  const faction=S.factions.find(f=>f.name==='马腾'),tree=C.factionTrees.xiliang;
  assert.equal(faction.technologyProfile,'xiliang');assert.equal(tree.length,10);
  for(const t of tree){assert.equal(t.implementation,'runtime');for(const id of t.requires)assert(C.find(id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}}
  assert.equal(C.find('mt_rest').effects.unitCampGrainReduction.xiliangCavalry,.3);
  assert.equal(C.find('mt_rest').effects.unitCampMoraleRecovery.xiliangCavalry,.25);
  assert.equal(C.units.xiliangCavalry.effects.blockChance,.15);
  assert.equal(C.units.xiliangCavalry.requires,'mt_cavalry');
  const qiang=C.find('mt_qiang');assert.equal(qiang.acquisition,'event');assert.equal(qiang.trigger.type,'outnumberedFieldVictory');assert.equal(qiang.trigger.maxTroopRatio,.8);assert.equal(qiang.trigger.minimumCavalry,150);assert.equal(qiang.effects.armyMorale,20);assert.deepEqual(qiang.effects.trainingWindow,{cavalry:.1,xiliangCavalry:.1});assert.equal(qiang.effects.benefitDuration,600);assert.equal(qiang.cost+qiang.moneyCost+qiang.duration,0);
  const guard=C.find('mt_guardCapital');assert.equal(guard.name,'拱卫京师');assert.equal(guard.acquisition,'event');assert.deepEqual(guard.trigger,{type:'factionTechCompleted',profile:'hanCourt',tech:'han_luoyangPact',once:true});assert.deepEqual(guard.windowEffects,{duration:800,effects:{movementSpeed:.6,recruit:.3,attack:.3,yellowAttackChance:.1}});assert.equal(guard.cost+guard.moneyCost+guard.duration,0);
  assert(!C.forFaction(E.FACTIONS.shu).some(t=>t.profile==='xiliang'));
});

test('Gongsun Zan runtime catalogue stays opt-in and scenario preview stays isolated',()=>{
 const f=S.factions.find(x=>x.name==='公孙瓒'),tree=C.factionTrees.youzhou,u=E.unitCatalogue.byId.whiteHorse;
 assert.equal(f.technologyProfile,'youzhou');assert.equal(tree.length,10);assert.equal(C.forFaction(f).length,C.common.length+10);
 for(const t of tree){assert.equal(t.implementation,'runtime');assert(Object.isFrozen(t.effects));for(const id of t.requires)assert(C.find(id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}const s=E.createGame(),raw=JSON.stringify(s);assert(!E.startResearch(s,'shu',t.id,'jiangling').ok);assert.equal(JSON.stringify(s),raw);s.research.shu.completed.push(t.id);assert.throws(()=>E.validate(s));}
 assert.equal(u.effects.missChance,.08);assert.equal(u.requires,'gs_whiteHorse');assert.equal(u.effects.speed,.5);assert.equal(u.effects.charge,.2);assert.equal(u.effects.blockChance,undefined);assert(E.unitCatalogue.persisted.includes(u));assert(!E.unitCatalogue.configurable.includes(u));assert.equal(C.units.whiteHorse,u);
 const archery=C.find('gs_archery').effects.unitConditionalAttack;assert.equal(archery.bonus,.15);assert.equal(archery.blockedWater,true);assert.deepEqual(archery.terrain,['plain','hill']);assert.equal(C.find('gs_relief').effects.friendlyReinforcementSpeed,.1);
 const event=C.find('gs_frontier');assert.equal(event.name,'白马扬威');assert.deepEqual(event.trigger,{type:'firstUnitFieldVictory',unit:'whiteHorse',minimumUnitTroops:200,minimumEnemyTroops:150,snapshot:'engagementStart',requiresSurvival:true,requiresDamageContribution:true,once:true});assert.equal(event.effects.benefitDuration,1200);
 const relief=C.find('gs_breakSiege');assert.equal(relief.acquisition,'event');assert.equal(relief.trigger.type,'reliefVictory');assert.equal(relief.trigger.unit,'whiteHorse');assert.equal(relief.trigger.minimumUnitTroops,100);assert.equal(relief.effects.reliefDurability,.2);assert.equal(relief.effects.friendlyReinforcementSpeed,.05);assert.equal(relief.cost+relief.moneyCost+relief.duration,0);
 const frontierGuard=C.find('gs_shoubian');assert.equal(frontierGuard.name,'戍边');assert.deepEqual(frontierGuard.trigger,{type:'scenarioStart',once:true});assert.deepEqual(frontierGuard.effects,{aiOffenseMultiplier:.3,untilAnyCompleted:'han_coalition'});assert.equal(frontierGuard.cost+frontierGuard.moneyCost+frontierGuard.duration,0);assert(!frontierGuard.description.includes('马腾'));assert.equal(C.find('mt_shoubian').effects.aiOffenseMultiplier,frontierGuard.effects.aiOffenseMultiplier);
 const guard=C.find('gs_guardCapital');assert.equal(guard.name,'拱卫京师');assert.deepEqual(guard.trigger,{type:'factionTechCompleted',profile:'hanCourt',tech:'han_luoyangPact',once:true});assert.deepEqual(guard.windowEffects,{duration:800,effects:{movementSpeed:.6,recruit:.3,attack:.3,yellowAttackChance:.1}});assert.equal(guard.cost+guard.moneyCost+guard.duration,0);
});
test('Gongsun Zan preview shows all nodes and leaves the playable save unchanged',()=>{
 const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'公孙瓒'));
 const html=h.get('research-tree').innerHTML;for(const t of C.factionTrees.youzhou)assert(html.includes(t.name));for(const text of ['行军速度+50%','首次野战冲撞+20%','15%','白马扬威','游骑袭扰','600粮 · 300钱 · 90秒'])assert(html.includes(text),text);assert(!html.includes('data-research='));assert(!html.includes('骁骑冲阵'));h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
});

test('Ding Yuan runtime tree contains five research nodes and one defense achievement',()=>{
 const faction=S.factions.find(f=>f.name==='丁原'),tree=C.factionTrees.bingzhou,u=C.units.bingzhouVeterans;
 assert.equal(faction.technologyProfile,'bingzhou');assert.equal(tree.length,8);assert.equal(tree.filter(t=>t.acquisition==='research').length,5);
 for(const t of tree){assert(Object.isFrozen(t.effects));assert.equal(t.implementation,'runtime');for(const id of t.requires)assert(C.find(id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}const s=E.createGame(),raw=JSON.stringify(s);assert(!E.startResearch(s,'shu',t.id,'jiangling').ok);assert.equal(JSON.stringify(s),raw);s.research.shu.completed.push(t.id);assert.throws(()=>E.validate(s));}
 assert.equal(u.attachmentCost,2.5);assert.equal(u.marchMoneyPerSoldier,.25);assert.deepEqual(u.effects,{attack:.3,taken:-.2});assert(E.unitCatalogue.persisted.includes(u));assert(!E.unitCatalogue.configurable.includes(u));
 assert.deepEqual(C.find('dy_combinedArms').effects.compositionBonus,{units:['bingzhouVeterans','cavalry'],minimumShare:.25,battle:'field',terrain:['plain','hill'],blockedWater:true,attack:.1,taken:-.1});
 assert.equal(C.find('dy_holdLine').trigger.minimumEnemyTroops,300);assert.equal(C.find('dy_holdLine').effects.benefitDuration,1200);
 const guard=C.find('dy_guardCapital');assert.equal(guard.name,'拱卫京师');assert.deepEqual(guard.trigger,{type:'factionTechCompleted',profile:'hanCourt',tech:'han_luoyangPact',once:true});assert.deepEqual(guard.windowEffects,{duration:800,effects:{movementSpeed:.6,recruit:.3,attack:.3,yellowAttackChance:.1}});assert.equal(guard.cost+guard.moneyCost+guard.duration,0);
 const might=C.find('dy_might');assert.equal(might.acquisition,'event');assert.equal(might.trigger.type,'compositionFieldVictory');assert.deepEqual(might.trigger.units,{bingzhouVeterans:.25,cavalry:.25});assert.deepEqual(might.effects,{dispatchAttack:.08,dispatchTakenReduction:.05});assert.equal(might.effects.armyBanner,undefined);assert.equal(might.cost+might.moneyCost+might.duration,0);
 const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'丁原'));const html=h.get('research-tree').innerHTML;for(const t of tree)assert(html.includes(t.name));assert(html.includes('配属费2.5钱/人'));assert(html.includes('480粮 · 240钱 · 90秒'));assert(!html.includes('data-research='));h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
});

test('Liu Yan runtime catalogue keeps the 184 Jizhou/imperial-clan theme with no exclusive unit',()=>{
 const faction=S.factions.find(f=>f.name==='刘焉'),tree=C.factionTrees.liuyan;
 assert.equal(faction.technologyProfile,'liuyan');assert.equal(tree.length,8);assert.equal(tree.filter(t=>t.acquisition==='research').length,4);
 assert.equal(new Set(tree.map(t=>t.id)).size,8);assert(!tree.some(t=>t.effects?.unlockUnit));assert.equal(C.units.zhoujunTroops,undefined);assert.equal(C.find('ly_zhoujun'),null);
 for(const t of tree){assert(Object.isFrozen(t.effects));assert.equal(t.implementation,'runtime');for(const id of t.requires)assert(C.find(id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}const s=E.createGame(),raw=JSON.stringify(s);assert(!E.startResearch(s,'shu',t.id,'jiangling').ok);assert.equal(JSON.stringify(s),raw);s.research.shu.completed.push(t.id);assert.throws(()=>E.validate(s));}
 assert(C.find('ly_saojing').conditionText.includes('中立空城'));assert.deepEqual(C.find('ly_zongshi').effects,{support:.15});assert.deepEqual(C.find('ly_jizhou').effects,{recruit:.1,grain:.1});assert.deepEqual(C.find('ly_baojing').effects,{wear:.3,repair:.2});assert.deepEqual(C.find('ly_hebei').effects,{grain:.1,grainCapacity:.2});
 const event=C.find('ly_saojing');assert.equal(event.acquisition,'event');assert.equal(event.trigger.type,'distinctEnemyCitiesCaptured');assert.equal(event.trigger.count,3);assert.equal(event.effects.recruitWindow,.2);assert.equal(event.effects.grainWindow,.4);assert.equal(event.effects.dispatchMorale,10);assert.equal(event.effects.benefitDuration,1200);assert.equal(event.cost+event.moneyCost+event.duration,0);
 const peace=C.find('ly_peace');assert.equal(peace.acquisition,'event');assert.equal(peace.trigger.type,'stableProvince');assert.equal(peace.trigger.minimumCities,3);assert.equal(peace.trigger.support,85);assert.equal(peace.trigger.durabilityRatio,.85);assert.equal(peace.effects.grainAura,.1);assert.equal(peace.effects.supportRecoveryAura,.1);assert.equal(peace.cost+peace.moneyCost+peace.duration,0);
 const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'刘焉'));const html=h.get('research-tree').innerHTML;
 for(const t of tree)assert(html.includes(t.name));assert(html.includes('底层已接入'));assert(html.includes('480粮 · 240钱 · 90秒'));assert(html.includes('自动获得 · 免费 · 条件达成时即时生效'));
 assert(!html.includes('data-research='));assert(!html.includes('研究费用与时间待定'));assert(!html.includes('州郡兵'));assert(!html.includes('兵种说明'));
 h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
});

test('Sun Jian runtime tree keeps the 184 Xiapi recruitment theme without exclusive units',()=>{
 const faction=S.factions.find(f=>f.name==='孙坚'),tree=C.factionTrees.sunjian;
 assert.equal(faction.technologyProfile,'sunjian');assert.equal(tree.length,9);assert.equal(tree.filter(t=>t.acquisition==='research').length,5);
 assert.equal(new Set(tree.map(t=>t.id)).size,9);assert(!tree.some(t=>t.effects?.unlockUnit));
 for(const t of tree){assert(Object.isFrozen(t.effects));assert.equal(t.implementation,'runtime');for(const id of t.requires)assert(C.find(id));if(t.acquisition==='research'){assert(t.cost>0);assert(t.moneyCost>0);assert(t.duration>0);}const s=E.createGame(),raw=JSON.stringify(s);assert(!E.startResearch(s,'shu',t.id,'jiangling').ok);assert.equal(JSON.stringify(s),raw);s.research.shu.completed.push(t.id);assert.throws(()=>E.validate(s));}
 assert.deepEqual(C.find('sj_zhaomu').effects,{recruit:.15});assert.equal(C.find('sj_shenxian').effects.combatMoraleLossReduction,.3);assert.equal(C.find('sj_xiandeng').effects.siegeAssault,.2);assert.deepEqual(C.find('sj_zhuanzhan').requires,['sj_zhaomu','relief']);assert.deepEqual(C.find('sj_buqu').effects,{support:.2,repair:.3,woundedRecoveryRatio:.06});
 const event=C.find('sj_pobai');assert.equal(event.acquisition,'event');assert.equal(event.trigger.type,'firstAssaultCityCapture');assert.equal(event.trigger.requiresSurvival,true);assert(C.find('sj_pobai').conditionText.includes('中立空城'));assert.equal(event.effects.attackWindow,.1);assert.equal(event.effects.dispatchMorale,5);assert.equal(event.effects.benefitDuration,1200);assert.equal(event.effects.attack,undefined);assert.equal(event.cost+event.moneyCost+event.duration,0);
 const veterans=C.find('sj_veterans');assert.equal(veterans.acquisition,'event');assert.equal(veterans.trigger.type,'outnumberedFieldVictory');assert.equal(veterans.trigger.minimumEnemyRatio,1);assert.equal(veterans.trigger.victories,5);assert.equal(veterans.effects.victories,5);assert.equal(veterans.effects.moraleAt,3);assert.equal(veterans.effects.attackPerWin,.01);assert.equal(veterans.effects.attackMax,.05);assert.equal(veterans.effects.dispatchMorale,5);assert.equal(veterans.effects.benefitDuration,600);assert.equal(veterans.cost+veterans.moneyCost+veterans.duration,0);
 const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');assert(h.openTechnologyPreview(S,'孙坚'));const html=h.get('research-tree').innerHTML;
 for(const t of tree)assert(html.includes(t.name));assert(html.includes('480粮 · 240钱 · 90秒'));assert(!html.includes('data-research='));assert(!html.includes('兵种说明'));assert(!html.includes('骁骑冲阵'));
 h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
});

test('all faction previews share collapsed unit details without losing unit descriptions',()=>{
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  for(const f of S.factions){
    assert(h.openTechnologyPreview(S,f.name));
    h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
    const html=h.get('research-tree').innerHTML;
    const factionNodes=C.forFaction(f).filter(t=>t.branch==='faction'),units=factionNodes.filter(t=>t.effects?.unlockUnit);
    if(factionNodes.length){
      assert(html.includes('class="faction-tech-tree"'),f.name);
      assert(html.includes('class="faction-achievement-branch"')===factionNodes.some(t=>t.acquisition==='event'),f.name);
      const levels=new Map([...html.matchAll(/data-tech-id="([^"]+)" data-tech-level="(\d+)"/g)].map(match=>[match[1],Number(match[2])]));
      for(const t of factionNodes.filter(t=>t.acquisition==='research'))for(const id of t.requires)if(levels.has(id))assert(levels.get(id)<levels.get(t.id),`${f.name}：${id} 应位于 ${t.id} 之前`);
    }
    const disclosures=[...html.matchAll(/<details class="research-unit-details"><summary>兵种说明<\/summary><p>(.*?)<\/p><\/details>/g)];
    assert.equal(disclosures.length,units.length,f.name);
    for(const t of units)assert(disclosures.some(match=>match[1].includes(E.unitCatalogue.byId[t.effects.unlockUnit].name)),f.name);
    if(!C.forFaction(f).some(t=>t.branch==='faction'))assert(html.includes('尚未开放'));
    h.get('research-close').onclick();
  }
  h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
});
