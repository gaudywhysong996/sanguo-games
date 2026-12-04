const assert=require('node:assert/strict'),E=require('../src/engine.js');let passed=0;
function test(n,f){try{f();passed++;console.log('PASS '+n);}catch(e){process.exitCode=1;console.error('FAIL '+n+'\n'+e.stack);}}
const copy=s=>JSON.parse(JSON.stringify(s));
test('150 default applies to new treaties, existing deadlines stay untouched',()=>{const s=E.createGame();s.rngState=1;assert(E.alliance(s,'wei','liu').success);assert.equal(s.allianceExpiresAt['shu:wei'],150);s.allianceExpiresAt['shu:wei']=120;assert.equal(E.validate(copy(s)).allianceExpiresAt['shu:wei'],120);});
test('offers require explicit consent; acceptance starts full duration and adds friendship once',()=>{const s=E.createGame(),rng=s.rngState;assert(E.proposeAlliance(s,'wei','shu').ok);assert(!E.allied(s,'wei','shu'));assert.equal(E.factionAffinity(s,'shu','wei'),50);s.time=20;assert(E.respondAllianceOffer(s,'wei','shu',true).accepted);assert.equal(s.allianceExpiresAt['shu:wei'],170);assert.equal(E.factionAffinity(s,'shu','wei'),53);assert.equal(s.rngState,rng);assert(!E.respondAllianceOffer(s,'wei','shu',true).ok);});
test('rejection/expiration do not ally, charge friendship or reset offer cooldown',()=>{for(const expire of [false,true]){const s=E.createGame();E.proposeAlliance(s,'wei','shu');if(expire)s.time=60;const r=E.respondAllianceOffer(s,'wei','shu',false);assert.equal(r.ok,!expire);assert(!E.allied(s,'wei','shu'));assert.equal(E.factionAffinity(s,'shu','wei'),50);assert.equal(E.proposeAlliance(s,'wei','shu').reason,'cooldown');}});
test('offer saves retain pending decision, lifetime and strict validation',()=>{const s=E.createGame();E.proposeAlliance(s,'wei','shu');const saved=E.validate(copy(s));assert.deepEqual(saved,s);for(const mutate of [o=>o.pending[0].duration=-1,o=>o.pending[0].to='bad',o=>o.pending.push(copy(o.pending[0])),o=>o.ready[0].readyAt=NaN,o=>o.pending[0].createdAt=1]){const bad=copy(s);mutate(bad.allianceOffers);assert.throws(()=>E.validate(bad));}const old=E.createGame();delete old.allianceOffers;E.validate(old);assert.deepEqual(E.pendingAllianceOffers(old,'shu'),[]);});
test('proposal checks both sender and target against the two-ally cap',()=>{const s=E.createGame();s.factions=['shu','wei','wu','x'];s.cities[0].owner='x';E.initializeRulers(s,{leaders:{shu:'liu',wei:'cao',wu:'sun',x:null}});delete s.diplomacy;E.initializeDiplomacy(s);s.alliances=[['shu','wei'],['shu','wu']];assert.equal(E.CONFIG.allianceInitiationLimit,2);assert.equal(E.alliancePartnerCount(s,'shu'),2);const before=copy(s);assert.equal(E.proposeAlliance(s,'x','shu').reason,'target-limit');assert.deepEqual(s,before);s.alliances=[['wei','wu'],['wei','x']];assert.equal(E.proposeAlliance(s,'wei','shu').reason,'limit');assert.equal(E.proposeAlliance(s,'shu','wei').reason,'target-limit');assert.equal(E.alliance(s,'wei','liu').reason,'target-limit');});
test('AI sender cap and duplicate proposals do not consume random or create requests',()=>{const s=E.createGame();const cap=E.CONFIG.allianceInitiationLimit;try{E.CONFIG.allianceInitiationLimit=0;const before=copy(s);assert.equal(E.proposeAlliance(s,'wei','shu').reason,'limit');assert.deepEqual(s,before);}finally{E.CONFIG.allianceInitiationLimit=cap;}assert(E.proposeAlliance(s,'wei','shu').ok);assert.equal(E.proposeAlliance(s,'wei','shu').reason,'pending');});
test('AI willingness produces pending proposals, with no automatic player alliance',()=>{const s=E.createGame();s.time=60;s.rngState=1;E.changeFactionAffinity(s,'wei','shu',50);E.aiProposeAlliance(s,'wei');assert.equal(E.pendingAllianceOffers(s,'shu').length,1);assert(!E.allied(s,'wei','shu'));const rng=s.rngState;E.aiProposeAlliance(s,'wei');assert.equal(s.rngState,rng);});
test('eliminated factions and expired offers cannot be accepted',()=>{const s=E.createGame();E.proposeAlliance(s,'wei','shu');for(const c of s.cities)if(c.owner==='wei')c.owner='wu';assert(!E.respondAllianceOffer(s,'wei','shu',true).ok);assert(!E.allied(s,'wei','shu'));});
test('scenario preset alliances above cap are retained',()=>{const scenario=require('../src/scenario-184.js'),s=E.createScenarioRoster(scenario);const before=copy(s.alliances);assert(s.alliances.length===21);assert(E.alliancePartnerCount(s,'何进')===6);assert(!E.canInitiateAlliance(s,'何进'));E.validateScenarioRoster(s);assert.deepEqual(s.alliances,before);});
test('normal game AI tick issues a request without accepting on player behalf',()=>{const s=E.createGame();s.time=60;s.aiClock=9;s.rngState=1;E.changeFactionAffinity(s,'wei','shu',50);E.changeFactionAffinity(s,'wu','shu',50);for(const c of s.cities){c.troops=100;c.grain=0;c.rate=0;c.grainRate=0;c.money=0;c.moneyRate=0;}E.tick(s,.25);assert(E.pendingAllianceOffers(s,'shu').length>0);assert(!E.allied(s,'shu','wei'));assert(!E.allied(s,'shu','wu'));});
test('DOM renders accept/reject and accepts only the selected offer',()=>{const {createHarness}=require('./test-world-map.cjs'),h=createHarness(true),s=E.createGame();E.proposeAlliance(s,'wei','shu');h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();assert(h.get('diplomacy').innerHTML.includes('魏请求结盟'));h.get('diplomacy').onclick({target:{closest:selector=>selector==='[data-offer]'?{dataset:{offer:'wei',accept:'yes'}}:null}});h.get('save').onclick();const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));assert(E.allied(saved,'wei','shu'));assert.equal(saved.allianceExpiresAt['shu:wei'],150);});
test('one sender cannot create multiple live offers through the public API',()=>{
  const s=E.createGame();assert(E.proposeAlliance(s,'wei','shu').ok);const before=copy(s);
  assert.equal(E.proposeAlliance(s,'wei','wu').reason,'pending');assert.deepEqual(s,before);
  assert(E.respondAllianceOffer(s,'wei','shu',false).ok);assert(E.proposeAlliance(s,'wei','wu').ok);
});
test('direct alliance supersedes its earlier invitation permanently, including save/reload',()=>{
  const s=E.createGame();assert(E.proposeAlliance(s,'wei','shu').ok);s.rngState=1;assert(E.alliance(s,'wei','liu').success);
  assert.deepEqual(s.allianceOffers.pending,[]);const saved=E.validate(copy(s));E.alliance(saved,'wei');
  assert.deepEqual(E.pendingAllianceOffers(saved),[]);assert.equal(E.respondAllianceOffer(saved,'wei','shu',true).reason,'expired');
  assert.equal(E.proposeAlliance(saved,'wei','shu').reason,'cooldown');assert.equal(E.allianceRemaining(saved,'wei'),90);
});
test('legacy hidden invitations are discarded when a treaty breaks or expires',()=>{
  for(const end of ['break','expire']){
    const s=E.createGame();assert(E.proposeAlliance(s,'wei','shu').ok);
    // Older saves may contain an invitation hidden by a separately formed treaty.
    s.alliances=[['shu','wei']];s.allianceExpiresAt={'shu:wei':1};const saved=E.validate(copy(s));
    if(end==='break')E.alliance(saved,'wei');else {saved.time=.75;saved.aiClock=0;E.tick(saved,.25);}
    assert.deepEqual(E.pendingAllianceOffers(saved),[]);assert.deepEqual(saved.allianceOffers.pending,[]);
    assert.equal(E.respondAllianceOffer(saved,'wei','shu',true).reason,'expired');
  }
});
console.log(`${passed} alliance offer tests passed`);
