const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),skill='yujin.yizhong';
function fixture(bind={liu:[skill]}){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bind)};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}e.city(s,'jiangling').troops=1000;assert(e.send(s,'jiangling','xiangyang',.4,'liu'));return {e,s,a:s.armies[0]};}
test('整军常驻、交战固志、交战士气扣除降低60%',()=>{
  const f=fixture();f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'regroup'));assert(!f.e.hasStatus(f.s,f.a,'resolve'));
  f.a.fighting=true;f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'resolve'));
  near(f.e.skillValue(f.s,f.a,'morale','moraleLoss',1),0.4);
  f.a.fighting=false;f.e.syncSkillStatuses(f.s,f.a);assert(!f.e.hasStatus(f.s,f.a,'resolve'));
  const g=fixture({});near(g.e.skillValue(g.s,g.a,'morale','moraleLoss',1),1);
});
test('连续脱战5秒后每秒恢复2点士气，最高100',()=>{
  const f=fixture();f.e.changeMorale(f.s,f.a,-30);
  for(let i=0;i<24;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);   // 6s idle -> idle clock full
  const m1=f.a.morale;for(let i=0;i<8;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);near(f.a.morale,m1+4);
  for(let i=0;i<400;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);assert(f.a.morale<=100);
  const g=fixture({});g.e.changeMorale(g.s,g.a,-30);const g0=g.a.morale;for(let i=0;i<40;i++)g.e.advanceCombatSkills(g.s,g.a,0,.25,null);near(g.a.morale,g0);
});
test('schema 拒绝非交战周期与非法恢复',()=>{
  const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[4].trigger={};assert.throws(()=>S.createRegistry([d]));
  const e2=copy(S.registry.byId[skill]);delete e2.effects;e2.rules[4].effects[0].amount=0;assert.throws(()=>S.createRegistry([e2]));
});
console.log(`${passed} 毅重 tests passed`);
