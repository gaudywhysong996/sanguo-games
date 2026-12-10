const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({console,structuredClone});
for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,armyCombatStats,'),ctx);
function fixture(){const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_zhang';for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,h,a,b};}
function cloneArmy(s,original,troops,wounded){const a=structuredClone(original);a.id='a'+s.nextArmy++;a.hero=null;a.deputies=[];a.troops=troops;a.sortieTroops=1000;a.wounded=wounded;s.armies.push(a);return a;}
{
 const {e,s,h,a}=fixture();assert(e.castSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).ok);assert(e.hasStatus(s,a,'cover'));assert.equal(a.statuses.find(x=>x.type==='cover').expiresAt,12);
}
{
 const {e,s,h,a}=fixture();assert(!e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);a.wounded=100;const before=a.troops;assert(e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert(a.troops>before);assert(a.wounded<100);
}
{
 const {e,s,h,a}=fixture();a.wounded=100;e.applyNamedStatus(s,a,'healBlock',10);assert(!e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert.equal(a.wounded,100);
}
{
 const {e,s,h,a,b}=fixture(),friend=cloneArmy(s,a,500,0);assert(e.castSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).ok);const before=a.troops;e.settleHits(s,[{a:b,b:friend,amount:100,normal:true,field:true}],null,true);assert.equal(friend.troops,420);assert.equal(a.troops,before-20);
}
{
 const {e,s,h,a,b}=fixture();assert.equal(e.quoteSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).plans[0].allyCount,0);const friend=cloneArmy(s,a,500,100);assert.equal(e.quoteSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).plans[0].allyCount,1);assert(e.applyNamedStatus(s,friend,'isolation',10,b));assert.equal(e.quoteSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).plans[0].allyCount,0);assert(!e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert.equal(friend.wounded,100);
}
{
 const {e,s,h,a,b}=fixture(),enemy2=cloneArmy(s,b,800,0);for(const enemy of [b,enemy2]){assert(e.applyNamedStatus(s,enemy,'huwei',12,a,{sourceHeroId:'s_zhang'}));enemy.statuses.find(x=>x.type==='huwei').stacks=4;}
 a.troops=900;a.sortieTroops=1000;a.wounded=100;const friends=[cloneArmy(s,a,100,500),cloneArmy(s,a,300,500),cloneArmy(s,a,500,500),cloneArmy(s,a,700,500)];
 const q=e.quoteSkill(s,h.id,'s_zhang.renxinhuji',a.id);assert(q.ok);const p=q.plans[0];assert.deepEqual(Array.from(p.packets,x=>x.targetId),friends.slice(0,3).map(x=>x.id));const expected=75+e.armyCombatStats(s,a).might*.7;for(const item of p.packets)assert(Math.abs(item.amount-expected)<1e-7);assert(e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert.equal(a.wounded,100);assert.equal(friends[3].wounded,500);assert.equal(b.statuses.find(x=>x.type==='huwei').stacks,4);
}
{
 const {e,s,h,a,b}=fixture();a.wounded=100;s.heroes.find(x=>x.id==='xia').id='s_lvbu';b.hero='s_lvbu';assert(e.applyNamedStatus(s,a,'yuanmen',15,b,{sourceHeroId:'s_lvbu'}));a.statuses.find(x=>x.type==='yuanmen').stacks=8;s.rngState=0;const before=a.troops;assert(e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert.equal(a.troops,before);assert.equal(a.wounded,100);
}
{
 const {e,s,h,a}=fixture();a.wounded=100;a.hero='zhao';a.deputies=['s_zhang'];assert(!e.castSkill(s,h.id,'s_zhang.renxinhuji',a.id).ok);assert(!e.castSkill(s,h.id,'s_zhang.chenmuhengmao',a.id).ok);
}
console.log('PASS 张飞主动掩护、分摊、群疗排序与上限、印记、封疗和主将限制');
