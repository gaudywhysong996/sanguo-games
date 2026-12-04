// 多地图底层兼容回归：受控地图注册表、九伐中原 42 据点/51 道路建局、
// 同名据点元数据隔离、后方规则、名册驻城、存档往返幂等与非法输入拒绝。
// Usage: node tests/test-engine-map.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const E = require('../src/engine.js');
const M = require('../src/engine-map.js');
const J = require('../src/scenario-jiufa.js');
const W = require('../src/world-map.js');
const S190 = require('../src/scenario-190.js');
const War = require('../src/scenario-war.js');
const { readSource, ENGINE_DEPS } = require('./browser-source.cjs');
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('PASS ' + name); } catch (error) { console.error('FAIL ' + name + '\n' + error.stack); process.exitCode = 1; } }
const state = () => E.createMapGame({ rngState: 777, player: 'shu' });
const clone = s => JSON.parse(JSON.stringify(s));
const damageSum = (s, a, b) => { let n = 0, total = 0; const roll = () => (n++ * 0.6180339887) % 1; for (let i = 0; i < 200; i++) total += E.losses(s, a, b, 0, 0, roll).b; return total; };

test('registry exposes exactly world and jiufa and rejects unknown ids', () => {
  assert.deepEqual([...M.ids], ['world', 'jiufa']);
  assert.equal(M.defaultId, 'world');
  assert.equal(M.get(undefined).id, 'world');
  assert.equal(M.get('world').id, 'world');
  assert.throws(() => M.get('forged'));
  assert.throws(() => M.get(7));
  assert.equal(M.normalizeId('jiufa'), 'jiufa');
});

test('jiufa adapter uses the exact 42 sites and 51 roads on disk without WORLD extras', () => {
  const map = M.get('jiufa');
  assert.equal(map.sites.length, 42);
  assert.equal(map.roadPairs.length, 51);
  assert.deepEqual(map.sites.map(s => s.id), J.sites.map(s => s.id));
  assert.deepEqual(map.roadPairs, J.roads.map(r => [r.from, r.to]));
  assert.equal(new Set(map.sites.map(s => s.id)).size, 42);
  assert.equal(new Set(map.roadPairs.map(([a, b]) => [a, b].sort().join('|'))).size, 51);
  for (const site of W.sites) if (!J.byId[site.id]) assert.equal(map.byId[site.id], undefined);
  for (const road of J.roads) {
    assert.ok(map.travel(road.from, road.to));
    assert.ok(map.travel(road.to, road.from));
  }
  assert.equal(map.travel('changan', 'xiangyang'), null);
  assert.equal(map.byId.xiangyang, undefined);
});

test('createMapGame builds one city per site with the declared owners and stocks', () => {
  const s = state();
  assert.equal(s.scenario, 'map');
  assert.equal(s.mapId, 'jiufa');
  assert.equal(s.cities.length, 42);
  assert.equal(new Set(s.cities.map(c => c.id)).size, 42);
  assert.deepEqual(s.cities.map(c => c.id), J.sites.map(site => site.id));
  for (const site of J.sites) {
    const c = E.city(s, site.id), stock = J.initialResources[site.id], rules = J.siteRules(site);
    assert.equal(c.owner, J.siteOwners[site.id] ?? null);
    assert.equal(c.troops, stock.troops);
    assert.equal(c.grain, stock.grain);
    assert.equal(c.money, stock.money);
    assert.equal(c.rate, rules.recruitmentBase);
    assert.equal(c.grainRate, rules.grainBase);
    assert.equal(c.moneyRate, rules.moneyBase);
    assert.equal(c.defense, rules.defense ?? 0);
    assert.equal(c.maxDurability, rules.maxDurability ?? 0);
  }
  assert.equal(s.heroes.length, J.heroes.length);
  assert.deepEqual(s.heroes.map(h => h.id), J.heroes.map(h => h.id));
});

