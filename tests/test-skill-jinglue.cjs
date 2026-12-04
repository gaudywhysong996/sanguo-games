const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),skill='zhanghong.jingluejiangdong';
function fixture(govCity){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{zhanghong:[skill]})};vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;c.troops=100;}const chai=e.city(s,'chai');chai.owner='shu';chai.publicSupport=100;chai.rate=2;chai.grain=5000;const tpl=s.heroes.find(h=>h.id==='liu');const h={...copy(tpl),id:'zhanghong',name:'张纮',owner:'shu',city:govCity,command:50,might:40,intelligence:88,politics:90,army:null,transfer:null,retreat:null,injuryRemaining:0};s.heroes.push(h);h.politics=0;e.city(s,govCity).governor='zhanghong';return {e,s,h,chai};}
test('内政官本城税收+20%、产粮+25%',()=>{const f=fixture('chai');near(f.e.skillValue(f.s,f.chai,'production','moneyProduction',1),1.2);near(f.e.skillValue(f.s,f.chai,'production','grainProduction',1),1.25);});
test('附近有扬州城市时，本城及相邻扬州城市征兵+10%',()=>{
  const f=fixture('chai');const withAura=f.e.recruitmentRate(f.s,f.chai);
  f.h.city='jiangling';f.chai.governor=null;const without=f.e.recruitmentRate(f.s,f.chai);
  near(withAura/without,1.1);
  const g=fixture('changan');const base=g.e.recruitmentRate(g.s,g.chai);g.h.city='jiangling';g.chai.governor=null;g.e.city(g.s,'changan').governor=null;
  near(g.e.recruitmentRate(g.s,g.chai)/base,1);   // 无扬州附近 -> 无光环
});
test('schema 拒绝非法光环数值',()=>{const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[1].effects[0].stat='bad';assert.throws(()=>S.createRegistry([d]));});
console.log(`${passed} 经略江东 tests passed`);
