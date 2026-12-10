// 引擎模块化回归：按 index.html 的真实 <script> 顺序装配浏览器侧引擎，核对
// 公共 API 名字集合与固定种子状态和 CommonJS 完全一致，验证驻城／调遣的 WeakMap
// 缓存按引擎实例隔离，并让独立剧本登场运行时走同样的双入口比对。
// 全程只读源码文本灌 vm，不借测试专用 helper 的拼接。
// Usage: node tests/test-engine-modules.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'),
  path = require('node:path'), crypto = require('node:crypto');
const { readBrowserSource, readSource, ENGINE_DEPS } = require('./browser-source.cjs');
const E = require('../src/engine.js');
const ROOT = path.join(__dirname, '..');
const scriptOrder = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="src\/([^"]+\.js)"/g)].map(m => m[1]);
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log('PASS ' + name); } catch (error) { console.error('FAIL ' + name + '\n' + error.stack); process.exitCode = 1; } }
function loadUpTo(last) { const i = scriptOrder.indexOf(last); assert(i >= 0, 'index.html 未加载 ' + last); return scriptOrder.slice(0, i + 1); }
// 只按顺序取无 DOM 依赖的模块：页面层脚本不参与引擎装配。
const PAGE_MODULES = new Set(['app.js', 'atlas.js', 'national-map-art.js', 'hero-library.js', 'hero-library-data.js', 'scenario-map-layout.js', 'scenario-play.js', 'scenario-preview.js', 'scenario-190-preview.js']);
// 生产式加载：不注入任何替身，只有 Node 侧的 console／structuredClone 可用。
// engineInternals 沿用其它回归的做法，只在 engine 的 api 字面量上补一个内部入口。
function browserContext(files, engineInternals = false) {
  const ctx = vm.createContext({ console, structuredClone });
  // 浏览器构建的引擎在 VM realm 里，JSON 回读必须在同一 realm 解析，否则解析出的
  // 对象原型属于宿主，会被引擎的 targetBias 原型检查当成非法记录。
  vm.runInContext('globalThis.realmParse = json => JSON.parse(json);', ctx, { filename: 'realm-parse.js' });
  for (const f of files.filter(f => !PAGE_MODULES.has(f))) {
    const text = f === 'engine.js' && engineInternals ? readSource(f).replace('const api={', 'const api={aiManageOfficers,aiCastCitySkills,aiCastFieldSkills,aiCastScore,') : readSource(f);
    vm.runInContext(text, ctx, { filename: f });
  }
  return ctx;
}
const restore = (s, json) => { const parsed = JSON.parse(json); for (const k of Object.keys(s)) if (!(k in parsed)) delete s[k]; Object.assign(s, parsed); return s; };
const advance = (engine, s, seconds) => { for (let t = 0; t < seconds; t += .25) engine.tick(s, .25); return s; };