test('same-name sites read jiufa metadata, not the national map', () => {
  const s = state(), changan = E.city(s, 'changan');
  assert.equal(changan.defense, 0.3);
  assert.notEqual(changan.defense, W.byId.changan.defense);
  assert.equal(changan.rate, J.siteRules('changan').recruitmentBase);
  assert.notEqual(changan.rate, W.byId.changan.rate);
  assert.equal(E.roadsFor(s).length, 51);
  assert.equal(M.get('jiufa').byId.changan.region, 'yongzhou');
  assert.notEqual(M.get('jiufa').byId.changan.region, W.byId.changan.region);
  assert.equal(M.forCity(changan).id, 'jiufa');
  assert.equal(M.siteOf(changan).id, 'changan');
  assert.equal(M.siteOf(changan).region, 'yongzhou');
});

test('march terrain and travel seconds come from the jiufa road data', () => {
  const s = state(), map = M.get('jiufa');
  const road = J.roads.find(r => r.terrain === 'mountain');
  assert.ok(road);
  const base = J.travel(road.from, road.to), profile = J.marchProfile(road.from, road.to);
  const travel = map.travel(road.from, road.to);
  assert.equal(travel.terrainId, base.terrainId);
  assert.equal(travel.distanceKm, base.distanceKm);
  assert.equal(travel.effectiveDistance, profile.seconds * J.baseSpeedKmPerSecond);
  assert.equal(travel.seconds, profile.seconds);
  assert.equal(E.roadDistance(road.from, road.to, s), profile.seconds * J.baseSpeedKmPerSecond);
  assert.equal(E.travelTime(road.from, road.to, s), profile.seconds);
  const a = { troops: 500, morale: 100, from: road.from, to: road.to }, b = { troops: 500, morale: 100, from: road.to, to: road.from };
  const loss = E.losses(s, a, b, 0, 0, () => .5);
  assert.ok(loss.a >= 0 && loss.b >= 0);
  assert.throws(() => E.roadDistance(road.from, 'xiangyang', s));
});

test('rear sites drop fortification, public support, governors and national capacity formulas', () => {
  const s = state(), rear = E.city(s, 'wei-rear'), rules = J.siteRules('wei-rear');
  assert.equal(rules.hasFortification, false);
  assert.equal(E.cityMaxDurability(rear, s), 0);
  assert.equal(E.cityDefense(rear, s), 0);
  assert.equal(rear.governor, null);
  assert.equal(E.cityRecruitLimit(rear, s), rules.autoRecruitLimit);
  assert.equal(E.cityCapacity(rear), rules.garrisonCapacity);
  assert.equal(E.cityGrainCapacity(rear, s), rules.granaryCapacity);
  assert.equal(E.cityMoneyCapacity(rear, s), rules.vaultCapacity);
  assert.equal(E.publicSupportRate(s, rear), 0);
  const pass = E.city(s, 'tongguan');
  assert.equal(E.isPass(pass), true);
  assert.equal(E.publicSupportRate(s, pass), 0);
  assert.equal(E.cityRecruitLimit(pass, s), 0);
  assert.equal(E.cityCapacity(pass), J.siteRules('tongguan').garrisonCapacity);
});

test('九伐通用仓储科技与据点容量叠加，通用目录保留其他剧本数值', () => {
  const T = require('../src/technologies.js'), s = state(), c = E.city(s, 'chengdu');
  const grain = E.cityGrainCapacity(c, s), money = E.cityMoneyCapacity(c, s);
  const done = s.research.shu.completed;
  done.push('granary');
  assert.equal(E.cityGrainCapacity(c, s), Math.round(grain * 1.15));
  done.push('communalGranary', 'treasury');
  assert.equal(E.cityGrainCapacity(c, s), Math.round(grain * 1.25));
  assert.equal(E.cityMoneyCapacity(c, s), Math.round(money * 1.25));
  done.push('jf_xixiang');
  s.research.shu.eventChoices = {jf_xixiang:'build'};
  assert.equal(E.cityGrainCapacity(c, s), Math.round(grain * 1.4));
  assert.equal(E.cityMoneyCapacity(c, s), Math.round(money * 1.4));
  const catalog = T.forFaction({technologyProfile:'jiufaShu'}, 'jiufa-253');
  assert.equal(catalog.find(t => t.id === 'granary').value, .15);
  assert.equal(T.find('granary').value, .26);
  assert.equal(T.find('communalGranary').value, .17);
});

