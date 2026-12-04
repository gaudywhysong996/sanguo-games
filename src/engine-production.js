// 城市容量、攻城损耗、生产倍率、征兵与出征即时效果集中在此模块。
// 只做派生计算与出征标记挂载，不落盘城市原始 rate／grainRate／moneyRate；
// 道路、科技、技能状态由主引擎注入；功业窗口四个绑定来自较晚装配的
// engine-faction-events.js，经运行期 getter 转发，避免装配阶段的 TDZ。
(function (root) {
  'use strict';
  function EngineProduction(deps) {
    const {CONFIG, SKILLS, EFFECTS, WORLD, ENGINE_MAP, equipmentDeparture, equipmentEventGrants, roadsFor, factionsFor, isPass, isRear,
      cityRegion, siteRulesOf, siteKindOf, HAN_FACTIONS_WINDOW, technologyBonus, technologyOriginBonus, changanSiegeBonus, factionTechnologies,
      siteCapacityBonus, rearMobilizationFactor, hasFactionTechnology, EMPTY_NEIGHBORS, city, roadIndex, log, unitHostile,
      applyValley, spendRide, armyCombatStats, combatWeightedStat, cityCapacityEntry, cityCapacityEffects,
      cityPolitics, cityGovernor, copiedProduction, economicPolitics, skillEffects, skillValue, cityGrainCapacity,
      cityMoneyCapacity, localHeroes, heroSkills, immuneToNegative, isIsolated, statusAvailable, hasStatus}=deps;
    function factionWindow(...args){return deps.factionWindow(...args);}
    function eventWindow(...args){return deps.eventWindow(...args);}
    function cityCountAuraBonus(...args){return deps.cityCountAuraBonus(...args);}
    function liuyanReign(...args){return deps.liuyanReign(...args);}
    function applyNamedStatus(...args){return deps.applyNamedStatus(...args);}
    function changeMorale(...args){return deps.changeMorale(...args);}
    function changePublicSupport(...args){return deps.changePublicSupport(...args);}
    function choiceDefinition(...args){return deps.choiceDefinition(...args);}
    function castEffects(...args){return deps.castEffects(...args);}
    const reserve=SKILLS.jiufaReserve;
    function jiufaReserveStacks(h){return Math.floor(((h?.jiufaReserveGrain??0)+1e-9)/reserve.grainPerStack);}
    function jiufaReserveEnabled(s,owner){
      return s?.mapId==='jiufa'&&owner==='wei'&&hasFactionTechnology(s,owner,reserve.merit);
    }
    function jiufaReserveCommander(s,owner,heroId){
      if(heroId!==reserve.hero||!jiufaReserveEnabled(s,owner))return null;
      return s.heroes.find(h=>h.id===heroId&&h.owner===owner)??null;
    }
    function jiufaReserveOfficer(s,c){
      if(!jiufaReserveEnabled(s,c.owner)||siteKindOf(c)!=='city')return null;
      return localHeroes(s,c).find(h=>h.id===reserve.hero&&!h.retreat)??null;
    }
    function recordJiufaGrain(s,c,accepted){
      if(accepted<=0)return;
      const h=jiufaReserveOfficer(s,c);
      if(h)h.jiufaReserveGrain=Math.min(reserve.grainPerStack*reserve.max,(h.jiufaReserveGrain??0)+accepted);
    }
    function siegeArmyBonus(s,a){const stats=armyCombatStats(s,a),scale=v=>.2*combatWeightedStat(Math.max(0,Math.min(110,v)))/combatWeightedStat(110);return scale(stats.command)+scale(stats.intelligence);}
    function siegeArmyWear(s,a,c){
      const wear=skillValue(s,a,'siege','siegeContribution',CONFIG.siegeWearPerRound*(1+siegeArmyBonus(s,a)),{battle:'siege',targetKind:'city',opponent:c});
      const xingshi=a.jiufaXingshiAdvance===c.id&&c.owner==='shu'&&!a.withdrawal&&!a.march?.returning?deps.XINGSHI_SORTIE.siegeWear:0;
      const ramWear=a.troops>=CONFIG.multiRoadSiegeMinimum?technologyBonus(s,a.owner,'siegeRamWearBonus'):0;
      return wear*(1+technologyOriginBonus(s,a,c,'siteSiegeWearBonusByOrigin')+changanSiegeBonus(s,a,c,'wear')+xingshi)*(1+ramWear);
    }
    function siegeWear(s,c,qualifiedArmies=1,attackBonus=0,base=CONFIG.siegeWearPerRound){return skillValue(s,c,'siege','siegeWear',base)*Math.max(0,1-technologyBonus(s,c.owner,'wear')-technologyBonus(s,c.owner,`siteSiegeWearReduction:${c.id}`))*(1-cityPolitics(s,c).wearReduction)*(hasStatus(s,c,'ironwall')?.5:1)*(1+.2*Math.max(0,qualifiedArmies-1))*(1+attackBonus);}
    function wallRepairRate(s,c){const glory=s?.factionTechnologyProfiles?.[c.owner]==='bingzhou'&&factionWindow(s,c.owner,'dy_holdLine','dyGloryAt')?technologyBonus(s,c.owner,'repairWindow'):0,capital=s?.factionTechnologyProfiles?.[c.owner]==='hanCourt'&&factionWindow(s,c.owner,'han_capitalDefense','hanCapitalAt',600)?.1:0,kind=ENGINE_MAP.siteOf(c)?.kind;return skillValue(s,c,'repair','wallRepair',CONFIG.wallRepairPerSecond*(1+cityPolitics(s,c).repairBonus)*(1+technologyBonus(s,c.owner,'repair')+glory+capital))*(1+technologyBonus(s,c.owner,`siteRepair:${c.id}`)+(kind?technologyBonus(s,c.owner,`siteRepairByKind:${kind}`):0));}
    function cityRecruitLimit(c,s){
      const rules=siteRulesOf(c);
      if(rules)return Math.round(rules.autoRecruitLimit*rearMobilizationFactor(s,c,'recruitLimit'));
      const base=isPass(c)?0:CONFIG.cityRecruitLimits[WORLD.byId[c.id].size];
      if(!s)return base;
      const e=cityCapacityEntry(c,s);
      if(e&&e.limit!==undefined)return e.limit;
      const value=Math.min(isPass(c)?CONFIG.passCapacity:Infinity,EFFECTS.modify(base,'recruitmentLimit',cityCapacityEffects(c,s)));
      if(e)e.limit=value;
      return value;
    }
    function cityCapacity(c,s){const rules=siteRulesOf(c);return rules?Math.round(rules.garrisonCapacity*(1+siteCapacityBonus(s,c.owner,siteKindOf(c),'garrison',c.id))*rearMobilizationFactor(s,c,'garrison')):(isPass(c)?CONFIG.passCapacity:cityRecruitLimit(c)*CONFIG.cityCapacityFactor);}
    // Per-city production memo: capacities, production factor and politics only depend on
    // roster/status state, so one value set can serve money, grain and recruitment.
    function prodLimit(c,s,m){return m?m.limit??(m.limit=cityRecruitLimit(c,s)):cityRecruitLimit(c,s);}
    function prodMoneyCap(c,s,m){return m?m.moneyCap??(m.moneyCap=cityMoneyCapacity(c,s,prodLimit(c,s,m))):cityMoneyCapacity(c,s);}
    function prodGrainCap(c,s,m){return m?m.grainCap??(m.grainCap=cityGrainCapacity(c,s,prodLimit(c,s,m))):cityGrainCapacity(c,s);}
    function prodFactor(s,c,m){return m?m.factor??(m.factor=cityProductionFactor(s,c,m)):cityProductionFactor(s,c);}
    function prodRecruitmentFactor(s,c,m){return m?m.recruitmentFactor??(m.recruitmentFactor=cityRecruitmentFactor(s,c,m)):cityRecruitmentFactor(s,c);}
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
      if(s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'&&hasFactionTechnology(s,a.owner,'yt_recapture')&&(s.research[a.owner].ytFormerCities??[]).includes(c.id))duration=Math.max(0,duration-20);
      duration=Math.max(0,duration-Math.max(0,technologyBonus(s,a.owner,'occupationRecoveryReduction')));
      c.recoveryUntil=s.time+duration;if(effect&&duration>0)c.recoveryFactor=effect.factor;
    }
    // 攻下城市时补发的一次性民心：数值只在科技目录里，授予处挂到本支军队上，占领序列在
    // 占城民心下降与技能民心改动之后消费同一个字段，超出100的部分不发；与免整备同样是瞬时字段，不落盘。
    function applyTechCaptureSupport(s,a,c){
      const amount=a.techCaptureSupport;if(!Number.isFinite(amount))return;
      delete a.techCaptureSupport;
      const before=c.publicSupport;changePublicSupport(s,c,amount);
      const given=Math.round((c.publicSupport-before)*10)/10;
      if(given>0)log(s,`${factionsFor(s)[c.owner].name}占领${c.name}：功业民心加成生效，民心+${given}。`);
    }
    function prodBesieged(s,c,m){
      if(m?.besieged!==undefined)return m.besieged;
      const besieged=s.armies.some(a=>isBesieger(s,c,a));
      if(m)m.besieged=besieged;
      return besieged;
    }
    function isLocalEconomicSite(c){
      const kind=siteKindOf(c);
      return kind==='city'||kind==='place';
    }
    function lowStockGrainSpeed(s,c,m){
      const bonus=technologyBonus(s,c.owner,'lowStockGrainSpeed');
      if(!bonus||!isLocalEconomicSite(c))return 0;
      const threshold=technologyBonus(s,c.owner,'lowStockGrainThreshold');
      return c.grain<prodGrainCap(c,s,m)*threshold&&!prodBesieged(s,c,m)?bonus:0;
    }
    function adjacentMarketTax(s,c,m){
      const bonus=technologyBonus(s,c.owner,'adjacentMarketTax');
      if(!bonus||!isLocalEconomicSite(c)||prodBesieged(s,c,m))return 0;
      const limit=technologyBonus(s,c.owner,'adjacentMarketLimit');
      let connections=0;
      for(const id of roadIndex(roadsFor(s)).get(c.id)??EMPTY_NEIGHBORS){
        const neighbor=city(s,id);
        if(neighbor?.owner!==c.owner||!isLocalEconomicSite(neighbor)||prodBesieged(s,neighbor))continue;
        connections++;
        if(connections>=limit)break;
      }
      return connections*bonus;
    }
    function cityProductionFactor(s,c,m){const besieged=prodBesieged(s,c,m);return cityRecoveryFactor(s,c)*(besieged?Math.min(1,skillValue(s,c,'production','besiegedProductionFloor',.5)):1)*(c.productionPenalty?.expiresAt>s.time?c.productionPenalty.factor:1);}
    // 征兵受攻下限只抬征兵，与三产共用的下限取较高者；粮、钱仍只走 cityProductionFactor。
    function cityRecruitmentFactor(s,c,m){const besieged=prodBesieged(s,c,m),floor=besieged?Math.max(skillValue(s,c,'production','besiegedProductionFloor',.5),skillValue(s,c,'production','besiegedRecruitmentFloor',0)):1;return cityRecoveryFactor(s,c)*Math.min(1,floor)*(c.productionPenalty?.expiresAt>s.time?c.productionPenalty.factor:1);}
    function publicSupportProductionFactor(c){const p=c.publicSupport;return p>=80?1:p<20?0:.2+(p-20)*.7/60;}
    function economicSupportFactor(s,c,m){
      const base=publicSupportProductionFactor(c);
      if(base<=0||base>=1)return base;
      const relief=technologyBonus(s,c.owner,'governedSupportLossRelief');
      if(!relief||!isLocalEconomicSite(c)||!cityGovernor(s,c)||prodBesieged(s,c,m))return base;
      return base+(1-base)*relief;
    }
    function regionRecruitAura(s,c){
      if(isIsolated(s,c))return 0;
      const isYang=id=>cityRegion(city(s,id))==='yang';
      const index=roadIndex(roadsFor(s)),adj=id=>index.get(id)??EMPTY_NEIGHBORS;
      let bonus=0;
      for(const g of s.cities){if(g.owner!==c.owner)continue;if(!cityGovernor(s,g))continue;for(const e of skillEffects(s,g,'regionAura'))if(e.kind==='modifier'&&e.stat==='recruitment'){if(!(isYang(g.id)||[...adj(g.id)].some(isYang)))continue;if(!isYang(c.id)||(c.id!==g.id&&!adj(g.id).has(c.id)))continue;bonus+=e.value;}}
      return bonus;
    }
    function recruitmentRate(s,c,copies,m){const frontier=s?.factionTechnologyProfiles?.[c.owner]==='xiliang'&&!isPass(c)&&c.publicSupport>=80?technologyBonus(s,c.owner,'recruitAtSupport80'):0,hold=s?.factionTechnologyProfiles?.[c.owner]==='bingzhou'&&factionWindow(s,c.owner,'dy_holdLine','dyGloryAt')?technologyBonus(s,c.owner,'recruitWindow'):0,rear=isRear(c)?technologyBonus(s,c.owner,'rearProduction'):0;return (!c.owner||c.publicSupport<20||c.troops>=recruitmentCeiling(c,s,m)?0:skillValue(s,c,'production','recruitment',EFFECTS.modify(c.rate,'recruitmentBase',cityCapacityEffects(c,s))*CONFIG.recruitmentPace*CONFIG.cityProductionPace*publicSupportProductionFactor(c)*(1+prodPolitics(s,c,m).recruitmentBonus))*prodRecruitmentFactor(s,c,m)*Math.max(0,1+technologyBonus(s,c.owner,'recruit')+(liuyanReign(s,c.owner)?technologyBonus(s,c.owner,'recruitWindow'):0)+frontier+hold+rear+(cityCountAuraBonus(s,c.owner,'yt_heaven')+cityCountAuraBonus(s,c.owner,'yt_fourSides'))+(factionWindow(s,c.owner,'han_factions','hanFactionsAt',HAN_FACTIONS_WINDOW)?.1:0))*(1+regionRecruitAura(s,c))*(hasStatus(s,c,'levy')?1.3:1)*choiceProductionFactor(s,c)+copiedProduction(s,c,'recruitment',copies))*(1+technologyBonus(s,c.owner,'recruitSpeed'))*(s.mapId==='jiufa'&&c.owner==='wei'&&eventWindow(s,'wei','jf_wei_taifu_illness')?(factionTechnologies(s,'wei').find(t=>t.id==='jf_wei_taifu_illness')?.windowEffects?.recruitmentMultiplier??1):1)*rearMobilizationFactor(s,c,'recruitSpeed');}
    function troopLimit(s,heroId){
      const h=s.heroes.find(h=>h.id===heroId),base=Math.min(CONFIG.defaultTroopLimit,h?.troopLimit??CONFIG.defaultTroopLimit);
      const initialYellowCommander=h&&h.arrival?.status==='affiliated'&&s.factionTechnologyProfiles?.[h.owner]==='yellowTurbans'&&hasFactionTechnology(s,h.owner,'yt_muster')?200:0;
      return base+initialYellowCommander+(h?skillValue(s,{owner:h.owner,hero:h.id,deputies:[]},'capacity','troopLimitBonus',0):0);
    }
    // Called once after a successful dispatch, shared by player, AI and skill-created armies.
    function departureSkillEffects(s,a,{skipValleyGain=false}={}){
      const hero=s.heroes.find(h=>h.id===a.hero&&h.army===a.id),gear=hero?equipmentDeparture(hero):{};
      if(gear.troops)a.troops+=Math.max(0,Math.min(gear.troops,troopLimit(s,a.hero)-a.troops));
      for(const h of s.heroes.filter(h=>h.army===a.id&&(h.id===a.hero||a.deputies?.includes(h.id))))for(const g of equipmentEventGrants(h))if(g.rule?.hook==='departure'&&g.rule.effects.some(e=>e.handler==='grantSortieStatus'&&e.status==='stealth'))applySortieStatus(s,a,'stealth',a,{sourceHeroId:h.id,equipmentGrant:{equipmentId:g.equipmentId,skillId:g.skillId,ruleId:g.ruleId,at:s.time}});
      // 供敌方按出征兵力比例判断目标状态；旧档未记录时不得推测。
      a.sortieTroops=a.troops;
      if(gear.morale)changeMorale(s,a,gear.morale,a,{sourceHeroId:hero.id});
      if(gear.shield)applySortieStatus(s,a,'shield',a,{sourceHeroId:hero.id,shieldAmount:gear.shield});
      const commander=jiufaReserveCommander(s,a.owner,a.hero);
      const stacks=jiufaReserveStacks(commander);
      if(stacks>0){
        commander.jiufaReserveGrain=Math.max(0,commander.jiufaReserveGrain-stacks*reserve.grainPerStack);
        a.jiufaReserve={stacks,openingUsed:false};
      }
      for(const h of s.heroes.filter(h=>h.army===a.id))for(const def of heroSkills(h.id))if(def.sortieUses&&castEffects(s,h,def).length){a.skillCastUses??={};a.skillCastUses[h.id+':'+def.id]=0;}
      for(const e of skillEffects(s,a,'departure')){
        if(e.handler==='departureAttributes'){a.sortieAttributes??=[];const g={heroId:e.sourceId,skillId:e.skillId,ruleId:e.ruleId};if(!a.sortieAttributes.some(x=>x.heroId===g.heroId&&x.skillId===g.skillId&&x.ruleId===g.ruleId))a.sortieAttributes.push(g);}
        if(e.handler==='valleyGain'&&!skipValleyGain)applyValley(s,s.heroes.find(h=>h.id===e.sourceId),e);
        if(e.handler==='rideSortie')spendRide(s,s.heroes.find(h=>h.id===e.sourceId),e,a);
        if(e.stat==='recordSortieTroops'&&e.value>0)a.sortieTroops=a.troops;
        if(e.handler==='departureMorale')changeMorale(s,a,Math.max(0,Math.min(e.amount,(e.max??Infinity)-a.morale)),a,{sourceHeroId:e.sourceId});
        if(e.handler==='grantSortieStatus')applySortieStatus(s,a,e.status,a,{sourceHeroId:e.sourceId,...(e.bonusDamage?{bonusDamage:e.bonusDamage}:{}),...(SKILLS.registry.byId[e.skillId].rules.some(r=>(['statusBlocked','statusConsumed'].includes(r.hook)&&r.trigger.grant===e.ruleId)||r.effects.some(x=>x.handler==='limitSortieStatus'&&x.grant===e.ruleId))?{sortieGrant:{skillId:e.skillId,ruleId:e.ruleId}}:{})});
      }
    }
    function applySortieStatus(s,unit,type,source=null,options={}){
      if(!s.armies.includes(unit)||unit.troops<=0)return false;
      return applyNamedStatus(s,unit,type,Number.MAX_SAFE_INTEGER-s.time,source,{...options,until:'sortieEnd'});
    }
    function expeditionTroops(s,c,ratio,heroId){return Math.floor(Math.min(c.troops*Math.min(.9,Math.max(0,ratio)),troopLimit(s,heroId)));}
    function isBesieger(s,c,a){return a.troops>0&&a.to===c.id&&a.progress>=1&&!a.fieldTarget&&unitHostile(s,a,c);}
    function besiegers(s,c){return s.armies.filter(a=>isBesieger(s,c,a));}
    // 多路围攻按攻城队最后的来路计数，同一道路的多支部队只算一路。
    function multiRoadSiegeRoads(s,c){
      const roads=new Set();
      for(const a of besiegers(s,c))if(a.troops>=CONFIG.multiRoadSiegeMinimum)roads.add(a.from);
      return roads.size;
    }
    const EMPTY_FIELDS=new Set(),EMPTY_FACTS=Object.freeze({});
    // Rule conditions/scales already declare every fact they read in hookContextFields.
    const SOURCE_FACT_KEYS=['gameYear','sourceRuler','sourceResident','sourceGovernor','sourceCityDistance','sourceIsInjured','fervorAgainst','careerStacks','valleyStacks','jiufaRen','jiufaGuard','bannerUnlock','sourceCommandGap','sourceIntelligenceGap'];
    return {jiufaReserveOfficer, jiufaReserveCommander, jiufaReserveStacks, recordJiufaGrain, siegeArmyBonus, siegeArmyWear, siegeWear, wallRepairRate, cityRecruitLimit, cityCapacity, prodLimit,
      prodMoneyCap, prodGrainCap, prodFactor, prodRecruitmentFactor, prodSkill, prodPolitics, lowStockGrainSpeed, adjacentMarketTax, recruitmentCeiling,
      choiceProductionFactor, cityRecoveryFactor, beginCaptureRecovery, applyTechCaptureSupport, cityProductionFactor,
      cityRecruitmentFactor, publicSupportProductionFactor, economicSupportFactor, regionRecruitAura, recruitmentRate, troopLimit,
      departureSkillEffects, applySortieStatus, expeditionTroops, besiegers, multiRoadSiegeRoads, EMPTY_FIELDS,
      EMPTY_FACTS, SOURCE_FACT_KEYS};
  }
  if(typeof module!=='undefined')module.exports=EngineProduction;
  root.EngineProduction=EngineProduction;
})(typeof globalThis!=='undefined'?globalThis:this);
