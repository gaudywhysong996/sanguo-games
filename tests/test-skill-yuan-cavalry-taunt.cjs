const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
function fixture(){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceYuanCavalry,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_yuanshao';
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldJoinedAt:0});a.fieldTarget=b.id;b.fieldTarget=a.id;a.wounded=100;
 return {e,s,a,b,h};
}
function summon({e,s,a,h}){assert(e.castSkill(s,h.id,'s_yuanshao.diaobinqianjiang',a.id).ok);assert(e.castSkill(s,h.id,'s_yuanshao.taohuidaishi',a.id).ok);return s.armies.find(x=>x.yuanSummon?.sourceId===a.id);}
{
 const f=fixture(),{e,s,a,b}=f,other=structuredClone(b);other.id='a'+s.nextArmy++;other.hero=null;other.fieldTarget='not-yuan';s.armies.push(other);a.fieldTarget=other.id;
 const cavalry=summon(f),taunt=b.statuses.find(x=>x.type==='taunt');assert(taunt);assert.equal(taunt.targetId,cavalry.id);assert.equal(taunt.expiresAt,12);assert(!(other.statuses??[]).some(x=>x.type==='taunt'));
 e.tick(s,.25);assert.equal(b.fieldTarget,cavalry.id);
 s.time=12;e.advanceYuanCavalry(s);assert(!s.armies.includes(cavalry));assert(!e.hasStatus(s,b,'taunt'));
}
{
 const f=fixture(),{e,s,a,b}=f;b.fieldTarget='another';const cavalry=summon(f);assert.equal(b.statuses.find(x=>x.type==='taunt').targetId,cavalry.id);
 cavalry.troops=0;e.advanceYuanCavalry(s);assert(!s.armies.includes(cavalry));assert(!e.hasStatus(s,b,'taunt'));
}
{
 const f=fixture(),{e,s,b}=f,zhao=s.heroes.find(h=>h.id==='zhao');zhao.owner=b.owner;zhao.army=b.id;b.hero='zhao';
 const cavalry=summon(f);assert(cavalry);assert(!e.hasStatus(s,b,'taunt'));
}
{
 const f=fixture(),{e,s,a,b}=f;assert(e.applyNamedStatus(s,b,'counterScheme',30));const cavalry=summon(f);assert(cavalry);assert(!e.hasStatus(s,b,'taunt'));assert(e.hasStatus(s,a,'taunt'));
}
{
 const f=fixture(),{e,s,a,b}=f;a.progress=1;b.from=a.from;b.to=a.to;b.march={origin:a.from,destination:a.to,via:null};b.progress=1;
 assert(!e.applyNamedStatus(s,b,'taunt',12,a),'普通挑衅仍不扩展到城外援军野战');
 const cavalry=summon(f);assert(cavalry);assert.equal(b.statuses?.find(x=>x.type==='taunt')?.targetId,cavalry.id,'城外援军野战也应吸引火力');
 e.tick(s,.25);assert.equal(b.fieldTarget,cavalry.id);
}
console.log('PASS 袁绍虚空骑兵挑衅优先级、索敌、退场、免疫与反计');
