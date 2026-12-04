// Read-only AI behaviour audit: fixed-seed runs, per-tick state diffs, metric summary.
// It never writes to the game state, consumes no saved RNG and adds no fields; every
// number here is derived from what the engine already exposed. Usage:
//   node tools/audit-ai-behavior.cjs --scenario 184|190|jingxiang --seeds 777 --seconds 900
//          [--mode observer|player|both] [--src src] [--out outputs/ai-audit/<run>] [--label text]
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; };
const SRC = path.resolve(opt('src', 'src'));
const E = require(path.join(SRC, 'engine.js'));
const scenario = opt('scenario', '184');
const seconds = Number(opt('seconds', 900));
const seeds = String(opt('seeds', '777')).split(',').map(n => Number(n)).filter(Number.isFinite);
const modes = opt('mode', 'observer') === 'both' ? ['observer', 'player'] : [opt('mode', 'observer')];
const label = opt('label', '');
const OUT = path.resolve(opt('out', path.join('outputs', 'ai-audit', 'adhoc')));
const DT = 0.25, STAGE = 60, CAP = 400;

const hash = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(SRC, file))).digest('hex');
const meta = {
  engineSha256: hash('engine.js'), worldMapSha256: hash('world-map.js'),
  skillsSha256: hash('skills.js'), technologiesSha256: hash('technologies.js'),
  node: process.version, dt: DT, recordedAt: new Date().toISOString()
};

function build(mode, seed) {
  if (scenario === 'jingxiang') {
    const s = mode === 'observer' ? E.createGame({ observer: true }) : E.createGame();
    s.rngState = seed;
    return { state: s, tick: dt => E.tick(s, dt), roundtrip: () => E.validate(JSON.parse(JSON.stringify(s))), aiFactions: () => E.aiFactions(s), player: mode === 'player' ? E.playerFaction(s) : null };
  }
  const G = require(path.join(SRC, 'scenario-war.js'));
  const api = scenario === '190' ? G.forScenario(require(path.join(SRC, 'scenario-190.js'))) : G;
  const firstRuler = scenario === '190' ? '董卓' : '张角';
  const wrapper = api.create(mode === 'player' ? firstRuler : null);
  wrapper.war.rngState = seed;
  const s = wrapper.war;
  return { state: s, tick: dt => api.tick(wrapper, dt), roundtrip: () => api.validate(JSON.parse(JSON.stringify(wrapper))), aiFactions: () => E.aiFactions(s), player: mode === 'player' ? wrapper.player : null };
}

const commanderFloor = E.CONFIG.aiCommanderMilitary;
const isCommander = (s, h) => E.aiOfficerRole(h).military >= commanderFloor;
function owners(s) { const set = new Set(); for (const c of s.cities) if (c.owner) set.add(c.owner); return [...set]; }
function pressedBy(s, city, myFactions) {
  return s.armies.some(a => a.troops > 0 && !myFactions.has(a.owner) && E.armyDestination(a) === city.id);
}
function frontierCity(s, city, myFactions) {
  return s.cities.some(c => c.id !== city.id && E.linked(city.id, c.id, s) && (c.owner === null || !myFactions.has(c.owner)));
}