test('roster garrisons stay honest and unconfigured heroes never get a city', () => {
  const s = state();
  assert.equal(Object.keys(J.initialHeroCities).length, J.heroes.filter(hero => hero.status === 'faction').length);
  assert.equal(s.heroes.filter(hero => hero.city === 'wei-rear' || hero.city === 'shu-rear').length, 0);
  assert.equal(s.heroes.find(hero => hero.id === 's_jiangwei').city, 'yangping');
  for (const id of ['chencang', 'jieting', 'qishan', 'shiying', 'wudu', 'yinping']) {
    assert(s.heroes.some(hero => hero.city === id), `${id} needs an initial officer`);
  }
  for (const [heroId, cityId] of Object.entries(J.initialHeroCities)) {
    const h = s.heroes.find(x => x.id === heroId);
    assert.ok(h, heroId);
    assert.equal(h.arrival.status, 'affiliated');
    assert.equal(h.city, cityId);
    assert.equal(h.owner, J.byId[cityId].faction);
  }
  // 六名诸葛亮死后仍在世的将官（含原本在野的羊祜）由 heroOverrides 入册，建局时就必须已在驻地。
  for (const id of J.lateOfficerIds) {
    const h = s.heroes.find(x => x.id === id);
    assert.equal(h.arrival.status, 'affiliated', id);
    assert.equal(h.city, J.initialHeroCities[id], id);
    assert.equal(h.owner, J.byId[h.city].faction, id);
  }
  assert.equal(J.heroes.filter(hero => hero.status === 'free').length, 0);
  const expectedUnconfigured = J.heroes.filter(hero => hero.status === 'unconfigured').map(hero => hero.id).sort();
  assert.deepEqual(s.heroes.filter(x => x.arrival.status === 'unconfigured').map(x => x.id).sort(), expectedUnconfigured);
  for (const id of expectedUnconfigured) {
    const h = s.heroes.find(x => x.id === id);
    assert.equal(h.owner, null, id);
    assert.equal(h.city, null, id);
    assert.equal(h.arrival.city, null, id);
  }
});

test('validate round trip is idempotent and tick keeps jiufa state valid', () => {
  const s = state(), json = JSON.stringify(s), round = JSON.parse(json);
  E.validate(round);
  assert.equal(JSON.stringify(round), json);
  E.validate(round);
  assert.equal(JSON.stringify(round), json);
  for (let i = 0; i < 4; i++) E.tick(s, .25);
  E.validate(s);
  assert.equal(E.city(s, 'wei-rear').governor, null);
  assert.equal(E.city(s, 'tongguan').governor, null);
  assert.ok(Number.isFinite(E.city(s, 'luoyang').durability));
  assert.ok(Number.isFinite(s.cities.find(c => c.id === 'wei-rear').durability));
  const after = JSON.stringify(s), again = JSON.parse(after);
  E.validate(again);
  assert.equal(JSON.stringify(again), after);
});

test('forged map ids, sites, metadata and roads are rejected', () => {
  assert.throws(() => E.createMapGame({ mapId: 'forged' }));
  assert.throws(() => E.createMapGame({ mapId: 'world' }));
  const base = clone(state());
  const badMap = clone(base); badMap.mapId = 'forged'; assert.throws(() => E.validate(badMap));
  const mismatch = clone(base); mismatch.mapId = 'world'; assert.throws(() => E.validate(mismatch));
  const missing = clone(base); missing.cities.pop(); assert.throws(() => E.validate(missing));
  const extra = clone(base); extra.cities.push({ ...clone(base.cities.find(c => c.id === 'changan')), id: 'xiangyang', name: '襄阳' }); assert.throws(() => E.validate(extra));
  const forged = clone(base); forged.cities.find(c => c.id === 'changan').defense = W.byId.changan.defense; assert.throws(() => E.validate(forged));
  const renamed = clone(base); renamed.cities.find(c => c.id === 'changan').name = '长安（伪造）'; assert.throws(() => E.validate(renamed));
  const swapped = clone(base); swapped.scenario = 'world'; assert.throws(() => E.validate(swapped));
});

