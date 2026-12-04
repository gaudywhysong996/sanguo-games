const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../src/engine.js');
const SW=require('../src/scenario-war.js');
const J=require('../src/scenario-jiufa.js');
const S184=require('../src/scenario-184.js');
const S190=require('../src/scenario-190.js');
const H=require('../src/heroes.js');

const api=SW.forScenario(J);
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
const roundTrip=s=>api.validate(JSON.parse(JSON.stringify({player:s.player,war:s.war})));
const owned=s=>s.war.cities.filter(c=>c.owner==='wei').length;
const reject=(fn,label)=>{let thrown=false;try{fn();}catch{thrown=true;}assert(thrown,label+' must be rejected');};

test('forScenario(Jiufa) resolves the map adapter without touching the world adapter',()=>{
  assert.equal(api.isMap,true);assert.equal(api.mapId,'jiufa');
  assert.deepEqual([api.site('hanzhong').id,api.site('hanzhong').x,api.site('hanzhong').y],['hanzhong',J.byId.hanzhong.x,J.byId.hanzhong.y]);
  assert.equal(api.factionId(J.factions[0]),'wei');assert.equal(api.factionName('wei'),'魏');
  assert.equal(api.factionInfo('shu').name,'蜀');assert.equal(api.factionInfo('魏'),null);
  assert.deepEqual(api.factionList.map(f=>f.key),['wei','shu']);
  assert.equal(SW.isMap,false,'the default 184 adapter stays a world scenario');
  assert.throws(()=>SW.forScenario(null),/剧本配置无效/);
  assert.throws(()=>SW.forScenario({id:'x'}),/剧本配置无效/);
});

test('create builds wei, shu and observer sessions from the jiufa map data',()=>{
  for(const player of ['wei','shu']){
    const s=api.create(player);
    assert.equal(s.player,player);assert.equal(s.war.scenario,'map');assert.equal(s.war.mapId,'jiufa');
    assert.equal(s.war.startYear,234);assert.equal(s.war.startMonth,10);
    assert.equal(s.war.time,0);assert.equal(s.war.observer,undefined);
    assert.deepEqual(s.war.factions,['wei','shu']);
    assert.equal(s.war.tokens,2);
    assert.equal(s.war.cities.length,42);assert.equal(new Set(s.war.cities.map(c=>c.id)).size,42);
    assert.deepEqual(new Set(s.war.cities.map(c=>c.id)),new Set(J.sites.map(site=>site.id)));
    for(const city of s.war.cities)assert.equal(city.owner,J.siteOwners[city.id]);
    assert.equal(owned(s),25);assert.equal(s.war.cities.filter(c=>c.owner==='shu').length,17);
    assert.equal(s.war.heroes.length,J.heroes.length);assert.equal(s.war.heroes.length,256);
    const stationed=s.war.heroes.filter(h=>h.owner);
    assert.equal(stationed.length,50);
    const ownerId=name=>J.factions.find(f=>f.name===name)?.id;
    for(const hero of stationed)assert.equal(hero.owner,ownerId(J.heroes.find(h=>h.id===hero.id).faction),`${hero.id} owner follows the roster`);
    const jiangwei=s.war.heroes.find(h=>h.id==='s_jiangwei');
    assert.equal(jiangwei.owner,'shu');assert.equal(jiangwei.city,J.initialHeroCities.s_jiangwei);
    assert.equal(s.war.heroes.some(h=>h.id==='jiangwei'),false);
  }
  const observer=api.create(null);
  assert.equal(observer.player,null);assert.equal(observer.war.player,null);
  assert.equal(observer.war.observer,true);assert.equal(observer.war.tokens,0);
  assert.equal(observer.war.cities.length,42);
  assert.throws(()=>api.create('吴'),/剧本势力无效/);
});

