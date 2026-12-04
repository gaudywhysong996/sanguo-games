const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),skill='yuanshang.huimajian';
function fixture(extra=[]){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{liu:[skill,...extra]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,combatHit,advanceCombatSkills,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}e.city(s,'jiangling').troops=1000;assert(e.send(s,'jiangling','xiangyang',.4,'liu'));const a=s.armies.at(-1);assert(e.send(s,'xiangyang','jiangling',.4,'xia'));const b=s.armies.at(-1);a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;a.progress=b.progress=.5;for(const x of [a,b])x.effectBattle={joinedAt:0,ambushUsed:false,intercepted:[],chargeUsed:false};return {e,s,a,b};}
const hit=f=>f.e.settleHits(f.s,[f.e.combatHit(f.s,f.b,f.a,0,true)],null);   // b normal-attacks a
const row=f=>f.a.skillEvents.rules.find(x=>x.skillId===skill);
test('回马箭 does not add retaliation damage to the owner’s outgoing ordinary attacks',()=>{
  const f=fixture(),before=f.b.troops,attack=f.e.combatHit(f.s,f.a,f.b,0,true);
  f.e.settleHits(f.s,[attack],null);
  near(before-f.b.troops,attack.amount);
});
test('回马箭 after five received hits deals thirty percent might damage and disarms the last attacker',()=>{
  const f=fixture(),before=f.b.troops;for(let i=0;i<4;i++){hit(f);assert(!f.e.hasStatus(f.s,f.b,'disarm'));}
  hit(f);near(before-f.b.troops,f.e.armyCombatStats(f.s,f.a).might*.3);assert(f.e.hasStatus(f.s,f.b,'disarm'));
  assert.equal(f.s.heroes.find(h=>h.id==='liu').skillCooldowns.readyAt[skill],20);
});
test('the counter clears after five disengaged seconds and cooldown blocks recounting',()=>{
  const f=fixture();for(let i=0;i<3;i++)hit(f);assert.equal(row(f).attackCount,3);
  f.a.fighting=false;f.a.fieldTarget=null;f.e.advanceCombatSkills(f.s,f.a,0,.25,null);assert.equal(row(f).attackCount,3);
  for(let i=0;i<20;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);assert.equal(row(f).attackCount,0);
  f.a.fighting=true;f.a.fieldTarget=f.b.id;f.s.time=25;for(let i=0;i<5;i++)hit(f);assert(f.e.hasStatus(f.s,f.b,'disarm'));
});
test('save reload keeps the rule and schema rejects a bad configuration',()=>{
  const f=fixture();for(let i=0;i<5;i++)hit(f);const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  const bad1=copy(S.registry.byId[skill]);delete bad1.effects;bad1.rules[0].trigger.everyHits=0;assert.throws(()=>S.createRegistry([bad1]));
  const bad2=copy(S.registry.byId[skill]);delete bad2.effects;bad2.rules[0].hook='afterDamage';assert.throws(()=>S.createRegistry([bad2]));
});
console.log(`${passed} 回马箭 tests passed`);
