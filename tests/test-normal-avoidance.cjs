const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const U=require('../src/units.js');
function blockEngine(chance=.15){const ctx={console};vm.createContext(ctx);for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx,{filename:f});const shield={...U.byId.shields,effects:{...U.byId.shields.effects,blockChance:chance}};ctx.UnitCatalogue={...U,persisted:U.persisted.map(t=>t.id==='shields'?shield:t)};vm.runInContext(readBrowserSource('engine.js'),ctx);return ctx.GameEngine;}
function missEngine(chance=.08,blockChance=0){const ctx={console};vm.createContext(ctx);for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx,{filename:f});const shield={...U.byId.shields,effects:{...U.byId.shields.effects,missChance:chance,blockChance}};ctx.UnitCatalogue={...U,persisted:U.persisted.map(t=>t.id==='shields'?shield:t)};vm.runInContext(readBrowserSource('engine.js'),ctx);return ctx.GameEngine;}
const unit=(owner,shields=0)=>({owner,troops:400,morale:100,hero:null,deputies:[],shields,from:'jiangling',to:'xiangyang',progress:.5});
function runSection(label,cases){
  let passed=0,failed=0;
  console.log(`== ${label} ==`);
  for(const [name,fn] of cases){
    try{fn();passed++;console.log('PASS '+name);}
    catch(e){failed++;console.error('FAIL '+name+'\n'+(e&&e.stack?e.stack:String(e)));}
  }
  console.log(`${passed} normal ${label} tests passed`);
  return {passed,failed};
}
function blockSection(){
  return runSection('block',[
    ['15% block scales by troop share and clamps',()=>{const E=blockEngine();assert.equal(E.normalBlockChance(unit('wei',400)),.15);assert.equal(E.normalBlockChance(unit('wei',200)),.075);assert.equal(E.normalBlockChance(unit('wei')),0);assert.equal(E.normalBlockChance({...unit('wei',400),troops:0}),0);assert.equal(blockEngine(2).normalBlockChance(unit('wei',400)),1);}],
    ['strict chance boundary blocks only the incoming normal attack',()=>{const E=blockEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei',400);const blocked=E.losses(s,a,b,0,0,()=>.149);assert.equal(blocked.b,0);assert(blocked.a>0);assert(E.losses(s,a,b,0,0,()=>.15).b>0);}],
    ['terrain, siege armor and pierce do not disable block',()=>{const E=blockEngine(),s=E.createGame();for(const road of [['jiangling','xiangyang'],['hanzhong','changan'],['jiangling','changsha']]){const a={...unit('shu'),from:road[0],to:road[1]},b={...unit('wei',400),from:road[0],to:road[1]};s.armies=[a,b];assert(E.applyNamedStatus(s,a,'pierce',10,a));assert.equal(E.losses(s,a,b,0,0,()=>0).b,0);}assert.equal(E.losses(s,unit('shu'),{...unit('wei',400),defense:.3},0,.3,()=>0).b,0);}],
    ['zero block does not consume random numbers; direct loss bypasses block',()=>{const E=blockEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei');let count=0;E.losses(s,a,b,0,0,()=>{count++;return 1;});assert.equal(count,0);b.shields=400;s.armies=[a,b];E.dealTroopLoss(s,b,10);assert.equal(b.troops,390);}],
    ['blocked first strike still permits separately blocked double strike',()=>{const E=blockEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei',400);s.armies=[a,b];assert(E.applyNamedStatus(s,a,'doubleStrike',10,a));const rolls=[0,0,1];const result=E.losses(s,a,b,0,0,()=>rolls.shift()??1);assert(result.b>0);assert.equal(rolls.length,0);}],
    ['real field settlement preserves shield and wounds but spends first charge',()=>{const E=blockEngine(1),s=E.createGame();for(const c of s.cities){c.money=10000;c.grain=10000;}assert(E.send(s,'jiangling','xiangyang',.5,null,[],{cavalry:400,archers:0,shields:0}));const a=s.armies[0];a.progress=.5;const b={...JSON.parse(JSON.stringify(a)),id:'block-target',owner:'wei',from:a.to,to:a.from,cavalry:0,shields:400};delete b.march;s.armies.push(b);assert(E.applyNamedStatus(s,b,'shield',20,b));const shield=b.statuses.find(e=>e.type==='shield').shield;E.tick(s,1);assert.equal(b.troops,400);assert.equal(b.wounded,0);assert.equal(b.statuses.find(e=>e.type==='shield').shield,shield);assert(a.effectBattle.chargeUsed);}],
    ['runtime cavalry remains locked until researched and existing games keep zero block',()=>{const E=require('../src/engine.js'),s=E.createGame();assert.equal(U.byId.xiliangCavalry.effects.blockChance,.15);assert(U.persisted.includes(U.byId.xiliangCavalry));assert.equal(U.byId.xiliangCavalry.runtimeReady,true);assert(s.cities.every(c=>E.normalBlockChance(c)===0));assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);}]
  ]);
}
function missSection(){
  return runSection('miss',[
    ['8% miss scales by troop share and clamps',()=>{const E=missEngine();assert.equal(E.normalMissChance(unit('wei',400)),.08);assert.equal(E.normalMissChance(unit('wei',200)),.04);assert.equal(E.normalMissChance(unit('wei')),0);assert.equal(E.normalMissChance({...unit('wei',400),troops:0}),0);assert.equal(missEngine(2).normalMissChance(unit('wei',400)),1);}],
    ['strict chance boundary misses only the incoming normal attack',()=>{const E=missEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei',400);const missed=E.losses(s,a,b,0,0,()=>.079);assert.equal(missed.b,0);assert(missed.a>0);assert(E.losses(s,a,b,0,0,()=>.08).b>0);}],
    ['terrain, siege armor and pierce do not disable miss',()=>{const E=missEngine(),s=E.createGame();for(const road of [['jiangling','xiangyang'],['hanzhong','changan'],['jiangling','changsha']]){const a={...unit('shu'),from:road[0],to:road[1]},b={...unit('wei',400),from:road[0],to:road[1]};s.armies=[a,b];assert(E.applyNamedStatus(s,a,'pierce',10,a));assert.equal(E.losses(s,a,b,0,0,()=>0).b,0);}assert.equal(E.losses(s,unit('shu'),{...unit('wei',400),defense:.3},0,.3,()=>0).b,0);}],
    ['zero miss does not consume random numbers; direct loss bypasses miss',()=>{const E=missEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei');let count=0;E.losses(s,a,b,0,0,()=>{count++;return 1;});assert.equal(count,0);b.shields=400;s.armies=[a,b];E.dealTroopLoss(s,b,10);assert.equal(b.troops,390);}],
    ['missed first strike still permits separately missed double strike',()=>{const E=missEngine(),s=E.createGame(),a=unit('shu'),b=unit('wei',400);s.armies=[a,b];assert(E.applyNamedStatus(s,a,'doubleStrike',10,a));const rolls=[0,0,1];const result=E.losses(s,a,b,0,0,()=>rolls.shift()??1);assert(result.b>0);assert.equal(rolls.length,0);}],
    ['real field settlement preserves shield and wounds but spends first charge',()=>{const E=missEngine(1),s=E.createGame();for(const c of s.cities){c.money=10000;c.grain=10000;}assert(E.send(s,'jiangling','xiangyang',.5,null,[],{cavalry:400,archers:0,shields:0}));const a=s.armies[0];a.progress=.5;const b={...JSON.parse(JSON.stringify(a)),id:'miss-target',owner:'wei',from:a.to,to:a.from,cavalry:0,shields:400};delete b.march;s.armies.push(b);assert(E.applyNamedStatus(s,b,'shield',20,b));const shield=b.statuses.find(e=>e.type==='shield').shield;E.tick(s,1);assert.equal(b.troops,400);assert.equal(b.wounded,0);assert.equal(b.statuses.find(e=>e.type==='shield').shield,shield);assert(a.effectBattle.chargeUsed);}],
    ['white horse harassment is a runtime unit and existing games keep zero miss',()=>{const E=require('../src/engine.js'),s=E.createGame();assert.equal(U.byId.whiteHorse.effects.missChance,.08);assert(U.persisted.includes(U.byId.whiteHorse));assert(s.cities.every(c=>E.normalMissChance(c)===0));assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);}],
    ['miss resolves before block and skips its random roll',()=>{const E=missEngine(.05,.5),s=E.createGame(),a=unit('shu'),b=unit('wei',400);let calls=0;assert.equal(E.losses(s,a,b,0,0,()=>{calls++;return 0;}).b,0);assert.equal(calls,1);let rolls=[.05,.49];assert.equal(E.losses(s,a,b,0,0,()=>rolls.shift()??1).b,0);assert.equal(rolls.length,0);rolls=[.05,.5];assert(E.losses(s,a,b,0,0,()=>rolls.shift()??1).b>0);}]
  ]);
}
const sections={block:blockSection,miss:missSection};
const args=process.argv.slice(2).map(a=>a.replace(/^--/,''));
const unknown=args.filter(a=>!Object.hasOwn(sections,a));
if(unknown.length){
  console.error(`Unknown section "${unknown[0]}". Usage: node tests/test-normal-avoidance.cjs [${Object.keys(sections).join('|')}]`);
  process.exitCode=1;
}else{
  const names=args.length?Object.keys(sections).filter(k=>args.includes(k)):Object.keys(sections);
  let passed=0,failed=0;
  for(const name of names){
    try{const r=sections[name]();passed+=r.passed;failed+=r.failed;}
    catch(e){failed++;console.error(`FAIL ${name} section\n`+(e&&e.stack?e.stack:String(e)));}
  }
  console.log(`${passed} passed, ${failed} failed`);
  if(failed)process.exitCode=1;
}