test('every city starts from the scenario stock and stays inside its resolved caps',()=>{
  const s=api.create('wei');
  for(const city of s.war.cities){
    const stock=J.initialResources[city.id],rules=J.siteRules(city.id);
    assert.deepEqual([city.troops,city.grain,city.money],[stock.troops,stock.grain,stock.money],`${city.id} stock`);
    assert.equal(city.rate,rules.recruitmentBase);assert.equal(city.grainRate,rules.grainBase);assert.equal(city.moneyRate,rules.moneyBase);
    assert.equal(city.maxDurability,rules.maxDurability??0);assert.equal(city.defense,rules.defense??0);
    assert.equal(api.cap(city),rules.garrisonCapacity,`${city.id} garrison cap`);
    assert.equal(api.grainCap(city,s),rules.granaryCapacity,`${city.id} granary cap`);
    assert.equal(api.moneyCap(city,s),rules.vaultCapacity,`${city.id} vault cap`);
  }
  const rear=E.city(s.war,'wei-rear');
  assert.deepEqual([rear.troops,rear.grain,rear.money],[3000,15000,9800]);
  assert.equal(E.isRear(rear),true);assert.equal(E.isPass(rear),false);
});

test('map city rates keep rear nodes free of walls, support and governors',()=>{
  const s=api.create('wei');
  for(const id of ['wei-rear','shu-rear']){
    const rates=api.cityRates(s,id),city=E.city(s.war,id);
    assert.equal(rates.support,0);assert.equal(rates.durability,0);
    assert.equal(rates.governorId,null);assert.equal(rates.governorPolitics,0);
    assert.equal(city.recoveryUntil,0);assert.equal(city.morale,100);
    assert.equal(J.siteRules(id).canAppointGovernor,false);
    assert.equal(J.siteRules(id).hasFortification,false);
    assert.equal(J.siteRules(id).hasPublicSupport,false);
  }
  const changan=api.cityRates(s,'changan');
  assert(changan.grain>0&&changan.money>0);
  assert.equal(changan.governorId,E.city(s.war,'changan').governor);
});

test('both rear depots recruit and automatically send troops to adjacent holdings at peace',()=>{
  for(const player of ['wei','shu']){
    const s=api.create(player),w=s.war;
    const stocks=new Map();
    for(const id of ['wei-rear','shu-rear']){
      const rear=E.city(w,id);
      assert(E.recruitmentRate(w,rear)>0,`${id} recruits below its garrison cap`);
      stocks.set(id,rear.troops);
    }
    w.aiClock=E.CONFIG.aiInterval-.01;
    E.tick(w,.01);
    for(const owner of ['wei','shu']){
      const id=`${owner}-rear`,convoy=w.supplyTransports.find(t=>t.owner===owner&&t.origin===id);
      assert(convoy?.troops>=100,`${owner} rear depot automatically dispatches troops, even without a siege`);
      assert(E.linked(id,convoy.destination,w));
      assert(E.city(w,id).troops<stocks.get(id),'dispatch deducts troops from the depot');
      const target=E.city(w,convoy.destination);
      assert(target.troops+convoy.troops<=E.cityRecruitLimit(target,w));
    }
    const convoy=w.supplyTransports.find(t=>t.origin===`${player}-rear`),target=E.city(w,convoy.destination);
    const before=target.troops,cargo=convoy.troops;
    const trip=E.quoteSupplyTransport(w,player,convoy.origin,convoy.destination,0,0,1);
    assert(trip.ok);
    E.tick(w,trip.time-.25);
    assert.deepEqual(w.supplyTransports.filter(t=>t.origin===convoy.origin).map(t=>t.id),[convoy.id]);
    E.tick(w,.5);
    assert(!w.supplyTransports.some(t=>t.id===convoy.id),'the convoy actually arrives');
    assert(target.troops>=before+cargo,'arrival adds the soldiers to the destination garrison');
  }
});

test('dispatch uses the shared engine and projects the marching army',()=>{
  const s=api.create('wei');
  const hero=s.war.heroes.find(h=>h.id==='wangji');
  assert.equal(hero.city,J.initialHeroCities.wangji);assert.equal(hero.owner,'wei');
  hero.city='shangyong'; // 发兵夹具独立于剧本当前驻城配置。
  E.city(s.war,'shangyong').grain=4000; // 该路线按远征粮耗报价。
  const quote=api.quote(s,'wei','shangyong','hanzhong',300,'wangji');
  assert.equal(quote.ok,true,quote.reason);assert.deepEqual(quote.route,['shangyong','hanzhong']);
  assert(quote.grain>0&&quote.money>=0);assert(quote.time>0);
  const sent=api.dispatch(s,'wei','shangyong','hanzhong',300,'wangji');
  assert.equal(sent.ok,true);assert.equal(sent.id,'a1');
  assert.equal(api.armies(s).length,1);
  const army=api.armies(s)[0];
  assert.equal(army.owner,'wei');assert.deepEqual(army.route,['shangyong','hanzhong']);
  assert.equal(army.heroId,'wangji');assert.equal(army.phase,'march');
  assert.equal(E.city(s.war,'shangyong').troops,J.initialResources.shangyong.troops-300,'发兵只扣走报价的300兵');
  assert.equal(api.quote(s,'wei','wei-rear','luoyang',100,'wangji').ok,false,'rear nodes cannot launch armies');
});