test('index.html keeps every engine dependency ahead of engine.js', () => {
  const engineAt = scriptOrder.indexOf('engine.js');
  assert(engineAt >= 0, 'index.html 未加载 engine.js');
  // 真实加载顺序与测试侧 ENGINE_DEPS 必须一致：装配等价只认这一种顺序。
  assert.deepEqual(scriptOrder.slice(0, engineAt).filter(f => f.startsWith('engine-') || f === 'equipment-data.js' || f === 'equipment.js'), ENGINE_DEPS, 'index.html 的引擎模块顺序与 ENGINE_DEPS 不一致');
  for (const dep of ENGINE_DEPS) assert(scriptOrder.indexOf(dep) >= 0 && scriptOrder.indexOf(dep) < engineAt, dep + ' 必须排在 engine.js 之前');
  // 只查 IIFE 顶层的加载期依赖（函数体内的是运行期惰性读取）。
  const loadDeps = [...readSource('engine.js').matchAll(/^ {2}const [A-Z_]+=typeof module!=='undefined'\?require\('\.\/([^']+)'\)/gm)].map(m => m[1]);
  assert(loadDeps.includes('engine-technology.js'), 'engine.js 未在顶层读取科技计算模块');
  assert(loadDeps.includes('engine-ai-officers.js'), 'engine.js 未在顶层读取武将调遣模块');
  assert(loadDeps.includes('engine-ai-targeting.js'), 'engine.js 未在顶层读取 AI 目标估值模块');
  assert(loadDeps.includes('engine-ai-operations.js'), 'engine.js 未在顶层读取 AI 战役行动模块');
  assert(loadDeps.includes('engine-ai-casting.js'), 'engine.js 未在顶层读取 AI 主动施技模块');
  assert(loadDeps.includes('engine-roster.js'), 'engine.js 未在顶层读取剧本登场模块');
  assert(loadDeps.includes('engine-faction-events.js'), 'engine.js 未在顶层读取势力功业事件模块');
  assert(loadDeps.includes('engine-diplomacy.js'), 'engine.js 未在顶层读取外交联盟模块');
  assert(loadDeps.includes('engine-transfers.js'), 'engine.js 未在顶层读取武将调遣运行模块');
  for (const dep of loadDeps) assert(scriptOrder.indexOf(dep) < engineAt, dep + ' 在 index.html 中未排在 engine.js 之前');
});

test('officer transfer runtime lives only in engine-transfers', () => {
  const engine=readSource('engine.js'), module=readSource('engine-transfers.js');
  assert.match(engine, /const transfers=TRANSFERS\(/);
  for(const name of ['transferHero','startHeroTransfer','canStartTransfer','transferPosition','heroTransferSpeed','transferRemaining','advanceTransfers','validateTransfers']){
    assert(module.includes('function '+name+'('), name+' 缺少单一实现');
    assert(!engine.includes('function '+name+'('), name+' 仍在主引擎实现');
  }
});

test('field duel uses the extracted runtime in CommonJS and browser script order', () => {
  const engine=readSource('engine.js');
  assert(!engine.includes('function createFieldDuel('));
  assert(!engine.includes('function advanceFieldDuel('));
  const browser=browserContext(loadUpTo('scenario-jiufa.js')).GameEngine.fieldDuel;
  const commonjs=E.fieldDuel,road='jiufa:wudu:yinping';
  const lineups=[{hero:'dengai',reserve:5,troops:400},{hero:'sima',ren:6,troops:400}];
  assert.equal(JSON.stringify(browser.roads()),JSON.stringify(commonjs.roads()));
  const left=browser.create(lineups,42,road),right=commonjs.create(lineups,42,road);
  for(let step=0;step<64;step++){browser.advance(left);commonjs.advance(right);}
  assert.deepEqual(JSON.parse(JSON.stringify(left)),right);
});

test('browser-loaded engine exposes the same api names as CommonJS', () => {
  const ctx = browserContext(loadUpTo('engine.js'));
  assert.deepEqual(Object.keys(ctx.GameEngine).sort(), Object.keys(E).sort());
  assert.equal(typeof ctx.EngineTechnology, 'function', '科技计算模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineAiOfficers, 'function', '引擎模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineAiTargeting, 'function', 'AI 目标估值模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineAiOperations, 'function', 'AI 战役行动模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineAiCasting, 'function', 'AI 主动施技模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineRoster, 'function', '剧本登场模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineSupplyTransport, 'function', '粮钱运输模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineFactionEvents, 'function', '势力功业事件模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineDiplomacy, 'function', '外交联盟模块工厂未挂到全局');
  assert.equal(typeof ctx.EngineSkillEvents, 'function', '技能战斗事件模块工厂未挂到全局');
});

test('科技计算模块在双入口保持改善、择定、窗口与缓存隔离', () => {
  const ctx=browserContext(loadUpTo('engine.js')),factory=require('../src/engine-technology.js');
  const target={id:'base',implementation:'runtime',improvable:true,effects:{grain:-.25}},
    improvement={id:'improve',implementation:'runtime',effects:{},improves:{base:{grain:.1}}},
    choice={id:'choice',implementation:'runtime',choice:{options:[{id:'yes',effects:{improves:{base:{grain:.05}}}},{id:'no',effects:{}}]}},
    window={id:'window',implementation:'runtime',effects:{},windowEffects:{duration:100,effects:{grainSpeed:-.3}}};
  const tree=[target,improvement,choice,window],deps={TECHNOLOGY_CATALOGUE:{treeFor:()=>tree,commonFor:()=>[]},RUNTIME_FACTION_PROFILES:['test'],scenarioIdOf:()=>null};
  for(const make of [factory,ctx.EngineTechnology]){
    const api=make(deps),state=()=>({time:10,factionTechnologyProfiles:{shu:'test'},research:{shu:{completed:['base'],eventChoices:{}}}}),a=state(),b=state();
    const near=(x,y)=>assert(Math.abs(x-y)<1e-9,`${x} != ${y}`);
    near(api.technologyEffects(a,'shu',target).grain,-.25);near(api.technologyBonus(a,'shu','grain'),-.25);
    a.research.shu.completed.push('improve','choice','window');a.research.shu.eventAt={window:10};
    near(api.technologyBonus(a,'shu','grain'),-.15);near(api.technologyBonus(a,'shu','grainSpeed'),-.3);
    a.research.shu.eventChoices={choice:'yes'};near(api.technologyEffects(a,'shu',target).grain,-.1);near(api.technologyBonus(a,'shu','grain'),-.1);
    a.time=110;near(api.technologyBonus(a,'shu','grainSpeed'),0);near(api.technologyBonus(b,'shu','grain'),-.25);
    assert.equal(target.effects.grain,-.25,'不改写共享科技目录');
  }
  const engineSource=readSource('engine.js'),moduleSource=readSource('engine-technology.js');
  for(const name of ['factionTechnologies','technologyEffects','technologyValues','technologyBonus','siteCapacityBonus']){
    assert(!new RegExp(`function ${name}\\(`).test(engineSource),name+' 不能在引擎复制定义');
    assert(new RegExp(`function ${name}\\(`).test(moduleSource),name+' 应在科技模块中定义');
  }
});

test('科技计算模块缺失或晚于引擎时拒绝装配',()=>{
  const files=loadUpTo('engine.js').filter(f=>f!=='engine-technology.js');
  assert.throws(()=>browserContext(files),/ENGINE_TECHNOLOGY/);
  assert.throws(()=>browserContext([...files,'engine-technology.js']),/ENGINE_TECHNOLOGY/);
});

test('fixed-seed states match between the browser build and CommonJS', () => {
  const ctx = browserContext(loadUpTo('scenario-war.js'));
  const A = ctx.GameEngine, W = ctx.ScenarioWar;
  const C = E, CW = require('../src/scenario-war.js');
  for (const seed of [777, 987654321]) {
    const bare = [];
    for (const engine of [A, C]) { const s = engine.createGame({ observer: true }); s.rngState = seed; bare.push(sha(JSON.stringify(advance(engine, s, 60)))); }
    assert.equal(bare[0], bare[1], '荆襄 seed ' + seed + ' 浏览器与 CommonJS 状态不一致');
    for (const [label, defB, defC] of [['184', ctx.Scenario184, require('../src/scenario-184.js')], ['190', ctx.Scenario190, require('../src/scenario-190.js')]]) {
      const warB = label === '184' ? W : W.forScenario(defB), warC = label === '184' ? CW : CW.forScenario(defC);
      const made = [];
      for (const [engine, war, def] of [[A, warB, defB], [C, warC, defC]]) {
        const wrapper = war.create(null, engine.createScenarioRoster(def, undefined, {}, seed));
        wrapper.war.rngState = seed;
        made.push(sha(JSON.stringify(advance(engine, wrapper.war, 60))));
      }
      assert.equal(made[0], made[1], label + ' seed ' + seed + ' 浏览器与 CommonJS 状态不一致');
    }
  }
});

// 运输回归（模块化新增部分）：seed 777 观察者建局，产出倍率归零、清在途军队，
// 只用 luoyang→hulao 单段己方路（184 何进、190 董卓天然合法）；每步 0.25 且复位 aiClock
// 挡住 AI 出兵与调拨，不改全局 CONFIG。每次发车前给来源 2000 粮 1500 钱；轨迹＋终局哈希
// 浏览器装配与 CommonJS 各跑一遍逐字节比对（跨 VM 一律 JSON.stringify 比较）。
const settleTransport = (engine, s, seconds) => { for (let t = 0; t < seconds; t += .25) { s.aiClock = 0; engine.tick(s, .25); } };
function transportRun(engine, baseWar, def, is184, owner, parse = json => JSON.parse(json)) {
  const war = is184 ? baseWar : baseWar.forScenario(def);
  const s = war.create(null, engine.createScenarioRoster(def, undefined, {}, 777)).war;
  s.rngState = 777;
  for (const c of s.cities) { c.rate = 0; c.grainRate = 0; c.moneyRate = 0; }
  const doomed = new Set(s.armies.map(a => a.id));
  for (const h of s.heroes) if (doomed.has(h.army)) h.army = null;
  s.armies = [];
  const trace = [], dest = () => engine.city(s, 'hulao'), src = () => engine.city(s, 'luoyang');
  const dispatch = () => { src().grain = 2000; src().money = 1500; return engine.dispatchSupplyTransport(s, owner, 'luoyang', 'hulao', 600, 300); };
  const route = engine.friendlyRoute(s, 'luoyang', 'hulao', owner, false);
  assert.equal(JSON.stringify(route), '["luoyang","hulao"]', owner + ' 己方单段路缺失');
  dest().grain = 0; dest().money = 0;
  const q1 = dispatch();
  assert(q1.ok, owner + ' 首程派遣失败：' + JSON.stringify(q1));
  assert.equal(src().grain, 1400, owner + ' 发车未扣粮'); assert.equal(src().money, 1200, owner + ' 发车未扣钱');
  trace.push('q1:' + JSON.stringify([q1.route, q1.time, q1.id]));
  settleTransport(engine, s, q1.time + 1);
  assert.equal(s.supplyTransports.length, 0, owner + ' 首程运输队未卸空离场');
  assert.equal(dest().grain, 600, owner + ' 首程入库粮不符'); assert.equal(dest().money, 300, owner + ' 首程入库钱不符');
  engine.validate(s);
  const round = parse(JSON.stringify(s)); engine.validate(round);
  assert.equal(JSON.stringify(round), JSON.stringify(s), owner + ' JSON 往返不幂等');
  dest().grain = 0; dest().money = 0;
  const q2 = dispatch();
  assert(q2.ok, owner + ' 二程派遣失败：' + JSON.stringify(q2));
  dest().grain = engine.cityGrainCapacity(dest(), s) - 100;
  dest().money = engine.cityMoneyCapacity(dest(), s) - 50;
  settleTransport(engine, s, q2.time + 1);
  const held = s.supplyTransports.find(t => t.id === q2.id);
  assert(held, owner + ' 满仓运输队未留在目的城等待');
  const pos = engine.supplyTransportPosition(held);
  assert.equal(held.leg, 0, owner + ' 滞留运输队 leg 不为 0'); assert.equal(held.progress, 1, owner + ' 滞留运输队 progress 不为 1');
  assert.deepEqual([pos.from, pos.to], ['luoyang', 'hulao'], owner + ' 滞留运输队位置段不符');
  assert.equal(held.grain, 500, owner + ' 满仓剩余粮不为 500'); assert.equal(held.money, 250, owner + ' 满仓剩余钱不为 250');
  trace.push('q2:' + JSON.stringify([q2.id, q2.time, pos, held.grain, held.money]));
  dest().grain = 0; dest().money = 0;
  settleTransport(engine, s, .25);
  assert(!s.supplyTransports.some(t => t.id === q2.id), owner + ' 腾位后运输队未卸完离场');
  assert.equal(dest().grain, 500, owner + ' 腾位后剩余粮未全额入库'); assert.equal(dest().money, 250, owner + ' 腾位后剩余钱未全额入库');
  trace.push('state:' + sha(JSON.stringify(s)));
  return trace.join('\n');
}

test('supply transport runs identically in the browser build and CommonJS', () => {
  const ctx = browserContext(loadUpTo('scenario-war.js'));
  const CW = require('../src/scenario-war.js');
  const C184 = require('../src/scenario-184.js'), C190 = require('../src/scenario-190.js');
  const built = [
    // 回读必须在同一 realm 内 JSON 解析：跨 realm 的对象原型不同，浏览器构建的校验会按原型拒绝。
    transportRun(ctx.GameEngine, ctx.ScenarioWar, ctx.Scenario184, true, '何进', json => ctx.realmParse(json)) + '\n' +
      transportRun(ctx.GameEngine, ctx.ScenarioWar, ctx.Scenario190, false, '董卓', json => ctx.realmParse(json)),
    transportRun(E, CW, C184, true, '何进') + '\n' +
      transportRun(E, CW, C190, false, '董卓'),
  ];
  assert.equal(built[1].split('\n').length, built[0].split('\n').length, '运输轨迹步数不一致');
  assert.equal(built[1], built[0], '运输报价/扣费/推进/满仓轨迹与终局状态浏览器与 CommonJS 不一致');
});

test('officer cooldown cache is private to each engine instance', () => {
  const ctx = browserContext(loadUpTo('scenario-war.js'), true);
  const A = ctx.GameEngine, seed = 777;
  const wrapper = ctx.ScenarioWar.create(null, A.createScenarioRoster(ctx.Scenario184, undefined, {}, seed));
  wrapper.war.rngState = seed;
  const s = wrapper.war;
  // 确定性构造可调遣状态：清空在途军队以消除行军压力与 h.army 阻挡，不推进时间、
  // 不做随机搜索。每个势力都在同一份干净快照上先固定内政官（与 aiManageOfficers
  // 内部的预任命一致），再执行一次调遣，取实际移动的第一名武将。
  for (const h of s.heroes) h.army = null;
  s.armies = [];
  const base = JSON.stringify(s);
  let moved = null;
  for (const owner of A.aiFactions(s)) {
    restore(s, base);
    A.aiAppointGovernors(s, owner);
    const snap = JSON.stringify(s), before = new Map(s.heroes.map(h => [h.id, !!h.transfer]));
    A.aiManageOfficers(s, owner);
    const h = s.heroes.find(x => x.transfer && !before.get(x.id));
    if (h) { moved = { owner, hero: h.id, to: h.transfer.destination, snap }; break; }
  }
  assert(moved, '确定性构造的 184 战局里找不到一次可调遣的武将调动');
  const { owner, hero, to, snap } = moved;
  restore(s, snap);
  // 同一个 state 对象回到调遣前的样子：A 实例记得自己已经派过这个人。
  const again = A.aiOfficerCandidates(s, owner);
  assert(!again.some(x => x.hero === hero && x.to === to), 'A 实例的调遣冷却没有挡住同一次调动');
  // 另一个引擎实例（CommonJS）从未见过这个 state，因此照常提出同一调动。
  const other = JSON.parse(JSON.stringify(E.aiOfficerCandidates(s, owner)));
  assert(other.some(x => x.hero === hero && x.to === to), 'B 实例继承了 A 实例的调遣冷却');
});

test('independent scenario roster runtime matches between the browser build and CommonJS', () => {
  const ctx = browserContext(loadUpTo('scenario-190.js'));
  const A = ctx.GameEngine;
  for (const [label, defB, defC] of [['184', ctx.Scenario184, require('../src/scenario-184.js')], ['190', ctx.Scenario190, require('../src/scenario-190.js')]]) {
    const built = [];
    for (const [engine, def] of [[A, defB], [E, defC]]) {
      const s = engine.createScenarioRoster(def, undefined, {}, 777);
      engine.validateScenarioRoster(s);
      const pair = s.alliances[0].slice();
      const trace = [[s.factions.join(','), s.cities.length, s.heroes.length, s.alliances.length, Object.keys(s.allianceExpiresAt).length, JSON.stringify(engine.rosterDate(s))].join('|')];
      // 建好名册后核心联盟索引必须立刻看得见盟约：靠的是注入的 touchAlliances 失效机制。
      trace.push('open:' + s.alliances.every(([x, y]) => engine.allied(s, x, y)) + ':' + engine.allied(s, pair[0], pair[1]));
      const appeared = [];
      for (let month = 0; month < 60; month++) {
        appeared.push(engine.tickScenarioRoster(s, 100));
        for (const owner of s.factions) {
          for (const h of engine.scenarioRecruitableHeroes(s, owner)) {
            const q = engine.scenarioRecruitQuote(s, owner, h.id);
            trace.push(month + ':' + owner + ':' + h.id + ':' + q.ok + ':' + q.reason + ':' + q.city);
            engine.recruitScenarioHero(s, owner, h.id);
          }
        }
        engine.validateScenarioRoster(s);
      }
      trace.push('end:' + s.alliances.length + ':' + engine.allied(s, pair[0], pair[1]) + ':' + JSON.stringify(engine.rosterDate(s)));
      trace.push('appear:' + appeared.map(a => a.join('+')).join(','));
      built.push(trace.join('\n') + '\n' + sha(JSON.stringify(s)));
      assert.throws(() => engine.validateScenarioRoster({ ...JSON.parse(JSON.stringify(s)), version: 2 }), /登场存档格式无效/, label + ' 非法版本未被拒绝');
    }
    assert.equal(built[1], built[0], label + ' 剧本名册运行时浏览器与 CommonJS 轨迹不一致');
  }
});

test('stationing cluster lives once, in the officer module only', () => {
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-ai-officers.js');
  assert.ok(module.indexOf('// Stationing value is derived') >= 0, '模块缺少驻城价值注释');
  assert.equal(engine.indexOf('// Stationing value is derived'), -1, 'engine.js 仍保留驻城价值实现');
  for (const name of ['stationModifierScore', 'stationStatusPoints', 'stationedProfile', 'stationPressure',
    'stationDefenseValue', 'aiCanLeadSortie', 'aiOfficerFacts', 'aiStationPlan', 'aiOfficerRole', 'aiGovernor',
    'aiGovernancePlan', 'aiOfficerCandidates', 'aiManageOfficers']) {
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '('), name + ' 未落在 engine-ai-officers.js');
  }
  // 组合源码保持测试可读：标记在 aiOfficerRole 之前，且被切出的区间仍是同一段实现。
  assert(combined.indexOf('// Stationing value is derived') < combined.indexOf('function aiOfficerRole'));
  assert(combined.includes(engine.slice(engine.indexOf('function aiOfficerRound('))));
  assert(engine.includes('const aiOfficerReadyAt=new WeakMap();'), '调遣时钟未留在 engine.js');
});

