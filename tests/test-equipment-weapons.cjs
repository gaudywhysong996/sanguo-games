'use strict';
// 测试夹具显式提供装备，游戏开局装备库保持为空。
function fixtureEquip(api,hero,slot,id,catalogue,state){if(id!==null&&!state.equipmentInventory[hero.owner].includes(id)&&hero.equipment?.[slot]!==id)state.equipmentInventory[hero.owner].push(id);return api.equip(hero,slot,id,catalogue,state);}

const assert=require('node:assert/strict');
const Engine=require('../src/engine.js'),Equipment=require('../src/equipment.js');
const Skills=require('../src/skills.js').registry,Data=require('../src/equipment-data.js');
const catalogue=Equipment.createCatalogue([...Data.items,...Data.legacyItems],Skills);
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const setup=()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(Engine);
  const city=Engine.city(s,'jiangling'),h=s.heroes.find(x=>x.id==='liu');
  city.governor=h.id;
  return {s,city,h,unit:{id:'test',owner:'shu',hero:'liu',deputies:[],troops:300,from:'jiangling',to:'xiangyang',progress:.5}};
};
const equip=(f,id)=>fixtureEquip(Equipment,f.h,'weapon',id?`weapon_${id}`:null,catalogue,f.s);
{
  const f=setup(),details={damageKind:'normal',battle:'field'};
  near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),100);
  equip(f,'鱼肠剑');near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),105);
  const before=JSON.stringify(f.h.equipment);const loaded=Engine.validate(JSON.parse(JSON.stringify(f.s)));
  near(Engine.skillValue(loaded,{...f.unit},'damage','damageDealt',100,details),105);
  assert.equal(JSON.stringify(f.h.equipment),before);
  equip(f,null);near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),100);
}
{
  const f=setup(),zhuge=f.s.heroes.find(x=>x.id==='zhuge');zhuge.owner='shu';zhuge.city='jiangling';zhuge.army=null;zhuge.transfer=null;
  const unit={...f.unit,hero:'zhuge'},normal={damageKind:'normal'},base=Engine.heroEffectiveStats(zhuge).intelligence;
  fixtureEquip(Equipment,zhuge,'weapon','weapon_白羽扇',catalogue,f.s);
  near(Engine.heroEffectiveStats(zhuge).intelligence,base+5);
  near(Engine.skillValue(f.s,unit,'damage','criticalDamage',1.4,normal),1.5);
  near(Engine.skillValue(f.s,unit,'damage','criticalChance',.1,normal),.1);
  fixtureEquip(Equipment,zhuge,'weapon',null,catalogue,f.s);near(Engine.heroEffectiveStats(zhuge).intelligence,base);
  equip(f,'白羽扇');near(Engine.skillValue(f.s,f.unit,'damage','criticalChance',.1,normal),.15);
}
{
  const f=setup(),guan=f.s.heroes.find(x=>x.id==='guan');guan.owner='shu';guan.city='yongan';guan.army=null;guan.transfer=null;
  const c=Engine.city(f.s,'yongan'),row=()=>Engine.skillEffects(f.s,c,'attributes').find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='might');
  near(row().value,.8);fixtureEquip(Equipment,guan,'weapon','weapon_青龙偃月刀',catalogue,f.s);near(row().value,1.5);
  assert(!Engine.skillEffects(f.s,c,'damage',{damageKind:'normal'}).some(e=>e.equipmentId==='weapon_青龙偃月刀'));
  fixtureEquip(Equipment,guan,'weapon',null,catalogue,f.s);near(row().value,.8);
  equip(f,'青龙偃月刀');near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,{damageKind:'normal'}),107);
}
{
  const f=setup();equip(f,'三尖刀');
  near(Engine.skillValue(f.s,f.unit,'damage','damageTaken',100,{battle:'field',damageKind:'normal'}),97);
  near(Engine.skillValue(f.s,f.unit,'damage','damageTaken',100,{battle:'siege',damageKind:'normal'}),100);
  equip(f,'枣木槊');f.unit.cavalry=59;
  near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,{damageKind:'normal'}),100);
  f.unit.cavalry=60;near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,{damageKind:'normal'}),103);
}
{
  const f=setup();equip(f,'百辟刀');
  near(Engine.skillValue(f.s,f.city,'production','moneyProduction',100),105);
  equip(f,'定秦剑');near(Engine.skillValue(f.s,f.city,'production','recruitment',100),124);
  equip(f,null);near(Engine.skillValue(f.s,f.city,'production','recruitment',100),120);
}
{
  const f=setup();equip(f,'胜邪剑');assert(Engine.send(f.s,'jiangling','xiangyang',.3,'liu'));
  const a=f.s.armies[0];assert(Engine.applyNamedStatus(f.s,a,'panic',10));
  near(a.statuses.find(x=>x.type==='panic').expiresAt-f.s.time,7);
  assert(Engine.applyNamedStatus(f.s,a,'stun',10));near(a.statuses.find(x=>x.type==='stun').expiresAt-f.s.time,10);
}
{
  const f=setup();assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));const target=f.s.armies[0];
  const details={damageKind:'normal',battle:'field',opponent:target};equip(f,'七星宝刀');
  near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),103);
  assert(Engine.applyNamedStatus(f.s,target,'panic',10));near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),106);
  assert(Engine.applyNamedStatus(f.s,target,'disarm',10));near(Engine.skillValue(f.s,f.unit,'damage','damageDealt',100,details),106);
  equip(f,'青釭剑');near(Engine.skillValue(f.s,f.unit,'damage','shieldReductionIgnore',0,details),.5);
  near(Engine.skillValue(f.s,f.unit,'damage','shieldTargetMultiplier',1,details),1);
  const baseDamage=Engine.losses(f.s,f.unit,target,0,0,()=>1).b;
  assert(Engine.applyNamedStatus(f.s,target,'shield',10));near(Engine.skillValue(f.s,f.unit,'damage','shieldTargetMultiplier',1,details),1.5);
  near(Engine.losses(f.s,f.unit,target,0,0,()=>1).b,baseDamage*1.5);
}
{
  const f=setup();equip(f,'方天画戟');assert(Engine.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  assert.equal(Engine.applyNamedStatus(f.s,a,'disarm',10),false);
  assert(Engine.applyNamedStatus(f.s,b,'shield',10));
  near(Engine.skillValue(f.s,a,'damage','shieldTargetMultiplier',1,{damageKind:'normal',opponent:b}),1.15);
  near(Engine.skillValue(f.s,a,'skillDamage','shieldTargetMultiplier',1,{damageKind:'active',opponent:b}),1.15);
}
{
  const f=setup(),lvbu={...require('../src/heroes.js').byId.lvbu,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(lvbu);
  const unit={...f.unit,hero:'lvbu'},base=Engine.heroEffectiveStats(lvbu).might;
  fixtureEquip(Equipment,lvbu,'weapon','weapon_方天画戟',catalogue,f.s);near(Engine.heroEffectiveStats(lvbu).might,base+12);
  const rows=Engine.skillEffects(f.s,unit,'damage',{battle:'field',damageKind:'normal'});
  near(rows.find(e=>e.skillId==='lvbu.feijiang'&&e.ruleId==='attack').value,.2);
  assert(!rows.some(e=>e.equipmentId==='weapon_方天画戟'));
}
{
  const f=setup(),huang=f.s.heroes.find(x=>x.id==='huang');huang.owner='shu';huang.city='jiangling';huang.army=null;huang.transfer=null;
  fixtureEquip(Equipment,huang,'weapon','weapon_凤嘴刀',catalogue,f.s);
  assert(Engine.send(f.s,'jiangling','xiangyang',.3,'huang'));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;a.progress=b.progress=.1;
  const quote=Engine.quoteSkill(f.s,'huang','huang.shengong',b.id);assert(quote.ok);
  near(quote.plans[0].amount,Engine.armyCombatStats(f.s,a).might*.45);
  assert(!Engine.skillEffects(f.s,a,'damage',{battle:'field',damageKind:'normal'}).some(e=>e.equipmentId==='weapon_凤嘴刀'));
}
{
  const f=setup(),dianwei={...require('../src/heroes.js').byId.dianwei,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(dianwei);
  const skill=Skills.byId['dianwei.xuezhan'],effect=skill.rules.find(r=>r.id==='lowTroops').effects[0];
  fixtureEquip(Equipment,dianwei,'weapon','weapon_双铁戟',catalogue,f.s);
  near(Equipment.enhanceEffect(dianwei,skill.id,'lowTroops',0,effect,catalogue).commanderHitDamageRatio,.09);
  near(Equipment.enhanceEffect(dianwei,skill.id,'other',0,effect,catalogue).commanderHitDamageRatio,.07);
  fixtureEquip(Equipment,dianwei,'weapon',null,catalogue,f.s);
  near(Equipment.enhanceEffect(dianwei,skill.id,'lowTroops',0,effect,catalogue).commanderHitDamageRatio,.07);
}
{
  const f=setup(),h={...require('../src/heroes.js').byId.chengpu,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(h);
  const unit={...f.unit,hero:h.id},aura=()=>Engine.skillEffects(f.s,unit,'aura').find(x=>x.skillId==='chengpu.sanchaosujiang'&&x.ruleId==='guard');
  near(aura().value,-.2);fixtureEquip(Equipment,h,'weapon','weapon_铁脊蛇矛',catalogue,f.s);near(aura().value,-.25);
  fixtureEquip(Equipment,h,'weapon',null,catalogue,f.s);near(aura().value,-.2);
}
{
  const f=setup(),h={...require('../src/heroes.js').byId.huanggai,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(h);
  fixtureEquip(Equipment,h,'weapon','weapon_铁鞭',catalogue,f.s);
  near(Equipment.cooldownReduction(h,'huanggai.huozhoutuzhen',catalogue),20);
  near(Equipment.cooldownReduction(h,'other',catalogue),0);
  assert(Engine.send(f.s,'jiangling','xiangyang',.3,h.id));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies,W=require('../src/world-map.js'),wet=W.roads.find(([x,y])=>W.travel(x,y).waterType&&Engine.city(f.s,x)&&Engine.city(f.s,y));assert(wet);
  [a.from,a.to]=wet;[b.to,b.from]=wet;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  assert(Engine.castSkill(f.s,h.id,'huanggai.huozhoutuzhen',b.id).ok);
  near(f.s.skillRuntime[h.id+':huanggai.huozhoutuzhen'].readyAt,f.s.time+50);
  h.army=null;h.city='jiangling';fixtureEquip(Equipment,h,'weapon',null,catalogue,f.s);
  near(f.s.skillRuntime[h.id+':huanggai.huozhoutuzhen'].readyAt,f.s.time+50);
}
for(const [id,duration] of [['liu',5],['zhang',8]]){
  const f=setup(),h=f.s.heroes.find(x=>x.id===id);h.owner='shu';h.city='jiangling';h.army=null;h.transfer=null;
  fixtureEquip(Equipment,h,'weapon','weapon_丈八蛇矛',catalogue,f.s);
  assert(Engine.send(f.s,'jiangling','xiangyang',.3,id));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  Engine.tick(f.s,.25);
  const status=a.statuses.find(e=>e.source==='equipment'&&e.equipmentGrant.equipmentId==='weapon_丈八蛇矛');
  assert(status);near(status.expiresAt-status.equipmentGrant.at,duration);
  const loaded=Engine.validate(JSON.parse(JSON.stringify(f.s)));
  const saved=JSON.stringify(loaded);Engine.validate(loaded);assert.equal(JSON.stringify(loaded),saved);
}
for(const [weapon,type,duration] of [['飞刀','weakness',3],['梅花袖箭','disarm',2]]){
  const f=setup();equip(f,weapon);assert(Engine.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  Engine.tick(f.s,.25);const status=b.statuses.find(e=>e.source==='equipment'&&e.type===type);
  assert(status);near(status.expiresAt-status.equipmentGrant.at,duration);assert.equal(status.sourceUnitId,a.id);
  const loaded=Engine.validate(JSON.parse(JSON.stringify(f.s)));Engine.validate(loaded);
}
{
  const s=require('../src/scenario-war.js').create('张角').war,h=s.heroes.find(x=>x.id==='zhurong'),home=Engine.city(s,'nanpi');
  Object.assign(h,{owner:home.owner,city:home.id,army:null,transfer:null,arrival:{status:'affiliated',year:null,month:null,city:null,availableAt:null,additionalRecruiters:[]}});
  home.grain=10000;home.money=10000;
  fixtureEquip(Equipment,h,'weapon','weapon_飞刀',catalogue,s);
  assert(Engine.send(s,home.id,'beiping',.2,h.id));
  const enemyCity=Engine.city(s,'beiping');enemyCity.grain=10000;enemyCity.money=10000;
  assert(Engine.send(s,'beiping',home.id,.2));
  const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:0});
  const enemyBefore=b.troops,expected=Engine.armyCombatStats(s,a).might*.3;
  Engine.tick(s,.25);near(enemyBefore-b.troops,expected);
  assert(a.skillEvents.rules.find(r=>r.equipmentId==='weapon_飞刀').sortieUsed);
  const loaded=Engine.validate(JSON.parse(JSON.stringify(s)));Engine.validate(loaded);
  const control=JSON.parse(JSON.stringify(loaded)),controlHero=control.heroes.find(x=>x.id==='zhurong');
  delete controlHero.equipment;controlHero.might+=2;
  for(let i=0;i<16;i++){
    Engine.tick(loaded,.25);Engine.tick(control,.25);
    near(loaded.armies.find(x=>x.id===b.id).troops,control.armies.find(x=>x.id===b.id).troops);
  }
  for(const state of [loaded,control]){
    const one=state.armies.find(x=>x.id===a.id),two=state.armies.find(x=>x.id===b.id);
    Object.assign(one,{progress:.1,fighting:false,fieldTarget:null});Object.assign(two,{progress:.1,fighting:false,fieldTarget:null});
  }
  for(let i=0;i<24;i++){Engine.tick(loaded,.25);Engine.tick(control,.25);}
  for(const state of [loaded,control]){
    const one=state.armies.find(x=>x.id===a.id),two=state.armies.find(x=>x.id===b.id);
    for(const u of [one,two])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===one?two.id:one.id,fieldJoinedAt:state.time});
  }
  Engine.tick(loaded,.25);Engine.tick(control,.25);
  near(loaded.armies.find(x=>x.id===b.id).troops,control.armies.find(x=>x.id===b.id).troops);
  assert(loaded.armies.find(x=>x.id===a.id).skillEvents.rules.find(r=>r.equipmentId==='weapon_飞刀').sortieUsed);
}
{
  const f=setup();equip(f,'梅花袖箭');assert(Engine.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  assert(Engine.applyNamedStatus(f.s,b,'counterScheme',30));Engine.tick(f.s,.25);
  assert(a.statuses.some(e=>e.type==='disarm'));Engine.validate(JSON.parse(JSON.stringify(f.s)));
}
{
  const f=setup(),h=f.s.heroes.find(x=>x.id==='zhao');h.owner='shu';h.city='jiangling';h.army=null;h.transfer=null;
  fixtureEquip(Equipment,h,'weapon','weapon_龙胆亮银枪',catalogue,f.s);
  assert(Engine.send(f.s,'jiangling','xiangyang',.3,h.id));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
  a.troops=Math.floor(a.sortieTroops*.49);Engine.tick(f.s,.25);
  const status=a.statuses.find(e=>e.equipmentGrant?.equipmentId==='weapon_龙胆亮银枪');assert(status);
  near(status.expiresAt-status.equipmentGrant.at,10);assert.equal(status.modifiers.length,2);
  const loaded=Engine.validate(JSON.parse(JSON.stringify(f.s)));Engine.validate(loaded);
  assert(loaded.armies.find(u=>u.id===a.id).statuses.some(e=>e.equipmentGrant?.ruleId==='longdanGuard'));
  const forged=JSON.parse(JSON.stringify(f.s));forged.armies.find(u=>u.id===a.id).statuses.find(e=>e.equipmentGrant?.ruleId==='longdanGuard').modifiers[0].value=-.9;
  assert.throws(()=>Engine.validate(forged));
}
for(const weapon of ['金马槊','虎头湛金枪']){
  const f=setup();equip(f,weapon);assert(Engine.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(Engine.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:0,effectBattle:{joinedAt:0,ambushUsed:false,chargeUsed:false,intercepted:[]}});
  a.cavalry=Math.ceil(a.troops*.3);const details={battle:'field',damageKind:'normal'};
  near(Engine.skillValue(f.s,a,'damage','chargeBonus',1,details),1.2);
  Engine.tick(f.s,1);
  const row=a.skillEvents.rules.find(r=>r.equipmentId==='weapon_'+weapon);assert(row?.sortieUsed);
  near(Engine.skillValue(f.s,a,'damage','chargeBonus',1,details),1);
  const loaded=Engine.validate(JSON.parse(JSON.stringify(f.s)));assert(loaded.armies.find(u=>u.id===a.id).skillEvents.rules.find(r=>r.equipmentId==='weapon_'+weapon).sortieUsed);
}
{
  const f=setup(),h={...require('../src/heroes.js').byId.machao,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(h);
  fixtureEquip(Equipment,h,'weapon','weapon_虎头湛金枪',catalogue,f.s);
  const unit={...f.unit,hero:h.id,cavalry:100},details={battle:'field',damageKind:'normal'};
  near(Engine.skillValue(f.s,unit,'damage','chargeBonus',1,details),2.4);
  unit.cavalry=59;near(Engine.skillValue(f.s,unit,'damage','chargeBonus',1,details),2);
}
{
  const f=setup(),h={...require('../src/heroes.js').byId.sunjian,owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};f.s.heroes.push(h);
  const unit={...f.unit,hero:h.id},details={injuryTargetIsCommander:1};
  const before=Engine.skillValue(f.s,unit,'attributes','injuryChanceBonus',0,details);
  fixtureEquip(Equipment,h,'weapon','weapon_古锭刀',catalogue,f.s);
  near(Engine.skillValue(f.s,unit,'attributes','injuryChanceBonus',0,details),before+.05);
  near(Engine.skillValue(f.s,unit,'damage','damageDealt',100,{battle:'field',damageKind:'normal'}),100);
}
console.log('武器配置和战局专项通过');
