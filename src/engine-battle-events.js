// 战斗事件与恢复：命中/减员结算、伤兵运输、驻营补员休整、状态施加集中在此模块。
// 阅读战斗与状态契约；势力功业与技能事件两簇较晚装配，经运行期 getter 转发。
(function (root) {
  'use strict';
  function EngineBattleEvents(deps) {
    const {CONFIG, SKILLS, EFFECTS, ENGINE_MAP, equipmentGrantValid, equipmentEventRule, equipmentEnhanceEffect, factionsFor, playerFaction, isRear, canPublicSupport, CATALOGUE, technologyBonus, hasYouzhou, technologyUnitEffect, specialistPairs, allied, city, linked, log, roadDistance, travelTime, friendlyRoute, passageProtected, unitHostile, routeDistance, transfers, applyValley, injuryChance, injurySource, battleInjuryRisk, injuryDamage, commitOfficerInjury, sortieHeroStats, general, strategist, combatPairStats, armyCombatStats, modifiers, combatRandom, cityMaxDurability, battleTerrain, attackSeesThrough, attackDamage, cityPolitics, clampCityDurability, production, cityCapacity, multiRoadSiegeRoads, skillEffects, grantId, residentEnemyGrant, validSustainSource, syncSkillStatuses, allNamedStatuses, exactKeys, targetEnemyGrant, skillValue, addCityMoney, addCityGrain, demobilizeGarrison, attachmentEffects, combinedSkillValue, moraleFloor, immuneToNegative, isIsolated, troopGuardDefinition, cleanupTroopGuards, statusAvailable, hasStatus, councilLinkedSource, validCouncilSource}=deps;
    function knownStatusHero(s,id){return !!CATALOGUE.byId[id]||!!deps.isFieldDuel?.(s)&&s.heroes.some(h=>h.id===id&&/^duel_blank_(60|70|80|90)_\d+_[01]$/.test(id));}
    function factionWindow(...args){return deps.factionWindow(...args);}
    function liuyanPeaceActive(...args){return deps.liuyanPeaceActive(...args);}
    function awardWhiteHorseVictory(...args){return deps.awardWhiteHorseVictory(...args);}
    function awardJiufaFieldDefeat(...args){return deps.awardJiufaFieldDefeat(...args);}
    function awardJiufaXingshi(...args){return deps.awardJiufaXingshi(...args);}
    function advanceMoraleThresholds(...args){return deps.advanceMoraleThresholds(...args);}
    function commitSkillEvent(...args){return deps.commitSkillEvent(...args);}
    function defeatCredits(...args){return deps.defeatCredits(...args);}
    function dispatchAttackEvents(...args){return deps.dispatchAttackEvents(...args);}
    function dispatchEquipmentArmor(...args){return deps.dispatchEquipmentArmor(...args);}
    function dispatchConsumedStatus(...args){return deps.dispatchConsumedStatus(...args);}
    function dispatchDefeatEvents(...args){return deps.dispatchDefeatEvents(...args);}
    function dispatchLossTakenEvents(...args){return deps.dispatchLossTakenEvents(...args);}
    function dispatchMarkHits(...args){return deps.dispatchMarkHits(...args);}
    function dispatchNormalAttackCounts(...args){return deps.dispatchNormalAttackCounts(...args);}
    function dispatchShieldEvents(...args){return deps.dispatchShieldEvents(...args);}
    function eventCandidates(...args){return deps.eventCandidates(...args);}
    function eventEligible(...args){return deps.eventEligible(...args);}
    function eventMemory(...args){return deps.eventMemory(...args);}
    function eventRow(...args){return deps.eventRow(...args);}
    function spendEventCooldown(...args){return deps.spendEventCooldown(...args);}
    function momentumDamageMultiplier(...args){return deps.momentumDamageMultiplier(...args);}
    function momentumDotSource(...args){return deps.momentumDotSource(...args);}
    function isArmyVisible(s,unit,viewer){return !!unit&&(s.observer&&viewer===null||allied(s,unit.owner,viewer)||!hasStatus(s,unit,'stealth'));}
  
    function statusEntries(s,unit){const visible=(unit?.statuses||[]).filter(e=>statusAvailable(s,unit,e)&&(!e.negative||!immuneToNegative(s,unit,e.type,true))),seen=new Set(),rows=[];for(const e of visible){const key=e.type??e.id;if(seen.has(key))continue;seen.add(key);const shield=e.type?namedStatus(s,unit,e.type):e,name=(EFFECTS.statusDefinitions[e.type]?.name??choiceDefinition(e)?.name??equipmentModifierName(s,e)??(e.skillModifier?SKILLS.registry.byId[e.skillModifier.skillId]?.name+(e.negative?(e.modifiers.some(m=>m.stat==='damageDealt'&&m.value<0)?'（普攻削弱）':'（普攻易伤）'):''):null)??e.id),remaining=Number.isFinite(e.expiresAt)&&e.expiresAt<Number.MAX_SAFE_INTEGER?Math.max(0,Math.ceil(e.expiresAt-s.time)):null;rows.push({id:e.id,type:e.type??null,name:['tigerMark','yuanmen','moushi','weiwu','huwei','yehuo'].includes(e.type)?name+'·'+e.stacks+'层':name,negative:!!e.negative,remaining,shield:['fortify','shield'].includes(e.type)&&shield.shield>0&&shield.shieldUntil>s.time?Math.ceil(shield.shield):0});}if(unit?.hero==='s_zhang'&&unit.feiRage>0)rows.push({id:'feiRage',type:null,name:'瞋目·'+unit.feiRage+'层',negative:false,remaining:null,shield:0});const lamp=Math.max(0,...(unit?.skillEvents?.rules??[]).map(r=>r.lampUntil??0));if(lamp>s.time)rows.push({id:'equipmentLamp',type:null,name:'续命·无敌',negative:false,remaining:Math.ceil(lamp-s.time),shield:0});if(unit?.productionPenalty?.expiresAt>s.time)rows.push({id:'productionPenalty',type:null,name:'减产'+Math.round((1-unit.productionPenalty.factor)*100)+'%',negative:true,remaining:Math.ceil(unit.productionPenalty.expiresAt-s.time),shield:0});return rows;}
    function statusNames(s,unit){return statusEntries(s,unit).map(row=>row.name+(row.shield?'（护盾'+row.shield+'）':'')+(row.id==='productionPenalty'?'（'+row.remaining+'秒）':''));}
    function residentEndGrant(g,type){const rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);return rule?.scope==='resident'&&rule.effects.some(e=>e.handler==='grantStatus'&&e.target==='self'&&e.status===type&&e.until==='unitEnd'&&e.tether);}
    const equipmentStatusId=(type,heroId,g)=>JSON.stringify(['equipment',heroId,g.equipmentId,g.skillId,g.ruleId,type]);
    function equipmentModifierName(s,status){
      if(!status.equipmentGrant||status.type!==undefined)return undefined;
      return equipmentEventRule(s,status.sourceHeroId,status.equipmentGrant)?.effects.find(e=>e.handler==='grantModifiers')?.name;
    }
    function equipmentModifierRows(effect,overrideValue){
      return effect.modifiers.flatMap(({stat,operation,value,hooks=['damage','loss']})=>
        hooks.map(hook=>({hook,stat,operation,value:overrideValue??value})));
    }
    // Keep the original modifiers for a rebirth already active in an older save.
    const legacyPhoenixModifiers=[
      {hook:'damage',stat:'damageDealt',operation:'percent',value:.30},
      {hook:'skillDamage',stat:'damageDealt',operation:'percent',value:.30},
      {hook:'damage',stat:'damageReductionBonus',operation:'add',value:.30},
      {hook:'loss',stat:'damageTaken',operation:'percent',value:-.30}
    ];
    const legacyPhoenixGrants=[
      JSON.stringify(legacyPhoenixModifiers),
      JSON.stringify([...legacyPhoenixModifiers,{hook:'damage',stat:'missChance',operation:'add',value:.20}]),
      JSON.stringify([
        {hook:'damage',stat:'damageDealt',operation:'percent',value:.40},
        {hook:'skillDamage',stat:'damageDealt',operation:'percent',value:.40},
        {hook:'damage',stat:'missChance',operation:'add',value:.50}
      ])
    ];
    function applyEquipmentModifierGrant(s,unit,r,e,source=unit){
      const grant={equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time};
      return applyStatus(s,unit,{id:equipmentStatusId('modifier',r.heroId,grant),source:'equipment',equipmentGrant:grant,
        negative:false,sourceUnitId:source.id,sourceHeroId:r.heroId,expiresAt:s.time+e.duration,modifiers:equipmentModifierRows(e)});
    }
    function applyNamedStatus(s,unit,type,duration,source=null,options={}){
      const def=EFFECTS.statusDefinition(type),units=[...s.cities,...s.armies];
      if(s.ended||!units.includes(unit)||!def||!Number.isFinite(duration)||duration<=0||!Number.isFinite(s.time+duration)||source&&!units.includes(source)||!options||typeof options!=='object')return false;
      if(def.id==='yehuo'&&!options.yehuoInternal)return !!source&&duration===SKILLS.shenLumeng.markDuration&&applyYehuo(s,unit,source);
      if(def.id==='yehuo'&&(!source||source.hero!=='s_lumeng'||unit.defense!==undefined||!unitHostile(s,source,unit)||duration!==SKILLS.shenLumeng.markDuration))return false;
      if(options.activeSkill!==undefined&&!validActiveSkill(options.activeSkill))return false;
      if(options.castLock!==undefined&&(def.id!=='misorder'||!Number.isFinite(options.castLock)||options.castLock<0||options.castLock>SKILLS.jiufaZhonghui.primary.lock))return false;
      if(options.shieldAmount!==undefined&&(def.id!=='shield'||!Number.isFinite(options.shieldAmount)||options.shieldAmount<0||options.shieldAmount>10000))return false;
      if(['sijie','huace','sijieGuard','moushi'].includes(def.id)&&(!source||source.defense!==undefined||!(source.hero==='s_chengong'||source.deputies?.includes('s_chengong'))||unit.defense!==undefined||!allied(s,source.owner,unit.owner)||options.sourceHeroId!=='s_chengong'))return false;
      if(def.id==='yuanmen'&&(!source||source.hero!=='s_lvbu'||unit.defense!==undefined||!unitHostile(s,source,unit)||duration!==15))return false;
      if(def.id==='huwei'&&(!source||source.hero!=='s_zhang'||unit.defense!==undefined||!unitHostile(s,source,unit)||duration!==SKILLS.shenZhang.markDuration))return false;
      if(options.sourceHeroId!==undefined&&!s.heroes.some(h=>h.id===options.sourceHeroId&&(source?.hero===h.id||source?.deputies?.includes(h.id)||source?.defense!==undefined&&h.city===source.id))&&!validSustainSource(s,unit,options.sourceHeroId,options.skillGrant,def.id)&&!(options.equipmentGrant&&equipmentEventRule(s,options.sourceHeroId,options.equipmentGrant)?.trigger.dragonMight&&source?.statuses?.some(e=>!e.negative&&e.sourceHeroId===options.sourceHeroId&&e.equipmentGrant?.equipmentId===options.equipmentGrant.equipmentId&&e.equipmentGrant?.ruleId===options.equipmentGrant.ruleId&&statusAvailable(s,source,e)))&&!(options.councilHeroId===options.sourceHeroId&&(validCouncilSource(s,unit,options.sourceHeroId,def.id,duration)||councilLinkedSource(s,unit,options.sourceHeroId))))return false;
      if(['levy','storesBurning'].includes(def.id)&&unit.defense===undefined||['stealth','momentum'].includes(def.id)&&unit.defense!==undefined)return false;
      if(def.id==='taunt'&&(!source||unit.defense!==undefined||source.defense!==undefined||!unitHostile(s,source,unit)||!sameBattle(s,source,unit)||unit.progress>=1&&!(source.yuanSummon&&source.progress>=1&&source.fieldTarget&&unit.fieldTarget)))return false;
      if(!def.negative&&isIsolated(s,unit)&&(source&&source!==unit||options.sourceHeroId&&options.sourceHeroId!==(unit.hero??general(s,unit)?.id)))return false;
      if(options.until!==undefined&&(!['sortieEnd','unitEnd'].includes(options.until)||options.until==='sortieEnd'&&!s.armies.includes(unit)||options.until==='unitEnd'&&!def.negative&&!(unit.defense!==undefined&&residentEndGrant(options.skillGrant,def.id))||['burnStores','storesBurning','lastStand'].includes(def.id)))return false;
      if(['burnStores','storesBurning'].includes(def.id))duration=Math.min(duration,12);
      if(def.id==='lastStand')duration=Math.min(duration,10);
      const delay=options.delay??0;if(!Number.isFinite(delay)||delay<0||delay>60)return false;
      const interval=def.id==='inspired'?4:def.id==='healing'?5:def.id==='starvation'?3:def.id==='huwei'?SKILLS.shenZhang.markInterval:def.id==='yehuo'?SKILLS.shenLumeng.markInterval:1;
      const rate=def.id==='burn'?.008+.024*Math.max(0,Math.min(30,(strategist(s,source||{})?.intelligence??30)-(strategist(s,unit)?.intelligence??30)))/30:0;
      return applyStatus(s,unit,{id:options.equipmentGrant?equipmentStatusId(def.id,options.sourceHeroId,options.equipmentGrant):options.skillGrant?grantId(def.id,options.sourceHeroId,options.skillGrant.skillId,options.skillGrant.ruleId):'effect:'+def.id,...(options.equipmentGrant?{source:'equipment',equipmentGrant:options.equipmentGrant}:options.bladeSealGrant?{source:'equipment',bladeSealGrant:options.bladeSealGrant}:options.shadowGrant?{source:'equipment',shadowGrant:options.shadowGrant,stacks:options.shadowStacks}:options.openingGrant?{source:'equipment',openingGrant:options.openingGrant,stacks:1,readyAt:0}:{}),...(options.skillGrant?{skillGrant:options.skillGrant}:{}),type:def.id,negative:def.negative,...(delay?{startsAt:s.time+delay}:{}),expiresAt:options.until?Number.MAX_SAFE_INTEGER:s.time+delay+duration,...(options.until?{until:options.until}:{}),modifiers:[],nextPulse:s.time+delay+interval,burnRate:rate,lastUpdate:s.time+delay,pulseProgress:0,
        ...(options.troopGuard?{troopGuard:options.troopGuard}:{}),...(options.councilHeroId?{councilHeroId:options.councilHeroId}:{}),...(options.castGrant?{castGrant:options.castGrant}:{}),...(options.sortieGrant?{sortieGrant:options.sortieGrant}:{}),...(options.bonusDamage!==undefined?{bonusDamage:options.bonusDamage}:{}),...(options.battleGrant?{battleGrant:options.battleGrant}:{}),...(options.activeSkill?{activeSkill:options.activeSkill}:{}),...(source?{sourceUnitId:source.id}:{}),...(options.sourceHeroId?{sourceHeroId:options.sourceHeroId}:{}),
        ...(def.id==='misorder'&&options.castLock>0?{castLockedUntil:s.time+delay+Math.min(duration,options.castLock)}:{}),
        ...(def.id==='taunt'?{targetId:source.id}:{}),
        ...(['battleSpirit','discern'].includes(def.id)?{readyAt:0}:{}),
        ...(def.id==='tigerMark'?{stacks:options.tigerStacks??1}:def.id==='yuanmen'?{stacks:1}:def.id==='huwei'?{stacks:1,huweiMight:Math.max(0,armyCombatStats(s,source).might)}:def.id==='yehuo'?{stacks:1,yehuoIntelligence:Math.max(0,armyCombatStats(s,source).intelligence)}:{}),
        ...(def.id==='sijie'?{sijieTroops:unit.troops}:{}),
        ...(def.id==='moushi'?{stacks:1}:{}),
        ...(def.id==='fervor'?{stacks:0,idle:0,targetId:null}:{}),
        ...(def.id==='chargeUp'?{idle:0}:{}),
        ...(def.id==='shield'?{shield:options.shieldAmount??unit.troops*.2,shieldUntil:options.until?Number.MAX_SAFE_INTEGER:s.time+duration}:{}),
        ...(def.id==='regroup'?{idle:0,recovery:0}:{}),
        ...(def.id==='lastStand'?{damageUntil:s.time+Math.min(duration,6)}:{}),
        ...(def.id==='dullWeapons'?{attackCount:0}:{}),
        ...(def.id==='fortify'?{shield:unit.troops*.15,shieldUntil:s.time+duration}:{}),
        ...(def.id==='stealMorale'?{readyAt:0}:{})},options.reflected===true);
    }
    const isMountain=id=>id==='mountain'||id==='gorge';
    function namedStatus(s,unit,type){if(!unit?.statuses?.length)return null;return allNamedStatuses(s,unit,type).sort((a,b)=>(b.stacks??b.shield??0)-(a.stacks??a.shield??0)||a.id.localeCompare(b.id))[0]??null;}
    function addWeiwu(s,source){
      if(!source||source.hero!=='s_cao'||!s.armies.includes(source)||source.troops<=0)return false;
      const prior=namedStatus(s,source,'weiwu')?.stacks??0,form=SKILLS.caowei;
      const status={id:'effect:weiwu',type:'weiwu',negative:false,expiresAt:s.time+form.weiwuDuration,modifiers:[],nextPulse:s.time+1,burnRate:0,lastUpdate:s.time,pulseProgress:0,sourceUnitId:source.id,sourceHeroId:'s_cao',stacks:1};
      if(!applyStatus(s,source,status))return false;
      namedStatus(s,source,'weiwu').stacks=Math.min(form.weiwuMax,prior+1);return true;
    }
    function stealCaoStats(s,source,target){
      if(!source||source.hero!=='s_cao'||!s.armies.includes(source)||!s.armies.includes(target)||target.troops<=0||!unitHostile(s,source,target))return false;
      const old=namedStatus(s,target,'caoSteal'),stats=combatPairStats(s,source,target)[1],form=SKILLS.caowei;
      const status={id:'effect:caoSteal',type:'caoSteal',negative:true,expiresAt:s.time+form.stealDuration,modifiers:[],nextPulse:s.time+1,burnRate:0,lastUpdate:s.time,pulseProgress:0,sourceUnitId:source.id,sourceHeroId:'s_cao',stealCommand:Math.max(0,stats.command+(old?.stealCommand??0))*form.stealRatio,stealIntelligence:Math.max(0,stats.intelligence+(old?.stealIntelligence??0))*form.stealRatio};
      if(!applyStatus(s,target,status))return false;
      for(const other of s.armies)if(other!==target&&other.statuses)other.statuses=other.statuses.filter(e=>e.type!=='caoSteal'||e.sourceUnitId!==source.id);
      return true;
    }
    function chengongSource(source){return !!source&&(source.hero==='s_chengong'||source.deputies?.includes('s_chengong'));}
    function addSijie(s,target,source){
      if(!chengongSource(source)||!s.armies.includes(target)||target.troops<=0||!allied(s,source.owner,target.owner)||isExternalHelp(s,target,source,{sourceHeroId:'s_chengong'}))return false;
      const old=namedStatus(s,target,'sijie'),form=SKILLS.baimen;
      if(!old)return applyNamedStatus(s,target,'sijie',form.sijieDuration,source,{sourceHeroId:'s_chengong'});
      target.statuses=target.statuses.filter(e=>e!==old);
      const cap=Math.max(0,Math.min(Math.max(old.sijieTroops-target.troops,target.wounded*form.sijieWoundedRatio),target.wounded,old.sijieTroops*form.sijieHealCap)),ratio=hasStatus(s,target,'recuperate')?1.2:1;
      healWounded(s,target,cap/ratio,source,{sourceHeroId:'s_chengong'});
      applyNamedStatus(s,target,'sijieGuard',form.sijieGuardDuration,source,{sourceHeroId:'s_chengong'});return true;
    }
    function addHuace(s,target,source){return chengongSource(source)&&applyNamedStatus(s,target,'huace',SKILLS.baimen.huaceDuration,source,{sourceHeroId:'s_chengong'});}
    function addMoushi(s,target){
      const grant=namedStatus(s,target,'huace'),form=SKILLS.baimen;if(!grant||!s.armies.includes(target)||target.troops<=0)return false;
      const old=namedStatus(s,target,'moushi'),status={id:'effect:moushi',type:'moushi',negative:false,expiresAt:s.time+form.moushiDuration,modifiers:[],nextPulse:s.time+1,burnRate:0,lastUpdate:s.time,pulseProgress:0,sourceUnitId:grant.sourceUnitId,sourceHeroId:grant.sourceHeroId,stacks:1};
      if(!applyStatus(s,target,status))return false;const mark=namedStatus(s,target,'moushi');mark.stacks=Math.min(form.moushiMax,(old?.stacks??0)+1);return true;
    }
    function yuanmenStacks(s,target,source=null){const mark=namedStatus(s,target,'yuanmen');return mark&&(!source||mark.sourceUnitId===source.id)?mark.stacks:0;}
    function yehuoStacks(s,target,source=null){const mark=namedStatus(s,target,'yehuo');return mark&&(!source||mark.sourceUnitId===source.id)?mark.stacks:0;}
    function applyYehuo(s,target,source){
      if(!source||source.hero!=='s_lumeng'||!s.armies.includes(source)||!s.armies.includes(target)||target.troops<=0||!unitHostile(s,source,target))return false;
      const old=namedStatus(s,target,'yehuo'),same=old?.sourceUnitId===source.id,stacks=same?old.stacks:0,nextPulse=same?old.nextPulse:null;
      if(!applyNamedStatus(s,target,'yehuo',SKILLS.shenLumeng.markDuration,source,{sourceHeroId:'s_lumeng',yehuoInternal:true}))return false;
      const mark=namedStatus(s,target,'yehuo');mark.stacks=Math.min(SKILLS.shenLumeng.markMax,stacks+1);if(nextPulse!==null)mark.nextPulse=nextPulse;return true;
    }
    function lumengReact(s,enemy){
      if(!enemy||!s.armies.includes(enemy)||!enemy.fighting||!enemy.fieldTarget||enemy.troops<=0)return;
      const f=SKILLS.shenLumeng;
      for(const source of s.armies.filter(a=>a.hero==='s_lumeng'&&a.troops>0&&a.fighting&&a.fieldTarget&&!hasStatus(s,a,'misorder')&&unitHostile(s,a,enemy)&&sameBattle(s,a,enemy)).sort((a,b)=>a.id.localeCompare(b.id))){
        if((source.lumengReactionReadyAt??0)>s.time)continue;source.lumengReactionReadyAt=s.time+f.reactionCooldown;
        if(combatRandom(s)>=f.reactionChance)continue;
        const stats=armyCombatStats(s,source);
        for(const amount of [stats.might*f.reactionMight,stats.intelligence*f.reactionIntelligence])if(enemy.troops>0&&amount>0)dealTroopLoss(s,enemy,amount,source);
        if(enemy.troops<=0||!applyYehuo(s,enemy,source))continue;
        const targets=s.armies.filter(a=>a!==enemy&&a.troops>0&&unitHostile(s,source,a)&&sameBattle(s,source,a)&&yehuoStacks(s,a)<f.markMax).sort((a,b)=>yehuoStacks(s,a)-yehuoStacks(s,b)||a.id.localeCompare(b.id));
        if(targets.length&&combatRandom(s)<f.spreadChance&&applyYehuo(s,targets[0],source)){const mark=namedStatus(s,enemy,'yehuo');if(mark&&mark.sourceUnitId===source.id){if(mark.stacks<=1)enemy.statuses=enemy.statuses.filter(e=>e!==mark);else mark.stacks--;}}
      }
    }
    function huweiStacks(s,target,source=null){const mark=namedStatus(s,target,'huwei');return mark&&(!source||mark.sourceUnitId===source.id)?mark.stacks:0;}
    function applyHuwei(s,target,source){
      const old=namedStatus(s,target,'huwei'),stacks=old?.sourceUnitId===source.id?old.stacks:0,nextPulse=old?.sourceUnitId===source.id?old.nextPulse:null;
      if(!applyNamedStatus(s,target,'huwei',SKILLS.shenZhang.markDuration,source,{sourceHeroId:'s_zhang'}))return false;
      const mark=namedStatus(s,target,'huwei');mark.stacks=Math.min(SKILLS.shenZhang.markMax,stacks+1);if(nextPulse!==null)mark.nextPulse=nextPulse;return true;
    }
    function zhangThreat(s,hits){
      const f=SKILLS.shenZhang;
      for(const hit of hits){if(!hit.a||!hit.b||!(hit.actualLoss>0)||hit.dot||!(hit.normal||hit.activeSkill)||hit.a.troops<=0)continue;
        for(const source of s.armies.filter(a=>a.hero==='s_zhang'&&a.troops>0&&a.fighting&&a.fieldTarget&&a.progress<1&&!hasStatus(s,a,'misorder')&&allied(s,a.owner,hit.b.owner)&&(a===hit.b||sameBattle(s,a,hit.b.troops>0?hit.b:{...hit.b,troops:1}))&&unitHostile(s,a,hit.a)).sort((a,b)=>a.id.localeCompare(b.id))){
          source.feiThreatCooldowns=(source.feiThreatCooldowns??[]).filter(([,at])=>at>s.time);
          if(source.feiThreatCooldowns.some(([id])=>id===hit.a.id))continue;
          source.feiThreatCooldowns.push([hit.a.id,s.time+f.triggerCooldown]);
          if(combatRandom(s)>=f.triggerChance)continue;
          applyHuwei(s,hit.a,source);source.feiRage=(source.feiRage??0)+1;source.feiLastCombatAt=s.time;
          if(source.feiRage<f.rageMax)continue;source.feiRage=0;
          const stacks=huweiStacks(s,hit.a,source),amount=Math.max(0,armyCombatStats(s,source).might)*f.counterRatio;
          dealTroopLoss(s,hit.a,amount,source);
          source.feiStunCooldowns=(source.feiStunCooldowns??[]).filter(([,at])=>at>s.time);
          if(hit.a.troops>0&&!source.feiStunCooldowns.some(([id])=>id===hit.a.id)){source.feiStunCooldowns.push([hit.a.id,s.time+f.stunCooldown]);if(combatRandom(s)<f.stunChance+f.stunPerStack*stacks)applyNamedStatus(s,hit.a,'stun',f.stunDuration,source,{sourceHeroId:'s_zhang'});}
        }
      }
    }
    function applyYuanmenMark(s,target,source){
      if(!source||source.hero!=='s_lvbu'||!target||target.defense!==undefined||!unitHostile(s,source,target))return false;
      const cooldowns=(source.yuanmenCooldowns??[]).filter(([,at])=>at>s.time);
      if(cooldowns.some(([id])=>id===target.id))return false;
      cooldowns.push([target.id,s.time+2]);source.yuanmenCooldowns=cooldowns;
      const old=yuanmenStacks(s,target,source);
      if(!applyNamedStatus(s,target,'yuanmen',15,source,{sourceHeroId:source?.hero}))return false;
      const mark=namedStatus(s,target,'yuanmen');if(mark)mark.stacks=Math.min(8,old+1);return true;
    }
    function consumeYuanmen(s,target,source,count){const mark=namedStatus(s,target,'yuanmen');if(!mark||source&&mark.sourceUnitId!==source.id)return 0;const n=Math.min(mark.stacks,Math.max(0,Math.floor(count)));mark.stacks-=n;if(!mark.stacks)target.statuses=target.statuses.filter(e=>e!==mark);return n;}
    function yuanmenBlocks(s,unit){const stacks=yuanmenStacks(s,unit);return stacks>0&&combatRandom(s)<.10+.05*stacks;}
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
      const ambush=field&&hasStatus(s,a,'mountainAmbush')&&isMountain(ENGINE_MAP.travelFor(s,a.from,a.to)?.terrainId)&&!a.effectBattle?.ambushUsed;
      const charge=field&&!a.effectBattle?.chargeUsed;
      const reserve=a.jiufaReserve;
      const opening=reserve&&!reserve.openingUsed&&!field&&b.defense!==undefined&&a.to===b.id&&unitHostile(s,a,b);
      const openingMultiplier=opening?1+reserve.stacks*SKILLS.jiufaReserve.openingSiegeBonusPerStack:1;
      const hit=attackDamage(s,a,b,defense,()=>combatRandom(s),true,ambush,charge,attackTroopCap,openingMultiplier);
      if(hit.amount>0&&b.defense===undefined&&namedStatus(s,b,'bladeShadow')){const details={opponent:b,battle:field?'field':'siege',damageKind:'normal',targetKind:'army'},count=eventCandidates(s,a).filter(r=>r.rule.effects.some(e=>e.handler==='equipmentBladeShadow')&&eventEligible(s,a,r,details)).length;if(count)hit.amount*=1+.15*count;}
      if(field&&hit.criticalHits>0&&hit.criticalAmount>0&&a.skillEvents)for(const r of eventCandidates(s,a))if(r.rule.trigger.battleCharge){const row=eventRow(a.skillEvents,r);if(row?.chargeStacks>0&&eventEligible(s,a,r,{opponent:b,battle:'field',damageKind:'normal',targetKind:'army'})){hit.amount+=hit.criticalAmount*r.rule.effects[0].ratio*row.chargeStacks;row.chargeStacks=0;row.clock=0;}}
      if(opening&&(hit.amount>0||hit.blocked||hit.missed))reserve.openingUsed=true;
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
      return {a,b,amount:hit.amount,criticalHits:hit.criticalHits??0,strikeParts:hit.strikeParts,attempted:hit.amount>0||!!hit.missed||!!hit.blocked,mightGap:hit.mightGap,prepared,stackTransitions,normal:true,field,charge:charge&&hit.amount>0&&attachmentEffects(a,battleTerrain(a,b,s),s).charge>1,ignoreBuffs:attackSeesThrough(s,a,b),ambush:ambush&&hit.amount>0};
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
      if(!canPublicSupport(c))return 0;
      if(besieged)return -EFFECTS.modify(CONFIG.publicSupportSiegeLoss*yellowSiegeFactor(s,c)*(1+CONFIG.multiRoadSiegeSupport*Math.max(0,multiRoadSiegeRoads(s,c)-1)),'publicSupportDecline',skillEffects(s,c,'production',{supportLossKind:'siege'}).map(e=>e.stat==='siegeSupportDecline'?{...e,stat:'publicSupportDecline'}:e));
      const maxDurability=cityMaxDurability(c,s),durabilityRatio=c.durability/maxDurability;
      if(durabilityRatio<.5)return -skillValue(s,c,'production','publicSupportDecline',CONFIG.publicSupportDamagedLoss*(1-2*durabilityRatio),{supportLossKind:'damage'});
      const politics=Math.max(0,Math.min(110,cityPolitics(s,c).politics));
      const bonus=politics<=80?politics*.005:.4+(politics-80)*.02;
      const restoration=s?.factionTechnologyProfiles?.[c.owner]==='hanCourt'&&factionWindow(s,c.owner,'han_restoration','hanRestorationAt')&&s.research[c.owner].hanRestorationSites?.includes(c.id)?.5:0;
      return skillValue(s,c,'production','publicSupportRecovery',CONFIG.publicSupportRecovery*(1+bonus))*(1+technologyBonus(s,c.owner,'support')+technologyBonus(s,c.owner,'supportRecovery')+technologyBonus(s,c.owner,`siteSupportRecovery:${c.id}`)+restoration+(liuyanPeaceActive(s,c.owner)?.1:0)+(s.factionTechnologyProfiles?.[c.owner]==='liuyan'&&factionWindow(s,c.owner,'ly_hold','lyHoldAt',600)?.1:0));
    }
    function publicSupportRate(s,c){
      const besieged=s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.fieldTarget&&unitHostile(s,a,c));
      const base=publicSupportBaseRate(s,c,besieged),rate=base*(base<0&&hasStatus(s,c,'panic')?2:1);
      const floor=skillValue(s,c,'production','publicSupportFloor',0);
      return rate<0&&c.publicSupport<=floor||rate>0&&c.publicSupport>=100?0:rate;
    }
    function changePublicSupport(s,c,amount){
      if(!s.cities.includes(c)||!Number.isFinite(amount)||!canPublicSupport(c))return false;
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
      return (hasStatus(s,unit,'sijieGuard')&&!loss&&!piercing?1-SKILLS.baimen.sijieGuard:1)*(hasStatus(s,unit,'fortify')&&!loss&&!piercing?.9:1)*(hasStatus(s,unit,'insightGuard')&&!piercing?.8:1)*(hasStatus(s,unit,'reckless')&&!loss?1.1:1)*(hasStatus(s,unit,'confusion')&&!loss?1.1:1)*(hasStatus(s,unit,'vulnerable')?1.2:1)*(hasStatus(s,unit,'berserk')&&!loss?EFFECTS.statusDefinitions.berserk.normalDamageTaken:1)*(hasStatus(s,unit,'flanked')&&!loss?1.2:1)*(field&&unit.defense===undefined&&hasStatus(s,unit,'ironwall')&&!piercing?.8:1);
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
    function prepareOpeningStrike(s,hit){
      const {a:u,b:target}=hit;
      if(!hit.normal||!(hit.attempted||hit.amount>0)||!u?.skillEvents||u.troops<=0||target.troops<=0||!unitHostile(s,u,target))return;
      const baseAmount=hit.amount;let nightCount=0;
      for(const r of eventCandidates(s,u)){
        const rage=r.rule.trigger.dragonRage,rageRow=rage&&eventRow(u.skillEvents,r);
        if(rageRow&&eventEligible(s,u,r,{opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'})){
          const parts=hit.strikeParts??[{amount:baseAmount,criticalHits:hit.criticalHits??0,attempted:true}],sum=parts.reduce((n,p)=>n+p.amount,0),scale=sum>0?baseAmount/sum:0;
          for(const part of parts){if(part.attempted&&rageRow.dragonPending){rageRow.dragonPending=false;hit.amount+=part.amount*scale*rage.bonus;}
            for(let i=0;i<(part.criticalHits??0);i++){
              rageRow.dragonStacks++;
              if(rageRow.dragonStacks<rage.layers)continue;
              rageRow.dragonStacks=0;
              changeMorale(s,u,rage.moraleGain);
              changeMorale(s,target,-rage.moraleLoss);
              rageRow.dragonPending=true;
            }
          }
        }
        const night=r.rule.effects.find(e=>e.handler==='equipmentNightRaid'),nightRow=night&&eventRow(u.skillEvents,r);if(nightRow&&!nightRow.consumed&&nightRow.windowUntil>s.time&&eventEligible(s,u,r,{opponent:target,battle:'field',damageKind:'normal'})){nightRow.consumed=true;if(baseAmount>0){nightCount++;(hit.hitGrants??=[]).push({heroId:r.heroId,status:'panic',duration:10,equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId});}}
        const effect=r.rule.effects.find(e=>e.handler==='openingStrike');
        if(!effect)continue;
        const row=eventRow(u.skillEvents,r);
        if(!row||row.sortieUsed||!eventEligible(s,u,r,{opponent:target,battle:hit.field?'field':'siege',damageKind:'normal'}))continue;
        row.sortieUsed=true;
        hit.breakOpeningShield=true;
        if(hit.amount>0){
          hit.amount*=1+effect.damageBonus;
          (hit.hitGrants??=[]).push(...r.rule.effects.filter(e=>e.handler==='grantStatus').map(e=>({heroId:r.heroId,status:e.status,duration:e.duration})));
        }
        syncSkillStatuses(s,u);
      }
      if(nightCount)hit.amount+=baseAmount*2*nightCount;
    }
    function normalHitPackets(s,hit){
      const {a:u,b:target}=hit;
      if(!u||!hit.normal||hit.amount<=0||u.troops<=0||target.troops<=0||!unitHostile(s,u,target))return [];
      hit.targetTroopsBefore=target.troops;
      const details={targetTroopsBefore:hit.targetTroopsBefore,mightGap:hit.mightGap,waterType:hit.field?battleTerrain(u,target,s)?.waterType??null:null,opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'};
      return eventCandidates(s,u).flatMap(r=>{
        const index=r.rule.effects.findIndex(e=>e.handler==='battlePackage'&&e.commanderHitDamageRatio);
        const battlePackage=index<0?null:equipmentEnhanceEffect(s,r.heroId,r.skillId,r.ruleId,index,r.rule.effects[index]);
        if(battlePackage){
          if(u.hero!==r.heroId||!u.skillEvents)return [];
          const window=eventRow(u.skillEvents,r);
          if(!window?.battleBuff||window.windowUntil<=s.time||!eventEligible(s,u,{...r,rule:{...r.rule,condition:undefined}},details))return [];
          const might=Math.max(0,armyCombatStats(s,u)?.might??0);
          return might>0?[troopLossHit(s,target,might*battlePackage.commanderHitDamageRatio,u)]:[];
        }
        // First-contact and retaliation damage have their own event paths; only on-hit rules belong to a normal attack packet.
        if(r.rule.hook!=='afterDamage'||r.rule.trigger?.on!=='hit')return [];
        const e=r.rule.effects.find(e=>e.handler==='hitDamage'),h=s.heroes.find(h=>h.id===r.heroId);
        if(!e||!h||r.rule.trigger.cooldown&&(h.skillCooldowns?.readyAt[r.skillId]??0)>s.time||!eventEligible(s,u,r,details))return [];
        const stats=h.id===u.hero?armyCombatStats(s,u):sortieHeroStats(h,u);
        const packet=troopLossHit(s,target,Math.max(0,stats[e.attribute])*e.ratio,u);
        if(e.shieldOnLossDuration)packet.lossShield={heroId:r.heroId,duration:e.shieldOnLossDuration};
        if(r.rule.trigger.cooldown){
          spendEventCooldown(s,h,r);
          (hit.hitGrants??=[]).push(...r.rule.effects.filter(g=>g.handler==='grantStatus').map(g=>({heroId:h.id,status:g.status,duration:g.duration})));
        }
        return [packet];
      });
    }
    function settleHits(s,hits,injuries,field=false){
      hits=hits.filter(h=>!h.a||!passageProtected(h.a,h.b));
      dispatchNormalAttackCounts(s,hits);
      // Snapshot all hit bonuses before losses; packets are not normal attacks and cannot recurse.
      hits=hits.flatMap(h=>{prepareOpeningStrike(s,h);return [h,...normalHitPackets(s,h)];});
      const depleted=[],credits=[];
      const credit=(target,source,amount)=>credits.push({target,source,amount,order:credits.length});
      const totals=new Map();for(const h of hits)if(h.amount>0)totals.set(h.b,(totals.get(h.b)||0)+h.amount);
      const remaining=new Map(),bypassed=new Map(),hitRemainders=new Map(),coverFactors=new Map(),deferFactors=new Map();
      for(const h of hits){
        if(equipmentLampActive(s,h.b)){hitRemainders.set(h,0);continue;}
        if(h.breakOpeningShield){
          const shields=allNamedStatuses(s,h.b,'shield').filter(e=>e.shield>0);
          if(shields.length){
            const removed=new Set(shields);
            h.b.statuses=h.b.statuses.filter(e=>!removed.has(e));
            for(const status of shields)depleted.push({unit:h.b,status});
          }
        }
        if(!(h.amount>0))continue;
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
      const extra=[],counters=[],attackEvents=[],surrenders=[],lossShields=[],devourOnly=[];
      for(const h of hits){const total=totals.get(h.b);if(!total)continue;
        const own=ownRemaining.get(h.b)||0,delay=deferFactors.get(h.b);
        const actual=own>0?Math.min(h.b.troops,own)/own*(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1)):0;
        credit(h.b,h.a,(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1)));
        if(!h.a&&h.armorSource)devourOnly.push({target:h.b,source:h.armorSource,amount:(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1))});
        if(h.normal&&h.amount>0){
          attackEvents.push({...h,rawLoss:(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(h.ignoreBuffs&&delay?.self?1:(delay?.factor??1))});
          if(h.ambush)applyNamedStatus(s,h.b,'panic',5,h.a);
          const effect=namedStatus(s,h.a,'stealMorale');
          if(effect&&s.time>=(effect.readyAt??0)&&h.b.morale>0&&h.b.morale>moraleFloor(s,h.b)&&!hasStatus(s,h.a,'intimidation')){
            const stolen=-changeMorale(s,h.b,-Math.min(1,h.b.morale));
            if(stolen>0){changeMorale(s,h.a,stolen);effect.readyAt=s.time+3;}
          }
          if(h.a&&actual>0&&namedStatus(s,h.a,'acceptSurrender'))surrenders.push({unit:h.a,amount:actual*.2});
        }
        else if(h.activeSkill&&!h.dot&&h.a&&h.amount>0)attackEvents.push({...h,rawLoss:(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(delay?.factor??1)});
        if(h.normal&&h.a&&actual>0&&unitHostile(s,h.b,h.a)&&hasStatus(s,h.b,'retaliate'))counters.push({unit:h.a,source:h.b,amount:actual*.15});
        if(h.a)injuryDamage(s,injuries,h.b,h.a,actual);
        if(hasStatus(s,h.b,'chain'))for(const other of s.armies)if(other.troops>0&&other.fighting&&other.owner===h.b.owner&&(!h.a||!passageProtected(h.a,other))&&nearbyArmies(h.b,other)){
          extra.push({a:h.a,b:other,amount:activeSkillLoss(s,other,actual*.2,h.activeSkill,h.a)*statusTaken(s,other)});
        }
      }
      // Shared damage is terminal: it never relays again or triggers another attack.
      for(const h of extra){const amount=deferDamage(s,h.b,absorbShield(s,h.b,h.amount,false,false,depleted));remaining.set(h.b,(remaining.get(h.b)||0)+amount);credit(h.b,h.a,amount);if(h.a)injuryDamage(s,injuries,h.b,h.a,amount);}
      for(const h of hits)if(h.lossShield){
        const total=remaining.get(h.b)||0;
        if(total<=0)continue;
        const rawLoss=(hitRemainders.get(h)||0)*(coverFactors.get(h.b)??1)*(deferFactors.get(h.b)?.factor??1);
        const amount=rawLoss*Math.min(h.b.troops,total)/total;
        if(amount>0)lossShields.push({unit:h.a,amount,...h.lossShield});
      }
      const deaths=[...s.armies].filter(a=>a.troops>0).map(a=>({a,observers:[...s.armies,...s.cities].filter(u=>unitHostile(s,u,a)&&sameBattle(s,u,a))}));
      for(const hit of attackEvents){const total=remaining.get(hit.b)||0;hit.actualLoss=total>0?hit.rawLoss*Math.min(hit.b.troops,total)/total:0;}
      for(const {source,target,amount} of credits)if(amount>0&&target.troops>0&&source?.fighting&&target.fighting){const e=source.whiteHorseEncounter?.find(e=>e.target===target.id);if(e)e.damaged=true;const w=source.eventWatch?.find(e=>e.target===target.id);if(w)w.damaged=true;}
      const before=new Map([...remaining.keys()].map(u=>[u,u.troops]));
      const defeated=defeatCredits(credits,remaining),woundedTransfers=[],escaped=new Set();
      const rescues=[];
      for(const [target,amount] of [...remaining]){
        if(target.defense!==undefined||target.troops<=0||!target.fighting||!target.fieldTarget||amount<target.troops||!namedStatus(s,target,'sijie'))continue;
        const allies=s.armies.filter(a=>a!==target&&a.troops>0&&allied(s,a.owner,target.owner)&&sameBattle(s,a,target)).sort((a,b)=>a.id.localeCompare(b.id));
        for(const source of allies){
          // Counters are resolved after the main casualty batch. Preview their actual
          // shield absorption on an isolated status copy so a counter-lethal rescuer
          // cannot save another unit during the same settlement.
          const probe={...source,statuses:(source.statuses??[]).map(status=>({...status}))};let counterLoss=0;
          for(const counter of counters)if(counter.unit===source)counterLoss+=absorbShield(s,probe,activeSkillLoss(s,source,counter.amount,null,counter.source));
          // Loss-triggered reflection is dispatched after counters but remains part
          // of this same exchange; account for its shield interaction as well.
          for(const hit of attackEvents)if(hit.normal&&hit.a===source&&hit.actualLoss>0&&hit.b?.troops>(remaining.get(hit.b)||0)){
            const reflector=hit.b,candidates=eventCandidates(s,reflector);
            for(const r of candidates)if(r.rule.hook==='lossTaken'&&eventEligible(s,reflector,r,{opponent:source}))for(const e of r.rule.effects)if(e.handler==='reflectLoss')counterLoss+=absorbShield(s,probe,hit.actualLoss*e.ratio);
          }
          const incoming=remaining.get(source)||0,survivors=source.troops-incoming-counterLoss;
          if(survivors<=0)continue;
          const candidates=eventCandidates(s,source),memory=eventMemory(s,source,false,candidates);
          const rule=memory&&candidates.find(r=>r.rule.hook==='rescue'&&r.rule.effects.some(e=>e.handler==='rescueAlly')&&!eventRow(memory,r).sortieUsed&&eventEligible(s,source,r,{battle:'field',opponent:target,targetKind:'army'}));
          if(!rule)continue;
          const effect=rule.rule.effects.find(e=>e.handler==='rescueAlly'),sacrifice=Math.min(Math.max(0,survivors-1),source.troops*effect.ratio);
          eventRow(memory,rule).sortieUsed=true;remaining.set(source,incoming+sacrifice);remaining.set(target,Math.max(0,target.troops-1));
          for(const hit of attackEvents)if(hit.b===target)hit.actualLoss*=Math.max(0,target.troops-1)/target.troops;
          rescues.push({target,source,heroId:rule.heroId,shield:effect.shieldBase+sacrifice*effect.shieldRatio,duration:effect.duration});break;
        }
      }
      for(const [unit,amount] of remaining){const before=unit.troops;if(applyCasualties(s,unit,amount,woundedTransfers)){escaped.add(unit);for(const hit of attackEvents)if(hit.b===unit)hit.actualLoss*=Math.max(0,before-1)/before;}}
      for(const rescue of rescues)if(rescue.target.troops>0)applyNamedStatus(s,rescue.target,'shield',rescue.duration,rescue.source,{sourceHeroId:rescue.heroId,shieldAmount:rescue.shield});
      // 正式攻势记住守军真实最低点；否则两次 AI 节拍之间的补兵会掩盖曾经打出的兵损。
      if(s.aiAssaultMemory?.length)for(const [unit] of remaining)if(unit.defense!==undefined)for(const row of s.aiAssaultMemory)if(row.tracking&&row.target===unit.id&&row.owner!==unit.owner)row.lowestTroops=Math.min(row.lowestTroops,unit.troops);
      for(const h of counters){if(escaped.has(h.unit))continue;const amount=absorbShield(s,h.unit,activeSkillLoss(s,h.unit,h.amount,null,h.source),false,false,depleted);if(h.unit.defense===undefined&&h.unit.troops>0&&amount>=h.unit.troops)defeated.push({source:h.source,target:h.unit});injuryDamage(s,injuries,h.unit,h.source,Math.min(h.unit.troops,amount));if(applyCasualties(s,h.unit,amount,woundedTransfers))escaped.add(h.unit);}
      // 纳降按本次普攻实际兵损回收己方伤兵，须在兵损落账后结算。
      for(const {unit,amount} of surrenders)if(unit.troops>0)healWounded(s,unit,amount);
      settleWoundedTransfers(s,woundedTransfers);
      dispatchShieldEvents(s,depleted);
      for(const {unit,amount,heroId,duration} of lossShields)if(unit.troops>0)applyNamedStatus(s,unit,'shield',duration,unit,{sourceHeroId:heroId,shieldAmount:amount});
      dispatchEquipmentArmor(s,hits,[...credits,...devourOnly],remaining,before,escaped);
      dispatchAttackEvents(s,attackEvents);dispatchLossTakenEvents(s,attackEvents.filter(h=>h.normal));dispatchMarkHits(s,hits);zhangThreat(s,attackEvents);
      if(field&&s.armies.some(a=>a.hero==='s_lumeng'&&a.troops>0&&a.fighting))for(const hit of hits)if(hit.normal&&hit.field&&hit.attempted)lumengReact(s,hit.a);
      for(const h of attackEvents)if(h.activeSkill&&!h.dot&&h.a&&h.actualLoss>0)deps.recordActiveCastDamage(s,h.a,h.activeSkill,h.actualLoss);
      const actualDefeats=defeated.filter(d=>d.target.troops<=0);
      if(field){awardJiufaFieldDefeat(s,actualDefeats);awardJiufaXingshi(s,{defeated:actualDefeats});}
      dispatchDefeatEvents(s,actualDefeats);
      rewardBattleDeaths(s,deaths);
      awardWhiteHorseVictory(s);
    }
    function rewardBattleDeaths(s,frames){
      for(const {a,observers} of frames)if(a.troops<=0&&!a.arrived)for(const u of observers){const e=namedStatus(s,u,'battleSpirit');if(u.troops>0&&e&&s.time>=(e.readyAt??0)){changeMorale(s,u,3);for(const grant of allNamedStatuses(s,u,'battleSpirit'))grant.readyAt=s.time+5;}}
    }
    function woundedTransferRecoveryRatio(s,unit,received){
      if(received<=0||hasStatus(s,unit,'healBlock'))return 0;
      const candidates=eventCandidates(s,unit);
      const rules=candidates.filter(r=>r.rule.hook==='casualty'&&r.rule.effects[0]?.handler==='healTransferredWounded');
      if(!rules.length)return 0;
      const memory=eventMemory(s,unit,false,candidates);
      if(!memory||rules.some(r=>eventRow(memory,r).sortieUsed))return 0;
      const source=rules.find(r=>eventEligible(s,unit,r,{battle:'field'}));
      if(!source)return 0;
      // Two officers with the same rescue ability still share one use per army.
      for(const rule of rules)eventRow(memory,rule).sortieUsed=true;
      return source.rule.effects[0].ratio;
    }
    // Terminal wound packets are resolved only after simultaneous losses and counters finish.
    function settleWoundedTransfers(s,packets){
      for(const p of packets){const hasSword=a=>skillEffects(s,a,'casualty').some(e=>e.equipmentId==='weapon_圣者宝剑'&&e.stat==='acceptDefeatedWounded'),eligible=p.receivers.map(id=>s.armies.find(a=>a.id===id)).filter(a=>a?.troops>0&&(a.owner===p.owner&&skillValue(s,a,'casualty','acceptDefeatedWounded',0)>0||a.owner!==p.owner&&allied(s,a.owner,p.owner)&&hasSword(a))),recipient=eligible.find(hasSword)??eligible[0];
        if(!recipient){if(p.transport)createWoundedTransport(s,p);continue;}
        const sword=hasSword(recipient);
        const ratio=sword?woundedTransferRecoveryRatio(s,recipient,p.wounded):0;
        const restored=p.wounded*ratio;
        recipient.troops+=restored;
        recipient.wounded=(recipient.wounded??0)+p.wounded-restored;
        for(const [live,wounded] of specialistPairs){
          const transferred=p.counts[wounded]??0;
          recipient[wounded]=(recipient[wounded]??0)+transferred*(1-ratio);
          if(ratio)recipient[live]=(recipient[live]??0)+transferred*ratio;
        }
        if(sword)changeMorale(s,recipient,5,recipient);
      }
    }
    function roadPointCity(p){return p.progress<=1e-9?p.from:p.progress>=1-1e-9?p.to:null;}
    function sameRoadPoint(a,b){const ac=roadPointCity(a),bc=roadPointCity(b);if(ac&&ac===bc)return true;return a.from===b.from&&a.to===b.to&&Math.abs(a.progress-b.progress)<1e-9||a.from===b.to&&a.to===b.from&&Math.abs(a.progress+b.progress-1)<1e-9;}
    function woundedTransportEffect(t){return SKILLS.registry.byId[t.source.skillId]?.rules.find(r=>r.id===t.source.ruleId)?.effects.find(e=>e.handler==='transportDefeatedWounded');}
    function planWoundedRoute(s,t){
      const candidates=[],length=roadDistance(t.from,t.to,s);
      for(const [seed,distance,reverse] of [[t.from,length*t.progress,true],[t.to,length*(1-t.progress),false]]){
        const start=city(s,seed),allowed=allied(s,t.owner,start.owner);
        if(!allowed&&distance>1e-9)continue;
        for(const destination of s.cities.filter(c=>c.owner===t.owner&&!isRear(c))){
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
          const start={from:t.from,to:t.to,progress:t.progress},duration=travelTime(t.from,t.to,s)/(1+woundedTransportEffect(t).speedBonus),seconds=Math.min(left,(1-t.progress)*duration);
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
    function equipmentLampActive(s,unit){return !!unit?.skillEvents?.rules.some(r=>r.lampUntil>s.time);}
    function applyCasualties(s,unit,amount,woundedTransfers=[],options={}){
      if(!options.ignoreEquipment&&equipmentLampActive(s,unit))return false;
      let actual=Math.min(unit.troops,Math.max(0,amount)),escape=null,phoenix=null,lamp=false;
      if(!options.ignoreEquipment&&unit.defense===undefined&&unit.troops>0&&actual>=unit.troops){
        const candidates=eventCandidates(s,unit),m=eventMemory(s,unit,false,candidates);
        const rule=m&&candidates.find(r=>r.rule.hook==='casualty'&&r.rule.effects.some(e=>e.handler==='equipmentPhoenixRevive'&&unit.sortieTroops>e.minSortie)&&!eventRow(m,r).sortieUsed&&eventEligible(s,unit,r,{}));
        if(rule){eventRow(m,rule).sortieUsed=true;phoenix=rule;}
      }
      if(!options.ignoreEquipment&&!phoenix&&unit.defense===undefined&&unit.troops>0&&actual>=unit.troops&&unit.fighting&&unit.fieldTarget){
        const candidates=eventCandidates(s,unit),m=eventMemory(s,unit,false,candidates),opponent=s.armies.find(a=>a.id===unit.fieldTarget);
        const grants=m?candidates.filter(r=>r.rule.hook==='casualty'&&r.equipmentId&&!eventRow(m,r).sortieUsed&&eventEligible(s,unit,r,{battle:'field',opponent,targetKind:'army'})):[];
        const lampRule=grants.find(r=>r.rule.effects.some(e=>e.handler==='equipmentRescueLamp'));
        if(lampRule){const row=eventRow(m,lampRule);row.sortieUsed=true;row.lampUntil=s.time+lampRule.rule.trigger.rescueLamp.duration;row.lampPresent=s.armies.filter(a=>a!==unit&&a.owner===unit.owner&&sameBattle(s,unit,a)).map(a=>a.id).sort();actual=Math.max(0,unit.troops-1);lamp=true;}
        const protector=!lamp&&grants.find(r=>r.rule.effects.some(e=>e.handler==='equipmentFieldEscape'));
        const plan=protector&&deps.equipmentEscapeRoute(s,unit);
        if(plan){eventRow(m,protector).sortieUsed=true;actual=Math.max(0,unit.troops-1);escape=plan;}
        const retreat=lamp?[]:grants.filter(r=>r.rule.effects.some(e=>e.handler==='equipmentDefeatRetreat'));
        if(retreat.length){unit.equipmentDefeatRetreat=retreat.map(r=>({heroId:r.heroId,equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time}));for(const r of retreat)eventRow(m,r).sortieUsed=true;}
      }
      const casualtyEffects=skillEffects(s,unit,'casualty');
      const ratio=Math.min(1,EFFECTS.modify(CONFIG.woundedRatio,'woundedRatio',[...casualtyEffects,...(hasStatus(s,unit,'sijie')?[{kind:'modifier',stat:'woundedRatio',operation:'add',value:SKILLS.baimen.sijieCasualtyBonus}]:[])])+technologyBonus(s,unit.owner,'woundedRatio'));
      if(!phoenix&&unit.defense===undefined&&unit.troops>0&&actual>=unit.troops){
        const receivers=s.armies.filter(a=>a!==unit&&sameBattle(s,unit,a)&&(a.owner===unit.owner&&skillValue(s,a,'casualty','acceptDefeatedWounded',0)>0||a.owner!==unit.owner&&allied(s,a.owner,unit.owner)&&skillEffects(s,a,'casualty').some(e=>e.equipmentId==='weapon_圣者宝剑'&&e.stat==='acceptDefeatedWounded'))).map(a=>a.id).sort();
        const casualties=skillEffects(s,unit,'casualty'),transport=casualties.find(e=>e.handler==='transportDefeatedWounded');
        // 本队溃散与伤兵转运共用同一次 casualty 收集；失伐只在真正打崩时结算。
        for(const e of casualties)if(e.handler==='valleyLoss')applyValley(s,s.heroes.find(h=>h.id===e.sourceId),e);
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
      if(phoenix){
        unit.troops=phoenix.rule.effects.find(e=>e.handler==='equipmentPhoenixRevive').troops;
        unit.statuses=(unit.statuses??[]).filter(e=>e.type==='sijie');
        delete unit.deferredLoss;
        const buff=phoenix.rule.effects.find(e=>e.handler==='grantModifiers');
        applyEquipmentModifierGrant(s,unit,phoenix,buff);
        return false;
      }
      if(lamp){unit.troops=1;return true;}
      if(escape){unit.troops=1;deps.beginEquipmentEscape(s,unit,escape);return true;}
      return false;
    }
    function expireEquipmentLamp(s,unit){const transfers=[];applyCasualties(s,unit,unit.troops,transfers,{ignoreEquipment:true});settleWoundedTransfers(s,transfers);}
    function setCamp(s,id,camped){
      const a=s.armies.find(a=>a.id===id);
      if(s.ended||!a||a.yuanSummon||a.owner!==playerFaction(s)||a.troops<=0||a.withdrawal||a.fighting||a.progress>=1||typeof camped!=='boolean')return false;
      return changeArmyCamp(s,a,camped);
    }
    function changeArmyCamp(s,a,camped){
      if(s.ended||a.troops<=0||camped&&(a.withdrawal||a.fighting||a.progress>=1))return false;
      const entered=camped&&!a.camped;a.camped=camped;syncSkillStatuses(s,a);
      if(entered){const candidates=eventCandidates(s,a);const m=eventMemory(s,a,false,candidates);if(m)for(const r of candidates)if(r.rule.hook==='campEnter'&&eventEligible(s,a,r,{})&&commitSkillEvent(s,a,r,null,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;}
      return true;
    }
    function campGrainRate(a,s,supplyCity){const base=(a.troops+(a.wounded??0))*CONFIG.campGrainPerSoldier;if(!s)return base;const share=a.troops>0?(a.xiliangCavalry??0)/a.troops:0,discount=Math.min(.3,share*technologyUnitEffect(s,a.owner,'unitCampGrainReduction','xiliangCavalry'));return combinedSkillValue(s,[a,supplyCity??campSupplyCity(s,a)],'campSupply','campGrainCost',base)*(hasYouzhou(s,a.owner,'gs_supply')?.85:1)*(1-discount);}
    function campSupplyCity(s,a){
      // Start at the army's actual point on its road, not the map's display coordinates.
      const length=roadDistance(a.from,a.to,s),distance=new Map([[a.from,length*a.progress],[a.to,length*(1-a.progress)]]);
      const pending=new Set(s.cities.map(c=>c.id));
      while(pending.size){
        const id=[...pending].sort((x,y)=>(distance.get(x)??Infinity)-(distance.get(y)??Infinity)||x.localeCompare(y))[0];
        if(!distance.has(id))break;
        pending.delete(id);const c=city(s,id);if(c.owner===a.owner)return c;
        for(const next of pending)if(linked(id,next,s)){
          const d=distance.get(id)+roadDistance(id,next,s);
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
      if(isCity&&unit.troops>=cityCapacity(unit,s))return;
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
      const ratio=hasStatus(s,unit,'recuperate')?1.2:1,space=unit.defense!==undefined?Math.max(0,cityCapacity(unit,s)-unit.troops):Infinity;
      const healed=Math.min(unit.wounded,amount,space/ratio);
      if(healed<=0||yuanmenBlocks(s,unit))return 0;
      for(const [key,woundedKey] of specialistPairs){const count=(unit[woundedKey]??0)*healed/unit.wounded;unit[key]=(unit[key]??0)+count;unit[woundedKey]=Math.max(0,(unit[woundedKey]??0)-count);}
      unit.wounded=Math.max(0,unit.wounded-healed);unit.troops+=healed*ratio;deps.recordActiveHealing(s,unit,healed*ratio);return healed*ratio;
    }
    function validActiveSkill(origin){return exactKeys(origin,['heroId','skillId'])&&typeof origin.heroId==='string'&&typeof origin.skillId==='string'&&SKILLS.registry.bindings[origin.heroId]?.includes(origin.skillId)&&SKILLS.hasHook(SKILLS.registry.byId[origin.skillId],'cast');}
    function activeSkillLoss(s,unit,amount,origin,source=null){return EFFECTS.modify(amount,'damageTaken',[...skillEffects(s,unit,'loss',{opponent:source}),...(origin?skillEffects(s,unit,'skillDamage',{damageKind:'active',opponent:source}):[])]);}
    function troopLossHit(s,unit,amount,source=null,options={}){
      if(options.true===true)return {a:source,b:unit,reflectBypass:true,amount};
      const origin=source??(options.dot?momentumDotSource(s,options.activeSkill):null);
      const weiwu=origin&&options.activeSkill&&!options.dot?(namedStatus(s,origin,'weiwu')?.stacks??0):0;
      const outgoing=origin?EFFECTS.modify(amount*momentumDamageMultiplier(s,origin),'damageDealt',[...skillEffects(s,origin,'skillDamage',{damageKind:'active',opponent:unit}),...(weiwu?[{kind:'modifier',stat:'damageDealt',operation:'percent',value:weiwu*SKILLS.caowei.weiwuDamage}]:[])])*(hasStatus(s,unit,'shield')?skillValue(s,origin,'skillDamage','shieldTargetMultiplier',1,{damageKind:'active',opponent:unit}):1):amount;
      return {a:source,b:unit,activeSkill:options.activeSkill,dot:options.dot===true,...(options.armorSource?{armorSource:options.armorSource}:{}),amount:activeSkillLoss(s,unit,outgoing,options.activeSkill,source)*statusTaken(s,unit,true,source&&hasStatus(s,source,'pierce'))};
    }
    function dealTroopLoss(s,unit,amount,source=null,options={}){
      if(s.ended||![...s.cities,...s.armies].includes(unit)||!Number.isFinite(amount)||amount<0||options.activeSkill!==undefined&&!validActiveSkill(options.activeSkill))return false;
      settleHits(s,[troopLossHit(s,unit,amount,source,options)],null);return true;
    }
    function advanceStatuses(s,dt){
      for(const a of s.armies)if(a.hero==='s_zhang'&&a.feiRage){if(a.fighting&&a.fieldTarget&&a.progress<1)a.feiLastCombatAt=s.time;else if(s.time-(a.feiLastCombatAt??s.time)>=SKILLS.shenZhang.resetAfter){a.feiRage=0;delete a.feiLastCombatAt;}}
      for(const unit of [...s.cities,...s.armies])for(const e of unit.statuses||[]){
        if((e.startsAt??0)>s.time||!unit.statuses?.includes(e)||!e.type||e.negative&&immuneToNegative(s,unit,e.type,true))continue;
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
        if(e.type==='yehuo'){
          while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9){const origin=s.armies.find(a=>a.id===e.sourceUnitId&&a.hero==='s_lumeng'),source=origin&&origin.troops>0&&origin.fighting&&origin.fieldTarget&&sameBattle(s,origin,unit)?origin:null;const intelligence=source?Math.max(0,armyCombatStats(s,source).intelligence):e.yehuoIntelligence,multiplier=source&&hasStatus(s,source,'misorder')?1:SKILLS.shenLumeng.markMultiplier;if(unit.troops>0)dealTroopLoss(s,unit,intelligence*SKILLS.shenLumeng.markRatio*multiplier*e.stacks,source??null);e.nextPulse+=SKILLS.shenLumeng.markInterval;}continue;
        }
        if(e.type==='huwei'){
          while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9){const source=s.armies.find(a=>a.id===e.sourceUnitId&&a.hero==='s_zhang');const might=source?Math.max(0,armyCombatStats(s,source).might):e.huweiMight;dealTroopLoss(s,unit,might*SKILLS.shenZhang.markRatio*e.stacks,source??null,{dot:true});e.nextPulse+=SKILLS.shenZhang.markInterval;}continue;
        }
        const interval=1;
        if(!['starvation','poison','burn','lastStand'].includes(e.type))continue;
        while(e.nextPulse<=Math.min(s.time,e.expiresAt)+1e-9){
          if(e.type==='lastStand')changeMorale(s,unit,2);
          if(e.type==='starvation'){unit.morale=Math.max(moraleFloor(s,unit),(unit.morale??100)-moraleLossRate(s,unit));advanceMoraleThresholds(s,unit);}
          if(e.type==='poison'||e.type==='burn')dealTroopLoss(s,unit,unit.troops*(e.type==='poison'?.02:e.burnRate),null,{dot:true,activeSkill:e.activeSkill,armorSource:s.armies.find(a=>a.id===e.sourceUnitId)});
          e.nextPulse+=interval;
        }
      }
    }
    function choiceDefinition(e){const g=e?.skillChoice;return g?SKILLS.registry.byId[g.skillId]?.effects.find(x=>x.handler==='castChoice')?.choices.find(c=>c.id===g.choiceId):null;}
    // Existing saves keep the effects that were applied before these skills were rebalanced.
    const legacyModifierGrants={
      'zhou.huoji:cast':[[{hook:'damage',stat:'damageDealt',operation:'percent',value:-.3}]],
      'huaxiong.guanqianchengwei:contact':[[{hook:'damage',stat:'damageDealt',operation:'percent',value:.2}],[{hook:'damage',stat:'damageDealt',operation:'percent',value:.3}],[{hook:'damage',stat:'damageDealt',operation:'percent',value:.35}]],
      'huaxiong.guanqianchengwei:fallback':[[{hook:'damage',stat:'damageDealt',operation:'percent',value:.1}],[{hook:'damage',stat:'damageDealt',operation:'percent',value:.15}]],
      'xuchu.luoyi:cast':[[
        {hook:'damage',stat:'damageDealt',operation:'percent',value:.25},
        {hook:'damage',stat:'criticalChance',operation:'add',value:.4},
        {hook:'damage',stat:'damageTaken',operation:'percent',value:.15}
      ],[
        {hook:'damage',stat:'damageDealt',operation:'percent',value:.25},
        {hook:'damage',stat:'criticalChance',operation:'add',value:.4},
        {hook:'damage',stat:'criticalDamage',operation:'add',value:.3},
        {hook:'damage',stat:'damageTaken',operation:'percent',value:.25}
      ],[
        {hook:'damage',stat:'damageDealt',operation:'percent',value:.25},
        {hook:'damage',stat:'criticalChance',operation:'add',value:.5},
        {hook:'damage',stat:'criticalDamage',operation:'add',value:.4},
        {hook:'damage',stat:'damageTaken',operation:'percent',value:.25}
      ],[
        {hook:'damage',stat:'damageDealt',operation:'percent',value:.25},
        {hook:'damage',stat:'criticalChance',operation:'add',value:.5},
        {hook:'damage',stat:'criticalDamage',operation:'add',value:.4},
        {hook:'damage',stat:'damageTaken',operation:'percent',value:.2}
      ]]
    };
    function validStatus(e,s){
      if(e?.type==='misorder'){
        const form=SKILLS.jiufaZhonghui;
        if(e.sourceHeroId!==form.hero||e.activeSkill?.heroId!==form.hero||e.activeSkill?.skillId!==form.active||e.until!==undefined||e.startsAt!==undefined||
          e.expiresAt>s.time+form.primary.duration||!s.heroes.some(h=>h.id===form.hero&&h.jiufaZhonghui))return false;
      }
      if(e?.castLockedUntil!==undefined&&(e.type!=='misorder'||!Number.isFinite(e.castLockedUntil)||
        e.castLockedUntil<0||e.castLockedUntil>e.expiresAt||e.castLockedUntil>s.time+SKILLS.jiufaZhonghui.primary.lock))return false;
      if(e?.type==='tigerMark'&&!e.equipmentGrant)return false;
      if(e?.type==='yuanmen'&&(!e.negative||e.sourceHeroId!=='s_lvbu'||typeof e.sourceUnitId!=='string'||e.until!==undefined||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>8||e.expiresAt>s.time+15))return false;
      if(e?.type==='huwei'&&(!e.negative||e.sourceHeroId!=='s_zhang'||typeof e.sourceUnitId!=='string'||!/^a[1-9][0-9]*$/.test(e.sourceUnitId)||Number(e.sourceUnitId.slice(1))>=s.nextArmy||s.armies.some(a=>a.id===e.sourceUnitId&&a.hero!=='s_zhang')||e.until!==undefined||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>SKILLS.shenZhang.markMax||e.expiresAt>s.time+SKILLS.shenZhang.markDuration||e.nextPulse>s.time+SKILLS.shenZhang.markInterval||!Number.isFinite(e.huweiMight)||e.huweiMight<0||e.huweiMight>10000))return false;
      if(e?.type==='yehuo'&&(!e.negative||e.sourceHeroId!=='s_lumeng'||typeof e.sourceUnitId!=='string'||!/^a[1-9][0-9]*$/.test(e.sourceUnitId)||Number(e.sourceUnitId.slice(1))>=s.nextArmy||s.armies.some(a=>a.id===e.sourceUnitId&&a.hero!=='s_lumeng')||e.until!==undefined||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>SKILLS.shenLumeng.markMax||e.expiresAt>s.time+SKILLS.shenLumeng.markDuration||e.nextPulse>s.time+SKILLS.shenLumeng.markInterval||!Number.isFinite(e.yehuoIntelligence)||e.yehuoIntelligence<0))return false;
      if(e?.yehuoIntelligence!==undefined&&e.type!=='yehuo')return false;
      if(e?.huweiMight!==undefined&&e.type!=='huwei')return false;
      if(['weiwu','caoSteal'].includes(e?.type)){
        const source=s.armies.find(a=>a.id===e.sourceUnitId),form=SKILLS.caowei;
        if(e.sourceHeroId!=='s_cao'||typeof e.sourceUnitId!=='string'||!/^a[1-9][0-9]*$/.test(e.sourceUnitId)||Number(e.sourceUnitId.slice(1))>=s.nextArmy||source&&source.hero!=='s_cao'||e.until!==undefined||e.startsAt!==undefined||e.expiresAt>s.time+(e.type==='weiwu'?form.weiwuDuration:form.stealDuration))return false;
        if(e.type==='weiwu'&&(e.negative||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>form.weiwuMax))return false;
        if(e.type==='caoSteal'&&(!e.negative||![e.stealCommand,e.stealIntelligence].every(n=>Number.isFinite(n)&&n>=0&&n<=10000)))return false;
      }
      if((e?.stealCommand!==undefined||e?.stealIntelligence!==undefined)&&e.type!=='caoSteal')return false;
      if(['sijie','sijieGuard','huace','moushi'].includes(e?.type)){
        const form=SKILLS.baimen,duration=e.type==='sijie'?form.sijieDuration:e.type==='sijieGuard'?form.sijieGuardDuration:e.type==='huace'?form.huaceDuration:form.moushiDuration;
        const source=s.armies.find(a=>a.id===e.sourceUnitId);
        if(e.negative||e.sourceHeroId!=='s_chengong'||typeof e.sourceUnitId!=='string'||!/^a[1-9][0-9]*$/.test(e.sourceUnitId)||Number(e.sourceUnitId.slice(1))>=s.nextArmy||source&&!chengongSource(source)||e.until!==undefined||e.startsAt!==undefined||e.expiresAt>s.time+duration)return false;
        if(e.type==='sijie'&&(!Number.isFinite(e.sijieTroops)||e.sijieTroops<=0))return false;
        if(e.type==='moushi'&&(!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>form.moushiMax))return false;
      }
      if(e?.sijieTroops!==undefined&&e.type!=='sijie'||e?.nextCooldown!==undefined)return false;
      if(['bladeYang','bladeYin'].includes(e?.type)&&!e.bladeSealGrant)return false;
      let originalExpiry=e?.expiresAt;
      if(e?.hanguangExtensions!==undefined){if(!Array.isArray(e.hanguangExtensions)||!e.hanguangExtensions.length||e.hanguangExtensions.length>128||!['confusion','panic','starvation','weakness','intimidation'].includes(e.type)||e.until!==undefined)return false;let end=null,lastAt=0;for(const h of e.hanguangExtensions){if(!exactKeys(h,['heroId','at','before'])||!knownStatusHero(s,h.heroId)||!Number.isFinite(h.at)||h.at<lastAt||h.at>s.time||!Number.isFinite(h.before)||h.before<=h.at||end!==null&&h.before!==end)return false;if(end===null)originalExpiry=h.before;end=h.before+(h.before-h.at);if(!Number.isFinite(end))return false;lastAt=h.at;}if(end!==e.expiresAt)return false;}
      if(e?.burnExtensions!==undefined){if(!Array.isArray(e.burnExtensions)||!e.burnExtensions.length||e.burnExtensions.length>128||e.type!=='burn'||e.until!==undefined)return false;let end=null,lastAt=0;for(const h of e.burnExtensions){if(!exactKeys(h,['heroId','at','before',...(h.amount!==undefined?['amount']:[])])||h.amount!==undefined&&h.amount!==3||!knownStatusHero(s,h.heroId)||!Number.isFinite(h.at)||h.at<lastAt||h.at>s.time||!Number.isFinite(h.before)||h.before<=h.at||end!==null&&h.before!==end)return false;if(end===null)originalExpiry=h.before;end=h.before+(h.amount??5);lastAt=h.at;}if(end!==e.expiresAt)return false;}
      if(e?.equipmentGrant!==undefined){
        const g=e.equipmentGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId)??equipmentEventRule(s,e.sourceHeroId,g),effect=rule?.effects.find(x=>x.handler==='grantStatus'&&x.status===e.type||x.handler==='grantModifiers'&&e.type===undefined||x.handler==='grantEquipmentShield'&&e.type==='shield'||x.handler==='grantSortieStatus'&&x.status===e.type),isModifier=effect?.handler==='grantModifiers',isShield=effect?.handler==='grantEquipmentShield',m=effect?.modifiers?.[0];
        if(!exactKeys(g,['equipmentId','skillId','ruleId','at',...(isShield&&effect.shieldRatio?['shieldBasis']:[])])||e.source!=='equipment'||!Number.isFinite(g.at)||g.at<0||g.at>s.time||!equipmentGrantValid(s,e.sourceHeroId,g)||!effect||effect.target==='self'&&e.negative||effect.target==='target'&&!e.negative||e.skillGrant!==undefined||e.id!==equipmentStatusId(isModifier?'modifier':e.type,e.sourceHeroId,g))return false;
        // Retain the duration and strength of effects already applied in older saves.
        const legacySiegeStatus=g.equipmentId==='weapon_金火罐炮'&&rule.hook==='battleEnter'&&
          effect.target==='target'&&['siege_weakness','siege_vulnerable'].includes(g.ruleId);
        const legacyArmorWard=isModifier&&g.equipmentId==='treasure_八宝夜明铠'&&rule.trigger?.armorWard&&originalExpiry===g.at+10;
        const maxDuration=legacySiegeStatus?Math.max(20,effect.duration):legacyArmorWard?10:effect.duration;
        const phoenixModifier=isModifier&&rule.trigger?.phoenixRevive;
        let validModifiers=true;
        if(isModifier){
          const actual=JSON.stringify(e.modifiers),expected=equipmentModifierRows(effect);
          validModifiers=actual===JSON.stringify(expected)
            ||(g.equipmentId==='treasure_青龙宝玉'&&rule.trigger?.dragonMight&&[.10,.15].some(value=>actual===JSON.stringify(equipmentModifierRows(effect,value))))
            ||(phoenixModifier&&g.equipmentId==='treasure_凤凰羽衣'&&legacyPhoenixGrants.includes(actual));
        }
        const rescueModifier=isModifier&&rule.trigger?.rescueLamp;
        if(phoenixModifier||rescueModifier){
          const row=s.armies.find(a=>a.id===e.sourceUnitId)?.skillEvents?.rules.find(row=>
            row.heroId===e.sourceHeroId&&row.skillId===g.skillId&&row.ruleId===g.ruleId&&row.equipmentId===g.equipmentId);
          if(!row?.sortieUsed||rescueModifier&&row.lampUntil!==0)return false;
        }
        const protectionModifier=isModifier&&(rule.trigger?.armorWard||phoenixModifier||rescueModifier);
        if(effect.handler==='grantSortieStatus'){if(rule.hook!=='departure'||effect.status!=='stealth'||effect.target!=='self'||e.until!=='sortieEnd'||e.expiresAt!==Number.MAX_SAFE_INTEGER||e.negative)return false;}else if(isShield){const dynamic=effect.shieldRatio!==undefined,max=dynamic?Math.min(effect.shieldCap??Infinity,g.shieldBasis*effect.shieldRatio+effect.shieldBonus):effect.shield,firstField=rule.hook==='battleEnter'&&rule.trigger?.once==='sortie'&&rule.scope==='commander'&&rule.when?.battle?.length===1&&rule.when.battle[0]==='field';if(dynamic?(!rule.trigger?.armorWard&&!rule.trigger?.armorDevour&&(rule.hook!=='condition'||rule.trigger?.once!=='sortie')||!Number.isFinite(g.shieldBasis)||g.shieldBasis<=0||rule.trigger?.armorDevour&&g.shieldBasis>effect.shieldCap):!firstField&&(rule.hook!=='combatTime'||rule.trigger?.resetAfter!==0))return false;if(e.until!=='sortieEnd'||e.expiresAt!==Number.MAX_SAFE_INTEGER||!Number.isFinite(e.shield)||e.shield<0||e.shield>max)return false;}
        else if(rule.trigger?.tigerWatch){if(!e.negative||effect.handler!=='grantStatus'||effect.status!=='tigerMark'||e.until!=='unitEnd'||e.expiresAt!==Number.MAX_SAFE_INTEGER||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>rule.trigger.tigerWatch.layers)return false;}
        else if(rule.trigger?.reflectControl){if(!e.negative||effect.handler!=='grantStatus'||effect.target!=='target'||!(['cowardice','vulnerable','weakness','confusion','panic','disarm'].includes(effect.status))||e.until!==undefined&&e.until!=='unitEnd'||e.until==='unitEnd'&&e.expiresAt!==Number.MAX_SAFE_INTEGER||e.until===undefined&&originalExpiry<=g.at)return false;}
        else if((!['battleEnter','condition'].includes(rule.hook)&&!(rule.hook==='afterDamage'&&rule.trigger?.fireSpread&&effect.status==='burn')&&!protectionModifier&&!(rule.trigger?.fireSplash&&effect.status==='burn'))||rule.trigger?.once!=='sortie'&&!protectionModifier&&!(rule.trigger?.fireSplash&&effect.status==='burn')&&!(rule.hook==='afterDamage'&&rule.trigger?.fireSpread&&effect.status==='burn')&&!(rule.hook==='battleEnter'&&rule.scope==='commander'&&rule.when?.battle?.length===1&&rule.when.battle[0]==='field'&&isModifier&&m.stat==='criticalDamage'&&m.operation==='add'&&Object.keys(rule.trigger??{}).length===0)&&!(rule.hook==='battleEnter'&&rule.when?.battle?.[0]==='siege'&&rule.when?.targetKind?.[0]==='city'&&effect.target==='target'&&['weakness','vulnerable'].includes(effect.status)&&Object.keys(rule.trigger??{}).length===0)||e.until!==undefined||originalExpiry<=g.at||originalExpiry>g.at+maxDuration||!e.negative&&originalExpiry!==g.at+effect.duration&&!legacyArmorWard||!validModifiers)return false;
      }else if(e?.bladeSealGrant!==undefined){const g=e.bladeSealGrant;if(!exactKeys(g,['equipmentId','heroId'])||e.source!=='equipment'||g.heroId!==e.sourceHeroId||!knownStatusHero(s,g.heroId)||g.equipmentId!==(e.type==='bladeYang'?'weapon_干将':e.type==='bladeYin'?'weapon_莫邪':null)||e.until!=='unitEnd'||!e.negative||!e.sourceUnitId)return false;}else if(e?.shadowGrant!==undefined){const g=e.shadowGrant;if(!exactKeys(g,['equipmentId','heroId','at'])||g.equipmentId!=='weapon_承影剑'||g.heroId!==e.sourceHeroId||!knownStatusHero(s,g.heroId)||!Number.isFinite(g.at)||g.at<0||g.at>s.time||e.source!=='equipment'||e.type!=='bladeShadow'||e.until!==undefined||e.expiresAt!==g.at+8||!Number.isInteger(e.stacks)||e.stacks<1||e.stacks>2||!e.sourceUnitId)return false;}else if(e?.openingGrant!==undefined){const g=e.openingGrant;if(!exactKeys(g,['equipmentId','heroId'])||g.equipmentId!=='weapon_含光剑'||g.heroId!==e.sourceHeroId||!knownStatusHero(s,g.heroId)||e.source!=='equipment'||e.type!=='bladeOpening'||e.until!=='unitEnd'||!e.sourceUnitId||!Number.isInteger(e.stacks)||e.stacks<0||e.stacks>3||!Number.isFinite(e.readyAt)||e.readyAt<0||e.readyAt>s.time+10)return false;}else if(e?.source!==undefined)return false;
      if(e?.type==='bladeShadow'&&!e.shadowGrant)return false;
      if(e?.type==='bladeOpening'&&!e.openingGrant)return false;
      if(e?.troopGuard!==undefined){const g=e.troopGuard,d=troopGuardDefinition(e);if(!exactKeys(g,['skillId','ruleId','at'])||!d||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!Number.isFinite(g.at)||g.at<0||e.expiresAt!==g.at+d.duration||e.negative||e.until!==undefined||e.id!=='effect:'+e.type)return false;}
      if(e?.castGrant!==undefined){const g=e.castGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId),grant=rule?.effects.find(x=>x.handler==='castStance')?.grants.find(x=>x.status===e.type);if(!exactKeys(g,['skillId','ruleId','at'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||rule?.hook!=='castResponse'||!grant||!Number.isFinite(g.at)||g.at<0||originalExpiry!==g.at+grant.duration||e.negative||e.skillGrant||e.until!==undefined)return false;}
      if(e?.battleGrant!==undefined){const g=e.battleGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!rule?.effects.some(x=>x.handler==='battlePackage')||e.type!=='shield'||e.until!=='sortieEnd')return false;}
      if(e?.sortieGrant!==undefined){const g=e.sortieGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||rule?.hook!=='departure'||!rule.effects.some(x=>x.handler==='grantSortieStatus'&&x.status===e.type)||e.until!=='sortieEnd')return false;}
      if(e?.bonusDamage!==undefined&&(!Number.isFinite(e.bonusDamage)||e.bonusDamage<=0||e.bonusDamage>1||e.type!=='reckless'||e.negative))return false;
  
      if(e?.skillChoiceDurationFactor!==undefined&&(!e.skillChoice||!Number.isFinite(e.skillChoiceDurationFactor)||e.skillChoiceDurationFactor<=0||e.skillChoiceDurationFactor>1))return false;
      if(e?.skillChoice!==undefined){const g=e.skillChoice,c=choiceDefinition(e);if(!exactKeys(g,['skillId','choiceId','appliedAt','owner'])||!c||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!factionsFor(s)[g.owner]||!Number.isFinite(g.appliedAt)||g.appliedAt<0||e.expiresAt!==g.appliedAt+c.duration*(e.skillChoiceDurationFactor??1)||e.id!=='choice:'+e.sourceHeroId+':'+g.skillId+':'+g.choiceId||e.negative!==!!c.production||e.type!==undefined||e.modifiers?.length!==0||(!c.guard&&!c.production&&!c.cityBranches))return false;}
      if(e?.activeSkill!==undefined&&(!e.type||!validActiveSkill(e.activeSkill)))return false;
      if(e?.until!==undefined&&(!['sortieEnd','unitEnd'].includes(e.until)||e.until==='unitEnd'&&!e.negative&&!residentEndGrant(e.skillGrant,e.type)||e.expiresAt!==Number.MAX_SAFE_INTEGER))return false;
      if(e?.skillModifier!==undefined){const g=e.skillModifier,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId),lists=rule?.effects.flatMap(x=>x.handler==='grantModifiers'?[{modifiers:x.modifiers,negative:x.negative===true}]:x.handler==='deputyIntercept'?[{modifiers:x.modifiers,negative:false}]:x.handler==='castPacket'?x.packets.filter(p=>p.modifiers):x.handler==='dispatchArmy'?[{modifiers:x.firstBattle.modifiers}]:x.handler==='councilStatuses'&&x.followUp?[{modifiers:x.followUp.modifiers}]:[])??[];if(!exactKeys(g,['skillId','ruleId'])||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||e.id!=='skill:'+(e.negative?'':e.sourceHeroId+':')+g.skillId+':'+g.ruleId||(!lists.some(p=>!!p.negative===e.negative&&JSON.stringify(p.modifiers.map(({stat,operation,value})=>({hook:stat==='siegeSupportDecline'?'production':'damage',stat,operation,value})))===JSON.stringify(e.modifiers))
        &&(e.negative||!legacyModifierGrants[g.skillId+':'+g.ruleId]?.some(modifiers=>JSON.stringify(modifiers)===JSON.stringify(e.modifiers)))))return false;}
      if(e?.startsAt!==undefined&&(!Number.isFinite(e.startsAt)||e.startsAt<0||e.startsAt>=e.expiresAt))return false;
      if(e?.skillGrant!==undefined){const g=e.skillGrant,rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);const pulse=rule?.effects.find(x=>x.handler==='grantAuraStatus'&&x.status===e.type);if(pulse?(!exactKeys(g,['skillId','ruleId','battleAt'])||!Number.isFinite(g.battleAt)||g.battleAt<0||typeof e.sourceUnitId!=='string'||e.until!==undefined||e.expiresAt<g.battleAt):(!exactKeys(g,['skillId','ruleId'])||!rule?.effects.some(x=>x.status===e.type&&(x.handler==='sustainStatus'||x.tether)||x.handler==='castStance'&&x.restStatus===e.type)))return false;if(!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||(residentEnemyGrant(e)||targetEnemyGrant(e)?!e.negative||e.until!=='unitEnd':e.negative)||e.id!==grantId(e.type,e.sourceHeroId,g.skillId,g.ruleId))return false;}
      if(e?.eventGrant!==undefined){const g=e.eventGrant,def=SKILLS.registry.byId[g?.skillId],rule=def?.rules.find(r=>r.id===g?.ruleId);
        const valley=rule?.effects.some(x=>x.handler==='valleyShield'&&x.status===e.type&&x.target==='self')&&rule.scope==='commander'&&e.until==='sortieEnd'&&e.type==='shield';
        if(!exactKeys(g,['skillId','ruleId','at'])||!Number.isFinite(g.at)||g.at<0||g.at>s.time||!e.sourceHeroId||!SKILLS.registry.bindings[e.sourceHeroId]?.includes(g.skillId)||!(valley||rule?.trigger?.opensWindow&&rule.effects.some(x=>x.handler==='grantStatus'&&x.status===e.type&&x.target==='self')))return false;
      }
      if(e?.type==='shield'&&(!Number.isFinite(e.shield)||!Number.isFinite(e.shieldUntil)||e.shieldUntil!==e.expiresAt))return false;
      if(e?.type==='chargeUp'&&(!Number.isFinite(e.idle)||e.idle>15))return false;
      if(e?.type==='fervor'&&(!Number.isInteger(e.stacks)||!Number.isFinite(e.idle)||!(e.targetId===null||typeof e.targetId==='string')))return false;
      if(['discern','battleSpirit'].includes(e?.type)&&!Number.isFinite(e.readyAt))return false;
      if(e?.councilHeroId!==undefined&&(typeof e.councilHeroId!=='string'||!CATALOGUE.byId[e.councilHeroId]))return false;
      if(e?.sourceUnitId!==undefined&&(typeof e.sourceUnitId!=='string'||!e.sourceUnitId.length))return false;
      if(e?.sourceHeroId!==undefined&&(typeof e.sourceHeroId!=='string'||!knownStatusHero(s,e.sourceHeroId)))return false;
      if(e?.targetId!==undefined&&e.targetId!==null&&(typeof e.targetId!=='string'||!e.targetId.length))return false;
      if(e?.type==='taunt'&&(typeof e.targetId!=='string'||!e.targetId.length))return false;
      if(e?.stacks!==undefined&&(!Number.isInteger(e.stacks)||e.stacks<0||e.stacks>(e.type==='yuanmen'?8:5)))return false;
      for(const key of ['idle','recovery','stationary','shield','shieldUntil','readyAt','damageUntil'])if(e?.[key]!==undefined&&(!Number.isFinite(e[key])||e[key]<0))return false;
      if(e?.attackCount!==undefined&&(!Number.isSafeInteger(e.attackCount)||e.attackCount<0))return false;
      if(e?.fortified!==undefined&&typeof e.fortified!=='boolean')return false;
      if(e?.recovery!==undefined&&e.recovery>=1)return false;
      if(e?.type!==undefined){const d=Object.hasOwn(EFFECTS.statusDefinitions,e.type)?EFFECTS.statusDefinitions[e.type]:null;if(e.pulseProgress!==undefined&&(!Number.isFinite(e.pulseProgress)||e.pulseProgress<0||e.pulseProgress>=1)||e.lastUpdate!==undefined&&(!Number.isFinite(e.lastUpdate)||e.lastUpdate<0))return false;if(!d||e.id!==(e.equipmentGrant?equipmentStatusId(e.type,e.sourceHeroId,e.equipmentGrant):e.skillGrant?grantId(e.type,e.sourceHeroId,e.skillGrant.skillId,e.skillGrant.ruleId):'effect:'+e.type)||e.negative!==d.negative||!Number.isFinite(e.nextPulse)||e.nextPulse<0||!Number.isFinite(e.burnRate)||e.burnRate<0||e.burnRate>.032||e.modifiers?.length!==0)return false;}return e&&typeof e.id==='string'&&e.id.length>0&&typeof e.negative==='boolean'&&Number.isFinite(e.expiresAt)&&e.expiresAt>=0&&Array.isArray(e.modifiers)&&e.modifiers.every(m=>m&&(['movement','damage','production'].includes(m.hook)||['loss','skillDamage'].includes(m.hook)&&e.equipmentGrant)&&SKILLS.stats.includes(m.stat)&&['add','percent'].includes(m.operation)&&Number.isFinite(m.value));}
    function roadSeparation(a,b){return Math.abs(a.progress-(a.from===b.from?b.progress:1-b.progress));}
    function rejectNegativeStatus(s,unit,status,reflected=false){
      if(status.negative&&immuneToNegative(s,unit,status.type,true))return true;
      if(status.negative&&!reflected&&unit.defense===undefined&&unit.fighting&&unit.fieldTarget&&['cowardice','vulnerable','weakness','confusion','panic','disarm'].includes(status.type)){
        const source=[...s.armies,...s.cities].find(x=>x.id===status.sourceUnitId);
        if(!source||unitHostile(s,unit,source)){
          const all=eventCandidates(s,unit),rules=all.filter(r=>r.rule.trigger.reflectControl),m=rules.length&&eventMemory(s,unit,false,all);
          if(m)for(const r of rules){const row=eventRow(m,r);if(row.battleUsed||!eventEligible(s,unit,r,{opponent:source,battle:'field'}))continue;row.battleUsed=true;m.active=true;m.idle=0;
            if(source&&source.troops>0)applyNamedStatus(s,source,status.type,status.expiresAt-s.time,unit,{sourceHeroId:r.heroId,equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time},reflected:true,...(status.until==='unitEnd'?{until:'unitEnd'}:{})});return true;
          }
        }
      }
      if(status.negative&&!reflected&&hasStatus(s,unit,'counterScheme')){
        if(status.type==='yuanmen'||status.type==='caoSteal'||status.type==='huwei'||status.type==='yehuo')return true;
        const target=s.armies.filter(a=>a!==unit&&a.troops>0&&unitHostile(s,unit,a)&&battleTerrain(unit,a,s)).sort((a,b)=>roadSeparation(unit,a)-roadSeparation(unit,b)||a.id.localeCompare(b.id))[0];
        if(target){const reflectedStatus={...status,sourceUnitId:residentEnemyGrant(status)?status.sourceUnitId:unit.id,...(status.type==='taunt'?{targetId:unit.id}:{})};if(status.equipmentGrant){delete reflectedStatus.equipmentGrant;delete reflectedStatus.source;delete reflectedStatus.sourceHeroId;reflectedStatus.id='effect:'+status.type;}applyStatus(s,target,reflectedStatus,true);}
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
      if(!next.until){
        const source=next.sourceUnitId?[...s.armies,...s.cities].find(u=>u.id===next.sourceUnitId):null;
        const rebelSource=source?.jiufaCoupWave!==undefined,rebelTarget=unit.jiufaCoupWave!==undefined;
        const enemy=!!source&&(rebelSource!==rebelTarget?(rebelSource?unit.owner:source.owner)==='wei':!!source.owner&&!!unit.owner&&!allied(s,source.owner,unit.owner));
        if(next.negative&&next.type||enemy){
          const start=Math.max(s.time,next.startsAt??s.time),factor=Math.max(0,Math.min(1,skillValue(s,unit,'status','statusDurationFactor',1,{statusType:next.type,statusSourceEnemy:Number(enemy)})));
          next.expiresAt=start+(next.expiresAt-start)*factor;if(next.expiresAt<=start)return false;
          if(next.skillChoice&&factor!==1)next.skillChoiceDurationFactor=factor;
          if(next.castLockedUntil!==undefined)next.castLockedUntil=Math.min(next.castLockedUntil,next.expiresAt);
        }
      }
      const livePrevious=previous?.expiresAt>s.time?previous:null;
      if(next.type==='shield'&&next.shield>0&&next.shield>(livePrevious?.shield??0)&&yuanmenBlocks(s,unit))return false;
      if(next.type==='fortify'&&next.shield>0&&!livePrevious&&yuanmenBlocks(s,unit))next.shield=0;
      // Refresh duration without resetting one-shot shields or cooldowns.
      if(previous&&previous.expiresAt>s.time)for(const key of ['idle','recovery','stationary','shield','shieldUntil','fortified','readyAt','attackCount','stacks','targetId'])if(previous[key]!==undefined&&!(key==='stacks'&&status.type==='bladeShadow'))next[key]=previous[key];
      if(status.type==='momentum'&&previous&&previous.expiresAt>s.time&&previous.damageUntil!==undefined)next.damageUntil=previous.damageUntil;
      if(status.type==='endurance'&&previous&&previous.expiresAt>s.time)for(const debt of unit.deferredLoss||[])if(debt.start>=s.time&&debt.paid===0){debt.start=next.expiresAt;debt.end=next.expiresAt+5;}
      if(status.type==='healing'&&previous&&previous.expiresAt>s.time){next.pulseProgress=previous.pulseProgress;next.lastUpdate=previous.lastUpdate;}
      if(status.type==='taunt')next.targetId=status.targetId;
      if(status.type==='shield'&&previous&&previous.expiresAt>s.time){
        next.shield=Math.max(previous.shield??0,status.shield);
        if((previous.shield??0)>status.shield&&next.equipmentGrant?.shieldBasis!==undefined&&previous.equipmentGrant?.shieldBasis!==undefined)next.equipmentGrant.shieldBasis=previous.equipmentGrant.shieldBasis;
      }
      if(status.type==='shield')next.shieldUntil=next.expiresAt;
      if(status.type==='fortify')next.shieldUntil=next.expiresAt;
      unit.statuses=[...(unit.statuses||[]).filter(e=>e.id!==status.id),next];
      if(next.negative&&!reflected)deps.recordActiveNegative?.(s,unit,next,false);
      if(unit.defense!==undefined)clampCityDurability(s,unit);
      if(status.type==='intimidation'&&unit.morale>90)unit.morale=90;
      return true;
    }
    return {isArmyVisible, statusEntries, statusNames, residentEndGrant, applyNamedStatus, applyYehuo, yehuoStacks, lumengReact, addWeiwu, stealCaoStats, addSijie, addHuace, addMoushi, applyYuanmenMark, yuanmenStacks, huweiStacks, consumeYuanmen, applyEquipmentModifierGrant, isMountain, namedStatus, isExternalHelp, changeMorale, preparedStrikes, resolvePreparedInjury, combatHit, updateFortify, absorbShield, selfStatus, advanceRecovery, moraleLossRate, combatMoraleLossRate, yellowSiegeFactor, publicSupportBaseRate, publicSupportRate, changePublicSupport, changeNaturalPublicSupport, canAttack, statusTaken, nearbyArmies, sameBattle, deferDamage, advanceDeferredLoss, normalHitPackets, settleHits, rewardBattleDeaths, settleWoundedTransfers, roadPointCity, sameRoadPoint, woundedTransportEffect, planWoundedRoute, createWoundedTransport, transportIntercepted, advanceWoundedTransports, validateWoundedTransports, applyCasualties, expireEquipmentLamp, setCamp, changeArmyCamp, campGrainRate, campSupplyCity, campSupply, consumeCampGrain, advanceRest, healingSpeed, healWounded, validActiveSkill, activeSkillLoss, troopLossHit, dealTroopLoss, advanceStatuses, choiceDefinition, validStatus, roadSeparation, rejectNegativeStatus, applyStatus};
  }
  if(typeof module!=='undefined')module.exports=EngineBattleEvents;
  root.EngineBattleEvents=EngineBattleEvents;
})(typeof globalThis!=='undefined'?globalThis:this);