test('legacy saves without a map field keep the national map', () => {
  const demo = E.createGame({ observer: true });
  assert.equal(demo.mapId, undefined);
  const demoRound = clone(demo); E.validate(demoRound); assert.equal(demoRound.mapId, undefined);
  const roster = E.createScenarioRoster(S190, undefined, {}, 777);
  const war = War.forScenario(S190).create(null, roster).war;
  assert.equal(war.mapId, undefined);
  assert.equal(war.scenario, 'world');
  const warRound = clone(war); E.validate(warRound); assert.equal(warRound.mapId, undefined);
  assert.equal(JSON.stringify(warRound), JSON.stringify(war));
});

test('state cache rebinds replaced cities and validates map ids on every lookup', () => {
  const s = state();
  E.validate(s);
  assert.equal(E.roadsFor(s).length, 51);
  s.cities = clone(s.cities);
  E.validate(s);
  assert.equal(M.forCity(E.city(s, 'changan')).id, 'jiufa');
  assert.equal(M.siteOf(E.city(s, 'changan')).region, 'yongzhou');
  assert.equal(E.roadsFor(s).length, 51);
  const other = state();
  Object.assign(s, clone(other));
  E.validate(s);
  assert.equal(M.forCity(E.city(s, 'luoyang')).id, 'jiufa');
  s.mapId = 'forged';
  assert.throws(() => E.roadsFor(s), /地图标识无效/);
  const classic = E.createGame({ observer: true });
  const reused = state();
  E.roadsFor(reused);
  for (const key of Object.keys(reused)) if (!(key in classic)) delete reused[key];
  Object.assign(reused, clone(classic));
  E.validate(reused);
  assert.equal(M.forState(reused).id, 'world');
  assert.equal(reused.mapId, undefined);
});

test('map id null and empty values are rejected, including explicit createMapGame config', () => {
  assert.throws(() => M.get(null), /地图标识无效/);
  assert.throws(() => M.get(''), /地图标识无效/);
  assert.throws(() => M.normalizeId(null), /地图标识无效/);
  assert.throws(() => E.createMapGame({ mapId: null }), /地图标识无效/);
  assert.throws(() => E.createMapGame({ mapId: '' }), /地图标识无效/);
  const s = state();
  E.roadsFor(s);
  s.mapId = null;
  assert.throws(() => E.roadsFor(s), /地图标识无效/);
});

test('map supply transport follows the rear first-hop rule and advances by jiufa seconds', () => {
  const s = state(), plan = J.transportRoutePlan('wei-rear', 'luoyang');
  const quote = E.quoteSupplyTransport(s, 'wei', 'wei-rear', 'luoyang', 100, 50);
  assert.equal(quote.ok, true);
  assert.deepEqual(quote.route, plan.path);
  assert.equal(quote.time, plan.seconds);
  assert.equal(E.quoteSupplyTransport(s, 'wei', 'wei-rear', 'changan', 100, 0).ok, false);
  assert.equal(E.quoteSupplyTransport(s, 'wei', 'wei-rear', 'wei-rear', 100, 0).ok, false);
  const rates = s.cities.map(c => [c.rate, c.grainRate, c.moneyRate]);
  for (const c of s.cities) { c.rate = 0; c.grainRate = 0; c.moneyRate = 0; }
  s.aiClock = -1e9;
  const dest = E.city(s, 'luoyang');
  dest.grain = 0; dest.money = 0;
  const sent = E.dispatchSupplyTransport(s, 'wei', 'wei-rear', 'luoyang', 100, 50);
  assert.equal(sent.ok, true);
  for (let t = 0; t < sent.time + 2; t += .25) E.tick(s, .25);
  assert.equal(s.supplyTransports.some(t=>t.id===sent.id), false, '本次后方运输已到达；不计退兵功业另发的运输队');
  assert.equal(dest.grain, 100);
  assert.equal(dest.money, 50);
  s.cities.forEach((c, i) => { [c.rate, c.grainRate, c.moneyRate] = rates[i]; });
  s.aiClock = 0;
  E.validate(s);
});

