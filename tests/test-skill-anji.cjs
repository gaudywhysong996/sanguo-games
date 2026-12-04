const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x));
function fixture(bind={liu:['zhugejin.anji']}){
  const ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bind)};
  vm.runInContext(readBrowserSource('engine.js'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);
  for(const c of s.cities){c.rate=0;c.troops=100;c.grain=10000;}
  return {e,s};
}
function run(withSkill,deputy){
  const f=fixture(withSkill?(deputy?{zhao:['zhugejin.anji']}:{liu:['zhugejin.anji']}):{});
  if(deputy)f.s.heroes.find(h=>h.id==='zhao').city='jiangling';
  const t=f.e.city(f.s,'xiangyang');t.troops=0;t.publicSupport=50;t.governor=null;
  assert(f.e.send(f.s,'jiangling','xiangyang',.5,deputy?'liu':'liu',deputy?['zhao']:[]));
  f.s.armies.find(a=>a.owner==='shu').progress=1;f.e.tick(f.s,.25);
  return {f,t,support:t.publicSupport,recovery:Math.round(t.recoveryUntil-f.s.time),owner:t.owner};
}
test('安辑 clears the capture recovery window and restores fifteen public support',()=>{
  const a=run(true);assert.equal(a.owner,'shu');assert.equal(a.recovery,0);assert.equal(a.support,55);
  const b=run(false);assert.equal(b.owner,'shu');assert.equal(b.recovery,45);assert.equal(b.support,40);
});
test('support restore respects the 100 cap and does not re-run on reload',()=>{
  const f=fixture(),t=f.e.city(f.s,'xiangyang');t.troops=0;t.publicSupport=100;t.governor=null;
  assert(f.e.send(f.s,'jiangling','xiangyang',.5,'liu'));f.s.armies.find(a=>a.owner==='shu').progress=1;f.e.tick(f.s,.25);
  assert.equal(t.publicSupport,100);
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  assert.equal(loaded.cities.find(c=>c.id==='xiangyang').publicSupport,100);
});
test('a deputy officer also triggers the capture effect',()=>{
  const r=run(true,true);assert.equal(r.owner,'shu');assert.equal(r.recovery,0);assert.equal(r.support,55);
});
test('captureSupport amount is validated',()=>{
  for(const amount of [0,111,'x',NaN]){const d=copy(S.registry.byId['zhugejin.anji']);delete d.effects;d.rules[0].effects[1].amount=amount;assert.throws(()=>S.createRegistry([d]));}
  const d=copy(S.registry.byId['zhugejin.anji']);delete d.effects;d.rules[0].effects[1].kind='modifier';assert.throws(()=>S.createRegistry([d]));
});
console.log(`${passed} 安辑 capture tests passed`);
