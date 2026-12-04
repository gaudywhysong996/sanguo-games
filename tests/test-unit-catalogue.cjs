const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const U=require('../src/units.js'),T=require('../src/technologies.js'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
test('unit definitions are immutable, uniquely keyed and separated by runtime status',()=>{
  assert.equal(new Set(U.definitions.map(t=>t.id)).size,U.definitions.length);assert.equal(E.unitCatalogue,U);
  assert.deepEqual(U.configurable.map(t=>t.id),['cavalry','archers','shields']);assert.equal(U.persisted.length,11);
  assert.equal(T.units.yellowFollowers,U.byId.yellowFollowers);assert(U.persisted.includes(U.byId.yellowFollowers));assert(U.persisted.filter(t=>t.runtimeReady).length===6);
  for(const t of U.definitions){assert(Object.isFrozen(t));assert(Object.isFrozen(t.effects));assert(t.attachmentCost>=0);}
  assert(Object.isFrozen(U.byId.cavalry.terrain.blocked));assert.equal(U.byId.yellowFollowers.effects.attack,-.2);assert.equal(U.byId.yellowFollowers.effects.taken,.1);
});
test('data-driven effects preserve legacy and modern formulas across terrain and mixed fractions',()=>{
  for(const terrain of [null,...['plain','hill','mountain','gorge'].flatMap(terrainId=>[null,'river','majorRiver'].map(waterType=>({terrainId,waterType})))])for(const scale of [0,.25,.73,1]){
    const u={troops:400,veterans:40*scale,elites:40*scale,cavalry:80*scale,archers:80*scale,shields:80*scale},n=u.troops,v=u.veterans/n,e=u.elites/n,c=u.cavalry/n,a=u.archers/n,d=u.shields/n;
    const mountain=terrain&&['mountain','gorge'].includes(terrain.terrainId),ranged=mountain?.5:1,mobile=!!terrain&&!mountain&&!terrain.waterType;
    const old={attack:1+.3*v+.6*e+.5*a*ranged,taken:1-.15*v-.3*e-.3*d+.2*a*ranged,vulnerability:.2*a*ranged,speed:1+(mobile?.3*c:0),charge:1+(mobile?.6*c:0)},now=E.attachmentEffects(u,terrain);
    for(const key of Object.keys(old))assert(Math.abs(now[key]-old[key])<1e-12,key);
  }
});
test('catalogue fees and modifiers actually drive the engine rather than decorative copies',()=>{
  const context={console};vm.createContext(context);
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  const altered=structuredClone(U.byId.cavalry);altered.attachmentCost=7;altered.effects.speed=.8;
  context.UnitCatalogue={...U,byId:{...U.byId,cavalry:altered},persisted:U.persisted.map(t=>t.id==='cavalry'?altered:t),configurable:U.configurable.map(t=>t.id==='cavalry'?altered:t)};
  for(const f of ['technologies.js','engine.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  const e=context.GameEngine,s=e.createGame();for(const c of s.cities){c.money=10000;c.grain=10000;}
  const q=e.previewExpedition(s,'jiangling',.4,'liu',{cavalry:100,archers:0,shields:0});assert(q.ok);assert.equal(q.trainingCost,700);assert.equal(e.attachmentEffects(q,{terrainId:'plain'}).speed,1.2);
});
test('new games and v20 round trips initialize runtime unit ledgers without granting troops',()=>{
  const s=E.createGame();assert(s.cities.every(c=>c.yellowFollowers===0&&c.flyingBears===0&&c.imperialGuards===0&&c.xiliangCavalry===0&&c.bingzhouVeterans===0));
  for(const c of s.cities)for(const t of U.configurable){assert.equal(c[t.countField],0);assert.equal(c[t.woundedField],0);}
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
});
console.log(`${passed} unit catalogue tests passed`);