test('map supply saves migrate missing fields and reject forged rear routes', () => {
  const old = state();
  delete old.supplyTransports;
  delete old.nextSupplyTransport;
  E.validate(old);
  assert.deepEqual(old.supplyTransports, []);
  assert.equal(old.nextSupplyTransport, 1);
  const stable = JSON.stringify(old);
  E.validate(old);
  assert.equal(JSON.stringify(old), stable);
  const s = state();
  s.supplyTransports = [{ id: 's1', owner: 'wei', origin: 'wei-rear', destination: 'shangyong', route: ['wei-rear', 'luoyang', 'shangyong'], leg: 0, progress: 0, grain: 100, money: 0 }];
  s.nextSupplyTransport = 2;
  assert.throws(() => E.validate(s), /运输队数据无效/);
  s.supplyTransports[0].route = ['wei-rear', 'shangyong'];
  E.validate(s);
  s.playerSupply = { enabled: false, keepRatio: 0.2 };
  E.validate(s);
  s.playerSupply.keepRatio=.3;assert.throws(()=>E.validate(s),/自动补给配置无效/);
});

test('九伐补给绕开敌属据点，断路拒绝扣货，改道后的车队可读档', () => {
  const s = state(), source = E.city(s, 'chengdu'), initial = source.grain;
  E.city(s, 'zitong').owner = 'wei';
  const sent = E.dispatchSupplyTransport(s, 'shu', 'chengdu', 'hanzhong', 100);
  assert(sent.ok);
  assert(sent.route.includes('yinping') && !sent.route.includes('zitong'));
  assert.equal(source.grain, initial - 100);
  E.city(s, 'zitong').owner = 'shu';
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))).supplyTransports[0].route, sent.route);
  E.city(s, 'mianzhu').owner = 'wei';
  assert.equal(E.dispatchSupplyTransport(s, 'shu', 'chengdu', 'hanzhong', 100).reason, 'route');
  assert.equal(source.grain, initial - 100);
});