test('AI targeting cluster lives once, in the engine-ai-targeting module only', () => {
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-ai-targeting.js');
  assert.match(engine, /const aiTargeting=AI_TARGETING\(/, 'engine.js 未装配 AI 目标估值工厂');
  const destructure = engine.match(/const \{([^}]*)\}=aiTargeting;/);
  assert(destructure, 'engine.js 未解构 AI 目标估值模块的同名绑定');
  const bound = new Set(destructure[1].split(','));
  for (const name of ['rulerAllowsOffense', 'aiTroopRequirement', 'aiTargetDefenseFactor', 'aiAttackRequirement',
    'aiTargetReinforcements', 'aiProjectedAttackRequirement', 'aiTargetValue', 'aiCityTargetBias', 'setCityTargetBias',
    'clearCityTargetBias', 'aiDistantTargetRoute', 'aiForwardedTargetBias', 'aiEffectiveTargetBias',
    'initialTargetBias', 'validateTargetBias']) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '('), name + ' 未落在 engine-ai-targeting.js');
  }
  // 系数、线路常量与权重校验辅助只留一份。
  for (const token of ['const TARGET_BIAS_MIN=', 'const AI_ROUTE_BIAS_SCALE=', 'const biasRecord=',
    'const ownPlainKeys=', 'const targetBiasUnset=']) {
    assert.equal(engine.includes(token), false, 'engine.js 仍保留 ' + token);
    assert.equal(module.split(token).length - 1, 1, token + ' 在模块里必须只有一份');
  }
  // 注入顺序：ai-officers（提供 stationDefenseValue）→ targeting → faction-events（使用写入函数）。
  const officersAt = engine.indexOf('const aiOfficers=AI_OFFICERS(');
  const targetingAt = engine.indexOf('const aiTargeting=AI_TARGETING(');
  const factionAt = engine.indexOf('const factionEvents=FACTION_EVENTS(');
  assert(officersAt >= 0 && targetingAt > officersAt && factionAt > targetingAt, 'AI 目标估值模块注入顺序必须先武将调遣、后功业事件');
  assert(combined.indexOf('function aiEffectiveTargetBias(') < combined.indexOf('const api={'), '组合源码顺序不对');
  // 公开 API 名字保持原样：拆出的内部名字不得亮相。
  for (const name of ['TARGET_BIAS_MIN', 'TARGET_BIAS_MAX', 'biasRecord', 'targetBiasEntry', 'ownPlainKeys',
    'targetBiasUnset', 'aiDistantTargetRoute', 'aiForwardedTargetBias', 'initialTargetBias', 'validateTargetBias'])
    assert(!(name in E), name + ' 不应出现在 GameEngine 公开 API');
  // 双入口同源：浏览器全局工厂与 CommonJS 工厂返回同一组名字。
  const ctx = browserContext(loadUpTo('engine-ai-targeting.js'));
  assert.equal(typeof ctx.EngineAiTargeting, 'function', 'AI 目标估值工厂未挂到全局');
  const cjsFactory = require('../src/engine-ai-targeting.js');
  const stub = () => 1, deps = { CONFIG: {}, EMPTY_NEIGHBORS: new Set(), allied: stub, armyDestination: stub,
    canDispatchTo: stub, city: stub, cityCapacity: stub, cityMaxDurability: stub, exactKeys: stub,
    factionPolicy: stub, factionRuler: stub, factionsFor: stub, isPass: stub, linked: stub, roadDistance: stub,
    roadIndex: stub, roadsFor: stub, siegeWear: stub, stationDefenseValue: stub };
  assert.deepEqual(Object.keys(ctx.EngineAiTargeting(deps)).sort(), Object.keys(cjsFactory(deps)).sort(),
    '浏览器与 CommonJS 的 AI 目标估值工厂返回值不一致');
});

