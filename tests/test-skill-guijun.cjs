const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),skill='liaohua.guijun';
function fixture(){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{liaohua:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={receiveArmy,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;c.troops=200;}e.city(s,'jiangling').troops=1000;const tpl=s.heroes.find(h=>h.id==='liu');const h={...copy(tpl),id:'liaohua',name:'廖化',owner:'shu',city:'jiangling',command:80,might:80,intelligence:70,politics:60,army:null,transfer:null,retreat:null,injuryRemaining:0};s.heroes.push(h);assert(e.send(s,'jiangling','xiangyang',.3,'liaohua'));const a=s.armies.at(-1);a.progress=.3;return {e,s,a,h};}
test('归军 redirects the army to a chosen own city, once per sortie',()=>{
  const f=fixture();const targets=f.e.listSkillTargets(f.s,'liaohua',skill);assert(targets.length);
  const t=targets[0];const q=f.e.quoteSkill(f.s,'liaohua',skill,t.id);assert(q.ok);
  assert(f.e.castSkill(f.s,'liaohua',skill,t.id).ok);
  assert.equal(f.a.march.destination,t.id);assert.equal(f.a.progress,0);assert(f.a.redirectMark);
  assert(!f.e.castSkill(f.s,'liaohua',skill,t.id).ok);   // 每次出征一次
});
test('归军 gives +50% march speed until arrival',()=>{
  const f=fixture();f.a.from='yongan';f.a.to='shangyong';const base=f.e.armyTravelTime(f.s,f.a);
  f.a.redirectMark={skillId:skill,ruleId:'cast',speed:.5,woundedRatio:.3};near(f.e.armyTravelTime(f.s,f.a),base/1.5);
});
test('归军 on arrival restores 30% of wounds into troops before merging',()=>{
  const f=fixture();const c=f.e.city(f.s,'yongan');const before=c.troops;
  f.a.from='jiangling';f.a.to='yongan';f.a.progress=1;f.a.troops=200;f.a.wounded=100;f.a.redirectMark={skillId:skill,ruleId:'cast',speed:.5,woundedRatio:.3};
  f.e.receiveArmy(f.s,f.a,c);near(c.troops,before+200+30);near(c.wounded,70);
});
test('schema 拒绝非法改向参数',()=>{for(const ch of [d=>d.rules[0].effects[0].speed=0,d=>d.rules[0].effects[0].woundedRatio=2,d=>d.rules[0].effects[0].kind='modifier']){const d=copy(S.registry.byId[skill]);delete d.effects;ch(d);assert.throws(()=>S.createRegistry([d]));}});
console.log(`${passed} 归军 tests passed`);
