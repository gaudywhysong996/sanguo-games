const assert=require('node:assert/strict'),E=require('../src/engine.js'),H=require('../src/heroes.js'),S=require('../src/scenario-184.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function generic(id){const s={time:0,factions:['a','b'],heroes:[{id,owner:'a'}]};E.initializeRulers(s,{leaders:{a:id}});E.initializeDiplomacy(s);return s;}
// AI sandbox retains demo cities/army mechanics, swapping the ruler identity only.
function battle(id,seed=1){const s=E.createGame();const h=s.heroes.find(h=>h.id==='cao');Object.assign(h,{id,name:H.byId[id].name});for(const c of s.cities)if(c.governor==='cao')c.governor=id;s.rulers.leaders.wei=id;s.rulers.leaders.wu=null;s.rngState=seed;return s;}
test('38 immutable profiles match catalogue; Han Sui excluded and fantasy eligibility explicit',()=>{
 assert.equal(Object.keys(H.rulers).length,38);assert(!H.rulers.hansui);assert(Object.isFrozen(H.rulers));assert.equal(H.rulers.gongsundu.name,'公孙度');
 for(const [id,p] of Object.entries(H.rulers)){assert.equal(p.name,H.byId[id].name);assert(Object.isFrozen(p));for(const key of ['expansion','welfare','risk','honor'])assert(Number.isFinite(p[key])&&p[key]>=0&&p[key]<=100);}
 assert.deepEqual(Object.values(H.rulers).filter(p=>p.eligibility==='fantasy').map(p=>p.id).sort(),['dengai','zhonghui']);
 assert.equal(H.rulers.liuzhang.welfare,95);assert.equal(H.rulers.sunjian.expansion,95);
});
test('new demo and historical roster explicitly appoint their rulers',()=>{
 const s=E.createGame();assert.deepEqual(s.rulers.leaders,{shu:'liu',wei:'cao',wu:'sun'});
 const r=E.createScenarioRoster(S);for(const f of S.factions){assert.equal(r.rulers.leaders[f.name],f.leaderId);assert.equal(E.factionRuler(r,f.name).name,f.name);}E.validateScenarioRoster(copy(r));
});
test('old save migration is idempotent and preserves diplomacy, RNG, research and armies',()=>{
 const s=E.createGame();E.changeFactionAffinity(s,'wei','shu',-12);E.alliance(s,'wei','liu');delete s.rulers;
 const old=copy(s),loaded=E.validate(s);assert.equal(loaded.version,22);const without=copy(loaded);delete without.rulers;assert.deepEqual(without,old);
 const saved=copy(loaded);assert.deepEqual(E.validate(copy(loaded)),saved);
 const roster=E.createScenarioRoster(S);delete roster.rulers;assert.equal(E.validateScenarioRoster(roster).rulers.leaders['孙坚'],'sunjian');
});
test('malformed fields, missing faction, duplicate rulers and disallowed eligibility are rejected',()=>{
 for(const mutate of [s=>s.rulers=null,s=>s.rulers.version=2,s=>s.rulers.mode='bad',s=>delete s.rulers.leaders.wei,s=>s.rulers.leaders.extra=null,s=>s.rulers.leaders.wei='zhao',s=>s.rulers.leaders.wei='hansui',s=>s.rulers.leaders.wei='liu']){const s=E.createGame();mutate(s);assert.throws(()=>E.validate(s));}
 const s={factions:['a'],heroes:[{id:'dengai',owner:'a'}]};assert.throws(()=>E.initializeRulers(s,{leaders:{a:'dengai'}}));assert.equal(s.rulers,undefined);E.initializeRulers(s,{mode:'fantasy',leaders:{a:'dengai'}});assert.equal(E.factionPersonality(s,'a').id,'dengai');
});
test('generic scenarios do not infer rulers from faction names; invalid initialization is atomic',()=>{
 const s={factions:['刘表','other'],heroes:[{id:'liubiao',owner:'刘表'}],kind:'scenario-roster'};E.initializeRulers(s);assert.equal(E.factionPersonality(s,'刘表'),null);
 const before=copy(s);assert.throws(()=>E.initializeRulers(s,{leaders:{other:'liubiao'}}));assert.deepEqual(s,before);
 assert(!E.setFactionRuler(s,'other','liubiao').ok);assert.deepEqual(s,before);assert(E.setFactionRuler(s,'刘表','liubiao').ok);
});
test('changing ruler preserves affinities/treaties/orders and unavailable affiliation falls back without succession',()=>{
 const s=E.createGame(),before=copy(s);assert(E.setFactionRuler(s,'wei',null).ok);const expected=copy(before);expected.rulers.leaders.wei=null;assert.deepEqual(s,expected);
 assert(!E.setFactionRuler(s,'wei','zhao').ok);assert(E.setFactionRuler(s,'wei','cao').ok);Object.assign(s.heroes.find(h=>h.id==='cao'),{owner:null,city:null});for(const c of s.cities)if(c.governor==='cao')c.governor=null;assert.equal(E.factionRuler(s,'wei'),null);assert.equal(E.factionPolicy(s,'wei').betrayalMultiplier,1);E.validate(s);
});
test('honor is actor-directed and multiplies the original betrayal curve without changing alliance chance',()=>{
 const low=generic('lvbu'),high=generic('liuzhang');near(E.betrayalChance(low,'a','b'),.14);near(E.betrayalChance(high,'a','b'),.07);near(E.betrayalChance(high,'b','a'),.10);
 for(const s of [low,high]){E.changeFactionAffinity(s,'a','b',50);near(E.betrayalChance(s,'a','b'),0);near(E.factionAllianceChance(s,'a','b',{intelligence:100}),.61);E.changeFactionAffinity(s,'b','a',50);near(E.factionAllianceChance(s,'a','b',{intelligence:100}),.98);}
});
test('pure policy queries preserve state and work with minimal diplomacy adapters',()=>{
 const s=generic('liubiao'),before=copy(s);E.factionPolicy(s,'a');E.factionPersonality(s,'a');E.aiAttackRequirement(s,'a',{troops:1000});assert.deepEqual(s,before);
 near(E.betrayalChance({factions:['x','y']},'x','y'),.1);
});
test('cautious rulers require larger armies and welfare blocks damaged offensive donors',()=>{
 const calm=battle('liuzhang'),bold=battle('lvbu'),c=E.city(calm,'changan'),b=E.city(bold,'changan');
 assert(E.aiAttackRequirement(calm,'wei',{troops:1000})>E.aiAttackRequirement(bold,'wei',{troops:1000}));
 c.publicSupport=b.publicSupport=50;assert(!E.rulerAllowsOffense(calm,c));assert(E.rulerAllowsOffense(bold,b));
 c.publicSupport=100;c.durability=E.cityMaxDurability(c,calm)*.5;assert(!E.rulerAllowsOffense(calm,c));
 c.durability=E.cityMaxDurability(c,calm);c.grain=100;assert(!E.rulerAllowsOffense(calm,c));c.grain=5000;assert(E.rulerAllowsOffense(calm,c));
});
test('expansion produces more new attack plans across identical seeds, within dispatch limits',()=>{
 function count(id){let n=0;for(let i=0;i<80;i++){const s=battle(id,(i*137123457)>>>0);s.aiClock=9;E.tick(s,.25);const armies=s.armies.filter(a=>a.owner==='wei'&&a.operation);if(armies.length)n++;for(const a of armies){assert(a.troops<=400);assert(E.city(s,a.march.origin).grain>=0);}}return n;}
 const active=count('dongzhuo'),passive=count('liuzhang');assert(active>passive+15,`${active} vs ${passive}`);
});
test('welfare preferences change research selection without resource bonuses',()=>{
 const choices=[];for(const id of ['liuzhang','dongzhuo']){const s=battle(id);s.time=60;for(const c of s.cities){c.troops=100;c.grain=6000;c.money=2000;}s.aiClock=9;E.tick(s,.25);const t=E.TECHNOLOGIES.find(t=>t.id===s.research.wei.active?.id);assert(t);choices.push(t.branch);}
 assert.notEqual(choices[0],'military');assert.equal(choices[1],'military');
});
test('defense still reinforces with low public support despite welfare offense restriction',()=>{
 // Keep both sides comparable: an overwhelming attacker ignores the support floor by design.
 const s=battle('liuzhang');for(const c of s.cities){c.publicSupport=0;c.morale=100;c.rate=0;c.grainRate=0;c.grain=6000;c.money=5000;c.troops=c.owner==='wei'?600:100;}
 E.city(s,'hanzhong').troops=0;E.city(s,'shangyong').troops=1500;s.aiClock=9;
 const strength=f=>s.cities.filter(c=>c.owner===f).reduce((n,c)=>n+100+c.troops,0);assert(strength('wei')<strength('shu')*1.5);
 E.tick(s,.25);
 assert(s.armies.some(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='hanzhong'));
 assert(!s.armies.some(a=>a.owner==='wei'&&a.operation));
});
test('offensive grain reserve applies only to offense and queries do not spend it',()=>{
 const s=battle('liuzhang'),c=E.city(s,'changan');c.grain=500;c.troops=1200;E.city(s,'shangyong').troops=1;
 const before=copy(s),attack=E.aiSafePlan(s,c,'shangyong');assert(attack.reduce((n,a)=>n+a.troops,0)<=25);assert.deepEqual(s,before);
 assert(E.aiSafePlan(s,c).reduce((n,a)=>n+a.troops,0)>25);
});
test('actual gathering waits for cautious ruler but releases the same force for a bold ruler',()=>{
 for(const [id,expected] of [['liuzhang','gather'],['lvbu','attack']]){
  const s=battle(id);for(const c of s.cities){c.troops=0;c.grain=0;c.rate=0;c.grainRate=0;c.money=5000;}
  const home=E.city(s,'hanzhong'),target=E.city(s,'shangyong');home.troops=2000;home.grain=6000;target.troops=1000;
  for(let i=0;i<2;i++){assert(E.send(s,home.id,target.id,(400.000001)/home.troops));const a=s.armies.at(-1);a.operation={target:target.id,rally:home.id,phase:'gather',startedAt:0};}
  s.aiClock=0;E.tick(s,.25);assert(s.armies.length===2);assert(s.armies.every(a=>a.operation.phase===expected));
 }
});
test('invalid appointment does not initialize missing state or accept prototype names',()=>{
 const s={factions:['a'],heroes:[{id:'cao',owner:'a'}]},before=copy(s);
 for(const id of ['toString','hansui',undefined,{},'dengai']){assert(!E.setFactionRuler(s,'a',id).ok);assert.deepEqual(s,before);}
});
test('save/reload produces identical future decisions under the same random seed',()=>{
 const a=E.createGame();a.rngState=99;const b=E.validate(copy(a));for(let i=0;i<180;i++){E.tick(a,.25);E.tick(b,.25);}assert.deepEqual(a,b);
});
test('DOM diplomacy shows ruler traits and refreshes after saved appointment changes',()=>{
 const {createHarness}=require('./test-world-map.cjs'),h=createHarness(true),s=E.createGame();h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();assert(h.get('diplomacy').innerHTML.includes('扩张 95 · 安民 75'));assert(h.get('diplomacy').innerHTML.includes('冒险 65 · 守约 40'));
 E.setFactionRuler(s,'wei',null);h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();assert(h.get('diplomacy').innerHTML.includes('暂无君主'));
});
console.log(`${passed} ruler personality tests passed`);
