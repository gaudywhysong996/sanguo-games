'use strict';
// 测试夹具显式提供装备，游戏开局装备库保持为空。
function fixtureEquip(api,hero,slot,id,catalogue,state){if(id!==null&&!state.equipmentInventory[hero.owner].includes(id)&&hero.equipment?.[slot]!==id)state.equipmentInventory[hero.owner].push(id);return api.equip(hero,slot,id,catalogue,state);}

const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sanguo-equipment-events-'));
const copy=x=>JSON.parse(JSON.stringify(x));
try{
  fs.cpSync(path.join(__dirname,'../src'),path.join(tmp,'src'),{recursive:true});
  const file=path.join(tmp,'src/equipment-data.js');
  fs.writeFileSync(file,"globalThis.EquipmentData=module.exports={items:[{id:'test_weapon',slot:'weapon',skills:['dingyuan.bingzhouwulie']},{id:'test_mount',slot:'mount',skills:['dingyuan.bingzhouwulie']}]};");
  const enginePath=path.join(tmp,'src/engine.js'),engineSource=fs.readFileSync(enginePath,'utf8');
  assert.equal(engineSource.split('const api={').length,2);
  fs.writeFileSync(enginePath,engineSource.replace('const api={','const api={advanceCombatSkills,receiveArmy,syncSkillStatuses,cleanupSkillEvents,'));
  const E=require(enginePath),equipment=require(path.join(tmp,'src/equipment.js'));
  const catalogue=equipment.createCatalogue(require(file).items,require(path.join(tmp,'src/skills.js')).registry);
  equipment.validateRuntimeCatalogue(catalogue,require(path.join(tmp,'src/skills.js')).registry);
  function setup(){
    const s=require('./testing-fixtures.cjs').fundedGame(E);
    for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}
    const h=s.heroes.find(x=>x.id==='liu');
    fixtureEquip(equipment,h,'weapon','test_weapon',catalogue,s);
    fixtureEquip(equipment,h,'mount','test_mount',catalogue,s);
    assert(E.send(s,'jiangling','xiangyang',.4,'liu'));
    assert(E.send(s,'xiangyang','jiangling',.3,'xia'));
    const [a,b]=s.armies;
    for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});
    a.cavalry=Math.ceil(a.troops*.4);
    return {s,a,b,h};
  }
  const enter=f=>E.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);
  const f=setup();
  assert(E.applyNamedStatus(f.s,f.a,'inspired',8));
  enter(f);
  const grants=()=>f.a.statuses.filter(x=>x.source==='equipment');
  assert.deepEqual(grants().map(x=>x.equipmentGrant.equipmentId).sort(),['test_mount','test_weapon']);
  assert.equal(f.a.statuses.filter(x=>x.type==='inspired').length,3);
  assert.equal(f.a.skillEvents.rules.filter(x=>x.source==='equipment'&&x.sortieUsed).length,2);
  const loaded=E.validate(copy(f.s));
  assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));
  const loadedArmy=loaded.armies.find(x=>x.id===f.a.id);
  assert.equal(loadedArmy.statuses.filter(x=>x.source==='equipment').length,2);
  const bad=copy(loaded),badArmy=bad.armies.find(x=>x.id===f.a.id);
  badArmy.statuses.find(x=>x.source==='equipment').equipmentGrant.equipmentId='missing';
  assert.throws(()=>E.validate(bad));
  const loadedTarget=loaded.armies.find(x=>x.id===f.b.id);
  E.advanceCombatSkills(loaded,loadedArmy,.25,.25,'field',loadedTarget);
  assert.equal(loadedArmy.statuses.filter(x=>x.source==='equipment').length,2);
  enter(f);
  assert.equal(grants().length,2);
  // Simulate a removed source: each equipment status and event record is independently cleaned.
  f.h.equipment.weapon=null;E.syncSkillStatuses(f.s,f.a);E.cleanupSkillEvents(f.s);
  assert.deepEqual(grants().map(x=>x.equipmentGrant.equipmentId),['test_mount']);
  assert(f.a.statuses.some(x=>x.type==='inspired'&&x.source!=='equipment'));
  assert.deepEqual(f.a.skillEvents.rules.filter(x=>x.source==='equipment').map(x=>x.equipmentId),['test_mount']);
  E.validate(copy(f.s));
  const g=setup();g.a.cavalry=0;enter(g);assert.equal(g.a.statuses?.filter(x=>x.source==='equipment').length??0,0);
  g.a.cavalry=Math.ceil(g.a.troops*.4);enter(g);assert.equal(g.a.statuses?.filter(x=>x.source==='equipment').length??0,0);
  const old=setup();delete old.a.skillEvents;E.validate(old.s);enter(old);assert.equal(old.a.statuses?.filter(x=>x.source==='equipment').length??0,0);
  const ticked=setup();E.tick(ticked.s,.25);assert.equal(ticked.a.statuses.filter(x=>x.source==='equipment').length,2);
  const again=setup();enter(again);const city=E.city(again.s,'yongan');E.receiveArmy(again.s,again.a,city);again.s.armies=again.s.armies.filter(a=>!a.arrived);
  assert(E.send(again.s,city.id,'jiangling',.4,'liu'));again.a=again.s.armies.at(-1);again.a.cavalry=Math.ceil(again.a.troops*.4);
  Object.assign(again.b,{from:'jiangling',to:'yongan',progress:.5,fighting:true,fieldTarget:again.a.id});
  Object.assign(again.a,{progress:.5,fighting:true,fieldTarget:again.b.id});enter(again);
  assert.equal(again.a.statuses.filter(x=>x.source==='equipment').length,2);
  // Exercise the same equipment event through the browser script loading path.
  const vm=require('node:vm'),{readBrowserSource,readSource}=require('./browser-source.cjs');
  const context=vm.createContext({console,structuredClone});
  for(const name of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(name),context);
  const browserSource=readBrowserSource('engine.js').replace(readSource('equipment-data.js'),"globalThis.EquipmentData={items:[{id:'test_weapon',slot:'weapon',skills:['dingyuan.bingzhouwulie']}]};").replace('const api={','const api={advanceCombatSkills,');
  vm.runInContext(browserSource,context);
  const browser=context.GameEngine,bs=require('./testing-fixtures.cjs').fundedGame(browser),bh=bs.heroes.find(x=>x.id==='liu');
  for(const c of bs.cities){c.governor=null;c.grain=c.money=10000;}
  bs.equipmentInventory.shu.push('test_weapon');
  context.Equipment.equip(bh,'weapon','test_weapon',context.Equipment.createCatalogue(context.EquipmentData.items,context.SkillCatalogue.registry),bs);
  assert(browser.send(bs,'jiangling','xiangyang',.4,'liu'));assert(browser.send(bs,'xiangyang','jiangling',.3,'xia'));
  const [ba,bb]=bs.armies;for(const u of [ba,bb])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===ba?bb.id:ba.id});ba.cavalry=Math.ceil(ba.troops*.4);
  browser.advanceCombatSkills(bs,ba,.25,.25,'field',bb);assert(ba.statuses.some(x=>x.source==='equipment'));
  context.saved=JSON.stringify(bs);const browserLoaded=vm.runInContext('JSON.parse(saved)',context);browser.validate(browserLoaded);
  console.log('装备首战事件与存档专项通过');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