test('AI offensive intent avoids blocked roads while army and support routes remain legal',()=>{
  const session=api.create('wei'),s=session.war,source=E.city(s,'shangyong'),target=E.city(s,'hanzhong');
  const officer=s.heroes.find(h=>h.id==='wangji');officer.city='shangyong';officer.owner='wei';officer.army=null;officer.transfer=null;
  const EngineMap=require('../src/engine-map.js'),map=EngineMap.forState(s);
  assert.equal(map.aiAttackRoadBlocked('hanzhong','shangyong'),true);
  assert.equal(map.aiAttackRoadBlocked('shangyong','hanzhong'),true);
  const before=s.armies.length;
  assert.equal(E.aiHarassment(s,'wei',source,target),false,'AI does not start a direct attack over Hanzhong-Shangyong');
  assert.equal(s.armies.length,before,'blocked attack intent sends no troops');
  source.grain=4000;
  const playerOrder=api.quote(session,'wei','shangyong','hanzhong',300,'wangji');
  assert.equal(playerOrder.ok,true,'the hard filter does not disable ordinary army orders');
  target.owner='wei';
  assert.deepEqual(E.friendlyRoute(s,'shangyong','hanzhong','wei'),['shangyong','hanzhong'],'the same road remains available to friendly support and transfer routing');
  assert.equal(EngineMap.forState(E.createGame({observer:true})).aiAttackRoadBlocked('changsha','xiangyang'),false,'the world map remains unrestricted');

  const strike=api.create('wei').war;
  for(const c of strike.cities)Object.assign(c,{owner:'wei',troops:1200,grain:6000,money:4000,publicSupport:100,durability:c.maxDurability});
  for(const id of ['ziwugu','baozhong','yangping','dingjunshan'])Object.assign(E.city(strike,id),{owner:'shu',troops:5000});
  Object.assign(E.city(strike,'hanzhong'),{owner:'shu',troops:0});
  const strikeOfficer=strike.heroes.find(h=>h.id==='wangji');Object.assign(strikeOfficer,{owner:'wei',city:'shangyong',army:null,transfer:null});
  assert.equal(E.aiOpportunityStrike(strike,'wei'),false,'a weak target reachable only over the banned edge is not selected');
  assert.equal(strike.armies.length,0,'the AI does not dispatch an opportunity attack over the edge');
});

test('rear transport is direct-only while ordinary cities use the road network',()=>{
  const s=api.create('wei');
  assert.equal(api.supplyQuote(s,'wei','wei-rear','luoyang',100,50,0).ok,true);
  assert.equal(api.supplyQuote(s,'wei','wei-rear','hanzhong',100,50,0).ok,false);
  assert.equal(api.supplyQuote(s,'wei','wei-rear','hangu',100,50,0).ok,false);
  const direct=api.supplyQuote(s,'wei','changan','luoyang',100,50,0);
  assert.equal(direct.ok,true);assert.deepEqual(direct.route,['changan','tongguan','hangu','luoyang']);
  const before=E.city(s.war,'luoyang').grain,money=E.city(s.war,'luoyang').money;
  const sent=api.supplyDispatch(s,'wei','wei-rear','luoyang',100,50,0);
  assert.equal(sent.ok,true);assert.equal(s.war.supplyTransports.length,1);
  assert.equal(api.supplyTransports(s).length,1);
  for(let i=0;i<12;i++)api.tick(s,10);
  assert.equal(s.war.supplyTransports.filter(t=>t.id===sent.id).length,0,'the convoy arrives and is cleared');
  assert(E.city(s.war,'luoyang').grain>before,'grain unloaded into the destination');
  assert(E.city(s.war,'luoyang').money>money,'money unloaded into the destination');
});