test('retired map settings are removed while existing transports survive loading',()=>{
  const s=state();assert(!Object.hasOwn(s,'jiufaSupplyLine'));assert.equal(E.setJiufaSupplyLine,undefined);
  s.jiufaSupplyLine={enabled:true,from:'chengdu',to:'hanzhong',reserve:2000,goal:5000};
  assert(E.dispatchSupplyTransport(s,'shu','chengdu','hanzhong',100).ok);
  const before=JSON.stringify(s.supplyTransports),loaded=E.validate(JSON.parse(JSON.stringify(s)));
  assert(!Object.hasOwn(loaded,'jiufaSupplyLine'));assert.equal(JSON.stringify(loaded.supplyTransports),before);
  assert.equal(E.playerAutoSupplyTransport(loaded),false);E.validate(loaded);
});
test('jiufa auto supply settings persist and disabled policy cannot dispatch',()=>{
  const s=state(),old=JSON.parse(JSON.stringify(s));
  delete old.playerSupply;E.validate(old);assert.deepEqual(E.playerSupplyPolicy(old),{enabled:false,keepRatio:.2});
  for(const keepRatio of [.2,.5]){
    E.setPlayerSupplyPolicy(s,{enabled:true,keepRatio});
    const loaded=E.validate(JSON.parse(JSON.stringify(s)));E.validate(loaded);
    assert.deepEqual(E.playerSupplyPolicy(loaded),{enabled:true,keepRatio});
    E.setPlayerSupplyPolicy(loaded,{enabled:false,keepRatio});const before=JSON.stringify(loaded);assert.equal(E.playerAutoSupplyTransport(loaded),false);assert.equal(JSON.stringify(loaded),before);
  }
  for(const policy of [{enabled:1,keepRatio:.2},{enabled:true,keepRatio:.3},{enabled:true,keepRatio:.2,extra:1}]){
    const bad=JSON.parse(JSON.stringify(s));bad.playerSupply=policy;assert.throws(()=>E.validate(bad),/自动补给配置无效/);
    assert.throws(()=>E.setPlayerSupplyPolicy(s,policy),/自动补给配置无效/);
  }
  const observer=E.createMapGame({mapId:'jiufa',observer:true,rngState:17});
  assert.throws(()=>E.setPlayerSupplyPolicy(observer,{enabled:true,keepRatio:.2}),/观察者/);
  observer.playerSupply={enabled:true,keepRatio:.2};assert.throws(()=>E.validate(observer),/自动补给配置无效/);
});
test('jiufa combat factors and pass reductions reach engine battle damage', () => {
  const s = state(), map = M.get('jiufa');
  assert.equal(map.siegeDamageReduction('jiange'), J.siteRules('jiange').siegeDamageReduction);
  assert.equal(map.siegeDamageReduction('changan'), 0);
  assert.ok(Math.abs(map.combatDamageFactor('siege', 'attacker', 'jiameng', 'jiange') - .9 * (1 - J.siteRules('jiange').siegeDamageReduction)) < 1e-9);
  const unit = (from, to) => ({ troops: 700, morale: 100, from, to });
  const city = id => ({ id, troops: 5000, defense: 0, morale: 100, owner: 'shu' });
  const fieldYinping = damageSum(s, unit('yinping', 'wudu'), unit('wudu', 'yinping'));
  const fieldHanshui = damageSum(s, unit('hanzhong', 'shangyong'), unit('shangyong', 'hanzhong'));
  const fieldExpected = map.combatDamageFactor('field', 'attacker', 'hanzhong', 'shangyong') / map.combatDamageFactor('field', 'attacker', 'yinping', 'wudu');
  // 重罚后单次伤害仅几个整数兵，按每击四舍五入的半兵误差验证累计差，不能用连续倍率比值断言。
  assert.ok(Math.abs(fieldHanshui-fieldYinping*fieldExpected)<=200*.5*(1+fieldExpected), `field ${fieldHanshui / fieldYinping} vs ${fieldExpected}`);
  const siegePass = damageSum(s, unit('jiameng', 'jiange'), city('x-a'));
  const siegeCity = damageSum(s, unit('mianzhu', 'chengdu'), city('x-b'));
  const siegeExpected = map.combatDamageFactor('siege', 'attacker', 'jiameng', 'jiange') / map.combatDamageFactor('siege', 'attacker', 'mianzhu', 'chengdu');
  assert.ok(Math.abs(siegePass / siegeCity - siegeExpected) < .05, `siege ${siegePass / siegeCity} vs ${siegeExpected}`);
  const cityOut = damageSum(s, city('x-a'), unit('jiameng', 'jiange'));
  const cityOut2 = damageSum(s, city('x-b'), unit('mianzhu', 'chengdu'));
  assert.equal(cityOut, cityOut2);
});

test('browser dual entry loads engine-map after world-map and before the engine', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const worldAt = html.indexOf('src/world-map.js');
  const mapAt = html.indexOf('src/engine-map.js');
  const engineAt = html.indexOf('src/engine.js');
  assert.ok(worldAt >= 0 && mapAt > worldAt && engineAt > mapAt);
  assert.equal(ENGINE_DEPS[0], 'engine-map.js');
  const ctx = vm.createContext({ console, structuredClone });
  vm.runInContext(readSource('world-map.js'), ctx, { filename: 'world-map.js' });
  vm.runInContext(readSource('engine-map.js'), ctx, { filename: 'engine-map.js' });
  assert.equal(typeof ctx.EngineMap, 'object');
  assert.deepEqual([...ctx.EngineMap.ids], ['world', 'jiufa']);
  assert.equal(ctx.EngineMap.get('world').sites.length, W.sites.length);
  assert.equal(typeof ctx.EngineMap.forState, 'function');
});

