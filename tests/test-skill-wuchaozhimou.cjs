const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),skill='xuyou.wuchaozhimou';
function fixture(){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{zhuge:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={receiveArmy,advanceCombatSkills,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),c=e.city(s,'jiangling'),h=s.heroes.find(h=>h.id==='zhuge');for(const city of s.cities){city.governor=null;city.grain=city.money=10000;city.rate=city.grainRate=city.moneyRate=0;}Object.assign(h,{owner:'shu',city:c.id,army:null,transfer:null});c.troops=1000;assert(e.send(s,c.id,'xiangyang',.3,'liu',[],null,false,[{heroId:h.id,skillId:skill}]));const a=s.armies[0];return {e,s,c,h,a};}
function fight(f,battle){f.e.advanceCombatSkills(f.s,f.a,.25,.25,battle,f.e.city(f.s,'xiangyang'));}
test('乌巢奇谋 triggers only on first siege: own stores burn twelve, garrison starves and wearies twenty',()=>{
  const f=fixture(),c=f.e.city(f.s,'xiangyang');
  fight(f,'field');assert(!f.e.hasStatus(f.s,f.a,'burnStores'));assert.equal(f.a.councilTasks[0].triggeredAt,null);
  f.s.time=30;fight(f,'siege');
  assert(f.e.hasStatus(f.s,f.a,'burnStores'));near(f.a.statuses.find(x=>x.type==='burnStores').expiresAt,42);
  assert(f.e.hasStatus(f.s,c,'starvation'));assert(f.e.hasStatus(f.s,c,'fatigue'));
  near(c.statuses.find(x=>x.type==='starvation').expiresAt,50);near(c.statuses.find(x=>x.type==='fatigue').expiresAt,50);
  assert.equal(f.a.councilTasks[0].triggeredAt,30);
});
test('one task only, releases on entry and survives reload without replay',()=>{
  const f=fixture();fight(f,'siege');assert.equal(f.a.councilTasks[0].triggeredAt,0);
  f.s.time=12;fight(f,'siege');assert(!f.e.hasStatus(f.s,f.a,'burnStores'));
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  assert.equal(loaded.armies[0].councilTasks[0].triggeredAt,0);
});
test('schema rejects unknown follow-up hooks and non-negative target statuses',()=>{
  for(const change of [d=>d.rules[0].effects[0].followUp.on='everySiege',d=>d.rules[0].effects[0].followUp.targetStatuses=[{type:'starvation',duration:0}],d=>d.rules[0].effects[0].followUp.targetStatuses='x',d=>d.rules[0].effects[0].followUp.targetStatuses=[{type:'starvation'}]]){const d=copy(S.registry.byId[skill]);delete d.effects;change(d);assert.throws(()=>S.createRegistry([d]));}
});
console.log(`${passed} 乌巢奇谋 council tests passed`);
