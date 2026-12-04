const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(name,f)=>{f();passed++;console.log('PASS '+name)},copy=x=>JSON.parse(JSON.stringify(x)),skill='xuhuang.changquzhiru';
function fixture(role='commander'){
 const ctx=vm.createContext({console,structuredClone});for(const file of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(file),ctx);
 ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{[role==='deputy'?'zhao':'liu']:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,advanceReinforcementSkills,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);s.time=10;for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;c.troops=5000;}s.heroes.find(h=>h.id==='zhao').city='jiangling';
 return {e,s,role};
}
function send(f,from,to,hero=null,deputies=[]){assert(f.e.send(f.s,from,to,.1,hero,deputies));return f.s.armies.at(-1);}
function field(f){const ally=send(f,'jiangling','xiangyang'),b=send(f,'xiangyang','jiangling'),d=send(f,'xiangyang','jiangling'),a=send(f,'jiangling','xiangyang','liu',f.role==='deputy'?['zhao']:[]);f.s.time=20;for(const u of [ally,b,d,a]){u.progress=.5;u.fighting=true;u.fieldJoinedAt=u===a?20:10;u.fieldTarget=u.owner==='shu'?b.id:ally.id;}return {a,b,d,ally};}
const flanked=(f,u)=>f.e.hasStatus(f.s,u,'flanked');
const enter=(f,a,target)=>f.e.advanceCombatSkills(f.s,a,.25,.25,'field',target);
function relief(f,sameRoad=false){f.e.city(f.s,'jiangling').troops=500;for(const id of ['liu','zhao'])f.s.heroes.find(h=>h.id===id).city='yongan';const b=send(f,'xiangyang','jiangling'),d=send(f,'xiangyang','jiangling'),a=send(f,'yongan','jiangling','liu',f.role==='deputy'?['zhao']:[]);for(const u of [b,d,a])u.progress=1;if(sameRoad){b.from=d.from='yongan';}return {a,b,d,c:f.e.city(f.s,'jiangling')};}
test('main and deputy joining established own field battle affect all current enemies only',()=>{for(const role of ['commander','deputy']){const f=fixture(role),{a,b,d,ally}=field(f),far=send(f,'xiangyang','jiangling');far.progress=.1;enter(f,a,b);assert(flanked(f,b));assert(flanked(f,d));assert(!flanked(f,ally));assert(!flanked(f,far));assert.equal(b.statuses.find(x=>x.type==='flanked').expiresAt,40);const late=send(f,'xiangyang','jiangling');Object.assign(late,{progress:.5,fighting:true,fieldTarget:a.id,fieldJoinedAt:21});f.s.time=21;enter(f,a,late);assert(!flanked(f,late));assert.equal(b.statuses.find(x=>x.type==='flanked').expiresAt,40);}});
test('only a commander with a simultaneous own army flanks the current target on first contact',()=>{
  for(const mode of ['none','same','allied','deputy']){
    const f=fixture(mode==='deputy'?'deputy':'commander'),{a,b,d,ally}=field(f);
    ally.fieldJoinedAt=a.fieldJoinedAt;
    if(mode==='none')ally.fighting=false;
    if(mode==='allied'){ally.owner='wu';f.s.alliances=[['shu','wu']];f.s.allianceExpiresAt={'shu:wu':120};}
    enter(f,a,b);
    assert.equal(flanked(f,b),mode==='same');
    assert(!flanked(f,d));
    if(mode==='same'){
      assert.equal(b.statuses.find(x=>x.type==='flanked').expiresAt,32);
      const saved=f.e.validate(copy(f.s)),source=saved.armies.find(x=>x.id===a.id);
      assert(source.skillEvents.rules.find(r=>r.ruleId==='openingFlank').sortieUsed);
    }
  }
});
test('a solo first field battle uses the opening opportunity without blocking later reinforcement',()=>{
  const f=fixture(),{a,b,d,ally}=field(f);
  ally.fighting=false;
  enter(f,a,b);
  assert(!flanked(f,b));
  assert(a.skillEvents.rules.find(r=>r.ruleId==='openingFlank').sortieUsed);
  f.s.time=30;f.e.advanceCombatSkills(f.s,a,0,5,null);
  ally.fighting=true;
  ally.fieldJoinedAt=a.fieldJoinedAt=30;
  enter(f,a,b);
  assert(!flanked(f,b));
  f.s.time=40;f.e.advanceCombatSkills(f.s,a,0,5,null);
  a.fieldJoinedAt=40;
  enter(f,a,b);
  assert.equal(b.statuses.find(x=>x.type==='flanked').expiresAt,60);
  assert.equal(d.statuses.find(x=>x.type==='flanked').expiresAt,60);
});
test('real swept-road encounter fires after joining rather than on first normal attack',()=>{const f=fixture(),{a,b,d,ally}=field(f);for(const u of [a,b,d,ally]){delete u.fieldJoinedAt;delete u.fieldTarget;u.fighting=false;}a.progress=.2;a.camped=true;f.e.tick(f.s,.25);assert(!flanked(f,b));a.camped=false;a.progress=.499;f.e.tick(f.s,.25);assert(flanked(f,b));assert(flanked(f,d));f.e.validate(copy(f.s));});
test('actual friendly city entry supports every siege road before merging and clearing the source',()=>{for(const role of ['commander','deputy']){const f=fixture(role),{a,b,d,c}=relief(f);const late=send(f,'xiangyang','jiangling');late.progress=.1;f.e.tick(f.s,.25);assert(flanked(f,b));assert(flanked(f,d));assert(!flanked(f,late));b.troops=d.troops=0;f.e.tick(f.s,.25);assert.equal(f.s.heroes.find(h=>h.id==='liu').city,c.id);assert(!f.s.armies.includes(a));assert(!flanked(f,late));f.e.validate(copy(f.s));}});
test('interception at city gate triggers while still outside, then does not refresh for later enemies or entry',()=>{const f=fixture(),{a,b,d}=relief(f,true),otherRoad=send(f,'xiangyang','jiangling');otherRoad.progress=1;f.e.tick(f.s,.25);assert(a.fighting);assert.equal(f.s.heroes.find(h=>h.id==='liu').army,a.id);for(const u of [b,d,otherRoad])assert(flanked(f,u));const deadline=otherRoad.statuses.find(x=>x.type==='flanked').expiresAt;const late=send(f,'xiangyang','jiangling');late.progress=1;f.e.tick(f.s,.25);assert(!flanked(f,late));assert.equal(otherRoad.statuses.find(x=>x.type==='flanked').expiresAt,deadline);b.troops=d.troops=otherRoad.troops=0;late.progress=.5;f.e.tick(f.s,.25);assert.equal(f.s.heroes.find(h=>h.id==='liu').city,'jiangling');assert(!flanked(f,late));assert.equal(otherRoad.statuses.find(x=>x.type==='flanked').expiresAt,deadline);f.e.validate(copy(f.s));});
test('own city only and only real arrival; marching, transit, own departures and residents do not trigger',()=>{for(const mode of ['marching','transit','allied','departure']){const f=fixture(),{a,b}=relief(f);if(mode==='marching')a.progress=.99;if(mode==='transit')a.march={origin:'yongan',destination:'xiangyang',via:null};if(mode==='allied'){f.e.city(f.s,'jiangling').owner='wu';f.s.alliances=[['shu','wu']];f.s.allianceExpiresAt={'shu:wu':120};}if(mode==='departure'){a.from='jiangling';a.to='yongan';a.progress=0;}f.e.advanceReinforcementSkills(f.s,a);assert(!flanked(f,b));}const f=fixture(),b=send(f,'xiangyang','jiangling');b.progress=1;f.e.tick(f.s,.25);assert(!flanked(f,b));});
test('immunity and insight consume attempts; silence does not block this zero-cooldown skill',()=>{const f=fixture(),{a,b,d}=relief(f,true);f.e.applyNamedStatus(f.s,b,'insight',40);f.e.applyNamedStatus(f.s,d,'insight',40);f.e.tick(f.s,.25);assert(!flanked(f,b));assert(!f.e.hasStatus(f.s,b,'insight'));f.e.tick(f.s,.25);assert(!flanked(f,b));const g=fixture(),q=relief(g,true);g.e.applyNamedStatus(g.s,q.a,'silence',1);g.e.tick(g.s,.25);assert(flanked(g,q.b));const until=q.b.statuses.find(x=>x.type==='flanked').expiresAt;q.a.statuses=[];g.e.tick(g.s,.25);assert.equal(q.b.statuses.find(x=>x.type==='flanked').expiresAt,until);});
test('city and field grants do not double consume insight at same gate contact',()=>{const f=fixture(),{a,b}=relief(f,true),ally=send(f,'yongan','jiangling');ally.progress=1;ally.fighting=true;ally.fieldJoinedAt=5;ally.fieldTarget=b.id;b.fieldJoinedAt=5;b.fighting=true;b.fieldTarget=ally.id;f.e.applyNamedStatus(f.s,b,'insight',40);f.e.tick(f.s,.25);assert(!flanked(f,b));assert(!f.e.hasStatus(f.s,b,'insight'));});
test('save preserves consumed gate arrival and expiry; old in-contact saves never replay arrival',()=>{const f=fixture(),{a,b}=relief(f,true);f.e.tick(f.s,.25);let s=f.e.validate(copy(f.s));const before=JSON.stringify(s);assert.equal(JSON.stringify(f.e.validate(copy(s))),before);const enemy=s.armies.find(x=>x.id===b.id);enemy.statuses=[];f.e.tick(s,.25);assert(!f.e.hasStatus(s,enemy,'flanked'));s=copy(f.s);delete s.armies.find(x=>x.id===a.id).skillEvents;for(const x of s.armies)x.statuses=[];s=f.e.validate(s);f.e.tick(s,.25);assert(!s.armies.some(x=>f.e.hasStatus(s,x,'flanked')));f.e.validate(copy(s));});
test('new established battle can trigger after the shared five-second peace window',()=>{const f=fixture(),{a,b}=field(f);enter(f,a,b);b.statuses=[];f.e.advanceCombatSkills(f.s,a,0,4,null);enter(f,a,b);assert(!flanked(f,b));f.e.advanceCombatSkills(f.s,a,0,5,null);enter(f,a,b);assert(flanked(f,b));});
test('arrival memory and multi-target schemas reject malformed or unsupported records',()=>{const f=fixture(),{a}=relief(f,true);f.e.tick(f.s,.25);for(const v of [[],['bad','shu'],['jiangling','wei'],false]){const s=copy(f.s);s.armies.find(x=>x.id===a.id).skillEvents.rules.find(x=>x.ruleId==='relief').arrivalSite=v;assert.throws(()=>f.e.validate(s));}for(const change of [d=>d.rules[0].effects[0].handler='changeMorale',d=>d.rules[1].trigger={cooldown:true},d=>d.rules[1].when={unitKind:['city']}]){const def=copy(S.registry.byId[skill]);delete def.effects;change(def);assert.throws(()=>S.createRegistry([def]));}});
test('later arrivals within the same simulation step are excluded from both field and gate snapshots',()=>{const f=fixture(),{a,b,d}=field(f);d.fieldJoinedAt=20.1;f.s.time=20.25;enter(f,a,b);assert(flanked(f,b));assert(!flanked(f,d));const g=fixture(),q=relief(g);q.a.progress=1-.05/g.e.armyTravelTime(g.s,q.a);q.d.progress=1-.2/g.e.armyTravelTime(g.s,q.d);g.e.tick(g.s,.25);assert(flanked(g,q.b));assert(!flanked(g,q.d));});
console.log(`${passed} reinforcement snapshot tests passed`);