// AI 防守与战役行动簇的模块化回归：实现只在 engine-ai-operations.js 出现一次，
// engine.js 只有依赖注入、同名绑定与延后读取的转发闭包，公开 API 不新增名字。
const AI_OPERATIONS_NAMES = ['aiDefensePlan', 'aiSafePlan', 'aiHostileBorders', 'aiCanSupplyOffense',
  'aiDefendFronts', 'aiInterceptColumns', 'armyGathering', 'aiArmyRoadState', 'aiArmyContactTime',
  'aiContactLead', 'operationGroups', 'aiCapitalCampaign', 'aiCampaignGoal', 'aiOperationState',
  'aiOperationLimit', 'aiIndependentOperation', 'cancelOperation', 'updateOperations',
  'aiHarassment', 'aiRoadInterception', 'aiOpportunityStrike', 'aiExpedition'];
test('AI defense and campaign operations cluster lives once, in the engine-ai-operations module only', () => {
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-ai-operations.js');
  assert.match(engine, /const aiOperations=AI_OPERATIONS\(/, 'engine.js 未装配 AI 战役行动工厂');
  const destructure = engine.match(/const \{([^}]*)\}=aiOperations;/);
  assert(destructure, 'engine.js 未解构 AI 战役行动模块的同名绑定');
  const bound = new Set(destructure[1].split(','));
  for (const name of AI_OPERATIONS_NAMES) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '('), name + ' 未落在 engine-ai-operations.js');
    assert.equal(combined.split('function ' + name + '(').length - 1, 1, name + ' 在组合源码里必须只有一份实现');
  }
  // 共享前置件仍在 engine.js：到达时间与决策上下文由武将调遣、外交与本簇共用。
  for (const name of ['aiArrivalTime', 'aiDecisionContext', 'clearAiDecisionContext', 'aiDecisionRoute'])
    assert(engine.includes('function ' + name + '('), name + ' 不属于本模块，应留在 engine.js');
  // 装配顺序：本簇读取驻城价值、目标估值、功业窗口与外交权重，注入必须排在外交解构之后。
  const diplomacyAt = engine.indexOf('=diplomacy;'), operationsAt = engine.indexOf('const aiOperations=AI_OPERATIONS('), apiAt = engine.indexOf('const api={');
  assert(diplomacyAt >= 0 && operationsAt > diplomacyAt && apiAt > operationsAt, 'AI 战役行动注入必须排在外交解构之后、api 之前');
  // 反向依赖（武将调遣与运输要 aiDefensePlan／aiHostileBorders，外交要 armyGathering）
  // 用同名转发闭包延后读取，engine.js 不因此出现第二份实现。
  for (const token of ['aiDefensePlan:(s,owner,objective,context)=>aiDefensePlan(s,owner,objective,context)', 'aiHostileBorders:(s,c)=>aiHostileBorders(s,c)', 'armyGathering:a=>armyGathering(a)'])
    assert(engine.includes(token), 'engine.js 缺少延后注入的转发闭包 ' + token);
  // 公开 API 一字未改：原有的八个同名绑定继续可见，其余内部名字不得亮相。
  const apiAt2 = engine.slice(apiAt);
  for (const name of ['aiDefensePlan', 'aiSafePlan', 'aiCanSupplyOffense', 'aiHarassment', 'aiOpportunityStrike', 'aiInterceptColumns', 'aiOperationLimit', 'armyGathering'])
    assert(apiAt2.includes(name + ',') || apiAt2.includes(name + '}'), name + ' 必须保留在 GameEngine 公开 API');
  for (const name of AI_OPERATIONS_NAMES.filter(n => !['aiDefensePlan', 'aiSafePlan', 'aiCanSupplyOffense', 'aiHarassment', 'aiOpportunityStrike', 'aiInterceptColumns', 'aiOperationLimit', 'armyGathering'].includes(n)))
    assert(!(name in E), name + ' 不应出现在 GameEngine 公开 API');
  // 双入口同源：浏览器全局工厂与 CommonJS 工厂返回同一组名字。
  const ctx = browserContext(loadUpTo('engine-ai-operations.js'));
  assert.equal(typeof ctx.EngineAiOperations, 'function', 'AI 战役行动工厂未挂到全局');
  const cjsFactory = require('../src/engine-ai-operations.js');
  const stub = () => 1;
  // 依赖名以模块自己的解构为准，装配比对不额外维护第二份清单。
  const injected = module.match(/const \{([^}]*)\} = deps;/)[1].split(',').map(name => name.trim());
  const deps = Object.fromEntries(injected.map(name => [name, name === 'CONFIG' ? {} : stub]));
  assert.deepEqual(Object.keys(ctx.EngineAiOperations(deps)).sort(), Object.keys(cjsFactory(deps)).sort(),
    '浏览器与 CommonJS 的 AI 战役行动工厂返回值不一致');
});