function run(seed, mode) {
  const ctx = build(mode, seed), s = ctx.state;
  const out = {
    scenario, mode, seed, sourceRoot: path.relative(process.cwd(), SRC), meta,
    counters: {
      sorties: 0, sortiesLed: 0, sortiesLeaderless: 0, leaderlessReasons: {}, transferCommands: 0,
      transfersByTask: {}, lastCommanderRemoved: 0, oscillatingTransfers: 0,
      citySeconds: {}, operationsOpened: 0, operationsWon: 0, operationsCanceled: 0, operationsGoalReached: 0,
      operationTroopsCommitted: 0, transportDispatched: 0, transportArrived: 0, transportLost: 0,
      transportGrainDelivered: 0, transportMoneyDelivered: 0, transportPeakActive: 0, transportInTransitSeconds: 0,
      researchIdleSeconds: 0, researchStarted: 0, researchCompleted: 0, allianceFormed: 0,
      playerInitiated: 0, validationErrors: [], citiesCaptured: 0, citiesLost: 0,
      transportCargoDestroyedGrain: 0, transportCargoDestroyedMoney: 0
    },
    events: { sorties: [], transfers: [], campaigns: [], transport: [], alliances: [] },
    stages: [], tickCosts: []
  };
  const seenArmies = new Set(s.armies.map(a => a.id)), transportRows = new Map((s.supplyTransports || []).map(t => [t.id, { t, at: 0 }]));
  const heroTransfer = new Map(), heroHistory = new Map(), campaigns = new Map(), alliances = new Set(s.alliances.map(a => [...a].sort().join('+')));
  const researchActive = new Map(), logSeen = new Set();
  const myFactions = () => new Set(owners(s));
  let time = s.time, ticks = 0, nextStage = STAGE;

  const eligibleAt = (owner, cityId) => {
    const city = E.city(s, cityId), governor = city ? E.cityGovernor(s, city) : null;
    return E.localHeroes(s, city).filter(h => h.owner === owner && h !== governor && E.aiOfficerRole(h).kind !== 'civilian');
  };

  function observe() {
    const mine = myFactions(), mineSet = new Set(mine);
    for (const a of s.armies) {
      if (seenArmies.has(a.id)) continue; seenArmies.add(a.id);
      if (a.troops <= 0) continue;
      if (ctx.player && a.owner === ctx.player) { out.counters.playerInitiated++; continue; }
      if (!mineSet.has(a.owner)) continue;
      out.counters.sorties++;
      const row = { t: +time.toFixed(2), faction: a.owner, from: a.from, to: a.to, destination: E.armyDestination(a), troops: a.troops, hero: a.hero, deputies: (a.deputies || []).length, operation: a.operation ? `${a.operation.rally}>${a.operation.target}:${a.operation.phase}` : null };
      if (a.hero) out.counters.sortiesLed++;
      else {
        out.counters.sortiesLeaderless++;
        const pool = eligibleAt(a.owner, row.from), governor = E.cityGovernor(s, E.city(s, row.from));
        const reason = !pool.length ? (governor && E.aiOfficerRole(governor).military >= 75 ? 'governor_retained_only_leader' : 'no_eligible_leader') : 'eligible_leader_not_assigned';
        out.counters.leaderlessReasons[reason] = (out.counters.leaderlessReasons[reason] || 0) + 1;
        row.leaderlessReason = reason; row.eligibleInSource = pool.map(h => h.id);
      }
      if (out.events.sorties.length < CAP) out.events.sorties.push(row);
    }
    for (const h of s.heroes) {
      if (!h.transfer || h.transfer.returning) { heroTransfer.delete(h.id); continue; }
      // Each leg completion rebuilds the remaining route, so the route itself cannot
      // identify a command; only a new destination means the AI issued a new order.
      const previous = heroTransfer.get(h.id);
      if (previous && previous.destination === h.transfer.destination) continue;
      const from = h.transfer.route[h.transfer.leg], to = h.transfer.destination;
      heroTransfer.set(h.id, { destination: to, from });
      if (ctx.player && h.owner === ctx.player) { out.counters.playerInitiated++; continue; }
      out.counters.transferCommands++;
      const origin = E.city(s, from), target = E.city(s, to);
      const leftCommanders = origin ? E.localHeroes(s, origin).filter(x => isCommander(s, x)).length : 0;
      const task = !target ? 'unknown' : pressedBy(s, target, mineSet) ? 'pressed' : E.isPass(target) ? 'pass' : frontierCity(s, target, mineSet) ? 'frontier' : 'rear';
      if (task !== 'unknown') out.counters.transfersByTask[task] = (out.counters.transfersByTask[task] || 0) + 1;
      if (leftCommanders === 0 && origin && (pressedBy(s, origin, mineSet) || frontierCity(s, origin, mineSet))) out.counters.lastCommanderRemoved++;
      const history = heroHistory.get(h.id) || [];
      if (history.some(row => time - row.t <= 300 && row.to === from)) out.counters.oscillatingTransfers++;
      history.push({ t: time, from, to }); heroHistory.set(h.id, history.slice(-4));
      const row = { t: +time.toFixed(2), faction: h.owner, hero: h.id, from, to, task, originCommanders: leftCommanders, originPressed: origin ? pressedBy(s, origin, mineSet) : null, originFrontier: origin ? frontierCity(s, origin, mineSet) : null, route: h.transfer.route.join('>'), destination: to };
      if (out.events.transfers.length < CAP) out.events.transfers.push(row);
    }
    for (const c of s.cities) {
      if (!c.owner || !mineSet.has(c.owner)) continue;
      const commanders = E.localHeroes(s, c).filter(h => isCommander(s, h)).length;
      const pressed = pressedBy(s, c, mineSet), frontier = frontierCity(s, c, mineSet), pass = E.isPass(c);
      const bucket = `${pass ? 'pass' : 'city'}.${pressed ? 'pressed' : frontier ? 'frontier' : 'rear'}`;
      const secondsKey = `${bucket}.${commanders === 0 ? 'noCommander' : commanders === 1 ? 'oneCommander' : 'many'}`;
      out.counters.citySeconds[secondsKey] = (out.counters.citySeconds[secondsKey] || 0) + DT;
    }
    const groups = new Map();
    for (const a of s.armies) {
      if (a.troops <= 0 || !a.operation) continue;
      const key = `${a.owner}|${a.operation.rally}|${a.operation.target}`;
      const row = groups.get(key) || { troops: 0, phase: a.operation.phase, startedAt: a.operation.startedAt };
      row.troops += a.troops; row.phase = a.operation.phase === 'attack' ? 'attack' : row.phase; groups.set(key, row);
    }
    for (const [key, row] of groups) {
      const previous = campaigns.get(key);
      if (!previous) {
        out.counters.operationsOpened++;
        const [, owner, targetId] = key.split('|'), target = E.city(s, targetId);
        // Neutral and ownerless strongholds are still planned targets, so quote their
        // requirement the same way the AI does instead of skipping the measurement.
        row.requirement = target ? Math.max(400, Math.ceil(E.aiProjectedAttackRequirement(s, owner, target) * 1.15)) : null;
        if (out.events.campaigns.length < CAP) out.events.campaigns.push({ t: +time.toFixed(2), key, startedAt: +row.startedAt.toFixed(2), requirement: row.requirement, phase: row.phase });
      } else if (row.requirement == null) row.requirement = previous.requirement;
      if (previous && row.troops > previous.troops) out.counters.operationTroopsCommitted += row.troops - previous.troops;
      campaigns.set(key, row);
    }
    for (const [key, row] of campaigns) {
      if (groups.has(key)) continue;
      campaigns.delete(key);
      const [owner, , targetId] = key.split('|'), target = E.city(s, targetId);
      const won = !!target && target.owner === owner;
      if (won) out.counters.operationsWon++; else out.counters.operationsCanceled++;
      if (row.requirement != null && row.troops + 1e-9 >= row.requirement) out.counters.operationsGoalReached++;
      if (out.events.campaigns.length < CAP) out.events.campaigns.push({ t: +time.toFixed(2), key, ended: true, won, committed: row.troops, requirement: row.requirement, waited: +(time - row.startedAt).toFixed(1) });
    }
    if (s.supplyTransports) {
      const live = new Set();
      for (const t of s.supplyTransports) {
        live.add(t.id);
        if (transportRows.has(t.id)) continue;
        transportRows.set(t.id, { t, at: time });
        out.counters.transportDispatched++;
        out.counters.transportPeakActive = Math.max(out.counters.transportPeakActive, s.supplyTransports.length);
        if (out.events.transport.length < CAP) out.events.transport.push({ t: +time.toFixed(2), faction: t.owner, from: t.origin, to: t.destination, grain: t.grain, money: t.money, route: (t.route || []).join('>') });
      }
      for (const [id, row] of [...transportRows]) if (!live.has(id)) {
        transportRows.delete(id);
        const t = row.t;
        out.counters.transportArrived++;
        out.counters.transportGrainDelivered += t.grain || 0;
        out.counters.transportMoneyDelivered += t.money || 0;
        out.counters.transportInTransitSeconds += time - row.at;
        if (out.events.transport.length < CAP) out.events.transport.push({ t: +time.toFixed(2), ended: true, faction: t.owner, from: t.origin, to: t.destination, grain: t.grain, money: t.money, inTransit: +(time - row.at).toFixed(1) });
      }
    }
    // The military feed is newest-first and trimmed to 40 rows, so walk it until the
    // last row already seen instead of trusting an index cursor.
    if (s.logs) for (const row of s.logs) {
      const key = `${row.time}|${row.text}`;
      if (logSeen.has(key)) break;
      logSeen.add(key);
      const text = row.text || '';
      if (text.includes('缔结') && text.includes('盟约')) out.counters.allianceFormed++;
      if (text.includes('运输队道路失守')) {
        const grain = Number((text.match(/所载([\d.]+)粮/) || [])[1] || 0);
        const money = Number((text.match(/([\d.]+)钱损失/) || [])[1] || 0);
        out.counters.transportLost++;
        out.counters.transportCargoDestroyedGrain += grain;
        out.counters.transportCargoDestroyedMoney += money;
        // The convoy leaves the table in the same tick it is destroyed, so its cargo must
        // not be counted as delivered.
        out.counters.transportArrived--;
        out.counters.transportGrainDelivered -= grain;
        out.counters.transportMoneyDelivered -= money;
      }
    }
    for (const f of mine) {
      const r = s.research && s.research[f]; if (!r) continue;
      const active = r.active ? `${r.active.id}@${r.active.city}` : null;
      const was = researchActive.get(f);
      if (active && active !== was) out.counters.researchStarted++;
      if (!active && was) out.counters.researchCompleted++;
      researchActive.set(f, active);
      if (!active && ctx.aiFactions().includes(f)) out.counters.researchIdleSeconds += DT;
    }
    for (const pair of s.alliances.map(a => [...a].sort().join('+'))) {
      if (alliances.has(pair)) continue; alliances.add(pair);
      if (out.events.alliances.length < CAP) out.events.alliances.push({ t: +time.toFixed(2), pair });
    }
  }

  function stage() {
    const holdings = {};
    for (const c of s.cities) if (c.owner) { const row = holdings[c.owner] || (holdings[c.owner] = { cities: 0, passes: 0, troops: 0, armies: 0 }); c.owner && (E.isPass(c) ? row.passes++ : row.cities++); row.troops += c.troops; }
    for (const a of s.armies) if (a.troops > 0 && holdings[a.owner]) holdings[a.owner].armies += a.troops;
    out.stages.push({
      t: +time.toFixed(2), alive: Object.keys(holdings).length, ended: !!s.ended,
      holdings, operations: campaigns.size, transports: (s.supplyTransports || []).length,
      leaderlessSorties: out.counters.sortiesLeaderless, transfers: out.counters.transferCommands
    });
  }

  const cityOwners = new Map(s.cities.map(c => [c.id, c.owner]));
  const started = Date.now();
  while (time < seconds && !s.ended) {
    const t0 = process.hrtime.bigint();
    ctx.tick(DT);
    const costMs = Number(process.hrtime.bigint() - t0) / 1e6;
    out.tickCosts.push(costMs);
    time = s.time; ticks++;
    for (const c of s.cities) {
      if (cityOwners.get(c.id) === c.owner) continue;
      const previous = cityOwners.get(c.id);
      cityOwners.set(c.id, c.owner);
      if (c.owner) out.counters.citiesCaptured++;
      if (previous) out.counters.citiesLost++;
    }
    observe();
    if (time >= nextStage) {
      stage(); nextStage += STAGE;
      try { ctx.roundtrip(); } catch (error) { if (out.counters.validationErrors.length < 5) out.counters.validationErrors.push({ t: +time.toFixed(2), message: String(error.message).slice(0, 160) }); }
    }
  }
  stage();
  const final = { holdings: {}, research: {}, commanderCoverage: {} };
  for (const c of s.cities) if (c.owner) {
    const row = final.holdings[c.owner] || (final.holdings[c.owner] = { cities: 0, passes: 0, troops: 0 });
    if (E.isPass(c)) row.passes++; else row.cities++;
    row.troops += Math.round(c.troops);
  }
  for (const f of owners(s)) {
    const r = s.research && s.research[f];
    if (r) final.research[f] = { completed: (r.completed || []).length, active: r.active ? r.active.id : null };
    const list = s.cities.filter(c => c.owner === f);
    final.commanderCoverage[f] = { cities: list.length, withCommander: list.filter(c => E.localHeroes(s, c).some(h => isCommander(s, h))).length };
  }
  const sorted = out.tickCosts.slice().sort((a, b) => a - b);
  const summary = {
    gameSeconds: +time.toFixed(2), ticks, realSeconds: +(Date.now() - started) / 1000,
    endReason: s.ended ? `winner:${s.winner ?? 'none'}` : 'time-limit',
    aliveFactions: owners(s).length,
    tickCostMs: { p50: +(sorted[Math.floor(sorted.length * .5)] || 0).toFixed(2), p95: +(sorted[Math.floor(sorted.length * .95)] || 0).toFixed(2), max: +(sorted[sorted.length - 1] || 0).toFixed(2) }
  };
  const round = n => typeof n === 'number' ? +n.toFixed(2) : n;
  for (const row of [summary, out.counters]) for (const key of Object.keys(row)) row[key] = typeof row[key] === 'number' ? round(row[key]) : row[key];
  for (const key of Object.keys(out.counters.citySeconds)) out.counters.citySeconds[key] = round(out.counters.citySeconds[key]);
  delete out.tickCosts;
  return { ...out, summary, final };
}