test('rear nodes are abstract and unattackable: armies never enter, leave or transit', () => {
  const s = state();
  assert.equal(E.isRear(E.city(s, 'wei-rear')), true);
  assert.equal(E.isRear(E.city(s, 'shu-rear')), true);
  assert.equal(E.isRear(E.city(s, 'luoyang')), false);
  assert.equal(E.isRear(E.city(s, 'tongguan')), false);
  assert.equal(E.armyRoute(s, 'luoyang', 'wei-rear', 'wei'), null);
  assert.equal(E.armyRoute(s, 'wei-rear', 'luoyang', 'wei'), null);
  assert.deepEqual(E.friendlyRoute(s, 'luoyang', 'wei-rear', 'wei'), ['luoyang', 'wei-rear']);
  // 洛阳与上庸不经后方时只能走西北长路，后方被排除在中间节点之外。
  assert.deepEqual(E.friendlyRoute(s, 'luoyang', 'shangyong', 'wei'), ['luoyang', 'hangu', 'tongguan', 'changan', 'wuguan', 'shangyong']);
  assert.deepEqual(E.armyRoute(s, 'luoyang', 'shangyong', 'wei'), ['luoyang', 'hangu', 'tongguan', 'changan', 'wuguan', 'shangyong']);
  assert.equal(E.send(s, 'luoyang', 'wei-rear', .5, null), false);
  assert.equal(E.send(s, 'luoyang', 'hangu', .3, 'sima', [], null, false, [], 'wei-rear'), false);
  assert.equal(s.armies.length, 0);
  assert.equal(E.city(s, 'wei-rear').troops, J.initialResources['wei-rear'].troops);
  // 文官调遣仍可进出后方：成都→蜀后方，抵达后再调回成都。
  assert.equal(E.send(s, 'chengdu', 'shu-rear', 0, 'feiyi'), true);
  const feiyi = s.heroes.find(h => h.id === 'feiyi');
  assert.deepEqual(feiyi.transfer.route, ['chengdu', 'shu-rear']);
  for (let n = 0; n < 60 && feiyi.transfer; n++) E.tick(s, 1);
  assert.equal(feiyi.city, 'shu-rear');
  assert.equal(E.send(s, 'shu-rear', 'chengdu', 0, 'feiyi'), true);
  E.validate(s);
});

test('validate rejects forged rear ownership and every army path through rear', () => {
  const s = state();
  assert.equal(E.send(s, 'luoyang', 'hangu', .3, 'sima'), true);
  const forgedOwner = clone(s);
  forgedOwner.cities.find(c => c.id === 'wei-rear').owner = 'shu';
  assert.throws(() => E.validate(forgedOwner), /后方据点归属无效/);
  for (const mutate of [
    a => { a.to = 'wei-rear'; },
    a => { Object.assign(a, { from: 'wei-rear', to: 'luoyang', march: { origin: 'wei-rear', destination: 'luoyang', via: null } }); },
    a => { a.march.via = 'wei-rear'; },
    a => { a.operation = { target: 'wei-rear', rally: 'luoyang', phase: 'attack', startedAt: 0 }; },
  ]) {
    const bad = clone(s);
    mutate(bad.armies[0]);
    assert.throws(() => E.validate(bad), /军队不可进入后方据点/);
  }
  E.validate(clone(s));
});

test('rear holdings never keep a faction alive', () => {
  const s = state();
  for (const c of s.cities) if (c.owner === 'shu' && !E.isRear(c)) c.owner = 'wei';
  E.tick(s, .25);
  assert.equal(s.ended, true);
  assert.equal(s.winner, 'defeat');
  const observer = E.createMapGame({ rngState: 777, observer: true });
  for (const c of observer.cities) if (c.owner === 'wei' && !E.isRear(c)) c.owner = 'shu';
  E.tick(observer, .25);
  assert.equal(observer.ended, true);
  assert.equal(observer.winner, 'shu');
});

