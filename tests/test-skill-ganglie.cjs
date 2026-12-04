const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),skill='xia.ganglie';
function fixture(extra=[]){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{liu:[skill,...extra]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,combatHit,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}e.city(s,'jiangling').troops=1000;assert(e.send(s,'jiangling','xiangyang',.4,'liu'));const a=s.armies.at(-1);assert(e.send(s,'xiangyang','jiangling',.4,'xia'));const b=s.armies.at(-1);a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;a.progress=b.progress=.5;for(const x of [a,b])x.effectBattle={joinedAt:0,ambushUsed:false,intercepted:[],chargeUsed:false};return {e,s,a,b};}
const hit=f=>f.e.settleHits(f.s,[f.e.combatHit(f.s,f.b,f.a,0,true)],null);   // b normal-attacks a
test('刚烈 returns thirty percent of the actual loss to the attacker as true damage',()=>{
  const f=fixture(),bBefore=f.b.troops,aBefore=f.a.troops;hit(f);
  const loss=aBefore-f.a.troops;assert(loss>0);near(bBefore-f.b.troops,loss*.3);
});
test('true reflection ignores the receiver damage-reduction statuses and does not recurse',()=>{
  const f=fixture();f.e.applyNamedStatus(f.s,f.b,'insightGuard',30);const bBefore=f.b.troops,aBefore=f.a.troops;hit(f);
  near(bBefore-f.b.troops,(aBefore-f.a.troops)*.3);   // 洞察减伤不削减真实反伤
});
test('no reflection while not engaged',()=>{
  const f=fixture();f.a.fighting=f.b.fighting=false;const bBefore=f.b.troops;hit(f);assert.equal(f.b.troops,bBefore);
});
test('save reload keeps the rule and schema rejects a bad ratio or hook',()=>{
  const f=fixture();hit(f);const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  for(const ratio of [0,-1,1.5,'x']){const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[0].effects[0].ratio=ratio;assert.throws(()=>S.createRegistry([d]));}
  const e2=copy(S.registry.byId[skill]);delete e2.effects;e2.rules[0].hook='afterDamage';assert.throws(()=>S.createRegistry([e2]));
});
console.log(`${passed} 刚烈 reflection tests passed`);
