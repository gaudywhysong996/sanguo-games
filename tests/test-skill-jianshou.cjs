const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),skill='sima.jianshou';
function fixture(role='commander'){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{[role==='deputy'?'zhao':'liu']:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,receiveArmy,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}s.heroes.find(h=>h.id==='zhao').city='jiangling';let a=e.city(s,'jiangling');if(role!=='resident'){assert(e.send(s,'jiangling','xiangyang',.4,'liu',role==='deputy'?['zhao']:[]));a=s.armies.at(-1);}assert(e.send(s,'xiangyang','jiangling',.2,'xia'));const b=s.armies.at(-1);return {e,s,a,b};}
function advance(f,seconds,target=f.b,peace=0){f.e.advanceCombatSkills(f.s,f.a,seconds,seconds+peace,seconds?'field':null,target);}
const dull=(f,u=f.b)=>f.e.hasStatus(f.s,u,'dullWeapons');
test('the commander gains 8% normal damage only against an active dull status from his own army',()=>{
  const f=fixture();
  const damage=(opponent=f.b,damageKind='normal')=>f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{opponent,damageKind,battle:'field'});
  advance(f,10);
  assert.equal(damage(),100);
  f.e.applyNamedStatus(f.s,f.b,'dullWeapons',12,f.a,{sourceHeroId:'liu'});
  assert.equal(damage(),100);
  advance(f,.25);
  assert.equal(damage(),108);
  assert.equal(damage(f.b,'active'),100);
  assert.equal(damage(f.e.city(f.s,'xiangyang')),100);
  const saved=f.e.validate(copy(f.s)),[a,b]=saved.armies;
  assert.equal(f.e.skillValue(saved,a,'damage','damageDealt',100,{opponent:b,damageKind:'normal',battle:'field'}),108);
  f.b.statuses[0].sourceUnitId=f.b.id;
  assert.equal(damage(),100);
  const deputy=fixture('deputy');advance(deputy,10.25);
  assert(dull(deputy));
  assert.equal(deputy.e.skillValue(deputy.s,deputy.a,'damage','damageDealt',100,{opponent:deputy.b,damageKind:'normal',battle:'field'}),100);
});
test('main and deputy trigger strictly after ten combat seconds; resident role cannot',()=>{for(const role of ['commander','deputy','resident']){const f=fixture(role);advance(f,10);assert(!dull(f));advance(f,.25);assert.equal(dull(f),role!=='resident');if(role!=='resident'){assert.equal(f.b.statuses[0].until,'unitEnd');assert.equal(f.b.statuses[0].expiresAt,Number.MAX_SAFE_INTEGER);}}});
test('subsequent enemy targets receive status without another ten seconds and each target is attempted once per battle',()=>{const f=fixture();advance(f,10.25);const c=f.e.city(f.s,'xiangyang');advance(f,.25,c);assert(dull(f,c));f.b.statuses=[];advance(f,20);assert(!dull(f));assert.equal(f.a.skillEvents.rules[0].targets.length,2);advance(f,.25,f.e.city(f.s,'yongan'));assert.equal(f.a.skillEvents.rules[0].targets.length,2);});
test('shielded negative consumes one target attempt, short peace retains clock, five seconds starts a new battle',()=>{const f=fixture();f.e.applyNamedStatus(f.s,f.b,'insight',20);advance(f,6);advance(f,0,null,4);advance(f,4);assert(f.e.hasStatus(f.s,f.b,'insight'));advance(f,.25);assert(!dull(f));assert(!f.e.hasStatus(f.s,f.b,'insight'));advance(f,3);assert(!dull(f));advance(f,0,null,5);assert.equal(f.a.skillEvents.rules[0].targets.length,0);advance(f,10);assert(!dull(f));advance(f,.25);assert(dull(f));});
test('save loads preserve threshold, visited targets and indefinite lifetime without refreshing grants',()=>{const f=fixture();advance(f,10.25);const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));const g={...f,s:loaded,a:loaded.armies[0],b:loaded.armies[1]};g.b.statuses=[];advance(g,10);assert(!dull(g));const c=f.e.city(loaded,'xiangyang');advance(g,.25,c);assert(dull(g,c));f.e.validate(copy(loaded));});
test('army entry clears unit-end status and city capture clears only the defeated garrison lifetime',()=>{const f=fixture();advance(f,10.25);f.e.receiveArmy(f.s,f.b,f.e.city(f.s,'xiangyang'));assert(!dull(f));const g=fixture(),c=g.e.city(g.s,'xiangyang');advance(g,10.25,c);g.e.applyNamedStatus(g.s,c,'panic',20);g.b.troops=0;c.troops=0;c.durability=0;g.a.progress=1;g.e.tick(g.s,.25);assert.equal(c.owner,'shu');assert(!dull(g,c));assert(g.e.hasStatus(g.s,c,'panic'));g.e.validate(copy(g.s));});
test('indefinite negative uses normal immunity and reflection, never resets dull attack parity on repeated applications',()=>{const f=fixture();f.a.progress=f.b.progress=.5;f.a.fighting=f.b.fighting=true;f.a.fieldTarget=f.b.id;f.b.fieldTarget=f.a.id;f.e.applyNamedStatus(f.s,f.b,'counterScheme',20);advance(f,10.25);assert(!dull(f));assert(dull(f,f.a));f.e.validate(copy(f.s));const g=fixture();advance(g,10.25);g.b.statuses.find(x=>x.type==='dullWeapons').attackCount=3;advance(g,0,null,5);advance(g,10.25);assert.equal(g.b.statuses.find(x=>x.type==='dullWeapons').attackCount,3);});
test('invalid target memory, threshold clocks and unit-end polarity reject',()=>{const f=fixture();advance(f,10.25);for(const patch of [{clock:12},{clock:10},{targets:[['','wei']]},{targets:[[f.b.id,'bad']]},{targets:[[f.b.id,'wei'],[f.b.id,'wei']]}]){const bad=copy(f.s);Object.assign(bad.armies[0].skillEvents.rules[0],patch);assert.throws(()=>f.e.validate(bad));}const bad=copy(f.s);bad.armies[1].statuses[0].expiresAt=10;assert.throws(()=>f.e.validate(bad));assert(!f.e.applyNamedStatus(f.s,f.a,'insight',10,f.a,{until:'unitEnd'}));const def=copy(S.registry.byId[skill]);delete def.effects;def.rules[0].trigger.after=-1;assert.throws(()=>S.createRegistry([def],{liu:[skill]}));});
console.log(`${passed} combat target threshold and garrison lifetime tests passed`);
