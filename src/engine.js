(function (root) {
  'use strict';
  const UNITS=typeof module!=='undefined'?require('./units.js'):root.UnitCatalogue;
  const PERSISTED_UNITS=UNITS.persisted;
  const CONFIG = { version: 22, injuryMightPenalty: .25, injuryCommandPenalty: .15, defeatReturnMinimum: 1, defeatReturnHomelessDelay: 30, defeatExileWindow: 600, cityProductionPace: .75, moneyProductionPace: .72, initialMoneyPerSoldier: .5, marchMoneyPerSoldier: UNITS.defaults.marchMoneyPerSoldier, cityRecruitLimits: {small:1000,medium:1200,large:1400}, cityCapacityFactor: 1.5, passCapacity: 1200, campGrainPerSoldier: .003, woundedRatio: .35, restInterval: 6, woundedRecoveryRatio: .05, allianceCooldown: 90, allianceDuration: 150, allianceInitiationLimit: 3, allianceOfferLifetime: 60, aiAllianceStartAt: 60, allianceBaseChance: .3, allianceAffinityRates: [.007,.008,.009,.01], betrayalInterval: 30, warAffinityLoss: 2, betrayalNeutralChance: .10, betrayalHostileChance: .30, betrayalFriendlyChance: .05, allianceIntelligenceRates: [.002,.005,.01], allianceMaxChance: .98, defaultTroopLimit: 400, initialGrain: 3000, grainPerSoldier: UNITS.defaults.grainPerSoldier, arrivalGrainPerPerson: 2, arrivalMoneyPerPerson: 2, grainCapacityPerRecruit: 5, passGrainCapacity: 12000, recovery: 45, travelSpeed: 6, recruitmentPace: 1, battleDamagePace: .75, battleInterval: 1, recruitmentInterval: 70, aiRecruitmentInterval: 60, maxRecruitTokens: 5, calendarMonthSeconds: 100, cityMoraleRecoveryInterval: 5, aiInterval: 9, aiOfficerInterval: 7, aiCommanderMilitary: 50, aiCommanderSupportMilitary: 65, aiGovernorSortieMilitary: 75, aiOfficerThreatWindow: 60, aiOfficerCooldown: 90, aiParallelOperationCities: 8, aiMaximumOperations: 4, aiAssaultColumnMinimum: 150, aiSortieTroopRatio: .7, aiOverwhelmingRatio: 1.5, aiHopelessOperationRatio: .65, aiDominantAllianceRatio: 1.2, siegeWearPerRound: 1.4, surroundSplashDamage: .3, surroundSplashMinimum: .2, multiRoadSiegeMinimum: 150, multiRoadSiegeDamage: .05, multiRoadSiegeSupport: .1, criticalDamageMultiplier: 1.4, criticalDamageBonus: 0, publicSupportCaptureLoss: 10, publicSupportSiegeLoss: .4, publicSupportDamagedLoss: .5, publicSupportRecovery: .1, wallRepairPerSecond: .25 };
  CONFIG.allianceInitiationLimit=2;
  const FACTIONS = { shu: {name:'蜀',leader:'刘备',color:'#427568'}, wei:{name:'魏',leader:'曹操',color:'#536c91'}, wu:{name:'吴',leader:'孙权',color:'#b2634a'} };
  const SKILLS=typeof module!=='undefined'?require('./skills.js'):root.SkillCatalogue;
  const EFFECTS=typeof module!=='undefined'?require('./effects.js'):root.SkillEffects;
  const EQUIPMENT=typeof module!=='undefined'?require('./equipment.js'):root.Equipment;
  const EQUIPMENT_DATA=typeof module!=='undefined'?require('./equipment-data.js'):root.EquipmentData;
  const equipmentCatalogue=EQUIPMENT.createCatalogue([...EQUIPMENT_DATA.items,...(EQUIPMENT_DATA.legacyItems??[])],SKILLS.registry);
  const terrainFullSkills=Object.values(SKILLS.registry.byHook.movement??{}).some(rules=>rules.some(rule=>rule.effects.some(effect=>effect.stat==='terrainFullImmunity')));
  const terrainFullExternalEquipment=Object.values(equipmentCatalogue.byId).some(item=>[item,...(Array.isArray(item.exclusive)?item.exclusive:item.exclusive?[item.exclusive]:[])].some(branch=>branch.modifiers.some(rule=>rule.hook==='movement'&&rule.stat==='terrainFullImmunity'&&!['commander','officer'].includes(rule.scope))));
  function equipmentInventory(s,owner){
    if(!s||!Object.hasOwn(factionsFor(s),owner))throw Error('势力无效');
    EQUIPMENT.validateInventory(s.equipmentInventory,factionsFor(s),equipmentCatalogue);
    return [...s.equipmentInventory[owner]];
  }
  function changeHeroEquipment(s,owner,heroId,slot,id){
    if(!s||!Object.hasOwn(factionsFor(s),owner))throw Error('势力无效');
    const hero=s.heroes?.find(h=>h.id===heroId);
    if(!hero||hero.owner!==owner)throw Error('武将不属于该势力');
    EQUIPMENT.validateInventory(s.equipmentInventory,factionsFor(s),equipmentCatalogue);
    return EQUIPMENT.equip(hero,slot,id,equipmentCatalogue,s);
  }
  EQUIPMENT.validateRuntimeCatalogue(equipmentCatalogue,SKILLS.registry);
  const equipmentHasGrants=Object.values(equipmentCatalogue.byId).some(item=>item.skills.length||(Array.isArray(item.exclusive)?item.exclusive:[item.exclusive]).some(branch=>branch?.skills.length));
  const equipmentHasModifiers=Object.values(equipmentCatalogue.byId).some(item=>[item,...(Array.isArray(item.exclusive)?item.exclusive:item.exclusive?[item.exclusive]:[])].some(branch=>branch.modifiers.length));
  function equipmentModifiers(hero,hook){return equipmentHasModifiers&&hero?.equipment?EQUIPMENT.modifiers(hero,hook,equipmentCatalogue):[];}
  function equipmentDeparture(hero){return hero?.equipment?EQUIPMENT.departure(hero,equipmentCatalogue):{};}
  const equipmentHasEventGrants=Object.values(equipmentCatalogue.byId).some(item=>[item,...(Array.isArray(item.exclusive)?item.exclusive:item.exclusive?[item.exclusive]:[])].some(branch=>branch.events.length||branch.skills.some(id=>SKILLS.registry.byId[id].rules.some(rule=>rule.hook==='battleEnter'))));
  function equipmentEventGrants(hero){return equipmentHasEventGrants&&hero?.equipment?[...EQUIPMENT.grantedSkills(hero,equipmentCatalogue).filter(g=>SKILLS.registry.byId[g.skillId].rules.some(rule=>rule.hook==='battleEnter')),...EQUIPMENT.events(hero,equipmentCatalogue)]:[];}
  function equipmentGrantValid(s,heroId,grant){const h=s.heroes.find(x=>x.id===heroId);return !!h&&!SKILLS.registry.bindings[heroId]?.includes(grant?.skillId)&&equipmentEventGrants(h).some(g=>g.equipmentId===grant?.equipmentId&&g.skillId===grant?.skillId);}
  function equipmentEventRule(s,heroId,grant){const h=s.heroes.find(x=>x.id===heroId);return equipmentEventGrants(h).find(g=>g.equipmentId===grant?.equipmentId&&g.skillId===grant?.skillId&&g.ruleId===grant?.ruleId)?.rule;}
  function equipmentEnhanceEffect(s,heroId,skillId,ruleId,index,effect){const h=s.heroes.find(x=>x.id===heroId);return h?.equipment?EQUIPMENT.enhanceEffect(h,skillId,ruleId,index,effect,equipmentCatalogue):effect;}
  const WORLD = typeof module!=='undefined' ? require('./world-map.js') : root.WorldMap;
  const ENGINE_MAP=typeof module!=='undefined'?require('./engine-map.js'):root.EngineMap;
  const ENGINE_TECHNOLOGY=typeof module!=='undefined'?require('./engine-technology.js'):root.EngineTechnology;
  const AI_OFFICERS=typeof module!=='undefined'?require('./engine-ai-officers.js'):root.EngineAiOfficers;
  const AI_TARGETING=typeof module!=='undefined'?require('./engine-ai-targeting.js'):root.EngineAiTargeting;
  const AI_OPERATIONS=typeof module!=='undefined'?require('./engine-ai-operations.js'):root.EngineAiOperations;
  const AI_CASTING=typeof module!=='undefined'?require('./engine-ai-casting.js'):root.EngineAiCasting;
  const ROSTER=typeof module!=='undefined'?require('./engine-roster.js'):root.EngineRoster;
  const SUPPLY_TRANSPORT=typeof module!=='undefined'?require('./engine-supply-transport.js'):root.EngineSupplyTransport;
  const FACTION_EVENTS=typeof module!=='undefined'?require('./engine-faction-events.js'):root.EngineFactionEvents;
  const DIPLOMACY=typeof module!=='undefined'?require('./engine-diplomacy.js'):root.EngineDiplomacy;
  const SKILL_EVENTS=typeof module!=='undefined'?require('./engine-skill-events.js'):root.EngineSkillEvents;
  const TRANSFERS=typeof module!=='undefined'?require('./engine-transfers.js'):root.EngineTransfers;
  const PRODUCTION=typeof module!=='undefined'?require('./engine-production.js'):root.EngineProduction;
  const COMBAT=typeof module!=='undefined'?require('./engine-combat.js'):root.EngineCombat;
  const BATTLE_EVENTS=typeof module!=='undefined'?require('./engine-battle-events.js'):root.EngineBattleEvents;
  const ACTIONS=typeof module!=='undefined'?require('./engine-actions.js'):root.EngineActions;
  const FIELD_DUEL=typeof module!=='undefined'?require('./engine-field-duel.js'):root.EngineFieldDuel;
  const CLASSIC_CITY_DATA = [
    ['hanzhong','汉中',180,135,'wei',680],['changan','长安',435,90,'wei',900],['wan','宛城',685,185,'wei',650],
    ['shangyong','上庸',355,265,'shu',650],['xiangyang','襄阳',540,350,'wei',750],['jiangxia','江夏',805,365,'wu',620],
    ['yongan','永安',170,445,'shu',800],['jiangling','江陵',430,480,'shu',1050],['changsha','长沙',635,585,'wu',700],['chai','柴桑',865,575,'wu',850]
  ].map(([id,name,x,y,owner,troops])=>[id,name,x,y,owner,troops,WORLD.byId[id].defense,WORLD.byId[id].rate]);
  const CLASSIC_ROADS = [['hanzhong','changan'],['hanzhong','shangyong'],['changan','wan'],['changan','shangyong'],['wan','xiangyang'],['wan','jiangxia'],['shangyong','xiangyang'],['shangyong','yongan'],['yongan','jiangling'],['jiangling','xiangyang'],['xiangyang','jiangxia'],['jiangling','changsha'],['jiangxia','chai'],['changsha','chai']];
  const CITY_DATA = [...CLASSIC_CITY_DATA.map(([id,name,x,y,...rest])=>[id,name,500+(x-500)*1.1,360+(y-360)*1.1,...rest]),['wuguan','武关',566,115.25,'wei',300,WORLD.byId.wuguan.defense,0]];
  const ROADS = [...CLASSIC_ROADS.filter(([a,b])=>!(a==='changan'&&b==='wan')),['changan','wuguan'],['wuguan','wan']];
  const roadsFor=s=>{
    const map=ENGINE_MAP.forState(s);
    if(map.id!==ENGINE_MAP.defaultId)return map.roadPairs;
    return s?.scenario==='world'?WORLD.roads:s&&s.scenario!=='passes'?CLASSIC_ROADS:ROADS;
  };
  const factionsFor=s=>s?.factionDefinitions??FACTIONS;
  const playerFaction=s=>s?.observer?null:(s?.player??'shu');
  const aiFactions=s=>Object.keys(factionsFor(s)).filter(f=>f!==playerFaction(s));
  const isPass=c=>ENGINE_MAP.siteOf(c)?.kind==='pass';
  // 后方节点是不可攻占的抽象后方：军队不能进出或途经，只参与生产与运输。
  const isRear=c=>ENGINE_MAP.siteOf(c)?.kind==='rear';
  // 城市的州属只由地图数据绑定（如扬州=yang），战局状态里不另存一份。
  const cityRegion=target=>target&&typeof target==='object'?ENGINE_MAP.siteOf(target)?.region:WORLD.byId[target]?.region;
  // 地图规则档明确声明的据点能力优先于全国战局的默认推断。
  const siteRulesOf=c=>ENGINE_MAP.siteOf(c)?.rules??null;
  const siteKindOf=c=>ENGINE_MAP.siteOf(c)?.kind??null;
  const canAppointGovernor=c=>{const rules=siteRulesOf(c);return rules?rules.canAppointGovernor===true:!isPass(c);};
  const canPublicSupport=c=>{const rules=siteRulesOf(c);return rules?rules.hasPublicSupport===true:true;};
  const hasFortification=c=>{const rules=siteRulesOf(c);return rules?rules.hasFortification===true:true;};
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
  const COALITION_DURATION=TECHNOLOGY_CATALOGUE.find('han_coalition')?.effects?.allianceDuration;
  // 州郡合讨的对黄攻势意愿倍率同样只写在目录，注入外交模块；京师告急等功业的同类倍率取较大值。
  const COALITION_WILLINGNESS=TECHNOLOGY_CATALOGUE.find('han_coalition')?.effects?.attackWillingness??1;
  // 旧档可能分别按最初 300、后来 450 与 600 秒写入，校验这些历史时长都继续放行。
  const LEGACY_COALITION_DURATIONS=[300,450,600];
  const HAN_FACTIONS_WINDOW=TECHNOLOGY_CATALOGUE.find('han_factions')?.effects?.benefitDuration;
  // 刘焉「筑城高垒」：守城战斗减伤与失效条件都只写在目录，引擎只按 completed 判定。
  const LIUYAN_WALLS=TECHNOLOGY_CATALOGUE.find('ly_buildWalls')?.effects??{};
  // 守城免伤有两处来源，数值都只写在目录：刘焉「筑城高垒」是永久减免并在本势力达成扫清州境后失效，
  // 何进「京师告急」只在达成后的窗口内生效，窗口起点与时长由 technologyBonus 按目录 windowEffects 判定。
  const siegeDefenseReduction=(s,owner)=>{
    let value=0;
    if(LIUYAN_WALLS.defenseReduction>0&&s.factionTechnologyProfiles?.[owner]==='liuyan'&&hasFactionTechnology(s,owner,'ly_buildWalls')&&(!LIUYAN_WALLS.untilCompleted||!hasFactionTechnology(s,owner,LIUYAN_WALLS.untilCompleted)))value+=LIUYAN_WALLS.defenseReduction;
    if(s.factionTechnologyProfiles?.[owner]==='hanCourt')value+=technologyBonus(s,owner,'defenseReduction');
    return value;
  };
  function siteSiegeDefenseDamageFactor(s,owner,siteId,ignore=0){
    const map=ENGINE_MAP.forState(s);if(typeof map.siegeDamageReduction!=='function')return 1;
    const base=map.siegeDamageReduction(siteId),remaining=1-base,bonus=technologyBonus(s,owner,`siteSiegeDefenseReduction:${siteId}`);
    if(remaining<=0)return 1;
    return (1-Math.max(0,Math.min(1,base+Math.max(0,bonus)-Math.max(0,ignore))))/remaining;
  }
  // 西军入援的增援加速只作用于解围，窗口仍按旧档字段 dzReliefAt 判定，数值写在目录。
  const DONGZHUO_RELIEF_SPEED=TECHNOLOGY_CATALOGUE.find('dz_relief')?.effects?.friendlyReinforcementSpeed??0;
  // 触发那支援军的永久普攻加成同样只写在目录（dz_relief.effects.reliefArmyAttack），
  // 落在 army.dzReliefAttack 这个可选布尔标记上，随部队覆灭或解散一起消失。
  const DONGZHUO_RELIEF_ATTACK=TECHNOLOGY_CATALOGUE.find('dz_relief')?.effects?.reliefArmyAttack??0;
  // 厚赏养士的新军普攻加成只写在目录（dz_rewards.effects.dispatchAttack），184／190 两棵树数值同步；
  // 标记落在可选布尔 army.dzRewardAttack 上，随部队覆灭或解散一起消失。
  const DONGZHUO_DISPATCH_ATTACK=TECHNOLOGY_CATALOGUE.find('dz_rewards')?.effects?.dispatchAttack??0;
  // 并州雄武不再给单支部队挂军旗：数值只写在目录（dy_might.effects.dispatchAttack／dispatchTakenReduction），
  // 达成后每支新出征的部队把标记落在可选布尔 army.bingzhouMight 上，随部队覆灭或解散一起消失。
  const BINGZHOU_MIGHT=TECHNOLOGY_CATALOGUE.find('dy_might')?.effects??{};
  const BINGZHOU_MIGHT_ATTACK=BINGZHOU_MIGHT.dispatchAttack??0;
  const BINGZHOU_MIGHT_TAKEN=BINGZHOU_MIGHT.dispatchTakenReduction??0;
  // 江淮破贼的新军普攻加成与600秒窗口都只写在目录（effects.attackWindow／windowEffects.duration），
  // 窗口时间戳仍按旧档字段 sjTwoAt 判定；对黄巾的出兵概率加算由 windowEffects.effects 走 technologyBonus。
  const SUNJIAN_RAID_TECH=TECHNOLOGY_CATALOGUE.find('sj_twoCities');
  const SUNJIAN_RAID_ATTACK=SUNJIAN_RAID_TECH?.effects?.attackWindow??0;
  const SUNJIAN_RAID_WINDOW=SUNJIAN_RAID_TECH?.windowEffects?.duration??0;
  // 先登陷阵的攻城普攻加成同样只写在目录（sj_xiandeng.effects.siegeAssault），184／190 两棵树数值同步。
  const SUNJIAN_SIEGE_ASSAULT=TECHNOLOGY_CATALOGUE.find('sj_xiandeng')?.effects?.siegeAssault??0;
  // 百战之师的胜场上限与开启士气窗口的胜场同样只写在目录，校验与推导共用一份数字。
  const SUNJIAN_VETERAN=TECHNOLOGY_CATALOGUE.find('sj_veterans')?.effects??{};
  function initialResearch(s){return Object.fromEntries(Object.keys(factionsFor(s)).map(f=>[f,{completed:[],active:null}]));}
  const RUNTIME_FACTION_PROFILES=Object.freeze(['hanCourt','yellowTurbans','youzhou','liuyan','liangzhou','xiliang','bingzhou','sunjian','jiufaShu','jiufaWei']);
  const COALITION_190='coalition-190';
  function scenarioIdOf(s){return s?.scenario==='map'&&s.mapId==='jiufa'?'jiufa-253':s?.scenario==='world'?(s.startYear===190?COALITION_190:s.startYear===184?'yellow-turbans-184':null):null;}
  const technology=ENGINE_TECHNOLOGY({TECHNOLOGY_CATALOGUE,RUNTIME_FACTION_PROFILES,scenarioIdOf,city,isRear});
  const {factionTechnologies,technologyEffects,technologyBonus,siteCapacityBonus,technologyOriginBonus,recordChanganApproach,changanSiegeBonus,rearMobilizationFactor,roadDisruption,roadDisruptionActive}=technology;
  const CHANGAN_REASSAULT=TECHNOLOGY_CATALOGUE.find('jf_shu_changan_lull');
  const HELUO_MOBILIZATION=TECHNOLOGY_CATALOGUE.find('jf_wei_heluo_mobilization');
  const GUANDONG_LEVIES=TECHNOLOGY_CATALOGUE.find('jf_wei_guandong_levies');
  const CHANGAN_VICTORY=TECHNOLOGY_CATALOGUE.find('jf_shu_changan_secured');
  function isGuandongDeparture(a){
    const {from,via}=GUANDONG_LEVIES.effects.reinforcements;
    return a.jiufaGuandongWave!==undefined&&a.from===from&&a.to===via;
  }
  function changanReassault(s,source,target){
    if(s?.mapId!=='jiufa'||source?.owner!=='shu'||target?.id!==CHANGAN_REASSAULT.trigger.site||target.owner!==CHANGAN_REASSAULT.trigger.sourceOwner)return null;
    const rule=CHANGAN_REASSAULT.effects.reassault;
    return rule.from.includes(source.id)&&(s.research.shu.changanReassaultUsed??0)<rule.maximum&&eventWindow(s,'shu',CHANGAN_REASSAULT.id)?rule:null;
  }
  function eventTechActive(s,owner,id){const t=factionTechnologies(s,owner).find(t=>t.id===id&&t.acquisition==='event');return !!t&&(!t.trigger?.requiresRouteEnabled||s.jiufaRouteEnabled===true)&&!researchChoiceReason(s,owner,{researchGate:{chosenOption:t.trigger?.chosenOption}});}
  // 定时一次性功业的触发时刻只由目录声明：scenarioSeconds 读 trigger.seconds；scenarioCalendar 与
  // firstSiteAttack 读 trigger.year/month 再按本局开局纪年换算（换算唯一入口是 engine-roster.js 的 rosterDue），
  // 后者只把该日期作为最早可触发时刻；afterTechSeconds 以 trigger.owner（缺省为本势力）另一条功业的 eventAt 为起点，
  // 来源未授予时不触发，也不允许导入孤立的已完成后置功业，
  // 因此改开局年份不会把日期型功业错位。无法解析的声明返回 Infinity，等于本局不触发。
  function eventTriggerSeconds(s,t,owner){
    const g=t?.trigger;
    if(g?.type==='jiufaBranchLossOrSelected'){
      if(s?.mapId!=='jiufa'||owner!=='shu'||typeof g.site!=='string'||typeof g.lossTech!=='string'||!Number.isFinite(g.seconds)||g.seconds<0)return Infinity;
      const gate=g.chosenOption,choiceOwner=gate?.owner??owner,choice=s.research?.[choiceOwner];
      if(typeof gate?.tech!=='string'||typeof gate.option!=='string'||choice?.eventChoices?.[gate.tech]!==gate.option||!choice.completed?.includes(gate.tech))return Infinity;
      const eligibility=s.jiufaBranchLossEligibility?.[g.site];
      const at=eligibility===false?choice.eventAt?.[gate.tech]:eligibility===true&&s.research?.[owner]?.completed?.includes(g.lossTech)?s.research[owner].eventAt?.[g.lossTech]:undefined;
      return Number.isFinite(at)?at+(eligibility===true?g.seconds:0):Infinity;
    }
    const after=g?.afterTech??(['afterTechSeconds','jiufaCampaignStandDown'].includes(g?.type)?g:null);
    if(after){
      if(typeof after.tech!=='string'||!after.tech||!Number.isFinite(after.seconds)||after.seconds<0)return Infinity;
      const record=s?.research?.[after.owner??owner];
      const at=record?.completed?.includes(after.tech)?record.eventAt?.[after.tech]:undefined;
      return Number.isFinite(at)?at+after.seconds:Infinity;
    }
    if(g?.type==='scenarioSeconds')return Number.isFinite(g.seconds)?g.seconds:Infinity;
    if(['scenarioCalendar','firstSiteAttack','firstOffensiveDispatch','jiufaCoup'].includes(g?.type)&&Number.isSafeInteger(g.year)&&Number.isInteger(g.month)&&g.month>=1&&g.month<=12&&Number.isSafeInteger(s?.startYear)&&Number.isInteger(s?.startMonth)){
      const due=rosterDue(s,g.year,g.month);
      return Number.isFinite(due)?due:Infinity;
    }

    return Infinity;
  }
  // 研究解锁闸门由目录声明：siteOwner 检查单一归属，siteOwners 要求列出的归属全部满足。
  // calendar 按本局开局纪年换算成最早可开始时刻（换算唯一入口仍是 engine-roster.js 的 rosterDue，与日期型功业同一口径）；
  // ownedSite 要求该据点当前属于正在立项的势力，归属每次立项现读，与「汉中议粮」的 requiresOwnedSite 同一判法。
  // 只在立项那一刻判定：不写存档字段、不改 validate 语义，已立项或已完成的研究不因城门关闭而回退。
  // 无法解析的声明一律返回拒绝原因（含拼错的键），不静默放行；无该字段的研究恒为空串。
  function researchChoiceReason(s,owner,t){
    const gate=t?.researchGate?.chosenOption;
    if(gate===undefined)return '';
    if(!relationObject(gate)||!exactKeys(gate,gate.owner===undefined?['tech','option']:['owner','tech','option'])||
        typeof gate.tech!=='string'||typeof gate.option!=='string'||(gate.owner!==undefined&&(typeof gate.owner!=='string'||!Object.hasOwn(factionsFor(s),gate.owner))))return '解锁条件无效';
    const choiceOwner=gate.owner??owner;
    const event=factionTechnologies(s,choiceOwner).find(row=>row.id===gate.tech&&row.acquisition==='event');
    const option=event?.choice?.options.find(row=>row.id===gate.option);
    if(!option)return '解锁条件无效';
    const r=s.research?.[choiceOwner];
    if(!r?.completed.includes(event.id)||r.eventChoices?.[event.id]!==option.id)return `须在「${event.name}」中择定「${option.label}」`;
    return '';
  }
  function researchGateReason(s,owner,t){
    const g=t?.researchGate;if(!g)return '';
    if(typeof g!=='object'||Array.isArray(g)||Object.keys(g).some(key=>!['calendar','ownedSite','anyOwnedSite','siteOwner','siteOwners','completedEvent','chosenOption'].includes(key)))return '解锁条件无效';
    const c=g.calendar;
    if(c!==undefined){
      if(typeof c!=='object'||c===null||!(Number.isSafeInteger(c.year)&&Number.isInteger(c.month)&&c.month>=1&&c.month<=12&&Number.isSafeInteger(s?.startYear)&&Number.isInteger(s?.startMonth)))return '解锁条件无效';
      const due=rosterDue(s,c.year,c.month);
      if(!Number.isFinite(due))return '解锁条件无效';
      if(s.time+1e-9<due)return `须到${c.year}年${c.month}月才可研究`;
    }
    if(g.ownedSite!==undefined){
      if(typeof g.ownedSite!=='string'||!g.ownedSite)return '解锁条件无效';
      const site=city(s,g.ownedSite);
      if(!site)return '解锁条件无效';
      if(site.owner!==owner)return `须本方控制${site.name}`;
    }
    if(g.anyOwnedSite!==undefined){
      const ids=g.anyOwnedSite;
      if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!city(s,id)))return '解锁条件无效';
      const sites=ids.map(id=>city(s,id));
      if(!sites.some(site=>site.owner===owner))return `须本方控制${sites.map(site=>site.name).join('或')}至少一处`;
    }
    const siteOwners=g.siteOwners;
    if(siteOwners!==undefined&&(!Array.isArray(siteOwners)||!siteOwners.length))return '解锁条件无效';
    for(const required of [...(g.siteOwner===undefined?[]:[g.siteOwner]),...(siteOwners??[])]){
      const factions=factionsFor(s);
      const held=required?.heldSeconds;
      const keys=held===undefined?['site','owner']:['site','owner','heldSeconds'];
      if(!exactKeys(required,keys)||(held!==undefined&&(!Number.isFinite(held)||held<=0))||typeof required.site!=='string'||typeof required.owner!=='string'||!Object.hasOwn(factions,required.owner))return '解锁条件无效';
      const site=city(s,required.site);
      if(!site)return '解锁条件无效';
      if(site.owner!==required.owner)return `须${factions[required.owner].name}控制${site.name}`;
      if(held!==undefined&&(!Number.isFinite(site.jiufaShuControlSince)||s.time-site.jiufaShuControlSince+1e-9<held))return `须${factions[required.owner].name}连续控制${site.name}满${held}游戏秒`;
    }
    if(g.completedEvent!==undefined){
      const e=g.completedEvent;
      if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).some(key=>!['owner','tech','name'].includes(key))||typeof e.owner!=='string'||typeof e.tech!=='string'||typeof e.name!=='string'||!e.owner||!e.tech||!e.name||!Object.hasOwn(factionsFor(s),e.owner))return '解锁条件无效';
      const event=factionTechnologies(s,e.owner).find(row=>row.id===e.tech&&row.acquisition==='event');
      if(!event)return `功业「${e.name}」尚未接入`;
      if(!s.research?.[e.owner]?.completed.includes(e.tech)||event.trigger?.type==='jiufaCoup'&&!s.jiufaCoup?.result)return `须先达成「${event.name}」`;
    }
    return researchChoiceReason(s,owner,t);
  }
  function hasFactionTechnology(s,owner,id){return !!s?.factionTechnologyProfiles?.[owner]&&!!s.research?.[owner]?.completed.includes(id);}
  function hasYouzhou(s,owner,id){return s?.factionTechnologyProfiles?.[owner]==='youzhou'&&hasFactionTechnology(s,owner,id);}
  function canUseUnit(s,owner,id){const type=UNITS.byId[id];return !!type&&(!type.runtimeReady||s?.factionTechnologyProfiles?.[owner]===type.profile&&hasFactionTechnology(s,owner,type.requires));}
  function technologyUnitEffect(s,owner,kind,effect){let value=0;for(const t of factionTechnologies(s,owner))if(t.acquisition!=='event'&&s?.research?.[owner]?.completed.includes(t.id))value+=t.effects?.[effect]?.[kind]??0;return value;}
  function unitTrainingDiscount(s,owner,kind){return technologyUnitEffect(s,owner,kind,'unitTrainingDiscount')+(kind==='flyingBears'&&factionWindow(s,owner,'dz_capital','dzCapitalAt')?.15:0)+(kind==='whiteHorse'&&factionWindow(s,owner,'gs_frontier','youzhouGloryAt')?.15:0)+(['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_guanlong','mtGloryAt')?.1:0)+(factionWindow(s,owner,'dz_guard','dzGuardAt',600)?.15:0)+((['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_qiang','mtQiangAt',600))?.1:0)+((['cavalry','xiliangCavalry'].includes(kind)&&factionWindow(s,owner,'mt_gate','mtGateAt',600))?.08:0);}
  function validateFactionTechnologyProfiles(s){
    const profiles=s.factionTechnologyProfiles;if(profiles===undefined)return;
    if(Object.entries(profiles??{}).some(([owner,p])=>p==='jiufaShu'&&(scenarioIdOf(s)!=='jiufa-253'||owner!=='shu')))throw Error('九伐功业归属无效');
    if(Object.entries(profiles??{}).some(([owner,p])=>p==='jiufaWei'&&(scenarioIdOf(s)!=='jiufa-253'||owner!=='wei')))throw Error('九伐功业归属无效');
    if(!profiles||typeof profiles!=='object'||Array.isArray(profiles)||Object.entries(profiles).some(([id,p])=>!Object.hasOwn(factionsFor(s),id)||!RUNTIME_FACTION_PROFILES.includes(p)))throw Error('势力专属科技配置无效');
  }
  function researchBlockReason(s,owner,t,r,gate=researchGateReason(s,owner,t)){
    if(t?.eventOnly)return '须由功业事件授予';
    if(s.ended)return '战局已结束';
    if(!Object.hasOwn(factionsFor(s),owner)||!t||!r)return '科技或势力无效';
    if(t.acquisition==='event')return '功业须在战斗中达成';
    if(r.completed.includes(t.id))return '已完成研究';
    if(r.active)return '本势力已有研究进行中';
    if(!TECHNOLOGY_CATALOGUE.prerequisitesMet(t,r.completed))return '须先完成前置科技';
    return gate;
  }
  function researchQuote(s,owner,id,cityId){
    const t=factionTechnologies(s,owner).find(t=>t.id===id),r=s?.research?.[owner],c=city(s,cityId);
    const gate=researchGateReason(s,owner,t);
    // All three values share the same city, hook and state snapshot.
    const researchEffects=t&&c?skillEffects(s,c,'research'):null;
    const cost=researchEffects?EFFECTS.modify(t.cost,'researchGrainCost',researchEffects):t?.cost??0;
    const moneyCost=researchEffects?EFFECTS.modify(t.moneyCost,'researchMoneyCost',researchEffects):t?.moneyCost??0;
    const duration=researchEffects?EFFECTS.modify(t.duration,'researchDuration',researchEffects):t?.duration??0;
    let adjustedDuration=duration;
    if(t&&factionWindow(s,owner,'han_factions','hanFactionsAt',HAN_FACTIONS_WINDOW))adjustedDuration*=.75;
    adjustedDuration*=Math.max(0,1-technologyBonus(s,owner,'researchTime'));
    let reason=researchBlockReason(s,owner,t,r,gate);
    if(!reason){
      if(!c||c.owner!==owner||isPass(c))reason='请选择本势力普通城市支付粮草';
      else if(s.armies.some(a=>a.troops>0&&a.to===c.id&&a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c)))reason='该城正在遭受攻击';
      else if(c.grain<cost)reason='该城粮草不足';
      else if(factionMoney(s,owner)+1e-9<moneyCost)reason='势力金钱不足';
    }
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
  // Scenario/faction tuning runs after all existing offensive bonuses and caps.
  // Call once during setup; no game state or save field is changed.
  const aiOffenseMultipliers=new Map();
  function setAiOffenseMultiplier(scenario,owner,multiplier){
    if(!['jingxiang','yellow-turbans-184','coalition-190'].includes(scenario)||typeof owner!=='string'||!owner)throw Error('AI出兵倍率配置无效');
    const key=scenario+'\u0000'+owner;
    if(multiplier===null){aiOffenseMultipliers.delete(key);return null;}
    if(typeof multiplier!=='number'||!Number.isFinite(multiplier)||multiplier<0||multiplier>1)throw Error('AI出兵倍率须在0到1之间');
    aiOffenseMultipliers.set(key,multiplier);return multiplier;
  }
  // 功业里的出兵倍率只从战役状态推导：读档、并行多个战局都不会丢失或串档；
  // `untilAnyCompleted` 按“任意势力完成该功业”判定，因此可以跨势力到期；`untilCompleted` 只在本势力完成后到期。数值只在科技目录。
  const OFFENSE_TECH_EFFECTS=new Map();
  for(const t of [...TECHNOLOGIES,...Object.values(TECHNOLOGY_CATALOGUE.factionTrees).flat(),...Object.values(TECHNOLOGY_CATALOGUE.factionTrees190).flat()])if(typeof t.effects?.aiOffenseMultiplier==='number')OFFENSE_TECH_EFFECTS.set(t.id,t.effects);
  function technologyOffenseMultiplier(s,owner){
    const done=s?.research?.[owner]?.completed;
    let value=1;
    if(!Array.isArray(done))return value;
    for(const id of done){
      const e=OFFENSE_TECH_EFFECTS.get(id);
      if(!e)continue;
      if(e.untilAnyCompleted&&Object.values(s.research??{}).some(r=>r?.completed?.includes(e.untilAnyCompleted)))continue;
      if(e.untilCompleted&&done.includes(e.untilCompleted))continue;
      value*=e.aiOffenseMultiplier;
    }
    return value;
  }
  function aiOffenseMultiplier(s,owner){const scenario=s?.scenario==='passes'?'jingxiang':scenarioIdOf(s);return (aiOffenseMultipliers.get(scenario+'\u0000'+owner)??1)*technologyOffenseMultiplier(s,owner);}
  // Missing/unassigned rulers use the previous policy, rather than inventing a successor.
  function factionPolicy(s,owner){
    const p=factionPersonality(s,owner);
    return p?{attackChance:.15+.85*p.expansion/100,attackThreshold:1+(50-p.risk)/100,
      betrayalMultiplier:1+(50-p.honor)/100,supportFloor:p.welfare*.8,wallFloor:p.welfare*.006,
      grainReserve:Math.max(0,(p.welfare-50)*10),researchPreference:(p.welfare-p.expansion)/100}:
      {attackChance:1,attackThreshold:1,betrayalMultiplier:1,supportFloor:0,wallFloor:0,grainReserve:0,researchPreference:0};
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
    return hosts.sort((a,b)=>Number(a.front)-Number(b.front)||b.c.grain-a.c.grain||a.c.id.localeCompare(b.c.id));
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
  // 小幅需求修正，只调通用研究排序：不绕过前置、资源留存或专属兵种路线。
  function aiResearchDemand(s,owner,own,defense){
    const mean=values=>values.length?values.reduce((n,v)=>n+v,0)/values.length:0;
    const clamp=x=>Math.max(0,Math.min(1,x));
    const fill=(field,capacity)=>mean(own.map(c=>clamp((c[field]/Math.max(1,capacity(c,s))-.5)/.4)));
    const supportNeed=mean(own.filter(canPublicSupport).map(c=>clamp((100-c.publicSupport)/40)));
    const units=[...own,...s.armies.filter(a=>a.owner===owner&&a.troops>0)];
    const paidTypes=UNITS.definitions.filter(t=>t.countField&&t.attachmentCost>0);
    const total=units.reduce((n,u)=>n+u.troops,0),trained=units.reduce((n,u)=>n+Math.min(u.troops,paidTypes.reduce((v,t)=>v+(u[t.countField]??0),0)),0);
    const defending=defense.some(d=>d.attack>0),attacking=s.armies.some(a=>{
      const target=city(s,armyDestination(a));
      return a.owner===owner&&a.troops>0&&!a.withdrawal&&!a.march?.returning&&target&&unitHostile(s,a,target);
    });
    const repairNeed=mean(own.filter(c=>!isRear(c)).map(c=>clamp(1-c.durability/Math.max(1,cityMaxDurability(c,s)))));
    return {grainCapacity:.6-1.2*fill('grain',cityGrainCapacity),moneyCapacity:.6-1.2*fill('money',cityMoneyCapacity),
      support:.6-1.2*supportNeed,trainingMoney:.6-1.2*clamp(total>0?trained/total/.25:0),
      wear:defending?-.6:0,durability:defending?-.6:0,repair:defending?-.3:-.6*repairNeed,
      attack:defending||attacking?-.3:0,besiegingDamageBonus:defending?.4:attacking?-.6:0,besiegingDamageReduction:defending?.4:attacking?-.6:0};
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
    const unitTier=aiResearchUnitTier(s,owner),demand=aiResearchDemand(s,owner,own,defense);
    const priority=t=>{
      let value=(t.column??0)-(t.aiResearchPriority??0)+(t.branch==='military'?policy.researchPreference:-policy.researchPreference);
      if(t.branch==='military')value-=pressure*2;
      else if(t.branch!=='faction')value-=fiscal;
      const tier=unitTier.get(t.id);
      if(tier!==undefined)value-=2.5-tier*.7;
      if(t.branch!=='faction')value+=Math.max(-.6,Math.min(.6,demand[t.effect]??0));
      return value;
    };
    const order=factionTechnologies(s,owner).filter(t=>t.acquisition!=='event').sort((a,b)=>priority(a)-priority(b)||a.cost-b.cost||a.id.localeCompare(b.id));
    // Keep one full sortie's grain plus a small floor: a large garrison must not
    // hoard half a granary and freeze the whole tree.
    const keep=c=>Math.max(600,Math.min(c.troops,400)*CONFIG.grainPerSoldier);
    for(const t of order){
      // A faction-wide block cannot be resolved by trying another city.
      if(researchBlockReason(s,owner,t,r))continue;
      const candidates=[];
      for(const {c,front} of hosts){
        const q=researchQuote(s,owner,t.id,c.id);
        if(q.ok&&c.grain-q.cost>=keep(c)+policy.grainReserve&&(q.moneyCost===0||money-q.moneyCost>=400))candidates.push({c,front,q});
      }
      // Safety remains first; within the same tier, use actual skill-adjusted quotes.
      candidates.sort((a,b)=>Number(a.front)-Number(b.front)||a.q.duration-b.q.duration||a.q.moneyCost-b.q.moneyCost||a.q.cost-b.q.cost||b.c.grain-a.c.grain||a.c.id.localeCompare(b.c.id));
      if(candidates.length){startResearch(s,owner,t.id,candidates[0].c.id);return;}
    }
  }
  function validateResearch(s){
    pruneCoalitionResearch(s);
    if(s.version<17&&s.research===undefined)s.research=initialResearch(s);
    validateFactionTechnologyProfiles(s);
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x),r=s.research;
    if(!object(r)||Object.keys(r).length!==Object.keys(factionsFor(s)).length||Object.keys(r).some(f=>!Object.hasOwn(factionsFor(s),f)))throw Error('科技势力数据无效');
    for(const owner of Object.keys(factionsFor(s))){
      const v=r[owner];if(!object(v)||!Array.isArray(v.completed)||new Set(v.completed).size!==v.completed.length||v.completed.some(id=>!factionTechnologies(s,owner).some(t=>t.id===id)))throw Error('已研究科技无效');
      if(v.completed.includes('jf_chengxiang')&&v.eventAt?.jf_chengxiang!==0)throw Error('开局功业时间无效');
      // 新授予按目录窗口判定，旧档保留历次改期前的授予时间。
      if(v.completed.includes('jf_duangu_loss')){const at=v.eventAt?.jf_duangu_loss,trigger=TECHNOLOGY_CATALOGUE.find('jf_duangu_loss').trigger,from=rosterDue(s,trigger.year,trigger.month),until=rosterDue(s,257,1);if(owner!=='shu'||scenarioIdOf(s)!=='jiufa-253'||!Number.isFinite(at)||at<from||at>=until)throw Error('段谷功业时间无效');}
      // 定时功业（延时秒数型与开局纪年型）的授予时刻不早于目录声明的触发时刻；
      // tick 步进最小 0.25 秒，允许等值。
      for(const t of factionTechnologies(s,owner)){const due=eventTriggerSeconds(s,t,owner);if(v.completed.includes(t.id)&&(((t.trigger?.afterTech||['afterTechSeconds','jiufaCampaignStandDown','jiufaBranchLossOrSelected'].includes(t.trigger?.type))&&!Number.isFinite(due))||(Number.isFinite(due)&&!(Number.isFinite(v.eventAt?.[t.id])&&v.eventAt[t.id]>=due))))throw Error('延时功业时间无效');}
      for(const t of factionTechnologies(s,owner))if(v.completed.includes(t.id)&&t.trigger?.requiresSiteNotOwner&&t.trigger?.chosenOption){const gate=t.trigger.chosenOption,choice=s.research?.[gate.owner??owner],at=choice?.eventAt?.[gate.tech];if(!Number.isFinite(at)||!Number.isFinite(v.eventAt?.[t.id])||v.eventAt[t.id]<at)throw Error('功业前置时间无效');}
      // 日期型事件若依赖已记录时间的另一功业，其授予时刻不能早于该前置；普通研究无授予时刻，不推测历史。
      for(const t of factionTechnologies(s,owner))if(t.acquisition==='event'&&t.trigger?.type==='scenarioCalendar'&&v.completed.includes(t.id))for(const id of t.requires){const prerequisite=factionTechnologies(s,owner).find(row=>row.id===id);if(prerequisite?.acquisition==='event'&&Number.isFinite(v.eventAt?.[id])&&v.eventAt[id]>v.eventAt?.[t.id])throw Error('功业前置时间无效');}
      // 保留补加前置之前已完成或正在研究的条目，不补发新前置。
      const legacyPrerequisite=(tech,id)=>
        tech==='jf_shu_plank_transport'&&id==='jf_jiangwan_hanzhong'||
        tech==='jf_shu_longyou_scout'&&id==='jf_shu_longyou_liaison'&&v.completed.includes('jf_shu_liangzhou')||
        tech==='jf_shu_rest_people'&&id==='jf_shu_shoushi'||
        tech==='jf_wei_longyou_counterattack'&&id==='jf_wei_chencang_walls'&&v.completed.includes('jf_wei_guanzhong_defense')||
        tech==='jf_wei_changan_redoubts'&&id==='jf_wei_guanzhong_consolidation'&&v.completed.includes('jf_wei_changan_alarm');
      const missingSavedPrerequisite=t=>!TECHNOLOGY_CATALOGUE.prerequisitesMet(t,v.completed,id=>legacyPrerequisite(t.id,id))||!!researchChoiceReason(s,owner,t);
      for(const id of v.completed){const t=factionTechnologies(s,owner).find(t=>t.id===id);if(missingSavedPrerequisite(t)||t.trigger?.requiresRouteEnabled&&s.jiufaRouteEnabled!==true||t.trigger?.chosenOption&&researchChoiceReason(s,owner,{researchGate:{chosenOption:t.trigger.chosenOption}}))throw Error('科技前置缺失');}
      for(const t of factionTechnologies(s,owner))if(t.acquisition==='research'&&t.autoCompleteOnStart&&!v.completed.includes(t.id))v.completed.push(t.id);
      if(v.completed.includes('gs_frontier')?(!Number.isFinite(v.youzhouGloryAt)||v.youzhouGloryAt<0||v.youzhouGloryAt>s.time):v.youzhouGloryAt!==undefined)throw Error('白马功业时间无效');
      const sites=v.liuyanCities,reign=v.completed.includes('ly_saojing');
      if(reign?(!Number.isFinite(v.liuyanReignAt)||v.liuyanReignAt<0||v.liuyanReignAt>s.time):v.liuyanReignAt!==undefined)throw Error('扫清州境时间无效');
      if(reign){if(!Array.isArray(sites)||sites.length!==3||new Set(sites).size!==3||sites.some(id=>!city(s,id)||isPass(city(s,id))))throw Error('刘焉占城记录无效');}
      else if(sites!==undefined&&(!Array.isArray(sites)||s.factionTechnologyProfiles?.[owner]!=='liuyan'||new Set(sites).size!==sites.length||sites.length>2||sites.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('刘焉占城记录无效');
      for(const [id,key] of [['yt_luoyang','ytLuoyangAt'],['han_restoration','hanRestorationAt'],['dz_capital','dzCapitalAt'],['mt_guanlong','mtGloryAt'],['dy_holdLine','dyGloryAt'],['sj_pobai','sjGloryAt'],['han_factions','hanFactionsAt'],['dz_guard','dzGuardAt'],['mt_qiang','mtQiangAt'],['han_capitalDefense','hanCapitalAt'],['han_jointSiege','hanJointAt'],['dz_relief','dzReliefAt'],['mt_gate','mtGateAt'],['gs_south','gsSouthAt'],['ly_hold','lyHoldAt'],['sj_twoCities','sjTwoAt']])if(v.completed.includes(id)?(!Number.isFinite(v[key])||v[key]<0||v[key]>s.time):v[key]!==undefined)throw Error('势力功业时间无效');
      if(v.changanAlarmAt!==undefined&&(s.mapId!=='jiufa'||owner!=='wei'||!v.completed.includes('jf_wei_changan_alarm')||
        !Number.isFinite(v.changanAlarmAt)||v.changanAlarmAt!==v.eventAt?.jf_wei_changan_alarm||v.changanAlarmAt>s.time))throw Error('长安告急防守时间无效');
      if(v.changanLastPressureAt!==undefined||v.changanReassaultUsed!==undefined||v.completed.includes(CHANGAN_REASSAULT.id)){
        const alarmAt=r.wei?.eventAt?.[CHANGAN_REASSAULT.trigger.sourceTech],at=v.eventAt?.[CHANGAN_REASSAULT.id];
        const completed=v.completed.includes(CHANGAN_REASSAULT.id),pressure=v.changanLastPressureAt,used=v.changanReassaultUsed;
        if(s.mapId!=='jiufa'||owner!=='shu'||!Number.isFinite(alarmAt)||
          (pressure!==undefined&&(completed||!Number.isFinite(pressure)||pressure<alarmAt||pressure>s.time))||
          (completed&&(!Number.isFinite(at)||at<alarmAt+CHANGAN_REASSAULT.trigger.quietSeconds||at>s.time))||
          (used!==undefined&&(!completed||!Number.isInteger(used)||used<1||used>CHANGAN_REASSAULT.effects.reassault.maximum)))throw Error('久攻不下功业记录无效');
      }
      if(v.eventAt!==undefined){
        if(!object(v.eventAt))throw Error('功业时间记录无效');
        // 事件型功业的授予时刻有两类用途：限时窗口按它起算，定时一次性功业（scenarioSeconds／
        // scenarioCalendar／firstSiteAttack／afterTechSeconds）按它校验不早于目录声明的触发时刻。部分战报也按此排序。
        const timed=factionTechnologies(s,owner).filter(t=>t.acquisition==='event'&&(['captureByHeroBeforeTech','captureFromProfile','jiufaCoupReport','jiufaBranchSiteLoss','jiufaBranchLossOrSelected','jiufaJiamengMartyrs'].includes(t.trigger?.type)||t.windowEffects||Number.isFinite(eventTriggerSeconds(s,t,owner))));
        for(const [id,at] of Object.entries(v.eventAt))if(!(timed.some(t=>t.id===id)||(s.mapId==='jiufa'&&owner==='shu'&&factionTechnologies(s,owner).some(t=>t.id===id&&t.acquisition==='event'&&['段谷之失','陇右得捷'].includes(t.name))))||!v.completed.includes(id)||!Number.isFinite(at)||at<0||at>s.time)throw Error('功业时间记录无效');
        for(const t of timed)if(v.completed.includes(t.id)&&t.windowEffects?.atKey===undefined&&!Number.isFinite(v.eventAt[t.id]))throw Error('功业时间记录无效');
        for(const t of timed)if(['jiufaBranchSiteLoss','jiufaJiamengMartyrs'].includes(t.trigger?.type)&&v.completed.includes(t.id)&&v.eventAt[t.id]<(v.eventAt.jf_shu_route_choice??Infinity))throw Error('九伐失守功业时间无效');
      }
      // 择定型功业的国策记录：键必须是本势力已达成且目录带 choice 的功业，值必须是该功业声明的选项id。
      // 字段缺失表示尚未择定（效果不生效），不猜测历史状态、也不强制玩家当场决断。
      if(v.eventChoices!==undefined){
        if(!object(v.eventChoices))throw Error('功业国策择定无效');
        for(const [id,optionId] of Object.entries(v.eventChoices)){
          const t=factionTechnologies(s,owner).find(x=>x.id===id);
          if(!t?.choice||!v.completed.includes(id)||typeof optionId!=='string'||!t.choice.options.some(o=>o.id===optionId))throw Error('功业国策择定无效');
        }
      }
      const deadSkyCities=v.ytDeadSkyCities;
      if(deadSkyCities!==undefined&&(!Array.isArray(deadSkyCities)||!v.completed.includes('yt_deadSky')||new Set(deadSkyCities).size!==deadSkyCities.length||deadSkyCities.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('苍天已死攻城记录无效');
      const riverTiger=v.sjRiverTigerCities;
      if(riverTiger!==undefined&&(!Array.isArray(riverTiger)||!v.completed.includes('sj_riverTiger')||new Set(riverTiger).size!==riverTiger.length||riverTiger.some(id=>!city(s,id)||cityRegion(city(s,id))!=='yang')))throw Error('虎踞江东占城记录无效');
      const gateCities=v.mtGateCities;
      if(gateCities!==undefined&&(!Array.isArray(gateCities)||s.factionTechnologyProfiles?.[owner]!=='xiliang'||!v.completed.includes('mt_gate')||new Set(gateCities).size!==gateCities.length||gateCities.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('凉州出关占城记录无效');
      const former=v.ytFormerCities;
      if(former!==undefined&&(!Array.isArray(former)||s.factionTechnologyProfiles?.[owner]!=='yellowTurbans'||new Set(former).size!==former.length||former.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('黄巾旧城记录无效');
      const raids=v.sjRaids;
      if(raids!==undefined&&(!Array.isArray(raids)||s.factionTechnologyProfiles?.[owner]!=='sunjian'||new Set(raids).size!==raids.length||raids.length>2||raids.some(id=>!city(s,id)||isPass(city(s,id)))))throw Error('江淮破贼占城记录无效');
      if(v.dzGuardSince!==undefined&&(v.completed.includes('dz_guard')||!Number.isFinite(v.dzGuardSince)||v.dzGuardSince<0||v.dzGuardSince>s.time))throw Error('收编禁军驻守记录无效');
      const veteranWins=v.sjVeteranWins;
      if(v.completed.includes('sj_veterans')?(s.factionTechnologyProfiles?.[owner]!=='sunjian'||!Number.isInteger(veteranWins)||veteranWins<1||veteranWins>(SUNJIAN_VETERAN.victories??3)):veteranWins!==undefined&&(s.factionTechnologyProfiles?.[owner]!=='sunjian'||veteranWins!==0))throw Error('百战之师胜场记录无效');
      if(veteranWins>=(SUNJIAN_VETERAN.moraleAt??3)?(!Number.isFinite(v.sjVeteranAt)||v.sjVeteranAt<0||v.sjVeteranAt>s.time):v.sjVeteranAt!==undefined)throw Error('百战之师时间无效');
      const hanCities=v.han_restorationCities,hanSites=v.hanRestorationSites;
      if(v.completed.includes('han_restoration')?(!Array.isArray(hanCities)||hanCities.length!==3||new Set(hanCities).size!==3||hanCities.some(id=>!city(s,id)||isPass(city(s,id)))||!Array.isArray(hanSites)||new Set(hanSites).size!==hanSites.length||hanSites.some(id=>!city(s,id)||isPass(city(s,id)))):(hanCities!==undefined&&(!Array.isArray(hanCities)||s.factionTechnologyProfiles?.[owner]!=='hanCourt'||hanCities.length>3||new Set(hanCities).size!==hanCities.length||hanCities.some(id=>!city(s,id)||isPass(city(s,id))))||hanSites!==undefined))throw Error('重整山河占城快照无效');
      if(v.active===null)continue;const a=v.active,t=object(a)&&factionTechnologies(s,owner).find(t=>t.id===a.id);
      // 研究调价前的基础耗时：保留旧在研记录，不重算已支付项目的截止时间。
      const legacyDuration={academy:180,baggageTrain:150}[t?.id]??t?.legacyDuration;
      const durationLimit=legacyDuration??t?.duration,baseDuration=legacyDuration&&a.readyAt===a.startedAt+legacyDuration?legacyDuration:t?.duration;
      if(!t||t.acquisition==='event'||t.eventOnly||v.completed.includes(a.id)||missingSavedPrerequisite(t)||!city(s,a.city)||isPass(city(s,a.city))||!Number.isFinite(a.startedAt)||a.startedAt<0||a.startedAt>s.time||a.duration!==undefined&&(!Number.isFinite(a.duration)||a.duration<=0||a.duration>durationLimit)||!Number.isFinite(a.readyAt)||a.readyAt!==a.startedAt+(a.duration??baseDuration))throw Error('正在研究的科技无效');
    }
  }
  const specialistPairs=PERSISTED_UNITS.map(t=>[t.countField,t.woundedField]);
  const modernKinds=PERSISTED_UNITS.filter(t=>t.runtimeReady||t.configurable).map(t=>t.id);
  const emptyModern=()=>Object.fromEntries(PERSISTED_UNITS.filter(t=>t.runtimeReady||t.configurable).flatMap(t=>[[t.countField,0],[t.woundedField,0]]));
  // Transported troops are always ordinary: special unit counts stay where they are.
  const ordinaryTroops=c=>Math.max(0,c.troops-PERSISTED_UNITS.reduce((sum,t)=>sum+(c[t.countField]??0),0));
  function createGame(options={}){ const observer=options.observer===true,s={version:CONFIG.version,...(observer?{observer:true}:{}),research:initialResearch(),scenario:'passes',rngState:Date.now()>>>0,skillRuntime:initialSkillRuntime(),dispatchBans:[],aiAssaultMemory:[],time:0,ended:false,winner:null,cities:CITY_DATA.map(([id,name,x,y,owner,troops,defense,rate])=>({id,name,x,y,owner,troops,defense,rate,grain:CONFIG.initialGrain/CITY_DATA.filter(row=>row[4]===owner).length,grainRate:WORLD.byId[id].grainRate,...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,money:Math.ceil(troops*CONFIG.initialMoneyPerSoldier/50)*50,moneyRate:WORLD.byId[id].moneyRate,maxDurability:WORLD.byId[id].maxDurability,durability:WORLD.byId[id].maxDurability,recoveryUntil:0,publicSupport:100,morale:100,moraleClock:0,moraleRecoveryClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,governor:null})),heroes:HERO_DATA.map(([id,name,command,might,owner,city])=>({id,name,command,might,intelligence:HERO_INTELLIGENCE[id],politics:HERO_POLITICS[id],troopLimit:CATALOGUE.byId[id].troopLimit,owner,city,army:null,transfer:null,injuryRemaining:0})),armies:[],alliances:[],allianceExpiresAt:{},allianceReadyAt:Object.fromEntries((observer?Object.keys(FACTIONS):['wei','wu']).map(f=>[f,0])),tokens:observer?0:2,nextArmy:1,aiClock:0,recruitClock:0,battleClock:0,logs:[{time:0,text:observer?'荆襄风云起。旁观模式下，三方势力均由AI控制。':'荆襄风云起。你执掌刘备势力，江陵、永安、上庸听候调遣。'}]}; s.equipmentInventory=EQUIPMENT.initialInventory(factionsFor(s));if(options.factionTechnologyProfiles!==undefined){s.factionTechnologyProfiles={...options.factionTechnologyProfiles};validateFactionTechnologyProfiles(s);}initializeDiplomacy(s,options.diplomacy);initializeRulers(s,options.rulers);syncAnnualGrowth(s);initializeDefeatGrowth(s);const initialBias=initialTargetBias(options.targetBias);if(initialBias!==undefined){s.targetBias=initialBias;validateTargetBias(s);}ENGINE_MAP.rememberState(s,ENGINE_MAP.get('world'));for(const c of s.cities)if(canAppointGovernor(c))c.governor=initialGovernor(s,c);return s; }
  // Scenario configuration supplies identity and initial placement; all gameplay uses tick/send/castSkill.
  function createWorldGame(config){
    const {player,factionDefinitions,roster,cities,factionTechnologyProfiles={},observer=false}=config;
    validateScenarioRoster(roster);
    const initialBias=initialTargetBias(config.targetBias);
    const s={version:CONFIG.version,scenario:'world',player:observer?null:player,...(observer?{observer:true}:{}),factionDefinitions:structuredClone(factionDefinitions),factions:[...roster.factions],startYear:roster.startYear,startMonth:roster.startMonth,
      time:roster.time,rngState:config.rngState??(Date.now()>>>0),skillRuntime:initialSkillRuntime(),dispatchBans:[],aiAssaultMemory:[],ended:false,winner:null,
      cities:WORLD.sites.map(site=>({id:site.id,name:site.name,x:site.x,y:site.y,owner:null,troops:0,grain:0,money:0,rate:site.rate,grainRate:site.grainRate,moneyRate:site.moneyRate,defense:site.defense,maxDurability:site.maxDurability,durability:site.maxDurability,recoveryUntil:0,publicSupport:100,morale:100,moraleClock:0,moraleRecoveryClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,governor:null,...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,...cities.find(c=>c.id===site.id)})),
      heroes:roster.heroes.map(h=>({...CATALOGUE.byId[h.id],owner:h.owner,city:h.city,army:null,transfer:null,injuryRemaining:0,arrival:structuredClone(h.arrival)})),
      armies:[],supplyTransports:[],alliances:structuredClone(roster.alliances??[]),allianceExpiresAt:{...roster.allianceExpiresAt},allianceReadyAt:Object.fromEntries(roster.factions.filter(f=>observer||f!==player).map(f=>[f,0])),tokens:observer?0:2,nextArmy:1,nextSupplyTransport:1,aiClock:0,recruitClock:0,battleClock:0,logs:[],diplomacy:structuredClone(roster.diplomacy),rulers:structuredClone(roster.rulers),factionTechnologyProfiles:{...factionTechnologyProfiles},...(initialBias===undefined?{}:{targetBias:initialBias})};
    s.equipmentInventory=EQUIPMENT.initialInventory(factionsFor(s));s.research=initialResearch(s);syncAnnualGrowth(s);initializeDefeatGrowth(s);
    // Opening achievements are completed while the battle is created so their window
    // starts at time zero rather than on the first AI pass.
    awardScenarioStartTech(s);
    ENGINE_MAP.rememberState(s,ENGINE_MAP.get('world'));
    for(const c of s.cities)if(c.owner&&canAppointGovernor(c))c.governor=initialGovernor(s,c);
    return validate(s);
  }
  // 地图战局：据点、道路、规则与初始钱粮兵全部取自受控地图注册表，
  // 与全国战局共用同一套状态结构；地图标识只在非默认地图时落盘。
  function createMapGame(config={}){
    const map=ENGINE_MAP.get(config.mapId===undefined?'jiufa':config.mapId);
    if(map.id===ENGINE_MAP.defaultId)throw Error('默认地图请使用 createWorldGame');
    const observer=config.observer===true,player=observer?null:(config.player??map.defaultPlayer);
    if(!observer&&!map.factions.some(f=>f.id===player))throw Error('地图战局所选势力无效');
    const seed=config.rngState??(Date.now()>>>0);
    const roster=createScenarioRoster(map.rosterDefinition,map.siteOwners,{},seed,{mapId:map.id});
    validateScenarioRoster(roster,{mapId:map.id});
    const initialBias=initialTargetBias(config.targetBias);
    const s={version:CONFIG.version,scenario:'map',mapId:map.id,player,...(observer?{observer:true}:{}),factionDefinitions:structuredClone(map.factionDefinitions),factions:[...roster.factions],startYear:roster.startYear,startMonth:roster.startMonth,
      time:roster.time,rngState:seed,skillRuntime:initialSkillRuntime(),dispatchBans:[],aiAssaultMemory:[],ended:false,winner:null,
      cities:map.sites.map(site=>{const rules=map.rulesFor(site.id),stock=map.initialResources[site.id];
        if(!rules||!stock)throw Error('九伐中原据点缺少规则或初始钱粮兵');
        return {id:site.id,name:site.name,x:site.x,y:site.y,owner:map.siteOwners[site.id]??null,troops:stock.troops,grain:stock.grain,money:stock.money,
          rate:rules.recruitmentBase,grainRate:rules.grainBase,moneyRate:rules.moneyBase,defense:rules.defense??0,
          maxDurability:rules.maxDurability??0,durability:rules.maxDurability??0,recoveryUntil:0,publicSupport:100,morale:100,
          moraleClock:0,moraleRecoveryClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,governor:null,
          ...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0};}),
      heroes:roster.heroes.map(h=>({...CATALOGUE.byId[h.id],owner:h.owner,city:h.city,army:null,transfer:null,injuryRemaining:0,arrival:structuredClone(h.arrival)})),
      armies:[],supplyTransports:[],alliances:structuredClone(roster.alliances??[]),allianceExpiresAt:{...roster.allianceExpiresAt},allianceReadyAt:Object.fromEntries(roster.factions.filter(f=>observer||f!==player).map(f=>[f,0])),tokens:observer?0:2,nextArmy:1,nextSupplyTransport:1,aiClock:0,recruitClock:0,battleClock:0,logs:[],diplomacy:structuredClone(roster.diplomacy),rulers:structuredClone(roster.rulers),factionTechnologyProfiles:{},...(initialBias===undefined?{}:{targetBias:initialBias})};
    if(map.id==='jiufa'){s.jiufaRouteEnabled=true;const sima=s.heroes.find(h=>h.id==='sima');if(sima)sima.jiufaRen=0;const wangping=s.heroes.find(h=>h.id===SKILLS.jiufaGuard.hero);if(wangping)wangping.jiufaGuard=0;
      const liaohua=heroById(s,SKILLS.jiufaZheng.hero);if(liaohua)liaohua.jiufaZheng=0;
    }
    s.equipmentInventory=EQUIPMENT.initialInventory(factionsFor(s));s.research=initialResearch(s);syncAnnualGrowth(s);
    // 先绑定受控地图，让后方等据点语义在存亡判定初始计算时即可读取。
    ENGINE_MAP.rememberState(s,map);
    s.factionTechnologyProfiles=Object.fromEntries(map.factions.filter(f=>f.technologyProfile).map(f=>[f.id,f.technologyProfile]));
    awardScenarioStartTech(s);
    initializeDefeatGrowth(s);
    for(const c of s.cities)if(c.owner&&canAppointGovernor(c))c.governor=initialGovernor(s,c);
    return validate(s);
  }
  function validateWorldConfig(s){
    if(s.observer!==undefined&&s.observer!==true)throw Error('旁观模式配置无效');
    if(s.scenario==='map'){
      const map=ENGINE_MAP.forState(s);
      if(map.id===ENGINE_MAP.defaultId||s.mapId!==map.id||!relationObject(s.factionDefinitions)||!Array.isArray(s.factions)||!s.factions.length||Object.keys(s.factionDefinitions).length!==s.factions.length||(!s.observer&&!s.factions.includes(s.player))||(s.observer&&s.player!==null)||!Number.isSafeInteger(s.startYear)||s.startYear<1||!Number.isInteger(s.startMonth)||s.startMonth<1||s.startMonth>12)throw Error('地图战局配置无效');
      for(const f of s.factions){const d=s.factionDefinitions[f];if(!relationObject(d)||typeof d.name!=='string'||!d.name||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color))throw Error('地图势力配置无效');}
      return;
    }
    if(s.mapId!==undefined&&s.mapId!=='world')throw Error('地图标识与剧本不符');
    if(s.scenario!=='world'){if(s.factionDefinitions!==undefined||s.player!==undefined||s.startYear!==undefined||s.startMonth!==undefined)throw Error('战局配置与布局不符');return;}
    if(!relationObject(s.factionDefinitions)||!Array.isArray(s.factions)||!s.factions.length||Object.keys(s.factionDefinitions).length!==s.factions.length||(!s.observer&&!s.factions.includes(s.player))||(s.observer&&s.player!==null)||!Number.isSafeInteger(s.startYear)||s.startYear<1||!Number.isInteger(s.startMonth)||s.startMonth<1||s.startMonth>12)throw Error('全国战局配置无效');
    for(const f of s.factions){const d=s.factionDefinitions[f];if(!relationObject(d)||typeof d.name!=='string'||!d.name||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color))throw Error('全国势力配置无效');}
  }
  function advanceHeroArrivals(s){for(const h of s.heroes)if(h.arrival?.status==='pending'&&h.arrival.availableAt<=s.time){h.arrival.status='available';h.city=h.arrival.city;log(s,`${h.name}在${city(s,h.city).name}登场。`);}}
  function validateHeroArrivals(s){if(s.scenario!=='world'&&s.scenario!=='map')return;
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
  function localHeroes(s,c){if(!c.owner)return jiufaCoupRebelSite(s,c)?s.heroes.filter(h=>h.city===c.id&&jiufaCoupOfficer(s,h)):[];return (tickHeroesByOwner?.get(c.owner)??s.heroes).filter(h=>h.city===c.id&&h.owner===c.owner&&!h.army&&!h.transfer);}
  // Distance is terrain-adjusted geographic km; visual coordinates only animate the progress fraction.
  const roadDistance=(a,b,s)=>{
    const map=s?ENGINE_MAP.forState(s):null;
    const road=map?map.travel(a,b):WORLD.travel(a,b);
    if(!road)throw Error('道路不存在');
    return road.effectiveDistance;
  };
  const travelTime=(a,b,s)=>{
    const map=s?ENGINE_MAP.forState(s):null;
    const road=map?map.travel(a,b):WORLD.travel(a,b);
    if(!road)throw Error('道路不存在');
    return map&&map.id!==ENGINE_MAP.defaultId?road.seconds??road.baseSeconds:road.effectiveDistance/CONFIG.travelSpeed;
  };
  // 只读地把战斗结算所用的「进攻方在这段路上打出多少伤害」取出来，倍率本身只在剧本
  // 目录（九伐 combatRules）里定义，通用地图没有剧本倍率因此恒为 1。道路缺失或倍率
  // 无效时按 1 处理，AI 只拿它做评分权重，不碰门槛与结算。
  const attackRoadDamageFactor=(s,from,to,mode='siege')=>{
    const map=s?ENGINE_MAP.forState(s):null;
    if(!map||!from||!to||!map.travel(from,to))return 1;
    const factor=map.combatDamageFactor(mode,'attacker',from,to);
    return Number.isFinite(factor)&&factor>0?factor:1;
  };
  // 只供 AI 新进攻方案筛路；地图道路仍可用于增援、调遣、玩家军令与既有部队。
  const aiAttackRoadBlocked=(s,from,to)=>!!(s&&ENGINE_MAP.forState(s).aiAttackRoadBlocked?.(from,to));
  function friendlyRoute(s,from,to,owner,passage=false){
    const accessible=c=>c.owner===owner||(passage&&allied(s,owner,c.owner));
    if(!city(s,from)||!city(s,to)||!accessible(city(s,from))||!accessible(city(s,to)))return null;
    // 后方节点只作调遣或运输端点，不在陆路中间节点出现。
    const pending=new Set(s.cities.filter(c=>accessible(c)&&(!isRear(c)||c.id===from||c.id===to)).map(c=>c.id)),distance=new Map([[from,0]]),previous=new Map();
    while(pending.size){const current=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity))[0];
      if(!distance.has(current))break;pending.delete(current);if(current===to){const route=[to];while(route[0]!==from)route.unshift(previous.get(route[0]));return route;}
      for(const next of pending){if(!linked(current,next,s))continue;const d=distance.get(current)+roadDistance(current,next,s);if(d<(distance.get(next)??Infinity)){distance.set(next,d);previous.set(next,current);}}
    }return null;
  }
  // Armies may pass allies, but only own cities receive troops; officer-only transfers remain domestic.
  function armyRoute(s,from,to,owner,unit=null){
    if(isRear(city(s,from))||isRear(city(s,to)))return null;
    if(unit&&canTraversePass(s,unit))return passArmyRoute(s,from,to,owner);
    if(from===to||!city(s,from)||!city(s,to)||!allied(s,owner,city(s,from).owner))return null;
    if(city(s,to).owner===owner)return friendlyRoute(s,from,to,owner,true);
    if(allied(s,owner,city(s,to).owner))return null;
    return s.cities.filter(c=>allied(s,owner,c.owner)&&!isRear(c)&&linked(c.id,to,s)).map(c=>{
      const route=friendlyRoute(s,from,c.id,owner,true);return route?[...route,to]:null;
    }).filter(Boolean).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0]||null;
  }
  function canTraversePass(s,a){return !!a&&a.defense===undefined&&a.troops>0&&!a.withdrawal&&!a.overflowReturn&&skillValue(s,a,'capacity','passTraversal',0)>0;}
  function passArmyRoute(s,from,to,owner){
    const start=city(s,from),target=city(s,to),accessible=c=>!isRear(c)&&(allied(s,owner,c.owner)||isPass(c));
    if(from===to||!start||!target||!accessible(start)||target.owner!==owner&&allied(s,owner,target.owner))return null;
    const distance=new Map([[from,0]]),previous=new Map(),pending=new Set(s.cities.filter(c=>c.id===to||accessible(c)).map(c=>c.id));
    while(pending.size){const current=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity))[0];if(!distance.has(current))break;pending.delete(current);
      if(current===to){const route=[to];while(route[0]!==from)route.unshift(previous.get(route[0]));return route;}
      for(const next of pending){if(!linked(current,next,s))continue;const d=distance.get(current)+roadDistance(current,next,s);if(d<(distance.get(next)??Infinity)){distance.set(next,d);previous.set(next,current);}}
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
    if(isRear(city(s,m.destination))||isRear(city(s,m.via)))return null;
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
    if(!route||route.length<2){if(city(s,a.to).owner!==a.owner){if(!isGuandongDeparture(a))beginWithdrawal(s,a,[],true);return true;}log(s,`${factionsFor(s)[a.owner].name}军后续道路受阻，留驻${city(s,a.to).name}。`);delete a.operation;delete a.march;return false;}
    if(bypass){
      if(!a.passRaid){
        a.passRaid={triggered:false};
        const raid=skillEffects(s,a,'siege').find(e=>e.handler==='passRaid');
        if(raid?.crossingStatus&&!a.statuses?.some(e=>e.type===raid.crossingStatus&&e.until==='sortieEnd')){
          applySortieStatus(s,a,raid.crossingStatus,a,{sourceHeroId:raid.sourceId});
        }
      }
      log(s,`${general(s,a)?.name??'部队'}穿过${city(s,a.to).name}，避开关口驻军继续行军。`);
    }
    recordChanganApproach(s,a);
    a.from=route[0];a.to=route[1];a.progress=0;return true;
  }
  function armyDestination(a){return a.withdrawal?.route.at(-1)??a.march?.destination??a.support?.destination??a.to;}
  function passageProtected(a,b){return !!(a.withdrawal?.factions.includes(b.owner)||b.withdrawal?.factions.includes(a.owner));}
  function unitHostile(s,a,b){
    if(!a||!b||a===b)return false;
    const rebelA=a.jiufaCoupWave!==undefined,rebelB=b.jiufaCoupWave!==undefined;
    if(rebelA||rebelB)return rebelA!==rebelB&&(rebelA?b.owner:a.owner)==='wei';
    if(a.defense!==undefined&&bypassingPass(s,b,a)||b.defense!==undefined&&bypassingPass(s,a,b))return false;
    if((a.withdrawal&&b.defense!==undefined)||(b.withdrawal&&a.defense!==undefined))return false;
    return !allied(s,a.owner,b.owner)&&!passageProtected(a,b);
  }
  function withdrawalHomeRoute(s,from,owner){
    // After a former home falls, try a legal route from that endpoint, never new enemy intermediates.
    return s.cities.filter(c=>c.owner===owner&&!isRear(c)).map(c=>{
      if(c.id===from)return [from];
      if(allied(s,owner,city(s,from).owner))return friendlyRoute(s,from,c.id,owner,true);
      return s.cities.filter(n=>allied(s,owner,n.owner)&&linked(from,n.id,s)).map(n=>friendlyRoute(s,n.id,c.id,owner,true)).filter(Boolean).map(r=>[from,...r]).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0];
    }).filter(Boolean).sort((a,b)=>routeDistance(s,a)-routeDistance(s,b))[0]||null;
  }
  function equipmentEscapeRoute(s,a){
    const length=roadDistance(a.from,a.to,s),options=[];
    for(const [endpoint,other,distance] of [[a.from,a.to,length*a.progress],[a.to,a.from,length*(1-a.progress)]]){
      if(!allied(s,a.owner,city(s,endpoint).owner)||isRear(city(s,endpoint)))continue;
      const route=withdrawalHomeRoute(s,endpoint,a.owner);
      if(route)options.push({endpoint,route:[other,...route],distance:distance+routeDistance(s,route)});
    }
    options.sort((x,y)=>x.distance-y.distance||x.endpoint.localeCompare(y.endpoint));
    return options[0]??null;
  }
  function beginEquipmentEscape(s,a,plan){
    const opponents=[...new Set(s.armies.filter(b=>b!==a&&b.troops>0&&unitHostile(s,a,b)&&sameBattle(s,a,b)).map(b=>b.owner))];
    const oldFrom=a.from,oldProgress=a.progress;
    a.from=plan.route[0];a.to=plan.route[1];a.progress=a.from===oldFrom?oldProgress:1-oldProgress;
    a.withdrawal={factions:opponents,route:plan.route,leg:0};
    delete a.transitTrail;delete a.march;delete a.operation;delete a.support;delete a.sallyHome;
    a.camped=false;a.fighting=false;delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;
    log(s,`${factionsFor(s)[a.owner].name}军凭借白义保留一兵，撤往${city(s,plan.route.at(-1)).name}。`);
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
      if(entered&&!isGuandongDeparture(a))beginWithdrawal(s,a,[former]);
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
  function routeDistance(s,route){return route.slice(1).reduce((n,id,i)=>{return n+roadDistance(route[i],id,s);},0);}
  // 武将调遣在独立模块；清理技能事件通过延后读取闭包避免装配顺序依赖。
  const transfers=TRANSFERS({CONFIG,city,jiufaCoupOfficerLocked:(s,h)=>jiufaCoupOfficerLocked(s,h),cleanupSkillEvents:s=>cleanupSkillEvents(s),dismissGovernor,friendlyRoute,linked,log,loseFactionHome,playerFaction,roadDistance,routeDistance,technologyBonus});
  const {transferHero,startHeroTransfer,canStartTransfer,transferPosition,heroTransferSpeed,transferRemaining,advanceTransfers,validateTransfers}=transfers;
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
    for(const [key,g] of Object.entries(h.skillCombatGrowth)){
      const rule=rules.find(r=>r.key===key);
      // Keep time recorded under the old interval until the next combat tick.
      const savedInterval=rule&&Math.max(rule.r.trigger.every,key==='jiangwei.youlin:growth'?60:0);
      if(!rule||!eventObject(g)||!exactKeys(g,['clock','stacks'])||!Number.isFinite(g.clock)||g.clock<0||g.clock>=savedInterval||!Number.isSafeInteger(g.stacks)||g.stacks<0||g.stacks>rule.e.maxStacks||g.stacks===rule.e.maxStacks&&g.clock!==0)throw Error('交战成长计数无效');
    }
  }}
  function advanceCombatGrowth(s,r,seconds){
    if(seconds<=0)return;const h=s.heroes.find(h=>h.id===r.heroId),e=r.rule.effects[0],period=r.rule.trigger.every;
    h.skillCombatGrowth??={};const g=h.skillCombatGrowth[r.skillId+':'+r.ruleId]??={clock:0,stacks:0};
    if(g.stacks>=e.maxStacks)return;
    g.clock+=seconds;const gained=Math.floor((g.clock+1e-9)/period);g.stacks=Math.min(e.maxStacks,g.stacks+gained);g.clock=g.stacks===e.maxStacks?0:Math.max(0,g.clock-gained*period);
  }
  function annualGrowthRules(h){const cached=growthRuleCache.yearChanged.get(h.id);if(cached)return cached;const rows=(SKILLS.registry.bindings[h.id]||[]).flatMap(id=>(SKILLS.registry.byHook.yearChanged[id]||[]).flatMap(r=>r.effects.filter(e=>e.handler==='yearGrowth').map(e=>({id,e}))));growthRuleCache.yearChanged.set(h.id,rows);return rows;}
  function syncAnnualGrowth(s){const year=calendarDate(s.time,s.startYear,s.startMonth).year;for(const h of s.heroes)for(const {id,e} of annualGrowthRules(h))if(year>=e.startYear){h.skillYears??={};h.skillYears[id]=Math.min(year,e.startYear+(e.maxYears??Infinity)-1);}}
  function advanceJiufaRen(s,previousTime){if(s.mapId!=='jiufa')return;const h=s.heroes.find(h=>h.id==='sima'&&h.owner==='wei');if(!h)return;const oldYear=calendarDate(previousTime,s.startYear,s.startMonth).year,newYear=calendarDate(s.time,s.startYear,s.startMonth).year;for(const year of [238,239,240])if(oldYear<year&&newYear>=year)h.jiufaRen=Math.min(9,(h.jiufaRen??0)+1);}
  const jiufaRenMax=9;
  function validateJiufaRen(s){for(const h of s.heroes)if(h.jiufaRen!==undefined&&(s.mapId!=='jiufa'||h.id!=='sima'||!Number.isSafeInteger(h.jiufaRen)||h.jiufaRen<0||h.jiufaRen>jiufaRenMax))throw Error('忍层记录无效');}
  function jiufaGuardSite(s,c){return s.mapId==='jiufa'&&c.owner==='shu'&&SKILLS.jiufaGuard.sites.includes(c.id);}
  function gainJiufaGuard(s,amount){
    if(s.mapId!=='jiufa'||!Number.isSafeInteger(amount)||amount<=0)return false;
    const h=s.heroes.find(row=>row.id===SKILLS.jiufaGuard.hero&&row.owner==='shu');
    if(!h)return false;
    const before=h.jiufaGuard??0,next=Math.min(SKILLS.jiufaGuard.max,before+amount);
    if(next===before)return false;
    h.jiufaGuard=next;
    log(s,`${h.name}获得${next-before}层「守」，当前${next}层。`);
    return true;
  }
  function recordJiufaGuardReinforcement(s,c,accepted){
    const rule=SKILLS.jiufaGuard;
    if(!jiufaGuardSite(s,c)||c.jiufaGuardReinforced||accepted<rule.minimumReinforcement||
        !hasFactionTechnology(s,'shu',rule.merit)||!localHeroes(s,c).some(h=>h.id===rule.hero&&!h.retreat)||
        !besiegers(s,c).length)return;
    if(gainJiufaGuard(s,1))c.jiufaGuardReinforced=true;
  }
  function syncJiufaGuardSieges(s){
    if(s.mapId!=='jiufa')return;
    for(const c of s.cities)if(c.jiufaGuardReinforced&&(!jiufaGuardSite(s,c)||!besiegers(s,c).length))delete c.jiufaGuardReinforced;
  }
  function validateJiufaGuard(s){
    const rule=SKILLS.jiufaGuard;
    for(const h of s.heroes){
      const eligible=s.mapId==='jiufa'&&h.id===rule.hero;
      if(h.jiufaGuard===undefined){if(eligible)h.jiufaGuard=0;continue;}
      if(!eligible||!Number.isSafeInteger(h.jiufaGuard)||h.jiufaGuard<0||h.jiufaGuard>rule.max)throw Error('守层记录无效');
    }
    for(const c of s.cities)if(c.jiufaGuardReinforced!==undefined&&
        (c.jiufaGuardReinforced!==true||!jiufaGuardSite(s,c)))throw Error('守层围城记录无效');
  }
  function gainJiufaZheng(h,amount){
    h.jiufaZheng=Math.min(SKILLS.jiufaZheng.max,(h.jiufaZheng??0)+amount);
  }
  function validateJiufaZheng(s){
    const rule=SKILLS.jiufaZheng;
    for(const h of s.heroes){
      const eligible=s.mapId==='jiufa'&&h.id===rule.hero;
      if(h.jiufaZheng===undefined){if(eligible)h.jiufaZheng=0;continue;}
      if(!eligible||!Number.isSafeInteger(h.jiufaZheng)||h.jiufaZheng<0||h.jiufaZheng>rule.max)throw Error('整层记录无效');
    }
  }
  function validateJiufaShuControl(s){
    const capital=CHANGAN_VICTORY.trigger.site;
    for(const c of s.cities)if(c.jiufaShuControlSince!==undefined&&
      (s.mapId!=='jiufa'||c.id!=='jieting'&&c.id!==capital||c.owner!=='shu'||!Number.isFinite(c.jiufaShuControlSince)||c.jiufaShuControlSince<0||c.jiufaShuControlSince>s.time))throw Error(c.id===capital?'长安占领计时无效':'街亭占领计时无效');
  }
  function validateJiufaReserve(s){
    const reserve=SKILLS.jiufaReserve,enabled=s.mapId==='jiufa'&&s.research?.wei?.completed?.includes(reserve.merit);
    for(const h of s.heroes){
      const grain=h.jiufaReserveGrain;
      if(grain!==undefined&&(!enabled||h.id!==reserve.hero||!Number.isFinite(grain)||grain<0||grain>reserve.grainPerStack*reserve.max))throw Error('储粮进度无效');
    }
    for(const a of s.armies){
      const row=a.jiufaReserve;
      if(row!==undefined&&(!enabled||a.owner!=='wei'||a.hero!==reserve.hero||!exactKeys(row,['stacks','openingUsed'])||
          !Number.isSafeInteger(row.stacks)||row.stacks<1||row.stacks>reserve.max||typeof row.openingUsed!=='boolean'))throw Error('出征储层记录无效');
    }
  }
  function validateAnnualGrowth(s){const year=calendarDate(s.time,s.startYear,s.startMonth).year;for(const h of s.heroes)if(h.skillYears!==undefined){if(!eventObject(h.skillYears)||!Object.keys(h.skillYears).length)throw Error('年度成长记录无效');const rules=annualGrowthRules(h);for(const [id,last] of Object.entries(h.skillYears)){const rule=rules.find(r=>r.id===id);if(!rule||!Number.isSafeInteger(last)||last<rule.e.startYear||last>year||rule.e.maxYears!==undefined&&last>=rule.e.startYear+rule.e.maxYears)throw Error('年度成长年份无效');}}syncAnnualGrowth(s);}
  function defeatGrowthRules(h){const cached=growthRuleCache.factionDefeated.get(h.id);if(cached)return cached;const rows=(SKILLS.registry.bindings[h.id]||[]).flatMap(id=>(SKILLS.registry.byHook.factionDefeated[id]||[]).flatMap(r=>r.effects.filter(e=>e.handler==='defeatGrowth').map(e=>({id,e}))));growthRuleCache.factionDefeated.set(h.id,rows);return rows;}
  function livingFactions(s){return new Set([...s.cities.filter(c=>!isRear(c)).map(c=>c.owner),...s.armies.filter(a=>a.troops>0).map(a=>a.owner)]);}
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
  // 「伐」层计数器：层数只由技能事件增损，属性加成与效果缩放实时读取，归零即删除该条记录。
  const valleyGainEffects=new Map(Object.entries(SKILLS.registry.byId).flatMap(([id,def])=>{const effect=def.rules.flatMap(r=>r.effects).find(e=>e.handler==='valleyGain');return effect?[[id,effect]]:[];}));
  const valleyStacksOf=h=>Object.values(h.skillValleys??{}).reduce((total,stacks)=>total+stacks,0);
  // 再振汉旗由九伐这类「伐」技能定义：满层永久解锁，交战发动，期满按记录失去层数。
  const rallyEffects=new Map(Object.entries(SKILLS.registry.byId).flatMap(([id,def])=>{const effect=def.rules.flatMap(r=>r.effects).find(e=>e.handler==='rallyBanner');return effect?[[id,effect]]:[];}));
  const bannerStatuses=[...new Set([...rallyEffects.values()].map(e=>e.status))];
  function applyValley(s,h,e,skillId=e.skillId){
    if(!h||!skillId)return false;
    const gain=e.handler==='valleyGain',stacks=h.skillValleys?.[skillId]??0,max=valleyGainEffects.get(skillId)?.max??9;
    if(gain?stacks>=max:stacks<=0)return false;
    if(e.chance!==undefined&&combatRandom(s)>=e.chance)return false;
    const next=Math.min(max,Math.max(0,stacks+(gain?e.amount:-e.amount)));
    if(next===0){delete h.skillValleys[skillId];if(!Object.keys(h.skillValleys).length)delete h.skillValleys;}
    else{h.skillValleys??={};h.skillValleys[skillId]=next;}
    log(s,`${h.name}「伐」${gain?'增加':'失去'}${e.amount}层（当前${next}层）。`);
    // 首次叠满即永久立旗，之后即使掉层也不再重复解锁。
    if(gain&&next>=max&&rallyEffects.has(skillId)&&!h.skillBanners?.[skillId]){h.skillBanners??={};h.skillBanners[skillId]={};log(s,`${h.name}九伐既成，「再振汉旗」永久解锁。`);}
    return true;
  }
  function validateValleys(s){for(const h of s.heroes)if(h.skillValleys!==undefined){
    if(!eventObject(h.skillValleys)||!Object.keys(h.skillValleys).length)throw Error('伐层记录无效');
    for(const [id,stacks] of Object.entries(h.skillValleys)){const e=valleyGainEffects.get(id);if(!e||!SKILLS.registry.bindings[h.id]?.includes(id)||!Number.isSafeInteger(stacks)||stacks<1||stacks>e.max)throw Error('伐层层数无效');}
  }}
  const rideEffects=new Map(Object.entries(SKILLS.registry.byId).flatMap(([id,def])=>{const effect=def.rules.flatMap(r=>r.effects).find(e=>e.handler==='rideSortie');return effect?[[id,effect]]:[];}));
  // 乘胜标记只在攻下敌方据点时留下，下一次出征由 rideSortie 消费并转成出征状态。
  function grantRide(s,h,e,c){
    if(!h)return false;
    h.skillRides??={};h.skillRides[e.skillId]=c.id;
    log(s,`${h.name}攻下${c.name}，乘胜之气已蓄（下次出征生效）。`);
    return true;
  }
  function spendRide(s,h,e,a){
    if(!h||!h.skillRides?.[e.skillId])return false;
    delete h.skillRides[e.skillId];if(!Object.keys(h.skillRides).length)delete h.skillRides;
    const applied=applySortieStatus(s,a,e.status,a,{sourceHeroId:h.id});
    if(applied)log(s,`${h.name}乘胜而出，本队行军与首战伤害提高。`);
    return applied;
  }
  function validateRides(s){for(const h of s.heroes)if(h.skillRides!==undefined){
    if(!eventObject(h.skillRides)||!Object.keys(h.skillRides).length)throw Error('乘胜记录无效');
    for(const [id,site] of Object.entries(h.skillRides))if(!rideEffects.has(id)||!SKILLS.registry.bindings[h.id]?.includes(id)||typeof site!=='string'||!city(s,site))throw Error('乘胜标记无效');
  }}
  // 汉旗的加成全部由状态存在与否驱动，期满后的失伐在发起时按时间排队，避免依赖状态被移除的瞬间。
  function grantRally(s,h,e,a,skillId){
    if(!h||!a||!h.skillBanners?.[skillId])return false;
    if(!applyNamedStatus(s,a,e.status,e.duration,a,{sourceHeroId:h.id}))return false;
    for(const g of e.grants)applyNamedStatus(s,a,g.status,g.duration,a,{sourceHeroId:h.id});
    h.skillBanners[skillId]={pendingAt:s.time+e.duration,loss:e.valleyLoss};
    log(s,`${h.name}再振汉旗，战斗属性与本队暴击伤害提高${e.duration}秒。`);
    return true;
  }
  // 护盾按触发时的伐层结算，零层也保留基础盾量。
  function grantValleyShield(s,h,e,a,skillId,ruleId){
    if(!h||!a)return false;
    const amount=Math.min(e.max,e.base+valleyStacksOf(h)*e.ratio);
    if(!applyNamedStatus(s,a,e.status,Number.MAX_SAFE_INTEGER-s.time,a,{sourceHeroId:h.id,until:'sortieEnd',shieldAmount:amount}))return false;
    // Only this shield carries the provenance used by 天任's first-depletion reward.
    const shield=a.statuses?.find(x=>x.type==='shield'&&x.sourceUnitId===a.id&&x.sourceHeroId===h.id);
    if(shield)shield.eventGrant={skillId,ruleId,at:s.time};
    return true;
  }
  function settleBanners(s){
    for(const h of s.heroes)for(const [id,row] of Object.entries(h.skillBanners??{})){
      if(row.pendingAt===undefined||row.pendingAt>s.time||!rallyEffects.has(id))continue;
      applyValley(s,h,{handler:'valleyLoss',amount:row.loss},id);
      delete row.pendingAt;delete row.loss;
    }
  }
  function validateBanners(s){for(const h of s.heroes)if(h.skillBanners!==undefined){
    if(!eventObject(h.skillBanners)||!Object.keys(h.skillBanners).length)throw Error('汉旗记录无效');
    for(const [id,row] of Object.entries(h.skillBanners)){const e=rallyEffects.get(id);
      if(!e||!SKILLS.registry.bindings[h.id]?.includes(id)||!eventObject(row)||Object.keys(row).some(k=>!['pendingAt','loss'].includes(k))||(row.pendingAt===undefined)!==(row.loss===undefined)||row.pendingAt!==undefined&&(!Number.isFinite(row.pendingAt)||row.pendingAt<0||row.pendingAt>s.time+e.duration||!Number.isSafeInteger(row.loss)||row.loss<1||row.loss>e.valleyLoss))throw Error('汉旗解锁记录无效');
    }
  }}
  function heroEffectiveStats(h){const out={...h};for(const {key,e} of combatGrowthRules(h))for(const [attribute,value] of Object.entries(e.attributes))out[attribute]+=(h.skillCombatGrowth?.[key]?.stacks??0)*value;for(const {id,e} of annualGrowthRules(h)){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));for(const [key,value] of Object.entries(e.attributes))out[key]+=years*value;}for(const {id,e} of defeatGrowthRules(h))for(const [key,value] of Object.entries(e.attributes))out[key]+=(h.skillDefeats?.[id]?.length??0)*value;if(h.injuryRemaining>0&&!ignoresInjuryPenalty(h)){out.command*=1-CONFIG.injuryCommandPenalty;out.might*=1-CONFIG.injuryMightPenalty;}for(const [id,sites] of Object.entries(h.skillCareer??{})){const effect=SKILLS.registry.byId[id]?.effects.find(e=>e.handler==='careerGrowth');if(effect){out.command+=sites.length*effect.command;out.intelligence+=sites.length*effect.intelligence;}}for(const [id,stacks] of Object.entries(h.skillValleys??{})){const effect=valleyGainEffects.get(id);if(effect)for(const [key,value] of Object.entries(effect.attributes))out[key]+=stacks*value;}return h.equipment===undefined?out:EQUIPMENT.aggregateAttributes(h,out,equipmentCatalogue);}
  // Commander selection only compares command; avoid cloning every hero for the other three attributes.
  function heroEffectiveCommand(h){
    let command=h.command;
    for(const {key,e} of combatGrowthRules(h))if(e.attributes.command)command+=(h.skillCombatGrowth?.[key]?.stacks??0)*e.attributes.command;
    for(const {id,e} of annualGrowthRules(h))if(e.attributes.command){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));command+=years*e.attributes.command;}
    for(const {id,e} of defeatGrowthRules(h))if(e.attributes.command)command+=(h.skillDefeats?.[id]?.length??0)*e.attributes.command;
    if(h.injuryRemaining>0&&!ignoresInjuryPenalty(h))command*=1-CONFIG.injuryCommandPenalty;
    for(const [id,sites] of Object.entries(h.skillCareer??{})){const effect=SKILLS.registry.byId[id]?.effects.find(e=>e.handler==='careerGrowth');if(effect)command+=sites.length*effect.command;}
    for(const [id,stacks] of Object.entries(h.skillValleys??{})){const effect=valleyGainEffects.get(id);if(effect?.attributes.command)command+=stacks*effect.attributes.command;}
    return h.equipment===undefined?command:EQUIPMENT.aggregateAttributes(h,{command,might:h.might,intelligence:h.intelligence,politics:h.politics},equipmentCatalogue).command;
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
  function equipmentDefeatEffects(s,unit){
    return (unit.equipmentDefeatRetreat??[]).flatMap(g=>{const h=s.heroes.find(h=>h.id===g.heroId&&h.army===unit.id&&h.owner===unit.owner&&[unit.hero,...(unit.deputies??[])].includes(h.id));const rule=h&&equipmentEventRule(s,h.id,g),effect=rule?.hook==='casualty'&&rule.trigger.once==='sortie'&&rule.effects.find(e=>e.handler==='equipmentDefeatRetreat');return effect?[{heroId:h.id,at:g.at,effect}]:[];});
  }
  function equipmentRetreatSpeed(s,unit){return equipmentDefeatEffects(s,unit).reduce((n,x)=>n+x.effect.speed,0);}
  function settleInjuries(s,frame,dt,random=()=>combatRandom(s)){
    // Snapshots prevent injuries or occupation in this round changing another roll.
    for(const [unit,e] of frame.entries){
      unit.injuryClock=(unit.injuryClock??0)+e.seconds;
      if(unit.injuryClock>=10){
        unit.injuryClock%=10;const threat=unit.injuryThreat,bonus=unit.injuryBonus??0,attacker=[...s.cities,...s.armies].find(u=>u.id===unit.injuryAttacker);unit.injuryThreat=null;delete unit.injuryBonus;delete unit.injuryAttacker;
        const h=s.heroes.find(h=>h.id===e.hero);
        const chance=h&&threat!=null?Math.max(0,Math.min(1,injuryChance(threat-e.might)+bonus+(e.injuryRisk??0)))*(1-Math.min(1,(h.equipment?EQUIPMENT.injuryProtection(h,equipmentCatalogue):0)+equipmentDefeatEffects(s,unit).filter(x=>x.heroId===h.id&&x.at===s.time).reduce((n,x)=>n+x.effect.injuryProtection,0))):0;
        if(h&&!(h.injuryRemaining>0)&&!e.immune&&threat!=null&&random()<chance){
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
    log(s,`${h.name}受伤：${ignoresInjuryPenalty(h)?'免除伤势属性减益':`武力降低${Math.round(CONFIG.injuryMightPenalty*100)}%、统率降低${Math.round(CONFIG.injuryCommandPenalty*100)}%`}，累计脱战120秒恢复。`);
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
  const XINGSHI_SORTIE=TECHNOLOGY_CATALOGUE.find('jf_wei_xingshi_advance').effects.xingshiSortie;
  const combat=COMBAT({PERSISTED_UNITS, CONFIG, SKILLS, EFFECTS, ENGINE_MAP, siteRulesOf, siteKindOf, XINGSHI_SORTIE, armyDestination,
    siegeDefenseReduction, siteSiegeDefenseDamageFactor, DONGZHUO_RELIEF_ATTACK, DONGZHUO_DISPATCH_ATTACK,
    BINGZHOU_MIGHT_ATTACK, BINGZHOU_MIGHT_TAKEN, SUNJIAN_RAID_ATTACK, SUNJIAN_SIEGE_ASSAULT, technologyBonus, technologyOriginBonus, changanSiegeBonus,
    hasFactionTechnology, factionRuler, EMPTY_HEROES, allied, city, localHeroes, unitHostile, heroEffectiveStats,
    skillEffects, skillValue, attachmentEffects, ownerProvidesHook, moraleFloor, isIsolated, hasStatus,
    councilCombatStats,
    get momentumDamageMultiplier(){return momentumDamageMultiplier},
    get isMountain(){return isMountain}, get factionWindow(){return factionWindow},
    get sunjianVeteranAttack(){return sunjianVeteranAttack}, get advanceMoraleThresholds(){return advanceMoraleThresholds},
    get besiegers(){return besiegers},
    get namedStatus(){return namedStatus},
    get preparedStrikes(){return preparedStrikes},
    get selfStatus(){return selfStatus},
    get combatMoraleLossRate(){return combatMoraleLossRate},
    get canAttack(){return canAttack},
    get statusTaken(){return statusTaken},
    get nearbyArmies(){return nearbyArmies}});
  const {resetTickCityCapacity, clearTickCityCapacity, sortieHeroStats, baseArmyCombatStats, general, strategist, combatPairStats, combatOpponent,
    armyCombatStats, weightedStat, combatWeightedStat, commandReduction, modifiers, combatModifiers,
    gapCriticalChance, criticalChance, defensePenetration, combatRandom, cityCapacityEntry, cityCapacityEffects,
    cityMaxDurability, cityDefense, moraleMultiplier, advanceMorale, surroundEligible, surroundAttackers,
    advanceSurroundedMorale, mergeMorale, battleTerrain, troopBaseDamage, attackSeesThrough, normalBlockChance,
    normalMissChance, attackDamage, losses, siegeCounterattackFactor, siegeCounterattackFactors, addXingshiCombatEffects}=combat;
  function newArmy(s,owner,from,to,destination,troops,hero,deputies,morale,composition){
    return {...emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,...composition,
      id:'a'+s.nextArmy++,owner,from,to,march:{origin:from,destination,via:null},progress:0,troops,sortieTroops:troops,hero,deputies:[...deputies],
      morale,moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,fighting:false,camped:false,campClock:0,overflowReturn:false};
  }
  // Temporary cavalry is created from virtual troops; it never subtracts from its source.
  function summonYuanCavalry(s,source){
    if(s.ended||!s.armies.includes(source)||source.hero!=='s_yuanshao'||source.yuanMode!=='summon'||source.troops<=0||!source.fighting||!source.fieldTarget||s.armies.some(a=>a.troops>0&&a.yuanSummon?.sourceId===source.id))return false;
    const n=source.troops*SKILLS.yuanForm.summonRatio;
    if(!(n>0))return false;
    const unit=newArmy(s,source.owner,source.from,source.to,armyDestination(source),n,null,[],source.morale,{cavalry:n});
    unit.progress=source.progress;unit.fighting=true;unit.fieldTarget=source.fieldTarget;unit.fieldJoinedAt=s.time;
    const stats=armyCombatStats(s,source),ratio=SKILLS.yuanForm.summonAttributeRatio;
    unit.yuanSummon={sourceId:source.id,expiresAt:s.time+SKILLS.yuanForm.summonDuration,attributes:{command:stats.command*ratio,might:stats.might*ratio,intelligence:stats.intelligence*ratio}};
    s.armies.push(unit);
    // Prefer an enemy currently attacking Yuan Shao; otherwise use his target.
    const enemies=s.armies.filter(a=>a!==unit&&unitHostile(s,unit,a)&&sameBattle(s,unit,a));
    const target=enemies.sort((a,b)=>Number(b.fieldTarget===source.id)-Number(a.fieldTarget===source.id)||Number(b.id===source.fieldTarget)-Number(a.id===source.fieldTarget)||a.id.localeCompare(b.id))[0];
    if(target)applyNamedStatus(s,target,'taunt',SKILLS.yuanForm.summonDuration,unit);
    return true;
  }
  function advanceYuanCavalry(s){
    const expired=s.armies.filter(a=>{if(!a.yuanSummon)return false;const source=s.armies.find(x=>x.id===a.yuanSummon.sourceId);return a.troops<=0||a.yuanSummon.expiresAt<=s.time||!source||source.troops<=0||!source.fighting;});
    const removed=new Set();
    for(const unit of expired){
      const source=s.armies.find(a=>a.id===unit.yuanSummon.sourceId&&a.troops>0);
      if(unit.troops<=0){removed.add(unit.id);continue;}
      if(source&&(sameRoadPoint(source,unit)||nearbyArmies(source,unit))){
        source.troops+=unit.troops;source.wounded+=(unit.wounded??0);
        for(const [ready,wounded] of specialistPairs){source[ready]=(source[ready]??0)+(unit[ready]??0);source[wounded]=(source[wounded]??0)+(unit[wounded]??0);}
        removed.add(unit.id);
      }else if(isFieldDuel(s)){removed.add(unit.id);}
      else{delete unit.yuanSummon;beginWithdrawal(s,unit,[]);}
    }
    if(expired.length){const ids=new Set(expired.map(a=>a.id));for(const a of s.armies)if(a.statuses)a.statuses=a.statuses.filter(e=>e.type!=='taunt'||!ids.has(e.targetId));}
    if(removed.size){s.armies=s.armies.filter(a=>!removed.has(a.id));for(const a of s.armies)if(removed.has(a.fieldTarget)){delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;a.fighting=false;}}
  }
  function send(s,from,to,ratio,heroId,deputyIds=[],attachment=null,direct=false,councilSelections=[],finalTarget=to,distancePath=null){
    const a=city(s,from),b=city(s,to),finalCity=city(s,finalTarget);
    if(s.ended||!a||!b||!finalCity||!Number.isFinite(ratio)||ratio<0||!Array.isArray(deputyIds)||deputyIds.length>1||new Set(deputyIds).size!==deputyIds.length)return false;
    if(ratio===0){if(deputyIds.length||!Array.isArray(councilSelections)||councilSelections.length)return false;const h=s.heroes.find(h=>h.id===heroId&&h.city===from);return !!h&&transferHero(s,heroId,to);}
    // 后方节点不接收军队；无兵调遣（ratio 0）是文官调遣，仍可进出后方。
    if(isRear(a)||isRear(b)||isRear(finalCity))return false;
    const order=previewExpedition(s,from,ratio,heroId,attachment,deputyIds,councilSelections,finalTarget,{via:to,direct,path:distancePath});if(!order.ok)return false;const n=order.troops;
    const route=direct?(linked(from,to,s)?[from,to]:null):armyRoute(s,from,to,a.owner,{owner:a.owner,hero:heroId,deputies:deputyIds,troops:n});
    if(!route||!canDispatchTo(s,a.owner,b.owner)||!canDispatchTo(s,a.owner,finalCity.owner))return false;
    const available=id=>s.heroes.find(h=>h.id===id&&h.city===from&&h.owner===a.owner&&!h.army&&!h.transfer);
    const h=heroId?available(heroId):null;
    if((heroId&&!h)||(!h&&deputyIds.length)||deputyIds.includes(heroId))return false;
    const deputies=deputyIds.map(available);if(deputies.some(h=>!h))return false;
    const councils=quoteDepartureCouncils(s,from,heroId,deputyIds,councilSelections);if(!councils.ok)return false;
    relationBehavior(s);
    const composition={...Object.fromEntries(modernKinds.map(k=>[k,order[k]])),veterans:order.veterans,elites:order.elites};
    const reassault=changanReassault(s,a,finalCity);
    const morale=Math.max(0,Math.min(110,(a.morale??100)+specialUnitMorale(s,a.owner,order)+technologyBonus(s,a.owner,'dispatchMorale')+(reassault?.morale??0)));
    const army=newArmy(s,a.owner,from,route[1],to,n,h?.id??null,deputyIds,morale,composition);
    if(order.expeditionDistance)army.expeditionKm=0;
    if(scenarioIdOf(s)==='jiufa-253'&&a.owner==='shu'&&army.hero==='s_jiangwei')army.duanguWins=0;
    if(s.factionTechnologyProfiles?.[a.owner]==='sunjian'&&factionWindow(s,a.owner,'sj_twoCities','sjTwoAt',SUNJIAN_RAID_WINDOW))army.sjRaidBonus=true;
    // 厚赏养士只标在出征当轮新成立的部队上，之后不追溯在外部队，也不随科技失效而撤销。
    if(s.factionTechnologyProfiles?.[a.owner]==='liangzhou'&&hasFactionTechnology(s,a.owner,'dz_rewards'))army.dzRewardAttack=true;
    // 并州雄武同样只标在新成立的部队上：达成前已在外的部队与驻军不补，标记不随功业记录变化而撤销。
    if(s.factionTechnologyProfiles?.[a.owner]==='bingzhou'&&hasFactionTechnology(s,a.owner,'dy_might'))army.bingzhouMight=true;
    commitCityDepartureGrants(s,army,a,finalCity);
    recordFactionAttack(s,a.owner,b.owner);
    payFactionMoney(s,a,order.moneyCost);for(const k of modernKinds)a[k]=Math.max(0,(a[k]??0)-order.carried[k]);a.veterans=Math.max(0,(a.veterans??0)-order.carriedVeterans);a.elites=Math.max(0,(a.elites??0)-order.carriedElites);a.troops-=n;a.grain-=order.cost;
    for(const officer of [h,...deputies].filter(Boolean)){dismissGovernor(s,officer.id,true);officer.city=null;officer.army=army.id;}
    if(reassault)s.research.shu.changanReassaultUsed=(s.research.shu.changanReassaultUsed??0)+1;
    enforceProtections(s,army);s.armies.push(army);awardOffensiveDispatchTech(s,army,finalCity);departureSkillEffects(s,army);commitDepartureCouncils(s,army,councils.plans);eventMemory(s,army);advanceMoraleThresholds(s,army,true);compressDispatchBan(s,a.owner,finalCity.owner);cleanupSkillEvents(s);
    log(s,`${factionsFor(s)[a.owner].name}军从${a.name}出兵${n}，${h?h.name+'率军':'无将领军'}${deputies.length?'，副将'+deputies.map(h=>h.name).join('、')+'随行':''}前往${finalCity.name}。`);
    return true;
  }
  // Optional in v20 saves: only defeated officers carry a pending return.
  function nearestRetreatCity(s,owner,position,excludedCity=null){
    const distance=typeof position==='string'?new Map([[position,0]]):new Map([
      [position.from,roadDistance(position.from,position.to,s)*position.progress],
      [position.to,roadDistance(position.from,position.to,s)*(1-position.progress)]
    ]),pending=new Set(s.cities.map(c=>c.id));
    // Defeated officers escape alone; ownership does not block this distance estimate.
    while(pending.size){
      const id=[...pending].sort((a,b)=>(distance.get(a)??Infinity)-(distance.get(b)??Infinity)||a.localeCompare(b))[0];
      if(!distance.has(id))break;
      pending.delete(id);const c=city(s,id);
      if(c.owner===owner&&id!==excludedCity)return {destination:id,seconds:Math.max(CONFIG.defeatReturnMinimum,distance.get(id)/CONFIG.travelSpeed)};
      for(const next of pending)if(linked(id,next,s)){
        const d=distance.get(id)+roadDistance(id,next,s);
        if(d<(distance.get(next)??Infinity))distance.set(next,d);
      }
    }
    return {destination:null,seconds:CONFIG.defeatReturnHomelessDelay};
  }
  function retreatHero(s,h,position,excludedCity=null,speedBonus=0){
    dismissGovernor(s,h.id);
    const result=nearestRetreatCity(s,h.owner,position,excludedCity);
    h.city=null;h.army=null;h.transfer=null;
    const seconds=result.destination?Math.max(CONFIG.defeatReturnMinimum,result.seconds/(1+speedBonus)):result.seconds;
    h.retreat={readyAt:s.time+seconds,destination:result.destination};
    log(s,`${h.name}败退，预计${Math.ceil(seconds)}游戏秒后${result.destination?'返回'+city(s,result.destination).name:'重新寻找归宿'}。`);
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
  function detachCoupOfficer(s,h){
    dismissGovernor(s,h.id,true);
    const a=s.armies.find(a=>a.id===h.army);
    if(a){
      a.deputies=a.deputies.filter(id=>id!==h.id);
      if(a.cargo)a.cargo.passengers=a.cargo.passengers.filter(id=>id!==h.id);
      if(a.hero===h.id){
        delete a.jiufaReserve;
        a.hero=a.deputies.shift()??null;
        if(!a.hero&&a.cargo){
          for(const id of a.cargo.passengers){const passenger=heroById(s,id);if(passenger)retreatHero(s,passenger,a);}
          delete a.cargo;
        }
      }
    }
    h.city=null;h.army=null;h.transfer=null;delete h.retreat;delete h.envoy;
  }
  // 出使型功业（巴丘与永安的宗预）：离境时长由目录给出，与败退的“按里程估算”不同，归期在离场当刻定死。
  // 档里只记归期、落点与功业id，属性数值仍只在目录里由 applyEnvoyReturn 在归国当刻读取；
  // 主将被抽走的部队按现有无将口径处理（先补副将为主将，否则留空），落点失守则按败退同一口径改投最近己方据点。
  function sendHeroEnvoy(s,h,techId,duration){
    if(!h||!h.owner||h.envoy||!Number.isFinite(duration)||duration<=0||!Number.isFinite(s.time+duration)||typeof techId!=='string')return false;
    const army=h.army?s.armies.find(a=>a.id===h.army):null;
    const position=h.city??army??(h.transfer?{from:h.transfer.route[h.transfer.leg],to:h.transfer.route[h.transfer.leg+1],progress:h.transfer.progress}:h.retreat?.destination??null);
    dismissGovernor(s,h.id,true);
    if(army){army.deputies=(army.deputies??[]).filter(id=>id!==h.id);if(army.hero===h.id){delete army.jiufaReserve;army.hero=army.deputies.shift()??null;}}
    h.city=null;h.army=null;h.transfer=null;delete h.retreat;
    const destination=typeof position==='string'?(city(s,position)?.owner===h.owner?position:null):position?nearestRetreatCity(s,h.owner,position).destination:null;
    h.envoy={readyAt:s.time+duration,destination,tech:techId};
    log(s,`${h.name}奉命出使，预计${Math.ceil(duration)}游戏秒后${destination?'归国于'+city(s,destination).name:'寻路归国'}。`);
    return true;
  }
  function completeEnvoys(s){for(const h of s.heroes){
    const e=h.envoy;if(!e||e.readyAt>s.time)continue;
    let preferred=city(s,e.destination);
    if(preferred&&preferred.owner!==h.owner){
      const next=nearestRetreatCity(s,h.owner,preferred.id);
      if(next.destination){h.envoy={readyAt:s.time+next.seconds,destination:next.destination,tech:e.tech};log(s,`${h.name}归国落点失守，转赴${city(s,next.destination).name}，尚需${Math.ceil(next.seconds)}秒。`);continue;}
      preferred=null;
    }
    const home=preferred?.owner===h.owner?preferred:!preferred?s.cities.find(c=>c.owner===h.owner):null;
    delete h.envoy;h.city=home?.id??null;if(!home)loseFactionHome(s,h);
    const gain=applyEnvoyReturn(s,h,e.tech);
    log(s,`${h.name}出使归国${home?'，抵达'+home.name:'，无城可归'}${gain?'，'+gain+'。':'。'}`);
  }}
  function validateEnvoys(s){for(const h of s.heroes){
    if(h.envoy===undefined)continue;
    const e=h.envoy;
    if(!relationObject(e)||Object.keys(e).some(k=>k!=='readyAt'&&k!=='destination'&&k!=='tech')||!h.owner||h.city!==null||h.army!==null||h.transfer!==null||h.retreat!==undefined||!Number.isFinite(e.readyAt)||e.readyAt<=s.time||(e.destination!==null&&!city(s,e.destination))||typeof e.tech!=='string'||!factionTechnologies(s,h.owner).some(t=>t.id===e.tech&&t.effects?.envoy?.hero===h.id))throw Error('武将出使数据无效');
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
    h.owner=null;h.city=null;h.army=null;h.transfer=null;delete h.retreat;delete h.exileFrom;delete h.envoy;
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
  function release(s,army,destination){delete army.jiufaChanganVia;delete army.expeditionKm;delete army.jiufaReserve;delete army.sallyHome;delete army.cityDepartureGrants;delete army.councilTasks;delete army.councilAttributes;delete army.councilModifiers;if(army.skillExpedition&&army.statuses)army.statuses=army.statuses.filter(e=>e.skillModifier?.skillId!==army.skillExpedition.skillId||e.sourceHeroId!==army.skillExpedition.heroId);delete army.skillExpedition;if(army.statuses)army.statuses=army.statuses.filter(e=>!['sortieEnd','unitEnd'].includes(e.until)&&!e.councilHeroId);for(const h of s.heroes)if(h.councilArmy===army.id||h.councilArmies?.includes(army.id))saveCouncilAssignments(h,[...(h.councilArmies??[]),...(h.councilArmy?[h.councilArmy]:[])].filter(id=>id!==army.id));if(destination){for(const key of specialistPairs.map(p=>p[1]))destination[key]=(destination[key]??0)+(army[key]??0);destination.wounded=(destination.wounded??0)+(army.wounded??0);}for(const k of modernKinds)army[specialistPairs.find(p=>p[0]===k)[1]]=0;army.wounded=0;army.woundedVeterans=0;army.woundedElites=0;army.woundedClock=0;if(destination&&army.deferredLoss?.length){destination.deferredLoss=[...(destination.deferredLoss||[]),...army.deferredLoss.map(d=>({...d}))];delete army.deferredLoss;}const defeatSpeed=equipmentDefeatEffects(s,army).reduce((n,x)=>n+x.effect.speed,0);for(const h of s.heroes.filter(h=>h.army===army.id)){
    if(!destination){if(jiufaCoupOfficer(s,h))returnCoupOfficer(s,h);else retreatHero(s,h,army,null,defeatSpeed);continue;}
    h.army=null;const fallback=s.cities.find(c=>c.owner===h.owner);
    h.city=destination&&destination.owner===h.owner?destination.id:fallback?fallback.id:null;if(!h.city)loseFactionHome(s,h);
  }delete army.sortieAttributes;delete army.skillCastUses;delete army.sortieTroops;delete army.passRaid;delete army.cargo;delete army.skillEvents;cleanupSkillEvents(s);}
  function receiveArmy(s,a,c,captured=false){
    delete a.transitTrail;
    const zheng=SKILLS.jiufaZheng;
    const returningCommander=s.mapId==='jiufa'&&a.hero===zheng.hero&&a.redirectMark?.skillId===zheng.skill&&
      !captured&&!a.withdrawal&&!a.overflowReturn&&!a.march?.returning&&a.owner===c.owner&&a.march?.destination===c.id
      ?s.heroes.find(h=>h.id===a.hero&&h.army===a.id&&h.owner===a.owner):null;
    const returnedWounded=returningCommander?a.wounded??0:0;
    if(a.redirectMark){healWounded(s,a,Math.max(1,a.wounded*a.redirectMark.woundedRatio));delete a.redirectMark;}
    if(a.cargo){const received=addCityGrain(c,a.cargo.grain,s);a.cargo.grain=0;if(received>0)log(s,`${c.name}接收随军粮货${Number(received.toFixed(2))}粮。`);}
    const total=a.troops,arrivingWounded=a.wounded??0,accepted=Math.min(total,Math.max(0,cityCapacity(c,s)-c.troops)),excess=total-accepted;
    const homecoming=(a.march?.origin===c.id&&!captured)||isGuandongDeparture(a);
    const returning=a.overflowReturn===true||!!a.withdrawal,requestedHome=a.march?.origin??a.support?.rally??a.from,origin=friendlyRoute(s,c.id,requestedHome,a.owner,true)?.length>1?requestedHome:a.from,returnRoute=friendlyRoute(s,c.id,origin,a.owner,true);
    for(const k of modernKinds){const count=(a[k]??0)*accepted/total;c[k]=(c[k]??0)+count;a[k]=Math.max(0,(a[k]??0)-count);}
    const acceptedVeterans=(a.veterans??0)*accepted/total,acceptedElites=(a.elites??0)*accepted/total;
    c.veterans=(c.veterans??0)+acceptedVeterans;c.elites=(c.elites??0)+acceptedElites;
    a.veterans=Math.max(0,(a.veterans??0)-acceptedVeterans);a.elites=Math.max(0,(a.elites??0)-acceptedElites);
    const debts=a.deferredLoss||[];
    const scaledDebts=fraction=>debts.map(d=>({...d,amount:d.amount*fraction,paid:d.paid*fraction}));
    if(accepted>0){if(captured){c.morale=a.morale;c.moraleClock=a.moraleClock;}else mergeMorale(c,{...a,troops:accepted});c.troops+=accepted;}
    if(accepted>0&&!captured&&a.owner===c.owner){
      if(!homecoming&&!returning)recordJiufaGuardReinforcement(s,c,accepted);
      dispatchReinforcementReceived(s,c);
    }
    // Officers and wounded settle in the destination; a full return has no garrison effect.
    if(!returning||accepted>0||a.withdrawal){
      if(returningCommander)gainJiufaZheng(returningCommander,Math.floor(returnedWounded/zheng.woundedPerStack));
      let arrivalGrain=addCityGrain(c,skillValue(s,a,'arrival','arrivalGrain',(accepted+arrivingWounded)*CONFIG.arrivalGrainPerPerson),s);
      if(returningCommander){
        arrivalGrain+=addCityGrain(c,returnedWounded*returningCommander.jiufaZheng,s);
        returningCommander.jiufaZheng=Math.max(0,returningCommander.jiufaZheng-1);
      }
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
    const owned=s.cities.filter(c=>c.owner===owner),fronts=owned.filter(c=>s.cities.some(t=>linked(c.id,t.id,s)&&canDispatchTo(s,owner,t.owner)&&!allied(s,owner,t.owner))).length,civilVacancies=owned.filter(c=>!isPass(c)&&!isRear(c)&&!c.governor).length,frontNeed=owned.length?fronts/owned.length:0,civilNeed=owned.length?civilVacancies/owned.length:0,last=s.aiRecruitLastTarget?.[owner];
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
  function changeFactionAffinity(s,from,to,delta){
    validateRelationChanges(s,[{from,to,delta}]);if(s.ended)return {ok:false,reason:'ended'};
    if(s.diplomacy===undefined)initializeDiplomacy(s);
    const before=factionAffinity(s,from,to),value=Math.max(0,Math.min(100,before+delta));s.diplomacy.values[from][to]=value;
    return {ok:true,before,value,delta:value-before};
  }

  function checkEnd(s){
    settleFactionDefeats(s);
    const held=s.cities.filter(c=>!isRear(c));
    const owners=[...new Set([...held.map(c=>c.owner),...s.armies.map(a=>a.owner)].filter(Boolean))];
    if(s.observer){
      if(owners.length<=1){s.ended=true;s.winner=owners[0]??'draw';return;}
      if(owners.every((a,i)=>owners.slice(i+1).every(b=>allied(s,a,b)))){s.ended=true;s.winner='alliance';}
      return;
    }
    const player=playerFaction(s);
    if(!owners.includes(player)){s.ended=true;s.winner='defeat';return;}
    if(owners.length===1){s.ended=true;s.winner='unification';return;}
    if(owners.every(o=>allied(s,player,o))){s.ended=true;s.winner='alliance';}
  }
  function politicalEffects(value){const factor=Math.max(0,Math.min(110,value))/110;return {recruitmentBonus:.3*factor,grainBonus:.5*factor,wearReduction:.5*factor,repairBonus:.5*factor};}
  function heroEffectivePolitics(h){
    let politics=h.politics;
    for(const {key,e} of combatGrowthRules(h))if(e.attributes.politics)politics+=(h.skillCombatGrowth?.[key]?.stacks??0)*e.attributes.politics;
    for(const {id,e} of annualGrowthRules(h))if(e.attributes.politics){const years=Math.min(e.maxYears??Infinity,Math.max(0,(h.skillYears?.[id]??(e.startYear-1))-e.startYear+1));politics+=years*e.attributes.politics;}
    for(const {id,e} of defeatGrowthRules(h))if(e.attributes.politics)politics+=(h.skillDefeats?.[id]?.length??0)*e.attributes.politics;
    return h.equipment===undefined?politics:EQUIPMENT.aggregateAttributes(h,{command:h.command,might:h.might,intelligence:h.intelligence,politics},equipmentCatalogue).politics;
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
      if(e.handler==='valleyGain')applyValley(s,s.heroes.find(h=>h.id===e.sourceId),e);
      if(e.handler==='rideGrant'&&oldOwner&&oldOwner!==a.owner&&!allied(s,oldOwner,a.owner))grantRide(s,s.heroes.find(h=>h.id===e.sourceId),e,c);
    }
  }
  function canGovern(h){return !!h&&!heroSkills(h.id).some(d=>d.rules.some(r=>r.hook==='eligibility'&&r.effects.some(e=>e.handler==='forbidOffice'&&e.office==='governor')));}
  function initialGovernor(s,c){return localHeroes(s,c).filter(canGovern).sort((a,b)=>heroEffectiveStats(b).politics-heroEffectiveStats(a).politics)[0]?.id??null;}
  function cityGovernor(s,c){return localHeroes(s,c).find(h=>h.id===c.governor)||null;}
  function governanceDefinition(h){const g=h?.skillGovernance;return g&&SKILLS.registry.bindings[h.id]?.includes(g.skillId)?SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId)?.effects.find(e=>e.handler==='assignGovernance'):null;}
  function governanceTargets(s,h,e=governanceDefinition(h)){const home=city(s,h?.city);return home&&localHeroes(s,home).includes(h)?s.cities.filter(c=>c.id!==home.id&&c.owner===h.owner&&canAppointGovernor(c)&&(e?.mode==='copyProduction'?!!cityGovernor(s,c):!cityGovernor(s,c))&&linked(home.id,c.id,s)):[];}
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
    const maxGovernorPolitics=local?Math.max(0,...s.cities.filter(x=>x.owner===c.owner&&canAppointGovernor(x)).map(x=>cityGovernor(s,x)?.politics??0)):0;
    const share=local?skillValue(s,c,'attributes','governorPoliticsShare',0,{maxGovernorPolitics,governorBelowMaximum:Number(local.politics<maxGovernorPolitics)}):0;
    const politics=basePolitics+maxGovernorPolitics*share;
    return {hero:h?.id??null,politics,...politicalEffects(politics),...(remote?{remote:true,origin:h.skillGovernance.origin}:{})};
  }
  function appointGovernor(s,cityId,heroId){
    const c=city(s,cityId);if(s.ended||!c||c.owner!==playerFaction(s)||!canAppointGovernor(c)||!(heroId===null||localHeroes(s,c).some(h=>h.id===heroId&&canGovern(h))))return false;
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
      if(!canAppointGovernor(c)){parts.push(c.id+':none');continue;}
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
    for(const c of s.cities.filter(c=>c.owner===owner)){c.governor=canAppointGovernor(c)?aiGovernor(s,c,cache)?.id??null:null;if(governanceTargets.has(c.id))clearGovernanceTarget(s,c.id,true);clampCityDurability(s,c);}
    signatures.set(owner,aiGovernorSignature(s,owner));
    return true;
  }
  function clampCityDurability(s,c){c.durability=Math.min(c.durability,cityMaxDurability(c,s));}
  function validateGovernors(s){for(const c of s.cities){
    if(s.version<11&&c.governor===undefined)c.governor=canAppointGovernor(c)?initialGovernor(s,c):null;
    if(c.governor!==null&&(typeof c.governor!=='string'||!canAppointGovernor(c)||!cityGovernor(s,c)))throw Error('内政官任命无效');
    if(c.governor!==null&&!canGovern(cityGovernor(s,c))){c.governor=null;clearGovernanceTarget(s,c.id,true);}
  }}
  const production=PRODUCTION({CONFIG, XINGSHI_SORTIE, SKILLS, EFFECTS, WORLD, ENGINE_MAP, equipmentDeparture, equipmentEventGrants, roadsFor, factionsFor, isPass, isRear,
    cityRegion, siteRulesOf, siteKindOf, HAN_FACTIONS_WINDOW, technologyBonus, technologyOriginBonus, changanSiegeBonus, factionTechnologies, siteCapacityBonus, rearMobilizationFactor,
    hasFactionTechnology, EMPTY_NEIGHBORS, city, roadIndex, log, unitHostile, applyValley, spendRide, armyCombatStats,
    combatWeightedStat, cityCapacityEntry, cityCapacityEffects, cityPolitics, cityGovernor, localHeroes, copiedProduction,
    economicPolitics, skillEffects, skillValue, cityGrainCapacity, cityMoneyCapacity, heroSkills, immuneToNegative,
    isIsolated, statusAvailable, hasStatus,
    castEffects,
    get factionWindow(){return factionWindow}, get eventWindow(){return eventWindow},
    get cityCountAuraBonus(){return cityCountAuraBonus}, get liuyanReign(){return liuyanReign},
    get applyNamedStatus(){return applyNamedStatus},
    get changeMorale(){return changeMorale},
    get changePublicSupport(){return changePublicSupport},
    get choiceDefinition(){return choiceDefinition}});
  const {jiufaReserveOfficer, jiufaReserveCommander, jiufaReserveStacks, recordJiufaGrain, siegeArmyBonus, siegeArmyWear, siegeWear, wallRepairRate, cityRecruitLimit, cityCapacity, prodLimit, prodMoneyCap,
    prodGrainCap, prodFactor, prodRecruitmentFactor, prodSkill, prodPolitics, lowStockGrainSpeed, adjacentMarketTax, recruitmentCeiling, choiceProductionFactor,
    cityRecoveryFactor, beginCaptureRecovery, applyTechCaptureSupport, cityProductionFactor, cityRecruitmentFactor,
    publicSupportProductionFactor, economicSupportFactor, regionRecruitAura, recruitmentRate, troopLimit, departureSkillEffects,
    applySortieStatus, expeditionTroops, besiegers, multiRoadSiegeRoads, EMPTY_FIELDS, EMPTY_FACTS, SOURCE_FACT_KEYS}=production;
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
    if(need('jiufaMode'))facts.jiufaMode=Number(s.mapId==='jiufa');
    if(need('waterRoute'))facts.waterRoute=Number(!!unit?.from&&!!unit?.to&&!!ENGINE_MAP.travelFor(s,unit.from,unit.to)?.waterType);
    if(need('sortieTroopRatio')&&unit?.sortieTroops>0)facts.sortieTroopRatio=unit.troops/unit.sortieTroops;
    if(need('firstAttackPending'))facts.firstAttackPending=Number(!!unit?.skillEvents?.rules.some(r=>!r.sortieUsed&&SKILLS.registry.byId[r.skillId]?.rules.find(rule=>rule.id===r.ruleId)?.trigger?.firstAttack));
    if(need('morale'))facts.morale=unit?.morale;
    if(need('fighting'))facts.fighting=Number(!!unit?.fighting);
    if(need('fieldCombat'))facts.fieldCombat=Number(!!unit?.fighting&&!!unit?.fieldTarget);
    if(need('camped'))facts.camped=Number(!!unit?.camped);
    if(need('moving'))facts.moving=Number(unit?.progress<1&&!unit?.camped&&!unit?.withdrawal);
    if(need('bannerActive')&&unit?.statuses)facts.bannerActive=Number(bannerStatuses.some(type=>hasStatus(s,unit,type)));
    if(need('renCounterActive'))facts.renCounterActive=Number(hasStatus(s,unit,'renCounterattack'));
    if(unit?.defense!==undefined){
      if(['production','damage','condition','sustain','reinforcementReceived','morale'].includes(hook)&&needAny('besieged','fighting','besiegingTroops','siegeTroopGap')){const enemies=besiegers(s,unit);facts.besieged=Number(enemies.length>0);facts.fighting=facts.besieged;facts.besiegingTroops=enemies.reduce((n,a)=>n+a.troops,0);facts.siegeTroopGap=facts.besiegingTroops-unit.troops;}
      if(hook==='production'){
        if(need('recruitmentLimitRatio')){const limit=cityRecruitLimit(unit,s);if(limit>0)facts.recruitmentLimitRatio=unit.troops/limit;}
        if(needAny('adjacentMountain','adjacentOwnCityCount')){const adjacent=roadIndex(roadsFor(s)).get(unit.id)??EMPTY_NEIGHBORS;if(need('adjacentMountain'))facts.adjacentMountain=Number([...adjacent].some(id=>isMountain(ENGINE_MAP.travelFor(s,unit.id,id)?.terrainId)));if(need('adjacentOwnCityCount')){let count=0;for(const id of adjacent){const c=city(s,id);if(c&&c.owner===unit.owner&&!isPass(c))count++;}facts.adjacentOwnCityCount=count;}}
        if(need('grainFull'))facts.grainFull=Number(unit.grain>=cityGrainCapacity(unit,s));
      }
      if(hook==='siege'&&need('adjacentEnemySiteCount')){
        let count=0;for(const id of roadIndex(roadsFor(s)).get(unit.id)??EMPTY_NEIGHBORS){const neighbor=city(s,id);if(neighbor?.owner&&!allied(s,unit.owner,neighbor.owner))count++;}
        facts.adjacentEnemySiteCount=count;
      }
      if(['cityThreshold','morale','damage','sustain','condition','siege'].includes(hook)&&need('durabilityRatio')&&Number.isFinite(unit.maxDurability)&&Number.isFinite(unit.durability))facts.durabilityRatio=unit.durability/cityMaxDurability(unit,s);
    }else if(unit&&['movement','sustain','condition','departure'].includes(hook)&&unit.from&&unit.to&&needAny('terrainId','waterType','attackingDestination','destinationBesieged')){
      const road=ENGINE_MAP.travelFor(s,unit.from,unit.to),destination=needAny('attackingDestination','destinationBesieged')?city(s,armyDestination(unit)):null;
      if(need('terrainId'))facts.terrainId=road.terrainId;if(need('waterType'))facts.waterType=road.waterType??'none';
      if(need('attackingDestination'))facts.attackingDestination=Number(!!destination&&!allied(s,unit.owner,destination.owner)&&!unit.overflowReturn&&!unit.withdrawal&&!unit.support?.returning&&!unit.march?.returning);
      if(need('destinationBesieged'))facts.destinationBesieged=Number(!!destination&&destination.owner===unit.owner&&besiegers(s,destination).length>0);
    }
    if(need('ordinaryRatio')&&unit?.troops>0)facts.ordinaryRatio=Math.max(0,unit.troops-modernKinds.reduce((n,k)=>n+(unit[k]??0),0))/unit.troops;
    if(need('friendlyEarlier'))facts.friendlyEarlier=Number(!!unit?.fieldTarget&&s.armies.some(a=>a.owner===unit.owner&&sameBattle(s,unit,a)&&a.fieldJoinedAt<unit.fieldJoinedAt));
    if(need('friendlySimultaneous'))facts.friendlySimultaneous=Number(!!unit?.fieldTarget&&Number.isFinite(unit.fieldJoinedAt)&&s.armies.some(a=>a.owner===unit.owner&&a.fieldJoinedAt===unit.fieldJoinedAt&&sameBattle(s,unit,a)));
    const wantTarget=needAny('targetDulledByCommander','targetHanguangDisrupted','targetSortieTroopRatio','currentTargetTroopRatio','targetIsCurrent','targetTroopRatio','fervorAgainst','targetNegative','targetConfused','targetDisrupted','targetHasShield','targetWeaponDisrupted','opponentOwner','targetGrain','targetMorale','moraleGap','targetCavalryRatio','coattackCount','targetPublicSupport','targetSiteKind');
    const target=wantTarget?details.opponent||(['sustain','condition','morale'].includes(hook)?s.armies.find(a=>a.id===unit?.fieldTarget):null):null;
    if(need('currentTargetTroopRatio')&&unit?.fieldTarget){const current=s.armies.find(a=>a.id===unit.fieldTarget&&a.troops>0);if(current)facts.currentTargetTroopRatio=unit.troops/current.troops;}
    if(need('targetIsCurrent'))facts.targetIsCurrent=Number(!!target&&unit?.fieldTarget===target.id);
    if(need('targetTroopRatio')&&target?.troops>0)facts.targetTroopRatio=unit.troops/target.troops;
    if(need('targetSortieTroopRatio')&&target?.defense===undefined&&target?.sortieTroops>0)facts.targetSortieTroopRatio=target.troops/target.sortieTroops;
    if(target&&hook==='damage'){if(need('targetHanguangDisrupted'))facts.targetHanguangDisrupted=Number(['confusion','panic','starvation','weakness','intimidation'].some(type=>hasStatus(s,target,type)));facts.fervorAgainst=Math.max(0,...(unit.statuses||[]).filter(e=>e.type==='fervor'&&e.skillGrant&&statusAvailable(s,unit,e)&&e.targetId===target.id&&(!unit.fieldTarget||unit.fieldTarget===target.id)).map(e=>e.stacks));facts.targetNegative=Number((target.statuses||[]).some(e=>e.negative&&statusAvailable(s,target,e)&&!immuneToNegative(s,target,e.type,true)));facts.targetConfused=Number(hasStatus(s,target,'confusion'));facts.targetDisrupted=Number(['panic','cowardice','breakFormation','confusion','disarm','stun'].some(type=>hasStatus(s,target,type)));if(need('targetHasShield'))facts.targetHasShield=Number(hasStatus(s,target,'shield'));if(need('targetWeaponDisrupted'))facts.targetWeaponDisrupted=Number(['disarm','confusion','panic'].some(type=>hasStatus(s,target,type)));}
    if(hook==='damage'&&need('targetDulledByCommander')){
      const ownDull=unit?.hero&&target?.statuses?.some(e=>e.type==='dullWeapons'&&e.until==='unitEnd'&&e.sourceHeroId===unit.hero&&e.sourceUnitId===unit.id&&statusAvailable(s,target,e));
      facts.targetDulledByCommander=Number(!!ownDull&&!immuneToNegative(s,target,'dullWeapons',true));
    }
    if(target&&hook==='skillDamage'&&need('targetHasShield'))facts.targetHasShield=Number(hasStatus(s,target,'shield'));
    if(target){facts.opponentOwner=target.owner??'';facts.targetGrain=target.grain;facts.targetMorale=target.morale;if(need('targetSiteKind'))facts.targetSiteKind=target.defense!==undefined?(isPass(target)?'pass':'city'):'army';if(need('targetPublicSupport')&&target.defense!==undefined&&Number.isFinite(target.publicSupport))facts.targetPublicSupport=target.publicSupport;if(Number.isFinite(unit?.morale)&&Number.isFinite(target.morale))facts.moraleGap=unit.morale-target.morale;if(target.troops>0)facts.targetCavalryRatio=(target.cavalry??0)/target.troops;}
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
    const brokenOrders=(suppressedCombatHooks.has(hook)||hook==='recovery'&&unit?.fighting)&&misordered(s,unit);
    let commander=unit?.hero;
    if(resident.length){let bestId=null,bestCommand=-Infinity;for(const h of resident){const command=heroEffectiveCommand(h);if(bestId===null||command>bestCommand){bestId=h.id;bestCommand=command;}}commander=bestId;}
    const governorId=resident.find(h=>h.id===unit?.governor)?.id??null;
    const isolated=!includeSuppressed&&isIsolated(s,unit),owner=unit?.owner??heroById(s,unit?.hero)?.owner,leader=heroById(s,unit?.hero)??null;
    const rulerId=owner?factionRuler(s,owner)?.id??null:null;
    const hasEquipmentSkills=(equipmentHasGrants||equipmentHasModifiers||equipmentHasEventGrants)&&registry===SKILLS.registry&&(tickHeroesByOwner?.get(owner)??s.heroes).some(h=>h.owner===owner&&h.equipment&&(equipmentHasGrants&&EQUIPMENT.grantedSkills(h,equipmentCatalogue).length||equipmentModifiers(h,hook).length||(sourceMode==='event'||['battleEnter','condition','chargeHit','damage','combatTime','campEnter','afterDamage','casualty'].includes(hook))&&equipmentEventGrants(h).length));
    const cachedProduction=filterProduction&&!hasEquipmentSkills?tickProductionSources?.get(unit):null;
    // Cross-hook rule lookups and modifier grants need the full snapshot; ordinary hooks only read their own fields.
    let fields=sourceMode==='event'?EMPTY_FIELDS:null;
    if(!sourceMode){
      fields=hasEquipmentSkills?null:hookContextFields(hook);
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
      if(!hasEquipmentSkills&&tickHookPools&&registry===SKILLS.registry&&!recruitEnvoy&&sourceMode!=='all'){
        if(filterProduction)cached=tickHookPool(owner,'production+capture',productionSourceIds(registry),pool);
        else if(sourceMode==='event')cached=tickHookPool(owner,'event',eventHeroIds,pool);
        else cached=tickHookPool(owner,hook,hookIds,pool);
      }
      sources=[];
      const addSource=h=>{
        if(!h.owner||h.owner!==owner||isolated&&h.id!==commander)return;
        if(!cached){
          if(filterProduction){if(!productionIds.has(h.id)&&!captureIds.has(h.id)&&!equipmentModifiers(h,hook).length&&!EQUIPMENT.grantedSkills(h,equipmentCatalogue).some(g=>(registry.byHook.production?.[g.skillId]??[]).length))return;}
          else if(recruitEnvoy){if(h.id!==recruitEnvoy&&h.id!==rulerId)return;}
          else if(sourceMode!=='all'&&!(sourceMode==='event'?eventHeroIds.has(h.id)||equipmentEventGrants(h).length:hookIds.has(h.id)||!!extraIds?.has(h.id)||equipmentModifiers(h,hook).length||['battleEnter','condition','chargeHit','damage','combatTime','campEnter','afterDamage','casualty'].includes(hook)&&equipmentEventGrants(h).length||h.equipment&&EQUIPMENT.grantedSkills(h,equipmentCatalogue).some(g=>(registry.byHook[hook]?.[g.skillId]??[]).length)))return;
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
          if(!fields||fields.has('valleyStacks'))facts.valleyStacks=valleyStacksOf(h);
          if(!fields||fields.has('jiufaRen'))facts.jiufaRen=(s.mapId==='jiufa'&&s.jiufaCoup&&h.owner==='wei'||isFieldDuel(s))?h.jiufaRen??0:0;
          if(!fields||fields.has('jiufaGuard'))facts.jiufaGuard=h.id===SKILLS.jiufaGuard.hero&&h.owner==='shu'&&h.city===unit?.id&&unit?.defense!==undefined&&jiufaGuardSite(s,unit)?h.jiufaGuard??0:0;
          if(!fields||fields.has('bannerUnlock')){const rows=h.skillBanners;facts.bannerUnlock=rows?Object.keys(rows).reduce((n,id)=>n+(rallyEffects.has(id)?1:0),0):0;}
          if(!fields||fields.has('sourceCommandGap'))facts.sourceCommandGap=h.command-(leader?.command??h.command);
          if(!fields||fields.has('sourceIntelligenceGap'))facts.sourceIntelligenceGap=h.intelligence-(leader?.intelligence??h.intelligence);
        }
        sources.push({id:h.id,owner:h.owner,nativeSkillIds:registry===SKILLS.registry?zhonghuiSkillIds(h):undefined,nativeCombatSuppressed:brokenOrders&&(h.id===commander||residentIds?.has(h.id)||deputyIds?.has(h.id)),facts,hasFacts:facts!==EMPTY_FACTS,blockCooldown,...(registry===SKILLS.registry&&h.equipment?{equipmentSkills:EQUIPMENT.grantedSkills(h,equipmentCatalogue),...((sourceMode==='event'||['battleEnter','condition','chargeHit','damage','campEnter','afterDamage'].includes(hook))?{equipmentEvents:EQUIPMENT.events(h,equipmentCatalogue)}:{}),equipmentModifiers:equipmentModifiers(h,hook),enhanceEquipmentEffect:(skillId,ruleId,index,effect)=>EQUIPMENT.enhanceEffect(h,skillId,ruleId,index,effect,equipmentCatalogue)}:{}),roles:[
          ...(h.id===commander?['commander']:[]),...(deputyIds?.has(h.id)?['deputy']:[]),...(residentIds?.has(h.id)?['resident']:[]),...(h.id===governorId?['governor']:[]),...(unit?.defense===undefined&&(h.councilArmy===unit?.id||h.councilArmies?.includes(unit?.id))?['council']:[])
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
      if(filterProduction&&!hasEquipmentSkills)tickProductionSources?.set(unit,{owner,sources,factsSkipped:skipFacts});
    }
    // Build the context in place; every spread here used to allocate another full object graph per hook call.
    const context=skillFacts(s,unit,hook,details,fields);
    context.commanderInjured=Number(unit?.defense===undefined&&leader?.injuryRemaining>0);
    context.hasGovernor=Number(!!governorId);
    context.residentCount=resident.length;
    context.deputyCount=unit?.deputies?.length??0;
    context.commanderIsRuler=Number(!!commander&&rulerId===commander);
    context.region=unit?.defense!==undefined?ENGINE_MAP.siteOf(unit)?.region:WORLD.byId[unit?.id]?.region;
    context.mountainCity=Number(unit?.defense!==undefined&&!!ENGINE_MAP.siteOf(unit)?.terrainTags?.includes('mountain'));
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
  function auraPulseEffect(s,u,heroId,skillId,ruleId,existing=false){
    if(!u||u.troops<=0||!u.fighting||!u.fieldTarget)return null;
    const {sources,context}=skillContext(s,u,'aura');
    const source=sources.find(h=>h.id===heroId);
    if(!source)return null;
    const visible=existing?{...source,nativeCombatSuppressed:false}:source;
    return EFFECTS.collect(SKILLS.registry,[visible],context).find(e=>e.handler==='battleReduction'&&e.skillId===skillId&&e.ruleId===ruleId&&u.troops>=e.minimum)??null;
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
    for(const source of sources)for(const rule of source.equipmentModifiers??[]){
      const equipmentContext={...context,...source.facts};
      if(hook==='skillDamage'&&equipmentContext.battle===undefined&&unit&&details.opponent)equipmentContext.battle=unit.defense!==undefined||details.opponent.defense!==undefined?'siege':'field';
      if(EFFECTS.eligibleRule(rule,source,equipmentContext))effects.push({kind:'modifier',stat:rule.stat,operation:rule.operation,value:rule.value,source:'equipment',equipmentId:rule.equipmentId,sourceId:source.id});
    }
    if(hook==='damage')for(const source of sources)for(const grant of source.equipmentEvents??[]){const rule=grant.rule,e=rule.effects[0],row=unit?.skillEvents?.rules.find(r=>r.heroId===source.id&&r.equipmentId===grant.equipmentId&&r.ruleId===rule.id);if(rule.hook==='chargeHit'&&e.handler==='equipmentCharge'&&!row?.sortieUsed&&EFFECTS.eligibleRule({...rule,hook:'damage'},source,{...context,...source.facts}))effects.push({...e,source:'equipment',equipmentId:grant.equipmentId,sourceId:source.id});}
    if(hook==='damage'&&details.damageKind==='normal'){
      const mark=namedStatus(s,unit,'tigerMark'),markRule=mark&&equipmentEventRule(s,mark.sourceHeroId,mark.equipmentGrant),penalty=markRule?.trigger.tigerWatch?.penalty;
      if(mark&&penalty)for(const stat of ['criticalChance','criticalDamage'])effects.push({kind:'modifier',stat,operation:'add',value:-penalty*mark.stacks,source:'equipment',equipmentId:mark.equipmentGrant.equipmentId,sourceId:mark.sourceHeroId});
      const targetMark=namedStatus(s,details.opponent,'tigerMark');
      if(targetMark)for(const source of sources)for(const {rule,equipmentId} of source.equipmentEvents??[]){
        const t=rule.trigger.tigerWatch;
        if(!t||!EFFECTS.eligibleRule({...rule,hook:'damage'},source,{...context,...source.facts}))continue;
        for(const [stat,operation,value] of [['criticalChance','add',t.chance],['criticalDamage','add',t.damage],['damageDealt','percent',t.normalDamage]]){
          effects.push({kind:'modifier',stat,operation,value:value*targetMark.stacks,source:'equipment',equipmentId,sourceId:source.id});
        }
      }
    }
    if(hook==='damage'&&details.damageKind==='normal'&&context.battle==='field'&&unit?.sortieTroops>0)for(const source of sources)for(const grant of source.equipmentEvents??[]){const rule=grant.rule,row=unit.skillEvents?.rules.find(r=>r.heroId===source.id&&r.equipmentId===grant.equipmentId&&r.ruleId===rule.id);if(rule.trigger.battleFury&&row?.furyStart!==null&&row?.furyMinimum!==null&&Number.isFinite(row?.furyStart)&&EFFECTS.eligibleRule({...rule,hook:'damage'},source,{...context,...source.facts})){const stacks=Math.min(4,Math.floor((row.furyStart-row.furyMinimum)/(unit.sortieTroops*.1)+1e-9));for(const [stat,value] of [['damageDealt',.06],['damageTaken',.02]])if(stacks)effects.push({kind:'modifier',stat,operation:'percent',value:value*stacks,source:'equipment',equipmentId:grant.equipmentId,sourceId:source.id});}}
    // 通用攻城研究仅作用于已抵达、没有转入野战的围城部队；复用修正层按百分点叠加。
    if(registry===SKILLS.registry&&['damage','loss','skillDamage'].includes(hook)&&unit?.defense===undefined&&unit?.troops>0&&unit.progress>=1&&!unit.fieldTarget){
      const target=city(s,unit.to);
      if(target&&unitHostile(s,unit,target)){
        if(hook==='loss'||hook==='damage'&&details.damageKind==='normal')effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-technologyBonus(s,unit.owner,'besiegingDamageReduction')});
        if(hook==='skillDamage'||hook==='damage'&&details.damageKind==='normal')effects.push({kind:'modifier',stat:'damageDealt',operation:'percent',value:technologyBonus(s,unit.owner,'besiegingDamageBonus')});
      }
    }
    effects.push(...factionGrowthBonuses(s,sources,context,registry),...armyOrderBonuses(s,unit,hook,details),...councilModifierEffects(s,unit,hook,details),...cityDepartureEffects(s,unit,hook));
    if(unit?.jiufaXingshiAdvance) addXingshiCombatEffects(s,unit,hook,details,effects);
    for(const status of unit?.statuses||[])if((!status.skillModifier||hook==='production'||details.damageKind==='normal')&&(!status.equipmentGrant||hook!=='damage'||details.damageKind==='normal'||!((t=>t?.dragonMight||t?.marchPreparation)(equipmentEventRule(s,status.sourceHeroId,status.equipmentGrant)?.trigger)))&&status.modifiers.some(m=>m.hook===hook)&&statusAvailable(s,unit,status)&&EFFECTS.matchesCondition(modifierGrantCondition(status),context)&&!(status.negative&&hook!=='status'&&immuneToNegative(s,unit,status.type,true)))for(const m of status.modifiers)if(m.hook===hook)effects.push({kind:'modifier',...m,...(status.skillModifier?{sourceId:status.sourceHeroId,skillId:status.skillModifier.skillId}:status.equipmentGrant?{source:'equipment',equipmentId:status.equipmentGrant.equipmentId,sourceId:status.sourceHeroId}:{})});
    if(hook==='damage'&&details.damageKind==='normal'&&unit?.fieldTarget){const seen=new Set();for(const a of s.armies)if(a.owner===unit.owner&&a.fieldTarget&&a.fighting&&a.troops>0&&(a===unit||!isIsolated(s,unit)&&sameBattle(s,a,unit))){const q=skillContext(s,a,'aura');for(const e of EFFECTS.collect(registry,q.sources,q.context))if(e.handler==='battleReduction'&&a.troops>=e.minimum&&!seen.has(e.skillId)){const chosen=battleReductionRecipients(s,a,e);if(chosen.includes(unit)){seen.add(e.skillId);effects.push(e);}}}}
    if(hook==='damage'&&details.damageKind==='normal')for(const e of unit?.statuses||[])if(e.type==='reckless'&&e.bonusDamage&&statusAvailable(s,unit,e))effects.push({kind:'modifier',stat:'damageDealt',operation:'percent',value:e.bonusDamage,...(e.sortieGrant?{sourceId:e.sourceHeroId,skillId:e.sortieGrant.skillId}:{})});
    if(hook==='damage'&&details.damageKind==='normal')for(const row of unit?.skillEvents?.rules??[]){const rule=SKILLS.registry.byId[row.skillId]?.rules.find(r=>r.id===row.ruleId),effect=rule?.effects[0],source=sources.find(h=>h.id===row.heroId);if(effect?.handler==='combatModifiers'&&row.stacks>0&&EFFECTS.matchesCondition(effect.condition,context)&&(!rule.trigger.sameTarget||row.timedTarget?.[0]===details.opponent?.id&&row.timedTarget?.[1]===details.opponent?.owner)&&source&&(!source.blockCooldown||!registry.byId[row.skillId]?.cooldown)&&EFFECTS.eligibleRule({...rule,hook:'damage'},source,{...context,...source.facts}))for(const m of effect.modifiers)effects.push({...m,value:m.value*row.stacks,sourceId:row.heroId,skillId:row.skillId});}
    if(hook==='damage'&&details.damageKind==='normal')for(const row of unit?.skillEvents?.rules??[]){if(!row.battleBuff)continue;const rule=SKILLS.registry.byId[row.skillId]?.rules.find(r=>r.id===row.ruleId),effect=rule?.effects.find(e=>e.handler==='battlePackage'),source=sources.find(h=>h.id===row.heroId);if(effect&&source&&(!effect.duration||!row.windowUntil||s.time<row.windowUntil)&&EFFECTS.eligibleRule({...rule,hook:'damage',condition:undefined},source,context)){
      for(const m of effect.modifiers)effects.push({...m,sourceId:row.heroId,skillId:row.skillId});
      const multiplier=source.roles?.includes('deputy')?(effect.deputyReductionMultiplier??effect.reductionMultiplier):effect.reductionMultiplier;
      if(row.windowUntil>s.time){
        if(multiplier)effects.push({kind:'modifier',stat:'damageReductionAmplifier',operation:'add',value:multiplier-1});
        if(source.roles?.includes('commander')){
          if(effect.commanderReductionBonus)effects.push({kind:'modifier',stat:'damageReductionBonus',operation:'add',value:effect.commanderReductionBonus});
        }
      }
    }}
    if(hook==='damage'&&details.damageKind==='normal')for(const e of castStanceRows(s,unit))if(!castStanceActive(s,unit,e))effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-e.reduction,sourceId:e.sourceId,skillId:e.skillId});
    const expedition=skillExpedition(s,unit);if(expedition&&hook==='movement')effects.push({kind:'modifier',stat:'movementSpeed',operation:'percent',value:expedition.effect.speedBonus,sourceId:expedition.hero.id,skillId:unit.skillExpedition.skillId});
    if(hook==='production'&&unit?.defense!==undefined)effects.push(...civilBonuses(s,unit,effects));
    if(unit?.defense!==undefined&&(hook==='production'||hook==='damage'&&details.damageKind==='normal'))for(const e of unit.statuses??[]){
      const branches=choiceDefinition(e)?.cityBranches;if(!branches||!statusAvailable(s,unit,e))continue;
      const fighting=besiegers(s,unit).length>0;
      if(hook==='production'&&!fighting){effects.push({kind:'modifier',stat:'recruitment',operation:'percent',value:branches.recruitment,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});if(branches.grainProduction!==undefined)effects.push({kind:'modifier',stat:'grainProduction',operation:'percent',value:branches.grainProduction,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});}else if(hook==='damage'&&fighting)effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-branches.guard,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});
    }
    if(['damage','loss'].includes(hook))for(const e of unit?.statuses||[]){const c=choiceDefinition(e);if(c?.guard&&statusAvailable(s,unit,e))effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-c.guard,sourceId:e.sourceHeroId,skillId:e.skillChoice.skillId});}
    return effects;
  }
  const grantId=(type,hero,skill,rule)=>'effect:'+type+':'+hero+':'+skill+':'+rule;
  function residentEnemyGrant(e){const rule=SKILLS.registry.byId[e?.skillGrant?.skillId]?.rules.find(r=>r.id===e.skillGrant.ruleId);return rule?.scope==='resident'&&rule.hook==='combatTarget'&&rule.trigger.allBesiegers&&rule.effects.some(x=>x.handler==='grantUnitEndStatus'&&x.tether&&x.status===e.type);}
  function targetEnemyGrant(e){
    const rule=SKILLS.registry.byId[e?.skillGrant?.skillId]?.rules.find(r=>r.id===e.skillGrant.ruleId);
    return rule?.trigger?.initialTarget&&rule.effects.some(x=>x.handler==='grantUnitEndStatus'&&x.tether&&x.status===e.type);
  }
  function grantActive(s,u,e,pack=null){
    const g=e.skillGrant;if(!g)return true;
    const def=SKILLS.registry.byId[g.skillId],rule=def?.rules.find(r=>r.id===g.ruleId);if(!rule)return false;
    if(residentEnemyGrant(e)){const origin=s.cities.find(c=>c.id===e.sourceUnitId);if(!origin)return false;const {sources,context}=skillContext(s,origin,rule.hook,{}),source=sources.find(h=>h.id===e.sourceHeroId);return !!source&&source.owner===origin.owner&&EFFECTS.eligibleRule(rule,source,{...context,...source.facts});}
    if(targetEnemyGrant(e)){
      const origin=s.armies.find(a=>a.id===e.sourceUnitId);
      return !!origin&&origin.troops>0&&origin.hero===e.sourceHeroId&&origin.fighting&&unitHostile(s,origin,u)&&combatOpponent(s,origin)===u;
    }
    const pulse=rule.effects.find(x=>x.handler==='grantAuraStatus');
    if(pulse){const origin=s.armies.find(a=>a.id===e.sourceUnitId);return u.defense===undefined&&origin?.owner===u.owner&&origin.fieldJoinedAt===g.battleAt&&!!auraPulseEffect(s,origin,e.sourceHeroId,g.skillId,pulse.aura,true);}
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
    if(u.statuses?.some(e=>e.equipmentGrant))u.statuses=u.statuses.filter(e=>!e.equipmentGrant||equipmentGrantActive(s,u,e));
    // Without sustain/cast sources (and no granted statuses to validate) this call cannot change anything.
    if(!u.statuses?.some(e=>e.skillGrant||e.castGrant)&&!ownerProvidesHook(s,u.owner,'sustain')&&!heroProvidesHook(u.hero,'castResponse'))return;
    const pack=skillContext(s,u,'sustain');
    if(u.statuses)u.statuses=u.statuses.filter(e=>(!e.skillGrant||grantActive(s,u,e,pack))&&castGrantActive(s,u,e));
    const {sources,context}=pack,disrupted=misordered(s,u);
    for(const e of EFFECTS.collect(SKILLS.registry,sources,context))if(e.handler==='sustainStatus'){
      if(disrupted&&sources.find(source=>source.id===e.sourceId)?.roles.some(role=>['commander','deputy','resident'].includes(role)))continue;
      const id=grantId(e.status,e.sourceId,e.skillId,e.ruleId);
      if(!u.statuses?.some(x=>x.id===id))applyNamedStatus(s,u,e.status,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:e.sourceId,skillGrant:{skillId:e.skillId,ruleId:e.ruleId}});
    }
    for(const e of castStanceRows(s,u))if(!castStanceActive(s,u,e)){const id=grantId(e.restStatus,e.sourceId,e.skillId,e.ruleId);if(!u.statuses?.some(g=>g.id===id))applyNamedStatus(s,u,e.restStatus,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:e.sourceId,skillGrant:{skillId:e.skillId,ruleId:e.ruleId}});}
  }
  function allNamedStatuses(s,u,type){return (u?.statuses||[]).filter(e=>e.type===type&&statusAvailable(s,u,e)&&(!e.negative||!immuneToNegative(s,u,e.type)));}
  // Sparse v20 event records. Unit records end with their sources; hero cooldowns survive relocation.
  const eventObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const exactKeys=(v,keys)=>eventObject(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  let tickEventCandidates=null;
  function skillValue(s,unit,hook,stat,base,details={}){return EFFECTS.modify(base,stat,skillEffects(s,unit,hook,details));}
  function cityGrainCapacity(c,s,limit){
    const rules=siteRulesOf(c);
    if(rules)return Math.round(rules.granaryCapacity*(1+siteCapacityBonus(s,c.owner,siteKindOf(c),'grain',c.id)+technologyBonus(s,c.owner,'grainCapacity'))*(jiufaReserveOfficer(s,c)?1+SKILLS.jiufaReserve.capacityBonus:1)*rearMobilizationFactor(s,c,'grain'));
    const e=cityCapacityEntry(c,s),lim=limit===undefined?(s?cityRecruitLimit(c,s):cityRecruitLimit(c)):limit;
    if(e&&e.grainLimit===lim&&e.grainCap!==undefined)return e.grainCap;
    const base=(isPass(c)?CONFIG.passGrainCapacity:lim*CONFIG.grainCapacityPerRecruit)*(1+technologyBonus(s,c.owner,'grainCapacity'));
    const value=s?EFFECTS.modify(base,'grainCapacity',cityCapacityEffects(c,s)):base;
    if(e){e.grainLimit=lim;e.grainCap=value;}
    return value;
  }
  function cityMoneyCapacity(c,s,limit){
    const rules=siteRulesOf(c);
    if(rules)return Math.round(rules.vaultCapacity*(1+siteCapacityBonus(s,c.owner,siteKindOf(c),'money',c.id)+technologyBonus(s,c.owner,'moneyCapacity'))*rearMobilizationFactor(s,c,'money'));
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
    const fullPossible=!!state&&!!terrain&&(terrainFullSkills||terrainFullExternalEquipment||[unit.hero,...(unit.deputies??[])].some(id=>heroById(state,id)?.equipment));
    const full=fullPossible&&skillValue(state,unit,'movement','terrainFullImmunity',0,{terrainId:terrain.terrainId})>0;
    const immune=full||!!state&&!!terrain&&isMountain(terrain.terrainId)&&skillValue(state,unit,'movement','mountainPenaltyImmunity',0,{terrainId:terrain.terrainId})>0;
    const result={attack:1,taken:1,vulnerability:0,speed:1,charge:1},n=unit.troops||1,techView=state?attachmentTechnologyView(state,unit.owner):null;
    for(const {type,effects} of attachmentTypeRows){
      const rule=type.terrain,share=(unit[type.countField]??0)/n;
      const blocked=rule&&((rule.requiresRoad&&!terrain)||rule.blocked?.includes(terrain?.terrainId)&&!immune||(rule.blockedWater&&terrain?.waterType&&!full));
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
  function previewExpedition(s,from,ratio,heroId,attachment=null,deputyIds=[],councilSelections=[],finalTarget=null,launch){
    const c=city(s,from),explicit=attachment&&modernKinds.every(k=>Number.isSafeInteger(attachment[k]??0)&&(attachment[k]??0)>=0),legacy=attachment&&UNITS.byId[attachment.kind]?.implementation==='legacy'&&UNITS.legacyRatios.includes(attachment.ratio);
    const valid=attachment===null||explicit||legacy;
    if(!c||!Number.isFinite(ratio)||ratio<=0||!valid)return {ok:false,reason:'invalid',troops:0,cost:0,moneyCost:0,available:c?.grain??0};
    const local=localHeroes(s,c),validOfficer=id=>local.some(h=>h.id===id&&!jiufaCoupOfficerLocked(s,h));
    if(!Array.isArray(deputyIds)||deputyIds.length>1||deputyIds.includes(heroId)||deputyIds.some(id=>!validOfficer(id))||(!heroId&&deputyIds.length)||heroId&&!validOfficer(heroId))return {ok:false,reason:'hero',troops:0,cost:0,moneyCost:0,available:c.grain};
    const councils=quoteDepartureCouncils(s,from,heroId,deputyIds,councilSelections);if(!councils.ok)return {ok:false,reason:'council',councilReason:councils.reason,troops:0,cost:0,moneyCost:0,available:c.grain};
    const troops=expeditionTroops(s,c,ratio,heroId);
    const distance=expeditionDistanceQuote(s,from,finalTarget,{owner:c.owner,hero:heroId,deputies:deputyIds,troops},launch);
    if(distance===null)return {ok:false,reason:'route',troops,cost:0,moneyCost:0,available:c.grain};
    const cost=expeditionGrain(troops,s,c,heroId,deputyIds,councils.plans,finalTarget,(1+(distance?.grainIncrease??0))*(distance?.roadGrainFactor??1));
    const fraction=c.troops>0?troops/c.troops:0;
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
    return {ok:compositionOK&&troops>=30&&c.grain>=cost&&moneyAvailable+1e-9>=moneyCost,reason:!compositionOK?'composition':troops<30?'troops':c.grain<cost?'grain':moneyAvailable+1e-9<moneyCost?'money':null,troops,cost,available:c.grain,moneyCost,marchCost,trainingCost,moneyAvailable,carriedVeterans,carriedElites,veterans,elites,...counts,carried,...(distance&&!distance.roadOnly?{expeditionDistance:distance}:{}),...(distance?.roadGrainFactor>1?{roadGrainFactor:distance.roadGrainFactor}:{})};
  }
  function marchMoneyRate(s,owner){return CONFIG.marchMoneyPerSoldier*(1+technologyBonus(s,owner,'marchMoneyIncrease'))*(1-technologyBonus(s,owner,'marchMoney'));}
  // Query multiple locations once per logical rule, preserving multiple modifier rows in each rule.
  function combinedSkillValue(s,units,hook,stat,base,details={}){
    const seen=new Set(),effects=[];
    for(const unit of units.filter(Boolean)){const rows=skillEffects(s,unit,hook,details),key=e=>e.sourceId+'|'+e.skillId+'|'+e.ruleId;effects.push(...rows.filter(e=>!seen.has(key(e))));rows.forEach(e=>seen.add(key(e)));}
    return EFFECTS.modify(base,stat,effects);
  }
  function expeditionGrain(troops,s,c,heroId=null,deputyIds=[],councils=[],finalTarget=null,distanceFactor=1){
    const base=troops*CONFIG.grainPerSoldier;
    let adjusted=s&&c?combinedSkillValue(s,[c,{owner:c.owner,hero:heroId,deputies:deputyIds,troops}],'dispatchCost','dispatchGrainCost',base):base;
    // 军议粮耗修正必须进入同一份报价，预览与实际扣费使用完全相同的计划列表。
    if(s&&c&&Array.isArray(councils)&&councils.length){const facts={...skillFacts(s,c,'dispatchCost',{}),owner:c.owner},effects=[];for(const p of councils)for(const b of p?.bonuses??[])if(b.hook==='dispatchCost'&&b.stat==='dispatchGrainCost'&&EFFECTS.matchesCondition(b.condition,facts))effects.push({kind:'modifier',stat:'dispatchGrainCost',operation:b.operation,value:b.value,sourceId:p.heroId,skillId:p.skillId,ruleId:p.ruleId});if(effects.length)adjusted=EFFECTS.modify(adjusted,'dispatchGrainCost',effects);}
    const factionFactor=1-technologyBonus(s,c?.owner,'sortieGrainReduction');
    const siteFactor=c?1-technologyBonus(s,c.owner,`siteSortieGrainReduction:${c.id}`):1;
    const target=finalTarget?city(s,finalTarget):null;
    const targetProfile=s?.factionTechnologyProfiles?.[target?.owner];
    const routeReduction=c&&targetProfile&&!allied(s,c.owner,target.owner)
      ?technologyBonus(s,c.owner,`siteSortieGrainReductionByRoute:${targetProfile}:${c.id}:${target.id}`):0;
    const reassaultReduction=changanReassault(s,c,target)?.grainReduction??0;
    return Math.ceil(adjusted*factionFactor*siteFactor*(1-routeReduction)*(1-reassaultReduction)*distanceFactor-1e-9);
  }
  function grainProduction(s,c,copies,m){return (!c.owner||isPass(c)||c.publicSupport<20||c.grain>=prodGrainCap(c,s,m)?0:prodSkill(c,s,m,'grainProduction',c.grainRate*CONFIG.cityProductionPace*economicSupportFactor(s,c,m)*(1+prodPolitics(s,c,m).grainBonus))*prodFactor(s,c,m)*(1+technologyBonus(s,c.owner,'grain')+(liuyanPeaceActive(s,c.owner)?.1:0)+(liuyanReign(s,c.owner)?technologyBonus(s,c.owner,'grainWindow'):0)+(isRear(c)?technologyBonus(s,c.owner,'rearProduction'):0))*choiceProductionFactor(s,c)+copiedProduction(s,c,'grain',copies))*(1+technologyBonus(s,c.owner,'grainSpeed')+lowStockGrainSpeed(s,c,m))*(jiufaReserveOfficer(s,c)?1+SKILLS.jiufaReserve.grainBonus:1)*rearMobilizationFactor(s,c,'grainSpeed');}
  function moneyProduction(s,c,copies,m){return (!c.owner||isPass(c)||c.publicSupport<20||c.money>=prodMoneyCap(c,s,m)?0:prodSkill(c,s,m,'moneyProduction',c.moneyRate*CONFIG.moneyProductionPace*economicSupportFactor(s,c,m)*(1+prodPolitics(s,c,m).grainBonus))*prodFactor(s,c,m)*(1+technologyBonus(s,c.owner,'money')+adjacentMarketTax(s,c,m)+(isRear(c)?technologyBonus(s,c.owner,'rearProduction'):0))*(hasStatus(s,c,'levy')?.8:1)+copiedProduction(s,c,'money',copies))*(1+technologyBonus(s,c.owner,'moneySpeed'))*rearMobilizationFactor(s,c,'moneySpeed');}
  function factionMoney(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+c.money,0);}
  function factionMoneyProduction(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+moneyProduction(s,c),0);}
  function factionGrainProduction(s,owner){return s.cities.filter(c=>c.owner===owner).reduce((total,c)=>total+grainProduction(s,c),0);}
  function zhonghuiSkillIds(h){
    const form=SKILLS.jiufaZhonghui;
    if(h?.id!==form.hero)return undefined;
    return (SKILLS.registry.bindings[h.id]??[]).filter(id=>(id===form.active||id===form.passive)===(h.jiufaZhonghui===true));
  }
  function heroSkills(heroId,s){
    const h=s&&heroId===SKILLS.jiufaZhonghui.hero?heroById(s,heroId):null;
    const ids=(heroId===SKILLS.jiufaZhonghui.hero?zhonghuiSkillIds(h??{id:heroId}):SKILLS.registry.bindings[heroId])??[];
    return ids.map(id=>SKILLS.registry.byId[id]);
  }
  function applyZhonghuiRebelForm(h){
    const form=SKILLS.jiufaZhonghui;
    if(h.id!==form.hero||h.jiufaZhonghui)return false;
    Object.assign(h,form.attributes,{name:form.name,jiufaZhonghui:true});
    if(h.skillCareer){delete h.skillCareer['zhonghui.jingong'];if(!Object.keys(h.skillCareer).length)delete h.skillCareer;}
    return true;
  }
  function jiufaZhonghuiRebellion(s){
    const {faction}=SKILLS.jiufaZhonghui;
    return s?.scenario==='map'&&s.mapId==='jiufa'&&s.research?.shu?.eventChoices?.jf_shu_route_choice==='alternate'&&Object.hasOwn(factionsFor(s),faction);
  }
  function activateJiufaZhonghui(s){
    if(!jiufaZhonghuiRebellion(s)||s.ended)return false;
    const form=SKILLS.jiufaZhonghui,h=heroById(s,form.hero),c=city(s,form.site);
    return !!h&&h.owner===form.faction&&h.city===form.site&&c?.owner===form.faction&&!h.army&&!h.transfer&&!h.retreat&&!h.envoy&&applyZhonghuiRebelForm(h);
  }
  function validateJiufaZhonghui(s){
    const form=SKILLS.jiufaZhonghui,h=heroById(s,form.hero);
    for(const hero of s.heroes)if(hero.jiufaZhonghui!==undefined&&
      (hero!==h||hero.jiufaZhonghui!==true||hero.name!==form.name||!jiufaZhonghuiRebellion(s)))throw Error('钟会自立记录无效');
    if(s.skillRuntime?.[form.hero+':'+form.active]!==undefined&&!h?.jiufaZhonghui)throw Error('钟会神将冷却记录无效');
    for(const unit of [...s.armies,...s.cities]){
      if(unit.jiufaPoisonReadyAt!==undefined&&(!h?.jiufaZhonghui||!Number.isFinite(unit.jiufaPoisonReadyAt)||unit.jiufaPoisonReadyAt<0||unit.jiufaPoisonReadyAt>s.time+form.poisonCooldown))throw Error('钟会中毒间隔无效');
    }
  }
  const suppressedCombatHooks=new Set(['damage','loss','skillDamage','attributes','aura','morale','siege','injuryIntercept','casualty','capture','captureLoss','castResponse','fieldTargeting',...SKILLS.eventHooks]);
  function misordered(s,u){return !!u?.statuses?.some(e=>e.type==='misorder')&&hasStatus(s,u,'misorder');}
  function applyJiufaZhonghuiPoison(s,source,target,heroId){
    const form=SKILLS.jiufaZhonghui;
    if(heroId!==form.hero||!heroById(s,heroId)?.jiufaZhonghui||misordered(s,source)||target.troops<=0||(target.jiufaPoisonReadyAt??0)>s.time)return false;
    if(!applyNamedStatus(s,target,'poison',form.poisonDuration,source,{sourceHeroId:heroId}))return false;
    target.jiufaPoisonReadyAt=s.time+form.poisonCooldown;
    return true;
  }
  function heroProvidesHook(heroId,hook){return hookHeroIds(hook).has(heroId);}
  // Hook presence per faction is fixed for a tick; setHeroOwner invalidates the new owner's entry.
  function ownerProvidesHook(s,owner,hook){
    if(!owner)return false;
    const pool=tickHeroesByOwner?.get(owner)??s.heroes;
    if((equipmentHasGrants||equipmentHasModifiers)&&pool.some(h=>h.owner===owner&&h.equipment&&(equipmentModifiers(h,hook).length||EQUIPMENT.grantedSkills(h,equipmentCatalogue).some(g=>(SKILLS.registry.byHook[hook]?.[g.skillId]??[]).length))))return true;
    if(!tickHeroesByOwner){for(const h of pool)if(h.owner===owner&&heroProvidesHook(h.id,hook))return true;return false;}
    let hooks=tickOwnerHooks.get(owner);if(!hooks)tickOwnerHooks.set(owner,hooks=new Map());
    if(hooks.has(hook))return hooks.get(hook);
    for(const h of pool)if(heroProvidesHook(h.id,hook)){hooks.set(hook,true);return true;}
    hooks.set(hook,false);return false;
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
  function immuneToNegative(s,unit,statusType,statusOnly=false){return skillValue(s,unit,'status','negativeImmunity',0,{statusType})>0||((statusOnly||typeof statusType==='string')&&skillValue(s,unit,'status','negativeStatusImmunity',0,{statusType})>0);}
  function enforceProtections(s,unit){
    unit.morale=Math.max(unit.morale??100,moraleFloor(s,unit));
    if(unit.statuses)unit.statuses=unit.statuses.filter(e=>e.expiresAt>s.time&&!(e.negative&&immuneToNegative(s,unit,e.type,true)));
  }
  function isIsolated(s,unit){return !!unit?.statuses?.some(e=>e.type==='isolation'&&e.expiresAt>s.time);}
  function troopGuardDefinition(e){const g=e?.troopGuard;return g&&SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId)?.effects.find(x=>x.handler==='grantStatus'&&x.status===e.type&&x.removeBelowTroops!==undefined);}
  function cleanupTroopGuards(u){if(u.statuses)u.statuses=u.statuses.filter(e=>!e.troopGuard||u.troops>=troopGuardDefinition(e)?.removeBelowTroops);}
  function statusAvailable(s,unit,e){
    if(e.equipmentGrant&&!equipmentGrantActive(s,unit,e))return false;
    if(e.troopGuard&&unit.troops<troopGuardDefinition(e)?.removeBelowTroops)return false;
    if(e.skillChoice&&e.skillChoice.owner!==unit.owner)return false;
    if(!battleGrantActive(unit,e)||!castGrantActive(s,unit,e))return false;
    if((e.startsAt??0)>s.time||e.expiresAt<=s.time||!grantActive(s,unit,e))return false;
    // Council effects already granted survive the advisor leaving or losing the source city.
    if(!e.negative&&isIsolated(s,unit)&&(e.sourceUnitId&&e.sourceUnitId!==unit.id||e.sourceHeroId&&e.sourceHeroId!==(unit.hero??general(s,unit)?.id)))return false;
    return true;
  }
  function equipmentGrantActive(s,unit,e){const h=s.heroes.find(x=>x.id===e.sourceHeroId),origin=s.armies.find(a=>a.id===e.sourceUnitId),rule=h&&equipmentEventRule(s,h.id,e.equipmentGrant);if(rule?.trigger.dragonMight||rule?.trigger.tigerWatch)return e.source==='equipment'&&!!h.owner&&(e.negative||h.owner===unit.owner)&&equipmentGrantValid(s,h.id,e.equipmentGrant);return e.source==='equipment'&&!!origin&&h?.owner===origin.owner&&h.army===origin.id&&(origin.hero===h.id||origin.deputies?.includes(h.id))&&(!e.negative?origin===unit:true)&&equipmentGrantValid(s,h.id,e.equipmentGrant);}
  function hasStatus(s,unit,id){
    const type=EFFECTS.statusDefinition(id)?.id;if(!type)return false;
    return !!unit?.statuses?.some(e=>e.type===type&&statusAvailable(s,unit,e)&&(!e.negative||!immuneToNegative(s,unit,e.type,true)));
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
  function councilLinkedSource(s,unit,heroId){
    return !!unit&&unit.defense===undefined&&s.heroes.some(h=>h.id===heroId&&(h.councilArmy===unit.id||h.councilArmies?.includes(unit.id)));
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
  const battleEvents=BATTLE_EVENTS({recordActiveNegative:(...args)=>recordActiveNegative(...args),recordActiveHealing:(...args)=>recordActiveHealing(...args),recordActiveCastDamage:(...args)=>recordActiveCastDamage(...args),CONFIG, SKILLS, EFFECTS, ENGINE_MAP, equipmentEscapeRoute, beginEquipmentEscape, equipmentGrantValid, equipmentEventRule, equipmentEnhanceEffect, factionsFor, playerFaction, isRear, canPublicSupport, CATALOGUE, technologyBonus, hasYouzhou, technologyUnitEffect, specialistPairs, allied, city, linked, log, roadDistance, travelTime, friendlyRoute, passageProtected, unitHostile, routeDistance, transfers, applyValley, injuryChance, injurySource, battleInjuryRisk, injuryDamage, commitOfficerInjury, sortieHeroStats, general, strategist, combatPairStats, armyCombatStats, modifiers, combatRandom, cityMaxDurability, battleTerrain, attackSeesThrough, attackDamage, cityPolitics, clampCityDurability, production, cityCapacity, multiRoadSiegeRoads, skillEffects, grantId, residentEnemyGrant, validSustainSource, syncSkillStatuses, allNamedStatuses, exactKeys, targetEnemyGrant, skillValue, addCityMoney, addCityGrain, demobilizeGarrison, attachmentEffects, combinedSkillValue, moraleFloor, immuneToNegative, isIsolated, troopGuardDefinition, cleanupTroopGuards, statusAvailable, hasStatus, councilLinkedSource, validCouncilSource, get isFieldDuel(){return isFieldDuel}, get momentumDamageMultiplier(){return momentumDamageMultiplier}, get momentumDotSource(){return momentumDotSource}, get factionWindow(){return factionWindow}, get liuyanPeaceActive(){return liuyanPeaceActive}, get awardWhiteHorseVictory(){return awardWhiteHorseVictory}, get awardJiufaFieldDefeat(){return awardJiufaFieldDefeat}, get awardJiufaXingshi(){return awardJiufaXingshi}, get advanceMoraleThresholds(){return advanceMoraleThresholds}, get commitSkillEvent(){return commitSkillEvent}, get defeatCredits(){return defeatCredits}, get dispatchAttackEvents(){return dispatchAttackEvents}, get dispatchEquipmentArmor(){return dispatchEquipmentArmor}, get dispatchConsumedStatus(){return dispatchConsumedStatus}, get dispatchDefeatEvents(){return dispatchDefeatEvents}, get dispatchLossTakenEvents(){return dispatchLossTakenEvents}, get dispatchMarkHits(){return dispatchMarkHits}, get dispatchNormalAttackCounts(){return dispatchNormalAttackCounts}, get dispatchShieldEvents(){return dispatchShieldEvents}, get eventCandidates(){return eventCandidates}, get eventEligible(){return eventEligible}, get eventMemory(){return eventMemory}, get eventRow(){return eventRow}, get spendEventCooldown(){return spendEventCooldown}});
  const {isArmyVisible, statusEntries, statusNames, residentEndGrant, applyNamedStatus, applyEquipmentModifierGrant, isMountain, namedStatus, isExternalHelp, changeMorale, preparedStrikes, resolvePreparedInjury, combatHit, updateFortify, absorbShield, selfStatus, advanceRecovery, moraleLossRate, combatMoraleLossRate, yellowSiegeFactor, publicSupportBaseRate, publicSupportRate, changePublicSupport, changeNaturalPublicSupport, canAttack, statusTaken, nearbyArmies, sameBattle, deferDamage, advanceDeferredLoss, normalHitPackets, settleHits, rewardBattleDeaths, settleWoundedTransfers, roadPointCity, sameRoadPoint, woundedTransportEffect, planWoundedRoute, createWoundedTransport, transportIntercepted, advanceWoundedTransports, validateWoundedTransports, applyCasualties, expireEquipmentLamp, setCamp, changeArmyCamp, campGrainRate, campSupplyCity, campSupply, consumeCampGrain, advanceRest, healingSpeed, healWounded, validActiveSkill, activeSkillLoss, troopLossHit, dealTroopLoss, advanceStatuses, choiceDefinition, validStatus, roadSeparation, rejectNegativeStatus, applyStatus}=battleEvents;
  const actions=ACTIONS({CONFIG, XINGSHI_SORTIE, SKILLS, equipmentRetreatSpeed, armyRoute, changeMorale, jiufaCoupMarchSeconds:TECHNOLOGY_CATALOGUE.find("jf_wei_gaopingling").trigger.waveMarchSeconds, EFFECTS, ENGINE_MAP, factionsFor, DONGZHUO_RELIEF_SPEED, technologyBonus, roadDisruption, roadDisruptionActive, hasYouzhou, setFactionRuler, allied, city, linked, log, localHeroes, travelTime, armyDestination, modifiers, dismissGovernor, clampCityDurability, skillEffects, allNamedStatuses, skillValue, attachmentEffects, immuneToNegative, hasStatus, rejectNegativeStatus, supportSpeedBonus, casterUnit, get factionWindow(){return factionWindow}, get cleanupSkillEvents(){return cleanupSkillEvents}});
  const {expeditionDistanceQuote, advanceExpeditionDistance, validateExpeditionDistance, momentumRows, momentumWindowActive, momentumDamageMultiplier, beginMomentumWindow, momentumDotSource, recruitTokenRate, recruitmentChance, armyRouteTime, armyTravelTime, canDispatchTo, compressDispatchBan, hasOfficerStatus, applyOfficerStatus, officerDepartureQuote, forceOfficerDeparture, officerSkillTargets, skillCooldownDuration}=actions;
  function skillAvailability(s,heroId,skillId){
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId];
    if(s.ended||!h?.owner||!def||!SKILLS.hasHook(def,'cast')||!heroSkills(heroId,s).includes(def))return {ok:false,reason:'unavailable',remaining:0};
    if(h.retreat||h.transfer&&def.scope!=='faction'||(def.scope!=='faction'&&(!h.city||h.army)&&!(h.army&&def.rules.some(r=>r.hook==='cast'&&r.when?.unitKind?.includes('army')))))return {ok:false,reason:'away',remaining:0};
    const unit=h.city?city(s,h.city):s.armies.find(a=>a.id===h.army);
    if(def.sortieUses){const used=unit?.skillCastUses?.[heroId+':'+skillId];if(!Number.isSafeInteger(used)||used>=def.sortieUses)return {ok:false,reason:'sortieUses',remaining:0};}
    if(def.cooldown>0&&(hasOfficerStatus(s,h,'silence')||hasStatus(s,unit,'silence')||hasStatus(s,unit,'stun')||misordered(s,unit)&&unit.statuses.some(e=>e.type==='misorder'&&e.castLockedUntil>s.time)))return {ok:false,reason:'silenced',remaining:0};
    return EFFECTS.availability(def,s.skillRuntime[heroId+':'+skillId],s.time);
  }
  function supportSpeedBonus(s,a){return SKILLS.registry.byId[a.support?.skill]?.rules.flatMap(r=>r.effects||[]).find(x=>x.handler==='supportArmy')?.speedBonus??1;}
  function supportTargets(s,owner){return s.armies.filter(a=>a.owner===owner&&a.troops>0&&a.fighting);}
  // Support troops use the same treaty passage permissions as other armies.
  function supportRoute(s,from,to,owner){return from===to?[from]:armyRoute(s,from,to,owner);}
  function missionHome(s,a){
    const m=a.support;if(city(s,m.rally).owner===a.owner)return m.rally;
    // Graph distance from the original battlefield; no display coordinates.
    const distances=new Map([[m.destination,0]]),pending=new Set(s.cities.map(c=>c.id));
    while(pending.size){const id=[...pending].sort((x,y)=>(distances.get(x)??Infinity)-(distances.get(y)??Infinity))[0];if(!distances.has(id))break;pending.delete(id);
      if(city(s,id).owner===a.owner&&!isRear(city(s,id)))return id;
      for(const next of pending)if(linked(id,next,s)){const d=distances.get(id)+roadDistance(id,next,s);if(d<(distances.get(next)??Infinity))distances.set(next,d);}
    }return null;
  }
  function missionRoute(s,a,from){
    const m=a.support,goal=m.returning?missionHome(s,a):m.destination;
    if(!goal)return null;if(from===goal)return [from];
    if(!m.returning&&city(s,m.rally).owner===a.owner&&from!==m.rally){const route=friendlyRoute(s,from,m.rally,a.owner,true);if(route)return [...route,m.destination];}
    return supportRoute(s,from,goal,a.owner);
  }
  // Mechanism adapters quote all effects before the first state mutation. No hero-name dispatch.
  function applyYuanmenMark(...args){return battleEvents.applyYuanmenMark(...args);}
  function addWeiwu(...args){return battleEvents.addWeiwu(...args);}
  function yuanmenStacks(...args){return battleEvents.yuanmenStacks(...args);}
  function huweiStacks(...args){return battleEvents.huweiStacks(...args);}
  function consumeYuanmen(...args){return battleEvents.consumeYuanmen(...args);}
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
    if(e.selector==='battleFriend')targets=s.armies.filter(a=>allied(s,a.owner,host.owner)&&a.troops>0&&(a===host||sameBattle(s,host,a)));
    if(e.selector==='currentEnemy')targets=s.armies.filter(a=>a.id===host.fieldTarget&&sameBattle(s,host,a)&&unitHostile(s,host,a));
    if(e.selector==='roadEnemy')targets=s.armies.filter(a=>a.troops>0&&unitHostile(s,host,a)&&(host.defense!==undefined?(a.from===host.id||a.to===host.id):!!battleTerrain(host,a,s)));
    if(e.selector==='roadEnemy'&&e.cityRatio!==undefined&&host.defense===undefined){
      for(const id of new Set([host.from,host.to])){
        const c=city(s,id);
        if(c?.troops>0&&!isPass(c)&&!isRear(c)&&unitHostile(s,host,c))targets.push(c);
      }
    }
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
  function battleDisruptionTargets(s,h){
    const host=casterUnit(s,h);
    if(!h.jiufaZhonghui||!host||host.owner!==h.owner||host.withdrawal||host.troops<=0)return [];
    if(host.defense!==undefined){
      if(general(s,host)?.id!==h.id)return [];
      return [...besiegers(s,host)].sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id)).slice(0,1).map(a=>({id:a.id,kind:'army'}));
    }
    if(host.hero!==h.id||!host.fighting)return [];
    return activeTargets(s,h,{selector:host.fieldTarget?'currentEnemy':'siegeCity'}).filter(t=>t.kind!=='city'||city(s,t.id).troops>0);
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
  // Snapshot both selected combatants at once: matching-attribute effects must
  // compare the selected target, even if the unit currently attacks another.
  function duijiuDamage(s,host,target){
    const [own,enemy]=combatPairStats(s,host,target),cfg=SKILLS.caowei;
    return ['might','intelligence'].map(key=>Math.max(0,own?.[key]??0)*Math.min(cfg.duijiuMax,cfg.duijiuMin+Math.max(0,(own?.[key]??0)-(enemy?.[key]??0))*cfg.duijiuGapRate));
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
        return {ok:true,handler:e.handler,targetId,status:e.status,duration:target.intelligence<h.intelligence?e.lowerIntelligenceDuration:e.duration,armyId:target.army??null,armyStatus:e.armyStatus,armyDuration:e.armyDuration,armyDamage:e.armyDamageReduction??0};
      },
      commit(s,h,p,def){const host=casterUnit(s,h);applyOfficerStatus(s,p.targetId,p.status,p.duration,host);if(p.armyId){const army=s.armies.find(a=>a.id===p.armyId);applyNamedStatus(s,army,p.armyStatus,p.armyDuration,host,{sourceHeroId:h.id,activeSkill:{heroId:h.id,skillId:def.id}});if(p.armyDamage>0)applyModifierGrant(s,army,h.id,def.id,'cast',[{stat:'damageDealt',operation:'percent',value:-p.armyDamage}],p.armyDuration,true);}log(s,`${h.name}发动${def.name}，对${s.heroes.find(x=>x.id===p.targetId).name}尝试施加${p.duration}秒禁言。`);return true;}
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
    castBattleDisruption:{
      targets:battleDisruptionTargets,
      quote(s,h,e,targetId){
        const selected=battleDisruptionTargets(s,h).find(t=>t.id===targetId);
        if(!selected)return {ok:false,reason:'target'};
        const host=casterUnit(s,h),form=SKILLS.jiufaZhonghui;
        const target=selected.kind==='city'?city(s,targetId):s.armies.find(a=>a.id===targetId);
        const enemies=selected.kind==='city'?[]:host.defense!==undefined?besiegers(s,host):
          s.armies.filter(a=>sameBattle(s,host,a)&&unitHostile(s,host,a));
        const others=enemies.filter(a=>a!==target).sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id)).slice(0,form.secondaryLimit);
        const packets=[target,...others].map((unit,index)=>{
          const {ratio,duration,lock}=index===0?form.primary:form.secondary;
          return {targetId:unit.id,duration,lock,amount:Math.max(0,combatPairStats(s,host,unit)[0].intelligence)*ratio};
        });
        return {ok:true,handler:e.handler,targetId,packets};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h),activeSkill={heroId:h.id,skillId:def.id};
        for(const packet of p.packets){
          const target=city(s,packet.targetId)??s.armies.find(a=>a.id===packet.targetId);
          if(!target||target.troops<=0)continue;
          const applied=applyNamedStatus(s,target,'misorder',packet.duration,host,{sourceHeroId:h.id,activeSkill,castLock:packet.lock});
          if(applied)applyJiufaZhonghuiPoison(s,host,target,h.id);
          dealTroopLoss(s,target,packet.amount,host,{activeSkill});
        }
        log(s,`${h.name}发动${def.name}。`);return true;
      }
    },
    castWeiwustrike:{
      targets:activeTargets,
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);
        if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!target||!activeTargets(s,h,e).some(x=>x.id===targetId))return {ok:false,reason:'target'};
        const enemies=s.armies.filter(a=>a!==target&&a.troops>0&&sameBattle(s,host,a)&&unitHostile(s,host,a)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,e.limit-1);
        const amount=Math.max(0,armyCombatStats(s,host).intelligence)*e.ratio;
        return {ok:true,handler:e.handler,targetId,duration:e.duration,packets:[target,...enemies].map(a=>({targetId:a.id,amount}))};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h),activeSkill={heroId:h.id,skillId:def.id};
        for(const packet of p.packets){const target=s.armies.find(a=>a.id===packet.targetId);if(target?.troops>0)dealTroopLoss(s,target,packet.amount,host,{activeSkill});}
        let applied=false;
        for(const packet of p.packets){const target=s.armies.find(a=>a.id===packet.targetId);if(target?.troops>0&&applyNamedStatus(s,target,'starvation',p.duration,host,{sourceHeroId:h.id}))applied=true;}
        if(applied)addWeiwu(s,host);log(s,`${h.name}发动${def.name}。`);return true;
      }
    },
    castLumengStrike:{
      targets:activeTargets,
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),available=activeTargets(s,h,e),ids=Array.isArray(targetId)?targetId:[targetId];
        if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!ids.length||ids.length>2||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!available.some(t=>t.id===id)))return {ok:false,reason:'target'};
        const amount=Math.max(0,armyCombatStats(s,host).intelligence)*SKILLS.shenLumeng.activeRatio;
        return {ok:true,handler:e.handler,packets:ids.map(id=>({targetId:id,amount}))};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h),activeSkill={heroId:h.id,skillId:def.id};if(!host)return false;
        for(const packet of p.packets){const target=s.armies.find(a=>a.id===packet.targetId);if(!target||target.troops<=0)continue;dealTroopLoss(s,target,packet.amount,host,{activeSkill});if(target.troops>0)battleEvents.applyYehuo(s,target,host);}
        log(s,`${h.name}发动${def.name}。`);return true;
      }
    },
    castDuijiu:{
      targets:activeTargets,
      quote(s,h,e,targetId){const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!target||!activeTargets(s,h,e).some(x=>x.id===targetId))return {ok:false,reason:'target'};return {ok:true,handler:e.handler,targetId,amount:duijiuDamage(s,host,target).reduce((sum,n)=>sum+n,0)};},
      commit(s,h,p,def){const host=casterUnit(s,h),target=s.armies.find(a=>a.id===p.targetId),activeSkill={heroId:h.id,skillId:def.id};if(!host||!target)return false;const stolen=battleEvents.stealCaoStats(s,host,target),amounts=duijiuDamage(s,host,target);for(const amount of amounts)if(target.troops>0)dealTroopLoss(s,target,amount,host,{activeSkill});if(stolen&&host.troops>0)addWeiwu(s,host);log(s,`${h.name}发动${def.name}。`);return true;}
    },
    castYuanMode:{
      targets:activeTargets,
      quote(s,h,e,targetId){const host=casterUnit(s,h);if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||host.id!==targetId)return {ok:false,reason:'target'};return {ok:true,handler:e.handler,targetId,nextMode:(host.yuanMode??'attack')==='attack'?'summon':'attack'};},
      commit(s,h,p,def){const host=casterUnit(s,h);if(!host||host.id!==p.targetId)return false;host.yuanMode=p.nextMode;log(s,`${h.name}切换${p.nextMode==='attack'?'进攻':'调兵'}形态。`);return true;}
    },
    castYuanHeal:{
      targets:activeTargets,
      quote(s,h,e,targetId){const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!target||!activeTargets(s,h,e).some(t=>t.id===targetId)||!(target.wounded>0)||hasStatus(s,target,'healBlock'))return {ok:false,reason:'target'};const amount=Math.min(target.wounded,target.wounded*e.ratio+Math.max(0,armyCombatStats(s,host).intelligence)*SKILLS.yuanForm.healIntelligence);return {ok:true,handler:e.handler,targetId,amount};},
      commit(s,h,p,def){const host=casterUnit(s,h),target=s.armies.find(a=>a.id===p.targetId);if(!host||!target)return false;const healed=healWounded(s,target,p.amount,host,{sourceHeroId:h.id});if(healed>0&&(host.yuanMode??'attack')==='summon'){if(activeCastDamageFrame?.state===s)activeCastDamageFrame.yuanSummon=host;else summonYuanCavalry(s,host);}log(s,`${h.name}发动${def.name}。`);return true;}
    },
    castFeiCover:{
      targets:activeTargets,
      quote(s,h,e,targetId){const host=casterUnit(s,h);if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||host.id!==targetId)return {ok:false,reason:'target'};const allyCount=s.armies.filter(a=>a!==host&&a.troops>0&&!isIsolated(s,a)&&allied(s,host.owner,a.owner)&&sameBattle(s,host,a)).length;return {ok:true,handler:e.handler,targetId,allyCount};},
      commit(s,h,p,def){const host=casterUnit(s,h);if(!host||host.id!==p.targetId)return false;applyNamedStatus(s,host,'cover',SKILLS.shenZhang.coverDuration,host,{sourceHeroId:h.id});log(s,`${h.name}发动${def.name}。`);return true;}
    },
    castFeiHeal:{
      targets:activeTargets,
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),c=SKILLS.shenZhang;if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||host.id!==targetId)return {ok:false,reason:'target'};
        const stacks=s.armies.filter(a=>a!==host&&unitHostile(s,host,a)&&sameBattle(s,host,a)).reduce((n,a)=>n+huweiStacks(s,a),0);
        const ratio=Math.min(c.healMax,c.healBase+stacks*c.healPerStack),might=Math.max(0,armyCombatStats(s,host).might);
        const friends=s.armies.filter(a=>a.troops>0&&a.wounded>0&&allied(s,host.owner,a.owner)&&(a===host||sameBattle(s,host,a))).sort((a,b)=>a.troops/(a.sortieTroops||1)-b.troops/(b.sortieTroops||1)||a.id.localeCompare(b.id)).slice(0,c.healLimit);
        const packets=friends.map(a=>({targetId:a.id,amount:a.wounded*c.healWounded+might*ratio}));
        const amount=packets.reduce((sum,p)=>{const a=s.armies.find(x=>x.id===p.targetId);return sum+(hasStatus(s,a,'healBlock')||a!==host&&isIsolated(s,a)?0:Math.min(a.wounded,p.amount));},0);
        if(!(amount>0))return {ok:false,reason:'target'};return {ok:true,handler:e.handler,targetId,packets,amount};
      },
      commit(s,h,p,def){const host=casterUnit(s,h);if(!host||host.id!==p.targetId)return false;for(const packet of p.packets){const target=s.armies.find(a=>a.id===packet.targetId);if(target)healWounded(s,target,packet.amount,host,{sourceHeroId:h.id});}log(s,`${h.name}发动${def.name}。`);return true;}
    },
    castProtectAlly:{
      targets:activeTargets,
      quote(s,h,e,targetId){const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!target||!activeTargets(s,h,e).some(t=>t.id===targetId))return {ok:false,reason:'target'};return {ok:true,handler:e.handler,targetId};},
      commit(s,h,p,def){const source=casterUnit(s,h),target=s.armies.find(a=>a.id===p.targetId);if(!source||!target||target.troops<=0)return false;battleEvents.addSijie(s,target,source);battleEvents.addHuace(s,target,source);log(s,`${h.name}发动${def.name}。`);return true;}
    },
    castMarkedStrike:{
      targets:activeTargets,
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),target=s.armies.find(a=>a.id===targetId);
        if(!host||host.withdrawal||!host.fighting||!host.fieldTarget||!target||!activeTargets(s,h,e).some(x=>x.id===targetId))return {ok:false,reason:'target'};
        const enemies=s.armies.filter(a=>a!==target&&a.troops>0&&sameBattle(s,host,a)&&unitHostile(s,host,a)).sort((a,b)=>yuanmenStacks(s,b,host)-yuanmenStacks(s,a,host)||a.id.localeCompare(b.id)).slice(0,e.secondaryLimit);
        const units=[target,...enemies],might=Math.max(0,armyCombatStats(s,host)[e.attribute]);
        const packets=units.map((a,index)=>{const stacks=yuanmenStacks(s,a,host),consume=index===0?Math.min(stacks,e.maxStacks):stacks,ratio=index===0?e.ratio+consume*e.perStack:Math.min(e.secondaryMaxRatio,e.secondaryRatio+consume*e.secondaryPerStack);return {targetId:a.id,consume,amount:might*ratio};});
        return {ok:true,handler:e.handler,packets};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h),activeSkill={heroId:h.id,skillId:def.id};
        for(const packet of p.packets){const target=s.armies.find(a=>a.id===packet.targetId);if(!target||target.troops<=0)continue;consumeYuanmen(s,target,host,packet.consume);dealTroopLoss(s,target,packet.amount,host,{activeSkill});}
        log(s,`${h.name}发动${def.name}。`);return true;
      }
    },
    castStrike:{
      quote(s,h,e,targetId){
        const host=casterUnit(s,h),selected=activeTargets(s,h,e).find(x=>x.id===targetId);
        if(!host||host.withdrawal||!selected)return {ok:false,reason:'target'};
        if(selected.kind==='city')return {ok:true,handler:e.handler,targetId,city:true,amount:city(s,targetId).troops*e.cityRatio};
        const target=s.armies.find(a=>a.id===targetId);
        const officer=s.heroes.find(x=>x.id===target.hero),stats=combatPairStats(s,host,target)[0];
        if(!EFFECTS.statusDefinition(e.injuredStatus))return {ok:false,reason:'unavailable'};
        return {ok:true,handler:e.handler,targetId,officerId:officer?.id??null,injured:!!officer?.injuryRemaining,amount:(stats?.[e.attribute]??0)*e.ratio,injuryChance:e.injuryChance,injuredStatus:e.injuredStatus,duration:e.duration};
      },
      commit(s,h,p,def){
        const host=casterUnit(s,h);
        if(p.city){
          const target=city(s,p.targetId);
          dealTroopLoss(s,target,p.amount,host,{activeSkill:{heroId:h.id,skillId:def.id}});
          log(s,`${h.name}发动${def.name}，射击${target.name}守军。`);
          return true;
        }
        const target=s.armies.find(a=>a.id===p.targetId),officer=s.heroes.find(x=>x.id===p.officerId),before=target.troops;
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
      targets:(s,h)=>s.cities.filter(c=>h.city&&c.owner===h.owner&&c.id!==h.city&&!isRear(c)&&linked(h.city,c.id,s)).map(c=>({id:c.id,kind:'city'}))
    },
    redirectArmy:{
      targets:(s,h,e)=>{const a=casterUnit(s,h);if(!a||a.defense!==undefined||a.fighting)return [];const start=a.progress>=1?a.to:(a.progress<.5?a.from:a.to);return s.cities.filter(c=>c.owner===a.owner&&c.id!==start&&!isRear(c)&&friendlyRoute(s,start,c.id,a.owner)).map(c=>({id:c.id,kind:'city'}));},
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
          if(req==='field'&&!field||req==='water'&&!(field&&['river','greatRiver'].includes(ENGINE_MAP.travelFor(s,host.from,host.to)?.waterType))||req==='smarter'&&!(armyCombatStats(s,host).intelligence>(strategist(s,selected)?.intelligence??30))||req==='wounded'&&!(selected.wounded>0)||req==='ordinaryCity'&&(selected.defense===undefined||isPass(selected)))return {ok:false,reason:'condition'};
        }
        if(e.grainCost>0&&(host.defense===undefined||host.grain<e.grainCost))return {ok:false,reason:'grain'};
        const packets=[];
        for(const p of e.packets){
          const statuses=p.target==='selected'&&e.loneStatuses&&available.length===1?e.loneStatuses:p.statuses;
          if(statuses.some(x=>{const d=EFFECTS.statusDefinition(x.type);return !d||x.until&&(!d.negative||['burnStores','storesBurning','lastStand'].includes(d.id));}))return {ok:false,reason:'unavailable'};
          let units;
          if(p.target==='mostTargetedFriend'){
            const locks=new Map();
            for(const army of s.armies)if(sameBattle(s,host,army)&&unitHostile(s,host,army)&&army.fieldTarget){
              locks.set(army.fieldTarget,(locks.get(army.fieldTarget)??0)+1);
            }
            units=s.armies.filter(a=>a.owner===host.owner&&sameBattle(s,host,a)&&locks.has(a.id))
              .sort((a,b)=>locks.get(b.id)-locks.get(a.id)||a.troops-b.troops||a.id.localeCompare(b.id)).slice(0,p.limit);
          }else{
            units=p.target==='self'?[host]:p.target==='selected'?selectedUnits:p.target==='selectedBattleEnemies'?s.armies.filter(a=>a===selected||sameBattle(s,selected,a)).filter(a=>unitHostile(s,host,a)):s.armies.filter(a=>sameBattle(s,host,a)&&unitHostile(s,host,a)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,p.limit);
          }
          for(const u of units)packets.push({targetId:u.id,statuses:statuses.map(x=>({...x,duration:x.waterDuration&&u.from&&ENGINE_MAP.travelFor(s,u.from,u.to)?.waterType?x.waterDuration:x.duration})),morale:p.morale??0,modifiers:p.modifiers??null,duration:p.duration??0,negative:!!p.negative});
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
        const ratio=e.fixedTroops===undefined?e.ratio:(e.fixedTroops+1e-7)/city(s,h.city).troops,order=previewExpedition(s,h.city,ratio,h.id,null,[],[],targetId,{direct:true});if(!order.ok)return order;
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
        if(e.kind!=='order'||!Number.isFinite(e.ratio)||e.ratio<=0||e.ratio>.9||!Number.isFinite(e.speedBonus)||e.speedBonus<=0||e.speedBonus>3)return {ok:false,reason:'unavailable'};
        const target=supportTargets(s,h.owner).find(a=>a.id===targetId);
        if(!target)return {ok:false,reason:'target'};
        if(!h.city||h.army||h.transfer||h.retreat)return {ok:false,reason:'away'};
        if(!canDispatchTo(s,h.owner,city(s,target.to).owner))return {ok:false,reason:'ban'};
        const support={skill:skillId,targetId:target.id,rally:target.from,destination:target.to,returning:false,shieldGranted:false};
        const route=missionRoute(s,{owner:h.owner,support},h.city);
        if(!route||route.length<2)return {ok:false,reason:'route'};
        const quote=previewExpedition(s,h.city,e.ratio,h.id,null,[],[],target.to,{path:route});if(!quote.ok)return quote;
        return {...quote,handler:e.handler,ratio:e.ratio,route,support};
      },
      commit(s,h,p,def){
        if(!send(s,h.city,p.support.destination,p.ratio,h.id,[],null,false,[],p.support.destination,p.route))return false;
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
    const roles=h.city?['resident',...(def.id===SKILLS.jiufaZhonghui.active&&general(s,unit)?.id===h.id?['commander']:[]),...(cityGovernor(s,unit)?.id===h.id?['governor']:[])]:unit?[...(unit.hero===h.id?['commander']:[]),...(unit.deputies?.includes(h.id)?['deputy']:[])]:[];
    return EFFECTS.collect(SKILLS.registry,[{id:h.id,owner:h.owner,roles,nativeSkillIds:zhonghuiSkillIds(h),facts:skillSourceFacts(s,h,unit),...(h.equipment?{enhanceEquipmentEffect:(skillId,ruleId,index,effect)=>EQUIPMENT.enhanceEffect(h,skillId,ruleId,index,effect,equipmentCatalogue)}:{})}],{hook:'cast',unitKind:unit?.defense!==undefined?'city':'army',owner:h.owner,publicSupport:unit?.publicSupport,troops:unit?.troops}).filter(e=>e.skillId===def.id);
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
  function listSkillActions(s,heroId){return heroSkills(heroId,s).filter(def=>SKILLS.hasHook(def,'cast')).map(def=>({id:def.id,name:def.name,description:def.description,scope:def.scope,maxTargets:Math.max(1,...def.rules.flatMap(r=>r.effects.map(e=>e.maxTargets??1))),maxUses:def.sortieUses??def.maxUses??null,usageScope:def.sortieUses?'sortie':'game',uses:def.sortieUses?(casterUnit(s,s.heroes.find(h=>h.id===heroId))?.skillCastUses?.[heroId+':'+def.id]??def.sortieUses):(s.skillRuntime[heroId+':'+def.id]?.uses??0),availability:skillAvailability(s,heroId,def.id)}));}
  function listSkillTargets(s,heroId,skillId){
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId];
    if(!h?.owner||!def||!heroSkills(heroId,s).includes(def)||!SKILLS.hasHook(def,'cast'))return [];
    const effects=castEffects(s,h,def),first=effects[0];
    if(!first||!Object.hasOwn(skillActions,first.handler))return [];
    return skillActions[first.handler].targets(s,h,first).map(target=>({...target,quote:quoteSkill(s,heroId,skillId,target.id)}));
  }
  function previewSupport(s,heroId,targetId){return quoteSkill(s,heroId,'jiuzhu',targetId);}
  // One synchronous cast may create several damage packets; record it only once.
  let activeCastDamageFrame=null;
  function recordActiveCastDamage(s,source,origin,amount){
    const frame=activeCastDamageFrame;
    if(frame&&frame.state===s&&frame.unit===source&&origin?.heroId===frame.heroId&&origin?.skillId===frame.skillId&&amount>0)frame.hit=true;
  }
  function recordActiveHealing(s,unit,amount){if(activeCastDamageFrame?.state===s&&amount>0)activeCastDamageFrame.healed.add(unit);}
  function recordActiveNegative(s,target,status,reflected){const f=activeCastDamageFrame;if(f?.state===s&&!reflected&&f.heroId==='s_lumeng'&&f.unit?.hero==='s_lumeng'&&status.negative&&status.sourceUnitId===f.unit.id&&unitHostile(s,f.unit,target))f.lumengNegative=true;}
  function castSkill(s,heroId,skillId,targetId){
    // Never accept a caller-supplied quote: ownership, route, resources and cooldown are rechecked.
    const quote=quoteSkill(s,heroId,skillId,targetId);if(!quote.ok)return quote;
    const h=s.heroes.find(h=>h.id===heroId),def=SKILLS.registry.byId[skillId],key=heroId+':'+skillId;
    const unit=casterUnit(s,h),huace=unit&&namedStatus(s,unit,'huace'),nextCooldown=unit?.huaceCooldownReady===true;
    const cooldown=Math.max(0,skillCooldownDuration(s,h,def.cooldown??0)-(h.equipment?EQUIPMENT.cooldownReduction(h,skillId,equipmentCatalogue):0))*(nextCooldown ? SKILLS.baimen.moushiCooldownFactor : 1);
    const activation=EFFECTS.activated({...def,cooldown},s.skillRuntime[key],s.time);
    // Resource-consuming order first; all other supported commits are infallible after the quote.
    const plans=[...quote.plans].sort((a,b)=>Number(b.handler==='supportArmy')-Number(a.handler==='supportArmy'));
    const previousFrame=activeCastDamageFrame,frame={state:s,unit,heroId,skillId,hit:false,healed:new Set()};
    activeCastDamageFrame=frame;
    try{for(const plan of plans)if(!skillActions[plan.handler].commit(s,h,plan,def))return {ok:false,reason:'order'};}
    finally{activeCastDamageFrame=previousFrame;}
    if(def.sortieUses)casterUnit(s,h).skillCastUses[key]++;
    s.skillRuntime[key]=activation.runtime;
    for(const recipient of frame.healed){
      if(recipient.hero!=='s_yuanshao'||!recipient.fighting||!recipient.fieldTarget||recipient.troops<=0||(recipient.yuanBuffReadyAt??0)>s.time)continue;
      const rule=eventCandidates(s,recipient).find(r=>r.skillId==='s_yuanshao.taohuidaishi'&&r.rule.effects.some(e=>e.handler==='yuanHealBuff'));
      if(!rule||!eventEligible(s,recipient,rule,{battle:'field'}))continue;
      recipient.yuanBuffUntil=s.time+SKILLS.yuanForm.healBuffDuration;recipient.yuanBuffReadyAt=s.time+SKILLS.yuanForm.healBuffCooldown;
      applyNamedStatus(s,recipient,'shield',SKILLS.yuanForm.healBuffDuration,recipient,{sourceHeroId:recipient.hero,shieldAmount:SKILLS.yuanForm.healShield});
    }
    if(frame.yuanSummon)summonYuanCavalry(s,frame.yuanSummon);
    if(frame.lumengNegative&&unit?.troops>0&&unit.fighting&&unit.fieldTarget&&!misordered(s,unit)&&(unit.lumengShieldReadyAt??0)<=s.time){unit.lumengShieldReadyAt=s.time+SKILLS.shenLumeng.shieldCooldown;applyNamedStatus(s,unit,'shield',SKILLS.shenLumeng.shieldDuration,unit,{sourceHeroId:h.id,shieldAmount:SKILLS.shenLumeng.shield});}
    if(nextCooldown)delete unit.huaceCooldownReady;
    if(huace&&frame.hit&&combatRandom(s)<SKILLS.baimen.moushiChance&&battleEvents.addMoushi(s,unit))unit.huaceCooldownReady=true;
    applyCastResponses(s,h,skillId);if(unit?.defense===undefined&&unit?.fighting)battleEvents.lumengReact(s,unit);return {ok:true};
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
  // 驻城价值与武将调遣实现在 engine-ai-officers.js：这里只做依赖注入与同名绑定，
  // 引擎其余 AI（出兵、防守、施技）继续按下述名字调用。
  const aiOfficers=AI_OFFICERS({jiufaCoupOfficerLocked:(s,h)=>jiufaCoupOfficerLocked(s,h),CONFIG,EFFECTS,SKILLS,WORLD,ENGINE_MAP,EMPTY_NEIGHBORS,aiAppointGovernors,aiArrivalTime,aiDefensePlan:(s,owner,objective,context)=>aiDefensePlan(s,owner,objective,context),aiFactions,allied,besiegers,calendarDate,canAppointGovernor,canGovern,canStartTransfer,city,cityGovernor,collectConditionFields,factionRuler,factionsFor,friendlyRoute,heroEffectiveStats,heroTransferSpeed,isMountain,isPass,isRear,linked,localHeroes,log,roadIndex,roadsFor,routeDistance,skillAvailability,startHeroTransfer,transferRemaining,unitHostile});
  const {AI_CITY_CAST_HANDLERS,AI_FIELD_CAST_HANDLERS,stationModifierScore,stationStatusPoints,stationPressure,stationDefenseValue,stationedProfile,aiCanLeadSortie,aiOfficerFacts,aiStationPlan,aiOfficerRole,aiGovernor,aiGovernancePlan,aiOfficerCandidates,aiManageOfficers}=aiOfficers;

  // AI 目标估值与城市权重簇的实现在 engine-ai-targeting.js：这里只做依赖注入与同名绑定，
  // 攻城需求、目标评分、远程走廊权重与 targetBias 读写／校验继续按原名调用。
  // aiTargetDefenseFactor 读取 ai-officers 的 stationDefenseValue，所以注入必须排在武将
  // 调遣模块解构之后；engine-faction-events.js 又依赖 setCityTargetBias／clearCityTargetBias，
  // 所以必须排在功业事件注入之前，避免 TDZ。
  const aiTargeting=AI_TARGETING({CONFIG,EMPTY_NEIGHBORS,allied,armyDestination,canDispatchTo,city,cityCapacity,cityMaxDurability,exactKeys,factionPolicy,factionRuler,factionsFor,isPass,linked,roadDistance,roadIndex,roadsFor,siegeWear,stationDefenseValue,supplyIncomingCargo:(s,c)=>supplyIncomingCargo(s,c)});
  const {rulerAllowsOffense,aiTroopRequirement,aiTargetDefenseFactor,aiAttackRequirement,aiTargetReinforcements,aiProjectedAttackRequirement,aiTargetValue,aiCityTargetBias,setCityTargetBias,clearCityTargetBias,aiDistantTargetRoute,aiForwardedTargetBias,aiEffectiveTargetBias,initialTargetBias,validateTargetBias}=aiTargeting;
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
  // 同城编队对实际进攻末段的适应收益，最多加15%；不改选路与跨城调将。
  function aiOfficerRoadWeight(s,c,a,objective){
    const target=objective&&city(s,objective);
    if(!target||allied(s,c.owner,target.owner))return 1;
    const routeKey=`road:${c.owner}:${c.id}:${target.id}`;
    const route=aiSquadMemo?.has(routeKey)?aiSquadMemo.get(routeKey):armyRoute(s,c.id,target.id,c.owner);
    if(aiSquadMemo&&!aiSquadMemo.has(routeKey))aiSquadMemo.set(routeKey,route);
    if(!route||route.length<2)return 1;
    const from=route[route.length-2],to=target.id,map=ENGINE_MAP.forState(s),road=map.travel(from,to);
    if(!road)return 1;
    const unit={...a,owner:c.owner,from,to},movement=skillEffects(s,unit,'movement',{terrainId:road.terrainId,waterType:road.waterType??'none'});
    let speedGain=0,damageGain=0;
    if(map.id===ENGINE_MAP.defaultId){
      const terrain=map.terrainTypes[road.terrainId],water=road.waterSpeedFactor;
      const recovery=stat=>Math.max(0,Math.min(1,EFFECTS.modify(0,stat,movement)));
      speedGain=(1-(terrain?.speed??1))*recovery('terrainSlowReduction')+(1-water)*recovery('riverSlowReduction');
      // 地形伤害只在野战结算，作为途中遇敌的次要收益，不算作攻城增伤。
      const raw=road.damageFactor??1,context={battle:'field',targetKind:'army',damageKind:'normal',terrainId:road.terrainId,waterType:road.waterType??'none'};
      damageGain=Math.max(0,Math.min(1,skillValue(s,unit,'damage','terrainDamage',raw,context))-raw);
      const terrainDamage=terrain?.damage??1;
      if(isMountain(road.terrainId)&&EFFECTS.modify(0,'mountainPenaltyImmunity',movement)>0)damageGain=Math.max(damageGain,Math.max(0,raw/terrainDamage-raw));
    }else{
      const stacks=jiufaReserveStacks(jiufaReserveCommander(s,c.owner,a.hero));
      const relief=stacks*SKILLS.jiufaReserve.roadReliefPerStack;
      if(relief){
        const seconds=road.seconds??road.baseSeconds;
        speedGain=seconds>0?ENGINE_MAP.roadPenaltyRecovery(road.flatSeconds/seconds,relief):0;
        damageGain=Math.max(0,map.combatDamageFactor('siege','attacker',from,to,relief)-map.combatDamageFactor('siege','attacker',from,to));
      }
    }
    return 1+Math.min(.15,Math.max(0,speedGain)*.15+damageGain*.2);
  }
  function aiSquadPower(s,c,a,siegeDetails=null,objective=null){
    const memoKey=aiSquadMemo?[c.owner,c.id,c.morale??100,a.hero??'',a.troops,(a.deputies||[]).join(','),objective??'',siegeDetails?.opponent?.id??''].join('|'):null;
    if(memoKey!==null&&aiSquadMemo.has(memoKey))return aiSquadMemo.get(memoKey);
    const unit={...a,owner:c.owner},stats=armyCombatStats(s,unit),floor=moraleFloor(s,unit),morale=Math.max(c.morale??100,floor);
    const m=combatModifiers(s,unit,stats);
    // Expected offense and survival, including actual intelligence curves.
    let power=m.attack*(1+(CONFIG.criticalDamageMultiplier-1)*criticalChance(stats.intelligence,70))*(1+.25*defensePenetration(stats))*moraleMultiplier(morale)/(1-m.reduction)+(floor>=90?.05:0);
    if(siegeDetails)power*=EFFECTS.modify(1,'damageDealt',skillEffects(s,{...unit,morale},'damage',siegeDetails));
    power*=aiOfficerRoadWeight(s,c,a,objective);
    if(memoKey!==null)aiSquadMemo.set(memoKey,power);
    return power;
  }
  // 紧急增援抵达承压城后，随军武将按现有到达机制成为该城驻将，resident 防御技能随即兑现。
  // 编队因此比较同一份注册表收益的净额：目标城新增的 resident defense 减去来源城当场失去的
  // 那一份（与 stationDefenseValue 同口径，负值不计数），两边各按 aiDefensePlan 的口径加权，
  // 所以安静后方的守将留下不带收益，自身已有来敌的来源城则把那份防御价值全额扣回。
  // 来源城在任太守仍在本城履行现职产出，编队原本就不带他，这份新增收益因此也不抬高他，
  // 他的人选退回原有的战斗评分决定。
  function aiReinforcementStationValue(s,c,reinforce){
    const target=reinforce?.city;
    if(!target||target.id===c.id||target.owner!==c.owner||!(reinforce.weight>0))return null;
    const cache=reinforce.stations??{contexts:new Map(),profiles:new Map()},residents=new Map(localHeroes(s,c).map(h=>[h.id,h])),net=new Map();
    const relief=id=>{
      if(!net.has(id)){
        const h=id===c.governor?null:residents.get(id);
        net.set(id,h?Math.max(0,stationedProfile(s,target,h,'resident',cache).defense)*reinforce.weight-Math.max(0,stationedProfile(s,c,h,'resident',cache).defense)*(reinforce.sourceWeight??0):0);
      }
      return net.get(id);
    };
    return a=>[a.hero,...a.deputies??[]].filter(Boolean).reduce((n,id)=>n+relief(id),0);
  }
  function aiOfficerScore(s,c,plan,objective=null,station=null,compareFormations=false){
    const used=new Set(plan.flatMap(a=>[a.hero,...(a.deputies||[])].filter(Boolean)));
    const siegeDetails=aiSiegeDetails(s,c,objective);
    let score=0;
    for(const a of plan){
      const strength=compareFormations
        ?troopBaseDamage(a.troops)*CONFIG.defaultTroopLimit/troopBaseDamage(CONFIG.defaultTroopLimit)
        :a.troops;
      let value=strength*aiSquadPower(s,c,a,siegeDetails,objective);
      // 驻城收益按 aiDefensePlan 同一保护口径（每点 1%、封顶 30%）折算成该队的边际战力，
      // 因此压不过真实战力差距，也不会把守城武将从同样承压的来源城抽走。
      if(station)value*=1+Math.max(-.3,Math.min(.3,station(a)*.01));
      score+=value;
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
  function optimizeAiOfficers(s,c,initial,objective=null,station=null){
    if(!initial.length)return initial;
    const governor=aiFactions(s).includes(c.owner)?aiGovernor(s,c):null;
    const officers=localHeroes(s,c).filter(h=>!jiufaCoupOfficerLocked(s,h)&&aiCanLeadSortie(h,governor)),minimumLeaders=initial.filter(a=>a.hero).length;
    let best=initial.map(a=>({...a,deputies:[]})),bestScore=aiOfficerScore(s,c,best,objective,station);
    const copy=plan=>plan.map(a=>({...a,deputies:[...a.deputies]}));
    // Deterministic local search: replacement, deputy moves, and role swaps.
    for(let pass=0;pass<officers.length*2+2;pass++){
      let next=best,nextScore=bestScore;
      const consider=plan=>{
        if(plan.filter(a=>a.hero).length<minimumLeaders||plan.some(a=>a.deputies.length>1||a.troops>troopLimit(s,a.hero)||!a.hero&&a.deputies.length))return;
        const ids=plan.flatMap(a=>[a.hero,...a.deputies].filter(Boolean));if(new Set(ids).size!==ids.length)return;
        const score=aiOfficerScore(s,c,plan,objective,station);if(score>nextScore+1e-8){next=plan;nextScore=score;}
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
  function aiExpeditionPlan(s,c,available=Infinity,objective=null,reinforce=null,assaultNeed=null){
    const budget=Math.floor(Math.min(c.troops*CONFIG.aiSortieTroopRatio,c.grain/CONFIG.grainPerSoldier,Math.floor((factionMoney(s,c.owner)+1e-9)/marchMoneyRate(s,c.owner)),available));
    if(budget<30)return [];
    const governor=aiFactions(s).includes(c.owner)?aiGovernor(s,c):null;
    const officers=localHeroes(s,c).filter(h=>!jiufaCoupOfficerLocked(s,h)&&aiCanLeadSortie(h,governor)&&troopLimit(s,h.id)>=30).sort((a,b)=>heroEffectiveStats(b).command-heroEffectiveStats(a).command||heroEffectiveStats(b).might-heroEffectiveStats(a).might||heroEffectiveStats(b).intelligence-heroEffectiveStats(a).intelligence||a.id.localeCompare(b.id));
    // Against a hostile city, city-attack skills re-rank leaders so the
    // specialist takes the largest squad; routine defense keeps the plain sort.
    const siegeDetails=aiSiegeDetails(s,c,objective);
    if(siegeDetails){
      const rank=new Map(officers.map(h=>[h.id,aiSquadPower(s,c,{hero:h.id,troops:0},siegeDetails,objective)]));
      officers.sort((a,b)=>rank.get(b.id)-rank.get(a.id)||heroEffectiveStats(b).command-heroEffectiveStats(a).command||heroEffectiveStats(b).might-heroEffectiveStats(a).might||heroEffectiveStats(b).intelligence-heroEffectiveStats(a).intelligence||a.id.localeCompare(b.id));
    }
    const slots=[];let capacity=0;
    // Prefer led squads; keep troops beyond available commanders in reserve.
    const compact=s.mapId==='jiufa';
    // Keep a usable first column even at a small outpost. A remainder that
    // would thin the formation into another small column stays in the city.
    const compactMinimum=250;
    const slotLimit=compact
      ?Math.min(siegeDetails?Infinity:Math.max(1,officers.length),Math.max(1,Math.floor(budget/compactMinimum)))
      :officers.length||Math.floor(budget/30);
    while(capacity<budget&&slots.length<Math.floor(budget/30)&&slots.length<slotLimit){
      const hero=officers[slots.length]?.id??null,limit=troopLimit(s,hero);
      if(compact&&!hero&&slots.length&&budget-capacity<compactMinimum)break;
      slots.push({hero,limit});capacity+=limit;
    }
    const fillFirst=compact&&slots.some(slot=>!slot.hero);
    const station=aiReinforcementStationValue(s,c,reinforce);
    const makePlan=()=>{
      const plan=[];let remaining=Math.min(budget,capacity);
      for(let i=0;i<slots.length;i++){
        const {hero,limit}=slots[i],count=slots.length-i;
        const laterCapacity=slots.slice(i+1).reduce((total,x)=>total+x.limit,0);
        let troops=fillFirst?limit:Math.ceil(remaining/count);
        troops=Math.min(limit,remaining-30*(count-1),Math.max(troops,remaining-laterCapacity));
        if(troops<30)break;
        plan.push({hero,troops});remaining-=troops;
      }
      return plan;
    };
    const base=optimizeAiOfficers(s,c,makePlan(),objective,station);
    // Try one more led column when the battle can use it. Compare the normal
    // attack curve and officer roles, charging a margin for sending an extra unit.
    const extra=officers[slots.length];
    if(!compact||!siegeDetails||assaultNeed===null||!extra||budget<(slots.length+1)*CONFIG.aiAssaultColumnMinimum)return base;
    const limit=troopLimit(s,extra.id);
    slots.push({hero:extra.id,limit});capacity+=limit;
    const split=makePlan();
    if(split.some(a=>a.troops<CONFIG.aiAssaultColumnMinimum)||
      split.reduce((n,a)=>n+a.troops,0)-Math.min(...split.map(a=>a.troops))+1e-9>=assaultNeed)return base;
    const alternative=optimizeAiOfficers(s,c,split,objective,station);
    return aiOfficerScore(s,c,alternative,objective,station,true)>aiOfficerScore(s,c,base,objective,station,true)*1.06?alternative:base;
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
  function aiAttachment(s,c,troops,intent='attack',objective=null){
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
    const thresholds=aiAchievementThresholds(s,c.owner,objective,troops);
    const plans=special?[{special,share:specialShare,generic},{special:null,share:0,generic:Math.min(cap-.02,generic+specialShare)}]:[{special:null,share:0,generic}];
    for(const plan of plans){
      const attachment=Object.fromEntries(modernKinds.map(k=>[k,0]));let total=0;
      for(const kind of ['cavalry','archers','shields']){const n=Math.floor(troops*plan.generic*Math.max(0,raw[kind])/scale+1e-9);attachment[kind]=n;total+=n;}
      if(plan.special){const n=Math.floor(troops*plan.share+1e-9);attachment[plan.special.id]=n;total+=n;}
      if(total>Math.floor(troops*cap))continue;
      const favoured=thresholds.length?aiThresholdMix(s,c.owner,troops,cap,defending,attachment,thresholds):null;
      if(favoured&&previewExpedition(s,c.id,ratio,null,favoured,[],[],objective).ok)return favoured;
      if(previewExpedition(s,c.id,ratio,null,attachment,[],[],objective).ok)return attachment;
    }
    return null;
  }
  // 功业门槛偏好：科技目录里 acquisition===event、尚未进入 research.completed 的功业，其 trigger 中的
  // 直接兵种人数或比例条件（minimumCavalry、minimum<Unit>、unit＋minimumTroops／minimumUnitTroops、
  // unitKinds＋minimumTroops、units 比例表）视为本势力尚未追求的目标；编成只凑到最低值，功业一旦达成
  // 条件立即消失并恢复普通倾向。判定只看 trigger 字段与兵种目录，不写死势力、武将或功业 ID。
  function aiThresholdFamily(s,owner,id){
    const charge=k=>((UNITS.byId[k]?.effects?.charge)??0)>0,road=k=>!!UNITS.byId[k]?.terrain?.requiresRoad;
    const base=UNITS.byId[id];
    if(!base||!base.configurable||!charge(id)||!road(id))return [id];
    // 普通兵种的人数门槛按目录口径与本势力可用的同型冲撞精锐合计。
    return [id,...UNITS.persisted.filter(t=>t.id!==id&&(t.runtimeReady||t.configurable)&&charge(t.id)&&road(t.id)&&canUseUnit(s,owner,t.id)).map(t=>t.id)];
  }
  function aiThresholdScope(s,trigger,objective){
    if(!trigger.cities&&!trigger.targetProfile)return true;
    const t=objective?city(s,objective):null;
    if(!t)return false;
    if(trigger.cities&&!trigger.cities.includes(objective))return false;
    if(trigger.targetProfile&&s.factionTechnologyProfiles?.[t.owner]!==trigger.targetProfile)return false;
    if(trigger.cityKind&&(trigger.cityKind==='pass')!==isPass(t))return false;
    return true;
  }
  function aiAchievementThresholds(s,owner,objective,troops){
    if(!s?.factionTechnologyProfiles?.[owner]||!Number.isSafeInteger(troops)||troops<1)return [];
    const completed=s.research?.[owner]?.completed??[],out=new Map();
    const push=(kinds,need)=>{
      if(!(need>0))return;
      const group=[...new Set(kinds.flatMap(k=>aiThresholdFamily(s,owner,k)))].filter(k=>modernKinds.includes(k)&&canUseUnit(s,owner,k));
      if(!group.length)return;
      const key=group.slice().sort().join('|');
      const held=out.get(key);
      if(!held||held.need<need)out.set(key,{kinds:group,need});
    };
    for(const tech of factionTechnologies(s,owner)){
      if(tech.acquisition!=='event'||!tech.trigger||completed.includes(tech.id))continue;
      const tr=tech.trigger;
      if(!aiThresholdScope(s,tr,objective))continue;
      for(const [key,value] of Object.entries(tr)){
        if(!key.startsWith('minimum'))continue;
        const name=key.slice(7);
        const id=name?name.charAt(0).toLowerCase()+name.slice(1):null;
        if(id&&UNITS.byId[id])push([id],value);
      }
      if(tr.unit&&tr.minimumTroops)push([tr.unit],tr.minimumTroops);
      if(tr.unit&&tr.minimumUnitTroops)push([tr.unit],tr.minimumUnitTroops);
      if(Array.isArray(tr.unitKinds)&&tr.minimumTroops)push(tr.unitKinds,tr.minimumTroops);
      if(tr.units&&typeof tr.units==='object')for(const [id,ratio] of Object.entries(tr.units))if(UNITS.byId[id]&&ratio>0&&ratio<=1)push([id],Math.ceil(ratio*troops));
    }
    return [...out.values()];
  }
  // 凑门槛先从最不符合当前攻防意图的非门槛兵种匀人，匀不出来才占用编成上限内的空位。门槛按约束兵种
  // 更少的一方先处理，窄门槛补齐的人数同时计入覆盖它的宽门槛，重叠门槛因此共用同一份投入；组内部补
  // 人数较少的一方，人数相同才看该兵种还能覆盖哪些未完成门槛，避免整队压成同一兵种。上限、兵种锁定
  // 或预算确实凑不齐时返回 null，沿用普通编成回退。
  function aiThresholdMix(s,owner,troops,cap,defending,attachment,thresholds){
    const limit=Math.floor(troops*cap);
    const mix={...attachment};
    let total=modernKinds.reduce((n,k)=>n+(mix[k]??0),0);
    if(total>limit)return null;
    const guarded=new Set(thresholds.flatMap(t=>t.kinds));
    const rank=k=>{const role=aiArmTendency(UNITS.byId[k]);return defending?role.defense:role.offense;};
    const donors=modernKinds.filter(k=>!guarded.has(k)).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
    const held=th=>th.kinds.reduce((n,k)=>n+(mix[k]??0),0);
    const key=th=>th.kinds.slice().sort().join('|');
    // 处理顺序按初始状态判定：约束兵种少的先凑，同宽度按初始缺口从大到小，再按兵种名稳定排序。
    const ordered=thresholds.slice().sort((a,b)=>(a.kinds.length-b.kinds.length)||(b.need-held(b))-(a.need-held(a))||key(a).localeCompare(key(b)));
    for(const th of ordered){
      while(held(th)<th.need){
        const donor=donors.find(k=>(mix[k]??0)>0);
        if(donor)mix[donor]-=1;
        else if(total<limit)total+=1;
        else return null;
        const pending=ordered.filter(x=>held(x)<x.need);
        const cover=id=>pending.reduce((n,x)=>n+(x.kinds.includes(id)?1:0),0);
        const fill=th.kinds.slice().sort((a,b)=>((mix[a]??0)-(mix[b]??0))||(cover(b)-cover(a))||a.localeCompare(b))[0];
        mix[fill]=(mix[fill]??0)+1;
      }
    }
    return Object.fromEntries(modernKinds.map(k=>[k,mix[k]??0]));
  }
  // Only troops that can actually arrive in time count as defensive cover.
  // Arrival times are reused across every defense plan of the same AI pass.
  function aiArrivalTime(s,a,destination){
    const key=aiArrivalMemo&&a?.id?a.id+'|'+destination+'|'+Number(!!a.camped):null;
    if(key!==null){const hit=aiArrivalMemo.get(key);if(hit!==undefined)return hit;}
    let result;
    const goingToRally=a.operation?.phase==='gather'&&a.operation.rally===destination;
    if(a.troops<=0||a.camped||a.fieldTarget||armyGathering(a)||(!goingToRally&&armyDestination(a)!==destination&&!(a.to===destination&&city(s,a.to).owner!==a.owner)))result=Infinity;
    else{
      const remaining=Math.max(0,1-a.progress)*armyTravelTime(s,a);
      if(a.to===destination)result=remaining;
      else{const route=armyRoute(s,a.to,destination,a.owner,a);result=route?remaining+armyRouteTime(s,a,route):Infinity;}
    }
    if(key!==null)aiArrivalMemo.set(key,result);
    return result;
  }
  function aiDecisionContext(){return {defended:false,defense:new Map(),routes:new Map(),factors:new Map(),stations:{contexts:new Map(),profiles:new Map()}};}
  // Sandbox and live dispatch use the same state-local lookups. Tick caches
  // must never let the trial's skill queries read officers from the live game.
  function withUncachedAiDispatch(run){
    const heroes=tickHeroesByOwner,production=tickProductionSources,owners=tickOwnerHooks,hooks=tickHookPools,events=tickEventCandidates;
    const squads=aiSquadMemo,arrivals=aiArrivalMemo;
    tickHeroesByOwner=tickProductionSources=tickOwnerHooks=tickHookPools=tickEventCandidates=aiSquadMemo=aiArrivalMemo=null;
    try{return run();}
    finally{
      tickHeroesByOwner=heroes;tickProductionSources=production;tickOwnerHooks=owners;tickHookPools=hooks;tickEventCandidates=events;
      aiSquadMemo=squads;aiArrivalMemo=arrivals;
      for(const cache of [production,owners,hooks,events,squads,arrivals])cache?.clear();
    }
  }
  function clearAiDecisionContext(context){if(context){context.defense.clear();context.routes.clear();context.factors.clear();context.stations.contexts.clear();context.stations.profiles.clear();}}
  function aiDecisionRoute(s,from,to,owner,context){
    if(!context)return friendlyRoute(s,from,to,owner);
    const key=[owner,from,to].join(':');
    if(!context.routes.has(key))context.routes.set(key,friendlyRoute(s,from,to,owner));
    return context.routes.get(key);
  }
  // AI 防守与战役行动簇（aiDefensePlan／aiSafePlan／aiDefendFronts／aiInterceptColumns、
  // armyGathering／aiArmyRoadState／operationGroups／aiOperationState／updateOperations、
  // aiHarassment／aiRoadInterception／aiOpportunityStrike／aiExpedition）的实现在
  // engine-ai-operations.js：这里只保留依赖注入与同名绑定（装配点在外交模块注入之后），
  // 防守调度、增援、集结、取消战役、机会进攻与远征的调用点继续按原名调用。
  // AI 主动施技簇（aiCityCastHostile／aiCityCastChoice／aiCastScore／aiCastCitySkills、
  // fieldCastLead／aiCastFieldSkills、aiSkills）的实现在 engine-ai-casting.js：这里只保留
  // 依赖注入与同名绑定（装配点在战役行动模块的注入之后，野战施技需要 aiContactLead），
  // tick 的施技调度与驻城／野战施技的调用点继续按原名调用。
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
  // Retired weapon event rows are recognized narrowly before validating the current catalogue.
  function migrateRetiredWeaponEvents(s){
    const retired={'weapon_宵练剑':new Set(['firstBattle','firstGuard']),'weapon_五火神焰扇':new Set(['burn']),'weapon_金火罐炮':new Set(['firstBattle','firstWallStrike']),'treasure_七星灯':new Set(['campHeal']),'treasure_飞龙道袍':new Set(['criticalMorale'])};
    const owner=(unit,heroId,id)=>s.heroes.some(h=>h.id===heroId&&h.equipment?.[id.startsWith('treasure_')?'treasure':'weapon']===id&&h.army===unit.id&&(unit.hero===h.id||unit.deputies?.includes(h.id)));
    for(const u of s.armies){
      if(Array.isArray(u.statuses)&&new Set(u.statuses.map(e=>e?.id)).size!==u.statuses.length)throw Error('部队状态无效');
      if(Array.isArray(u.statuses))u.statuses=u.statuses.filter(e=>{
        const g=e?.equipmentGrant,id=g?.equipmentId,rule=g?.ruleId;if(!retired[id]?.has(rule))return true;
        const type=id==='weapon_宵练剑'&&rule==='firstBattle'?'inspired':id==='weapon_金火罐炮'&&rule==='firstBattle'?'fervor':null,isGuard=id==='weapon_宵练剑'&&rule==='firstGuard';
        const expectedId=JSON.stringify(['equipment',e.sourceHeroId,id,'equipment:'+id,rule,isGuard?'modifier':type]);
        if(!type&&!isGuard||!exactKeys(g,['equipmentId','skillId','ruleId','at'])||g.skillId!=='equipment:'+id||e.source!=='equipment'||e.sourceUnitId!==u.id||!owner(u,e.sourceHeroId,id)||!Number.isFinite(g.at)||g.at<0||g.at>s.time||e.expiresAt!==g.at+8||e.id!==expectedId||e.negative!==false||e.until!==undefined||!Array.isArray(e.modifiers))throw Error('旧装备状态无效');
        if(isGuard){const mods=['damage','loss'].map(hook=>({hook,stat:'damageReductionBonus',operation:'add',value:.1})),keys=['id','source','equipmentGrant','negative','sourceUnitId','sourceHeroId','expiresAt','modifiers'];if(!exactKeys(e,keys)||e.type!==undefined||JSON.stringify(e.modifiers)!==JSON.stringify(mods))throw Error('旧装备状态无效');}
        else{const keys=['id','source','equipmentGrant','type','negative','expiresAt','modifiers','nextPulse','burnRate','lastUpdate','pulseProgress','sourceUnitId','sourceHeroId',...(type==='fervor'?['stacks','idle','targetId']:[])];if(!exactKeys(e,keys)||e.type!==type||e.modifiers.length||!Number.isFinite(e.nextPulse)||e.nextPulse<0||!Number.isFinite(e.burnRate)||e.burnRate!==0||!Number.isFinite(e.lastUpdate)||e.lastUpdate<0||!Number.isFinite(e.pulseProgress)||e.pulseProgress<0||e.pulseProgress>=1||type==='fervor'&&(!Number.isInteger(e.stacks)||e.stacks<0||e.stacks>5||!Number.isFinite(e.idle)||e.idle<0||!(e.targetId===null||typeof e.targetId==='string')))throw Error('旧装备状态无效');}
        return false;
      });
      const m=u.skillEvents;if(!m||!Array.isArray(m.rules))continue;
      if(m.rules.some(row=>retired[row?.equipmentId]?.has(row?.ruleId))&&(!exactKeys(m,['version','owner','active','idle','rules'])||m.version!==1||m.owner!==u.owner||typeof m.active!=='boolean'||!Number.isFinite(m.idle)||m.idle<0||m.idle>5||m.active&&m.idle>=5||!m.rules.length||new Set(m.rules.map(row=>JSON.stringify([row?.heroId,row?.skillId,row?.ruleId,row?.equipmentId]))).size!==m.rules.length))throw Error('旧装备事件会话无效');
      m.rules=m.rules.filter(row=>{const id=row?.equipmentId,rule=row?.ruleId;if(!retired[id]?.has(rule))return true;const once=!['burn','campHeal','criticalMorale'].includes(rule),keys=['heroId','skillId','ruleId','source','equipmentId','clock','windowUntil','consumed',...(once?['sortieUsed']:[])];
        if(!exactKeys(row,keys)||row.source!=='equipment'||row.skillId!=='equipment:'+id||!owner(u,row.heroId,id)||!Number.isFinite(row.clock)||row.clock<0||(rule==='burn'?row.clock>=8:row.clock!==0)||row.windowUntil!==0||row.consumed!==false||once&&typeof row.sortieUsed!=='boolean')throw Error('旧装备事件无效');return false;});
      if(!m.rules.length)delete u.skillEvents;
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
      // Saves from before cooldown reductions retain their original deadlines.
      const maxSavedCooldown=def.id==='luxun.huoshaolianying'?Math.max(150,def.cooldown):def.id==='s_yuanshao.diaobinqianjiang'?Math.max(15,def.cooldown):def.cooldown;
      if(!object(v)||!Number.isFinite(v.readyAt)||v.readyAt<0||!Number.isSafeInteger(v.uses)||v.uses<0||v.uses>(def.maxUses??Number.MAX_SAFE_INTEGER)||def.runtime==='lazy'&&v.readyAt>s.time+maxSavedCooldown)throw Error('技能冷却或次数无效');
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
      if(a.jiufaChanganVia!==undefined&&(a.jiufaChanganVia!==true||s.mapId!=='jiufa'||a.owner!=='shu'&&a.owner!=='wei'||a.overflowReturn))throw Error('合围长安行军记录无效');
      if(a.passRaid!==undefined&&(!exactKeys(a.passRaid,['triggered'])||typeof a.passRaid.triggered!=='boolean'||!a.hero||a.overflowReturn))throw Error('穿关记录无效');
      if(a.transitTrail!==undefined&&(!validPath(a.transitTrail)||a.transitTrail.at(-1)!==a.from||a.withdrawal))throw Error('借道轨迹无效');
      if(a.equipmentDefeatRetreat!==undefined){const grants=a.equipmentDefeatRetreat;if(a.troops>0&&!a.withdrawal||!Array.isArray(grants)||!grants.length||new Set(grants.map(g=>g?.heroId)).size!==grants.length||grants.some(g=>(!exactKeys(g,['heroId','equipmentId','skillId','ruleId','at'])||!Number.isFinite(g.at)||g.at<0||g.at>s.time))||equipmentDefeatEffects(s,a).length!==grants.length)throw Error('装备败退记录无效');}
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
  function redirectJiufaFieldTargets(s,order){
    if(s.mapId!=='jiufa')return;
    const commander=order.find(a=>a.hero===SKILLS.jiufaZheng.hero);
    if(!commander||!skillValue(s,commander,'fieldTargeting','redirectFieldTargetToUntargetedAlly',0))return;
    const targeted=new Set(order.map(a=>a.fieldTarget));
    for(const enemy of order){
      if(enemy.fieldTarget!==commander.id||!unitHostile(s,enemy,commander)||
        namedStatus(s,enemy,'taunt')||hasStatus(s,enemy,'confusion'))continue;
      const ally=order.find(a=>a!==commander&&a.owner===commander.owner&&!targeted.has(a.id)&&unitHostile(s,enemy,a));
      if(!ally)continue;
      enemy.fieldTarget=ally.id;
      targeted.add(ally.id);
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
        advanceExpeditionDistance(s,u.a,u.a.progress-u.start);
        advanceEquipmentMarch(s,u.a,u.v?Math.min(dt,Math.abs(u.a.progress-u.start)/Math.abs(u.v)):0,ENGINE_MAP.travelFor(s,u.a.from,u.a.to)?.terrainId);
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
      const reliefs=at.filter(a=>a.owner===c.owner&&!unitHostile(s,a,c));
      if(!besiegers.length||!reliefs.length)continue;
      const group=[...reliefs,...besiegers];
      for(const a of group){a.fighting=true;if(a.fieldJoinedAt===undefined)a.fieldJoinedAt=s.time-dt;
        if(!a.effectBattle||a.effectBattle.joinedAt!==a.fieldJoinedAt)a.effectBattle={joinedAt:a.fieldJoinedAt,ambushUsed:false,chargeUsed:false,intercepted:[]};}
      groups.push(group);
    }
    for(const units of roads.values())for(const u of units)if(u.a.progress>=1)arrivalTimes.set(u.a.id,s.time-dt+(u.start>=1?0:(1-u.start)/Math.abs(u.v)));
    for(const a of s.armies)advanceReinforcementSkills(s,a,arrivalTimes);
    const hits=[],surrounded=new Map();
    for(const group of groups){
      const order=[...group].sort((a,b)=>a.fieldJoinedAt-b.fieldJoinedAt||s.armies.indexOf(a)-s.armies.indexOf(b));
      const enemies=a=>group.filter(b=>unitHostile(s,a,b));
      for(const a of group)if(s.factionTechnologyProfiles?.[a.owner]==='youzhou'&&eventTechActive(s,a.owner,'gs_frontier')&&!hasYouzhou(s,a.owner,'gs_frontier'))snapshotWhiteHorseEncounters(s,a,enemies);
      snapshotEventWatch(s,group,enemies);
      for(const a of order)if(!enemies(a).some(b=>b.id===a.fieldTarget))delete a.fieldTarget;
      for(const a of order){if(a.fieldTarget)continue;
        const count=b=>group.filter(friend=>allied(s,a.owner,friend.owner)&&friend.fieldTarget===b.id).length;
        // A battlefield is one road point, so distances tie; use entry order next.
        a.fieldTarget=[...enemies(a)].sort((b,c)=>count(b)-count(c)||b.fieldJoinedAt-c.fieldJoinedAt||s.armies.indexOf(b)-s.armies.indexOf(c))[0].id;
      }
      for(const a of order)grantSupportArrivalShield(s,a);
      for(const a of order)rememberOpeningTargets(s,a,enemies(a),previouslyEngaged);
      for(const a of order){const taunt=namedStatus(s,a,'taunt');if(taunt){const target=group.find(b=>b.id===taunt.targetId&&unitHostile(s,a,b));if(!target)a.statuses=a.statuses.filter(e=>e!==taunt);else if(!hasStatus(s,a,'confusion'))a.fieldTarget=target.id;}}
      redirectJiufaFieldTargets(s,order);
      // Only a real siege-to-field transition caused by arriving defenders emits this event.
      for(const a of order){const site=city(s,previousSieges.get(a.id));
        if(!site||!group.some(b=>b!==a&&b.owner===site.owner&&b.to===site.id&&b.progress>=1&&armyDestination(b)===site.id&&unitHostile(s,a,b)))continue;
        const target=group.find(b=>b.id===a.fieldTarget),candidates=eventCandidates(s,a),m=eventMemory(s,a,false,candidates);if(!m)continue;
        for(const r of candidates)if(r.rule.hook==='siegeRelief'&&eventEligible(s,a,r,{battle:'field',opponent:target,targetKind:'army'}))commitSkillEvent(s,a,r,target,m);
      }
      for(const a of order){beginMomentumWindow(s,a);const seconds=Math.min(dt,Math.max(0,s.time-a.fieldJoinedAt));advanceCombatSkills(s,a,seconds,dt,'field',group.find(b=>b.id===a.fieldTarget),hits);skillFrame.add(a);}
      for(const a of order){const seconds=Math.min(dt,Math.max(0,s.time-a.fieldJoinedAt)),attackers=surroundAttackers(s,a,group);surrounded.set(a,attackers);advanceSurroundedMorale(s,a,group.find(b=>b.id===a.fieldTarget),seconds,attackers.map(b=>({a:b,seconds:Math.min(seconds,Math.max(0,s.time-b.fieldJoinedAt))})));injuryContact(s,injuries,a,seconds);}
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
      if(battle)for(const a of order){let b=group.find(b=>b.id===a.fieldTarget);if(b&&b.troops>0&&a.unitSortieImpactUsed!==true&&s.factionTechnologyProfiles?.[a.owner]==='liangzhou'&&hasFactionTechnology(s,a.owner,'dz_charge')&&a.flyingBears>0){const terrain=battleTerrain(a,b,s),impact=TECHNOLOGY_CATALOGUE.factionTrees.liangzhou.find(t=>t.id==='dz_charge').effects.unitSortieImpact;if(terrain&&['plain','hill'].includes(terrain.terrainId)&&!terrain.waterType){const loss=Math.min(a.troops,b.troops)*impact.ratio*Math.max(0,(a.flyingBears??0)/Math.max(1,a.troops));if(loss>0){a.unitSortieImpactUsed=true;dealTroopLoss(s,b,loss,a,{true:true});}}}if(hasStatus(s,a,'confusion')&&canAttack(s,a)){const choices=group.filter(u=>u!==a&&u.troops>0&&!passageProtected(a,u));b=choices[Math.floor(combatRandom(s)*choices.length)];}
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
      hit.amount=Math.max(1,Math.round(hit.amount*([1,.8,.7,.6][i]??.55)));
    });
    // 被围攻的队伍把折减后的普攻伤害溅射给其余围攻者：两家30%，三家及以上20%。
    const splash=[];
    for(const hit of hits)if(hit.normal&&hit.amount>0){
      const attackers=surrounded.get(hit.a);
      if(!attackers||attackers.length<2)continue;
      const ratio=attackers.length>2?CONFIG.surroundSplashMinimum:CONFIG.surroundSplashDamage;
      for(const foe of attackers)if(foe!==hit.b&&foe.troops>0)splash.push({a:hit.a,b:foe,amount:activeSkillLoss(s,foe,Math.max(1,Math.round(hit.amount*ratio)),null,hit.a)*statusTaken(s,foe)});
    }
    hits.push(...splash);
    // No troops change until every attack has used the start-of-round strength.
    // Simultaneous hits share actual casualties proportionally, including overkill.
    settleHits(s,hits,injuries,true);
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
    if(dt>.25&&s.heroes.some(h=>h.owner&&((h.id!==SKILLS.jiufaZhonghui.hero||h.jiufaZhonghui)&&eventHeroIds.has(h.id)||equipmentEventGrants(h).length))){for(let left=dt;left>1e-9&&!s.ended;){const part=Math.min(.25,left);tick(s,part);left-=part;}return;}
    completeResearch(s);
    completeRetreats(s);
    expireAlliances(s);advanceDiplomacy(s);
    let next=s.alliances.length?s.diplomacy.nextBetrayalAt:Infinity;
    for(const h of s.heroes){next=Math.min(next,h.retreat?.readyAt??Infinity,h.exile?.readyAt??Infinity,h.envoy?.readyAt??Infinity);}
    for(const pair of s.alliances)next=Math.min(next,s.allianceExpiresAt[allianceKey(...pair)]??Infinity);
    for(const r of Object.values(s.research))next=Math.min(next,r.active?.readyAt??Infinity);
    next=Math.min(next,nextGuandongDeparture(s));
    if(next>s.time&&next<s.time+dt){const first=next-s.time;tick(s,first);tick(s,dt-first);return;}
    tickStep(s,dt);completeRetreats(s);
  }
  // Both directions of store burning share the same actual siege clock and fractional grain loss.
  function advanceStoreBurn(s,fire,c,seconds){if(!fire)return;fire.pulseProgress=(fire.pulseProgress??0)+Math.max(0,seconds-Math.max(0,s.time-fire.expiresAt))/3;while(fire.pulseProgress>=1-1e-9){c.grain*=.99;fire.pulseProgress=Math.max(0,fire.pulseProgress-1);}}
  // Non-fighting armies have no sameBattle observers at the start-of-step snapshot.
  function tickStep(s,dt){if(s.ended)return;tickHeroesByOwner=new Map(Object.keys(factionsFor(s)).map(owner=>[owner,[]]));for(const h of s.heroes)tickHeroesByOwner.get(h.owner)?.push(h);tickProductionSources=new Map();tickOwnerHooks=new Map();tickHookPools=new Map();tickEventCandidates=new Map();resetTickCityCapacity();const deathFrames=s.armies.filter(a=>a.troops>0&&a.fighting).map(a=>({a,observers:[...s.armies,...s.cities].filter(u=>unitHostile(s,u,a)&&sameBattle(s,u,a))}));const storeBurns=new Map([...s.armies.map(a=>[a,namedStatus(s,a,'burnStores')]),...s.cities.map(c=>[c,namedStatus(s,c,'storesBurning')])]);syncJiufaGuardSieges(s);syncJiufaShuControl(s);const renPreviousTime=s.time;s.time+=dt;advanceJiufaRen(s,renPreviousTime);syncYellowFormerCities(s);advanceHeroArrivals(s);advanceExiles(s);completeEnvoys(s);for(const h of s.heroes)if(h.officerStatuses){const unit=casterUnit(s,h);h.officerStatuses=h.officerStatuses.filter(e=>e.expiresAt>s.time&&!(unit&&immuneToNegative(s,unit,e.type,true)));if(!h.officerStatuses.length)delete h.officerStatuses;}syncAnnualGrowth(s);if(!s.observer&&s.tokens<CONFIG.maxRecruitTokens)s.recruitClock+=dt*recruitTokenRate(s,playerFaction(s));else s.recruitClock=0;s.aiClock+=dt;s.battleClock+=dt;while(s.tokens<CONFIG.maxRecruitTokens&&s.recruitClock>=CONFIG.recruitmentInterval){s.tokens++;s.recruitClock-=CONFIG.recruitmentInterval;}if(s.tokens>=CONFIG.maxRecruitTokens)s.recruitClock=0;
    advanceYuanCavalry(s);
    triggerAntiYellowCoalition(s,COALITION_DURATION);
    for(const c of s.cities){if(c.productionPenalty?.expiresAt<=s.time)delete c.productionPenalty;updateCivil(s,c);advanceCityThresholds(s,c);}
    const productionCopies=s.heroes.some(h=>governanceDefinition(h)?.mode==='copyProduction')?productionCopySnapshot(s):false;
    for(const c of s.cities){const m=c.owner&&!isPass(c)?{}:null;addCityMoney(c,moneyProduction(s,c,productionCopies,m)*dt,s,m);const grainAdded=addCityGrain(c,grainProduction(s,c,productionCopies,m)*dt,s,m);recordJiufaGrain(s,c,grainAdded);c.troops+=Math.min(recruitmentRate(s,c,productionCopies,m)*dt,Math.max(0,recruitmentCeiling(c,s,m)-c.troops));}
    advanceSupplyTransports(s,dt);
    const battle=s.battleClock>=CONFIG.battleInterval;if(battle)s.battleClock-=CONFIG.battleInterval;
    const attackedCities=new Map(),besiegedCities=new Set();
    s.dispatchBans=s.dispatchBans.filter(b=>b.expiresAt>s.time);
    advanceEquipmentLamps(s);
    advanceDeferredLoss(s);
    for(const u of [...s.cities,...s.armies])syncSkillStatuses(s,u);
    advanceStatuses(s,dt);
    settleBanners(s);
    for(const c of s.cities)if(!c.statuses?.includes(storeBurns.get(c)))storeBurns.delete(c);
    for(const unit of [...s.cities,...s.armies])enforceProtections(s,unit);
    for(const c of s.cities)updateFortify(s,c,dt,false);
    refreshSupportOrders(s);
    updateOperations(s);
    const injuries=injuryFrame(s);
    for(const a of s.armies)if(!a.withdrawal&&!a.transitTrail&&city(s,a.from).owner===a.owner&&city(s,a.to).owner!==a.owner&&allied(s,a.owner,city(s,a.to).owner))a.transitTrail=[a.from];
    const initialProgress=new Map(s.armies.map(a=>[a.id,a.progress]));
    const reliefSites=reliefSiegeFrames(s);const xingshiSites=xingshiSiegeFrames(s);
    const transportSnapshots=new Map(s.armies.map(a=>[a.id,{from:a.from,to:a.to,progress:a.progress}]));
    const skillFrame=new Set();fieldBattles(s,dt,battle,injuries,skillFrame);recallSallies(s);
    // 首次受袭功业在敌军完成途中野战并抵达据点后、围城伤害与易主结算前判定。
    awardFirstSiteAttackTech(s,reliefSiegeFrames(s),initialProgress);
    advanceWoundedTransports(s,dt,transportSnapshots);
    for(const a of s.armies)if(a.troops>0&&!a.fighting&&a.progress>=1)applyPassRaid(s,a,city(s,a.to));
    const sieges=new Map();
    for(const a of s.armies){const c=city(s,a.to);
      if(a.troops<=0||a.fighting||a.progress<1||c.troops<=0||!unitHostile(s,a,c))continue;
      beginMomentumWindow(s,a);
      const seconds=initialProgress.get(a.id)>=1?dt:Math.max(0,dt-(1-initialProgress.get(a.id))*armyTravelTime(s,a));
      advanceCombatSkills(s,a,seconds,dt,'siege',c);skillFrame.add(a);
      advanceMorale(s,a,c,seconds);injuryContact(s,injuries,a,seconds);
      if(!sieges.has(c.id))sieges.set(c.id,[]);sieges.get(c.id).push({a,seconds});
      if(a.capitalSiegeStart===undefined)noteCapitalSiegeStart(s,a,c);
      advanceStoreBurn(s,storeBurns.get(a),c,seconds);
    }
    awardFirstSiteAttackTech(s,sieges,null,true);
    const siegeArmies=new Set();for(const entries of sieges.values())for(const {a} of entries)siegeArmies.add(a);
    for(const a of s.armies)if(a.capitalSiegeStart!==undefined&&!siegeArmies.has(a))delete a.capitalSiegeStart;
    // Snapshot qualifying strengths before sequential siege casualties or city ownership changes.
    const publicSupportFrames=s.cities.map(c=>{const entries=sieges.get(c.id)||[],seconds=Math.max(0,...entries.map(e=>e.seconds));return {c,owner:c.owner,seconds,loss:seconds>0?publicSupportBaseRate(s,c,true):0,recovery:dt>seconds?publicSupportBaseRate(s,c,false):0};});
    const yOwner=yellowOwner(s);
    awardYellowSiegeCrowd(s,yOwner,sieges);
    for(const c of s.cities){const b=besiegers(s,c);if(!b.length||!c.owner){delete c.siegeCrowd;delete c.siegeAttackers;}else if(c.siegeCrowd&&!b.some(a=>a.owner===yOwner))delete c.siegeCrowd;}
    const siegeCounts=new Map([...sieges].map(([id,entries])=>[id,entries.filter(({a})=>a.troops>=150).length]));
    const siegeContributions=new Map([...sieges].map(([id,entries])=>{const target=city(s,id);return [id,entries.reduce((sum,{a})=>sum+siegeArmyWear(s,a,target)*(1+technologyBonus(s,a.owner,'siegeWearBonus')),0)];}));
    const siegeRoads=new Map([...sieges].map(([id,entries])=>[id,new Set(entries.filter(({a})=>a.troops>=CONFIG.multiRoadSiegeMinimum).map(({a})=>a.from)).size]));
    for(const [id,entries] of sieges){const c=city(s,id),strongest=entries.reduce((best,e)=>combatModifiers(s,e.a).attack>combatModifiers(s,best.a).attack?e:best);
      advanceCombatSkills(s,c,Math.max(...entries.map(e=>e.seconds)),dt,'siege',strongest.a);skillFrame.add(c);
      const fire=storeBurns.get(c);if(fire&&!immuneToNegative(s,c,fire.type))advanceStoreBurn(s,fire,c,Math.max(...entries.map(e=>e.seconds)));
      advanceSurroundedMorale(s,c,strongest.a,Math.max(...entries.map(e=>e.seconds)),entries);injuryContact(s,injuries,c,Math.max(...entries.map(e=>e.seconds)));
    }
    awardReliefVictory(s,reliefSites);awardJiufaXingshi(s,{sieges:xingshiSites});
    const counterattackFactors=battle?siegeCounterattackFactors(sieges):null;
    for(const a of s.armies){if(a.troops<=0||a.fighting||a.progress<1)continue;const c=city(s,a.to);if(settleCoupRelief(s,a,c)||continueWithdrawal(s,a))continue;if(continueMarch(s,a))continue;if(allied(s,a.owner,c.owner)&&continueSupport(s,a))continue;if(!unitHostile(s,a,c)&&allied(s,a.owner,c.owner)){if(a.owner===c.owner){receiveArmy(s,a,c);}else{delete a.march;delete a.operation;delete a.transitTrail;const old=a.from;a.from=a.to;a.to=old;a.progress=0;log(s,`盟城${c.name}不接收驻军，部队返回。`);}continue;}
      if(a.statuses)a.statuses=a.statuses.filter(e=>e.type!=='stealth');
      a.fighting=true;besiegedCities.add(c.id);if(battle&&c.troops>0){if(!attackedCities.has(c.id))attackedCities.set(c.id,siegeWear(s,c,siegeCounts.get(c.id)??0,0,siegeContributions.get(c.id)??0)*yellowSiegeFactor(s,c));const participants=[c,...s.armies.filter(u=>u.troops>0&&u.progress>=1&&u.to===c.id)];
        const targetFor=(unit,fallback)=>{if(!hasStatus(s,unit,'confusion')||!canAttack(s,unit))return fallback;const choices=participants.filter(u=>u!==unit&&!passageProtected(unit,u));return choices[Math.floor(combatRandom(s)*choices.length)];};
        const targetA=targetFor(a,c),targetC=targetFor(c,a);
        const garrisonStart=c.troops,enemyStart=a.troops,defenderOwner=c.owner;
        const hitA=combatHit(s,a,targetA,targetA.defense!==undefined?cityDefense(targetA,s):0);
        if(targetA===c&&hitA.amount>0){const multiRoad=1+CONFIG.multiRoadSiegeDamage*Math.max(0,(siegeRoads.get(c.id)??1)-1);if(multiRoad>1)hitA.amount=Math.min(c.troops,Math.round(hitA.amount*multiRoad));const crowd=targetA===c&&c.siegeCrowd&&c.owner?technologyBonus(s,a.owner,'siegeDamageBonus'):0;if(crowd>0)hitA.amount=Math.min(c.troops,Math.round(hitA.amount*(1+crowd)));}
        const hitC=combatHit(s,c,targetC,targetC.defense!==undefined?cityDefense(targetC,s):0,false,500);
        const counterattackFactor=counterattackFactors.get(a)??1;
        if(hitC.amount>0)hitC.amount=Math.max(1,Math.round(hitC.amount*counterattackFactor));
        settleHits(s,[hitC,hitA],injuries);
        if(hitA.amount>0&&targetA===c&&s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'){const list=c.siegeAttackers??(c.siegeAttackers=[]);if(!list.includes(a.owner))list.push(a.owner);}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='bingzhou'&&eventTechActive(s,defenderOwner,'dy_holdLine')&&!hasFactionTechnology(s,defenderOwner,'dy_holdLine')&&garrisonStart>=200&&enemyStart>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0){const r=s.research[defenderOwner];r.completed.push('dy_holdLine');r.dyGloryAt=s.time;logFactionTechnology(s,defenderOwner,'dy_holdLine');}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='hanCourt'&&['luoyang','hulao','hangu'].includes(c.id)&&s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0){const r=s.research[defenderOwner];if(!r.completed.includes('han_capitalDefense')){r.completed.push('han_capitalDefense');r.hanCapitalAt=s.time;const max=cityMaxDurability(c,s);c.durability=Math.min(max,c.durability+max*.15);logFactionTechnology(s,defenderOwner,'han_capitalDefense');}}
        if(s.factionTechnologyProfiles?.[defenderOwner]==='liangzhou'&&scenarioIdOf(s)===COALITION_190&&['luoyang','hulao','hangu'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'dz_defendCapital',{cityId:c.id});
        if(s.factionTechnologyProfiles?.[defenderOwner]==='youzhou'&&scenarioIdOf(s)===COALITION_190&&['beiping','ji'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'gs_holdNorth',{cityId:c.id});
        if(s.factionTechnologyProfiles?.[defenderOwner]==='liuyan'&&scenarioIdOf(s)===COALITION_190&&['chengdu','zitong','jiange','baishui'].includes(c.id)&&(a.capitalSiegeStart??a.troops)>=300&&hitC.amount>0&&c.owner===defenderOwner&&c.troops>0&&a.troops<=0)awardEventTech(s,defenderOwner,'ly_shoucheng',{cityId:c.id});}
      if(c.troops<=0&&a.troops>0&&a.jiufaCoupWave===undefined){if(!injuries.entries.has(c)){c.injuryClock=0;c.injuryThreat=null;delete c.injuryBonus;delete c.injuryAttacker;}const old=c.owner,lossEffects=skillEffects(s,c,'captureLoss'),supportLoss=captureSupportLoss(s,a,c),jiamengMartyrs=old==='shu'&&c.id==='jiameng'?localHeroes(s,c).filter(h=>['luoxian','huangchong'].includes(h.id)&&h.id!==factionRuler(s,'shu')?.id).map(h=>h.id):[];recordFactionFall(s,old,c.id);for(const h of localHeroes(s,c)){if(jiamengMartyrs.includes(h.id)&&s.mapId==='jiufa'&&s.research?.shu?.eventChoices?.jf_shu_route_choice==='alternate'&&!s.research?.shu?.completed?.includes('jf_shu_branch_jiameng_martyrs'))continue;if(jiufaCoupOfficer(s,h))h.city=null;else retreatHero(s,h,c.id,c.id);}delete c.deferredLoss;Object.assign(c,emptyModern());c.veterans=0;c.elites=0;c.woundedVeterans=0;c.woundedElites=0;c.wounded=0;c.woundedClock=0;c.governor=null;c.owner=a.owner;clearGovernanceTarget(s,c.id);delete c.skillCivil;if(c.statuses)c.statuses=c.statuses.filter(e=>e.until!=='unitEnd'&&!(e.skillModifier&&SKILLS.registry.byId[e.skillModifier.skillId]?.rules.some(r=>r.id===e.skillModifier.ruleId&&r.hook==='cityThreshold')));recordDiplomacyVictory(s,a.owner,old);captureSkillEffects(s,a,c,old);recordLiuyanCapture(s,a,c,old);recordHanCityLoss(s,c,old);if(s.factionTechnologyProfiles?.[old]==='yellowTurbans')recordHanJointSiege(s,c);delete c.siegeAttackers;delete c.siegeCrowd;awardFactionCaptureTech(s,a,c,old);c.durability=Math.min(c.durability,cityMaxDurability(c,s));c.publicSupport=Math.max(0,c.publicSupport-supportLoss);for(const e of skillEffects(s,a,'capture'))if(e.handler==='captureSupport')changePublicSupport(s,c,e.amount);applyTechCaptureSupport(s,a,c);c.morale=a.morale??100;c.moraleClock=a.moraleClock??0;c.troops=0;beginCaptureRecovery(s,a,c,lossEffects);recordYellowRecapture(s,a,c,old);recordYellowDeadSkyCapture(s,a,c,old);recordXiliangGateCapture(s,a,c,old);const captureArmy={...a};receiveArmy(s,a,c,true);awardJiamengMartyrs(s,c,old,jiamengMartyrs);applyEventCaptureRelief(s,a,c,old);recordLongyouVictory(s,captureArmy,old,c.id);recordLongyouFirstVictory(s,captureArmy,old,c.id);log(s,`${c.name}被${factionsFor(s)[c.owner].name}军占领！民心降低${supportLoss}点（最低0）。${isPass(c)?cityRecruitLimit(c,s)>0?`驻将已开放关口募兵${c.recoveryUntil>s.time?'，整备期征兵降至'+Math.round(cityRecoveryFactor(s,c)*100)+'%':''}。`:'关口不征兵，请从己方城池增援。':c.recoveryUntil===s.time?'汉室正统：免除征兵与产粮整备。':`征兵与产粮降至${Math.round(cityRecoveryFactor(s,c)*100)}%，持续${Math.ceil(c.recoveryUntil-s.time)}秒。`}`);for(const pact of awardFirstCityCaptureTech(s,c)){const allianceTerm=forceAllianceTerm(s,pact.exclude,pact.duration);if(allianceTerm.created||allianceTerm.extended)log(s,`${pact.name}：${c.name}首次被攻下，${factionsFor(s)[pact.owner].name}得此功业；所有仍存续的结盟对象当场缔结${allianceTerm.created}对新盟约、把${allianceTerm.extended}对既有盟约各延长${pact.duration}游戏秒。`);}}}
    awardFactionControlTechs(s);
    activateJiufaZhonghui(s);
    advanceGuandongReinforcements(s);
    advanceJiufaCoup(s);
    for(const unit of [...s.cities,...s.armies])if(!skillFrame.has(unit))advanceCombatSkills(s,unit,0,dt,null);
    for(const unit of s.armies)if(unit.troops>0)advanceEquipmentThresholds(s,unit);
    for(const unit of [...s.cities,...s.armies])advanceRecovery(s,unit,dt,unit.defense!==undefined?besiegedCities.has(unit.id):unit.fighting);
    const campSeconds=consumeCampGrain(s,dt);
    for(const unit of [...s.cities,...s.armies])advanceRest(s,unit,unit.defense!==undefined||unit.fighting?dt:(campSeconds.get(unit)??0),unit.defense!==undefined?besiegedCities.has(unit.id):unit.fighting);
    settleInjuries(s,injuries,dt);
    for(const [id,wear] of attackedCities){const c=city(s,id);c.durability=Math.max(0,c.durability-wear);advanceCityThresholds(s,c);}
    if(attackedCities.size)awardFirstSiteAttackTech(s,attackedCities,null,true,true,sieges);
    advanceChanganLull(s,sieges);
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
      for(const owner of aiFactions(s)){aiProposeAlliance(s,owner);if(s.ended){tickHeroesByOwner=null;tickProductionSources=null;tickOwnerHooks=null;tickHookPools=null;tickEventCandidates=null;clearTickCityCapacity();aiSquadMemo=null;aiArrivalMemo=null;return;}}
      // Emergency reinforcements leave before research and offensives commit the
      // same grain and money; the shared context keeps that pass from repeating.
      aiSkills(s);
      for(const owner of aiFactions(s)){
        aiRecruit(s,owner);
        const context=aiDecisionContext();
        aiMaintainFieldCamps(s,owner,context);
        aiDefendFronts(s,owner,context);context.defended=true;
        aiResearch(s,owner);aiSupplyTransport(s,owner);aiInterceptColumns(s,owner,context);aiExpedition(s,owner,context);
      }
      playerSupplyTransportRound(s);
      aiSquadMemo=null;
      aiArrivalMemo=null;
    }
    aiOfficerRound(s);
    advanceTransfers(s,dt);for(const owner of aiFactions(s))aiAppointGovernors(s,owner);
    completeResearch(s);
    triggerAntiYellowCoalition(s,COALITION_DURATION);cleanupSkillEvents(s);expireAlliances(s);advanceDiplomacy(s);for(const c of s.cities){updateCivil(s,c);clampCityDurability(s,c);advanceCityThresholds(s,c);}syncJiufaGuardSieges(s);if(!settleJiufaCapitalVictory(s))checkEnd(s);tickHeroesByOwner=null;tickProductionSources=null;tickOwnerHooks=null;tickHookPools=null;tickEventCandidates=null;clearTickCityCapacity();
  }
  function validate(s){
    if(!s)throw Error('存档格式或版本不兼容');validateWorldConfig(s);
    if(s.jiufaRouteEnabled!==undefined&&(s.mapId!=='jiufa'||s.scenario!=='map'||s.jiufaRouteEnabled!==true))throw Error('九伐路线资格无效');
    if(s.jiufaBranchLossEligibility!==undefined){
      const e=s.jiufaBranchLossEligibility;
      if(s.mapId!=='jiufa'||s.scenario!=='map'||!relationObject(e)||!exactKeys(e,['hanzhong','yangping',...['baishui','jiameng'].filter(k=>Object.hasOwn(e,k))])||typeof e.hanzhong!=='boolean'||typeof e.yangping!=='boolean'||Object.hasOwn(e,'baishui')&&typeof e.baishui!=='boolean'||Object.hasOwn(e,'jiameng')&&typeof e.jiameng!=='boolean'||s.research?.shu?.eventChoices?.jf_shu_route_choice!=='alternate')throw Error('九伐失守资格无效');
    }
    if(s.jiufaJiamengMartyrs!==undefined){
      const e=s.jiufaJiamengMartyrs;
      if(s.mapId!=='jiufa'||s.scenario!=='map'||!relationObject(e)||!exactKeys(e,['heroes','attacker'])||!Array.isArray(e.heroes)||new Set(e.heroes).size!==e.heroes.length||e.heroes.some(id=>!['luoxian','huangchong'].includes(id))||!Object.hasOwn(factionsFor(s),e.attacker)||e.attacker==='shu'||!s.research?.shu?.completed?.includes('jf_shu_branch_jiameng_martyrs')||s.research.shu.eventChoices?.jf_shu_route_choice!=='alternate')throw Error('葭萌殉国记录无效');
    }else if(s.research?.shu?.completed?.includes('jf_shu_branch_jiameng_martyrs'))throw Error('葭萌殉国记录缺失');
    for(const t of (TECHNOLOGY_CATALOGUE.factionTreesJiufa?.jiufaShu??[]))if(t.trigger?.type==='jiufaBranchSiteLoss'&&s.research?.shu?.completed?.includes(t.id)&&s.jiufaBranchLossEligibility?.[t.trigger.site]!==true)throw Error('九伐失守功业资格无效');
    validateTargetBias(s);
    if(s.antiYellowCoalition!==undefined){const e=s.antiYellowCoalition;if(!relationObject(e)||!exactKeys(e,['triggeredAt','expiresAt','han','yellow','members'])||!Number.isFinite(e.triggeredAt)||e.triggeredAt<0||e.triggeredAt>s.time||!Number.isFinite(e.expiresAt)||![COALITION_DURATION,...LEGACY_COALITION_DURATIONS].includes(e.expiresAt-e.triggeredAt)||!relationFactions(s).includes(e.han)||!relationFactions(s).includes(e.yellow)||e.han===e.yellow||s.factionTechnologyProfiles?.[e.han]!=='hanCourt'||s.factionTechnologyProfiles?.[e.yellow]!=='yellowTurbans'||!Array.isArray(e.members)||new Set(e.members).size!==e.members.length||e.members.includes(e.yellow)||e.members.some(f=>!relationFactions(s).includes(f)))throw Error('州郡合讨记录无效');}
    if(s.factions!==undefined&&(!Array.isArray(s.factions)||s.factions.length!==Object.keys(factionsFor(s)).length||new Set(s.factions).size!==s.factions.length||s.factions.some(f=>!Object.hasOwn(factionsFor(s),f))))throw Error('战局外交势力名单无效');
    const scenario=s.scenario??(s.version<3?'classic':null);
    if(!['classic','passes','world','map'].includes(scenario)||(s.version<3&&scenario!=='classic'))throw Error('剧本布局无效');
    const map=ENGINE_MAP.forState(s);
    const expected=scenario==='map'?map.sites.map(c=>[c.id]):scenario==='world'?WORLD.sites.map(c=>[c.id]):scenario==='passes'?CITY_DATA:CLASSIC_CITY_DATA,expectedHeroes=scenario==='map'?map.heroIds.map(id=>[id]):scenario==='world'?CATALOGUE.heroes.map(h=>[h.id]):HERO_DATA;
    // 事件继位者不占开局名册；只允许已完成功业声明的继位者，缺记录的旧档在研究校验后补交接。
    if(scenario==='map'&&Array.isArray(s.heroes))for(const owner of Object.keys(factionsFor(s)))for(const t of factionTechnologies(s,owner)){
      const id=t.effects?.rulerSuccession?.heroId;
      if(id&&s.research?.[owner]?.completed?.includes(t.id)&&s.heroes.some(h=>h.id===id)&&!expectedHeroes.some(h=>h[0]===id))expectedHeroes.push([id]);
    }
    migrateSupplyTransports(s,scenario);// 运输旧档补缺在通用格式／RNG／数值检查之前，实现在 engine-supply-transport.js。
    if(![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].includes(s.version)||!Array.isArray(s.cities)||s.cities.length!==expected.length||!Array.isArray(s.heroes)||s.heroes.length!==expectedHeroes.length||!Array.isArray(s.armies)||!Array.isArray(s.alliances)||!Array.isArray(s.logs))throw Error('存档格式或版本不兼容');const finite=(n)=>typeof n==='number'&&Number.isFinite(n)&&n>=0;if(s.rngState===undefined)s.rngState=123456789;if(!Number.isInteger(s.rngState)||s.rngState<0||s.rngState>4294967295)throw Error('战斗随机状态无效');for(const k of ['time','tokens','nextArmy','aiClock','recruitClock','battleClock'])if(!finite(s[k]))throw Error('存档数值无效');
    for(const h of s.heroes)EQUIPMENT.validateSlots(h.equipment,equipmentCatalogue);
    if(s.equipmentInventory===undefined)s.equipmentInventory=EQUIPMENT.initialInventory(factionsFor(s));
    EQUIPMENT.validateInventory(s.equipmentInventory,factionsFor(s),equipmentCatalogue);
    validateSupplyTransports(s,scenario,finite);// 运输字段校验（含非全国档携带运输字段的拒绝）实现在 engine-supply-transport.js；finite 沿用 validate 的局部定义，这里只无条件调用。
    validateAiAssaultMemory(s);
    if(s.aiRecruitReadyAt!==undefined&&(!relationObject(s.aiRecruitReadyAt)||Object.keys(s.aiRecruitReadyAt).some(owner=>!Object.hasOwn(factionsFor(s),owner)||!finite(s.aiRecruitReadyAt[owner]))))throw Error('AI招募冷却无效');if(s.aiRecruitLastTarget!==undefined&&(!relationObject(s.aiRecruitLastTarget)||Object.entries(s.aiRecruitLastTarget).some(([owner,row])=>!Object.hasOwn(factionsFor(s),owner)||!relationObject(row)||!exactKeys(row,['heroId','failed'])||!s.heroes.some(h=>h.id===row.heroId)||typeof row.failed!=='boolean')))throw Error('AI招募目标记录无效');if(new Set(s.cities.map(c=>c.id)).size!==expected.length||new Set(s.heroes.map(h=>h.id)).size!==expectedHeroes.length)throw Error('重复记录');for(const c of s.cities){if(c.maxDurability===undefined&&c.durability===undefined){c.maxDurability=CITY_FORTIFICATION[c.id];c.durability=c.maxDurability;}}for(const c of s.cities)if(!expected.some(x=>x[0]===c.id)||(c.owner===null?(scenario!=='world'&&scenario!=='map'):!factionsFor(s)[c.owner])||!['troops','x','y','rate','defense','recoveryUntil','maxDurability','durability'].every(k=>finite(c[k]))||(isPass(c)&&c.rate!==0)||c.defense>0.8||c.recoveryFactor!==undefined&&(!finite(c.recoveryFactor)||c.recoveryFactor<=0||c.recoveryFactor>1||c.recoveryUntil<=0)||(scenario==='map'?!(cat=>cat&&c.name===cat.name&&((c.rate===cat.rate&&c.grainRate===cat.grainRate&&c.moneyRate===cat.moneyRate)||(cat.previousProduction&&c.rate===cat.previousProduction.recruitmentBase&&c.grainRate===cat.previousProduction.grainBase&&c.moneyRate===cat.previousProduction.moneyBase))&&c.defense===(cat.rules?.defense??0)&&c.maxDurability===(cat.rules?.maxDurability??0))(map.byId[c.id]):c.maxDurability<50||c.maxDurability>100))throw Error('城市数据无效');for(const h of s.heroes){if(s.version<6&&h.troopLimit===undefined)h.troopLimit=CATALOGUE.byId[h.id]?.troopLimit??CONFIG.defaultTroopLimit;if(h.intelligence===undefined)h.intelligence=HERO_INTELLIGENCE[h.id]??30;if(h.politics===undefined)h.politics=HERO_POLITICS[h.id]??0;}for(const h of s.heroes)if(!expectedHeroes.some(x=>x[0]===h.id)||typeof h.name!=='string'||(h.owner!==null&&!factionsFor(s)[h.owner])||!finite(h.command)||!finite(h.might)||!finite(h.intelligence)||!finite(h.politics)||!Number.isSafeInteger(h.troopLimit)||h.troopLimit<=0||(h.city&&!city(s,h.city))||(h.army&&!s.armies.some(a=>a.id===h.army)))throw Error('武将数据无效');for(const a of s.armies)if(!factionsFor(s)[a.owner]||!city(s,a.from)||!city(s,a.to)||!linked(a.from,a.to,s)||!finite(a.troops)||!finite(a.progress)||a.progress>1||(a.hero&&!s.heroes.some(h=>h.id===a.hero)))throw Error('军队数据无效');for(const p of s.alliances)if(!Array.isArray(p)||p.length!==2||p[0]===p[1]||p.some(f=>!factionsFor(s)[f]))throw Error('联盟数据无效');for(const l of s.logs)if(!finite(l.time)||typeof l.text!=='string')throw Error('军情数据无效');validateHeroArrivals(s);validateAnnualGrowth(s);validateCombatGrowth(s);validateJiufaRen(s);validateJiufaGuard(s);validateJiufaZheng(s);validateJiufaReserve(s);validateJiufaShuControl(s);validateExpeditionDistance(s);validateValleys(s);validateRides(s);validateBanners(s);validateDefeatGrowth(s);validateTransfers(s);validateRetreats(s);validateExiles(s);validateArmyOfficers(s);
    // 后方节点不能成为军令目标，仅剧本派出的首段军队可从后方出发。
    if(scenario==='map'){
      for(const c of s.cities)if(isRear(c)&&c.owner!==map.siteOwners[c.id])throw Error('后方据点归属无效');
      const rearId=id=>{const c=city(s,id);return !!c&&isRear(c);};
      for(const a of s.armies)if([a.jiufaCoupWave===undefined&&!isGuandongDeparture(a)?a.from:null,a.to,a.march?.origin,a.march?.destination,a.march?.via,a.operation?.target,a.operation?.rally,a.support?.destination,a.support?.rally,a.sallyHome,...(a.withdrawal?.route??[]),...(a.transitTrail??[])].some(rearId))throw Error('军队不可进入后方据点');
    }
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
      for(const c of s.cities)if(c.grainRate===undefined)c.grainRate=ENGINE_MAP.siteOf(c)?.grainRate;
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
      if(s.version<18){if(c.money===undefined)c.money=0;if(c.moneyRate===undefined)c.moneyRate=ENGINE_MAP.siteOf(c)?.moneyRate;}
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
    for(const a of s.armies)if(a.yuanmenCooldowns!==undefined&&(!Array.isArray(a.yuanmenCooldowns)||a.hero!=='s_lvbu'||a.yuanmenCooldowns.some(row=>!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!row[0]||!Number.isFinite(row[1])||row[1]<0||row[1]>s.time+2)||new Set(a.yuanmenCooldowns.map(row=>row[0])).size!==a.yuanmenCooldowns.length))throw Error('辕门冷却无效');
    for(const a of s.armies){
      if(a.feiRage!==undefined&&(a.hero!=='s_zhang'||!Number.isInteger(a.feiRage)||a.feiRage<0||a.feiRage>=SKILLS.shenZhang.rageMax))throw Error('瞋目层数无效');
      if(a.feiLastCombatAt!==undefined&&(a.hero!=='s_zhang'||!finite(a.feiLastCombatAt)||a.feiLastCombatAt>s.time))throw Error('瞋目计时无效');
      for(const [key,duration] of [['feiThreatCooldowns',SKILLS.shenZhang.triggerCooldown],['feiStunCooldowns',SKILLS.shenZhang.stunCooldown]])if(a[key]!==undefined&&(!Array.isArray(a[key])||a.hero!=='s_zhang'||a[key].some(row=>!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!/^a[1-9][0-9]*$/.test(row[0])||Number(row[0].slice(1))>=s.nextArmy||!finite(row[1])||row[1]>s.time+duration)||new Set(a[key].map(row=>row[0])).size!==a[key].length))throw Error('张飞战法冷却无效');
    }
    for(const a of s.armies)if(a.huaceCooldownReady!==undefined&&a.huaceCooldownReady!==true)throw Error('画策冷却奖励无效');
    for(const a of s.armies){
      for(const [key,duration] of [['lumengReactionReadyAt',SKILLS.shenLumeng.reactionCooldown],['lumengShieldReadyAt',SKILLS.shenLumeng.shieldCooldown]])if(a[key]!==undefined&&(a.hero!=='s_lumeng'||!finite(a[key])||a[key]>s.time+duration))throw Error('吕蒙技能计时无效');
      if(a.yuanMode!==undefined&&(a.hero!=='s_yuanshao'||!['attack','summon'].includes(a.yuanMode)))throw Error('袁绍形态无效');
      for(const [key,duration] of [['yuanHitReadyAt',SKILLS.yuanForm.assaultInterval],['yuanBuffUntil',SKILLS.yuanForm.healBuffDuration],['yuanBuffReadyAt',SKILLS.yuanForm.healBuffCooldown]])if(a[key]!==undefined&&(a.hero!=='s_yuanshao'||!finite(a[key])||a[key]>s.time+duration))throw Error('袁绍技能计时无效');
      if(a.yuanSummon!==undefined){const v=a.yuanSummon,source=s.armies.find(x=>x.id===v?.sourceId);
        if(!exactKeys(v,v?.attributes===undefined?['sourceId','expiresAt']:['sourceId','expiresAt','attributes'])||v?.attributes!==undefined&&(!exactKeys(v.attributes,['command','might','intelligence'])||!['command','might','intelligence'].every(k=>finite(v.attributes[k])))||typeof v.sourceId!=='string'||!/^a[1-9][0-9]*$/.test(v.sourceId)||Number(v.sourceId.slice(1))>=s.nextArmy||v.sourceId===a.id||!Number.isFinite(v.expiresAt)||v.expiresAt<=s.time||v.expiresAt>s.time+SKILLS.yuanForm.summonDuration||a.hero!==null||a.deputies.length||source&&(source.hero!=='s_yuanshao'||source.owner!==a.owner)||s.armies.filter(x=>x.yuanSummon?.sourceId===v.sourceId).length>1)throw Error('袁绍召唤部队无效');
      }
    }
    for(const a of s.armies)if(a.duanguWins!==undefined&&(!Number.isInteger(a.duanguWins)||a.duanguWins<0||a.duanguWins>2||scenarioIdOf(s)!=='jiufa-253'||a.owner!=='shu'||a.hero!=='s_jiangwei'))throw Error('段谷出征胜场无效');
    for(const a of s.armies)if(a.jiufaXingshiCampaign!==undefined&&(a.jiufaXingshiCampaign!==true||s.mapId!=='jiufa'||a.owner!=='wei'||!s.research?.wei?.completed?.includes('jf_wei_caoshuang_shu')))throw Error('兴势战役部队记录无效');
    const xingshiCampaign=TECHNOLOGY_CATALOGUE.find('jf_wei_caoshuang_shu');
    for(const a of s.armies)if(a.jiufaXingshiAdvance!==undefined&&(!a.jiufaXingshiCampaign||
      !s.research?.wei?.completed?.includes('jf_wei_xingshi_advance')||
      !xingshiCampaign.trigger.sites.includes(a.jiufaXingshiAdvance)&&
      !xingshiCampaign.aiCampaign.flankSites.includes(a.jiufaXingshiAdvance)))throw Error('兴势进兵部队记录无效');
    for(const a of s.armies)if(a.eventWatch!==undefined){const entries=a.eventWatch,profile=s.factionTechnologyProfiles?.[a.owner];
      if(!Array.isArray(entries)||!['xiliang','bingzhou','sunjian','youzhou'].includes(profile)||new Set(entries.map(e=>e?.target)).size!==entries.length||entries.some(e=>!e||typeof e.target!=='string'||!e.target||e.target===a.id||!finite(e.own)||!finite(e.enemy)||!finite(e.veterans)||!finite(e.cavalry)||typeof e.damaged!=='boolean'||e.whiteHorse!==undefined&&!finite(e.whiteHorse)))throw Error('野战功业记录无效');
    }
    // 并州雄武不再挂军旗：旧档的 army.banner 在载入时清除，之后只认 army.bingzhouMight 这个新出征标记。
    for(const a of s.armies)if(a.banner!==undefined)delete a.banner;
    for(const a of s.armies)if(a.bingzhouMight!==undefined&&(typeof a.bingzhouMight!=='boolean'||s.factionTechnologyProfiles?.[a.owner]!=='bingzhou'))throw Error('并州雄武加成记录无效');
    if(scenarioIdOf(s)===COALITION_190)for(const a of s.armies)if(a.sjRaidBonus!==undefined)delete a.sjRaidBonus;
    for(const a of s.armies)if(a.sjRaidBonus!==undefined&&(typeof a.sjRaidBonus!=='boolean'||s.factionTechnologyProfiles?.[a.owner]!=='sunjian'))throw Error('江淮破贼加成记录无效');
    if(scenarioIdOf(s)===COALITION_190)for(const a of s.armies)if(a.dzReliefAttack!==undefined)delete a.dzReliefAttack;
    for(const a of s.armies)if(a.dzReliefAttack!==undefined&&(typeof a.dzReliefAttack!=='boolean'||s.factionTechnologyProfiles?.[a.owner]!=='liangzhou'))throw Error('西军入援加成记录无效');
    // 厚赏养士在184与190两棵董卓树里都有，因此这个标记不做剧本剔除，只校验类型与归属。
    for(const a of s.armies)if(a.dzRewardAttack!==undefined&&(typeof a.dzRewardAttack!=='boolean'||s.factionTechnologyProfiles?.[a.owner]!=='liangzhou'))throw Error('厚赏养士加成记录无效');
    for(const a of s.armies)if(a.capitalSiegeStart!==undefined&&(!finite(a.capitalSiegeStart)||a.capitalSiegeStart<=0||(s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'&&!(scenarioIdOf(s)===COALITION_190&&['luoyang','hulao','hangu'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='liangzhou')&&!(scenarioIdOf(s)===COALITION_190&&['beiping','ji'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='youzhou')&&!(scenarioIdOf(s)===COALITION_190&&['chengdu','zitong','jiange','baishui'].includes(a.to)&&s.factionTechnologyProfiles?.[a.owner]!=='liuyan'))))throw Error('京畿围攻兵力记录无效');
    migrateRetiredWeaponEvents(s);validateJiufaZhonghui(s);validateSkills(s);validateSkillEvents(s);validateWoundedTransports(s);validateInjuries(s);validateGovernors(s);validateEnvoys(s);validateResearch(s);validateJiufaCapitalVictory(s);validateJiufaCoup(s);syncEventSuccessions(s);validateDiplomacy(s);validateRulers(s);for(const c of s.cities)if(c.durability>cityMaxDurability(c,s)+1e-9)throw Error('城市耐久超过上限');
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
  function validateAiAssaultMemory(s){
    // 旧档缺失时从零开始观察，不推测过去的进攻结果。
    if(s.aiAssaultMemory===undefined)s.aiAssaultMemory=[];
    if(!Array.isArray(s.aiAssaultMemory))throw Error('AI蓄兵记录无效');
    const seen=new Set();
    for(const row of s.aiAssaultMemory){
      if(!exactKeys(row,['owner','target','failures','holdUntil','boostUntil','tracking','pendingUntil','initialTroops','lowestTroops','targetOwner'])||
        !Object.hasOwn(factionsFor(s),row.owner)||!city(s,row.target)||
        row.targetOwner!==null&&!Object.hasOwn(factionsFor(s),row.targetOwner)||
        !Number.isInteger(row.failures)||row.failures<0||row.failures>1||
        !Number.isFinite(row.holdUntil)||row.holdUntil<0||row.holdUntil>s.time+360||
        !Number.isFinite(row.boostUntil)||row.boostUntil<row.holdUntil||row.boostUntil>s.time+360||
        typeof row.tracking!=='boolean'||!Number.isFinite(row.pendingUntil)||row.pendingUntil<0||row.pendingUntil>s.time+360||
        !Number.isFinite(row.initialTroops)||row.initialTroops<0||
        !Number.isFinite(row.lowestTroops)||row.lowestTroops<0||row.lowestTroops>row.initialTroops||
        seen.has(row.owner+':'+row.target))throw Error('AI蓄兵记录无效');
      seen.add(row.owner+':'+row.target);
    }
  }
  function validateArmyOfficers(s){
    const ids=new Set(),assigned=new Set();
    for(const a of s.armies){
      if(a.longyouWins!==undefined&&(!longyouCommander(s,a)||!Number.isInteger(a.longyouWins)||a.longyouWins<1||a.longyouWins>2))throw Error('陇右战绩无效');
      if(a.fieldTarget!==undefined&&(typeof a.fieldTarget!=='string'||a.fieldTarget===a.id))throw Error('野战目标无效');
      if(a.redirectMark!==undefined&&(!relationObject(a.redirectMark)||!exactKeys(a.redirectMark,['skillId','ruleId','speed','woundedRatio'])||typeof a.redirectMark.skillId!=='string'||typeof a.redirectMark.ruleId!=='string'||!Number.isFinite(a.redirectMark.speed)||a.redirectMark.speed<=0||a.redirectMark.speed>3||!Number.isFinite(a.redirectMark.woundedRatio)||a.redirectMark.woundedRatio<=0||a.redirectMark.woundedRatio>1))throw Error('改向标记无效');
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
  // 粮钱运输的实现在 engine-supply-transport.js：这里只做依赖注入与同名绑定，
  // tickStep 的运输推进、AI 节拍的 aiSupplyTransport 与玩家报价／派遣继续按这些名字调用；
  // aiHostileBorders 与 aiCanSupplyOffense 仍是攻势共用规则，实现在 engine-ai-operations.js，
  // 运输只注入前者（后者只在战役集结判定里用），两边不重复定义。
  // migrateSupplyTransports／validateSupplyTransports 只提供 validate 里运输的两段（补缺在前、
  // 字段校验在通用检查之后，非全国档携带运输字段的拒绝也在模块内，这里无条件调用、不加守卫），
  // finite 沿用 validate 的局部参数，不进 GameEngine 公开 API。
  const supplyTransport=SUPPLY_TRANSPORT({CONFIG,ENGINE_MAP,technologyBonus,HELUO_MOBILIZATION,eventWindow:(...args)=>eventWindow(...args),aiDefensePlan:(s,owner,objective,context)=>aiDefensePlan(s,owner,objective,context),addCityGrain,addCityMoney,aiHostileBorders:(s,c)=>aiHostileBorders(s,c),allied,city,cityCapacity,cityGrainCapacity,cityMoneyCapacity,cityRecruitLimit,exactKeys,factionsFor,factionPolicy,friendlyRoute,isRear,linked,log,ordinaryTroops,playerFaction,relationObject,roadDistance,routeDistance});
  const {supplyTransportRoute,quoteSupplyTransport,dispatchSupplyTransport,supplyTransportPosition,advanceSupplyTransports,aiSupplyTransportLimit,aiSupplyTransport,rearAutoSupplyTransport,supplyIncomingCargo,playerSupplyPolicy,setPlayerSupplyPolicy,playerAutoSupplyTransport,playerSupplyTransportRound,migrateSupplyTransports,validateSupplyTransports}=supplyTransport;

  // 势力功业与剧本事件的实现在 engine-faction-events.js：这里只做依赖注入与同名绑定，
  // 生产查询（unitTrainingDiscount／recruitmentRate／combatHit 等）、validateResearch 的
  // pruneCoalitionResearch、tickStep 的快照与授予、fieldBattles 的战斗结算继续按原名调用。
  // 边界：依赖 hitA／hitC 等战斗局部变量的守城／围城即时授予（dy_holdLine、han_capitalDefense、
  // dz_defendCapital、gs_holdNorth、ly_shoucheng）仍留在 tickStep 原处，不把伤害公式拖入模块；
  // advanceHeroArrivals／validateHeroArrivals、外交、普通科技研究与 tick 调度不属于该模块。
  // yellowOwner 与功业窗口查询同簇，定义随模块走；tickStep 的 syncYellowFormerCities
  // 调用与本模块内部使用的是同一个实现，引擎只保留解构出来的同名绑定。
  const factionEvents=FACTION_EVENTS({CHANGAN_REASSAULT,GUANDONG_LEVIES,CHANGAN_VICTORY,besiegers,newArmy,mergeMorale,detachCoupOfficer,send,previewExpedition,troopLimit,friendlyRoute,aiFactions,siteKindOf,linked,emptyModern,exactKeys,playerFaction,factionRuler,startHeroTransfer:(s,id,to,order)=>startHeroTransfer(s,id,to,order),COALITION_190,UNITS,CATALOGUE,setFactionRuler,isRear,applyValley,gainJiufaGuard,gainJiufaZheng,allied,armyDestination,calendarDate,changeFactionAffinity,changePublicSupport,city,cityCapacity,cityGrainCapacity,cityMaxDurability,cityMoneyCapacity,cityRegion,cleanupSkillEvents:(s)=>cleanupSkillEvents(s),clearCityTargetBias,clearGovernanceTarget,dismissGovernor,dispatchSupplyTransport,eventTechActive,eventTriggerSeconds,factionTechnologies,factionsFor,hasFactionTechnology,hasYouzhou,isPass,localHeroes,log,logFactionTechnology,retreatHero,scenarioIdOf,setCityTargetBias,sendHeroEnvoy,unitHostile});
  const {syncJiufaShuControl,settleJiufaCapitalVictory,validateJiufaCapitalVictory,advanceJiufaCoup,settleCoupRelief,validateJiufaCoup,jiufaCoupOfficer,returnCoupOfficer,jiufaCoupOfficerLocked,jiufaCoupRebelSite,syncEventSuccessions,factionWindow,eventWindow,ownedOrdinaryCities,cityCountAuraBonus,yellowOwner,liuyanPeaceCondition,liuyanPeaceActive,sunjianVeteranAttack,sunjianVeteranMorale,specialUnitMorale,youzhouGlory,youzhouDiscount,liuyanReign,pruneCoalitionResearch,grantFactionMoney,awardEventTech,chooseEventOption,awardScenarioStartTech,recordLiuyanCapture,recordHanCityLoss,syncYellowFormerCities,recordYellowRecapture,recordYellowDeadSkyCapture,recordXiliangGateCapture,applyEventCaptureRelief,awardFirstCityCaptureTech,applyEnvoyReturn,recordHanJointSiege,awardFactionCaptureTech,awardJiamengMartyrs,awardDistinct,awardFactionControlTechs,awardOffensiveDispatchTech,awardFirstSiteAttackTech,advanceChanganLull,nextGuandongDeparture,advanceGuandongReinforcements,validateGuandongReinforcements,awardWhiteHorseVictory,awardFactionBattleVictories,longyouCommander,recordLongyouVictory,recordLongyouFirstVictory,awardJiufaFieldDefeat,xingshiSiegeFrames,awardJiufaXingshi,awardReliefVictory,awardDongZhuoRelief,awardLiuyanDefense,reliefSiegeFrames,noteCapitalSiegeStart,awardYellowSiegeCrowd,snapshotWhiteHorseEncounters,snapshotEventWatch}=factionEvents;

  // 外交与联盟的实现在 engine-diplomacy.js：这里只做依赖注入与同名绑定，
  // tickStep 的到期／背盟推进、AI 的结盟评估与出使、战斗后的好感结算继续按原名调用。
  // 依赖环边界：relationFactions／relationObject／relationPair 与 changeFactionAffinity
  // 留在 engine.js；本模块读取 engine-faction-events.js 的 eventWindow，因此先注入功业事件；
  // 登场名册的 createScenarioRoster 需要本模块的 initializeDiplomacy／validateDiplomacy／
  // allianceKey，所以名册注入必须排在本模块之后，避免 TDZ。
  const diplomacy=DIPLOMACY({CONFIG,ENGINE_MAP,EFFECTS,SKILLS,TECHNOLOGIES,aiArrivalTime,aiFactions,aiOffenseMultiplier,allied,armyDestination,armyGathering:a=>armyGathering(a),changeFactionAffinity,checkEnd,city,cityGrainCapacity,cityMoneyCapacity,coalitionAttackWillingness:COALITION_WILLINGNESS,combatRandom,eventTechActive,eventWindow,factionGrowthBonuses,factionPersonality,factionPolicy,factionTechnologies,factionsFor,isPass,linked,log,logFactionTechnology,moraleMultiplier,playerFaction,relationFactions,relationObject,relationPair,skillSourceFacts,technologyBonus,touchAlliances,treatyEnded,unitHostile});
  const {validateRelationChanges,validateDiplomacy,relationAllied,relationBehavior,validateRelationBehavior,recordFactionAttack,armyPressuring,armyOrderedAgainst,recordTreatyRelation,diplomacyGiftQuote,giveDiplomacyGift,recordDiplomacyVictory,recordRescueDefeat,settleDiplomacyRescues,initializeDiplomacy,factionAffinity,applyFactionRelationEffect,applyTechnologyDiplomacy,allianceIntelligenceBonus,factionAllianceQuote,factionAllianceChance,betrayalChance,baseBetrayalChance,offenseTargetBias,factionAttackWeight,antiYellowCoalitionActive,antiYellowCoalitionPairLocked,aiOffenseChance,triggerAntiYellowCoalition,forceAllianceTerm,rollFactionBetrayals,erodeWarAffinity,advanceDiplomacy,allianceEnvoys,allianceChance,allianceRemaining,allianceKey,allianceDurationRemaining,expireAlliances,alliancePartnerCount,canInitiateAlliance,validateAllianceOffers,factionAlive,pendingAllianceOffers,proposeAlliance,respondAllianceOffer,factionStrength,factionDominant,aiAllianceEvaluation,setAiAllianceCooldown,aiProposeAlliance,alliance}=diplomacy;
  // AI 防守与战役行动簇的实现在 engine-ai-operations.js：这里只做依赖注入与同名绑定。
  // 装配顺序：本簇读取驻城价值（ai-officers）、目标估值（ai-targeting）、功业窗口
  // （faction-events）与外交权重（diplomacy），所以必须排在外交模块解构之后；反向依赖
  // ——ai-officers 的 aiDefensePlan、supply-transport 的 aiDefensePlan／aiHostileBorders、
  // diplomacy 的 armyGathering——在各自的注入点用同名转发闭包延后读取，调用都发生在
  // tick 期，因此不构成第二份实现，也不改变任何结算顺序与随机数消费。
  // 解构保留模块返回的全部 22 个同名绑定：tick／施技调用点、运输与外交注入、公开 api 与测试的
  // api 扩写各自按原名读取其中一部分，engine.js 不再定义这些函数。
  const aiOperations=AI_OPERATIONS({CONFIG,previewExpedition,changeArmyCamp,campSupplyCity,campSupply,campGrainRate,hasStatus,aiFactions,awardEventTech,eventTriggerSeconds,withUncachedAiDispatch,armyRouteTime,supplyTransportRoute,aiSupplyTransportLimit,cityGrainCapacity,dispatchSupplyTransport,localHeroes,ordinaryTroops,payFactionMoney,mergeMorale,troopLimit,expeditionDistanceQuote,expeditionGrain,technologyBonus,aiArrivalTime,aiAttachment,aiAttackRoadBlocked,aiDecisionContext,aiDecisionRoute,aiDepartureCouncils,aiExpeditionPlan,allied,armyDestination,armyRoute,armyTravelTime,attackRoadDamageFactor,canDispatchTo,city,cityCapacity,cityDefense,cityRecruitLimit,clearAiDecisionContext,combatRandom,factionMoney,factionPolicy,factionTechnologies,factionsFor,friendlyRoute,isPass,isRear,linked,log,marchMoneyRate,moraleMultiplier,routeDistance,sameBattle,send,travelTime,unitHostile,stationDefenseValue,rulerAllowsOffense,aiTroopRequirement,aiTargetDefenseFactor,aiProjectedAttackRequirement,aiTargetReinforcements,aiTargetValue,aiCityTargetBias,aiDistantTargetRoute,aiForwardedTargetBias,aiEffectiveTargetBias,aiOffenseChance,antiYellowCoalitionActive,factionAttackWeight,factionDominant,recordFactionAttack,eventWindow,supplyIncomingCargo});
  const {aiDefensePlan,aiSafePlan,aiHostileBorders,aiCanSupplyOffense,aiDefendFronts,aiInterceptColumns,aiMaintainFieldCamps,armyGathering,aiArmyRoadState,aiArmyContactTime,aiContactLead,operationGroups,aiCapitalCampaign,aiCampaignGoal,aiOperationState,aiOperationLimit,aiIndependentOperation,cancelOperation,updateOperations,aiHarassment,aiRoadInterception,aiOpportunityStrike,aiExpedition,aiRoadAttackWeight}=aiOperations;
  const aiCasting=AI_CASTING({CONFIG,EFFECTS,SKILLS,AI_CITY_CAST_HANDLERS,AI_FIELD_CAST_HANDLERS,aiContactLead,allied,castEffects,castSkill,casterUnit,city,combatOpponent,criticalChance,heroSkills,playerFaction,quoteSkill,skillActions,skillAvailability,skillEffects,stationModifierScore,stationPressure,stationStatusPoints,strategist});
  const {aiCityCastHostile,aiCityCastChoice,aiCastScore,aiCastCitySkills,fieldCastLead,aiCastFieldSkills,aiSkills}=aiCasting;
  // 技能战斗事件的实现在 engine-skill-events.js：这里只做依赖注入与同名绑定，
  // 战斗推进、普攻计数、伤兵／盾破／灭队结算与 validate 继续按原名调用；
  // tickEventCandidates 与 tickHeroesByOwner 是引擎的运行期缓存，用 getter 注入，
  // 创建与清空仍由 tickStep 独占。
  const skillEvents=SKILL_EVENTS({allied,addWeiwu,addSijie:(...args)=>battleEvents.addSijie(...args),addHuace:(...args)=>battleEvents.addHuace(...args),applyYuanmenMark,applyJiufaZhonghuiPoison,EFFECTS,SKILLS,WORLD,ENGINE_MAP,equipmentHasEventGrants,equipmentEventGrants,equipmentEventRule,expireEquipmentLamp,advanceCombatGrowth,applyModifierGrant,applyEquipmentModifierGrant,applyNamedStatus,applySortieStatus,applyValley,armyCombatStats,auraPulseEffect,battleReductionRecipients,battleTerrain,besiegers,changeMorale,city,cityMaxDurability,cleanupTroopGuards,combatOpponent,combatPairStats,combatRandom,dealTroopLoss,dispatchCouncilHit,dispatchCouncilTask,eventObject,exactKeys,factionsFor,grantRally,grantValleyShield,healWounded,heroEffectiveCommand,hookContextFields,isIsolated,localHeroes,namedStatus,recordDiplomacyVictory,recordRescueDefeat,recordLongyouVictory,residentEnemyGrant,targetEnemyGrant,resolvePreparedInjury,sameBattle,skillContext,skillCooldownDuration,skillFacts,sortieHeroStats,statusAvailable,syncSkillStatuses,troopLossHit,unitHostile,valleyStacksOf,get tickEventCandidates(){return tickEventCandidates},get tickHeroesByOwner(){return tickHeroesByOwner}});
  const {advanceCityThresholds,advanceCombatSkills,advanceEquipmentLamps,advanceEquipmentMarch,advanceEquipmentThresholds,advanceMoraleThresholds,advanceReinforcementSkills,battleGrantActive,cleanupSkillEvents,commitSkillEvent,defeatCredits,dispatchAllyInjury,dispatchAttackEvents,dispatchEquipmentArmor,dispatchConsumedStatus,dispatchDefeatEvents,dispatchLossTakenEvents,dispatchMarkHits,dispatchNormalAttackCounts,dispatchReinforcementReceived,dispatchShieldEvents,eventCandidates,eventEligible,eventHeroIds,eventMemory,eventRow,idleSkillEvents,rememberOpeningTargets,skillExpedition,spendEventCooldown,validateSkillEvents}=skillEvents;

  const {fieldDuel,isFieldDuel}=FIELD_DUEL({CONFIG, PERSISTED_UNITS, CATALOGUE, ENGINE_MAP, SKILLS, valleyGainEffects, jiufaRenMax, applyZhonghuiRebelForm, advanceYuanCavalry, validateDuelEquipment:value=>EQUIPMENT.validateSlots(value,equipmentCatalogue),
    createGame, city, newArmy, applyValley, enforceProtections, departureSkillEffects, eventMemory, advanceMoraleThresholds,
    advanceEquipmentLamps, advanceDeferredLoss, syncSkillStatuses, advanceStatuses, settleBanners, injuryFrame, fieldBattles, settleInjuries,
    armyTravelTime,aiCastFieldSkills});

  const scenarioRoster=ROSTER({CATALOGUE,WORLD,ENGINE_MAP,allianceKey,calendarDate,combatRandom,initializeDiplomacy,initializeRulers,touchAlliances,validateDiplomacy,validateRulers});
  const {ROSTER_MONTH_SECONDS,rosterDate,rosterDue,createScenarioRoster,validateScenarioRoster,tickScenarioRoster,scenarioRecruitQuote,scenarioRecruitableHeroes,recruitScenarioHero}=scenarioRoster;

  const api={applyYuanmenMark,yuanmenStacks,consumeYuanmen,activateJiufaZhonghui,equipmentInventory,changeHeroEquipment,jiufaReserveStacks,jiufaCoupRebelSite,jiufaCoupOfficer,jiufaCoupOfficerLocked,createWorldGame,createMapGame,factionsFor,playerFaction,aiFactions,canGovern,aiAllianceEvaluation,aiOffenseChance,alliancePartnerCount,canInitiateAlliance,pendingAllianceOffers,proposeAlliance,respondAllianceOffer,aiProposeAlliance,recordFactionAttack,recordTreatyRelation,diplomacyGiftQuote,giveDiplomacyGift,recordDiplomacyVictory,cityRecoveryFactor,factionTechnologies,listDepartureCouncils,quoteDepartureCouncils,skillCooldownDuration,normalMissChance,normalBlockChance,rulerCatalogue:CATALOGUE.rulers,hasOfficerStatus,applyOfficerStatus,officerDepartureQuote,forceOfficerDeparture,calendarDate,combatPairStats,councilCapacity,councilAssignments,syncSkillStatuses,applySortieStatus,initializeRulers,validateRulers,factionRuler,factionPersonality,factionPolicy,setFactionRuler,setAiOffenseMultiplier,aiOffenseMultiplier,rulerAllowsOffense,aiAttackRequirement,aiProjectedAttackRequirement,aiTargetDefenseFactor,aiTargetValue,aiCityTargetBias,aiEffectiveTargetBias,aiRoadAttackWeight,setCityTargetBias,clearCityTargetBias,unitCatalogue:UNITS,technologyCatalogue:TECHNOLOGY_CATALOGUE,initializeDiplomacy,validateDiplomacy,factionAffinity,changeFactionAffinity,applyFactionRelationEffect,applyTechnologyDiplomacy,factionAllianceQuote,factionAllianceChance,betrayalChance,factionAttackWeight,rollFactionBetrayals,quoteSkill,listSkillActions,listSkillTargets,applyCouncilStatus,isArmyVisible,healWounded,troopBaseDamage,createScenarioRoster,validateScenarioRoster,tickScenarioRoster,rosterDate,scenarioRecruitQuote,scenarioRecruitableHeroes,recruitScenarioHero,cityMaxDurability,cityMoneyCapacity,attachmentEffects,moneyProduction,factionMoney,factionMoneyProduction,TECHNOLOGIES,technologyBonus,researchQuote,startResearch,chooseEventOption,aiDefensePlan,aiSafePlan,aiAttachment,aiCanSupplyOffense,aiSupplyTransport,playerSupplyPolicy,setPlayerSupplyPolicy,playerAutoSupplyTransport,aiHarassment,aiOpportunityStrike,aiInterceptColumns,aiOperationLimit,armyRoute,armyDestination,armyGathering,cityGrainCapacity,allianceDurationRemaining,publicSupportProductionFactor,publicSupportRate,multiRoadSiegeRoads,siegeArmyBonus,siegeArmyWear,siegeCounterattackFactor,cityRecruitLimit,cityCapacity,recruitmentCeiling,campGrainRate,campSupplyCity,campSupply,setCamp,allianceRemaining,changeMorale,applyNamedStatus,statusEntries,statusNames,hasStatus,dealTroopLoss,changePublicSupport,allianceEnvoys,allianceChance,cityGovernor,economicPolitics,appointGovernor,heroEffectiveStats,injuryChance,injurySource,injuryFrame,injuryContact,injuryDamage,settleInjuries,aiOfficerRole,aiOfficerFacts,aiCanLeadSortie,aiOfficerCandidates,aiGovernor,aiAppointGovernors,aiGovernancePlan,aiStationPlan,stationedProfile,aiResearch,aiExpeditionPlan,heroSkills,skillAvailability,castSkill,supportTargets,previewSupport,supportSpeedBonus,canDispatchTo,recruitTokenRate,recruitmentChance,recruitEnvoys,recruitQuote,attemptRecruit,aiRecruit,armyTravelTime,supplyTransportRoute,quoteSupplyTransport,dispatchSupplyTransport,supplyTransportPosition,applyStatus,moraleFloor,CONFIG,FACTIONS,CITY_DATA,ROADS,roadsFor,isPass,isRear,createGame,city,linked,allied,localHeroes,friendlyRoute,roadDistance,travelTime,routeDistance,attackRoadDamageFactor,transferHero,transferPosition,transferRemaining,armyCombatStats,moraleMultiplier,modifiers,cityDefense,gapCriticalChance,criticalChance,defensePenetration,politicalEffects,cityPolitics,siegeWear,wallRepairRate,recruitmentRate,troopLimit,expeditionTroops,previewExpedition,expeditionGrain,skillEffects,skillValue,factionGrain,grainProduction,factionGrainProduction,losses,send,recruit,alliance,tick,validate};api.technologyEffects=technologyEffects;if(typeof module!=='undefined')module.exports=api;root.GameEngine=api;
  api.fieldDuel=fieldDuel;
})(typeof globalThis!=='undefined'?globalThis:this);
