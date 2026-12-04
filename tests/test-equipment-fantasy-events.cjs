'use strict';
const assert=require('node:assert/strict'),E=require('../src/engine.js'),Q=require('../src/equipment.js'),D=require('../src/equipment-data.js');
const C=Q.createCatalogue([...D.items,...D.legacyItems],require('../src/skills.js').registry),copy=x=>JSON.parse(JSON.stringify(x));
const S=require('../src/skills.js').registry;
const {readSource}=require('./browser-source.cjs');
function loadBattleTestEngine(){
  const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js');
  const instance=new Module(file,module);
  instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));
  instance._compile(readSource('engine.js').replace('const api={','const api={settleHits,receiveArmy,combatHit,advanceCombatSkills,advanceEquipmentLamps,advanceEquipmentMarch,advanceStatuses,dispatchAttackEvents,'),file);
  return instance.exports;
}
for(const event of [
  {id:'bad',hook:'campEnter',scope:'officer',when:{unitKind:['army']},campHealRatio:1.1},
  {id:'bad',hook:'campEnter',scope:'officer',when:{unitKind:['army']},campHealRatio:.5,status:'burn'},
  {id:'bad',hook:'combatTime',scope:'officer',when:{unitKind:['army']},target:'target',status:'burn',period:8},
  {id:'bad',scope:'officer',when:{unitKind:['army']},duration:8,reductionBonus:2},
  {id:'bad',hook:'afterDamage',scope:'officer',when:{unitKind:['army']},armorWard:{layers:8,interval:2,shieldRatio:.1,shieldCap:60,reduction:.15,duration:0}},
  {id:'bad',hook:'casualty',scope:'officer',when:{unitKind:['army'],battle:['field']},rescueLamp:{duration:7,recovery:1.1,blockChance:.6,blockDuration:10}}
])assert.throws(()=>Q.createCatalogue([{id:'invalid',slot:'weapon',events:[event]}],S));
function setup(slot,name){
  const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='liu'),id=slot+'_'+name;s.equipmentInventory.shu.push(id);Q.equip(h,slot,id,C,s);
  assert(E.send(s,'jiangling','xiangyang',.4,'liu'));assert(E.send(s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=s.armies;for(const x of [a,b]){x.progress=.5;x.fighting=true;x.fieldTarget=x===a?b.id:a.id;}return {s,a,b};
}
for(const name of ['八宝夜明铠','吞天麒麟甲','青龙宝玉','朱雀宝玉','白虎宝玉','玄武宝玉','飞龙道袍','七星灯','遁甲天书','凤凰羽衣']){
  const f=setup('treasure',name);f.a.troops=f.b.troops=1000;
  for(let i=0;i<20;i++){f.s.aiClock=0;E.tick(f.s,1);}
  const loaded=E.validate(copy(f.s));assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded),name);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','白虎宝玉');
  const details={battle:'field',damageKind:'normal',opponent:f.b};
  for(let i=1;i<=6;i++){
    f.s.time=i*3;engine.advanceCombatSkills(f.s,f.a,3,3,'field',f.b);
    const mark=f.b.statuses.find(e=>e.type==='tigerMark');assert(mark);
    const stacks=Math.min(5,i);assert.equal(mark.stacks,stacks);
    assert(Math.abs(engine.skillValue(f.s,f.a,'damage','criticalChance',0,details)-.04*stacks)<1e-8);
    assert(Math.abs(engine.skillValue(f.s,f.a,'damage','criticalDamage',1.4,details)-(1.4+.06*stacks))<1e-8);
    assert(Math.abs(engine.skillValue(f.s,f.a,'damage','damageDealt',100,details)-(100+3*stacks))<1e-8);
  }
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageDealt',100,{...details,opponent:undefined}),100);
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageDealt',100,{...details,damageKind:'active'}),100);
  assert(engine.statusNames(f.s,f.b).some(name=>name.includes('虎视·5层')));
  assert(Math.abs(engine.skillValue(f.s,f.b,'damage','criticalChance',.5,{...details,opponent:f.a})-.25)<1e-8);assert(Math.abs(engine.skillValue(f.s,f.b,'damage','criticalDamage',1.4,{...details,opponent:f.a})-1.15)<1e-8);
  f.s.heroes.find(h=>h.id==='xia').intelligence=200;f.s.heroes.find(h=>h.id==='liu').intelligence=0;
  assert(engine.applyStatus(f.s,f.b,{id:'test-crit-floor',negative:true,expiresAt:f.s.time+10,modifiers:[{hook:'damage',stat:'criticalDamage',operation:'add',value:-.5}]}));
  const plain=copy(f.s),plainB=plain.armies[1];plainB.statuses=plainB.statuses.filter(e=>e.type!=='tigerMark');plainB.statuses.find(e=>e.id==='test-crit-floor').modifiers[0].value=-.4;
  for(const u of [f.b,plainB])u.effectBattle={joinedAt:0,ambushUsed:false,chargeUsed:true,intercepted:[]};let compared=false;
  for(let seed=1;seed<1000;seed++){f.s.rngState=plain.rngState=seed;const marked=engine.combatHit(f.s,f.b,f.a,0,true),baseline=engine.combatHit(plain,plainB,plain.armies[0],0,true);if(marked.criticalHits&&baseline.criticalHits){assert.equal(marked.amount,baseline.amount);compared=true;break;}}assert(compared);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));const forged=copy(saved);forged.armies[1].statuses.find(e=>e.type==='tigerMark').stacks=6;assert.throws(()=>engine.validate(forged));
  f.b.fighting=false;delete f.b.fieldTarget;engine.advanceCombatSkills(f.s,f.b,0,.25,null);assert(!engine.hasStatus(f.s,f.b,'tigerMark'));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','白虎宝玉'),c=engine.city(f.s,'xiangyang');f.a.progress=1;f.a.fighting=true;delete f.a.fieldTarget;
  f.s.time=3;engine.advanceCombatSkills(f.s,f.a,3,3,'siege',c);assert(engine.hasStatus(f.s,c,'tigerMark'));engine.validate(copy(f.s));engine.advanceCombatSkills(f.s,c,0,.25,null);assert(!engine.hasStatus(f.s,c,'tigerMark'));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','遁甲天书'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_遁甲天书');
  assert(!engine.applyNamedStatus(f.s,f.a,'panic',10,f.b));assert(!engine.hasStatus(f.s,f.a,'panic'));const fear=f.b.statuses.find(e=>e.type==='panic');assert(fear);assert.equal(fear.source,'equipment');assert.equal(fear.expiresAt,10);assert(row().battleUsed);
  assert(engine.applyNamedStatus(f.s,f.a,'weakness',10,f.b));const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  engine.advanceCombatSkills(f.s,f.a,0,5,null);f.a.statuses=[];assert(!row().battleUsed);assert(!engine.applyNamedStatus(f.s,f.a,'disarm',10));assert(!engine.hasStatus(f.s,f.a,'disarm'));assert(row().battleUsed);
}
{
  const engine=loadBattleTestEngine(),s=require('./testing-fixtures.cjs').fundedGame(engine);for(const [id,owner] of [['liu','shu'],['xia','wei']]){const h=s.heroes.find(x=>x.id===id);s.equipmentInventory[owner].push('treasure_遁甲天书');Q.equip(h,'treasure','treasure_遁甲天书',C,s);}
  assert(engine.send(s,'jiangling','xiangyang',.4,'liu'));assert(engine.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  assert(!engine.applyNamedStatus(s,a,'panic',10,b));assert(engine.hasStatus(s,b,'panic'));assert(!b.skillEvents.rules.find(r=>r.equipmentId==='treasure_遁甲天书').battleUsed);engine.validate(copy(s));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','七星灯'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_七星灯');f.a.wounded=20;
  const openingTroops=f.a.troops;
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6,normal:true,field:true}],null,true);assert.equal(f.a.troops,1);assert.equal(row().lampUntil,7);assert(engine.statusNames(f.s,f.a).some(x=>x.includes('续命·无敌')));
  assert(Math.abs(f.a.wounded-(20+(openingTroops-1)*(engine.CONFIG.woundedRatio+.10)))<1e-8);
  engine.dealTroopLoss(f.s,f.a,100,f.b,{true:true});assert.equal(f.a.troops,1);
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:20,normal:true,attempted:true,field:true,hitGrants:[{heroId:'xia',status:'panic',duration:4}]}],null,true);assert.equal(f.a.troops,1);assert(engine.hasStatus(f.s,f.a,'panic'));
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  const c=engine.city(f.s,'jiangling');c.troops+=1000;c.grain+=10000;assert(engine.send(f.s,'jiangling','xiangyang',.2));const ally=f.s.armies.at(-1);Object.assign(ally,{progress:.5,fighting:true,fieldTarget:f.b.id});
  const sealed=copy(f.s);sealed.time=1;const [sealedArmy,sealedEnemy]=sealed.armies;
  assert(engine.applyNamedStatus(sealed,sealedArmy,'healBlock',5,sealedEnemy));
  engine.advanceCombatSkills(sealed,sealedArmy,.25,.25,'field',sealedEnemy);
  assert.equal(sealedArmy.troops,1);assert(!engine.statusNames(sealed,sealedArmy).includes('续命·格挡'));
  const wounded=f.a.wounded;f.s.time=1;engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);assert.equal(row().lampUntil,0);assert(Math.abs(f.a.wounded-wounded*.3)<1e-8);assert(Math.abs(f.a.troops-(1+wounded*.7))<1e-8);
  assert(engine.statusEntries(f.s,f.a).some(e=>e.name==='续命·格挡'&&e.remaining===10));
  assert(!engine.statusNames(f.s,ally).includes('续命·格挡'));
  const incoming=roll=>engine.losses(f.s,f.b,f.a,0,0,()=>roll).b;
  assert.equal(incoming(.599),0);assert(incoming(.60)>0);
  f.a.xiliangCavalry=f.a.troops;
  assert.equal(incoming(.749),0);assert(incoming(.751)>0);
  f.a.xiliangCavalry=0;
  const healed=f.a.troops;assert(engine.dealTroopLoss(f.s,f.a,10,f.b));assert.equal(f.a.troops,healed-10);
  const rescued=engine.validate(copy(f.s));assert.deepEqual(engine.validate(copy(rescued)),rescued);
  f.s.time=10.75;assert.equal(incoming(.599),0);
  f.s.time=11;assert(incoming(.599)>0);assert(!engine.statusNames(f.s,f.a).includes('续命·格挡'));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','七星灯');engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6,normal:true,field:true}],null,true);f.s.time=7;engine.advanceEquipmentLamps(f.s);assert.equal(f.a.troops,0);assert(!engine.statusNames(f.s,f.a).includes('续命·格挡'));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','七星灯'),old=copy(f.s),m=old.armies[0].skillEvents;m.rules=m.rules.filter(r=>r.equipmentId!=='treasure_七星灯');m.rules.push({heroId:'liu',skillId:'equipment:treasure_七星灯',ruleId:'campHeal',source:'equipment',equipmentId:'treasure_七星灯',clock:0,windowUntil:0,consumed:false});
  const saved=engine.validate(old);assert(saved.armies[0].skillEvents.rules.find(r=>r.equipmentId==='treasure_七星灯').sortieUsed);assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','青龙宝玉'),city=engine.city(f.s,'jiangling');city.troops+=1000;city.grain+=10000;
  assert(engine.send(f.s,'jiangling','xiangyang',.2));const ally=f.s.armies.at(-1);Object.assign(ally,{progress:.5,fighting:true,fieldTarget:f.b.id});
  engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);for(const u of [f.a,ally])assert.equal(engine.skillValue(f.s,u,'damage','damageDealt',100,{damageKind:'normal'}),125);
  assert.equal(engine.skillValue(f.s,ally,'damage','damageDealt',100,{damageKind:'skill'}),100);
  engine.dispatchAttackEvents(f.s,[{a:ally,b:f.b,amount:1,actualLoss:1,normal:true,field:true}]);const fear=f.b.statuses.find(e=>e.type==='cowardice'&&e.source==='equipment');assert(fear);assert.equal(fear.expiresAt,10);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  const allyGrant=state=>state.armies.find(x=>x.id===ally.id).statuses.find(e=>e.equipmentGrant?.equipmentId==='treasure_青龙宝玉');
  for(const previousBonus of [.10,.15]){
    const legacy=copy(saved);
    for(const modifier of allyGrant(legacy).modifiers)modifier.value=previousBonus;
    const loaded=engine.validate(legacy),legacyAlly=loaded.armies.find(x=>x.id===ally.id);
    assert(Math.abs(engine.skillValue(loaded,legacyAlly,'damage','damageDealt',100,{damageKind:'normal'})-(100+100*previousBonus))<1e-8);
    assert.deepEqual(engine.validate(copy(loaded)),loaded);
  }
  const forged=copy(saved);for(const modifier of allyGrant(forged).modifiers)modifier.value=.12;
  assert.throws(()=>engine.validate(forged),/部队状态无效/);
  const timeCopy=copy(f.s);timeCopy.time=10;assert.equal(engine.skillValue(timeCopy,timeCopy.armies.find(x=>x.id===ally.id),'damage','damageDealt',100,{damageKind:'normal'}),100);
  engine.receiveArmy(f.s,f.a,city);f.s.armies=f.s.armies.filter(x=>x!==f.a);f.b.fieldTarget=ally.id;const h=f.s.heroes.find(x=>x.id==='liu');assert.equal(h.city,'jiangling');
  Q.equip(h,'treasure',null,C,f.s);assert(!ally.statuses.some(e=>e.equipmentGrant?.equipmentId==='treasure_青龙宝玉'));assert(!f.b.statuses.some(e=>e.equipmentGrant?.equipmentId==='treasure_青龙宝玉'));engine.validate(copy(f.s));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','青龙宝玉');engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'normal'}),125);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','八宝夜明铠'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_八宝夜明铠');
  const hit=()=>engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1,normal:true,field:true}],null,true);
  hit();hit();assert.equal(row().wardStacks,1);
  for(let i=1;i<8;i++){f.s.time=2*i;hit();}
  assert.equal(row().wardStacks,0);const shield=f.a.statuses.find(e=>e.type==='shield'&&e.equipmentGrant?.equipmentId==='treasure_八宝夜明铠');assert(shield);assert(Math.abs(shield.shield-Math.min(60,f.a.troops*.1))<1e-8);
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),85);assert.equal(engine.skillValue(f.s,f.a,'loss','damageTaken',100,{damageKind:'active'}),85);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  const ward=saved.armies[0].statuses.find(e=>e.type===undefined&&e.equipmentGrant?.equipmentId==='treasure_八宝夜明铠');
  assert.equal(ward.expiresAt,ward.equipmentGrant.at+8);
  const legacy=copy(saved),legacyWard=legacy.armies[0].statuses.find(e=>e.id===ward.id);
  legacyWard.expiresAt=legacyWard.equipmentGrant.at+10;
  const loaded=engine.validate(legacy);assert.deepEqual(engine.validate(copy(loaded)),loaded);
  const forged=copy(loaded);forged.armies[0].statuses.find(e=>e.id===ward.id).expiresAt=ward.equipmentGrant.at+9;
  assert.throws(()=>engine.validate(forged),/部队状态无效/);
  f.s.time=ward.expiresAt-.25;assert.equal(engine.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),85);
  f.s.time=ward.expiresAt;assert.equal(engine.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),100);
  loaded.time=f.s.time;assert.equal(engine.skillValue(loaded,loaded.armies[0],'damage','damageTaken',100,{damageKind:'normal'}),85);
  engine.advanceCombatSkills(f.s,f.a,0,.25,null);assert.equal(row().wardStacks,0);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','吞天麒麟甲'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_吞天麒麟甲');
  engine.settleHits(f.s,[{a:f.a,b:f.b,amount:100,normal:true,field:true}],null,true);assert(Math.abs(row().devour-20)<1e-8);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  engine.advanceCombatSkills(f.s,f.a,9,9,'field',f.b);assert.equal(row().devourClock,9);
  engine.advanceCombatSkills(f.s,f.a,1,1,'field',f.b);assert.equal(row().devourClock,0);assert.equal(row().devour,10);
  const shield=f.a.statuses.find(e=>e.type==='shield'&&e.equipmentGrant?.equipmentId==='treasure_吞天麒麟甲');assert(shield);assert.equal(shield.shield,10);engine.validate(copy(f.s));
  f.s.time=10;engine.advanceCombatSkills(f.s,f.a,10,10,'field',f.b);assert.equal(f.a.statuses.find(e=>e.type==='shield').shield,10);engine.validate(copy(f.s));
  engine.settleHits(f.s,[{a:f.a,b:f.b,amount:10000,normal:true,field:true}],null,true);assert(row().devour<=100);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','吞天麒麟甲'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_吞天麒麟甲');
  assert(engine.applyNamedStatus(f.s,f.b,'burn',5,f.a));f.s.time=1;engine.advanceStatuses(f.s,1);assert(row().devour>0);
  const before=row().devour;engine.advanceCombatSkills(f.s,f.a,0,1,null);assert.equal(row().devour,before);assert.equal(row().devourClock,0);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','凤凰羽衣'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_凤凰羽衣');
  f.s.time=4;assert(f.a.sortieTroops>200);assert(engine.applyNamedStatus(f.s,f.a,'panic',10,f.b));f.a.wounded=20;
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6,normal:true,field:true}],null,true);
  assert.equal(f.a.troops,150);assert.equal(f.a.wounded,0);assert.equal(f.a.statuses.length,1);assert(!engine.hasStatus(f.s,f.a,'panic'));assert(row().sortieUsed);
  const [buff]=f.a.statuses;assert.equal(buff.expiresAt,14);
  assert(engine.statusEntries(f.s,f.a).some(e=>e.name==='涅槃'&&e.remaining===10));
  const normal={damageKind:'normal'};
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageDealt',100,normal),200);
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageReductionBonus',0,normal),0);
  assert.equal(engine.skillValue(f.s,f.a,'skillDamage','damageDealt',100,{damageKind:'active'}),200);
  assert.equal(engine.skillValue(f.s,f.a,'loss','damageTaken',100),100);
  const incoming=roll=>engine.losses(f.s,f.b,f.a,0,0,()=>roll).b;
  assert.equal(incoming(.499),0);assert(incoming(.50)>0);
  f.a.whiteHorse=75;
  assert.equal(incoming(.539),0);assert(incoming(.541)>0);
  f.a.whiteHorse=0;
  assert(engine.dealTroopLoss(f.s,f.a,10,f.b));assert.equal(f.a.troops,140);
  const saved=engine.validate(copy(f.s));assert.deepEqual(engine.validate(copy(saved)),saved);
  for(const missChance of [0,.20]){
    const previous=copy(saved),[defender,attacker]=previous.armies;
    defender.statuses[0].modifiers=[
      {hook:'damage',stat:'damageDealt',operation:'percent',value:.30},
      {hook:'skillDamage',stat:'damageDealt',operation:'percent',value:.30},
      {hook:'damage',stat:'damageReductionBonus',operation:'add',value:.30},
      {hook:'loss',stat:'damageTaken',operation:'percent',value:-.30}
    ];
    if(missChance)defender.statuses[0].modifiers.push({hook:'damage',stat:'missChance',operation:'add',value:missChance});
    const loaded=engine.validate(copy(previous));assert.deepEqual(loaded,previous);
    assert.equal(engine.skillValue(loaded,loaded.armies[0],'loss','damageTaken',100),70);
    assert.equal(engine.losses(previous,attacker,defender,0,0,()=>.199).b===0,missChance>0);
  }
  const prior=copy(saved);
  for(const modifier of prior.armies[0].statuses[0].modifiers)if(modifier.stat==='damageDealt')modifier.value=.40;
  const loadedPrior=engine.validate(copy(prior));assert.deepEqual(loadedPrior,prior);
  assert.equal(engine.skillValue(loadedPrior,loadedPrior.armies[0],'damage','damageDealt',100,normal),140);
  const legacy=copy(saved);legacy.armies[0].statuses=[];
  assert.deepEqual(engine.validate(legacy).armies[0].statuses,[]);
  const forged=copy(saved);forged.armies[0].statuses[0].modifiers[0].value=.31;
  assert.throws(()=>engine.validate(forged),/部队状态无效/);
  f.s.time=buff.expiresAt;
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageDealt',100,normal),100);
  assert.equal(engine.skillValue(f.s,f.a,'damage','damageReductionBonus',0,normal),0);
  assert(incoming(.499)>0);
  assert(!engine.statusEntries(f.s,f.a).some(e=>e.name==='涅槃'));
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6,normal:true,field:true}],null,true);assert.equal(f.a.troops,0);
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','凤凰羽衣');f.a.sortieTroops=200;
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6,normal:true,field:true}],null,true);assert.equal(f.a.troops,0);
}
{
  const engine=loadBattleTestEngine(),s=require('./testing-fixtures.cjs').fundedGame(engine),liu=s.heroes.find(h=>h.id==='liu'),guan=s.heroes.find(h=>h.id==='guan');guan.owner='shu';guan.city='jiangling';
  for(const [h,name] of [[liu,'凤凰羽衣'],[guan,'七星灯']]){const id='treasure_'+name;s.equipmentInventory.shu.push(id);Q.equip(h,'treasure',id,C,s);}
  assert(engine.send(s,'jiangling','xiangyang',.4,'liu',['guan']));assert(engine.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  const hit=()=>engine.settleHits(s,[{a:b,b:a,amount:1e6,normal:true,field:true}],null,true);hit();assert.equal(a.troops,150);assert(!a.skillEvents.rules.find(r=>r.equipmentId==='treasure_七星灯').sortieUsed);
  hit();assert.equal(a.troops,1);assert(a.skillEvents.rules.find(r=>r.equipmentId==='treasure_七星灯').lampUntil>s.time);engine.validate(copy(s));
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','朱雀宝玉'),city=engine.city(f.s,'xiangyang');city.troops+=1000;city.grain+=10000;
  assert(engine.send(f.s,'xiangyang','jiangling',.3));assert(engine.send(f.s,'xiangyang','jiangling',.3));const [other,small]=f.s.armies.slice(2);other.troops=90;small.troops=50;for(const u of [other,small])Object.assign(u,{progress:.5,fighting:true,fieldTarget:f.a.id});
  f.s.time=.25;engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);
  assert.equal(f.b.statuses.find(e=>e.type==='burn').expiresAt,3.25);
  assert(!engine.hasStatus(f.s,other,'burn'));assert(!engine.hasStatus(f.s,small,'burn'));
  f.s.time=6;engine.advanceCombatSkills(f.s,f.a,5.75,5.75,'field',f.b);assert(engine.hasStatus(f.s,f.b,'burn'));assert(engine.hasStatus(f.s,other,'burn'));assert(!engine.hasStatus(f.s,small,'burn'));
  const burn=other.statuses.find(e=>e.type==='burn');assert.equal(burn.expiresAt,9);assert.equal(burn.source,'equipment');const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  const splashRow=unit=>unit.skillEvents.rules.find(r=>r.equipmentId==='treasure_朱雀宝玉'&&r.ruleId==='splash');
  assert.equal(splashRow(f.a).splashReadyAt,12);
  const legacy=copy(saved);splashRow(legacy.armies[0]).splashReadyAt=16;
  assert.deepEqual(engine.validate(copy(legacy)),legacy);
  const forged=copy(legacy);splashRow(forged.armies[0]).splashReadyAt=17;
  assert.throws(()=>engine.validate(forged),/燎原冷却无效/);
  f.s.time=12;engine.advanceCombatSkills(f.s,f.a,6,6,'field',f.b);assert(!engine.hasStatus(f.s,small,'burn'));
  assert.equal(other.statuses.find(e=>e.type==='burn').expiresAt,15);
  assert.equal(splashRow(f.a).splashReadyAt,18);
  f.s.time=18;engine.advanceCombatSkills(f.s,f.a,6,6,'field',f.b);assert(engine.hasStatus(f.s,other,'burn'));
  f.s.time=23;engine.advanceCombatSkills(f.s,f.a,0,5,null);
  f.s.time=23.25;engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);
  assert.equal(f.b.statuses.find(e=>e.type==='burn').expiresAt,26.25);
  assert(!engine.hasStatus(f.s,other,'burn'));
}
{
  const engine=loadBattleTestEngine(),f=setup('mount','白义');
  const legacy=copy(f.s),memory=legacy.armies[0].skillEvents;memory.rules=memory.rules.filter(r=>r.equipmentId!=='mount_白义');if(!memory.rules.length)delete legacy.armies[0].skillEvents;
  const migrated=engine.validate(legacy);assert(migrated.armies[0].skillEvents.rules.find(r=>r.equipmentId==='mount_白义').sortieUsed);assert.equal(JSON.stringify(engine.validate(copy(migrated))),JSON.stringify(migrated));
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1}],null,true);assert(!f.a.withdrawal);assert(!f.a.skillEvents.rules.find(r=>r.equipmentId==='mount_白义').sortieUsed);
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6}],null,true);
  assert.equal(f.a.troops,1);assert(f.a.withdrawal);assert.equal(f.a.withdrawal.route.at(-1),'jiangling');assert(!f.a.fighting);
  assert(f.a.skillEvents.rules.find(r=>r.equipmentId==='mount_白义').sortieUsed);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  for(let i=0;i<200&&f.s.armies.includes(f.a);i++){f.s.aiClock=0;engine.tick(f.s,.25);}
  assert(!f.s.armies.includes(f.a));assert.equal(f.s.heroes.find(h=>h.id==='liu').city,'jiangling');
}
{
  const engine=loadBattleTestEngine(),f=setup('mount','白义');for(const c of f.s.cities)if(c.owner==='shu')c.owner='wei';
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6}],null,true);assert.equal(f.a.troops,0);assert(!f.a.withdrawal);
}
{
  const engine=loadBattleTestEngine(),s=require('./testing-fixtures.cjs').fundedGame(engine),liu=s.heroes.find(h=>h.id==='liu'),guan=s.heroes.find(h=>h.id==='guan');guan.owner='shu';guan.city='jiangling';
  for(const [h,name] of [[liu,'白义'],[guan,'照夜玉狮子']]){const id='mount_'+name;s.equipmentInventory.shu.push(id);Q.equip(h,'mount',id,C,s);}
  assert(engine.send(s,'jiangling','xiangyang',.4,'liu',['guan']));assert(engine.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  engine.settleHits(s,[{a:b,b:a,amount:1e6}],null,true);assert.equal(a.troops,1);assert(a.withdrawal);assert.equal(a.equipmentDefeatRetreat[0].heroId,'guan');
  const boosted=engine.armyTravelTime(s,a),plain=copy(s),unit=plain.armies[0];delete unit.equipmentDefeatRetreat;const normal=engine.armyTravelTime(plain,unit),base=engine.skillValue(s,a,'movement','movementSpeed',1);
  assert(Math.abs(normal/boosted-(base+.25)/base)<1e-8);
  const saved=engine.validate(copy(s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));const forged=copy(saved);forged.armies[0].equipmentDefeatRetreat[0].heroId='liu';assert.throws(()=>engine.validate(forged));
}
{
  const engine=loadBattleTestEngine(),f=setup('mount','白义');f.a.progress=1;f.a.fighting=true;delete f.a.fieldTarget;
  engine.settleHits(f.s,[{a:engine.city(f.s,'xiangyang'),b:f.a,amount:1e6}],null,false);assert.equal(f.a.troops,0);assert(!f.a.withdrawal);
}
{
  const engine=loadBattleTestEngine(),f=setup('mount','照夜玉狮子'),h=f.s.heroes.find(x=>x.id==='liu');
  const frame=engine.injuryFrame(f.s);engine.injuryContact(f.s,frame,f.a,10);engine.injuryDamage(f.s,frame,f.a,f.b,1);
  const entry=frame.entries.get(f.a),chance=engine.injuryChance(f.a.injuryThreat-entry.might)+(f.a.injuryBonus??0)+(entry.injuryRisk??0);
  assert(chance>0);const ordinary=copy(f.s),ordinaryArmy=ordinary.armies[0],ordinaryFrame={entries:new Map([[ordinaryArmy,{...entry}]]),active:new Map(),wounded:new Set()};
  engine.settleInjuries(ordinary,ordinaryFrame,0,()=>chance*.9);assert.equal(ordinary.heroes.find(x=>x.id==='liu').injuryRemaining,120);
  engine.settleHits(f.s,[{a:f.b,b:f.a,amount:1e6}],frame,true);assert.equal(f.a.troops,0);assert(f.a.equipmentDefeatRetreat?.length);
  const saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  engine.settleInjuries(f.s,frame,0,()=>chance*.9);assert.equal(h.injuryRemaining,0);
  engine.tick(f.s,.25);assert(h.retreat);const accelerated=h.retreat.readyAt-f.s.time;
  const plain=setup('mount','白义'),p=plain.s.heroes.find(x=>x.id==='liu');for(const c of plain.s.cities)if(c.owner==='shu'&&c.id!=='jiangling')c.owner='wei';
  plain.a.troops=0;engine.tick(plain.s,.25);assert(p.retreat);assert(Math.abs(accelerated-(p.retreat.readyAt-plain.s.time)/1.25)<1e-8);
}
for(const smaller of [true,false]){
  const f=setup('mount','盗骊');f.a.troops=smaller?f.b.troops-1:f.b.troops;E.tick(f.s,.25);
  assert.equal(E.skillValue(f.s,f.a,'damage','criticalChance',0,{damageKind:'normal'}),smaller?.15:0);
  const row=f.a.skillEvents.rules.find(r=>r.equipmentId==='mount_盗骊'&&r.ruleId==='firstField');assert(row?.sortieUsed);
  const saved=E.validate(copy(f.s));assert.equal(JSON.stringify(E.validate(copy(saved))),JSON.stringify(saved));
  if(smaller){const status=f.a.statuses.find(e=>e.equipmentGrant?.equipmentId==='mount_盗骊');assert(status);assert.equal(status.expiresAt-status.equipmentGrant.at,8);}
  else{f.a.troops=f.b.troops*.5;E.tick(f.s,.25);assert.equal(E.skillValue(f.s,f.a,'damage','criticalChance',0,{damageKind:'normal'}),0);}
}
{
  const engine=loadBattleTestEngine(),f=setup('mount','盗骊'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='mount_盗骊');
  f.a.progress=1;f.a.fighting=false;delete f.a.fieldTarget;engine.advanceCombatSkills(f.s,f.a,.25,.25,'siege',engine.city(f.s,'xiangyang'));assert(!row().sortieUsed);
}
for(const [name,terrain,needed,stat,expected] of [['赤骥','plain',15,'damageDealt',1.15],['逾轮','mountain',10,'damageReductionBonus',.2]]){
  const engine=loadBattleTestEngine(),f=setup('mount',name),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='mount_'+name);
  engine.advanceEquipmentMarch(f.s,f.a,needed-1,terrain);assert.equal(row().marchReady,false);
  let saved=engine.validate(copy(f.s));assert.equal(saved.armies[0].skillEvents.rules.find(r=>r.equipmentId==='mount_'+name).marchClock,needed-1);
  engine.advanceEquipmentMarch(f.s,f.a,0,terrain);assert.equal(row().marchClock,0);
  engine.advanceEquipmentMarch(f.s,f.a,needed,terrain);assert.equal(row().marchReady,true);
  if(name==='逾轮'){engine.advanceEquipmentMarch(f.s,f.a,1,'plain');assert.equal(row().marchReady,false);engine.advanceEquipmentMarch(f.s,f.a,needed,terrain);}
  saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  engine.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);assert(row().sortieUsed);assert(!row().marchReady);
  const status=f.a.statuses.find(e=>e.equipmentGrant?.equipmentId==='mount_'+name);assert(status);assert.equal(status.expiresAt-status.equipmentGrant.at,6);
  assert.equal(engine.skillValue(f.s,f.a,'damage',stat,name==='赤骥'?1:0,{damageKind:'normal'}),expected);
  engine.validate(copy(f.s));
}
{
  const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='liu');s.equipmentInventory.shu.push('mount_赤骥');Q.equip(h,'mount','mount_赤骥',C,s);
  assert(E.send(s,'jiangling','xiangyang',.4,'liu'));const a=s.armies[0],row=()=>a.skillEvents.rules.find(r=>r.equipmentId==='mount_赤骥');
  E.tick(s,14);assert(!row().marchReady);E.tick(s,1.25);assert(row().marchReady);const saved=E.validate(copy(s));assert(saved.armies[0].skillEvents.rules.find(r=>r.equipmentId==='mount_赤骥').marchReady);
  const invalid=copy(saved);invalid.armies[0].skillEvents.rules.find(r=>r.equipmentId==='mount_赤骥').marchClock=16;assert.throws(()=>E.validate(invalid));
  const legacy=copy(saved),memory=legacy.armies[0].skillEvents;memory.rules=memory.rules.filter(r=>r.equipmentId!=='mount_赤骥');if(!memory.rules.length)delete legacy.armies[0].skillEvents;
  const migrated=E.validate(legacy),oldRow=migrated.armies[0].skillEvents.rules.find(r=>r.equipmentId==='mount_赤骥');assert(oldRow.sortieUsed);assert(!oldRow.marchReady);assert.equal(JSON.stringify(E.validate(copy(migrated))),JSON.stringify(migrated));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');
  const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={dispatchAttackEvents,'),file);const engine=mod.exports,f=setup('weapon','含光剑');
  const hit=()=>engine.dispatchAttackEvents(f.s,[{a:f.a,b:f.b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);
  hit();assert(!(f.b.statuses??[]).some(e=>e.type==='bladeOpening'));
  assert(engine.applyNamedStatus(f.s,f.b,'panic',20));assert(engine.applyNamedStatus(f.s,f.b,'weakness',12));
  for(let i=1;i<=3;i++){hit();assert.equal(f.b.statuses.find(e=>e.type==='bladeOpening').stacks,i);}
  let loaded=engine.validate(copy(f.s));assert.equal(loaded.armies[1].statuses.find(e=>e.type==='bladeOpening').stacks,3);
  hit();assert.equal(f.b.statuses.find(e=>e.type==='panic').expiresAt,40);assert.equal(f.b.statuses.find(e=>e.type==='weakness').expiresAt,24);
  let opening=f.b.statuses.find(e=>e.type==='bladeOpening');assert.equal(opening.stacks,0);assert.equal(opening.readyAt,10);
  hit();assert.equal(opening.stacks,0);loaded=engine.validate(copy(f.s));assert.equal(loaded.armies[1].statuses.find(e=>e.type==='panic').expiresAt,40);
  const forged=copy(loaded);forged.armies[1].statuses.find(e=>e.type==='panic').expiresAt++;assert.throws(()=>engine.validate(forged));
  const other=f.s.heroes.find(h=>h.id==='guan');other.owner='shu';other.city='jiangling';f.s.equipmentInventory.shu.push('weapon_含光剑');Q.equip(other,'weapon','weapon_含光剑',C,f.s);engine.city(f.s,'jiangling').troops+=1000;engine.city(f.s,'jiangling').grain+=5000;assert(engine.send(f.s,'jiangling','xiangyang',.2,'guan'));const second=f.s.armies.at(-1);Object.assign(second,{progress:.5,fighting:true,fieldTarget:f.b.id});engine.dispatchAttackEvents(f.s,[{a:second,b:f.b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);assert.equal(opening.stacks,0);
  f.s.time=10;hit();assert.equal(opening.stacks,1);
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');
  const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={dispatchAttackEvents,advanceCombatSkills,'),file);const engine=mod.exports,f=setup('weapon','含光剑');
  const h=f.s.heroes.find(x=>x.id==='guan');h.owner='shu';h.city='jiangling';f.s.equipmentInventory.shu.push('weapon_飞刀');Q.equip(h,'weapon','weapon_飞刀',C,f.s);engine.city(f.s,'jiangling').troops+=1000;engine.city(f.s,'jiangling').grain+=5000;assert(engine.send(f.s,'jiangling','xiangyang',.2,'guan'));
  const ally=f.s.armies.at(-1);Object.assign(ally,{progress:.5,fighting:true,fieldTarget:f.b.id});engine.advanceCombatSkills(f.s,ally,.25,.25,'field',f.b);
  const status=f.b.statuses.find(e=>e.type==='weakness'&&e.source==='equipment');assert(status);const before=status.expiresAt;
  for(let i=0;i<4;i++)engine.dispatchAttackEvents(f.s,[{a:f.a,b:f.b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);
  assert.equal(status.expiresAt,before*2-f.s.time);const loaded=engine.validate(copy(f.s));assert.equal(loaded.armies.find(x=>x.id===f.b.id).statuses.find(e=>e.type==='weakness').expiresAt,status.expiresAt);
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');
  const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={combatHit,dispatchAttackEvents,'),file);const engine=mod.exports,f=setup('weapon','承影剑');
  const hit=()=>engine.dispatchAttackEvents(f.s,[{a:f.a,b:f.b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);
  f.s.rngState=1;hit();assert(!(f.b.statuses??[]).some(x=>x.type==='bladeShadow'));
  f.s.rngState=1972;hit();let shadow=f.b.statuses.find(x=>x.type==='bladeShadow');assert(shadow);assert.equal(shadow.stacks,1);assert.equal(shadow.expiresAt-shadow.shadowGrant.at,8);
  const loaded=engine.validate(copy(f.s));assert.equal(loaded.armies.find(x=>x.id===f.b.id).statuses.find(x=>x.type==='bladeShadow').stacks,1);
  const expired=copy(loaded);expired.time+=8;assert(!engine.hasStatus(expired,expired.armies.find(x=>x.id===f.b.id),'bladeShadow'));
  const plain=copy(loaded),a=loaded.armies.find(x=>x.id===f.a.id),b=loaded.armies.find(x=>x.id===f.b.id),a0=plain.armies.find(x=>x.id===f.a.id),b0=plain.armies.find(x=>x.id===f.b.id);b0.statuses=b0.statuses.filter(x=>x.type!=='bladeShadow');for(const u of [a,a0])u.effectBattle={joinedAt:0,ambushUsed:false,chargeUsed:true,intercepted:[]};
  loaded.rngState=plain.rngState=10;const boosted=engine.combatHit(loaded,a,b,0,true),base=engine.combatHit(plain,a0,b0,0,true);assert(Math.abs(boosted.amount-base.amount*1.15)<1e-8);
  f.s.rngState=1972;hit();shadow=f.b.statuses.find(x=>x.type==='bladeShadow');assert.equal(shadow.stacks,2);engine.validate(copy(f.s));
  const before=f.b.troops;f.s.rngState=1972;hit();assert(!f.b.statuses.some(x=>x.type==='bladeShadow'));assert(f.b.troops<before);engine.validate(copy(f.s));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');
  const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={dispatchAttackEvents,receiveArmy,'),file);const engine=mod.exports;
  const s=require('./testing-fixtures.cjs').fundedGame(engine),liu=s.heroes.find(h=>h.id==='liu'),guan=s.heroes.find(h=>h.id==='guan');guan.city='jiangling';guan.owner='shu';
  for(const [h,name] of [[liu,'干将'],[guan,'莫邪']]){const id='weapon_'+name;s.equipmentInventory.shu.push(id);Q.equip(h,'weapon',id,C,s);}
  assert(engine.send(s,'jiangling','xiangyang',.2,'liu'));assert(engine.send(s,'jiangling','xiangyang',.2,'guan'));assert(engine.send(s,'xiangyang','jiangling',.3,'xia'));
  const [a,b,target]=s.armies;for(const u of [a,b,target])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===target?a.id:target.id});
  const hit=(x,t=target)=>engine.dispatchAttackEvents(s,[{a:x,b:t,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);
  hit(a);assert(target.statuses.some(e=>e.type==='bladeYang'&&e.source==='equipment'&&e.until==='unitEnd'));
  let loaded=engine.validate(copy(s));assert(loaded.armies.find(x=>x.id===target.id).statuses.some(e=>e.type==='bladeYang'));
  const returning=loaded.armies.find(x=>x.id===target.id),home=engine.city(loaded,'xiangyang');engine.receiveArmy(loaded,returning,home);assert(!returning.statuses.some(e=>e.type==='bladeYang'));
  const before=target.troops;hit(b);assert.equal(target.troops,before-25);assert(!target.statuses.some(e=>['bladeYang','bladeYin'].includes(e.type)));
  hit(a);assert(!target.statuses.some(e=>e.type==='bladeYang'));s.time+=8;hit(a);assert(target.statuses.some(e=>e.type==='bladeYang'));engine.validate(copy(s));
}
{
  const engine=loadBattleTestEngine(),f=setup('weapon','麒麟弓');
  f.s.heroes.find(h=>h.id==='liu').intelligence=200;f.s.heroes.find(h=>h.id==='xia').intelligence=0;
  f.a.effectBattle={joinedAt:0,ambushUsed:false,chargeUsed:true,intercepted:[]};
  const stacks=a=>a.skillEvents.rules.find(x=>x.equipmentId==='weapon_麒麟弓');
  for(const [at,seconds,count] of [[2.75,2.75,0],[3,.25,1],[8.75,5.75,2],[9,.25,3]]){
    f.s.time=at;
    engine.advanceCombatSkills(f.s,f.a,seconds,seconds,'field',f.b);
    assert.equal(stacks(f.a).chargeStacks,count);
  }
  const loaded=engine.validate(copy(f.s)),normal=copy(loaded),unit=loaded.armies.find(x=>x.id===f.a.id),target=loaded.armies.find(x=>x.id===f.b.id),plain=normal.armies.find(x=>x.id===f.a.id),plainTarget=normal.armies.find(x=>x.id===f.b.id);
  stacks(plain).chargeStacks=0;
  const noCrit=copy(loaded);
  for(const h of noCrit.heroes)h.intelligence=80;
  assert.equal(engine.combatHit(noCrit,noCrit.armies[0],noCrit.armies[1],0,true).criticalHits,0);
  assert.equal(stacks(noCrit.armies[0]).chargeStacks,3);
  let found=false;for(let seed=1;seed<5000;seed++){loaded.rngState=normal.rngState=seed;const h=engine.combatHit(loaded,unit,target,0,true),base=engine.combatHit(normal,plain,plainTarget,0,true);assert.equal(h.criticalHits,base.criticalHits);if(h.criticalHits){assert(Math.abs(h.amount-base.amount*2.8)<1e-8);found=true;break;}}
  assert(found);assert.equal(stacks(unit).chargeStacks,0);engine.validate(copy(loaded));
  const legacy=copy(f.s);legacy.time=7.75;Object.assign(stacks(legacy.armies[0]),{chargeStacks:1,clock:4.75});
  const migrated=engine.validate(legacy);
  assert.equal(JSON.stringify(engine.validate(copy(migrated))),JSON.stringify(migrated));
  const forged=copy(migrated);stacks(forged.armies[0]).clock=5;assert.throws(()=>engine.validate(forged));
  migrated.time=8;
  engine.advanceCombatSkills(migrated,migrated.armies[0],.25,.25,'field',migrated.armies[1]);
  assert.equal(stacks(migrated.armies[0]).chargeStacks,2);assert.equal(stacks(migrated.armies[0]).clock,2);
  engine.advanceCombatSkills(f.s,f.a,0,.25,null,null);
  assert.equal(stacks(f.a).chargeStacks,0);assert.equal(stacks(f.a).clock,0);
}
{
  const f=setup('weapon','芭蕉扇');assert(E.applyNamedStatus(f.s,f.b,'burn',10));
  const burn=f.b.statuses.find(e=>e.type==='burn');const original=burn.expiresAt;
  for(let i=0;i<20&&burn.expiresAt===original;i++)E.tick(f.s,.25);
  assert.equal(burn.expiresAt,original+5);
  const loaded=E.validate(copy(f.s));E.tick(f.s,2);E.tick(loaded,2);
  assert.equal(burn.expiresAt,original+5);
  assert.equal(loaded.armies.find(x=>x.id===f.b.id).statuses.find(x=>x.type==='burn').expiresAt,original+5);
  const forged=copy(loaded);forged.armies.find(x=>x.id===f.b.id).statuses.find(x=>x.type==='burn').expiresAt++;assert.throws(()=>E.validate(forged));
}
{
  const f=setup('weapon','宵练剑');assert(f.a.statuses.some(e=>e.type==='stealth'&&e.source==='equipment'&&e.until==='sortieEnd'));E.tick(f.s,.25);
  assert(!E.hasStatus(f.s,f.a,'inspired'));const row=f.a.skillEvents.rules.find(e=>e.equipmentId==='weapon_宵练剑'&&e.ruleId==='nightRaid');assert(row?.sortieUsed&&row.windowUntil>f.s.time);
  const once=E.validate(copy(f.s)),twice=E.validate(copy(once));assert.equal(JSON.stringify(once),JSON.stringify(twice));
}
{
  const f=setup('weapon','宵练剑'),id='weapon_宵练剑',skillId='equipment:'+id,g={equipmentId:id,skillId,ruleId:'firstBattle',at:f.s.time};
  f.a.statuses=[];f.a.skillEvents.rules=f.a.skillEvents.rules.filter(r=>r.equipmentId!==id);f.a.skillEvents.rules.push({heroId:'liu',skillId,ruleId:'firstBattle',source:'equipment',equipmentId:id,clock:0,windowUntil:0,consumed:false,sortieUsed:true});
  f.a.statuses.push({id:JSON.stringify(['equipment','liu',id,skillId,'firstBattle','inspired']),source:'equipment',equipmentGrant:g,type:'inspired',negative:false,expiresAt:f.s.time+8,modifiers:[],nextPulse:f.s.time+4,burnRate:0,lastUpdate:f.s.time,pulseProgress:0,sourceUnitId:f.a.id,sourceHeroId:'liu'});
  f.a.skillEvents.rules.push({heroId:'liu',skillId,ruleId:'firstGuard',source:'equipment',equipmentId:id,clock:0,windowUntil:0,consumed:false,sortieUsed:true});f.a.statuses.push({id:JSON.stringify(['equipment','liu',id,skillId,'firstGuard','modifier']),source:'equipment',equipmentGrant:{...g,ruleId:'firstGuard'},negative:false,sourceUnitId:f.a.id,sourceHeroId:'liu',expiresAt:f.s.time+8,modifiers:['damage','loss'].map(hook=>({hook,stat:'damageReductionBonus',operation:'add',value:.1}))});
  const bad=copy(f.s);bad.armies[0].statuses[0].equipmentGrant.at=-1;assert.throws(()=>E.validate(bad));
  const loaded=E.validate(copy(f.s)),a=loaded.armies.find(x=>x.id===f.a.id);assert(!a.statuses.some(e=>e.type==='inspired'));assert(a.skillEvents.rules.find(r=>r.equipmentId===id&&r.ruleId==='nightRaid').sortieUsed);assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
}
{
  const f=setup('weapon','金火罐炮'),id='weapon_金火罐炮',skillId='equipment:'+id,g={equipmentId:id,skillId,ruleId:'firstBattle',at:f.s.time};f.a.skillEvents.rules=f.a.skillEvents.rules.filter(r=>r.equipmentId!==id);for(const ruleId of ['firstBattle','firstWallStrike'])f.a.skillEvents.rules.push({heroId:'liu',skillId,ruleId,source:'equipment',equipmentId:id,clock:0,windowUntil:0,consumed:false,sortieUsed:true});f.a.statuses=[...(f.a.statuses??[]),{id:JSON.stringify(['equipment','liu',id,skillId,'firstBattle','fervor']),source:'equipment',equipmentGrant:g,type:'fervor',negative:false,expiresAt:f.s.time+8,modifiers:[],nextPulse:f.s.time+1,burnRate:0,lastUpdate:f.s.time,pulseProgress:0,sourceUnitId:f.a.id,sourceHeroId:'liu',stacks:0,idle:0,targetId:null}];const loaded=E.validate(copy(f.s));assert(!loaded.armies[0].statuses.some(e=>e.type==='fervor'&&e.source==='equipment'));assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
}
{
  const f=setup('weapon','五火神焰扇'),id='weapon_五火神焰扇',skillId='equipment:'+id;f.a.skillEvents.rules=f.a.skillEvents.rules.filter(r=>r.equipmentId!==id);f.a.skillEvents.rules.push({heroId:'liu',skillId,ruleId:'burn',source:'equipment',equipmentId:id,clock:4,windowUntil:0,consumed:false});
  const loaded=E.validate(copy(f.s)),a=loaded.armies.find(x=>x.id===f.a.id);assert(!a.skillEvents.rules.some(r=>r.equipmentId===id&&r.ruleId==='burn'));assert(a.skillEvents.rules.some(r=>r.equipmentId===id&&r.ruleId==='spread'));assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={settleHits,'),file);const engine=mod.exports,f=setup('weapon','宵练剑');
  engine.tick(f.s,.25);const before=f.b.troops;engine.settleHits(f.s,[{a:f.a,b:f.b,amount:10,attempted:true,normal:true,field:true}],null,true);assert.equal(f.b.troops,before-30);const panic=f.b.statuses.find(e=>e.type==='panic'&&e.source==='equipment');assert(panic);assert.equal(panic.expiresAt-panic.equipmentGrant.at,10);engine.validate(copy(f.s));
  const after=f.b.troops;engine.settleHits(f.s,[{a:f.a,b:f.b,amount:10,attempted:true,normal:true,field:true}],null,true);assert.equal(f.b.troops,after-10);
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={settleHits,'),file);const engine=mod.exports,f=setup('weapon','宵练剑');engine.tick(f.s,.25);
  engine.settleHits(f.s,[{a:f.a,b:f.b,amount:0,attempted:true,normal:true,field:true}],null,true);const before=f.b.troops;engine.settleHits(f.s,[{a:f.a,b:f.b,amount:10,attempted:true,normal:true,field:true}],null,true);assert.equal(f.b.troops,before-10);assert(!engine.hasStatus(f.s,f.b,'panic'));engine.validate(copy(f.s));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={settleHits,'),file);const engine=mod.exports,f=setup('weapon','宵练剑');engine.tick(f.s,.25);f.s.time+=8;
  const before=f.b.troops;engine.settleHits(f.s,[{a:f.a,b:f.b,amount:10,attempted:true,normal:true,field:true}],null,true);assert.equal(f.b.troops,before-10);assert(!engine.hasStatus(f.s,f.b,'panic'));engine.validate(copy(f.s));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={settleHits,'),file);const engine=mod.exports,s=require('./testing-fixtures.cjs').fundedGame(engine),liu=s.heroes.find(h=>h.id==='liu'),guan=s.heroes.find(h=>h.id==='guan');guan.city='jiangling';guan.owner='shu';
  for(const h of [liu,guan]){s.equipmentInventory.shu.push('weapon_宵练剑');Q.equip(h,'weapon','weapon_宵练剑',C,s);}assert(engine.send(s,'jiangling','xiangyang',.4,'liu',['guan']));assert(engine.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});engine.tick(s,.25);
  const before=b.troops;engine.settleHits(s,[{a,b,amount:10,attempted:true,normal:true,field:true}],null,true);assert.equal(b.troops,before-50);assert.equal(b.statuses.filter(e=>e.type==='panic'&&e.source==='equipment').length,2);engine.validate(copy(s));
}
{
  const f=setup('weapon','圣者宝剑');f.a.fighting=false;delete f.a.fieldTarget;f.a.progress=.1;f.a.troops=f.a.sortieTroops*.49;E.tick(f.s,.25);
  assert.equal(E.skillValue(f.s,f.a,'damage','damageReductionBonus',0,{damageKind:'normal'}),.2);const loaded=E.validate(copy(f.s));assert.equal(E.skillValue(loaded,loaded.armies.find(x=>x.id===f.a.id),'damage','damageReductionBonus',0,{damageKind:'normal'}),.2);
  f.s.time+=11;assert.equal(E.skillValue(f.s,f.a,'damage','damageReductionBonus',0,{damageKind:'normal'}),0);E.tick(f.s,.25);assert.equal(E.skillValue(f.s,f.a,'damage','damageReductionBonus',0,{damageKind:'normal'}),0);
}
{
  const engine=loadBattleTestEngine(),f=setup('weapon','圣者宝剑');
  const launchAlly=(s,enemy,cityId='jiangling',troops=30,wounded=10)=>{
    const home=engine.city(s,cityId);home.troops=1000;home.grain=5000;
    assert(engine.send(s,cityId,'xiangyang',.2,null));
    const ally=s.armies.at(-1);
    Object.assign(ally,{from:'jiangling',to:'xiangyang',progress:.5,fighting:true,fieldTarget:enemy.id,troops,wounded});
    return ally;
  };
  const fall=(s,enemy,ally)=>engine.settleHits(s,[{a:enemy,b:ally,amount:500,normal:true,field:true}],null,true);
  const rescueRow=a=>a.skillEvents.rules.find(r=>r.ruleId==='rescueRecovery');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);

  f.a.wounded=50;f.a.woundedArchers=50;f.a.morale=70;
  const before=f.a.troops,ally=launchAlly(f.s,f.b,'jiangling',300,10);
  ally.cavalry=300;ally.woundedCavalry=10;
  const received=10+300*engine.CONFIG.woundedRatio,restored=received*.3;
  fall(f.s,f.b,ally);
  near(f.a.troops,before+restored);
  near(f.a.wounded,50+received-restored);
  near(f.a.cavalry,restored);near(f.a.woundedCavalry,received-restored);
  assert.equal(f.a.woundedArchers,50,'only the newly transferred wounded are converted');
  assert.equal(f.a.morale,75);assert(rescueRow(f.a).sortieUsed);

  const saved=engine.validate(copy(f.s));
  assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));
  const receiver=saved.armies.find(a=>a.id===f.a.id),enemy=saved.armies.find(a=>a.id===f.b.id);
  const previous=receiver.wounded;
  fall(saved,enemy,launchAlly(saved,enemy));
  near(receiver.troops,before+restored);
  near(receiver.wounded,previous+10+30*engine.CONFIG.woundedRatio);
  assert.equal(receiver.morale,80,'subsequent transfers still restore morale');
  const forged=copy(saved);rescueRow(forged.armies.find(a=>a.id===receiver.id)).sortieUsed='yes';
  assert.throws(()=>engine.validate(forged));

  const legacy=copy(f.s),old=legacy.armies.find(a=>a.id===f.a.id);
  old.skillEvents.rules=old.skillEvents.rules.filter(r=>r.ruleId!=='rescueRecovery');
  const migrated=engine.validate(legacy),migratedReceiver=migrated.armies.find(a=>a.id===f.a.id);
  assert(rescueRow(migratedReceiver).sortieUsed,'older sorties do not gain an extra use from a missing record');
  near(migratedReceiver.troops,f.a.troops);
  assert.equal(JSON.stringify(engine.validate(copy(migrated))),JSON.stringify(migrated));
  engine.receiveArmy(saved,receiver,engine.city(saved,'jiangling'));
  assert.equal(receiver.skillEvents,undefined);
  const home=engine.city(saved,'jiangling');home.troops=1000;home.grain=5000;
  const deputy=saved.heroes.find(h=>h.id==='guan');
  Object.assign(deputy,{city:home.id,owner:'shu'});
  saved.equipmentInventory.shu.push('weapon_圣者宝剑');Q.equip(deputy,'weapon','weapon_圣者宝剑',C,saved);
  assert(engine.send(saved,'jiangling','xiangyang',.3,'liu',['guan']));
  const fresh=saved.armies.at(-1);
  Object.assign(fresh,{progress:.5,fighting:true,fieldTarget:enemy.id});
  assert.equal(rescueRow(fresh).sortieUsed,false);
  const freshBefore=fresh.troops;
  fall(saved,enemy,launchAlly(saved,enemy));
  near(fresh.troops,freshBefore+(10+30*engine.CONFIG.woundedRatio)*.3);
  const uses=fresh.skillEvents.rules.filter(r=>r.ruleId==='rescueRecovery');
  assert.equal(uses.length,2);assert(uses.every(r=>r.sortieUsed));

  const blocked=setup('weapon','圣者宝剑');
  blocked.s.alliances.push(['shu','wu']);blocked.s.allianceExpiresAt['shu:wu']=100;
  assert(engine.applyNamedStatus(blocked.s,blocked.a,'healBlock',8));
  const blockedBefore=blocked.a.troops;
  fall(blocked.s,blocked.b,launchAlly(blocked.s,blocked.b,'jiangxia'));
  near(blocked.a.troops,blockedBefore);
  near(blocked.a.wounded,10+30*engine.CONFIG.woundedRatio);
  assert.equal(rescueRow(blocked.a).sortieUsed,false);
  blocked.s.time=8;
  fall(blocked.s,blocked.b,launchAlly(blocked.s,blocked.b,'jiangxia'));
  near(blocked.a.troops,blockedBefore+(10+30*engine.CONFIG.woundedRatio)*.3);
  assert(rescueRow(blocked.a).sortieUsed);
}
{
  const engine=loadBattleTestEngine(),s=require('./testing-fixtures.cjs').fundedGame(engine);
  const c=engine.city(s,'jiangling'),guardian=s.heroes.find(h=>h.id==='guan');
  c.troops=3000;c.grain=10000;guardian.city=c.id;guardian.owner='shu';
  s.equipmentInventory.shu.push('weapon_圣者宝剑');Q.equip(guardian,'weapon','weapon_圣者宝剑',C,s);
  assert(engine.send(s,c.id,'xiangyang',.15,'liu'));
  assert(engine.send(s,c.id,'xiangyang',.15,'guan'));
  assert(engine.send(s,c.id,'xiangyang',.15,null));
  assert(engine.send(s,'xiangyang',c.id,.3,'xia'));
  const [other,holder,fallen,enemy]=s.armies;
  for(const unit of s.armies)Object.assign(unit,{progress:.5,fighting:true,fieldTarget:unit===enemy?other.id:enemy.id});
  fallen.troops=30;fallen.wounded=10;holder.morale=70;
  const before=holder.troops,received=10+30*engine.CONFIG.woundedRatio;
  engine.settleHits(s,[{a:enemy,b:fallen,amount:100,normal:true,field:true}],null,true);
  assert.equal(holder.morale,75);assert.equal(holder.troops,before+received*.3);
  assert.equal(holder.wounded,received-received*.3);assert.equal(other.wounded,0);
  engine.validate(copy(s));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={dispatchAttackEvents,'),file);const engine=mod.exports,f=setup('weapon','五火神焰扇');
  const city=engine.city(f.s,'xiangyang');city.troops+=2500;city.grain+=10000;assert(engine.send(f.s,'xiangyang','jiangling',.2,null));const other=f.s.armies.at(-1);assert(engine.send(f.s,'xiangyang','jiangling',.2,null));const larger=f.s.armies.at(-1);for(const u of [other,larger])Object.assign(u,{progress:.5,fighting:true,fieldTarget:f.a.id});other.troops=Math.min(other.troops,f.b.troops-2);larger.troops=other.troops+1;
  assert(engine.applyNamedStatus(f.s,f.b,'burn',20));const hit=()=>engine.dispatchAttackEvents(f.s,[{a:f.a,b:f.b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);hit();let burn=other.statuses.find(e=>e.type==='burn');assert(burn);assert.equal(burn.source,'equipment');assert.equal(burn.expiresAt,3);assert(!engine.hasStatus(f.s,larger,'burn'));engine.validate(copy(f.s));
  hit();assert.equal(burn.expiresAt,3);assert(engine.applyNamedStatus(f.s,other,'burn',20));burn=other.statuses.find(e=>e.type==='burn'&&!e.equipmentGrant);f.s.time=5;hit();assert.equal(burn.expiresAt,23);
  const loaded=engine.validate(copy(f.s));assert.equal(loaded.armies.find(a=>a.id===other.id).statuses.find(e=>e.type==='burn'&&!e.equipmentGrant).expiresAt,23);
}
{
  const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='huang'),home=E.city(s,'jiangling'),enemy=E.city(s,'xiangyang');h.owner='shu';h.city='jiangling';home.troops+=1000;home.grain+=5000;enemy.troops+=2000;enemy.grain+=10000;s.equipmentInventory.shu.push('weapon_五火神焰扇');Q.equip(h,'weapon','weapon_五火神焰扇',C,s);
  assert(E.send(s,'jiangling','xiangyang',.3,'huang'));assert(E.send(s,'xiangyang','jiangling',.2,'xia'));assert(E.send(s,'xiangyang','jiangling',.2,null));const [a,b,other]=s.armies;for(const u of [a,b,other])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});assert(E.applyNamedStatus(s,b,'burn',20));assert(E.dealTroopLoss(s,b,1,a,{dot:true,activeSkill:{heroId:'huang',skillId:'huang.shengong'}}));assert(!E.hasStatus(s,other,'burn'));assert(E.castSkill(s,'huang','huang.shengong',b.id).ok);assert(E.hasStatus(s,other,'burn'));E.validate(copy(s));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={settleHits,'),file);const engine=mod.exports,f=setup('weapon','五火神焰扇'),city=engine.city(f.s,'xiangyang');city.troops+=1000;city.grain+=5000;assert(engine.send(f.s,'xiangyang','jiangling',.2,null));const other=f.s.armies.at(-1);Object.assign(other,{progress:.5,fighting:true,fieldTarget:f.a.id});f.b.troops=20;assert(engine.applyNamedStatus(f.s,f.b,'burn',20));engine.settleHits(f.s,[{a:f.a,b:f.b,amount:30,normal:true,field:true}],null,true);assert.equal(f.b.troops,0);assert(engine.hasStatus(f.s,other,'burn'));
}
{
  const fs=require('node:fs'),Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={dispatchAttackEvents,'),file);const engine=mod.exports,f=setup('weapon','五火神焰扇');
  const enemyCity=engine.city(f.s,'xiangyang');enemyCity.troops+=1500;enemyCity.grain+=5000;assert(engine.send(f.s,'xiangyang','jiangling',.2,null));const other=f.s.armies.at(-1);Object.assign(other,{progress:.5,fighting:true,fieldTarget:f.a.id});assert(engine.applyNamedStatus(f.s,f.b,'burn',20));
  const hit=(a,b)=>engine.dispatchAttackEvents(f.s,[{a,b,amount:1,actualLoss:1,normal:true,field:true,criticalHits:0}]);hit(f.a,f.b);const burn=other.statuses.find(e=>e.type==='burn');assert.equal(burn.source,'equipment');
  const h=f.s.heroes.find(x=>x.id==='guan'),home=engine.city(f.s,'jiangling');h.owner='shu';h.city='jiangling';home.troops+=1000;home.grain+=5000;f.s.equipmentInventory.shu.push('weapon_芭蕉扇');Q.equip(h,'weapon','weapon_芭蕉扇',C,f.s);assert(engine.send(f.s,'jiangling','xiangyang',.2,'guan'));const fan=f.s.armies.at(-1);Object.assign(fan,{progress:.5,fighting:true,fieldTarget:other.id});hit(fan,other);assert.equal(burn.expiresAt,8);engine.validate(copy(f.s));
  f.s.time=5;hit(f.a,f.b);assert.equal(burn.expiresAt,11);engine.validate(copy(f.s));
}
{
  const f=setup('treasure','朱雀宝玉');assert(!E.hasStatus(f.s,f.b,'burn'));
  E.tick(f.s,.25);assert.equal(f.b.statuses.find(e=>e.type==='burn').expiresAt,3.25);
  const saved=E.validate(copy(f.s));assert.deepEqual(E.validate(copy(saved)),saved);
  const legacy=copy(saved);legacy.armies[1].statuses=legacy.armies[1].statuses.filter(e=>e.type!=='burn');
  const loaded=E.validate(legacy);E.tick(loaded,.25);assert(!E.hasStatus(loaded,loaded.armies[1],'burn'));
  E.tick(f.s,2.75);assert(E.hasStatus(f.s,f.b,'burn'));
  E.tick(f.s,.25);assert(!E.hasStatus(f.s,f.b,'burn'));
  for(let t=f.s.time;t<5.75;t+=.25)E.tick(f.s,.25);
  assert(!E.hasStatus(f.s,f.b,'burn'));
  E.tick(f.s,.25);assert.equal(f.b.statuses.find(e=>e.type==='burn').expiresAt,9);
}
{
  const f=setup('treasure','七星灯');for(const a of [f.a,f.b]){a.fighting=false;delete a.fieldTarget;}f.a.wounded=100;
  assert.equal(E.skillValue(f.s,f.a,'skillDamage','damageTaken',100,{damageKind:'active'}),100);
  assert(E.setCamp(f.s,f.a.id,true));assert.equal(f.a.wounded,100);
  const saved=E.validate(copy(f.s));assert.equal(saved.armies[0].wounded,100);
  assert(E.setCamp(saved,saved.armies[0].id,false));assert(E.setCamp(saved,saved.armies[0].id,true));assert.equal(saved.armies[0].wounded,100);
}
{
  const f=setup('treasure','七星灯');for(const a of [f.a,f.b]){a.fighting=false;delete a.fieldTarget;}f.a.wounded=80;
  assert(E.applyNamedStatus(f.s,f.a,'healBlock',5));assert(E.setCamp(f.s,f.a.id,true));assert.equal(f.a.wounded,80);
  f.s.time+=5;assert(E.setCamp(f.s,f.a.id,false));assert(E.setCamp(f.s,f.a.id,true));assert.equal(f.a.wounded,80);
}
{
  const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='liu'),c=E.city(s,'jiangling');
  for(const [name,stat,expected] of [['朱雀宝玉','moneyProduction',100],['七星灯','woundedRecovery',100]]){
    const id='treasure_'+name;s.equipmentInventory.shu.push(id);Q.equip(h,'treasure',id,C,s);
    assert(Math.abs(E.skillValue(s,c,stat==='moneyProduction'?'production':'recovery',stat,100)-expected)<1e-8);
  }
}
{
  const engine=loadBattleTestEngine(),f=setup('treasure','飞龙道袍'),row=()=>f.a.skillEvents.rules.find(r=>r.equipmentId==='treasure_飞龙道袍');f.a.morale=50;f.b.morale=100;
  assert.equal(engine.skillValue(f.s,f.a,'damage','criticalChance',0,{damageKind:'normal'}),.10);
  assert.equal(engine.skillValue(f.s,f.a,'damage','criticalChance',0,{damageKind:'active'}),0);
  const hit=(amount,parts)=>engine.settleHits(f.s,[{a:f.a,b:f.b,amount,normal:true,field:true,attempted:true,criticalHits:parts.reduce((n,p)=>n+p.criticalHits,0),strikeParts:parts}],null,true);
  for(let i=0;i<3;i++)hit(1,[{amount:1,criticalHits:1,attempted:true}]);assert.equal(row().dragonStacks,0);assert(row().dragonPending);assert.equal(f.a.morale,55);assert.equal(f.b.morale,93);
  engine.settleHits(f.s,[{a:f.a,b:f.b,amount:1,normal:false,field:true}],null,true);assert(row().dragonPending);
  let saved=engine.validate(copy(f.s));assert.equal(JSON.stringify(engine.validate(copy(saved))),JSON.stringify(saved));const before=f.b.troops;hit(10,[{amount:10,criticalHits:0,attempted:true}]);assert.equal(f.b.troops,before-22);assert(!row().dragonPending);
  row().dragonStacks=2;f.b.morale=95;const first=f.b.troops;hit(20,[{amount:10,criticalHits:1,attempted:true},{amount:10,criticalHits:0,attempted:true}]);assert.equal(f.b.troops,first-32);assert.equal(f.b.morale,88);assert.equal(row().dragonStacks,0);assert(!row().dragonPending);engine.validate(copy(f.s));
  const old=copy(f.s),m=old.armies[0].skillEvents;m.rules=m.rules.filter(r=>r.equipmentId!=='treasure_飞龙道袍');m.rules.push({heroId:'liu',skillId:'equipment:treasure_飞龙道袍',ruleId:'criticalMorale',source:'equipment',equipmentId:'treasure_飞龙道袍',clock:0,windowUntil:0,consumed:false});saved=engine.validate(old);assert.equal(saved.armies[0].skillEvents.rules.find(r=>r.equipmentId==='treasure_飞龙道袍').dragonStacks,0);
}
{
  const f=setup('weapon','金火罐炮'),c=E.city(f.s,'xiangyang'),xia=f.s.heroes.find(h=>h.id==='xia');
  f.s.armies=f.s.armies.filter(a=>a!==f.b);xia.army=null;xia.city=c.id;f.a.progress=1;f.a.fighting=false;delete f.a.fieldTarget;
  const before=c.durability;E.tick(f.s,.25);
  assert.equal(c.durability,before);assert(!E.hasStatus(f.s,f.a,'fervor'));
  for(const type of ['weakness','vulnerable']){const e=c.statuses.find(x=>x.type===type&&x.source==='equipment');assert(e,type);assert.equal(e.expiresAt-e.equipmentGrant.at,15);}
  assert(Math.abs(E.skillValue(f.s,f.a,'siege','siegeContribution',100,{battle:'siege'})-130)<1e-8);
  assert(Math.abs(E.skillValue(f.s,f.a,'damage','damageDealt',100,{battle:'siege',damageKind:'normal'})-115)<1e-8);
  const saved=E.validate(copy(f.s));E.tick(saved,.25);assert(Math.abs(E.city(saved,'xiangyang').durability-c.durability)<1e-8);
  const expired=copy(saved);expired.time=15.25;
  for(const type of ['weakness','vulnerable'])assert(!E.hasStatus(expired,E.city(expired,'xiangyang'),type));
  const legacy=copy(f.s),legacyStatuses=E.city(legacy,'xiangyang').statuses.filter(e=>e.equipmentGrant?.equipmentId==='weapon_金火罐炮');
  for(const e of legacyStatuses)e.expiresAt=e.equipmentGrant.at+20;
  const migrated=E.validate(legacy);
  assert.equal(JSON.stringify(E.validate(copy(migrated))),JSON.stringify(migrated));
  assert(legacyStatuses.every(e=>e.expiresAt-e.equipmentGrant.at===20));
  legacyStatuses[0].expiresAt+=.25;
  assert.throws(()=>E.validate(legacy));
}
{
  const f=setup('treasure','风神盾'),xia=f.s.heroes.find(h=>h.id==='xia');f.s.armies=f.s.armies.filter(a=>a!==f.b);xia.army=null;xia.city='xiangyang';f.a.fighting=false;delete f.a.fieldTarget;f.a.progress=.1;
  const initial=f.a.sortieTroops,shields=()=>f.a.statuses?.filter(x=>x.equipmentGrant?.equipmentId==='treasure_风神盾')??[];
  f.a.troops=initial*.8;E.tick(f.s,.25);assert.equal(shields().length,0);
  for(const [ratio,count,bonus] of [[.79,1,10],[.49,2,15],[.29,3,25]]){
    f.a.troops=initial*ratio;E.tick(f.s,.25);assert.equal(shields().length,count);
    const shield=shields().at(-1);assert(Math.abs(shield.shield-(f.a.troops*.1+bonus))<1e-8);
  }
  const loaded=E.validate(copy(f.s));assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
  const bad=copy(loaded),shield=bad.armies[0].statuses.find(x=>x.equipmentGrant?.shieldBasis);shield.shield=shield.equipmentGrant.shieldBasis*2;assert.throws(()=>E.validate(bad));
  E.tick(f.s,.25);assert.equal(shields().length,3);
}
{
  const f=setup('treasure','风神盾'),xia=f.s.heroes.find(h=>h.id==='xia');f.s.armies=f.s.armies.filter(a=>a!==f.b);xia.army=null;xia.city='xiangyang';f.a.fighting=false;delete f.a.fieldTarget;f.a.progress=.1;
  delete f.a.sortieTroops;f.a.troops=10;const loaded=E.validate(copy(f.s));E.tick(loaded,.25);
  assert(!(loaded.armies[0].statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='treasure_风神盾'));
}
{
  const f=setup('treasure','龙鳞铠'),xia=f.s.heroes.find(h=>h.id==='xia');f.s.armies=f.s.armies.filter(a=>a!==f.b);xia.army=null;xia.city='xiangyang';f.a.fighting=false;delete f.a.fieldTarget;f.a.progress=.1;
  const initial=f.a.sortieTroops;f.a.wounded=100;f.a.troops=initial*.2;E.tick(f.s,.25);assert.equal(f.a.wounded,100);
  f.a.troops=initial*.19;E.tick(f.s,.25);assert.equal(f.a.wounded,60);const loaded=E.validate(copy(f.s));
  loaded.armies[0].troops=initial*.1;E.tick(loaded,.25);assert.equal(loaded.armies[0].wounded,60);
  assert.equal(Q.injuryProtection(f.s.heroes.find(h=>h.id==='liu'),C),.6);
}
console.log('神话装备首次接战、周期燃烧和存档专项通过');