// AI 主动施技簇的模块化回归：实现只在 engine-ai-casting.js 出现一次，engine.js 只有依赖
// 注入与同名绑定，公开 API 不新增名字，施技白名单继续由 engine-ai-officers.js 单一拥有。
const AI_CASTING_NAMES = ['aiCityCastHostile', 'aiCityCastChoice', 'aiCastScore', 'aiCastCitySkills', 'fieldCastLead', 'aiCastFieldSkills', 'aiSkills'];
test('AI active casting cluster lives once, in the engine-ai-casting module only', () => {
  const NL = String.fromCharCode(10);
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-ai-casting.js');
  const castingAt = engine.indexOf('const aiCasting=AI_CASTING(');
  assert(castingAt >= 0, 'engine.js 未装配 AI 主动施技工厂');
  const boundEnd = engine.indexOf('}=aiCasting;');
  assert(boundEnd >= 0, 'engine.js 未解构 AI 主动施技模块的同名绑定');
  const bound = new Set(engine.slice(engine.lastIndexOf('{', boundEnd) + 1, boundEnd).split(','));
  for (const name of AI_CASTING_NAMES) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    assert.equal(engine.split('  function ' + name + '(').length - 1, 0, name + ' 仍在 engine.js 里定义');
    assert.equal(module.split('  function ' + name + '(').length - 1, 1, name + ' 必须在施技模块里只有一份实现');
    assert.equal(combined.split('function ' + name + '(').length - 1, 1, name + ' 在组合源码里必须只有一份实现');
  }
  // 装配顺序：野战施技读取 aiContactLead，施技注入排在战役行动解构之后、api 之前。
  const operationsAt = engine.indexOf('=aiOperations;'), apiAt = engine.indexOf('const api={');
  assert(operationsAt >= 0 && castingAt > operationsAt && apiAt > castingAt, 'AI 主动施技注入必须排在战役行动解构之后、api 之前');
  // 施技白名单只在 engine-ai-officers.js 定义，engine.js 解构后经 deps 注入，本模块不自建第二份。
  for (const name of ['AI_CITY_CAST_HANDLERS', 'AI_FIELD_CAST_HANDLERS']) {
    assert(engine.includes(name), 'engine.js 未从武将调遣模块取得施技白名单 ' + name);
    assert(!module.includes('const ' + name + '='), name + ' 不得在施技模块里另立一份');
    assert(module.includes(name + ','), '施技模块未从 deps 取得白名单 ' + name);
  }
  // 技能原语留在 engine.js：本模块只经 deps 读取，不复制 castEffects／castSkill 的实现。
  for (const name of ['castEffects', 'castSkill', 'quoteSkill', 'skillAvailability', 'casterUnit', 'heroSkills'])
    assert(engine.includes('function ' + name + '('), name + ' 不属于本模块，应留在 engine.js');
  // aiSkills 的调度顺序不变：禁出兵处理、城市施技、野战施技。
  const dispatch = module.slice(module.indexOf('function aiSkills('));
  const banAt = dispatch.indexOf("def.ai!=='dispatchBan'"), cityAt = dispatch.indexOf('aiCastCitySkills(s);'), fieldAt = dispatch.indexOf('aiCastFieldSkills(s);');
  assert(banAt >= 0 && cityAt > banAt && fieldAt > cityAt, 'aiSkills 的施技调度顺序被改动');
  // 公开 API 不新增名字：施技簇只在引擎内部按同名绑定调用。
  for (const name of AI_CASTING_NAMES) assert(!(name in E), name + ' 不应出现在 GameEngine 公开 API');
  // 双入口同源：浏览器全局工厂与 CommonJS 工厂吃同一组 deps，返回同一组名字。
  const ctx = browserContext(loadUpTo('engine-ai-casting.js'));
  assert.equal(typeof ctx.EngineAiCasting, 'function', 'AI 主动施技工厂未挂到全局');
  const cjsFactory = require('../src/engine-ai-casting.js');
  const stub = () => 1;
  const depsLine = module.split(NL).find(l => l.includes(' = deps;'));
  assert(depsLine, '施技模块缺少 deps 解构行');
  const injected = depsLine.slice(depsLine.indexOf('{') + 1, depsLine.indexOf('} = deps;')).split(',').map(name => name.trim());
  assert(injected.includes('aiContactLead'), '野战施技未注入战役行动模块的 aiContactLead');
  const deps = Object.fromEntries(injected.map(name => [name, name === 'CONFIG' ? {} : name.startsWith('AI_') ? new Set() : stub]));
  assert.deepEqual(Object.keys(ctx.EngineAiCasting(deps)).sort(), Object.keys(cjsFactory(deps)).sort(), '浏览器与 CommonJS 的 AI 主动施技工厂返回值不一致');
});

