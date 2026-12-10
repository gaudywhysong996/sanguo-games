const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills');
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),skill='s_lvbu.feijiangwushuang';
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(role='commander'){
  const ctx=vm.createContext({console,structuredClone}),defs=S.registry.list.map(({effects,when,condition,...d})=>copy(d));
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(defs,role==='deputy'?{zhao:[skill]}:{liu:[skill]})};
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceCombatSkills,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),c=e.city(s,'jiangling'),h=s.heroes.find(h=>h.id==='liu'),d=s.heroes.find(h=>h.id==='zhao');
  for(const city of s.cities){city.governor=null;city.grain=city.money=10000;city.rate=city.grainRate=city.moneyRate=0;}
  d.city=c.id;assert(e.send(s,c.id,'xiangyang',.4,h.id,role==='deputy'?[d.id]:[]));const a=s.armies[0];
  assert(e.send(s,'xiangyang',c.id,.3,'xia'));const b=s.armies.at(-1);for(const u of [a,b]){u.progress=.5;u.fighting=true;}a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,a,b};
}
const step=(f,seconds=.25,battle='field')=>f.e.advanceCombatSkills(f.s,f.a,battle?seconds:0,seconds,battle,f.b);
test('commander receives movement, normal damage and continuous surrender only',()=>{for(const role of ['commander','deputy']){const f=fixture(role);near(f.e.skillValue(f.s,f.a,'movement','movementSpeed',1),role==='commander'?1.25:1);near(f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'normal'}),role==='commander'?120:100);assert.equal(f.e.hasStatus(f.s,f.a,'acceptSurrender'),role==='commander');}});
test('field and siege share entry and periodic pierce with five second reset',()=>{for(const battle of ['field','siege']){const f=fixture();step(f,.25,battle);near(f.a.statuses.find(x=>x.type==='pierce').expiresAt,15);f.s.time=20;step(f,19.75,battle);near(f.a.statuses.find(x=>x.type==='pierce').expiresAt,30);step(f,5,null);f.s.time=25;step(f,.25,battle);near(f.a.statuses.find(x=>x.type==='pierce').expiresAt,40);}});
test('personal defeat restores morale and wounded and obeys healing block',()=>{for(const blocked of [false,true]){const f=fixture();f.a.morale=70;f.a.wounded=100;const before=f.a.troops;if(blocked)f.e.applyNamedStatus(f.s,f.a,'healBlock',20);f.b.troops=1;f.e.settleHits(f.s,[{a:f.a,b:f.b,amount:2,normal:false}],null);near(f.a.morale,80);near(f.a.troops,before+(blocked?0:30));}});
test('strict threshold grants 120 shield and 12 second reduction once per sortie',()=>{const f=fixture();const n=f.a.sortieTroops;f.a.troops=n/2;step(f);assert(!f.e.hasStatus(f.s,f.a,'shield'));f.a.troops=n/2-1;step(f);const shield=f.a.statuses.find(x=>x.type==='shield');assert(shield);near(shield.shield,120);assert.equal(shield.until,'sortieEnd');near(f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),85);f.s.time=13;near(f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),100);f.a.troops=n;step(f);f.a.troops=1;step(f);assert.equal(f.a.statuses.filter(x=>x.type==='shield').length,1);});
test('old saves without departure baseline never infer a threshold and repeated validation is stable',()=>{const f=fixture();delete f.a.sortieTroops;f.a.troops=1;const s=f.e.validate(copy(f.s));f.e.advanceCombatSkills(s,s.armies[0],.25,.25,'field',s.armies[1]);assert(!f.e.hasStatus(s,s.armies[0],'shield'));const v=JSON.stringify(s);f.e.validate(s);assert.equal(JSON.stringify(s),v);});
test('low strength outside battle triggers and respects an existing larger shield',()=>{const f=fixture();f.e.applyNamedStatus(f.s,f.a,'shield',30,f.a,{shieldAmount:180});f.a.fighting=false;f.a.troops=f.a.sortieTroops/2-1;step(f,.25,null);const shield=f.a.statuses.find(x=>x.type==='shield');near(shield.shield,180);near(f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'}),85);});
test('field duel accepts the special general',()=>{const engine=require('../src/engine');const s=engine.fieldDuel.create([{hero:'s_lvbu',troops:200},{hero:'lvbu',troops:200}],123);assert(s.heroes.find(h=>h.id==='s_lvbu'&&h.might===105));});
console.log(`${passed} 飞将无双 tests passed`);
