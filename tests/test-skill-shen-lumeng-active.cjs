const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills.js');
const extra={id:'test.lumengcurse',name:'测试诅咒',description:'',cooldown:20,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'commander',when:{unitKind:['army']},effects:[{kind:'status',handler:'castPacket',selector:'battleEnemy',requires:['field'],grainCost:0,packets:[{target:'selected',limit:1,statuses:[{type:'weakness',duration:5}]}]}]}]};
function fixture(custom=false){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 if(custom){const defs=S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d)));defs.push(extra);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(defs,{s_lumeng:['s_lumeng.yehuofenzhou','s_lumeng.kuidiyangrui',extra.id]})};}
 vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_lumeng';
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const x of [a,b])Object.assign(x,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,h,a,b};
}
{
 const {e,s,h,a,b}=fixture();const other=structuredClone(b);other.id='a'+s.nextArmy++;other.hero=null;other.deputies=[];s.armies.push(other);
 const q=e.quoteSkill(s,h.id,'s_lumeng.kuidiyangrui',[b.id,other.id]);assert(q.ok);assert.equal(q.plans[0].packets.length,2);assert(!e.quoteSkill(s,h.id,'s_lumeng.kuidiyangrui',[b.id,b.id]).ok);
 assert(e.castSkill(s,h.id,'s_lumeng.kuidiyangrui',[b.id,other.id]).ok);assert(e.hasStatus(s,b,'yehuo'));assert(e.hasStatus(s,other,'yehuo'));assert.equal(a.statuses.find(x=>x.type==='shield').shield,60);assert.equal(a.lumengShieldReadyAt,10);assert.equal(s.skillRuntime[h.id+':s_lumeng.kuidiyangrui'].readyAt,30);
}
{
 const {e,s,h,a,b}=fixture();assert(e.applyNamedStatus(s,b,'insight',30));assert(e.castSkill(s,h.id,'s_lumeng.kuidiyangrui',b.id).ok);assert(!e.hasStatus(s,b,'yehuo'));assert(!e.hasStatus(s,a,'shield'));
}
{
 const {e,s,h,a,b}=fixture();assert(e.applyNamedStatus(s,b,'counterScheme',30));assert(e.castSkill(s,h.id,'s_lumeng.kuidiyangrui',b.id).ok);assert(!e.hasStatus(s,b,'yehuo'));assert(!e.hasStatus(s,a,'shield'));
}
{
 const {e,s,h,a,b}=fixture(true);assert(e.castSkill(s,h.id,extra.id,b.id).ok);assert(e.hasStatus(s,b,'weakness'));const shield=a.statuses.find(x=>x.type==='shield');assert.equal(shield.shield,60);
 shield.shield=10;s.time=7;s.skillRuntime[h.id+':'+extra.id].readyAt=0;assert(e.castSkill(s,h.id,extra.id,b.id).ok);assert.equal(shield.shield,10);
 s.time=10;s.skillRuntime[h.id+':'+extra.id].readyAt=0;assert(e.castSkill(s,h.id,extra.id,b.id).ok);assert.equal(a.statuses.find(x=>x.type==='shield').shield,60);
}
{
 const {e,s,h,a,b}=fixture();const enemy=s.heroes.find(x=>x.id==='xia');enemy.id='zhonghui';enemy.jiufaZhonghui=true;b.hero='zhonghui';
 assert(e.applyNamedStatus(s,a,'misorder',12,b,{sourceHeroId:'zhonghui',activeSkill:{heroId:'zhonghui',skillId:'zhonghui.miduo'},castLock:4}));
 s.time=5;assert(e.castSkill(s,h.id,'s_lumeng.kuidiyangrui',b.id).ok);assert(e.hasStatus(s,b,'yehuo'));assert(!e.hasStatus(s,a,'shield'));assert.equal(a.lumengShieldReadyAt,undefined);
}
console.log('PASS 神吕蒙主动多目标、业火、护盾和其他主动负面状态');
