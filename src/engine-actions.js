// 行动节奏：动量窗口、招募令牌、行军路程与出征校验、武将状态集中在此模块。
// 技能原语（skillAvailability/castEffects/castSkill 等）仍留在 engine.js；
// 势力功业与技能事件两簇较晚装配，经运行期 getter 转发；MOMENTUM_* 为本模块私有常量。
(function (root) {
  'use strict';
  function EngineActions(deps) {
    const {CONFIG, SKILLS, EFFECTS, ENGINE_MAP, factionsFor, DONGZHUO_RELIEF_SPEED, technologyBonus, hasYouzhou, setFactionRuler, allied, city, linked, log, localHeroes, travelTime, armyDestination, modifiers, dismissGovernor, clampCityDurability, skillEffects, allNamedStatuses, skillValue, attachmentEffects, immuneToNegative, hasStatus, rejectNegativeStatus, supportSpeedBonus, casterUnit}=deps;
    function factionWindow(...args){return deps.factionWindow(...args);}
    function cleanupSkillEvents(...args){return deps.cleanupSkillEvents(...args);}
    function expeditionDistanceQuote(s,from,target,unit,{via=target,direct=false,path=null}={}){
      const map=ENGINE_MAP.forState(s),rule=map.expeditionDistance;
      const destination=target&&city(s,target);
      if(!destination)return undefined;
      const hostileDistance=!!(rule&&destination.owner&&!allied(s,unit.owner,destination.owner));
      if(!hostileDistance&&!deps.roadDisruptionActive(s,unit.owner,'grainIncrease'))return undefined;
      if(path&&(!Array.isArray(path)||path[0]!==from||path.at(-1)!==target||
        path.some((id,i)=>i>0&&!linked(path[i-1],id,s))))return hostileDistance?null:undefined;
      const first=path??(direct?(linked(from,via,s)?[from,via]:null):deps.armyRoute(s,from,via,unit.owner,unit));
      const last=path||via===target?[]:deps.armyRoute(s,via,target,unit.owner,unit);
      if(!first||!last)return hostileDistance?null:undefined;
      const route=[...first,...last.slice(1)];
      const roadIncrease=route.slice(1).reduce((max,id,i)=>Math.max(max,deps.roadDisruption(s,unit.owner,route[i],id,'grainIncrease')),0);
      if(!hostileDistance&&!roadIncrease)return undefined;
      if(!hostileDistance)return {grainIncrease:0,moraleLoss:0,roadGrainFactor:1+roadIncrease,roadOnly:true};
      const km=route.slice(1).reduce((sum,id,i)=>sum+map.travel(route[i],id).distanceKm,0);
      const steps=expeditionDistanceSteps(rule,km);
      return {km,grainIncrease:steps*rule.grainPerStep,moraleLoss:steps*rule.moralePerStep,...(roadIncrease?{roadGrainFactor:1+roadIncrease}:{})};
    }
    function expeditionDistanceSteps(rule,km){return Math.min(rule.maxSteps,Math.max(0,km-rule.freeKm)/rule.stepKm);}
    function advanceExpeditionDistance(s,a,moved){
      if(a.expeditionKm===undefined||moved<=0||a.withdrawal||a.overflowReturn||a.march?.returning||a.support?.returning)return;
      const map=ENGINE_MAP.forState(s),rule=map.expeditionDistance;
      if(!rule)return;
      const before=a.expeditionKm;
      a.expeditionKm=Math.min(rule.freeKm+rule.stepKm*rule.maxSteps,before+moved*map.travel(a.from,a.to).distanceKm);
      const loss=(expeditionDistanceSteps(rule,a.expeditionKm)-expeditionDistanceSteps(rule,before))*rule.moralePerStep;
      if(loss>1e-9)deps.changeMorale(s,a,-loss);
    }
    function validateExpeditionDistance(s){
      const rule=ENGINE_MAP.forState(s).expeditionDistance;
      for(const a of s.armies)if(a.expeditionKm!==undefined&&
        (!rule||a.overflowReturn||!Number.isFinite(a.expeditionKm)||a.expeditionKm<0||a.expeditionKm>rule.freeKm+rule.stepKm*rule.maxSteps))throw Error('远征里程记录无效');
    }
    const MOMENTUM_MARCH_SPEED=1.3,MOMENTUM_DAMAGE_WINDOW=20,MOMENTUM_DAMAGE_BONUS=1.25;
    function momentumRows(s,unit){return unit?.statuses?allNamedStatuses(s,unit,'momentum'):[];}
    function momentumWindowActive(s,unit){return momentumRows(s,unit).some(e=>e.damageUntil>s.time);}
    function momentumDamageMultiplier(s,unit){return momentumWindowActive(s,unit)?MOMENTUM_DAMAGE_BONUS:1;}
    // 一次出征只开一个窗口：已记录 damageUntil（含已过期）的状态不再重新计时。
    function beginMomentumWindow(s,unit){
      if(!unit?.statuses)return;
      const rows=momentumRows(s,unit);
      if(!rows.length||rows.some(e=>e.damageUntil!==undefined))return;
      for(const e of rows)e.damageUntil=s.time+MOMENTUM_DAMAGE_WINDOW;
    }
    function momentumDotSource(s,activeSkill){
      const h=activeSkill&&s.heroes.find(h=>h.id===activeSkill.heroId),unit=casterUnit(s,h);
      return unit?.defense===undefined?unit:null;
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
      const disruption=Math.max(.1,1-deps.roadDisruption(s,a.owner,a.from,a.to,'speedPenalty'));
      if(a.jiufaCoupWave!==undefined)return deps.jiufaCoupMarchSeconds/disruption;
      const effects=skillEffects(s,a,'movement');
      if(a.withdrawal&&a.equipmentDefeatRetreat){const bonus=deps.equipmentRetreatSpeed(s,a);if(bonus)effects.push({kind:'modifier',stat:'movementSpeed',operation:'percent',value:bonus});}
      if(a.support)effects.push({kind:'modifier',stat:'movementSpeed',operation:'percent',value:supportSpeedBonus(s,a)});
      const map=ENGINE_MAP.forState(s),ownMap=map.id!==ENGINE_MAP.defaultId;
      const road=map.travel(a.from,a.to);
      if(!road)throw Error('道路不存在');
      let light=1,riverRecovery=1,baseSeconds;
      if(ownMap){
        baseSeconds=road.seconds??road.baseSeconds??road.effectiveDistance/CONFIG.travelSpeed;
      }else{
        const terrain=map.terrainTypes[road.terrainId],water=road.waterSpeedFactor;
        riverRecovery=(water+(1-water)*Math.min(1,EFFECTS.modify(0,'riverSlowReduction',effects)))/water;
        const terrainRecovery=Math.min(1,Math.max(EFFECTS.modify(0,'terrainSlowReduction',effects),hasStatus(s,a,'lightMarch')?.5:0));
        light=terrain.speed<1?(terrain.speed+(1-terrain.speed)*terrainRecovery)/terrain.speed:1;
        baseSeconds=travelTime(a.from,a.to,s);
      }
      const roadSlowRelief=Math.min(1,Math.max((a.jiufaReserve?.stacks??0)*SKILLS.jiufaReserve.roadReliefPerStack,ownMap?EFFECTS.modify(0,'roadSlowReduction',effects):0));
      if(roadSlowRelief){
        const flatSeconds=ownMap?road.flatSeconds:road.distanceKm/CONFIG.travelSpeed;
        const roadSpeed=flatSeconds/baseSeconds*light*riverRecovery;
        if(roadSpeed<1){
          const relief=roadSlowRelief;
          baseSeconds=flatSeconds/(roadSpeed+ENGINE_MAP.roadPenaltyRecovery(roadSpeed,relief));
          light=riverRecovery=1;
        }
      }
      const multiplier=EFFECTS.modify(1,'movementSpeed',effects)*light*riverRecovery*attachmentEffects(a,road,s).speed*(hasStatus(s,a,'slow')?.7:1)*(hasStatus(s,a,'reckless')?1.25:1)*(hasStatus(s,a,'momentum')?MOMENTUM_MARCH_SPEED:1);
      const redirect=a.redirectMark?1+a.redirectMark.speed:1,reinforcement=!a.overflowReturn&&!a.withdrawal&&city(s,armyDestination(a))?.owner===a.owner?1:0;const relief=hasYouzhou(s,a.owner,'gs_relief')&&reinforcement?1.1:1,breakSiege=hasYouzhou(s,a.owner,'gs_breakSiege')&&reinforcement?1.05:1,sunRelief=s.factionTechnologyProfiles?.[a.owner]==='sunjian'&&reinforcement?1+technologyBonus(s,a.owner,'friendlyReinforcementSpeed'):1,dzRelief=s.factionTechnologyProfiles?.[a.owner]==='liangzhou'&&reinforcement&&factionWindow(s,a.owner,'dz_relief','dzReliefAt',600)?1+DONGZHUO_RELIEF_SPEED:1;
      if(!(multiplier>0))return Infinity;
      // 拱卫京师等功业按“移动速度+x%”提高速度，换算成时间除以1+x；与行星时间缩短的
      // marchSpeed 分开，两者相乘，任何一项都不会把时间压到0。
      const xingshi=a.jiufaXingshiAdvance===armyDestination(a)&&a.jiufaXingshiAdvance&&!a.march?.returning&&!a.withdrawal&&!a.overflowReturn?1+deps.XINGSHI_SORTIE.movementSpeed:1;
      return baseSeconds/multiplier/relief/breakSiege/sunRelief/dzRelief/redirect/xingshi/Math.max(.1,1+technologyBonus(s,a.owner,'movementSpeed'))/disruption*Math.max(.1,1-technologyBonus(s,a.owner,'marchSpeed'));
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
    return {expeditionDistanceQuote, advanceExpeditionDistance, validateExpeditionDistance, momentumRows, momentumWindowActive, momentumDamageMultiplier, beginMomentumWindow, momentumDotSource, recruitTokenRate, recruitmentChance, armyRouteTime, armyTravelTime, canDispatchTo, compressDispatchBan, hasOfficerStatus, applyOfficerStatus, officerDepartureQuote, forceOfficerDeparture, officerSkillTargets, skillCooldownDuration};
  }
  if(typeof module!=='undefined')module.exports=EngineActions;
  root.EngineActions=EngineActions;
})(typeof globalThis!=='undefined'?globalThis:this);