function digest(r) {
  const c = r.counters, lines = [];
  lines.push(`# ${r.scenario} / ${r.mode} / seed ${r.seed}`);
  lines.push(`- engine ${r.meta.engineSha256.slice(0, 12)}，推进 ${r.summary.gameSeconds} 游戏秒（${r.summary.ticks} tick，${r.summary.realSeconds.toFixed(1)} 秒真实时间），结束原因 ${r.summary.endReason}，存活势力 ${r.summary.aliveFactions}`);
  lines.push(`- tick 耗时 p50 ${r.summary.tickCostMs.p50}ms / p95 ${r.summary.tickCostMs.p95}ms / max ${r.summary.tickCostMs.max}ms`);
  lines.push(`- 出征 ${c.sorties}（有将 ${c.sortiesLed}、无将 ${c.sortiesLeaderless}）；无将原因 ${JSON.stringify(c.leaderlessReasons)}`);
  lines.push(`- 调遣 ${c.transferCommands}（任务分布 ${JSON.stringify(c.transfersByTask)}）；调走后无统兵官的城 ${c.lastCommanderRemoved} 次；300 秒内 A→B→A ${c.oscillatingTransfers} 次`);
  lines.push(`- 城池·秒 ${JSON.stringify(c.citySeconds)}`);
  lines.push(`- 战役 开 ${c.operationsOpened}、占城 ${c.operationsWon}、取消 ${c.operationsCanceled}、达需求 ${c.operationsGoalReached}、累计投入 ${c.operationTroopsCommitted} 人`);
  lines.push(`- 运输 发车 ${c.transportDispatched}、结束 ${c.transportArrived}、交付粮 ${c.transportGrainDelivered}／钱 ${c.transportMoneyDelivered}、在途秒 ${c.transportInTransitSeconds}、在途峰值 ${c.transportPeakActive}、道路失守 ${c.transportLost}`);
  lines.push(`- 研究 空闲势力·秒 ${c.researchIdleSeconds}、立项 ${c.researchStarted}、完成 ${c.researchCompleted}；结盟 ${c.allianceFormed} 次`);
  lines.push(`- 城市易手 占领 ${c.citiesCaptured}、失守 ${c.citiesLost}；玩家势力自发行动 ${c.playerInitiated}（应为 0）`);
  lines.push(`- 存档往返校验失败 ${c.validationErrors.length}${c.validationErrors.length ? '：' + JSON.stringify(c.validationErrors) : ''}`);
  lines.push('- 说明：全部指标由公共只读接口按 tick 差分得到，不写入战局、不消耗存档随机数；技能施放与决策内部原因码尚未覆盖（B0 边界）。');
  return lines.join('\n') + '\n';
}

