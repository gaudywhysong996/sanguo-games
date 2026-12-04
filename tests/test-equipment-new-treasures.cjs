'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path');
const file=require.resolve('../src/engine.js'),source=fs.readFileSync(file,'utf8');assert(source.includes('const api={'));
const mod=new Module(file,module);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(source.replace('const api={','const api={advanceCombatSkills,'),file);
const E=mod.exports,Q=require('../src/equipment.js'),D=require('../src/equipment-data.js'),C=Q.createCatalogue([...D.items,...D.legacyItems],require('../src/skills.js').registry);
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),copy=x=>JSON.parse(JSON.stringify(x));
function setup(){
  const s=E.createMapGame(),h=s.heroes.find(h=>h.id==='lumeng'),c=E.city(s,'hanzhong'),enemy=E.city(s,'yangping');
  Object.assign(h,{owner:'shu',city:c.id,army:null,transfer:null});h.arrival={status:'affiliated',year:null,month:null,city:null,availableAt:null,additionalRecruiters:[]};
  c.owner='shu';c.troops=1000;c.grain=10000;c.money=10000;c.governor=h.id;enemy.owner='wei';enemy.troops=1000;enemy.grain=10000;enemy.money=10000;
  return {s,h,c,enemy};
}
function equip(f,name){const id='treasure_'+name;f.s.equipmentInventory.shu.push(id);Q.equip(f.h,'treasure',id,C,f.s);}
function depart(f){assert(E.send(f.s,'hanzhong','yangping',.3,'lumeng'));const a=f.s.armies.at(-1);assert(E.send(f.s,'yangping','hanzhong',.3,null));const b=f.s.armies.at(-1);a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;return [a,b];}
{
  const f=setup(),base=E.skillValue(f.s,f.c,'production','moneyProduction',100);equip(f,'行商白衣');near(E.heroEffectiveStats(f.h).politics,f.h.politics+2);near(E.skillValue(f.s,f.c,'production','moneyProduction',100),base+4);
  const [a,b]=depart(f),d={damageKind:'normal',battle:'field'};near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,d),1.4);
  E.advanceCombatSkills(f.s,a,.25,.25,'field',b);near(E.skillValue(f.s,a,'damage','criticalChance',0,d),.3);near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,d),1.55);
  const loaded=E.validate(copy(f.s));near(E.skillValue(loaded,loaded.armies[0],'damage','criticalDamage',1.4,d),1.55);assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
  const old=copy(f.s);old.armies[0].statuses=old.armies[0].statuses.filter(e=>e.equipmentGrant?.equipmentId!=='treasure_行商白衣');delete old.armies[0].skillEvents;
  E.validate(old);E.advanceCombatSkills(old,old.armies[0],.25,.25,'field',old.armies[1]);near(E.skillValue(old,old.armies[0],'damage','criticalDamage',1.4,d),1.4);
  f.s.time=5;E.advanceCombatSkills(f.s,a,.25,.25,'field',b);f.s.time=10;near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,d),1.4);
  E.advanceCombatSkills(f.s,a,0,5,null);f.s.time=15;E.advanceCombatSkills(f.s,a,.25,.25,'field',b);near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,d),1.55);
}
{
  const f=setup();equip(f,'行商白衣');const [a]=depart(f);E.advanceCombatSkills(f.s,a,.25,.25,'siege',f.enemy);near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,{damageKind:'normal'}),1.4);
}
{
  const s=E.createGame(),h=s.heroes.find(x=>x.id==='liu'),c=E.city(s,'jiangling'),id='treasure_行商白衣';c.governor=h.id;s.equipmentInventory.shu.push(id);
  const before=E.skillValue(s,c,'production','moneyProduction',100);Q.equip(h,'treasure',id,C,s);near(E.skillValue(s,c,'production','moneyProduction',100),before+4);
  c.grain=c.money=10000;E.city(s,'xiangyang').grain=E.city(s,'xiangyang').money=10000;assert(E.send(s,c.id,'xiangyang',.3,'liu'));assert(E.send(s,'xiangyang',c.id,.3,'xia'));
  const [a,b]=s.armies;a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;E.advanceCombatSkills(s,a,.25,.25,'field',b);
  near(E.skillValue(s,a,'damage','criticalDamage',1.4,{damageKind:'normal'}),1.4);
}
{
  const f=setup();equip(f,'行商白衣');const lead=f.s.heroes.find(h=>h.id==='wangping');lead.city=f.c.id;assert(E.send(f.s,'hanzhong','yangping',.3,lead.id,['lumeng']));assert(E.send(f.s,'yangping','hanzhong',.3,null));
  const [a,b]=f.s.armies;a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;E.advanceCombatSkills(f.s,a,.25,.25,'field',b);
  near(E.skillValue(f.s,a,'damage','criticalDamage',1.4,{damageKind:'normal'}),1.4);
}
{
  const f=setup();equip(f,'红锦战袍');near(E.heroEffectiveStats(f.h).might,f.h.might+1);const [a,b]=depart(f);E.advanceCombatSkills(f.s,a,.25,.25,'field',b);assert(E.hasStatus(f.s,a,'inspired'));near(a.statuses.find(e=>e.equipmentGrant?.equipmentId==='treasure_红锦战袍').expiresAt-f.s.time,3);
  E.validate(copy(f.s));a.statuses=a.statuses.filter(e=>e.type!=='inspired');E.advanceCombatSkills(f.s,a,0,5,null);f.s.time=6;E.advanceCombatSkills(f.s,a,.25,.25,'field',b);assert(!E.hasStatus(f.s,a,'inspired'));
}
{
  const f=setup(),base=E.heroEffectiveStats(f.h);equip(f,'白银狮子盔');near(E.heroEffectiveStats(f.h).might,base.might+1);near(E.heroEffectiveStats(f.h).command,base.command+1);near(Q.injuryProtection(f.h,C),.2);E.validate(copy(f.s));
}
console.log('三件宝物及吕蒙专属专项通过');
