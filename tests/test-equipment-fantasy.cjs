'use strict';
const assert=require('node:assert/strict');
const E=require('../src/engine.js'),Q=require('../src/equipment.js'),D=require('../src/equipment-data.js');
const C=Q.createCatalogue([...D.items,...D.legacyItems],require('../src/skills.js').registry);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),copy=x=>JSON.parse(JSON.stringify(x));
function setup(){const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='liu'),city=E.city(s,'jiangling');city.governor=null;return {s,h,city};}
function equip(f,slot,name){const id=slot+'_'+name;f.s.equipmentInventory.shu.push(id);Q.equip(f.h,slot,id,C,f.s);}
function start(f){assert(E.send(f.s,'jiangling','xiangyang',.4,'liu'));assert(E.send(f.s,'xiangyang','jiangling',.4,'xia'));return f.s.armies;}
function val(f,a,hook,stat,base,details){return E.skillValue(f.s,a,hook,stat,base,details);}
for(const [name,stats,normalDamage,skillDamage,injury] of [
  ['八宝夜明铠',{command:3,intelligence:1},100,100,0],
  ['吞天麒麟甲',{might:4,command:3},100,100,0]
]){
  const f=setup(),before=E.heroEffectiveStats(f.h);equip(f,'treasure',name);
  for(const [stat,bonus] of Object.entries(stats))near(E.heroEffectiveStats(f.h)[stat],before[stat]+bonus);
  const [a]=start(f);near(val(f,a,'damage','damageTaken',100,{damageKind:'normal'}),normalDamage);
  near(val(f,a,'damage','damageTaken',100,{damageKind:'skill'}),100);
  near(val(f,a,'skillDamage','damageTaken',100,{damageKind:'active'}),skillDamage);
  near(Q.injuryProtection(f.h,C),injury);
  const loaded=E.validate(copy(f.s)),hero=loaded.heroes.find(h=>h.id==='liu');
  near(E.skillValue(loaded,loaded.armies[0],'damage','damageTaken',100,{damageKind:'normal'}),normalDamage);
  near(E.skillValue(loaded,loaded.armies[0],'skillDamage','damageTaken',100,{damageKind:'active'}),skillDamage);
  near(Q.injuryProtection(hero,C),injury);
  assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
}
{
  const f=setup();equip(f,'weapon','承影剑');const [a,b]=start(f),n=b.sortieTroops,detail={damageKind:'normal',battle:'field',opponent:b};assert.equal(n,b.troops);
  b.troops=n*.5;near(val(f,a,'damage','damageDealt',100,detail),100);
  b.troops=n*.5-1;near(val(f,a,'damage','damageDealt',100,detail),100);
  b.troops=n*.2;const loaded=E.validate(copy(f.s)),la=loaded.armies[0],lb=loaded.armies[1];near(E.skillValue(loaded,la,'damage','damageDealt',100,{...detail,opponent:lb}),100);
  assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
  delete lb.sortieTroops;near(E.skillValue(loaded,la,'damage','damageDealt',100,{...detail,opponent:lb}),100);E.validate(loaded);
  near(val(f,a,'damage','damageDealt',100,{...detail,damageKind:'skill'}),100);
  near(val(f,a,'damage','damageDealt',100,{...detail,opponent:E.city(f.s,'xiangyang')}),100);
}
{
  const f=setup();equip(f,'weapon','圣者宝剑');near(val(f,f.city,'production','publicSupportRecovery',100),100);
  const [a]=start(f);near(val(f,a,'damage','damageTaken',100,{damageKind:'normal'}),100);near(val(f,a,'skillDamage','damageTaken',100,{}),100);
}
{
  const f=setup();equip(f,'weapon','蚩尤斧');const [a,b]=start(f);
  near(val(f,a,'damage','damageDealt',100,{damageKind:'normal',battle:'field'}),100);
  near(val(f,a,'damage','damageDealt',100,{damageKind:'normal',battle:'siege'}),100);
  near(val(f,a,'siege','siegeContribution',100,{battle:'siege'}),100);
  for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  E.tick(f.s,.25);const initialTroops=a.troops;a.troops=initialTroops-a.sortieTroops*.21;E.tick(f.s,.25);
  near(val(f,a,'damage','damageDealt',100,{damageKind:'normal',battle:'field'}),112);
  near(val(f,a,'damage','damageTaken',100,{damageKind:'normal',battle:'field'}),104);
  const saved=E.validate(copy(f.s));near(E.skillValue(saved,saved.armies[0],'damage','damageDealt',100,{damageKind:'normal',battle:'field'}),112);
  a.troops=initialTroops;E.tick(f.s,.25);near(val(f,a,'damage','damageDealt',100,{damageKind:'normal',battle:'field'}),112);
  near(val(f,a,'siege','siegeContribution',100,{battle:'field'}),100);
}
{
  const f=setup();equip(f,'weapon','麒麟弓');const [a]=start(f);const details={damageKind:'normal'};
  for(const count of [0,a.troops*.2-1,a.troops*.2]){a.archers=count;near(val(f,a,'damage','criticalChance',0,details),0);near(val(f,a,'damage','criticalDamage',1.4,details),1.4);}
  near(val(f,a,'damage','criticalChance',0,{damageKind:'skill'}),0);
}
{
  const f=setup();equip(f,'treasure','青龙宝玉');const [a]=start(f);
  near(val(f,a,'damage','damageDealt',100,{damageKind:'normal'}),100);
  near(val(f,a,'movement','movementSpeed',100),100);
  near(val(f,a,'damage','damageDealt',100,{damageKind:'skill'}),100);
}
{
  const f=setup();equip(f,'treasure','风车轮');const [a,b]=start(f),road=require('../src/world-map.js').travel('shangyong','xiangyang');
  Object.assign(a,{from:'shangyong',to:'xiangyang',progress:.5});Object.assign(b,{from:'xiangyang',to:'shangyong',progress:.5});
  near(E.armyTravelTime(f.s,a),road.distanceKm/E.CONFIG.travelSpeed/1.1);
  const mountainDamage=E.losses(f.s,a,b,0,0,()=>1).b;
  Object.assign(a,{from:'jiangling',to:'xiangyang'});Object.assign(b,{from:'xiangyang',to:'jiangling'});
  assert.equal(E.losses(f.s,a,b,0,0,()=>1).b,mountainDamage);
  a.cavalry=100;a.archers=100;
  const world=require('../src/world-map.js'),mountainUnits=E.attachmentEffects(a,road,f.s),plainUnits=E.attachmentEffects(a,world.travel('jiangling','xiangyang'),f.s);
  near(mountainUnits.speed,plainUnits.speed);near(mountainUnits.charge,plainUnits.charge);near(mountainUnits.attack,plainUnits.attack);
  const mapState=E.createMapGame(),h=mapState.heroes.find(x=>x.id==='liaohua'),roadMap=require('../src/engine-map.js').get('jiufa').travel('wuwei','zuli');
  const unit={id:'test',owner:h.owner,hero:h.id,deputies:[],troops:300,from:'wuwei',to:'zuli',progress:.5};
  const before=E.armyTravelTime(mapState,unit);h.equipment={treasure:'treasure_风车轮'};
  near(E.armyTravelTime(mapState,unit),before*roadMap.speedFactor/1.1);
}
{
  const f=setup();equip(f,'treasure','凤凰羽衣');const [a,b]=start(f);
  for(const status of ['confusion','panic','burn','weakness','stun'])assert(E.applyNamedStatus(f.s,a,status,10,b),status);
  assert(E.applyStatus(f.s,a,{id:'test-negative',negative:true,expiresAt:10,modifiers:[]}));
  assert(E.applyNamedStatus(f.s,a,'inspired',10));
  near(val(f,a,'status','negativeImmunity',0),0);
  near(val(f,a,'status','negativeStatusImmunity',0),0);
  const loaded=E.validate(copy(f.s));assert(E.applyNamedStatus(loaded,loaded.armies[0],'panic',10,loaded.armies[1]));
}
{
  const f=setup();equip(f,'treasure','遁甲天书');const [a,b]=start(f);
  near(val(f,a,'skillDamage','damageDealt',100,{damageKind:'active'}),100);
  assert(E.applyNamedStatus(f.s,a,'confusion',10,b));near(a.statuses.find(x=>x.type==='confusion').expiresAt-f.s.time,10);
  assert(E.applyNamedStatus(f.s,a,'panic',10,a));near(a.statuses.find(x=>x.type==='panic').expiresAt-f.s.time,10);
  assert(E.applyNamedStatus(f.s,a,'inspired',10,b));near(a.statuses.find(x=>x.type==='inspired').expiresAt-f.s.time,10);
  assert(E.applyStatus(f.s,a,{id:'enemy-test',negative:true,sourceUnitId:b.id,expiresAt:f.s.time+10,modifiers:[]}));near(a.statuses.find(x=>x.id==='enemy-test').expiresAt-f.s.time,10);
  assert(E.applyNamedStatus(f.s,a,'weakness',10,null));near(a.statuses.find(x=>x.type==='weakness').expiresAt-f.s.time,10);
  f.s.alliances.push(['shu','wei']);assert(E.applyNamedStatus(f.s,a,'cowardice',10,b));near(a.statuses.find(x=>x.type==='cowardice').expiresAt-f.s.time,10);f.s.alliances.pop();
  const choice={id:'choice:zhuge:zhuge.jingtianweidi:besiege',negative:true,sourceUnitId:b.id,sourceHeroId:'zhuge',expiresAt:f.s.time+40,modifiers:[],skillChoice:{skillId:'zhuge.jingtianweidi',choiceId:'besiege',appliedAt:f.s.time,owner:a.owner}};
  assert(E.applyStatus(f.s,a,choice));near(a.statuses.find(x=>x.id===choice.id).expiresAt-f.s.time,40);
  const loaded=E.validate(copy(f.s));assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
  const bad=copy(loaded);bad.armies[0].statuses.find(x=>x.id===choice.id).skillChoiceDurationFactor=2;assert.throws(()=>E.validate(bad));
}
{
  const f=setup();equip(f,'weapon','芭蕉扇');equip(f,'treasure','遁甲天书');const [a,b]=start(f);
  assert(E.applyNamedStatus(f.s,a,'confusion',10,b));near(a.statuses.find(x=>x.type==='confusion').expiresAt-f.s.time,10);
}
{
  const f=setup();equip(f,'weapon','干将');const [a,b]=start(f),d={damageKind:'normal',opponent:b};
  near(val(f,a,'damage','damageDealt',100,d),100);near(val(f,a,'damage','shieldTargetMultiplier',1,d),1);
  assert(E.applyNamedStatus(f.s,b,'shield',10));near(val(f,a,'damage','shieldTargetMultiplier',1,d),1);
  near(val(f,a,'skillDamage','shieldTargetMultiplier',1,{opponent:b}),1);
  const loaded=E.validate(copy(f.s));near(E.skillValue(loaded,loaded.armies[0],'damage','shieldTargetMultiplier',1,{damageKind:'normal',opponent:loaded.armies[1]}),1);
}
for(const [name,slot,chance,damage] of [['莫邪','weapon',0,1.4],['白虎宝玉','treasure',0,1.4]]){
  const f=setup();equip(f,slot,name);const [a]=start(f);
  near(val(f,a,'damage','criticalChance',0,{damageKind:'normal'}),chance);near(val(f,a,'damage','criticalDamage',1.4,{damageKind:'normal'}),damage);
  near(val(f,a,'damage','criticalChance',0,{damageKind:'skill'}),0);
}
{
  const f=setup();equip(f,'weapon','含光剑');const [a,b]=start(f),d={damageKind:'normal',opponent:b};
  near(val(f,a,'skillDamage','damageTaken',100,{damageKind:'active'}),100);near(val(f,a,'damage','damageDealt',100,d),100);
  assert(E.applyNamedStatus(f.s,b,'cowardice',10));near(val(f,a,'damage','damageDealt',100,d),100);
  assert(E.applyNamedStatus(f.s,b,'disarm',10));near(val(f,a,'damage','damageDealt',100,d),100);
  for(const type of ['confusion','panic','starvation','weakness','intimidation']){b.statuses=b.statuses.filter(x=>x.type==='disarm');assert(E.applyNamedStatus(f.s,b,type,10));near(val(f,a,'damage','damageDealt',100,d),115);}
  assert(E.applyNamedStatus(f.s,b,'panic',10));near(val(f,a,'damage','damageDealt',100,d),115);
  near(val(f,a,'damage','damageDealt',100,{...d,damageKind:'skill'}),100);
  const saved=E.validate(copy(f.s));near(E.skillValue(saved,saved.armies[0],'damage','damageDealt',100,{...d,opponent:saved.armies[1]}),115);
}
{
  const f=setup();equip(f,'weapon','芭蕉扇');const [a]=start(f);
  near(val(f,a,'skillDamage','damageDealt',100,{damageKind:'active'}),100);
  for(const [status,duration] of [['confusion',10],['panic',10],['disarm',10],['weakness',10],['intimidation',10],['cowardice',10]]){assert(E.applyNamedStatus(f.s,a,status,10));near(a.statuses.find(x=>x.type===status).expiresAt-f.s.time,duration);}
}
for(const [name,speed,injury] of [['赤骥',.14,0],['盗骊',.12,0],['白义',.10,0],['逾轮',.13,0],['山子',0,0],['渠黄',.09,0],['绿耳',.10,0],['照夜玉狮子',.15,0]]){
  const f=setup();equip(f,'mount',name);const [a]=start(f);near(val(f,a,'movement','movementSpeed',100,{terrainId:'plain'}),100+100*speed);near(Q.injuryProtection(f.h,C),injury);
  const loaded=E.validate(copy(f.s));near(E.skillValue(loaded,loaded.armies[0],'movement','movementSpeed',100,{terrainId:'plain'}),100+100*speed);
  if(name==='赤骥')near(val(f,a,'damage','damageTaken',100,{damageKind:'normal'}),100);
  if(name==='盗骊')near(val(f,a,'damage','criticalChance',0,{damageKind:'normal'}),0);
  if(name==='逾轮')near(val(f,a,'movement','movementSpeed',100,{terrainId:'mountain'}),113);
  if(name==='山子'){
    near(val(f,a,'movement','movementSpeed',100,{terrainId:'mountain'}),112);
    near(val(f,a,'damage','damageTaken',100,{terrainId:'mountain',battle:'field',damageKind:'normal'}),90);
    near(val(f,a,'damage','damageTaken',100,{terrainId:'plain',battle:'field',damageKind:'normal'}),100);
  }
  if(name==='绿耳')for(const [status,duration] of [['panic',7.5],['confusion',7.5],['cowardice',7.5],['weakness',10]]){assert(E.applyNamedStatus(f.s,a,status,10));near(a.statuses.find(x=>x.type===status).expiresAt-f.s.time,duration);}
}
{
  const f=setup();equip(f,'mount','渠黄');near(val(f,f.city,'production','grainProduction',100),110);
  const f2=setup();equip(f2,'treasure','玄武宝玉');near(val(f2,f2.city,'siege','siegeWear',100),50);near(val(f2,f2.city,'damage','damageReductionBonus',0,{damageKind:'normal'}),.20);near(Q.injuryProtection(f2.h,C),0);
  const [a]=start(f2);near(val(f2,a,'damage','damageReductionBonus',0,{battle:'field',damageKind:'normal'}),.15);
  near(val(f2,f2.city,'siege','siegeWear',100),100);
  const pass=setup(),gate=E.city(pass.s,'wuguan');pass.h.city=gate.id;gate.owner=pass.h.owner;equip(pass,'treasure','玄武宝玉');near(val(pass,gate,'siege','siegeWear',100),50);near(val(pass,gate,'damage','damageReductionBonus',0,{damageKind:'normal'}),.20);
}
{
  const f=setup();equip(f,'weapon','芭蕉扇');equip(f,'mount','绿耳');const [a]=start(f);
  assert(E.applyNamedStatus(f.s,a,'confusion',10));near(a.statuses.find(x=>x.type==='confusion').expiresAt-f.s.time,7.5);
  const saved=E.validate(copy(f.s));near(saved.armies[0].statuses.find(x=>x.type==='confusion').expiresAt-saved.time,7.5);
}
{
  const f=setup();equip(f,'mount','照夜玉狮子');equip(f,'treasure','玄武宝玉');near(Q.injuryProtection(f.h,C),0);
}
console.log('神话装备战局与存档专项通过');