test('tick advances the shared map battle and JSON round-trips idempotently',()=>{
  const s=api.create('wei');
  api.dispatch(s,'wei','shangyong','hanzhong',300,'wangji');
  const appeared=api.tick(s,1);
  assert.deepEqual(appeared,[]);
  assert.equal(s.war.time,1);
  const first=roundTrip(s),second=roundTrip(first);
  assert.deepEqual(second.war,first.war);
  assert.deepEqual(second.war.cities,first.war.cities);
  const jiangwei=second.war.heroes.find(h=>h.id==='s_jiangwei');
  assert.equal(jiangwei.owner,'shu');assert.equal(jiangwei.id,'s_jiangwei');
  const observer=api.create(null);api.tick(observer,.5);
  const obs=roundTrip(observer);
  assert.equal(obs.player,null);assert.equal(obs.war.observer,true);
  assert.equal(roundTrip(obs).war.time,.5);
});

test('new Jiufa sessions start hostile in both directions',()=>{
  for(const player of [null,'shu','wei']){
    const s=api.create(player),w=s.war;
    assert.equal(E.factionAffinity(w,'wei','shu'),0);
    assert.equal(E.factionAffinity(w,'shu','wei'),0);
    assert.equal(E.aiAllianceEvaluation(w,'wei','shu').chance,0);
    assert.equal(E.aiAllianceEvaluation(w,'shu','wei').chance,0);
    E.changeFactionAffinity(w,'wei','shu',17);
    assert.equal(E.factionAffinity(roundTrip(s).war,'wei','shu'),17,'loading keeps affinity earned during play');
  }
});

test('Jiufa Shu AI offensive willingness is multiplied by 0.2 before 100 seconds',()=>{
  const observer=api.create(null).war,player=api.create('shu').war;
  for(const id of ['qishan','wuzhangyuan']){
    const enemy=E.city(observer,id);
    if(id==='wuzhangyuan')enemy.owner=null;
    const playerTarget=E.city(player,id);
    playerTarget.owner=enemy.owner;
    for(const time of [0,99.75,100,101]){
      observer.time=player.time=time;
      const baseline=E.aiOffenseChance(player,'shu',playerTarget);
      assert(baseline>0);
      assert.equal(E.aiOffenseChance(observer,'shu',enemy),baseline*(time<100?.2:1));
    }
  }
  const shu=E.city(observer,'hanzhong'),weiBaseline=E.aiOffenseChance(observer,'wei',shu);
  observer.time=99.75;
  assert.equal(E.aiOffenseChance(observer,'wei',shu),weiBaseline);
});

test('a Wei–Shu treaty ends observer and player sessions',()=>{
  for(const player of [null,'shu']){
    const s=api.create(player),w=s.war;
    w.time=72;
    w.diplomacy.nextBetrayalAt=90;
    assert(E.proposeAlliance(w,'wei','shu').ok);
    assert(E.respondAllianceOffer(w,'wei','shu',true).accepted);
    api.tick(s,.25);
    assert.equal(w.time,72.25);
    assert.equal(w.ended,true);
    assert.equal(w.winner,'alliance');
    assert(E.allied(w,'wei','shu'));
    const saved=roundTrip(s);
    api.tick(saved,1);
    assert.equal(saved.war.time,w.time);
    assert.equal(saved.war.winner,'alliance');
  }
});

test('the last surviving faction still ends the Jiufa scenario',()=>{
  for(const [player,winner] of [[null,'shu'],['shu','unification'],['wei','defeat']]){
    const s=api.create(player);
    for(const c of s.war.cities)if(c.owner==='wei'&&!E.isRear(c)){c.owner=null;c.governor=null;}
    api.tick(s,.25);
    assert.equal(s.war.ended,true);
    assert.equal(s.war.winner,winner);
  }
});

