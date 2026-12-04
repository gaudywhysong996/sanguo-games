'use strict';
// 测试夹具显式提供装备，游戏开局装备库保持为空。
function fixtureEquip(api,hero,slot,id,catalogue,state){if(id!==null&&!state.equipmentInventory[hero.owner].includes(id)&&hero.equipment?.[slot]!==id)state.equipmentInventory[hero.owner].push(id);return api.equip(hero,slot,id,catalogue,state);}

const assert=require('node:assert/strict');
const E=require('../src/engine.js'),Q=require('../src/equipment.js'),D=require('../src/equipment-data.js'),S=require('../src/skills.js').registry,H=require('../src/heroes.js');
const C=Q.createCatalogue([...D.items,...D.legacyItems],S),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function make(id='liu'){
  const s=require('./testing-fixtures.cjs').fundedGame(E);let h=s.heroes.find(x=>x.id===id);
  if(!h){h={...H.byId[id],owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);}
  for(const c of s.cities)if(c.governor===id)c.governor=null;
  Object.assign(h,{owner:'shu',city:'jiangling',army:null,transfer:null});const c=E.city(s,'jiangling');c.governor=id;
  return {s,h,c,u:{id:'test',owner:'shu',hero:id,deputies:[],troops:300,from:'jiangling',to:'xiangyang',progress:.5}};
}
const equip=(f,n)=>fixtureEquip(Q,f.h,'treasure',n?'treasure_'+n:null,C,f.s);
for(const [name,stat,delta] of [['铜雀','moneyProduction',.03],['韩非子','moneyProduction',.05],['管子','grainProduction',.05],['商君书','recruitment',.1],['四民月令','grainProduction',.07],['盐铁论','moneyProduction',.05],['春秋左氏传','publicSupportRecovery',.08],['九章算术','moneyProduction',.04]]){
  const f=make(),before=E.skillValue(f.s,f.c,'production',stat,100);equip(f,name);near(E.skillValue(f.s,f.c,'production',stat,100),before+100*delta);
  const restored=E.validate(JSON.parse(JSON.stringify(f.s)));near(E.skillValue(restored,E.city(restored,'jiangling'),'production',stat,100),before+100*delta);
  f.c.governor=null;near(E.skillValue(f.s,f.c,'production',stat,100),before);
}
{
  const f=make('zhuge'),before=E.skillValue(f.s,f.c,'production','grainProduction',100);equip(f,'诸葛巾');near(E.skillValue(f.s,f.c,'production','grainProduction',100),before+12);
}
for(const [name,bonus] of [['兵符',50],['虎符',70],['节钺',50],['将印',100]]){
  const f=make(),before=E.troopLimit(f.s,f.h.id);equip(f,name);near(E.troopLimit(f.s,f.h.id),before+bonus);equip(f,null);near(E.troopLimit(f.s,f.h.id),before);
}
{
  const f=make('guan'),before=E.heroEffectiveStats(f.h).intelligence;equip(f,'春秋');near(E.heroEffectiveStats(f.h).intelligence,before+5);
}
{
  const f=make(),before=E.skillValue(f.s,f.u,'casualty','woundedRatio',.35);equip(f,'太平清领道');near(E.skillValue(f.s,f.u,'casualty','woundedRatio',.35),before+.08);
  equip(f,'镜铠');near(Q.injuryProtection(f.h,C),.25);
}
{
  const f=make(),before=E.skillValue(f.s,f.u,'damage','damageTaken',100,{damageKind:'normal'});equip(f,'六韬');near(E.skillValue(f.s,f.u,'damage','damageTaken',100,{damageKind:'normal'}),before-5);
}
for(const [name,id,shield,morale] of [['孙膑兵法','liu',20,0],['尉缭子','liu',20,0],['魏公子兵法','liu',15,0],['出师表','liu',30,5],['出师表','zhuge',30,10]]){
  const f=make(id);equip(f,name);const starting=f.c.morale??100;
  assert(E.send(f.s,'jiangling','xiangyang',.3,id));const a=f.s.armies[0],status=a.statuses.find(x=>x.type==='shield');
  assert(status,name);near(status.shield,shield);assert.equal(status.until,'sortieEnd');near(a.morale,starting+morale);
  const restored=E.validate(JSON.parse(JSON.stringify(f.s))),again=E.validate(JSON.parse(JSON.stringify(restored)));
  near(again.armies[0].statuses.find(x=>x.type==='shield').shield,shield);near(again.armies[0].morale,a.morale);
}
{
  const s=require('../src/scenario-war.js').create('张角').war,h=s.heroes.find(x=>x.id==='zhangjiao'),c=E.city(s,h.city),f={s,h,c};equip(f,'太平要术');const limit=E.troopLimit(s,h.id),initial=c.troops;
  assert(E.send(s,c.id,'beiping',.1,h.id));const a=s.armies[0];
  assert.equal(a.troops,Math.min(limit,Math.floor(initial*.1)+30));
  const restored=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(restored.armies[0].troops,a.troops);
}
for(const [name,period,amount] of [['连环铠',8,10],['筒袖铠',5,10],['黑光铠',5,8]]){
  const f=make('liu');equip(f,name);assert(E.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(E.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:0});
  assert(E.applyNamedStatus(f.s,b,'stun',30));
  for(let i=0;i<period*4-1;i++)E.tick(f.s,.25);
  assert(!(a.statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='treasure_'+name));
  const saved=E.validate(JSON.parse(JSON.stringify(f.s)));E.tick(saved,.25);
  const loadedArmy=saved.armies.find(x=>x.id===a.id),shield=loadedArmy.statuses.find(x=>x.equipmentGrant?.equipmentId==='treasure_'+name);
  assert(shield,name);assert(shield.shield>0&&shield.shield<=amount);assert.equal(shield.until,'sortieEnd');
  const twice=E.validate(JSON.parse(JSON.stringify(saved)));E.validate(twice);
  const forged=JSON.parse(JSON.stringify(saved));forged.armies.find(x=>x.id===a.id).statuses.find(x=>x.equipmentGrant?.equipmentId==='treasure_'+name).shield=amount+1;
  assert.throws(()=>E.validate(forged));
  const row=twice.armies.find(x=>x.id===a.id).skillEvents.rules.find(x=>x.equipmentId==='treasure_'+name);row.clock=period;
  assert.throws(()=>E.validate(twice));
}
{
  const f=make('liu');equip(f,'筒袖铠');assert(E.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(E.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:0});
  for(let i=0;i<12;i++)E.tick(f.s,.25);
  const row=()=>a.skillEvents.rules.find(x=>x.equipmentId==='treasure_筒袖铠');assert(row().clock>0);
  Object.assign(a,{progress:.1,fighting:false,fieldTarget:null});Object.assign(b,{progress:.1,fighting:false,fieldTarget:null});E.tick(f.s,.25);
  near(row().clock,0);
  for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:f.s.time});
  for(let i=0;i<19;i++)E.tick(f.s,.25);
  assert(!(a.statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='treasure_筒袖铠'));
  E.tick(f.s,.25);assert(a.statuses.some(x=>x.equipmentGrant?.equipmentId==='treasure_筒袖铠'));
}
{
  const f=make('liu');equip(f,'筒袖铠');assert(E.send(f.s,'jiangling','xiangyang',.3,'liu'));assert(E.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id,fieldJoinedAt:0});
  for(let i=0;i<16;i++)E.tick(f.s,.25);
  const old=JSON.parse(JSON.stringify(f.s));delete old.armies.find(x=>x.id===a.id).skillEvents;
  const loaded=E.validate(old);E.tick(loaded,.25);
  assert(!(loaded.armies.find(x=>x.id===a.id).statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='treasure_筒袖铠'));
}
{
  const s=require('../src/scenario-war.js').create('张角').war,h=s.heroes.find(x=>x.id==='zhangjiao'),c=E.city(s,h.city);equip({s,h,c},'太平要术');
  const limit=E.troopLimit(s,h.id);c.grain=10000;c.money=10000;
  assert(E.send(s,c.id,'beiping',.9,h.id));assert.equal(s.armies[0].troops,limit);
}
console.log('宝物即时属性、内政、专属与存档专项通过');
