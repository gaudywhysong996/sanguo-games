const assert=require('node:assert/strict'),E=require('../src/engine.js'),W=require('../src/world-map.js');
const s=require('./testing-fixtures.cjs').fundedGame(E),old={scenario:'classic'};
assert(W.neighbors('puyang').some(site=>site.id==='beihai'),'濮阳与北海应有直接道路');
assert(W.neighbors('beihai').some(site=>site.id==='puyang'),'濮阳与北海应能双向通行');
assert(E.roadsFor({scenario:'world'}).some(([a,b])=>a==='puyang'&&b==='beihai'),'全国战局应使用这条道路');
assert(!E.roadsFor(old).some(([a,b])=>a==='puyang'&&b==='beihai'),'荆襄战局道路不应受影响');
assert.equal(W.travel('puyang','beihai').terrainId,'hills','濮阳—北海应为丘陵道路');
assert.equal(W.travel('puyang','beihai').crossing,false,'该道路未配置渡河效果');
for(const [a,b] of [...W.roads,...E.ROADS,...E.roadsFor(old)]){
 const t=W.travel(a,b);assert(t);assert.equal(t,W.travel(b,a));
 assert(W.terrainTypes[t.terrainId]);assert(t.terrainTags.includes(t.terrainId));
 assert(t.damageFactor>0&&t.damageFactor<=1);
 if(t.crossing){assert.equal(t.waterType,t.river==='长江'?'greatRiver':'river');assert(t.terrainTags.includes(t.waterType));}
 else assert.equal(t.waterType,null);
}
for(const [from,to,speed,damage,type] of [
 ['jiangling','xiangyang',1,1,null],['chai','lujiang',.85*.7,.8,'greatRiver'],
 ['shangyong','xiangyang',.75*.8,.85*.9,'river'],['pingyuan','puyang',.8,.9,'river'],['pingyuan','beihai',.8,.9,'river'],['puyang','beihai',.85,1,null],
 ['hanzhong','changan',.55,.8,null],['changan','wuguan',.75,.85,null]
]){
 const t=W.travel(from,to);assert.equal(t.speedFactor,speed);assert.equal(t.damageFactor,damage);assert.equal(t.waterType,type);
 const a={from,to,troops:10000,morale:80},b={from:to,to:from,troops:10000,morale:106};
 const mods=E.modifiers();const raw=E.troopBaseDamage(10000)*mods.attack*(1-mods.reduction);
 const hits=E.losses(s,a,b,0,0,()=>1);
 assert.equal(hits.b,Math.round(raw*damage*.9));assert.equal(hits.a,Math.round(raw*damage*1.1));
 const plainDef={...b,from:undefined,to:undefined};assert.equal(E.losses(s,a,plainDef,0,0,()=>1).b,Math.round(raw*.9));
 const c={id:'test',owner:'shu',troops:10000,defense:0};
 assert.equal(E.losses(s,a,c,0,0,()=>1).b,Math.round(raw*.9));
}
console.log('PASS 所有道路覆盖、双向地形、长江分类、叠乘、野战最终伤害、士气顺序及攻城边界');
