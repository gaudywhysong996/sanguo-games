(function (root) {
  'use strict';
  const UNITS=typeof module!=='undefined'?require('./units.js'):root.UnitCatalogue;
  const PERSISTED_UNITS=UNITS.persisted;
  const CONFIG = { version: 22, defeatReturnMinimum: 1, defeatReturnHomelessDelay: 30, defeatExileWindow: 600, cityProductionPace: .75, worldGrainProductionPace: .9, moneyProductionPace: .72, initialMoneyPerSoldier: .5, marchMoneyPerSoldier: UNITS.defaults.marchMoneyPerSoldier, cityRecruitLimits: {small:1000,medium:1200,large:1400}, cityCapacityFactor: 1.5, passCapacity: 1200, campGrainPerSoldier: .003, woundedRatio: .35, restInterval: 6, woundedRecoveryRatio: .05, allianceCooldown: 90, allianceDuration: 150, allianceInitiationLimit: 3, allianceOfferLifetime: 60, aiAllianceStartAt: 60, allianceBaseChance: .3, allianceAffinityRates: [.007,.008,.009,.01], betrayalInterval: 30, warAffinityLoss: 2, betrayalNeutralChance: .10, betrayalHostileChance: .30, betrayalFriendlyChance: .05, allianceIntelligenceRates: [.002,.005,.01], allianceMaxChance: .98, defaultTroopLimit: 400, initialGrain: 3000, grainPerSoldier: UNITS.defaults.grainPerSoldier, arrivalGrainPerPerson: 2, arrivalMoneyPerPerson: 2, grainCapacityPerRecruit: 5, passGrainCapacity: 12000, recovery: 45, travelSpeed: 6, recruitmentPace: 1.2, battleDamagePace: .85, battleInterval: 1, recruitmentInterval: 70, aiRecruitmentInterval: 60, maxRecruitTokens: 5, calendarMonthSeconds: 100, cityMoraleRecoveryInterval: 5, aiInterval: 9, aiOfficerInterval: 7, aiCommanderMilitary: 50, aiCommanderSupportMilitary: 65, aiGovernorSortieMilitary: 75, aiOfficerThreatWindow: 60, aiOfficerCooldown: 90, aiParallelOperationCities: 8, aiMaximumOperations: 4, aiOverwhelmingRatio: 1.5, aiHopelessOperationRatio: .65, aiDominantAllianceRatio: 1.2, siegeWearPerRound: 1.6, siegeCounterattackPerExtraArmy: .15, siegeCounterattackMinimum: .5, multiRoadSiegeMinimum: 150, multiRoadSiegeDamage: .05, multiRoadSiegeSupport: .1, criticalDamageMultiplier: 1.4, publicSupportCaptureLoss: 10, publicSupportSiegeLoss: .4, publicSupportDamagedLoss: .5, publicSupportRecovery: .1, wallRepairPerSecond: .25 };
  CONFIG.allianceInitiationLimit=2;
  const FACTIONS = { shu: {name:'蜀',leader:'刘备',color:'#427568'}, wei:{name:'魏',leader:'曹操',color:'#536c91'}, wu:{name:'吴',leader:'孙权',color:'#b2634a'} };
  const SKILLS=typeof module!=='undefined'?require('./skills.js'):root.SkillCatalogue;
  const EFFECTS=typeof module!=='undefined'?require('./effects.js'):root.SkillEffects;
  const WORLD = typeof module!=='undefined' ? require('./world-map.js') : root.WorldMap;
  const CLASSIC_CITY_DATA = [
    ['hanzhong','汉中',180,135,'wei',680],['changan','长安',435,90,'wei',900],['wan','宛城',685,185,'wei',650],
    ['shangyong','上庸',355,265,'shu',650],['xiangyang','襄阳',540,350,'wei',750],['jiangxia','江夏',805,365,'wu',620],
    ['yongan','永安',170,445,'shu',800],['jiangling','江陵',430,480,'shu',1050],['changsha','长沙',635,585,'wu',700],['chai','柴桑',865,575,'wu',850]
  ].map(([id,name,x,y,owner,troops])=>[id,name,x,y,owner,troops,WORLD.byId[id].defense,WORLD.byId[id].rate]);
  const CLASSIC_ROADS = [['hanzhong','changan'],['hanzhong','shangyong'],['changan','wan'],['changan','shangyong'],['wan','xiangyang'],['wan','jiangxia'],['shangyong','xiangyang'],['shangyong','yongan'],['yongan','jiangling'],['jiangling','xiangyang'],['xiangyang','jiangxia'],['jiangling','changsha'],['jiangxia','chai'],['changsha','chai']];
  const CITY_DATA = [...CLASSIC_CITY_DATA.map(([id,name,x,y,...rest])=>[id,name,500+(x-500)*1.1,360+(y-360)*1.1,...rest]),['wuguan','武关',566,115.25,'wei',300,WORLD.byId.wuguan.defense,0]];
  const ROADS = [...CLASSIC_ROADS.filter(([a,b])=>!(a==='changan'&&b==='wan')),['changan','wuguan'],['wuguan','wan']];
  const roadsFor=s=>s?.scenario==='world'?WORLD.roads:s&&s.scenario!=='passes'?CLASSIC_ROADS:ROADS;
  const factionsFor=s=>s?.factionDefinitions??FACTIONS;
  const playerFaction=s=>s?.observer?null:(s?.player??'shu');
  const aiFactions=s=>Object.keys(factionsFor(s)).filter(f=>f!==playerFaction(s));
  const isPass=c=>WORLD.byId[c.id]?.kind==='pass';
  const CATALOGUE = typeof module!=='undefined' ? require('./heroes.js') : root.HeroCatalogue;
  const RELATIONSHIPS = typeof module!=='undefined' ? require('./relationships.js') : root.HeroRelationships;
  // Scenario membership only; the global catalogue may contain many more heroes.
  const SCENARIO_HEROES = [['liu','shu','jiangling'],['zhao','shu','yongan'],['xu','shu','shangyong'],['cao','wei','changan'],['xia','wei','xiangyang'],['sun','wu','chai'],['zhou','wu','jiangxia'],['zhuge',null,null],['guan',null,null],['zhang',null,null],['huang',null,null]];
  const HERO_DATA = SCENARIO_HEROES.map(([id,owner,city])=>{const h=CATALOGUE.byId[id];return [id,h.name,h.command,h.might,owner,city];});
  const HERO_INTELLIGENCE = Object.fromEntries(CATALOGUE.heroes.map(h=>[h.id,h.intelligence]));
  const HERO_POLITICS = Object.fromEntries(CATALOGUE.heroes.map(h=>[h.id,h.politics]));
  // History-inspired gameplay ratings, not measured historical wall strengths.
  const CITY_FORTIFICATION = {hanzhong:80,changan:95,wan:70,shangyong:60,xiangyang:100,jiangxia:65,yongan:85,jiangling:90,changsha:60,chai:50,wuguan:85};
  function initialGrain(s){return Object.fromEntries(Object.keys(factionsFor(s)).map(f=>[f,CONFIG.initialGrain]));}
  function initialSkillRuntime(){return Object.fromEntries(Object.entries(SKILLS.registry.bindings).flatMap(([hero,ids])=>ids.filter(id=>SKILLS.hasHook(SKILLS.registry.byId[id],'cast')&&SKILLS.registry.byId[id].runtime!=='lazy').map(id=>[hero+':'+id,{readyAt:0,uses:0}])));}
  // One-time, faction-wide research. Effects are derived; never baked into city rates.
  const TECHNOLOGY_CATALOGUE=typeof module!=='undefined'?require('./technologies.js'):root.TechnologyCatalogue;
  const TECHNOLOGIES=TECHNOLOGY_CATALOGUE.common;
  function initialResearch(s){return Object.fromEntries(Object.keys(factionsFor(s)).map(f=>[f,{completed:[],active:null}]));}
  const RUNTIME_FACTION_PROFILES=Object.freeze(['hanCourt','yellowTurbans','youzhou','liuyan','liangzhou','xiliang','bingzhou','sunjian']);
  const COALITION_190='coalition-190';
  function scenarioIdOf(s){return s?.scenario==='world'?(s.startYear===190?COALITION_190:s.startYear===184?'yellow-turbans-184':null):null;}
  // Technology lists and completed counts only change on research events; these
  // lookups run on nearly every production, movement and damage query.
  const factionTechCache=new WeakMap(),technologyBonusCache=new WeakMap();
  function factionTechnologies(s,owner){
    const p=s?.factionTechnologyProfiles?.[owner],tree=p?TECHNOLOGY_CATALOGUE.treeFor(p,scenarioIdOf(s)):null;
    if(!p||!RUNTIME_FACTION_PROFILES.includes(p)||!tree)return TECHNOLOGIES;
    const done=s.research?.[owner]?.completed??null;
    let byOwner=factionTechCache.get(s);
    if(!byOwner)factionTechCache.set(s,byOwner=new Map());
    let row=byOwner.get(owner);
    if(!row||row.profile!==p||row.tree!==tree||row.done!==done||row.length!==(done?.length??0)){
      row={profile:p,tree,done,length:done?.length??0,events:tree.filter(t=>t.windowEffects),list:[...TECHNOLOGIES,...tree.filter(t=>t.implementation==='runtime')]};
      byOwner.set(owner,row);
    }
    return row.list;
  }
  function eventTechActive(s,owner,id){return factionTechnologies(s,owner).some(t=>t.id===id&&t.acquisition==='event');}
  function hasFactionTechnology(s,owner,id){return !!s?.factionTechnologyProfiles?.[owner]&&!!s.research?.[owner]?.completed.includes(id);}
  function hasYouzhou(s,owner,id){return s?.factionTechnologyProfiles?.[owner]==='youzhou'&&hasFactionTechnology(s,owner,id);}
  function canUseUnit(s,owner,id){const type=UNITS.byId[id];return !!type&&(!type.runtimeReady||s?.factionTechnologyProfiles?.[owner]===type.profile&&hasFactionTechnology(s,owner,type.requires));}
  function technologyUnitEffect(s,owner,kind,effect){let value=0;for(const t of factionTechnologies(s,owner))if(t.acquisition!=='event'&&s?.research?.[owner]?.completed.includes(t.id))value+=t.effects?.[effect]?.[kind]??0;return value;}
  function unitTrainingDiscount(s,owner,kind){return technologyUnitEffect(s,owner,kind,'unitTrainingDiscount')+(kind==='flyingBears'&&factionWindow(s,owner,'dz_capital','dzCapitalAt')?.15:0)+(kind==='whiteHorse'&&factionWindow(s,owner,'gs_frontier','youzhouGloryAt')?.15:0)+(['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_guanlong','mtGloryAt')?.1:0)+(factionWindow(s,owner,'dz_guard','dzGuardAt',600)?.15:0)+((['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_qiang','mtQiangAt',600))?.1:0)+((['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_gate','mtGateAt',600))?.08:0);}
  function factionWindow(s,owner,id,atKey,duration=1200){return hasFactionTechnology(s,owner,id)&&(s.research[owner][atKey]??-Infinity)+duration>s.time;}
  // Achievements keep their award time in research.eventAt; the duration is read from
  // the catalogue so a window cannot drift from the documented effect.
  function eventWindow(s,owner,id){const t=factionTechnologies(s,owner).find(t=>t.id===id&&t.windowEffects);return !!t&&hasFactionTechnology(s,owner,id)&&(s.research[owner].eventAt?.[id]??-Infinity)+t.windowEffects.duration>s.time;}
  function ownedOrdinaryCities(s,owner){return s?.cities?.filter(c=>c.owner===owner&&!isPass(c))??[];}
  function yellowHeavenActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='yellowTurbans'&&hasFactionTechnology(s,owner,'yt_heaven')&&ownedOrdinaryCities(s,owner).length>=8;}
  function yellowFourSidesActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='yellowTurbans'&&hasFactionTechnology(s,owner,'yt_fourSides')&&ownedOrdinaryCities(s,owner).length>=12;}
  function yellowOwner(s){return Object.keys(s?.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]==='yellowTurbans')??null;}
  function liuyanPeaceCondition(s,owner){const cities=ownedOrdinaryCities(s,owner);return cities.length>=3&&cities.every(c=>c.publicSupport>=85&&c.durability>=cityMaxDurability(c,s)*.85-1e-9);}
  function liuyanPeaceActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='liuyan'&&hasFactionTechnology(s,owner,'ly_peace')&&liuyanPeaceCondition(s,owner);}
  function sunjianVeteranAttack(s,owner){return s?.factionTechnologyProfiles?.[owner]==='sunjian'?Math.min(.03,(s.research?.[owner]?.sjVeteranWins??0)*.01):0;}
  function sunjianVeteranMorale(s,owner){return s?.factionTechnologyProfiles?.[owner]==='sunjian'&&(s.research?.[owner]?.sjVeteranWins??0)>=3&&factionWindow(s,owner,'sj_veterans','sjVeteranAt',600)?5:0;}
  function specialUnitMorale(s,owner,units=null){let bonus=0;for(const [profile,id,key] of [['hanCourt','han_restoration','hanRestorationAt'],['youzhou','gs_frontier','youzhouGloryAt'],['liuyan','ly_saojing','liuyanReignAt'],['xiliang','mt_guanlong','mtGloryAt'],['sunjian','sj_pobai','sjGloryAt']])if(s?.factionTechnologyProfiles?.[owner]===profile&&factionWindow(s,owner,id,key))bonus=Math.max(bonus,5);if(s?.factionTechnologyProfiles?.[owner]==='liangzhou'&&hasFactionTechnology(s,owner,'dz_rewards'))bonus+=5;if(s?.factionTechnologyProfiles?.[owner]==='hanCourt'&&factionWindow(s,owner,'han_jointSiege','hanJointAt',600))bonus+=3;if(yellowHeavenActive(s,owner))bonus=Math.max(bonus,3);bonus=Math.max(bonus,sunjianVeteranMorale(s,owner));if(s?.factionTechnologyProfiles?.[owner]==='youzhou'&&(units?.whiteHorse??0)>0&&factionWindow(s,owner,'gs_south','gsSouthAt',600))bonus=Math.max(bonus,5);const yellow=yellowOwner(s);if(yellow&&owner!==yellow&&factionWindow(s,yellow,'yt_luoyang','ytLuoyangAt'))bonus-=5;return bonus;}
  function youzhouGlory(s,owner){return hasYouzhou(s,owner,'gs_frontier')&&(s.research[owner].youzhouGloryAt??-Infinity)+1200>s.time;}
  function youzhouDiscount(s,owner,kind){return (['cavalry','whiteHorse'].includes(kind)&&hasYouzhou(s,owner,'gs_pastures')?.1:0)+(kind==='whiteHorse'&&youzhouGlory(s,owner)?.15:0);}
  // Liu Yan: the Jizhou achievement grants a one-off 1200-second window (not a permanent recruit bonus).
  function liuyanReign(s,owner){return s?.factionTechnologyProfiles?.[owner]==='liuyan'&&hasFactionTechnology(s,owner,'ly_saojing')&&(s.research[owner].liuyanReignAt??-Infinity)+1200>s.time;}
  function validateFactionTechnologyProfiles(s){
    const profiles=s.factionTechnologyProfiles;if(profiles===undefined)return;
    if(!profiles||typeof profiles!=='object'||Array.isArray(profiles)||Object.entries(profiles).some(([id,p])=>!Object.hasOwn(factionsFor(s),id)||!RUNTIME_FACTION_PROFILES.includes(p)))throw Error('势力专属科技配置无效');
  }
  function technologyBonus(s,owner,effect){
    if(!s||!owner)return 0;
    const done=s.research?.[owner]?.completed??null,profile=s.factionTechnologyProfiles?.[owner]??null;
    let byOwner=technologyBonusCache.get(s);
    if(!byOwner)technologyBonusCache.set(s,byOwner=new Map());
    let row=byOwner.get(owner);
    if(!row||row.profile!==profile||row.done!==done||row.length!==(done?.length??0)){row={profile,done,length:done?.length??0,events:factionTechnologies(s,owner).filter(t=>t.windowEffects),values:new Map()};byOwner.set(owner,row);}
    let value=row.values.get(effect);
    if(value===undefined){
      value=0;
      if(done)for(const t of factionTechnologies(s,owner))if(done.includes(t.id))value+=(t.effect===effect?t.value:0)+(t.extraEffects?.[effect]||0)+(typeof t.effects?.[effect]==='number'?t.effects[effect]:0);
      row.values.set(effect,value);
    }
    if(done)for(const t of row.events)if(done.includes(t.id)){const start=s.research?.[owner]?.eventAt?.[t.id];if(Number.isFinite(start)&&start+t.windowEffects.duration>s.time)value+=t.windowEffects.effects[effect]??0;}
    return value;
  }
  function researchQuote(s,owner,id,cityId){
    const t=factionTechnologies(s,owner).find(t=>t.id===id),r=s?.research?.[owner],c=city(s,cityId);
    const cost=t&&c?skillValue(s,c,'research','researchGrainCost',t.cost):t?.cost??0;
    const moneyCost=t&&c?skillValue(s,c,'research','researchMoneyCost',t.moneyCost):t?.moneyCost??0;
    const duration=t&&c?skillValue(s,c,'research','researchDuration',t.duration):t?.duration??0;
    let adjustedDuration=duration;
    if(t&&factionWindow(s,owner,'han_factions','hanFactionsAt',600))adjustedDuration*=.75;
    adjustedDuration*=Math.max(0,1-technologyBonus(s,owner,'researchTime'));
    let reason='';
    if(s.ended)reason='战局已结束';
    else if(!Object.hasOwn(factionsFor(s),owner)||!t||!r)reason='科技或势力无效';
    else if(t.acquisition==='event')reason='功业须在战斗中达成';
    else if(r.completed.includes(id))reason='已完成研究';
    else if(r.active)reason='本势力已有研究进行中';
    else if(t.requires.some(id=>!r.completed.includes(id)))reason='须先完成前置科技';
    else if(!c||c.owner!==owner||isPass(c))reason='请选择本势力普通城市支付粮草';
    else if(s.armies.some(a=>a.troops>0&&a.to===c.id&&a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c)))reason='该城正在遭受攻击';
    else if(c.grain<cost)reason='该城粮草不足';
    else if(factionMoney(s,owner)+1e-9<moneyCost)reason='势力金钱不足';
    return {ok:!reason,reason,cost,moneyCost,duration:adjustedDuration};
  }
  function startResearch(s,owner,id,cityId){
    const q=researchQuote(s,owner,id,cityId);if(!q.ok)return q;
    city(s,cityId).grain-=q.cost;payFactionMoney(s,city(s,cityId),q.moneyCost);s.research[owner].active={id,city:cityId,startedAt:s.time,readyAt:s.time+q.duration,...(q.duration!==factionTechnologies(s,owner).find(t=>t.id===id).duration?{duration:q.duration}:{})};
    log(s,`${factionsFor(s)[owner].name}开始研究${factionTechnologies(s,owner).find(t=>t.id===id).name}，由${city(s,cityId).name}投入${q.cost}粮${q.moneyCost?`，另统筹拨付${q.moneyCost}钱`:""}。`);return q;
  }
  function completeResearch(s){if(s.ended)return;for(const owner of Object.keys(factionsFor(s))){
    const r=s.research[owner],a=r.active;if(!a||a.readyAt>s.time)continue;
    r.completed.push(a.id);r.active=null;applyTechnologyDiplomacy(s,owner,a.id);log(s,`${factionsFor(s)[owner].name}完成${factionTechnologies(s,owner).find(t=>t.id===a.id).name}研究。`);
  }}
  const DEFAULT_RULERS=Object.freeze({shu:'liu',wei:'cao',wu:'sun'});
  function initializeRulers(s,config={}){
    if(!relationObject(config)||Object.keys(config).some(k=>!['mode','leaders'].includes(k)))throw Error('君主配置无效');
    const ids=relationFactions(s),defaults=s.kind==='scenario-roster'?(s.scenarioId==='yellow-turbans-184'?{张角:'zhangjiao',何进:'hejin',刘焉:'liuyan',孙坚:'sunjian',董卓:'dongzhuo',丁原:'dingyuan',马腾:'mateng',公孙瓒:'gongsunzan'}:{}):(!s.factions||['classic','passes'].includes(s.scenario)?DEFAULT_RULERS:{});
    if(config.leaders!==undefined&&(!relationObject(config.leaders)||Object.keys(config.leaders).some(f=>!ids.includes(f))))throw Error('君主势力无效');
    const value={version:1,mode:config.mode??'historical',leaders:Object.fromEntries(ids.map(f=>[f,Object.hasOwn(config.leaders??{},f)?config.leaders[f]:(s.heroes?.some(h=>h.id===defaults[f]&&h.owner===f)?defaults[f]:null)]))};
    const previous=s.rulers;s.rulers=value;
    try{validateRulers(s);if(Object.entries(value.leaders).some(([f,id])=>id!==null&&!s.heroes.some(h=>h.id===id&&h.owner===f)))throw Error('君主必须属于任命势力');}catch(error){if(previous===undefined)delete s.rulers;else s.rulers=previous;throw error;}
    return value;
  }
  function validateRulers(s){
    if(s.rulers===undefined){initializeRulers(s);return;}
    const r=s.rulers,ids=relationFactions(s);
    if(!relationObject(r)||r.version!==1||!['historical','fantasy'].includes(r.mode)||!relationObject(r.leaders)||Object.keys(r.leaders).length!==ids.length||Object.keys(r.leaders).some(f=>!ids.includes(f)))throw Error('君主存档无效');
    const assigned=[];
    for(const f of ids){const id=r.leaders[f],p=Object.hasOwn(CATALOGUE.rulers,id)?CATALOGUE.rulers[id]:null;
      if(id===null)continue;
      if(typeof id!=='string'||!p||!s.heroes.some(h=>h.id===id)||(p.eligibility==='fantasy'&&r.mode!=='fantasy')||assigned.includes(id))throw Error('君主资格或引用无效');
      assigned.push(id);
    }
  }
  function factionRuler(s,owner){
    const id=s.rulers?.leaders[owner];
    const h=heroById(s,id);
    return h?.owner===owner?h:null;
  }
  function factionPersonality(s,owner){return CATALOGUE.rulers[factionRuler(s,owner)?.id]??null;}
  function setFactionRuler(s,owner,id){
    if(!relationFactions(s).includes(owner))return {ok:false,reason:'faction'};
    const p=Object.hasOwn(CATALOGUE.rulers,id)?CATALOGUE.rulers[id]:null;
    if(id!==null&&(typeof id!=='string'||!p||!s.heroes?.some(h=>h.id===id&&h.owner===owner)||(p.eligibility==='fantasy'&&s.rulers?.mode!=='fantasy')||Object.entries(s.rulers?.leaders??{}).some(([f,h])=>f!==owner&&h===id)))return {ok:false,reason:'ruler'};
    if(s.rulers===undefined)initializeRulers(s);
    s.rulers.leaders[owner]=id;for(const c of s.cities??[])if(c.owner===owner)clampCityDurability(s,c);return {ok:true};
  }
  // Missing/unassigned rulers use the previous policy, rather than inventing a successor.
  function factionPolicy(s,owner){
    const p=factionPersonality(s,owner);
    return p?{attackChance:.15+.85*p.expansion/100,attackThreshold:1+(50-p.risk)/100,
      betrayalMultiplier:1+(50-p.honor)/100,supportFloor:p.welfare*.8,wallFloor:p.welfare*.006,
      grainReserve:Math.max(0,(p.welfare-50)*10),researchPreference:(p.welfare-p.expansion)/100}:
      {attackChance:1,attackThreshold:1,betrayalMultiplier:1,supportFloor:0,wallFloor:0,grainReserve:0,researchPreference:0};
  }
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
  function aiTargetReinforcements(s,target){
    let inbound=0;
    for(const a of s.armies)if(a.troops>0&&a.owner===target.owner&&!a.fighting&&!a.camped&&!a.withdrawal&&!a.overflowReturn&&armyDestination(a)===target.id)inbound+=a.troops;
    return Math.min(inbound,Math.max(0,cityCapacity(target)-target.troops));
  }
  function aiProjectedAttackRequirement(s,owner,target,context=null){return aiTroopRequirement(s,owner,(target.troops+aiTargetReinforcements(s,target))*aiTargetDefenseFactor(s,target,context));}
  function aiTargetValue(s,owner,c){
    const economy=(c.rate??0)*.05+(c.grainRate??0)*.03;
    const stores=Math.min(.08,(c.grain??0)/15000);
    let value=1+Math.min(.22,economy+stores+(isPass(c)?.05:0));
    const ruler=factionRuler(s,c.owner);
    if(ruler?.city===c.id)value+=.15;
    if(c.owner&&!allied(s,owner,c.owner)){
      const holdings=s.cities.filter(x=>x.owner===c.owner);
      if(holdings.length===1)value+=.3;
      else if(!isPass(c)&&holdings.length===2&&holdings.some(isPass))value+=.12;
      if(s.armies.some(a=>a.troops>0&&a.owner&&a.owner!==owner&&allied(s,owner,a.owner)&&!allied(s,a.owner,c.owner)&&(a.operation?.target===c.id||armyDestination(a)===c.id)))value-=.25;
    }
    return Math.max(.5,value);
  }
  // A threatened frontier must not freeze research for the whole faction: only
  // avoid the funding city itself being under inbound attack. Rear cities are
  // preferred so the scholarship stays out of an imminent siege. When every city
  // has some inbound threat, the faction still studies from a city that is not
  // in danger of falling.
  function aiResearchHosts(s,owner,defense){
    const rows=new Map(defense.map(d=>[d.c.id,d])),frontier=c=>s.cities.some(t=>linked(c.id,t.id,s)&&!allied(s,owner,t.owner));
    const all=s.cities.filter(c=>c.owner===owner&&!isPass(c)).map(c=>({c,d:rows.get(c.id),front:frontier(c)}));
    const safe=all.filter(x=>!x.d||x.d.attack<=0),hosts=safe.length?safe:all.filter(x=>!x.d?.critical);
    return hosts.sort((a,b)=>Number(a.front)-Number(b.front)||b.c.grain-a.c.grain||a.c.id.localeCompare(b.c.id))
      .map(x=>x.c);
  }
  // Unique units and their prerequisite path come from the unit catalogue, so a
  // new faction unit automatically reorders research without naming a technology.
  function aiResearchUnitTier(s,owner){
    const profile=s.factionTechnologyProfiles?.[owner],tiers=new Map();
    if(!profile)return tiers;
    const techs=factionTechnologies(s,owner);let pending=UNITS.definitions.filter(u=>u.profile===profile&&u.runtimeReady&&u.requires).map(u=>u.requires);
    for(let depth=0;pending.length&&depth<4;depth++){
      const next=[];
      for(const id of pending){if(tiers.has(id))continue;tiers.set(id,depth);next.push(...(techs.find(t=>t.id===id)?.requires??[]));}
      pending=next;
    }
    return tiers;
  }
  function aiResearch(s,owner){
    const r=s?.research?.[owner];
    if(s.time<60||!r||r.active||s.ended)return;
    const defense=aiDefensePlan(s,owner),hosts=aiResearchHosts(s,owner,defense);
    if(!hosts.length)return;
    const policy=factionPolicy(s,owner),own=s.cities.filter(c=>c.owner===owner),money=factionMoney(s,owner);
    const pressure=Math.min(1,defense.filter(d=>d.attack>0).length*.35);
    const averageSupport=own.length?own.reduce((n,c)=>n+c.publicSupport,0)/own.length:100;
    const fiscal=Math.min(1,(money<400?1:money<1200?.5:0)+Math.max(0,60-averageSupport)/60);
    const unitTier=aiResearchUnitTier(s,owner);
    const priority=t=>{
      let value=(t.column??0)+(t.branch==='military'?policy.researchPreference:-policy.researchPreference);
      if(t.branch==='military')value-=pressure*2;
      else if(t.branch!=='faction')value-=fiscal;
      const tier=unitTier.get(t.id);
      if(tier!==undefined)value-=2.5-tier*.7;
      return value;
    };
    const order=factionTechnologies(s,owner).filter(t=>t.acquisition!=='event').sort((a,b)=>priority(a)-priority(b)||a.cost-b.cost||a.id.localeCompare(b.id));
    // Keep one full sortie's grain plus a small floor: a large garrison must not
    // hoard half a granary and freeze the whole tree.
    const keep=c=>Math.max(600,Math.min(c.troops,400)*CONFIG.grainPerSoldier);
    for(const t of order)for(const c of hosts){const q=researchQuote(s,owner,t.id,c.id);if(q.ok&&c.grain-q.cost>=keep(c)+policy.grainReserve&&(q.moneyCost===0||money-q.moneyCost>=400)){startResearch(s,owner,t.id,c.id);return;}}
  }
  const LEGACY_EVENT_TIME_FIELDS=Object.freeze({yt_luoyang:'ytLuoyangAt',han_restoration:'hanRestorationAt',dz_capital:'dzCapitalAt',mt_guanlong:'mtGloryAt',dy_holdLine:'dyGloryAt',sj_pobai:'sjGloryAt',han_factions:'hanFactionsAt',dz_guard:'dzGuardAt',mt_qiang:'mtQiangAt',han_capitalDefense:'hanCapitalAt',han_jointSiege:'hanJointAt',dz_relief:'dzReliefAt',mt_gate:'mtGateAt',gs_south:'gsSouthAt',ly_hold:'lyHoldAt',sj_twoCities:'sjTwoAt',gs_frontier:'youzhouGloryAt',ly_saojing:'liuyanReignAt',sj_veterans:'sjVeteranAt'});
  const LEGACY_EVENT_LIST_FIELDS=Object.freeze({yt_recapture:['ytFormerCities'],ly_saojing:['liuyanCities'],han_restoration:['han_restorationCities','hanRestorationSites'],sj_twoCities:['sjRaids'],dz_guard:['dzGuardSince'],sj_veterans:['sjVeteranWins']});
  // 190 saves created before this batch may still hold 184 event completions and
  // their legacy counters. Drop only what the current scenario tree no longer has.
  function pruneCoalitionResearch(s){
    if(scenarioIdOf(s)!==COALITION_190||!s.research)return;
    for(const owner of Object.keys(factionsFor(s))){
      const r=s.research[owner];if(!r)continue;
      const allowed=new Set(factionTechnologies(s,owner).map(t=>t.id));
      if(Array.isArray(r.completed))r.completed=r.completed.filter(id=>allowed.has(id));
      if(r.active&&!allowed.has(r.active.id))r.active=null;
      for(const [id,key] of Object.entries(LEGACY_EVENT_TIME_FIELDS))if(!allowed.has(id))delete r[key];
      for(const [id,keys] of Object.entries(LEGACY_EVENT_LIST_FIELDS))if(!allowed.has(id))for(const key of keys)delete r[key];
      if(r.eventAt&&typeof r.eventAt==='object'&&!Array.isArray(r.eventAt))for(const id of Object.keys(r.eventAt))if(!allowed.has(id))delete r.eventAt[id];
    }
  }
  function grantFactionMoney(s,owner,amount,preferredId=null){
    let left=Math.max(0,amount);
    const ids=[preferredId,...s.cities.filter(c=>c.owner===owner).map(c=>c.id)].filter((id,index,rows)=>id&&rows.indexOf(id)===index);
    for(const id of ids){const c=city(s,id);if(!c||c.owner!==owner)continue;const give=Math.min(left,Math.max(0,cityMoneyCapacity(c,s)-c.money));c.money+=give;left-=give;if(left<=0)break;}
    return amount-left;
  }
  function awardEventTech(s,owner,id,{cityId=null}={}){
    const t=factionTechnologies(s,owner).find(t=>t.id===id&&t.acquisition==='event'),r=s.research?.[owner];
    if(!t||!r||r.completed.includes(id))return false;
    r.completed.push(id);
    if(t.windowEffects)(r.eventAt??={})[id]=s.time;
    const effects=t.effects??{},site=cityId?city(s,cityId):null;
    if(Number.isFinite(effects.repairInstant)&&site&&site.owner===owner){const max=cityMaxDurability(site,s);site.durability=Math.min(max,site.durability+max*effects.repairInstant);}
    if(Number.isFinite(effects.moneyGrant))grantFactionMoney(s,owner,effects.moneyGrant,typeof effects.moneyGrantPriority==='string'?effects.moneyGrantPriority:null);
    logFactionTechnology(s,owner,id);
    return true;
  }
  function validateResearch(s){
    pruneCoalitionResearch(s);
    if(s.version<17&&s.research===undefined)s.research=initialResearch(s);
    validateFactionTechnologyProfiles(s);
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x),r=s.research;
    if(!object(r)||Object.keys(r).length!==Object.keys(factionsFor(s)).length||Object.keys(r).some(f=>!Object.hasOwn(factionsFor(s),f)))throw Error('科技势力数据无效');
    for(const owner of Object.keys(factionsFor(s))){
      const v=r[owner];if(!object(v)||!Array.isArray(v.completed)||new Set(v.completed).size!==v.completed.length||v.completed.some(id=>!factionTechnologies(s,owner).some(t=>t.id===id)))throw Error('已研究科技无效');
      for(const id of v.completed)if(factionTechnologies(s,owner).find(t=>t.id===id).requires.some(id=>!v.completed.includes(id)))throw Error('科技前置缺失');
      if(v.completed.includes('gs_frontier')?(!Number.isFinite(v.youzhouGloryAt)||v.youzhouGloryAt<0||v.youzhouGloryAt>s.time):v.youzhouGloryAt!==undefined)throw Error('白马功业时间无效');
      const sites=v.liuyanCities,reign=v.completed.includes('ly_saojing');
      if(reign?(!Number.isFinite(v.liuyanReignAt)||v.liuyanReignAt<0||v.liuyanReignAt>s.time):v.liuyanReignAt!==undefined)throw Error('扫清州境时间无效');
      if(reign){if(!Array.isArray(sites)||sites.length!==3||new Set(sites).size!==3||sites.some(id=>!city(s,id)||isPass(city(s,id))))throw Error('刘焉占城记录无效');}
      else if(sites!==undefined&&(!Array.isArray(sites)||s.factionTechnologyProfiles?.[owner]!=='liuyan'||new Set(sites).size!==sites.length||sites.length>2||sites.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('刘焉占城记录无效');
      for(const [id,key] of [['yt_luoyang','ytLuoyangAt'],['han_restoration','hanRestorationAt'],['dz_capital','dzCapitalAt'],['mt_guanlong','mtGloryAt'],['dy_holdLine','dyGloryAt'],['sj_pobai','sjGloryAt'],['han_factions','hanFactionsAt'],['dz_guard','dzGuardAt'],['mt_qiang','mtQiangAt'],['han_capitalDefense','hanCapitalAt'],['han_jointSiege','hanJointAt'],['dz_relief','dzReliefAt'],['mt_gate','mtGateAt'],['gs_south','gsSouthAt'],['ly_hold','lyHoldAt'],['sj_twoCities','sjTwoAt']])if(v.completed.includes(id)?(!Number.isFinite(v[key])||v[key]<0||v[key]>s.time):v[key]!==undefined)throw Error('势力功业时间无效');
      if(v.eventAt!==undefined){
        if(!object(v.eventAt))throw Error('功业时间记录无效');
        const timed=factionTechnologies(s,owner).filter(t=>t.acquisition==='event'&&t.windowEffects);
        for(const [id,at] of Object.entries(v.eventAt))if(!timed.some(t=>t.id===id)||!v.completed.includes(id)||!Number.isFinite(at)||at<0||at>s.time)throw Error('功业时间记录无效');
        for(const t of timed)if(v.completed.includes(t.id)&&!Number.isFinite(v.eventAt[t.id]))throw Error('功业时间记录无效');
      }
      const former=v.ytFormerCities;
      if(former!==undefined&&(!Array.isArray(former)||s.factionTechnologyProfiles?.[owner]!=='yellowTurbans'||new Set(former).size!==former.length||former.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('黄巾旧城记录无效');
      const raids=v.sjRaids;
      if(raids!==undefined&&(!Array.isArray(raids)||s.factionTechnologyProfiles?.[owner]!=='sunjian'||new Set(raids).size!==raids.length||raids.length>2||raids.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('江淮破贼占城记录无效');
      if(v.dzGuardSince!==undefined&&(v.completed.includes('dz_guard')||!Number.isFinite(v.dzGuardSince)||v.dzGuardSince<0||v.dzGuardSince>s.time))throw Error('收编禁军驻守记录无效');
      const veteranWins=v.sjVeteranWins;
      if(v.completed.includes('sj_veterans')?(s.factionTechnologyProfiles?.[owner]!=='sunjian'||!Number.isInteger(veteranWins)||veteranWins<1||veteranWins>3):veteranWins!==undefined&&(s.factionTechnologyProfiles?.[owner]!=='sunjian'||veteranWins!==0))throw Error('百战之师胜场记录无效');
      if(veteranWins===3?(!Number.isFinite(v.sjVeteranAt)||v.sjVeteranAt<0||v.sjVeteranAt>s.time):v.sjVeteranAt!==undefined)throw Error('百战之师时间无效');
      const hanCities=v.han_restorationCities,hanSites=v.hanRestorationSites;
      if(v.completed.includes('han_restoration')?(!Array.isArray(hanCities)||hanCities.length!==3||new Set(hanCities).size!==3||hanCities.some(id=>!city(s,id)||isPass(city(s,id)))||!Array.isArray(hanSites)||new Set(hanSites).size!==hanSites.length||hanSites.some(id=>!city(s,id)||isPass(city(s,id)))):(hanCities!==undefined&&(!Array.isArray(hanCities)||s.factionTechnologyProfiles?.[owner]!=='hanCourt'||hanCities.length>3||new Set(hanCities).size!==hanCities.length||hanCities.some(id=>!city(s,id)||isPass(city(s,id))))||hanSites!==undefined))throw Error('重整山河占城快照无效');
      if(v.active===null)continue;const a=v.active,t=object(a)&&factionTechnologies(s,owner).find(t=>t.id===a.id);
      if(!t||t.acquisition==='event'||v.completed.includes(a.id)||t.requires.some(id=>!v.completed.includes(id))||!city(s,a.city)||isPass(city(s,a.city))||!Number.isFinite(a.startedAt)||a.startedAt<0||a.startedAt>s.time||a.duration!==undefined&&(!Number.isFinite(a.duration)||a.duration<=0||a.duration>t.duration)||!Number.isFinite(a.readyAt)||a.readyAt!==a.startedAt+(a.duration??t.duration))throw Error('正在研究的科技无效');
    }
  }
  const specialistPairs=PERSISTED_UNITS.map(t=>[t.countField,t.woundedField]);
  const modernKinds=PERSISTED_UNITS.filter(t=>t.runtimeReady||t.configurable).map(t=>t.id);
  const emptyModern=()=>Object.fromEntries(PERSISTED_UNITS.filter(t=>t.runtimeReady||t.configurable).flatMap(t=>[[t.countField,0],[t.woundedField,0]]));
  function createGame(options={}){ const observer=options.observer===true,s={version:CONFIG.version,...(observer?{observer:true}:{}),research:initialResearch(),scenario:'passes',rngState:Date.now()>>>0,skillRuntime:initialSkillRuntime(),dispatchBans:[],time:0,ended:false,winner:null,cities:CITY_DATA.map(([id,name,x,y,owner,troops,defense,rate])=>({id,name,x,y,owner,troops,defense,rate,grain:CONFIG.initialGrain/CITY_DATA.filter(row=>row[4]===owner).length,grainRate:WORLD.byId[id].grainRate,...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,money:Math.ceil(troops*CONFIG.initialMoneyPerSoldier/50)*50,moneyRate:WORLD.byId[id].moneyRate,maxDurability:WORLD.byId[id].maxDurability,durability:WORLD.byId[id].maxDurability,recoveryUntil:0,publicSupport:100,morale:100,moraleClock:0,moraleRecoveryClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,governor:null})),heroes:HERO_DATA.map(([id,name,command,might,owner,city])=>({id,name,command,might,intelligence:HERO_INTELLIGENCE[id],politics:HERO_POLITICS[id],troopLimit:CATALOGUE.byId[id].troopLimit,owner,city,army:null,transfer:null,injuryRemaining:0})),armies:[],alliances:[],allianceExpiresAt:{},allianceReadyAt:Object.fromEntries((observer?Object.keys(FACTIONS):['wei','wu']).map(f=>[f,0])),tokens:observer?0:2,nextArmy:1,aiClock:0,recruitClock:0,battleClock:0,logs:[{time:0,text:observer?'荆襄风云起。旁观模式下，三方势力均由AI控制。':'荆襄风云起。你执掌刘备势力，江陵、永安、上庸听候调遣。'}]}; if(options.factionTechnologyProfiles!==undefined){s.factionTechnologyProfiles={...options.factionTechnologyProfiles};validateFactionTechnologyProfiles(s);}initializeDiplomacy(s,options.diplomacy);initializeRulers(s,options.rulers);syncAnnualGrowth(s);initializeDefeatGrowth(s);for(const c of s.cities)if(!isPass(c))c.governor=initialGovernor(s,c);return s; }
  // Scenario configuration supplies identity and initial placement; all gameplay uses tick/send/castSkill.
  function createWorldGame(config){
    const {player,factionDefinitions,roster,cities,factionTechnologyProfiles={},observer=false}=config;
    validateScenarioRoster(roster);
    const s={version:CONFIG.version,scenario:'world',player:observer?null:player,...(observer?{observer:true}:{}),factionDefinitions:structuredClone(factionDefinitions),factions:[...roster.factions],startYear:roster.startYear,startMonth:roster.startMonth,
      time:roster.time,rngState:config.rngState??(Date.now()>>>0),skillRuntime:initialSkillRuntime(),dispatchBans:[],ended:false,winner:null,
      cities:WORLD.sites.map(site=>({id:site.id,name:site.name,x:site.x,y:site.y,owner:null,troops:0,grain:0,money:0,rate:site.rate,grainRate:site.grainRate,moneyRate:site.moneyRate,defense:site.defense,maxDurability:site.maxDurability,durability:site.maxDurability,recoveryUntil:0,publicSupport:100,morale:100,moraleClock:0,moraleRecoveryClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,governor:null,...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,...cities.find(c=>c.id===site.id)})),
      heroes:roster.heroes.map(h=>({...CATALOGUE.byId[h.id],owner:h.owner,city:h.city,army:null,transfer:null,injuryRemaining:0,arrival:structuredClone(h.arrival)})),
      armies:[],supplyTransports:[],alliances:structuredClone(roster.alliances??[]),allianceExpiresAt:{...roster.allianceExpiresAt},allianceReadyAt:Object.fromEntries(roster.factions.filter(f=>observer||f!==player).map(f=>[f,0])),tokens:observer?0:2,nextArmy:1,nextSupplyTransport:1,aiClock:0,recruitClock:0,battleClock:0,logs:[],diplomacy:structuredClone(roster.diplomacy),rulers:structuredClone(roster.rulers),factionTechnologyProfiles:{...factionTechnologyProfiles}};
    s.research=initialResearch(s);syncAnnualGrowth(s);initializeDefeatGrowth(s);
    // Opening achievements are completed while the battle is created so their window
    // starts at time zero rather than on the first AI pass.
    for(const owner of s.factions)if(eventTechActive(s,owner,'yt_deadSky'))awardEventTech(s,owner,'yt_deadSky');
    for(const c of s.cities)if(c.owner&&!isPass(c))c.governor=initialGovernor(s,c);
    return validate(s);
  }
  function validateWorldConfig(s){
    if(s.observer!==undefined&&s.observer!==true)throw Error('旁观模式配置无效');
    if(s.scenario!=='world'){if(s.factionDefinitions!==undefined||s.player!==undefined||s.startYear!==undefined||s.startMonth!==undefined)throw Error('战局配置与布局不符');return;}
    if(!relationObject(s.factionDefinitions)||!Array.isArray(s.factions)||!s.factions.length||Object.keys(s.factionDefinitions).length!==s.factions.length||(!s.observer&&!s.factions.includes(s.player))||(s.observer&&s.player!==null)||!Number.isSafeInteger(s.startYear)||s.startYear<1||!Number.isInteger(s.startMonth)||s.startMonth<1||s.startMonth>12)throw Error('全国战局配置无效');
    for(const f of s.factions){const d=s.factionDefinitions[f];if(!relationObject(d)||typeof d.name!=='string'||!d.name||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color))throw Error('全国势力配置无效');}
  }
  function advanceHeroArrivals(s){for(const h of s.heroes)if(h.arrival?.status==='pending'&&h.arrival.availableAt<=s.time){h.arrival.status='available';h.city=h.arrival.city;log(s,`${h.name}在${city(s,h.city).name}登场。`);}}
  function validateHeroArrivals(s){if(s.scenario!=='world')return;
    for(const h of s.heroes){const a=h.arrival;
      if(!relationObject(a)||!['affiliated','pending','available','recruited','dead','unconfigured'].includes(a.status)||!Array.isArray(a.additionalRecruiters)||a.additionalRecruiters.some(f=>!s.factions.includes(f)))throw Error('武将登场记录无效');
      if(['pending','available','recruited'].includes(a.status)){
        if(!Number.isSafeInteger(a.year)||a.year<1||!Number.isInteger(a.month)||a.month<1||a.month>12||!city(s,a.city)||!Number.isFinite(a.availableAt)||a.availableAt!==rosterDue(s,a.year,a.month))throw Error('武将登场时间无效');
        if(a.status==='pending'&&(a.availableAt<=s.time||h.owner!==null||h.city!==null)||a.status==='available'&&(a.availableAt>s.time||h.owner!==null||h.city!==a.city)||a.status==='recruited'&&a.availableAt>s.time)throw Error('武将登场状态无效');
      }else if([a.year,a.month,a.city,a.availableAt].some(v=>v!==null)||a.additionalRecruiters.length||['dead','unconfigured'].includes(a.status)&&(h.owner!==null||h.city!==null))throw Error('武将初始登场记录无效');
    }
  }
  // These two lookups sit on nearly every movement, battle and AI path. Keep the
  // indexes outside saved state; rebuild automatically if a caller replaces the
  // city or road arrays while loading/migrating a game.
  const cityIndexes=new WeakMap(),roadIndexes=new WeakMap(),heroIndexes=new WeakMap(),EMPTY_NEIGHBORS=new Set(),EMPTY_HEROES=Object.freeze([]);
  // Alliance membership sits on nearly every movement, battle and AI path, and the
  // 190 scenario keeps 120 pairs in the list. Index it per state; any treaty change
  // bumps the version so the next lookup rebuilds.
  const allianceIndexes=new WeakMap();let allianceVersion=0,EMPTY_ALLIANCES=Object.freeze([]);
  const touchAlliances=()=>{allianceVersion++;};
  function allianceIndex(s){
    // Diplomacy-only states (faction lists without armies) carry no treaty list.
    const list=s.alliances??EMPTY_ALLIANCES,cached=allianceIndexes.get(s);
    if(cached&&cached.source===list&&cached.version===allianceVersion&&cached.length===list.length&&cached.first===list[0]&&cached.last===list[list.length-1])return cached.index;
    const index=new Map(),add=(a,b)=>{let set=index.get(a);if(!set)index.set(a,set=new Set());set.add(b);};
    for(const [a,b] of list){add(a,b);add(b,a);}
    const entry={source:list,version:allianceVersion,length:list.length,first:list[0],last:list[list.length-1],index};allianceIndexes.set(s,entry);return index;
  }
  const allied=(s,a,b)=>a===b||allianceIndex(s).get(a)?.has(b)===true;
  function city(s,id){
    if(!s?.cities)return undefined;
    let cached=cityIndexes.get(s);
    if(!cached||cached.source!==s.cities){cached={source:s.cities,byId:new Map(s.cities.map(c=>[c.id,c]))};cityIndexes.set(s,cached);}
    return cached.byId.get(id);
  }
  function heroById(s,id){
    if(!s?.heroes)return undefined;
    let cached=heroIndexes.get(s);
    if(!cached||cached.source!==s.heroes){cached={source:s.heroes,byId:new Map(s.heroes.map(h=>[h.id,h]))};heroIndexes.set(s,cached);}
    return cached.byId.get(id);
  }
  function roadIndex(roads){
    let cached=roadIndexes.get(roads);
    if(!cached){cached=new Map();for(const [a,b] of roads){if(!cached.has(a))cached.set(a,new Set());if(!cached.has(b))cached.set(b,new Set());cached.get(a).add(b);cached.get(b).add(a);}roadIndexes.set(roads,cached);}
    return cached;
  }
  const linked=(a,b,s)=>roadIndex(roadsFor(s)).get(a)?.has(b)===true;
  function log(s,text){s.logs.unshift({time:s.time,text});s.logs=s.logs.slice(0,40);}
  function logFactionTechnology(s,owner,id){const technology=factionTechnologies(s,owner).find(t=>t.id===id);log(s,`${factionsFor(s)[owner]?.name??owner}达成关键科技“${technology?.name??id}”。`);}
  function localHeroes(s,c){if(!c.owner)return [];return (tickHeroesByOwner?.get(c.owner)??s.heroes).filter(h=>h.city===c.id&&h.owner===c.owner&&!h.army&&!h.transfer);}
  // Distance is terrain-adjusted geographic km; visual coordinates only animate the progress fraction.
  const roadDistance=(a,b)=>WORLD.travel(a,b).effectiveDistance;
  const travelTime=(a,b)=>roadDistance(a,b)/CONFIG.travelSpeed;
  function friendlyRoute(s,from,to,owner,passage=false){
    const accessible=c=>c.owner===owner||(passage&&allied(s,owner,c.owner));
    if(!city(s,from)||!city(s,to)||!accessible(city(s,from))||!accessible(city(s,to)))return null;
    const distance=new Map([[from,0]]),previous=new Map(),pending=new Set(s.cities.filter(accessible).map(c=>c.id));
    while(pending.size){const current=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity))[0];
      if(!distance.has(current))break;pending.delete(current);if(current===to){const route=[to];while(route[0]!==from)route.unshift(previous.get(route[0]));return route;}
      for(const next of pending){if(!linked(current,next,s))continue;const d=distance.get(current)+roadDistance(current,next);if(d<(distance.get(next)??Infinity)){distance.set(next,d);previous.set(next,current);}}
    }return null;
  }
  function quoteSupplyTransport(s,owner,from,to,grain=0,money=0){
    const source=city(s,from),target=city(s,to),route=friendlyRoute(s,from,to,owner,false),validAmount=n=>Number.isSafeInteger(n)&&n>=0;
    if(s.scenario!=='world'||s.ended||!Object.hasOwn(factionsFor(s),owner)||!source||!target||from===to||source.owner!==owner||target.owner!==owner||!route)return {ok:false,reason:'route'};
    if(!validAmount(grain)||!validAmount(money)||grain+money<=0)return {ok:false,reason:'amount'};
    if(source.grain+1e-9<grain)return {ok:false,reason:'grain'};
    if(source.money+1e-9<money)return {ok:false,reason:'money'};
    return {ok:true,route,time:routeDistance(s,route)/CONFIG.travelSpeed,grain,money};
  }
  function dispatchSupplyTransport(s,owner,from,to,grain=0,money=0){
    const q=quoteSupplyTransport(s,owner,from,to,grain,money);if(!q.ok)return q;
    const source=city(s,from),id='s'+s.nextSupplyTransport++;
    source.grain-=grain;source.money-=money;
    s.supplyTransports.push({id,owner,origin:from,destination:to,route:q.route,leg:0,progress:0,grain,money});
    // Routine AI convoys are shown on the map/army panel; only the player's own
    // orders belong in the 40-line military feed.
    if(owner===playerFaction(s))log(s,`${factionsFor(s)[owner].name}从${source.name}向${city(s,to).name}发出运输队，运送${grain}粮、${money}钱。`);
    return {...q,id};
  }
  function supplyTransportPosition(t){return {from:t.route[t.leg],to:t.route[t.leg+1],progress:t.progress};}
  function advanceSupplyTransports(s,dt){if(!s.supplyTransports?.length)return;
    const completed=new Set();
    for(const t of s.supplyTransports){let distance=CONFIG.travelSpeed*dt;
      while(distance>1e-9&&!completed.has(t.id)){
        const from=city(s,t.route[t.leg]),to=city(s,t.route[t.leg+1]);
        if(!from||!to||from.owner!==t.owner||to.owner!==t.owner){log(s,`${factionsFor(s)[t.owner].name}运输队道路失守，所载${Number(t.grain.toFixed(2))}粮、${Number(t.money.toFixed(2))}钱损失。`);completed.add(t.id);break;}
        if(t.progress>=1-1e-9){
          if(t.leg<t.route.length-2){t.leg++;t.progress=0;continue;}
          const receivedGrain=addCityGrain(to,t.grain,s),receivedMoney=addCityMoney(to,t.money,s);t.grain-=receivedGrain;t.money-=receivedMoney;
          if((receivedGrain>0||receivedMoney>0)&&t.owner===playerFaction(s))log(s,`${to.name}接收运输队${Number(receivedGrain.toFixed(2))}粮、${Number(receivedMoney.toFixed(2))}钱。`);
          if(t.grain<=1e-9&&t.money<=1e-9)completed.add(t.id);
          break;
        }
        const edge=roadDistance(from.id,to.id),remaining=edge*(1-t.progress);
        if(distance+1e-9<remaining){t.progress+=distance/edge;distance=0;}else{distance-=remaining;t.progress=1;}
      }
    }
    s.supplyTransports=s.supplyTransports.filter(t=>!completed.has(t.id));
  }
  // Armies may pass allies, but only own cities receive troops; officer-only transfers remain domestic.
  function armyRoute(s,from,to,owner,unit=null){
    if(unit&&canTraversePass(s,unit))return passArmyRoute(s,from,to,owner);
    if(from===to||!city(s,from)||!city(s,to)||!allied(s,owner,city(s,from).owner))return null;
    if(city(s,to).owner===owner)return friendlyRoute(s,from,to,owner,true);
    if(allied(s,owner,city(s,to).owner))return null;
    return s.cities.filter(c=>allied(s,owner,c.owner)&&linked(c.id,to,s)).map(c=>{
      const route=friendlyRoute(s,from,c.id,owner,true);return route?[...route,to]:null;
    }).filter(Boolean).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0]||null;
  }
  function canTraversePass(s,a){return !!a&&a.defense===undefined&&a.troops>0&&!a.withdrawal&&!a.overflowReturn&&skillValue(s,a,'capacity','passTraversal',0)>0;}
  function passArmyRoute(s,from,to,owner){
    const start=city(s,from),target=city(s,to),accessible=c=>allied(s,owner,c.owner)||isPass(c);
    if(from===to||!start||!target||!accessible(start)||target.owner!==owner&&allied(s,owner,target.owner))return null;
    const distance=new Map([[from,0]]),previous=new Map(),pending=new Set(s.cities.filter(c=>c.id===to||accessible(c)).map(c=>c.id));
    while(pending.size){const current=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity))[0];if(!distance.has(current))break;pending.delete(current);
      if(current===to){const route=[to];while(route[0]!==from)route.unshift(previous.get(route[0]));return route;}
      for(const next of pending){if(!linked(current,next,s))continue;const d=distance.get(current)+roadDistance(current,next);if(d<(distance.get(next)??Infinity)){distance.set(next,d);previous.set(next,current);}}
    }return null;
  }
  function bypassingPass(s,a,c){return !!a?.march&&a.to===c?.id&&a.march.destination!==c.id&&isPass(c)&&!allied(s,a.owner,c.owner)&&canTraversePass(s,a);}
  function applyPassRaid(s,a,c){
    if(!a.passRaid||a.passRaid.triggered||isPass(c)||!unitHostile(s,a,c))return;
    const effects=skillEffects(s,a,'siege').filter(e=>e.handler==='passRaid');if(!effects.length)return;
    a.passRaid.triggered=true;
    for(const e of effects){c.durability=Math.max(0,c.durability*(1-e.wallLoss));applyNamedStatus(s,c,e.status,e.duration,a,{sourceHeroId:e.sourceId});}
    log(s,`${general(s,a)?.name??'部队'}穿关突袭${c.name}，破坏城防并施加恐慌。`);
  }
  function marchRoute(s,a,from){
    const m=a.march;if(!m)return null;
    if(m.via&&from!==m.via){const route=friendlyRoute(s,from,m.via,a.owner,true);return route&&city(s,m.via).owner===a.owner?[...route,m.destination]:null;}
    return armyRoute(s,from,m.destination,a.owner,a);
  }
  function continueMarch(s,a){
    const m=a.march;if(!m||a.to===m.destination)return false;
    const bypass=bypassingPass(s,a,city(s,a.to));
    if(!allied(s,city(s,a.to).owner,a.owner)&&!bypass){delete a.operation;delete a.march;delete a.transitTrail;return false;}
    if(city(s,a.to).owner===a.owner)delete a.transitTrail;
    else {const trail=a.transitTrail||[a.from];const seen=trail.indexOf(a.to);a.transitTrail=seen>=0?trail.slice(0,seen+1):[...trail,a.to];}
    if(a.to===m.via)m.via=null;
    const route=marchRoute(s,a,a.to);
    if(!route||route.length<2){if(city(s,a.to).owner!==a.owner){beginWithdrawal(s,a,[],true);return true;}log(s,`${factionsFor(s)[a.owner].name}军后续道路受阻，留驻${city(s,a.to).name}。`);delete a.operation;delete a.march;return false;}
    if(bypass){a.passRaid??={triggered:false};log(s,`${general(s,a)?.name??'部队'}穿过${city(s,a.to).name}，避开关口驻军继续行军。`);}
    a.from=route[0];a.to=route[1];a.progress=0;return true;
  }
  function armyDestination(a){return a.withdrawal?.route.at(-1)??a.march?.destination??a.support?.destination??a.to;}
  function passageProtected(a,b){return !!(a.withdrawal?.factions.includes(b.owner)||b.withdrawal?.factions.includes(a.owner));}
  function unitHostile(s,a,b){if(a.defense!==undefined&&bypassingPass(s,b,a)||b.defense!==undefined&&bypassingPass(s,a,b))return false;if((a.withdrawal&&b.defense!==undefined)||(b.withdrawal&&a.defense!==undefined))return false;return !allied(s,a.owner,b.owner)&&!passageProtected(a,b);}
  function withdrawalHomeRoute(s,from,owner){
    // After a former home falls, try a legal route from that endpoint, never new enemy intermediates.
    return s.cities.filter(c=>c.owner===owner).map(c=>{
      if(c.id===from)return [from];
      if(allied(s,owner,city(s,from).owner))return friendlyRoute(s,from,c.id,owner,true);
      return s.cities.filter(n=>allied(s,owner,n.owner)&&linked(from,n.id,s)).map(n=>friendlyRoute(s,n.id,c.id,owner,true)).filter(Boolean).map(r=>[from,...r]).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0];
    }).filter(Boolean).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0]||null;
  }
  function beginWithdrawal(s,a,factions,atCity=false){
    let trail=a.transitTrail||[a.from];
    if(atCity&&trail.at(-1)===a.to)trail=trail.slice(0,-1);
    let route=[a.to,...[...trail].reverse()];
    const home=route.findIndex((id,i)=>i>0&&city(s,id).owner===a.owner);
    if(home>=0)route=route.slice(0,home+1);
    const oldFrom=a.from;a.from=a.to;a.to=oldFrom;a.progress=atCity?0:1-a.progress;
    a.withdrawal={factions:[...new Set(factions)],route,leg:0};
    delete a.transitTrail;delete a.march;delete a.operation;delete a.support;
    a.camped=false;a.fighting=false;delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;
    log(s,`${factionsFor(s)[a.owner].name}军取消原军令，沿借道路线撤离；途中与原盟友互不交战。`);
  }
  function treatyEnded(s,pair){
    s.allianceRenewals??=[];for(const from of pair){const to=pair.find(id=>id!==from);if(!s.allianceRenewals.some(p=>p[0]===from&&p[1]===to))s.allianceRenewals.push([from,to]);}
    for(const a of s.armies){if(a.troops<=0||!pair.includes(a.owner))continue;
      const former=pair.find(f=>f!==a.owner);
      if(a.withdrawal){if(a.withdrawal.route.slice(a.withdrawal.leg).some(id=>city(s,id).owner===former)&&!a.withdrawal.factions.includes(former))a.withdrawal.factions.push(former);continue;}
      const entered=city(s,a.to).owner===former||(a.progress<1&&city(s,a.from).owner===former);
      if(entered)beginWithdrawal(s,a,[former]);
      // Future segments are calculated again upon arrival; no stale allied waypoint is used.
    }
  }
  function continueWithdrawal(s,a){
    if(!a.withdrawal)return false;
    const c=city(s,a.to),w=a.withdrawal;
    if(c.owner===a.owner){receiveArmy(s,a,c);delete a.withdrawal;return true;}
    if(!allied(s,a.owner,c.owner)&&!w.factions.includes(c.owner))return true;
    if(w.leg+2<w.route.length){w.leg++;a.from=w.route[w.leg];a.to=w.route[w.leg+1];a.progress=0;return true;}
    const route=withdrawalHomeRoute(s,c.id,a.owner);
    if(route?.length>1){w.route=route;w.leg=0;a.from=route[0];a.to=route[1];a.progress=0;}
    // No legal home remains: hold at the last endpoint without camping, healing or new orders.
    return true;
  }
  function routeDistance(s,route){return route.slice(1).reduce((n,id,i)=>{return n+roadDistance(route[i],id);},0);}
  function transferHero(s,heroId,to){return s.heroes.some(h=>h.id===heroId&&h.owner===playerFaction(s))&&startHeroTransfer(s,heroId,to);}
  function startHeroTransfer(s,heroId,to){
    const h=s.heroes.find(h=>h.id===heroId);if(s.ended||!h||!h.owner||!h.city||h.army||h.transfer||h.city===to)return false;
    const route=friendlyRoute(s,h.city,to,h.owner);if(!route||route.length<2)return false;
    dismissGovernor(s,h.id,true);h.transfer={route,leg:0,progress:0,destination:to,returning:false};h.city=null;cleanupSkillEvents(s);
    log(s,`${h.name}从${city(s,route[0]).name}调遣至${city(s,to).name}，预计${Math.ceil(routeDistance(s,route)/heroTransferSpeed(s,h))}秒，不携带兵力。`);return true;
  }
  function canStartTransfer(s,heroId,to){const h=s.heroes.find(h=>h.id===heroId);return !s.ended&&!!h&&!!h.owner&&!!h.city&&!h.army&&!h.transfer&&h.city!==to&&friendlyRoute(s,h.city,to,h.owner)?.length>=2;}
  function transferPosition(s,h){const t=h.transfer;if(!t)return null;const a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);return {x:a.x+(b.x-a.x)*t.progress,y:a.y+(b.y-a.y)*t.progress};}
  function heroTransferSpeed(s,h){return CONFIG.travelSpeed/(1-technologyBonus(s,h.owner,'transferTime'));}
  function transferRemaining(s,h){const t=h.transfer;if(!t)return 0;const a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);return (roadDistance(a.id,b.id)*(1-t.progress)+routeDistance(s,t.route.slice(t.leg+1)))/heroTransferSpeed(s,h);}
  function advanceTransfers(s,dt){for(const h of s.heroes){if(!h.transfer)continue;let distance=heroTransferSpeed(s,h)*dt;
    while(h.transfer&&distance>0){let t=h.transfer,a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);
      if(b.owner!==h.owner){
        if(a.owner===h.owner){h.transfer={route:[b.id,a.id],leg:0,progress:1-t.progress,destination:a.id,returning:true};log(s,`${h.name}的调遣路线受阻，正在返回${a.name}。`);t=h.transfer;[a,b]=[b,a];}
        else{const p=transferPosition(s,h),home=s.cities.filter(c=>c.owner===h.owner).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];h.transfer=null;h.city=home?.id??null;if(!home)loseFactionHome(s,h);log(s,`${h.name}行程两端失守，${home?'紧急撤回'+home.name:'转为在野'}。`);break;}
      }
      const length=roadDistance(a.id,b.id),left=length*(1-t.progress);
      if(distance<left){t.progress+=distance/length;break;}
      distance-=left;
      if(t.returning||b.id===t.destination){h.city=b.id;h.transfer=null;log(s,`${h.name}已${t.returning?'返回':'调遣抵达'}${b.name}。`);break;}
      const route=friendlyRoute(s,b.id,t.destination,h.owner);
      if(!route){h.city=b.id;h.transfer=null;log(s,`${h.name}后续路线中断，留驻${b.name}。`);break;}
      h.transfer={route,leg:0,progress:0,destination:t.destination,returning:false};
    }
  }}
  // Base ratings remain immutable; all combat and deputy comparisons use this view.
  const injuryPenaltyHeroIds=new Set(Object.entries(SKILLS.registry.bindings).filter(([,ids])=>ids.some(id=>SKILLS.registry.byId[id].rules.some(r=>r.effects.some(e=>e.stat==='injuryPenaltyImmunity')))).map(([id])=>id));
  const injuryPenaltyCache=new Map();
  function ignoresInjuryPenalty(h){if(!injuryPenaltyHeroIds.has(h.id))return false;let value=injuryPenaltyCache.get(h.id);if(value===undefined){const owner=h.owner??'unowned';value=EFFECTS.modify(0,'injuryPenaltyImmunity',EFFECTS.collect(SKILLS.registry,[{id:h.id,owner,roles:[]}],{hook:'attributes',owner}))>0;injuryPenaltyCache.set(h.id,value);}return value;}
  // Shared display/runtime calendar; playable saves still begin in January 208.
  function calendarDate(seconds,startYear=208,startMonth=1){const months=startYear*12+startMonth-1+Math.floor(seconds/CONFIG.calendarMonthSeconds);return {year:Math.floor(months/12),month:months%12+1};}
  const growthRuleCache={combatTime:new Map(),yearChanged:new Map(),factionDefeated:new Map()};
  function combatGrowthRules(h){const cached=growthRuleCache.combatTime.get(h.id);if(cached)return cached;const rows=(SKILLS.registry.bindings[h.id]||[]).flatMap(id=>(SKILLS.registry.byHook.combatTime[id]||[]).flatMap(r=>r.effects.filter(e=>e.handler==='combatGrowth').map(e=>({id,key:id+':'+r.id,r,e}))));growthRuleCache.combatTime.set(h.id,rows);return rows;}
  function validateCombatGrowth(s){for(const h of s.heroes)if(h.skillCombatGrowth!==undefined){
    if(!eventObject(h.skillCombatGrowth)||!Object.keys(h.skillCombatGrowth).length)throw Error('交战成长记录无效');
    const rules=combatGrowthRules(h);
    for(const [key,g] of Object.entries(h.skillCombatGrowth)){const rule=rules.find(r=>r.key===key);if(!rule||!eventObject(g)||!exactKeys(g,['clock','stacks'])||!Number.isFinite(g.clock)||g.clock<0||g.clock>=rule.r.trigger.every||!Number.isSafeInteger(g.stacks)||g.stacks<0||g.stacks>rule.e.maxStacks||g.stacks===rule.e.maxStacks&&g.clock!==0)throw Error('交战成长计数无效');}
  }}
  function advanceCombatGrowth(s,r,seconds){
    if(seconds<=0)return;const h=s.heroes.find(h=>h.id===r.heroId),e=r.rule.effects[0],period=r.rule.trigger.every;
    h.skillCombatGrowth??={};const g=h.skillCombatGrowth[r.skillId+':'+r.ruleId]??={clock:0,stacks:0};
    if(g.stacks>=e.maxStacks)return;
    g.clock+=seconds;const gained=Math.floor((g.clock+1e-9)/period);g.stacks=Math.min(e.maxStacks,g.stacks+gained);g.clock=g.stacks===e.maxStacks?0:Math.max(0,g.clock-gained*period);
  }
  function annualGrowthRules(h){const cached=growthRuleCache.yearChanged.get(h.id);if(cached)return cached;const rows=(SKILLS.registry.bindings[h.id]||[]).flatMap(id=>(SKILLS.registry.byHook.yearChanged[id]||[]).flatMap(r=>r.effects.filter(e=>e.handler==='yearGrowth').map(e=>({id,e}))));growthRuleCache.yearChanged.set(h.id,rows);return rows;}
  function syncAnnualGrowth(s){const year=calendarDate(s.time,s.startYear,s.startMonth).year;for(const h of s.heroes)for(const {id,e} of annualGrowthRules(h))if(year>=e.startYear){h.skillYears??={};h.skillYears[id]=Math.min(year,e.startYear+(e.maxYears??Infinity)-1);}}
  function validateAnnualGrowth(s){const year=calendarDate(s.time,s.startYear,s.startMonth).year;for(const h of s.heroes)if(h.skillYears!==undefined){if(!eventObject(h.skillYears)||!Object.keys(h.skillYears).length)throw Error('年度成长记录无效');const rules=annualGrowthRules(h);for(const [id,last] of Object.entries(h.skillYears)){const rule=rules.find(r=>r.id===id);if(!rule||!Number.isSafeInteger(last)||last<rule.e.startYear||last>year||rule.e.maxYears!==undefined&&last>=rule.e.startYear+rule.e.maxYears)throw Error('年度成长年份无效');}}syncAnnualGrowth(s);}
  function defeatGrowthRules(h){const cached=growthRuleCache.factionDefeated.get(h.id);if(cached)return cached;const rows=(SKILLS.registry.bindings[h.id]||[]).flatMap(id=>(SKILLS.registry.byHook.factionDefeated[id]||[]).flatMap(r=>r.effects.filter(e=>e.handler==='defeatGrowth').map(e=>({id,e}))));growthRuleCache.factionDefeated.set(h.id,rows);return rows;}
  function livingFactions(s){return new Set([...s.cities.map(c=>c.owner),...s.armies.filter(a=>a.troops>0).map(a=>a.owner)]);}
  function initializeDefeatGrowth(s){if(s.defeatedFactions===undefined&&s.heroes.some(h=>defeatGrowthRules(h).length)){const alive=livingFactions(s);s.defeatedFactions=Object.keys(factionsFor(s)).filter(id=>!alive.has(id));}}
  function settleFactionDefeats(s){
    initializeDefeatGrowth(s);const alive=livingFactions(s);
    for(const faction of Object.keys(factionsFor(s))){
      if(alive.has(faction))continue;
      if(!s.defeatedFactions){const fall=s.factionFall?.[faction];if(fall&&(fall.at===null||fall.at===undefined))scheduleFactionExiles(s,faction);continue;}
      if(s.defeatedFactions.includes(faction))continue;
      s.defeatedFactions.push(faction);
      for(const h of s.heroes)if(h.owner&&!allied(s,h.owner,faction))for(const {id} of defeatGrowthRules(h)){h.skillDefeats??={};const seen=h.skillDefeats[id]??=[];if(!seen.includes(faction))seen.push(faction);}
      scheduleFactionExiles(s,faction);
    }
  }
  function validateDefeatGrowth(s){const alive=livingFactions(s);if(s.defeatedFactions!==undefined&&(!Array.isArray(s.defeatedFactions)||new Set(s.defeatedFactions).size!==s.defeatedFactions.length||s.defeatedFactions.some(id=>!Object.hasOwn(factionsFor(s),id)||alive.has(id))))throw Error('势力灭亡记录无效');for(const h of s.heroes)if(h.skillDefeats!==undefined){if(!s.defeatedFactions||!eventObject(h.skillDefeats)||!Object.keys(h.skillDefeats).length)throw Error('灭国成长记录无效');const rules=defeatGrowthRules(h);for(const [id,seen] of Object.entries(h.skillDefeats))if(!rules.some(r=>r.id===id)||!Array.isArray(seen)||!seen.length||new Set(seen).size!==seen.length||seen.some(f=>!s.defeatedFactions.includes(f)))throw Error('灭国成长来源无效');}initializeDefeatGrowth(s);}
  function heroEffectiveStats(h){const out={...h};for(const {key,e} of combatGrowthRules(h))for(const [attribute,value] of Object.entries(e.attributes))out[attribute]+=(h.skillCombatGrowth?.[key]?.stacks??0)*value;for(const {id,e} of annualGrowthRules(h)){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));for(const [key,value] of Object.entries(e.attributes))out[key]+=years*value;}for(const {id,e} of defeatGrowthRules(h))for(const [key,value] of Object.entries(e.attributes))out[key]+=(h.skillDefeats?.[id]?.length??0)*value;if(h.injuryRemaining>0&&!ignoresInjuryPenalty(h)){out.command*=.9;out.might*=.8;}for(const [id,sites] of Object.entries(h.skillCareer??{})){const effect=SKILLS.registry.byId[id]?.effects.find(e=>e.handler==='careerGrowth');if(effect){out.command+=sites.length*effect.command;out.intelligence+=sites.length*effect.intelligence;}}return out;}
  // Commander selection only compares command; avoid cloning every hero for the other three attributes.
  function heroEffectiveCommand(h){
    let command=h.command;
    for(const {key,e} of combatGrowthRules(h))if(e.attributes.command)command+=(h.skillCombatGrowth?.[key]?.stacks??0)*e.attributes.command;
    for(const {id,e} of annualGrowthRules(h))if(e.attributes.command){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));command+=years*e.attributes.command;}
    for(const {id,e} of defeatGrowthRules(h))if(e.attributes.command)command+=(h.skillDefeats?.[id]?.length??0)*e.attributes.command;
    if(h.injuryRemaining>0&&!ignoresInjuryPenalty(h))command*=.9;
    for(const [id,sites] of Object.entries(h.skillCareer??{})){const effect=SKILLS.registry.byId[id]?.effects.find(e=>e.handler==='careerGrowth');if(effect)command+=sites.length*effect.command;}
    return command;
  }
  function injuryChance(gap){
    const anchors=[[-20,.001],[0,.003],[10,.01],[20,.016],[30,.022],[40,.035]];
    if(gap<=-20)return .001;
    for(let i=1;i<anchors.length;i++){const [x,y]=anchors[i],[prev,value]=anchors[i-1];if(gap<=x)return value+(y-value)*(gap-prev)/(x-prev);}
    return .035;
  }
  function injurySource(s,unit,opponent=combatOpponent(s,unit)){const stats=opponent?combatPairStats(s,unit,opponent)[0]:general(s,unit);return {hero:stats?.boost?.key==='might'?stats.boost.hero:stats?.id??null,might:stats?.might??30};}
  function battleInjuryRisk(s,target,heroId){
    if(!heroId||heroId!==(target.hero??general(s,target)?.id))return 0;
    let bonus=0;
    for(const u of s.armies){
      if(u.troops<=0||u!==target&&(!u.fighting||combatOpponent(s,u)!==target||!unitHostile(s,u,target)))continue;
      for(const row of u.skillEvents?.rules??[]){
        if(!row.battleBuff)continue;
        const rule=SKILLS.registry.byId[row.skillId]?.rules.find(r=>r.id===row.ruleId),effect=rule?.effects.find(e=>e.handler==='battlePackage');
        if(!effect?.injuryRisk)continue;
        const {sources,context}=skillContext(s,u,'attributes'),source=sources.find(h=>h.id===row.heroId);
        if(source&&EFFECTS.eligibleRule({...rule,hook:'attributes',condition:undefined},source,context))bonus+=effect.injuryRisk;
      }
    }
    return Math.min(1,bonus);
  }
  function injuryFrame(s){return {entries:new Map(),active:new Map(),wounded:new Set(s.heroes.filter(h=>h.injuryRemaining>0).map(h=>h.id))};}
  function injuryContact(s,frame,unit,seconds){
    if(!frame)return;
    const officers=unit.defense!==undefined?localHeroes(s,unit):s.heroes.filter(h=>[unit.hero,...unit.deputies||[]].includes(h.id));
    for(const h of officers)frame.active.set(h.id,Math.max(frame.active.get(h.id)||0,seconds));
    if(!frame.entries.has(unit))frame.entries.set(unit,{owner:unit.owner,seconds:0,...injurySource(s,unit),immune:immuneToNegative(s,unit)});
    const entry=frame.entries.get(unit);entry.seconds=Math.max(entry.seconds,seconds);entry.injuryRisk=battleInjuryRisk(s,unit,entry.hero);
  }
  function injuryDamage(s,frame,target,attacker,amount){
    if(frame&&amount>0){
      const recipient=injurySource(s,target,attacker).hero,commander=target.hero??general(s,target)?.id;
      const might=combatPairStats(s,attacker,target)[0]?.might??30,bonus=Math.min(1,skillValue(s,attacker,'attributes','injuryChanceBonus',0,{injuryTargetIsCommander:Number(!!recipient&&recipient===commander)}));
      if(target.injuryThreat==null||might>target.injuryThreat||might===target.injuryThreat&&bonus>(target.injuryBonus??0)){
        target.injuryThreat=might;if(bonus>0)target.injuryBonus=bonus;else delete target.injuryBonus;
        if([...s.cities,...s.armies].includes(attacker))target.injuryAttacker=attacker.id;else delete target.injuryAttacker;
      }
    }
  }
  function injuryInterceptor(s,unit,h){
    if(unit.defense!==undefined)return null;
    const commander=unit.hero??general(s,unit)?.id;
    if(h.id!==commander)return null;
    for(const e of skillEffects(s,unit,'injuryIntercept')){const dep=s.heroes.find(x=>x.id===e.sourceId);if(dep&&(unit.deputies??[]).includes(dep.id)&&!(dep.injuryRemaining>0)){if(e.modifiers?.length)applyModifierGrant(s,unit,e.sourceId,e.skillId,e.ruleId,e.modifiers,e.duration);return dep;}}
    return null;
  }
  function settleInjuries(s,frame,dt,random=()=>combatRandom(s)){
    // Snapshots prevent injuries or occupation in this round changing another roll.
    for(const [unit,e] of frame.entries){
      unit.injuryClock=(unit.injuryClock??0)+e.seconds;
      if(unit.injuryClock>=10){
        unit.injuryClock%=10;const threat=unit.injuryThreat,bonus=unit.injuryBonus??0,attacker=[...s.cities,...s.armies].find(u=>u.id===unit.injuryAttacker);unit.injuryThreat=null;delete unit.injuryBonus;delete unit.injuryAttacker;
        const h=s.heroes.find(h=>h.id===e.hero);
        if(h&&!(h.injuryRemaining>0)&&!e.immune&&threat!=null&&random()<Math.min(1,injuryChance(threat-e.might)+bonus+(e.injuryRisk??0))){
          commitOfficerInjury(s,unit,injuryInterceptor(s,unit,h)??h,attacker);
        }
      }
      if(unit.owner!==e.owner){unit.injuryClock=0;unit.injuryThreat=null;delete unit.injuryBonus;delete unit.injuryAttacker;}
    }
    for(const h of s.heroes)if(frame.wounded.has(h.id)&&h.injuryRemaining>0){
      h.injuryRemaining=Math.max(0,h.injuryRemaining-Math.max(0,dt-(frame.active.get(h.id)||0)));
      if(h.injuryRemaining===0)log(s,`${h.name}伤势痊愈。`);
    }
  }
  function commitOfficerInjury(s,unit,h,attacker=null){
    if(h.injuryRemaining>0)return false;
    h.injuryRemaining=120;
    // A captured/destroyed unit keeps its historical injury, but cannot grant effects to its new occupants.
    if(unit.owner===h.owner&&unit.troops>0){
      const candidates=eventCandidates(s,unit);
      const m=eventMemory(s,unit,false,candidates);if(m)for(const r of candidates)if(r.rule.hook==='officerInjured'&&eventEligible(s,unit,r,{injuredHeroId:h.id,commanderIsInjured:Number(unit.hero===h.id)})){
        if(commitSkillEvent(s,unit,r,null,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;
      }
      syncSkillStatuses(s,unit);
    }
    dispatchAllyInjury(s,unit,h.owner);
    if(attacker&&[...s.cities,...s.armies].includes(attacker)&&attacker.troops>0&&unit.owner===h.owner&&unit.troops>0&&unitHostile(s,attacker,unit)){
      const candidates=eventCandidates(s,attacker);
      const m=eventMemory(s,attacker,false,candidates);if(m)for(const r of candidates)if(r.rule.hook==='enemyInjured'&&eventEligible(s,attacker,r,{opponent:unit,injuredHeroId:h.id})){
        if(commitSkillEvent(s,attacker,r,unit,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;
      }
    }
    log(s,`${h.name}受伤：${ignoresInjuryPenalty(h)?'免除伤势属性减益':'武力降低20%、统率降低10%'}，累计脱战120秒恢复。`);
  }
  function validateInjuries(s){
    for(const h of s.heroes){if(s.version<10&&h.injuryRemaining===undefined)h.injuryRemaining=0;
      if(!Number.isFinite(h.injuryRemaining)||h.injuryRemaining<0||h.injuryRemaining>120)throw Error('伤势数据无效');}
    for(const u of [...s.cities,...s.armies]){
      if(s.version<10){if(u.injuryClock===undefined)u.injuryClock=0;if(u.injuryThreat===undefined)u.injuryThreat=null;}
      if(!Number.isFinite(u.injuryClock)||u.injuryClock<0||u.injuryClock>=10||!(u.injuryThreat===null||Number.isFinite(u.injuryThreat)&&u.injuryThreat>=0))throw Error('受伤判定进度无效');
      if(u.injuryBonus!==undefined&&(!Number.isFinite(u.injuryBonus)||u.injuryBonus<=0||u.injuryBonus>1||u.injuryThreat===null))throw Error('受伤概率记录无效');
      if(u.injuryAttacker!==undefined&&(typeof u.injuryAttacker!=='string'||!u.injuryAttacker||u.injuryThreat===null))throw Error('受伤来源记录无效');
      if(u.sortieTroops!==undefined&&(u.defense!==undefined||!Number.isFinite(u.sortieTroops)||u.sortieTroops<=0||u.overflowReturn))throw Error('出征初始兵力无效');
    }
  }
  function sortieHeroStats(h,unit){
    const base={...h};for(const g of unit.sortieAttributes||[])if(g.heroId===h.id){const rule=SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId);for(const e of rule?.effects??[])if(e.handler==='departureAttributes')for(const [key,value] of Object.entries(e.attributes))base[key]+=value;}return heroEffectiveStats(base);
  }
  function baseArmyCombatStats(s,unit){
    const original=s.heroes.find(h=>h.id===unit.hero),lead=original&&sortieHeroStats(original,unit);
    if(!lead)return councilCombatStats(s,unit,{name:'无主将部队',command:40,might:30,intelligence:30,politics:0,boost:null});
    const result={...lead,boost:null},keys=['command','might','intelligence'];
    const attributeEffects=skillEffects(s,unit,'attributes');
    const ignoreDeputies=EFFECTS.modify(0,'ignoreDeputyAttributes',attributeEffects)>0;
    const deputyRatio=EFFECTS.modify(.9,'deputyContributionRatio',attributeEffects);
    const lowest=Math.min(...keys.map(key=>lead[key]));let bestGain=0;
    for(const key of keys){if(lead[key]!==lowest)continue;
      for(const id of unit.deputies||[]){const deputy=s.heroes.find(h=>h.id===id);if(!deputy)continue;
        const value=heroEffectiveStats(deputy)[key]*deputyRatio,gain=value-lead[key];
        if(gain>bestGain){bestGain=gain;result.boost={key,hero:id,value};}
      }
    }
    if(ignoreDeputies||hasStatus(s,unit,'breakFormation')||isIsolated(s,unit))result.boost=null;
    if(result.boost)result[result.boost.key]=result.boost.value;
    for(const e of attributeEffects)if(e.handler==='officerContribution'&&!(ignoreDeputies&&unit.deputies?.includes(e.sourceId))){
      const source=s.heroes.find(h=>h.id===e.sourceId);
      for(const key of e.attributes||SKILLS.attributeKeys)result[key]+=source[key]*e.ratio;
    }
    return councilCombatStats(s,unit,result);
  }
  function general(s,unit){if(unit.defense!==undefined)return localHeroes(s,unit).map(heroEffectiveStats).sort((a,b)=>b.command-a.command)[0];return baseArmyCombatStats(s,unit);}
  function strategist(s,unit){if(unit.defense!==undefined)return localHeroes(s,unit).map(heroEffectiveStats).sort((a,b)=>b.intelligence-a.intelligence)[0];return baseArmyCombatStats(s,unit);}
  // Resolve both sides from pre-match values; mutually matching skills cannot recurse or grow.
  function combatPairStats(s,a,b){
    const left=general(s,a),right=general(s,b),high=Math.max(left?.might??30,right?.might??30);
    const match=(u,v)=>v&&skillValue(s,u,'attributes','matchOpponentMight',0)>0?{...v,might:high}:v;
    return [match(a,left),match(b,right)];
  }
  function combatOpponent(s,u){
    if(u.defense!==undefined)return besiegers(s,u).sort((a,b)=>combatModifiers(s,b).attack-combatModifiers(s,a).attack||a.id.localeCompare(b.id))[0]??null;
    if(u.fighting&&u.fieldTarget)return s.armies.find(a=>a.id===u.fieldTarget&&a.troops>0)??null;
    const c=u.progress>=1?city(s,u.to):null;return c&&unitHostile(s,u,c)?c:null;
  }
  function armyCombatStats(s,unit){const opponent=combatOpponent(s,unit);return opponent?combatPairStats(s,unit,opponent)[0]:baseArmyCombatStats(s,unit);}
  // Progressive weighting: up to 35 = 0x, 35..50 = .25x, 50..85 = 1x,
  // 85..90 = 1.1x, 90..95 = 1.3x, 95..100 = 1.5x, above 100 = 1.7x.
  // Only points in each tier get its multiplier.
  function weightedStat(value){return Math.max(0,value-35)*.25+Math.max(0,value-50)*.75+Math.max(0,value-85)*.1+Math.max(0,value-90)*.2+Math.max(0,value-95)*.2+Math.max(0,value-100)*.2;}
  // Command/might marginal weights: .25, 1.3, 1.6, 2.4, 3.2, 4.2, 4.3.
  // Intelligence keeps the original weightedStat curve.
  function combatWeightedStat(value){return weightedStat(value)+Math.max(0,value-50)*.3+Math.max(0,value-70)*.3+Math.max(0,value-85)*.7+Math.max(0,value-90)*.6+Math.max(0,value-95)*.8-Math.max(0,value-100)*.1;}
  function commandReduction(value){const command=combatWeightedStat(value),elite=Math.max(0,Math.min(value,90)-80)*.0015+Math.max(0,Math.min(value,100)-90)*.002+Math.max(0,Math.min(value,110)-100)*.0025;return Math.min(.6,command*.0018+elite);}
  function modifiers(h,mightFactor=1){const commandValue=h?h.command:40,command=combatWeightedStat(commandValue),might=combatWeightedStat(h?h.might:30);return {attack:1+command*.00225+might*.0009*mightFactor,reduction:commandReduction(commandValue)};}
  function combatModifiers(s,u,stats=general(s,u)){return modifiers(stats,skillValue(s,u,'attributes','mightAttack',1));}
  // Eased low-gap anchors (5: 0%, 10: 5%, 20: 15%), then a saturating Hill curve.
  function gapCriticalChance(gap){
    if(gap<=5)return 0;
    const ease=t=>t*t*(3-2*t);
    if(gap<=10)return .05*ease((gap-5)/5);
    if(gap<=20)return .05+.1*ease((gap-10)/10);
    return .5/(1+(7/3)*Math.pow(15/(gap-5),3));
  }
  function criticalChance(intelligence,opponentIntelligence){return Math.min(.5,gapCriticalChance(intelligence-opponentIntelligence)+(intelligence>=100?.05:0));}
  function defensePenetration(h){return Math.min(.5,weightedStat(h?.intelligence??30)/weightedStat(100)*.25);}
  function combatRandom(s){s.rngState=(Math.imul(1664525,s.rngState??123456789)+1013904223)>>>0;return s.rngState/4294967296;}
  // City capacity skills depend only on owner, ruler, governor, stationed heroes and
  // completed research for the whole tick, so one lookup serves every production/AI query.
  let tickCityCapacity=null;
  function cityCapacityEntry(c,s){
    if(!tickCityCapacity||!s)return null;
    const ruler=c.owner?factionRuler(s,c.owner)?.id??'':null,tech=c.owner?s.research?.[c.owner]?.completed?.length??0:0,
      // Residents can only change capacity through their own capacity rules, so owners without any skip the scan.
      residents=c.owner&&ownerProvidesHook(s,c.owner,'capacity')?localHeroes(s,c):EMPTY_HEROES;
    let e=tickCityCapacity.get(c);
    if(e&&e.owner===c.owner&&e.governor===c.governor&&e.ruler===ruler&&e.tech===tech&&e.residents.length===residents.length){
      let same=true;for(let i=0;i<residents.length;i++)if(e.residents[i]!==residents[i]){same=false;break;}
      if(same)return e;
    }
    tickCityCapacity.set(c,e={owner:c.owner,governor:c.governor,ruler,tech,residents});
    return e;
  }
  // Every city capacity stat reads the same rule rows; one collected list per tick serves them all.
  function cityCapacityEffects(c,s){
    const e=cityCapacityEntry(c,s);
    if(!e)return skillEffects(s,c,'capacity');
    return e.effects??(e.effects=skillEffects(s,c,'capacity'));
  }
  function cityMaxDurability(c,s){
    if(!s)return c.maxDurability;
    const e=cityCapacityEntry(c,s);
    if(e&&e.maxDurability!==undefined)return e.maxDurability;
    const value=EFFECTS.modify(c.maxDurability*(1+technologyBonus(s,c.owner,'durability')),'maxDurability',cityCapacityEffects(c,s));
    if(e)e.maxDurability=value;
    return value;
  }
  function cityDefense(c,s){return c.defense*Math.max(0,Math.min(1,c.durability/cityMaxDurability(c,s)));}
  // Each individual damage event gets its own roll against that target's commander.
  function moraleMultiplier(value=100){
    if(value>105)return 1.1;
    if(value>=90)return 1;
    if(value>=80)return .9;
    if(value>=70)return .8;
    if(value>=60)return .7;
    return .6;
  }
  function advanceMorale(s,unit,opponent,seconds,attackers=0){
    const [ours,theirs]=combatPairStats(s,unit,opponent),weaker=combatModifiers(s,unit,ours).attack<combatModifiers(s,opponent,theirs).attack;
    const progress=(unit.moraleClock??0)+seconds*skillValue(s,unit,'morale','moraleLoss',combatMoraleLossRate(s,unit,attackers))/(weaker?2:3),loss=Math.floor(progress+1e-9);
    unit.morale=Math.max(moraleFloor(s,unit),(unit.morale??100)-loss);
    unit.moraleClock=Math.max(0,progress-loss);advanceMoraleThresholds(s,unit);
  }
  // Incoming enemies only contribute after arrival, using pre-casualty strength.
  function advanceSurroundedMorale(s,unit,opponent,seconds,incoming){
    const eligible=incoming.filter(e=>e.a.troops>=150&&unitHostile(s,e.a,unit)&&canAttack(s,e.a));
    const cuts=[...new Set([0,seconds,...eligible.map(e=>Math.max(0,seconds-e.seconds))])].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const start=cuts[i-1],end=cuts[i],count=eligible.filter(e=>seconds-e.seconds<=start+1e-9).length;
      advanceMorale(s,unit,opponent,end-start,count);
    }
  }
  function mergeMorale(city,army){
    const total=city.troops+army.troops;
    city.morale=total>0?((city.morale??100)*city.troops+(army.morale??100)*army.troops)/total:100;
  }
  function battleTerrain(attacker,defender){
    if(attacker.defense!==undefined||defender.defense!==undefined)return null;
    const same=attacker.from===defender.from&&attacker.to===defender.to;
    const opposite=attacker.from===defender.to&&attacker.to===defender.from;
    return (same||opposite)?WORLD.travel(attacker.from,attacker.to):null;
  }
  function troopBaseDamage(troops){const n=Math.max(0,Math.min(troops,700));const base=n<=400?10*Math.pow(n/400,.78):10+Math.min(n-400,100)*.015+Math.min(Math.max(n-500,0),100)*.02+Math.max(n-600,0)*.025;return base*CONFIG.battleDamagePace;}
  function attackSeesThrough(s,a,b){return hasStatus(s,a,'seeThrough')||skillValue(s,a,'damage','seeThroughAttack',0,{damageKind:'normal',opponent:b})>0;}
  // Unit block is independent of armor reduction and movement terrain restrictions.
  function normalBlockChance(unit){
    if(!(unit?.troops>0))return 0;
    return Math.max(0,Math.min(1,PERSISTED_UNITS.reduce((chance,type)=>chance+(type.effects.blockChance??0)*Math.max(0,unit[type.countField]??0)/unit.troops,0)));
  }
  // Harassment affects normal attacks targeting this unit; no persistent debuff.
  function normalMissChance(unit){
    if(!(unit?.troops>0))return 0;
    return Math.max(0,Math.min(1,PERSISTED_UNITS.reduce((chance,type)=>chance+(type.effects.missChance??0)*Math.max(0,unit[type.countField]??0)/unit.troops,0)));
  }
  function attackDamage(s,attacker,defender,defense,roll,extra=true,ambush=false,charge=false,attackTroopCap=Infinity){
    if(!canAttack(s,attacker))return {amount:0,critical:false};
    const realDefender=defender;
    if(attackSeesThrough(s,attacker,defender))defender={...defender,statuses:(defender.statuses||[]).filter(e=>e.negative||!selfStatus(s,defender,e))};
    const piercing=hasStatus(s,attacker,'pierce');
    const [ha,hd]=combatPairStats(s,attacker,defender),ma=combatModifiers(s,attacker,ha),md=combatModifiers(s,defender,hd);
    const ia=strategist(s,attacker),id=strategist(s,defender);
    const chance=Math.min(1,skillValue(s,attacker,'damage','criticalChance',criticalChance(ia?.intelligence??30,id?.intelligence??30),{damageKind:'normal',opponent:realDefender}));
    const critical=ambush||chance>0&&roll()<chance;
    const terrain=battleTerrain(attacker,defender);
    const context={terrainId:terrain?.terrainId??null,waterType:terrain?.waterType??'none',terrainTags:terrain?.terrainTags??[],battle:attacker.defense!==undefined||defender.defense!==undefined?'siege':'field',targetKind:defender.defense!==undefined?'city':'army',damageKind:'normal'};
    const wallIgnore=defender.defense!==undefined?Math.max(0,Math.min(1,skillValue(s,attacker,'damage','wallReductionIgnore',0,{...context,opponent:realDefender}))):0;
    const effectiveDefense=piercing?0:defense*(1-defensePenetration(ia))*(1-wallIgnore);
    const base=troopBaseDamage(Math.min(attacker.troops,attackTroopCap))*ma.attack*(piercing?1:1-md.reduction*(hasStatus(s,defender,'stripArmor')?.5:1))*(1-effectiveDefense)*(critical?CONFIG.criticalDamageMultiplier:1);
    const chargeFactor=charge?1+(attachmentEffects(attacker,terrain,s).charge-1)*skillValue(s,attacker,'damage','chargeBonus',1,context):1;
    const prepared=preparedStrikes(s,attacker,realDefender,context);
    const assaultBonus=defender.defense!==undefined&&s.factionTechnologyProfiles?.[attacker.owner]==='sunjian'&&hasFactionTechnology(s,attacker.owner,'sj_xiandeng')&&attacker.to===defender.id?.12:0;
    const timedAttack=factionWindow(s,attacker.owner,'sj_pobai','sjGloryAt')?.05:0;
    const veteranAttack=sunjianVeteranAttack(s,attacker.owner),bannerAttack=attacker.banner==='dy_might'?1.08:1;
    const outgoing=EFFECTS.modify(base*chargeFactor*attachmentEffects(attacker,terrain,s).attack*(1+technologyBonus(s,attacker.owner,'attack')+timedAttack+veteranAttack)*(1+assaultBonus)*(attacker.sjRaidBonus?1.04:1)*bannerAttack,'damageDealt',[...skillEffects(s,attacker,'damage',{...context,opponent:defender,mightGap:(ha?.might??30)-(hd?.might??30)}),...prepared.map(r=>({kind:'modifier',stat:'damageDealt',operation:'percent',value:r.effect.damageBonus,sourceId:r.heroId,skillId:r.skillId}))]);
    const incomingEffects=skillEffects(s,defender,'damage',{...context,opponent:attacker}).filter(e=>!piercing||e.value>=0);
    const chargeGuards=incomingEffects.filter(e=>e.stat==='chargeDamageTaken').map(e=>({...e,stat:'damageTaken'}));
    // Rank charge-only skill reductions together with ordinary reductions on the extra component.
    const received=chargeFactor>1&&chargeGuards.length?EFFECTS.modify(outgoing/chargeFactor,'damageTaken',incomingEffects)+EFFECTS.modify(outgoing-outgoing/chargeFactor,'damageTaken',[...incomingEffects,...chargeGuards]):EFFECTS.modify(outgoing,'damageTaken',incomingEffects);
    const attachments=attachmentEffects(defender,terrain,s),ignoreShield=Math.max(0,Math.min(1,skillValue(s,attacker,'damage','shieldReductionIgnore',0,{...context,opponent:realDefender})));
    const attachmentTaken=piercing?1+attachments.vulnerability:attachments.taken+(ignoreShield>0?(attachmentEffects({...defender,shields:0},terrain,s).taken-attachments.taken)*ignoreShield:0);
    const adjusted=received*attachmentTaken*(realDefender.banner==='dy_might'?.95:1)*(hasStatus(s,attacker,'panic')?.9:1)*(hasStatus(s,attacker,'weakness')?.8:1)*(hasStatus(s,attacker,'inspired')?1.1:1)*(hasStatus(s,attacker,'berserk')?1.25:1)*statusTaken(s,defender,false,piercing,context.battle==='field');
    const morale=moraleMultiplier(attacker.morale),moraleFactor=morale<1&&hasStatus(s,attacker,'cowardice')?1-2*(1-morale):morale;
    const rawTerrainDamage=(terrain&&(hasStatus(s,attacker,'waterCombat')||skillValue(s,attacker,'damage','waterDamageImmunity',0,context)>0)?WORLD.terrainTypes[terrain.terrainId].damage:(terrain?.damageFactor??1))/(terrain&&isMountain(terrain.terrainId)&&skillValue(s,attacker,'movement','mountainPenaltyImmunity',0,{terrainId:terrain.terrainId})>0?WORLD.terrainTypes[terrain.terrainId].damage:1);
    const terrainDamage=skillValue(s,attacker,'damage','terrainDamage',rawTerrainDamage,context);
    const entrenched=terrain&&isMountain(terrain.terrainId)&&hasStatus(s,defender,'holdTerrain')&&!piercing&&s.armies.filter(a=>a.fighting&&a.fieldTarget===defender.id&&!allied(s,a.owner,defender.owner)&&battleTerrain(a,realDefender)&&nearbyArmies(a,realDefender)).length>=2;
    let amount=Math.min(defender.troops,Math.max(1,Math.round(adjusted*(context.battle==='field'&&attacker.troops>300&&hasStatus(s,attacker,'yellowHeaven')?1.2:1)*(1+.03*(namedStatus(s,attacker,'fervor')?.targetId===realDefender.id?(namedStatus(s,attacker,'fervor')?.stacks??0):0))*(1+.1*Math.min(3,Math.floor((namedStatus(s,attacker,'chargeUp')?.idle??0)/5)))*terrainDamage*(entrenched?.85:1)*(ambush?1.4:1)*moraleFactor*(namedStatus(s,attacker,'lastStand')?.damageUntil>s.time?1.15:1))));
    const attempted=amount>0,missChance=normalMissChance(realDefender),missed=attempted&&missChance>0&&roll()<missChance;
    const blockChance=normalBlockChance(realDefender),blocked=attempted&&!missed&&blockChance>0&&roll()<blockChance;
    if(missed||blocked)amount=0;
    if(extra&&attempted&&hasStatus(s,attacker,'doubleStrike')&&roll()<.2)amount=Math.min(defender.troops,amount+attackDamage(s,attacker,defender,defense,roll,false,false,false,attackTroopCap).amount);
    return {amount,critical,prepared,blocked,missed,mightGap:(ha?.might??30)-(hd?.might??30)};
  }
  function losses(s,a,b,defA=0,defB=0,roll=()=>combatRandom(s)){
    const hitA=attackDamage(s,a,b,defB,roll),hitB=attackDamage(s,b,a,defA,roll);
    return {a:hitB.amount,b:hitA.amount,critA:hitA.critical,critB:hitB.critical};
  }
  function siegeCounterattackFactor(attackerCount){return Math.max(CONFIG.siegeCounterattackMinimum,1-CONFIG.siegeCounterattackPerExtraArmy*Math.max(0,attackerCount-1));}
  function send(s,from,to,ratio,heroId,deputyIds=[],attachment=null,direct=false,councilSelections=[],finalTarget=to){
    const a=city(s,from),b=city(s,to),finalCity=city(s,finalTarget);
    if(s.ended||!a||!b||!finalCity||!Number.isFinite(ratio)||ratio<0||!Array.isArray(deputyIds)||deputyIds.length>1||new Set(deputyIds).size!==deputyIds.length)return false;
    if(ratio===0){if(deputyIds.length||!Array.isArray(councilSelections)||councilSelections.length)return false;const h=s.heroes.find(h=>h.id===heroId&&h.city===from);return !!h&&transferHero(s,heroId,to);}
    const order=previewExpedition(s,from,ratio,heroId,attachment,deputyIds,councilSelections);if(!order.ok)return false;const n=order.troops;
    const route=direct?(linked(from,to,s)?[from,to]:null):armyRoute(s,from,to,a.owner,{owner:a.owner,hero:heroId,deputies:deputyIds,troops:n});
    if(!route||!canDispatchTo(s,a.owner,b.owner)||!canDispatchTo(s,a.owner,finalCity.owner))return false;
    const available=id=>s.heroes.find(h=>h.id===id&&h.city===from&&h.owner===a.owner&&!h.army&&!h.transfer);
    const h=heroId?available(heroId):null;
    if((heroId&&!h)||(!h&&deputyIds.length)||deputyIds.includes(heroId))return false;
    const deputies=deputyIds.map(available);if(deputies.some(h=>!h))return false;
    const councils=quoteDepartureCouncils(s,from,heroId,deputyIds,councilSelections);if(!councils.ok)return false;
    relationBehavior(s);
    const army={...emptyModern(),...Object.fromEntries(modernKinds.map(k=>[k,order[k]])),veterans:order.veterans,elites:order.elites,woundedVeterans:0,woundedElites:0,id:'a'+s.nextArmy++,owner:a.owner,from,to:route[1],march:{origin:from,destination:to,via:null},progress:0,troops:n,hero:h?h.id:null,deputies:[...deputyIds],morale:Math.max(0,Math.min(110,(a.morale??100)+specialUnitMorale(s,a.owner,order))),moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,fighting:false,camped:false,campClock:0,overflowReturn:false};
    if(s.factionTechnologyProfiles?.[a.owner]==='sunjian'&&factionWindow(s,a.owner,'sj_twoCities','sjTwoAt',600))army.sjRaidBonus=true;
    commitCityDepartureGrants(s,army,a,finalCity);
    recordFactionAttack(s,a.owner,b.owner);
    payFactionMoney(s,a,order.moneyCost);for(const k of modernKinds)a[k]=Math.max(0,(a[k]??0)-order.carried[k]);a.veterans=Math.max(0,(a.veterans??0)-order.carriedVeterans);a.elites=Math.max(0,(a.elites??0)-order.carriedElites);a.troops-=n;a.grain-=order.cost;
    for(const officer of [h,...deputies].filter(Boolean)){dismissGovernor(s,officer.id,true);officer.city=null;officer.army=army.id;}
    enforceProtections(s,army);s.armies.push(army);departureSkillEffects(s,army);commitDepartureCouncils(s,army,councils.plans);eventMemory(s,army);advanceMoraleThresholds(s,army,true);compressDispatchBan(s,a.owner,finalCity.owner);cleanupSkillEvents(s);
    log(s,`${factionsFor(s)[a.owner].name}军从${a.name}出兵${n}，${h?h.name+'率军':'无将领军'}${deputies.length?'，副将'+deputies.map(h=>h.name).join('、')+'随行':''}前往${finalCity.name}。`);
    return true;
  }
  // Optional in v20 saves: only defeated officers carry a pending return.
  function nearestRetreatCity(s,owner,position,excludedCity=null){
    const distance=typeof position==='string'?new Map([[position,0]]):new Map([
      [position.from,roadDistance(position.from,position.to)*position.progress],
      [position.to,roadDistance(position.from,position.to)*(1-position.progress)]
    ]),pending=new Set(s.cities.map(c=>c.id));
    // Defeated officers escape alone; ownership does not block this distance estimate.
    while(pending.size){
      const id=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity)||a.localeCompare(b))[0];
      if(!distance.has(id))break;
      pending.delete(id);const c=city(s,id);
      if(c.owner===owner&&id!==excludedCity)return {destination:id,seconds:Math.max(CONFIG.defeatReturnMinimum,distance.get(id)/CONFIG.travelSpeed)};
      for(const next of pending)if(linked(id,next,s)){
        const d=distance.get(id)+roadDistance(id,next);
        if(d<(distance.get(next)??Infinity))distance.set(next,d);
      }
    }
    return {destination:null,seconds:CONFIG.defeatReturnHomelessDelay};
  }
  function retreatHero(s,h,position,excludedCity=null){
    dismissGovernor(s,h.id);
    const result=nearestRetreatCity(s,h.owner,position,excludedCity);
    h.city=null;h.army=null;h.transfer=null;
    h.retreat={readyAt:s.time+result.seconds,destination:result.destination};
    log(s,`${h.name}败退，预计${Math.ceil(result.seconds)}游戏秒后${result.destination?'返回'+city(s,result.destination).name:'重新寻找归宿'}。`);
  }
  function completeRetreats(s){for(const h of s.heroes){
    if(!h.retreat||h.retreat.readyAt>s.time)continue;
    const preferred=city(s,h.retreat.destination);
    if(preferred&&preferred.owner!==h.owner){
      const next=nearestRetreatCity(s,h.owner,preferred.id);
      if(next.destination){h.retreat={readyAt:s.time+next.seconds,destination:next.destination};log(s,`${h.name}归队目的地失守，转赴${city(s,next.destination).name}，尚需${Math.ceil(next.seconds)}秒。`);continue;}
    }
    const home=preferred?.owner===h.owner?preferred:!preferred?s.cities.find(c=>c.owner===h.owner):null;
    delete h.retreat;h.city=home?.id??null;if(!home)loseFactionHome(s,h);
    log(s,`${h.name}${home?'败退归来，抵达'+home.name:'无城可归，等待在故地现身'}。`);
  }}
  // The last city a faction lost fixes where its officers resurface after extinction.
  function recordFactionFall(s,owner,cityId){
    if(!owner||!city(s,cityId))return;
    if(!s.factionFall)s.factionFall={};
    s.factionFall[owner]={cityId,at:s.factionFall[owner]?.at??null};
  }
  function scheduleHeroExile(s,h,faction){
    const fall=s.factionFall?.[faction];if(!fall||!city(s,fall.cityId))return false;
    if(fall.at===null||fall.at===undefined)fall.at=s.time;
    dismissGovernor(s,h.id,true);
    h.owner=null;h.city=null;h.army=null;h.transfer=null;delete h.retreat;delete h.exileFrom;
    // Random delay measured from the faction's extinction; the city never changes.
    h.exile={readyAt:Math.max(s.time,fall.at+Math.floor(combatRandom(s)*(CONFIG.defeatExileWindow+1))),city:fall.cityId};
    return true;
  }
  function loseFactionHome(s,h){
    const former=h.owner;h.owner=null;if(!former)return;
    h.exileFrom=former;
    if(!livingFactions(s).has(former))scheduleHeroExile(s,h,former);
  }
  function scheduleFactionExiles(s,faction){
    const fall=s.factionFall?.[faction];if(!fall||!city(s,fall.cityId))return;
    if(fall.at===null||fall.at===undefined)fall.at=s.time;
    const members=s.heroes.filter(h=>h.owner===faction||h.exileFrom===faction);
    if(!members.length)return;
    for(const h of members)scheduleHeroExile(s,h,faction);
    log(s,`${factionsFor(s)[faction].name}势力灭亡，残余武将将在半年内陆续在${city(s,fall.cityId).name}现身。`);
  }
  function advanceExiles(s){
    for(const h of s.heroes){
      const e=h.exile;if(!e||e.readyAt>s.time)continue;
      delete h.exile;const c=city(s,e.city);if(!c){h.city=null;continue;}
      const startYear=s.startYear??208,startMonth=s.startMonth??1,date=calendarDate(s.time,startYear,startMonth);
      h.owner=null;h.city=c.id;h.army=null;h.transfer=null;delete h.retreat;
      h.arrival={additionalRecruiters:[],...(h.arrival??{}),status:'available',year:date.year,month:date.month,city:c.id,
        availableAt:Math.max(0,(date.year*12+date.month-1-(startYear*12+startMonth-1))*ROSTER_MONTH_SECONDS)};
      log(s,`${h.name}在${c.name}现身，成为在野武将。`);
    }
  }
  function validateExiles(s){
    if(s.factionFall!==undefined){
      if(!relationObject(s.factionFall))throw Error('势力覆灭地点无效');
      for(const [faction,fall] of Object.entries(s.factionFall))
        if(!Object.hasOwn(factionsFor(s),faction)||!relationObject(fall)||Object.keys(fall).some(k=>k!=='cityId'&&k!=='at')||!city(s,fall.cityId)||(fall.at!==null&&fall.at!==undefined&&(!Number.isFinite(fall.at)||fall.at<0||fall.at>s.time)))throw Error('势力覆灭地点无效');
    }
    for(const h of s.heroes){
      if(h.exileFrom!==undefined&&(h.owner!==null||!Object.hasOwn(factionsFor(s),h.exileFrom)))throw Error('武将流亡来源无效');
      if(h.exile!==undefined){
        const e=h.exile;
        if(!relationObject(e)||Object.keys(e).some(k=>k!=='readyAt'&&k!=='city')||!Number.isFinite(e.readyAt)||e.readyAt<0||!city(s,e.city)||h.owner!==null||h.city!==null||h.army!==null||h.transfer!==null||h.retreat!==undefined)throw Error('武将流亡数据无效');
      }
    }
  }
  function validateRetreats(s){for(const h of s.heroes){
    if(h.retreat===undefined)continue;
    const r=h.retreat;
    if(!r||typeof r!=='object'||Array.isArray(r)||!h.owner||h.city!==null||h.army!==null||h.transfer!==null||!Number.isFinite(r.readyAt)||r.readyAt<0||(r.destination!==null&&!city(s,r.destination)))throw Error('武将败退数据无效');
  }}
  function release(s,army,destination){delete army.sallyHome;delete army.cityDepartureGrants;delete army.councilTasks;delete army.councilAttributes;delete army.councilModifiers;if(army.skillExpedition&&army.statuses)army.statuses=army.statuses.filter(e=>e.skillModifier?.skillId!==army.skillExpedition.skillId||e.sourceHeroId!==army.skillExpedition.heroId);delete army.skillExpedition;if(army.statuses)army.statuses=army.statuses.filter(e=>!['sortieEnd','unitEnd'].includes(e.until)&&!e.councilHeroId);for(const h of s.heroes)if(h.councilArmy===army.id||h.councilArmies?.includes(army.id))saveCouncilAssignments(h,[...(h.councilArmies??[]),...(h.councilArmy?[h.councilArmy]:[])].filter(id=>id!==army.id));if(destination){for(const key of specialistPairs.map(p=>p[1]))destination[key]=(destination[key]??0)+(army[key]??0);destination.wounded=(destination.wounded??0)+(army.wounded??0);}for(const k of modernKinds)army[specialistPairs.find(p=>p[0]===k)[1]]=0;army.wounded=0;army.woundedVeterans=0;army.woundedElites=0;army.woundedClock=0;if(destination&&army.deferredLoss?.length){destination.deferredLoss=[...(destination.deferredLoss||[]),...army.deferredLoss.map(d=>({...d}))];delete army.deferredLoss;}for(const h of s.heroes.filter(h=>h.army===army.id)){
    if(!destination){retreatHero(s,h,army);continue;}
    h.army=null;const fallback=s.cities.find(c=>c.owner===h.owner);
    h.city=destination&&destination.owner===h.owner?destination.id:fallback?fallback.id:null;if(!h.city)loseFactionHome(s,h);
  }delete army.sortieAttributes;delete army.skillCastUses;delete army.sortieTroops;delete army.passRaid;delete army.cargo;delete army.skillEvents;cleanupSkillEvents(s);}
  function receiveArmy(s,a,c,captured=false){
    delete a.transitTrail;
    if(a.redirectMark){healWounded(s,a,Math.max(1,a.wounded*a.redirectMark.woundedRatio));delete a.redirectMark;}
    if(a.cargo){const received=addCityGrain(c,a.cargo.grain,s);a.cargo.grain=0;if(received>0)log(s,`${c.name}接收随军粮货${Number(received.toFixed(2))}粮。`);}
    const total=a.troops,arrivingWounded=a.wounded??0,accepted=Math.min(total,Math.max(0,cityCapacity(c)-c.troops)),excess=total-accepted;
    const homecoming=a.march?.origin===c.id&&!captured;
    const returning=a.overflowReturn===true||!!a.withdrawal,requestedHome=a.march?.origin??a.support?.rally??a.from,origin=friendlyRoute(s,c.id,requestedHome,a.owner,true)?.length>1?requestedHome:a.from,returnRoute=friendlyRoute(s,c.id,origin,a.owner,true);
    for(const k of modernKinds){const count=(a[k]??0)*accepted/total;c[k]=(c[k]??0)+count;a[k]=Math.max(0,(a[k]??0)-count);}
    const acceptedVeterans=(a.veterans??0)*accepted/total,acceptedElites=(a.elites??0)*accepted/total;
    c.veterans=(c.veterans??0)+acceptedVeterans;c.elites=(c.elites??0)+acceptedElites;
    a.veterans=Math.max(0,(a.veterans??0)-acceptedVeterans);a.elites=Math.max(0,(a.elites??0)-acceptedElites);
    const debts=a.deferredLoss||[];
    const scaledDebts=fraction=>debts.map(d=>({...d,amount:d.amount*fraction,paid:d.paid*fraction}));
    if(accepted>0){if(captured){c.morale=a.morale;c.moraleClock=a.moraleClock;}else mergeMorale(c,{...a,troops:accepted});c.troops+=accepted;}
    if(accepted>0&&!captured&&a.owner===c.owner)dispatchReinforcementReceived(s,c);
    // Officers and wounded settle in the destination; a full return has no garrison effect.
    if(!returning||accepted>0||a.withdrawal){
      const arrivalGrain=addCityGrain(c,skillValue(s,a,'arrival','arrivalGrain',(accepted+arrivingWounded)*CONFIG.arrivalGrainPerPerson),s);
      if(debts.length&&accepted>0)a.deferredLoss=scaledDebts(accepted/total);else delete a.deferredLoss;
      release(s,a,c);demobilizeGarrison(s,c);const arrivalMoney=addCityMoney(c,(accepted+arrivingWounded)*CONFIG.arrivalMoneyPerPerson,s);
      if(arrivalGrain>0||arrivalMoney>0)log(s,`${c.name}接收入城部队，补入${Number(arrivalGrain.toFixed(2))}粮、${Number(arrivalMoney.toFixed(2))}钱（含伤兵）。`);
      enforceProtections(s,c);advanceCityThresholds(s,c);
    }else{delete a.deferredLoss;for(const k of specialistPairs.map(p=>p[1]))a[k]=0;a.wounded=0;a.woundedVeterans=0;a.woundedElites=0;a.woundedClock=0;}
    if(excess>0&&!returning&&!homecoming){
      a.troops=excess;a.hero=null;a.deputies=[];a.from=c.id;a.to=returnRoute?.[1]??origin;a.progress=0;
      if(returnRoute?.length>2)a.march={origin:c.id,destination:origin,via:null};else delete a.march;delete a.operation;
      a.fighting=false;a.camped=false;a.campClock=0;a.overflowReturn=true;
      delete a.support;delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;
      if(debts.length)a.deferredLoss=scaledDebts(excess/total);else delete a.deferredLoss;
      log(s,`${c.name}容纳${accepted.toFixed(0)}名援军，超出容量的${excess.toFixed(0)}人无将原路返回${city(s,origin).name}；随军武将留城。`);
    }else{
      a.troops=0;for(const k of modernKinds)a[k]=0;a.veterans=0;a.elites=0;a.arrived=true;
      if(accepted>0&&!captured)log(s,`${factionsFor(s)[a.owner].name}军抵达${c.name}，补入${accepted.toFixed(0)}人${(returning||homecoming)&&excess>0?'，超出容量部分解散':''}。`);
    }
  }
  function recruitEnvoys(s,owner=playerFaction(s)){return s?.kind==='scenario-roster'?[]:s.heroes.filter(h=>h.owner===owner&&h.city&&!h.army&&!h.transfer&&!h.retreat&&city(s,h.city)?.owner===owner);}
  function factionRecruitQuote(s,owner,id,cityId,envoyId=null,needsToken=true){
    if(s?.kind==='scenario-roster')return {ok:false,reason:'mode',chance:0};
    const h=s.heroes.find(h=>h.id===id),c=city(s,cityId),envoys=recruitEnvoys(s,owner),envoy=envoys.find(h=>h.id===(envoyId??envoys.slice().sort((a,b)=>b.intelligence-a.intelligence)[0]?.id));
    if(s.ended||!owner||!h||h.owner||!c||!envoy||needsToken&&s.tokens<1)return {ok:false,reason:needsToken&&s.tokens<1?'token':!envoy?'envoy':'unavailable',chance:0};
    if(h.arrival&&(h.arrival.status!=='available'||h.city!==c.id||h.arrival.availableAt>s.time))return {ok:false,reason:'unavailable',chance:0};
    const own=c.owner===owner,enemy=c.owner!==null&&!allied(s,owner,c.owner),dragon=(SKILLS.registry.bindings[envoy.id]||[]).includes('xu.jianlong'),adjacentEnemy=dragon&&enemy&&s.cities.some(home=>home.owner===owner&&linked(home.id,c.id,s));
    if(!own&&!adjacentEnemy&&!h.arrival?.additionalRecruiters?.includes(owner))return {ok:false,reason:'city-owner',chance:0};
    const ruler=factionRuler(s,owner),activeLeaderIds=Object.values(s.rulers?.leaders??{}).filter((leaderId,index,all)=>leaderId&&all.indexOf(leaderId)===index&&s.heroes.some(x=>x.id===leaderId&&x.owner));
    if(!ruler||!RELATIONSHIPS?.byId?.[h.id]||!RELATIONSHIPS.byId[ruler.id]||!RELATIONSHIPS.byId[envoy.id])return {ok:false,reason:'relationship',chance:0};
    let relation;try{relation=RELATIONSHIPS.evaluate({targetId:h.id,leaderId:ruler.id,envoyId:envoy.id,activeLeaderIds});}catch{return {ok:false,reason:'relationship',chance:0};}
    const base=relation.blocked?0:RELATIONSHIPS.recruitmentChance({targetId:h.id,leaderId:ruler.id,envoyId:envoy.id,activeLeaderIds}),chance=base===0?0:Math.min(.95,Math.max(0,recruitmentChance(s,owner,base,{...h,city:c.id},envoy.id)));
    return {ok:chance>0,reason:chance>0?null:relation.reason??'refused',chance,baseChance:base,relation,owner,heroId:h.id,envoyId:envoy.id,cityId:c.id,destination:own?c.id:envoy.city,fromEnemyCity:!own};
  }
  function recruitQuote(s,id,cityId,envoyId=null){return factionRecruitQuote(s,playerFaction(s),id,cityId,envoyId,true);}
  function attemptRecruit(s,id,cityId,envoyId=null){const q=recruitQuote(s,id,cityId,envoyId);if(!q.ok)return {...q,success:false};const h=s.heroes.find(h=>h.id===id),envoy=s.heroes.find(h=>h.id===q.envoyId);s.tokens--;const success=combatRandom(s)<q.chance;if(!success){log(s,`${envoy.name}招募${h.name}未获应允。`);return {...q,success:false};}if(h.arrival)h.arrival.status='recruited';setHeroOwner(h,q.owner);h.city=q.destination;h.army=null;h.transfer=null;log(s,`${envoy.name}成功招募${h.name}，驻守${city(s,q.destination).name}。`);return {...q,success:true};}
  function aiRecruit(s,owner){
    if(s.ended||owner===playerFaction(s)||(s.aiRecruitReadyAt?.[owner]??0)>s.time)return {ok:false,reason:'cooldown',success:false};
    const envoys=recruitEnvoys(s,owner),bestByTarget=new Map();
    for(const h of s.heroes){if(h.owner||!h.city||city(s,h.city)?.owner!==owner)continue;for(const envoy of envoys){const q=factionRecruitQuote(s,owner,h.id,h.city,envoy.id,false),old=bestByTarget.get(h.id);if(q.ok&&(!old||q.chance>old.q.chance||q.chance===old.q.chance&&envoy.intelligence>old.envoy.intelligence))bestByTarget.set(h.id,{q,h,envoy});}}
    const offers=[...bestByTarget.values()];if(!offers.length)return {ok:false,reason:'unavailable',success:false};
    const owned=s.cities.filter(c=>c.owner===owner),fronts=owned.filter(c=>s.cities.some(t=>linked(c.id,t.id,s)&&canDispatchTo(s,owner,t.owner)&&!allied(s,owner,t.owner))).length,civilVacancies=owned.filter(c=>!isPass(c)&&!c.governor).length,frontNeed=owned.length?fronts/owned.length:0,civilNeed=owned.length?civilVacancies/owned.length:0,last=s.aiRecruitLastTarget?.[owner];
    for(const offer of offers){const h=offer.h,utility=((.25+.2*frontNeed)*h.command+(.15+.2*frontNeed)*h.might+.2*h.intelligence+(.2+.2*civilNeed-.2*frontNeed)*h.politics)/110,repeatPenalty=(offers.length>1&&last?.failed&&h.id===last.heroId)?.25:1;offer.weight=(.2+offer.q.chance*2+Math.max(0,utility))*repeatPenalty;}
    let roll=combatRandom(s)*offers.reduce((sum,o)=>sum+o.weight,0),picked=offers[offers.length-1];for(const offer of offers){roll-=offer.weight;if(roll<0){picked=offer;break;}}
    const {q,h,envoy}=picked;if(!s.aiRecruitReadyAt)s.aiRecruitReadyAt={};if(!s.aiRecruitLastTarget)s.aiRecruitLastTarget={};s.aiRecruitReadyAt[owner]=s.time+CONFIG.aiRecruitmentInterval;
    const success=combatRandom(s)<q.chance;s.aiRecruitLastTarget[owner]={heroId:h.id,failed:!success};if(!success){log(s,`${envoy.name}招募${h.name}未获应允。`);return {...q,success:false};}if(h.arrival)h.arrival.status='recruited';setHeroOwner(h,owner);h.city=q.destination;h.army=null;h.transfer=null;log(s,`${envoy.name}成功招募${h.name}，驻守${city(s,q.destination).name}。`);return {...q,success:true};
  }
  // Keep the original deterministic helper for old callers; playable UIs use attemptRecruit with an explicit officer.
  function recruit(s,id,cityId,envoyId=null){if(envoyId!==null)return attemptRecruit(s,id,cityId,envoyId).success;if(s?.kind==='scenario-roster')return false;const h=s.heroes.find(h=>h.id===id),c=city(s,cityId);if(s.ended||!h||h.owner||!c||c.owner!==playerFaction(s)||s.tokens<1)return false;if(h.arrival&&(h.arrival.status!=='available'||h.city!==c.id))return false;s.tokens--;if(h.arrival)h.arrival.status='recruited';setHeroOwner(h,playerFaction(s));h.city=c.id;h.army=null;h.transfer=null;log(s,`${h.name}应募加入，驻守${c.name}。`);return true;}
  // Directed faction relations shared by playable battles and independent scenario runtimes.
  const relationFactions=s=>s.factions??Object.keys(factionsFor(s));
  const relationObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  function relationPair(s,from,to){const ids=relationFactions(s);return from!==to&&ids.includes(from)&&ids.includes(to);}
  function validateRelationChanges(s,changes){
    if(!Array.isArray(changes)||!changes.length||changes.some(c=>!relationObject(c)||!relationPair(s,c.from,c.to)||!Number.isFinite(c.delta)))throw Error('好感度调整无效');
  }
  function validateDiplomacy(s){
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    const d=s.diplomacy,ids=relationFactions(s);
    if(s.allianceRenewals!==undefined&&(!Array.isArray(s.allianceRenewals)||s.allianceRenewals.length>ids.length*(ids.length-1)||s.allianceRenewals.some(p=>!Array.isArray(p)||p.length!==2||!relationPair(s,p[0],p[1]))||new Set(s.allianceRenewals.map(p=>JSON.stringify(p))).size!==s.allianceRenewals.length))throw Error('旧盟资格记录无效');
    if(!relationObject(d)||![1,2].includes(d.version)||!relationObject(d.values)||Object.keys(d.values).length!==ids.length||!Number.isFinite(d.nextBetrayalAt)||d.nextBetrayalAt<0||!Array.isArray(d.appliedEffects)||d.appliedEffects.some(id=>typeof id!=='string'||!id)||new Set(d.appliedEffects).size!==d.appliedEffects.length||!Array.isArray(d.technologyEffects))throw Error('势力外交数据无效');
    for(const from of ids){const row=d.values[from];if(!Object.hasOwn(d.values,from)||!relationObject(row)||Object.keys(row).length!==ids.length-1||Object.keys(row).some(to=>!relationPair(s,from,to)||!Number.isFinite(row[to])||row[to]>100||row[to]<(d.version===1?-100:0)))throw Error('单向好感度数据无效');}
    const keys=new Set();
    for(const e of d.technologyEffects){
      if(!relationObject(e)||!ids.includes(e.owner)||typeof e.technology!=='string'||!e.technology)throw Error('科技外交配置无效');
      const key=JSON.stringify([e.owner,e.technology]);if(keys.has(key))throw Error('科技外交配置重复');keys.add(key);validateRelationChanges(s,e.changes);
      if(!s.factions&&!TECHNOLOGIES.some(t=>t.id===e.technology))throw Error('科技外交引用无效');
    }
    if(d.version===1){
      for(const row of Object.values(d.values))for(const to of Object.keys(row))row[to]=(row[to]+100)/2;
      for(const effect of d.technologyEffects)for(const change of effect.changes)change.delta/=2;
      d.version=2;
    }
    validateRelationBehavior(s);validateAllianceOffers(s);return d;
  }
  const relationAllied=(s,a,b)=>allied(s,a,b);
  function relationBehavior(s){
    if(!s.diplomacy)initializeDiplomacy(s);
    if(!s.diplomacy.behavior){
      const wars=[];
      // Existing orders establish old wars without retroactively charging affinity.
      for(const a of s.armies??[]){const to=city(s,a.operation?.target??a.march?.destination??a.to)?.owner;if(a.troops>0&&relationPair(s,a.owner,to)&&!relationAllied(s,a.owner,to)&&!wars.some(p=>p.includes(a.owner)&&p.includes(to)))wars.push([a.owner,to].sort());}
      s.diplomacy.behavior={wars,gifts:[],victories:[],rescues:[]};
    }
    return s.diplomacy.behavior;
  }
  function validateRelationBehavior(s){
    const b=s.diplomacy?.behavior;if(b===undefined)return;
    if(!relationObject(b)||!['wars','gifts','victories','rescues'].every(k=>Array.isArray(b[k])))throw Error('外交行为记录无效');
    const unique=(rows,key)=>new Set(rows.map(key)).size===rows.length;
    if(b.wars.some(p=>!Array.isArray(p)||p.length!==2||!relationPair(s,...p))||!unique(b.wars,p=>JSON.stringify([...p].sort())))throw Error('战争记录无效');
    for(const key of ['gifts','victories'])if(b[key].some(r=>!relationObject(r)||!relationPair(s,r.from,r.to)||!Number.isFinite(r.readyAt)||r.readyAt<0)||!unique(b[key],r=>JSON.stringify([r.from,r.to])))throw Error('外交冷却无效');
    if(b.rescues.some(r=>!relationObject(r)||!s.cities?.some(c=>c.id===r.city)||!relationFactions(s).includes(r.owner)||!Array.isArray(r.helpers)||!r.helpers.length||new Set(r.helpers).size!==r.helpers.length||r.helpers.some(f=>!relationPair(s,f,r.owner)))||!unique(b.rescues,r=>r.city))throw Error('救援记录无效');
  }
  function recordFactionAttack(s,from,to){
    if(s.ended||!relationPair(s,from,to)||relationAllied(s,from,to))return false;
    const b=relationBehavior(s);if(b.wars.some(p=>p.includes(from)&&p.includes(to)))return false;
    b.wars.push([from,to].sort());changeFactionAffinity(s,to,from,-5);if(s.logs)log(s,`首次主动进攻：${factionsFor(s)[to]?.name??to}对${factionsFor(s)[from]?.name??from}好感降低5，持续交战时每30游戏秒继续降低。`);return true;
  }
  // A living column whose final destination belongs to the other faction keeps the war hot.
  function armyPressuring(s,from,to){
    return s.armies.some(a=>a.owner===from&&a.troops>0&&!a.withdrawal&&!a.camped&&!a.overflowReturn&&!armyGathering(a)&&city(s,armyDestination(a))?.owner===to);
  }
  // Columns still waiting at the rally point are not pressuring anyone yet, but their war
  // order names a city, so an offensive promise must be read from that city's current owner.
  function armyOrderedAgainst(s,from,to){
    return (s.armies??[]).some(a=>a.owner===from&&a.troops>0&&!a.withdrawal&&!a.camped&&!a.overflowReturn&&!!a.operation&&city(s,a.operation.target)?.owner===to);
  }
  function recordTreatyRelation(s,from,to,event){
    if(!relationPair(s,from,to)||!['formed','expired','betrayed'].includes(event))throw Error('盟约好感事件无效');
    // A treaty decision supersedes both directions of earlier invitations, even after loading.
    if(s.allianceOffers)s.allianceOffers.pending=s.allianceOffers.pending.filter(o=>!((o.from===from&&o.to===to)||(o.from===to&&o.to===from)));
    const b=relationBehavior(s);
    b.wars=b.wars.filter(p=>!(p.includes(from)&&p.includes(to)));
    if(event!=='formed')for(const r of b.rescues)r.helpers=r.helpers.filter(f=>!((r.owner===from&&f===to)||(r.owner===to&&f===from)));
    b.rescues=b.rescues.filter(r=>r.helpers.length);
    if(event==='betrayed')changeFactionAffinity(s,to,from,-8);
    else for(const [a,z] of [[from,to],[to,from]])changeFactionAffinity(s,a,z,event==='formed'?3:5);
  }
  function diplomacyGiftQuote(s,from,to,resource,amount,sourceId=null,targetId=null){
    if(s.ended||!relationPair(s,from,to)||!['money','grain'].includes(resource))return {ok:false,reason:'invalid'};
    const step=resource==='money'?200:400,tier=amount/step;
    if(!Number.isInteger(tier)||tier<1||tier>4)return {ok:false,reason:'amount'};
    const before=factionAffinity(s,to,from),remaining=Math.max(0,(s.diplomacy?.behavior?.gifts.find(r=>r.from===from&&r.to===to)?.readyAt??0)-s.time);
    const source=s.cities.find(c=>c.owner===from&&(!sourceId||c.id===sourceId)&&c[resource]>=amount);
    const capacity=c=>resource==='money'?cityMoneyCapacity(c,s):cityGrainCapacity(c,s);
    const target=s.cities.find(c=>c.owner===to&&(!targetId||c.id===targetId)&&capacity(c)-c[resource]>=amount);
    const reason=before>=70?'cap':remaining>0?'cooldown':!source?'resource':!target?'capacity':null;
    return {ok:!reason,reason,remaining,source:source?.id,target:target?.id,resource,amount,delta:Math.max(0,Math.min(tier+1,70-before))};
  }
  function giveDiplomacyGift(s,from,to,resource,amount,sourceId=null,targetId=null){
    const q=diplomacyGiftQuote(s,from,to,resource,amount,sourceId,targetId);if(!q.ok)return q;
    const b=relationBehavior(s);city(s,q.source)[resource]-=amount;city(s,q.target)[resource]+=amount;
    changeFactionAffinity(s,to,from,q.delta);b.gifts=b.gifts.filter(r=>r.from!==from||r.to!==to);b.gifts.push({from,to,readyAt:s.time+60});
    log(s,`${city(s,q.source).name}向${city(s,q.target).name}赠送${amount}${resource==='money'?'钱':'粮'}，接收方好感增加${q.delta}。`);return q;
  }
  function recordDiplomacyVictory(s,from,enemy){
    if(s.ended||!relationPair(s,from,enemy)||relationAllied(s,from,enemy))return;
    const b=relationBehavior(s);
    for(const to of relationFactions(s))if(relationPair(s,from,to)&&relationAllied(s,from,to)&&!relationAllied(s,to,enemy)){
      if((b.victories.find(r=>r.from===from&&r.to===to)?.readyAt??0)>s.time)continue;
      changeFactionAffinity(s,to,from,2);b.victories=b.victories.filter(r=>r.from!==from||r.to!==to);b.victories.push({from,to,readyAt:s.time+60});
    }
  }
  function recordRescueDefeat(s,source,target){
    if(!source||source.troops<=0||target.progress<1)return;
    const c=city(s,target.to);if(!c||!relationPair(s,source.owner,c.owner)||!relationAllied(s,source.owner,c.owner)||relationAllied(s,target.owner,c.owner))return;
    const b=relationBehavior(s);let r=b.rescues.find(r=>r.city===c.id);
    if(r&&r.owner!==c.owner){b.rescues=b.rescues.filter(x=>x!==r);r=null;}
    if(!r){r={city:c.id,owner:c.owner,helpers:[]};b.rescues.push(r);}if(!r.helpers.includes(source.owner))r.helpers.push(source.owner);
  }
  function settleDiplomacyRescues(s){
    const b=s.diplomacy?.behavior;if(!b)return;
    b.rescues=b.rescues.filter(r=>{
      const c=city(s,r.city);if(!c||c.owner!==r.owner)return false;
      if(s.armies.some(a=>a.troops>0&&a.to===c.id&&a.progress>=1&&!relationAllied(s,a.owner,c.owner)))return true;
      for(const f of r.helpers)if(relationAllied(s,f,r.owner))changeFactionAffinity(s,r.owner,f,5);
      return false;
    });
  }
  function initializeDiplomacy(s,config={}){
    if(s.diplomacy!==undefined)throw Error('外交已初始化，不能重置');
    if(!relationObject(config)||!Array.isArray(config.initial??[])||!Array.isArray(config.technologyEffects??[]))throw Error('外交配置无效');
    const ids=relationFactions(s);
    if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)throw Error('外交势力名单无效');
    const d={version:2,values:Object.fromEntries(ids.map(from=>[from,Object.fromEntries(ids.filter(to=>to!==from).map(to=>[to,50]))])),appliedEffects:[],technologyEffects:config.technologyEffects??[],nextBetrayalAt:s.time+CONFIG.betrayalInterval};
    const seen=new Set();
    for(const e of config.initial??[]){
      if(!relationObject(e)||!relationPair(s,e.from,e.to)||!Number.isFinite(e.value)||e.value<0||e.value>100)throw Error('初始好感度无效');
      const key=JSON.stringify([e.from,e.to]);if(seen.has(key))throw Error('初始好感度重复');seen.add(key);d.values[e.from][e.to]=e.value;
    }
    s.diplomacy=d;try{relationBehavior(s);validateDiplomacy(s);d.technologyEffects=d.technologyEffects.map(e=>({owner:e.owner,technology:e.technology,changes:e.changes.map(c=>({from:c.from,to:c.to,delta:c.delta}))}));}catch(error){delete s.diplomacy;throw error;}return d;
  }
  function factionAffinity(s,from,to){
    if(!relationPair(s,from,to))throw Error('好感度势力无效');
    return s.diplomacy?.values[from]?.[to]??50;
  }
  function changeFactionAffinity(s,from,to,delta){
    validateRelationChanges(s,[{from,to,delta}]);if(s.ended)return {ok:false,reason:'ended'};
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    const before=factionAffinity(s,from,to),value=Math.max(0,Math.min(100,before+delta));s.diplomacy.values[from][to]=value;
    return {ok:true,before,value,delta:value-before};
  }
  // Named effects are atomic and idempotent; repeating an event after loading cannot add twice.
  function applyFactionRelationEffect(s,id,changes){
    if(typeof id!=='string'||!id)throw Error('外交效果标识无效');validateRelationChanges(s,changes);
    if(s.ended)return {ok:false,reason:'ended'};
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    if(s.diplomacy.appliedEffects.includes(id))return {ok:false,reason:'applied'};
    const results=changes.map(c=>changeFactionAffinity(s,c.from,c.to,c.delta));s.diplomacy.appliedEffects.push(id);return {ok:true,changes:results};
  }
  function applyTechnologyDiplomacy(s,owner,technology){
    const effect=s.diplomacy?.technologyEffects.find(e=>e.owner===owner&&e.technology===technology);
    return effect?applyFactionRelationEffect(s,'technology:'+JSON.stringify([owner,technology]),effect.changes):{ok:false,reason:'unconfigured'};
  }
  function allianceIntelligenceBonus(h){
    const value=h?.intelligence??0,rates=CONFIG.allianceIntelligenceRates;
    return Math.min(value,80)*rates[0]+Math.max(0,Math.min(value-80,10))*rates[1]+Math.max(0,value-90)*rates[2];
  }
  function factionAllianceQuote(s,proposer,target,envoy){
    const value=factionAffinity(s,target,proposer),rates=CONFIG.allianceAffinityRates;
    const bonus=(Math.min(value,50)-50)*rates[0]+Math.max(0,Math.min(value-50,20))*rates[1]+Math.max(0,Math.min(value-70,20))*rates[2]+Math.max(0,value-90)*rates[3];
    const sites=s.cities??[],officer=s.heroes?.find(h=>h.id===envoy?.id&&h.owner===proposer&&h.city&&!h.army&&!h.transfer&&!h.retreat&&sites.some(c=>c.id===h.city&&c.owner===proposer));
    const ownSites=sites.filter(c=>c.owner===proposer),context={hook:'diplomacy',owner:proposer,
      siteCountGap:ownSites.length-sites.filter(c=>c.owner===target).length,
      besiegedSiteCount:ownSites.filter(c=>(s.armies??[]).some(a=>a.troops>0&&a.to===c.id&&a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c))).length};
    context.cityCountGap=ownSites.filter(c=>!isPass(c)).length-sites.filter(c=>c.owner===target&&!isPass(c)).length;
    const sources=(s.heroes??[]).map(h=>({id:h.id,owner:h.owner,roles:h.id===officer?.id?['envoy']:[],facts:skillSourceFacts(s,h)}));
    const effects=EFFECTS.collect(SKILLS.registry,sources,context);
    effects.push(...factionGrowthBonuses(s,sources,context));
    const renewal=s.allianceRenewals?.some(p=>p[0]===proposer&&p[1]===target)?Math.max(0,EFFECTS.modify(0,'allianceRenewalChance',effects)):0;
    return {...(renewal>0?{consumesRenewal:true}:{}),chance:EFFECTS.modify(CONFIG.allianceBaseChance+allianceIntelligenceBonus(envoy)+bonus+renewal,'allianceChance',effects,{max:CONFIG.allianceMaxChance}),
      duration:EFFECTS.modify(CONFIG.allianceDuration,'allianceDuration',effects),successCooldown:CONFIG.allianceCooldown,
      failureCooldown:EFFECTS.modify(CONFIG.allianceCooldown,'allianceFailureCooldown',effects)};
  }
  function factionAllianceChance(s,proposer,target,envoy){return factionAllianceQuote(s,proposer,target,envoy).chance;}
  function betrayalChance(s,from,to){return baseBetrayalChance(s,from,to)*factionPolicy(s,from).betrayalMultiplier;}
  function baseBetrayalChance(s,from,to){
    const value=factionAffinity(s,from,to);
    if(value<=50)return CONFIG.betrayalNeutralChance+(CONFIG.betrayalHostileChance-CONFIG.betrayalNeutralChance)*((50-value)/50);
    if(value<=70)return CONFIG.betrayalFriendlyChance+(CONFIG.betrayalNeutralChance-CONFIG.betrayalFriendlyChance)*((70-value)/20);
    return CONFIG.betrayalFriendlyChance*((100-value)/30);
  }
  // Permanent 184 bias: the Yellow Turbans look for the Han court instead of the
  // one-city factions, so their stronger opening does not land on the small
  // neighbours first. Unlike the anti-yellow coalition this never expires.
  const YELLOW_TURBAN_HAN_BIAS=1.2;
  function offenseTargetBias(s,from,to){
    const profiles=s.factionTechnologyProfiles;
    return profiles&&typeof to==='string'&&profiles[from]==='yellowTurbans'&&profiles[to]==='hanCourt'?YELLOW_TURBAN_HAN_BIAS:1;
  }
  function factionAttackWeight(s,from,to){return to===null?1:offenseTargetBias(s,from,to)*2**((50-factionAffinity(s,from,to))/50);}
  function antiYellowCoalitionActive(s){return !!s.antiYellowCoalition&&s.antiYellowCoalition.expiresAt>s.time;}
  function antiYellowCoalitionPairLocked(s,a,b){const e=s.antiYellowCoalition;return antiYellowCoalitionActive(s)&&e.members.includes(a)&&e.members.includes(b);}
  // 苍天已死 steers the opening 200 seconds: the 何进 front rolls twice as often and
  // every other owned-faction front only 70% as often. Neutral sites keep the normal
  // roll so the uprising still spreads into empty cities.
  function aiOffenseChance(s,owner,target){const base=factionPolicy(s,owner).attackChance,e=s.antiYellowCoalition;let chance=antiYellowCoalitionActive(s)&&e.members.includes(owner)&&target?.owner===e.yellow?base*1.5:base;
    if(target?.owner&&eventWindow(s,owner,'yt_deadSky'))chance*=s.factionTechnologyProfiles?.[target.owner]==='hanCourt'?2:.7;
    return Math.min(1,chance);}
  function triggerAntiYellowCoalition(s){
    if(s.antiYellowCoalition||s.scenario!=='world')return false;
    const profiles=s.factionTechnologyProfiles??{},han=Object.keys(profiles).find(f=>profiles[f]==='hanCourt'),yellow=Object.keys(profiles).find(f=>profiles[f]==='yellowTurbans');
    if(!han||!yellow||!factionAlive(s,han)||s.cities.filter(c=>c.owner===yellow&&!isPass(c)).length<10)return false;
    const members=relationFactions(s).filter(f=>f!==yellow&&factionAlive(s,f)).sort(),expiresAt=s.time+300;
    for(const pair of [...s.alliances])if(pair.includes(yellow)){s.alliances=s.alliances.filter(p=>p!==pair);delete s.allianceExpiresAt[allianceKey(...pair)];treatyEnded(s,pair);}
    for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
      const a=members[i],b=members[j],key=allianceKey(a,b),existing=s.alliances.some(p=>p.includes(a)&&p.includes(b));
      if(!existing){s.alliances.push([a,b]);touchAlliances();recordTreatyRelation(s,a,b,'formed');}
      s.allianceExpiresAt[key]=Math.max(s.allianceExpiresAt[key]??0,expiresAt);
      changeFactionAffinity(s,a,b,existing?10:7);changeFactionAffinity(s,b,a,existing?10:7);
    }
    s.antiYellowCoalition={triggeredAt:s.time,expiresAt,han,yellow,members};
    if(s.research?.[han]&&eventTechActive(s,han,'han_coalition')&&!s.research[han].completed.includes('han_coalition'))s.research[han].completed.push('han_coalition');
    logFactionTechnology(s,han,'han_coalition');return true;
  }
  // Scenario adapters supply their own treaties, AI IDs and random stream. No demo faction IDs here.
  function rollFactionBetrayals(s,pairs,aiFactions,random){
    if(s.ended)return [];
    if(!Array.isArray(pairs)||pairs.some(p=>!Array.isArray(p)||p.length!==2||!relationPair(s,...p))||new Set(pairs.map(p=>JSON.stringify([...p].sort()))).size!==pairs.length||!Array.isArray(aiFactions)||aiFactions.some(f=>!relationFactions(s).includes(f))||new Set(aiFactions).size!==aiFactions.length||typeof random!=='function')throw Error('背盟检查参数无效');
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    const d=s.diplomacy;if(d.nextBetrayalAt>s.time)return [];
    d.nextBetrayalAt+=CONFIG.betrayalInterval*(1+Math.floor((s.time-d.nextBetrayalAt)/CONFIG.betrayalInterval));
    const broken=[];
    for(const pair of [...pairs].sort((a,b)=>JSON.stringify([...a].sort()).localeCompare(JSON.stringify([...b].sort())))){
      for(const from of [...pair].sort()){
        if(!aiFactions.includes(from))continue;const to=pair.find(f=>f!==from),chance=betrayalChance(s,from,to);
        if(chance>0&&random()<chance){broken.push({from,to,chance});break;}
      }
    }
    return broken;
  }
  // Sustained fighting keeps eroding both directions; a lull stops the slide.
  function erodeWarAffinity(s){
    const b=s.diplomacy?.behavior;if(!b)return;
    for(const [a,z] of b.wars){
      if(!armyPressuring(s,a,z)&&!armyPressuring(s,z,a))continue;
      changeFactionAffinity(s,z,a,-CONFIG.warAffinityLoss);
      changeFactionAffinity(s,a,z,-CONFIG.warAffinityLoss);
    }
  }
  function advanceDiplomacy(s){
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    const due=s.diplomacy.nextBetrayalAt<=s.time;
    const active=s.alliances.filter(pair=>(s.allianceExpiresAt[allianceKey(...pair)]??0)>s.time&&!antiYellowCoalitionPairLocked(s,...pair));
    for(const {from,to} of rollFactionBetrayals(s,active,aiFactions(s),()=>combatRandom(s))){
      s.alliances=s.alliances.filter(pair=>!(pair.includes(from)&&pair.includes(to)));delete s.allianceExpiresAt[allianceKey(from,to)];
      recordTreatyRelation(s,from,to,'betrayed');treatyEnded(s,[from,to]);log(s,`${factionsFor(s)[from].name}背弃与${factionsFor(s)[to].name}的盟约，双方恢复敌对。`);
    }
    if(due)erodeWarAffinity(s);
  }
  function allianceEnvoys(s){return s.heroes.filter(h=>h.owner===playerFaction(s)&&h.city&&!h.army&&!h.transfer&&!h.retreat&&city(s,h.city)?.owner===playerFaction(s));}
  function allianceChance(h){return Math.min(CONFIG.allianceMaxChance,Math.max(0,CONFIG.allianceBaseChance+allianceIntelligenceBonus(h)));}
  function allianceRemaining(s,f){return Math.max(0,(s.allianceReadyAt?.[f]??0)-s.time);}
  const allianceKey=(a,b)=>[a,b].sort().join(':');
  function allianceDurationRemaining(s,f){return Math.max(0,(s.allianceExpiresAt[allianceKey(playerFaction(s),f)]??0)-s.time);}
  function expireAlliances(s){
    s.alliances=s.alliances.filter(pair=>{const key=allianceKey(...pair),expires=s.allianceExpiresAt[key];if(expires===undefined||expires>s.time)return true;delete s.allianceExpiresAt[key];recordTreatyRelation(s,...pair,'expired');treatyEnded(s,pair);log(s,`${factionsFor(s)[pair[0]].name}与${factionsFor(s)[pair[1]].name}的联盟到期，自动解除并恢复敌对。`);return false;});
  }
  function alliancePartnerCount(s,owner){return new Set((s.alliances??[]).filter(p=>p.includes(owner)&&(s.allianceExpiresAt?.[allianceKey(...p)]??Infinity)>s.time).flat().filter(f=>f!==owner)).size;}
  function canInitiateAlliance(s,owner){return relationFactions(s).includes(owner)&&alliancePartnerCount(s,owner)<CONFIG.allianceInitiationLimit;}
  function validateAllianceOffers(s){
    const o=s.allianceOffers;if(o===undefined)return;
    if(!relationObject(o)||!Array.isArray(o.pending)||!Array.isArray(o.ready))throw Error('结盟提议记录无效');
    for(const [key,timeKey] of [['pending','expiresAt'],['ready','readyAt']]){
      const seen=new Set();for(const r of o[key]){const pair=JSON.stringify([r?.from,r?.to]);
        if(!relationObject(r)||!relationPair(s,r.from,r.to)||seen.has(pair)||!Number.isFinite(r[timeKey])||r[timeKey]<0)throw Error('结盟提议引用或计时无效');seen.add(pair);
        if(key==='pending'&&(!Number.isFinite(r.createdAt)||r.createdAt<0||r.createdAt>s.time||r.expiresAt<=r.createdAt||!Number.isFinite(r.duration)||r.duration<=0))throw Error('结盟提议期限无效');
      }
    }
  }
  function factionAlive(s,f){return (s.cities??[]).some(c=>c.owner===f)||(s.armies??[]).some(a=>a.owner===f&&a.troops>0);}
  function pendingAllianceOffers(s,to){return (s.allianceOffers?.pending??[]).filter(o=>(to===undefined||o.to===to)&&o.expiresAt>s.time&&!relationAllied(s,o.from,o.to)&&factionAlive(s,o.from)&&factionAlive(s,o.to));}
  function proposeAlliance(s,from,to){
    if(s.ended||!relationPair(s,from,to)||relationAllied(s,from,to)||!factionAlive(s,from)||!factionAlive(s,to))return {ok:false,reason:'invalid'};
    if(!canInitiateAlliance(s,from))return {ok:false,reason:'limit'};
    if(!canInitiateAlliance(s,to))return {ok:false,reason:'target-limit'};
    if(pendingAllianceOffers(s).some(o=>o.from===from||(o.from===to&&o.to===from)))return {ok:false,reason:'pending'};
    if((s.allianceOffers?.ready.find(o=>o.from===from&&o.to===to)?.readyAt??0)>s.time)return {ok:false,reason:'cooldown'};
    const envoy=(s.heroes??[]).filter(h=>h.owner===from&&h.city&&!h.army&&!h.transfer&&!h.retreat&&city(s,h.city)?.owner===from).sort((a,b)=>b.intelligence-a.intelligence)[0];
    if(!envoy)return {ok:false,reason:'envoy'};
    const q=factionAllianceQuote(s,from,to,envoy),offer={from,to,createdAt:s.time,expiresAt:s.time+CONFIG.allianceOfferLifetime,duration:q.duration};
    s.allianceOffers??={pending:[],ready:[]};s.allianceOffers.pending=pendingAllianceOffers(s);s.allianceOffers.pending.push(offer);
    s.allianceOffers.ready=s.allianceOffers.ready.filter(o=>o.from!==from||o.to!==to);s.allianceOffers.ready.push({from,to,readyAt:s.time+CONFIG.allianceCooldown});
    if(s.logs)log(s,`${factionsFor(s)[from]?.name??from}提出结盟，等待${factionsFor(s)[to]?.name??to}同意（盟期${q.duration}秒）。`);return {ok:true,offer:{...offer}};
  }
  function respondAllianceOffer(s,from,to,accept){
    if(s.ended||typeof accept!=='boolean')return {ok:false,reason:'invalid'};
    const offer=pendingAllianceOffers(s,to).find(o=>o.from===from);if(!offer)return {ok:false,reason:'expired'};
    s.allianceOffers.pending=s.allianceOffers.pending.filter(o=>o!==offer);
    if(!accept){if(s.logs)log(s,`${factionsFor(s)[to]?.name??to}拒绝了${factionsFor(s)[from]?.name??from}的结盟提议。`);return {ok:true,accepted:false};}
    recordTreatyRelation(s,from,to,'formed');s.alliances.push([from,to]);touchAlliances();s.allianceExpiresAt??={};s.allianceExpiresAt[allianceKey(from,to)]=s.time+offer.duration;
    if(s.logs)log(s,`${factionsFor(s)[to]?.name??to}同意结盟，与${factionsFor(s)[from]?.name??from}缔结${offer.duration}秒盟约。`);
    if(!s.factions)checkEnd(s);return {ok:true,accepted:true,duration:offer.duration};
  }
  function factionStrength(s,f){return (s.cities??[]).filter(c=>c.owner===f).reduce((n,c)=>n+100+c.troops*moraleMultiplier(c.morale??100),0)+(s.armies??[]).filter(a=>a.owner===f&&a.troops>0).reduce((n,a)=>n+a.troops*moraleMultiplier(a.morale??100),0);}
  function factionDominant(s,owner,foe){return factionStrength(s,owner)>=factionStrength(s,foe)*CONFIG.aiOverwhelmingRatio;}
  // Pure strategic estimate: current soldiers and fronts, never a hidden resource bonus.
  function aiAllianceEvaluation(s,owner,target){
    if(!relationPair(s,owner,target)||!factionAlive(s,owner)||!factionAlive(s,target)||relationAllied(s,owner,target))return {chance:0,reason:'invalid'};
    const clamp=n=>Math.max(0,Math.min(1,n));
    const power=f=>factionStrength(s,f);
    const border=(a,b)=>s.cities.some(c=>c.owner===a&&s.cities.some(t=>t.owner===b&&linked(c.id,t.id,s)));
    const incoming=(from,to)=>s.armies.filter(a=>a.owner===from&&a.troops>0&&s.cities.some(c=>c.owner===to&&unitHostile(s,c,a)&&aiArrivalTime(s,a,c.id)<=60)).reduce((n,a)=>n+a.troops,0);
    const ownPower=Math.max(100,power(owner)),targetPower=Math.max(100,power(target));
    const danger=incoming(target,owner),outgoing=incoming(owner,target);
    // A winning AI will not sign away an offensive that is under way; the weaker side may still sue for peace.
    const pressing=armyPressuring(s,owner,target)||armyOrderedAgainst(s,owner,target);
    const hot=pressing&&(armyPressuring(s,target,owner)||ownPower>=targetPower*CONFIG.aiDominantAllianceRatio);
    const common=relationFactions(s).filter(f=>f!==owner&&f!==target&&factionAlive(s,f)&&!relationAllied(s,owner,f)&&!relationAllied(s,target,f)&&(border(owner,f)||incoming(f,owner)>0)&&(border(target,f)||incoming(f,target)>0));
    const commonPower=Math.max(0,...common.map(power));
    if(!hot&&!border(owner,target)&&!common.length&&!danger&&!outgoing)return {chance:0,reason:'distant'};
    const affinity=factionAffinity(s,owner,target),trust=factionAffinity(s,target,owner);
    const sharedThreat=clamp(commonPower/Math.max(ownPower,targetPower)-.5);
    const relief=clamp(danger/ownPower),weakness=clamp(targetPower/ownPower-1);
    // Keep pressing a winning offensive; seek a truce more readily when troops are needed at home.
    const commitment=s.armies.filter(a=>a.owner===owner&&a.troops>0&&!a.withdrawal&&city(s,armyDestination(a))?.owner===target).reduce((n,a)=>n+a.troops,0);
    const offensive=clamp(commitment/targetPower)*(1-relief)*(1-sharedThreat);
    const p=factionPersonality(s,owner),temperament=p?(p.welfare-p.expansion)*.001:0;
    const chance=hot?0:Math.max(0,Math.min(.85,affinity/200+sharedThreat*.25+relief*.35+weakness*.15-offensive*.3-clamp((50-trust)/50)*.2+temperament));
    return {chance,affinity,trust,sharedThreat,relief,weakness,offensive,reason:hot?'war':relief>.2?'relief':sharedThreat>0?'common-enemy':'relations'};
  }
  function setAiAllianceCooldown(s,from,to){
    s.allianceOffers??={pending:[],ready:[]};
    const previous=s.allianceOffers.ready.find(o=>o.from===from&&o.to===to)?.readyAt??0;
    s.allianceOffers.ready=s.allianceOffers.ready.filter(o=>o.from!==from||o.to!==to);
    s.allianceOffers.ready.push({from,to,readyAt:Math.max(previous,s.time+CONFIG.allianceCooldown)});
  }
  function aiProposeAlliance(s,owner,preferredTarget=null){
    // Only AI factions may decide automatically; player requests always require a click.
    if(!aiFactions(s).includes(owner)||s.time<CONFIG.aiAllianceStartAt||s.ended||!factionAlive(s,owner))return;
    const incoming=pendingAllianceOffers(s,owner).sort((a,b)=>a.createdAt-b.createdAt||a.from.localeCompare(b.from));
    if(incoming.length){
      const offer=incoming[0],q=aiAllianceEvaluation(s,owner,offer.from);
      respondAllianceOffer(s,offer.from,owner,q.chance>0&&combatRandom(s)<q.chance);
      setAiAllianceCooldown(s,owner,offer.from);return;
    }
    if(!canInitiateAlliance(s,owner)||pendingAllianceOffers(s).some(o=>o.from===owner))return;
    const envoy=s.heroes.some(h=>h.owner===owner&&h.city&&!h.army&&!h.transfer&&!h.retreat&&city(s,h.city)?.owner===owner);
    if(!envoy)return;
    const pending=pendingAllianceOffers(s);
    const candidates=relationFactions(s).filter(f=>(preferredTarget===null||f===preferredTarget)&&f!==owner&&!relationAllied(s,owner,f)&&factionAlive(s,f)&&canInitiateAlliance(s,f)&&!pending.some(o=>o.from===f&&o.to===owner)&&(s.allianceOffers?.ready.find(o=>o.from===owner&&o.to===f)?.readyAt??0)<=s.time).map(target=>({target,...aiAllianceEvaluation(s,owner,target)})).filter(q=>q.chance>0).sort((a,b)=>b.chance-a.chance||a.target.localeCompare(b.target));
    if(!candidates.length)return;
    // Near-equal partners vary by saved RNG; one willingness roll per direction and cooldown.
    const close=candidates.filter(q=>q.chance>=candidates[0].chance-.1);
    let chosen=close[0];
    if(close.length>1){let roll=combatRandom(s)*close.reduce((n,q)=>n+q.chance,0);for(const q of close){roll-=q.chance;if(roll<0){chosen=q;break;}}}
    const willing=combatRandom(s)<chosen.chance;
    if(willing&&proposeAlliance(s,owner,chosen.target).ok)return;
    setAiAllianceCooldown(s,owner,chosen.target);
  }
  function alliance(s,f,envoyId){
    if(s.ended||!factionsFor(s)[f]||f===playerFaction(s))return {ok:false,reason:'invalid'};
    const index=s.alliances.findIndex(p=>p.includes(playerFaction(s))&&p.includes(f));
    if(index>=0){if(antiYellowCoalitionPairLocked(s,playerFaction(s),f))return {ok:false,reason:'coalition',remaining:s.antiYellowCoalition.expiresAt-s.time};recordTreatyRelation(s,playerFaction(s),f,'betrayed');s.alliances.splice(index,1);touchAlliances();delete s.allianceExpiresAt[allianceKey(playerFaction(s),f)];treatyEnded(s,[playerFaction(s),f]);log(s,`与${factionsFor(s)[f].name}解除联盟，即刻恢复敌对。`);checkEnd(s);return {ok:true,action:'break'};}
    if(!canInitiateAlliance(s,playerFaction(s)))return {ok:false,reason:'limit'};
    if(!canInitiateAlliance(s,f))return {ok:false,reason:'target-limit'};
    if(!s.cities.some(c=>c.owner===f)&&!s.armies.some(a=>a.owner===f))return {ok:false,reason:'eliminated'};
    const envoy=allianceEnvoys(s).find(h=>h.id===envoyId);if(!envoy)return {ok:false,reason:'envoy'};
    const remaining=allianceRemaining(s,f);if(remaining>0)return {ok:false,reason:'cooldown',remaining};
    const quote=factionAllianceQuote(s,playerFaction(s),f,envoy),chance=quote.chance,success=combatRandom(s)<chance;
    if(quote.consumesRenewal)s.allianceRenewals=s.allianceRenewals.filter(p=>p[0]!==playerFaction(s)||p[1]!==f);
    s.allianceReadyAt[f]=s.time+(success?quote.successCooldown:quote.failureCooldown);
    if(success){recordTreatyRelation(s,playerFaction(s),f,'formed');s.alliances.push([playerFaction(s),f]);touchAlliances();s.allianceExpiresAt[allianceKey(playerFaction(s),f)]=s.time+quote.duration;log(s,`${envoy.name}出使${factionsFor(s)[f].name}成功，双方缔结${quote.duration}游戏秒联盟，停止交战，到期自动解除。`);checkEnd(s);}
    else log(s,`${envoy.name}出使${factionsFor(s)[f].name}，结盟提议被拒绝。`);
    return {ok:true,action:'attempt',success,chance,...(success?{duration:quote.duration}:{})};
  }

  function checkEnd(s){settleFactionDefeats(s);const owners=[...new Set([...s.cities.map(c=>c.owner),...s.armies.map(a=>a.owner)].filter(Boolean))];if(s.observer){if(owners.length<=1){s.ended=true;s.winner=owners[0]??'draw';return;}if(owners.every((a,i)=>owners.slice(i+1).every(b=>allied(s,a,b)))){s.ended=true;s.winner='alliance';}return;}if(!s.cities.some(c=>c.owner===playerFaction(s))&&!s.armies.some(a=>a.owner===playerFaction(s))){s.ended=true;s.winner='defeat';return;}if(owners.every(o=>allied(s,playerFaction(s),o))){s.ended=true;s.winner=owners.length===1?'unification':'alliance';}}
  function politicalEffects(value){const factor=Math.max(0,Math.min(110,value))/110;return {recruitmentBonus:.3*factor,grainBonus:.5*factor,wearReduction:.5*factor,repairBonus:.5*factor};}
  function heroEffectivePolitics(h){
    let politics=h.politics;
    for(const {key,e} of combatGrowthRules(h))if(e.attributes.politics)politics+=(h.skillCombatGrowth?.[key]?.stacks??0)*e.attributes.politics;
    for(const {id,e} of annualGrowthRules(h))if(e.attributes.politics){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));politics+=years*e.attributes.politics;}
    for(const {id,e} of defeatGrowthRules(h))if(e.attributes.politics)politics+=(h.skillDefeats?.[id]?.length??0)*e.attributes.politics;
    return politics;
  }
  function cityPolitics(s,c){let hero=null,politics=0;for(const h of localHeroes(s,c)){const value=heroEffectivePolitics(h);if(!hero||value>politics){hero=h;politics=value;}}return {hero:hero?.id??null,politics,...politicalEffects(politics)};}
  function civilRows(s,c){if(!ownerProvidesHook(s,c.owner,'civil'))return [];const q=skillContext(s,c,'civil',{},true);return EFFECTS.collect(SKILLS.registry,q.sources,q.context);}
  function civilMemory(c){return c.skillCivil??={version:1,owner:c.owner,peace:null,recovery:[],retained:[]};}
  function updateCivil(s,c){
    if(c.skillCivil?.owner!==c.owner)delete c.skillCivil;
    const rows=civilRows(s,c),peace=rows.find(e=>e.handler==='peaceWindow');
    if(!peace&&c.skillCivil)c.skillCivil.peace=null;
    if(peace){const m=civilMemory(c),besieged=besiegers(s,c).length>0;let p=m.peace;
      if(!p||p.heroId!==peace.sourceId||p.skillId!==peace.skillId)p=m.peace={heroId:peace.sourceId,skillId:peace.skillId,since:s.time,besieged,until:0};
      if(besieged!==p.besieged){if(besieged)p.until=s.time-p.since>=peace.peace?s.time+peace.grace:0;else{p.since=s.time;p.until=0;}p.besieged=besieged;}
    }
    for(const e of rows)if(e.handler==='reduceRecovery'&&(!isIsolated(s,c)||general(s,c)?.id===e.sourceId)&&c.recoveryUntil>s.time){const m=civilMemory(c);if(!m.recovery.includes(e.skillId)){c.recoveryUntil=Math.max(s.time,c.recoveryUntil-e.seconds);m.recovery.push(e.skillId);}}
    if(c.skillCivil)c.skillCivil.retained=c.skillCivil.retained.filter(r=>r.until>s.time&&s.heroes.some(h=>h.id===r.heroId&&h.owner===c.owner));
  }
  function retainCivil(s,c){for(const e of civilRows(s,c))if(e.handler==='departureBonus'){const m=civilMemory(c);m.retained=m.retained.filter(r=>r.heroId!==e.sourceId||r.skillId!==e.skillId);m.retained.push({heroId:e.sourceId,skillId:e.skillId,until:s.time+e.duration});}}
  function civilBonuses(s,c,current){
    const result=[],m=c.skillCivil;if(!m||m.owner!==c.owner)return result;
    const append=(r,bonuses)=>{if(isIsolated(s,c)&&general(s,c)?.id!==r.heroId)return;for(const [stat,value] of Object.entries(bonuses))result.push({kind:'modifier',stat,operation:'percent',value,sourceId:r.heroId,skillId:r.skillId,scope:'governor'});};
    const p=m.peace;if(p&&cityGovernor(s,c)?.id===p.heroId){const e=SKILLS.registry.byId[p.skillId].effects.find(e=>e.handler==='peaceWindow'),siege=besiegers(s,c).length>0;if(p.besieged===siege&&(siege?p.until>s.time:s.time-p.since>=e.peace))append(p,e.bonuses);}
    for(const r of m.retained)if(r.until>s.time&&s.heroes.some(h=>h.id===r.heroId&&h.owner===c.owner)&&!current.some(e=>e.sourceId===r.heroId&&e.skillId===r.skillId))append(r,SKILLS.registry.byId[r.skillId].rules.flatMap(r=>r.effects).find(e=>e.handler==='departureBonus').bonuses);
    return result;
  }
  function captureSupportLoss(s,a,c){
    const participants=s.armies.filter(u=>u.troops>0&&u.owner===a.owner&&u.to===c.id&&u.progress>=1&&!u.fieldTarget);
    const yellow=s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'&&(hasFactionTechnology(s,a.owner,'yt_luoyang')||c.id==='luoyang'&&s.factionTechnologyProfiles?.[c.owner]==='hanCourt');
    const base=yellow?5:CONFIG.publicSupportCaptureLoss;
    return Math.max(0,Math.min(base,...participants.map(u=>skillValue(s,u,'capture','captureSupportLoss',base))));
  }
  function captureSkillEffects(s,a,c,oldOwner){
    for(const e of skillEffects(s,a,'capture')){
      if(e.handler==='captureMorale'&&(!e.ordinaryOnly||!isPass(c))){changeMorale(s,a,Math.max(0,Math.min(e.amount,e.max-a.morale)));for(const other of s.cities)if(other.owner===oldOwner&&linked(c.id,other.id,s)&&(other.skillCaptureUntil?.[e.skillId]??0)<=s.time){changeMorale(s,other,-e.adjacentLoss);other.skillCaptureUntil??={};other.skillCaptureUntil[e.skillId]=s.time+skillCooldownDuration(s,e.sourceId,e.cooldown);}}
      if(e.handler==='factionCaptureGrowth'&&!isPass(c)&&oldOwner!==a.owner&&!allied(s,oldOwner,a.owner)){s.skillFactionCaptures??={};const records=s.skillFactionCaptures[a.owner]??={};const sites=records[e.skillId]??=[];if(sites.length<e.max&&!sites.includes(c.id))sites.push(c.id);}
      if(e.handler==='careerGrowth'){const h=s.heroes.find(h=>h.id===e.sourceId);h.skillCareer??={};const sites=h.skillCareer[e.skillId]??=[];if(sites.length<e.max&&!sites.includes(c.id))sites.push(c.id);}
    }
  }
  // Distinct non-allied ordinary cities captured by Liu Yan (enemy or ownerless/neutral); the third awards ly_saojing once.
  // The playable demo has no ownerless cities, so the neutral branch only becomes reachable once a national map is playable.
  function recordLiuyanCapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='liuyan'||!eventTechActive(s,a.owner,'ly_saojing')||isPass(c)||oldOwner===a.owner||allied(s,oldOwner,a.owner))return;
    const v=s.research?.[a.owner];if(!v||v.completed.includes('ly_saojing'))return;
    const sites=v.liuyanCities??(v.liuyanCities=[]);
    if(!sites.includes(c.id)&&sites.length<3)sites.push(c.id);
    if(sites.length>=3){v.completed.push('ly_saojing');v.liuyanReignAt=s.time;logFactionTechnology(s,a.owner,'ly_saojing');}
  }
  function recordHanCityLoss(s,c,oldOwner){
    if(s.factionTechnologyProfiles?.[oldOwner]!=='hanCourt'||!eventTechActive(s,oldOwner,'han_factions')||isPass(c))return;
    const r=s.research?.[oldOwner];if(!r||r.completed.includes('han_factions'))return;
    r.completed.push('han_factions');r.hanFactionsAt=s.time;
    for(const x of s.cities)if(x.owner===oldOwner)changePublicSupport(s,x,10);
    logFactionTechnology(s,oldOwner,'han_factions');
  }
  function recordSunjianCityLoss(s,c,oldOwner){
    if(s.factionTechnologyProfiles?.[oldOwner]!=='sunjian'||!eventTechActive(s,oldOwner,'sj_twoCities')||isPass(c))return;
    const r=s.research?.[oldOwner];if(!r||r.completed.includes('sj_twoCities'))return;
    delete r.sjRaids;
  }
  function syncYellowFormerCities(s){
    const owner=yellowOwner(s);if(!owner)return null;
    const r=s.research?.[owner];if(!r)return null;
    const list=r.ytFormerCities??(r.ytFormerCities=[]);
    for(const c of s.cities)if(c.owner===owner&&!isPass(c)&&!list.includes(c.id))list.push(c.id);
    return {owner,r,list};
  }
  function recordYellowRecapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'||!eventTechActive(s,a.owner,'yt_recapture')||isPass(c)||s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'||allied(s,oldOwner,a.owner))return;
    const r=s.research?.[a.owner],former=r?.ytFormerCities??[];
    if(!r||!former.includes(c.id)||r.completed.includes('yt_recapture'))return;
    r.completed.push('yt_recapture');changePublicSupport(s,c,10);logFactionTechnology(s,a.owner,'yt_recapture');
  }
  // Two different non-yellow factions must have actually hit the yellow garrison during the siege.
  function recordHanJointSiege(s,c){
    if(isPass(c))return;
    const participants=(c.siegeAttackers??[]).filter(f=>Object.hasOwn(factionsFor(s),f)&&s.factionTechnologyProfiles?.[f]!=='yellowTurbans');
    if(participants.length<2)return;
    const owner=Object.keys(s.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]==='hanCourt');
    const r=s.research?.[owner];if(!r||!eventTechActive(s,owner,'han_jointSiege')||r.completed.includes('han_jointSiege'))return;
    r.completed.push('han_jointSiege');r.hanJointAt=s.time;
    for(const from of participants)for(const to of participants)if(from!==to)changeFactionAffinity(s,from,to,5);
    logFactionTechnology(s,owner,'han_jointSiege');
  }
  function awardFactionCaptureTech(s,a,c,oldOwner){
    const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];if(!r||oldOwner===a.owner||allied(s,oldOwner,a.owner))return;
    const award=(id,key)=>{if(!eventTechActive(s,a.owner,id)||r.completed.includes(id))return false;r.completed.push(id);if(key)r[key]=s.time;return true;};
    if(profile==='xiliang'&&['changan','tongguan'].includes(c.id)){
      const cavalry=s.armies.filter(u=>u.troops>0&&u.owner===a.owner&&u.to===c.id&&u.progress>=1&&!u.withdrawal&&!u.overflowReturn).reduce((n,u)=>n+(u.cavalry??0)+(u.xiliangCavalry??0),0);
      if(cavalry>=100&&award('mt_gate','mtGateAt')){a.morale=Math.min(110,(a.morale??100)+10);logFactionTechnology(s,a.owner,'mt_gate');}
    }
    if(scenarioIdOf(s)===COALITION_190&&profile==='xiliang'&&eventTechActive(s,a.owner,'mt_ironGate')&&['changan','tongguan'].includes(c.id)){
      const iron=s.armies.filter(u=>u.troops>0&&u.owner===a.owner&&u.to===c.id&&u.progress>=1&&!u.withdrawal&&!u.overflowReturn).reduce((n,u)=>n+(u.xiliangCavalry??0),0);
      if(iron>=150)awardEventTech(s,a.owner,'mt_ironGate');
    }
    if(scenarioIdOf(s)===COALITION_190&&profile==='liuyan'&&eventTechActive(s,a.owner,'ly_hanzhong')&&c.id==='hanzhong')awardEventTech(s,a.owner,'ly_hanzhong');
    if(scenarioIdOf(s)===COALITION_190&&profile==='sunjian'&&eventTechActive(s,a.owner,'sj_yuxi')&&c.id==='luoyang')awardEventTech(s,a.owner,'sj_yuxi');
    if(isPass(c))return;
    if(profile==='yellowTurbans'&&c.id==='luoyang'&&s.factionTechnologyProfiles?.[oldOwner]==='hanCourt'&&award('yt_luoyang','ytLuoyangAt')){a.skipTechCaptureRecovery=true;logFactionTechnology(s,a.owner,'yt_luoyang');}
    if(profile==='hanCourt'&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&awardDistinct(r,'han_restorationCities',c.id,3)&&r.han_restorationCities.length>=3&&award('han_restoration','hanRestorationAt')){r.hanRestorationCities=[...new Set(r.han_restorationCities)];r.hanRestorationSites=s.cities.filter(x=>x.owner===a.owner&&!isPass(x)).map(x=>x.id);logFactionTechnology(s,a.owner,'han_restoration');}
    if(profile==='liangzhou'&&c.id==='luoyang'&&s.factionTechnologyProfiles?.[oldOwner]==='hanCourt'&&award('dz_capital','dzCapitalAt')){let left=1000;for(const target of [c,...s.cities.filter(x=>x.owner===a.owner&&x!==c)]){const give=Math.min(left,Math.max(0,cityMoneyCapacity(target,s)-target.money));target.money+=give;left-=give;if(left<=0)break;}logFactionTechnology(s,a.owner,'dz_capital');}
    if(profile==='sunjian'&&award('sj_pobai','sjGloryAt'))logFactionTechnology(s,a.owner,'sj_pobai');
    if(profile==='youzhou'&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&(a.whiteHorse??0)>=150&&hasFactionTechnology(s,a.owner,'gs_whiteHorse')&&award('gs_south','gsSouthAt'))logFactionTechnology(s,a.owner,'gs_south');
    if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_twoCities')&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&!r.completed.includes('sj_twoCities')){
      const raids=r.sjRaids??(r.sjRaids=[]);
      if(!raids.includes(c.id))raids.push(c.id);
      if(raids.length>=2){r.completed.push('sj_twoCities');r.sjTwoAt=s.time;logFactionTechnology(s,a.owner,'sj_twoCities');}
    }
  }
  function awardDistinct(r,key,id,limit){const rows=r[key]??(r[key]=[]);if(!rows.includes(id)&&rows.length<limit)rows.push(id);return true;}
  function awardFactionControlTechs(s){for(const owner of Object.keys(factionsFor(s))){const profile=s.factionTechnologyProfiles?.[owner],r=s.research?.[owner];if(!r)continue;
    if(profile==='xiliang'&&eventTechActive(s,owner,'mt_guanlong')&&!r.completed.includes('mt_guanlong')&&['wuwei','tianshui','changan'].every(id=>city(s,id)?.owner===owner)){r.completed.push('mt_guanlong');r.mtGloryAt=s.time;logFactionTechnology(s,owner,'mt_guanlong');}
    if(profile==='xiliang'&&eventTechActive(s,owner,'mt_sanfu')&&!r.completed.includes('mt_sanfu')&&['wuwei','tianshui','anding'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'mt_sanfu');
    if(profile==='youzhou'&&eventTechActive(s,owner,'gs_hezhong')&&!r.completed.includes('gs_hezhong')&&['beiping','ji','jinyang'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'gs_hezhong');
    if(profile==='youzhou'&&eventTechActive(s,owner,'gs_hebei')&&!r.completed.includes('gs_hebei')&&['nanpi','ye','pingyuan'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'gs_hebei');
    if(profile==='yellowTurbans'&&eventTechActive(s,owner,'yt_heaven')&&!r.completed.includes('yt_heaven')&&ownedOrdinaryCities(s,owner).length>=8){r.completed.push('yt_heaven');logFactionTechnology(s,owner,'yt_heaven');}
    if(profile==='yellowTurbans'&&eventTechActive(s,owner,'yt_fourSides')&&!r.completed.includes('yt_fourSides')&&ownedOrdinaryCities(s,owner).length>=12){r.completed.push('yt_fourSides');logFactionTechnology(s,owner,'yt_fourSides');}
    if(profile==='liuyan'&&eventTechActive(s,owner,'ly_peace')&&!r.completed.includes('ly_peace')&&liuyanPeaceCondition(s,owner)){r.completed.push('ly_peace');logFactionTechnology(s,owner,'ly_peace');}
    if(profile==='liuyan'&&eventTechActive(s,owner,'ly_yizhou')&&!r.completed.includes('ly_yizhou')&&ownedOrdinaryCities(s,owner).length>=7)awardEventTech(s,owner,'ly_yizhou');
    if(profile==='sunjian'&&eventTechActive(s,owner,'sj_jingnan')&&!r.completed.includes('sj_jingnan')&&['changsha','guiyang','wuling'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'sj_jingnan');
    if(profile==='liangzhou'){
    if(eventTechActive(s,owner,'dz_guard')&&!r.completed.includes('dz_guard')){
      if(!['luoyang','hulao','hangu'].every(id=>city(s,id)?.owner===owner))delete r.dzGuardSince;
      else{if(r.dzGuardSince===undefined)r.dzGuardSince=s.time;if(s.time-(r.dzGuardSince??s.time)>=120-1e-9){r.completed.push('dz_guard');r.dzGuardAt=s.time;delete r.dzGuardSince;logFactionTechnology(s,owner,'dz_guard');}}
    }
    if(eventTechActive(s,owner,'dz_breakCoalition')&&!r.completed.includes('dz_breakCoalition')&&Object.keys(factionsFor(s)).some(f=>f!==owner&&s.factionTechnologyProfiles?.[f]!=='liangzhou'&&!s.cities.some(c=>c.owner===f)&&!s.armies.some(a=>a.owner===f&&a.troops>0)))awardEventTech(s,owner,'dz_breakCoalition');
    if(eventTechActive(s,owner,'dz_swallowEast')&&!r.completed.includes('dz_swallowEast')&&ownedOrdinaryCities(s,owner).length>=8)awardEventTech(s,owner,'dz_swallowEast');
  }
  }}
  function canGovern(h){return !!h&&!heroSkills(h.id).some(d=>d.rules.some(r=>r.hook==='eligibility'&&r.effects.some(e=>e.handler==='forbidOffice'&&e.office==='governor')));}
  function initialGovernor(s,c){return localHeroes(s,c).filter(canGovern).sort((a,b)=>heroEffectiveStats(b).politics-heroEffectiveStats(a).politics)[0]?.id??null;}
  function cityGovernor(s,c){return localHeroes(s,c).find(h=>h.id===c.governor)||null;}
  function governanceDefinition(h){const g=h?.skillGovernance;return g&&SKILLS.registry.bindings[h.id]?.includes(g.skillId)?SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId)?.effects.find(e=>e.handler==='assignGovernance'):null;}
  function governanceTargets(s,h,e=governanceDefinition(h)){const home=city(s,h?.city);return home&&localHeroes(s,home).includes(h)?s.cities.filter(c=>c.id!==home.id&&c.owner===h.owner&&!isPass(c)&&(e?.mode==='copyProduction'?!!cityGovernor(s,c):!cityGovernor(s,c))&&linked(home.id,c.id,s)):[];}
  function governanceActive(s,h){const g=h?.skillGovernance;return !!governanceDefinition(h)&&h.city===g.origin&&governanceTargets(s,h).some(c=>c.id===g.target);}
  function clearGovernanceTarget(s,cityId,changedOnly=false){for(const h of s.heroes)if(h.skillGovernance?.target===cityId&&(!changedOnly||!governanceActive(s,h)))delete h.skillGovernance;}
  function copiedProduction(s,c,kind,snapshot){
    if(snapshot===false||isIsolated(s,c))return 0;
    if(snapshot instanceof Map)return snapshot.get(c.id)?.[kind]??0;
    const rate={recruitment:recruitmentRate,grain:grainProduction,money:moneyProduction}[kind];
    return s.heroes.filter(h=>h.skillGovernance?.target===c.id&&governanceDefinition(h)?.mode==='copyProduction'&&governanceActive(s,h)).reduce((sum,h)=>sum+rate(s,city(s,h.skillGovernance.origin),false)*governanceDefinition(h).ratio,0);
  }
  function productionCopySnapshot(s){
    const targets=new Set(s.heroes.filter(h=>governanceDefinition(h)?.mode==='copyProduction'&&governanceActive(s,h)).map(h=>h.skillGovernance.target));
    return new Map([...targets].map(id=>{const c=city(s,id);return [id,Object.fromEntries(['recruitment','grain','money'].map(kind=>[kind,copiedProduction(s,c,kind)]))];}));
  }
  function economicPolitics(s,c){
    const local=cityGovernor(s,c),remote=!local&&!isIsolated(s,c)?s.heroes.filter(h=>h.skillGovernance?.target===c.id&&governanceDefinition(h)?.mode!=='copyProduction'&&governanceActive(s,h)).map(h=>({h,politics:heroEffectiveStats(h).politics*governanceDefinition(h).ratio})).sort((a,b)=>b.politics-a.politics||a.h.id.localeCompare(b.h.id))[0]:null;
    const h=local??remote?.h,basePolitics=local?heroEffectiveStats(local).politics:remote?.politics??0;
    const maxGovernorPolitics=local?Math.max(0,...s.cities.filter(x=>x.owner===c.owner&&!isPass(x)).map(x=>cityGovernor(s,x)?.politics??0)):0;
    const share=local?skillValue(s,c,'attributes','governorPoliticsShare',0,{maxGovernorPolitics,governorBelowMaximum:Number(local.politics<maxGovernorPolitics)}):0;
    const politics=basePolitics+maxGovernorPolitics*share;
    return {hero:h?.id??null,politics,...politicalEffects(politics),...(remote?{remote:true,origin:h.skillGovernance.origin}:{})};
  }
  function appointGovernor(s,cityId,heroId){
    const c=city(s,cityId);if(s.ended||!c||c.owner!==playerFaction(s)||isPass(c)||!(heroId===null||localHeroes(s,c).some(h=>h.id===heroId&&canGovern(h))))return false;
    c.governor=heroId;clearGovernanceTarget(s,c.id,true);updateCivil(s,c);clampCityDurability(s,c);log(s,`${c.name}${heroId?'任命'+cityGovernor(s,c).name+'为内政官':'解除内政官任命'}。`);return true;
  }
  function dismissGovernor(s,heroId,departing=false){const h=s.heroes.find(h=>h.id===heroId);if(h)delete h.skillGovernance;for(const c of s.cities)if(c.governor===heroId){if(departing)retainCivil(s,c);c.governor=null;clearGovernanceTarget(s,c.id,true);updateCivil(s,c);clampCityDurability(s,c);}}
  // Appointment only needs to reconsider when the local roster or its effective
  // attributes change. updateCivil and durability clamps still run once per tick
  // for every city, so this no longer repeats them four times a second.
  const governorSignatures=new WeakMap();
  function aiGovernorSignature(s,owner){
    const parts=[];
    for(const c of s.cities){
      if(c.owner!==owner)continue;
      if(isPass(c)){parts.push(c.id+':pass');continue;}
      const roster=localHeroes(s,c).filter(canGovern).map(h=>{const e=heroEffectiveStats(h);return [h.id,e.politics,e.command,e.might,e.intelligence,h.skillGovernance?.target??''].join(',');}).sort().join(';');
      parts.push(`${c.id}:${c.governor??''}|${roster}`);
    }
    return parts.join('|');
  }
  function aiAppointGovernors(s,owner){
    let signatures=governorSignatures.get(s);
    if(!signatures)governorSignatures.set(s,signatures=new Map());
    if(signatures.get(owner)===aiGovernorSignature(s,owner))return false;
    const governanceTargets=new Set(s.heroes.map(h=>h.skillGovernance?.target).filter(Boolean)),cache={contexts:new Map(),profiles:new Map()};
    for(const c of s.cities.filter(c=>c.owner===owner)){c.governor=aiGovernor(s,c,cache)?.id??null;if(governanceTargets.has(c.id))clearGovernanceTarget(s,c.id,true);clampCityDurability(s,c);}
    signatures.set(owner,aiGovernorSignature(s,owner));
    return true;
  }
  function clampCityDurability(s,c){c.durability=Math.min(c.durability,cityMaxDurability(c,s));}
  function validateGovernors(s){for(const c of s.cities){
    if(s.version<11&&c.governor===undefined)c.governor=isPass(c)?null:initialGovernor(s,c);
    if(c.governor!==null&&(typeof c.governor!=='string'||isPass(c)||!cityGovernor(s,c)))throw Error('内政官任命无效');
    if(c.governor!==null&&!canGovern(cityGovernor(s,c))){c.governor=null;clearGovernanceTarget(s,c.id,true);}
  }}
  function siegeArmyBonus(s,a){const stats=armyCombatStats(s,a),scale=v=>.2*combatWeightedStat(Math.max(0,Math.min(110,v)))/combatWeightedStat(110);return scale(stats.command)+scale(stats.intelligence);}
  function siegeArmyWear(s,a,c){return skillValue(s,a,'siege','siegeContribution',CONFIG.siegeWearPerRound*(1+siegeArmyBonus(s,a)),{battle:'siege',targetKind:'city',opponent:c});}
  function siegeWear(s,c,qualifiedArmies=1,attackBonus=0,base=CONFIG.siegeWearPerRound){return skillValue(s,c,'siege','siegeWear',base)*(1-technologyBonus(s,c.owner,'wear'))*(1-cityPolitics(s,c).wearReduction)*(hasStatus(s,c,'ironwall')?.5:1)*(1+.2*Math.max(0,qualifiedArmies-1))*(1+attackBonus);}
  function wallRepairRate(s,c){const glory=s?.factionTechnologyProfiles?.[c.owner]==='bingzhou'&&factionWindow(s,c.owner,'dy_holdLine','dyGloryAt')?technologyBonus(s,c.owner,'repairWindow'):0,capital=s?.factionTechnologyProfiles?.[c.owner]==='hanCourt'&&factionWindow(s,c.owner,'han_capitalDefense','hanCapitalAt',600)?.1:0;return skillValue(s,c,'repair','wallRepair',CONFIG.wallRepairPerSecond*(1+cityPolitics(s,c).repairBonus)*(1+technologyBonus(s,c.owner,'repair')+glory+capital));}
  function cityRecruitLimit(c,s){
    const base=isPass(c)?0:CONFIG.cityRecruitLimits[WORLD.byId[c.id].size];
    if(!s)return base;
    const e=cityCapacityEntry(c,s);
    if(e&&e.limit!==undefined)return e.limit;
    const value=Math.min(isPass(c)?CONFIG.passCapacity:Infinity,EFFECTS.modify(base,'recruitmentLimit',cityCapacityEffects(c,s)));
    if(e)e.limit=value;
    return value;
  }
  function cityCapacity(c){return isPass(c)?CONFIG.passCapacity:cityRecruitLimit(c)*CONFIG.cityCapacityFactor;}
  // Per-city production memo: capacities, production factor and politics only depend on
  // roster/status state, so one value set can serve money, grain and recruitment.
  function prodLimit(c,s,m){return m?m.limit??(m.limit=cityRecruitLimit(c,s)):cityRecruitLimit(c,s);}
  function prodMoneyCap(c,s,m){return m?m.moneyCap??(m.moneyCap=cityMoneyCapacity(c,s,prodLimit(c,s,m))):cityMoneyCapacity(c,s);}
  function prodGrainCap(c,s,m){return m?m.grainCap??(m.grainCap=cityGrainCapacity(c,s,prodLimit(c,s,m))):cityGrainCapacity(c,s);}
  function prodFactor(s,c,m){return m?m.factor??(m.factor=cityProductionFactor(s,c)):cityProductionFactor(s,c);}
  // Money and grain read the same production rows and neither mutates the other's facts.
  function prodSkill(c,s,m,stat,base){
    const effects=m?(m.productionEffects??(m.productionEffects=skillEffects(s,c,'production'))):skillEffects(s,c,'production');
    return EFFECTS.modify(base,stat,effects);
  }
  function prodPolitics(s,c,m){return m?m.politics??(m.politics=economicPolitics(s,c)):economicPolitics(s,c);}
  function recruitmentCeiling(c,s,m){return Math.min(prodLimit(c,s,m),c.grain/CONFIG.grainPerSoldier);}
  function choiceProductionFactor(s,c){return (c.statuses||[]).reduce((factor,e)=>{const d=choiceDefinition(e);return d?.production&&statusAvailable(s,c,e)&&!immuneToNegative(s,c)?factor*(1-d.production):factor;},1);}
  function cityRecoveryFactor(s,c){return s.time<c.recoveryUntil?(c.recoveryFactor??.4):1;}
  function beginCaptureRecovery(s,a,c,lossEffects){
    c.moraleRecoveryClock=0;
    delete c.recoveryFactor;
    if(skillEffects(s,a,'capture').some(e=>e.handler==='skipRecovery')){c.recoveryUntil=s.time;return;}
    if(a.skipTechCaptureRecovery){delete a.skipTechCaptureRecovery;c.recoveryUntil=s.time;return;}
    const effect=lossEffects.filter(e=>e.handler==='captureRecovery').sort((a,b)=>a.factor-b.factor||b.duration-a.duration)[0];
    let duration=effect?.duration??CONFIG.recovery*(s.factionTechnologyProfiles?.[a.owner]==='hanCourt'&&hasFactionTechnology(s,a.owner,'han_legitimacy')?.5:1);
    if(s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'&&hasFactionTechnology(s,a.owner,'yt_recapture')&&(s.research[a.owner].ytFormerCities??[]).includes(c.id))duration=Math.max(0,duration-10);
    c.recoveryUntil=s.time+duration;if(effect)c.recoveryFactor=effect.factor;
  }
  function cityProductionFactor(s,c){const besieged=besiegers(s,c).length>0;return cityRecoveryFactor(s,c)*(besieged?Math.min(1,skillValue(s,c,'production','besiegedProductionFloor',.5)):1)*(c.productionPenalty?.expiresAt>s.time?c.productionPenalty.factor:1);}
  function publicSupportProductionFactor(c){const p=c.publicSupport;return p>=80?1:p<20?0:.2+(p-20)*.7/60;}
  function regionRecruitAura(s,c){
    if(isIsolated(s,c))return 0;
    const isYang=id=>WORLD.byId[id]?.region==='yang';
    const index=roadIndex(roadsFor(s)),adj=id=>index.get(id)??EMPTY_NEIGHBORS;
    let bonus=0;
    for(const g of s.cities){if(g.owner!==c.owner)continue;if(!cityGovernor(s,g))continue;for(const e of skillEffects(s,g,'regionAura'))if(e.kind==='modifier'&&e.stat==='recruitment'){if(!(isYang(g.id)||[...adj(g.id)].some(isYang)))continue;if(!isYang(c.id)||(c.id!==g.id&&!adj(g.id).has(c.id)))continue;bonus+=e.value;}}
    return bonus;
  }
  function recruitmentRate(s,c,copies,m){const frontier=s?.factionTechnologyProfiles?.[c.owner]==='xiliang'&&hasFactionTechnology(s,c.owner,'mt_frontier')&&!isPass(c)&&c.publicSupport>=80?.1:0,hold=s?.factionTechnologyProfiles?.[c.owner]==='bingzhou'&&factionWindow(s,c.owner,'dy_holdLine','dyGloryAt')?technologyBonus(s,c.owner,'recruitWindow'):0;return !c.owner||c.publicSupport<20||c.troops>=recruitmentCeiling(c,s,m)?0:skillValue(s,c,'production','recruitment',EFFECTS.modify(c.rate,'recruitmentBase',cityCapacityEffects(c,s))*CONFIG.recruitmentPace*CONFIG.cityProductionPace*publicSupportProductionFactor(c)*(1+prodPolitics(s,c,m).recruitmentBonus))*prodFactor(s,c,m)*(1+technologyBonus(s,c.owner,'recruit')+(liuyanReign(s,c.owner)?.1:0)+frontier+hold+(yellowHeavenActive(s,c.owner)?.1:0)+(yellowFourSidesActive(s,c.owner)?.06:0)+(factionWindow(s,c.owner,'han_factions','hanFactionsAt',600)?.1:0))*(1+regionRecruitAura(s,c))*(hasStatus(s,c,'levy')?1.3:1)*choiceProductionFactor(s,c)+copiedProduction(s,c,'recruitment',copies);}
  function troopLimit(s,heroId){
    const h=s.heroes.find(h=>h.id===heroId),base=Math.min(CONFIG.defaultTroopLimit,h?.troopLimit??CONFIG.defaultTroopLimit);
    const initialYellowCommander=h&&h.arrival?.status==='affiliated'&&s.factionTechnologyProfiles?.[h.owner]==='yellowTurbans'&&hasFactionTechnology(s,h.owner,'yt_muster')?200:0;
    return base+initialYellowCommander+(h?skillValue(s,{owner:h.owner,hero:h.id,deputies:[]},'capacity','troopLimitBonus',0):0);
  }
  // Called once after a successful dispatch, shared by player, AI and skill-created armies.
  function departureSkillEffects(s,a){
    for(const h of s.heroes.filter(h=>h.army===a.id))for(const def of heroSkills(h.id))if(def.sortieUses&&castEffects(s,h,def).length){a.skillCastUses??={};a.skillCastUses[h.id+':'+def.id]=0;}
    for(const e of skillEffects(s,a,'departure')){
      if(e.handler==='departureAttributes'){a.sortieAttributes??=[];const g={heroId:e.sourceId,skillId:e.skillId,ruleId:e.ruleId};if(!a.sortieAttributes.some(x=>x.heroId===g.heroId&&x.skillId===g.skillId&&x.ruleId===g.ruleId))a.sortieAttributes.push(g);}
      if(e.stat==='recordSortieTroops'&&e.value>0)a.sortieTroops=a.troops;
      if(e.handler==='departureMorale')changeMorale(s,a,Math.max(0,Math.min(e.amount,(e.max??Infinity)-a.morale)),a,{sourceHeroId:e.sourceId});
      if(e.handler==='grantSortieStatus')applySortieStatus(s,a,e.status,a,{sourceHeroId:e.sourceId,...(SKILLS.registry.byId[e.skillId].rules.some(r=>(['statusBlocked','statusConsumed'].includes(r.hook)&&r.trigger.grant===e.ruleId)||r.effects.some(x=>x.handler==='limitSortieStatus'&&x.grant===e.ruleId))?{sortieGrant:{skillId:e.skillId,ruleId:e.ruleId}}:{})});
    }
  }
  function applySortieStatus(s,unit,type,source=null,options={}){
    if(!s.armies.includes(unit)||unit.troops<=0)return false;
    return applyNamedStatus(s,unit,type,Number.MAX_SAFE_INTEGER-s.time,source,{...options,until:'sortieEnd'});
  }
  function expeditionTroops(s,c,ratio,heroId){return Math.floor(Math.min(c.troops*Math.min(.9,Math.max(0,ratio)),troopLimit(s,heroId)));}
  function besiegers(s,c){return s.armies.filter(a=>a.troops>0&&a.to===c.id&&a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c));}
  // 多路围攻按攻城队最后的来路计数，同一道路的多支部队只算一路。
  function multiRoadSiegeRoads(s,c){
    const roads=new Set();
    for(const a of besiegers(s,c))if(a.troops>=CONFIG.multiRoadSiegeMinimum)roads.add(a.from);
    return roads.size;
  }
  const EMPTY_FIELDS=new Set(),EMPTY_FACTS=Object.freeze({});
  // Rule conditions/scales already declare every fact they read in hookContextFields.
  const SOURCE_FACT_KEYS=['gameYear','sourceRuler','sourceResident','sourceGovernor','sourceCityDistance','sourceIsInjured','fervorAgainst','careerStacks','sourceCommandGap','sourceIntelligenceGap'];
  function collectConditionFields(node,fields){
    if(!node)return;
    if(node.all){for(const n of node.all)collectConditionFields(n,fields);return;}
    if(node.any){for(const n of node.any)collectConditionFields(n,fields);return;}
    if(node.not){collectConditionFields(node.not,fields);return;}
    fields.add(node.field);
  }
  const hookFieldCache=new Map();
  function hookContextFields(hook){
    let fields=hookFieldCache.get(hook);
    if(!fields){
      fields=new Set();
      const hooks=hook==='production'||hook==='diplomacy'?[hook,'capture']:[hook];
      for(const h of hooks)for(const rules of Object.values(SKILLS.registry.byHook[h]||{}))for(const rule of rules){
        collectConditionFields(rule.condition,fields);
        if(rule.when)for(const key of Object.keys(rule.when))if(key!=='role')fields.add(key);
        for(const effect of rule.effects??[])if(effect.scale?.field)fields.add(effect.scale.field);
      }
      hookFieldCache.set(hook,fields);
    }
    return fields;
  }
  function skillFacts(s,unit,hook,details,fields=null){
    const need=k=>!fields||fields.has(k),needAny=(...keys)=>!fields||keys.some(k=>fields.has(k)),facts={};
    if(need('waterRoute'))facts.waterRoute=Number(!!unit?.from&&!!unit?.to&&!!WORLD.travel(unit.from,unit.to).waterType);
    if(need('sortieTroopRatio')&&unit?.sortieTroops>0)facts.sortieTroopRatio=unit.troops/unit.sortieTroops;
    if(need('firstAttackPending'))facts.firstAttackPending=Number(!!unit?.skillEvents?.rules.some(r=>!r.sortieUsed&&SKILLS.registry.byId[r.skillId]?.rules.find(rule=>rule.id===r.ruleId)?.trigger?.firstAttack));
    if(need('morale'))facts.morale=unit?.morale;
    if(need('fighting'))facts.fighting=Number(!!unit?.fighting);
    if(need('fieldCombat'))facts.fieldCombat=Number(!!unit?.fighting&&!!unit?.fieldTarget);
    if(need('camped'))facts.camped=Number(!!unit?.camped);
    if(need('moving'))facts.moving=Number(unit?.progress<1&&!unit?.camped&&!unit?.withdrawal);
    if(unit?.defense!==undefined){
      if(['production','damage','condition','sustain','reinforcementReceived','morale'].includes(hook)&&needAny('besieged','fighting','besiegingTroops','siegeTroopGap')){const enemies=besiegers(s,unit);facts.besieged=Number(enemies.length>0);facts.fighting=facts.besieged;facts.besiegingTroops=enemies.reduce((n,a)=>n+a.troops,0);facts.siegeTroopGap=facts.besiegingTroops-unit.troops;}
      if(hook==='production'){
        if(need('recruitmentLimitRatio')){const limit=cityRecruitLimit(unit,s);if(limit>0)facts.recruitmentLimitRatio=unit.troops/limit;}
        if(needAny('adjacentMountain','adjacentOwnCityCount')){const adjacent=roadIndex(roadsFor(s)).get(unit.id)??EMPTY_NEIGHBORS;if(need('adjacentMountain'))facts.adjacentMountain=Number([...adjacent].some(id=>isMountain(WORLD.travel(unit.id,id).terrainId)));if(need('adjacentOwnCityCount')){let count=0;for(const id of adjacent){const c=city(s,id);if(c&&c.owner===unit.owner&&!isPass(c))count++;}facts.adjacentOwnCityCount=count;}}
        if(need('grainFull'))facts.grainFull=Number(unit.grain>=cityGrainCapacity(unit,s));
      }
      if(['cityThreshold','morale','damage','sustain','condition','siege'].includes(hook)&&need('durabilityRatio')&&Number.isFinite(unit.maxDurability)&&Number.isFinite(unit.durability))facts.durabilityRatio=unit.durability/cityMaxDurability(unit,s);
    }else if(unit&&['movement','sustain','condition'].includes(hook)&&unit.from&&unit.to&&needAny('terrainId','waterType','attackingDestination','destinationBesieged')){
      const road=WORLD.travel(unit.from,unit.to),destination=needAny('attackingDestination','destinationBesieged')?city(s,armyDestination(unit)):null;
      if(need('terrainId'))facts.terrainId=road.terrainId;if(need('waterType'))facts.waterType=road.waterType??'none';
      if(need('attackingDestination'))facts.attackingDestination=Number(!!destination&&!allied(s,unit.owner,destination.owner)&&!unit.overflowReturn&&!unit.withdrawal&&!unit.support?.returning&&!unit.march?.returning);
      if(need('destinationBesieged'))facts.destinationBesieged=Number(!!destination&&destination.owner===unit.owner&&besiegers(s,destination).length>0);
    }
    if(need('ordinaryRatio')&&unit?.troops>0)facts.ordinaryRatio=Math.max(0,unit.troops-modernKinds.reduce((n,k)=>n+(unit[k]??0),0))/unit.troops;
    if(need('friendlyEarlier'))facts.friendlyEarlier=Number(!!unit?.fieldTarget&&s.armies.some(a=>a.owner===unit.owner&&sameBattle(s,unit,a)&&a.fieldJoinedAt<unit.fieldJoinedAt));
    const wantTarget=needAny('currentTargetTroopRatio','targetIsCurrent','targetTroopRatio','fervorAgainst','targetNegative','targetConfused','targetDisrupted','opponentOwner','targetGrain','targetMorale','moraleGap','targetCavalryRatio','coattackCount');
    const target=wantTarget?details.opponent||(['sustain','condition','morale'].includes(hook)?s.armies.find(a=>a.id===unit?.fieldTarget):null):null;
    if(need('currentTargetTroopRatio')&&unit?.fieldTarget){const current=s.armies.find(a=>a.id===unit.fieldTarget&&a.troops>0);if(current)facts.currentTargetTroopRatio=unit.troops/current.troops;}
    if(need('targetIsCurrent'))facts.targetIsCurrent=Number(!!target&&unit?.fieldTarget===target.id);
    if(need('targetTroopRatio')&&target?.troops>0)facts.targetTroopRatio=unit.troops/target.troops;
    if(target&&hook==='damage'){facts.fervorAgainst=Math.max(0,...(unit.statuses||[]).filter(e=>e.type==='fervor'&&e.skillGrant&&statusAvailable(s,unit,e)&&e.targetId===target.id&&(!unit.fieldTarget||unit.fieldTarget===target.id)).map(e=>e.stacks));facts.targetNegative=Number((target.statuses||[]).some(e=>e.negative&&statusAvailable(s,target,e)&&!immuneToNegative(s,target,e.type)));facts.targetConfused=Number(hasStatus(s,target,'confusion'));facts.targetDisrupted=Number(['panic','cowardice','breakFormation','confusion','disarm','stun'].some(type=>hasStatus(s,target,type)));}
    if(target){facts.opponentOwner=target.owner;facts.targetGrain=target.grain;facts.targetMorale=target.morale;if(Number.isFinite(unit?.morale)&&Number.isFinite(target.morale))facts.moraleGap=unit.morale-target.morale;if(target.troops>0)facts.targetCavalryRatio=(target.cavalry??0)/target.troops;}
    if(['damage','afterDamage','condition','sustain','morale'].includes(hook)&&needAny('battleEnemyCount','incomingAttackCount','coattackCount','coattackMaxTroops','friendlySupportTroops','battleTroopRatio')&&unit?.defense===undefined&&unit?.fighting){
      const others=s.armies.filter(a=>a!==unit&&sameBattle(s,unit,a)),friendly=others.filter(a=>a.owner===unit.owner),enemies=others.filter(a=>unitHostile(s,unit,a)),coattack=target?friendly.filter(a=>a.fieldTarget===target.id):[];
      facts.battleEnemyCount=enemies.length;facts.incomingAttackCount=enemies.filter(a=>a.fieldTarget===unit.id).length;facts.coattackCount=coattack.length;facts.coattackMaxTroops=Math.max(0,...coattack.map(a=>a.troops));facts.friendlySupportTroops=Math.max(0,...friendly.map(a=>a.troops));
      const enemyTroops=enemies.reduce((n,a)=>n+a.troops,0);if(enemyTroops>0)facts.battleTroopRatio=(unit.troops+friendly.reduce((n,a)=>n+a.troops,0))/enemyTroops;
    }
    return facts;
  }
  // Source roles belong to the source city; target-local roles remain separate.
  function skillSourceFacts(s,h,unit,year,rulerId,fields=null){
    const need=k=>!fields||fields.has(k),facts={};
    if(need('gameYear')){year??=calendarDate(s.time,s.startYear,s.startMonth).year;facts.gameYear=year;}
    if(need('sourceRuler')||need('sourceResident')||need('sourceGovernor')||need('sourceCityDistance')){
      const home=h.city?city(s,h.city):null,resident=!!home&&home.owner===h.owner&&!h.army&&!h.transfer&&!h.retreat;
      if(need('sourceRuler')){rulerId??=h.owner?factionRuler(s,h.owner)?.id??null:null;facts.sourceRuler=Number(!!h.owner&&rulerId===h.id);}
      if(need('sourceResident'))facts.sourceResident=Number(resident);
      if(need('sourceGovernor'))facts.sourceGovernor=Number(resident&&!isPass(home)&&home.governor===h.id);
      if(need('sourceCityDistance'))facts.sourceCityDistance=resident&&unit?.defense!==undefined?(home.id===unit.id?0:linked(home.id,unit.id,s)?1:undefined):undefined;
    }
    return facts;
  }
  // Rows and statuses can reference a source outside the collected hook, so include their heroes.
  function unitSourceHeroIds(u){
    const ids=new Set();
    for(const r of u?.skillEvents?.rules??[])ids.add(r.heroId);
    for(const e of u?.statuses??[])if(e.sourceHeroId)ids.add(e.sourceHeroId);
    return ids;
  }
  function skillContext(s,unit,hook,details={},includeSuppressed=false,filterProduction=false,sourceMode=null,registry=SKILLS.registry){
    const resident=unit&&unit.defense!==undefined?localHeroes(s,unit):[];
    let commander=unit?.hero;
    if(resident.length){let bestId=null,bestCommand=-Infinity;for(const h of resident){const command=heroEffectiveCommand(h);if(bestId===null||command>bestCommand){bestId=h.id;bestCommand=command;}}commander=bestId;}
    const governorId=resident.find(h=>h.id===unit?.governor)?.id??null;
    const isolated=!includeSuppressed&&isIsolated(s,unit),owner=unit?.owner??heroById(s,unit?.hero)?.owner,leader=heroById(s,unit?.hero)??null;
    const rulerId=owner?factionRuler(s,owner)?.id??null:null;
    const cachedProduction=filterProduction?tickProductionSources?.get(unit):null;
    // Cross-hook rule lookups and modifier grants need the full snapshot; ordinary hooks only read their own fields.
    let fields=sourceMode==='event'?EMPTY_FIELDS:null;
    if(!sourceMode){
      fields=hookContextFields(hook);
      if(hook==='damage'||hook==='attributes'||hook==='status'||hook==='sustain'||hook==='production'&&unit?.statuses?.some(e=>e.skillModifier&&e.modifiers?.some(m=>m.hook===hook)))fields=null;
    }
    // Event rows and field-pruned hooks never read per-source facts; leave them empty unless declared.
    const skipFacts=sourceMode==='event'||sourceMode===null&&fields!==null&&!SOURCE_FACT_KEYS.some(k=>fields.has(k));
    const cachedSources=filterProduction&&cachedProduction&&cachedProduction.owner===owner&&(skipFacts||!cachedProduction.factsSkipped)?cachedProduction.sources:null;
    let sources=cachedSources;
    if(!sources){
      const pool=tickHeroesByOwner?.get(owner)??s.heroes;
      // collect() rejects foreign or hookless sources; skip constructing their expensive facts.
      const hookIds=filterProduction||sourceMode?null:hookHeroIds(hook,registry);
      const productionIds=filterProduction?hookHeroIds('production',registry):null,captureIds=productionIds?hookHeroIds('capture',registry):null;
      const extraIds=!sourceMode&&(hook==='damage'||hook==='attributes'||hook==='status'||hook==='sustain')?unitSourceHeroIds(unit):null;
      const recruitEnvoy=hook==='recruit'?details.recruitEnvoyId??null:null;
      const year=!skipFacts&&(!fields||fields.has('gameYear'))?calendarDate(s.time,s.startYear,s.startMonth).year:0;
      const residentIds=resident.length?new Set(resident.map(h=>h.id)):null,deputyIds=unit?.deputies?.length?new Set(unit.deputies):null;
      let cached=null;
      if(tickHookPools&&registry===SKILLS.registry&&!recruitEnvoy&&sourceMode!=='all'){
        if(filterProduction)cached=tickHookPool(owner,'production+capture',productionSourceIds(registry),pool);
        else if(sourceMode==='event')cached=tickHookPool(owner,'event',eventHeroIds,pool);
        else cached=tickHookPool(owner,hook,hookIds,pool);
      }
      sources=[];
      const addSource=h=>{
        if(!h.owner||h.owner!==owner||isolated&&h.id!==commander)return;
        if(!cached){
          if(filterProduction){if(!productionIds.has(h.id)&&!captureIds.has(h.id))return;}
          else if(recruitEnvoy){if(h.id!==recruitEnvoy&&h.id!==rulerId)return;}
          else if(sourceMode!=='all'&&!(sourceMode==='event'?eventHeroIds.has(h.id):hookIds.has(h.id)||!!extraIds?.has(h.id)))return;
        }
        // Event scouting only reads roles, and cooldown-free heroes ignore silence here.
        let blockCooldown=false;
        if(hook!=='status'&&sourceMode!=='event'&&heroHasCooldownSkill(registry,h.id)){
          if(hasOfficerStatus(s,h,'silence'))blockCooldown=true;
          else{const location=h.city?city(s,h.city):s.armies.find(a=>a.id===h.army);blockCooldown=!!location?.statuses?.some(e=>['silence','stun'].includes(e.type)&&e.expiresAt>s.time)&&!immuneToNegative(s,location);}
        }
        let facts;
        if(skipFacts)facts=EMPTY_FACTS;
        else{
          facts=skillSourceFacts(s,h,unit,year,rulerId,fields);
          if(!fields||fields.has('sourceIsInjured'))facts.sourceIsInjured=Number(h.id===details.injuredHeroId);
          if(hook==='damage'&&(!fields||fields.has('fervorAgainst')))facts.fervorAgainst=Math.max(0,...(unit?.statuses||[]).filter(e=>e.type==='fervor'&&e.skillGrant&&e.sourceHeroId===h.id&&statusAvailable(s,unit,e)&&e.targetId===details.opponent?.id&&(!unit.fieldTarget||unit.fieldTarget===e.targetId)).map(e=>e.stacks));
          if(!fields||fields.has('careerStacks'))facts.careerStacks=Object.values(h.skillCareer??{}).reduce((n,sites)=>n+sites.length,0);
          if(!fields||fields.has('sourceCommandGap'))facts.sourceCommandGap=h.command-(leader?.command??h.command);
          if(!fields||fields.has('sourceIntelligenceGap'))facts.sourceIntelligenceGap=h.intelligence-(leader?.intelligence??h.intelligence);
        }
        sources.push({id:h.id,owner:h.owner,facts,hasFacts:facts!==EMPTY_FACTS,blockCooldown,roles:[
          ...(h.id===commander?['commander']:[]),...(deputyIds?.has(h.id)?['deputy']:[]),...(residentIds?.has(h.id)?['resident']:[]),...(h.id===governorId?['governor']:[])
        ]});
      };
      if(cached){
        if(extraIds?.size){
          // Merge unit-referenced heroes back in faction-roster order.
          const extra=[];for(const id of extraIds){const i=cached.indexes.get(id);if(i!==undefined)extra.push(i);}extra.sort((a,b)=>a-b);
          const order=cached.order;let i=0,j=0;
          while(i<order.length||j<extra.length){
            if(j>=extra.length||i<order.length&&order[i]<extra[j])addSource(pool[order[i++]]);
            else if(i>=order.length||extra[j]<order[i])addSource(pool[extra[j++]]);
            else{addSource(pool[order[i++]]);j++;}
          }
        }else for(const h of cached.heroes)addSource(h);
      }else for(const h of pool)addSource(h);
      if(filterProduction)tickProductionSources?.set(unit,{owner,sources,factsSkipped:skipFacts});
    }
    // Build the context in place; every spread here used to allocate another full object graph per hook call.
    const context=skillFacts(s,unit,hook,details,fields);
    context.commanderInjured=Number(unit?.defense===undefined&&leader?.injuryRemaining>0);
    context.hasGovernor=Number(!!governorId);
    context.residentCount=resident.length;
    context.deputyCount=unit?.deputies?.length??0;
    context.commanderIsRuler=Number(!!commander&&rulerId===commander);
    context.region=WORLD.byId[unit?.id]?.region;
    context.mountainCity=Number(unit?.defense!==undefined&&WORLD.byId[unit.id]?.terrainTags?.includes('mountain'));
    context.publicSupport=unit?.publicSupport;
    if(unit?.defense!==undefined)context.recoveryRemaining=Math.max(0,(unit.recoveryUntil??0)-s.time);
    context.troops=unit?.troops;
    if(unit?.troops>0){context.cavalryRatio=(unit.cavalry??0)/unit.troops;context.archerRatio=(unit.archers??0)/unit.troops;context.shieldRatio=(unit.shields??0)/unit.troops;context.yellowFollowersRatio=(unit.yellowFollowers??0)/unit.troops;}
    if(details.target){context.targetCommand=details.target.command;context.targetMight=details.target.might;context.targetIntelligence=details.target.intelligence;context.targetPolitics=details.target.politics;}
    if(details.recruitFromEnemyCity!==undefined)context.recruitFromEnemyCity=Number(details.recruitFromEnemyCity);
    Object.assign(context,details);
    context.siteKind=unit?.defense!==undefined?(isPass(unit)?'pass':'city'):'army';
    context.unitKind=unit?.defense!==undefined?'city':'army';
    context.hook=hook;context.owner=owner;context.cityBonusRanking=unit?.defense!==undefined;context.governorId=governorId;
    return {sources,context};
  }
  function castStanceRows(s,u){if(!u?.hero||!heroSkills(u.hero).some(d=>SKILLS.hasHook(d,'castResponse')))return [];const {sources,context}=skillContext(s,u,'castResponse');return EFFECTS.collect(SKILLS.registry,sources,context).filter(e=>e.handler==='castStance');}
  function castGrantActive(s,u,e){if(!e.castGrant)return true;const h=s.heroes.find(h=>h.id===e.sourceHeroId);return u.defense===undefined&&e.sourceUnitId===u.id&&h?.owner===u.owner&&h.army===u.id&&u.hero===h.id;}
  function castStanceActive(s,u,e){const owner=s.armies.find(a=>a.id===u.id)??u;return !!owner.statuses?.some(g=>g.type===e.anchorStatus&&g.sourceHeroId===e.sourceId&&g.castGrant?.skillId===e.skillId&&g.castGrant.ruleId===e.ruleId&&g.expiresAt>s.time&&castGrantActive(s,u,g));}
  function applyCastResponses(s,h,skillId){const u=casterUnit(s,h);if(!u)return;for(const e of castStanceRows(s,u))if(e.sourceId===h.id&&e.activatedBy===skillId){if(e.grants.some(g=>!EFFECTS.statusDefinition(g.status)||EFFECTS.statusDefinition(g.status).negative))continue;for(const g of e.grants)applyNamedStatus(s,u,g.status,g.duration,u,{sourceHeroId:h.id,castGrant:{skillId:e.skillId,ruleId:e.ruleId,at:s.time}});}syncSkillStatuses(s,u);}
  function factionGrowthBonuses(s,sources,context,registry=SKILLS.registry){
    if(!['production','diplomacy'].includes(context.hook)||context.hook==='production'&&context.siteKind!=='city')return [];
    return EFFECTS.collect(registry,sources,{...context,hook:'capture'}).filter(e=>e.handler==='factionCaptureGrowth').flatMap(e=>e.bonuses.filter(b=>b.hook===context.hook).map(b=>({kind:'modifier',...b,value:b.value*(s.skillFactionCaptures?.[context.owner]?.[e.skillId]?.length??0),sourceId:e.sourceId,skillId:e.skillId,scope:e.scope,rankCityBonus:e.rankCityBonus})));
  }
  function armyOrderDefinition(h){const o=h?.skillArmyOrder;return o&&SKILLS.registry.bindings[h.id]?.includes(o.skillId)?SKILLS.registry.byId[o.skillId]?.rules.find(r=>r.id===o.ruleId)?.effects.find(e=>e.handler==='armyOrder'):null;}
  // Every army movement query scans for active orders; keep the (usually empty) list per state.
  const armyOrderIndexes=new WeakMap();let armyOrderVersion=0;
  function armyOrderHeroes(s){
    const cached=armyOrderIndexes.get(s);
    if(cached&&cached.version===armyOrderVersion&&cached.source===s.heroes)return cached.rows;
    const rows=s.heroes.filter(h=>h.skillArmyOrder!==undefined);
    armyOrderIndexes.set(s,{version:armyOrderVersion,source:s.heroes,rows});
    return rows;
  }
  function armyOrderTargets(s,h,e){if(e?.selector==='ownBesieged')return s.cities.filter(c=>c.owner===h?.owner&&besiegers(s,c).length>0);const home=city(s,h?.city);return home&&localHeroes(s,home).includes(h)?s.cities.filter(c=>unitHostile(s,home,c)&&s.cities.some(origin=>origin.owner===h.owner&&armyRoute(s,origin.id,c.id,h.owner))):[];}
  function armyOrderBonuses(s,u,hook,details){
    if(!u||u.defense!==undefined||u.troops<=0||!['movement','damage'].includes(hook))return [];
    const out=[];
    for(const h of armyOrderHeroes(s)){const o=h.skillArmyOrder,e=armyOrderDefinition(h);if(!e||o.owner!==u.owner||o.expiresAt<=s.time||e.selector==='ownBesieged'&&city(s,o.target)?.owner!==o.owner||isIsolated(s,u)&&u.hero!==h.id)continue;
      let stat,value;
      if(hook==='movement'&&armyDestination(u)===o.target){stat='movementSpeed';value=e.speed;}
      if(hook==='damage'&&details.damageKind==='normal'&&details.opponent?.id===o.target&&details.opponent.defense!==undefined&&u.to===o.target&&u.progress>=1&&!u.fieldTarget&&unitHostile(s,u,details.opponent)&&s.armies.filter(a=>a.owner===o.owner&&a.to===o.target&&a.progress>=1&&!a.fieldTarget&&a.troops>=e.minimum).length>=e.count){stat='damageDealt';value=e.damage;}
      if(stat)out.push({kind:'modifier',stat,operation:'percent',value,sourceId:h.id,skillId:o.skillId});
    }return out;
  }
  function validateFactionSkillRecords(s){
    for(const h of s.heroes)if(h.skillArmyOrder!==undefined){const o=h.skillArmyOrder,e=armyOrderDefinition(h);if(!exactKeys(o,['skillId','ruleId','owner','target','expiresAt'])||!e||!Object.hasOwn(factionsFor(s),o.owner)||!city(s,o.target)||!Number.isFinite(o.expiresAt)||o.expiresAt<0||o.expiresAt>s.time+e.duration)throw Error('势力军令记录无效');}
    if(s.skillFactionCaptures===undefined)return;
    if(!eventObject(s.skillFactionCaptures)||!Object.keys(s.skillFactionCaptures).length)throw Error('势力成长记录无效');
    for(const [owner,records] of Object.entries(s.skillFactionCaptures)){
      if(!Object.hasOwn(factionsFor(s),owner)||!eventObject(records)||!Object.keys(records).length)throw Error('势力成长归属无效');
      for(const [id,sites] of Object.entries(records)){const e=SKILLS.registry.byId[id]?.rules.flatMap(r=>r.effects).find(e=>e.handler==='factionCaptureGrowth');if(!e||!Array.isArray(sites)||!sites.length||sites.length>e.max||new Set(sites).size!==sites.length||sites.some(id=>!city(s,id)||isPass(city(s,id))))throw Error('势力占城记录无效');}
    }
  }
  function battleReductionRecipients(s,a,e){
    const friends=s.armies.filter(b=>b!==a&&b.owner===a.owner&&b.troops>0&&sameBattle(s,a,b));
    if(e.requiresPartner&&!friends.some(b=>b.troops>=e.minimum&&s.heroes.some(h=>h.id===b.hero&&h.army===b.id&&h.owner===b.owner)))return [];
    return [a,...(e.limit==='all'?friends:friends.sort((x,y)=>x.troops-y.troops||x.id.localeCompare(y.id)).slice(0,e.limit))];
  }
  function auraPulseEffect(s,u,heroId,skillId,ruleId){
    if(!u||u.troops<=0||!u.fighting||!u.fieldTarget)return null;
    const {sources,context}=skillContext(s,u,'aura');
    return EFFECTS.collect(SKILLS.registry,sources,context).find(e=>e.handler==='battleReduction'&&e.sourceId===heroId&&e.skillId===skillId&&e.ruleId===ruleId&&u.troops>=e.minimum)??null;
  }
  function modifierGrantCondition(e){const g=e.skillModifier;return g?SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId)?.effects.find(x=>x.handler==='grantModifiers')?.condition:undefined;}
  function skillEffects(s,unit,hook,details={},registry=SKILLS.registry){
    if(!registry.list.length)return [];
    // These hooks draw only from faction sources and unit status rows (or stored civil bonuses); skip the full context when neither exists.
    if(registry===SKILLS.registry){
      const noStatus=h=>!unit?.statuses?.some(e=>e.modifiers?.some(m=>m.hook===h));
      if((hook==='capacity'||hook==='repair'||hook==='morale')&&!ownerProvidesHook(s,unit?.owner,hook)&&noStatus(hook))return [];
      if(hook==='production'&&!ownerProvidesHook(s,unit?.owner,'production')&&!ownerProvidesHook(s,unit?.owner,'capture')&&!unit?.skillCivil&&!unit?.statuses?.some(e=>e.modifiers?.some(m=>m.hook==='production')||choiceDefinition(e)?.cityBranches))return [];
    }
    const {sources,context}=skillContext(s,unit,hook,details,false,registry===SKILLS.registry&&hook==='production',null,registry),effects=EFFECTS.collect(registry,sources,context);
    effects.push(...factionGrowthBonuses(s,sources,context,registry),...armyOrderBonuses(s,unit,hook,details),...councilModifierEffects(s,unit,hook,details),...cityDepartureEffects(s,unit,hook));
    for(const status of unit?.statuses||[])if((!status.skillModifier||hook==='production'||details.damageKind==='normal')&&status.modifiers.some(m=>m.hook===hook)&&statusAvailable(s,unit,status)&&EFFECTS.matchesCondition(modifierGrantCondition(status),context)&&!(status.negative&&hook!=='status'&&immuneToNegative(s,unit,status.type)))for(const m of status.modifiers)if(m.hook===hook)effects.push({kind:'modifier',...m,...(status.skillModifier?{sourceId:status.sourceHeroId,skillId:status.skillModifier.skillId}:{})});
    if(hook==='damage'&&details.damageKind==='normal'&&unit?.fieldTarget){const seen=new Set();for(const a of s.armies)if(a.owner===unit.owner&&a.fieldTarget&&a.fighting&&a.troops>0&&(a===unit||!isIsolated(s,unit)&&sameBattle(s,a,unit))){const q=skillContext(s,a,'aura');for(const e of EFFECTS.collect(registry,q.sources,q.context))if(e.handler==='battleReduction'&&a.troops>=e.minimum&&!seen.has(e.skillId)){const chosen=battleReductionRecipients(s,a,e);if(chosen.includes(unit)){seen.add(e.skillId);effects.push(e);}}}}
    if(hook==='damage'&&details.damageKind==='normal')for(const row of unit?.skillEvents?.rules??[]){const rule=SKILLS.registry.byId[row.skillId]?.rules.find(r=>r.id===row.ruleId),effect=rule?.effects[0],source=sources.find(h=>h.id===row.heroId);if(effect?.handler==='combatModifiers'&&row.stacks>0&&(!rule.trigger.sameTarget||row.timedTarget?.[0]===details.opponent?.id&&row.timedTarget?.[1]===details.opponent?.owner)&&source&&(!source.blockCooldown||!registry.byId[row.skillId]?.cooldown)&&EFFECTS.eligibleRule({...rule,hook:'damage'},source,{...context,...source.facts}))for(const m of effect.modifiers)effects.push({...m,value:m.value*row.stacks,sourceId:row.heroId,skillId:row.skillId});}
    if(hook==='damage'&&details.damageKind==='normal')for(const row of unit?.skillEvents?.rules??[]){if(!row.battleBuff)continue;const rule=SKILLS.registry.byId[row.skillId]?.rules.find(r=>r.id===row.ruleId),effect=rule?.effects.find(e=>e.handler==='battlePackage'),source=sources.find(h=>h.id===row.heroId);if(effect&&source&&EFFECTS.eligibleRule({...rule,hook:'damage',condition:undefined},source,context))for(const m of effect.modifiers)effects.push({...m,sourceId:row.heroId,skillId:row.skillId});}
    if(hook==='damage'&&details.damageKind==='normal')for(const e of castStanceRows(s,unit))if(!castStanceActive(s,unit,e))effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-e.reduction,sourceId:e.sourceId,skillId:e.skillId});
    const expedition=skillExpedition(s,unit);if(expedition&&hook==='movement')effects.push({kind:'modifier',stat:'movementSpeed',operation:'percent',value:expedition.effect.speedBonus,sourceId:expedition.hero.id,skillId:unit.skillExpedition.skillId});
    if(hook==='production'&&unit?.defense!==undefined)effects.push(...civilBonuses(s,unit,effects));
    if(unit?.defense!==undefined&&(hook==='production'||hook==='damage'&&details.damageKind==='normal'))for(const e of unit.statuses??[]){
      const branches=choiceDefinition(e)?.cityBranches;if(!branches||!statusAvailable(s,unit,e))continue;
      const fighting=besiegers(s,unit).length>0;
      if(hook==='production'&&!fighting||hook==='damage'&&fighting)effects.push({kind:'modifier',stat:hook==='production'?'recruitment':'damageTaken',operation:'percent',value:hook==='production'?branches.recruitment:-branches.guard,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});
    }
    if(['damage','loss'].includes(hook))for(const e of unit?.statuses||[]){const c=choiceDefinition(e);if(c?.guard&&statusAvailable(s,unit,e))effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-c.guard,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});}
    return effects;
  }
  const grantId=(type,hero,skill,rule)=>'effect:'+type+':'+hero+':'+skill+':'+rule;
  function residentEnemyGrant(e){const rule=SKILLS.registry.byId[e?.skillGrant?.skillId]?.rules.find(r=>r.id===e.skillGrant.ruleId);return rule?.scope==='resident'&&rule.hook==='combatTarget'&&rule.trigger.allBesiegers&&rule.effects.some(x=>x.handler==='grantUnitEndStatus'&&x.tether&&x.status===e.type);}
  function grantActive(s,u,e,pack=null){
    const g=e.skillGrant;if(!g)return true;
    const def=SKILLS.registry.byId[g.skillId],rule=def?.rules.find(r=>r.id===g.ruleId);if(!rule)return false;
    if(residentEnemyGrant(e)){const origin=s.cities.find(c=>c.id===e.sourceUnitId);if(!origin)return false;const {sources,context}=skillContext(s,origin,rule.hook,{}),source=sources.find(h=>h.id===e.sourceHeroId);return !!source&&source.owner===origin.owner&&EFFECTS.eligibleRule(rule,source,{...context,...source.facts});}
    const pulse=rule.effects.find(x=>x.handler==='grantAuraStatus');
    if(pulse){const origin=s.armies.find(a=>a.id===e.sourceUnitId);return u.defense===undefined&&origin?.owner===u.owner&&origin.fieldJoinedAt===g.battleAt&&!!auraPulseEffect(s,origin,e.sourceHeroId,g.skillId,pulse.aura);}
    const {sources,context}=pack??skillContext(s,u,'sustain',{}),source=sources.find(h=>h.id===e.sourceHeroId);
    if(!source||source.owner!==u.owner)return false;
    const stance=rule.effects.find(x=>x.handler==='castStance');if(stance)return EFFECTS.eligibleRule({...rule,hook:'sustain'},source,{...context,...source.facts})&&!castStanceActive(s,u,{...stance,sourceId:source.id,skillId:g.skillId,ruleId:g.ruleId});
    // Tethered timed grants retain their duration until the source leaves its role.
    return EFFECTS.eligibleRule(rule.hook==='sustain'?rule:{...rule,condition:undefined,when:undefined},source,{...context,...source.facts});
  }
  function validSustainSource(s,u,heroId,g,type){
    const rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);
    return !!g&&SKILLS.registry.bindings[heroId]?.includes(g.skillId)&&rule?.hook==='sustain'&&rule.effects.some(e=>e.handler==='sustainStatus'&&e.status===type)&&grantActive(s,u,{sourceHeroId:heroId,skillGrant:g});
  }
  function syncSkillStatuses(s,u){
    if(u)cleanupTroopGuards(u);
    if(!u||u.defense===undefined&&u.troops<=0)return;
    // Without sustain/cast sources (and no granted statuses to validate) this call cannot change anything.
    if(!u.statuses?.some(e=>e.skillGrant||e.castGrant)&&!ownerProvidesHook(s,u.owner,'sustain')&&!heroProvidesHook(u.hero,'castResponse'))return;
    const pack=skillContext(s,u,'sustain');
    if(u.statuses)u.statuses=u.statuses.filter(e=>(!e.skillGrant||grantActive(s,u,e,pack))&&castGrantActive(s,u,e));
    const {sources,context}=pack;
    for(const e of EFFECTS.collect(SKILLS.registry,sources,context))if(e.handler==='sustainStatus'){
      const id=grantId(e.status,e.sourceId,e.skillId,e.ruleId);
      if(!u.statuses?.some(x=>x.id===id))applyNamedStatus(s,u,e.status,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:e.sourceId,skillGrant:{skillId:e.skillId,ruleId:e.ruleId}});
    }
    for(const e of castStanceRows(s,u))if(!castStanceActive(s,u,e)){const id=grantId(e.restStatus,e.sourceId,e.skillId,e.ruleId);if(!u.statuses?.some(g=>g.id===id))applyNamedStatus(s,u,e.restStatus,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:e.sourceId,skillGrant:{skillId:e.skillId,ruleId:e.ruleId}});}
  }
  function allNamedStatuses(s,u,type){return (u?.statuses||[]).filter(e=>e.type===type&&statusAvailable(s,u,e)&&(!e.negative||!immuneToNegative(s,u,e.type)));}
  // Sparse v20 event records. Unit records end with their sources; hero cooldowns survive relocation.
  const eventObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const exactKeys=(v,keys)=>eventObject(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const eventKey=r=>JSON.stringify([r.heroId,r.skillId,r.ruleId]);
  const eventHeroIds=new Set(Object.entries(SKILLS.registry.bindings).filter(([,ids])=>ids.some(id=>SKILLS.registry.byId[id].rules.some(r=>SKILLS.eventHooks.includes(r.hook)))).map(([heroId])=>heroId));
  const eventRuleRows=new Map();
  function eventRulesFor(heroId){
    let rows=eventRuleRows.get(heroId);
    if(!rows){
      rows=[];
      for(const skillId of SKILLS.registry.bindings[heroId]||[]){const def=SKILLS.registry.byId[skillId];
        for(const rule of def.rules)if(SKILLS.eventHooks.includes(rule.hook))rows.push({skillId,def,rule,scan:{...rule,condition:undefined,when:rule.when?Object.fromEntries(Object.entries(rule.when).filter(([k])=>['role','unitKind'].includes(k))):undefined}});
      }
      eventRuleRows.set(heroId,rows);
    }
    return rows;
  }
  let tickEventCandidates=null;
  function computeEventCandidates(s,u){
    const {sources,context}=skillContext(s,u,'status',{},true,false,'event'),rows=[];
    for(const source of sources){if(source.owner!==u.owner)continue;
      for(const row of eventRulesFor(source.id))if(EFFECTS.eligibleRule(row.scan,source,context))rows.push({heroId:source.id,skillId:row.skillId,ruleId:row.rule.id,def:row.def,rule:row.rule});
    }return rows;
  }
  // Event rows read only source roles, so a unit's row set is stable until its owner,
  // commander, governor, deputies or stationed heroes change.
  function eventCandidateSignature(s,u){
    const residents=localHeroes(s,u);let commander=u.hero;
    if(residents.length){let bestId=null,bestCommand=-Infinity;for(const h of residents){const command=heroEffectiveCommand(h);if(bestId===null||command>bestCommand){bestId=h.id;bestCommand=command;}}commander=bestId;}
    let residentIds='';for(const h of residents)residentIds+=(residentIds?',':'')+h.id;
    return (u.owner??'')+'|'+(commander??'')+'|'+(u.governor??'')+'|'+(u.deputies?.join(',')??'')+'|'+residentIds;
  }
  function eventCandidates(s,u){
    const pool=tickHeroesByOwner?.get(u.owner)??s.heroes;
    if(!pool.some(h=>h.owner===u.owner&&eventHeroIds.has(h.id)))return [];
    if(!tickEventCandidates)return computeEventCandidates(s,u);
    const signature=eventCandidateSignature(s,u),hit=tickEventCandidates.get(u);
    if(hit&&hit.signature===signature)return hit.rows;
    const rows=computeEventCandidates(s,u);tickEventCandidates.set(u,{signature,rows});return rows;
  }
  function eventMemory(s,u,migrate=false,candidates=null){
    candidates??=eventCandidates(s,u);
    if(!candidates.length||u.troops<=0){delete u.skillEvents;return null;}
    let m=u.skillEvents;
    if(!m||m.owner!==u.owner){
      const fighting=u.defense!==undefined?s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===u.id&&!a.fieldTarget&&unitHostile(s,a,u)):!!u.fighting;
      m={version:1,owner:u.owner,active:migrate&&fighting,idle:0,rules:[]};
      if(!candidates.every(r=>r.rule.hook==='officerInjured'&&!r.rule.trigger.once&&!r.rule.trigger.cooldown))u.skillEvents=m;
    }
    const keys=new Set(candidates.map(eventKey));m.rules=m.rules.filter(r=>keys.has(eventKey(r)));
    for(const r of candidates)if(!m.rules.some(x=>eventKey(x)===eventKey(r))){const initialContact=r.rule.trigger.firstContact&&migrate&&u.fighting?combatOpponent(s,u):null;m.rules.push({heroId:r.heroId,skillId:r.skillId,ruleId:r.ruleId,clock:initialContact?1:r.rule.hook==='combatThreshold'&&migrate&&u.fighting?r.rule.trigger.after:0,windowUntil:0,consumed:migrate&&(['cityThreshold','moraleThreshold'].includes(r.rule.hook)?EFFECTS.matchesCondition(r.rule.condition,skillFacts(s,u,r.rule.hook,{})):r.rule.hook==='combatThreshold'&&!!u.fighting),...(r.rule.trigger.rearmAfter?{entryUsed:migrate,entryIdle:0}:{}),...(r.rule.trigger.once||r.rule.trigger.firstAttack?{sortieUsed:migrate}:{}),...(r.rule.trigger.afterLoss?{lossStarted:false,stacks:0}:{}),...(r.rule.trigger.sameTarget?{timedTarget:null,targetIdle:0,stacks:0}:{}),...(r.rule.trigger.everyAttacks||r.rule.trigger.everyHits?{attackCount:0,...(r.rule.trigger.resetOnTargetChange?{attackTarget:null}:{})}:{}),...(r.rule.hook==='combatTarget'||r.rule.trigger.perTarget?{targets:initialContact?[[initialContact.id,initialContact.owner]]:[]}:{}),...(r.rule.trigger.unengagedTarget?{openingTargets:[]}:{}),...(r.rule.hook==='reinforce'?{arrivalSite:migrate&&u.progress>=1?[u.to,u.owner]:null}:{}),...(r.rule.effects.some(e=>e.handler==='battlePackage')?{battleBuff:false}:{})});}
    return m;
  }
  function advanceCityThresholds(s,c){advanceUnitThresholds(s,c,'cityThreshold');}
  function advanceMoraleThresholds(s,u,initial=false){
    if(initial||u.skillEvents?.rules.some(r=>SKILLS.registry.byId[r.skillId]?.rules.some(rule=>rule.id===r.ruleId&&rule.hook==='moraleThreshold')))advanceUnitThresholds(s,u,'moraleThreshold');
  }
  function advanceUnitThresholds(s,c,hook){
    const all=eventCandidates(s,c),candidates=all.filter(r=>r.rule.hook===hook);if(!candidates.length)return;
    const m=eventMemory(s,c,false,all);if(!m)return;
    for(const r of candidates){const row=eventRow(m,r),below=EFFECTS.matchesCondition(r.rule.condition,skillFacts(s,c,r.rule.hook,{},hookContextFields(r.rule.hook)));
      if(!below){row.consumed=false;continue;}
      if(row.consumed)continue;row.consumed=true;
      if(eventEligible(s,c,r,{}))commitSkillEvent(s,c,r,c,m);
    }
  }
  function battleGrantActive(u,e){return !e.battleGrant||e.sourceUnitId===u.id&&u.skillEvents?.rules.some(r=>r.heroId===e.sourceHeroId&&r.skillId===e.battleGrant.skillId&&r.ruleId===e.battleGrant.ruleId&&r.battleBuff);}
  function cleanupBattleGrants(u){if(u.statuses)u.statuses=u.statuses.filter(e=>battleGrantActive(u,e));}
  function cleanupSkillEvents(s){for(const u of [...s.cities,...s.armies]){if(u.skillEvents)eventMemory(s,u);cleanupOpeningTargets(s,u);cleanupBattleGrants(u);syncSkillStatuses(s,u);}}
  function eventRow(m,r){return m.rules.find(x=>eventKey(x)===eventKey(r));}
  function eventEligible(s,u,r,details){
    const {sources,context}=skillContext(s,u,r.rule.hook,details),source=sources.find(x=>x.id===r.heroId);
    return !!source&&source.owner===u.owner&&(!source.blockCooldown||!r.def.cooldown)&&EFFECTS.eligibleRule(r.rule,source,{...context,...source.facts});
  }
  function spendEventCooldown(s,h,r){
    h.skillCooldowns??={version:1,readyAt:{}};h.skillCooldowns.readyAt[r.skillId]=s.time+skillCooldownDuration(s,h,r.def.cooldown);
  }
  function commitSkillEvent(s,u,r,target,m,queuedHits=null,snapshotTargets=null,lossAmount=null){
    const h=s.heroes.find(h=>h.id===r.heroId),t=r.rule.trigger,row=eventRow(m,r);
    if(!h||u.troops<=0||(t.once||t.firstAttack)&&row.sortieUsed||t.cooldown&&!t.resetCooldown&&(h.skillCooldowns?.readyAt[r.skillId]??0)>s.time)return false;
    if(t.perTarget&&(!target||row.targets.some(p=>p[0]===target.id&&p[1]===target.owner)))return false;
    const window=t.window&&m.rules.find(x=>x.heroId===r.heroId&&x.skillId===r.skillId&&x.ruleId===t.window);
    if(t.window){
      if(!window||window.consumed||window.windowUntil<=s.time)return false;
      const grant=(u.statuses||[]).find(e=>e.eventGrant?.skillId===r.skillId&&e.eventGrant.ruleId===t.window&&e.sourceHeroId===r.heroId&&e.sourceUnitId===u.id&&e.eventGrant.at+r.def.rules.find(x=>x.id===t.window).trigger.opensWindow===window.windowUntil&&statusAvailable(s,u,e));
      if(!grant)return false;
    }
    // Plan the complete bounded action list before mutation. Immunity is a legal consumed trigger.
    const friends=s.armies.filter(a=>a.owner===u.owner&&sameBattle(s,u,a));
    const snapshotFriends=target?.defense!==undefined&&u.progress>=1&&!u.fieldTarget?besiegers(s,target).filter(a=>a!==u&&a.owner===u.owner):friends.filter(a=>u.fieldJoinedAt===undefined||a.fieldJoinedAt===undefined||a.fieldJoinedAt<=u.fieldJoinedAt);
    const plans=r.rule.effects.flatMap(e=>e.target==='smallestFriends'?[...snapshotFriends].sort((a,b)=>a.troops-b.troops||a.id.localeCompare(b.id)).slice(0,e.limit).map(v=>({effect:e,target:v})):e.handler==='grantAuraStatus'?(()=>{const aura=auraPulseEffect(s,u,r.heroId,r.skillId,e.aura);return aura&&Number.isFinite(u.fieldJoinedAt)?battleReductionRecipients(s,u,aura).filter(v=>v===u||!isIsolated(s,v)).map(v=>({effect:e,target:v})):[];})():e.target==='battleEnemies'?(snapshotTargets??(r.rule.hook==='reinforce'?reinforcementEnemies(s,u,target):s.armies.filter(a=>sameBattle(s,u,a)&&unitHostile(s,u,a)&&(u.fieldJoinedAt===undefined||a.fieldJoinedAt<=u.fieldJoinedAt)))).map(v=>({effect:e,target:v})):[{effect:e,target:e.target==='self'?u:e.target==='lowestFriend'?[...friends].sort((a,b)=>a.morale-b.morale||a.id.localeCompare(b.id))[0]:e.target==='largestBattleEnemy'?s.armies.filter(a=>sameBattle(s,u,a)&&unitHostile(s,u,a)).sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id))[0]:e.target==='largestBesieger'?[...besiegers(s,u)].sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id))[0]:target}]);
    if(plans.some(p=>!p.target||['grantStatus','grantUnitEndStatus','grantSortieStatus'].includes(p.effect.handler)&&!EFFECTS.statusDefinition(p.effect.status)||p.effect.handler==='grantAuraStatus'&&(!EFFECTS.statusDefinition(p.effect.status)||EFFECTS.statusDefinition(p.effect.status).negative)||p.effect.handler==='grantUnitEndStatus'&&!EFFECTS.statusDefinition(p.effect.status)?.negative||p.effect.handler==='entryImpact'&&!Array.isArray(queuedHits)||(p.effect.grants??[]).some(g=>!EFFECTS.statusDefinition(g.status)||EFFECTS.statusDefinition(g.status).negative)))return false;
    for(const {effect:e,target:v} of plans){
      if(v.troops<=0)continue;
      if(e.handler==='grantAuraStatus')applyNamedStatus(s,v,e.status,e.duration,u,{sourceHeroId:h.id,skillGrant:{skillId:r.skillId,ruleId:r.ruleId,battleAt:u.fieldJoinedAt}});
      else if(e.handler==='limitSortieStatus'){
        // Shorten only the still-existing grant from this source; never recreate a dispelled status.
        for(const status of v.statuses??[])if(status.sourceUnitId===u.id&&status.sourceHeroId===h.id&&status.sortieGrant?.skillId===r.skillId&&status.sortieGrant.ruleId===e.grant){
          status.expiresAt=Math.min(status.expiresAt,s.time+e.duration);if(status.shieldUntil!==undefined)status.shieldUntil=Math.min(status.shieldUntil,status.expiresAt);
          delete status.until;delete status.sortieGrant;
        }
      }else if(e.handler==='grantSortieStatus')applySortieStatus(s,v,e.status,u,{sourceHeroId:h.id});
      else if(e.handler==='grantUnitEndStatus')applyNamedStatus(s,v,e.status,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'unitEnd',...(e.tether?{skillGrant:{skillId:r.skillId,ruleId:r.ruleId}}:{})});
      else if(e.handler==='grantStatus'){
        if(e.durationMode==='minimumRemaining'&&(namedStatus(s,v,e.status)?.expiresAt??0)>=s.time+e.duration)continue;
        const applied=applyNamedStatus(s,v,e.status,e.until?Number.MAX_SAFE_INTEGER-s.time:e.duration,u,{sourceHeroId:h.id,...(e.until?{until:e.until}:{}),...(e.removeBelowTroops!==undefined?{troopGuard:{skillId:r.skillId,ruleId:r.ruleId,at:s.time}}:{}),...(e.tether?{skillGrant:{skillId:r.skillId,ruleId:r.ruleId}}:{})});
        if(applied&&e.removeBelowTroops!==undefined)cleanupTroopGuards(v);
        if(applied&&t.opensWindow){const grant=v.statuses.find(x=>x.id==='effect:'+EFFECTS.statusDefinition(e.status).id);grant.eventGrant={skillId:r.skillId,ruleId:r.ruleId,at:s.time};}
      }else if(e.handler==='battlePackage'){
        if(e.cleanse&&v.statuses)v.statuses=v.statuses.filter(status=>!status.negative);
        row.battleBuff=true;
        for(const g of e.grants??[])applyNamedStatus(s,v,g.status,g.duration,u,{sourceHeroId:h.id});
        if(e.shield>0)applyNamedStatus(s,v,'shield',Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'sortieEnd',shieldAmount:e.shield,battleGrant:{skillId:r.skillId,ruleId:r.ruleId}});
      }else if(e.handler==='entryImpact'){
        const amount=Math.min(u.troops,v.troops)*Math.min(e.maxRatio,Math.max(0,armyCombatStats(s,u)[e.attribute])*e.ratio);
        queuedHits.push(troopLossHit(s,v,amount,u));
      }else if(e.handler==='grantModifiers')applyModifierGrant(s,v,h.id,r.skillId,r.ruleId,e.modifiers,e.duration,e.negative===true);
      else if(e.handler==='reflectLoss'){if(Number.isFinite(lossAmount)&&lossAmount>0&&v.troops>0)dealTroopLoss(s,v,lossAmount*e.ratio,u,{true:true});}
      else if(e.handler==='hitDamage'){const stats=h.id===u.hero?armyCombatStats(s,u):sortieHeroStats(h,u);const amount=Math.max(0,(stats?.[e.attribute]??0))*e.ratio;if(amount>0&&v.troops>0)dealTroopLoss(s,v,amount,u);}
      else if(e.handler==='healWounded'){if(healWounded(s,v,v.wounded*e.ratio,u,{sourceHeroId:h.id})<=0)return false;}
      else if(e.handler==='changeMorale')changeMorale(s,v,e.amount<0?e.amount:Math.max(0,Math.min(e.amount,e.max-v.morale)),u,{sourceHeroId:h.id});
    }
    if(t.perTarget)row.targets.push([target.id,target.owner]);
    if(t.cooldown)spendEventCooldown(s,h,r);
    if(t.opensWindow){row.windowUntil=s.time+t.opensWindow;row.consumed=false;}
    if(window)window.consumed=true;
    return true;
  }
  function idleSkillEvents(m,candidates,seconds){
    m.idle=Math.min(5,m.idle+seconds);
    if(m.idle>=5-1e-9){m.idle=5;m.active=false;for(const r of candidates){const row=eventRow(m,r);if(r.rule.trigger.resetAfter===5){row.clock=0;if(r.rule.trigger.resetOnTargetChange||r.rule.trigger.everyHits&&r.rule.hook==='lossTaken'){row.attackCount=0;if(r.rule.trigger.resetOnTargetChange)row.attackTarget=null;}if(r.rule.trigger.afterLoss){row.lossStarted=false;row.stacks=0;}if(r.rule.hook==='combatTarget'||r.rule.trigger.perTarget)row.targets=[];}if(row.battleBuff!==undefined)row.battleBuff=false;if(!r.rule.trigger.once&&!['cityThreshold','moraleThreshold'].includes(r.rule.hook)){row.windowUntil=0;row.consumed=false;}}}
  }
  function skillExpedition(s,u){const g=u?.skillExpedition;if(!g||u.defense!==undefined||u.troops<=0)return null;const hero=s.heroes.find(h=>h.id===g.heroId&&h.id===u.hero&&h.army===u.id&&h.owner===u.owner),rule=SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId),effect=rule?.effects.find(e=>e.handler==='dispatchArmy');return hero&&effect&&SKILLS.registry.bindings[hero.id]?.includes(g.skillId)?{hero,rule,effect}:null;}
  function beginSkillExpeditionBattle(s,u,seconds,battle,target){
    const mission=skillExpedition(s,u),g=u?.skillExpedition;if(!mission||g.firstBattleAt!==null||seconds<=0||!battle||!target||target.troops<=0||!unitHostile(s,u,target))return;
    g.firstBattleAt=s.time;const first=mission.effect.firstBattle;
    changeMorale(s,target,first.morale,u,{sourceHeroId:mission.hero.id});
    applyModifierGrant(s,u,mission.hero.id,g.skillId,g.ruleId,first.modifiers,first.duration);
    for(const status of first.grants??[])applyNamedStatus(s,u,status,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:mission.hero.id,until:'sortieEnd'});
  }
  function reinforcementCity(s,u){
    if(u.defense!==undefined||u.troops<=0||u.progress<1||u.overflowReturn)return null;
    const c=city(s,u.to);return c?.owner===u.owner&&(!u.march||u.march.destination===c.id)&&(!u.support||u.support.returning||u.support.destination===c.id)?c:null;
  }
  function reinforcementEnemies(s,u,c){return c?s.armies.filter(a=>a!==u&&a.troops>0&&unitHostile(s,u,a)&&(a.to===c.id&&a.progress>=1||sameBattle(s,u,a))):[];}
  const reinforcementHeroIds=new Set(Object.entries(SKILLS.registry.bindings).filter(([,ids])=>ids.some(id=>SKILLS.hasHook(SKILLS.registry.byId[id],'reinforce'))).map(([id])=>id));
  function advanceReinforcementSkills(s,u,arrivalTimes=null){
    if(![u.hero,...(u.deputies??[])].some(id=>reinforcementHeroIds.has(id)))return;
    const all=eventCandidates(s,u),candidates=all.filter(r=>r.rule.hook==='reinforce');if(!candidates.length)return;
    const m=eventMemory(s,u,false,all);if(!m)return;
    for(const r of candidates){const row=eventRow(m,r);
      if(u.progress<1){row.arrivalSite=null;continue;}
      if(row.arrivalSite?.[0]===u.to&&row.arrivalSite[1]===u.owner)continue;
      // Reaching a site is consumed even when it is peaceful or the source is silenced.
      row.arrivalSite=[u.to,u.owner];const c=reinforcementCity(s,u);
      const targets=reinforcementEnemies(s,u,c).filter(a=>!arrivalTimes||(arrivalTimes.get(a.id)??-Infinity)<=(arrivalTimes.get(u.id)??s.time));
      if(c&&targets.length&&eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,c,m,null,targets);
    }
  }
  function advanceCombatSkills(s,u,seconds,dt,battle,target=null,queuedHits=null){
    syncSkillStatuses(s,u);beginSkillExpeditionBattle(s,u,seconds,battle,target);if(seconds>0&&battle&&target?.troops>0&&unitHostile(s,u,target)){dispatchCouncilTask(s,u,target,'firstBattle');if(battle==='field'||battle==='siege')dispatchCouncilTask(s,u,target,battle==='field'?'firstField':'firstSiege');}
    const candidates=eventCandidates(s,u);
    const m=eventMemory(s,u,false,candidates);if(!m)return;
    idleSkillEvents(m,candidates,Math.max(0,dt-seconds));cleanupBattleGrants(u);
    if(!battle&&u.defense===undefined&&!u.fighting)for(const r of candidates)if(r.rule.hook==='peace'&&m.idle>=5-1e-9&&eventEligible(s,u,r,{})){const row=eventRow(m,r);row.clock+=dt;while(row.clock>=1-1e-9){row.clock=Math.max(0,row.clock-1);if(!commitSkillEvent(s,u,r,u,m))break;}}
    for(const r of candidates)if(r.rule.trigger.rearmAfter){const row=eventRow(m,r);row.entryIdle=Math.min(r.rule.trigger.rearmAfter,row.entryIdle+Math.max(0,dt-seconds));if(row.entryIdle>=r.rule.trigger.rearmAfter-1e-9){row.entryIdle=r.rule.trigger.rearmAfter;row.entryUsed=false;}if(battle&&seconds>0)row.entryIdle=0;}
    // Target-bound accumulation has its own interruption clock: field combat is not siege time.
    for(const r of candidates)if(r.rule.trigger.sameTarget){const row=eventRow(m,r),active=battle==='siege'&&target?.defense!==undefined&&seconds>0&&unitHostile(s,u,target);
      row.targetIdle=Math.min(5,row.targetIdle+(active?Math.max(0,dt-seconds):dt));
      if(row.targetIdle>=5-1e-9){row.targetIdle=5;row.timedTarget=null;row.clock=0;row.stacks=0;}
      if(active){if(row.timedTarget?.[0]!==target.id||row.timedTarget?.[1]!==target.owner){row.clock=0;row.stacks=0;}row.timedTarget=[target.id,target.owner];row.targetIdle=0;}
    }
    if(!battle)return;
    for(const r of candidates)if(r.rule.trigger.resetOnTargetChange)resetHitCounterTarget(m,r,target);
    const entered=!m.active;m.active=true;m.idle=0;
    const road=u.from&&u.to?WORLD.travel(u.from,u.to):null;
    const details={opponent:target,terrainId:road?.terrainId??null,waterType:road?.waterType??'none',battle,damageKind:'normal',targetKind:target?.defense!==undefined?'city':'army'};
    // A once-per-sortie override wins this step, then the shared cooldown prevents a duplicate regular proc.
    for(const r of candidates)if(r.rule.hook==='condition'&&r.rule.trigger.resetCooldown&&eventEligible(s,u,r,details)&&commitSkillEvent(s,u,r,target,m))eventRow(m,r).sortieUsed=true;
    for(const r of candidates)if(r.rule.trigger.rearmAfter&&seconds>0&&!eventRow(m,r).entryUsed){
      const {sources,context}=skillContext(s,u,'status',details,true),source=sources.find(x=>x.id===r.heroId);
      if(!source||!EFFECTS.eligibleRule({...r.rule,condition:undefined},source,context))continue;
      eventRow(m,r).entryUsed=true;
      if(eventEligible(s,u,r,details))commitSkillEvent(s,u,r,target,m,queuedHits);
    }
    for(const r of candidates)if(r.rule.hook==='battleEnter'&&!r.rule.trigger.rearmAfter&&(entered||r.rule.trigger.once&&!eventRow(m,r).sortieUsed)){
      const {sources,context}=skillContext(s,u,'status',details,true),source=sources.find(x=>x.id===r.heroId);
      if(!source||!EFFECTS.eligibleRule(r.rule.trigger.once&&r.rule.trigger.consume!=='eligible'?{...r.rule,condition:undefined}:r.rule,source,context))continue;
      const relief=candidates.some(x=>x.skillId===r.skillId&&x.heroId===r.heroId&&x.rule.hook==='reinforce')&&reinforcementCity(s,u)&&reinforcementEnemies(s,u,reinforcementCity(s,u)).length;
      if(!relief&&eventEligible(s,u,r,details))commitSkillEvent(s,u,r,target,m,queuedHits);
      // The first qualifying contact is spent even if its source is temporarily suppressed.
      if(r.rule.trigger.once)eventRow(m,r).sortieUsed=true;
    }
    for(const r of candidates)if(r.rule.hook==='condition'&&!r.rule.trigger.resetCooldown&&eventEligible(s,u,r,details)&&commitSkillEvent(s,u,r,target,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;
    for(const r of candidates)if(r.rule.hook==='combatTarget'){
      const row=eventRow(m,r),t=r.rule.trigger;
      if(t.firstContact){
        if(seconds<=0||!target||target.troops<=0||!unitHostile(s,u,target)||row.targets.some(p=>p[0]===target.id&&p[1]===target.owner))continue;
        row.clock=1;row.targets.push([target.id,target.owner]);
        const pair=combatPairStats(s,u,target),contact={...details,mightGap:(pair[0]?.might??30)-(pair[1]?.might??30)};
        if(eventEligible(s,u,r,contact))commitSkillEvent(s,u,r,target,m);
      }else if(eventEligible(s,u,r,details)){
        row.clock=Math.min(t.after+1,row.clock+seconds);
        const ready=t.allBesiegers?row.clock>=t.after-1e-9:row.clock>t.after+1e-9;
        if(ready)for(const enemy of t.allBesiegers?besiegers(s,u):[target])if(enemy?.troops>0&&unitHostile(s,u,enemy)&&!row.targets.some(p=>p[0]===enemy.id&&p[1]===enemy.owner)&&commitSkillEvent(s,u,r,enemy,m))row.targets.push([enemy.id,enemy.owner]);
      }
    }
    for(const r of candidates)if(r.rule.hook==='combatThreshold'&&eventEligible(s,u,r,details)){const row=eventRow(m,r);if(!row.consumed){row.clock=Math.min(r.rule.trigger.after,row.clock+seconds);if(row.clock>=r.rule.trigger.after-1e-9&&commitSkillEvent(s,u,r,target,m))row.consumed=true;}}
    for(const r of candidates)if(r.rule.hook==='combatTime'&&eventEligible(s,u,r,details)){
      if(r.rule.trigger.afterLoss||r.rule.trigger.sameTarget){const row=eventRow(m,r),effect=r.rule.effects[0];if(r.rule.trigger.afterLoss&&!row.lossStarted||row.stacks>=effect.maxStacks)continue;row.clock+=seconds;const gained=Math.floor((row.clock+1e-9)/r.rule.trigger.every);row.stacks=Math.min(effect.maxStacks,row.stacks+gained);row.clock=row.stacks===effect.maxStacks?0:Math.max(0,row.clock-gained*r.rule.trigger.every);continue;}
      if(r.rule.effects[0].handler==='combatGrowth'){advanceCombatGrowth(s,r,seconds);continue;}
      const row=eventRow(m,r),period=r.rule.trigger.every;row.clock+=seconds;
      while(row.clock>=period-1e-9){row.clock=Math.max(0,row.clock-period);commitSkillEvent(s,u,r,target,m);}
    }
  }
  function dispatchAllyInjury(s,injured,owner=injured.owner){
    for(const u of s.armies)if(u.owner===owner&&u.troops>0&&(u===injured||sameBattle(s,u,injured))){const candidates=eventCandidates(s,u);const m=eventMemory(s,u,false,candidates);if(m)for(const r of candidates)if(r.rule.hook==='allyInjured'&&eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,null,m);}
  }
  function dispatchReinforcementReceived(s,c){
    const all=eventCandidates(s,c),candidates=all.filter(r=>r.rule.hook==='reinforcementReceived');if(!candidates.length)return;
    const m=eventMemory(s,c,false,all);for(const r of candidates)if(eventEligible(s,c,r,{}))commitSkillEvent(s,c,r,c,m);
  }
  // Contact qualification survives substeps until this army attempts its first normal attack.
  const openingAttackHeroIds=new Set(Object.entries(SKILLS.registry.bindings).filter(([,ids])=>ids.some(id=>SKILLS.registry.byId[id].rules.some(r=>r.trigger?.unengagedTarget))).map(([id])=>id));
  function cleanupOpeningTargets(s,u){for(const row of u.skillEvents?.rules??[])if(row.openingTargets)row.openingTargets=row.openingTargets.filter(([id,owner])=>s.armies.some(v=>v.id===id&&v.owner===owner&&sameBattle(s,u,v)&&unitHostile(s,u,v)));}
  function rememberOpeningTargets(s,u,enemies,previouslyEngaged){
    if(![u.hero,...(u.deputies??[])].some(id=>openingAttackHeroIds.has(id)))return;
    const candidates=eventCandidates(s,u);
    const m=eventMemory(s,u,false,candidates);if(!m)return;
    for(const r of candidates)if(r.rule.trigger.unengagedTarget){const row=eventRow(m,r);
      for(const v of enemies)if(!previouslyEngaged.has(v.id)&&v.fieldJoinedAt>=u.fieldJoinedAt&&!row.openingTargets.some(p=>p[0]===v.id&&p[1]===v.owner))row.openingTargets.push([v.id,v.owner]);
    }
  }
  const normalAttackHeroIds=new Set(Object.entries(SKILLS.registry.bindings).filter(([,ids])=>ids.some(id=>SKILLS.hasHook(SKILLS.registry.byId[id],'normalAttack')||SKILLS.registry.byId[id].rules.some(r=>r.trigger?.everyHits||r.trigger?.unengagedTarget))).map(([id])=>id));
  function dispatchMarkHits(s,hits){
    for(const hit of hits){const t=hit.b,u=hit.a;if(!u||!hit.normal||hit.amount<=0||u.troops<=0||t.troops<=0||!unitHostile(s,u,t))continue;for(const st of t.statuses||[]){const g=st.skillModifier;if(!g||st.expiresAt<=s.time)continue;const rule=SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId),eff=rule?.effects.find(e=>e.handler==='castPacket'&&e.markMorale);if(!eff)continue;const caster=s.heroes.find(x=>x.id===st.sourceHeroId);if(!caster||u.owner!==caster.owner)continue;const seen=st.markAttackers??=([]);if(seen.includes(u.id)||seen.length>=eff.markMorale.maxAttackers)continue;seen.push(u.id);changeMorale(s,t,-eff.markMorale.perAttacker);}}
  }
  function dispatchLossTakenEvents(s,hits){
    for(const hit of hits){const d=hit.b,a=hit.a;if(hit.reflectBypass||!(hit.actualLoss>0)||!a||a.troops<=0||!d||d.defense!==undefined||d.troops<=0||!unitHostile(s,d,a))continue;const candidates=eventCandidates(s,d);const m=eventMemory(s,d,false,candidates);if(!m)continue;for(const r of candidates){if(r.rule.hook!=='lossTaken'||!eventEligible(s,d,r,{opponent:a}))continue;const t=r.rule.trigger;if(t.everyHits){const row=eventRow(m,r),rh=s.heroes.find(x=>x.id===r.heroId);if((rh?.skillCooldowns?.readyAt[r.skillId]??0)>s.time)continue;row.attackCount=(row.attackCount??0)+1;if(row.attackCount<t.everyHits)continue;row.attackCount=0;}commitSkillEvent(s,d,r,a,m,null,null,hit.actualLoss);}}
  }
  function dispatchNormalAttackCounts(s,hits){
    for(const hit of hits){const {a:u,b:target}=hit;if(!hit.normal||!hit.attempted||!u||![u.hero,...(u.deputies??[])].some(id=>normalAttackHeroIds.has(id))||u.troops<=0||target.troops<=0||!unitHostile(s,u,target))continue;
      const all=eventCandidates(s,u),candidates=all.filter(r=>r.rule.hook==='normalAttack'||r.rule.trigger.everyHits||r.rule.trigger.unengagedTarget);if(!candidates.length)continue;
      const m=eventMemory(s,u,false,all),details={opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'};
      for(const r of candidates)if(r.rule.trigger.unengagedTarget){const row=eventRow(m,r),matches=p=>p[0]===target.id&&p[1]===target.owner;if(row.openingTargets.some(matches)){(hit.openingEvents??=[]).push(eventKey(r));row.openingTargets=row.openingTargets.filter(p=>!matches(p));}}
      for(const r of candidates)if(r.rule.trigger.resetOnTargetChange)resetHitCounterTarget(m,r,target);
      for(const r of candidates)if(r.rule.hook==='normalAttack'&&eventEligible(s,u,r,details)&&(s.heroes.find(h=>h.id===r.heroId)?.skillCooldowns?.readyAt[r.skillId]??0)<=s.time){const row=eventRow(m,r);row.attackCount=(row.attackCount??0)+1;if(row.attackCount>=r.rule.trigger.everyAttacks){row.attackCount=0;commitSkillEvent(s,u,r,target,m);}}
    }
  }
  function resetHitCounterTarget(m,r,target){
    const row=eventRow(m,r),key=target?[target.id,target.owner]:null;
    if(JSON.stringify(row.attackTarget??null)!==JSON.stringify(key)){row.attackCount=0;row.attackTarget=key;}
  }
  function dispatchAttackEvents(s,hits){
    // These bounded packages were accepted before casualties and spent their cooldown once.
    for(const hit of hits)if(hit.b.troops>0)for(const g of hit.hitGrants??[])applyNamedStatus(s,hit.b,g.status,g.duration,hit.a,{sourceHeroId:g.heroId});
    for(const hit of hits)if(hit.actualLoss>0)for(const strike of hit.prepared??[]){
      if(strike.snapshot)resolvePreparedInjury(s,hit.b,strike.snapshot,strike.bonus);
      if(strike.lossStatus&&hit.b.troops>0)applyNamedStatus(s,hit.b,strike.lossStatus,strike.lossDuration,hit.a,{sourceHeroId:strike.heroId});
    }
    for(const hit of hits){const {a:u,b:target}=hit;if(!u||!hit.normal||hit.amount<=0||u.troops<=0||!unitHostile(s,u,target))continue;
      dispatchCouncilHit(s,hit);
      const candidates=eventCandidates(s,u);
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      const details={mightGap:hit.mightGap,waterType:hit.field?battleTerrain(u,target)?.waterType??null:null,opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'};
      for(const r of candidates){
        if(r.rule.trigger.unengagedTarget&&!hit.openingEvents?.includes(eventKey(r)))continue;
        if(r.rule.effects.some(e=>['preparedStrike','hitDamage'].includes(e.handler)))continue;
        const threshold=r.rule.trigger.stackThreshold;if(threshold&&!hit.stackTransitions?.some(g=>g.heroId===r.heroId&&g.skillId===r.skillId&&g.ruleId===threshold.grant&&g.before<threshold.stacks&&g.after>=threshold.stacks))continue;
        if((r.rule.hook==='chargeHit'?hit.charge:r.rule.hook==='afterDamage'&&(r.rule.trigger.on==='hit'||hit.actualLoss>0))&&eventEligible(s,u,r,details)){
          if(r.rule.trigger.everyHits){const row=eventRow(m,r);resetHitCounterTarget(m,r,target);if((s.heroes.find(h=>h.id===r.heroId)?.skillCooldowns?.readyAt[r.skillId]??0)>s.time)continue;row.attackCount=(row.attackCount??0)+1;if(row.attackCount<r.rule.trigger.everyHits)continue;row.attackCount=0;}
          commitSkillEvent(s,u,r,target,m);
        }
        if(r.rule.hook==='afterDamage'&&r.rule.trigger.firstAttack||r.rule.hook==='chargeHit'&&r.rule.trigger.once&&hit.charge)eventRow(m,r).sortieUsed=true;
      }syncSkillStatuses(s,u);
    }
  }
  function dispatchConsumedStatus(s,u,consumed,hook){
    const grants=consumed.filter(e=>e.sortieGrant&&e.sourceUnitId===u.id);if(!grants.length||u.troops<=0)return;
    const candidates=eventCandidates(s,u);
    const m=eventMemory(s,u,false,candidates);if(!m)return;
    for(const r of candidates)if(r.rule.hook===hook&&grants.some(e=>e.sourceHeroId===r.heroId&&e.sortieGrant.skillId===r.skillId&&e.sortieGrant.ruleId===r.rule.trigger.grant)&&eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,null,m);
  }
  function dispatchShieldEvents(s,frames){
    for(const {unit:u,status:e} of frames){
      if(!e.eventGrant||e.sourceUnitId!==u.id||u.troops<=0)continue;
      const candidates=eventCandidates(s,u);
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      for(const r of candidates)if(r.rule.hook==='shieldDepleted'&&r.heroId===e.sourceHeroId&&r.skillId===e.eventGrant.skillId&&r.rule.trigger.grant===e.eventGrant.ruleId){
        const grant=eventRow(m,{...r,ruleId:r.rule.trigger.grant}),producer=r.def.rules.find(x=>x.id===r.rule.trigger.grant);
        if(!grant||grant.consumed||grant.windowUntil<=s.time||e.eventGrant.at+producer.trigger.opensWindow!==grant.windowUntil)continue;
        if(eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,null,m);
        grant.consumed=true;
      }
    }
  }
  // Credit is separate from simultaneous casualty calculation: source ID order gives one final loss.
  function defeatCredits(credits,remaining){
    const result=[];
    for(const [target,total] of remaining){
      if(target.defense!==undefined||target.troops<=0||total<target.troops)continue;
      let left=target.troops;
      const packets=credits.filter(c=>c.target===target&&c.amount>0).sort((a,b)=>((a.source?.id??'\uffff')<(b.source?.id??'\uffff')?-1:(a.source?.id??'\uffff')>(b.source?.id??'\uffff')?1:0)||a.order-b.order);
      for(const c of packets){left-=Math.min(left,c.amount);if(left<=1e-9){result.push({source:c.source,target});break;}}
    }return result;
  }
  function dispatchDefeatEvents(s,frames){
    for(const {source:u,target} of frames){
      if(!u||u.defense!==undefined||u.troops<=0||target.troops>0||!unitHostile(s,u,target))continue;
      recordDiplomacyVictory(s,u.owner,target.owner);recordRescueDefeat(s,u,target);
      const candidates=eventCandidates(s,u);
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      for(const r of candidates)if(r.rule.hook==='unitDefeated'&&eventEligible(s,u,r,{targetKind:'army'}))commitSkillEvent(s,u,r,target,m);
    }
  }
  function validateSkillEvents(s){
    const finite=n=>Number.isFinite(n)&&n>=0,targetOwner=owner=>owner===null||Object.hasOwn(factionsFor(s),owner);
    for(const h of s.heroes)if(h.skillCooldowns!==undefined){const m=h.skillCooldowns;
      if(!exactKeys(m,['version','readyAt'])||m.version!==1||!eventObject(m.readyAt)||!Object.keys(m.readyAt).length)throw Error('技能事件冷却无效');
      for(const [id,at] of Object.entries(m.readyAt)){const def=SKILLS.registry.byId[id];if(!def||!SKILLS.registry.bindings[h.id]?.includes(id)||!def.rules.some(r=>r.trigger?.cooldown)||!finite(at)||at>s.time+def.cooldown)throw Error('技能事件冷却引用无效');}
    }
    for(const u of [...s.cities,...s.armies]){
      if(u.skillExpedition!==undefined){const g=u.skillExpedition,mission=skillExpedition(s,{...u,troops:Math.max(1,u.troops)});if(!exactKeys(g,['heroId','skillId','ruleId','firstBattleAt'])||!mission||u.overflowReturn||!(g.firstBattleAt===null||finite(g.firstBattleAt)&&g.firstBattleAt<=s.time))throw Error('技能出征记录无效');}
      if(u.sortieAttributes!==undefined){const grants=u.sortieAttributes;if(u.defense!==undefined||!Array.isArray(grants)||!grants.length||grants.length>32||new Set(grants.map(g=>JSON.stringify([g?.heroId,g?.skillId,g?.ruleId]))).size!==grants.length)throw Error('出征属性记录无效');for(const g of grants){const rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['heroId','skillId','ruleId'])||g.heroId!==u.hero||!SKILLS.registry.bindings[g.heroId]?.includes(g.skillId)||rule?.hook!=='departure'||!rule.effects.some(e=>e.handler==='departureAttributes'))throw Error('出征属性来源无效');}}
      const m=u.skillEvents;
      if(m!==undefined){
        const candidates=eventCandidates(s,u),byKey=new Map(candidates.map(r=>[eventKey(r),r]));
        if(!exactKeys(m,['version','owner','active','idle','rules'])||m.version!==1||m.owner!==u.owner||typeof m.active!=='boolean'||!finite(m.idle)||m.idle>5||m.active&&m.idle>=5||!Array.isArray(m.rules)||!m.rules.length||m.rules.length>byKey.size||new Set(m.rules.map(eventKey)).size!==m.rules.length)throw Error('技能战斗会话无效');
        for(const row of m.rules){const r=byKey.get(eventKey(row));
          if(!exactKeys(row,['heroId','skillId','ruleId','clock','windowUntil','consumed',...(row.entryUsed!==undefined?['entryUsed']:[]),...(row.entryIdle!==undefined?['entryIdle']:[]),...(row.sortieUsed!==undefined?['sortieUsed']:[]),...(row.lossStarted!==undefined?['lossStarted']:[]),...(row.timedTarget!==undefined?['timedTarget']:[]),...(row.targetIdle!==undefined?['targetIdle']:[]),...(row.attackCount!==undefined?['attackCount']:[]),...(row.attackTarget!==undefined?['attackTarget']:[]),...(row.stacks!==undefined?['stacks']:[]),...(row.targets!==undefined?['targets']:[]),...(row.openingTargets!==undefined?['openingTargets']:[]),...(row.arrivalSite!==undefined?['arrivalSite']:[]),...(row.battleBuff!==undefined?['battleBuff']:[])])||!r||!finite(row.clock)||!finite(row.windowUntil)||typeof row.consumed!=='boolean')throw Error('技能事件规则记录无效');
          const t=r.rule.trigger;
          if(t.unengagedTarget){if(row.openingTargets===undefined)row.openingTargets=[];if(!Array.isArray(row.openingTargets)||row.openingTargets.length>s.armies.length||row.openingTargets.some(p=>!Array.isArray(p)||p.length!==2||!s.armies.some(v=>v.id===p[0]&&v.owner===p[1]&&sameBattle(s,u,v)&&unitHostile(s,u,v)))||new Set(row.openingTargets.map(p=>JSON.stringify(p))).size!==row.openingTargets.length)throw Error('未交战目标资格记录无效');}else if(row.openingTargets!==undefined)throw Error('未交战目标资格来源无效');
          if(t.rearmAfter){if(row.entryUsed===undefined&&row.entryIdle===undefined){row.entryUsed=true;row.entryIdle=0;}if(typeof row.entryUsed!=='boolean'||!finite(row.entryIdle)||row.entryIdle>t.rearmAfter||row.entryIdle===t.rearmAfter&&row.entryUsed)throw Error('独立脱战重置记录无效');}else if(row.entryUsed!==undefined||row.entryIdle!==undefined)throw Error('独立脱战重置来源无效');
          if(t.resetOnTargetChange){if(row.attackTarget===undefined)row.attackTarget=null;const target=row.attackTarget;if(target!==null&&(!Array.isArray(target)||target.length!==2||typeof target[0]!=='string'||!target[0]||!targetOwner(target[1]))||row.attackCount>0&&!target||m.idle===5&&(row.attackCount>0||target!==null))throw Error('命中计数目标无效');}else if(row.attackTarget!==undefined)throw Error('命中计数目标来源无效');
          if(t.everyAttacks||t.everyHits){if(row.attackCount===undefined)row.attackCount=0;if(!Number.isSafeInteger(row.attackCount)||row.attackCount<0||row.attackCount>=(t.everyAttacks??t.everyHits)||row.attackCount>0&&(s.heroes.find(h=>h.id===r.heroId)?.skillCooldowns?.readyAt[r.skillId]??0)>s.time)throw Error('普通攻击累计次数无效');}else if(row.attackCount!==undefined)throw Error('普通攻击计数来源无效');
          if(r.rule.effects.some(e=>e.handler==='battlePackage')){if(row.battleBuff===undefined)row.battleBuff=false;if(typeof row.battleBuff!=='boolean'||row.battleBuff&&(row.sortieUsed!==true||m.idle>=5))throw Error('战斗效果包记录无效');}else if(row.battleBuff!==undefined)throw Error('战斗效果包来源无效');
          if(r.rule.hook==='reinforce'){if(row.arrivalSite===undefined)row.arrivalSite=u.progress>=1?[u.to,u.owner]:null;if(row.arrivalSite!==null&&(!Array.isArray(row.arrivalSite)||row.arrivalSite.length!==2||!city(s,row.arrivalSite[0])||row.arrivalSite[1]!==u.owner))throw Error('援军抵达记录无效');}else if(row.arrivalSite!==undefined)throw Error('援军抵达来源无效');
          if(t.afterLoss){if(row.lossStarted===undefined&&row.stacks===undefined&&row.clock===0){row.lossStarted=false;row.stacks=0;}if(typeof row.lossStarted!=='boolean'||!Number.isInteger(row.stacks)||row.stacks<0||row.stacks>r.rule.effects[0].maxStacks||!row.lossStarted&&(row.stacks!==0||row.clock!==0)||row.stacks===r.rule.effects[0].maxStacks&&row.clock!==0||m.idle===5&&(row.lossStarted||row.stacks!==0))throw Error('受损交战积累无效');}
          else if(t.sameTarget){
            if(row.timedTarget===undefined&&row.targetIdle===undefined&&row.stacks===undefined&&row.clock===0){row.timedTarget=null;row.targetIdle=0;row.stacks=0;}
            const target=row.timedTarget;
            if(row.lossStarted!==undefined||!finite(row.targetIdle)||row.targetIdle>5||!Number.isInteger(row.stacks)||row.stacks<0||row.stacks>r.rule.effects[0].maxStacks||target!==null&&(!Array.isArray(target)||target.length!==2||!city(s,target[0])||!targetOwner(target[1]))||target===null&&(row.clock!==0||row.stacks!==0)||(row.targetIdle===5||m.idle===5)&&target!==null||row.stacks===r.rule.effects[0].maxStacks&&row.clock!==0)throw Error('同目标交战积累无效');
          }else if(row.lossStarted!==undefined||row.stacks!==undefined)throw Error('交战叠层来源无效');
          if(!t.sameTarget&&(row.timedTarget!==undefined||row.targetIdle!==undefined))throw Error('同目标交战来源无效');
          if(row.sortieUsed!==undefined&&(!(t.once||t.firstAttack)||typeof row.sortieUsed!=='boolean'))throw Error('技能出征次数无效');
          if((t.once||t.firstAttack)&&row.sortieUsed===undefined)row.sortieUsed=true;
          if(t.once&&!row.sortieUsed&&row.windowUntil>0)throw Error('未使用的出征事件不能有窗口');
          if(r.rule.hook==='combatTarget'||t.perTarget){if(!Array.isArray(row.targets)||row.targets.some(p=>!Array.isArray(p)||p.length!==2||!targetOwner(p[1])||typeof p[0]!=='string'||!p[0])||new Set(row.targets.map(p=>JSON.stringify(p))).size!==row.targets.length||!t.perTarget&&((t.allBesiegers?row.clock<t.after-1e-9:row.clock<=t.after)&&row.targets.length||row.clock>t.after+1)||m.idle===5&&(row.clock>0||row.targets.length))throw Error('交战目标记录无效');}else if(row.targets!==undefined)throw Error('交战目标规则无效');
          if(['combatTarget','combatThreshold'].includes(r.rule.hook)?false:t.every?row.clock>=t.every:row.clock!==0)throw Error('技能交战周期无效');
          if(t.opensWindow?row.windowUntil>s.time+t.opensWindow:row.windowUntil!==0||row.consumed&&!['combatThreshold','cityThreshold','moraleThreshold'].includes(r.rule.hook))throw Error('技能事件窗口无效');
          if(r.rule.hook==='combatThreshold'&&(row.clock>t.after||row.consumed&&row.clock!==t.after||m.idle===5&&(row.clock!==0||row.consumed)))throw Error('交战一次阈值记录无效');
          if(row.windowUntil===0&&row.consumed&&!['combatThreshold','cityThreshold','moraleThreshold'].includes(r.rule.hook))throw Error('技能窗口消费记录无效');
        }
      }
      for(const e of u.statuses||[]){if(e.type==='storesBurning'&&(u.defense===undefined||e.until!==undefined||e.expiresAt>Math.max(s.time,e.startsAt??0)+12))throw Error('粮仓失火状态无效');if(e.until==='unitEnd'&&!e.negative&&u.defense===undefined)throw Error('驻城状态单位无效');if(e.troopGuard&&(u.defense!==undefined||e.sourceUnitId!==u.id||e.troopGuard.at>s.time))throw Error('兵力阈值状态来源无效');if(e.castGrant&&(e.castGrant.at>s.time||u.defense!==undefined||e.sourceUnitId!==u.id))throw Error('施法状态来源无效');if(e.battleGrant&&!battleGrantActive(u,e))throw Error('战斗护盾来源无效');if(e.skillModifier){const rule=SKILLS.registry.byId[e.skillModifier.skillId]?.rules.find(r=>r.id===e.skillModifier.ruleId),dispatch=rule?.effects.find(x=>x.handler==='dispatchArmy');if(dispatch&&(!u.skillExpedition||u.skillExpedition.heroId!==e.sourceHeroId||u.skillExpedition.skillId!==e.skillModifier.skillId||u.skillExpedition.ruleId!==e.skillModifier.ruleId||u.skillExpedition.firstBattleAt===null||e.expiresAt!==u.skillExpedition.firstBattleAt+dispatch.firstBattle.duration))throw Error('出征首战状态来源无效');}if(e.skillChoice?.appliedAt>s.time)throw Error('技能模式时间无效');if(e.sortieGrant&&(u.defense!==undefined||e.sourceUnitId!==u.id))throw Error('出征状态来源无效');if(e.eventGrant&&(e.eventGrant.at>s.time||e.sourceUnitId!==u.id)||e.skillGrant&&(e.skillGrant.battleAt!==undefined?(u.defense!==undefined||e.skillGrant.battleAt>s.time):residentEnemyGrant(e)?!s.cities.some(c=>c.id===e.sourceUnitId):e.sourceUnitId!==u.id)||e.skillModifier&&!e.negative&&e.sourceUnitId!==u.id)throw Error('技能状态来源时间或单位无效');}
    }
    // Legacy in-progress battles receive no new entry award during import; repeating validation is inert.
    for(const u of [...s.cities,...s.armies])eventMemory(s,u,true);
  }
  function skillValue(s,unit,hook,stat,base,details={}){return EFFECTS.modify(base,stat,skillEffects(s,unit,hook,details));}
  function cityGrainCapacity(c,s,limit){
    const e=cityCapacityEntry(c,s),lim=limit===undefined?(s?cityRecruitLimit(c,s):cityRecruitLimit(c)):limit;
    if(e&&e.grainLimit===lim&&e.grainCap!==undefined)return e.grainCap;
    const base=(isPass(c)?CONFIG.passGrainCapacity:lim*CONFIG.grainCapacityPerRecruit)*(1+technologyBonus(s,c.owner,'grainCapacity'));
    const value=s?EFFECTS.modify(base,'grainCapacity',cityCapacityEffects(c,s)):base;
    if(e){e.grainLimit=lim;e.grainCap=value;}
    return value;
  }
  function cityMoneyCapacity(c,s,limit){
    const e=cityCapacityEntry(c,s),lim=limit===undefined?(s?cityRecruitLimit(c,s):cityRecruitLimit(c)):limit;
    if(e&&e.moneyLimit===lim&&e.moneyCap!==undefined)return e.moneyCap;
    const base=(isPass(c)?3000:lim*5)*(1+technologyBonus(s,c.owner,'moneyCapacity'));
    const value=s?EFFECTS.modify(base,'moneyCapacity',cityCapacityEffects(c,s)):base;
    if(e){e.moneyLimit=lim;e.moneyCap=value;}
    return value;
  }
  function addCityMoney(c,amount,s,m){const added=Math.min(amount,Math.max(0,prodMoneyCap(c,s,m)-c.money));c.money+=added;return added;}
  function addCityGrain(c,amount,s,m){const added=Math.min(amount,Math.max(0,prodGrainCap(c,s,m)-c.grain));c.grain+=added;return added;}
  function demobilizeGarrison(s,c,writeLog=true){let people=0,value=0;for(const type of PERSISTED_UNITS.filter(t=>!t.runtimeReady)){const ready=c[type.countField]??0,wounded=c[type.woundedField]??0,n=ready+wounded;people+=n;value+=n*(type.attachmentCost??0);c[type.countField]=0;c[type.woundedField]=0;}const refund=addCityMoney(c,value,s);if(writeLog&&people>1e-9)log(s,`${c.name}入城兵力改编为普通兵，实际返还${Number(refund.toFixed(2))}钱配属费。`);return refund;}
  function factionGrain(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+c.grain,0);}
  const attachmentTypeRows=PERSISTED_UNITS.map(type=>({type,effects:Object.entries(type.effects)})),attachmentTechCache=new WeakMap();
  // Completed techs are re-read on every movement/damage query; fold their unit
  // overrides into one per-faction view and invalidate on research changes.
  function attachmentTechnologyView(state,owner){
    const done=state.research?.[owner]?.completed??null,profile=state.factionTechnologyProfiles?.[owner]??null;
    let byOwner=attachmentTechCache.get(state);
    if(!byOwner)attachmentTechCache.set(state,byOwner=new Map());
    let row=byOwner.get(owner);
    if(row&&row.profile===profile&&row.done===done&&row.length===(done?.length??0))return row.view;
    const overrides=new Map(),modifiers=[];
    for(const tech of factionTechnologies(state,owner))if(done?.includes(tech.id)){
      for(const source of [tech.effects?.unitEffects,tech.effects?.unitOverrides])if(source)for(const [typeId,effects] of Object.entries(source)){
        let values=overrides.get(typeId);
        if(!values)overrides.set(typeId,values=new Map());
        for(const [effect,value] of Object.entries(effects))if(Number.isFinite(value))values.set(effect,value);
      }
      const conditional=tech.effects?.unitConditionalAttack,composition=tech.effects?.compositionBonus;
      if(conditional||composition)modifiers.push({conditional,composition});
    }
    const view={overrides,modifiers,yellowDistricts:!!state.factionTechnologyProfiles?.[owner]&&!!done?.includes('yt_districts')};
    byOwner.set(owner,{profile,done,length:done?.length??0,view});
    return view;
  }
  function attachmentEffects(unit,terrain=null,state=null){
    const immune=!!state&&!!terrain&&isMountain(terrain.terrainId)&&skillValue(state,unit,'movement','mountainPenaltyImmunity',0,{terrainId:terrain.terrainId})>0;
    const result={attack:1,taken:1,vulnerability:0,speed:1,charge:1},n=unit.troops||1,techView=state?attachmentTechnologyView(state,unit.owner):null;
    for(const {type,effects} of attachmentTypeRows){
      const rule=type.terrain,share=(unit[type.countField]??0)/n;
      const blocked=rule&&((rule.requiresRoad&&!terrain)||rule.blocked?.includes(terrain?.terrainId)&&!immune||(rule.blockedWater&&terrain?.waterType));
      const factor=share*(rule?.scales?.[terrain?.terrainId]??1),overrides=techView?.overrides.get(type.id);
      for(const [effect,baseValue] of effects){
        let value=baseValue;
        if(overrides?.has(effect))value=overrides.get(effect);
        if(techView?.yellowDistricts&&type.id==='yellowFollowers'&&effect==='attack')value+=.1;
        if(effect==='blockChance'||effect==='missChance'||blocked&&['speed','charge'].includes(effect))continue;
        result[effect]+=value*(immune&&['attack','speed','charge'].includes(effect)&&value>0?share:factor);
        if(effect==='taken'&&value>0)result.vulnerability+=value*factor;
      }
    }
    if(techView&&terrain&&!terrain.waterType)for(const {conditional,composition} of techView.modifiers){
      if(conditional&&conditional.battle==='field'&&conditional.terrain.includes(terrain.terrainId))result.attack+=conditional.bonus*(unit[conditional.unit]??0)/n;
      if(composition&&composition.battle==='field'&&composition.terrain.includes(terrain.terrainId)&&composition.units.every(id=>(unit[id]??0)/n>=composition.minimumShare)){
        result.attack*=1+composition.attack;result.taken*=1+composition.taken;
      }
    }
    return result;
  }

  function payFactionMoney(s,c,cost){
    for(const bank of [c,...s.cities.filter(x=>x.owner===c.owner&&x!==c)]){const paid=Math.min(bank.money,cost);bank.money-=paid;cost-=paid;if(cost<=1e-9)break;}
  }
  function previewExpedition(s,from,ratio,heroId,attachment=null,deputyIds=[],councilSelections=[]){
    const c=city(s,from),explicit=attachment&&modernKinds.every(k=>Number.isSafeInteger(attachment[k]??0)&&(attachment[k]??0)>=0),legacy=attachment&&UNITS.byId[attachment.kind]?.implementation==='legacy'&&UNITS.legacyRatios.includes(attachment.ratio);
    const valid=attachment===null||explicit||legacy;
    if(!c||!Number.isFinite(ratio)||ratio<=0||!valid)return {ok:false,reason:'invalid',troops:0,cost:0,moneyCost:0,available:c?.grain??0};
    const local=localHeroes(s,c),validOfficer=id=>local.some(h=>h.id===id);
    if(!Array.isArray(deputyIds)||deputyIds.length>1||deputyIds.includes(heroId)||deputyIds.some(id=>!validOfficer(id))||(!heroId&&deputyIds.length)||heroId&&!validOfficer(heroId))return {ok:false,reason:'hero',troops:0,cost:0,moneyCost:0,available:c.grain};
    const councils=quoteDepartureCouncils(s,from,heroId,deputyIds,councilSelections);if(!councils.ok)return {ok:false,reason:'council',councilReason:councils.reason,troops:0,cost:0,moneyCost:0,available:c.grain};
    const troops=expeditionTroops(s,c,ratio,heroId),cost=expeditionGrain(troops,s,c,heroId,deputyIds),fraction=c.troops>0?troops/c.troops:0;
    const carriedVeterans=(c.veterans??0)*fraction,carriedElites=(c.elites??0)*fraction,carried={},counts={};let modernFee=0;
    for(const k of modernKinds){counts[k]=explicit?(attachment[k]??0):(c[k]??0)*fraction;carried[k]=Math.min(c[k]??0,counts[k]);modernFee+=Math.max(0,counts[k]-carried[k])*Math.max(0,combinedSkillValue(s,[c,{owner:c.owner,hero:heroId,deputies:deputyIds,troops}],'dispatchCost','trainingMoneyCost',UNITS.byId[k].attachmentCost,{unitType:k}))*(1-unitTrainingDiscount(s,c.owner,k));}
    const modernTotal=modernKinds.reduce((n,k)=>n+counts[k],0),carriedTotal=modernKinds.reduce((n,k)=>n+carried[k],0);
    const regularAvailable=c.troops-specialistPairs.reduce((n,[k])=>n+(c[k]??0),0);
    const compositionOK=modernKinds.every(k=>counts[k]<=carried[k]+1e-7||canUseUnit(s,c.owner,k))&&modernTotal+carriedVeterans+carriedElites<=troops+1e-7&&troops-carriedTotal-carriedVeterans-carriedElites<=regularAvailable+1e-7;
    const selected=attachment?.kind==='veterans'?carriedVeterans:carriedElites;
    const trained=legacy?Math.max(0,Math.min(troops-modernTotal-carriedVeterans-carriedElites,Math.floor(troops*attachment.ratio)-selected)):0;
    const veterans=carriedVeterans+(attachment?.kind==='veterans'?trained:0),elites=carriedElites+(attachment?.kind==='elites'?trained:0);
    const marchBasis=troops+modernKinds.reduce((n,k)=>n+(counts[k]??0)*((UNITS.byId[k].marchMoneyPerSoldier??CONFIG.marchMoneyPerSoldier)/CONFIG.marchMoneyPerSoldier-1),0);
    const marchCost=Math.ceil(marchBasis*marchMoneyRate(s,c.owner)-1e-9),trainingCost=Math.max(0,Math.ceil((modernFee+trained*(legacy?UNITS.byId[attachment.kind].attachmentCost:0))*(1-technologyBonus(s,c.owner,'trainingMoney'))-1e-9)),moneyCost=marchCost+trainingCost,moneyAvailable=factionMoney(s,c.owner);
    return {ok:compositionOK&&troops>=30&&c.grain>=cost&&moneyAvailable+1e-9>=moneyCost,reason:!compositionOK?'composition':troops<30?'troops':c.grain<cost?'grain':moneyAvailable+1e-9<moneyCost?'money':null,troops,cost,available:c.grain,moneyCost,marchCost,trainingCost,moneyAvailable,carriedVeterans,carriedElites,veterans,elites,...counts,carried};
  }
  function marchMoneyRate(s,owner){return CONFIG.marchMoneyPerSoldier*(1+technologyBonus(s,owner,'marchMoneyIncrease'))*(1-technologyBonus(s,owner,'marchMoney'));}
  // Query multiple locations once per logical rule, preserving multiple modifier rows in each rule.
  function combinedSkillValue(s,units,hook,stat,base,details={}){
    const seen=new Set(),effects=[];
    for(const unit of units.filter(Boolean)){const rows=skillEffects(s,unit,hook,details),key=e=>e.sourceId+'|'+e.skillId+'|'+e.ruleId;effects.push(...rows.filter(e=>!seen.has(key(e))));rows.forEach(e=>seen.add(key(e)));}
    return EFFECTS.modify(base,stat,effects);
  }
  function expeditionGrain(troops,s,c,heroId=null,deputyIds=[]){
    const base=troops*CONFIG.grainPerSoldier;
    const adjusted=s&&c?combinedSkillValue(s,[c,{owner:c.owner,hero:heroId,deputies:deputyIds,troops}],'dispatchCost','dispatchGrainCost',base):base;
    return Math.ceil(adjusted*(1-technologyBonus(s,c?.owner,'sortieGrainReduction'))-1e-9);
  }
  function grainProduction(s,c,copies,m){const pace=s?.scenario==='world'?CONFIG.worldGrainProductionPace:CONFIG.cityProductionPace;return !c.owner||isPass(c)||c.publicSupport<20||c.grain>=prodGrainCap(c,s,m)?0:prodSkill(c,s,m,'grainProduction',c.grainRate*pace*publicSupportProductionFactor(c)*(1+prodPolitics(s,c,m).grainBonus))*prodFactor(s,c,m)*(1+technologyBonus(s,c.owner,'grain')+(liuyanPeaceActive(s,c.owner)?.1:0))*choiceProductionFactor(s,c)+copiedProduction(s,c,'grain',copies);}
  function moneyProduction(s,c,copies,m){return !c.owner||isPass(c)||c.publicSupport<20||c.money>=prodMoneyCap(c,s,m)?0:prodSkill(c,s,m,'moneyProduction',c.moneyRate*CONFIG.moneyProductionPace*publicSupportProductionFactor(c)*(1+prodPolitics(s,c,m).grainBonus))*prodFactor(s,c,m)*(1+technologyBonus(s,c.owner,'money'))*(hasStatus(s,c,'levy')?.8:1)+copiedProduction(s,c,'money',copies);}
  function factionMoney(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+c.money,0);}
  function factionMoneyProduction(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+moneyProduction(s,c),0);}
  function factionGrainProduction(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((total,c)=>total+grainProduction(s,c),0);}
  function heroSkills(heroId){return (SKILLS.registry.bindings[heroId]||[]).map(id=>SKILLS.registry.byId[id]);}
  function heroProvidesHook(heroId,hook){return hookHeroIds(hook).has(heroId);}
  // Hook presence per faction is fixed for a tick; setHeroOwner invalidates the new owner's entry.
  function ownerProvidesHook(s,owner,hook){
    if(!owner)return false;
    const pool=tickHeroesByOwner?.get(owner)??s.heroes;
    if(!tickHeroesByOwner){for(const h of pool)if(h.owner===owner&&heroProvidesHook(h.id,hook))return true;return false;}
    let hooks=tickOwnerHooks.get(owner);if(!hooks)tickOwnerHooks.set(owner,hooks=new Set());
    if(hooks.has(hook))return true;
    for(const h of pool)if(heroProvidesHook(h.id,hook)){hooks.add(hook);return true;}
    return false;
  }
  const hookHeroIdsCache=new Map();
  function hookHeroIds(hook,registry=SKILLS.registry){if(registry===SKILLS.registry){let ids=hookHeroIdsCache.get(hook);if(!ids){ids=new Set();for(const [heroId,list] of Object.entries(registry.bindings))if(list.some(id=>(registry.byHook[hook]?.[id]||[]).length))ids.add(heroId);hookHeroIdsCache.set(hook,ids);}return ids;}const ids=new Set();for(const [heroId,list] of Object.entries(registry.bindings))if(list.some(id=>(registry.byHook[hook]?.[id]||[]).length))ids.add(heroId);return ids;}
  // blockCooldown only gates skills with a cooldown; heroes with none skip the per-source silence checks.
  const cooldownHeroCache=new WeakMap(),productionSourceCache=new WeakMap();
  function heroHasCooldownSkill(registry,heroId){
    let ids=cooldownHeroCache.get(registry);
    if(!ids){ids=new Set();for(const [id,list] of Object.entries(registry.bindings))if(list.some(skillId=>registry.byId[skillId].cooldown>0))ids.add(id);cooldownHeroCache.set(registry,ids);}
    return ids.has(heroId);
  }
  function productionSourceIds(registry){let ids=productionSourceCache.get(registry);if(!ids){ids=new Set(hookHeroIds('production',registry));for(const id of hookHeroIds('capture',registry))ids.add(id);productionSourceCache.set(registry,ids);}return ids;}
  let tickHeroesByOwner=null,tickProductionSources=null,tickOwnerHooks=null,tickHookPools=null;
  // Candidate heroes are filtered once per faction and hook each tick, in faction-roster order.
  function tickHookPool(owner,key,ids,pool){
    if(!tickHookPools)return null;
    let byOwner=tickHookPools.get(owner);if(!byOwner)tickHookPools.set(owner,byOwner=new Map());
    let entry=byOwner.get(key);
    if(!entry){const heroes=[],order=[],indexes=new Map();for(let i=0;i<pool.length;i++){const h=pool[i];if(!indexes.has(h.id))indexes.set(h.id,i);if(!ids.has(h.id))continue;heroes.push(h);order.push(i);}entry={heroes,order,indexes};byOwner.set(key,entry);}
    return entry;
  }
  function setHeroOwner(h,owner){h.owner=owner;tickOwnerHooks?.delete(owner);tickHookPools?.delete(owner);const pool=tickHeroesByOwner?.get(owner);if(pool&&!pool.includes(h))pool.push(h);}
  function moraleFloor(s,unit){return Math.max(0,...skillEffects(s,unit,'morale').filter(e=>e.kind==='modifier'&&e.stat==='moraleFloor').map(e=>EFFECTS.modify(0,'moraleFloor',[e])));}
  function immuneToNegative(s,unit,statusType){return skillValue(s,unit,'status','negativeImmunity',0,{statusType})>0;}
  function enforceProtections(s,unit){
    unit.morale=Math.max(unit.morale??100,moraleFloor(s,unit));
    if(unit.statuses)unit.statuses=unit.statuses.filter(e=>e.expiresAt>s.time&&!(e.negative&&immuneToNegative(s,unit,e.type)));
  }
  function isIsolated(s,unit){return !!unit?.statuses?.some(e=>e.type==='isolation'&&e.expiresAt>s.time);}
  function troopGuardDefinition(e){const g=e?.troopGuard;return g&&SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId)?.effects.find(x=>x.handler==='grantStatus'&&x.status===e.type&&x.removeBelowTroops!==undefined);}
  function cleanupTroopGuards(u){if(u.statuses)u.statuses=u.statuses.filter(e=>!e.troopGuard||u.troops>=troopGuardDefinition(e)?.removeBelowTroops);}
  function statusAvailable(s,unit,e){
    if(e.troopGuard&&unit.troops<troopGuardDefinition(e)?.removeBelowTroops)return false;
    if(e.skillChoice&&e.skillChoice.owner!==unit.owner)return false;
    if(!battleGrantActive(unit,e)||!castGrantActive(s,unit,e))return false;
    if((e.startsAt??0)>s.time||e.expiresAt<=s.time||!grantActive(s,unit,e))return false;
    // Council effects already granted survive the advisor leaving or losing the source city.
    if(!e.negative&&isIsolated(s,unit)&&(e.sourceUnitId&&e.sourceUnitId!==unit.id||e.sourceHeroId&&e.sourceHeroId!==(unit.hero??general(s,unit)?.id)))return false;
    return true;
  }
  function hasStatus(s,unit,id){
    const type=EFFECTS.statusDefinition(id)?.id;if(!type)return false;
    return !!unit?.statuses?.some(e=>e.type===type&&statusAvailable(s,unit,e)&&(!e.negative||!immuneToNegative(s,unit,e.type)));
  }
  function councilCapacity(s,heroId){
    const h=s.heroes.find(h=>h.id===heroId);if(!h?.owner)return 1;
    const effects=EFFECTS.collect(SKILLS.registry,[{id:h.id,owner:h.owner,roles:['resident']}],{hook:'capacity',owner:h.owner});
    return Math.max(1,Math.floor(EFFECTS.modify(1,'councilCapacity',effects)));
  }
  function councilAssignments(s,heroId){
    const h=s.heroes.find(h=>h.id===heroId);return [...(h?.councilArmies??[]),...(h?.councilArmy?[h.councilArmy]:[])].filter(id=>s.armies.some(a=>a.id===id&&a.troops>0));
  }
  function saveCouncilAssignments(h,ids){
    delete h.councilArmy;delete h.councilArmies;
    if(ids.length===1)h.councilArmy=ids[0];else if(ids.length>1)h.councilArmies=[...ids];
  }
  function applyCouncilStatus(s,heroId,unit,type,duration,options={}){
    const h=s.heroes.find(h=>h.id===heroId),def=EFFECTS.statusDefinition(type);
    if(!h?.city||h.army||h.transfer||h.retreat||city(s,h.city)?.owner!==h.owner||!s.armies.includes(unit)||h.owner!==unit.owner||!def||def.negative||unit.troops<=0)return false;
    const assignments=councilAssignments(s,heroId);
    if(!assignments.includes(unit.id)&&assignments.length>=councilCapacity(s,heroId))return false;
    if(!applyNamedStatus(s,unit,type,duration,city(s,h.city),{sourceHeroId:heroId,...(options.until==='sortieEnd'?{until:'sortieEnd'}:{})}))return false;
    saveCouncilAssignments(h,assignments.includes(unit.id)?assignments:[...assignments,unit.id]);unit.statuses.find(e=>e.id==='effect:'+def.id).councilHeroId=heroId;return true;
  }
  function listDepartureCouncils(s,cityId,heroId=null,deputyIds=[]){
    const c=city(s,cityId);if(!c||!Array.isArray(deputyIds))return [];
    const {sources,context}=skillContext(s,c,'councilDeparture'),departing=[heroId,...deputyIds],result=[];
    for(const h of localHeroes(s,c))for(const def of heroSkills(h.id)){
      const rule=def.rules.find(r=>r.hook==='councilDeparture');if(!rule)continue;
      const source=sources.find(x=>x.id===h.id),availability=EFFECTS.availability(def,s.skillRuntime[h.id+':'+def.id],s.time);
      const reason=s.ended?'ended':departing.includes(h.id)?'departing':!source||!EFFECTS.eligibleRule(rule,source,{...context,...source.facts})?'condition':def.cooldown>0&&source.blockCooldown?'silenced':!availability.ok?availability.reason:councilAssignments(s,h.id).length>=councilCapacity(s,h.id)?'capacity':null;
      result.push({heroId:h.id,heroName:h.name,skillId:def.id,name:def.name,description:def.description,available:reason===null,reason,remaining:availability.remaining,occupied:councilAssignments(s,h.id).length,capacity:councilCapacity(s,h.id)});
    }
    return result;
  }
  function quoteDepartureCouncils(s,cityId,heroId,deputyIds,selections=[]){
    if(!Array.isArray(selections)||selections.length>16||selections.some(x=>!exactKeys(x,['heroId','skillId'])||typeof x.heroId!=='string'||typeof x.skillId!=='string')||new Set(selections.map(x=>x.heroId)).size!==selections.length)return {ok:false,reason:'selection',plans:[]};
    if(!selections.length)return {ok:true,plans:[]};
    const choices=listDepartureCouncils(s,cityId,heroId,deputyIds),plans=[];
    for(const choice of selections){
      const available=choices.find(x=>x.heroId===choice.heroId&&x.skillId===choice.skillId);if(!available?.available)return {ok:false,reason:available?.reason??'source',plans:[]};
      const def=SKILLS.registry.byId[choice.skillId],rule=def.rules.find(r=>r.hook==='councilDeparture'),{grants,followUp,morale,contribution,bonuses}=rule.effects[0];
      if(followUp&&(followUp.targetStatus&&!EFFECTS.statusDefinition(followUp.targetStatus)?.negative||(followUp.targetStatuses??[]).some(x=>!EFFECTS.statusDefinition(x.type)?.negative)||(followUp.grants??[]).some(x=>!EFFECTS.statusDefinition(x)||EFFECTS.statusDefinition(x).negative)))return {ok:false,reason:'effect',plans:[]};
      if(grants.some(g=>!EFFECTS.statusDefinition(g.status)||EFFECTS.statusDefinition(g.status).negative||g.status==='levy'||g.until&&g.status==='lastStand'))return {ok:false,reason:'effect',plans:[]};
      const activation=EFFECTS.activated({...def,cooldown:skillCooldownDuration(s,choice.heroId,def.cooldown??0)},s.skillRuntime[choice.heroId+':'+choice.skillId],s.time);
      const value=contribution?heroEffectiveStats(s.heroes.find(h=>h.id===choice.heroId))[contribution.attribute]*contribution.ratio:undefined;
      plans.push({...choice,ruleId:rule.id,grants,followUp,morale,value,bonuses,activation});
    }
    return {ok:true,plans};
  }
  function cityDepartureDefinition(t){return SKILLS.registry.bindings[t.heroId]?.includes(t.skillId)?SKILLS.registry.byId[t.skillId]?.rules.find(r=>r.id===t.ruleId&&r.hook==='cityDeparture'):null;}
  function commitCityDepartureGrants(s,a,c,target){
    const rows=skillEffects(s,c,'cityDeparture',{friendlyDestination:Number(!!target&&target.owner===c.owner)}),seen=new Set();
    for(const e of rows){const key=JSON.stringify([e.sourceId,e.skillId,e.ruleId]);if(seen.has(key))continue;seen.add(key);(a.cityDepartureGrants??=[]).push({heroId:e.sourceId,skillId:e.skillId,ruleId:e.ruleId,origin:c.id});}
  }
  function cityDepartureEffects(s,u,hook){
    if(hook!=='movement'||u?.defense!==undefined||!u?.cityDepartureGrants||isIsolated(s,u))return [];
    return u.cityDepartureGrants.flatMap(t=>(cityDepartureDefinition(t)?.effects??[]).map(e=>({...e,sourceId:t.heroId,skillId:t.skillId,ruleId:t.ruleId})));
  }
  function validateCityDepartureGrants(s){for(const u of [...s.cities,...s.armies])if(u.cityDepartureGrants!==undefined){const rows=u.cityDepartureGrants;
    if(!s.armies.includes(u)||u.overflowReturn||!Array.isArray(rows)||!rows.length||rows.length>32||new Set(rows.map(t=>JSON.stringify([t?.heroId,t?.skillId,t?.ruleId]))).size!==rows.length)throw Error('驻城出兵加成记录无效');
    for(const t of rows)if(!exactKeys(t,['heroId','skillId','ruleId','origin'])||!cityDepartureDefinition(t)||!s.heroes.some(h=>h.id===t.heroId)||!city(s,t.origin)||cityDepartureDefinition(t)?.when?.siteKind&&!cityDepartureDefinition(t).when.siteKind.includes(isPass(city(s,t.origin))?'pass':'city'))throw Error('驻城出兵加成来源无效');
  }}
  function councilModifierDefinition(t){return SKILLS.registry.bindings[t.heroId]?.includes(t.skillId)?SKILLS.registry.byId[t.skillId]?.rules.find(r=>r.id===t.ruleId&&r.hook==='councilDeparture')?.effects[0]?.bonuses:null;}
  function councilModifierEffects(s,u,hook,details){
    if(!u?.councilModifiers||u.defense!==undefined||isIsolated(s,u)||!['movement','damage','siege'].includes(hook)||hook==='damage'&&details.damageKind!=='normal')return [];
    const facts={...skillFacts(s,u,hook,details),...details},out=[];
    for(const t of u.councilModifiers)for(const b of councilModifierDefinition(t)??[])if(b.hook===hook&&EFFECTS.matchesCondition(b.condition,facts))out.push({kind:'modifier',stat:b.stat,operation:b.operation,value:b.value,sourceId:t.heroId,skillId:t.skillId,ruleId:t.ruleId});
    return out;
  }
  function validateCouncilModifiers(s){
    for(const u of [...s.cities,...s.armies])if(u.councilModifiers!==undefined){const rows=u.councilModifiers;
      if(!s.armies.includes(u)||u.overflowReturn||!Array.isArray(rows)||!rows.length||rows.length>16||new Set(rows.map(t=>t?.heroId)).size!==rows.length)throw Error('军议持续修正记录无效');
      for(const t of rows)if(!exactKeys(t,['heroId','skillId','ruleId'])||!councilModifierDefinition(t)||!s.heroes.some(h=>h.id===t.heroId&&(h.councilArmy===u.id||h.councilArmies?.includes(u.id))))throw Error('军议持续修正来源无效');
    }
  }
  function councilAttributeEffect(t){return SKILLS.registry.bindings[t.heroId]?.includes(t.skillId)?SKILLS.registry.byId[t.skillId]?.rules.find(r=>r.id===t.ruleId&&r.hook==='councilDeparture')?.effects[0]?.contribution:null;}
  function councilCombatStats(s,u,result){
    if(!isIsolated(s,u))for(const t of u.councilAttributes??[]){const e=councilAttributeEffect(t);if(e)result[e.attribute]+=t.value;}
    return result;
  }
  function validateCouncilAttributes(s){
    for(const u of [...s.cities,...s.armies])if(u.councilAttributes!==undefined){const rows=u.councilAttributes;
      if(!s.armies.includes(u)||u.overflowReturn||!Array.isArray(rows)||!rows.length||rows.length>16||new Set(rows.map(t=>t?.heroId)).size!==rows.length)throw Error('军议属性记录无效');
      for(const t of rows)if(!exactKeys(t,['heroId','skillId','ruleId','value'])||!councilAttributeEffect(t)||!Number.isFinite(t.value)||t.value<0||t.value>1000000||!s.heroes.some(h=>h.id===t.heroId&&(h.councilArmy===u.id||h.councilArmies?.includes(u.id))))throw Error('军议属性来源或数值无效');
    }
  }
  function councilTaskEffect(task){return SKILLS.registry.bindings[task.heroId]?.includes(task.skillId)?SKILLS.registry.byId[task.skillId]?.rules.find(r=>r.id===task.ruleId&&r.hook==='councilDeparture')?.effects[0]?.followUp:null;}
  function validCouncilSource(s,u,heroId,type,duration){return (u?.councilTasks??[]).some(t=>t.heroId===heroId&&t.triggeredAt===s.time&&councilTaskEffect(t)?.duration===duration&&councilTaskEffect(t)?.grants?.includes(type));}
  function dispatchCouncilTask(s,u,target,on){
    for(const task of u.councilTasks??[]){const effect=councilTaskEffect(task);if(task.triggeredAt!==null||!effect||effect.on!==on)continue;task.triggeredAt=s.time;
      if(effect.targetStatus&&target?.troops>0)applyNamedStatus(s,target,effect.targetStatus,Number.MAX_SAFE_INTEGER-s.time,u,{until:'unitEnd'});
      for(const x of effect.targetStatuses??[])if(target?.troops>0)applyNamedStatus(s,target,x.type,x.duration,u);
      if(effect.modifiers.length&&applyModifierGrant(s,u,task.heroId,task.skillId,task.ruleId,effect.modifiers,effect.duration)){const grant=u.statuses.find(e=>e.skillModifier?.skillId===task.skillId&&e.skillModifier.ruleId===task.ruleId&&e.sourceHeroId===task.heroId);grant.councilHeroId=task.heroId;}
      for(const status of effect.grants??[])applyNamedStatus(s,u,status,effect.duration,u,{sourceHeroId:task.heroId,councilHeroId:task.heroId});
    }
  }
  function dispatchCouncilHit(s,hit){if(hit.actualLoss>0)dispatchCouncilTask(s,hit.a,hit.b,'firstNormalLoss');}
  function validateCouncilTasks(s){
    for(const u of [...s.cities,...s.armies])if(u.councilTasks!==undefined){const tasks=u.councilTasks;
      if(!s.armies.includes(u)||!Array.isArray(tasks)||!tasks.length||tasks.length>16||new Set(tasks.map(t=>t?.heroId)).size!==tasks.length)throw Error('军议任务记录无效');
      for(const t of tasks)if(!exactKeys(t,['heroId','skillId','ruleId','triggeredAt'])||!councilTaskEffect(t)||!s.heroes.some(h=>h.id===t.heroId&&(h.councilArmy===u.id||h.councilArmies?.includes(u.id)))||t.triggeredAt!==null&&(!Number.isFinite(t.triggeredAt)||t.triggeredAt<0||t.triggeredAt>s.time))throw Error('军议任务来源或时间无效');
    }
  }
  function commitDepartureCouncils(s,army,plans){
    for(const p of plans){const h=s.heroes.find(h=>h.id===p.heroId),assigned=councilAssignments(s,p.heroId);saveCouncilAssignments(h,assigned.includes(army.id)?assigned:[...assigned,army.id]);if(p.morale)changeMorale(s,army,Math.max(0,Math.min(p.morale,110-army.morale)));for(const g of p.grants)applyCouncilStatus(s,p.heroId,army,g.status,g.duration??Number.MAX_SAFE_INTEGER-s.time,{until:g.until});if(p.bonuses){army.councilModifiers??=[];army.councilModifiers.push({heroId:p.heroId,skillId:p.skillId,ruleId:p.ruleId});}if(p.value!==undefined){army.councilAttributes??=[];army.councilAttributes.push({heroId:p.heroId,skillId:p.skillId,ruleId:p.ruleId,value:p.value});}if(p.followUp){army.councilTasks??=[];army.councilTasks.push({heroId:p.heroId,skillId:p.skillId,ruleId:p.ruleId,triggeredAt:null});}s.skillRuntime[p.heroId+':'+p.skillId]=p.activation.runtime;}
  }
  function aiDepartureCouncils(s,cityId,heroId,deputyIds=[]){
    const seen=new Set();return listDepartureCouncils(s,cityId,heroId,deputyIds).filter(x=>x.available&&!seen.has(x.heroId)&&seen.add(x.heroId)).map(({heroId,skillId})=>({heroId,skillId}));
  }
  function isArmyVisible(s,unit,viewer){return !!unit&&(s.observer&&viewer===null||allied(s,unit.owner,viewer)||!hasStatus(s,unit,'stealth'));}

  function statusEntries(s,unit){const visible=(unit?.statuses||[]).filter(e=>statusAvailable(s,unit,e)&&(!e.negative||!immuneToNegative(s,unit,e.type))),seen=new Set(),rows=[];for(const e of visible){const key=e.type??e.id;if(seen.has(key))continue;seen.add(key);const shield=e.type?namedStatus(s,unit,e.type):e,name=(EFFECTS.statusDefinitions[e.type]?.name??choiceDefinition(e)?.name??(e.skillModifier?SKILLS.registry.byId[e.skillModifier.skillId]?.name+(e.negative?(e.modifiers.some(m=>m.stat==='damageDealt'&&m.value<0)?'（普攻削弱）':'（普攻易伤）'):''):null)??e.id),remaining=Number.isFinite(e.expiresAt)&&e.expiresAt<Number.MAX_SAFE_INTEGER?Math.max(0,Math.ceil(e.expiresAt-s.time)):null;rows.push({id:e.id,type:e.type??null,name,negative:!!e.negative,remaining,shield:['fortify','shield'].includes(e.type)&&shield.shield>0&&shield.shieldUntil>s.time?Math.ceil(shield.shield):0});}if(unit?.productionPenalty?.expiresAt>s.time)rows.push({id:'productionPenalty',type:null,name:'减产'+Math.round((1-unit.productionPenalty.factor)*100)+'%',negative:true,remaining:Math.ceil(unit.productionPenalty.expiresAt-s.time),shield:0});return rows;}
  function statusNames(s,unit){return statusEntries(s,unit).map(row=>row.name+(row.shield?'（护盾'+row.shield+'）':'')+(row.id==='productionPenalty'?'（'+row.remaining+'秒）':''));}
  function residentEndGrant(g,type){const rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);return rule?.scope==='resident'&&rule.effects.some(e=>e.handler==='grantStatus'&&e.target==='self'&&e.status===type&&e.until==='unitEnd'&&e.tether);}
  function applyNamedStatus(s,unit,type,duration,source=null,options={}){
    const def=EFFECTS.statusDefinition(type),units=[...s.cities,...s.armies];
    if(s.ended||!units.includes(unit)||!def||!Number.isFinite(duration)||duration<=0||!Number.isFinite(s.time+duration)||source&&!units.includes(source)||!options||typeof options!=='object')return false;
    if(options.activeSkill!==undefined&&!validActiveSkill(options.activeSkill))return false;
    if(options.shieldAmount!==undefined&&(def.id!=='shield'||!Number.isFinite(options.shieldAmount)||options.shieldAmount<0||options.shieldAmount>10000))return false;
    if(options.sourceHeroId!==undefined&&!s.heroes.some(h=>h.id===options.sourceHeroId&&(source?.hero===h.id||source?.deputies?.includes(h.id)||source?.defense!==undefined&&h.city===source.id))&&!validSustainSource(s,unit,options.sourceHeroId,options.skillGrant,def.id)&&!(options.councilHeroId===options.sourceHeroId&&validCouncilSource(s,unit,options.sourceHeroId,def.id,duration)))return false;
    if(['levy','storesBurning'].includes(def.id)&&unit.defense===undefined||def.id==='stealth'&&unit.defense!==undefined)return false;
    if(def.id==='taunt'&&(!source||unit.defense!==undefined||source.defense!==undefined||!unitHostile(s,source,unit)||!sameBattle(s,source,unit)||unit.progress>=1))return false;
    if(!def.negative&&isIsolated(s,unit)&&(source&&source!==unit||options.sourceHeroId&&options.sourceHeroId!==(unit.hero??general(s,unit)?.id)))return false;
    if(options.until!==undefined&&(!['sortieEnd','unitEnd'].includes(options.until)||options.until==='sortieEnd'&&!s.armies.includes(unit)||options.until==='unitEnd'&&!def.negative&&!(unit.defense!==undefined&&residentEndGrant(options.skillGrant,def.id))||['burnStores','storesBurning','lastStand'].includes(def.id)))return false;
    if(['burnStores','storesBurning'].includes(def.id))duration=Math.min(duration,12);
    if(def.id==='lastStand')duration=Math.min(duration,10);
    const delay=options.delay??0;if(!Number.isFinite(delay)||delay<0||delay>60)return false;
    const interval=def.id==='inspired'?4:def.id==='healing'?5:def.id==='starvation'?3:1;
    const rate=def.id==='burn'?.008+.024*Math.max(0,Math.min(30,(strategist(s,source||{})?.intelligence??30)-(strategist(s,unit)?.intelligence??30)))/30:0;
    return applyStatus(s,unit,{id:options.skillGrant?grantId(def.id,options.sourceHeroId,options.skillGrant.skillId,options.skillGrant.ruleId):'effect:'+def.id,...(options.skillGrant?{skillGrant:options.skillGrant}:{}),type:def.id,negative:def.negative,...(delay?{startsAt:s.time+delay}:{}),expiresAt:options.until?Number.MAX_SAFE_INTEGER:s.time+delay+duration,...(options.until?{until:options.until}:{}),modifiers:[],nextPulse:s.time+delay+interval,burnRate:rate,lastUpdate:s.time+delay,pulseProgress:0,
      ...(options.troopGuard?{troopGuard:options.troopGuard}:{}),...(options.councilHeroId?{councilHeroId:options.councilHeroId}:{}),...(options.castGrant?{castGrant:options.castGrant}:{}),...(options.sortieGrant?{sortieGrant:options.sortieGrant}:{}),...(options.battleGrant?{battleGrant:options.battleGrant}:{}),...(options.activeSkill?{activeSkill:options.activeSkill}:{}),...(source?{sourceUnitId:source.id}:{}),...(options.sourceHeroId?{sourceHeroId:options.sourceHeroId}:{}),
      ...(def.id==='taunt'?{targetId:source.id}:{}),
      ...(['battleSpirit','discern'].includes(def.id)?{readyAt:0}:{}),
      ...(def.id==='fervor'?{stacks:0,idle:0,targetId:null}:{}),
      ...(def.id==='chargeUp'?{idle:0}:{}),
      ...(def.id==='shield'?{shield:options.shieldAmount??unit.troops*.2,shieldUntil:options.until?Number.MAX_SAFE_INTEGER:s.time+duration}:{}),
      ...(def.id==='regroup'?{idle:0,recovery:0}:{}),
      ...(def.id==='lastStand'?{damageUntil:s.time+Math.min(duration,6)}:{}),
      ...(def.id==='dullWeapons'?{attackCount:0}:{}),
      ...(def.id==='fortify'?{shield:unit.troops*.15,shieldUntil:s.time+duration}:{}),
      ...(def.id==='stealMorale'?{readyAt:0}:{})});
  }
  const isMountain=id=>id==='mountain'||id==='gorge';
  function namedStatus(s,unit,type){return allNamedStatuses(s,unit,type).sort((a,b)=>(b.stacks??b.shield??0)-(a.stacks??a.shield??0)||a.id.localeCompare(b.id))[0]??null;}
  function isExternalHelp(s,unit,source,options={}){return isIsolated(s,unit)&&(source&&source!==unit||options.sourceHeroId&&options.sourceHeroId!==(unit.hero??general(s,unit)?.id));}
  function changeMorale(s,unit,amount,source=null,options={}){
    if(![...s.cities,...s.armies].includes(unit)||!Number.isFinite(amount))return 0;
    if(amount>0&&(hasStatus(s,unit,'intimidation')||isExternalHelp(s,unit,source,options)))return 0;
    if(amount<0&&hasStatus(s,unit,'resolve'))amount*=.5;
    const before=unit.morale??100;unit.morale=Math.max(moraleFloor(s,unit),before+amount);const changed=unit.morale-before;advanceMoraleThresholds(s,unit);return changed;
  }
  function preparedStrikes(s,u,target,details){
    if(!unitHostile(s,u,target))return [];
    return eventCandidates(s,u).flatMap(r=>{
      const effect=r.rule.effects.find(e=>e.handler==='preparedStrike'),h=s.heroes.find(h=>h.id===r.heroId);
      return effect&&h&&(h.skillCooldowns?.readyAt[r.skillId]??0)<=s.time&&eventEligible(s,u,r,{...details,opponent:target})?[{...r,effect}]:[];
    });
  }
  function resolvePreparedInjury(s,target,snapshot,bonus,random=()=>combatRandom(s)){
    const h=s.heroes.find(h=>h.id===snapshot.hero);
    if(!h||h.injuryRemaining>0||snapshot.immune)return false;
    if(random()>=Math.min(1,injuryChance(snapshot.threat-snapshot.might)+bonus+(snapshot.injuryRisk??0)))return false;
    commitOfficerInjury(s,target,h,[...s.cities,...s.armies].find(u=>u.id===snapshot.sourceUnitId));return true;
  }
  function combatHit(s,a,b,defense,field=false,attackTroopCap=Infinity){
    const dull=namedStatus(s,a,'dullWeapons');
    if(dull&&canAttack(s,a)){dull.attackCount=(dull.attackCount??0)+1;if(dull.attackCount%2===0)return {a,b,amount:0,normal:true};}
    const fervors=allNamedStatuses(s,a,'fervor');for(const fervor of fervors)if(fervor.targetId!==b.id){fervor.stacks=0;fervor.targetId=b.id;}
    const ambush=field&&hasStatus(s,a,'mountainAmbush')&&isMountain(WORLD.travel(a.from,a.to).terrainId)&&!a.effectBattle?.ambushUsed;
    const charge=field&&!a.effectBattle?.chargeUsed;
    const hit=attackDamage(s,a,b,defense,()=>combatRandom(s),true,ambush,charge,attackTroopCap);
    if(field&&(hit.amount>0||hit.blocked||hit.missed))a.effectBattle.chargeUsed=true;
    if(ambush&&(hit.amount>0||hit.blocked||hit.missed))a.effectBattle.ambushUsed=true;
    const prepared=(hit.amount>0||hit.blocked||hit.missed)?(hit.prepared??[]).map(r=>{
      const h=s.heroes.find(h=>h.id===r.heroId);spendEventCooldown(s,h,r);
      return {...(r.effect.injuryBonus!==undefined?{bonus:r.effect.injuryBonus,snapshot:{sourceUnitId:a.id,...injurySource(s,b,a),injuryRisk:battleInjuryRisk(s,b,injurySource(s,b,a).hero),immune:immuneToNegative(s,b),threat:combatPairStats(s,a,b)[0]?.might??30}}:{}),...(r.effect.lossStatus?{heroId:h.id,lossStatus:r.effect.lossStatus,lossDuration:r.effect.lossDuration}:{})};
    }):[];
    const stackTransitions=[];
    if(hit.amount>0){
      for(const fervor of fervors){const before=fervor.stacks??0;fervor.stacks=Math.min(5,before+1);fervor.idle=0;if(fervor.skillGrant&&fervor.stacks!==before)stackTransitions.push({heroId:fervor.sourceHeroId,skillId:fervor.skillGrant.skillId,ruleId:fervor.skillGrant.ruleId,before,after:fervor.stacks});}
      const chargeUp=namedStatus(s,a,'chargeUp');if(chargeUp)chargeUp.idle=0;
    }
    return {a,b,amount:hit.amount,attempted:hit.amount>0||!!hit.missed||!!hit.blocked,mightGap:hit.mightGap,prepared,stackTransitions,normal:true,field,charge:charge&&hit.amount>0&&attachmentEffects(a,battleTerrain(a,b),s).charge>1,ignoreBuffs:attackSeesThrough(s,a,b),ambush:ambush&&hit.amount>0};
  }
  function updateFortify(s,unit,dt,moved){
    const e=namedStatus(s,unit,'fortify');if(!e)return;
    if(moved){unit.statuses=unit.statuses.filter(status=>status.type!=='fortify');return;}
    if(s.time>=e.shieldUntil)e.shield=0;
  }
  function absorbShield(s,unit,amount,dot=false,ignoreBuffs=false,depleted=[]){
    for(const type of ['fortify','shield']){
      const e=namedStatus(s,unit,type);if(!e||s.time>=e.shieldUntil||dot&&type==='shield'||ignoreBuffs&&selfStatus(s,unit,e))continue;
      const blocked=Math.min(e.shield??0,amount),grants=allNamedStatuses(s,unit,type);for(const grant of grants){const before=grant.shield??0;grant.shield=Math.max(0,before-blocked);if(type==='shield'&&grant.shield<=0){unit.statuses=unit.statuses.filter(x=>x!==grant);if(before>0&&blocked>0)depleted.push({unit,status:grant});}}amount-=blocked;
    }
    return amount;
  }
  function selfStatus(s,unit,e){return (!e.sourceUnitId||e.sourceUnitId===unit.id)&&(!e.sourceHeroId||e.sourceHeroId===(unit.hero??general(s,unit)?.id));}

  function advanceRecovery(s,unit,dt,fighting){
    for(const fervor of allNamedStatuses(s,unit,'fervor')){fervor.idle=fighting?0:(fervor.idle??0)+dt;if(fervor.idle>=5){fervor.stacks=0;fervor.targetId=null;}}
    const e=namedStatus(s,unit,'regroup');if(!e)return;
    if(fighting){e.idle=0;e.recovery=0;return;}
    const before=e.idle??0;e.idle=before+dt;
    e.recovery=(e.recovery??0)+(Math.max(0,e.idle-5)-Math.max(0,before-5))*(hasStatus(s,unit,'fatigue')?.5:1);
    while(e.recovery>=1){changeMorale(s,unit,Math.max(0,Math.min(2,100-unit.morale)));e.recovery-=1;}
  }
  function moraleLossRate(s,unit,attackers=0){const surround=1+.2*Math.min(4,Math.max(0,attackers-1));return (unit.defense===undefined&&hasStatus(s,unit,'panic')?2:1)*Math.max(surround,hasStatus(s,unit,'flanked')?1.5:1)*(hasStatus(s,unit,'resolve')?.5:1);}
  function combatMoraleLossRate(s,unit,attackers=0){return moraleLossRate(s,unit,attackers)*Math.max(0,1-technologyBonus(s,unit.owner,'combatMoraleLossReduction'));}
  function yellowSiegeFactor(s,c){return s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.fieldTarget&&unitHostile(s,a,c)&&hasStatus(s,a,'yellowHeaven'))?1.5:1;}
  function publicSupportBaseRate(s,c,besieged){
    if(besieged)return -EFFECTS.modify(CONFIG.publicSupportSiegeLoss*yellowSiegeFactor(s,c)*(1+CONFIG.multiRoadSiegeSupport*Math.max(0,multiRoadSiegeRoads(s,c)-1)),'publicSupportDecline',skillEffects(s,c,'production',{supportLossKind:'siege'}).map(e=>e.stat==='siegeSupportDecline'?{...e,stat:'publicSupportDecline'}:e));
    const maxDurability=cityMaxDurability(c,s),durabilityRatio=c.durability/maxDurability;
    if(durabilityRatio<.5)return -skillValue(s,c,'production','publicSupportDecline',CONFIG.publicSupportDamagedLoss*(1-2*durabilityRatio),{supportLossKind:'damage'});
    const politics=Math.max(0,Math.min(110,cityPolitics(s,c).politics));
    const bonus=politics<=80?politics*.005:.4+(politics-80)*.02;
    const restoration=s?.factionTechnologyProfiles?.[c.owner]==='hanCourt'&&factionWindow(s,c.owner,'han_restoration','hanRestorationAt')&&s.research[c.owner].hanRestorationSites?.includes(c.id)?.5:0;
    return skillValue(s,c,'production','publicSupportRecovery',CONFIG.publicSupportRecovery*(1+bonus))*(1+technologyBonus(s,c.owner,'support')+technologyBonus(s,c.owner,'supportRecovery')+restoration+(liuyanPeaceActive(s,c.owner)?.1:0)+(s.factionTechnologyProfiles?.[c.owner]==='liuyan'&&factionWindow(s,c.owner,'ly_hold','lyHoldAt',600)?.1:0));
  }
  function publicSupportRate(s,c){
    const besieged=s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.fieldTarget&&unitHostile(s,a,c));
    const base=publicSupportBaseRate(s,c,besieged),rate=base*(base<0&&hasStatus(s,c,'panic')?2:1);
    const floor=skillValue(s,c,'production','publicSupportFloor',0);
    return rate<0&&c.publicSupport<=floor||rate>0&&c.publicSupport>=100?0:rate;
  }
  function changePublicSupport(s,c,amount){
    if(!s.cities.includes(c)||!Number.isFinite(amount))return false;
    c.publicSupport=Math.max(0,Math.min(100,c.publicSupport+amount*(amount<0&&hasStatus(s,c,'panic')?2:1)));return true;
  }
  function changeNaturalPublicSupport(s,c,amount){
    const floor=amount<0?Math.min(c.publicSupport,skillValue(s,c,'production','publicSupportFloor',0)):0;
    const changed=changePublicSupport(s,c,amount);
    if(changed&&amount<0)c.publicSupport=Math.max(floor,c.publicSupport);
    return changed;
  }
  function canAttack(s,unit){return !hasStatus(s,unit,'disarm')&&!hasStatus(s,unit,'stun');}
  function statusTaken(s,unit,loss=false,piercing=false,field=unit.defense===undefined&&unit.progress<1){
    return (hasStatus(s,unit,'fortify')&&!loss&&!piercing?.9:1)*(hasStatus(s,unit,'insightGuard')&&!piercing?.8:1)*(hasStatus(s,unit,'reckless')&&!loss?1.1:1)*(hasStatus(s,unit,'confusion')&&!loss?1.1:1)*(hasStatus(s,unit,'vulnerable')?1.2:1)*(hasStatus(s,unit,'berserk')&&!loss?1.3:1)*(hasStatus(s,unit,'flanked')&&!loss?1.1:1)*(field&&unit.defense===undefined&&hasStatus(s,unit,'ironwall')&&!piercing?.8:1);
  }
  function nearbyArmies(a,b){
    if(a===b)return false;
    if(a.defense!==undefined)return b.to===a.id&&b.progress>=1;
    if(a.progress>=1&&b.progress>=1&&a.to===b.to)return true;
    if(!a.from||!b.from)return false;
    if(a.from===b.from&&a.to===b.to)return Math.abs(a.progress-b.progress)<=.06;
    if(a.from===b.to&&a.to===b.from)return Math.abs(a.progress+b.progress-1)<=.06;
    return false;
  }
  function sameBattle(s,a,b){
    if(a===b||a.troops<=0||b.troops<=0)return false;
    if(a.defense!==undefined||b.defense!==undefined){const c=a.defense!==undefined?a:b,u=c===a?b:a;return u.to===c.id&&u.progress>=1&&u.fighting;}
    if(!a.fighting||!b.fighting)return false;
    if(a.progress>=1&&b.progress>=1)return a.to===b.to;
    if(a.from===b.from&&a.to===b.to)return Math.abs(a.progress-b.progress)<1e-8;
    return a.from===b.to&&a.to===b.from&&Math.abs(a.progress+b.progress-1)<1e-8;
  }
  function deferDamage(s,unit,amount){
    const e=namedStatus(s,unit,'endurance');if(!e||amount<=0)return amount;
    const delayed=Math.min(unit.troops,amount)*.3;
    unit.deferredLoss??=[];
    const debt=unit.deferredLoss.find(d=>d.start===e.expiresAt&&d.paid===0);
    if(debt)debt.amount+=delayed;else unit.deferredLoss.push({amount:delayed,paid:0,start:e.expiresAt,end:e.expiresAt+5});
    return amount-delayed;
  }
  function advanceDeferredLoss(s){
    const woundedTransfers=[];
    for(const u of [...s.cities,...s.armies])if(u.deferredLoss){
      for(const d of u.deferredLoss){const paid=d.amount*Math.max(0,Math.min(1,(s.time-d.start)/(d.end-d.start)));const due=Math.max(0,paid-d.paid);applyCasualties(s,u,due,woundedTransfers);d.paid=paid;}
      u.deferredLoss=u.deferredLoss.filter(d=>d.paid<d.amount);if(!u.deferredLoss.length)delete u.deferredLoss;
    }
    settleWoundedTransfers(s,woundedTransfers);
  }
  function normalHitPackets(s,hit){
    const {a:u,b:target}=hit;
    if(!u||!hit.normal||hit.amount<=0||u.troops<=0||target.troops<=0||!unitHostile(s,u,target))return [];
    hit.targetTroopsBefore=target.troops;
    const details={targetTroopsBefore:hit.targetTroopsBefore,mightGap:hit.mightGap,waterType:hit.field?battleTerrain(u,target)?.waterType??null:null,opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'};
    return eventCandidates(s,u).flatMap(r=>{
      const e=r.rule.effects.find(e=>e.handler==='hitDamage'),h=s.heroes.find(h=>h.id===r.heroId);
      if(!e||!h||r.rule.trigger.cooldown&&(h.skillCooldowns?.readyAt[r.skillId]??0)>s.time||!eventEligible(s,u,r,details))return [];
      const stats=h.id===u.hero?armyCombatStats(s,u):sortieHeroStats(h,u);
      const packet=troopLossHit(s,target,Math.max(0,stats[e.attribute])*e.ratio,u);
      if(r.rule.trigger.cooldown){
        spendEventCooldown(s,h,r);
        (hit.hitGrants??=[]).push(...r.rule.effects.filter(g=>g.handler==='grantStatus').map(g=>({heroId:h.id,status:g.status,duration:g.duration})));
      }
      return [packet];
    });
  }
  function settleHits(s,hits,injuries){
    hits=hits.filter(h=>!h.a||!passageProtected(h.a,h.b));
    dispatchNormalAttackCounts(s,hits);
    // Snapshot all hit bonuses before losses; packets are not normal attacks and cannot recurse.
    hits=hits.flatMap(h=>[h,...normalHitPackets(s,h)]);
    const depleted=[],credits=[];
    const credit=(target,source,amount)=>credits.push({target,source,amount,order:credits.length});
    const totals=new Map();for(const h of hits)if(h.amount>0)totals.set(h.b,(totals.get(h.b)||0)+h.amount);
    const remaining=new Map(),bypassed=new Map(),hitRemainders=new Map(),coverFactors=new Map(),deferFactors=new Map();
    for(const h of hits)if(h.amount>0){
      if(h.normal&&hasStatus(s,h.a,'shieldBreak'))for(const e of h.b.statuses||[])if(['fortify','shield'].includes(e.type)&&statusAvailable(s,h.b,e))e.shield*=.8;
      const amount=absorbShield(s,h.b,h.amount,h.dot,h.ignoreBuffs,depleted);
      remaining.set(h.b,(remaining.get(h.b)||0)+amount);hitRemainders.set(h,amount);
      if(h.ignoreBuffs)bypassed.set(h.b,(bypassed.get(h.b)||0)+amount);
    }
    // Each original recipient is covered once. Transferred damage is terminal.
    const transfers=[];
    for(const [unit,amount] of remaining){
      const protector=!isIsolated(s,unit)&&[...s.armies,...s.cities].find(other=>other!==unit&&!other.withdrawal&&allied(s,unit.owner,other.owner)&&hasStatus(s,other,'cover')&&sameBattle(s,unit,other));
      if(protector&&amount>0){const share=Math.min(unit.troops,amount)*.2;remaining.set(unit,amount-share);coverFactors.set(unit,1-share/amount);if(bypassed.has(unit))bypassed.set(unit,bypassed.get(unit)*(1-share/amount));for(const hit of hits)if(hit.b===unit&&hitRemainders.get(hit)>0)transfers.push({unit:protector,amount:share*hitRemainders.get(hit)/amount,source:hit.a,activeSkill:hit.activeSkill});}
    }
    for(const [unit,amount] of remaining){const e=namedStatus(s,unit,'endurance'),skip=e&&selfStatus(s,unit,e)?(bypassed.get(unit)||0):0;const immediate=deferDamage(s,unit,amount-skip);deferFactors.set(unit,{self:!!e&&selfStatus(s,unit,e),factor:amount>skip?immediate/(amount-skip):1});remaining.set(unit,skip+immediate);}
    const ownRemaining=new Map(remaining);
    for(const transfer of transfers){const amount=deferDamage(s,transfer.unit,absorbShield(s,transfer.unit,activeSkillLoss(s,transfer.unit,transfer.amount,transfer.activeSkill,transfer.source),false,false,depleted));remaining.set(transfer.unit,(remaining.get(transfer.unit)||0)+amount);credit(transfer.unit,transfer.source,amount);if(transfer.source)injuryDamage(s,injuries,transfer.unit,transfer.source,Math.min(transfer.unit.troops,amount));}
    const extra=[],counters=[],attackEvents=[];
    for(const h of hits){const total=totals.get(h.b);if(!total)continue;
      const own=ownRemaining.get(h.b)||0,delay=deferFactors.get(h.b);
      const actual=own>0?Math.min(h.b.troops,own)/own*(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1)):0;
      credit(h.b,h.a,(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1)));
      if(h.normal&&h.amount>0){
        attackEvents.push({...h,rawLoss:(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1))});
        if(h.ambush)applyNamedStatus(s,h.b,'panic',5,h.a);
        const effect=namedStatus(s,h.a,'stealMorale');
        if(effect&&s.time>=(effect.readyAt??0)&&h.b.morale>0&&h.b.morale>moraleFloor(s,h.b)&&!hasStatus(s,h.a,'intimidation')){
          const stolen=-changeMorale(s,h.b,-Math.min(1,h.b.morale));
          if(stolen>0){changeMorale(s,h.a,stolen);effect.readyAt=s.time+3;}
        }
      }
      if(h.normal&&h.a&&actual>0&&unitHostile(s,h.b,h.a)&&hasStatus(s,h.b,'retaliate'))counters.push({unit:h.a,source:h.b,amount:actual*.15});
      if(h.a)injuryDamage(s,injuries,h.b,h.a,actual);
      if(hasStatus(s,h.b,'chain'))for(const other of s.armies)if(other.troops>0&&other.fighting&&other.owner===h.b.owner&&(!h.a||!passageProtected(h.a,other))&&nearbyArmies(h.b,other)){
        extra.push({a:h.a,b:other,amount:activeSkillLoss(s,other,actual*.2,h.activeSkill,h.a)*statusTaken(s,other)});
      }
    }
    // Shared damage is terminal: it never relays again or triggers another attack.
    for(const h of extra){const amount=deferDamage(s,h.b,absorbShield(s,h.b,h.amount,false,false,depleted));remaining.set(h.b,(remaining.get(h.b)||0)+amount);credit(h.b,h.a,amount);if(h.a)injuryDamage(s,injuries,h.b,h.a,amount);}
    const deaths=[...s.armies].filter(a=>a.troops>0).map(a=>({a,observers:[...s.armies,...s.cities].filter(u=>unitHostile(s,u,a)&&sameBattle(s,u,a))}));
    for(const hit of attackEvents){const total=remaining.get(hit.b)||0;hit.actualLoss=total>0?hit.rawLoss*Math.min(hit.b.troops,total)/total:0;}
    for(const {source,target,amount} of credits)if(amount>0&&target.troops>0&&source?.fighting&&target.fighting){const e=source.whiteHorseEncounter?.find(e=>e.target===target.id);if(e)e.damaged=true;const w=source.eventWatch?.find(e=>e.target===target.id);if(w)w.damaged=true;}
    const defeated=defeatCredits(credits,remaining),woundedTransfers=[];
    for(const [unit,amount] of remaining)applyCasualties(s,unit,amount,woundedTransfers);
    for(const h of counters){const amount=absorbShield(s,h.unit,activeSkillLoss(s,h.unit,h.amount,null,h.source),false,false,depleted);if(h.unit.defense===undefined&&h.unit.troops>0&&amount>=h.unit.troops)defeated.push({source:h.source,target:h.unit});injuryDamage(s,injuries,h.unit,h.source,Math.min(h.unit.troops,amount));applyCasualties(s,h.unit,amount,woundedTransfers);}
    settleWoundedTransfers(s,woundedTransfers);
    dispatchShieldEvents(s,depleted);
    dispatchAttackEvents(s,attackEvents);dispatchLossTakenEvents(s,attackEvents);dispatchMarkHits(s,hits);
    dispatchDefeatEvents(s,defeated);
    rewardBattleDeaths(s,deaths);
    awardWhiteHorseVictory(s);
  }
  function rewardBattleDeaths(s,frames){
    for(const {a,observers} of frames)if(a.troops<=0&&!a.arrived)for(const u of observers){const e=namedStatus(s,u,'battleSpirit');if(u.troops>0&&e&&s.time>=(e.readyAt??0)){changeMorale(s,u,3);for(const grant of allNamedStatuses(s,u,'battleSpirit'))grant.readyAt=s.time+5;}}
  }
  // Terminal wound packets are resolved only after simultaneous losses and counters finish.
  function settleWoundedTransfers(s,packets){
    for(const p of packets){const recipient=p.receivers.map(id=>s.armies.find(a=>a.id===id)).find(a=>a?.troops>0&&a.owner===p.owner&&skillValue(s,a,'casualty','acceptDefeatedWounded',0)>0);
      if(!recipient){if(p.transport)createWoundedTransport(s,p);continue;}
      recipient.wounded=(recipient.wounded??0)+p.wounded;
      for(const [key,count] of Object.entries(p.counts))recipient[key]=(recipient[key]??0)+count;
    }
  }
  function roadPointCity(p){return p.progress<=1e-9?p.from:p.progress>=1-1e-9?p.to:null;}
  function sameRoadPoint(a,b){const ac=roadPointCity(a),bc=roadPointCity(b);if(ac&&ac===bc)return true;return a.from===b.from&&a.to===b.to&&Math.abs(a.progress-b.progress)<1e-9||a.from===b.to&&a.to===b.from&&Math.abs(a.progress+b.progress-1)<1e-9;}
  function woundedTransportEffect(t){return SKILLS.registry.byId[t.source.skillId]?.rules.find(r=>r.id===t.source.ruleId)?.effects.find(e=>e.handler==='transportDefeatedWounded');}
  function planWoundedRoute(s,t){
    const candidates=[],length=roadDistance(t.from,t.to);
    for(const [seed,distance,reverse] of [[t.from,length*t.progress,true],[t.to,length*(1-t.progress),false]]){
      const start=city(s,seed),allowed=allied(s,t.owner,start.owner);
      if(!allowed&&distance>1e-9)continue;
      for(const destination of s.cities.filter(c=>c.owner===t.owner)){
        const routes=allowed?[friendlyRoute(s,seed,destination.id,t.owner,true)]:s.cities.filter(c=>allied(s,t.owner,c.owner)&&linked(seed,c.id,s)).map(c=>{const r=friendlyRoute(s,c.id,destination.id,t.owner,true);return r?[seed,...r]:null;});
        for(const r of routes.filter(Boolean))candidates.push({route:[reverse?t.to:t.from,...r],progress:reverse?1-t.progress:t.progress,distance:distance+routeDistance(s,r)});
      }
    }
    const best=candidates.sort((a,b)=>a.distance-b.distance||a.route.at(-1).localeCompare(b.route.at(-1)))[0];if(!best)return false;
    t.route=best.route;t.progress=best.progress;
    while(t.progress>=1-1e-9&&t.route.length>2){t.route.shift();t.progress=0;}
    [t.from,t.to]=t.route;return true;
  }
  function createWoundedTransport(s,p){
    if(!(p.wounded>0))return;
    const e=p.transport,t={id:'wounded:'+p.origin.id,owner:p.owner,from:p.origin.from,to:p.origin.to,progress:p.origin.progress,route:[],wounded:p.wounded,counts:p.counts,source:{heroId:e.sourceId,skillId:e.skillId,ruleId:e.ruleId},ignoredEnemies:p.ignoredEnemies,createdAt:s.time};
    if(!planWoundedRoute(s,t)){log(s,'运伤队没有合法回城路线，伤兵溃散。');return;}
    (s.woundedTransports??=[]).push(t);log(s,`转护：${Number(t.wounded.toFixed(1))}名伤兵向${city(s,t.route.at(-1)).name}转运。`);
  }
  function transportIntercepted(s,t,start,end,snapshots,startFraction,endFraction){
    const ignored=new Set(t.ignoredEnemies);
    for(const a of s.armies){if(a.troops<=0||allied(s,t.owner,a.owner))continue;
      const old=snapshots.get(a.id)??a;
      const sameRoad=old.from===a.from&&old.to===a.to&&(a.from===start.from&&a.to===start.to||a.from===start.to&&a.to===start.from);
      let atStart=old,atEnd=a;
      if(sameRoad){const convert=p=>a.from===start.from?p:1-p,lo=convert(old.progress),hi=convert(a.progress);atStart={from:start.from,to:start.to,progress:lo+(hi-lo)*startFraction};atEnd={from:start.from,to:start.to,progress:lo+(hi-lo)*endFraction};}
      if(ignored.has(a.id)&&sameRoadPoint(start,atStart)){if(!sameRoadPoint(end,atEnd))ignored.delete(a.id);continue;}
      ignored.delete(a.id);
      if(sameRoad){const before=start.progress-atStart.progress,after=end.progress-atEnd.progress;if(Math.abs(before)<1e-9||before*after<=0)return true;}
      else if(sameRoadPoint(end,atEnd))return true;
    }
    t.ignoredEnemies=[...ignored].filter(id=>s.armies.some(a=>a.id===id&&a.troops>0));return false;
  }
  function advanceWoundedTransports(s,dt,snapshots){
    if(!s.woundedTransports)return;
    s.woundedTransports=s.woundedTransports.filter(t=>{
      if(t.createdAt>=s.time-1e-9)return true;
      const valid=city(s,t.route.at(-1)).owner===t.owner&&t.route.slice(1).every(id=>allied(s,t.owner,city(s,id).owner));
      if(!valid&&!planWoundedRoute(s,t)){log(s,'运伤路线中断且无合法回城路线，伤兵溃散。');return false;}
      let left=dt,spent=0;
      while(left>1e-9){
        const start={from:t.from,to:t.to,progress:t.progress},duration=travelTime(t.from,t.to)/(1+woundedTransportEffect(t).speedBonus),seconds=Math.min(left,(1-t.progress)*duration);
        t.progress=Math.min(1,t.progress+seconds/duration);const end={from:t.from,to:t.to,progress:t.progress};
        if(transportIntercepted(s,t,start,end,snapshots,spent/dt,(spent+seconds)/dt)){log(s,'运伤队途中遇敌，伤兵溃散。');return false;}
        left-=seconds;spent+=seconds;
        if(t.progress<1-1e-9)return true;
        if(t.route.length===2){const c=city(s,t.to);c.wounded+=t.wounded;for(const [key,count] of Object.entries(t.counts))c[key]=(c[key]??0)+count;addCityGrain(c,t.wounded*CONFIG.arrivalGrainPerPerson,s);demobilizeGarrison(s,c);addCityMoney(c,t.wounded*CONFIG.arrivalMoneyPerPerson,s);log(s,`${c.name}接收${Number(t.wounded.toFixed(1))}名转运伤兵。`);return false;}
        t.route.shift();[t.from,t.to]=t.route;t.progress=0;
      }
      return true;
    });
    if(!s.woundedTransports.length)delete s.woundedTransports;
  }
  function validateWoundedTransports(s){
    if(s.woundedTransports===undefined)return;
    const finite=n=>Number.isFinite(n)&&n>=0,keys=specialistPairs.map(p=>p[1]);
    if(!Array.isArray(s.woundedTransports)||new Set(s.woundedTransports.map(t=>t?.id)).size!==s.woundedTransports.length)throw Error('运伤队列表无效');
    for(const t of s.woundedTransports){
      if(!exactKeys(t,['id','owner','from','to','progress','route','wounded','counts','source','ignoredEnemies','createdAt'])||!/^wounded:a[1-9]\d*$/.test(t.id)||Number(t.id.slice(9))>=s.nextArmy||!Object.hasOwn(factionsFor(s),t.owner)||!finite(t.progress)||t.progress>1||!finite(t.wounded)||t.wounded<=0||!finite(t.createdAt)||t.createdAt>s.time||!Array.isArray(t.route)||t.route.length<2||t.route.length>s.cities.length+1||t.route[0]!==t.from||t.route[1]!==t.to||t.route.some((id,i)=>!city(s,id)||i>0&&!linked(t.route[i-1],id,s)))throw Error('运伤队路线无效');
      if(!exactKeys(t.source,['heroId','skillId','ruleId'])||!s.heroes.some(h=>h.id===t.source.heroId)||!SKILLS.registry.bindings[t.source.heroId]?.includes(t.source.skillId)||!woundedTransportEffect(t)||!exactKeys(t.counts,keys)||keys.some(k=>!finite(t.counts[k])||t.counts[k]>t.wounded+1e-8)||specialistPairs.reduce((n,p)=>n+t.counts[p[1]],0)>t.wounded+1e-8)throw Error('运伤队伤兵或技能来源无效');
      if(!Array.isArray(t.ignoredEnemies)||new Set(t.ignoredEnemies).size!==t.ignoredEnemies.length||t.ignoredEnemies.some(id=>typeof id!=='string'||!/^a[1-9]\d*$/.test(id)||Number(id.slice(1))>=s.nextArmy))throw Error('运伤出发保护无效');
    }
  }
  // Only actual losses become wounded; shields and deferred debt are not counted twice.
  function applyCasualties(s,unit,amount,woundedTransfers=[]){
    const actual=Math.min(unit.troops,Math.max(0,amount)),ratio=Math.min(1,skillValue(s,unit,'casualty','woundedRatio',CONFIG.woundedRatio)+technologyBonus(s,unit.owner,'woundedRatio'));
    if(unit.defense===undefined&&unit.troops>0&&actual>=unit.troops){
      const receivers=s.armies.filter(a=>a!==unit&&a.owner===unit.owner&&sameBattle(s,unit,a)&&skillValue(s,a,'casualty','acceptDefeatedWounded',0)>0).map(a=>a.id).sort();
      const transport=skillEffects(s,unit,'casualty').find(e=>e.handler==='transportDefeatedWounded');
      if(receivers.length||transport)woundedTransfers.push({owner:unit.owner,receivers,...(transport?{transport,origin:{id:unit.id,from:unit.from,to:unit.to,progress:unit.progress},ignoredEnemies:s.armies.filter(a=>a!==unit&&a.troops>0&&!allied(s,unit.owner,a.owner)&&sameRoadPoint(unit,a)).map(a=>a.id)}:{}),wounded:(unit.wounded??0)+actual*ratio,counts:Object.fromEntries(specialistPairs.map(([key,woundedKey])=>[woundedKey,(unit[woundedKey]??0)+(unit[key]??0)*ratio]))});
    }
    for(const [key,woundedKey] of specialistPairs){
      const loss=unit.troops>0?(unit[key]??0)*actual/unit.troops:0;
      unit[key]=Math.max(0,(unit[key]??0)-loss);unit[woundedKey]=(unit[woundedKey]??0)+loss*ratio;
    }
    if(actual>0&&unit.fighting){const candidates=eventCandidates(s,unit);const m=eventMemory(s,unit,false,candidates);if(m)for(const r of candidates)if(r.rule.trigger.afterLoss&&eventEligible(s,unit,r,{}))eventRow(m,r).lossStarted=true;}
    unit.troops=Math.max(0,unit.troops-actual);cleanupTroopGuards(unit);
    unit.wounded=unit.troops>0?(unit.wounded??0)+actual*ratio:0;
    if(unit.troops<=0){for(const k of specialistPairs.flat())unit[k]=0;unit.woundedClock=0;unit.veterans=0;unit.elites=0;unit.woundedVeterans=0;unit.woundedElites=0;}
  }
  function setCamp(s,id,camped){
    const a=s.armies.find(a=>a.id===id);
    if(s.ended||!a||a.owner!==playerFaction(s)||a.troops<=0||a.withdrawal||a.fighting||a.progress>=1||typeof camped!=='boolean')return false;
    const entered=camped&&!a.camped;a.camped=camped;syncSkillStatuses(s,a);
    if(entered){const candidates=eventCandidates(s,a);const m=eventMemory(s,a,false,candidates);if(m)for(const r of candidates)if(r.rule.hook==='campEnter'&&eventEligible(s,a,r,{})&&commitSkillEvent(s,a,r,null,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;}
    return true;
  }
  function campGrainRate(a,s,supplyCity){const base=(a.troops+(a.wounded??0))*CONFIG.campGrainPerSoldier;if(!s)return base;const share=a.troops>0?(a.xiliangCavalry??0)/a.troops:0,discount=Math.min(.3,share*technologyUnitEffect(s,a.owner,'unitCampGrainReduction','xiliangCavalry'));return combinedSkillValue(s,[a,supplyCity??campSupplyCity(s,a)],'campSupply','campGrainCost',base)*(hasYouzhou(s,a.owner,'gs_supply')?.85:1)*(1-discount);}
  function campSupplyCity(s,a){
    // Start at the army's actual point on its road, not the map's display coordinates.
    const length=roadDistance(a.from,a.to),distance=new Map([[a.from,length*a.progress],[a.to,length*(1-a.progress)]]);
    const pending=new Set(s.cities.map(c=>c.id));
    while(pending.size){
      const id=[...pending].sort((x,y)=>(distance.get(x)??Infinity)-(distance.get(y)??Infinity)||x.localeCompare(y))[0];
      if(!distance.has(id))break;
      pending.delete(id);const c=city(s,id);if(c.owner===a.owner)return c;
      for(const next of pending)if(linked(id,next,s)){
        const d=distance.get(id)+roadDistance(id,next);
        if(d<(distance.get(next)??Infinity))distance.set(next,d);
      }
    }
    return null;
  }
  function campSupply(s){
    const groups=new Map();
    for(const a of s.armies){
      if(!a.camped||a.fighting||a.troops<=0||a.progress>=1)continue;
      const c=campSupplyCity(s,a);if(!c)continue;
      if(!groups.has(c.id))groups.set(c.id,{city:c,rate:0,armies:[]});
      const group=groups.get(c.id);group.rate+=campGrainRate(a,s,c);group.armies.push(a);
    }
    return groups;
  }
  function consumeCampGrain(s,dt){
    const suppliedSeconds=new Map();
    for(const {city:c,rate,armies} of campSupply(s).values()){
      const needed=rate*dt,paid=Math.min(c.grain,needed),fraction=needed>0?paid/needed:1;
      c.grain=Math.max(0,c.grain-paid);
      for(const a of armies)suppliedSeconds.set(a,dt*fraction);
    }
    return suppliedSeconds;
  }
  function advanceRest(s,unit,dt,fighting){
    const isCity=unit.defense!==undefined;
    const battleHealing=!isCity&&fighting&&skillValue(s,unit,'recovery','battleWoundedRecovery',0)>0;
    if(unit.troops<=0||!isCity&&fighting&&!battleHealing||!isCity&&!unit.camped&&!battleHealing)return;
    if(isCity){
      if(fighting)unit.moraleRecoveryClock=0;
      else if(unit.morale<100){
        unit.moraleRecoveryClock=(unit.moraleRecoveryClock??0)+dt;
        while(unit.moraleRecoveryClock>=CONFIG.cityMoraleRecoveryInterval-1e-9){
          unit.moraleRecoveryClock=Math.max(0,unit.moraleRecoveryClock-CONFIG.cityMoraleRecoveryInterval);
          changeMorale(s,unit,Math.min(1,100-unit.morale));
          if(unit.morale>=100){unit.moraleRecoveryClock=0;break;}
        }
      }else unit.moraleRecoveryClock=0;
      if(fighting)return;
    }
    if(!isCity&&!fighting){
      unit.campClock=(unit.campClock??0)+dt*skillValue(s,unit,'recovery','campMoraleRecovery',1)*(hasStatus(s,unit,'fatigue')?.5:1);
      while(unit.campClock>=CONFIG.restInterval-1e-9){
        unit.campClock=Math.max(0,unit.campClock-CONFIG.restInterval);
        const share=unit.troops>0?(unit.xiliangCavalry??0)/unit.troops:0,efficiency=1+Math.min(.25,share*technologyUnitEffect(s,unit.owner,'unitCampMoraleRecovery','xiliangCavalry'));
        changeMorale(s,unit,Math.max(0,Math.min(1,100-unit.morale))*efficiency);
      }
    }
    if(!(unit.wounded>0)){unit.woundedClock=0;return;}
    if(isCity&&unit.troops>=cityCapacity(unit))return;
    if(hasStatus(s,unit,'healBlock'))return;
    unit.woundedClock=(unit.woundedClock??0)+dt*healingSpeed(s,unit);
    while(unit.woundedClock>=CONFIG.restInterval-1e-9){
      unit.woundedClock=Math.max(0,unit.woundedClock-CONFIG.restInterval);
      const recoveryRatio=Math.max(CONFIG.woundedRecoveryRatio,technologyBonus(s,unit.owner,'woundedRecoveryRatio'));
      healWounded(s,unit,Math.max(1,unit.wounded*recoveryRatio));
      if(unit.wounded<=0){unit.woundedClock=0;break;}
    }
  }
  function healingSpeed(s,unit){return skillValue(s,unit,'recovery','woundedRecovery',1)*(hasStatus(s,unit,'recuperate')?1.2:1)*(hasStatus(s,unit,'fatigue')?.5:1);}
  function healWounded(s,unit,amount,source=null,options={}){
    if(s.ended||![...s.cities,...s.armies].includes(unit)||unit.troops<=0||!Number.isFinite(amount)||amount<=0||!(unit.wounded>0)||hasStatus(s,unit,'healBlock')||isExternalHelp(s,unit,source,options))return 0;
    const ratio=hasStatus(s,unit,'recuperate')?1.2:1,space=unit.defense!==undefined?Math.max(0,cityCapacity(unit)-unit.troops):Infinity;
    const healed=Math.min(unit.wounded,amount,space/ratio);
    for(const [key,woundedKey] of specialistPairs){const count=(unit[woundedKey]??0)*healed/unit.wounded;unit[key]=(unit[key]??0)+count;unit[woundedKey]=Math.max(0,(unit[woundedKey]??0)-count);}
    unit.wounded=Math.max(0,unit.wounded-healed);unit.troops+=healed*ratio;return healed*ratio;
  }
  function validActiveSkill(origin){return exactKeys(origin,['heroId','skillId'])&&typeof origin.heroId==='string'&&typeof origin.skillId==='string'&&SKILLS.registry.bindings[origin.heroId]?.includes(origin.skillId)&&SKILLS.hasHook(SKILLS.registry.byId[origin.skillId],'cast');}
  function activeSkillLoss(s,unit,amount,origin,source=null){return EFFECTS.modify(amount,'damageTaken',[...skillEffects(s,unit,'loss',{opponent:source}),...(origin?skillEffects(s,unit,'skillDamage',{damageKind:'active',opponent:source}):[])]);}
  function troopLossHit(s,unit,amount,source=null,options={}){if(options.true===true)return {a:source,b:unit,reflectBypass:true,amount};return {a:source,b:unit,activeSkill:options.activeSkill,dot:options.dot===true,amount:activeSkillLoss(s,unit,amount,options.activeSkill,source)*statusTaken(s,unit,true,source&&hasStatus(s,source,'pierce'))};}
  function dealTroopLoss(s,unit,amount,source=null,options={}){
    if(s.ended||![...s.cities,...s.armies].includes(unit)||!Number.isFinite(amount)||amount<0||options.activeSkill!==undefined&&!validActiveSkill(options.activeSkill))return false;
    settleHits(s,[troopLossHit(s,unit,amount,source,options)],null);return true;
  }
  function advanceStatuses(s,dt){
    for(const unit of [...s.cities,...s.armies])for(const e of unit.statuses||[]){
      if((e.startsAt??0)>s.time||!unit.statuses?.includes(e)||!e.type||e.negative&&immuneToNegative(s,unit,e.type))continue;
      if(!e.negative&&!statusAvailable({...s,time:Math.min(s.time,e.expiresAt-1e-9)},unit,e)){
        // Suppressed external buffs lose their pulses; lifting isolation must not repay them.
        const interval=e.type==='inspired'?4:e.type==='healing'?5:1;
        while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9)e.nextPulse+=interval;
        e.lastUpdate=s.time;continue;
      }
      const active=Math.max(0,Math.min(s.time,e.expiresAt)-Math.max(s.time-dt,e.lastUpdate??s.time-dt));
      if(e.type==='chargeUp'){e.idle=Math.min(15,(e.idle??0)+active);e.lastUpdate=s.time;}
      if(e.type==='discern'&&e.expiresAt>s.time&&s.time>=(e.readyAt??0)){const negatives=(unit.statuses||[]).filter(x=>x.negative&&x.expiresAt>s.time);if(negatives.length){const removed=negatives[Math.floor(combatRandom(s)*negatives.length)];unit.statuses=unit.statuses.filter(x=>x!==removed);e.readyAt=s.time+40;}}
      if(e.type==='healing'){
        if(namedStatus({...s,time:Math.min(s.time,e.expiresAt-1e-9)},unit,'healing')!==e){e.lastUpdate=s.time;e.pulseProgress=0;continue;}
        if(!hasStatus(s,unit,'healBlock')&&unit.wounded>0)e.pulseProgress=(e.pulseProgress??0)+active*healingSpeed(s,unit)/5;
        while(e.pulseProgress>=1-1e-9){healWounded(s,unit,unit.wounded*.1);e.pulseProgress=Math.max(0,e.pulseProgress-1);}
        e.lastUpdate=s.time;continue;
      }
      if(e.type==='starvation'){
        const active=Math.max(0,Math.min(s.time,e.expiresAt)-Math.max(s.time-dt,e.lastUpdate??s.time-dt));
        const progress=(e.pulseProgress??0)+active*moraleLossRate(s,unit)/3,loss=Math.floor(progress+1e-9);
        unit.morale=Math.max(moraleFloor(s,unit),(unit.morale??100)-loss);e.pulseProgress=Math.max(0,progress-loss);e.lastUpdate=s.time;advanceMoraleThresholds(s,unit);continue;
      }
      if(e.type==='inspired'){
        while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9){
          const at=Math.min(e.nextPulse,e.expiresAt-1e-9);
          if(namedStatus({...s,time:at},unit,'inspired')===e)changeMorale(s,unit,1);
          e.nextPulse+=4;
        }continue;
      }
      const interval=1;
      if(!['starvation','poison','burn','lastStand'].includes(e.type))continue;
      while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9){
        if(e.type==='lastStand')changeMorale(s,unit,2);
        if(e.type==='starvation'){unit.morale=Math.max(moraleFloor(s,unit),(unit.morale??100)-moraleLossRate(s,unit));advanceMoraleThresholds(s,unit);}
        if(e.type==='poison'||e.type==='burn')dealTroopLoss(s,unit,unit.troops*(e.type==='poison'?.02:e.burnRate),null,{dot:true,activeSkill:e.activeSkill});
        e.nextPulse+=interval;
      }
    }
  }
  function choiceDefinition(e){const g=e?.skillChoice;return g?SKILLS.registry.byId[g.skillId]?.effects.find(x=>x.handler==='castChoice')?.choices.find(c=>c.id===g.choiceId):null;}
  function validStatus(e,s){
    if(e?.troopGuard!==undefined){const g=e.troopGuard,d=troopGuardDefinition(e);if(!exactKeys(g,['skillId','ruleId','at'])||!d||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!Number.isFinite(g.at)||g.at<0||e.expiresAt!==g.at+d.duration||e.negative||e.until!==undefined||e.id!=='effect:'+e.type)return false;}
    if(e?.castGrant!==undefined){const g=e.castGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId),grant=rule?.effects.find(x=>x.handler==='castStance')?.grants.find(x=>x.status===e.type);if(!exactKeys(g,['skillId','ruleId','at'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||rule?.hook!=='castResponse'||!grant||!Number.isFinite(g.at)||g.at<0||e.expiresAt!==g.at+grant.duration||e.negative||e.skillGrant||e.until!==undefined)return false;}
    if(e?.battleGrant!==undefined){const g=e.battleGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!rule?.effects.some(x=>x.handler==='battlePackage')||e.type!=='shield'||e.until!=='sortieEnd')return false;}
    if(e?.sortieGrant!==undefined){const g=e.sortieGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||rule?.hook!=='departure'||!rule.effects.some(x=>x.handler==='grantSortieStatus'&&x.status===e.type)||e.until!=='sortieEnd')return false;}

    if(e?.skillChoice!==undefined){const g=e.skillChoice,c=choiceDefinition(e);if(!exactKeys(g,['skillId','choiceId','appliedAt','owner'])||!c||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!factionsFor(s)[g.owner]||!Number.isFinite(g.appliedAt)||g.appliedAt<0||e.expiresAt!==g.appliedAt+c.duration||e.id!=='choice:'+e.sourceHeroId+':'+g.skillId+':'+g.choiceId||e.negative!==!!c.production||e.type!==undefined||e.modifiers?.length!==0||(!c.guard&&!c.production&&!c.cityBranches))return false;}
    if(e?.activeSkill!==undefined&&(!e.type||!validActiveSkill(e.activeSkill)))return false;
    if(e?.until!==undefined&&(!['sortieEnd','unitEnd'].includes(e.until)||e.until==='unitEnd'&&!e.negative&&!residentEndGrant(e.skillGrant,e.type)||e.expiresAt!==Number.MAX_SAFE_INTEGER))return false;
    if(e?.skillModifier!==undefined){const g=e.skillModifier,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId),lists=rule?.effects.flatMap(x=>x.handler==='grantModifiers'?[{modifiers:x.modifiers,negative:x.negative===true}]:x.handler==='deputyIntercept'?[{modifiers:x.modifiers,negative:false}]:x.handler==='castPacket'?x.packets.filter(p=>p.modifiers):x.handler==='dispatchArmy'?[{modifiers:x.firstBattle.modifiers}]:x.handler==='councilStatuses'&&x.followUp?[{modifiers:x.followUp.modifiers}]:[])??[];if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||e.id!=='skill:'+(e.negative?'':e.sourceHeroId+':')+g.skillId+':'+g.ruleId||!lists.some(p=>!!p.negative===e.negative&&JSON.stringify(p.modifiers.map(({stat,operation,value})=>({hook:stat==='siegeSupportDecline'?'production':'damage',stat,operation,value})))===JSON.stringify(e.modifiers)))return false;}
    if(e?.startsAt!==undefined&&(!Number.isFinite(e.startsAt)||e.startsAt<0||e.startsAt>=e.expiresAt))return false;
    if(e?.skillGrant!==undefined){const g=e.skillGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);const pulse=rule?.effects.find(x=>x.handler==='grantAuraStatus'&&x.status===e.type);if(pulse?(!exactKeys(g,['skillId','ruleId','battleAt'])||!Number.isFinite(g.battleAt)||g.battleAt<0||typeof e.sourceUnitId!=='string'||e.until!==undefined||e.expiresAt<g.battleAt):(!exactKeys(g,['skillId','ruleId'])||!rule?.effects.some(x=>x.status===e.type&&(x.handler==='sustainStatus'||x.tether)||x.handler==='castStance'&&x.restStatus===e.type)))return false;if(!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||(residentEnemyGrant(e)?!e.negative||e.until!=='unitEnd':e.negative)||e.id!==grantId(e.type,e.sourceHeroId,g.skillId,g.ruleId))return false;}
    if(e?.eventGrant!==undefined){const g=e.eventGrant,def=SKILLS.registry.byId[g?.skillId],rule=def?.rules.find(r=>r.id===g?.ruleId);
      if(!exactKeys(g,['skillId','ruleId','at'])||!Number.isFinite(g.at)||g.at<0||!rule?.trigger?.opensWindow||!e.sourceHeroId||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!rule.effects.some(x=>x.handler==='grantStatus'&&x.status===e.type&&x.target==='self'))return false;
    }
    if(e?.type==='shield'&&(!Number.isFinite(e.shield)||!Number.isFinite(e.shieldUntil)||e.shieldUntil!==e.expiresAt))return false;
    if(e?.type==='chargeUp'&&(!Number.isFinite(e.idle)||e.idle>15))return false;
    if(e?.type==='fervor'&&(!Number.isInteger(e.stacks)||!Number.isFinite(e.idle)||!(e.targetId===null||typeof e.targetId==='string')))return false;
    if(['discern','battleSpirit'].includes(e?.type)&&!Number.isFinite(e.readyAt))return false;
    if(e?.councilHeroId!==undefined&&(typeof e.councilHeroId!=='string'||!CATALOGUE.byId[e.councilHeroId]))return false;
    if(e?.sourceUnitId!==undefined&&(typeof e.sourceUnitId!=='string'||!e.sourceUnitId.length))return false;
    if(e?.sourceHeroId!==undefined&&(typeof e.sourceHeroId!=='string'||!CATALOGUE.byId[e.sourceHeroId]))return false;
    if(e?.targetId!==undefined&&e.targetId!==null&&(typeof e.targetId!=='string'||!e.targetId.length))return false;
    if(e?.type==='taunt'&&(typeof e.targetId!=='string'||!e.targetId.length))return false;
    if(e?.stacks!==undefined&&(!Number.isInteger(e.stacks)||e.stacks<0||e.stacks>5))return false;
    for(const key of ['idle','recovery','stationary','shield','shieldUntil','readyAt','damageUntil'])if(e?.[key]!==undefined&&(!Number.isFinite(e[key])||e[key]<0))return false;
    if(e?.attackCount!==undefined&&(!Number.isSafeInteger(e.attackCount)||e.attackCount<0))return false;
    if(e?.fortified!==undefined&&typeof e.fortified!=='boolean')return false;
    if(e?.recovery!==undefined&&e.recovery>=1)return false;
    if(e?.type!==undefined){const d=Object.hasOwn(EFFECTS.statusDefinitions,e.type)?EFFECTS.statusDefinitions[e.type]:null;if(e.pulseProgress!==undefined&&(!Number.isFinite(e.pulseProgress)||e.pulseProgress<0||e.pulseProgress>=1)||e.lastUpdate!==undefined&&(!Number.isFinite(e.lastUpdate)||e.lastUpdate<0))return false;if(!d||e.id!==(e.skillGrant?grantId(e.type,e.sourceHeroId,e.skillGrant.skillId,e.skillGrant.ruleId):'effect:'+e.type)||e.negative!==d.negative||!Number.isFinite(e.nextPulse)||e.nextPulse<0||!Number.isFinite(e.burnRate)||e.burnRate<0||e.burnRate>.032||e.modifiers?.length!==0)return false;}return e&&typeof e.id==='string'&&e.id.length>0&&typeof e.negative==='boolean'&&Number.isFinite(e.expiresAt)&&e.expiresAt>=0&&Array.isArray(e.modifiers)&&e.modifiers.every(m=>m&&['movement','damage','production'].includes(m.hook)&&SKILLS.stats.includes(m.stat)&&['add','percent'].includes(m.operation)&&Number.isFinite(m.value));}
  function roadSeparation(a,b){return Math.abs(a.progress-(a.from===b.from?b.progress:1-b.progress));}
  function rejectNegativeStatus(s,unit,status,reflected=false){
    if(status.negative&&immuneToNegative(s,unit,status.type))return true;
    if(status.negative&&!reflected&&hasStatus(s,unit,'counterScheme')){
      const target=s.armies.filter(a=>a!==unit&&a.troops>0&&unitHostile(s,unit,a)&&battleTerrain(unit,a)).sort((a,b)=>roadSeparation(unit,a)-roadSeparation(unit,b)||a.id.localeCompare(b.id))[0];
      if(target)applyStatus(s,target,{...status,sourceUnitId:residentEnemyGrant(status)?status.sourceUnitId:unit.id,...(status.type==='taunt'?{targetId:unit.id}:{})},true);
      return true;
    }
    if(status.negative&&hasStatus(s,unit,'insight')){const consumed=allNamedStatuses(s,unit,'insight');unit.statuses=unit.statuses.filter(e=>e.type!=='insight');applyNamedStatus(s,unit,'insightGuard',5);dispatchConsumedStatus(s,unit,consumed,'statusBlocked');return true;}
    return false;
  }
  function applyStatus(s,unit,status,reflected=false){
    if(s.ended||![...s.cities,...s.armies].includes(unit)||!validStatus(status,s)||status.type==='storesBurning'&&(unit.defense===undefined||status.until!==undefined||status.expiresAt>Math.max(s.time,status.startsAt??0)+12)||status.until==='sortieEnd'&&!s.armies.includes(unit)||status.until==='unitEnd'&&!status.negative&&unit.defense===undefined||status.expiresAt<=s.time)return false;
    if(!status.negative&&isIsolated(s,unit)&&!selfStatus(s,unit,status))return false;
    if(rejectNegativeStatus(s,unit,status,reflected))return false;
    const previous=unit.statuses?.find(e=>e.id===status.id),next=JSON.parse(JSON.stringify(status));
    if(next.negative&&next.type&&!next.until){const start=Math.max(s.time,next.startsAt??s.time),factor=skillValue(s,unit,'status','statusDurationFactor',1,{statusType:next.type});next.expiresAt=start+(next.expiresAt-start)*Math.max(0,Math.min(1,factor));}
    // Refresh duration without resetting one-shot shields or cooldowns.
    if(previous&&previous.expiresAt>s.time)for(const key of ['idle','recovery','stationary','shield','shieldUntil','fortified','readyAt','attackCount','stacks','targetId'])if(previous[key]!==undefined)next[key]=previous[key];
    if(status.type==='endurance'&&previous&&previous.expiresAt>s.time)for(const debt of unit.deferredLoss||[])if(debt.start>=s.time&&debt.paid===0){debt.start=next.expiresAt;debt.end=next.expiresAt+5;}
    if(status.type==='healing'&&previous&&previous.expiresAt>s.time){next.pulseProgress=previous.pulseProgress;next.lastUpdate=previous.lastUpdate;}
    if(status.type==='taunt')next.targetId=status.targetId;
    if(status.type==='shield'&&previous&&previous.expiresAt>s.time)next.shield=Math.max(previous.shield??0,status.shield);
    if(status.type==='shield')next.shieldUntil=next.expiresAt;
    if(status.type==='fortify')next.shieldUntil=next.expiresAt;
    unit.statuses=[...(unit.statuses||[]).filter(e=>e.id!==status.id),next];
    if(unit.defense!==undefined)clampCityDurability(s,unit);
    if(status.type==='intimidation'&&unit.morale>90)unit.morale=90;
    return true;
  }
  function recruitTokenRate(s,owner){return skillValue(s,{owner},'production','recruitTokenRate',1);}
  function recruitmentChance(s,owner,baseChance,target=null,envoyId=null){
    if(!Object.hasOwn(factionsFor(s),owner)||!Number.isFinite(baseChance)||baseChance<0||baseChance>1)return 0;
    if(baseChance===0)return 0;
    const enemyCity=!!(target&&target.city&&city(s,target.city)&&city(s,target.city).owner!==owner);
    return skillValue(s,{owner},'recruit','recruitmentChance',baseChance,target?{target,recruitFromEnemyCity:Number(enemyCity),recruitEnvoyId:envoyId}:{});
  }
  function armyRouteTime(s,a,route){return route.slice(1).reduce((total,to,i)=>total+armyTravelTime(s,{...a,from:route[i],to}),0);}
  function armyTravelTime(s,a){
    if(hasStatus(s,a,'root')||hasStatus(s,a,'stun'))return Infinity;
    const effects=skillEffects(s,a,'movement');
    if(a.support)effects.push({kind:'modifier',stat:'movementSpeed',operation:'percent',value:1});
    const road=WORLD.travel(a.from,a.to),terrain=WORLD.terrainTypes[road.terrainId],water=road.waterType==='greatRiver'?.7:road.waterType==='river'?.8:1;
    const riverRecovery=(water+(1-water)*Math.min(1,EFFECTS.modify(0,'riverSlowReduction',effects)))/water;
    const terrainRecovery=Math.min(1,Math.max(EFFECTS.modify(0,'terrainSlowReduction',effects),hasStatus(s,a,'lightMarch')?.5:0));
    const light=terrain.speed<1?(terrain.speed+(1-terrain.speed)*terrainRecovery)/terrain.speed:1;
    const multiplier=EFFECTS.modify(1,'movementSpeed',effects)*light*riverRecovery*attachmentEffects(a,WORLD.travel(a.from,a.to),s).speed*(hasStatus(s,a,'slow')?.7:1)*(hasStatus(s,a,'reckless')?1.25:1);
    const redirect=a.redirectMark?1+a.redirectMark.speed:1,reinforcement=!a.overflowReturn&&!a.withdrawal&&city(s,armyDestination(a))?.owner===a.owner?1:0;const relief=hasYouzhou(s,a.owner,'gs_relief')&&reinforcement?1.1:1,breakSiege=hasYouzhou(s,a.owner,'gs_breakSiege')&&reinforcement?1.05:1,sunRelief=s.factionTechnologyProfiles?.[a.owner]==='sunjian'&&reinforcement?1+technologyBonus(s,a.owner,'friendlyReinforcementSpeed'):1,dzRelief=s.factionTechnologyProfiles?.[a.owner]==='liangzhou'&&reinforcement&&factionWindow(s,a.owner,'dz_relief','dzReliefAt',600)?1.08:1;
    if(!(multiplier>0))return Infinity;
    return travelTime(a.from,a.to)/multiplier/relief/breakSiege/sunRelief/dzRelief/redirect*Math.max(.1,1-technologyBonus(s,a.owner,'marchSpeed'));
  }
  function canDispatchTo(s,fromOwner,toOwner){return fromOwner===toOwner||!(s.dispatchBans||[]).some(b=>b.target===fromOwner&&b.issuer===toOwner&&s.time<b.expiresAt);}
  function compressDispatchBan(s,issuer,target){
    const ban=(s.dispatchBans||[]).find(b=>b.issuer===issuer&&b.target===target&&s.time<b.expiresAt);
    if(!ban)return false;
    const expiresAt=Math.min(ban.expiresAt,s.time+15);
    if(expiresAt===ban.expiresAt)return false;
    ban.expiresAt=expiresAt;log(s,`${factionsFor(s)[issuer].name}军主动出击，挟天子禁令剩余时间压缩至15秒。`);return true;
  }
  function hasOfficerStatus(s,h,type){if(!h?.officerStatuses?.some(e=>e.type===type&&e.expiresAt>s.time))return false;const unit=casterUnit(s,h);return !(unit&&immuneToNegative(s,unit,type));}
  function applyOfficerStatus(s,heroId,type,duration,source=null){
    const h=s.heroes.find(h=>h.id===heroId),unit=casterUnit(s,h);
    if(s.ended||!h?.owner||!unit||unit.owner!==h.owner||h.transfer||h.retreat||type!=='silence'||!Number.isFinite(duration)||duration<=0||duration>3600||!Number.isFinite(s.time+duration)||source&&![...s.cities,...s.armies].includes(source))return false;
    const status={id:'effect:silence',type:'silence',negative:true,expiresAt:s.time+duration,modifiers:[],nextPulse:s.time+1,burnRate:0,...(source?{sourceUnitId:source.id}:{})};
    if(rejectNegativeStatus(s,unit,status))return false;
    h.officerStatuses=[...(h.officerStatuses||[]).filter(e=>e.type!==type),status];return true;
  }
  function officerDepartureQuote(s,heroId,reason='dismissal'){
    const h=s.heroes.find(h=>h.id===heroId),c=city(s,h?.city);
    if(!['dismissal','betrayal'].includes(reason)||s.ended||!h?.owner||!c||!localHeroes(s,c).includes(h))return {ok:false,reason:'target'};
    if(skillValue(s,c,'allegiance','preventOfficerDeparture',0)>0)return {ok:false,reason:'protected'};
    return {ok:true,heroId,cityId:c.id,owner:h.owner,departureReason:reason};
  }
  function forceOfficerDeparture(s,heroId,reason='dismissal'){
    const q=officerDepartureQuote(s,heroId,reason);if(!q.ok)return q;
    const h=s.heroes.find(h=>h.id===heroId);dismissGovernor(s,h.id,true);
    h.owner=null;h.city=q.cityId;h.army=null;h.transfer=null;delete h.retreat;
    if(s.rulers?.leaders[q.owner]===h.id)setFactionRuler(s,q.owner,null);
    // Granted council effects retain their original duration; only live source benefits are removed.
    cleanupSkillEvents(s);for(const c of s.cities)clampCityDurability(s,c);
    return {ok:true,departureReason:reason};
  }
  function officerSkillTargets(s,h){
    const home=city(s,h.city);if(!home||home.owner!==h.owner||h.army||h.transfer||h.retreat)return [];
    return s.cities.filter(c=>linked(home.id,c.id,s)&&!allied(s,h.owner,c.owner)).flatMap(c=>localHeroes(s,c).filter(x=>x.intelligence<h.intelligence).map(x=>({id:x.id,kind:'hero',cityId:c.id})));
  }
  // Lock the duration when a skill starts; source changes never rewrite existing deadlines.
  function skillCooldownDuration(s,heroId,base){
    const h=typeof heroId==='string'?s.heroes.find(x=>x.id===heroId):heroId;
    if(!Number.isFinite(base)||base<0)throw Error('技能基础冷却无效');
    if(!h?.owner||base===0)return base;
    const unit=casterUnit(s,h)??{owner:h.owner,hero:h.id};
    return EFFECTS.modify(base,'cooldown',skillEffects(s,unit,'cooldown'),{min:0,max:base});
  }
  function skillAvailability(s,heroId,skillId){
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId];
    if(s.ended||!h?.owner||!def||!SKILLS.hasHook(def,'cast')||!heroSkills(heroId).includes(def))return {ok:false,reason:'unavailable',remaining:0};
    if(h.retreat||h.transfer&&def.scope!=='faction'||(def.scope!=='faction'&&(!h.city||h.army)&&!(h.army&&def.rules.some(r=>r.hook==='cast'&&r.when?.unitKind?.includes('army')))))return {ok:false,reason:'away',remaining:0};
    const unit=h.city?city(s,h.city):s.armies.find(a=>a.id===h.army);
    if(def.sortieUses){const used=unit?.skillCastUses?.[heroId+':'+skillId];if(!Number.isSafeInteger(used)||used>=def.sortieUses)return {ok:false,reason:'sortieUses',remaining:0};}
    if(def.cooldown>0&&(hasOfficerStatus(s,h,'silence')||hasStatus(s,unit,'silence')||hasStatus(s,unit,'stun')))return {ok:false,reason:'silenced',remaining:0};
    return EFFECTS.availability(def,s.skillRuntime[heroId+':'+skillId],s.time);
  }
  function supportTargets(s,owner){return s.armies.filter(a=>a.owner===owner&&a.troops>0&&a.fighting);}
  // Support troops use the same treaty passage permissions as other armies.
  function supportRoute(s,from,to,owner){return from===to?[from]:armyRoute(s,from,to,owner);}
  function missionHome(s,a){
    const m=a.support;if(city(s,m.rally).owner===a.owner)return m.rally;
    // Graph distance from the original battlefield; no display coordinates.
    const distances=new Map([[m.destination,0]]),pending=new Set(s.cities.map(c=>c.id));
    while(pending.size){const id=[...pending].sort((x,y)=>(distances.get(x)??Infinity)-(distances.get(y)??Infinity))[0];if(!distances.has(id))break;pending.delete(id);
      if(city(s,id).owner===a.owner)return id;
      for(const next of pending)if(linked(id,next,s)){const d=distances.get(id)+roadDistance(id,next);if(d<(distances.get(next)??Infinity))distances.set(next,d);}
    }return null;
  }
  function missionRoute(s,a,from){
    const m=a.support,goal=m.returning?missionHome(s,a):m.destination;
    if(!goal)return null;if(from===goal)return [from];
    if(!m.returning&&city(s,m.rally).owner===a.owner&&from!==m.rally){const route=friendlyRoute(s,from,m.rally,a.owner,true);if(route)return [...route,m.destination];}
    return supportRoute(s,from,goal,a.owner);
  }
  // Mechanism adapters quote all effects before the first state mutation. No hero-name dispatch.
  function casterUnit(s,h){if(!h)return null;return h.city?city(s,h.city):s.armies.find(a=>a.id===h.army&&a.troops>0&&(a.hero===h.id||a.deputies.includes(h.id)));}
  function applyModifierGrant(s,u,heroId,skillId,ruleId,modifiers,duration,negative=false){const source=negative?casterUnit(s,s.heroes.find(h=>h.id===heroId)):u;return applyStatus(s,u,{id:'skill:'+(negative?'':heroId+':')+skillId+':'+ruleId,negative,sourceUnitId:source?.id??u.id,sourceHeroId:heroId,skillModifier:{skillId,ruleId},expiresAt:s.time+duration,modifiers:modifiers.map(({stat,operation,value})=>({hook:stat==='siegeSupportDecline'?'production':'damage',stat,operation,value}))});}
  function activeTargets(s,h,e){
    const host=casterUnit(s,h);if(!host||host.owner!==h.owner)return [];
    let targets=[];
    if(e.selector==='self')targets=[host];
    if(e.selector==='ownAdjacentCity'&&host.defense!==undefined)targets=s.cities.filter(c=>c.owner===host.owner&&(c.id===host.id||linked(host.id,c.id,s)));
    if(e.selector==='adjacentEnemyCity'&&host.defense!==undefined)targets=s.cities.filter(c=>linked(host.id,c.id,s)&&!allied(s,host.owner,c.owner));
    if(e.selector==='incomingEnemy'&&host.defense!==undefined)targets=s.armies.filter(a=>a.to===host.id&&a.progress<1&&a.troops>0&&unitHostile(s,host,a)&&!a.withdrawal);
    if(e.selector==='siegeCity'&&host.defense===undefined&&host.progress>=1&&!host.fieldTarget){const c=city(s,host.to);if(c&&unitHostile(s,host,c))targets=[c];}
    if(e.selector==='battleEnemy')targets=s.armies.filter(a=>sameBattle(s,host,a)&&unitHostile(s,host,a));
    if(e.selector==='currentEnemy')targets=s.armies.filter(a=>a.id===host.fieldTarget&&sameBattle(s,host,a)&&unitHostile(s,host,a));
    if(e.selector==='roadEnemy')targets=s.armies.filter(a=>a.troops>0&&unitHostile(s,host,a)&&(host.defense!==undefined?(a.from===host.id||a.to===host.id):!!battleTerrain(host,a)));
    return targets.map(u=>({id:u.id,kind:u.defense!==undefined?'city':'army'}));
  }
  function nearbyOfficerTargets(s,h){
    const host=casterUnit(s,h);if(!host||host.owner!==h.owner||h.transfer||h.retreat||host.withdrawal)return [];
    const armies=new Set(activeTargets(s,h,{selector:'roadEnemy'}).map(t=>t.id));
    return s.heroes.filter(x=>x.owner&&!allied(s,h.owner,x.owner)&&!x.transfer&&!x.retreat).flatMap(x=>{
      const unit=casterUnit(s,x);if(!unit||unit.owner!==x.owner)return [];
      if(x.army&&armies.has(x.army))return [{id:x.id,kind:'hero',armyId:x.army}];
      if(x.city&&host.defense!==undefined&&linked(host.id,x.city,s))return [{id:x.id,kind:'hero',cityId:x.city}];
      return [];
    });
  }
  function forceReturnTargets(s,h,e){
    const host=casterUnit(s,h);if(!host||host.withdrawal)return [];
    const might=host.hero===h.id?armyCombatStats(s,host).might:sortieHeroStats(h,host).might;
    return activeTargets(s,h,e).filter(t=>{
      const a=s.armies.find(a=>a.id===t.id);
      const engaged=sameBattle(s,host,a)&&(host.defense===undefined||!a.fieldTarget);
      return a.hero&&!a.withdrawal&&!engaged&&armyCombatStats(s,a).might<might;
    });
  }
  function reverseArmyOrder(s,a){
    // Change the order at the current road position; ordinary movement and arrival remain authoritative.
    const origin=a.march?.origin??a.from;
    [a.from,a.to]=[a.to,a.from];a.progress=1-a.progress;
    a.march={origin,destination:a.to,via:null,returning:true};
    delete a.operation;delete a.support;delete a.transitTrail;
    a.camped=false;a.campClock=0;a.fighting=false;
    delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;
  }
  const skillActions={
    grantCityResources:{
      targets:(s,h)=>{const c=casterUnit(s,h);return c?.defense!==undefined&&!isPass(c)?[{id:c.id,kind:'city'}]:[];},
      quote(s,h,e,targetId){
        const c=casterUnit(s,h);if(!c||c.defense===undefined||isPass(c)||c.owner!==h.owner||targetId!==c.id)return {ok:false,reason:'target'};
        const money=Math.min(e.money,Math.max(0,cityMoneyCapacity(c,s)-c.money)),grain=Math.min(e.grain,Math.max(0,cityGrainCapacity(c,s)-c.grain));
        return money+grain>0?{ok:true,handler:e.handler,targetId:c.id,money,grain}:{ok:false,reason:'storageFull'};
      },
      commit(s,h,p,def){const c=city(s,p.targetId),money=addCityMoney(c,p.money,s),grain=addCityGrain(c,p.grain,s);log(s,`${h.name}发动${def.name}，${c.name}实际获得${Number(money.toFixed(2))}钱、${Number(grain.toFixed(2))}粮。`);return true;}
    },
    armyOrder:{
      targets:(s,h,e)=>armyOrderTargets(s,h,e).map(c=>({id:c.id,kind:'city'})),
      quote(s,h,e,targetId){if(e.grants?.some(g=>!EFFECTS.statusDefinitions[g.status]||EFFECTS.statusDefinitions[g.status].negative))return {ok:false,reason:'unavailable'};return armyOrderTargets(s,h,e).some(c=>c.id===targetId)?{ok:true,handler:e.handler,targetId,expiresAt:s.time+e.duration,grants:e.grants??[]}:{ok:false,reason:'target'};},
      commit(s,h,p,def){const rule=def.rules.find(r=>r.effects.some(e=>e.handler==='armyOrder'));h.skillArmyOrder={skillId:def.id,ruleId:rule.id,owner:h.owner,target:p.targetId,expiresAt:p.expiresAt};armyOrderVersion++;for(const g of p.grants)applyNamedStatus(s,city(s,p.targetId),g.status,g.duration,casterUnit(s,h),{sourceHeroId:h.id});log(s,`${h.name}发动${def.name}，向${city(s,p.targetId).name}发出军令。`);return true;}
    },
    assignGovernance:{
      targets:(s,h,e)=>governanceTargets(s,h,e).map(c=>({id:c.id,kind:'city'})),
      quote(s,h,e,targetId){return governanceTargets(s,h,e).some(c=>c.id===targetId)?{ok:true,handler:e.handler,targetId,origin:h.city}:{ok:false,reason:'target'};},
      commit(s,h,p,def){const rule=def.rules.find(r=>r.effects.some(e=>e.handler==='assignGovernance'));h.skillGovernance={skillId:def.id,ruleId:rule.id,origin:p.origin,target:p.targetId};log(s,`${h.name}发动${def.name}，为${city(s,p.targetId).name}提供生产治理。`);return true;}
    },
    forceReturn:{
      targets:forceReturnTargets,
      quote(s,h,e,targetId){return forceReturnTargets(s,h,e).some(t=>t.id===targetId)?{ok:true,handler:e.handler,targetId}:{ok:false,reason:'target'};},
      commit(s,h,p,def){const a=s.armies.find(a=>a.id===p.targetId);reverseArmyOrder(s,a);log(s,`${h.name}发动${def.name}，令敌军返回${city(s,a.to).name}。`);return true;}
    },
    castChoice:{
      targets(s,h,e){const host=casterUnit(s,h),kind=host?.defense!==undefined?'city':'army';return e.choices.filter(c=>c.unitKinds.includes(kind)).flatMap(c=>activeTargets(s,h,c).map(t=>({...t,id:c.id+':'+t.id,targetId:t.id,modeName:c.name})));},
      quote(s,h,e,targetId){const selected=skillActions.castChoice.targets(s,h,e).find(t=>t.id===targetId);if(!selected)return {ok:false,reason:'target'};const c=e.choices.find(c=>targetId===c.id+':'+selected.targetId);if(c.statuses.some(x=>!EFFECTS.statusDefinition(x.type)))return {ok:false,reason:'unavailable'};return {ok:true,handler:e.handler,choiceId:c.id,targetId:selected.targetId};},
      commit(s,h,p,def){const c=def.effects.find(e=>e.handler==='castChoice').choices.find(c=>c.id===p.choiceId),host=casterUnit(s,h),target=[...s.cities,...s.armies].find(u=>u.id===p.targetId);for(const x of c.statuses)applyNamedStatus(s,target,x.type,x.duration,host,{sourceHeroId:h.id,activeSkill:{heroId:h.id,skillId:def.id}});if(c.guard||c.production||c.cityBranches)applyStatus(s,target,{id:'choice:'+h.id+':'+def.id+':'+c.id,negative:!!c.production,expiresAt:s.time+c.duration,modifiers:[],sourceUnitId:host.id,sourceHeroId:h.id,skillChoice:{skillId:def.id,choiceId:c.id,appliedAt:s.time,owner:target.owner}});log(s,`${h.name}发动${def.name}·${c.name}。`);return true;}
    },
    castOfficerStatus:{
      targets:nearbyOfficerTargets,
      quote(s,h,e,targetId){
        if(!nearbyOfficerTargets(s,h).some(t=>t.id===targetId))return {ok:false,reason:'target'};
        if(e.status!=='silence'||!EFFECTS.statusDefinition(e.armyStatus)?.negative)return {ok:false,reason:'unavailable'};
        const target=s.heroes.find(x=>x.id===targetId);
        return {ok:true,handler:e.handler,targetId,status:e.status,duration:target.intelligence<h.intelligence?e.lowerIntelligenceDuration:e.duration,armyId:target.army??null,armyStatus:e.armyStatus,armyDuration:e.armyDuration};
      },
      commit(s,h,p,def){const host=casterUnit(s,h);applyOfficerStatus(s,p.targetId,p.status,p.duration,host);if(p.armyId)applyNamedStatus(s,s.armies.find(a=>a.id===p.armyId),p.armyStatus,p.armyDuration,host,{sourceHeroId:h.id,activeSkill:{heroId:h.id,skillId:def.id}});log(s,`${h.name}发动${def.name}，对${s.heroes.find(x=>x.id===p.targetId).name}尝试施加${p.duration}秒禁言。`);return true;}
    },
    dismissOfficer:{
      quote(s,h,e,targetId){
        if(!officerSkillTargets(s,h).some(x=>x.id===targetId))return {ok:false,reason:'target'};
        const check=officerDepartureQuote(s,targetId);if(!check.ok)return check;
        const c=city(s,check.cityId),highest=Math.max(...localHeroes(s,c).map(x=>x.intelligence));
        return {ok:true,handler:e.handler,targetId,cityId:c.id,chance:Math.min(e.maxChance,Math.max(e.baseChance,e.baseChance+(h.intelligence-highest)*e.gapChance)),failureSilence:e.failureSilence};
      },
      commit(s,h,p,def){
        const target=s.heroes.find(x=>x.id===p.targetId),success=combatRandom(s)<p.chance;
        if(success)forceOfficerDeparture(s,target.id);else applyOfficerStatus(s,target.id,'silence',p.failureSilence,casterUnit(s,h));
        log(s,`${h.name}发动${def.name}：${success?target.name+'在'+city(s,p.cityId).name+'下野':target.name+'未下野，尝试施加'+p.failureSilence+'秒禁言'}。`);return true;
      },
      targets:officerSkillTargets
    },
    castStrike:{
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);
        if(!host||host.withdrawal||!target||!activeTargets(s,h,e).some(x=>x.id===targetId))return {ok:false,reason:'target'};
        const officer=s.heroes.find(x=>x.id===target.hero),stats=combatPairStats(s,host,target)[0];
        if(!EFFECTS.statusDefinition(e.injuredStatus))return {ok:false,reason:'unavailable'};
        return {ok:true,handler:e.handler,targetId,officerId:officer?.id??null,injured:!!officer?.injuryRemaining,amount:(stats?.[e.attribute]??0)*e.ratio,injuryChance:e.injuryChance,injuredStatus:e.injuredStatus,duration:e.duration};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h),target=s.armies.find(a=>a.id===p.targetId),officer=s.heroes.find(x=>x.id===p.officerId),before=target.troops;
        dealTroopLoss(s,target,p.amount,host,{activeSkill:{heroId:h.id,skillId:def.id}});
        if(p.injured)applyNamedStatus(s,target,p.injuredStatus,p.duration,host,{sourceHeroId:h.id,activeSkill:{heroId:h.id,skillId:def.id}});
        else if(officer&&officer.injuryRemaining<=0&&before>target.troops&&!immuneToNegative(s,target)&&p.injuryChance>0&&combatRandom(s)<p.injuryChance)commitOfficerInjury(s,target,officer,host);
        log(s,`${h.name}发动${def.name}，射击敌方部队。`);return true;
      },
      targets:activeTargets
    },
    evacuateCity:{
      quote(s,h,e,targetId){
        const c=city(s,h.city),target=city(s,targetId);
        if(!c||isPass(c)||cityGovernor(s,c)?.id!==h.id)return {ok:false,reason:'away'};
        if(!target||target.owner!==h.owner||target.id===c.id||!linked(c.id,target.id,s))return {ok:false,reason:'target'};
        if(!(c.troops>0))return {ok:false,reason:'troops'};
        const officers=localHeroes(s,c).map(x=>x.id),counts=Object.fromEntries(specialistPairs.flatMap(([live,wounded])=>[[live,c[live]*e.troopRatio],[wounded,c[wounded]]]));
        return {ok:true,handler:e.handler,source:c.id,target:target.id,troops:c.troops*e.troopRatio,grain:c.grain*e.grainRatio,wounded:c.wounded,officers,counts,wallLoss:e.wallLoss,productionFactor:e.productionFactor,duration:e.duration};
      },
      commit(s,h,p,def){
        const c=city(s,p.source),a={...emptyModern(),...p.counts,id:'a'+s.nextArmy++,owner:h.owner,from:c.id,to:p.target,march:{origin:c.id,destination:p.target,via:null},progress:0,troops:p.troops,hero:h.id,deputies:[],cargo:{grain:p.grain,passengers:p.officers.filter(id=>id!==h.id)},morale:c.morale,moraleClock:0,wounded:p.wounded,woundedClock:0,injuryClock:0,injuryThreat:null,fighting:false,camped:false,campClock:0,overflowReturn:false,veterans:c.veterans*(p.troops/c.troops),elites:c.elites*(p.troops/c.troops),woundedVeterans:c.woundedVeterans,woundedElites:c.woundedElites};
        commitCityDepartureGrants(s,a,c,city(s,p.target));
        if(c.deferredLoss?.length)a.deferredLoss=c.deferredLoss.map(d=>({...d,amount:d.amount*p.troops/c.troops,paid:d.paid*p.troops/c.troops}));
        for(const id of p.officers){const officer=s.heroes.find(x=>x.id===id);dismissGovernor(s,id,true);officer.city=null;officer.army=a.id;}
        Object.assign(c,emptyModern(),{troops:0,grain:0,wounded:0,woundedClock:0,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,injuryClock:0,injuryThreat:null});delete c.deferredLoss;delete c.injuryBonus;delete c.injuryAttacker;
        c.durability*=1-p.wallLoss;c.productionPenalty={expiresAt:s.time+p.duration,factor:p.productionFactor};
        s.armies.push(a);enforceProtections(s,a);departureSkillEffects(s,a);eventMemory(s,a);advanceMoraleThresholds(s,a,true);cleanupSkillEvents(s);
        log(s,`${h.name}发动${def.name}，率${Number(a.troops.toFixed(2))}人、${Number(a.wounded.toFixed(2))}伤兵与全部驻将撤往${city(s,p.target).name}，携粮${Number(p.grain.toFixed(2))}；原城剩余兵粮消失，减产${Math.round((1-p.productionFactor)*100)}%持续${p.duration}秒。`);return true;
      },
      targets:(s,h)=>s.cities.filter(c=>h.city&&c.owner===h.owner&&c.id!==h.city&&linked(h.city,c.id,s)).map(c=>({id:c.id,kind:'city'}))
    },
    redirectArmy:{
      targets:(s,h,e)=>{const a=casterUnit(s,h);if(!a||a.defense!==undefined||a.fighting)return [];const start=a.progress>=1?a.to:(a.progress<.5?a.from:a.to);return s.cities.filter(c=>c.owner===a.owner&&c.id!==start&&friendlyRoute(s,start,c.id,a.owner)).map(c=>({id:c.id,kind:'city'}));},
      quote(s,h,e,targetId){if(!skillActions.redirectArmy.targets(s,h,e).some(t=>t.id===targetId))return {ok:false,reason:'target'};return {ok:true,handler:e.handler,targetId,speed:e.speed,woundedRatio:e.woundedRatio};},
      commit(s,h,p,def){const a=casterUnit(s,h);if(!a||a.defense!==undefined||a.fighting)return false;const start=a.progress>=1?a.to:(a.progress<.5?a.from:a.to),route=friendlyRoute(s,start,p.targetId,a.owner);if(!route||route.length<2)return false;delete a.operation;a.march={origin:a.march?.origin??a.from,destination:p.targetId,via:null};a.from=route[0];a.to=route[1];a.progress=0;a.redirectMark={skillId:def.id,ruleId:'cast',speed:p.speed,woundedRatio:p.woundedRatio};log(s,`${h.name}发动${def.name}，率军转向${city(s,p.targetId).name}。`);return true;}
    },
    castPacket:{
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),available=activeTargets(s,h,e),ids=Array.isArray(targetId)?targetId:[targetId];
        if(!host||!ids.length||ids.length>(e.maxTargets??1)||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!available.some(t=>t.id===id))||Array.isArray(targetId)&&!e.maxTargets)return {ok:false,reason:'target'};
        const selectedUnits=ids.map(id=>[...s.cities,...s.armies].find(u=>u.id===id)),selected=selectedUnits[0];
        const field=host.defense===undefined&&host.fighting&&s.armies.some(a=>a.id===host.fieldTarget&&sameBattle(s,host,a)&&unitHostile(s,host,a));
        for(const req of e.requires){
          if(req==='field'&&!field||req==='water'&&!(field&&['river','greatRiver'].includes(WORLD.travel(host.from,host.to).waterType))||req==='smarter'&&!(armyCombatStats(s,host).intelligence>(strategist(s,selected)?.intelligence??30))||req==='wounded'&&!(selected.wounded>0)||req==='ordinaryCity'&&(selected.defense===undefined||isPass(selected)))return {ok:false,reason:'condition'};
        }
        if(e.grainCost>0&&(host.defense===undefined||host.grain<e.grainCost))return {ok:false,reason:'grain'};
        const packets=[];
        for(const p of e.packets){
          const statuses=p.target==='selected'&&e.loneStatuses&&available.length===1?e.loneStatuses:p.statuses;
          if(statuses.some(x=>{const d=EFFECTS.statusDefinition(x.type);return !d||x.until&&(!d.negative||['burnStores','storesBurning','lastStand'].includes(d.id));}))return {ok:false,reason:'unavailable'};
          const units=p.target==='self'?[host]:p.target==='selected'?selectedUnits:p.target==='selectedBattleEnemies'?s.armies.filter(a=>a===selected||sameBattle(s,selected,a)).filter(a=>unitHostile(s,host,a)):s.armies.filter(a=>sameBattle(s,host,a)&&unitHostile(s,host,a)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,p.limit);
          for(const u of units)packets.push({targetId:u.id,statuses:statuses.map(x=>({...x,duration:x.waterDuration&&u.from&&WORLD.travel(u.from,u.to).waterType?x.waterDuration:x.duration})),morale:p.morale??0,modifiers:p.modifiers??null,duration:p.duration??0,negative:!!p.negative});
        }
        return {ok:true,handler:e.handler,source:host.id,cost:e.grainCost,packets};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h);if(p.cost>0)host.grain-=p.cost;
        for(const packet of p.packets){const target=[...s.cities,...s.armies].find(u=>u.id===packet.targetId);if(packet.morale)changeMorale(s,target,packet.morale,host,{sourceHeroId:h.id});for(const status of packet.statuses)applyNamedStatus(s,target,status.type,status.duration??Number.MAX_SAFE_INTEGER-s.time,host,{sourceHeroId:h.id,activeSkill:{heroId:h.id,skillId:def.id},delay:status.delay??0,...(status.until?{until:status.until}:{})});if(packet.modifiers)applyModifierGrant(s,target,h.id,def.id,'cast',packet.modifiers,packet.duration,packet.negative);}
        log(s,`${h.name}发动${def.name}${p.cost?'，消耗'+p.cost+'粮':''}。`);return true;
      },
      targets:activeTargets
    },
    dispatchArmy:{
      targets(s,h){return h.city&&!h.army&&!h.transfer&&!h.retreat&&city(s,h.city)?.owner===h.owner?s.cities.filter(c=>linked(h.city,c.id,s)&&!allied(s,h.owner,c.owner)).map(c=>({id:c.id,kind:'city'})):[];},
      quote(s,h,e,targetId,skillId){
        if(!skillActions.dispatchArmy.targets(s,h).some(t=>t.id===targetId))return {ok:false,reason:'target'};
        if(!canDispatchTo(s,h.owner,city(s,targetId).owner))return {ok:false,reason:'ban'};
        const ratio=e.fixedTroops===undefined?e.ratio:(e.fixedTroops+1e-7)/city(s,h.city).troops,order=previewExpedition(s,h.city,ratio,h.id);if(!order.ok)return order;
        if(e.fixedTroops!==undefined&&order.troops!==e.fixedTroops)return {ok:false,reason:'troops'};
        if((e.firstBattle.grants??[]).some(x=>!EFFECTS.statusDefinition(x)||EFFECTS.statusDefinition(x).negative))return {ok:false,reason:'effect'};
        return {...order,handler:e.handler,sourceId:h.city,targetId,ratio};
      },
      commit(s,h,p,def){
        if(!send(s,p.sourceId,p.targetId,p.ratio,h.id,[],null,true))return false;
        const a=s.armies.at(-1),rule=def.rules.find(r=>r.effects.some(e=>e.handler==='dispatchArmy'));
        a.skillExpedition={heroId:h.id,skillId:def.id,ruleId:rule.id,firstBattleAt:null};
        s.logs[0].text=`${factionsFor(s)[a.owner].name}军从${city(s,p.sourceId).name}出兵${a.troops}，${h.name}发动${def.name}袭击${city(s,p.targetId).name}。`;
        return true;
      }
    },
    supportArmy:{
      quote(s,h,e,targetId,skillId){
        if(e.kind!=='order'||!Number.isFinite(e.ratio)||e.ratio<=0||e.ratio>.9||e.speedBonus!==1)return {ok:false,reason:'unavailable'};
        const target=supportTargets(s,h.owner).find(a=>a.id===targetId);
        if(!target)return {ok:false,reason:'target'};
        if(!h.city||h.army||h.transfer||h.retreat)return {ok:false,reason:'away'};
        if(!canDispatchTo(s,h.owner,city(s,target.to).owner))return {ok:false,reason:'ban'};
        const quote=previewExpedition(s,h.city,e.ratio,h.id);if(!quote.ok)return quote;
        const support={skill:skillId,targetId:target.id,rally:target.from,destination:target.to,returning:false,shieldGranted:false};
        const route=missionRoute(s,{owner:h.owner,support},h.city);
        if(!route||route.length<2)return {ok:false,reason:'route'};
        return {...quote,handler:e.handler,ratio:e.ratio,route,support};
      },
      commit(s,h,p,def){
        if(!send(s,h.city,p.support.destination,p.ratio,h.id))return false;
        const army=s.armies[s.armies.length-1];army.from=p.route[0];army.to=p.route[1];delete army.march;army.support=p.support;
        s.logs[0].text=`${factionsFor(s)[army.owner].name}军从${city(s,p.route[0]).name}出兵${army.troops}，${h.name}发动${def.name}增援${city(s,p.support.destination).name}。`;
        return true;
      },
      targets:(s,h)=>supportTargets(s,h.owner).map(a=>({id:a.id,kind:'army'}))
    },
    dispatchBan:{
      quote(s,h,e,targetId){
        if(e.kind!=='status'||!Number.isFinite(e.duration)||e.duration<=0||e.duration>120)return {ok:false,reason:'unavailable'};
        const target=city(s,targetId),owner=target?target.owner:targetId;
        if(!Object.hasOwn(factionsFor(s),owner)||owner===h.owner)return {ok:false,reason:'target'};
        return {ok:true,handler:e.handler,issuer:h.owner,target:owner,duration:e.duration};
      },
      commit(s,h,p,def){
        s.dispatchBans.push({source:h.id,issuer:p.issuer,target:p.target,expiresAt:s.time+p.duration});
        log(s,`${h.name}发动${def.name}：${factionsFor(s)[p.target].name}${p.duration}秒内不能向${factionsFor(s)[p.issuer].name}出兵。`);return true;
      },
      targets:(s,h)=>[...new Set(s.cities.map(c=>c.owner))].filter(owner=>owner&&owner!==h.owner&&Object.hasOwn(factionsFor(s),owner)).map(owner=>({id:owner,kind:'faction'}))
    }
  };
  function castEffects(s,h,def,unit=casterUnit(s,h)){
    const roles=h.city?['resident',...(cityGovernor(s,unit)?.id===h.id?['governor']:[])]:unit?[...(unit.hero===h.id?['commander']:[]),...(unit.deputies?.includes(h.id)?['deputy']:[])]:[];
    return EFFECTS.collect(SKILLS.registry,[{id:h.id,owner:h.owner,roles,facts:skillSourceFacts(s,h,unit)}],{hook:'cast',unitKind:unit?.defense!==undefined?'city':'army',owner:h.owner,publicSupport:unit?.publicSupport,troops:unit?.troops}).filter(e=>e.skillId===def.id);
  }
  function quoteSkill(s,heroId,skillId,targetId){
    const check=skillAvailability(s,heroId,skillId);if(!check.ok)return check;
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId],effects=castEffects(s,h,def);
    // Each adapter owns an atomic resource/effect packet; duplicate adapters are rejected.
    if(!effects.length||effects.some(e=>e.kind==='modifier'||!Object.hasOwn(skillActions,e.handler))||new Set(effects.map(e=>e.handler)).size!==effects.length)return {ok:false,reason:'unavailable'};
    const handlers=Object.fromEntries(Object.entries(skillActions).map(([id,action])=>[id,e=>action.quote(s,h,e,targetId,skillId)]));
    const plans=EFFECTS.plan(effects,{},handlers),failed=plans.find(p=>!p.ok);if(failed)return failed;
    const support=plans.find(p=>['supportArmy','dispatchArmy'].includes(p.handler));
    return {...(support||{}),ok:true,reason:null,heroId,skillId,targetId,plans};
  }
  function listSkillActions(s,heroId){return heroSkills(heroId).filter(def=>SKILLS.hasHook(def,'cast')).map(def=>({id:def.id,name:def.name,description:def.description,scope:def.scope,maxTargets:Math.max(1,...def.rules.flatMap(r=>r.effects.map(e=>e.maxTargets??1))),maxUses:def.sortieUses??def.maxUses??null,usageScope:def.sortieUses?'sortie':'game',uses:def.sortieUses?(casterUnit(s,s.heroes.find(h=>h.id===heroId))?.skillCastUses?.[heroId+':'+def.id]??def.sortieUses):(s.skillRuntime[heroId+':'+def.id]?.uses??0),availability:skillAvailability(s,heroId,def.id)}));}
  function listSkillTargets(s,heroId,skillId){
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId];
    if(!h?.owner||!def||!heroSkills(heroId).includes(def)||!SKILLS.hasHook(def,'cast'))return [];
    const effects=castEffects(s,h,def),first=effects[0];
    if(!first||!Object.hasOwn(skillActions,first.handler))return [];
    return skillActions[first.handler].targets(s,h,first).map(target=>({...target,quote:quoteSkill(s,heroId,skillId,target.id)}));
  }
  function previewSupport(s,heroId,targetId){return quoteSkill(s,heroId,'jiuzhu',targetId);}
  function castSkill(s,heroId,skillId,targetId){
    // Never accept a caller-supplied quote: ownership, route, resources and cooldown are rechecked.
    const quote=quoteSkill(s,heroId,skillId,targetId);if(!quote.ok)return quote;
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId],key=heroId+':'+skillId;
    const activation=EFFECTS.activated({...def,cooldown:skillCooldownDuration(s,h,def.cooldown??0)},s.skillRuntime[key],s.time);
    // Resource-consuming order first; all other supported commits are infallible after the quote.
    const plans=[...quote.plans].sort((a,b)=>Number(b.handler==='supportArmy')-Number(a.handler==='supportArmy'));
    for(const plan of plans)if(!skillActions[plan.handler].commit(s,h,plan,def))return {ok:false,reason:'order'};
    if(def.sortieUses)casterUnit(s,h).skillCastUses[key]++;
    s.skillRuntime[key]=activation.runtime;applyCastResponses(s,h,skillId);return {ok:true};
  }
  function refreshSupportOrders(s){
    for(const a of s.armies){const m=a.support;if(!m||a.camped)continue;
      const target=s.armies.find(x=>x.id===m.targetId&&x.owner===a.owner&&x.troops>0);
      const continuing=s.armies.some(x=>x!==a&&!x.support&&x.owner===a.owner&&x.troops>0&&x.from===m.rally&&x.to===m.destination);
      if((!target&&!continuing&&city(s,m.destination).owner!==a.owner)||(city(s,m.destination).owner!==a.owner&&allied(s,a.owner,city(s,m.destination).owner)))m.returning=true;
      if(m.returning&&a.to!==missionHome(s,a)&&!allied(s,a.owner,city(s,a.to).owner)&&city(s,a.from).owner===a.owner){
        [a.from,a.to]=[a.to,a.from];a.progress=1-a.progress;delete a.transitTrail;delete a.fieldTarget;delete a.fieldJoinedAt;
      }
    }
  }
  function continueSupport(s,a){
    if(!a.support)return false;
    const route=missionRoute(s,a,a.to);
    if(!route||route.length<2){if(city(s,a.to).owner!==a.owner&&allied(s,a.owner,city(s,a.to).owner)){beginWithdrawal(s,a,[],true);return true;}return false;}
    if(city(s,a.to).owner===a.owner)delete a.transitTrail;else{const trail=a.transitTrail||[a.from];const seen=trail.indexOf(a.to);a.transitTrail=seen>=0?trail.slice(0,seen+1):[...trail,a.to];}
    a.from=route[0];a.to=route[1];a.progress=0;a.fighting=false;delete a.fieldTarget;delete a.fieldJoinedAt;return true;
  }
  // Stationing value is derived from each skill rule's own scope, conditions and
  // effect semantics. No hero is named here: a new city skill is picked up when
  // the registry is rebuilt.
  const STATION_SCOPES=new Set(['resident','governor','officer']);
  const STATION_LATENT_WHEN=new Set(['statusType','unitType']);
  const STATION_STRESS_FIELDS=new Set(['besieged','fighting','siegeTroopGap','besiegingTroops','durabilityRatio','battle']);
  const AI_CITY_CAST_HANDLERS=new Set(['dispatchBan','grantCityResources','armyOrder','assignGovernance','forceReturn','castChoice','castPacket','castOfficerStatus','castStrike','dismissOfficer']);
  const AI_FIELD_CAST_HANDLERS=new Set(['castPacket','castStrike']);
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
    const enemies=besiegers(s,c),besieging=enemies.reduce((n,a)=>n+a.troops,0),governor=cityGovernor(s,c);
    const limit=isPass(c)?CONFIG.passCapacity:CONFIG.cityRecruitLimits[WORLD.byId[c.id]?.size]??0;
    const grainCapacity=isPass(c)?CONFIG.passGrainCapacity:Math.max(1,limit)*CONFIG.grainCapacityPerRecruit;
    const context={hook:'production',owner:c.owner,unitKind:'city',siteKind:isPass(c)?'pass':'city',region:WORLD.byId[c.id]?.region,mountainCity:Number(!!WORLD.byId[c.id]?.terrainTags?.includes('mountain')),publicSupport:c.publicSupport,troops:c.troops,morale:c.morale,hasGovernor:Number(!!governor),governorId:governor?.id??null,residentCount:localHeroes(s,c).length,commanderIsRuler:0,command:0,might:0,intelligence:0,politics:0,damageKind:'normal',targetKind:'army',gameYear:calendarDate(s.time,s.startYear,s.startMonth).year,recoveryRemaining:Math.max(0,(c.recoveryUntil??0)-s.time)};
    if(c.troops>0)Object.assign(context,{cavalryRatio:(c.cavalry??0)/c.troops,archerRatio:(c.archers??0)/c.troops,shieldRatio:(c.shields??0)/c.troops,yellowFollowersRatio:(c.yellowFollowers??0)/c.troops});
    if(stress)Object.assign(context,{besieged:1,fighting:1,besiegingTroops:Math.max(1,Math.ceil(besieging||c.troops*.6)),siegeTroopGap:Math.max(1,Math.ceil((besieging||c.troops*.6)-c.troops)),durabilityRatio:Math.min(.35,ratio),battle:'siege'});
    else Object.assign(context,{besieged:Number(enemies.length>0),fighting:Number(enemies.length>0),besiegingTroops:besieging,siegeTroopGap:besieging-c.troops,durabilityRatio:ratio,battle:enemies.length?'siege':undefined});
    context.grainFull=Number(c.grain>=grainCapacity);context.recruitmentLimitRatio=limit>0?c.troops/limit:0;
    const adjacent=roadIndex(roadsFor(s)).get(c.id)??EMPTY_NEIGHBORS;
    context.adjacentMountain=Number([...adjacent].some(id=>isMountain(WORLD.travel(c.id,id).terrainId)));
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
    const leadable=localHeroes(s,c).filter(h=>aiCanLeadSortie(h,governor,lookup));
    const row={governor,leadable,commanders:leadable.filter(h=>lookup(h).military>=CONFIG.aiCommanderMilitary)};
    row.leads=h=>aiCanLeadSortie(h,governor,lookup);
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
  function aiDispatchAllowed(s,heroId,to){
    const row=aiOfficerCooldown(s).get(heroId);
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
      if(incoming(target))continue;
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
          if(!aiDispatchAllowed(s,h.id,target.id))continue;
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
  function aiGovernor(s,c,cache=null){
    if(isPass(c))return null;
    let best=null,bestScore=-Infinity,bestPolitics=-Infinity;
    for(const h of localHeroes(s,c)){
      if(!canGovern(h))continue;
      const effective=heroEffectiveStats(h);
      if(effective.politics<=0)continue;
      const role=aiOfficerRole(h,effective).governance;
      // Governance skills count toward the appointment, but a decisive attribute
      // lead still wins instead of letting one production perk flip the office.
      const profile=stationRules(h.id).any?stationedProfile(s,c,h,'governor',cache):STATION_ZERO_PROFILE;
      const score=role+(profile.economy+profile.support)*.8;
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
    const inboundLeaders=c=>s.heroes.filter(h=>h.owner===owner&&h.transfer?.destination===c.id&&aiCanLeadSortie(h,null,roleOf));
    const frontChoices=[];
    for(const target of cities){
      if(isPass(target))continue;
      const targetThreat=threats.has(target.id);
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
          if(!aiDispatchAllowed(s,h.id,target.id))continue;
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
    for(const target of [...cities].sort((a,b)=>priority(b)-priority(a))){
      if(isPass(target)||incoming(target))continue;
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
          if(!aiDispatchAllowed(s,h.id,target.id))continue;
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
        if(!aiDispatchAllowed(s,governor.id,front.id)||!aiDispatchAllowed(s,clerk.id,rear.id))continue;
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
          if(!aiDispatchAllowed(s,h.id,target.id))continue;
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
  // Officer transfers keep their own per-faction clock so a crowded roster clears
  // faster than the general 9-second order cadence.
  const aiOfficerReadyAt=new WeakMap();
  function aiOfficerRound(s){
    let ready=aiOfficerReadyAt.get(s);
    if(!ready){ready=new Map();aiOfficerReadyAt.set(s,ready);}
    aiSquadMemo=new Map();
    aiArrivalMemo=new Map();
    for(const owner of aiFactions(s)){
      if((ready.get(owner)??-Infinity)>s.time)continue;
      ready.set(owner,s.time+CONFIG.aiOfficerInterval);
      aiManageOfficers(s,owner);
      if(s.ended)break;
    }
    aiSquadMemo=null;
    aiArrivalMemo=null;
  }
  // A hostile objective rates squads in their real siege context, so city-attack
  // skills weigh in on leader choice; null elsewhere.
  function aiSiegeDetails(s,c,objective){
    const t=objective!=null?city(s,objective):null;
    return t&&t.owner!==c.owner&&!allied(s,c.owner,t.owner)?{battle:'siege',targetKind:'city',damageKind:'normal',opponent:t}:null;
  }
  // Squad strength is re-evaluated hundreds of times per planning pass; the same
  // hero/troops/objective only needs one evaluation while planning is read-only.
  let aiSquadMemo=null,aiArrivalMemo=null;
  function aiSquadPower(s,c,a,siegeDetails=null,objective=null){
    const memoKey=aiSquadMemo?[c.owner,c.morale??100,a.hero??'',a.troops,(a.deputies||[]).join(','),objective??'',siegeDetails?.opponent?.id??''].join('|'):null;
    if(memoKey!==null&&aiSquadMemo.has(memoKey))return aiSquadMemo.get(memoKey);
    const unit={...a,owner:c.owner},stats=armyCombatStats(s,unit),floor=moraleFloor(s,unit),morale=Math.max(c.morale??100,floor);
    const m=combatModifiers(s,unit,stats);
    // Expected offense and survival, including actual intelligence curves.
    let power=m.attack*(1+(CONFIG.criticalDamageMultiplier-1)*criticalChance(stats.intelligence,70))*(1+.25*defensePenetration(stats))*moraleMultiplier(morale)/(1-m.reduction)+(floor>=90?.05:0);
    if(siegeDetails)power*=EFFECTS.modify(1,'damageDealt',skillEffects(s,{...unit,morale},'damage',siegeDetails));
    if(memoKey!==null)aiSquadMemo.set(memoKey,power);
    return power;
  }
  function aiOfficerScore(s,c,plan,objective=null){
    const used=new Set(plan.flatMap(a=>[a.hero,...(a.deputies||[])].filter(Boolean)));
    const siegeDetails=aiSiegeDetails(s,c,objective);
    let score=0;
    for(const a of plan){
      score+=a.troops*aiSquadPower(s,c,a,siegeDetails,objective);
      if(skillEffects(s,{...a,owner:c.owner},'capture').some(e=>e.handler==='skipRecovery'))score+=a.troops*.03;
    }
    const resident=localHeroes(s,c).filter(h=>!used.has(h.id));
    const commander=resident.map(heroEffectiveStats).sort((a,b)=>b.command-a.command)[0];
    const politics=resident.map(heroEffectiveStats).find(h=>h.id===c.governor)?.politics??0,intelligence=Math.max(30,...resident.map(h=>heroEffectiveStats(h).intelligence));
    const deployed=plan.reduce((n,a)=>n+a.troops,0),reserve=Math.max(0,c.troops-deployed);
    const reserveStats={...commander,command:commander?.command??40,might:commander?.might??30,intelligence};
    const reserveMods=modifiers(reserveStats);
    score+=reserve*.1*reserveMods.attack*(1+(CONFIG.criticalDamageMultiplier-1)*criticalChance(reserveStats.intelligence,70))*(1+.25*defensePenetration(reserveStats))*moraleMultiplier(c.morale??100)/(1-reserveMods.reduction);
    // Production value belongs to the appointed officer while they remain resident.
    const policy=politicalEffects(politics);
    if(!isPass(c))score+=deployed*.25*(policy.grainBonus+policy.recruitmentBonus);
    return score;
  }
  function optimizeAiOfficers(s,c,initial,objective=null){
    if(!initial.length)return initial;
    const governor=aiFactions(s).includes(c.owner)?aiGovernor(s,c):null;
    const officers=localHeroes(s,c).filter(h=>aiCanLeadSortie(h,governor)),minimumLeaders=initial.filter(a=>a.hero).length;
    let best=initial.map(a=>({...a,deputies:[]})),bestScore=aiOfficerScore(s,c,best,objective);
    const copy=plan=>plan.map(a=>({...a,deputies:[...a.deputies]}));
    // Deterministic local search: replacement, deputy moves, and role swaps.
    for(let pass=0;pass<officers.length*2+2;pass++){
      let next=best,nextScore=bestScore;
      const consider=plan=>{
        if(plan.filter(a=>a.hero).length<minimumLeaders||plan.some(a=>a.deputies.length>1||a.troops>troopLimit(s,a.hero)||!a.hero&&a.deputies.length))return;
        const ids=plan.flatMap(a=>[a.hero,...a.deputies].filter(Boolean));if(new Set(ids).size!==ids.length)return;
        const score=aiOfficerScore(s,c,plan,objective);if(score>nextScore+1e-8){next=plan;nextScore=score;}
      };
      for(const h of officers){
        const lead=best.findIndex(a=>a.hero===h.id),deputy=best.findIndex(a=>a.deputies.includes(h.id));
        if(lead<0){
          if(deputy>=0){const p=copy(best);p[deputy].deputies=p[deputy].deputies.filter(id=>id!==h.id);consider(p);}
          for(let i=0;i<best.length;i++){
            const p=copy(best);if(deputy>=0)p[deputy].deputies=p[deputy].deputies.filter(id=>id!==h.id);
            const old=p[i].hero;p[i].hero=h.id;consider(p);
            if(deputy>=0&&old){const swapped=copy(p);swapped[deputy].deputies.push(old);consider(swapped);}
            if(best[i].hero&&deputy!==i){const q=copy(best);if(deputy>=0)q[deputy].deputies=q[deputy].deputies.filter(id=>id!==h.id);q[i].deputies.push(h.id);consider(q);}
          }
        }else for(let i=lead+1;i<best.length;i++){const p=copy(best);[p[lead].hero,p[i].hero]=[p[i].hero,p[lead].hero];consider(p);}
      }
      if(next===best)break;best=next;bestScore=nextScore;
    }
    return best.map(a=>a.deputies.length?a:{hero:a.hero,troops:a.troops});
  }
  function aiExpeditionPlan(s,c,available=Infinity,objective=null){
    const budget=Math.floor(Math.min(c.troops*.7,c.grain/CONFIG.grainPerSoldier,Math.floor((factionMoney(s,c.owner)+1e-9)/marchMoneyRate(s,c.owner)),available));
    if(budget<30)return [];
    const governor=aiFactions(s).includes(c.owner)?aiGovernor(s,c):null;
    const officers=localHeroes(s,c).filter(h=>aiCanLeadSortie(h,governor)).filter(h=>troopLimit(s,h.id)>=30).sort((a,b)=>heroEffectiveStats(b).command-heroEffectiveStats(a).command||heroEffectiveStats(b).might-heroEffectiveStats(a).might||heroEffectiveStats(b).intelligence-heroEffectiveStats(a).intelligence||a.id.localeCompare(b.id));
    // Against a hostile city, city-attack skills re-rank leaders so the
    // specialist takes the largest squad; routine defense keeps the plain sort.
    const siegeDetails=aiSiegeDetails(s,c,objective);
    if(siegeDetails){
      const rank=new Map(officers.map(h=>[h.id,aiSquadPower(s,c,{hero:h.id,troops:0},siegeDetails,objective)]));
      officers.sort((a,b)=>rank.get(b.id)-rank.get(a.id)||heroEffectiveStats(b).command-heroEffectiveStats(a).command||heroEffectiveStats(b).might-heroEffectiveStats(a).might||heroEffectiveStats(b).intelligence-heroEffectiveStats(a).intelligence||a.id.localeCompare(b.id));
    }
    const slots=[];let capacity=0;
    // Prefer led squads; keep troops beyond available commanders in reserve.
    const slotLimit=officers.length||Math.floor(budget/30);
    while(capacity<budget&&slots.length<Math.floor(budget/30)&&slots.length<slotLimit){
      const hero=officers[slots.length]?.id??null,limit=troopLimit(s,hero);
      slots.push({hero,limit});capacity+=limit;
    }
    const plan=[];let remaining=Math.min(budget,capacity);
    for(let i=0;i<slots.length;i++){
      const {hero,limit}=slots[i],count=slots.length-i;
      const laterCapacity=slots.slice(i+1).reduce((total,x)=>total+x.limit,0);
      let troops=Math.ceil(remaining/count);
      troops=Math.min(limit,remaining-30*(count-1),Math.max(troops,remaining-laterCapacity));
      if(troops<30)break;
      plan.push({hero,troops});remaining-=troops;
    }
    return optimizeAiOfficers(s,c,plan,objective);
  }
  // Units are read for their combat role, not by name, so any future special
  // corps slots into the same tendency model.
  function aiArmTendency(type){
    const e=type.effects??{};
    return {offense:(e.charge??0)+(e.speed??0)+Math.max(0,e.attack??0)*.6,defense:Math.max(0,-(e.taken??0))+(e.blockChance??0)+(e.missChance??0),penalty:(e.attack??0)<0||(e.taken??0)>0};
  }
  // Composition follows the court and the order instead of splitting every
  // detachment evenly. Expansion-minded rulers lean on cavalry and their own
  // special corps, defensive postures lean on shields, and a corps with a native
  // penalty (yellowFollowers before reforms) is fielded in smaller numbers.
  // Shares are deterministic so planning never consumes combat randomness.
  function aiAttachment(s,c,troops,intent='attack'){
    if(!aiFactions(s).includes(c.owner)||troops<150)return null;
    const funds=factionMoney(s,c.owner),reserve=400;
    if(funds<=reserve+troops||specialistPairs.some(([k])=>(c[k]??0)>0))return null;
    const profile=s.factionTechnologyProfiles?.[c.owner];
    const special=profile?UNITS.persisted.find(t=>t.runtimeReady&&t.profile===profile&&hasFactionTechnology(s,c.owner,t.requires))??null:null;
    const person=factionPersonality(s,c.owner),expansion=((person?.expansion??50)-50)/100,welfare=((person?.welfare??50)-50)/100,risk=((person?.risk??50)-50)/100;
    const defending=intent==='defense',role=special?aiArmTendency(special):null,cap=.64;
    let specialShare=0;
    if(special){
      const tendency=defending?.18+welfare*.14+(role.defense??0)*.05:.24+expansion*.16+risk*.06+(role.offense??0)*.05;
      specialShare=Math.max(.1,Math.min(.4,tendency*(role.penalty?.6:1)));
    }
    const generic=Math.min(defending?.34:.28,cap-specialShare);
    const raw=defending?{cavalry:.2-welfare*.2,archers:.3,shields:.5+welfare*.3}:{cavalry:.38+expansion*.2+risk*.08,archers:.38,shields:.24-expansion*.2};
    const scale=Object.values(raw).reduce((n,v)=>n+Math.max(0,v),0)||1;
    const ratio=Math.min(1,(troops+1e-7)/Math.max(1,c.troops));
    // Try the special corps first; if its training bill does not fit, fall back
    // to the same tendency mix with those slots returned to ordinary arms.
    const plans=special?[{special,share:specialShare,generic},{special:null,share:0,generic:Math.min(cap-.02,generic+specialShare)}]:[{special:null,share:0,generic}];
    for(const plan of plans){
      const attachment=Object.fromEntries(modernKinds.map(k=>[k,0]));let total=0;
      for(const kind of ['cavalry','archers','shields']){const n=Math.floor(troops*plan.generic*Math.max(0,raw[kind])/scale+1e-9);attachment[kind]=n;total+=n;}
      if(plan.special){const n=Math.floor(troops*plan.share+1e-9);attachment[plan.special.id]=n;total+=n;}
      if(total>Math.floor(troops*cap))continue;
      if(previewExpedition(s,c.id,ratio,null,attachment).ok)return attachment;
    }
    return null;
  }
  // Only troops that can actually arrive in time count as defensive cover.
  // Arrival times are reused across every defense plan of the same AI pass.
  function aiArrivalTime(s,a,destination){
    const key=aiArrivalMemo&&a?.id?a.id+'|'+destination:null;
    if(key!==null){const hit=aiArrivalMemo.get(key);if(hit!==undefined)return hit;}
    let result;
    if(a.troops<=0||a.camped||a.fieldTarget||armyGathering(a)||(armyDestination(a)!==destination&&!(a.to===destination&&city(s,a.to).owner!==a.owner)))result=Infinity;
    else{
      const remaining=Math.max(0,1-a.progress)*armyTravelTime(s,a);
      if(a.to===destination)result=remaining;
      else{const route=armyRoute(s,a.to,destination,a.owner,a);result=route?remaining+armyRouteTime(s,a,route):Infinity;}
    }
    if(key!==null)aiArrivalMemo.set(key,result);
    return result;
  }
  function aiDecisionContext(){return {defended:false,defense:new Map(),routes:new Map(),factors:new Map(),stations:{contexts:new Map(),profiles:new Map()}};}
  function clearAiDecisionContext(context){if(context){context.defense.clear();context.routes.clear();context.factors.clear();context.stations.contexts.clear();context.stations.profiles.clear();}}
  function aiDecisionRoute(s,from,to,owner,context){
    if(!context)return friendlyRoute(s,from,to,owner);
    const key=[owner,from,to].join(':');
    if(!context.routes.has(key))context.routes.set(key,friendlyRoute(s,from,to,owner));
    return context.routes.get(key);
  }
  function aiDefensePlan(s,owner,objective=null,context=null){
    const key=owner+':'+(objective??'');
    if(context?.defense.has(key))return context.defense.get(key);
    const stationCache=context?.stations??{contexts:new Map(),profiles:new Map()};
    // Faction money and march cost are per-owner facts; the city-pair scan would
    // otherwise rescan every faction's holdings for each target.
    const factionMoneyCache=new Map(),marchRateCache=new Map();
    const moneyOf=owner=>{let v=factionMoneyCache.get(owner);if(v===undefined){v=factionMoney(s,owner);factionMoneyCache.set(owner,v);}return v;};
    const rateOf=owner=>{let v=marchRateCache.get(owner);if(v===undefined){v=marchMoneyRate(s,owner);marchRateCache.set(owner,v);}return v;};
    // Target-faction checks are city-independent; run them once instead of per source city.
    const targets=s.cities.filter(t=>!allied(s,owner,t.owner)&&canDispatchTo(s,t.owner,owner));
    const plan=s.cities.filter(c=>c.owner===owner).map(c=>{
      const approaching=s.armies.map(a=>({a,arrival:unitHostile(s,c,a)?aiArrivalTime(s,a,c.id):Infinity})).filter(x=>x.arrival<=60);
      const attack=approaching.reduce((n,x)=>n+x.a.troops,0),deadline=approaching.length?Math.min(...approaching.map(x=>x.arrival)):60;
      const potential=targets.filter(t=>t.id!==objective&&linked(c.id,t.id,s)).map(t=>Math.min(t.troops*.7,t.grain/CONFIG.grainPerSoldier,moneyOf(t.owner)/rateOf(t.owner))).sort((a,b)=>b-a);
      const pressure=(potential[0]||0)*.35+potential.slice(1).reduce((n,v)=>n+v*.15,0);
      // Stationed city skills raise the garrison's effective protection, so fewer troops must stay home.
      const stationDefense=attack>0?stationDefenseValue(s,c,stationCache):0;
      const protection=(1+Math.min(.4,cityDefense(c,s)))*moraleMultiplier(c.morale)*(1+Math.min(.3,stationDefense*.01));
      const staticReserve=Math.ceil(Math.max(pressure>=30?200:0,pressure/Math.max(.5,protection)));
      const reserve=Math.max(staticReserve,Math.ceil((pressure+attack*1.1)/Math.max(.5,protection)));
      const incoming=s.armies.filter(a=>a.owner===owner&&!a.operation&&aiArrivalTime(s,a,c.id)<=deadline).reduce((n,a)=>n+a.troops,0);
      const cover=Math.min(cityCapacity(c),c.troops+incoming),need=Math.max(0,reserve-cover);
      return {c,reserve,staticReserve,incoming,need,attack,deadline,critical:need>Math.max(100,reserve*.2)};
    });
    if(context)context.defense.set(key,plan);
    return plan;
  }
  function aiSafePlan(s,c,objective=null,context=null){
    const defense=aiDefensePlan(s,c.owner,objective,context).find(d=>d.c===c);
    // Incoming reinforcements never authorize emptying the source before they arrive.
    const grainBudget=objective===null?Infinity:Math.max(0,(c.grain-factionPolicy(s,c.owner).grainReserve)/CONFIG.grainPerSoldier);
    return aiExpeditionPlan(s,c,Math.min(grainBudget,Math.max(0,c.troops-defense.reserve)),objective);
  }
  function aiHostileBorders(s,c){return s.cities.filter(t=>linked(c.id,t.id,s)&&!allied(s,c.owner,t.owner)&&canDispatchTo(s,c.owner,t.owner));}
  // A multi-front city may fund a remote rally only while its garrison matches the adjacent hostile total.
  function aiCanSupplyOffense(s,c,rally){const borders=aiHostileBorders(s,c);return c===rally||borders.length<2||c.troops>=borders.reduce((n,t)=>n+t.troops,0);}
  // Convoy slots scale with the faction's holdings; a fixed three is far too few
  // once a faction owns most of the map.
  function aiSupplyTransportLimit(s,owner){return Math.min(8,Math.max(3,Math.ceil(s.cities.filter(c=>c.owner===owner).length/3)));}
  function aiSupplyTransport(s,owner){
    if(s.scenario!=='world'||s.ended)return false;
    const holdings=s.cities.filter(c=>c.owner===owner),active=(s.supplyTransports||[]).filter(t=>t.owner===owner);
    if(holdings.length<2||active.length>=aiSupplyTransportLimit(s,owner))return false;
    const policy=factionPolicy(s,owner),defense=aiDefensePlan(s,owner),incoming=id=>active.filter(t=>t.destination===id).reduce((sum,t)=>({grain:sum.grain+t.grain,money:sum.money+t.money}),{grain:0,money:0});
    // Cities never eat grain passively; the old 1600 front line only fired after a
    // sortie had already emptied the vault. Front cities now stock two sorties and
    // 60% of their money vault so convoys arrive before the shortage.
    const states=holdings.map(c=>{const d=defense.find(x=>x.c===c),front=aiHostileBorders(s,c).length>0||d.attack>0||d.need>0,loads=incoming(c.id),grainCap=cityGrainCapacity(c,s),moneyCap=cityMoneyCapacity(c,s),grainGoal=Math.min(grainCap,front?Math.max(2400,Math.min(c.troops,800)*CONFIG.grainPerSoldier+2400):Math.max(800,Math.min(c.troops,800)*CONFIG.grainPerSoldier+policy.grainReserve)),moneyGoal=moneyCap*(front?.6:.45);return {c,d,front,grainCap,moneyCap,grainNeed:Math.max(0,grainGoal-c.grain-loads.grain),moneyNeed:Math.max(0,moneyGoal-c.money-loads.money)};});
    const targets=states.filter(x=>x.grainNeed>=400||x.moneyNeed>=200).sort((a,b)=>Number(b.front)-Number(a.front)||b.d.attack-a.d.attack||b.grainNeed-a.grainNeed||b.moneyNeed-a.moneyNeed||a.c.id.localeCompare(b.c.id));
    let best=null;
    for(const target of targets)for(const source of states){if(source===target||source.d.attack>0)continue;const route=friendlyRoute(s,source.c.id,target.c.id,owner,false);if(!route)continue;
      const keepGrain=Math.min(source.grainCap,Math.max(policy.grainReserve+800,source.c.troops*CONFIG.grainPerSoldier+(source.front?800:400))),grainSurplus=Math.max(0,source.c.grain-keepGrain),moneySurplus=Math.max(0,source.c.money-source.moneyCap*.65);
      let grain=Math.floor(Math.min(1600,target.grainNeed,grainSurplus,target.grainCap-target.c.grain-incoming(target.c.id).grain)),money=Math.floor(Math.min(1000,target.moneyNeed,moneySurplus,target.moneyCap-target.c.money-incoming(target.c.id).money));
      if(grain<400)grain=0;if(money<200)money=0;if(grain+money<=0)continue;
      const score=(target.front?10000:0)+target.d.attack*10+grain+money*.5-routeDistance(s,route)*.01;
      if(!best||score>best.score||score===best.score&&[source.c.id,target.c.id].join(':')<[best.source.id,best.target.id].join(':'))best={source:source.c,target:target.c,grain,money,score};
    }
    if(!best)return false;
    return dispatchSupplyTransport(s,owner,best.source.id,best.target.id,best.grain,best.money).ok;
  }
  function aiDefendFronts(s,owner,context=null){
    const needs=aiDefensePlan(s,owner,null,context).filter(d=>d.need>=150).sort((a,b)=>Number(b.attack>0)-Number(a.attack>0)||b.need-a.need||a.c.id.localeCompare(b.c.id));
    for(const d of needs){
      // Capacity must absorb every column already bound for the city, including
      // reinforcements that cannot arrive before the current attack deadline.
      const assigned=s.armies.filter(a=>a.owner===owner&&a.troops>0&&!a.camped&&!a.fieldTarget&&armyDestination(a)===d.c.id).reduce((n,a)=>n+a.troops,0);
      let room=Math.min(d.need,cityCapacity(d.c)-d.c.troops-assigned);
      const donors=s.cities.filter(c=>c.owner===owner&&c.id!==d.c.id).map(c=>({c,route:aiDecisionRoute(s,c.id,d.c.id,owner,context)})).filter(x=>x.route).sort((a,b)=>routeDistance(s,a.route)-routeDistance(s,b.route));
      for(const {c} of donors){if(room<150)break;for(const order of aiSafePlan(s,c,null,context)){
        const n=Math.min(order.troops,Math.floor(room));if(n<150)continue;
        if(send(s,c.id,d.c.id,(n+1e-7)/c.troops,order.hero,order.deputies||[],aiAttachment(s,c,n,'defense'),false,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[]))){room-=n;clearAiDecisionContext(context);log(s,`${factionsFor(s)[owner].name}军优先增援承压据点${d.c.name}。`);}
      }}
    }
  }
  // A threatened garrison with a real surplus may step outside the walls and
  // meet the approaching column on its own road. Only a column the sortie can
  // actually beat is worth the risk; the sally then returns to its walls.
  function aiInterceptColumns(s,owner,context=null){
    let best=null;
    const defense=new Map(aiDefensePlan(s,owner,null,context).map(d=>[d.c,d]));
    // One pass over the armies builds everything the per-city checks need.
    const sallied=new Set(),outgoing=new Set(),inbound=new Map();
    for(const a of s.armies){
      if(a.troops<=0)continue;
      if(a.owner===owner){if(a.sallyHome)sallied.add(a.sallyHome);outgoing.add(a.from+'>'+a.to);continue;}
      const list=inbound.get(a.to);
      if(list)list.push(a);else inbound.set(a.to,[a]);
    }
    for(const c of s.cities){
      if(c.owner!==owner||isPass(c)||c.troops<=0||!rulerAllowsOffense(s,c))continue;
      const d=defense.get(c),coming=inbound.get(c.id);
      if(!d||!coming||sallied.has(c.id))continue;
      if(coming.some(a=>a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c)))continue;
      for(const enemy of coming){
        if(enemy.progress>=1||enemy.fighting||enemy.camped||enemy.withdrawal||enemy.overflowReturn||!unitHostile(s,enemy,c))continue;
        const origin=enemy.from;
        if(origin===c.id||outgoing.has(c.id+'>'+origin))continue;
        const threat=aiRoadInterception(s,owner,c.id,origin,c);
        if(threat<100)continue;
        const need=Math.max(150,Math.ceil(threat*1.25));
        // The reserve normally absorbs this very column behind the walls. A sally
        // that beats it in the field only has to leave the other-front reserve and
        // a small home guard, so size the sortie from that room instead.
        const room=Math.max(0,c.troops-d.staticReserve-150);
        if(room<need)continue;
        const plan=aiExpeditionPlan(s,c,room,null).filter(order=>order.hero&&order.troops>=150);
        if(plan.reduce((n,order)=>n+order.troops,0)+1e-9<need)continue;
        // Prefer the column that threatens the most troops, then the nearest one.
        const eta=(1-enemy.progress)*armyTravelTime(s,enemy),score=threat*1000-Math.min(999,eta);
        if(!best||score>best.score||score===best.score&&(enemy.id<best.enemy.id||enemy.id===best.enemy.id&&c.id<best.city.id))best={city:c,origin,plan,need,enemy,score};
      }
    }
    if(!best)return false;
    const {city:c,origin,plan,need}=best;
    let sent=0;
    for(const order of plan){
      if(sent>=need)break;
      const n=Math.min(order.troops,Math.max(150,need-sent));
      if(n<150)break;
      if(!send(s,c.id,origin,Math.min(.9,(n+1e-7)/c.troops),order.hero,order.deputies||[],aiAttachment(s,c,n,'defense'),true,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[])))break;
      const sortie=s.armies[s.armies.length-1];sortie.sallyHome=c.id;sent+=sortie.troops;
      clearAiDecisionContext(context);
    }
    if(!sent)return false;
    log(s,`${factionsFor(s)[owner].name}军从${c.name}出兵${Math.floor(sent)}拦截逼近的${factionsFor(s)[best.enemy.owner].name}军。`);
    return true;
  }
  function armyGathering(a){return a.operation?.phase==='gather'&&a.from===a.operation.rally&&a.to===a.operation.target&&a.progress===0;}
  // Read-only road geometry for field-cast timing and sally screening.
  function aiArmyRoadState(s,a){
    const ends=[a.from,a.to].sort(),forward=a.from===ends[0],travel=armyTravelTime(s,a);
    const moving=!a.camped&&!armyGathering(a)&&!a.fighting&&Number.isFinite(travel)&&travel>0;
    return {key:ends.join('|'),x:forward?a.progress:1-a.progress,v:moving?(forward?1:-1)/travel:0};
  }
  function aiArmyContactTime(s,a,b){
    if(!a||!b||a.troops<=0||b.troops<=0||!unitHostile(s,a,b))return Infinity;
    if(sameBattle(s,a,b))return 0;
    const p=aiArmyRoadState(s,a),q=aiArmyRoadState(s,b);
    if(p.key!==q.key)return Infinity;
    const speed=p.v-q.v;
    if(Math.abs(speed)<1e-9)return Math.abs(p.x-q.x)<1e-9?0:Infinity;
    const time=(q.x-p.x)/speed;
    return time>=-1e-9?Math.max(0,time):Infinity;
  }
  function aiContactLead(s,a){
    let best=Infinity;
    for(const b of s.armies){if(b===a||b.troops<=0)continue;const time=aiArmyContactTime(s,a,b);if(time<best)best=time;}
    return best;
  }
  function operationGroups(s,owner){const groups=new Map();for(const a of s.armies){if(a.troops<=0||!a.operation||(owner&&a.owner!==owner))continue;const o=a.operation,key=[a.owner,o.rally,o.target].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a);}return [...groups.values()];}
  function aiOperationState(s,group,context=null){
    const target=city(s,group[0].operation.target),rally=city(s,group[0].operation.rally),owner=group[0].owner;
    const committed=group.reduce((n,a)=>n+a.troops,0),requirement=aiProjectedAttackRequirement(s,owner,target,context),goal=Math.max(400,Math.ceil(requirement*1.15));
    const attacking=group.some(a=>a.operation.phase==='attack'),effective=group.reduce((n,a)=>n+a.troops*moraleMultiplier(a.morale),0),effectiveRequirement=requirement*moraleMultiplier(target.morale);
    return {group,target,rally,committed,requirement,goal,attacking,hopeless:attacking&&effective+1e-9<effectiveRequirement*CONFIG.aiHopelessOperationRatio};
  }
  // Large factions may press several fronts at once; slots grow every eight owned sites.
  function aiOperationLimit(s,owner){const sites=s.cities.filter(c=>c.owner===owner).length;return sites<CONFIG.aiParallelOperationCities?1:Math.min(CONFIG.aiMaximumOperations,1+Math.floor(sites/CONFIG.aiParallelOperationCities));}
  function aiIndependentOperation(states,target,rally){return states.every(state=>state.target.id!==target.id&&state.rally.id!==rally.id&&state.target.id!==rally.id&&state.rally.id!==target.id);}
  function cancelOperation(s,a){
    const o=a.operation;delete a.operation;
    if(a.from===o.rally&&a.to===o.target){const origin=a.march?.origin??o.rally;[a.from,a.to]=[a.to,a.from];a.progress=1-a.progress;delete a.transitTrail;a.march={origin,destination:a.to,via:null,returning:true};}
    else if(a.march){a.march.destination=o.rally;a.march.via=null;a.march.returning=true;}
  }
  function updateOperations(s){
    for(const group of operationGroups(s)){
      const o=group[0].operation,target=city(s,o.target),home=city(s,o.rally),owner=group[0].owner;
      if(target.owner===owner){for(const a of group){delete a.operation;a.march.via=null;}continue;}
      if(home.owner!==owner||allied(s,owner,target.owner)){
        for(const a of group)cancelOperation(s,a);log(s,`${factionsFor(s)[owner].name}军集结目标或路线改变，取消联合进攻。`);continue;
      }
      const ready=group.filter(a=>armyGathering(a)&&!a.fighting&&!a.camped),total=ready.reduce((n,a)=>n+a.troops,0);
      const attacking=group.some(a=>a.operation.phase==='attack');
      const danger=aiDefensePlan(s,owner,target.id).filter(d=>d.critical&&friendlyRoute(s,home.id,d.c.id,owner));
      if(!attacking&&danger.length){
        const emergency=danger.filter(d=>d.attack>0).sort((a,b)=>b.need-a.need)[0];
        if(emergency){let missing=emergency.need;for(const a of ready){if(missing<=0)break;
          if(home.id===emergency.c.id)cancelOperation(s,a);
          else{const route=friendlyRoute(s,home.id,emergency.c.id,owner);delete a.operation;a.march.destination=emergency.c.id;a.march.via=null;a.from=route[0];a.to=route[1];a.progress=0;}
          missing-=a.troops;log(s,`${factionsFor(s)[owner].name}军从集结队伍抽兵，回援${emergency.c.name}。`);
        }}
        if(s.time-o.startedAt>=300){for(const a of group)if(a.operation)cancelOperation(s,a);log(s,`${factionsFor(s)[owner].name}军因守城压力取消集结。`);}
        continue;
      }
      if(attacking||total+1e-9>=aiProjectedAttackRequirement(s,owner,target)){for(const a of group)a.operation.phase='attack';if(!attacking)log(s,`${factionsFor(s)[owner].name}军在${home.name}城外集结${Math.floor(total)}人，联合进攻${target.name}。`);}
      else if(s.time-Math.min(...group.map(a=>a.operation.startedAt))>=300){for(const a of group)cancelOperation(s,a);log(s,`${factionsFor(s)[owner].name}军集结超时，返回友城休整。`);}
    }
  }
  function aiHarassment(s,owner,source,target,context=null){
    if(!source||!target||source.owner!==owner||allied(s,owner,target.owner)||!linked(source.id,target.id,s)||!rulerAllowsOffense(s,source,factionDominant(s,owner,target.owner)))return false;
    if(s.armies.some(a=>a.owner===owner&&a.troops>0&&armyDestination(a)===target.id))return false;
    const defense=aiDefensePlan(s,owner,target.id,context).find(d=>d.c===source);
    if(!defense||defense.attack>0||defense.critical||source.troops-defense.reserve<420)return false;
    const order=aiSafePlan(s,source,target.id,context).find(order=>order.hero&&order.troops>=120);
    if(!order)return false;
    const troops=120;
    if(!send(s,source.id,target.id,(troops+1e-7)/source.troops,order.hero,order.deputies||[],null,false,aiDepartureCouncils(s,source.id,order.hero,order.deputies||[])))return false;
    recordFactionAttack(s,owner,target.owner);
    log(s,`${factionsFor(s)[owner].name}军派出${troops}人试探进攻${target.name}，牵制守军并扰乱城中生产。`);
    return true;
  }
  // Hostile columns already on the direct road will meet a sally before it
  // reaches the city; do not send it unless it can handle that meeting.
  function aiRoadInterception(s,owner,from,to,against=null){
    const probe={id:'ai-probe',owner,from,to,progress:0,troops:1,camped:false,statuses:[]};
    const arrival=armyTravelTime(s,probe);
    if(!Number.isFinite(arrival))return 0;
    let troops=0;
    for(const a of s.armies)if(a.troops>0&&(!against||unitHostile(s,a,against))&&aiArmyContactTime(s,probe,a)<=arrival+1e-9)troops+=a.troops;
    return troops;
  }
  // A running operation occupies the faction's attack slot, but a bordering
  // city within one squad of projected defenders is cheap enough for the local
  // garrison to take directly; it never becomes a gathering operation.
  function aiOpportunityStrike(s,owner,context=null,excludeTarget=null){
    let best=null;
    for(const t of s.cities){
      if(t.id===excludeTarget||t.owner===owner||allied(s,owner,t.owner)||!canDispatchTo(s,owner,t.owner))continue;
      if(s.armies.some(a=>a.owner===owner&&a.troops>0&&armyDestination(a)===t.id))continue;
      const defenders=t.troops+aiTargetReinforcements(s,t),factor=aiTargetDefenseFactor(s,t,context),goal=Math.max(150,Math.ceil(aiTroopRequirement(s,owner,defenders*factor)*1.15));
      if(goal>400)continue;
      const dominant=factionDominant(s,owner,t.owner);
      for(const c of s.cities){
        if(c.owner!==owner||!linked(c.id,t.id,s)||!rulerAllowsOffense(s,c,dominant))continue;
        const defense=aiDefensePlan(s,owner,t.id,context).find(d=>d.c===c);
        if(!defense||defense.attack>0||defense.critical||c.troops-defense.reserve<goal)continue;
        const plan=aiExpeditionPlan(s,c,goal,t.id).filter(order=>order.hero),troops=plan.reduce((n,a)=>n+a.troops,0);
        if(troops<goal)continue;
        const intercepted=aiRoadInterception(s,owner,c.id,t.id);
        if(intercepted>0&&troops+1e-9<aiTroopRequirement(s,owner,intercepted))continue;
        const score=aiTargetValue(s,owner,t)+(defenders<=0?.05:0)-defenders*factor*.0005-travelTime(c.id,t.id)*.001;
        if(!best||score>best.score||score===best.score&&(t.id<best.target.id||t.id===best.target.id&&c.id<best.source.id))best={target:t,source:c,plan,score};
      }
    }
    if(!best)return false;
    const chance=aiOffenseChance(s,owner,best.target);
    if(chance<1&&combatRandom(s)>=chance)return false;
    let sent=false;
    for(const order of best.plan){
      if(!send(s,best.source.id,best.target.id,Math.min(.9,(order.troops+1e-7)/best.source.troops),order.hero,order.deputies||[],null,false,aiDepartureCouncils(s,best.source.id,order.hero,order.deputies||[]),best.target.id))break;
      clearAiDecisionContext(context);sent=true;
    }
    if(sent)log(s,`${factionsFor(s)[owner].name}军趁${best.target.name}空虚，从${best.source.name}直接出击。`);
    return sent;
  }
  function aiExpedition(s,owner,context=null){
    context=context??aiDecisionContext();
    // A shared context may already have spent the emergency reinforcement pass
    // before research, so offense must not repeat it.
    if(!context.defended){aiDefendFronts(s,owner,context);context.defended=true;}
    const activeStates=operationGroups(s,owner).map(group=>aiOperationState(s,group,context));
    let state=activeStates.filter(state=>!state.hopeless&&state.committed+1e-9<state.goal).sort((a,b)=>a.committed/a.goal-b.committed/b.goal||a.target.id.localeCompare(b.target.id))[0];
    // A stop-loss operation keeps its own armies but no longer holds an attack slot.
    const liveStates=activeStates.filter(state=>!state.hopeless);
    const mayOpenOperation=liveStates.length<aiOperationLimit(s,owner)&&liveStates.every(state=>state.committed+1e-9>=state.requirement);
    if(!state&&!mayOpenOperation)state=activeStates[0];
    const openingOperation=!state;
    let group=state?.group,target=state?.target,rally=state?.rally;
    const ownedSources=s.cities.filter(c=>c.owner===owner&&c.troops>380),sourcesFor=dominant=>ownedSources.filter(c=>rulerAllowsOffense(s,c,dominant)).map(c=>({c}));
    if(!target){
      const choices=[];
      for(const t of s.cities){if(allied(s,owner,t.owner)||!canDispatchTo(s,owner,t.owner))continue;
        const dominant=factionDominant(s,owner,t.owner);
        for(const b of s.cities.filter(c=>c.owner===owner&&linked(c.id,t.id,s))){
          if(!aiIndependentOperation(activeStates,t,b))continue;
          if(aiDefensePlan(s,owner,t.id,context).some(d=>d.critical&&aiDecisionRoute(s,b.id,d.c.id,owner,context)))continue;
          const donors=sourcesFor(dominant).filter(({c})=>aiCanSupplyOffense(s,c,b)&&aiDecisionRoute(s,c.id,b.id,owner,context)).map(({c})=>({c,route:aiDecisionRoute(s,c.id,b.id,owner,context),plan:aiSafePlan(s,c,t.id,context)}));
          const total=donors.reduce((n,{plan})=>n+plan.reduce((v,a)=>v+a.troops,0),0);
          const defenders=t.troops+aiTargetReinforcements(s,t),factor=aiTargetDefenseFactor(s,t,context),requirement=aiTroopRequirement(s,owner,defenders*factor);
          const marchTime=donors.reduce((n,{route})=>n+routeDistance(s,route),0)/CONFIG.travelSpeed+travelTime(b.id,t.id);
          if(total>=30)choices.push({t,b,total,requirement,feasible:total+1e-9>=requirement,score:total/Math.max(100,defenders*factor)*aiTargetValue(s,owner,t)-marchTime*.001});
        }
      }
      choices.sort((a,b)=>b.score-a.score||a.t.id.localeCompare(b.t.id)||a.b.id.localeCompare(b.b.id));
      if(!choices.length)return;
      const eligible=choices.some(choice=>choice.feasible)?choices.filter(choice=>choice.feasible):choices;
      // One best rally per target: extra bordering cities must not buy extra lottery tickets.
      const margin=Math.max(.3,Math.abs(eligible[0].score)*.3),seen=new Set();
      const candidates=eligible.filter(choice=>{
        if(seen.has(choice.t.id)||choice.score<eligible[0].score-margin)return false;
        seen.add(choice.t.id);return true;
      });
      const weights=candidates.map(choice=>(1+(choice.score-eligible[0].score+margin)/margin)*factionAttackWeight(s,owner,choice.t.owner));
      let pick=candidates[0];
      if(candidates.length>1){
        let roll=combatRandom(s)*weights.reduce((n,w)=>n+w,0);
        for(let i=0;i<candidates.length;i++){roll-=weights[i];if(roll<0){pick=candidates[i];break;}}
      }
      const chance=aiOffenseChance(s,owner,pick.t);
      if(chance<1&&combatRandom(s)>=chance)return;
      if(!pick.feasible){aiHarassment(s,owner,pick.b,pick.t,context);return;}
      target=pick.t;rally=pick.b;
    }
    if(rally.owner!==owner||allied(s,owner,target.owner)||!canDispatchTo(s,owner,target.owner))return;
    if(aiDefensePlan(s,owner,target.id,context).some(d=>d.critical&&aiDecisionRoute(s,rally.id,d.c.id,owner,context)))return;
    const existing=(group||[]).reduce((n,a)=>n+a.troops,0),goal=Math.max(400,Math.ceil(aiProjectedAttackRequirement(s,owner,target,context)*1.15)),suppressReinforcements=state?.hopeless===true;
    let committed=existing;
    // Only a faction with a clear upper hand ignores the support floor and commits full columns.
    const overwhelming=factionDominant(s,owner,target.owner),sources=sourcesFor(overwhelming);
    // Nearby donors reach the rally first, shortening the gathering window.
    const donorRoutes=new Map(sources.map(({c})=>[c.id,aiDecisionRoute(s,c.id,rally.id,owner,context)])),donorDistance=id=>donorRoutes.get(id)?routeDistance(s,donorRoutes.get(id)):Infinity;
    for(const {c} of sources.sort((a,b)=>a.c.id===rally.id?-1:b.c.id===rally.id?1:donorDistance(a.c.id)-donorDistance(b.c.id)||a.c.id.localeCompare(b.c.id))){
      if(suppressReinforcements||committed>=goal||!aiCanSupplyOffense(s,c,rally)||!aiDecisionRoute(s,c.id,rally.id,owner,context))continue;
      const requirement=aiProjectedAttackRequirement(s,owner,target,context),plan=aiSafePlan(s,c,target.id,context).filter(order=>order.troops>=150||order.troops>requirement);
      if(!plan.length)continue;
      const commitment=.85+combatRandom(s)*.15;
      for(const planned of plan){
        const minimum=planned.troops>=150?150:Math.max(30,Math.ceil(requirement-1e-9));
        const thresholdShare=Math.max(0,Math.ceil(requirement-committed-1e-9))/planned.troops;
        const troops=overwhelming?planned.troops:Math.min(planned.troops,Math.max(minimum,Math.floor(planned.troops*Math.min(1,Math.max(commitment,thresholdShare)))));
        const destination=c.id===rally.id?target.id:rally.id;
        if(!send(s,c.id,destination,Math.min(.9,(troops+1e-7)/c.troops),planned.hero,planned.deputies||[],aiAttachment(s,c,troops,'attack'),false,aiDepartureCouncils(s,c.id,planned.hero,planned.deputies||[]),target.id))break;
        clearAiDecisionContext(context);
        const a=s.armies[s.armies.length-1];recordFactionAttack(s,owner,target.owner);a.march.destination=target.id;a.march.via=c.id===rally.id?null:rally.id;
        a.operation={target:target.id,rally:rally.id,phase:group?.some(a=>a.operation.phase==='attack')?'attack':'gather',startedAt:group?.[0].operation.startedAt??s.time};committed+=a.troops;
        if(committed>=goal)break;
      }
    }
    // Rear garrisons also fill depleted frontier cities, without filling an already full city.
    if(rally.troops<Math.min(cityRecruitLimit(rally)||CONFIG.passCapacity,400)){
      const incoming=s.armies.filter(a=>a.owner===owner&&!a.operation&&armyDestination(a)===rally.id).reduce((n,a)=>n+a.troops,0);
      let room=Math.min(cityCapacity(rally)-rally.troops,400-rally.troops)-incoming;
      for(const c of s.cities){if(room<150)break;if(c.owner!==owner||c.id===rally.id||!aiDecisionRoute(s,c.id,rally.id,owner,context)||s.cities.some(t=>linked(c.id,t.id,s)&&!allied(s,owner,t.owner)))continue;
        for(const order of aiSafePlan(s,c,target.id,context)){const troops=Math.min(order.troops,Math.floor(room));if(troops<150)continue;if(send(s,c.id,rally.id,(troops+1e-7)/c.troops,order.hero,order.deputies||[],aiAttachment(s,c,troops,'attack'),false,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[]))){room-=troops;clearAiDecisionContext(context);}}
      }
    }
    // Troops left after the operation's own needs may still take a soft neighbor.
    if(activeStates.length&&!openingOperation)aiOpportunityStrike(s,owner,context,target.id);
  }
  function aiCityCastHostile(s,owner,unit){return !!unit&&unit.owner!==owner&&!allied(s,owner,unit.owner);}
  function aiCityCastChoice(def,choiceId){
    for(const rule of def.rules)for(const effect of rule.effects)if(effect.handler==='castChoice'){
      const choice=effect.choices?.find(c=>c.id===choiceId);if(choice)return choice;
    }
    return null;
  }
  // Target value comes from the quoted packets, not from a hero name.
  // Shared cast scorer: city casts damp packet modifiers, field casts weigh them
  // at face value because a field buff is the whole point of the cast.
  function aiCastScore(s,h,def,quote,packetWeight=.2){
    let score=0;
    for(const plan of quote.plans??[]){
      if(plan.handler==='grantCityResources'){score+=Math.min(6,(plan.money??0)/400+(plan.grain??0)/400);continue;}
      if(plan.handler==='armyOrder'){const c=city(s,plan.targetId),p=c?stationPressure(s,c):null;score+=3+(p&&(p.besieged||p.attack)?5:0);continue;}
      if(plan.handler==='assignGovernance'){score+=4;continue;}
      if(plan.handler==='castChoice'){
        const choice=aiCityCastChoice(def,plan.choiceId),unit=[...s.cities,...s.armies].find(u=>u.id===plan.targetId);
        if(!choice)continue;
        const hostile=aiCityCastHostile(s,h.owner,unit),p=unit?.defense!==undefined?stationPressure(s,unit):null;
        for(const status of choice.statuses??[])score+=stationStatusPoints(status.type,hostile);
        if(choice.cityBranches)score+=4;
        if(choice.guard)score+=3+(p&&(p.besieged||p.attack)?4:0);
        if(choice.production)score+=hostile?3:-3;
        continue;
      }
      if(plan.handler==='castPacket'){
        for(const packet of plan.packets??[]){
          const unit=[...s.cities,...s.armies].find(u=>u.id===packet.targetId),hostile=aiCityCastHostile(s,h.owner,unit);
          for(const status of packet.statuses??[]){
            score+=stationStatusPoints(status.type,hostile);
            if(!hostile&&status.type==='healing'&&unit?.wounded>0)score+=Math.min(4,unit.wounded/250);
          }
          score+=(packet.morale??0)*(hostile?-1:1)*.3;
          for(const m of packet.modifiers??[]){const value=stationModifierScore(m.stat,m.operation,m.value);score+=(hostile?-1:1)*(value.defense+value.economy+value.support)*packetWeight;}
          if(packet.negative)score+=hostile?1:-1;
        }
        score-=(plan.cost??0)/400;
        continue;
      }
      if(plan.handler==='castOfficerStatus'){score+=5+(plan.duration??0)*.02;continue;}
      if(plan.handler==='castStrike'){score+=5+(plan.amount??0)/100;continue;}
      if(plan.handler==='forceReturn'){score+=6;continue;}
      if(plan.handler==='dismissOfficer'){score+=(plan.chance??0)*6;continue;}
    }
    return score;
  }
  function aiCastCitySkills(s){
    for(const h of s.heroes){
      if(!h.owner||h.owner===playerFaction(s)||!h.city||h.army||h.transfer||h.retreat)continue;
      const c=city(s,h.city);
      if(!c||c.owner!==h.owner)continue;
      let best=null;
      for(const def of heroSkills(h.id)){
        // Troop-committing orders and the dispatch ban keep their own planners.
        if(def.ai==='dispatchBan'||!SKILLS.hasHook(def,'cast')||def.id===h.skillGovernance?.skillId)continue;
        if(!skillAvailability(s,h.id,def.id).ok)continue;
        const effects=castEffects(s,h,def);
        if(!effects.length||effects.some(e=>e.kind==='modifier'||!AI_CITY_CAST_HANDLERS.has(e.handler)))continue;
        const action=skillActions[effects[0].handler];
        for(const target of action.targets(s,h,effects[0])){
          const quote=quoteSkill(s,h.id,def.id,target.id);
          if(!quote.ok)continue;
          const score=aiCastScore(s,h,def,quote);
          if(score<3)continue;
          if(!best||score>best.score||score===best.score&&(def.id<best.skillId||def.id===best.skillId&&target.id<best.targetId))best={skillId:def.id,targetId:target.id,score};
        }
      }
      if(best)castSkill(s,h.id,best.skillId,best.targetId);
    }
  }
  // A self buff may open shortly before contact so its duration covers the
  // meeting; otherwise it waits for the engagement and keeps the full window.
  function fieldCastLead(effects){
    let duration=Infinity;
    for(const e of effects)for(const packet of e.packets??[]){
      if(Number.isFinite(packet.duration))duration=Math.min(duration,packet.duration);
      for(const status of packet.statuses??[])if(Number.isFinite(status.duration))duration=Math.min(duration,status.duration);
    }
    return Number.isFinite(duration)?Math.min(CONFIG.aiInterval,duration/2):CONFIG.aiInterval;
  }
  // Army-scope casts mirror the city caster; self-only buffs wait for contact
  // so marching never burns a cooldown that a battle would need.
  function aiCastFieldSkills(s){
    for(const h of s.heroes){
      if(!h.owner||h.owner===playerFaction(s)||!h.army||h.transfer||h.retreat)continue;
      const host=casterUnit(s,h);
      if(!host||host.defense!==undefined||host.withdrawal)continue;
      const engaged=host.fighting||host.fieldTarget||host.progress>=1;
      let contact;
      let best=null;
      for(const def of heroSkills(h.id)){
        if(!SKILLS.hasHook(def,'cast')||!skillAvailability(s,h.id,def.id).ok)continue;
        const effects=castEffects(s,h,def);
        if(!effects.length||effects.some(e=>e.kind==='modifier'||!AI_FIELD_CAST_HANDLERS.has(e.handler)))continue;
        const selfOnly=effects.every(e=>e.selector==='self'&&(e.packets??[]).every(p=>p.target==='self'));
        if(!engaged&&selfOnly&&(contact??=aiContactLead(s,host))>fieldCastLead(effects))continue;
        const action=skillActions[effects[0].handler];
        for(const target of action.targets(s,h,effects[0])){
          const quote=quoteSkill(s,h.id,def.id,target.id);
          if(!quote.ok)continue;
          const score=aiCastScore(s,h,def,quote,1);
          if(score<3)continue;
          if(!best||score>best.score||score===best.score&&(def.id<best.skillId||def.id===best.skillId&&target.id<best.targetId))best={skillId:def.id,targetId:target.id,score};
        }
      }
      if(best)castSkill(s,h.id,best.skillId,best.targetId);
    }
  }
  function aiSkills(s){
    for(const h of s.heroes){if(!h.owner||h.owner===playerFaction(s))continue;
      for(const def of heroSkills(h.id)){if(def.ai!=='dispatchBan')continue;
        const threat=s.armies.find(a=>!allied(s,h.owner,a.owner)&&city(s,a.to).owner===h.owner);
        const target=threat&&s.cities.find(c=>c.owner===threat.owner);
        if(target&&quoteSkill(s,h.id,def.id,target.id).ok)castSkill(s,h.id,def.id,target.id);
      }
    }
    aiCastCitySkills(s);
    aiCastFieldSkills(s);
  }
  function validateCivil(s){
    const finite=n=>Number.isFinite(n)&&n>=0,handler=(id,name)=>SKILLS.registry.byId[id]?.rules.flatMap(r=>r.effects).find(e=>e.handler===name),bound=(hero,id)=>s.heroes.some(h=>h.id===hero)&&SKILLS.registry.bindings[hero]?.includes(id);
    for(const h of s.heroes)if(h.skillCareer!==undefined){if(!eventObject(h.skillCareer)||!Object.keys(h.skillCareer).length)throw Error('技能生涯无效');for(const [id,sites] of Object.entries(h.skillCareer)){const e=handler(id,'careerGrowth');if(!e||!bound(h.id,id)||!Array.isArray(sites)||!sites.length||sites.length>e.max||new Set(sites).size!==sites.length||sites.some(id=>!city(s,id)))throw Error('技能占领记录无效');}}
    for(const c of s.cities){const m=c.skillCivil;if(m!==undefined){if(!exactKeys(m,['version','owner','peace','recovery','retained'])||m.version!==1||m.owner!==c.owner||!Array.isArray(m.recovery)||new Set(m.recovery).size!==m.recovery.length||m.recovery.some(id=>!handler(id,'reduceRecovery'))||!Array.isArray(m.retained)||m.retained.length>s.heroes.length||new Set(m.retained.map(r=>r.heroId+':'+r.skillId)).size!==m.retained.length)throw Error('城市技能运行记录无效');
        const p=m.peace;if(p!==null){const e=handler(p?.skillId,'peaceWindow');if(!exactKeys(p,['heroId','skillId','since','besieged','until'])||!e||!bound(p.heroId,p.skillId)||!finite(p.since)||p.since>s.time||typeof p.besieged!=='boolean'||!finite(p.until)||p.until>s.time+e.grace||!p.besieged&&p.until!==0)throw Error('和平技能窗口无效');}
        for(const r of m.retained){const e=handler(r?.skillId,'departureBonus');if(!exactKeys(r,['heroId','skillId','until'])||!e||!bound(r.heroId,r.skillId)||!finite(r.until)||r.until>s.time+e.duration)throw Error('离任技能窗口无效');}
      }
      if(c.skillCaptureUntil!==undefined){if(!eventObject(c.skillCaptureUntil)||!Object.keys(c.skillCaptureUntil).length)throw Error('攻占波及冷却无效');for(const [id,until] of Object.entries(c.skillCaptureUntil)){const e=handler(id,'captureMorale');if(!e||!finite(until)||until>s.time+e.cooldown)throw Error('攻占波及冷却无效');}}
    }
  }
  function validateSkills(s){
    validateCivil(s);
    validateFactionSkillRecords(s);
    for(const h of s.heroes)if(h.skillGovernance!==undefined){const g=h.skillGovernance;if(!exactKeys(g,['skillId','ruleId','origin','target'])||!city(s,g.origin)||!city(s,g.target)||!governanceActive(s,h))throw Error('远程治理记录无效');}
    for(const u of [...s.cities,...s.armies])if(u.skillCastUses!==undefined){
      const m=u.skillCastUses;
      if(u.defense!==undefined||u.overflowReturn||!eventObject(m)||!Object.keys(m).length)throw Error('出征主动次数记录无效');
      for(const [key,uses] of Object.entries(m)){const [heroId,skillId,...extra]=key.split(':'),h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId];
        if(extra.length||!def?.sortieUses||!h||h.army!==u.id||h.owner!==u.owner||!SKILLS.registry.bindings[heroId]?.includes(skillId)||!Number.isSafeInteger(uses)||uses<0||uses>def.sortieUses||!castEffects(s,h,def,u).length)throw Error('出征主动次数引用无效');
      }
    }
    const initial=initialSkillRuntime(),object=v=>v&&typeof v==='object'&&!Array.isArray(v);
    if(s.version<9){if(s.skillRuntime===undefined)s.skillRuntime=initial;if(s.dispatchBans===undefined)s.dispatchBans=[];}
    const allowed=new Set(Object.entries(SKILLS.registry.bindings).flatMap(([hero,ids])=>ids.filter(id=>SKILLS.hasHook(SKILLS.registry.byId[id],'cast')||SKILLS.hasHook(SKILLS.registry.byId[id],'councilDeparture')).map(id=>hero+':'+id)));
    if(!object(s.skillRuntime)||Object.keys(initial).some(key=>!Object.hasOwn(s.skillRuntime,key))||Object.keys(s.skillRuntime).some(key=>!allowed.has(key)))throw Error('技能运行状态无效');
    for(const key of Object.keys(s.skillRuntime)){
      const v=s.skillRuntime[key],def=SKILLS.registry.byId[key.split(':')[1]];
      if(!object(v)||!Number.isFinite(v.readyAt)||v.readyAt<0||!Number.isSafeInteger(v.uses)||v.uses<0||v.uses>(def.maxUses??Number.MAX_SAFE_INTEGER)||def.runtime==='lazy'&&v.readyAt>s.time+def.cooldown)throw Error('技能冷却或次数无效');
    }
    if(!Array.isArray(s.dispatchBans)||s.dispatchBans.length>Object.keys(factionsFor(s)).length-1||s.dispatchBans.some(b=>!b||!SKILLS.registry.bindings[b.source]?.includes('xietianzi')||!factionsFor(s)[b.issuer]||!factionsFor(s)[b.target]||b.issuer===b.target||!Number.isFinite(b.expiresAt)||b.expiresAt<0||b.expiresAt>s.time+120))throw Error('禁出兵状态无效');
    for(const h of s.heroes){
      if(h.officerStatuses!==undefined&&(!Array.isArray(h.officerStatuses)||h.officerStatuses.length>1||h.officerStatuses.some(e=>!validStatus(e,s)||Object.keys(e).some(k=>!['id','type','negative','expiresAt','modifiers','nextPulse','burnRate','sourceUnitId'].includes(k))||e.type!=='silence'||e.until!==undefined||e.skillGrant!==undefined||e.skillModifier!==undefined||e.eventGrant!==undefined||e.expiresAt>s.time+3600)))throw Error('武将个人状态无效');
      if(h.councilArmy!==undefined&&(typeof h.councilArmy!=='string'||!/^a[1-9][0-9]*$/.test(h.councilArmy)||!s.armies.some(a=>a.id===h.councilArmy)))throw Error('军议目标无效');
      if(h.councilArmies!==undefined&&(!Array.isArray(h.councilArmies)||h.councilArmy!==undefined||h.councilArmies.length<2||h.councilArmies.length>s.armies.length||new Set(h.councilArmies).size!==h.councilArmies.length||h.councilArmies.some(id=>typeof id!=='string'||!/^a[1-9][0-9]*$/.test(id)||!s.armies.some(a=>a.id===id))))throw Error('军议目标列表无效');
    }
    for(const unit of [...s.cities,...s.armies])if(unit.statuses!==undefined&&(!Array.isArray(unit.statuses)||unit.statuses.some(e=>!validStatus(e,s)||e.until==='sortieEnd'&&!s.armies.includes(unit))||new Set(unit.statuses.map(e=>e.id)).size!==unit.statuses.length))throw Error('部队状态无效');
    validateCouncilTasks(s);validateCouncilAttributes(s);validateCouncilModifiers(s);validateCityDepartureGrants(s);
    for(const u of [...s.cities,...s.armies])for(const e of u.statuses||[])if(e.councilHeroId){const h=s.heroes.find(x=>x.id===e.councilHeroId);if(!s.armies.includes(u)||!h||h.councilArmy!==u.id&&!h.councilArmies?.includes(u.id))throw Error('军议状态与名额关联无效');}
    for(const a of s.armies)if(a.unitSortieImpactUsed!==undefined&&typeof a.unitSortieImpactUsed!=='boolean')throw Error('冲阵出征记录无效');
    for(const a of s.armies)if(a.effectBattle!==undefined){const e=a.effectBattle;
      if(!e||!Number.isFinite(e.joinedAt)||e.joinedAt<0||typeof e.ambushUsed!=='boolean'||!Array.isArray(e.intercepted)||e.intercepted.some(id=>typeof id!=='string')||new Set(e.intercepted).size!==e.intercepted.length)throw Error('战场效果记录无效');
    }
    for(const a of s.armies){
      const validPath=path=>Array.isArray(path)&&path.length>0&&path.length<=s.cities.length*4&&path.every((id,i)=>city(s,id)&&(i===0||linked(path[i-1],id,s)));
      if(a.passRaid!==undefined&&(!exactKeys(a.passRaid,['triggered'])||typeof a.passRaid.triggered!=='boolean'||!a.hero||a.overflowReturn))throw Error('穿关记录无效');
      if(a.transitTrail!==undefined&&(!validPath(a.transitTrail)||a.transitTrail.at(-1)!==a.from||a.withdrawal))throw Error('借道轨迹无效');
      if(a.withdrawal!==undefined){const w=a.withdrawal;if(!w||!Array.isArray(w.factions)||new Set(w.factions).size!==w.factions.length||w.factions.some(f=>!factionsFor(s)[f]||f===a.owner)||!validPath(w.route)||w.route.length<2||!Number.isInteger(w.leg)||w.leg<0||w.leg>=w.route.length-1||w.route[w.leg]!==a.from||w.route[w.leg+1]!==a.to||a.camped||a.march||a.operation||a.support)throw Error('解盟撤离军令无效');}
      if(a.sallyHome!==undefined&&(typeof a.sallyHome!=='string'||!city(s,a.sallyHome)||!a.march||a.march.destination!==a.to||a.operation||a.support||a.withdrawal||a.overflowReturn||a.camped))throw Error('出击拦截记录无效');
      if(a.march!==undefined){const m=a.march;if(m?.returning!==undefined&&(m.returning!==true||a.operation))throw Error('返程军令标记无效');if(!m||typeof m!=='object'||Array.isArray(m)||!city(s,m.origin)||!city(s,m.destination)||(m.via!==null&&(!city(s,m.via)||m.via===m.destination||!linked(m.via,m.destination,s)))||a.support)throw Error('跨城军令无效');}
      if(a.operation!==undefined){const o=a.operation;if(!o||typeof o!=='object'||Array.isArray(o)||!city(s,o.target)||!city(s,o.rally)||!linked(o.rally,o.target,s)||!['gather','attack'].includes(o.phase)||!Number.isFinite(o.startedAt)||o.startedAt<0||o.startedAt>s.time||!a.march||a.march.destination!==o.target||a.support||a.overflowReturn)throw Error('集结军令无效');}
    }
    for(const a of s.armies)if(a.support!==undefined){const m=a.support;
      if(!m||m.skill!=='jiuzhu'||a.hero!=='zhao'||typeof m.targetId!=='string'||!m.targetId||m.targetId===a.id||!city(s,m.rally)||!city(s,m.destination)||!linked(m.rally,m.destination,s)||typeof m.returning!=='boolean'||m.shieldGranted!==undefined&&typeof m.shieldGranted!=='boolean')throw Error('支援军令无效');
    }
  }
  function grantSupportArrivalShield(s,a){
    const mission=a.support;
    if(!mission||mission.skill!=='jiuzhu'||mission.returning||mission.shieldGranted)return false;
    const target=s.armies.find(x=>x.id===mission.targetId&&x.owner===a.owner&&x.troops>0&&sameBattle(s,a,x));
    if(!target)return false;
    if(!applyNamedStatus(s,target,'shield',15,a,{sourceHeroId:a.hero}))return false;
    mission.shieldGranted=true;log(s,`赵云救主抵达，为${general(s,target)?.name??'友军'}施加15秒护盾。`);return true;
  }
  // Resolve swept road encounters before combat, so stopped battles do not drift.
  function awardWhiteHorseVictory(s){for(const a of s.armies){
    if(a.troops<=0||!a.fighting||s.factionTechnologyProfiles?.[a.owner]!=='youzhou'||!eventTechActive(s,a.owner,'gs_frontier')||hasYouzhou(s,a.owner,'gs_frontier'))continue;
    if((a.whiteHorseEncounter||[]).some(e=>e.white>=200&&e.enemy>=150&&e.damaged&&s.armies.some(b=>b.id===e.target&&b.troops<=0))){
      s.research[a.owner].completed.push('gs_frontier');s.research[a.owner].youzhouGloryAt=s.time;logFactionTechnology(s,a.owner,'gs_frontier');
    }
  }}
  function awardFactionBattleVictories(s){
    for(const a of s.armies){
      if(a.troops<=0||!a.fighting||!a.eventWatch?.length)continue;
      const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];if(!profile||!r)continue;
      for(const e of a.eventWatch){
        if(!e.damaged)continue;
        const target=s.armies.find(b=>b.id===e.target);
        if(!target||target.troops>0)continue;
        if(profile==='xiliang'&&eventTechActive(s,a.owner,'mt_qiang')&&!r.completed.includes('mt_qiang')&&e.own<=e.enemy*.8&&e.cavalry>=150){
          r.completed.push('mt_qiang');r.mtQiangAt=s.time;a.morale=Math.min(110,(a.morale??100)+20);logFactionTechnology(s,a.owner,'mt_qiang');
        }
        if(profile==='xiliang'&&eventTechActive(s,a.owner,'mt_qiangyi')&&!r.completed.includes('mt_qiangyi')&&e.own<=e.enemy*.8&&e.cavalry>=200){
          if(awardEventTech(s,a.owner,'mt_qiangyi'))a.morale=Math.min(110,(a.morale??100)+20);
        }
        if(profile==='youzhou'&&eventTechActive(s,a.owner,'gs_breakLine')&&!r.completed.includes('gs_breakLine')&&e.own<=e.enemy*.85&&(e.whiteHorse??0)>=150){
          if(awardEventTech(s,a.owner,'gs_breakLine'))a.morale=Math.min(110,(a.morale??100)+15);
        }
        if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_pojun')&&!r.completed.includes('sj_pojun')&&e.own<=e.enemy*.8){
          if(awardEventTech(s,a.owner,'sj_pojun'))a.morale=Math.min(110,(a.morale??100)+20);
        }
        if(profile==='bingzhou'&&eventTechActive(s,a.owner,'dy_might')&&!r.completed.includes('dy_might')&&e.veterans>=e.own*.25&&e.cavalry>=e.own*.25){
          r.completed.push('dy_might');a.banner='dy_might';logFactionTechnology(s,a.owner,'dy_might');
        }
        if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_veterans')&&e.enemy>=e.own){
          const wins=r.sjVeteranWins??0;
          if(wins<3){r.sjVeteranWins=wins+1;if(!r.completed.includes('sj_veterans')){r.completed.push('sj_veterans');logFactionTechnology(s,a.owner,'sj_veterans');}else log(s,`${factionsFor(s)[a.owner].name}军再胜一场，百战之师累计${wins+1}/3。`);if(wins+1>=3)r.sjVeteranAt=s.time;}
        }
      }
      // Keep the engagement-start snapshot; the next fieldBattles pass drops dead
      // targets, and a non-fighting army loses the whole record.
    }
  }
  function awardReliefVictory(s,siegeSites){
    let triggered=false;
    for(const [id,frame] of siegeSites){
      const c=city(s,id),owner=frame.owner,r=s.research?.[owner];
      if(!c||!r||isPass(c)||c.owner!==owner||c.troops<=0)continue;
      if(s.armies.some(b=>b.troops>0&&b.to===id&&b.progress>=1&&unitHostile(s,b,c)))continue;
      if(s.factionTechnologyProfiles?.[owner]!=='youzhou'||!eventTechActive(s,owner,'gs_breakSiege'))continue;
      if(!s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===id&&a.owner===owner&&(a.whiteHorse??0)>=100))continue;
      const hadEvent=r.completed.includes('gs_breakSiege');
      if(!hadEvent&&!triggered){triggered=true;r.completed.push('gs_breakSiege');logFactionTechnology(s,owner,'gs_breakSiege');}
      else if(hadEvent){const max=cityMaxDurability(c,s);c.durability=Math.min(max,c.durability+max*.2);log(s,`白马义从为${c.name}解围，城防恢复20%。`);}
    }
  }
  function awardDongZhuoRelief(s,siegeSites){
    const dzOwner=Object.keys(s.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]==='liangzhou');
    const dzr=dzOwner?s.research?.[dzOwner]:null;
    if(!dzOwner||!dzr||!eventTechActive(s,dzOwner,'dz_relief')||dzr.completed.includes('dz_relief'))return;
    for(const [id,frame] of siegeSites){
      const c=city(s,id);
      if(!c||!frame.yellow||c.owner!==frame.owner||c.troops<=0||c.owner===dzOwner||!allied(s,dzOwner,c.owner))continue;
      if(s.armies.some(b=>b.troops>0&&b.progress>=1&&b.to===id&&unitHostile(s,b,c)))continue;
      const relief=s.armies.find(a=>(frame.reliefs??[]).includes(a.id)&&a.troops>0&&a.owner===dzOwner);
      if(!relief)continue;
      dzr.completed.push('dz_relief');dzr.dzReliefAt=s.time;relief.morale=Math.min(110,(relief.morale??100)+10);logFactionTechnology(s,dzOwner,'dz_relief');return;
    }
  }
  function awardLiuyanDefense(s,siegeSites){
    for(const [id,frame] of siegeSites){
      const c=city(s,id),owner=frame.owner,r=s.research?.[owner];
      if(!c||!r||!frame.yellow||isPass(c)||c.owner!==owner||c.troops<=0||s.factionTechnologyProfiles?.[owner]!=='liuyan'||!eventTechActive(s,owner,'ly_hold')||r.completed.includes('ly_hold'))continue;
      if(s.armies.some(b=>b.troops>0&&b.progress>=1&&b.to===id&&unitHostile(s,b,c)))continue;
      if(c.publicSupport<60||c.durability<cityMaxDurability(c,s)*.5-1e-9)continue;
      r.completed.push('ly_hold');r.lyHoldAt=s.time;changePublicSupport(s,c,8);logFactionTechnology(s,owner,'ly_hold');
    }
  }
  function fieldBattles(s,dt,battle,injuries,skillFrame){
    const eps=1e-9,roads=new Map(),groups=[],arrivalTimes=new Map(),previouslyEngaged=new Set(s.armies.filter(a=>a.fighting).map(a=>a.id));
    const previousSieges=new Map(s.armies.filter(a=>a.troops>0&&a.fighting&&!a.fieldTarget&&a.progress>=1&&unitHostile(s,a,city(s,a.to))).map(a=>[a.id,a.to]));
    for(const a of s.armies){a.fighting=false;if(a.troops<=0)continue;
      const ends=[a.from,a.to].sort(),key=ends.join('|'),forward=a.from===ends[0];
      if(!roads.has(key))roads.set(key,[]);
      roads.get(key).push({a,start:a.progress,x:forward?a.progress:1-a.progress,v:a.camped||armyGathering(a)?0:(forward?1:-1)/armyTravelTime(s,a),forward});
    }
    for(const units of roads.values()){
      let elapsed=0;
      const clusters=()=>{const result=[];for(const u of [...units].sort((a,b)=>a.x-b.x)){
        const last=result[result.length-1];if(last&&Math.abs(last[0].x-u.x)<eps)last.push(u);else result.push([u]);
      }return result;};
      const stopBattles=()=>{for(const u of units)u.stopped=false;
        for(const group of clusters()){
          for(const u of group)if(group.some(v=>unitHostile(s,u.a,v.a))){u.stopped=true;if(u.a.fieldJoinedAt===undefined)u.a.fieldJoinedAt=s.time-dt+elapsed;}
        }
      };
      // Each encounter stops at least one new moving unit; finite event count.
      for(let event=0;event<=units.length;event++){
        stopBattles();let step=dt-elapsed;
        for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){
          const u=units[i],v=units[j];if(!u.stopped&&!v.stopped&&!unitHostile(s,u.a,v.a))continue;
          const speed=(u.stopped?0:u.v)-(v.stopped?0:v.v);
          if(Math.abs(speed)<eps)continue;const time=(v.x-u.x)/speed;
          if(time>eps&&time<step)step=time;
        }
        for(const u of units)if(!u.stopped)u.x=Math.max(0,Math.min(1,u.x+u.v*step));
        elapsed+=step;if(elapsed>=dt-eps)break;
      }
      stopBattles();
      for(const group of clusters())if(group.some(u=>u.stopped))groups.push(group.filter(u=>u.stopped).map(u=>u.a));
      for(const u of units){u.a.progress=u.forward?u.x:1-u.x;u.a.fighting=u.stopped;
        updateFortify(s,u.a,dt,Math.abs(u.a.progress-u.start)>eps);
        if(!u.stopped){delete u.a.fieldTarget;delete u.a.fieldJoinedAt;delete u.a.effectBattle;}
        else if(!u.a.effectBattle||u.a.effectBattle.joinedAt!==u.a.fieldJoinedAt)u.a.effectBattle={joinedAt:u.a.fieldJoinedAt,ambushUsed:false,chargeUsed:false,intercepted:[]};
      }
    }
    // A relief column that reaches a besieged city meets the besiegers outside the walls;
    // only after that fight ends can it enter the city.
    const engaged=new Set(groups.flat().map(a=>a.id));
    for(const c of s.cities){
      if(!c.owner||isPass(c))continue;
      const at=s.armies.filter(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.withdrawal&&!a.overflowReturn&&!engaged.has(a.id)&&armyDestination(a)===c.id);
      const besiegers=at.filter(a=>unitHostile(s,a,c));
      if(!besiegers.length||!at.some(a=>a.owner===c.owner))continue;
      const group=[...at.filter(a=>a.owner===c.owner),...besiegers];
      for(const a of group){a.fighting=true;if(a.fieldJoinedAt===undefined)a.fieldJoinedAt=s.time-dt;
        if(!a.effectBattle||a.effectBattle.joinedAt!==a.fieldJoinedAt)a.effectBattle={joinedAt:a.fieldJoinedAt,ambushUsed:false,chargeUsed:false,intercepted:[]};}
      groups.push(group);
    }
    for(const units of roads.values())for(const u of units)if(u.a.progress>=1)arrivalTimes.set(u.a.id,s.time-dt+(u.start>=1?0:(1-u.start)/Math.abs(u.v)));
    for(const a of s.armies)advanceReinforcementSkills(s,a,arrivalTimes);
    const hits=[];
    for(const group of groups){
      const order=[...group].sort((a,b)=>a.fieldJoinedAt-b.fieldJoinedAt||s.armies.indexOf(a)-s.armies.indexOf(b));
      const enemies=a=>group.filter(b=>unitHostile(s,a,b));
      for(const a of group)if(s.factionTechnologyProfiles?.[a.owner]==='youzhou'&&eventTechActive(s,a.owner,'gs_frontier')&&!hasYouzhou(s,a.owner,'gs_frontier')){
        a.whiteHorseEncounter=(a.whiteHorseEncounter||[]).filter(e=>enemies(a).some(b=>b.id===e.target));
        for(const b of enemies(a))if(!a.whiteHorseEncounter.some(e=>e.target===b.id))a.whiteHorseEncounter.push({target:b.id,white:a.whiteHorse??0,enemy:b.troops,damaged:false});
      }
      for(const a of group){
        const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];
        const youzhouWatch=profile==='youzhou'&&!!r&&eventTechActive(s,a.owner,'gs_breakLine')&&!r.completed.includes('gs_breakLine');
        const sunjianWatch=profile==='sunjian'&&!!r&&(eventTechActive(s,a.owner,'sj_veterans')?(r.sjVeteranWins??0)<3:eventTechActive(s,a.owner,'sj_pojun')&&!r.completed.includes('sj_pojun'));
        if(!r||(!['xiliang','bingzhou'].includes(profile)&&!youzhouWatch&&!sunjianWatch)||profile==='xiliang'&&r.completed.includes('mt_qiang')||profile==='bingzhou'&&r.completed.includes('dy_might')){delete a.eventWatch;continue;}
        a.eventWatch=(a.eventWatch||[]).filter(e=>enemies(a).some(b=>b.id===e.target));
        for(const b of enemies(a))if(!a.eventWatch.some(e=>e.target===b.id))a.eventWatch.push({target:b.id,own:a.troops,enemy:b.troops,veterans:a.bingzhouVeterans??0,cavalry:(a.cavalry??0)+(a.xiliangCavalry??0),...(youzhouWatch?{whiteHorse:a.whiteHorse??0}:{}),damaged:false});
      }
      for(const a of order)if(!enemies(a).some(b=>b.id===a.fieldTarget))delete a.fieldTarget;
      for(const a of order){if(a.fieldTarget)continue;
        const count=b=>group.filter(friend=>allied(s,a.owner,friend.owner)&&friend.fieldTarget===b.id).length;
        // A battlefield is one road point, so distances tie; use entry order next.
        a.fieldTarget=[...enemies(a)].sort((b,c)=>count(b)-count(c)||b.fieldJoinedAt-c.fieldJoinedAt||s.armies.indexOf(b)-s.armies.indexOf(c))[0].id;
      }
      for(const a of order)grantSupportArrivalShield(s,a);
      for(const a of order)rememberOpeningTargets(s,a,enemies(a),previouslyEngaged);
      for(const a of order){const taunt=namedStatus(s,a,'taunt');if(taunt){const target=group.find(b=>b.id===taunt.targetId&&unitHostile(s,a,b));if(!target)a.statuses=a.statuses.filter(e=>e!==taunt);else if(!hasStatus(s,a,'confusion'))a.fieldTarget=target.id;}}
      // Only a real siege-to-field transition caused by arriving defenders emits this event.
      for(const a of order){const site=city(s,previousSieges.get(a.id));
        if(!site||!group.some(b=>b!==a&&b.owner===site.owner&&b.to===site.id&&b.progress>=1&&armyDestination(b)===site.id&&unitHostile(s,a,b)))continue;
        const target=group.find(b=>b.id===a.fieldTarget),candidates=eventCandidates(s,a),m=eventMemory(s,a,false,candidates);if(!m)continue;
        for(const r of candidates)if(r.rule.hook==='siegeRelief'&&eventEligible(s,a,r,{battle:'field',opponent:target,targetKind:'army'}))commitSkillEvent(s,a,r,target,m);
      }
      for(const a of order){const seconds=Math.min(dt,Math.max(0,s.time-a.fieldJoinedAt));advanceCombatSkills(s,a,seconds,dt,'field',group.find(b=>b.id===a.fieldTarget),hits);skillFrame.add(a);}
      for(const a of order){const seconds=Math.min(dt,Math.max(0,s.time-a.fieldJoinedAt));advanceSurroundedMorale(s,a,group.find(b=>b.id===a.fieldTarget),seconds,group.filter(b=>b.fieldTarget===a.id).map(b=>({a:b,seconds:Math.min(seconds,Math.max(0,s.time-b.fieldJoinedAt))})));injuryContact(s,injuries,a,seconds);}
      for(const a of order){
        const memory=a.effectBattle;
        for(const b of enemies(a))if(!memory.intercepted.includes(b.id)){
          memory.intercepted.push(b.id);
          if(b.fieldJoinedAt>=a.fieldJoinedAt&&hasStatus(s,a,'intercept')&&canAttack(s,a)){
            hits.push({a,b,amount:(general(s,a)?.might??30)*.3*statusTaken(s,b,true,hasStatus(s,a,'pierce'))});
            const consumed=allNamedStatuses(s,a,'intercept');
            a.statuses=a.statuses.filter(e=>e.type!=='intercept');
            dispatchConsumedStatus(s,a,consumed,'statusConsumed');
          }
        }
      }
      if(battle)for(const a of order){let b=group.find(b=>b.id===a.fieldTarget);if(b&&b.troops>0&&a.unitSortieImpactUsed!==true&&s.factionTechnologyProfiles?.[a.owner]==='liangzhou'&&hasFactionTechnology(s,a.owner,'dz_charge')&&a.flyingBears>0){const terrain=battleTerrain(a,b),impact=TECHNOLOGY_CATALOGUE.factionTrees.liangzhou.find(t=>t.id==='dz_charge').effects.unitSortieImpact;if(terrain&&['plain','hill'].includes(terrain.terrainId)&&!terrain.waterType){const loss=Math.min(a.troops,b.troops)*impact.ratio*Math.max(0,(a.flyingBears??0)/Math.max(1,a.troops));if(loss>0){a.unitSortieImpactUsed=true;dealTroopLoss(s,b,loss,a,{true:true});}}}if(hasStatus(s,a,'confusion')&&canAttack(s,a)){const choices=group.filter(u=>u!==a&&u.troops>0&&!passageProtected(a,u));b=choices[Math.floor(combatRandom(s)*choices.length)];}
        hits.push(combatHit(s,a,b,0,true));
      }
    }
    // Rank positive normal attacks per actual target; independent skill hits do not consume slots.
    const focused=new Map();
    for(const hit of hits)if(hit.normal&&hit.amount>0){
      if(!focused.has(hit.b))focused.set(hit.b,[]);
      focused.get(hit.b).push(hit);
    }
    for(const attacks of focused.values())attacks.sort((a,b)=>b.amount-a.amount).forEach((hit,i)=>{
      hit.amount=Math.max(1,Math.round(hit.amount*([1,.9,.75,.7][i]??.65)));
    });
    // No troops change until every attack has used the start-of-round strength.
    // Simultaneous hits share actual casualties proportionally, including overkill.
    settleHits(s,hits,injuries);
    awardFactionBattleVictories(s);
    for(const a of s.armies)if(!a.fighting){delete a.whiteHorseEncounter;delete a.eventWatch;}
    for(const a of s.armies)if(a.fieldTarget&&!s.armies.some(b=>b.id===a.fieldTarget&&b.troops>0))delete a.fieldTarget;
  }
  // A sally comes back once its road is clear or its own city is attacked; the
  // marker is dropped if that city is lost, leaving the column on its march.
  function recallSallies(s){
    for(const a of s.armies){
      if(a.sallyHome===undefined||a.troops<=0||a.fighting)continue;
      const home=city(s,a.sallyHome);
      if(!home||home.owner!==a.owner){delete a.sallyHome;continue;}
      if(besiegers(s,home).length||!s.armies.some(b=>b!==a&&b.troops>0&&Number.isFinite(aiArmyContactTime(s,a,b))))recallSally(s,a);
    }
  }
  function recallSally(s,a){
    const homeId=a.sallyHome;delete a.sallyHome;
    [a.from,a.to]=[a.to,a.from];a.progress=1-a.progress;
    delete a.transitTrail;delete a.operation;delete a.support;
    a.march={origin:homeId,destination:homeId,via:null,returning:true};
    a.camped=false;a.fighting=false;delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;
    log(s,`${factionsFor(s)[a.owner].name}军出击部队返回${city(s,homeId).name}。`);
  }
  function tick(s,dt){
    if(s?.kind==='scenario-roster')throw Error('请使用tickScenarioRoster推进独立剧本登场');
    if(s.ended)return;
    // Event-bearing battles use the same bounded steps as the UI, including large external ticks.
    if(dt>.25&&s.heroes.some(h=>h.owner&&eventHeroIds.has(h.id))){for(let left=dt;left>1e-9&&!s.ended;){const part=Math.min(.25,left);tick(s,part);left-=part;}return;}
    completeResearch(s);
    completeRetreats(s);
    expireAlliances(s);advanceDiplomacy(s);
    const next=Math.min(s.alliances.length?s.diplomacy.nextBetrayalAt:Infinity,...s.heroes.map(h=>Math.min(h.retreat?.readyAt??Infinity,h.exile?.readyAt??Infinity)),...s.alliances.map(pair=>s.allianceExpiresAt[allianceKey(...pair)]??Infinity),...Object.values(s.research).map(r=>r.active?.readyAt??Infinity));
    if(next>s.time&&next<s.time+dt){const first=next-s.time;tick(s,first);tick(s,dt-first);return;}
    tickStep(s,dt);completeRetreats(s);
  }
  // Both directions of store burning share the same actual siege clock and fractional grain loss.
  function advanceStoreBurn(s,fire,c,seconds){if(!fire)return;fire.pulseProgress=(fire.pulseProgress??0)+Math.max(0,seconds-Math.max(0,s.time-fire.expiresAt))/3;while(fire.pulseProgress>=1-1e-9){c.grain*=.99;fire.pulseProgress=Math.max(0,fire.pulseProgress-1);}}
  // Non-fighting armies have no sameBattle observers at the start-of-step snapshot.
  function tickStep(s,dt){if(s.ended)return;tickHeroesByOwner=new Map(Object.keys(factionsFor(s)).map(owner=>[owner,s.heroes.filter(h=>h.owner===owner)]));tickProductionSources=new Map();tickOwnerHooks=new Map();tickHookPools=new Map();tickEventCandidates=new Map();tickCityCapacity=new Map();const deathFrames=s.armies.filter(a=>a.troops>0&&a.fighting).map(a=>({a,observers:[...s.armies,...s.cities].filter(u=>unitHostile(s,u,a)&&sameBattle(s,u,a))}));const storeBurns=new Map([...s.armies.map(a=>[a,namedStatus(s,a,'burnStores')]),...s.cities.map(c=>[c,namedStatus(s,c,'storesBurning')])]);s.time+=dt;syncYellowFormerCities(s);advanceHeroArrivals(s);advanceExiles(s);for(const h of s.heroes)if(h.officerStatuses){const unit=casterUnit(s,h);h.officerStatuses=h.officerStatuses.filter(e=>e.expiresAt>s.time&&!(unit&&immuneToNegative(s,unit,e.type)));if(!h.officerStatuses.length)delete h.officerStatuses;}syncAnnualGrowth(s);if(!s.observer&&s.tokens<CONFIG.maxRecruitTokens)s.recruitClock+=dt*recruitTokenRate(s,playerFaction(s));else s.recruitClock=0;s.aiClock+=dt;s.battleClock+=dt;while(s.tokens<CONFIG.maxRecruitTokens&&s.recruitClock>=CONFIG.recruitmentInterval){s.tokens++;s.recruitClock-=CONFIG.recruitmentInterval;}if(s.tokens>=CONFIG.maxRecruitTokens)s.recruitClock=0;
    triggerAntiYellowCoalition(s);
    for(const c of s.cities){if(c.productionPenalty?.expiresAt<=s.time)delete c.productionPenalty;updateCivil(s,c);advanceCityThresholds(s,c);}
    const productionCopies=s.heroes.some(h=>governanceDefinition(h)?.mode==='copyProduction')?productionCopySnapshot(s):false;
    for(const c of s.cities){const m=c.owner&&!isPass(c)?{}:null;addCityMoney(c,moneyProduction(s,c,productionCopies,m)*dt,s,m);addCityGrain(c,grainProduction(s,c,productionCopies,m)*dt,s,m);c.troops+=Math.min(recruitmentRate(s,c,productionCopies,m)*dt,Math.max(0,recruitmentCeiling(c,s,m)-c.troops));}
    advanceSupplyTransports(s,dt);
    const battle=s.battleClock>=CONFIG.battleInterval;if(battle)s.battleClock-=CONFIG.battleInterval;
    const attackedCities=new Map(),besiegedCities=new Set();
    s.dispatchBans=s.dispatchBans.filter(b=>b.expiresAt>s.time);
    advanceDeferredLoss(s);
    for(const u of [...s.cities,...s.armies])syncSkillStatuses(s,u);
    advanceStatuses(s,dt);
    for(const c of s.cities)if(!c.statuses?.includes(storeBurns.get(c)))storeBurns.delete(c);
    for(const unit of [...s.cities,...s.armies])enforceProtections(s,unit);
    for(const c of s.cities)updateFortify(s,c,dt,false);
    refreshSupportOrders(s);
    updateOperations(s);
    const injuries=injuryFrame(s);
    for(const a of s.armies)if(!a.withdrawal&&!a.transitTrail&&city(s,a.from).owner===a.owner&&city(s,a.to).owner!==a.owner&&allied(s,a.owner,city(s,a.to).owner))a.transitTrail=[a.from];
    const initialProgress=new Map(s.armies.map(a=>[a.id,a.progress]));
    const reliefSites=new Map(s.cities.filter(c=>!isPass(c)&&s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&unitHostile(s,a,c))).map(c=>{const attackers=s.armies.filter(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&unitHostile(s,a,c)),reliefs=s.armies.filter(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.withdrawal&&!a.overflowReturn&&!unitHostile(s,a,c)&&armyDestination(a)===c.id);return [c.id,{owner:c.owner,yellow:attackers.some(a=>s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'),reliefs:reliefs.map(a=>a.id)}];}));
    const transportSnapshots=new Map(s.armies.map(a=>[a.id,{from:a.from,to:a.to,progress:a.progress}]));
    const skillFrame=new Set();fieldBattles(s,dt,battle,injuries,skillFrame);recallSallies(s);
    advanceWoundedTransports(s,dt,transportSnapshots);
    for(const a of s.armies)if(a.troops>0&&!a.fighting&&a.progress>=1)applyPassRaid(s,a,city(s,a.to));
    const sieges=new Map();
    for(const a of s.armies){const c=city(s,a.to);
      if(a.troops<=0||a.fighting||a.progress<1||c.troops<=0||!unitHostile(s,a,c))continue;
      const seconds=initialProgress.get(a.id)>=1?dt:Math.max(0,dt-(1-initialProgress.get(a.id))*armyTravelTime(s,a));
      advanceCombatSkills(s,a,seconds,dt,'siege',c);skillFrame.add(a);
      advanceMorale(s,a,c,seconds);injuryContact(s,injuries,a,seconds);
      if(!sieges.has(c.id))sieges.set(c.id,[]);sieges.get(c.id).push({a,seconds});
      if(a.capitalSiegeStart===undefined){const defenderProfile=s.factionTechnologyProfiles?.[c.owner],yellowOnHan=defenderProfile==='hanCourt'&&s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans',coalitionOnLiang=defenderProfile==='liangzhou'&&scenarioIdOf(s)===COALITION_190,youzhouHold=defenderProfile==='youzhou'&&scenarioIdOf(s)===COALITION_190,liuyanHold=defenderProfile==='liuyan'&&scenarioIdOf(s)===COALITION_190;if((yellowOnHan||coalitionOnLiang)&&['luoyang','hulao','hangu'].includes(c.id)||youzhouHold&&['beiping','ji'].includes(c.id)||liuyanHold&&['chengdu','zitong','jiange','baishui'].includes(c.id))a.capitalSiegeStart=a.troops;}
      advanceStoreBurn(s,storeBurns.get(a),c,seconds);
    }
    const siegeArmies=new Set();for(const entries of sieges.values())for(const {a} of entries)siegeArmies.add(a);
    for(const a of s.armies)if(a.capitalSiegeStart!==undefined&&!siegeArmies.has(a))delete a.capitalSiegeStart;
    // Snapshot qualifying strengths before sequential siege casualties or city ownership changes.
    const publicSupportFrames=s.cities.map(c=>{const entries=sieges.get(c.id)||[],seconds=Math.max(0,...entries.map(e=>e.seconds));return {c,owner:c.owner,seconds,loss:seconds>0?publicSupportBaseRate(s,c,true):0,recovery:dt>seconds?publicSupportBaseRate(s,c,false):0};});
    const yOwner=yellowOwner(s),yr=yOwner?s.research?.[yOwner]:null;
    if(yr&&eventTechActive(s,yOwner,'yt_siegeCrowd')&&!yr.completed.includes('yt_siegeCrowd'))for(const [id,entries] of sieges){const c=city(s,id);if(!c.owner||isPass(c))continue;const mine=entries.filter(({a})=>a.owner===yOwner);if(mine.length>=3&&mine.filter(({a})=>a.troops>=150).length>=2){yr.completed.push('yt_siegeCrowd');c.siegeCrowd=true;logFactionTechnology(s,yOwner,'yt_siegeCrowd');break;}}
    for(const c of s.cities){const b=besiegers(s,c);if(!b.length){delete c.siegeCrowd;delete c.siegeAttackers;}else if(c.siegeCrowd&&!b.some(a=>a.owner===yOwner))delete c.siegeCrowd;}
    const siegeCounts=new Map([...sieges].map(([id,entries])=>[id,entries.filter(({a})=>a.troops>=150).length]));
    const siegeContributions=new Map([...sieges].map(([id,entries])=>{const target=city(s,id);return [id,entries.reduce((sum,{a})=>sum+siegeArmyWear(s,a,target)*(target.siegeCrowd&&a.owner===yOwner?1.1:1),0)];}));
    const siegeRoads=new Map([...sieges].map(([id,entries])=>[id,new Set(entries.filter(({a})=>a.troops>=CONFIG.multiRoadSiegeMinimum).map(({a})=>a.from)).size]));
    for(const [id,entries] of sieges){const c=city(s,id),strongest=entries.reduce((best,e)=>combatModifiers(s,e.a).attack>combatModifiers(s,best.a).attack?e:best);
      advanceCombatSkills(s,c,Math.max(...entries.map(e=>e.seconds)),dt,'siege',strongest.a);skillFrame.add(c);
      const fire=storeBurns.get(c);if(fire&&!immuneToNegative(s,c,fire.type))advanceStoreBurn(s,fire,c,Math.max(...entries.map(e=>e.seconds)));
      advanceSurroundedMorale(s,c,strongest.a,Math.max(...entries.map(e=>e.seconds)),entries);injuryContact(s,injuries,c,Math.max(...entries.map(e=>e.seconds)));
    }
    awardReliefVictory(s,reliefSites);
    for(const a of s.armies){if(a.troops<=0||a.fighting||a.progress<1)continue;const c=city(s,a.to);if(continueWithdrawal(s,a))continue;if(continueMarch(s,a))continue;if(allied(s,a.owner,c.owner)&&continueSupport(s,a))continue;if(allied(s,a.owner,c.owner)){if(a.owner===c.owner){receiveArmy(s,a,c);}else{delete a.march;delete a.operation;delete a.transitTrail;const old=a.from;a.from=a.to;a.to=old;a.progress=0;log(s,`盟城${c.name}不接收驻军，部队返回。`);}continue;}
      if(a.statuses)a.statuses=a.statuses.filter(e=>e.type!=='stealth');
      a.fighting=true;besiegedCities.add(c.id);if(battle&&c.troops>0){if(!attackedCities.has(c.id))attackedCities.set(c.id,siegeWear(s,c,siegeCounts.get(c.id)??0,0,siegeContributions.get(c.id)??0)*yellowSiegeFactor(s,c));const participants=[c,...s.armies.filter(u=>u.troops>0&&u.progress>=1&&u.to===c.id)];
        const targetFor=(unit,fallback)=>{if(!hasStatus(s,unit,'confusion')||!canAttack(s,unit))return fallback;const choices=participants.filter(u=>u!==unit&&!passageProtected(unit,u));return choices[Math.floor(combatRandom(s)*choices.length)];};
        const targetA=targetFor(a,c),targetC=targetFor(c,a);
        const garrisonStart=c.troops,enemyStart=a.troops,defenderOwner=c.owner;
        const hitA=combatHit(s,a,targetA,targetA.defense!==undefined?cityDefense(targetA,s):0);
        if(targetA===c&&hitA.amount>0){const multiRoad=1+CONFIG.multiRoadSiegeDamage*Math.max(0,(siegeRoads.get(c.id)??1)-1);if(multiRoad>1)hitA.amount=Math.min(c.troops,Math.round(hitA.amount*multiRoad));}
        const hitC=combatHit(s,c,targetC,targetC.defense!==undefined?cityDefense(targetC,s):0,false,500),counterattackFactor=siegeCounterattackFactor(sieges.get(c.id)?.length??1);
        if(hitC.amount>0)hitC.amount=Math.max(1,Math.round(hitC.amount*counterattackFactor));
        settleHits(s,[hitC,hitA],injuries);
        if(hitA.amount>0&&targetA===c&&s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'){const list=c.siegeAttackers??(c.siegeAttackers=[]);if(!list.includes(a.owner))list.push(a.owner);}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='bingzhou'&&eventTechActive(s,defenderOwner,'dy_holdLine')&&!hasFactionTechnology(s,defenderOwner,'dy_holdLine')&&garrisonStart>=200&&enemyStart>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0){const r=s.research[defenderOwner];r.completed.push('dy_holdLine');r.dyGloryAt=s.time;logFactionTechnology(s,defenderOwner,'dy_holdLine');}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='hanCourt'&&['luoyang','hulao','hangu'].includes(c.id)&&s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0){const r=s.research[defenderOwner];if(!r.completed.includes('han_capitalDefense')){r.completed.push('han_capitalDefense');r.hanCapitalAt=s.time;const max=cityMaxDurability(c,s);c.durability=Math.min(max,c.durability+max*.15);logFactionTechnology(s,defenderOwner,'han_capitalDefense');}}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='liangzhou'&&scenarioIdOf(s)===COALITION_190&&['luoyang','hulao','hangu'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'dz_defendCapital',{cityId:c.id});
        if(s.factionTechnologyProfiles?.[defenderOwner]==='youzhou'&&scenarioIdOf(s)===COALITION_190&&['beiping','ji'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'gs_holdNorth',{cityId:c.id});
        if(s.factionTechnologyProfiles?.[defenderOwner]==='liuyan'&&scenarioIdOf(s)===COALITION_190&&['chengdu','zitong','jiange','baishui'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'ly_shoucheng',{cityId:c.id});}
      if(c.troops<=0&&a.troops>0){if(!injuries.entries.has(c)){c.injuryClock=0;c.injuryThreat=null;delete c.injuryBonus;delete c.injuryAttacker;}const old=c.owner,lossEffects=skillEffects(s,c,'captureLoss'),supportLoss=captureSupportLoss(s,a,c);recordFactionFall(s,old,c.id);for(const h of localHeroes(s,c))retreatHero(s,h,c.id,c.id);delete c.deferredLoss;Object.assign(c,emptyModern());c.veterans=0;c.elites=0;c.woundedVeterans=0;c.woundedElites=0;c.wounded=0;c.woundedClock=0;c.governor=null;c.owner=a.owner;clearGovernanceTarget(s,c.id);delete c.skillCivil;if(c.statuses)c.statuses=c.statuses.filter(e=>e.until!=='unitEnd'&&!(e.skillModifier&&SKILLS.registry.byId[e.skillModifier.skillId]?.rules.some(r=>r.id===e.skillModifier.ruleId&&r.hook==='cityThreshold')));recordDiplomacyVictory(s,a.owner,old);captureSkillEffects(s,a,c,old);recordLiuyanCapture(s,a,c,old);recordHanCityLoss(s,c,old);recordSunjianCityLoss(s,c,old);if(s.factionTechnologyProfiles?.[old]==='yellowTurbans')recordHanJointSiege(s,c);delete c.siegeAttackers;delete c.siegeCrowd;awardFactionCaptureTech(s,a,c,old);c.durability=Math.min(c.durability,cityMaxDurability(c,s));c.publicSupport=Math.max(0,c.publicSupport-supportLoss);for(const e of skillEffects(s,a,'capture'))if(e.handler==='captureSupport')changePublicSupport(s,c,e.amount);c.morale=a.morale??100;c.moraleClock=a.moraleClock??0;c.troops=0;beginCaptureRecovery(s,a,c,lossEffects);recordYellowRecapture(s,a,c,old);receiveArmy(s,a,c,true);log(s,`${c.name}被${factionsFor(s)[c.owner].name}军占领！民心降低${supportLoss}点（最低0）。${isPass(c)?cityRecruitLimit(c,s)>0?`驻将已开放关口募兵${c.recoveryUntil>s.time?'，整备期征兵降至'+Math.round(cityRecoveryFactor(s,c)*100)+'%':''}。`:'关口不征兵，请从己方城池增援。':c.recoveryUntil===s.time?'汉室正统：免除征兵与产粮整备。':`征兵与产粮降至${Math.round(cityRecoveryFactor(s,c)*100)}%，持续${Math.ceil(c.recoveryUntil-s.time)}秒。`}`);}}
    awardFactionControlTechs(s);
    for(const unit of [...s.cities,...s.armies])if(!skillFrame.has(unit))advanceCombatSkills(s,unit,0,dt,null);
    for(const unit of [...s.cities,...s.armies])advanceRecovery(s,unit,dt,unit.defense!==undefined?besiegedCities.has(unit.id):unit.fighting);
    const campSeconds=consumeCampGrain(s,dt);
    for(const unit of [...s.cities,...s.armies])advanceRest(s,unit,unit.defense!==undefined||unit.fighting?dt:(campSeconds.get(unit)??0),unit.defense!==undefined?besiegedCities.has(unit.id):unit.fighting);
    settleInjuries(s,injuries,dt);
    for(const [id,wear] of attackedCities){const c=city(s,id);c.durability=Math.max(0,c.durability-wear);advanceCityThresholds(s,c);}
    for(const frame of publicSupportFrames){const {c,owner,seconds,loss,recovery}=frame;if(c.owner!==owner)continue;changeNaturalPublicSupport(s,c,loss*seconds);changeNaturalPublicSupport(s,c,recovery*Math.max(0,dt-seconds));}
    awardDongZhuoRelief(s,reliefSites);
    awardLiuyanDefense(s,reliefSites);
    for(const c of s.cities){if(!besiegedCities.has(c.id))c.durability=Math.min(cityMaxDurability(c,s),c.durability+wallRepairRate(s,c)*dt);}
    rewardBattleDeaths(s,deathFrames);
    for(const a of s.armies)if(a.statuses)a.statuses=a.statuses.filter(e=>e.type!=='taunt'||s.armies.some(b=>b.id===e.targetId&&sameBattle(s,a,b)&&unitHostile(s,a,b)));
    s.armies=s.armies.filter(a=>{if(a.troops>0)return true;if(!a.arrived){release(s,a,null);log(s,`${factionsFor(s)[a.owner].name}军一支部队兵力耗尽，随军武将进入败退等待。`);}return false;});
    settleDiplomacyRescues(s);settleFactionDefeats(s);
    if(s.aiClock>=CONFIG.aiInterval){
      s.aiClock=0;
      aiSquadMemo=new Map();
      aiArrivalMemo=new Map();
      // Resolve diplomacy before either side pays for new orders or sends away its envoys.
      for(const owner of aiFactions(s)){aiProposeAlliance(s,owner);if(s.ended){tickHeroesByOwner=null;tickProductionSources=null;tickOwnerHooks=null;tickHookPools=null;tickEventCandidates=null;tickCityCapacity=null;aiSquadMemo=null;aiArrivalMemo=null;return;}}
      // Emergency reinforcements leave before research and offensives commit the
      // same grain and money; the shared context keeps that pass from repeating.
      aiSkills(s);
      for(const owner of aiFactions(s)){
        aiRecruit(s,owner);
        const context=aiDecisionContext();
        aiDefendFronts(s,owner,context);context.defended=true;
        aiResearch(s,owner);aiSupplyTransport(s,owner);aiInterceptColumns(s,owner,context);aiExpedition(s,owner,context);
      }
      aiSquadMemo=null;
      aiArrivalMemo=null;
    }
    aiOfficerRound(s);
    advanceTransfers(s,dt);for(const owner of aiFactions(s))aiAppointGovernors(s,owner);
    completeResearch(s);
    triggerAntiYellowCoalition(s);cleanupSkillEvents(s);expireAlliances(s);advanceDiplomacy(s);for(const c of s.cities){updateCivil(s,c);clampCityDurability(s,c);advanceCityThresholds(s,c);}checkEnd(s);tickHeroesByOwner=null;tickProductionSources=null;tickOwnerHooks=null;tickHookPools=null;tickEventCandidates=null;tickCityCapacity=null;
  }
  function validate(s){
    if(!s)throw Error('存档格式或版本不兼容');validateWorldConfig(s);
    if(s.antiYellowCoalition!==undefined){const e=s.antiYellowCoalition;if(!relationObject(e)||!exactKeys(e,['triggeredAt','expiresAt','han','yellow','members'])||!Number.isFinite(e.triggeredAt)||e.triggeredAt<0||e.triggeredAt>s.time||!Number.isFinite(e.expiresAt)||e.expiresAt!==e.triggeredAt+300||!relationFactions(s).includes(e.han)||!relationFactions(s).includes(e.yellow)||e.han===e.yellow||s.factionTechnologyProfiles?.[e.han]!=='hanCourt'||s.factionTechnologyProfiles?.[e.yellow]!=='yellowTurbans'||!Array.isArray(e.members)||new Set(e.members).size!==e.members.length||e.members.includes(e.yellow)||e.members.some(f=>!relationFactions(s).includes(f)))throw Error('州郡合讨记录无效');}
    if(s.factions!==undefined&&(!Array.isArray(s.factions)||s.factions.length!==Object.keys(factionsFor(s)).length||new Set(s.factions).size!==s.factions.length||s.factions.some(f=>!Object.hasOwn(factionsFor(s),f))))throw Error('战局外交势力名单无效');
    const scenario=s.scenario??(s.version<3?'classic':null);
    if(!['classic','passes','world'].includes(scenario)||(s.version<3&&scenario!=='classic'))throw Error('剧本布局无效');
    const expected=scenario==='world'?WORLD.sites.map(c=>[c.id]):scenario==='passes'?CITY_DATA:CLASSIC_CITY_DATA,expectedHeroes=scenario==='world'?CATALOGUE.heroes.map(h=>[h.id]):HERO_DATA;
    if(scenario==='world'&&s.version<22){if(s.supplyTransports===undefined)s.supplyTransports=[];if(s.nextSupplyTransport===undefined)s.nextSupplyTransport=1;}
    if(![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].includes(s.version)||!Array.isArray(s.cities)||s.cities.length!==expected.length||!Array.isArray(s.heroes)||s.heroes.length!==expectedHeroes.length||!Array.isArray(s.armies)||!Array.isArray(s.alliances)||!Array.isArray(s.logs))throw Error('存档格式或版本不兼容');const finite=(n)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;if(s.rngState===undefined)s.rngState=123456789;if(!Number.isInteger(s.rngState)||s.rngState<0||s.rngState>4294967295)throw Error('战斗随机状态无效');for(const k of ['time','tokens','nextArmy','aiClock','recruitClock','battleClock'])if(!finite(s[k]))throw Error('存档数值无效');if(scenario==='world'){
      if(!Array.isArray(s.supplyTransports)||!Number.isSafeInteger(s.nextSupplyTransport)||s.nextSupplyTransport<1)throw Error('运输队数据无效');
      const transportIds=new Set();for(const t of s.supplyTransports){const route=t?.route;if(!relationObject(t)||!exactKeys(t,['id','owner','origin','destination','route','leg','progress','grain','money'])||typeof t.id!=='string'||!/^s[1-9]\d*$/.test(t.id)||transportIds.has(t.id)||!Object.hasOwn(factionsFor(s),t.owner)||!city(s,t.origin)||!city(s,t.destination)||!Array.isArray(route)||route.length<2||route[0]!==t.origin||route.at(-1)!==t.destination||route.some(id=>!city(s,id))||route.slice(1).some((id,i)=>!linked(route[i],id,s))||!Number.isSafeInteger(t.leg)||t.leg<0||t.leg>route.length-2||!finite(t.progress)||t.progress>1||!finite(t.grain)||!finite(t.money)||t.grain+t.money<=0)throw Error('运输队数据无效');transportIds.add(t.id);}
      if([...transportIds].some(id=>Number(id.slice(1))>=s.nextSupplyTransport))throw Error('运输队编号无效');
    }else if(s.supplyTransports!==undefined||s.nextSupplyTransport!==undefined)throw Error('运输队仅用于全国战局');if(s.aiRecruitReadyAt!==undefined&&(!relationObject(s.aiRecruitReadyAt)||Object.keys(s.aiRecruitReadyAt).some(owner=>!Object.hasOwn(factionsFor(s),owner)||!finite(s.aiRecruitReadyAt[owner]))))throw Error('AI招募冷却无效');if(s.aiRecruitLastTarget!==undefined&&(!relationObject(s.aiRecruitLastTarget)||Object.entries(s.aiRecruitLastTarget).some(([owner,row])=>!Object.hasOwn(factionsFor(s),owner)||!relationObject(row)||!exactKeys(row,['heroId','failed'])||!s.heroes.some(h=>h.id===row.heroId)||typeof row.failed!=='boolean')))throw Error('AI招募目标记录无效');if(new Set(s.cities.map(c=>c.id)).size!==expected.length||new Set(s.heroes.map(h=>h.id)).size!==expectedHeroes.length)throw Error('重复记录');for(const c of s.cities){if(c.maxDurability===undefined&&c.durability===undefined){c.maxDurability=CITY_FORTIFICATION[c.id];c.durability=c.maxDurability;}}for(const c of s.cities)if(!expected.some(x=>x[0]===c.id)||(c.owner===null?scenario!=='world':!factionsFor(s)[c.owner])||!['troops','x','y','rate','defense','recoveryUntil','maxDurability','durability'].every(k=>finite(c[k]))||(isPass(c)&&c.rate!==0)||c.defense>0.8||c.recoveryFactor!==undefined&&(!finite(c.recoveryFactor)||c.recoveryFactor<=0||c.recoveryFactor>1||c.recoveryUntil<=0)||c.maxDurability<50||c.maxDurability>100)throw Error('城市数据无效');for(const h of s.heroes){if(s.version<6&&h.troopLimit===undefined)h.troopLimit=CATALOGUE.byId[h.id]?.troopLimit??CONFIG.defaultTroopLimit;if(h.intelligence===undefined)h.intelligence=HERO_INTELLIGENCE[h.id]??30;if(h.politics===undefined)h.politics=HERO_POLITICS[h.id]??0;}for(const h of s.heroes)if(!expectedHeroes.some(x=>x[0]===h.id)||typeof h.name!=='string'||(h.owner!==null&&!factionsFor(s)[h.owner])||!finite(h.command)||!finite(h.might)||!finite(h.intelligence)||!finite(h.politics)||!Number.isSafeInteger(h.troopLimit)||h.troopLimit<=0||(h.city&&!city(s,h.city))||(h.army&&!s.armies.some(a=>a.id===h.army)))throw Error('武将数据无效');for(const a of s.armies)if(!factionsFor(s)[a.owner]||!city(s,a.from)||!city(s,a.to)||!linked(a.from,a.to,s)||!finite(a.troops)||!finite(a.progress)||a.progress>1||(a.hero&&!s.heroes.some(h=>h.id===a.hero)))throw Error('军队数据无效');for(const p of s.alliances)if(!Array.isArray(p)||p.length!==2||p[0]===p[1]||p.some(f=>!factionsFor(s)[f]))throw Error('联盟数据无效');for(const l of s.logs)if(!finite(l.time)||typeof l.text!=='string')throw Error('军情数据无效');validateHeroArrivals(s);validateAnnualGrowth(s);validateCombatGrowth(s);validateDefeatGrowth(s);validateTransfers(s);validateRetreats(s);validateExiles(s);validateArmyOfficers(s);
    for(const c of s.cities){
      if(s.version<12&&c.publicSupport===undefined)c.publicSupport=100;
      if(c.moraleRecoveryClock===undefined)c.moraleRecoveryClock=0;
      if(!finite(c.moraleRecoveryClock)||c.moraleRecoveryClock>=CONFIG.cityMoraleRecoveryInterval)throw Error('城内士气恢复计时无效');
      if(!finite(c.publicSupport)||c.publicSupport>100)throw Error('民心数据无效');
      if(c.siegeCrowd!==undefined&&typeof c.siegeCrowd!=='boolean')throw Error('围城动众标记无效');
      if(c.siegeAttackers!==undefined&&(!Array.isArray(c.siegeAttackers)||new Set(c.siegeAttackers).size!==c.siegeAttackers.length||c.siegeAttackers.some(f=>!Object.hasOwn(factionsFor(s),f))))throw Error('会师攻城记录无效');
      if(c.productionPenalty!==undefined){const p=c.productionPenalty;if(!exactKeys(p,['expiresAt','factor'])||!finite(p.expiresAt)||p.expiresAt>s.time+3600||!finite(p.factor)||p.factor>1)throw Error('临时减产数据无效');}
    }
    for(const unit of [...s.cities,...s.armies]){
      if(s.version<7){if(unit.morale===undefined)unit.morale=100;if(unit.moraleClock===undefined)unit.moraleClock=0;}
      if(!finite(unit.morale)||!finite(unit.moraleClock)||unit.moraleClock>=1)throw Error('士气数据无效');
    }
    for(const unit of [...s.cities,...s.armies]){
      if(s.version<14){if(unit.wounded===undefined)unit.wounded=0;if(unit.woundedClock===undefined)unit.woundedClock=0;}
      if(!finite(unit.wounded)||!finite(unit.woundedClock)||unit.woundedClock>=CONFIG.restInterval)throw Error('伤兵数据无效');
    }
    for(const a of s.armies){
      if(s.version<15&&a.overflowReturn===undefined)a.overflowReturn=false;
      if(typeof a.overflowReturn!=='boolean'||(a.overflowReturn&&(a.hero!==null||a.deputies.length||a.support)))throw Error('溢出返程数据无效');
      if(s.version<14){if(a.camped===undefined)a.camped=false;if(a.campClock===undefined)a.campClock=0;}
      if(typeof a.camped!=='boolean'||!finite(a.campClock)||a.campClock>=CONFIG.restInterval||(a.camped&&a.progress>=1))throw Error('驻扎数据无效');
    }
    if(s.version<4){
      if(s.grain===undefined)s.grain=initialGrain(s);
      for(const c of s.cities)if(c.grainRate===undefined)c.grainRate=WORLD.byId[c.id].grainRate;
    }
    if(s.version<8){
      if(!s.grain||typeof s.grain!=='object'||Array.isArray(s.grain)||Object.keys(s.grain).length!==Object.keys(factionsFor(s)).length||!Object.keys(factionsFor(s)).every(f=>Object.prototype.hasOwnProperty.call(s.grain,f)&&finite(s.grain[f])))throw Error('旧粮仓数据无效');
    }else if(Object.prototype.hasOwnProperty.call(s,'grain')||s.cities.some(c=>!finite(c.grain)))throw Error('城市粮仓数据无效');
    for(const c of s.cities)if(!finite(c.grainRate)||(isPass(c)&&c.grainRate!==0))throw Error('产粮数据无效');
    if(s.version<8){
      // Preserve each surviving faction's total, including fractional grain.
      for(const owner of Object.keys(factionsFor(s))){
        const holdings=s.cities.filter(c=>c.owner===owner),share=s.grain[owner]/(holdings.length||1);let remaining=s.grain[owner];
        holdings.forEach((c,i)=>{c.grain=i===holdings.length-1?remaining:share;remaining-=c.grain;});
      }
      delete s.grain;
    }
    for(const c of s.cities){
      if(s.version<18){if(c.money===undefined)c.money=0;if(c.moneyRate===undefined)c.moneyRate=WORLD.byId[c.id].moneyRate;}
      if(!finite(c.money)||!finite(c.moneyRate)||(isPass(c)&&c.moneyRate!==0))throw Error('城市金钱数据无效');
    }
    for(const u of [...s.cities,...s.armies]){
      for(const key of ['veterans','elites','woundedVeterans','woundedElites']){if(s.version<19&&u[key]===undefined)u[key]=0;if(!finite(u[key]))throw Error('精锐配属数据无效');}
      if(u.veterans+u.elites>u.troops+1e-7||u.woundedVeterans+u.woundedElites>u.wounded+1e-7)throw Error('精锐配属人数超过总兵力');
    }
    for(const u of [...s.cities,...s.armies]){
      for(const k of ['whiteHorse','woundedWhiteHorse']){if(u[k]===undefined)u[k]=0;if(!finite(u[k]))throw Error('白马兵种数据无效');}
      for(const k of Object.keys(emptyModern())){const added=PERSISTED_UNITS.some(t=>t.runtimeReady&&t.id!=='whiteHorse'&&(t.countField===k||t.woundedField===k));if((s.version<20||s.version<21&&added)&&u[k]===undefined)u[k]=0;if(!finite(u[k]))throw Error('兵种配置数据无效');}
      if(specialistPairs.reduce((n,[k])=>n+(u[k]??0),0)>u.troops+1e-7||specialistPairs.reduce((n,[,k])=>n+(u[k]??0),0)>u.wounded+1e-7)throw Error('兵种配置超过总人数');
      if(u.effectBattle){if(s.version<20&&u.effectBattle.chargeUsed===undefined)u.effectBattle.chargeUsed=true;if(typeof u.effectBattle.chargeUsed!=='boolean')throw Error('冲撞记录无效');}
    }
    for(const a of s.armies)if(a.whiteHorseEncounter!==undefined){const entries=a.whiteHorseEncounter;
      if(!Array.isArray(entries)||!s.factionTechnologyProfiles?.[a.owner]||new Set(entries.map(e=>e?.target)).size!==entries.length||entries.some(e=>!e||typeof e.target!=='string'||!e.target||e.target===a.id||!finite(e.white)||!finite(e.enemy)||typeof e.damaged!=='boolean'))throw Error('白马交战记录无效');
    }
    for(const a of s.armies)if(a.eventWatch!==undefined){const entries=a.eventWatch,profile=s.factionTechnologyProfiles?.[a.owner];
      if(!Array.isArray(entries)||!['xiliang','bingzhou','sunjian','youzhou'].includes(profile)||new Set(entries.map(e=>e?.target)).size!==entries.length||entries.some(e=>!e||typeof e.target!=='string'||!e.target||e.target===a.id||!finite(e.own)||!finite(e.enemy)||!finite(e.veterans)||!finite(e.cavalry)||typeof e.damaged!=='boolean'||e.whiteHorse!==undefined&&!finite(e.whiteHorse)))throw Error('野战功业记录无效');
    }
    for(const a of s.armies)if(a.banner!==undefined&&a.banner!=='dy_might')throw Error('部队军旗记录无效');
    if(scenarioIdOf(s)===COALITION_190)for(const a of s.armies)if(a.sjRaidBonus!==undefined)delete a.sjRaidBonus;
    for(const a of s.armies)if(a.sjRaidBonus!==undefined&&(typeof a.sjRaidBonus!=='boolean'||s.factionTechnologyProfiles?.[a.owner]!=='sunjian'))throw Error('江淮破贼加成记录无效');
    for(const a of s.armies)if(a.capitalSiegeStart!==undefined&&(!finite(a.capitalSiegeStart)||a.capitalSiegeStart<=0||(s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'&&!(scenarioIdOf(s)===COALITION_190&&['luoyang','hulao','hangu'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='liangzhou')&&!(scenarioIdOf(s)===COALITION_190&&['beiping','ji'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='youzhou')&&!(scenarioIdOf(s)===COALITION_190&&['chengdu','zitong','jiange','baishui'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='liuyan'))))throw Error('京畿围攻兵力记录无效');
    validateSkills(s);validateSkillEvents(s);validateWoundedTransports(s);validateInjuries(s);validateGovernors(s);validateResearch(s);validateDiplomacy(s);validateRulers(s);for(const c of s.cities)if(c.durability>cityMaxDurability(c,s)+1e-9)throw Error('城市耐久超过上限');
    for(const unit of [...s.cities,...s.armies])if(unit.deferredLoss!==undefined){
      if(!Array.isArray(unit.deferredLoss)||unit.deferredLoss.some(d=>!d||!finite(d.amount)||d.amount<=0||!finite(d.paid)||d.paid>d.amount||!finite(d.start)||!finite(d.end)||d.end!==d.start+5))throw Error('延后兵损数据无效');
    }
    if(s.version<13&&s.allianceReadyAt===undefined)s.allianceReadyAt={wei:0,wu:0};
    if(!s.allianceReadyAt||Array.isArray(s.allianceReadyAt)||Object.keys(s.allianceReadyAt).length!==aiFactions(s).length||!aiFactions(s).every(f=>finite(s.allianceReadyAt[f])))throw Error('结盟冷却数据无效');
    if(s.version<16&&s.allianceExpiresAt===undefined)s.allianceExpiresAt=Object.fromEntries(s.alliances.map(pair=>[allianceKey(...pair),s.time+CONFIG.allianceDuration]));
    const allianceKeys=s.alliances.map(pair=>allianceKey(...pair));
    if(!s.allianceExpiresAt||typeof s.allianceExpiresAt!=='object'||Array.isArray(s.allianceExpiresAt)||new Set(allianceKeys).size!==allianceKeys.length||Object.keys(s.allianceExpiresAt).length!==allianceKeys.length||!allianceKeys.every(key=>Object.hasOwn(s.allianceExpiresAt,key)&&finite(s.allianceExpiresAt[key])))throw Error('联盟到期时间无效');
    for(const c of s.cities)demobilizeGarrison(s,c,false);
    if(s.version===1){for(const c of s.cities)c.rate/=3;}for(const h of s.heroes)h.troopLimit=Math.min(h.troopLimit,CONFIG.defaultTroopLimit);s.scenario=scenario;s.version=CONFIG.version;return s;}
  function validateArmyOfficers(s){
    const ids=new Set(),assigned=new Set();
    for(const a of s.armies){
      if(a.fieldTarget!==undefined&&(typeof a.fieldTarget!=='string'||a.fieldTarget===a.id))throw Error('野战目标无效');
      if(a.redirectMark!==undefined&&(!object(a.redirectMark)||!exactKeys(a.redirectMark,['skillId','ruleId','speed','woundedRatio'])||typeof a.redirectMark.skillId!=='string'||typeof a.redirectMark.ruleId!=='string'||!Number.isFinite(a.redirectMark.speed)||a.redirectMark.speed<=0||a.redirectMark.speed>3||!Number.isFinite(a.redirectMark.woundedRatio)||a.redirectMark.woundedRatio<=0||a.redirectMark.woundedRatio>1))throw Error('改向标记无效');
      if(a.fieldJoinedAt!==undefined&&(!Number.isFinite(a.fieldJoinedAt)||a.fieldJoinedAt<0||a.fieldJoinedAt>s.time))throw Error('入战时间无效');
    }
    for(const a of s.armies){
      if(typeof a.id!=='string'||!a.id||ids.has(a.id))throw Error('军队编号无效');ids.add(a.id);
      if(s.version<5&&a.deputies===undefined)a.deputies=[];
      if(!Array.isArray(a.deputies)||a.deputies.some(id=>typeof id!=='string'||!id)||(a.deputies.length&&!a.hero))throw Error('副将数据无效');
      if(a.cargo!==undefined){const c=a.cargo;if(!exactKeys(c,['grain','passengers'])||!a.hero||a.overflowReturn||!Number.isFinite(c.grain)||c.grain<0||!Array.isArray(c.passengers)||c.passengers.some(id=>typeof id!=='string'||!id))throw Error('随军运载数据无效');}
      for(const id of [a.hero,...a.deputies,...(a.cargo?.passengers??[])].filter(id=>id!==null&&id!==undefined)){
        const h=s.heroes.find(h=>h.id===id);
        if(assigned.has(id)||!h||h.owner!==a.owner||h.city!==null||h.transfer||h.army!==a.id)throw Error('随军武将状态无效');
        assigned.add(id);
      }
    }
    for(const h of s.heroes)if(h.army&&!assigned.has(h.id))throw Error('随军武将未列入军队');
  }
  function validateTransfers(s){for(const h of s.heroes){if(h.transfer===undefined)h.transfer=null;const t=h.transfer;if(t===null)continue;
    if(typeof t!=='object'||!h.owner||h.city!==null||h.army!==null||!Array.isArray(t.route)||t.route.length<2||t.route.length>s.cities.length||new Set(t.route).size!==t.route.length||!Number.isInteger(t.leg)||t.leg<0||t.leg>=t.route.length-1||typeof t.progress!=='number'||!Number.isFinite(t.progress)||t.progress<0||t.progress>=1||typeof t.returning!=='boolean'||t.destination!==t.route[t.route.length-1]||t.route.some((id,i)=>!city(s,id)||(i>0&&!linked(t.route[i-1],id,s))))throw Error('武将调遣数据无效');
  }}
  // Independent national-scenario roster runtime. Demo createGame/tick/recruit never opt in.
  // Its schema/version is separate from the playable v20 battle save.
  const ROSTER_MONTH_SECONDS=100;
  function rosterDate(s){return calendarDate(s.time,s.startYear,s.startMonth);}
  function rosterDue(s,year,month){return Math.max(0,(year*12+month-1-(s.startYear*12+s.startMonth-1))*ROSTER_MONTH_SECONDS);}
  function createScenarioRoster(def,cityOwners=def?.cityOwners??{},exceptions={},seed=Date.now()>>>0){
    if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('登场随机种子无效');
    const random={rngState:seed};
    if(def&&def.heroes===undefined&&Array.isArray(def.factions)){
      const shared=typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances;
      def={...def,heroes:shared.buildRoster({year:def.year,month:def.month,exclude:def.excludeHeroes??[],overrides:def.heroOverrides??{},factions:def.factions.map(f=>f.name)})};
    }
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!object(def)||!Number.isSafeInteger(def.year)||def.year<1||!Number.isInteger(def.month)||def.month<1||def.month>12||!Array.isArray(def.heroes)||!Array.isArray(def.factions)||!object(cityOwners)||!object(exceptions))throw Error('剧本登场配置无效');
    const s={kind:'scenario-roster',version:1,scenarioId:def.id,startYear:def.year,startMonth:def.month,time:0,ended:false,
      factions:def.factions.map(f=>f.id||f.name),cities:WORLD.cities.filter(c=>c.kind!=='pass').map(c=>({id:c.id,name:c.name,owner:cityOwners[c.id]??null})),heroes:[]};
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
        if(!Number.isSafeInteger(year)||year<1||!Number.isInteger(month)||month<1||month>12||!s.cities.some(c=>c.id===location))throw Error(`登场年份或城市无效：${base.name}`);
        availableAt=rosterDue(s,year,month);status=availableAt<=0?'available':'pending';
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
    initializeDiplomacy(s,def.diplomacy);initializeRulers(s,{mode:def.rulerMode??'historical',leaders:Object.fromEntries(def.factions.map(f=>[f.id||f.name,f.leaderId??null]))});return validateScenarioRoster(s);
  }
  function validateScenarioRoster(s){
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x),int=x=>Number.isSafeInteger(x)&&x>=1;
    if(!object(s)||s.kind!=='scenario-roster'||s.version!==1||typeof s.scenarioId!=='string'||!s.scenarioId||!int(s.startYear)||!int(s.startMonth)||s.startMonth>12||!Number.isFinite(s.time)||s.time<0||s.time>Number.MAX_SAFE_INTEGER||typeof s.ended!=='boolean')throw Error('登场存档格式无效');
    if(!Array.isArray(s.factions)||!s.factions.length||s.factions.some(f=>typeof f!=='string'||!f)||new Set(s.factions).size!==s.factions.length||!Array.isArray(s.cities)||!s.cities.length||new Set(s.cities.map(c=>c?.id)).size!==s.cities.length||!Array.isArray(s.heroes)||!s.heroes.length||new Set(s.heroes.map(h=>h?.id)).size!==s.heroes.length)throw Error('登场名册或城市重复/缺失');
    for(const c of s.cities)if(!object(c)||!WORLD.byId[c.id]||WORLD.byId[c.id].kind==='pass'||c.name!==WORLD.byId[c.id].name||(c.owner!==null&&!s.factions.includes(c.owner)))throw Error('登场城市归属无效');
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

  const api={createWorldGame,factionsFor,playerFaction,aiFactions,canGovern,aiAllianceEvaluation,aiOffenseChance,alliancePartnerCount,canInitiateAlliance,pendingAllianceOffers,proposeAlliance,respondAllianceOffer,aiProposeAlliance,recordFactionAttack,recordTreatyRelation,diplomacyGiftQuote,giveDiplomacyGift,recordDiplomacyVictory,cityRecoveryFactor,factionTechnologies,listDepartureCouncils,quoteDepartureCouncils,skillCooldownDuration,normalMissChance,normalBlockChance,rulerCatalogue:CATALOGUE.rulers,hasOfficerStatus,applyOfficerStatus,officerDepartureQuote,forceOfficerDeparture,calendarDate,combatPairStats,councilCapacity,councilAssignments,syncSkillStatuses,applySortieStatus,initializeRulers,validateRulers,factionRuler,factionPersonality,factionPolicy,setFactionRuler,rulerAllowsOffense,aiAttackRequirement,aiProjectedAttackRequirement,aiTargetDefenseFactor,aiTargetValue,unitCatalogue:UNITS,technologyCatalogue:TECHNOLOGY_CATALOGUE,initializeDiplomacy,validateDiplomacy,factionAffinity,changeFactionAffinity,applyFactionRelationEffect,applyTechnologyDiplomacy,factionAllianceQuote,factionAllianceChance,betrayalChance,factionAttackWeight,rollFactionBetrayals,quoteSkill,listSkillActions,listSkillTargets,applyCouncilStatus,isArmyVisible,healWounded,troopBaseDamage,createScenarioRoster,validateScenarioRoster,tickScenarioRoster,rosterDate,scenarioRecruitQuote,scenarioRecruitableHeroes,recruitScenarioHero,cityMaxDurability,cityMoneyCapacity,attachmentEffects,moneyProduction,factionMoney,factionMoneyProduction,TECHNOLOGIES,technologyBonus,researchQuote,startResearch,aiDefensePlan,aiSafePlan,aiAttachment,aiCanSupplyOffense,aiSupplyTransport,aiHarassment,aiOpportunityStrike,aiInterceptColumns,aiOperationLimit,armyRoute,armyDestination,armyGathering,cityGrainCapacity,allianceDurationRemaining,publicSupportProductionFactor,publicSupportRate,multiRoadSiegeRoads,siegeArmyBonus,siegeArmyWear,siegeCounterattackFactor,cityRecruitLimit,cityCapacity,recruitmentCeiling,campGrainRate,campSupplyCity,campSupply,setCamp,allianceRemaining,changeMorale,applyNamedStatus,statusEntries,statusNames,hasStatus,dealTroopLoss,changePublicSupport,allianceEnvoys,allianceChance,cityGovernor,economicPolitics,appointGovernor,heroEffectiveStats,injuryChance,injurySource,injuryFrame,injuryContact,injuryDamage,settleInjuries,aiOfficerRole,aiOfficerFacts,aiCanLeadSortie,aiOfficerCandidates,aiGovernor,aiAppointGovernors,aiGovernancePlan,aiStationPlan,stationedProfile,aiResearch,aiExpeditionPlan,heroSkills,skillAvailability,castSkill,supportTargets,previewSupport,canDispatchTo,recruitTokenRate,recruitmentChance,recruitEnvoys,recruitQuote,attemptRecruit,aiRecruit,armyTravelTime,quoteSupplyTransport,dispatchSupplyTransport,supplyTransportPosition,applyStatus,moraleFloor,CONFIG,FACTIONS,CITY_DATA,ROADS,roadsFor,isPass,createGame,city,linked,allied,localHeroes,friendlyRoute,roadDistance,travelTime,routeDistance,transferHero,transferPosition,transferRemaining,armyCombatStats,moraleMultiplier,modifiers,cityDefense,gapCriticalChance,criticalChance,defensePenetration,politicalEffects,cityPolitics,siegeWear,wallRepairRate,recruitmentRate,troopLimit,expeditionTroops,previewExpedition,expeditionGrain,skillEffects,skillValue,factionGrain,grainProduction,factionGrainProduction,losses,send,recruit,alliance,tick,validate};if(typeof module!=='undefined')module.exports=api;root.GameEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
