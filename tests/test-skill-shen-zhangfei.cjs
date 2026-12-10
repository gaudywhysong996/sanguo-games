const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
function fixture(){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceStatuses,huweiStacks,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_zhang';
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,a,b,h};
}
test('trigger accumulates per attacker with two second cooldown and status display',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);
 assert.equal(a.feiRage,1);assert.equal(e.huweiStacks(s,b,a),1);assert(e.statusEntries(s,b).some(x=>x.name==='虎威·1层'));assert(e.statusEntries(s,a).some(x=>x.name==='瞋目·1层'));
 s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);assert.equal(a.feiRage,1);
 s.time=2;s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);assert.equal(a.feiRage,2);assert.equal(e.huweiStacks(s,b,a),2);
});
test('active direct damage triggers threat but unrelated direct damage does not',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;
 e.settleHits(s,[{a:b,b:a,amount:10,activeSkill:{heroId:'xia',skillId:'xia.danjing'}}],null,true);
 assert.equal(a.feiRage,1);s.time=2;s.rngState=1;
 e.settleHits(s,[{a:b,b:a,amount:10}],null,true);assert.equal(a.feiRage,1);
});
test('five triggers counterattack, apply stun, and DOT does not recurse',()=>{
 const {e,s,a,b}=fixture();for(let i=0;i<5;i++){s.time=i*2;s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);}
 assert.equal(a.feiRage,0);assert.equal(e.huweiStacks(s,b,a),4);assert(b.troops<900-60);assert(e.hasStatus(s,b,'stun'));const old=b.troops;s.time=9;e.advanceStatuses(s,1);assert(b.troops<old);assert.equal(a.feiRage,0);
});
test('continuous disengagement clears rage at five seconds',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);a.fighting=false;delete a.fieldTarget;s.time=4.9;e.advanceStatuses(s,4.9);assert.equal(a.feiRage,1);s.time=5;e.advanceStatuses(s,.1);assert.equal(a.feiRage,0);
});
test('immunity blocks mark but not rage; shield blocks the original hit',()=>{
 const {e,s,a,b}=fixture();e.applyNamedStatus(s,b,'insight',30);s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);assert.equal(a.feiRage,1);assert.equal(e.huweiStacks(s,b,a),0);
 s.time=2;e.applyNamedStatus(s,a,'shield',10,a,{shieldAmount:100});s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);assert.equal(a.feiRage,1);
});
test('misorder suppresses new threats without removing existing tiger marks',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);
 assert.equal(a.feiRage,1);assert.equal(e.huweiStacks(s,b,a),1);
 const enemy=s.heroes.find(x=>x.id==='xia');enemy.id='zhonghui';enemy.jiufaZhonghui=true;b.hero='zhonghui';
 assert(e.applyNamedStatus(s,a,'misorder',10,b,{sourceHeroId:'zhonghui',activeSkill:{heroId:'zhonghui',skillId:'zhonghui.miduo'}}));
 s.time=2;s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);
 assert.equal(a.feiRage,1);assert.equal(e.huweiStacks(s,b,a),1);
});
test('mark retains its periodic damage after Zhang Fei leaves',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);const before=b.troops;s.armies=s.armies.filter(x=>x!==a);s.time=3;e.advanceStatuses(s,3);assert(b.troops<before);
});
test('simultaneous incoming and outgoing damage produces one threat event',()=>{
 const {e,s,a,b}=fixture();s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true},{a,b,amount:10,normal:true}],null,true);assert.equal(a.feiRage,1);assert.equal(e.huweiStacks(s,b,a),1);
});
test('campaign save roundtrip preserves rage and mark, rejects invalid fields',()=>{
 const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));
 instance._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={settleHits,'),file);
 const e=instance.exports,G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war,h=s.heroes.find(x=>x.id==='s_zhang');
 h.owner='董卓';h.city='anding';h.arrival.status='affiliated';for(const id of ['anding','wuwei']){const c=e.city(s,id);c.troops=30000;c.grain=1e7;}
 assert(e.send(s,'anding','wuwei',.1,h.id));assert(e.send(s,'wuwei','anding',.1,'machao'));const [a,b]=s.armies;
 for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldJoinedAt:0});a.fieldTarget=b.id;b.fieldTarget=a.id;s.rngState=1;e.settleHits(s,[{a:b,b:a,amount:10,normal:true}],null,true);
 const copy=x=>JSON.parse(JSON.stringify(x)),once=e.validate(copy(s)),twice=e.validate(copy(once));assert.deepEqual(twice,once);assert.equal(once.armies.find(x=>x.id===a.id).feiRage,1);
 for(const mutate of [x=>x.armies.find(y=>y.id===a.id).feiRage=5,x=>x.armies.find(y=>y.id===b.id).statuses.find(z=>z.type==='huwei').stacks=8,x=>x.armies.find(y=>y.id===a.id).feiThreatCooldowns[0][1]=200]){const bad=copy(once);mutate(bad);assert.throws(()=>e.validate(bad));}
});
console.log(`${count} Shen Zhang Fei core tests passed`);
