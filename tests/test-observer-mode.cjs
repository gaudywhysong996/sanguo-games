const assert=require('node:assert/strict');
const E=require('../src/engine.js'),G=require('../src/scenario-war.js');

const classic=E.createGame({observer:true});
assert.equal(classic.observer,true);
assert.equal(E.playerFaction(classic),null);
assert.deepEqual(E.aiFactions(classic).sort(),['shu','wei','wu']);
assert.deepEqual(Object.keys(classic.allianceReadyAt).sort(),['shu','wei','wu']);
assert.equal(classic.tokens,0);
E.validate(JSON.parse(JSON.stringify(classic)));
E.tick(classic,61);
assert.equal(classic.tokens,0);
assert(classic.armies.some(a=>a.owner==='shu'),'旁观模式下蜀也应由AI出兵');

const normal=E.createGame();
assert.equal(normal.observer,undefined);
assert.equal(E.playerFaction(normal),'shu');
assert.deepEqual(E.aiFactions(normal).sort(),['wei','wu']);
E.validate(JSON.parse(JSON.stringify(normal)));

const world=G.create(null);
assert.equal(world.player,null);
assert.equal(world.war.observer,true);
assert.equal(E.playerFaction(world.war),null);
assert.equal(E.aiFactions(world.war).length,8);
assert.equal(world.war.tokens,0);
G.validate(JSON.parse(JSON.stringify(world)));
G.tick(world,9);
assert(world.war.armies.some(a=>a.owner==='张角'),'旁观模式下原可选势力也应由AI出兵');

const finish=E.createGame({observer:true});
for(const city of finish.cities)city.owner='shu';
for(const hero of finish.heroes)if(hero.owner)hero.owner='shu';
finish.armies=[];
E.tick(finish,.1);
assert.equal(finish.ended,true);
assert.equal(finish.winner,'shu');

assert.throws(()=>E.validate({...E.createGame(),observer:false}),/旁观模式/);
console.log('PASS 通用旁观模式、全势力AI、旧玩家模式兼容、全国剧本与全局胜负');
