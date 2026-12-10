const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({console,structuredClone});
for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={addWeiwu:battleEvents.addWeiwu,stealCaoStats:battleEvents.stealCaoStats,'),ctx);
const E=ctx.GameEngine;let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)},near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function fixture(){
  const s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(x=>x.id==='liu');h.id='s_cao';h.command=100;h.intelligence=100;
  for(const c of s.cities){c.governor=null;c.grain=10000;c.troops=3000;}
  assert(E.send(s,'jiangling','xiangyang',.3,'s_cao'));assert(E.send(s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {s,a,b};
}
test('weiwu stacks at most five and refreshes its own expiry',()=>{
  const {s,a}=fixture();for(let i=1;i<=6;i++){s.time=i;assert(E.addWeiwu(s,a));assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,Math.min(i,5));assert.equal(a.statuses.find(x=>x.type==='weiwu').expiresAt,i+20);}
});
test('stealing transfers effective stats and repeated steal does not compound',()=>{
  const {s,a,b}=fixture(),before=E.armyCombatStats(s,b),left=E.armyCombatStats(s,a);
  assert(E.stealCaoStats(s,a,b));const stolen=b.statuses.find(x=>x.type==='caoSteal');near(stolen.stealCommand,before.command*.15);near(stolen.stealIntelligence,before.intelligence*.15);
  near(E.armyCombatStats(s,b).command,before.command*.85);near(E.armyCombatStats(s,a).command,left.command+stolen.stealCommand);
  assert(E.stealCaoStats(s,a,b));const again=b.statuses.find(x=>x.type==='caoSteal');near(again.stealCommand,stolen.stealCommand);near(again.stealIntelligence,stolen.stealIntelligence);
  s.time=10;near(E.armyCombatStats(s,b).command,before.command);near(E.armyCombatStats(s,a).command,left.command);
});
test('immune, resisted or countered steal preserves an existing grant',()=>{
  for(const block of ['insight','counterScheme','longdan']){const {s,a,b}=fixture();assert(E.stealCaoStats(s,a,b));const snapshot=JSON.stringify(b.statuses.find(x=>x.type==='caoSteal'));const c={...b,id:'a3',statuses:[],hero:null,deputies:[]};s.armies.push(c);s.nextArmy=4;
    if(block==='longdan'){s.heroes.find(x=>x.id==='xia').id='zhao';c.hero='zhao';}else assert(E.applyNamedStatus(s,c,block,20));
    assert(!E.stealCaoStats(s,a,c));assert.equal(JSON.stringify(b.statuses.find(x=>x.type==='caoSteal')),snapshot);assert(!E.hasStatus(s,a,'caoSteal'));
  }
});
test('successful new target replaces previous steal and its removal releases the stolen attributes',()=>{
  const {s,a,b}=fixture(),c={...b,id:'a3',statuses:[],hero:null,deputies:[]};s.armies.push(c);s.nextArmy=4;
  const original=E.armyCombatStats(s,a);assert(E.stealCaoStats(s,a,b));assert(E.stealCaoStats(s,a,c));assert(!E.hasStatus(s,b,'caoSteal'));assert(E.hasStatus(s,c,'caoSteal'));
  c.statuses=c.statuses.filter(x=>x.type!=='caoSteal');near(E.armyCombatStats(s,a).command,original.command);near(E.armyCombatStats(s,a).intelligence,original.intelligence);
});
test('campaign save preserves both statuses and rejects corrupted values',()=>{
  const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));
  instance._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={addWeiwu:battleEvents.addWeiwu,stealCaoStats:battleEvents.stealCaoStats,'),file);
  const e=instance.exports,G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war,hero=s.heroes.find(x=>x.id==='s_cao');
  hero.owner='董卓';hero.city='luoyang';hero.arrival.status='affiliated';const c=e.city(s,'luoyang');c.troops=30000;c.grain=1e7;
  assert(e.send(s,'luoyang','hulao',.1,'s_cao'));const source=s.armies[0];
  const bHero=s.heroes.find(x=>x.owner==='马腾'&&x.city);const from=e.city(s,bHero.city);from.troops=30000;from.grain=1e7;const road=e.roadsFor(s).find(r=>r.includes(from.id));assert(road);assert(e.send(s,from.id,road.find(id=>id!==from.id),.1,bHero.id));const target=s.armies[1];
  const original=e.armyCombatStats(s,target);assert(e.addWeiwu(s,source));assert(e.stealCaoStats(s,source,target));
  // A save created before the balance change contains 10% snapshots; do not recompute them on load.
  const legacy=target.statuses.find(g=>g.type==='caoSteal');legacy.stealCommand=original.command*.1;legacy.stealIntelligence=original.intelligence*.1;
  const copy=x=>JSON.parse(JSON.stringify(x));const first=e.validate(copy(s));assert.deepEqual(copy(e.validate(copy(first))),copy(first));
  near(first.armies[1].statuses.find(g=>g.type==='caoSteal').stealCommand,original.command*.1);
  near(first.armies[1].statuses.find(g=>g.type==='caoSteal').stealIntelligence,original.intelligence*.1);
  const renewed=copy(first);renewed.time=10;near(e.armyCombatStats(renewed,renewed.armies[1]).command,original.command);
  assert(e.stealCaoStats(renewed,renewed.armies[0],renewed.armies[1]));near(renewed.armies[1].statuses.find(g=>g.type==='caoSteal').stealCommand,original.command*.15);near(renewed.armies[1].statuses.find(g=>g.type==='caoSteal').stealIntelligence,original.intelligence*.15);
  for(const change of [x=>x.armies[0].statuses.find(g=>g.type==='weiwu').stacks=6,x=>x.armies[1].statuses.find(g=>g.type==='caoSteal').stealCommand=-1,x=>x.armies[1].statuses.find(g=>g.type==='caoSteal').sourceUnitId='a999']){const invalid=copy(first);change(invalid);assert.throws(()=>e.validate(invalid));}
});
console.log(`${passed} god Cao Cao status tests passed`);
