const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`),skill='guanping.fenshen';
function fixture(bind={guanping:[skill]}){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bind)};vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=5000;}const lead=s.heroes.find(h=>h.id==='liu');Object.assign(lead,{command:90,might:90,intelligence:90});const tpl=s.heroes.find(h=>h.id==='zhao');const dep={...copy(tpl),id:'guanping',name:'关平',owner:'shu',city:'jiangling',command:70,might:60,intelligence:60,politics:60,army:null,transfer:null,retreat:null,injuryRemaining:0};s.heroes.push(dep);assert(e.send(s,'jiangling','xiangyang',.4,'liu',['guanping']));return {e,s,a:s.armies[0],lead,dep,c:e.city(s,'xiangyang')};}
function frame(f,seconds=10,damage=1){const fr=f.e.injuryFrame(f.s);f.e.injuryContact(f.s,fr,f.a,seconds);f.e.injuryDamage(f.s,fr,f.a,f.c,damage);return fr;}
test('副将关平代主将受伤并给本队普攻减伤15%持续15秒',()=>{
  const f=fixture();assert.equal(f.e.injurySource(f.s,f.a).hero,'liu');            // 主将本会成为受伤对象
  f.e.settleInjuries(f.s,frame(f),10,()=>0);
  assert.equal(f.dep.injuryRemaining,120);assert.equal(f.lead.injuryRemaining,0);  // 换成关平受伤
  near(f.e.skillValue(f.s,f.a,'damage','damageTaken',1,{damageKind:'normal',opponent:f.c}),.85);
});
test('关平已受伤后不再代伤；未绑定技能则主将照常受伤',()=>{
  const f=fixture();f.e.settleInjuries(f.s,frame(f),10,()=>0);assert.equal(f.dep.injuryRemaining,120);
  f.e.settleInjuries(f.s,frame(f),10,()=>0);assert.equal(f.lead.injuryRemaining,120);   // 关平已伤 -> 主将受伤
  const g=fixture({});g.e.settleInjuries(g.s,frame(g),10,()=>0);assert.equal(g.lead.injuryRemaining,120);assert.equal(g.dep.injuryRemaining,0);
});
test('schema 拒绝缺修正或无时长的代伤',()=>{
  for(const ch of [d=>d.rules[0].effects[0].modifiers=[],d=>d.rules[0].effects[0].duration=0,d=>d.rules[0].effects[0].kind='modifier']){const d=copy(S.registry.byId[skill]);delete d.effects;ch(d);assert.throws(()=>S.createRegistry([d]));}
});
console.log(`${passed} 奋身 tests passed`);
