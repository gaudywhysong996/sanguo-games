'use strict';
// 测试夹具显式提供装备，游戏开局装备库保持为空。
function fixtureEquip(api,hero,slot,id,catalogue,state){if(id!==null&&!state.equipmentInventory[hero.owner].includes(id)&&hero.equipment?.[slot]!==id)state.equipmentInventory[hero.owner].push(id);return api.equip(hero,slot,id,catalogue,state);}

const assert=require('node:assert/strict');
const E=require('../src/engine.js'),Q=require('../src/equipment.js'),D=require('../src/equipment-data.js'),S=require('../src/skills.js').registry,H=require('../src/heroes.js');
const C=Q.createCatalogue([...D.items,...D.legacyItems],S),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const make=id=>{const s=require('./testing-fixtures.cjs').fundedGame(E);let h=s.heroes.find(x=>x.id===id);if(!h){h={...H.byId[id],owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);}for(const c of s.cities)if(c.governor===id)c.governor=null;Object.assign(h,{owner:'shu',city:'jiangling',army:null,transfer:null});const c=E.city(s,'jiangling');c.governor=id;return {s,h,c,u:{id:'test',owner:'shu',hero:id,deputies:[],troops:300,from:'jiangling',to:'xiangyang',progress:.5}};};
const equip=(f,name)=>fixtureEquip(Q,f.h,'mount',name?'mount_'+name:null,C,f.s);
for(const [name,bonus] of [['赤兔马',.10],['的卢',.07],['绝影',.07],['爪黄飞电',.08],['白龙',.06],['大宛马',.05],['果下马',.03],['乌骓',.07],['骅骝',.06],['骐骥',.05],['青骓',.03],['乌云踏雪',.04],['汗血宝马',.05],['青海骢',.02],['白鹄',.05],['惊帆',.06],['黄耳',.05],['豹月乌',.05],['白鹘',.05],['快航',.03],['紫骍',.05]]){
  const f=make('zhao');
  const before=E.skillValue(f.s,f.u,'movement','movementSpeed',100);equip(f,name);
  near(E.skillValue(f.s,f.u,'movement','movementSpeed',100),before+100*bonus);
  const restored=E.validate(JSON.parse(JSON.stringify(f.s)));near(E.skillValue(restored,f.u,'movement','movementSpeed',100),before+100*bonus);
  equip(f,null);near(E.skillValue(f.s,f.u,'movement','movementSpeed',100),before);
}
for(const [name,id,speed] of [['的卢','liu',.07],['绝影','cao',.07],['爪黄飞电','cao',.13],['白鹄','caohong',.05],['惊帆','caozhen',.08],['豹月乌','zhang',.05],['快航','sun',.03],['紫骍','caopi',.07]]){
  const f=make(id),base=E.skillValue(f.s,f.u,'movement','movementSpeed',100);equip(f,name);near(E.skillValue(f.s,f.u,'movement','movementSpeed',100),base+100*speed);
}
{
  const f=make('guan'),details={damageKind:'normal',mightGap:30};
  const row=()=>E.skillEffects(f.s,f.u,'damage',details).find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='gap');
  near(row().value,.3);equip(f,'赤兔马');near(row().value,.35);equip(f,null);near(row().value,.3);
  equip(f,'赤兔马');const lower=E.skillEffects(f.s,f.u,'damage',{damageKind:'normal',mightGap:10}).find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='gap');near(lower.value,.2);
}
for(const [name,id,stat,value] of [['的卢','liu','damageTaken',-.06],['绝影','cao','damageTaken',-.05],['白鹄','caohong','damageTaken',-.04],['豹月乌','zhang','damageDealt',.05],['快航','sun','damageReductionBonus',.05]]){
  const f=make(id);equip(f,name);
  assert(E.skillEffects(f.s,f.u,'damage',{damageKind:'normal'}).some(x=>x.equipmentId==='mount_'+name&&x.stat===stat&&x.value===value),name);
}
{
  const f=make('sun'),enemy={id:'enemy',owner:'wei',troops:300,morale:100,from:'xiangyang',to:'jiangling',progress:.5};
  const before=E.losses(f.s,enemy,f.u,0,0,()=>1).b;equip(f,'快航');
  assert(E.losses(f.s,enemy,f.u,0,0,()=>1).b<before,'快航应实际降低受到的普攻伤害');
}
{
  const f=make('lvbu');equip(f,'赤兔马');near(Q.injuryProtection(f.h,C),.5);equip(f,null);near(Q.injuryProtection(f.h,C),0);
}
{
  const f=make('zhuge');equip(f,'四轮车');near(E.skillValue(f.s,f.c,'production','grainProduction',100),105);
  const rows=E.skillEffects(f.s,f.u,'attributes');assert(rows.some(x=>x.equipmentId==='mount_四轮车'&&x.stat==='commandReductionBonus'&&x.value===.05));
}
for(const name of ['西凉马','幽州马']){
  const f=make('liu');equip(f,name);f.u.cavalry=59;
  const row=()=>E.skillEffects(f.s,f.u,'movement',{terrainId:'plain'}).filter(x=>x.equipmentId==='mount_'+name);
  assert.equal(row().length,0);f.u.cavalry=60;assert.equal(row().length,1);
  assert.equal(E.skillEffects(f.s,f.u,'movement',{terrainId:'mountain'}).filter(x=>x.equipmentId==='mount_'+name).length,0);
}
for(const [name,speed,protection] of [['青骢马',.05,0],['花鬃马',.04,.10]]){
  const f=make('liu');equip(f,name);near(E.skillValue(f.s,f.u,'movement','movementSpeed',100),100*(1+speed));near(Q.injuryProtection(f.h,C),protection);
  const loaded=E.validate(JSON.parse(JSON.stringify(f.s)));near(E.skillValue(loaded,f.u,'movement','movementSpeed',100),100*(1+speed));
}
{
  const f=make('liu');equip(f,'白象');near(E.heroEffectiveStats(f.h).command,f.h.command+1);near(E.skillValue(f.s,f.u,'movement','movementSpeed',100),95);
  assert(E.send(f.s,'jiangling','xiangyang',.4,'liu'));assert(E.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const unit of [a,b]){unit.progress=.5;unit.fighting=true;unit.fieldTarget=unit===a?b.id:a.id;}
  E.tick(f.s,.25);const shield=()=>a.statuses?.find(x=>x.equipmentGrant?.equipmentId==='mount_白象');
  assert(shield());near(shield().shield,20);const loaded=E.validate(JSON.parse(JSON.stringify(f.s)));assert.equal(JSON.stringify(E.validate(JSON.parse(JSON.stringify(loaded)))),JSON.stringify(loaded));
  a.statuses=a.statuses.filter(x=>x!==shield());E.tick(f.s,.25);assert(!shield(),'首次野战护盾每次出征只能获得一次');
}
{
  const f=make('zhao');equip(f,'白象');const liu=f.s.heroes.find(x=>x.id==='liu');liu.city='jiangling';
  assert(E.send(f.s,'jiangling','xiangyang',.4,'liu',['zhao']));assert(E.send(f.s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=f.s.armies;for(const unit of [a,b]){unit.progress=.5;unit.fighting=true;unit.fieldTarget=unit===a?b.id:a.id;}
  E.tick(f.s,.25);assert(!(a.statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='mount_白象'));
}
{
  const f=make('liu');equip(f,'白象');assert(E.send(f.s,'jiangling','xiangyang',.4,'liu'));
  const a=f.s.armies[0];a.progress=1;E.tick(f.s,.25);assert(!(a.statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='mount_白象'));
  const loaded=E.validate(JSON.parse(JSON.stringify(f.s))),attacker=loaded.armies[0];attacker.progress=.5;attacker.fighting=false;delete attacker.fieldTarget;
  assert(E.send(loaded,'xiangyang','jiangling',.3,'xia'));const enemy=loaded.armies.at(-1);
  for(const unit of [attacker,enemy]){unit.progress=.5;unit.fighting=true;unit.fieldTarget=unit===attacker?enemy.id:attacker.id;}
  E.tick(loaded,.25);assert((attacker.statuses??[]).some(x=>x.equipmentGrant?.equipmentId==='mount_白象'));
}
console.log('坐骑配置、专属、条件与存档专项通过');
