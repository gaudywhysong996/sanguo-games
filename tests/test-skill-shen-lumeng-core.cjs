const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
function fixture(){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,advanceStatuses,settleHits,applyYehuo:(...a)=>battleEvents.applyYehuo(...a),lumengReact:(...a)=>battleEvents.lumengReact(...a),yehuoStacks:(...a)=>battleEvents.yehuoStacks(...a),'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_lumeng';
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,a,b,h};
}
test('yehuo stacks cap at four, refreshes without restarting ticks and displays',()=>{
 const {e,s,a,b}=fixture();assert(e.applyYehuo(s,b,a));const initial=b.statuses.find(x=>x.type==='yehuo');assert.equal(initial.nextPulse,3);
 s.time=1;for(let i=0;i<5;i++)assert(e.applyYehuo(s,b,a));const status=b.statuses.find(x=>x.type==='yehuo');assert.equal(status.stacks,4);assert.equal(status.expiresAt,13);assert.equal(status.nextPulse,3);assert(e.statusEntries(s,b).some(row=>row.name==='业火·4层'));
});
test('periodic yehuo damage uses current intelligence and ordinary shield absorbs it',()=>{
 const {e,s,a,b}=fixture();assert(e.applyYehuo(s,b,a));assert(e.applyNamedStatus(s,b,'shield',10,b,{shieldAmount:80}));const troops=b.troops,intelligence=e.armyCombatStats(s,a).intelligence;s.time=3;e.advanceStatuses(s,3);
 assert.equal(b.troops,troops);assert(Math.abs(b.statuses.find(x=>x.type==='shield').shield-(80-intelligence*.04*1.2))<1e-8);
});
test('living source that left battle does not replace the mark snapshot',()=>{
 const {e,s,a,b,h}=fixture();const intelligence=e.armyCombatStats(s,a).intelligence;assert(e.applyYehuo(s,b,a));a.fighting=false;h.intelligence+=200;
 const before=b.troops;s.time=3;e.advanceStatuses(s,3);assert(Math.abs(before-b.troops-intelligence*.04*1.2)<1e-8);
});
test('misorder suppresses the twenty-percent passive but existing yehuo still pulses',()=>{
 const {e,s,a,b}=fixture();assert(e.applyYehuo(s,b,a));const intelligence=e.armyCombatStats(s,a).intelligence;
 const enemy=s.heroes.find(x=>x.id==='xia');enemy.id='zhonghui';enemy.jiufaZhonghui=true;b.hero='zhonghui';
 assert(e.applyNamedStatus(s,a,'misorder',10,b,{sourceHeroId:'zhonghui',activeSkill:{heroId:'zhonghui',skillId:'zhonghui.miduo'}}));
 const before=b.troops;s.time=3;e.advanceStatuses(s,3);assert(Math.abs(before-b.troops-intelligence*.04)<1e-8);
});
test('reaction respects four-second global cooldown and does not recursively trigger',()=>{
 const {e,s,b,a}=fixture();s.rngState=1;const before=b.troops;e.lumengReact(s,b);assert(b.troops<before);assert.equal(a.lumengReactionReadyAt,4);assert.equal(e.yehuoStacks(s,b,a),1);
 const after=b.troops,rng=s.rngState;e.lumengReact(s,b);assert.equal(b.troops,after);assert.equal(s.rngState,rng);
 s.time=4;s.rngState=1;e.lumengReact(s,b);assert.equal(e.yehuoStacks(s,b,a),2);assert.equal(a.lumengReactionReadyAt,8);
});
test('failed fifty-percent reaction consumes the interval without extra cooldown rolls',()=>{
 const {e,s,a,b}=fixture();s.rngState=1000;const before=b.troops;e.lumengReact(s,b);assert.equal(b.troops,before);assert.equal(a.lumengReactionReadyAt,4);
 const rng=s.rngState;s.time=3.99;e.lumengReact(s,b);assert.equal(s.rngState,rng);assert.equal(b.troops,before);
 s.time=4;s.rngState=1;e.lumengReact(s,b);assert(b.troops<before);assert.equal(a.lumengReactionReadyAt,8);
});
test('successful transfer moves one layer to another enemy and failure preserves it',()=>{
 const {e,s,a,b}=fixture(),other=structuredClone(b);other.id='a'+s.nextArmy++;other.hero=null;s.armies.push(other);
 s.rngState=1;e.lumengReact(s,b);assert.equal(e.yehuoStacks(s,b,a),0);assert.equal(e.yehuoStacks(s,other,a),1);
 s.time=4;assert(e.applyNamedStatus(s,other,'counterScheme',20));s.rngState=1;e.lumengReact(s,b);assert.equal(e.yehuoStacks(s,b,a),1);assert.equal(e.yehuoStacks(s,other,a),1);
});
test('immunity blocks mark; counter scheme makes reflected mark disappear',()=>{
 const {e,s,a,b}=fixture();assert(e.applyNamedStatus(s,b,'insight',30));assert(!e.applyYehuo(s,b,a));assert.equal(e.yehuoStacks(s,b,a),0);
 b.statuses=[];assert(e.applyNamedStatus(s,b,'counterScheme',30));assert(!e.applyYehuo(s,b,a));assert(!e.yehuoStacks(s,b,a));assert(!e.yehuoStacks(s,a));
});
test('invalid internal yehuo source fails closed without throwing',()=>{
 const {e,s,a,b}=fixture();assert.equal(e.applyNamedStatus(s,b,'yehuo',12,null,{yehuoInternal:true}),false);
 assert.equal(e.applyNamedStatus(s,b,'yehuo',12,b,{yehuoInternal:true}),false);
 assert.equal(e.applyNamedStatus(s,b,'yehuo',11,a,{yehuoInternal:true}),false);
 assert.equal(e.applyNamedStatus(s,a,'yehuo',12,a,{yehuoInternal:true}),false);
});
test('blocked or missed attack opportunities trigger reaction, skipped attacks do not',()=>{
 for(const kind of ['blocked','missed']){const {e,s,a,b}=fixture();s.rngState=1;const before=b.troops;e.settleHits(s,[{a:b,b:a,normal:true,field:true,amount:0,attempted:true,[kind]:true}],null,true);assert(b.troops<before);assert.equal(a.lumengReactionReadyAt,4);}
 const {e,s,a,b}=fixture();const rng=s.rngState;e.settleHits(s,[{a:b,b:a,normal:true,field:true,amount:0,attempted:false}],null,true);assert.equal(s.rngState,rng);assert.equal(a.lumengReactionReadyAt,undefined);
});
test('a successful enemy self-buff is a real active action and triggers reaction',()=>{
 const {e,s,a,b}=fixture(),h=s.heroes.find(x=>x.id==='xia');h.id='s_yuanshao';b.hero=h.id;
 s.rngState=1;const before=b.troops;assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',b.id).ok);
 assert.equal(b.yuanMode,'summon');assert.equal(a.lumengReactionReadyAt,4);assert(b.troops<before);
});
test('simultaneous normal attacks settle before reaction damage',()=>{
 const {e,s,a,b}=fixture(),before=a.troops;b.hero=null;s.rngState=1;
 e.settleHits(s,[{a:b,b:a,normal:true,field:true,amount:10,attempted:true},{a,b,normal:true,field:true,amount:10,attempted:true}],null,true);
 assert.equal(a.troops,before-10);assert.equal(a.lumengReactionReadyAt,4);
});
test('first field contact and status completion both run in the real duel',()=>{
 const e=require('../src/engine.js'),s=e.fieldDuel.create([{hero:'s_lumeng',troops:400},{hero:'s_zhang',troops:400}],42);e.fieldDuel.advance(s,.25);
 const b=s.armies.find(a=>a.hero==='s_zhang');assert.equal(b.statuses.find(x=>x.type==='yehuo')?.stacks,1);
});
test('siege followed immediately by field combat earns the first field mark',()=>{
 const {e,s,a,b}=fixture();s.time=.25;e.advanceCombatSkills(s,a,.25,.25,'siege',e.city(s,'xiangyang'),[]);assert.equal(e.yehuoStacks(s,b),0);
 s.time=.5;e.advanceCombatSkills(s,a,.25,.25,'field',b,[]);assert.equal(e.yehuoStacks(s,b,a),1);
});
test('changing target or disengaging under five seconds does not replay field entry',()=>{
 const {e,s,a,b}=fixture();s.time=.25;e.advanceCombatSkills(s,a,.25,.25,'field',b,[]);assert.equal(e.yehuoStacks(s,b,a),1);
 const other=structuredClone(b);other.id='a'+s.nextArmy++;other.hero=null;other.statuses=[];s.armies.push(other);
 s.time=.5;e.advanceCombatSkills(s,a,.25,.25,'field',other,[]);assert.equal(e.yehuoStacks(s,other,a),0);
 a.fighting=false;s.time=5.25;e.advanceCombatSkills(s,a,0,4.75,null,null,[]);a.fighting=true;s.time=5.5;e.advanceCombatSkills(s,a,.25,.25,'field',other,[]);assert.equal(e.yehuoStacks(s,other,a),0);
 a.fighting=false;s.time=10.5;e.advanceCombatSkills(s,a,0,5,null,null,[]);a.fighting=true;s.time=10.75;e.advanceCombatSkills(s,a,.25,.25,'field',other,[]);assert.equal(e.yehuoStacks(s,other,a),1);
});
test('full twelve seconds apply all four periodic pulses',()=>{
 const {e,s,a,b}=fixture();assert(e.applyYehuo(s,b,a));const intelligence=e.armyCombatStats(s,a).intelligence,before=b.troops;
 for(let t=3;t<=12;t+=3){s.time=t;e.advanceStatuses(s,3);}
 assert(Math.abs(before-b.troops-4*intelligence*.04*1.2)<1e-8);
});
test('campaign save preserves marked targets and rejects tampered fields',()=>{
 const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));instance._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),file);
 const e=instance.exports,G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war,h=s.heroes.find(x=>x.id==='s_lumeng');
 h.owner='董卓';h.city='anding';h.arrival.status='affiliated';for(const id of ['anding','wuwei']){const c=e.city(s,id);c.troops=30000;c.grain=1e7;}
 assert(e.send(s,'anding','wuwei',.1,h.id));assert(e.send(s,'wuwei','anding',.1,'machao'));const [a,b]=s.armies;
 for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldJoinedAt:0});a.fieldTarget=b.id;b.fieldTarget=a.id;assert(e.applyNamedStatus(s,b,'yehuo',12,a));
 const copy=x=>JSON.parse(JSON.stringify(x)),once=e.validate(copy(s)),twice=e.validate(copy(once));assert.deepEqual(twice,once);
 const legacy=copy(s),oldArmy=legacy.armies.find(x=>x.id===a.id);oldArmy.skillEvents.rules=oldArmy.skillEvents.rules.filter(r=>r.ruleId!=='enter');legacy.armies.find(x=>x.id===b.id).statuses=[];
 const migrated=e.validate(legacy);assert.deepEqual(e.validate(copy(migrated)),migrated);const oldA=migrated.armies.find(x=>x.id===a.id),oldB=migrated.armies.find(x=>x.id===b.id);migrated.time=.25;e.advanceCombatSkills(migrated,oldA,.25,.25,'field',oldB,[]);assert(!e.hasStatus(migrated,oldB,'yehuo'));
 for(const mutate of [x=>x.armies[1].statuses.find(z=>z.type==='yehuo').stacks=5,x=>x.armies[1].statuses.find(z=>z.type==='yehuo').yehuoIntelligence=-1,x=>x.armies[0].lumengReactionReadyAt=5]){const bad=copy(once);mutate(bad);assert.throws(()=>e.validate(bad));}
});
console.log(`${count} Shen Lumeng core tests passed`);