test('roster runtime lives once, in the engine-roster module only', () => {
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-roster.js');
  assert.ok(module.indexOf('// Independent national-scenario roster runtime') >= 0, '模块缺少独立登场运行时注释');
  assert.equal(engine.indexOf('// Independent national-scenario roster runtime'), -1, 'engine.js 仍保留登场运行时实现');
  for (const name of ['rosterDate', 'rosterDue', 'createScenarioRoster', 'validateScenarioRoster',
    'tickScenarioRoster', 'scenarioRecruitQuote', 'scenarioRecruitableHeroes', 'recruitScenarioHero']) {
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '('), name + ' 未落在 engine-roster.js');
  }
  // 登场时钟常量只有一份定义；引擎的战局流放现身按同名绑定复用。
  assert.equal(engine.match(/const ROSTER_MONTH_SECONDS=/g), null, '登场时钟常量仍在 engine.js 里定义');
  assert.equal(module.match(/ROSTER_MONTH_SECONDS=100/g).length, 1, '登场时钟常量不止一份');
  assert.equal(engine.includes("require('./hero-appearances.js')"), false, 'engine.js 仍在顶层或体内读取登场资料');
  assert(module.includes("typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances"), '登场资料未保持调用时按需读取');
  // 引擎保留同名绑定，createWorldGame 与战局校验继续调用它们。
  assert(engine.includes('validateScenarioRoster(roster);'), 'createWorldGame 不再校验名册');
  assert(engine.includes('a.availableAt!==rosterDue(s,a.year,a.month)'), '战局登场校验不再使用登场时钟');
  assert(combined.indexOf('function createScenarioRoster(') < combined.indexOf('const api={'), '组合源码顺序不对');
});

