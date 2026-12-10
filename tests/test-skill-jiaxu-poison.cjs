const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills.js');
const copy=x=>JSON.parse(JSON.stringify(x));let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(role='commander',immune=false){
 const ctx=vm.createContext({console,structuredClone});
 for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 const defs=S.registry.list.map(({effects,when,condition,...d})=>copy(d)),id=role==='deputy'?'zhao':'liu';
 ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(defs,{[id]:['jiaxu.dushi'],...(immune?{xia:['longdan']}:{})})};
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 if(role==='deputy')s.heroes.find(h=>h.id==='zhao').city='jiangling';
 assert(e.send(s,'jiangling','xiangyang',.3,'liu',role==='deputy'?['zhao']:[]));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;
 return {e,s,a,b};
}
function battle(f,dt=.25,type='field',target=f.b){f.s.time+=dt;f.e.advanceCombatSkills(f.s,f.a,dt,dt,type,target,[]);}
function idle(f,dt){f.s.time+=dt;f.a.fighting=false;f.e.advanceCombatSkills(f.s,f.a,0,dt,null,null,[]);f.a.fighting=true;}
const poison=u=>u.statuses?.find(x=>x.type==='poison');
test('commander and deputy poison current field target for five seconds',()=>{for(const role of ['commander','deputy']){const f=fixture(role);battle(f);assert.equal(poison(f.b).expiresAt,f.s.time+5);}});
test('switching targets or reentering within five idle seconds cannot retrigger',()=>{const f=fixture();battle(f);f.b.statuses=[];const other={...f.b,id:'a'+f.s.nextArmy++,statuses:[]};f.s.armies.push(other);battle(f,.25,'field',other);assert(!poison(other));idle(f,4.75);battle(f,.25,'field',other);assert(!poison(other));});
test('five continuous idle seconds rearm the next field contact',()=>{const f=fixture();battle(f);f.b.statuses=[];idle(f,5);battle(f);assert.equal(poison(f.b).expiresAt,f.s.time+5);});
test('siege does not consume the first field trigger',()=>{const f=fixture();battle(f,.25,'siege',f.e.city(f.s,'xiangyang'));assert(!poison(f.b));battle(f);assert(poison(f.b));});
test('immunity and counter scheme use ordinary negative status rules',()=>{const immune=fixture('commander',true);battle(immune);assert(!poison(immune.b));const reflected=fixture();assert(reflected.e.applyNamedStatus(reflected.s,reflected.b,'counterScheme',30));battle(reflected);assert(!poison(reflected.b));assert(poison(reflected.a));});
test('longer existing poison is not shortened or restarted',()=>{const f=fixture();assert(f.e.applyNamedStatus(f.s,f.b,'poison',9));const original=copy(poison(f.b));battle(f);assert.deepEqual(copy(poison(f.b)),original);});
test('live battle save resumes without repeating entry and reload is idempotent',()=>{const f=fixture();battle(f);const loaded=f.e.validate(copy(f.s)),twice=f.e.validate(copy(loaded));assert.deepEqual(twice,loaded);const a=loaded.armies.find(x=>x.id===f.a.id),b=loaded.armies.find(x=>x.id===f.b.id);b.statuses=[];loaded.time+=.25;f.e.advanceCombatSkills(loaded,a,.25,.25,'field',b,[]);assert(!poison(b));});
test('old battle save without event memory does not replay poison and rearms after five seconds',()=>{const f=fixture();delete f.a.skillEvents;const loaded=f.e.validate(copy(f.s));assert.deepEqual(copy(f.e.validate(copy(loaded))),copy(loaded));const a=loaded.armies.find(x=>x.id===f.a.id),b=loaded.armies.find(x=>x.id===f.b.id);loaded.time+=.25;f.e.advanceCombatSkills(loaded,a,.25,.25,'field',b,[]);assert(!poison(b));a.fighting=false;loaded.time+=5;f.e.advanceCombatSkills(loaded,a,0,5,null,null,[]);a.fighting=true;loaded.time+=.25;f.e.advanceCombatSkills(loaded,a,.25,.25,'field',b,[]);assert.equal(poison(b).expiresAt,loaded.time+5);});
test('real Jia Xu old national save missing the new rule does not replay entry',()=>{const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),file);const e=m.exports,G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war,h=s.heroes.find(x=>x.id==='jiaxu');h.owner='董卓';h.city='anding';h.arrival.status='affiliated';for(const id of ['anding','wuwei']){const c=e.city(s,id);c.troops=30000;c.grain=1e7;}assert(e.send(s,'anding','wuwei',.1,h.id));assert(e.send(s,'wuwei','anding',.1,'machao'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldJoinedAt:0});a.fieldTarget=b.id;b.fieldTarget=a.id;a.skillEvents.rules=a.skillEvents.rules.filter(row=>row.ruleId!=='poisonEntry');a.skillEvents.active=true;a.skillEvents.idle=0;const once=e.validate(copy(s)),twice=e.validate(copy(once));assert.deepEqual(twice,once);const aa=once.armies.find(x=>x.id===a.id),bb=once.armies.find(x=>x.id===b.id);once.time+=.25;e.advanceCombatSkills(once,aa,.25,.25,'field',bb,[]);assert(!poison(bb));});
test('poison expires after five seconds and existing negative damage bonus stays twenty percent',()=>{const f=fixture();battle(f);assert.equal(f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'normal',opponent:f.b}),120);f.s.time+=5;assert(!f.e.hasStatus(f.s,f.b,'poison'));});
console.log(`${passed} Jia Xu poison tests passed`);
