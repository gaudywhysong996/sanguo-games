// AI 目标估值与城市权重（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 ai-officers 解构之后、faction-events 注入之前装配
// createEngineAiTargeting(deps)，本模块不复制任何数值、权重或第二套常量；
// 返回的名字就是引擎重新绑定的同名绑定。
(function (root) {
  'use strict';
  function createEngineAiTargeting(deps) {
    const {CONFIG, EMPTY_NEIGHBORS, allied, armyDestination, canDispatchTo, city, cityCapacity, cityMaxDurability, exactKeys, factionPolicy, factionRuler, factionsFor, isPass, linked, roadDistance, roadIndex, roadsFor, siegeWear, stationDefenseValue, supplyIncomingCargo} = deps;
  // With a crushing advantage the public-support floor is irrelevant: walls and grain still gate.
  function rulerAllowsOffense(s,c,ignoreSupport=false){const p=factionPolicy(s,c.owner);return (ignoreSupport||c.publicSupport>=p.supportFloor)&&c.durability>=cityMaxDurability(c,s)*p.wallFloor&&c.grain>=p.grainReserve;}
  function aiTroopRequirement(s,owner,troops){return troops*.8*factionPolicy(s,owner).attackThreshold/(.72/.7);}
  // A full, unskilled, untrained wall is the baseline. Damaged walls lower the
  // requirement; resident defensive skills, defensive technology and high-politics
  // defenders raise it. The factor is capped so one modifier cannot explode a plan.
  function aiTargetDefenseFactor(s,target,context=null){
    if(!target?.id||!Number.isFinite(target.troops))return 1;
    const cache=context?.factors;
    if(cache?.has(target.id))return cache.get(target.id);
    const max=cityMaxDurability(target,s),ratio=max>0?Math.max(0,Math.min(1,(target.durability??max)/max)):1;
    const station=stationDefenseValue(s,target,context?.stations??null);
    const wear=Math.max(.4,siegeWear(s,target,1,0,CONFIG.siegeWearPerRound));
    const wearReduction=Math.max(0,1-wear/CONFIG.siegeWearPerRound);
    const factor=Math.max(.7,Math.min(1.45,(.8+.2*ratio)*(1+Math.min(.15,station*.003))*(1+Math.min(.2,wearReduction*.5))));
    cache?.set(target.id,factor);return factor;
  }
  function aiAttackRequirement(s,owner,target,context=null){return aiTroopRequirement(s,owner,(target.troops??0)*aiTargetDefenseFactor(s,target,context));}
  // Friendly columns already marching to a city will join its garrison, so they count as defenders.
  // 在途运输队运的兵力同样是这批守军的一部分：目标估值与出兵需求必须按到货后的城防算。
  function aiTargetReinforcements(s,target){
    let inbound=supplyIncomingCargo(s,target).troops;
    for(const a of s.armies)if(a.troops>0&&a.owner===target.owner&&!a.fighting&&!a.camped&&!a.withdrawal&&!a.overflowReturn&&armyDestination(a)===target.id)inbound+=a.troops;
    return Math.min(inbound,Math.max(0,cityCapacity(target,s)-target.troops));
  }
  function aiProjectedAttackRequirement(s,owner,target,context=null){return aiTroopRequirement(s,owner,(target.troops+aiTargetReinforcements(s,target))*aiTargetDefenseFactor(s,target,context));}
  function aiTargetValue(s,owner,c){
    const economy=(c.rate??0)*.05+(c.grainRate??0)*.03;
    const stores=Math.min(.08,(c.grain??0)/15000);
    // Tax potential matters for future research and troop expenses; cap its
    // contribution separately so productive cities do not already saturate it.
    const tax=Math.min(.03,Math.max(0,c.moneyRate??0)*.015);
    let value=1+Math.min(.22,economy+stores+(isPass(c)?.05:0))+tax;
    const ruler=factionRuler(s,c.owner);
    if(ruler?.city===c.id)value+=.15;
    if(c.owner&&!allied(s,owner,c.owner)){
      const holdings=s.cities.filter(x=>x.owner===c.owner);
      if(holdings.length===1)value+=.3;
      else if(!isPass(c)&&holdings.length===2&&holdings.some(isPass))value+=.12;
      if(s.armies.some(a=>a.troops>0&&a.owner&&a.owner!==owner&&allied(s,owner,a.owner)&&!allied(s,a.owner,c.owner)&&!a.withdrawal&&!a.overflowReturn&&!a.march?.returning&&!a.support?.returning&&(a.operation?.target===c.id||armyDestination(a)===c.id)))value-=.25;
    }
    return Math.max(.5,value);
  }
  // Optional per-faction city desire, persisted as {faction:{cityId:{weight,until?}}}.
  // A missing or expired entry is neutral; the score sites multiply this in so the
  // bias steers both the shortlist and the weighted draw with one concept.
  const TARGET_BIAS_MIN=.1,TARGET_BIAS_MAX=4;
  // Bias containers must be plain Object.prototype records; relationObject would
  // also admit Date/Map/Set, which expose no own keys and so pass as empty.
  const biasRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
  function aiCityTargetBias(s,owner,cityOrId){
    const row=s.targetBias?.[owner];
    if(!row)return 1;
    const entry=row[typeof cityOrId==='string'?cityOrId:cityOrId?.id];
    if(!entry||entry.until!==undefined&&entry.until<=s.time)return 1;
    return entry.weight;
  }
  function targetBiasEntry(weight,until){
    if(!Number.isFinite(weight)||weight<TARGET_BIAS_MIN||weight>TARGET_BIAS_MAX)throw Error('城市权重系数无效');
    if(until!==undefined&&(!Number.isFinite(until)||until<0))throw Error('城市权重期限无效');
    return until===undefined?{weight}:{weight,until};
  }
  function setCityTargetBias(s,owner,cities,weight,until){
    if(!Object.hasOwn(factionsFor(s),owner))throw Error('城市权重势力无效');
    if(!Array.isArray(cities)||!cities.length||cities.some(id=>!city(s,id)))throw Error('城市权重目标无效');
    const entry=targetBiasEntry(weight,until);
    s.targetBias??={};
    const row=s.targetBias[owner]??(s.targetBias[owner]={});
    for(const id of cities)row[id]={...entry};
  }
  function clearCityTargetBias(s,owner,cities){
    const row=s.targetBias?.[owner];
    if(!row)return;
    if(cities!==undefined)for(const id of cities)delete row[id];
    if(cities===undefined||!Object.keys(row).length)delete s.targetBias[owner];
    if(!Object.keys(s.targetBias).length)delete s.targetBias;
  }
  // A desire for a city the faction cannot reach in one march is forwarded to the
  // first hostile city on the cheapest own-city corridor towards it. Hostile cities
  // add their defensive difficulty to the corridor cost, so a nearer and softer
  // gateway is preferred. Only that first hostile city receives the forwarded pull;
  // no remote order is ever created and no army path may skip an unoccupied city.
  // The pull stays continuous in the weight: 1 is exactly neutral (like an expired
  // entry), below 1 suppresses the gateway, and a larger weight always pulls more.
  const AI_ROUTE_BIAS_SCALE=600,AI_ROUTE_DEFENSE_COST=150,AI_ROUTE_GARRISON_COST=.3;
  function aiDistantTargetRoute(s,owner,goal,factors=new Map()){
    const index=roadIndex(roadsFor(s)),distance=new Map(),previous=new Map(),pending=new Set(s.cities.map(c=>c.id));
    const context={factors};
    for(const c of s.cities)if(c.owner===owner)distance.set(c.id,0);
    while(pending.size){
      let current=null;
      for(const id of pending)if(distance.has(id)&&(current===null||distance.get(id)<distance.get(current)))current=id;
      if(current===null)break;
      pending.delete(current);
      if(current===goal.id)break;
      // Allied cities are passable in the field, but an attack must launch from an
      // own city: keep the corridor before the gateway strictly own-held so the
      // gateway found here is always legally attackable.
      const here=city(s,current);
      if(here&&here.owner!==owner&&allied(s,owner,here.owner))continue;
      for(const next of index.get(current)??EMPTY_NEIGHBORS){
        if(!pending.has(next))continue;
        const node=city(s,next);
        if(!node)continue;
        // The first hostile gateway must be legally attackable; later hostile
        // cities are only part of the long-term corridor estimate.
        if(here?.owner===owner&&node.owner!==owner&&!allied(s,owner,node.owner)&&!canDispatchTo(s,owner,node.owner))continue;
        let step=roadDistance(current,next,s);
        if(node.owner!==owner&&!allied(s,owner,node.owner))step+=AI_ROUTE_DEFENSE_COST*aiTargetDefenseFactor(s,node,context)+AI_ROUTE_GARRISON_COST*Math.max(0,node.troops??0);
        const through=distance.get(current)+step;
        if(through<(distance.get(next)??Infinity)){distance.set(next,through);previous.set(next,current);}
      }
    }
    if(!distance.has(goal.id))return null;
    const path=[goal.id];
    while(previous.has(path[0]))path.unshift(previous.get(path[0]));
    for(let i=1;i<path.length;i++){
      const c=city(s,path[i]);
      if(!c||c.owner===owner||allied(s,owner,c.owner))continue;
      return {gateway:c,cost:distance.get(goal.id)};
    }
    return null;
  }
  // Only distant hostile desires contribute: an already adjacent city keeps the
  // existing direct multiplication untouched. Weight 1 and expired entries were
  // already folded to the neutral 1 by aiCityTargetBias and add nothing here.
  function aiForwardedTargetBias(s,owner){
    const row=s.targetBias?.[owner];
    if(!row)return null;
    let table=null,factors=null;
    for(const id of Object.keys(row)){
      const goal=city(s,id);
      if(!goal||goal.owner===owner||allied(s,owner,goal.owner)||!canDispatchTo(s,owner,goal.owner))continue;
      const weight=aiCityTargetBias(s,owner,goal);
      if(weight===1)continue;
      if(s.cities.some(c=>c.owner===owner&&linked(c.id,goal.id,s)))continue;
      const approach=aiDistantTargetRoute(s,owner,goal,factors??(factors=new Map()));
      if(!approach)continue;
      const gateway=approach.gateway;
      if(!canDispatchTo(s,owner,gateway.owner))continue;
      if(!s.cities.some(c=>c.owner===owner&&linked(c.id,gateway.id,s)))continue;
      const pull=1/(1+approach.cost/AI_ROUTE_BIAS_SCALE);
      table??=new Map();
      table.set(gateway.id,(table.get(gateway.id)??0)+(weight-1)*pull);
    }
    return table;
  }
  function aiEffectiveTargetBias(s,owner,cityOrId,forwarded){
    const direct=aiCityTargetBias(s,owner,cityOrId);
    if(direct!==1)return direct;
    if(forwarded===undefined)forwarded=aiForwardedTargetBias(s,owner);
    if(!forwarded)return 1;
    const id=typeof cityOrId==='string'?cityOrId:cityOrId?.id,pull=forwarded.get(id);
    if(!pull)return 1;
    return Math.max(TARGET_BIAS_MIN,Math.min(TARGET_BIAS_MAX,1+pull));
  }
  // Factory guard for the optional bias: only undefined or a plain record with no
  // own keys at all is “not configured” (Reflect.ownKeys, so a table holding only
  // hidden or symbol members is configured content, not empty); every other value
  // must be a plain Object.prototype record,
  // so Dates, Maps, Sets, prototype-less records and class instances are rejected
  // rather than silently dropped. The raw tree is validated key by key before any
  // copying happens, then rebuilt through targetBiasEntry, so nothing JSON or
  // structuredClone could quietly drop (function values, symbol or non-enumerable
  // keys, getters returning bad types) survives into the save. Faction and city
  // ids still need state, so validate runs its own pass over the rebuilt record.
  function initialTargetBias(value){
    if(targetBiasUnset(value))return undefined;
    if(!biasRecord(value)||!ownPlainKeys(value)||!Object.keys(value).length)throw Error('城市权重表无效');
    const bias={};
    for(const [owner,row] of Object.entries(value)){
      if(!biasRecord(row)||!ownPlainKeys(row)||!Object.keys(row).length)throw Error('城市权重势力条目无效');
      const cities={};
      for(const [id,entry] of Object.entries(row)){
        if(!biasRecord(entry)||!ownPlainKeys(entry)||!exactKeys(entry,['weight'])&&!exactKeys(entry,['weight','until']))throw Error('城市权重记录无效');
        cities[id]=targetBiasEntry(entry.weight,entry.until);
      }
      bias[owner]=cities;
    }
    return bias;
  }
  // Records with hidden members are rejected instead of copied: JSON and
  // structuredClone both drop them, which would let a caller pass a field the
  // engine never stores and never hears about it.
  const ownPlainKeys=x=>Reflect.ownKeys(x).length===Object.keys(x).length;
  function validateTargetBias(s){
    const bias=s.targetBias;
    if(bias===undefined||biasRecord(bias)&&Reflect.ownKeys(bias).length===0)return;
    if(!biasRecord(bias)||!ownPlainKeys(bias))throw Error('城市权重表无效');
    const factions=factionsFor(s);
    for(const [owner,row] of Object.entries(s.targetBias)){
      if(!Object.hasOwn(factions,owner))throw Error('城市权重势力无效');
      if(!biasRecord(row)||!ownPlainKeys(row)||!Object.keys(row).length)throw Error('城市权重势力条目无效');
      for(const [id,entry] of Object.entries(row)){
        if(!city(s,id))throw Error('城市权重目标无效');
        if(!biasRecord(entry)||!ownPlainKeys(entry)||!exactKeys(entry,['weight'])&&!exactKeys(entry,['weight','until']))throw Error('城市权重记录无效');
        targetBiasEntry(entry.weight,entry.until);
      }
    }
  }
  const targetBiasUnset=x=>x===undefined||biasRecord(x)&&Reflect.ownKeys(x).length===0;
    return {rulerAllowsOffense, aiTroopRequirement, aiTargetDefenseFactor, aiAttackRequirement, aiTargetReinforcements, aiProjectedAttackRequirement, aiTargetValue, aiCityTargetBias, setCityTargetBias, clearCityTargetBias, aiDistantTargetRoute, aiForwardedTargetBias, aiEffectiveTargetBias, initialTargetBias, validateTargetBias};
  }
  if (typeof module !== 'undefined') module.exports = createEngineAiTargeting;
  root.EngineAiTargeting = createEngineAiTargeting;
})(typeof globalThis !== 'undefined' ? globalThis : this);
