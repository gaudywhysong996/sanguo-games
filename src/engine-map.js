// 受控地图注册表：引擎只通过本模块解析地图标识与地图数据。
// 世界地图沿用 WORLD 的数值与函数；九伐中原按 scenario-jiufa.js 的 travel／siteRules
// 与 AI 进攻道路筛选适配为同一份只读视图，不复制任何数值。城市对象对应的地图只存 WeakMap，不落盘。
(function (root) {
  'use strict';
  const WORLD = typeof module !== 'undefined' ? require('./world-map.js') : root.WorldMap;
  const MAP_IDS = Object.freeze(['world', 'jiufa']);
  const DEFAULT_MAP_ID = 'world';
  function normalizeId(value) {
    if (value === undefined) return DEFAULT_MAP_ID;
    if (typeof value !== 'string' || !MAP_IDS.includes(value)) throw new Error('地图标识无效');
    return value;
  }
  const stateMaps = new WeakMap(), cityMaps = new WeakMap();
  function rememberCities(state, map) {
    if (!state || typeof state !== 'object' || !Array.isArray(state.cities)) return;
    for (const city of state.cities) if (city && typeof city === 'object') cityMaps.set(city, map);
  }
  function rememberState(state, map) {
    if (state && typeof state === 'object') {
      stateMaps.set(state, { id: map.id, cities: state.cities, map });
      rememberCities(state, map);
    }
  }
  const worldSites = new Map(WORLD.sites.map(site => [site.id, Object.freeze({ ...site, rules: null })]));
  const worldAdapter = Object.freeze({
    id: DEFAULT_MAP_ID,
    sites: WORLD.sites,
    byId: WORLD.byId,
    roads: WORLD.roads,
    roadPairs: WORLD.roads,
    rosterSites: WORLD.cities,
    terrainTypes: WORLD.terrainTypes,
    travel: (a, b) => WORLD.travel(a, b),
    rulesFor: () => null,
    combatDamageFactor: () => 1,
    aiAttackRoadBlocked: () => false,
    siegeDamageReduction: () => 0,
    transportPlan: () => null,
    initialResources: null,
    heroIds: null,
    siteOwners: null,
    factions: null,
    factionDefinitions: null,
    rosterDefinition: null,
    defaultPlayer: null
  });
  let jiufaAdapter = null;
  function jiufaData() {
    const scenario = typeof module !== 'undefined' ? require('./scenario-jiufa.js') : root.ScenarioJiufa;
    if (!scenario) throw new Error('九伐中原地图数据未加载');
    return scenario;
  }
  function buildJiufa() {
    const scenario = jiufaData();
    const sites = scenario.sites.map(site => {
      const rules = scenario.siteRules(site);
      if (!rules) throw new Error('九伐中原据点缺少规则');
      return Object.freeze({
        id: site.id,
        name: site.name,
        shortName: site.shortName,
        kind: site.kind,
        size: site.size,
        region: site.region,
        x: site.x,
        y: site.y,
        faction: site.faction,
        label: site.label,
        notes: site.notes,
        terrainTags: Object.freeze([]),
        rate: rules.recruitmentBase,
        grainRate: rules.grainBase,
        previousProduction: scenario.previousProduction(site.id),
        moneyRate: rules.moneyBase,
        defense: rules.defense ?? 0,
        maxDurability: rules.maxDurability ?? 0,
        rules
      });
    });
    const byId = Object.fromEntries(sites.map(site => [site.id, site]));
    const travel = new Map();
    for (const road of scenario.roads) {
      for (const [from, to] of [[road.from, road.to], [road.to, road.from]]) {
        const base = scenario.travel(from, to);
        const profile = scenario.marchProfile(from, to);
        if (!base || !profile) throw new Error('九伐中原道路缺少行程数据');
        travel.set(from + '|' + to, Object.freeze({
          ...base,
          from,
          to,
          // AI选路与距离评分也必须计入剧本额外减速，和实际行军耗时一致。
          effectiveDistance: profile.seconds * scenario.baseSpeedKmPerSecond,
          damageFactor: 1,
          waterType: null,
          waterLabel: null,
          crossing: null,
          river: null,
          seconds: profile.seconds,
          flatSeconds: base.distanceKm/scenario.baseSpeedKmPerSecond
        }));
      }
    }
    const terrainTypes = Object.freeze(Object.fromEntries(Object.entries(scenario.terrainTypes).map(([id, type]) => [id, Object.freeze({ ...type, damage: 1 })])));
    const factionDefinitions = Object.freeze(Object.fromEntries(scenario.factions.map(faction => [faction.id, Object.freeze({
      name: faction.name,
      color: faction.color,
      ink: faction.ink,
      leaderId: faction.leaderId,
      capitalId: faction.capitalId,
      ...(faction.technologyProfile?{technologyProfile:faction.technologyProfile}:{})
    })])));
    const rosterDefinition = Object.freeze({
      id: scenario.id,
      year: scenario.year,
      // 开局纪年（234年十月）取剧本现值，现有阵容沿用原253/1参考名册，不重新筛将。
      month: scenario.month,
      factions: scenario.factions.map(faction => ({ id: faction.id, name: faction.name, leaderId: faction.leaderId })),
      diplomacy: scenario.diplomacy,
      heroes: scenario.heroes,
      initialHeroCities: scenario.initialHeroCities
    });
    return Object.freeze({
      id: 'jiufa',
      sites,
      byId,
      roads: scenario.roads,
      roadPairs: scenario.roads.map(road => [road.from, road.to]),
      rosterSites: sites,
      terrainTypes,
      expeditionDistance:scenario.combatRules.expeditionDistance,
      travel: (a, b) => travel.get(a + '|' + b) ?? null,
      rulesFor: site => scenario.siteRules(typeof site === 'string' ? site : site?.id),
      combatDamageFactor: (mode, role, from, to, roadRelief) => scenario.combatDamageFactor(mode, role, from && to ? { from, to } : undefined, roadRelief),
      aiAttackRoadBlocked: (from, to) => scenario.aiAttackRoadBlocked(from, to),
      aiOpeningOffense: scenario.aiOpeningOffense,
      siegeDamageReduction: site => scenario.siteRules(typeof site === 'string' ? site : site?.id)?.siegeDamageReduction ?? 0,
      transportPlan: (from, to, allows) => {
        const plan = scenario.transportRoutePlan(from, to, undefined, allows);
        return plan ? Object.freeze({ path: plan.path, seconds: plan.seconds }) : null;
      },
      initialResources: scenario.initialResources,
      heroIds: Object.freeze(scenario.heroes.map(hero => hero.id)),
      siteOwners: scenario.siteOwners,
      factions: scenario.factions,
      factionDefinitions,
      rosterDefinition,
      defaultPlayer: scenario.factions[0]?.id ?? null
    });
  }
  function get(mapId) {
    const id = normalizeId(mapId);
    if (id === DEFAULT_MAP_ID) return worldAdapter;
    if (!jiufaAdapter) jiufaAdapter = buildJiufa();
    return jiufaAdapter;
  }
  function forState(state) {
    if (!state || typeof state !== 'object') return worldAdapter;
    const id = normalizeId(state.mapId);
    const cached = stateMaps.get(state);
    if (cached && cached.id === id && cached.cities === state.cities) return cached.map;
    const map = get(id);
    stateMaps.set(state, { id, cities: state.cities, map });
    rememberCities(state, map);
    return map;
  }
  function forCity(city) {
    if (!city || typeof city !== 'object') return worldAdapter;
    return cityMaps.get(city) ?? worldAdapter;
  }
  function siteOf(target) {
    if (!target || typeof target !== 'object') return null;
    const map = forCity(target);
    if (map.id === DEFAULT_MAP_ID) return worldSites.get(target.id) ?? null;
    return map.byId[target.id] ?? null;
  }
  function travelFor(state, a, b) {
    return forState(state).travel(a, b);
  }
  // 只收回已有减益，速度或伤害倍率高于 1 时不受影响。
  const roadPenaltyRecovery=(factor,relief)=>Math.max(0,1-factor)*relief;
  const EngineMap = Object.freeze({
    roadPenaltyRecovery,
    ids: MAP_IDS,
    defaultId: DEFAULT_MAP_ID,
    normalizeId,
    get,
    forState,
    forCity,
    siteOf,
    travelFor,
    rememberState,
    rememberCities
  });
  if (typeof module !== 'undefined') module.exports = EngineMap;
  root.EngineMap = EngineMap;
})(typeof globalThis !== 'undefined' ? globalThis : this);
