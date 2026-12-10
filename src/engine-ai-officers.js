// AI 驻城价值与武将调遣（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 createEngineAiOfficers(deps) 里注入共享辅助函数，本模块不复制任何
// 数值、权重或第二套常量；返回的名字就是引擎重新绑定的同名绑定。
(function (root) {
  'use strict';
  function createEngineAiOfficers(deps) {
    const {CONFIG, EFFECTS, SKILLS, WORLD, ENGINE_MAP, EMPTY_NEIGHBORS, aiAppointGovernors, aiArrivalTime, aiDefensePlan, aiFactions, allied, besiegers, calendarDate, canAppointGovernor, canGovern, canStartTransfer, city, cityGovernor, collectConditionFields, factionRuler, factionsFor, friendlyRoute, heroEffectiveStats, heroTransferSpeed, isMountain, isPass, isRear, linked, localHeroes, log, roadIndex, roadsFor, routeDistance, skillAvailability, startHeroTransfer, transferRemaining, unitHostile} = deps;
  // Stationing value is derived from each skill rule's own scope, conditions and
  // effect semantics. No hero is named here: a new city skill is picked up when
  // the registry is rebuilt.
  const STATION_SCOPES=new Set(['resident','governor','officer']);
  const STATION_LATENT_WHEN=new Set(['statusType','unitType']);
  const STATION_STRESS_FIELDS=new Set(['besieged','fighting','siegeTroopGap','besiegingTroops','durabilityRatio','battle']);
  const AI_CITY_CAST_HANDLERS=new Set(['castBattleDisruption','dispatchBan','grantCityResources','armyOrder','assignGovernance','forceReturn','castChoice','castPacket','castOfficerStatus','castStrike','dismissOfficer']);
  // 随军白名单沿用驻城白名单里同一批handler：目标合法性完全由选择器（roadEnemy／
  // nearbyEnemyOfficer）与效果自带的要求决定，不需要为野战另立第二套判断。
  const AI_FIELD_CAST_HANDLERS=new Set(['castBattleDisruption','castPacket','castStrike','castMarkedStrike','castProtectAlly','castWeiwustrike','castDuijiu','castYuanMode','castYuanHeal','castFeiCover','castFeiHeal','castLumengStrike','forceReturn','castChoice','castOfficerStatus']);
  const STATION_ZERO=Object.freeze({defense:0,economy:0,support:0}),STATION_ZERO_PROFILE=Object.freeze({defense:0,economy:0,support:0,active:0,council:0,fit:0});
  const stationRuleIndexes=new WeakMap();
  function stationDefenseRelevant(effect){
    if(effect.kind==='modifier')return ['damageTaken','damageDealt','siegeWear','moraleLoss','maxDurability','wallRepair','statusDurationFactor','moraleFloor','negativeImmunity'].includes(effect.stat);
    return ['grantStatus','grantModifiers','changeMorale','battleReduction','combatModifiers','battlePackage','grantUnitEndStatus','sustainStatus','entryImpact'].includes(effect.handler);
  }
  function stationRules(heroId){
    let index=stationRuleIndexes.get(SKILLS.registry);
    if(!index){index=new Map();stationRuleIndexes.set(SKILLS.registry,index);}
    if(index.has(heroId))return index.get(heroId);
    const passive=[],cast=[],council=[];
    for(const id of SKILLS.registry.bindings[heroId]||[]){
      const def=SKILLS.registry.byId[id];
      for(const rule of def.rules){
        if(!STATION_SCOPES.has(rule.scope))continue;
        if(rule.when?.unitKind&&!rule.when.unitKind.includes('city'))continue;
        if(rule.hook==='cast')cast.push({skillId:id,rule});
        else if(rule.hook==='councilDeparture')council.push({skillId:id,rule});
        else if(rule.hook!=='eligibility'&&rule.hook!=='castResponse')passive.push({skillId:id,rule});
      }
    }
    const entry={passive,cast,council,defensive:passive.some(({rule})=>rule.effects.some(stationDefenseRelevant)),any:!!(passive.length||cast.length||council.length)};
    index.set(heroId,entry);return entry;
  }
  function stationSourceFacts(s,c,h,role){
    return {sourceRuler:Number(factionRuler(s,h.owner)?.id===h.id),sourceResident:1,sourceGovernor:Number(role==='governor'&&!isPass(c)),sourceCityDistance:0,sourceIsInjured:Number((h.injuryRemaining??0)>0),careerStacks:Object.values(h.skillCareer??{}).reduce((n,sites)=>n+sites.length,0),sourceCommandGap:0,sourceIntelligenceGap:0,friendlyDestination:1};
  }
  function stationContext(s,c,stress,cache){
    const key=c.id+(stress?':s':':n');
    if(cache?.contexts?.has(key))return cache.contexts.get(key);
    const maxDurability=Math.max(1,c.maxDurability??1),ratio=Math.max(0,Math.min(1,(c.durability??maxDurability)/maxDurability));
    const enemies=besiegers(s,c),besieging=enemies.reduce((n,a)=>n+a.troops,0),governor=cityGovernor(s,c),site=ENGINE_MAP.siteOf(c);
    const limit=site?.rules?.autoRecruitLimit??(isPass(c)?CONFIG.passCapacity:CONFIG.cityRecruitLimits[site?.size]??0);
    const grainCapacity=site?.rules?.granaryCapacity??(isPass(c)?CONFIG.passGrainCapacity:Math.max(1,limit)*CONFIG.grainCapacityPerRecruit);
    const context={hook:'production',owner:c.owner,unitKind:'city',siteKind:isPass(c)?'pass':'city',region:site?.region,mountainCity:Number(!!site?.terrainTags?.includes('mountain')),publicSupport:c.publicSupport,troops:c.troops,morale:c.morale,hasGovernor:Number(!!governor),governorId:governor?.id??null,residentCount:localHeroes(s,c).length,commanderIsRuler:0,command:0,might:0,intelligence:0,politics:0,damageKind:'normal',targetKind:'army',gameYear:calendarDate(s.time,s.startYear,s.startMonth).year,recoveryRemaining:Math.max(0,(c.recoveryUntil??0)-s.time)};
    if(c.troops>0)Object.assign(context,{cavalryRatio:(c.cavalry??0)/c.troops,archerRatio:(c.archers??0)/c.troops,shieldRatio:(c.shields??0)/c.troops,yellowFollowersRatio:(c.yellowFollowers??0)/c.troops});
    if(stress)Object.assign(context,{besieged:1,fighting:1,besiegingTroops:Math.max(1,Math.ceil(besieging||c.troops*.6)),siegeTroopGap:Math.max(1,Math.ceil((besieging||c.troops*.6)-c.troops)),durabilityRatio:Math.min(.35,ratio),battle:'siege'});
    else Object.assign(context,{besieged:Number(enemies.length>0),fighting:Number(enemies.length>0),besiegingTroops:besieging,siegeTroopGap:besieging-c.troops,durabilityRatio:ratio,battle:enemies.length?'siege':undefined});
    context.grainFull=Number(c.grain>=grainCapacity);context.recruitmentLimitRatio=limit>0?c.troops/limit:0;
    const adjacent=roadIndex(roadsFor(s)).get(c.id)??EMPTY_NEIGHBORS;
    context.adjacentMountain=Number([...adjacent].some(id=>isMountain(ENGINE_MAP.travelFor(s,c.id,id)?.terrainId)));
    context.adjacentOwnCityCount=s.cities.filter(x=>adjacent.has(x.id)&&x.owner===c.owner&&!isPass(x)).length;
    cache?.contexts?.set(key,context);return context;
  }
  function stationModifierScore(stat,operation,value){
    const out={defense:0,economy:0,support:0},scale=operation==='percent'?100:1,add=(bucket,n)=>{out[bucket]+=n;};
    if(operation==='cap'||operation==='floor'){
      if(['recruitmentLimit','recruitmentBase','councilCapacity'].includes(stat))add('support',6);
      else if(stat==='besiegedProductionFloor')add('economy',4);
      else if(['publicSupportFloor','moraleFloor'].includes(stat))add('support',4);
      else add('defense',5);
      return out;
    }
    switch(stat){
      case 'damageTaken':add('defense',-value*scale);break;
      case 'damageDealt':add('defense',value*scale*.8);break;
      case 'siegeWear':add('defense',-value*scale);break;
      case 'moraleLoss':add('defense',-value*scale*.8);break;
      case 'maxDurability':add('defense',value*scale*.5);break;
      case 'wallRepair':add('defense',value*scale*.5);break;
      case 'negativeImmunity':add('defense',value*8);break;
      case 'recruitment':case 'grainProduction':case 'moneyProduction':add('economy',value*scale);break;
      case 'publicSupportRecovery':add('economy',value*scale*.6);break;
      case 'publicSupportDecline':add('economy',-value*scale*.5);break;
      case 'siegeSupportDecline':add('economy',-value*scale*.5);break;
      case 'researchMoneyCost':case 'researchGrainCost':case 'researchDuration':add('economy',-value*scale*.5);break;
      case 'grainCapacity':case 'moneyCapacity':add('economy',value*scale*.4);break;
      case 'trainingMoneyCost':case 'dispatchGrainCost':case 'campGrainCost':add('support',-value*scale*.5);break;
      case 'arrivalGrain':add('support',value*2);break;
      case 'preventOfficerDeparture':add('support',value*8);break;
      case 'councilCapacity':add('support',value*6);break;
      case 'statusDurationFactor':add('defense',-value*scale);break;
      case 'passTraversal':case 'mountainPenaltyImmunity':add('support',3);break;
      case 'terrainSlowReduction':case 'riverSlowReduction':add('support',2);break;
      case 'moraleFloor':add('defense',4);break;
      case 'battleWoundedRecovery':case 'woundedRecovery':case 'acceptDefeatedWounded':case 'campMoraleRecovery':add('support',4);break;
      case 'recruitTokenRate':add('economy',value*scale);break;
      default:break;
    }
    return out;
  }
  function stationStatusPoints(type,enemy){
    // Levy is not flagged negative but engine production treats it as a tax penalty.
    if(type==='levy')return enemy?4:-12;
    const def=EFFECTS.statusDefinition(type);
    if(!def)return 0;
    return def.negative?(enemy?5:-5):(enemy?-5:3);
  }
  function stationEffectScore(effect){
    const out={defense:0,economy:0,support:0};
    if(effect.kind==='modifier')return stationModifierScore(effect.stat,effect.operation,effect.value);
    const enemy=/target|besieg|enemy|opponent|attacker|allbesiegers/i.test(effect.target??''),flip=enemy?-1:1;
    switch(effect.handler){
      case 'grantStatus':case 'sustainStatus':case 'grantUnitEndStatus':{const points=stationStatusPoints(effect.status,enemy);out.defense+=points;break;}
      case 'grantModifiers':case 'combatModifiers':case 'battlePackage':{
        const factor=effect.duration?Math.min(1,effect.duration/20):1;
        for(const m of effect.modifiers??[]){const v=stationModifierScore(m.stat,m.operation,m.value);out.defense+=v.defense*factor*flip;out.economy+=v.economy*factor*flip;out.support+=v.support*factor*flip;}
        break;
      }
      case 'changeMorale':{const n=(effect.amount??0)*(enemy?-1:1)*.4;out.defense+=n;out.support+=n;break;}
      case 'healWounded':out.support+=5;break;
      case 'changePublicSupport':out.economy+=(effect.amount??0)*.5;break;
      case 'battleReduction':out.defense-=effect.value*100*.5;break;
      case 'peaceWindow':case 'reduceRecovery':out.support+=5;break;
      case 'departureBonus':out.support+=3;break;
      default:break;
    }
    return out;
  }
  function stationRuleScore(rule,source,context){
    const merged={...context,...source.facts};
    for(const key of STATION_LATENT_WHEN){const values=rule.when?.[key];if(values?.length)merged[key]=values[0];}
    if(!EFFECTS.eligibleRule(rule,source,merged))return STATION_ZERO;
    let defense=0,economy=0,support=0;
    for(const effect of rule.effects){const value=stationEffectScore(effect);defense+=value.defense;economy+=value.economy;support+=value.support;}
    return {defense,economy,support};
  }
  function stationNeedsStress(rule){
    if(rule.when?.battle?.includes('siege'))return true;
    const fields=new Set();collectConditionFields(rule.condition,fields);
    return [...fields].some(field=>STATION_STRESS_FIELDS.has(field));
  }
  function stationActiveValue(s,h,source,context,rules){
    let value=0;const seen=new Set();
    for(const {skillId,rule} of rules){
      if(seen.has(skillId)||!skillAvailability(s,h.id,skillId).ok)continue;
      if(!rule.effects.length||rule.effects.some(effect=>effect.kind==='modifier'||!AI_CITY_CAST_HANDLERS.has(effect.handler)))continue;
      if(!EFFECTS.eligibleRule(rule,source,{...context,...source.facts}))continue;
      seen.add(skillId);value+=2;
    }
    return Math.min(8,value);
  }
  function stationCouncilValue(s,h,source,context,rules){
    let value=0;const seen=new Set();
    for(const {skillId,rule} of rules){
      if(seen.has(skillId))continue;
      const def=SKILLS.registry.byId[skillId];
      if(!def||!rule.effects.length||rule.effects.some(effect=>effect.handler!=='councilStatuses'))continue;
      if(!EFFECTS.eligibleRule(rule,source,{...context,...source.facts}))continue;
      if(!EFFECTS.availability(def,s.skillRuntime[h.id+':'+skillId],s.time).ok)continue;
      seen.add(skillId);value+=4;
    }
    return Math.min(12,value);
  }
  function stationedProfile(s,c,h,role='resident',cache=null){
    const key=c.id+':'+h.id+':'+role;
    if(cache?.profiles?.has(key))return cache.profiles.get(key);
    const rules=stationRules(h.id);
    if(!rules.any){cache?.profiles?.set(key,STATION_ZERO_PROFILE);return STATION_ZERO_PROFILE;}
    const source={id:h.id,owner:h.owner,roles:['resident',...(role==='governor'&&!isPass(c)?['governor']:[]),...(role==='commander'?['commander']:[])],facts:stationSourceFacts(s,c,h,role)};
    const current=stationContext(s,c,false,cache),stress=stationContext(s,c,true,cache);
    let defense=0,economy=0,support=0;
    for(const {rule} of rules.passive){
      const normal=stationRuleScore(rule,source,current);
      let score=normal;
      if(stationNeedsStress(rule)){
        const under=stationRuleScore(rule,source,stress);
        score=rule.when?.battle?.includes('siege')?under:{defense:Math.max(normal.defense,under.defense),economy:Math.max(normal.economy,under.economy),support:Math.max(normal.support,under.support)};
      }
      defense+=score.defense;economy+=score.economy;support+=score.support;
    }
    const active=stationActiveValue(s,h,source,current,rules.cast),council=stationCouncilValue(s,h,source,current,rules.council);
    const fit=economy+support*.5+defense*.25+active+council;
    const profile={defense,economy,support,active,council,fit};
    cache?.profiles?.set(key,profile);return profile;
  }
  function stationPressure(s,c){
    const incoming=s.armies.filter(a=>a.to===c.id&&a.progress<1&&a.troops>0&&unitHostile(s,a,c));
    return {besieged:besiegers(s,c).length>0,attack:incoming.reduce((n,a)=>n+a.troops,0)};
  }
  function stationDefenseValue(s,c,cache){
    let value=0;
    for(const h of localHeroes(s,c))if(stationRules(h.id).defensive)value+=Math.max(0,stationedProfile(s,c,h,'resident',cache).defense);
    return value;
  }
  // Officer roles are read dozens of times per planning pass and nothing mutates
  // mid-pass, so one lookup per hero per pass is enough.
  function aiRoleLookup(cache){
    if(cache?.roleLookup)return cache.roleLookup;
    const roles=new Map(),lookup=h=>{let role=roles.get(h.id);if(!role){role=aiOfficerRole(h);roles.set(h.id,role);}return role;};
    if(cache)cache.roleLookup=lookup;
    return lookup;
  }
  // Inbound enemy columns count as pressure: without this a city loses its last
  // commander simply because no siege has started yet. The deadline is the earliest
  // hostile arrival, so a rescue can be judged against the threat instead of
  // against "is anything coming", and a besieged post has already run out of time.
  function aiOfficerDeadlines(s,owner,cache){
    if(cache?.threatTimes)return cache.threatTimes;
    const times=new Map();
    for(const c of s.cities){
      if(c.owner!==owner)continue;
      if(besiegers(s,c).length){times.set(c.id,0);continue;}
      let best=null;
      for(const a of s.armies){
        if(!(a.troops>0&&unitHostile(s,a,c)))continue;
        const t=aiArrivalTime(s,a,c.id);
        if(t<=CONFIG.aiOfficerThreatWindow&&(best===null||t<best))best=t;
      }
      if(best!==null)times.set(c.id,best);
    }
    if(cache)cache.threatTimes=times;
    return times;
  }
  function aiOfficerThreats(s,owner,cache){
    if(cache?.threats)return cache.threats;
    const threats=new Set(aiOfficerDeadlines(s,owner,cache).keys());
    if(cache)cache.threats=threats;
    return threats;
  }
  // One shared officer query. `leadable` answers "could this person actually lead a
  // sortie out of this city right now" — the same rule the expedition planner uses, so
  // a city the governance planner counts as staffed is a city that can really march.
  // `commanders` is the staffed统兵官 headcount used by the stacking policies and is a
  // strict subset of `leadable`; stationing defence value is a separate measure and is
  // deliberately not derived from either.
  function aiCanLeadSortie(h,governor=null,roleOf=aiOfficerRole){
    const role=roleOf(h);
    if(role.kind==='civilian')return false;
    // A governor only joins a sortie when healthy and clearly worth the field.
    if(h!==governor)return true;
    return !(h.injuryRemaining>0)&&role.military>=CONFIG.aiGovernorSortieMilitary;
  }
  function aiOfficerFacts(s,c,cache=null,roleOf=null){
    const lookup=roleOf||aiRoleLookup(cache);
    if(cache?.officerFacts?.has(c.id))return cache.officerFacts.get(c.id);
    const governor=aiGovernor(s,c,cache);
    const leadable=localHeroes(s,c).filter(h=>!deps.jiufaCoupOfficerLocked(s,h)&&aiCanLeadSortie(h,governor,lookup));
    const row={governor,leadable,commanders:leadable.filter(h=>lookup(h).military>=CONFIG.aiCommanderMilitary)};
    row.leads=h=>!deps.jiufaCoupOfficerLocked(s,h)&&aiCanLeadSortie(h,governor,lookup);
    if(cache){const rows=cache.officerFacts||(cache.officerFacts=new Map());rows.set(c.id,row);}
    return row;
  }
  // Source safety is always the state after the officer leaves: a pass, frontier or
  // threatened post may not lose the last person who could really lead a sortie. An
  // officer who is not himself a leader (a pure administrator, a retained governor)
  // never trips this, so a leaderless post can still reorganise its staff.
  function aiSourceKeepsLeader(facts,hero,guarded){
    return !guarded||!facts.leads(hero)||facts.leadable.length>=2;
  }
  // Task categories. The planner compares categories before it compares any
  // benefit, so a distant skill placement can no longer outbid an urgent
  // commander gap by carrying a bigger raw score, and the old scores only ever
  // compete inside their own category.
  const AI_OFFICER_TIER={urgentLeader:1,pressedStation:2,quietLeader:3,vacancy:4,relay:5,station:6,release:7};
  // Transfers move at the tech-adjusted speed, so the travel cost an officer plan
  // charges must be the journey the officer actually makes.
  function transferEta(s,h,route){return routeDistance(s,route)/heroTransferSpeed(s,h);}
  // One dispatch per hero per cooldown keeps a spare officer from being shuffled
  // on every AI round. The clock starts when the journey ends, so a long march
  // does not consume the whole cooldown. It lives in memory like the dispatch
  // clock, so a loaded save starts with all cooldowns clear. Corrections stay
  // possible: the hero may go back to the city just left, once per cooldown.
  const aiOfficerCooldowns=new WeakMap();
  function aiOfficerCooldown(s){
    let rows=aiOfficerCooldowns.get(s);
    if(!rows){rows=new Map();aiOfficerCooldowns.set(s,rows);}
    return rows;
  }
  function aiSettleCooldowns(s){
    for(const [id,row] of aiOfficerCooldown(s))if(row.until===null){
      const h=s.heroes.find(x=>x.id===id);
      if(h&&!h.transfer&&h.city)row.until=s.time+CONFIG.aiOfficerCooldown;
    }
  }
  function aiDispatchAllowed(s,hero,to){
    if(!hero||deps.jiufaCoupOfficerLocked(s,hero))return false;
    const row=aiOfficerCooldown(s).get(hero.id);
    if(!row)return true;
    if(row.until===null)return false;
    return row.until<=s.time||(!row.returned&&to===row.from);
  }
  function markOfficerDispatch(s,heroId,to){
    const rows=aiOfficerCooldown(s),row=rows.get(heroId);
    if(row&&row.until>s.time&&!row.returned&&to===row.from){row.returned=true;return;}
    rows.set(heroId,{until:null,from:s.heroes.find(h=>h.id===heroId)?.transfer?.route?.[0]??null,returned:false});
  }
  function aiStationCandidates(s,owner,cache=null){
    if(!aiFactions(s).includes(owner)||s.ended)return [];
    aiSettleCooldowns(s);
    const cities=s.cities.filter(c=>c.owner===owner);
    if(cities.length<2)return [];
    const defense=new Map(aiDefensePlan(s,owner).map(d=>[d.c.id,d]));
    const incoming=c=>s.heroes.some(h=>h.owner===owner&&h.transfer?.destination===c.id);
    const frontline=c=>s.cities.some(t=>linked(c.id,t.id,s)&&!allied(s,owner,t.owner));
    const pressure=c=>{const d=defense.get(c.id);return !!(d&&d.attack>0)||besiegers(s,c).length>0;};
    const roleOf=aiRoleLookup(cache),facts=c=>aiOfficerFacts(s,c,cache,roleOf);
    const choices=[];
    for(const target of cities){
      if(isRear(target)||incoming(target))continue;
      const targetPressure=pressure(target),targetFront=frontline(target),targetCommanders=facts(target).commanders.length;
      for(const source of cities){
        if(source===target||pressure(source))continue;
        const sourceFront=frontline(source),route=friendlyRoute(s,source.id,target.id,owner);
        if(!route)continue;
        const residents=localHeroes(s,source),sourceFacts=facts(source);
        for(const h of residents){
          // Governors and remote-governance links belong to the governance planner.
          if(source.governor===h.id||h.skillGovernance)continue;
          if(!stationRules(h.id).any)continue;
          const others=residents.filter(x=>x!==h);
          // A pass or a frontier city never loses its last resident to a quiet rear post.
          if(!others.length&&(isPass(source)||sourceFront))continue;
          // Nor does a risky post give away the last officer who could lead its garrison.
          if(!aiSourceKeepsLeader(sourceFacts,h,isPass(source)||sourceFront||pressure(source)))continue;
          // Skill stations do not keep piling commanders onto an already stacked city.
          if(!targetPressure&&sourceFacts.commanders.includes(h)&&targetCommanders>=2)continue;
          if(!aiDispatchAllowed(s,h,target.id))continue;
          const from=stationedProfile(s,source,h,'resident',cache);
          const role=!target.governor||target.governor===h.id?'governor':'resident';
          const to=stationedProfile(s,target,h,role,cache);
          if(isPass(target)&&to.defense<8)continue;
          if(targetPressure&&to.defense<=0)continue;
          if(targetPressure&&to.defense<from.defense)continue;
          const gain=to.defense*(targetPressure?1.75:1)-from.defense
            +Math.max(0,to.economy-from.economy)*.5+Math.max(0,to.support-from.support)*.5
            +Math.max(0,to.council-from.council)*(targetFront&&!sourceFront?2:.5)
            +Math.max(0,to.active-from.active)*(targetPressure?.75:.3);
          if(gain<8)continue;
          const eta=transferEta(s,h,route);
          const score=gain-eta*.06;
          if(score<8)continue;
          choices.push({hero:h.id,from:source.id,to:target.id,eta:Math.ceil(eta),tier:targetPressure?AI_OFFICER_TIER.pressedStation:AI_OFFICER_TIER.station,reason:targetPressure?'增援承压据点，发挥驻城技能':'前置驻城技能',score});
        }
      }
    }
    return choices.sort((a,b)=>b.score-a.score||a.hero.localeCompare(b.hero)||a.to.localeCompare(b.to));
  }
  // Category first, benefit second, then a fixed tie-break so an identical
  // situation always plans the same move.
  function aiOfficerRanked(rows){
    return rows.sort((a,b)=>a.tier-b.tier||b.score-a.score||a.hero.localeCompare(b.hero)||a.to.localeCompare(b.to));
  }
  function aiStationPlan(s,owner,cache=null){return aiOfficerRanked(aiStationCandidates(s,owner,cache))[0]??null;}
  function aiOfficerRole(h,effective=heroEffectiveStats(h)){
    const military=Math.max(effective.command,effective.might*.9,effective.intelligence*.95);
    return {military,kind:effective.politics>=50?(military>=75?'versatile':'civilian'):'military',governance:Math.min(110,effective.politics)-military*.65};
  }
  // The appointment value of holding the office: administration plus the economy and
  // support the registry gives this officer while he governs here. One formula, so a
  // plan that wants an officer to take the office judges him exactly as aiGovernor does.
  function aiGovernorScore(s,c,h,cache=null,roleOf=null){
    const role=(roleOf||aiOfficerRole)(h);
    const profile=stationRules(h.id).any?stationedProfile(s,c,h,'governor',cache):STATION_ZERO_PROFILE;
    return role.governance+(profile.economy+profile.support)*.8;
  }
  function aiGovernor(s,c,cache=null){
    if(!canAppointGovernor(c))return null;
    let best=null,bestScore=-Infinity,bestPolitics=-Infinity;
    for(const h of localHeroes(s,c)){
      if(!canGovern(h))continue;
      const effective=heroEffectiveStats(h);
      if(effective.politics<=0)continue;
      // Governance skills count toward the appointment, but a decisive attribute
      // lead still wins instead of letting one production perk flip the office.
      const score=aiGovernorScore(s,c,h,cache);
      if(score>bestScore||score===bestScore&&(effective.politics>bestPolitics||effective.politics===bestPolitics&&h.id.localeCompare(best.id)<0)){
        best=h;bestScore=score;bestPolitics=effective.politics;
      }
    }
    return best;
  }
  function aiGovernanceCandidates(s,owner,cache=null){
    if(!aiFactions(s).includes(owner)||s.ended)return [];
    aiSettleCooldowns(s);
    const local=cache??{contexts:new Map(),profiles:new Map()};
    const cities=s.cities.filter(c=>c.owner===owner),incoming=c=>s.heroes.some(h=>h.owner===owner&&h.transfer?.destination===c.id);
    const frontline=c=>s.cities.some(t=>linked(c.id,t.id,s)&&!allied(s,owner,t.owner));
    const priority=c=>(isPass(c)?0:10+c.grainRate+c.rate*2);
    const roleOf=aiRoleLookup(local),threats=aiOfficerThreats(s,owner,local),threatTimes=aiOfficerDeadlines(s,owner,local),facts=c=>aiOfficerFacts(s,c,local,roleOf);
    const choices=[];
    // A frontier with nobody able to lead a sortie borrows a commander before
    // routine rear vacancies are filled. A threatened frontier may take the
    // rear's last administrator because losing the city costs more than a
    // temporary vacancy; a quiet frontier only takes a commander the rear can
    // spare, so it never empties a safe city's government.
    const leaders=c=>facts(c).leadable;
    // An officer on the road only covers the gap he is fit for, and only if he
    // gets there before the danger does. An inbound administrator never answers a
    // call for a commander; an inbound commander who cannot outrun the threat
    // leaves room for one closer rescue, but never two stacked on the same city.
    const inboundLeaders=c=>s.heroes.filter(h=>h.owner===owner&&h.transfer?.destination===c.id&&!deps.jiufaCoupOfficerLocked(s,h)&&aiCanLeadSortie(h,null,roleOf));
    const frontChoices=[];
    for(const target of cities){
      const targetThreat=threats.has(target.id);
      // A manned pass under threat needs a commander as urgently as a city.
      // Quiet or nearly empty passes keep the existing surplus-release policy.
      if(isPass(target)&&(!targetThreat||target.troops<100))continue;
      if(!targetThreat&&!frontline(target))continue;
      if(leaders(target).length)continue;
      const inbound=inboundLeaders(target);
      const deadline=targetThreat?threatTimes.get(target.id):Infinity;
      const inboundEta=inbound.map(h=>transferRemaining(s,h));
      if(inboundEta.some(t=>t<=deadline)||inbound.length>=2)continue;
      for(const source of cities){
        if(source===target||besiegers(s,source).length)continue;
        const guarded=isPass(source)||frontline(source)||threats.has(source.id);
        const sourceFacts=facts(source),residents=localHeroes(s,source),governor=sourceFacts.governor;
        for(const h of sourceFacts.leadable){
          if(h.skillGovernance)continue;
          const role=roleOf(h);
          if(role.military<CONFIG.aiCommanderMilitary)continue;
          // A guarded source only lends a commander while it keeps one of its own.
          if(!aiSourceKeepsLeader(sourceFacts,h,guarded))continue;
          if(governor?.id===h.id&&!targetThreat){
            if(!residents.some(x=>x!==h&&canGovern(x)&&heroEffectiveStats(x).politics>0))continue;
          }
          if(!aiDispatchAllowed(s,h,target.id))continue;
          const route=friendlyRoute(s,source.id,target.id,owner);if(!route)continue;
          const eta=transferEta(s,h,route);
          // Reinforcing a post that is already waiting on an officer only makes
          // sense when the new journey is the shorter one.
          if(inboundEta.length&&eta>=Math.min(...inboundEta))continue;
          const score=(targetThreat?1050:700)+priority(target)*5+role.military*.5-eta*.1;
          frontChoices.push({hero:h.id,from:source.id,to:target.id,eta:Math.ceil(eta),tier:targetThreat?AI_OFFICER_TIER.urgentLeader:AI_OFFICER_TIER.quietLeader,reason:targetThreat?'紧急补将：前线无可用主将':'调往缺将或前线城',score});
        }
      }
    }
    // A real commander gap ends the governance pass: the lower categories cannot
    // outbid it, so nothing below is generated.
    if(frontChoices.length)return aiOfficerRanked(frontChoices);
    // A pressured ordinary city may also trade its administrator for a rear officer
    // whose governorship measurably hardens the defence. The benefit is the same
    // governor-scope registry profile the appointment scores, so an officer who cannot
    // win the office here is worth nothing and the administration given up is charged
    // back against it. Only a besieged post or one with a hostile column inbound ever
    // reaches this category; a quiet city keeps the administrator it already has.
    for(const target of cities){
      if(isPass(target)||incoming(target)||!threats.has(target.id))continue;
      const incumbent=facts(target).governor;
      if(!incumbent)continue;
      const incumbentRole=roleOf(incumbent),incumbentProfile=stationedProfile(s,target,incumbent,'governor',local);
      const incumbentScore=aiGovernorScore(s,target,incumbent,local,roleOf);
      // Whoever else could run the post decides whether the specialist takes the
      // office once the incumbent steps back to the rear.
      const rivalScore=Math.max(-Infinity,...localHeroes(s,target)
        .filter(h=>h!==incumbent&&canGovern(h)&&heroEffectiveStats(h).politics>0)
        .map(h=>aiGovernorScore(s,target,h,local,roleOf)));
      for(const source of cities){
        // A post that is itself besieged or threatened keeps its own people.
        if(source===target||threats.has(source.id))continue;
        const route=friendlyRoute(s,source.id,target.id,owner);if(!route)continue;
        const sourceFacts=facts(source),residents=localHeroes(s,source),guarded=isPass(source)||frontline(source);
        for(const h of residents){
          if(h===incumbent||h.skillGovernance||!canGovern(h)||heroEffectiveStats(h).politics<=0)continue;
          const defenseGain=stationedProfile(s,target,h,'governor',local).defense-incumbentProfile.defense;
          if(defenseGain<=0)continue;
          let swap=null;
          const officeScore=aiGovernorScore(s,target,h,local,roleOf);
          if(officeScore<=incumbentScore){
            if(officeScore<=rivalScore)continue;
            const back=friendlyRoute(s,target.id,source.id,owner);
            if(!back||!canStartTransfer(s,incumbent.id,source.id)||!aiDispatchAllowed(s,incumbent,source.id))continue;
            swap={hero:incumbent.id,from:target.id,to:source.id,eta:Math.ceil(transferEta(s,incumbent,back))};
          }
          const successors=residents.filter(x=>x!==h&&canGovern(x)&&heroEffectiveStats(x).politics>0);
          // The rear post he leaves must still be run by somebody who can govern.
          if(h===sourceFacts.governor&&!successors.length)continue;
          if(!aiSourceKeepsLeader(sourceFacts,h,guarded))continue;
          if(!aiDispatchAllowed(s,h,target.id))continue;
          const role=roleOf(h);
          const homeLoss=h===sourceFacts.governor
            ?Math.max(0,role.governance-Math.max(0,...successors.map(x=>roleOf(x).governance),swap?incumbentRole.governance:-Infinity))
            :0;
          // Same pressure weighting, dispatch gate and travel charge the pressed
          // station reinforcement uses, so the two defence moves stay comparable.
          const gain=defenseGain*1.75-Math.max(0,incumbentRole.governance-role.governance)-homeLoss;
          if(gain<8)continue;
          const eta=transferEta(s,h,route);
          const score=gain-eta*.06;
          if(score<8)continue;
          choices.push({hero:h.id,from:source.id,to:target.id,eta:Math.ceil(eta),tier:AI_OFFICER_TIER.pressedStation,
            reason:'承压换防：以内政官守城技能加固据点',score,...(swap?{swap}:{})});
        }
      }
    }
    for(const target of [...cities].sort((a,b)=>priority(b)-priority(a))){
      if(isPass(target)||isRear(target)||incoming(target))continue;
      const governor=aiGovernor(s,target,local),vacant=!governor;
      for(const source of cities){
        if(source===target||besiegers(s,source).length)continue;
        const residents=localHeroes(s,source),sourceFacts=facts(source),route=friendlyRoute(s,source.id,target.id,owner);
        if(!route)continue;
        for(const h of residents){
          if(!canGovern(h)||heroEffectiveStats(h).politics<=0)continue;
          const others=residents.filter(x=>x!==h&&canGovern(x)&&heroEffectiveStats(x).politics>0);
          // Never trade one empty economic city for another of equal importance, and
          // never empty the last slot of a pass to staff a rear city.
          if(!others.length&&(isPass(source)||!vacant||priority(target)<=priority(source)+1))continue;
          // A frontier or threatened post never trades away the only officer who
          // could lead its garrison just to staff a quiet rear vacancy.
          if(!aiSourceKeepsLeader(sourceFacts,h,isPass(source)||frontline(source)||threats.has(source.id)))continue;
          if(!aiDispatchAllowed(s,h,target.id))continue;
          const role=roleOf(h),replacement=!vacant&&roleOf(governor).kind==='versatile'&&role.kind==='civilian'&&role.governance>roleOf(governor).governance+10;
          if(!vacant&&!replacement)continue;
          const loss=Math.max(0,heroEffectiveStats(h).politics-Math.max(0,...others.map(x=>heroEffectiveStats(x).politics)));
          const fit=stationedProfile(s,target,h,'governor',local).fit-(governor?stationedProfile(s,target,governor,'governor',local).fit:0);
          const eta=transferEta(s,h,route);
          const score=(vacant?1000:0)+priority(target)*5+role.governance-loss*.4+fit*1.5-eta*.1;
          choices.push({hero:h.id,from:source.id,to:target.id,eta:Math.ceil(eta),tier:vacant?AI_OFFICER_TIER.vacancy:AI_OFFICER_TIER.relay,reason:vacant?'补齐城市治理':'内政接替，释放文武兼备将领',score});
        }
      }
    }
    // Exchange posts when a quiet rear general would be worth more at a front
    // held by a clerk. Attribute gaps replace the old civilian/versatile labels,
    // so a military-tagged or weakly governed commander can still reach the front.
    for(const front of cities){
      if(!frontline(front)||isPass(front)||incoming(front)||besiegers(s,front).length)continue;
      const clerk=aiGovernor(s,front,local),clerkRole=clerk&&roleOf(clerk);
      if(!clerk||facts(front).commanders.length>=2)continue;
      for(const rear of cities){
        if(rear===front||frontline(rear)||isPass(rear)||incoming(rear)||besiegers(s,rear).length||threats.has(rear.id))continue;
        const governor=aiGovernor(s,rear,local),role=governor&&roleOf(governor);
        if(!governor||role.military<CONFIG.aiCommanderMilitary)continue;
        if(role.military-clerkRole.military<15)continue;
        // Both posts must stay economically credible: the front may lose at most
        // 20 governance points, the rear at most 15.
        if(role.governance-clerkRole.governance>20||clerkRole.governance-role.governance>15)continue;
        const out=friendlyRoute(s,rear.id,front.id,owner),back=friendlyRoute(s,front.id,rear.id,owner);
        if(!out||!back)continue;
        if(!aiDispatchAllowed(s,governor,front.id)||!aiDispatchAllowed(s,clerk,rear.id))continue;
        // One exchange is one task: the two legs are dispatched together and the
        // candidate carries both journeys so the ranking sees a single move.
        const eta=transferEta(s,governor,out),backEta=transferEta(s,clerk,back);
        const score=600+priority(front)*5+(role.military-clerkRole.military)*.8+Math.max(0,clerkRole.governance-role.governance)*.5-eta*.1;
        choices.push({hero:governor.id,from:rear.id,to:front.id,eta:Math.ceil(eta),tier:AI_OFFICER_TIER.relay,swap:{hero:clerk.id,from:front.id,to:rear.id,eta:Math.ceil(backEta)},reason:'前后换防，后方内政接替',score});
      }
    }
    // Crowded posts shed surplus commanders toward posts short of one. A target
    // with two commanders is never reinforced again; a threatened front with one
    // only when the source keeps a third; a pass only while its garrison matters;
    // and a guarded post never gives away its last real leader.
    for(const source of cities){
      if(besiegers(s,source).length)continue;
      const residents=localHeroes(s,source);
      if(residents.length<2)continue;
      const sourceFacts=facts(source),governor=sourceFacts.governor,sourceCount=sourceFacts.commanders.length;
      const guarded=isPass(source)||frontline(source)||threats.has(source.id);
      for(const h of sourceFacts.commanders){
        if(h===governor||h.skillGovernance)continue;
        if(!aiSourceKeepsLeader(sourceFacts,h,guarded))continue;
        const role=roleOf(h);
        for(const target of cities){
          if(target===source||incoming(target))continue;
          const targetCount=facts(target).commanders.length,pass=isPass(target),risky=frontline(target)||threats.has(target.id);
          if(targetCount>=2||!risky)continue;
          if(pass&&(targetCount>0||target.troops<100))continue;
          if(targetCount===1&&(sourceCount<3||role.military<CONFIG.aiCommanderSupportMilitary))continue;
          if(!aiDispatchAllowed(s,h,target.id))continue;
          const route=friendlyRoute(s,source.id,target.id,owner);if(!route)continue;
          const need=pass?18:targetCount===0?40:12;
          const eta=transferEta(s,h,route);
          choices.push({hero:h.id,from:source.id,to:target.id,eta:Math.ceil(eta),tier:AI_OFFICER_TIER.release,reason:'调往缺将或前线城',score:need+role.military-eta*.1});
        }
      }
    }
    return aiOfficerRanked(choices);
  }
  function aiGovernancePlan(s,owner,cache=null){return aiGovernanceCandidates(s,owner,cache)[0]??null;}
  // Everything the officer planner can legally start this round, best first:
  // category decides before benefit, so the two generators no longer compete by
  // mixing their own score scales.
  function aiOfficerCandidates(s,owner,cache=null){
    const local=cache??{contexts:new Map(),profiles:new Map()};
    return aiOfficerRanked([...aiGovernanceCandidates(s,owner,local),...aiStationCandidates(s,owner,local)]);
  }
  function aiManageOfficers(s,owner){
    const cache={contexts:new Map(),profiles:new Map()};
    aiAppointGovernors(s,owner);
    // An urgent commander gap comes first, then a skill placement that really
    // strengthens a threatened post, then a quiet frontier, ordinary governance,
    // exchanges and relief, routine skill placement, and only last of all the
    // surplus release.
    const plan=aiOfficerCandidates(s,owner,cache)[0]??null;
    if(!plan)return;
    const faction=factionsFor(s)[owner].name,name=id=>s.heroes.find(h=>h.id===id).name;
    if(!plan.swap){
      if(startHeroTransfer(s,plan.hero,plan.to)){
        markOfficerDispatch(s,plan.hero,plan.to);
        log(s,`${faction}调配${name(plan.hero)}至${city(s,plan.to).name}：${plan.reason}。`);
      }
      return;
    }
    // Move the returning administrator first: if the commander's leg is refused
    // the rear still gains a governor instead of being left empty.
    if(!canStartTransfer(s,plan.swap.hero,plan.swap.to)||!canStartTransfer(s,plan.hero,plan.to))return;
    startHeroTransfer(s,plan.swap.hero,plan.swap.to);
    markOfficerDispatch(s,plan.swap.hero,plan.swap.to);
    if(startHeroTransfer(s,plan.hero,plan.to)){
      markOfficerDispatch(s,plan.hero,plan.to);
      log(s,`${faction}前后换防：${name(plan.hero)}调往${city(s,plan.to).name}，${name(plan.swap.hero)}回${city(s,plan.swap.to).name}接任。`);
    }
  }
    return {AI_CITY_CAST_HANDLERS, AI_FIELD_CAST_HANDLERS, stationModifierScore, stationStatusPoints, stationPressure, stationDefenseValue, stationedProfile, aiCanLeadSortie, aiOfficerFacts, aiStationPlan, aiOfficerRole, aiGovernor, aiGovernancePlan, aiOfficerCandidates, aiManageOfficers};
  }
  if (typeof module !== 'undefined') module.exports = createEngineAiOfficers;
  root.EngineAiOfficers = createEngineAiOfficers;
})(typeof globalThis !== 'undefined' ? globalThis : this);