test('the scenario claims its own save key and cross-map saves are rejected',()=>{
  assert.equal(J.saveKey,'sanguo-jiufa-253-v1');
  assert.notEqual(J.saveKey,S184.saveKey);assert.notEqual(J.saveKey,S190.saveKey);
  assert.notEqual(S184.saveKey,S190.saveKey);
  const s=api.create('wei'),raw={player:s.player,war:s.war};
  reject(()=>api.validate(SW.create('何进')),'a 184 save');
  reject(()=>api.validate(SW.forScenario(S190).create('董卓')),'a 190 save');
  reject(()=>SW.validate(raw),'a jiufa save under the 184 key');
  reject(()=>SW.forScenario(S190).validate(raw),'a jiufa save under the 190 key');
  reject(()=>api.validate({player:'wei'}),'a save without a war state');
  reject(()=>api.validate(null),'a null save');
});

test('the map header is part of the save identity',()=>{
  const s=api.create('wei');
  const tamper=(fn,label)=>{const copy=JSON.parse(JSON.stringify({player:s.player,war:s.war}));fn(copy);reject(()=>api.validate(copy),label);};
  tamper(copy=>{copy.war.mapId='world';},'a world map id');
  tamper(copy=>{copy.war.mapId='other';},'an unknown map id');
  tamper(copy=>{copy.war.scenario='world';},'a world scenario tag');
  tamper(copy=>{copy.war.startMonth=2;},'a month that is not the roster month');
  tamper(copy=>{copy.war.startYear=252;},'a year that is not 234');
  tamper(copy=>{copy.war.player='shu';},'a player that differs from the save');
  tamper(copy=>{copy.player='shu';},'a save wrapper that differs from the war player');
  tamper(copy=>{copy.war.factions=['魏','蜀'];},'display names instead of engine keys');
  tamper(copy=>{copy.war.factions=['wei'];},'a missing faction');
  const observer=JSON.parse(JSON.stringify({player:null,war:api.create(null).war}));
  assert.equal(api.validate(observer).player,null);
  const mixed=JSON.parse(JSON.stringify({player:'wei',war:api.create(null).war}));
  reject(()=>api.validate(mixed),'an observer war claimed by a faction player');
});

test('the 234 opening makes 曹叡 the Wei ruler and migrates 曹芳 saves in place',()=>{
  // 旧档名册里魏帝是曹芳；读档只做这一处替换，其余进度按存档保留。
  const asCaofang=record=>{const h=structuredClone(record),p=H.byId.caofang;return Object.assign(h,{id:'caofang',name:p.name,command:p.command,might:p.might,intelligence:p.intelligence,politics:p.politics});};
  const oldify=(session,map)=>{const w=session.war,i=w.heroes.findIndex(h=>h.id==='caorui');w.heroes[i]=asCaofang(w.heroes[i]);w.rulers.leaders.wei='caofang';if(map)map(w,i);return session;};
  assert.equal(api.create('wei').war.rulers.leaders.wei,'caorui','新局魏君主是曹叡');
  assert.equal(api.create('wei').war.heroes.some(h=>h.id==='caofang'),false,'新局名册没有曹芳');
  const plain=api.validate(JSON.parse(JSON.stringify(oldify(api.create('shu')))));
  assert.equal(plain.war.rulers.leaders.wei,'caorui');
  assert.equal(plain.war.heroes.some(h=>h.id==='caofang'),false);
  assert.equal(plain.war.heroes.length,256);
  assert.equal(plain.war.heroes.find(h=>h.id==='caorui').city,'luoyang','曹叡接曹芳驻洛阳');
  assert.deepEqual(api.validate(JSON.parse(JSON.stringify({player:plain.player,war:plain.war}))).war,plain.war,'重复读档幂等');
  const marching=api.validate(JSON.parse(JSON.stringify(oldify(api.create('wei'),(w,i)=>{w.heroes[i].city='changan';api.dispatch({player:'wei',war:w},'wei','changan','tianshui',300,'caofang',null,'ordinary',[]);}))));
  assert.equal(marching.war.armies.length,1,'在途队伍不因换人消失');
  assert.equal(marching.war.armies[0].hero,'caorui');assert.equal(marching.war.heroes.find(h=>h.id==='caorui').army,marching.war.armies[0].id);
  const office=api.validate(JSON.parse(JSON.stringify(oldify(api.create('wei'),(w)=>{
    w.cities.find(c=>c.id==='luoyang').governor='caofang';
    w.aiRecruitLastTarget={wei:{heroId:'caofang',failed:false}};
    w.dispatchBans=[{source:'caofang',issuer:'shu',target:'wei',expiresAt:w.time+30}];
    w.skillRuntime['caofang:caofang.mizhaoqiuyuan']={readyAt:w.time+40};
  }))));
  assert.equal(office.war.cities.find(c=>c.id==='luoyang').governor,'caorui','内政官任命随人转移');
  assert.equal(office.war.aiRecruitLastTarget?.wei,undefined,'曹芳的AI招募目标记录随人删除');
  assert.equal(office.war.dispatchBans.length,0,'曹芳发出的出兵禁令不转嫁给曹叡');
  assert.equal(Object.keys(office.war.skillRuntime).filter(k=>k.split(':')[0]==='caofang').length,0);
  api.tick(office,10);assert.equal(office.war.rulers.leaders.wei,'caorui');
});

