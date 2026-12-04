const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const copy=s=>JSON.parse(JSON.stringify(s));
function game(){const s=E.createGame();s.time=60;s.rngState=1;return s;}
function affinity(s,from,to,value){E.changeFactionAffinity(s,from,to,value-E.factionAffinity(s,from,to));}
function army(s,from,to,n){const c=E.city(s,from);c.troops=2000;c.grain=5000;c.money=2000;assert(E.send(s,from,to,n/c.troops));return s.armies.at(-1);}
test('evaluation is pure and includes both relations independently',()=>{const s=game(),before=copy(s);const base=E.aiAllianceEvaluation(s,'wei','wu');assert.deepEqual(s,before);affinity(s,'wei','wu',90);assert(E.aiAllianceEvaluation(s,'wei','wu').chance>base.chance);affinity(s,'wei','wu',50);affinity(s,'wu','wei',0);assert(E.aiAllianceEvaluation(s,'wei','wu').chance<base.chance);});
test('a strong shared enemy increases cooperation while its alliance removes that incentive',()=>{const s=game(),base=E.aiAllianceEvaluation(s,'wei','wu');for(const c of s.cities)if(c.owner==='shu')c.troops*=5;const threat=E.aiAllianceEvaluation(s,'wei','wu');assert(threat.sharedThreat>base.sharedThreat);assert(threat.chance>base.chance);s.alliances=[['wei','shu']];s.allianceExpiresAt={'shu:wei':210};assert.equal(E.aiAllianceEvaluation(s,'wei','wu').sharedThreat,0);});
test('imminent enemy troops increase desire for a truce; camped troops do not count as arriving',()=>{const s=game(),a=army(s,'jiangxia','wan',400);a.progress=.99;const underAttack=E.aiAllianceEvaluation(s,'wei','wu');assert(underAttack.relief>0);a.camped=true;const camped=E.aiAllianceEvaluation(s,'wei','wu');assert.equal(camped.relief,0);assert(underAttack.chance>camped.chance);});
test('committing an offensive reduces willingness to abandon it',()=>{const s=game();for(const c of s.cities)if(c.owner==='shu')c.troops=0;const a=army(s,'wan','jiangxia',400);a.progress=.1;const attacking=E.aiAllianceEvaluation(s,'wei','wu');assert(attacking.offensive>0);a.march.destination='xiangyang';a.to='xiangyang';const reinforcing=E.aiAllianceEvaluation(s,'wei','wu');assert.equal(reinforcing.offensive,0);assert(attacking.chance<reinforcing.chance);});
test('AI can propose to another AI and receiver independently accepts',()=>{const s=game();for(const [a,b] of [['wei','wu'],['wu','wei']])affinity(s,a,b,100);affinity(s,'wei','shu',0);E.aiProposeAlliance(s,'wei');assert.equal(E.pendingAllianceOffers(s,'wu').length,1);assert(!E.allied(s,'wei','wu'));s.rngState=1;E.aiProposeAlliance(s,'wu');assert(E.allied(s,'wei','wu'));assert.equal(s.allianceExpiresAt['wei:wu'],210);assert.equal(E.pendingAllianceOffers(s,'shu').length,0);E.validate(s);});
test('hostile AI rejects and cannot immediately reverse the same proposal',()=>{const s=game();affinity(s,'wu','wei',0);affinity(s,'wei','wu',0);assert(E.proposeAlliance(s,'wei','wu').ok);s.rngState=2000;E.aiProposeAlliance(s,'wu');assert(!E.allied(s,'wei','wu'));assert.equal(E.pendingAllianceOffers(s,'wu').length,0);assert.equal(E.proposeAlliance(s,'wu','wei').reason,'cooldown');assert.equal(E.proposeAlliance(s,'wei','wu').reason,'cooldown');});
test('player acceptance is never automated and one outgoing offer blocks additional invitations',()=>{const s=game();assert(E.proposeAlliance(s,'wei','shu').ok);const before=copy(s);E.aiProposeAlliance(s,'shu');E.aiProposeAlliance(s,'wei');assert.deepEqual(s,before);assert(!E.allied(s,'wei','shu'));});
test('no envoy, initiation limit and warmup skip proposals without advancing RNG',()=>{for(const mode of ['envoy','limit','warmup']){const s=game(),limit=E.CONFIG.allianceInitiationLimit;try{if(mode==='envoy')for(const h of s.heroes)if(h.owner==='wei')h.city=null;if(mode==='limit')E.CONFIG.allianceInitiationLimit=0;if(mode==='warmup')s.time=59;const before=copy(s);E.aiProposeAlliance(s,'wei');assert.deepEqual(s,before);}finally{E.CONFIG.allianceInitiationLimit=limit;}}});
test('accepting an incoming AI offer remains possible above the initiation cap',()=>{const s=game();affinity(s,'wu','wei',100);assert(E.proposeAlliance(s,'wei','wu').ok);const limit=E.CONFIG.allianceInitiationLimit;try{E.CONFIG.allianceInitiationLimit=0;E.aiProposeAlliance(s,'wu');assert(E.allied(s,'wei','wu'));}finally{E.CONFIG.allianceInitiationLimit=limit;}});
test('willingness failure uses a persisted directional cooldown without repeat rolls',()=>{const s=game();s.rngState=1000;E.aiProposeAlliance(s,'wei','shu');assert.equal(E.pendingAllianceOffers(s,'shu').length,0);const before=copy(s);E.aiProposeAlliance(s,'wei','shu');assert.deepEqual(s,before);const saved=E.validate(copy(s));E.aiProposeAlliance(saved,'wei','shu');assert.deepEqual(saved,s);});
test('normal ticks and pending AI offers reproduce after saving',()=>{const s=game();E.proposeAlliance(s,'wei','wu');const saved=E.validate(copy(s));for(let i=0;i<400&&!s.ended;i++){E.tick(s,.25);E.tick(saved,.25);}assert.deepEqual(saved,s);E.validate(saved);});
test('expired and eliminated offers never create treaties',()=>{for(const mode of ['expired','eliminated','ended']){const s=game();E.proposeAlliance(s,'wei','wu');if(mode==='expired')s.time=121;if(mode==='eliminated')for(const c of s.cities)if(c.owner==='wei')c.owner='shu';if(mode==='ended')s.ended=true;E.aiProposeAlliance(s,'wu');assert(!E.allied(s,'wei','wu'));}});
test('a pending incoming treaty is decided before either AI issues new attack orders',()=>{
  const s=game();s.aiClock=9;E.setFactionRuler(s,'wei',null);
  for(const c of s.cities)Object.assign(c,{troops:10000,grain:0,money:1000,rate:0,grainRate:0,moneyRate:0});
  const source=E.city(s,'wan');source.troops=1000;source.grain=4000;E.city(s,'jiangxia').troops=100;
  affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);assert(E.proposeAlliance(s,'wu','wei').ok);
  s.rngState=1;E.tick(s,.25);assert(E.allied(s,'wei','wu'));
  assert(!s.armies.some(a=>a.owner==='wei'&&E.city(s,E.armyDestination(a)).owner==='wu'));
  assert(!s.logs.some(l=>l.text.includes('首次主动进攻：吴对魏')));E.validate(s);
});
test('new AI allies cancel gathering, stop field combat and retain unrelated enemies',()=>{
  const s=game(),a=army(s,'wan','jiangxia',300),b=army(s,'jiangxia','wan',300);
  a.progress=.5;b.progress=.5;E.tick(s,.25);assert(a.fighting&&b.fighting);
  const troops=[a.troops,b.troops];assert(E.proposeAlliance(s,'wei','wu').ok);assert(E.respondAllianceOffer(s,'wei','wu',true).accepted);
  s.aiClock=0;E.tick(s,.25);assert(!a.fighting&&!b.fighting);assert.deepEqual([a.troops,b.troops],troops);assert(!E.allied(s,'wei','shu'));E.validate(s);
  const t=game(),g=army(t,'wan','jiangxia',300);g.progress=0;g.operation={target:'jiangxia',rally:'wan',phase:'gather',startedAt:t.time};
  assert(E.proposeAlliance(t,'wei','wu').ok);assert(E.respondAllianceOffer(t,'wei','wu',true).accepted);
  const saved=E.validate(copy(t));for(const v of [t,saved]){v.aiClock=0;E.tick(v,.25);}assert.deepEqual(t,saved);
  assert(!g.operation);assert(!t.armies.includes(g));assert.equal(E.city(t,'wan').troops,E.cityCapacity(E.city(t,'wan')));E.validate(t);
});
test('canceled rear troops keep their real origin for overflow and leave officers and wounded at rally',()=>{
  const s=game(),c=E.city(s,'changan'),rally=E.city(s,'wan');Object.assign(c,{troops:1000,grain:5000,money:2000});
  assert(E.send(s,c.id,'jiangxia',.3,'cao'));const a=s.armies.at(-1);
  a.from='wan';a.to='jiangxia';a.progress=0;a.march.via=null;a.wounded=12;
  a.operation={target:'jiangxia',rally:'wan',phase:'gather',startedAt:s.time};rally.troops=E.cityCapacity(rally);
  assert(E.proposeAlliance(s,'wu','wei').ok);assert(E.respondAllianceOffer(s,'wu','wei',true).accepted);
  s.aiClock=0;E.tick(s,.25);assert(a.overflowReturn);assert.equal(E.armyDestination(a),'changan');assert.equal(a.to,'wuguan');
  assert.equal(a.troops,300);assert.equal(s.heroes.find(h=>h.id==='cao').city,'wan');assert.equal(rally.wounded,12);E.validate(s);
});
test('a canceled home army settles its officer and wounded even when home is full',()=>{
  const s=game(),home=E.city(s,'changan');Object.assign(home,{troops:1000,grain:5000,money:2000});
  assert(E.send(s,home.id,'shangyong',.3,'cao'));const a=s.armies.at(-1);a.wounded=12;
  a.operation={target:'shangyong',rally:home.id,phase:'gather',startedAt:s.time};home.troops=E.cityCapacity(home);const grain=home.grain;
  assert(E.proposeAlliance(s,'shu','wei').ok);assert(E.respondAllianceOffer(s,'shu','wei',true).accepted);
  home.grainRate=0;s.aiClock=0;E.tick(s,.25);
  assert(!s.armies.includes(a));assert.equal(home.troops,E.cityCapacity(home));assert.equal(home.wounded,12);
  // The officer settles at home, then the 7-second officer round may redeploy him in the
  // same tick; a transfer route proves he was already stationed in the home city.
  const cao=s.heroes.find(h=>h.id==='cao');assert.equal(cao.army,null);
  assert(cao.city===home.id||cao.transfer?.route[0]===home.id);
  assert.equal(home.grain,grain+24);E.validate(s);
});
test('sustained fighting keeps eroding affinity in both directions every diplomacy pulse',()=>{
  const s=game(),a=army(s,'wan','jiangxia',400);
  affinity(s,'wei','wu',60);affinity(s,'wu','wei',60);
  s.diplomacy.nextBetrayalAt=60;s.aiClock=0;E.tick(s,.25);
  assert.equal(E.factionAffinity(s,'wei','wu'),58);assert.equal(E.factionAffinity(s,'wu','wei'),58);
  a.camped=true;s.diplomacy.nextBetrayalAt=s.time;s.aiClock=0;E.tick(s,.25);
  assert.equal(E.factionAffinity(s,'wei','wu'),58);assert.equal(E.factionAffinity(s,'wu','wei'),58);
  assert.deepEqual(E.validate(copy(s)),s);
});
test('mutual offensives and a dominant push veto AI treaties while the defender can still seek peace',()=>{
  const s=game();affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);
  army(s,'wan','jiangxia',400);for(const c of s.cities)if(c.owner==='wei')c.troops=8000;const b=army(s,'jiangxia','wan',400);
  assert.equal(E.aiAllianceEvaluation(s,'wei','wu').reason,'war');assert.equal(E.aiAllianceEvaluation(s,'wei','wu').chance,0);
  assert(E.proposeAlliance(s,'wei','wu').ok);
  const rng=s.rngState;E.aiProposeAlliance(s,'wu');
  assert(!E.allied(s,'wei','wu'));assert.equal(E.pendingAllianceOffers(s,'wu').length,0);assert.equal(s.rngState,rng);
  b.camped=true;
  assert.equal(E.aiAllianceEvaluation(s,'wei','wu').chance,0);assert.equal(E.aiAllianceEvaluation(s,'wei','wu').reason,'war');
  assert(E.aiAllianceEvaluation(s,'wu','wei').chance>0);assert.notEqual(E.aiAllianceEvaluation(s,'wu','wei').reason,'war');
  E.validate(s);
});
test('a dominant attacker never offers its outmatched enemy a treaty',()=>{
  const s=game();affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);
  for(const c of s.cities)if(c.owner==='wei')c.troops=8000;
  army(s,'wan','jiangxia',400);
  const rng=s.rngState;E.aiProposeAlliance(s,'wei','wu');
  assert.equal(E.pendingAllianceOffers(s).length,0);assert(!E.allied(s,'wei','wu'));assert.equal(s.rngState,rng);
  const saved=E.validate(copy(s));assert.deepEqual(saved,s);
});
// The rally-point columns are not pressuring anyone yet, but the war order already names a
// city of that faction, so the offensive promise must still veto the treaty.
function gathering(s){
  const c=E.city(s,'wan');Object.assign(c,{troops:1000,grain:5000,money:2000});
  s.heroes.find(h=>h.id==='cao').city='wan';
  assert(E.send(s,'wan','jiangxia',.3,'cao'));const a=s.armies.at(-1);
  a.progress=0;a.operation={target:'jiangxia',rally:'wan',phase:'gather',startedAt:s.time};
  return a;
}
test('a dominant attacker still refuses treaties while every column only gathers',()=>{
  const s=game();affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);
  for(const c of s.cities)if(c.owner==='wei')c.troops=8000;
  gathering(s);
  assert.equal(E.aiAllianceEvaluation(s,'wei','wu').reason,'war');
  assert.equal(E.aiAllianceEvaluation(s,'wei','wu').chance,0);
  const rng=s.rngState;E.aiProposeAlliance(s,'wei','wu');
  assert.equal(E.pendingAllianceOffers(s).length,0);assert(!E.allied(s,'wei','wu'));assert.equal(s.rngState,rng);
  // The pressed defender keeps suing for peace, and the attacker still signs with third parties.
  assert(E.aiAllianceEvaluation(s,'wu','wei').chance>0);
  assert.notEqual(E.aiAllianceEvaluation(s,'wu','wei').reason,'war');
  assert(E.aiAllianceEvaluation(s,'wei','shu').reason!=='war');
  E.validate(s);
});
test('an ordered offensive against another faction never vetoes unrelated treaties',()=>{
  for(const mode of ['reowned','third-party','withdrawn','cleared']){
    const s=game();affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);
    for(const c of s.cities)if(c.owner==='wei')c.troops=8000;
    const a=gathering(s);
    if(mode==='reowned')E.city(s,'jiangxia').owner='shu';
    if(mode==='third-party'){a.to='shangyong';a.march.destination='shangyong';a.operation.target='shangyong';}
    if(mode==='withdrawn')a.withdrawal={route:['wan']};
    if(mode==='cleared'){delete a.operation;a.to='xiangyang';a.march.destination='xiangyang';}
    assert.notEqual(E.aiAllianceEvaluation(s,'wei','wu').reason,'war',mode);
    assert(E.aiAllianceEvaluation(s,'wei','wu').chance>0,mode);
  }
});
test('the diplomacy pass inside a normal tick honours a gathering offensive order',()=>{
  const build=mode=>{
    const s=game();s.aiClock=E.CONFIG.aiInterval-.25;
    affinity(s,'wei','wu',100);affinity(s,'wu','wei',100);affinity(s,'wei','shu',0);affinity(s,'shu','wei',0);
    for(const c of s.cities)if(c.owner==='wei')c.troops=8000;else if(c.owner==='shu')c.troops=100;
    const a=gathering(s);
    if(mode==='cleared'){delete a.operation;a.to='xiangyang';a.march.destination='xiangyang';}
    E.tick(s,.25);return s;
  };
  const held=build('gathered'),free=build('cleared');
  assert(!E.allied(held,'wei','wu'));assert.equal(E.pendingAllianceOffers(held,'wu').length,0);
  assert(E.allied(free,'wei','wu')||E.pendingAllianceOffers(free,'wu').length>0);
  E.validate(held);E.validate(free);
});
console.log(`${passed} AI alliance tests passed`);
