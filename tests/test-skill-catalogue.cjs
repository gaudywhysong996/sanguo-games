const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js'),P=require('../data/skill-specifications.json');
const clear=P.skills.filter(s=>s.implementation.status==='enabled'),partial=P.skills.filter(s=>s.implementation.status==='partial'),matched=new Set();
for(const s of [...clear,...partial]){const ids=S.registry.bindings[s.heroId]??[],def=ids.map(id=>S.registry.byId[id]).find(d=>d.name===s.name);assert(def,`${s.id} missing`);assert(!matched.has(def.id),`${s.id} reused identity`);matched.add(def.id);}
assert.equal(clear.length,P.counts.enabled);assert.equal(S.registry.list.length,clear.length+partial.length);assert(S.registry.list.every(d=>matched.has(d.id)));assert.equal(Object.keys(S.registry.bindings).length,new Set(P.skills.filter(s=>s.implementation.status!=='not_enabled').map(s=>s.heroId)).size);
for(const s of clear)assert(s.openIssues.every(i=>i.resolution?.status==='resolved'),`${s.id} has unresolved local issues`);
const definitions=S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d))),scripts=['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'].map(f=>new vm.Script(readBrowserSource(f),{filename:f})),engine=new vm.Script(readBrowserSource('engine.js'),{filename:'engine.js'});
// Legacy partial skills retain hero-specific save contracts and are covered by test-hero-skills.
const simulated=[...clear,...partial.filter(s=>s.implementation.runtimeId)].map(s=>S.registry.bindings[s.heroId].find(id=>S.registry.byId[id].name===s.name));
for(const id of simulated){
 const registry=S.createRegistry(definitions,{liu:[id]}),ctx=vm.createContext({console,structuredClone});for(const script of scripts)script.runInContext(ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};engine.runInContext(ctx);const e=ctx.GameEngine;
 for(const mode of ['field','city']){
  const s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=8;const c=e.city(s,'jiangling');for(const city of s.cities){city.grain=10000;city.money=10000;city.rate=city.grainRate=city.moneyRate=0;}c.governor='liu';
  if(mode==='field'){assert(e.send(s,c.id,'xiangyang',.4,'liu'));assert(e.send(s,'xiangyang',c.id,.3,'xia'));for(const a of s.armies){a.progress=.5;a.troops=10000;a.wounded=100;a.cavalry=3000;a.archers=3000;}}
  else{assert(e.send(s,'xiangyang',c.id,.3,'xia'));s.armies[0].progress=1;s.armies[0].troops=10000;c.troops=10000;c.wounded=100;c.durability=e.cityMaxDurability(c,s)*.4;}
  for(let i=0;i<48;i++){s.aiClock=0;e.tick(s,.25);}
  for(const action of e.listSkillActions(s,'liu')){const target=e.listSkillTargets(s,'liu',action.id).find(t=>t.quote.ok);if(target)e.castSkill(s,'liu',action.id,target.id);}
  const loaded=e.validate(JSON.parse(JSON.stringify(s))),snapshot=JSON.stringify(loaded);e.validate(loaded);assert.equal(JSON.stringify(loaded),snapshot,`${id} ${mode} repeated load`);
  e.tick(loaded,.25);e.validate(JSON.parse(JSON.stringify(loaded)));
 }
}
console.log(`PASS ${clear.length} complete and ${partial.length} partial skills have distinct bindings; ${simulated.length*2} field/city simulations and save reloads passed`);