test('faction events cluster lives once, in the engine-faction-events module only', () => {
  const engine = readSource('engine.js'), module = readSource('engine-faction-events.js');
  assert.match(engine, /const factionEvents=FACTION_EVENTS\(/, 'engine.js 未装配势力功业事件工厂');
  const destructure = engine.match(/const \{([^}]*)\}=factionEvents;/);
  assert(destructure, 'engine.js 未解构功业事件模块的同名绑定');
  const bound = new Set(destructure[1].split(','));
  for (const name of ['factionWindow', 'eventWindow', 'yellowOwner', 'pruneCoalitionResearch', 'awardEventTech',
    'awardFactionCaptureTech', 'awardFactionControlTechs', 'awardFactionBattleVictories', 'awardReliefVictory',
    'awardDongZhuoRelief', 'awardLiuyanDefense', 'syncYellowFormerCities', 'reliefSiegeFrames', 'awardFirstSiteAttackTech',
    'noteCapitalSiegeStart', 'awardYellowSiegeCrowd', 'snapshotEventWatch', 'snapshotWhiteHorseEncounters', 'awardScenarioStartTech']) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '('), name + ' 未落在 engine-faction-events.js');
  }
  // 引擎只在原时机调用模块函数；被拆走的内联实现不得在 engine.js 里留第二份。
  assert(engine.includes('awardScenarioStartTech(s);'), 'createWorldGame 不再调用开场功业');
  assert(engine.includes('const reliefSites=reliefSiegeFrames(s);'), 'tickStep 的解围快照未回到模块调用');
  assert(engine.includes('awardFirstSiteAttackTech(s,reliefSiegeFrames(s),initialProgress);'), '首次受袭功业未在抵达据点并完成野战后判定');
  assert(!engine.includes('new Map(s.cities.filter(c=>!isPass(c)&&s.armies.some'), 'engine.js 仍保留解围快照的第二份实现');
  assert(module.includes('function reliefSiegeFrames(s){return new Map('), '解围快照实现未落在模块单一处');
  assert(engine.includes('if(a.capitalSiegeStart===undefined)noteCapitalSiegeStart(s,a,c);'), '围城起始快照调用点被改写');
  assert(engine.includes('awardYellowSiegeCrowd(s,yOwner,sieges)'), '围城动众授予未回到模块调用');
  // 依赖 hitA／hitC 的战斗即时授予留在引擎调用侧，不拖进模块。
  assert(engine.includes("hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0){const r=s.research[defenderOwner];r.completed.push('dy_holdLine')"), 'dy_holdLine 授予被搬离战斗结算');
  assert(engine.includes("awardEventTech(s,defenderOwner,'dz_defendCapital',{cityId:c.id})"), 'dz_defendCapital 授予调用点缺失');
  // 拆出的内部名字不进公开 API：GameEngine 键集合保持原样。
  for (const name of ['awardScenarioStartTech', 'reliefSiegeFrames', 'awardFirstSiteAttackTech', 'noteCapitalSiegeStart', 'awardYellowSiegeCrowd', 'snapshotEventWatch', 'snapshotWhiteHorseEncounters', 'pruneCoalitionResearch', 'grantFactionMoney', 'awardFactionCaptureTech', 'awardFactionControlTechs'])
    assert(!(name in E), name + ' 不应出现在 GameEngine 公开 API');
});

test('diplomacy cluster lives once, in the engine-diplomacy module only', () => {
  const engine = readSource('engine.js'), module = readSource('engine-diplomacy.js');
  assert.match(engine, /const diplomacy=DIPLOMACY\(/, 'engine.js 未装配外交联盟工厂');
  const destructure = engine.match(/const \{([^}]*)\}=diplomacy;/);
  assert(destructure, 'engine.js 未解构外交联盟模块的同名绑定');
  const bound = new Set(destructure[1].split(','));
  for (const name of ['initializeDiplomacy', 'validateDiplomacy', 'factionAffinity', 'factionAllianceQuote',
    'factionAllianceChance', 'betrayalChance', 'rollFactionBetrayals', 'advanceDiplomacy', 'expireAlliances',
    'aiAllianceEvaluation', 'aiOffenseChance', 'factionAttackWeight', 'allianceEnvoys', 'allianceChance',
    'allianceDurationRemaining', 'allianceRemaining', 'allianceKey', 'alliance', 'recordFactionAttack',
    'recordTreatyRelation', 'diplomacyGiftQuote', 'giveDiplomacyGift', 'recordDiplomacyVictory',
    'recordRescueDefeat', 'settleDiplomacyRescues', 'applyFactionRelationEffect', 'applyTechnologyDiplomacy',
    'factionAlive', 'pendingAllianceOffers', 'proposeAlliance', 'respondAllianceOffer', 'canInitiateAlliance',
    'alliancePartnerCount', 'triggerAntiYellowCoalition', 'armyPressuring', 'armyOrderedAgainst', 'factionStrength']) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    if (name === 'allianceKey') assert.equal(engine.match(/const allianceKey=/g), null, 'allianceKey 仍在 engine.js 里定义');
    else assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '(') || module.includes('const ' + name + '='), name + ' 未落在 engine-diplomacy.js');
  }
  // 依赖环边界：这四个名字必须留在 engine.js。
  assert(engine.includes('const relationFactions='), 'relationFactions 被搬离 engine.js');
  assert(engine.includes('const relationObject='), 'relationObject 被搬离 engine.js');
  assert(engine.includes('function relationPair('), 'relationPair 被搬离 engine.js');
  assert(engine.includes('function changeFactionAffinity('), 'changeFactionAffinity 被搬离 engine.js');
  // 注入顺序：功业事件 → 外交 → 登场名册（名册读取外交模块的初始化与 allianceKey）。
  const factionAt = engine.indexOf('const factionEvents=FACTION_EVENTS(');
  const diplomacyAt = engine.indexOf('const diplomacy=DIPLOMACY(');
  const rosterAt = engine.indexOf('const scenarioRoster=ROSTER(');
  assert(factionAt >= 0 && diplomacyAt > factionAt && rosterAt > diplomacyAt, '外交模块注入顺序必须先功业事件、后外交、再名册');
  assert.equal(module.indexOf('const api={'), -1, '外交模块不得写 const api={ 字面量');
  assert.equal(typeof E.initializeDiplomacy, 'function');
  assert.equal(typeof E.alliance, 'function');
});