test('save validation still goes through the shared engine validator',()=>{
  const s=api.create('wei');
  s.war.cities[0].troops=-1;
  assert.throws(()=>api.validate(s));
  s.war.cities[0].troops=J.initialResources[s.war.cities[0].id].troops;
  s.war.cities[0].durability=9999;
  assert.throws(()=>api.validate(s));
  const source=fs.readFileSync(path.join(__dirname,'../src/scenario-play.js'),'utf8');
  assert(source.includes("const SCENARIOS={184:root.Scenario184,190:root.Scenario190??null,253:root.ScenarioJiufa??null}"));
  assert(source.includes('enterScenario253=(faction,fresh=false)=>enterScenario(SCENARIOS[253],faction,fresh)'));
  assert(source.includes("key=def.saveKey||'sanguo-yellow-184-v1'"));
});

test('234 opening year migrates valid 253 saves once without replaying rewards or resetting progress',()=>{
  const s=api.create('shu');assert.equal(s.war.startYear,234);assert.equal(s.war.startMonth,10);
  s.war.startYear=253;s.war.time=100;s.openingEventAcknowledged=true;E.validate(s.war);
  const heroes=s.war.heroes.map(h=>[h.id,h.command,h.might,h.intelligence,h.politics,h.skillValleys]);
  const cities=JSON.stringify(s.war.cities),rng=s.war.rngState,research=JSON.stringify(s.war.research);
  api.validate(s);assert.equal(s.war.startYear,234);assert.equal(s.war.time,100);
  assert.equal(s.openingEventAcknowledged,true);assert.equal(s.war.rngState,rng);
  assert.equal(JSON.stringify(s.war.cities),cities);assert.equal(JSON.stringify(s.war.research),research);
  assert.deepEqual(s.war.heroes.map(h=>[h.id,h.command,h.might,h.intelligence,h.politics,h.skillValleys]),heroes);
  assert.equal(s.war.heroes.find(h=>h.id==='huang').skillYears['huang.laodangyizhuang'],234);
  const saved=JSON.stringify(s);api.validate(s);assert.equal(JSON.stringify(s),saved);
  const malformed=api.create('shu');malformed.war.startYear=253;malformed.war.heroes.find(h=>h.id==='huang').skillYears['huang.laodangyizhuang']=9999;
  assert.throws(()=>api.validate(malformed),/年度成长/);
});

test('January 234 saves move to the scenario opening month once and keep their progress',()=>{
  const s=api.create('wei');
  s.war.startMonth=1;s.war.time=100;s.openingEventAcknowledged=true;E.validate(s.war);
  const heroes=JSON.stringify(s.war.heroes),cities=JSON.stringify(s.war.cities),research=JSON.stringify(s.war.research),rng=s.war.rngState;
  api.validate(s);
  assert.equal(s.war.startMonth,10,'the legacy opening month follows the scenario');
  assert.equal(s.war.startYear,234);assert.equal(s.war.time,100);assert.equal(s.war.rngState,rng);
  assert.equal(s.openingEventAcknowledged,true,'the elegy stays acknowledged across the month migration');
  assert.equal(JSON.stringify(s.war.heroes),heroes);assert.equal(JSON.stringify(s.war.cities),cities);assert.equal(JSON.stringify(s.war.research),research);
  const saved=JSON.stringify(s);api.validate(s);assert.equal(JSON.stringify(s),saved,'month migration does not replay');
});

console.log(`\n${passed} checks passed`);
