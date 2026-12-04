const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const h=(s,id)=>s.heroes.find(h=>h.id===id);
test('intelligence gains accumulate by tier with a 98 percent ceiling',()=>{for(const [intelligence,p] of [[0,.3],[60,.42],[80,.46],[85,.485],[90,.51],[95,.56],[100,.61],[110,.71],[130,.91],[133,.94],[134,.95],[136,.97],[137,.98],[1000,.98]])assert(Math.abs(E.allianceChance({intelligence})-p)<1e-12);});
test('envoys must be resident friendly officers, including appointed governors',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);assert(E.allianceEnvoys(s).some(h=>h.id==='liu'));assert(E.send(s,'jiangling','xiangyang',.4,'liu'));assert(E.transferHero(s,'xu','yongan'));assert(!E.allianceEnvoys(s).some(h=>['liu','xu','cao','zhuge'].includes(h.id)));});
test('rejection starts cooldown without consuming resources or office',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);h(s,'liu').intelligence=0;s.rngState=1000;const before=JSON.parse(JSON.stringify(s));const result=E.alliance(s,'wei','liu');assert.deepEqual(result,{ok:true,action:'attempt',success:false,chance:.3});assert(!E.allied(s,'shu','wei'));before.rngState=s.rngState;before.logs=s.logs;before.allianceReadyAt=s.allianceReadyAt;assert.deepEqual(s,before);});
test('successful attempts stop hostility and can trigger alliance victory',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;assert(E.alliance(s,'wei','liu').success);assert(E.allied(s,'shu','wei'));assert(!s.ended);s.rngState=1;assert(E.alliance(s,'wu','liu').success);assert.equal(s.winner,'alliance');});
test('invalid attempts consume neither random rolls nor game state',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);for(const [f,id] of [['shu','liu'],['missing','liu'],['wei',null],['wei','cao'],['wei','zhuge']]){const before=JSON.stringify(s);assert.equal(E.alliance(s,f,id).ok,false);assert.equal(JSON.stringify(s),before);}for(const c of s.cities)if(c.owner==='wei')c.owner='wu';const before=JSON.stringify(s);assert.equal(E.alliance(s,'wei','liu').reason,'eliminated');assert.equal(JSON.stringify(s),before);});
test('breaking an existing alliance is unconditional and does not draw random',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.alliances=[['shu','wei']];const rng=s.rngState;assert.deepEqual(E.alliance(s,'wei'),{ok:true,action:'break'});assert(!E.allied(s,'shu','wei'));assert.equal(s.rngState,rng);});
test('save reload preserves next diplomatic random result',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1000;h(s,'liu').intelligence=0;assert(!E.alliance(s,'wei','liu').success);const copy=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(E.alliance(s,'wei','liu'),E.alliance(copy,'wei','liu'));assert.deepEqual(s,copy);});
test('cooldowns are independent, block rerolls, expire at ninety and survive reload',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1000;h(s,'liu').intelligence=0;E.alliance(s,'wei','liu');assert.equal(E.allianceRemaining(s,'wei'),90);assert.equal(E.allianceRemaining(s,'wu'),0);const before=JSON.stringify(s);assert.equal(E.alliance(s,'wei','xu').reason,'cooldown');assert.equal(JSON.stringify(s),before);const copy=E.validate(JSON.parse(before));copy.time=89.75;assert.equal(E.alliance(copy,'wei','liu').remaining,.25);copy.time=90;assert(E.alliance(copy,'wei','liu').ok);assert.equal(E.allianceRemaining(copy,'wei'),90);});
test('breaking does not reset cooldown; legacy saves gain it once and current saves require it',()=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;E.alliance(s,'wei','liu');E.alliance(s,'wei');assert.equal(E.alliance(s,'wei','liu').reason,'cooldown');const old=require('./testing-fixtures.cjs').fundedGame(E);old.version=12;delete old.allianceReadyAt;const migrated=E.validate(old);assert.deepEqual(migrated.allianceReadyAt,{wei:0,wu:0});for(const value of [undefined,{wei:-1,wu:0},{wei:0},{wei:0,wu:0,shu:0}]){const bad=require('./testing-fixtures.cjs').fundedGame(E);bad.allianceReadyAt=value;assert.throws(()=>E.validate(bad));}});
test('successful alliance expires at exactly 150 game seconds and logs once',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;E.alliance(s,'wei','liu');assert.equal(E.allianceDurationRemaining(s,'wei'),150);
 s.time=149.5;E.tick(s,.25);assert(E.allied(s,'shu','wei'));assert.equal(E.allianceDurationRemaining(s,'wei'),.25);
 E.tick(s,.25);assert(!E.allied(s,'shu','wei'));assert.deepEqual(s.allianceExpiresAt,{});assert.equal(E.allianceRemaining(s,'wei'),0);
 const logs=s.logs.filter(l=>l.text.includes('联盟到期'));assert.equal(logs.length,1);assert.equal(logs[0].time,150);E.tick(s,.25);assert.equal(s.logs.filter(l=>l.text.includes('联盟到期')).length,1);
 s.rngState=1;assert(E.alliance(s,'wei','liu').success);assert.equal(E.allianceDurationRemaining(s,'wei'),150);
});
test('tick crossing expiry matches split steps and loaded saves retain deadlines',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;E.alliance(s,'wei','liu');s.time=149.9;
 const copy=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(copy.allianceExpiresAt['shu:wei'],150);
 E.tick(s,.25);const first=150-copy.time;E.tick(copy,first);E.tick(copy,.25-first);assert.deepEqual(s,copy);assert(!E.allied(s,'shu','wei'));
});
test('manual break removes deadline and failure never creates one',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;E.alliance(s,'wei','liu');E.alliance(s,'wei');assert.deepEqual(s.allianceExpiresAt,{});
 s.time=90;s.rngState=1000;h(s,'liu').intelligence=0;assert(!E.alliance(s,'wei','liu').success);assert.deepEqual(s.allianceExpiresAt,{});
});
test('legacy alliances migrate once and malformed expiry saves are rejected',()=>{
 const old=require('./testing-fixtures.cjs').fundedGame(E);old.version=15;old.time=50;old.alliances=[['wei','shu']];delete old.allianceExpiresAt;E.validate(old);assert.deepEqual(old.allianceExpiresAt,{'shu:wei':200});old.time=60;E.validate(old);assert.equal(E.allianceDurationRemaining(old,'wei'),140);
 for(const value of [undefined,null,[],{}, {'shu:wei':-1},{'shu:wei':'170'},{'shu:wei':Infinity},{'shu:wei':200,'shu:wu':200}]){const bad=JSON.parse(JSON.stringify(old));bad.allianceExpiresAt=value;assert.throws(()=>E.validate(bad));}
 const expired=JSON.parse(JSON.stringify(old));expired.time=200;E.validate(expired);E.tick(expired,.25);assert(!E.allied(expired,'shu','wei'));
});
test('alliance victory keeps ended games frozen',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;E.alliance(s,'wei','liu');s.rngState=1;E.alliance(s,'wu','liu');const before=JSON.stringify(s);E.tick(s,121);assert.equal(JSON.stringify(s),before);
});
test('alliance lookups follow direct list edits without stale caching',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);
 assert(!E.allied(s,'shu','wei'));
 s.alliances.push(['shu','wei']);assert(E.allied(s,'shu','wei'));
 s.alliances.splice(0,1);assert(!E.allied(s,'shu','wei'));
 s.alliances=[['shu','wei'],['wei','wu']];assert(E.allied(s,'shu','wei')&&E.allied(s,'wei','wu')&&!E.allied(s,'shu','wu'));
 s.alliances=[['shu','wu']];assert(!E.allied(s,'shu','wei')&&E.allied(s,'shu','wu'));
});
console.log(`${passed} alliance tests passed`);