test('AI defense and logistics ignore rear; rear convoys only take the first hop', () => {
  const s = state();
  const plan = E.aiDefensePlan(s, 'wei');
  assert.ok(plan.length > 0);
  assert.ok(plan.every(d => !E.isRear(d.c)));
  // 后方不可任命内政官，AI 也不把驻将派往后方。
  const officers = E.aiOfficerCandidates(s, 'wei');
  assert.ok(officers.length > 0);
  assert.ok(officers.every(c => !E.isRear(E.city(s, c.to)) && (!c.swap || !E.isRear(E.city(s, c.swap.to)))));
  for (const c of s.cities) if (c.owner === 'wei' && !E.isRear(c)) { c.grain = 0; c.money = 0; }
  assert.equal(E.aiSupplyTransport(s, 'wei'), true);
  assert.equal(s.supplyTransports.length, 1);
  const [t] = s.supplyTransports;
  assert.equal(t.origin, 'wei-rear');
  assert.deepEqual(t.route, J.transportRoutePlan('wei-rear', t.destination).path);
  assert.ok(J.roads.some(r => r.from === 'wei-rear' && r.to === t.destination || r.to === 'wei-rear' && r.from === t.destination));
  // 后方自身缺粮不会吸引运输：后方只生产，不接收。
  // 2026-11-02 起开局储量下调让缺兵的前线（子午谷当时只有100兵）自己就能触发运兵补防，
  // 所以这里校验的是后方不出现在任何车次的收发两端，而不是「一笔运输都不发」。
  const q = state();
  for(const c of q.cities) if(c.owner==='wei'&&!E.isRear(c)){ c.grain = E.cityGrainCapacity(c, q); c.money = E.cityMoneyCapacity(c, q); }
  Object.assign(E.city(q, 'wei-rear'), { grain: 0, money: 0 });
  E.aiSupplyTransport(q, 'wei');
  assert.ok(q.supplyTransports.every(t => t.destination !== 'wei-rear' && (t.origin !== 'wei-rear' || t.grain===0&&t.money===0)), '后方不会获补，缺钱粮时仍可输送盈余普通兵');
});

test('Baozhong approach slowdown reaches actual marching in both directions',()=>{
  const s=state();
  for(const [from,to] of [['hanzhong','baozhong'],['baozhong','hanzhong']]){
    const profile=J.marchProfile(from,to);
    assert.equal(profile.speedFactor,.75);assert(profile.modifiers.some(r=>r.id==='baoxie-extra-slow'));
    const movement=1+E.technologyBonus(s,'shu','movementSpeed');
    assert(Math.abs(E.armyTravelTime(s,{owner:'shu',from,to,troops:300})-34/(6*.75*movement))<1e-9);
  }
});
test('AI route costs include every jiufa road modifier and Yinping north is strongly penalized',()=>{
  const s=state();
  for(const road of J.roads){
    const p=J.marchProfile(road.from,road.to);
    assert(Math.abs(E.roadDistance(road.from,road.to,s)-p.seconds*J.baseSpeedKmPerSecond)<1e-8);
  }
  for(const [from,to] of [['wudu','yinping'],['yinping','wudu']]){
    const movement=1+E.technologyBonus(s,'shu','movementSpeed');
    assert(Math.abs(E.armyTravelTime(s,{owner:'shu',from,to,troops:300})-173/(6*.15*movement))<1e-8);
    assert(Math.abs(J.combatDamageFactor('field','attacker',{from,to})-.54)<1e-8);
    assert(Math.abs(J.combatDamageFactor('siege','attacker',{from,to})-.54)<1e-8);
    assert.equal(J.combatDamageFactor('siege','defender',{from,to}),1);
  }
  assert.deepEqual(E.friendlyRoute(s,'yinping','chengdu','shu'),['yinping','fushui','mianzhu','chengdu']);
});
console.log(passed + ' map compatibility tests passed');
