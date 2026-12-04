// 独立剧本登场运行时（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 createEngineRoster(deps) 里注入共享辅助函数与常量，本模块不复制
// 登场时钟、校验或招募规则；返回的名字就是引擎重新绑定的同名绑定。
(function (root) {
  'use strict';
  function createEngineRoster(deps) {
    const {CATALOGUE, WORLD, ENGINE_MAP, allianceKey, calendarDate, combatRandom, initializeDiplomacy, initializeRulers, touchAlliances, validateDiplomacy, validateRulers} = deps;
  // Independent national-scenario roster runtime. Demo createGame/tick/recruit never opt in.
  // Its schema version is independent of the main battle-save version.
  const ROSTER_MONTH_SECONDS=100;
  function rosterDate(s){return calendarDate(s.time,s.startYear,s.startMonth);}
  function rosterDue(s,year,month){return Math.max(0,(year*12+month-1-(s.startYear*12+s.startMonth-1))*ROSTER_MONTH_SECONDS);}
  function createScenarioRoster(def,cityOwners=def?.cityOwners??{},exceptions={},seed=Date.now()>>>0,options={}){
    if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('登场随机种子无效');
    const map=ENGINE_MAP.get(options.mapId),mapCities=map.rosterSites;
    const random={rngState:seed};
    if(def&&def.heroes===undefined&&Array.isArray(def.factions)){
      const shared=typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances;
      def={...def,heroes:shared.buildRoster({year:def.year,month:def.month,exclude:def.excludeHeroes??[],overrides:def.heroOverrides??{},factions:def.factions.map(f=>f.name)})};
    }
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!object(def)||!Number.isSafeInteger(def.year)||def.year<1||!Number.isInteger(def.month)||def.month<1||def.month>12||!Array.isArray(def.heroes)||!Array.isArray(def.factions)||!object(cityOwners)||!object(exceptions))throw Error('剧本登场配置无效');
    const s={kind:'scenario-roster',version:1,scenarioId:def.id,startYear:def.year,startMonth:def.month,time:0,ended:false,
      factions:def.factions.map(f=>f.id||f.name),cities:mapCities.map(c=>({id:c.id,name:c.name,owner:cityOwners[c.id]??null})),heroes:[]};
    if(Object.keys(cityOwners).some(id=>!s.cities.some(c=>c.id===id))||Object.keys(exceptions).some(id=>!def.heroes.some(h=>h.id===id)))throw Error('登场配置引用不存在');
    const factionId=name=>{const f=def.factions.find(f=>f.name===name);return f&&(f.id||f.name);};
    const placements=def.initialHeroCities??{};
    if(!object(placements)||Object.entries(placements).some(([id,cityId])=>!def.heroes.some(h=>h.id===id&&h.status==='faction')||!s.cities.some(c=>c.id===cityId)))throw Error('初始驻城配置无效');
    s.heroes=def.heroes.map(row=>{
      const base=CATALOGUE.byId[row.id],override=exceptions[row.id]??{};
      if(!base||!object(override)||Object.keys(override).some(k=>!['year','month','cityId','additionalRecruiters'].includes(k)))throw Error('武将登场例外无效');
      const type=row.status;
      if(!['faction','free','unavailable','undiscovered','unconfigured','dead'].includes(type))throw Error('武将初始登场状态无效');
      const active=['free','unavailable','undiscovered'].includes(type);
      if(!active&&Object.keys(override).length)throw Error('仅待登场或在野武将可配置登场例外');
      let year=null,month=null,location=null,availableAt=null,status=type==='faction'?'affiliated':type;
      if(active){
        year=Object.hasOwn(override,'year')?override.year:(type==='unavailable'?row.appearance:type==='undiscovered'?s.startYear+2+Math.floor(combatRandom(random)*3):s.startYear);
        month=Object.hasOwn(override,'month')?override.month:(type==='unavailable'?1:s.startMonth);
        location=Object.hasOwn(override,'cityId')?override.cityId:s.cities.find(c=>c.name===row.location)?.id;
        // 地图外的在野人物没有可驻城市：保留为未配置，而不是猜测落点。
        if(map.id!==ENGINE_MAP.defaultId&&!s.cities.some(c=>c.id===location)){year=null;month=null;location=null;availableAt=null;status='unconfigured';}
        else{
          if(!Number.isSafeInteger(year)||year<1||!Number.isInteger(month)||month<1||month>12||!s.cities.some(c=>c.id===location))throw Error(`登场年份或城市无效：${base.name}`);
          availableAt=rosterDue(s,year,month);status=availableAt<=0?'available':'pending';
        }
      }
      return {id:base.id,name:base.name,owner:type==='faction'?factionId(row.faction):null,city:status==='available'?location:type==='faction'&&s.cities.some(c=>c.id===placements[row.id]&&c.owner===factionId(row.faction))?placements[row.id]:null,
        arrival:{status,year,month,city:location,availableAt,additionalRecruiters:override.additionalRecruiters===undefined?[]:structuredClone(override.additionalRecruiters)}};
    });
    if(def.initialAlliances!==undefined){
      if(!Array.isArray(def.initialAlliances))throw Error('初始盟约配置无效');
      s.alliances=[];s.allianceExpiresAt={};
      for(const entry of def.initialAlliances){
        if(!entry||!s.factions.includes(entry.from)||!s.factions.includes(entry.to)||entry.from===entry.to||!Number.isFinite(entry.duration)||entry.duration<=0||entry.duration>Number.MAX_SAFE_INTEGER)throw Error('初始盟约配置无效');
        const key=allianceKey(entry.from,entry.to);
        if(Object.hasOwn(s.allianceExpiresAt,key))throw Error('初始盟约重复');
        s.alliances.push([entry.from,entry.to]);touchAlliances();s.allianceExpiresAt[key]=entry.duration;
      }
    }
    initializeDiplomacy(s,def.diplomacy);initializeRulers(s,{mode:def.rulerMode??'historical',leaders:Object.fromEntries(def.factions.map(f=>[f.id||f.name,f.leaderId??null]))});return validateScenarioRoster(s,options);
  }
  function validateScenarioRoster(s,options={}){
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x),int=x=>Number.isSafeInteger(x)&&x>=1;
    if(!object(s)||s.kind!=='scenario-roster'||s.version!==1||typeof s.scenarioId!=='string'||!s.scenarioId||!int(s.startYear)||!int(s.startMonth)||s.startMonth>12||!Number.isFinite(s.time)||s.time<0||s.time>Number.MAX_SAFE_INTEGER||typeof s.ended!=='boolean')throw Error('登场存档格式无效');
    const map=ENGINE_MAP.get(options.mapId),ownMap=map.id!==ENGINE_MAP.defaultId,siteOf=c=>map.byId[c.id];
    if(!Array.isArray(s.factions)||!s.factions.length||s.factions.some(f=>typeof f!=='string'||!f)||new Set(s.factions).size!==s.factions.length||!Array.isArray(s.cities)||!s.cities.length||new Set(s.cities.map(c=>c?.id)).size!==s.cities.length||!Array.isArray(s.heroes)||!s.heroes.length||new Set(s.heroes.map(h=>h?.id)).size!==s.heroes.length)throw Error('登场名册或城市重复/缺失');
    for(const c of s.cities)if(!object(c)||!siteOf(c)||(!ownMap&&siteOf(c).kind==='pass')||c.name!==siteOf(c).name||(c.owner!==null&&!s.factions.includes(c.owner)))throw Error('登场城市归属无效');
    validateDiplomacy(s);validateRulers(s);
    if(s.alliances!==undefined||s.allianceExpiresAt!==undefined){
      if(!Array.isArray(s.alliances)||!object(s.allianceExpiresAt))throw Error('剧本盟约无效');
      const keys=[];
      for(const pair of s.alliances){
        if(!Array.isArray(pair)||pair.length!==2||pair[0]===pair[1]||pair.some(f=>!s.factions.includes(f)))throw Error('剧本盟约势力无效');
        keys.push(allianceKey(...pair));
      }
      if(new Set(keys).size!==keys.length||Object.keys(s.allianceExpiresAt).length!==keys.length||keys.some(key=>!Object.hasOwn(s.allianceExpiresAt,key)||!Number.isFinite(s.allianceExpiresAt[key])||s.allianceExpiresAt[key]<=0||s.allianceExpiresAt[key]>Number.MAX_SAFE_INTEGER))throw Error('剧本盟约到期时间无效');
    }
    for(const h of s.heroes){
      const a=h?.arrival;
      if(!object(h)||!CATALOGUE.byId[h.id]||h.name!==CATALOGUE.byId[h.id].name||!object(a)||!['affiliated','pending','available','recruited','dead','unconfigured'].includes(a.status)||(h.owner!==null&&!s.factions.includes(h.owner))||(h.city!==null&&!s.cities.some(c=>c.id===h.city)))throw Error('武将登场状态无效');
      if(!Array.isArray(a.additionalRecruiters)||new Set(a.additionalRecruiters).size!==a.additionalRecruiters.length||a.additionalRecruiters.some(f=>!s.factions.includes(f)))throw Error('特殊招募势力无效');
      const timed=['pending','available','recruited'].includes(a.status);
      if(timed){
        if(!int(a.year)||!int(a.month)||a.month>12||!s.cities.some(c=>c.id===a.city)||!Number.isSafeInteger(a.availableAt)||a.availableAt<0||a.availableAt!==rosterDue(s,a.year,a.month))throw Error('登场时间或地点无效');
        if(a.status==='pending'&&(a.availableAt<=s.time||h.owner!==null||h.city!==null))throw Error('待登场武将状态无效');
        if(a.status!=='pending'&&(a.availableAt>s.time||h.city!==a.city))throw Error('登场武将位置或时间无效');
        if((a.status==='available'&&h.owner!==null)||(a.status==='recruited'&&h.owner===null))throw Error('招募状态无效');
      }else{
        if(a.year!==null||a.month!==null||a.city!==null||a.availableAt!==null||a.additionalRecruiters.length||(a.status==='affiliated'?(h.owner===null||(h.city!==null&&!s.cities.some(c=>c.id===h.city&&c.owner===h.owner))):(h.owner!==null||h.city!==null)))throw Error('初始归属或未配置状态无效');
      }
    }
    return s;
  }
  function tickScenarioRoster(s,dt){
    if(s?.kind!=='scenario-roster')throw Error('仅支持独立剧本登场状态');
    if(!Number.isFinite(dt)||dt<0||s.time+dt>Number.MAX_SAFE_INTEGER)throw Error('登场推进时间无效');
    if(s.ended||dt===0)return [];
    s.time+=dt;const appeared=[];
    if(s.alliances)s.alliances=s.alliances.filter(pair=>{
      const key=allianceKey(...pair);
      if(s.allianceExpiresAt[key]>s.time)return true;
      delete s.allianceExpiresAt[key];return false;
    });
    for(const h of s.heroes)if(h.arrival.status==='pending'&&h.arrival.availableAt<=s.time){h.arrival.status='available';h.city=h.arrival.city;appeared.push(h.id);}
    return appeared;
  }
  function scenarioRecruitQuote(s,owner,heroId){
    if(s?.kind!=='scenario-roster')return {ok:false,reason:'mode',city:null};
    const h=s.heroes.find(h=>h.id===heroId),c=h&&s.cities.find(c=>c.id===h.city);
    if(s.ended)return {ok:false,reason:'ended',city:null};
    if(!s.factions.includes(owner))return {ok:false,reason:'faction',city:null};
    if(!h||h.arrival.status!=='available'||h.owner!==null||!c||h.arrival.availableAt>s.time)return {ok:false,reason:'unavailable',city:null};
    if(c.owner!==owner&&!h.arrival.additionalRecruiters.includes(owner))return {ok:false,reason:'city-owner',city:c.id};
    return {ok:true,reason:null,city:c.id};
  }
  function scenarioRecruitableHeroes(s,owner,cityId){return s?.kind==='scenario-roster'?s.heroes.filter(h=>(cityId===undefined||h.city===cityId)&&scenarioRecruitQuote(s,owner,h.id).ok):[];}
  function recruitScenarioHero(s,owner,heroId){
    const quote=scenarioRecruitQuote(s,owner,heroId);if(!quote.ok)return quote;
    const h=s.heroes.find(h=>h.id===heroId);h.owner=owner;h.city=quote.city;h.arrival.status='recruited';return quote;
  }
    // 登场时钟常量也只有一份：引擎的战局流放现身（advanceExiles）继续按同名绑定复用。
    return {ROSTER_MONTH_SECONDS, rosterDate, rosterDue, createScenarioRoster, validateScenarioRoster, tickScenarioRoster, scenarioRecruitQuote, scenarioRecruitableHeroes, recruitScenarioHero};
  }
  if (typeof module !== 'undefined') module.exports = createEngineRoster;
  root.EngineRoster = createEngineRoster;
})(typeof globalThis !== 'undefined' ? globalThis : this);