test('skill combat events cluster lives once, in the engine-skill-events module only', () => {
  const engine = readSource('engine.js'), combined = readBrowserSource('engine.js'), module = readSource('engine-skill-events.js');
  assert.ok(module.indexOf('// 技能战斗事件运行时') >= 0, '模块缺少技能战斗事件注释');
  assert.match(engine, /const skillEvents=SKILL_EVENTS\(/, 'engine.js 未装配技能战斗事件工厂');
  const destructure = engine.match(/const \{([^}]*)\}=skillEvents;/);
  assert(destructure, 'engine.js 未解构技能战斗事件的同名绑定');
  const bound = new Set(destructure[1].split(','));
  for (const name of ['advanceCityThresholds', 'advanceCombatSkills', 'advanceMoraleThresholds',
    'advanceReinforcementSkills', 'battleGrantActive', 'cleanupSkillEvents', 'commitSkillEvent',
    'defeatCredits', 'dispatchAllyInjury', 'dispatchAttackEvents', 'dispatchConsumedStatus',
    'dispatchDefeatEvents', 'dispatchLossTakenEvents', 'dispatchMarkHits', 'dispatchNormalAttackCounts',
    'dispatchReinforcementReceived', 'dispatchShieldEvents', 'eventCandidates', 'eventEligible',
    'eventHeroIds', 'eventMemory', 'eventRow', 'idleSkillEvents', 'rememberOpeningTargets',
    'skillExpedition', 'spendEventCooldown', 'validateSkillEvents']) {
    assert(bound.has(name), 'engine.js 缺少同名绑定 ' + name);
    assert.equal(engine.match(new RegExp('  function ' + name + '\\(', 'g')), null, name + ' 仍在 engine.js 里定义');
    assert(module.includes('function ' + name + '(') || module.includes('const ' + name + '='), name + ' 未落在 engine-skill-events.js');
  }
  // tick 缓存归 tickStep 独占：变量声明留在引擎，模块只经 getter 读取。
  assert(engine.includes('let tickEventCandidates=null;'), 'tickEventCandidates 未留在 engine.js');
  assert.equal(module.match(/let tickEventCandidates/g), null, '模块重复声明 tickEventCandidates');
  assert(engine.includes('get tickEventCandidates(){return tickEventCandidates}'), '缺少 tickEventCandidates 运行期 getter');
  assert(engine.includes('get tickHeroesByOwner(){return tickHeroesByOwner}'), '缺少 tickHeroesByOwner 运行期 getter');
  assert(module.includes('deps.tickEventCandidates') && module.includes('deps.tickHeroesByOwner'), '模块未通过 getter 读取 tick 缓存');
  assert(engine.includes('tickEventCandidates=new Map();') && engine.includes('tickEventCandidates=null;'), 'tickStep 的缓存创建或清空被搬离');
  // 事件记录格式辅助仍归引擎；拆出的内部名字不进公开 API。
  assert(engine.includes('const eventObject='), 'eventObject 被搬离 engine.js');
  assert(engine.includes('const exactKeys='), 'exactKeys 被搬离 engine.js');
  for (const name of ['eventKey', 'eventRulesFor', 'computeEventCandidates', 'eventCandidateSignature',
    'advanceUnitThresholds', 'cleanupOpeningTargets', 'resetHitCounterTarget', 'beginSkillExpeditionBattle',
    'reinforcementCity', 'reinforcementEnemies']) assert(!(name in E), name + ' 不应出现在 GameEngine 公开 API');
  // 注入顺序：外交（提供功业记录）→ 技能战斗事件 → 登场名册。
  const diplomacyAt = engine.indexOf('const diplomacy=DIPLOMACY(');
  const skillEventsAt = engine.indexOf('const skillEvents=SKILL_EVENTS(');
  const rosterAt = engine.indexOf('const scenarioRoster=ROSTER(');
  assert(diplomacyAt >= 0 && skillEventsAt > diplomacyAt && rosterAt > skillEventsAt, '技能事件模块注入顺序必须先外交、后技能事件、再名册');
  assert(combined.indexOf('function validateSkillEvents(') < combined.indexOf('const api={'), '组合源码顺序不对');
});

// 装配等价：浏览器按真实 index 顺序装配的引擎，与 CommonJS 引擎在 184／190 固定种子上
// 必须产出逐字节一致的状态；同时证明 engine-faction-events.js 不能排在 engine.js 之后
// （全局缺失时工厂读取就报错），而不是靠比对注释或空白。
test('faction-events module is assembled identically for 184 and 190', () => {
  const misplacedFiles = [...loadUpTo('engine.js').filter(f => f !== 'engine-faction-events.js'), 'engine.js', 'engine-faction-events.js'];
  assert.throws(() => browserContext(misplacedFiles), /FACTION_EVENTS/, '功业事件模块排在 engine.js 之后也应装配失败');
  const ctx = browserContext(loadUpTo('scenario-war.js'));
  assert.equal(typeof ctx.EngineFactionEvents, 'function', '按 index 顺序装配后工厂缺失');
  const CW = require('../src/scenario-war.js'), C184 = require('../src/scenario-184.js'), C190 = require('../src/scenario-190.js');
  for (const seed of [777, 424242]) {
    for (const [label, defB, defC] of [['184', ctx.Scenario184, C184], ['190', ctx.Scenario190, C190]]) {
      const made = [];
      for (const [engine, def, holder] of [[ctx.GameEngine, defB, ctx.ScenarioWar], [E, defC, CW]]) {
        const war = label === '184' ? holder : holder.forScenario(def);
        const w = war.create(null, engine.createScenarioRoster(def, undefined, {}, seed)).war;
        w.rngState = seed;
        for (let t = 0; t < 240; t += .25) engine.tick(w, .25);
        engine.validate(w);
        made.push(sha(JSON.stringify(w)));
      }
      assert.equal(made[0], made[1], label + ' seed ' + seed + ' 功业事件模块装配后浏览器与 CommonJS 状态不一致');
    }
  }
});

console.log(`${passed} engine module tests passed`);
