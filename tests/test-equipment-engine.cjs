'use strict';
// 测试夹具显式提供装备，游戏开局装备库保持为空。
function fixtureEquip(api,hero,slot,id,catalogue,state){if(id!==null&&!state.equipmentInventory[hero.owner].includes(id)&&hero.equipment?.[slot]!==id)state.equipmentInventory[hero.owner].push(id);return api.equip(hero,slot,id,catalogue,state);}

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const src=path.join(__dirname,'../src');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sanguo-equipment-'));
try{
  fs.cpSync(src,path.join(tmp,'src'),{recursive:true});
  const file=path.join(tmp,'src/equipment-data.js');
  const fixture="globalThis.EquipmentData=module.exports={items:[{id:'test_sword',slot:'weapon',attributes:{command:8,might:7,intelligence:6,politics:5},skills:['yanbaihu.juzhong'],enhancements:[{skillId:'hanshi',ruleId:'recruit',effectIndex:0,value:0.05}]},{id:'test_horse',slot:'mount',attributes:{command:2},skills:['yanbaihu.juzhong'],enhancements:[{skillId:'hanshi',ruleId:'recruit',effectIndex:0,value:0.03}]},{id:'test_exclusive',slot:'weapon',skills:['yanbaihu.juzhong'],exclusive:{heroId:'guan',enhancements:[{skillId:'guan.wusheng',ruleId:'might',effectIndex:0,value:0.7}]}},{id:'test_hooks',slot:'treasure',skills:['huatuo.qingnang','huangfusong.wenxuchizhong','gongdu.suijunhuliang']},{id:'test_multi',slot:'treasure',attributes:{intelligence:4},exclusive:[{heroId:'liu',attributes:{intelligence:1}},{heroId:'guan',attributes:{might:2}}]}]};";
  fs.writeFileSync(file,fixture.replace(/\]\};$/,",{id:'test_armor',slot:'treasure',injuryProtection:0.25}]};"));
  const E=require(path.join(tmp,'src/engine.js'));
  const equipment=require(path.join(tmp,'src/equipment.js'));
  const catalogue=equipment.createCatalogue(require(file).items,require(path.join(tmp,'src/skills.js')).registry);
  const s=E.createGame(),h=s.heroes.find(h=>h.id==='liu');
  const city=s.cities.find(c=>c.id===h.city);
  city.governor=h.id;
  const initialPolitics=E.cityPolitics(s,city).politics;
  const originalEffects=E.skillEffects(s,city,'production');
  assert.equal(originalEffects.find(e=>e.skillId==='hanshi'&&e.ruleId==='recruit').value,0.2);
  assert(!originalEffects.some(e=>e.skillId==='yanbaihu.juzhong'));
  const before=E.heroEffectiveStats(h),rng=s.rngState;
  fixtureEquip(equipment,h,'treasure','test_multi',catalogue,s);
  assert.equal(E.heroEffectiveStats(h).intelligence,before.intelligence+5);
  const multiLoaded=E.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(E.heroEffectiveStats(multiLoaded.heroes.find(x=>x.id==='liu')).intelligence,before.intelligence+5);
  fixtureEquip(equipment,h,'treasure',null,catalogue,s);
  assert.equal(E.heroEffectiveStats(h).intelligence,before.intelligence);
  fixtureEquip(equipment,h,'treasure','test_hooks',catalogue,s);
  const testArmy={owner:'shu',hero:'liu',deputies:[],troops:300,camped:true,fighting:true};
  for(const [hook,stat] of [['recovery','woundedRecovery'],['casualty','woundedRatio']])assert(E.skillEffects(s,testArmy,hook).some(e=>e.stat===stat&&e.source==='equipment'&&e.equipmentId==='test_hooks'),hook);
  const deputyArmy={owner:'shu',hero:'guan',deputies:['liu'],troops:300,camped:true};
  for(const [hook,stat] of [['campSupply','campGrainCost'],['dispatchCost','dispatchGrainCost']])assert(E.skillEffects(s,deputyArmy,hook).some(e=>e.stat===stat&&e.source==='equipment'&&e.equipmentId==='test_hooks'),hook);
  const campWith=E.campGrainRate(deputyArmy,s,city),dispatchWith=E.expeditionGrain(300,s,city,'guan',['liu']);
  fixtureEquip(equipment,h,'treasure',null,catalogue,s);
  assert(!E.skillEffects(s,testArmy,'casualty').some(e=>e.equipmentId==='test_hooks'));
  assert(E.campGrainRate(deputyArmy,s,city)>campWith);
  assert(E.expeditionGrain(300,s,city,'guan',['liu'])>dispatchWith);
  fixtureEquip(equipment,h,'treasure','test_armor',catalogue,s);
  const roll=()=>{city.injuryClock=0;city.injuryThreat=30;let draws=0;const frame={entries:new Map([[city,{hero:h.id,might:30,seconds:10,owner:city.owner,immune:false}]]),active:new Map(),wounded:new Set()};E.settleInjuries(s,frame,0,()=>{draws++;return .0025});assert.equal(draws,1);};
  roll();assert.equal(h.injuryRemaining,0);
  fixtureEquip(equipment,h,'treasure',null,catalogue,s);
  roll();assert.equal(h.injuryRemaining,120);h.injuryRemaining=0;
  for(const change of [
    h=>{h.city=null;h.army='test-army';},
    h=>{h.city=null;h.transfer={route:['jiangling','yongan']};},
    h=>{h.city=null;h.retreat={};},
    h=>{h.city=null;h.exile={};},
    h=>{h.city=null;},
    h=>{h.owner=null;},
    h=>{h.city='xiangyang';},
  ]){
    const copy=JSON.parse(JSON.stringify(s)),hero=copy.heroes.find(x=>x.id==='liu');change(hero);
    const snapshot=JSON.stringify(copy);
    assert.throws(()=>equipment.equip(hero,'weapon','test_sword',catalogue,copy),/驻守/);
    assert.throws(()=>equipment.equip(hero,'weapon',null,catalogue,copy),/驻守/);
    assert.equal(JSON.stringify(copy),snapshot);
  }
  assert.throws(()=>equipment.equip(h,'weapon','test_sword',catalogue),/驻守/);
  assert.throws(()=>equipment.equip({...h},'weapon','test_sword',catalogue,s),/驻守/);
  const pass=JSON.parse(JSON.stringify(s)),passHero=pass.heroes.find(x=>x.id==='liu');
  E.city(pass,'wuguan').owner='shu';passHero.city='wuguan';
  fixtureEquip(equipment,passHero,'weapon','test_sword',catalogue,pass);
  assert.equal(passHero.equipment.weapon,'test_sword');
  const guan=s.heroes.find(x=>x.id==='guan');guan.owner='shu';guan.city='yongan';
  const guanCity=E.city(s,'yongan');
  const guanBefore=E.skillEffects(s,guanCity,'attributes').find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='might');
  assert.equal(guanBefore.value,0.8);
  fixtureEquip(equipment,guan,'weapon','test_exclusive',catalogue,s);
  assert.equal(E.skillEffects(s,guanCity,'attributes').find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='might').value,1.5);
  assert(!E.skillEffects(s,guanCity,'production').some(e=>e.skillId==='yanbaihu.juzhong'&&e.sourceId==='guan'));
  E.validate(JSON.parse(JSON.stringify(s)));
  fixtureEquip(equipment,guan,'weapon',null,catalogue,s);
  assert.equal(E.skillEffects(s,guanCity,'attributes').find(e=>e.skillId==='guan.wusheng'&&e.ruleId==='might').value,0.8);
  fixtureEquip(equipment,h,'weapon','test_exclusive',catalogue,s);
  assert(E.skillEffects(s,city,'production').some(e=>e.skillId==='yanbaihu.juzhong'&&e.sourceId==='liu'));
  fixtureEquip(equipment,h,'weapon',null,catalogue,s);
  fixtureEquip(equipment,h,'weapon','test_sword',catalogue,s);
  fixtureEquip(equipment,h,'mount','test_horse',catalogue,s);
  const after=E.heroEffectiveStats(h);
  for(const [key,bonus] of Object.entries({command:10,might:7,intelligence:6,politics:5}))assert.equal(after[key],before[key]+bonus);
  assert.equal(E.cityPolitics(s,city).politics,initialPolitics+5);
  const enhanced=E.skillEffects(s,city,'production');
  assert(Math.abs(enhanced.find(e=>e.skillId==='hanshi'&&e.ruleId==='recruit').value-0.28)<1e-9);
  const equipmentRows=enhanced.filter(e=>e.skillId==='yanbaihu.juzhong'&&e.ruleId==='base');
  assert.deepEqual(equipmentRows.map(e=>e.equipmentId),['test_sword','test_horse']);
  assert(equipmentRows.every(e=>e.source==='equipment'));
  assert(Math.abs(require(path.join(tmp,'src/effects.js')).modify(100,'recruitment',equipmentRows)-130)<1e-9);
  assert.equal(enhanced.find(e=>e.skillId==='hanshi'&&e.ruleId==='support').value,90);
  E.tick(s,0.25);
  assert(E.skillEffects(s,city,'production').some(e=>e.skillId==='yanbaihu.juzhong'&&e.source==='equipment'));
  assert.equal(h.command,before.command);
  assert.equal(h.politics,before.politics);
  assert.equal(typeof rng,'number');
  E.validate(s);
  const loaded=JSON.parse(JSON.stringify(s));
  E.validate(loaded);
  const once=JSON.stringify(loaded);
  E.validate(loaded);
  assert.equal(JSON.stringify(loaded),once);
  assert.equal(E.heroEffectiveStats(loaded.heroes.find(h=>h.id==='liu')).command,before.command+10);
  for(const value of [{weapon:'missing'},{weapon:'test_horse'},{other:null},null,[]]){
    const bad=JSON.parse(JSON.stringify(s));bad.heroes.find(h=>h.id==='liu').equipment=value;
    assert.throws(()=>E.validate(bad));
  }
  fixtureEquip(equipment,h,'weapon',null,catalogue,s);
  const remaining=E.skillEffects(s,city,'production');
  assert(Math.abs(remaining.find(e=>e.skillId==='hanshi'&&e.ruleId==='recruit').value-0.23)<1e-9);
  assert.deepEqual(remaining.filter(e=>e.skillId==='yanbaihu.juzhong'&&e.ruleId==='base').map(e=>e.equipmentId),['test_horse']);
  fixtureEquip(equipment,h,'mount',null,catalogue,s);
  assert.deepEqual(E.heroEffectiveStats(h).command,before.command);
  assert.deepEqual(E.heroEffectiveStats(h).politics,before.politics);
  assert.equal(E.cityPolitics(s,city).politics,initialPolitics);
  assert.equal(E.skillEffects(s,city,'production').find(e=>e.skillId==='hanshi'&&e.ruleId==='recruit').value,0.2);
  assert(!E.skillEffects(s,city,'production').some(e=>e.skillId==='yanbaihu.juzhong'));
  delete h.equipment;
  E.validate(s);
  assert.equal(h.equipment,undefined);
  console.log('装备战局属性与存档专项通过');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