const reportName = `${label ? label + '-' : ''}${scenario}-seeds${seeds.join('_')}-${seconds}s-${modes.join('+')}.json`;
fs.mkdirSync(OUT, { recursive: true });
const written = [];
for (const mode of modes) for (const seed of seeds) {
  const report = run(seed, mode);
  const file = path.join(OUT, `${label ? label + '-' : ''}${scenario}-${mode}-${seed}s${seconds}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 1));
  fs.writeFileSync(file.replace(/\.json$/, '.md'), digest(report));
  written.push(file);
  console.log(`${scenario}/${mode}/seed ${seed}: sorties ${report.counters.sorties} (leaderless ${report.counters.sortiesLeaderless}), transfers ${report.counters.transferCommands}, operations ${report.counters.operationsOpened}/${report.counters.operationsWon} won, transport ${report.counters.transportDispatched}, research starts ${report.counters.researchStarted}, cities ${report.summary.aliveFactions} alive at ${report.summary.gameSeconds}s, ${report.summary.endReason}, validation errors ${report.counters.validationErrors.length}`);
}
const index = { meta, generatedAt: new Date().toISOString(), scenario, modes, seeds, seconds, label, files: written.map(f => path.relative(process.cwd(), f)) };
fs.writeFileSync(path.join(OUT, `index-${path.basename(reportName)}`), JSON.stringify(index, null, 1));
console.log('written', written.join(' '));
