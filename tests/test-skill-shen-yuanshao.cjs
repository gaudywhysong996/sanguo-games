const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
function fixture(){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceYuanCavalry,armyCombatStats,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_yuanshao';
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,a,b,h};
}
test('attack mode hit produces direct damage, debuff and independent 8 second cooldown',()=>{
 const {e,s,a,b}=fixture();const before=b.troops,might=e.armyCombatStats(s,a).might;e.settleHits(s,[{a,b,amount:10,normal:true,field:true}],null,true);
 assert(Math.abs(before-b.troops-10-might*.5)<1e-7);assert.equal(a.yuanHitReadyAt,8);assert(e.skillValue(s,b,'damage','damageDealt',100,{damageKind:'normal'})<100);
 const first=b.troops;e.settleHits(s,[{a,b,amount:10,normal:true,field:true}],null,true);assert.equal(b.troops,first-10);
});
test('switch and self treatment summon twenty percent without spending source troops',()=>{
 const {e,s,a,h}=fixture();a.wounded=100;const n=a.troops,stats=e.armyCombatStats(s,a),healed=Math.min(100,40+stats.intelligence*.4);
 assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert.equal(a.yuanMode,'summon');
 assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);assert(Math.abs(a.troops-(n+healed))<1e-7);const cavalry=s.armies.find(x=>x.yuanSummon?.sourceId===a.id);assert(cavalry);assert(Math.abs(cavalry.troops-(n+healed)*.2)<1e-7);assert.equal(cavalry.yuanSummon.expiresAt,12);
 assert.equal(a.yuanBuffUntil,10);assert.equal(a.yuanBuffReadyAt,10);assert.equal(a.statuses.find(x=>x.type==='shield').shield,80);
 const buffed=e.armyCombatStats(s,a);assert.equal(buffed.might,stats.might+8);assert.equal(buffed.intelligence,stats.intelligence+8);
 for(const key of ['command','might','intelligence']){assert(Math.abs(cavalry.yuanSummon.attributes[key]-buffed[key]*.6)<1e-8);assert(Math.abs(e.armyCombatStats(s,cavalry)[key]-buffed[key]*.6)<1e-8);}
 h.command+=20;h.might+=20;h.intelligence+=20;for(const key of ['command','might','intelligence'])assert(Math.abs(e.armyCombatStats(s,cavalry)[key]-buffed[key]*.6)<1e-8);
 h.command-=20;h.might-=20;h.intelligence-=20;
 s.time=10;const expired=e.armyCombatStats(s,a);assert.equal(expired.might,stats.might);assert.equal(expired.intelligence,stats.intelligence);
});
test('blocked and empty treatments cannot create summon',()=>{
 const {e,s,a,h}=fixture();assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(!e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);a.wounded=100;e.applyNamedStatus(s,a,'healBlock',10);assert(!e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);assert(!s.armies.some(x=>x.yuanSummon));
});
test('summon snapshots existing temporary attributes at sixty percent',()=>{
 const {e,s,a,h}=fixture();a.yuanBuffUntil=10;a.wounded=100;const stats=e.armyCombatStats(s,a);
 assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);
 const cavalry=s.armies.find(x=>x.yuanSummon?.sourceId===a.id);
 for(const key of ['command','might','intelligence'])assert(Math.abs(e.armyCombatStats(s,cavalry)[key]-stats[key]*.6)<1e-8);
 s.time=10;for(const key of ['command','might','intelligence'])assert(Math.abs(e.armyCombatStats(s,cavalry)[key]-stats[key]*.6)<1e-8);
});
test('temporary cavalry returns surviving troops and wounded without spending source troops',()=>{
 const {e,s,a,h}=fixture();a.wounded=100;assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);
 const cav=s.armies.find(x=>x.yuanSummon?.sourceId===a.id),before=a.troops,oldWounded=a.wounded;
 cav.troops=40;cav.cavalry=40;cav.wounded=12;cav.woundedCavalry=12;s.time=11.75;e.advanceYuanCavalry(s);assert(s.armies.includes(cav));
 s.time=12;e.advanceYuanCavalry(s);assert(!s.armies.includes(cav));assert.equal(a.troops,before+40);assert.equal(a.wounded,oldWounded+12);assert.equal(a.cavalry,40);assert.equal(a.woundedCavalry,12);
});
test('summon cannot be duplicated while cavalry is alive',()=>{
 const {e,s,a,h}=fixture();a.wounded=200;assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);
 const existing=s.armies.find(x=>x.yuanSummon?.sourceId===a.id);s.time=30;a.wounded=100;
 // Independently exercise the guard while the first summoned unit is still in state.
 existing.yuanSummon.expiresAt=40;assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);assert.equal(s.armies.filter(x=>x.yuanSummon?.sourceId===a.id).length,1);
});
test('campaign save validates summoned cavalry and rejects invalid summon metadata',()=>{
 const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));
 instance._compile(require('./browser-source.cjs').readSource('engine.js'),file);
 const e=instance.exports,G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war,h=s.heroes.find(x=>x.id==='s_yuanshao');
 h.owner='董卓';h.city='anding';h.arrival.status='affiliated';for(const id of ['anding','wuwei']){const c=e.city(s,id);c.troops=30000;c.grain=1e7;}
 assert(e.send(s,'anding','wuwei',.1,h.id));assert(e.send(s,'wuwei','anding',.1,'machao'));const [a,b]=s.armies;
 for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldJoinedAt:0});a.fieldTarget=b.id;b.fieldTarget=a.id;a.wounded=100;
 assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);
 s.skillRuntime['s_yuanshao:s_yuanshao.diaobinqianjiang'].readyAt=15; // Pre-buff saves may retain the old switch cooldown.
 const copy=x=>JSON.parse(JSON.stringify(x)),once=e.validate(copy(s)),twice=e.validate(copy(once));assert.deepEqual(twice,once);assert.equal(once.skillRuntime['s_yuanshao:s_yuanshao.diaobinqianjiang'].readyAt,15);
 const oldShield=copy(s);oldShield.armies.find(x=>x.id===a.id).statuses.find(x=>x.type==='shield').shield=120;assert.equal(e.validate(oldShield).armies.find(x=>x.id===a.id).statuses.find(x=>x.type==='shield').shield,120);
 const cav=once.armies.find(x=>x.yuanSummon);assert(cav);assert.equal(cav.yuanSummon.sourceId,a.id);assert.equal(e.setCamp(once,cav.id,true),false);
 const legacy=copy(s);delete legacy.armies.find(x=>x.yuanSummon).yuanSummon.attributes;const old=e.validate(legacy),oldCav=old.armies.find(x=>x.yuanSummon),oldStats=e.armyCombatStats(old,oldCav);assert.deepEqual([oldStats.command,oldStats.might,oldStats.intelligence],[40,30,30]);assert.deepEqual(e.validate(copy(old)),old);
 for(const mutate of [x=>x.armies.find(a=>a.yuanSummon).yuanSummon.sourceId='a99999',x=>x.armies.find(a=>a.yuanSummon).yuanSummon.expiresAt=100,x=>x.armies.find(a=>a.yuanSummon).yuanSummon.attributes=null,x=>delete x.armies.find(a=>a.yuanSummon).yuanSummon.attributes.command,x=>x.armies.find(a=>a.yuanSummon).yuanSummon.attributes.might=-1,x=>x.armies.find(a=>a.yuanSummon).yuanSummon.attributes.might=Infinity,x=>x.armies.find(a=>a.yuanSummon).yuanSummon.attributes.intelligence='30',x=>x.armies.find(a=>a.yuanSummon).yuanSummon.attributes.extra=1]){const bad=copy(once);mutate(bad);assert.throws(()=>e.validate(bad));}
});
console.log(`${count} Shen Yuanshao skill tests passed`);
