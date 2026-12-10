// 技能战斗事件运行时（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 EngineSkillEvents(deps) 注入共享辅助函数与常量；
// tickEventCandidates 与 tickHeroesByOwner 由引擎以运行期 getter 提供，
// tick 缓存的创建与清空仍留在 engine.js。返回的名字就是引擎重新绑定的同名绑定。
(function (root) {
  'use strict';
  function EngineSkillEvents(deps) {
    const {EFFECTS, SKILLS, WORLD, ENGINE_MAP, equipmentHasEventGrants, equipmentEventGrants, equipmentEventRule, advanceCombatGrowth, applyModifierGrant, applyEquipmentModifierGrant, applyNamedStatus,
      applySortieStatus, applyValley, armyCombatStats, auraPulseEffect, battleReductionRecipients, battleTerrain, allied,
      besiegers, changeMorale, city, cityMaxDurability, cleanupTroopGuards, combatOpponent, combatPairStats, combatRandom, dealTroopLoss,
      dispatchCouncilHit, dispatchCouncilTask, eventObject, exactKeys, factionsFor, grantRally, grantValleyShield, healWounded,
      heroEffectiveCommand, hookContextFields, isIsolated, localHeroes, namedStatus,
      recordDiplomacyVictory, recordRescueDefeat, recordLongyouVictory, residentEnemyGrant, targetEnemyGrant, resolvePreparedInjury, sameBattle,
      skillContext, skillCooldownDuration, skillFacts, sortieHeroStats, statusAvailable,
      syncSkillStatuses, troopLossHit, unitHostile, valleyStacksOf, applyYuanmenMark, addSijie, addHuace, addWeiwu}=deps;
  const eventKey=r=>JSON.stringify([r.heroId,r.skillId,r.ruleId,...(r.equipmentId?[r.equipmentId]:[])]);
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
  function computeEventCandidates(s,u){
    const {sources,context}=skillContext(s,u,'status',{},true,false,'event'),rows=[];
    for(const source of sources){if(source.owner!==u.owner)continue;
      for(const row of eventRulesFor(source.id))if((!source.nativeSkillIds||source.nativeSkillIds.includes(row.skillId))&&EFFECTS.eligibleRule(row.scan,source,context))rows.push({heroId:source.id,skillId:row.skillId,ruleId:row.rule.id,def:row.def,rule:row.rule});
      for(const grant of source.equipmentSkills??[]){
        if(SKILLS.registry.bindings[source.id]?.includes(grant.skillId))continue;
        const def=SKILLS.registry.byId[grant.skillId];
        for(const rule of def.rules)if(rule.hook==='battleEnter'){
          const scan={...rule,condition:undefined,when:rule.when?Object.fromEntries(Object.entries(rule.when).filter(([k])=>['role','unitKind'].includes(k))):undefined};
          if(EFFECTS.eligibleRule(scan,source,context))rows.push({heroId:source.id,skillId:grant.skillId,ruleId:rule.id,def,rule,equipmentId:grant.equipmentId});
        }
      }
      for(const grant of source.equipmentEvents??[]){
        const rule=grant.rule,scan={...rule,condition:undefined,when:rule.when?Object.fromEntries(Object.entries(rule.when).filter(([k])=>['role','unitKind'].includes(k))):undefined};
        if(EFFECTS.eligibleRule(scan,source,context))rows.push({heroId:source.id,skillId:grant.skillId,ruleId:rule.id,def:grant.def,rule,equipmentId:grant.equipmentId});
      }
    }return rows;
  }
  // Event rows read only source roles, so a unit's row set is stable until its owner,
  // commander, governor, deputies or stationed heroes change.
  function eventCandidateSignature(s,u){
    const residents=localHeroes(s,u);let commander=u.hero;
    if(residents.length){let bestId=null,bestCommand=-Infinity;for(const h of residents){const command=heroEffectiveCommand(h);if(bestId===null||command>bestCommand){bestId=h.id;bestCommand=command;}}commander=bestId;}
    let residentIds='';for(const h of residents)residentIds+=(residentIds?',':'')+h.id;
    // Council roles exist only on armies. Use the tick's faction pool where
    // available, while checking current ownership after any mid-tick changes.
    const councilIds=[];
    if(u.defense===undefined)for(const h of deps.tickHeroesByOwner?.get(u.owner)??s.heroes)if(h.owner===u.owner&&(h.councilArmy===u.id||h.councilArmies?.includes(u.id)))councilIds.push(h.id);
    const equipment=equipmentHasEventGrants?poolEquipment(s,u.owner):'';
    const rebel=commander===SKILLS.jiufaZhonghui.hero&&(deps.tickHeroesByOwner?.get(u.owner)??s.heroes).some(h=>h.id===commander&&h.jiufaZhonghui);
    return (u.owner??'')+'|'+(commander??'')+'|'+(u.governor??'')+'|'+(u.deputies?.join(',')??'')+'|'+residentIds+'|'+councilIds.sort().join(',')+'|'+equipment+'|'+Number(rebel);
  }
  function poolEquipment(s,owner){return JSON.stringify(s.heroes.filter(h=>h.owner===owner&&h.equipment).flatMap(h=>equipmentEventGrants(h).map(g=>[h.id,g.equipmentId,g.skillId])));}
  function eventCandidates(s,u){
    const pool=deps.tickHeroesByOwner?.get(u.owner)??s.heroes;
    if(!pool.some(h=>h.owner===u.owner&&(eventHeroIds.has(h.id)||equipmentEventGrants(h).length)))return [];
    if(!deps.tickEventCandidates)return computeEventCandidates(s,u);
    const signature=eventCandidateSignature(s,u),hit=deps.tickEventCandidates.get(u);
    if(hit&&hit.signature===signature)return hit.rows;
    const rows=computeEventCandidates(s,u);deps.tickEventCandidates.set(u,{signature,rows});return rows;
  }
  function unitFighting(s,u){return u.defense!==undefined?s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===u.id&&!a.fieldTarget&&unitHostile(s,a,u)):!!u.fighting;}
  function eventMemory(s,u,migrate=false,candidates=null){
    candidates??=eventCandidates(s,u);
    if(!candidates.length||u.troops<=0){delete u.skillEvents;return null;}
    let m=u.skillEvents;
    if(!m||m.owner!==u.owner){
      m={version:1,owner:u.owner,active:migrate&&unitFighting(s,u),idle:0,rules:[]};
      if(!candidates.every(r=>r.rule.hook==='officerInjured'&&!r.rule.trigger.once&&!r.rule.trigger.cooldown))u.skillEvents=m;
    }
    const keys=new Set(candidates.map(eventKey));m.rules=m.rules.filter(r=>keys.has(eventKey(r)));
    // Migration of an in-progress battle must not award its once-per-battle rule again.
    const battleOpen=migrate&&m.idle<5&&(unitFighting(s,u)||m.active);
    for(const r of candidates)if(!m.rules.some(x=>eventKey(x)===eventKey(r))){const initialContact=r.rule.trigger.firstContact&&migrate&&u.fighting?combatOpponent(s,u):null;m.rules.push({heroId:r.heroId,skillId:r.skillId,ruleId:r.ruleId,...(r.equipmentId?{source:'equipment',equipmentId:r.equipmentId}:{}),clock:initialContact?1:r.rule.hook==='combatThreshold'&&migrate&&u.fighting?r.rule.trigger.after:0,windowUntil:0,consumed:migrate&&(['cityThreshold','moraleThreshold'].includes(r.rule.hook)?EFFECTS.matchesCondition(r.rule.condition,skillFacts(s,u,r.rule.hook,{})):r.rule.hook==='combatThreshold'&&!!u.fighting),...(r.rule.trigger.rearmAfter?{entryUsed:migrate,entryIdle:0}:{}),...(r.rule.trigger.once==='sortie'||r.rule.trigger.firstAttack?{sortieUsed:migrate}:{}),...(r.rule.trigger.once==='battle'?{battleUsed:battleOpen}:{}),...(r.rule.trigger.marchPreparation?{marchClock:0,marchReady:false}:{}),...(r.rule.trigger.rescueLamp?{lampUntil:0,lampPresent:[]}:{}),...(r.rule.trigger.dragonRage?{dragonStacks:0,dragonPending:false}:{}),...(r.rule.trigger.armorWard?{wardStacks:0,wardReadyAt:0}:{}),...(r.rule.trigger.armorDevour?{devour:0,devourClock:0}:{}),...(r.rule.trigger.fireSplash?{splashReadyAt:0}:{}),...(r.rule.trigger.fireSpread?{spreadReadyAt:0}:{}),...(r.rule.trigger.bladeSeal?{sealReadyAt:0}:{}),...(r.rule.trigger.battleCharge?{chargeStacks:0}:{}),...(r.rule.trigger.battleFury?{furyStart:null,furyMinimum:null}:{}),...(r.rule.trigger.afterLoss?{lossStarted:false}:{}),...(r.rule.trigger.sameTarget?{timedTarget:null,targetIdle:0}:{}),...(r.rule.effects[0]?.handler==='combatModifiers'?{stacks:0}:{}),...(r.rule.trigger.everyAttacks||r.rule.trigger.everyHits?{attackCount:0,...(r.rule.trigger.resetOnTargetChange?{attackTarget:null}:{})}:{}),...(r.rule.hook==='combatTarget'||r.rule.trigger.perTarget?{targets:initialContact?[[initialContact.id,initialContact.owner]]:[]}:{}),...(r.rule.trigger.unengagedTarget?{openingTargets:[]}:{}),...(r.rule.hook==='reinforce'?{arrivalSite:migrate&&u.progress>=1?[u.to,u.owner]:null}:{}),...(r.rule.effects.some(e=>e.handler==='battlePackage')?{battleBuff:false}:{})});}
    return m;
  }
  function advanceEquipmentMarch(s,u,seconds,terrain){
    const ids=[u.hero,...(u.deputies??[])],pool=deps.tickHeroesByOwner?.get(u.owner)??s.heroes;
    if(!ids.some(id=>{const h=pool.find(x=>x.id===id&&x.owner===u.owner);return h?.equipment&&equipmentEventGrants(h).some(g=>g.rule?.trigger?.marchPreparation);} ))return;
    const all=eventCandidates(s,u),rows=all.filter(r=>r.rule.trigger.marchPreparation),m=eventMemory(s,u,false,all);if(!m)return;
    for(const r of rows){const t=r.rule.trigger,row=eventRow(m,r);if(row.sortieUsed)continue;
      if(t.marchPreparation==='mountain'&&!['mountain','gorge'].includes(terrain)){row.marchClock=0;row.marchReady=false;continue;}
      if(row.marchReady)continue;
      row.marchClock=seconds>0?Math.min(t.marchSeconds,row.marchClock+seconds):0;
      if(row.marchClock>=t.marchSeconds-1e-9){row.marchClock=t.marchSeconds;row.marchReady=true;}
    }
  }
  function advanceEquipmentLamps(s){
    for(const u of s.armies)for(const row of u.skillEvents?.rules??[])if(row.lampUntil>0&&row.lampUntil<=s.time){row.lampUntil=0;row.lampPresent=[];if(u.troops>0)deps.expireEquipmentLamp(s,u);}
  }
  function advanceCityThresholds(s,c){advanceUnitThresholds(s,c,'cityThreshold');}
  function advanceEquipmentThresholds(s,u){
    const ids=[u.hero,...(u.deputies??[])],pool=deps.tickHeroesByOwner?.get(u.owner)??s.heroes;
    if(!ids.some(id=>{const h=pool.find(x=>x.id===id&&x.owner===u.owner);return h?.equipment&&equipmentEventGrants(h).some(g=>g.rule?.hook==='condition'&&g.rule.effects.some(e=>e.shieldRatio!==undefined||e.handler==='healWounded'||e.equipmentThreshold===true));}))return;
    const all=eventCandidates(s,u),rows=all.filter(r=>r.equipmentId&&r.rule.hook==='condition'&&r.rule.effects.some(e=>e.shieldRatio!==undefined||e.handler==='healWounded'||e.equipmentThreshold===true));
    if(!rows.length)return;const m=eventMemory(s,u,false,all);if(!m)return;
    for(const r of rows)if(eventEligible(s,u,r,{})&&commitSkillEvent(s,u,r,null,m))eventRow(m,r).sortieUsed=true;
  }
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
    return !!source&&source.owner===u.owner&&(r.equipmentId||!source.nativeCombatSuppressed&&(!source.nativeSkillIds||source.nativeSkillIds.includes(r.skillId)))&&(!source.blockCooldown||!r.def.cooldown)&&EFFECTS.eligibleRule(r.rule,source,{...context,...source.facts});
  }
  function spendEventCooldown(s,h,r){
    h.skillCooldowns??={version:1,readyAt:{}};h.skillCooldowns.readyAt[r.skillId]=s.time+skillCooldownDuration(s,h,r.def.cooldown);
  }
  function battlePackageDuration(effect,unit,heroId){
    return unit.hero===heroId?(effect.commanderDuration??effect.duration):effect.duration;
  }
  function grantBattlePackageShield(s,u,r,e){
    return applyNamedStatus(s,u,'shield',Number.MAX_SAFE_INTEGER-s.time,u,{
      sourceHeroId:r.heroId,until:'sortieEnd',shieldAmount:e.shield,
      ...(!e.duration?{battleGrant:{skillId:r.skillId,ruleId:r.ruleId}}:{})
    });
  }
  function commitSkillEvent(s,u,r,target,m,queuedHits=null,snapshotTargets=null,lossAmount=null){
    const h=s.heroes.find(h=>h.id===r.heroId),t=r.rule.trigger,row=eventRow(m,r);
    const yuanAssault=r.rule.effects.find(e=>e.handler==='yuanAssault');
    if(yuanAssault&&((u.yuanMode??'attack')!=='attack'||(u.yuanHitReadyAt??0)>s.time))return false;
    if(!h||u.troops<=0||(t.once||t.firstAttack)&&row.sortieUsed||t.once==='battle'&&row.battleUsed||t.bladeSeal&&row.sealReadyAt>s.time||t.cooldown&&!t.resetCooldown&&(h.skillCooldowns?.readyAt[r.skillId]??0)>s.time)return false;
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
    const plans=r.rule.effects.filter(e=>!e.pendingHit).flatMap(e=>e.target==='smallestFriends'?[...snapshotFriends].sort((a,b)=>a.troops-b.troops||a.id.localeCompare(b.id)).slice(0,e.limit).map(v=>({effect:e,target:v})):e.handler==='grantAuraStatus'?(()=>{const aura=auraPulseEffect(s,u,r.heroId,r.skillId,e.aura);return aura&&Number.isFinite(u.fieldJoinedAt)?battleReductionRecipients(s,u,aura).filter(v=>v===u||!isIsolated(s,v)).map(v=>({effect:e,target:v})):[];})():e.target==='battleEnemies'?(snapshotTargets??(r.rule.hook==='reinforce'?reinforcementEnemies(s,u,target):s.armies.filter(a=>sameBattle(s,u,a)&&unitHostile(s,u,a)&&(u.fieldJoinedAt===undefined||a.fieldJoinedAt<=u.fieldJoinedAt)))).map(v=>({effect:e,target:v})):[{effect:e,target:e.target==='self'?u:e.target==='lowestFriend'?[...friends].sort((a,b)=>a.morale-b.morale||a.id.localeCompare(b.id))[0]:e.target==='largestBattleEnemy'?s.armies.filter(a=>sameBattle(s,u,a)&&unitHostile(s,u,a)).sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id))[0]:e.target==='largestBesieger'?[...besiegers(s,u)].sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id))[0]:target}]);
    if(plans.some(p=>!p.target||['grantStatus','grantUnitEndStatus','grantSortieStatus','rallyBanner','valleyShield'].includes(p.effect.handler)&&!EFFECTS.statusDefinition(p.effect.status)||p.effect.handler==='grantAuraStatus'&&(!EFFECTS.statusDefinition(p.effect.status)||EFFECTS.statusDefinition(p.effect.status).negative)||p.effect.handler==='grantUnitEndStatus'&&!EFFECTS.statusDefinition(p.effect.status)?.negative||p.effect.handler==='entryImpact'&&!Array.isArray(queuedHits)||(p.effect.grants??[]).some(g=>!EFFECTS.statusDefinition(g.status)||EFFECTS.statusDefinition(g.status).negative)))return false;
    for(const {effect:e,target:v} of plans){
      if(v.troops<=0&&e.handler!=='equipmentFireSpread')continue;
      if(e.handler==='grantEquipmentShield'){
        const basis=e.shieldRatio?(e.shieldFromDevour?row.devour*r.rule.trigger.armorDevour.conversion:v.troops):undefined,amount=basis===undefined?e.shield:Math.min(e.shieldCap??Infinity,basis*e.shieldRatio+e.shieldBonus);
        applyNamedStatus(s,v,'shield',Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'sortieEnd',shieldAmount:amount,equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time,...(basis===undefined?{}:{shieldBasis:basis})}});
      }
      else if(e.handler==='grantAuraStatus')applyNamedStatus(s,v,e.status,e.duration,u,{sourceHeroId:h.id,skillGrant:{skillId:r.skillId,ruleId:r.ruleId,battleAt:u.fieldJoinedAt}});
      else if(e.handler==='limitSortieStatus'){
        // Shorten only the still-existing grant from this source; never recreate a dispelled status.
        for(const status of v.statuses??[])if(status.sourceUnitId===u.id&&status.sourceHeroId===h.id&&status.sortieGrant?.skillId===r.skillId&&status.sortieGrant.ruleId===e.grant){
          status.expiresAt=Math.min(status.expiresAt,s.time+e.duration);if(status.shieldUntil!==undefined)status.shieldUntil=Math.min(status.shieldUntil,status.expiresAt);
          delete status.until;delete status.sortieGrant;
        }
      }else if(e.handler==='grantSortieStatus')applySortieStatus(s,v,e.status,u,{sourceHeroId:h.id,...(e.shieldAmount!==undefined?{shieldAmount:e.shieldAmount}:{})});
      else if(e.handler==='weiwupulse'){
        let applied=false;
        const enemies=s.armies.filter(a=>a.troops>0&&unitHostile(s,u,a)&&sameBattle(s,u,a)).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,e.limit);
        for(const enemy of enemies)if(applyNamedStatus(s,enemy,'starvation',e.duration,u,{sourceHeroId:h.id}))applied=true;
        if(applied)addWeiwu(s,u);
      }
      else if(e.handler==='grantBattleAllies'){
        const others=s.armies.filter(a=>a!==u&&allied(s,a.owner,u.owner)&&a.troops>0&&sameBattle(s,u,a)).sort((a,b)=>armyCombatStats(s,b).might-armyCombatStats(s,a).might||a.id.localeCompare(b.id)).slice(0,e.limit);
        for(const ally of [u,...others]){addSijie(s,ally,u);addHuace(s,ally,u);}
      }
      else if(e.handler==='grantWeakestAlly'){
        const ratio=a=>a.sortieTroops>0?a.troops/a.sortieTroops:Infinity;
        const ally=[u,...s.armies.filter(a=>a!==u&&allied(s,a.owner,u.owner)&&a.troops>0&&sameBattle(s,u,a))].sort((a,b)=>ratio(a)-ratio(b)||a.id.localeCompare(b.id))[0];
        if(ally)addSijie(s,ally,u);
      }
      else if(e.handler==='shieldMarkedAllies'){
        for(const ally of [u,...s.armies.filter(a=>a!==u&&allied(s,a.owner,u.owner)&&a.troops>0&&sameBattle(s,u,a)&&namedStatus(s,a,e.status))])applyNamedStatus(s,ally,'shield',e.duration,u,{sourceHeroId:h.id,shieldAmount:ally.troops*e.ratio});
      }
      else if(e.handler==='sweepDamage'){
        const enemies=s.armies.filter(a=>a.troops>0&&sameBattle(s,u,a)&&unitHostile(s,u,a)).sort((a,b)=>armyCombatStats(s,a).command-armyCombatStats(s,b).command||a.id.localeCompare(b.id)).slice(0,e.limit);
        const might=Math.max(0,armyCombatStats(s,u)[e.attribute]);
        for(const enemy of enemies)if(enemy.troops>0)dealTroopLoss(s,enemy,might*e.ratio,u);
      }
      else if(e.handler==='grantUnitEndStatus')applyNamedStatus(s,v,e.status,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'unitEnd',...(e.tether?{skillGrant:{skillId:r.skillId,ruleId:r.ruleId}}:{})});
      else if(e.handler==='grantBattlePoison')deps.applyJiufaZhonghuiPoison(s,u,v,h.id);
      else if(e.handler==='grantStatus'){
        if(e.durationMode==='minimumRemaining'&&(namedStatus(s,v,e.status)?.expiresAt??0)>=s.time+e.duration)continue;
        const councilHeroId=r.rule.scope==='council'&&(h.councilArmy===u.id||h.councilArmies?.includes(u.id))?h.id:undefined;
        const applied=applyNamedStatus(s,v,e.status,e.until?Number.MAX_SAFE_INTEGER-s.time:e.duration,u,{sourceHeroId:h.id,...(r.equipmentId&&r.rule.hook!=='combatTime'?{equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time}}:{}),...(councilHeroId?{councilHeroId}:{}),...(e.until?{until:e.until}:{}),...(e.removeBelowTroops!==undefined?{troopGuard:{skillId:r.skillId,ruleId:r.ruleId,at:s.time}}:{}),...(e.tether?{skillGrant:{skillId:r.skillId,ruleId:r.ruleId}}:{})});
        if(applied&&e.removeBelowTroops!==undefined)cleanupTroopGuards(v);
        if(applied&&t.opensWindow){const grant=v.statuses.find(x=>x.id==='effect:'+EFFECTS.statusDefinition(e.status).id);grant.eventGrant={skillId:r.skillId,ruleId:r.ruleId,at:s.time};}
      }else if(e.handler==='battlePackage'){
        if(e.cleanse&&v.statuses)v.statuses=v.statuses.filter(status=>!status.negative);
        row.battleBuff=true;
        const duration=battlePackageDuration(e,u,h.id);
        if(duration){
          row.windowUntil=s.time+duration;
          row.consumed=true;
        }
        for(const g of e.grants??[])applyNamedStatus(s,v,g.status,g.duration,u,{sourceHeroId:h.id});
        if(e.shield>0)grantBattlePackageShield(s,v,r,e);
      }else if(e.handler==='entryImpact'){
        const amount=Math.min(u.troops,v.troops)*Math.min(e.maxRatio,Math.max(0,armyCombatStats(s,u)[e.attribute])*e.ratio);
        queuedHits.push(troopLossHit(s,v,amount,u));
      }else if(e.handler==='grantModifiers'){if(r.equipmentId)applyEquipmentModifierGrant(s,v,r,e);else applyModifierGrant(s,v,h.id,r.skillId,r.ruleId,e.modifiers,e.duration,e.negative===true);}
      else if(e.handler==='reflectLoss'){if(Number.isFinite(lossAmount)&&lossAmount>0&&v.troops>0)dealTroopLoss(s,v,lossAmount*e.ratio,u,{true:true});}
      else if(e.handler==='yuanAssault'){u.yuanHitReadyAt=s.time+e.interval;const amount=Math.max(0,armyCombatStats(s,u)[e.attribute])*e.ratio;if(amount>0&&v.troops>0)dealTroopLoss(s,v,amount,u);}
      else if(e.handler==='hitDamage'){const stats=h.id===u.hero?armyCombatStats(s,u):sortieHeroStats(h,u);const amount=Math.max(0,(stats?.[e.attribute]??0))*e.ratio;if(amount>0&&v.troops>0){if(r.equipmentId&&r.rule.hook==='battleEnter'){if(!Array.isArray(queuedHits))return false;queuedHits.push(troopLossHit(s,v,amount,u));}else dealTroopLoss(s,v,amount,u);}}
      else if(e.handler==='equipmentWallStrike'){if(v.defense===undefined)return false;v.durability=Math.max(0,v.durability-cityMaxDurability(v,s)*e.ratio);}
      else if(e.handler==='extendBurn'){const burn=namedStatus(s,v,'burn');if(!burn||burn.until!==undefined||(burn.burnExtensions?.length??0)>=128)return false;const before=burn.expiresAt;(burn.burnExtensions??=[]).push({heroId:h.id,at:s.time,before});burn.expiresAt=before+e.duration;}
      else if(e.handler==='equipmentNightRaid'){}
      else if(e.handler==='equipmentTigerWatch'){const existing=namedStatus(s,v,'tigerMark');if(existing)existing.stacks=Math.min(r.rule.trigger.tigerWatch.layers,existing.stacks+1);else applyNamedStatus(s,v,'tigerMark',Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'unitEnd',tigerStacks:1,equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time}});}
      else if(e.handler==='equipmentDragonMight'){const buff=r.rule.effects.find(x=>x.handler==='grantModifiers');for(const friend of [u,...s.armies.filter(a=>a!==u&&a.owner===u.owner&&sameBattle(s,u,a))])applyEquipmentModifierGrant(s,friend,r,buff,u);}
      else if(e.handler==='equipmentFireSplash'){
        if(!u.fieldTarget||row.splashReadyAt>s.time||!target)continue;
        const other=s.armies.filter(x=>x!==target&&x!==u&&x.troops>0&&unitHostile(s,u,x)&&sameBattle(s,u,x)&&!namedStatus(s,x,'burn')).sort((a,b)=>b.troops-a.troops||a.id.localeCompare(b.id))[0];
        if(other&&applyNamedStatus(s,other,'burn',r.rule.trigger.fireSplash.duration,u,{sourceHeroId:h.id,equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time}}))row.splashReadyAt=s.time+r.rule.trigger.fireSplash.cooldown;
      }
      else if(e.handler==='equipmentFireSpread'){if(row.spreadReadyAt>s.time||!sameBattle(s,u,v.troops>0?v:{...v,troops:1})||!namedStatus(s,v,'burn'))continue;const other=s.armies.filter(x=>x!==v&&x!==u&&x.troops>0&&unitHostile(s,u,x)&&sameBattle(s,u,x)).sort((a,b)=>a.troops-b.troops||a.id.localeCompare(b.id))[0];if(!other)continue;const burn=namedStatus(s,other,'burn');if(burn&&burn.until===undefined&&(burn.burnExtensions?.length??0)<128){const before=burn.expiresAt;(burn.burnExtensions??=[]).push({heroId:h.id,at:s.time,before,amount:3});burn.expiresAt=before+3;}else if(!burn)applyNamedStatus(s,other,'burn',3,u,{sourceHeroId:h.id,equipmentGrant:{equipmentId:r.equipmentId,skillId:r.skillId,ruleId:r.ruleId,at:s.time}});row.spreadReadyAt=s.time+5;}
      else if(e.handler==='equipmentBladeSeal'){
        const type=e.seal==='yang'?'bladeYang':'bladeYin';
        applyNamedStatus(s,v,type,Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'unitEnd',bladeSealGrant:{equipmentId:r.equipmentId,heroId:h.id}});
        row.sealReadyAt=s.time+8;
        if(namedStatus(s,v,'bladeYang')&&namedStatus(s,v,'bladeYin')){v.statuses=v.statuses.filter(x=>x.type!=='bladeYang'&&x.type!=='bladeYin');dealTroopLoss(s,v,25,u,{true:true});}
      }
      else if(e.handler==='equipmentBladeShadow'){
        if(combatRandom(s)>=.2)continue;
        const shadow=namedStatus(s,v,'bladeShadow'),stacks=(shadow?.stacks??0)+1;
        if(stacks>=3){v.statuses=v.statuses.filter(x=>x.type!=='bladeShadow');dealTroopLoss(s,v,10+v.troops*.1,u);}
        else applyNamedStatus(s,v,'bladeShadow',8,u,{sourceHeroId:h.id,shadowGrant:{equipmentId:r.equipmentId,heroId:h.id,at:s.time},shadowStacks:stacks});
      }
      else if(e.handler==='equipmentBladeOpening'){
        const types=['confusion','panic','starvation','weakness','intimidation'];
        const opening=namedStatus(s,v,'bladeOpening');
        if(opening?.readyAt>s.time)continue;
        if(opening?.stacks===3){
          for(const status of v.statuses??[])if(types.includes(status.type)&&status.until===undefined&&statusAvailable(s,v,status)&&namedStatus(s,v,status.type)&&Number.isFinite(status.expiresAt)&&status.expiresAt>s.time&&(status.hanguangExtensions?.length??0)<128){const before=status.expiresAt;(status.hanguangExtensions??=[]).push({heroId:h.id,at:s.time,before});status.expiresAt=before+(before-s.time);}
          opening.stacks=0;opening.readyAt=s.time+10;
        }else if(types.some(type=>namedStatus(s,v,type))){
          if(opening)opening.stacks++;
          else applyNamedStatus(s,v,'bladeOpening',Number.MAX_SAFE_INTEGER-s.time,u,{sourceHeroId:h.id,until:'unitEnd',openingGrant:{equipmentId:r.equipmentId,heroId:h.id}});
        }
      }
      else if(e.handler==='healWounded'){
        const ratio=e.perValley?Math.min(1,e.ratio*valleyStacksOf(h)):e.ratio;
        if(healWounded(s,v,v.wounded*ratio,u,{sourceHeroId:h.id})<=0)return false;
      }
      else if(e.handler==='valleyGain'||e.handler==='valleyLoss')applyValley(s,h,e,r.skillId);
      else if(e.handler==='rallyBanner'){if(!grantRally(s,h,e,v,r.skillId))return false;}
      else if(e.handler==='valleyShield'){if(!grantValleyShield(s,h,e,v,r.skillId,r.ruleId))return false;}
      else if(e.handler==='changeMorale')changeMorale(s,v,e.amount<0?e.amount:Math.max(0,Math.min(e.amount,e.max-v.morale)),u,{sourceHeroId:h.id});
    }
    if(t.perTarget)row.targets.push([target.id,target.owner]);
    if(t.once==='battle')row.battleUsed=true;
    if(t.cooldown)spendEventCooldown(s,h,r);
    if(t.opensWindow){row.windowUntil=s.time+t.opensWindow;row.consumed=false;}
    if(window)window.consumed=true;
    return true;
  }
  function idleSkillEvents(m,candidates,seconds){
    m.idle=Math.min(5,m.idle+seconds);
    if(m.idle>=5-1e-9){m.idle=5;m.active=false;for(const r of candidates){const row=eventRow(m,r);if(r.rule.trigger.resetAfter===5){row.clock=0;if(r.rule.trigger.resetOnTargetChange||r.rule.trigger.everyHits&&(r.rule.hook==='lossTaken'||r.rule.hook==='afterDamage'&&r.rule.trigger.on==='loss')){row.attackCount=0;if(r.rule.trigger.resetOnTargetChange)row.attackTarget=null;}if(r.rule.trigger.afterLoss)row.lossStarted=false;if(r.rule.effects[0]?.handler==='combatModifiers')row.stacks=0;if(r.rule.hook==='combatTarget'||r.rule.trigger.perTarget)row.targets=[];}if(row.battleBuff!==undefined&&!row.windowUntil)row.battleBuff=false;if(r.rule.trigger.once==='battle')row.battleUsed=false;if(!r.rule.trigger.once&&!['cityThreshold','moraleThreshold'].includes(r.rule.hook)){row.windowUntil=0;row.consumed=false;}}}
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
    if(!battle&&!u.fighting&&u.statuses)u.statuses=u.statuses.filter(e=>e.type!=='tigerMark');
    syncSkillStatuses(s,u);beginSkillExpeditionBattle(s,u,seconds,battle,target);if(seconds>0&&battle&&target?.troops>0&&unitHostile(s,u,target)){dispatchCouncilTask(s,u,target,'firstBattle');if(battle==='field'||battle==='siege')dispatchCouncilTask(s,u,target,battle==='field'?'firstField':'firstSiege');}
    const candidates=eventCandidates(s,u);
    const m=eventMemory(s,u,false,candidates);if(!m)return;
    for(const r of candidates){
      const row=eventRow(m,r);
      const lamp=r.rule.trigger.rescueLamp;
      if(lamp&&row.lampUntil>s.time){
        const present=s.armies.filter(a=>a!==u&&a.owner===u.owner&&sameBattle(s,u,a)).map(a=>a.id).sort();
        const arrived=present.some(id=>!row.lampPresent.includes(id));row.lampPresent=present;
        if(arrived){
          row.lampUntil=0;row.lampPresent=[];
          if(healWounded(s,u,u.wounded*lamp.recovery)>0){
            const buff=r.rule.effects.find(e=>e.handler==='grantModifiers');
            applyEquipmentModifierGrant(s,u,r,buff);
          }
        }
      }
      if(r.rule.trigger.armorWard&&!battle){row.wardStacks=0;row.wardReadyAt=0;}
      if(r.rule.trigger.armorDevour&&battle&&seconds>0){const t=r.rule.trigger.armorDevour;row.devourClock+=seconds;while(row.devourClock>=t.period-1e-9){row.devourClock=Math.max(0,row.devourClock-t.period);if(row.devour>0&&commitSkillEvent(s,u,r,u,m))row.devour*=1-t.conversion;}}
      if(r.rule.trigger.battleCharge){
        const period=r.rule.trigger.every;
        if(battle!=='field'||seconds<=0){row.chargeStacks=0;row.clock=0;}
        else if(row.chargeStacks<3){
          row.clock+=seconds;
          const gained=Math.floor((row.clock+1e-9)/period);
          row.chargeStacks=Math.min(3,row.chargeStacks+gained);
          row.clock=row.chargeStacks===3?0:Math.max(0,row.clock-gained*period);
        }
      }
      if(r.rule.trigger.battleFury){if(battle!=='field'||seconds<=0){row.furyStart=null;row.furyMinimum=null;}else if(row.furyStart===null){row.furyStart=u.troops;row.furyMinimum=u.troops;}else row.furyMinimum=Math.min(row.furyMinimum,u.troops);}
      const timed=r.rule.effects.some(e=>e.handler==='battlePackage'&&e.duration);
      if(timed&&row.windowUntil>0&&s.time>=row.windowUntil){
        row.windowUntil=0;
        row.battleBuff=false;
        row.consumed=false;
      }
      if(!battle&&r.rule.effects.some(e=>e.handler==='grantBattlePoison'))resetHitCounterTarget(m,r,null);
      if(!battle&&r.rule.trigger.initialTarget){row.clock=0;row.targets=[];}
    }
    idleSkillEvents(m,candidates,Math.max(0,dt-seconds));cleanupBattleGrants(u);
    if(!battle&&u.defense===undefined&&!u.fighting)for(const r of candidates)if(r.rule.hook==='peace'&&m.idle>=5-1e-9&&eventEligible(s,u,r,{})){const row=eventRow(m,r);row.clock+=dt;while(row.clock>=1-1e-9){row.clock=Math.max(0,row.clock-1);if(!commitSkillEvent(s,u,r,u,m))break;}}
    for(const r of candidates)if(r.rule.trigger.rearmAfter){const row=eventRow(m,r);row.entryIdle=Math.min(r.rule.trigger.rearmAfter,row.entryIdle+Math.max(0,dt-seconds));if(row.entryIdle>=r.rule.trigger.rearmAfter-1e-9){row.entryIdle=r.rule.trigger.rearmAfter;row.entryUsed=false;}if(battle&&seconds>0)row.entryIdle=0;}
    // Target-bound accumulation has its own interruption clock: field combat is not siege time.
    for(const r of candidates)if(r.rule.trigger.sameTarget){const row=eventRow(m,r),active=battle==='siege'&&target?.defense!==undefined&&seconds>0&&unitHostile(s,u,target);
      row.targetIdle=Math.min(5,row.targetIdle+(active?Math.max(0,dt-seconds):dt));
      if(row.targetIdle>=5-1e-9){row.targetIdle=5;row.timedTarget=null;row.clock=0;row.stacks=0;}
      if(active){if(row.timedTarget?.[0]!==target.id||row.timedTarget?.[1]!==target.owner){row.clock=0;row.stacks=0;}row.timedTarget=[target.id,target.owner];row.targetIdle=0;}
    }
    // Continuous combat timers discard the previous streak as soon as contact breaks.
    for(const r of candidates)if(r.rule.trigger.resetAfter===0){
      const row=eventRow(m,r);
      if(!battle||seconds<dt-1e-9)row.clock=0;
    }
    if(!battle){
      // A sortie threshold is also meaningful when losses occur outside combat.
      for(const r of candidates)if(r.rule.hook==='condition'&&r.rule.effects.some(e=>e.handler==='grantSortieStatus'&&e.shieldAmount!==undefined)&&eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,u,m);
      return;
    }
    for(const r of candidates)if(r.rule.trigger.resetOnTargetChange)resetHitCounterTarget(m,r,target);
    const entered=!m.active;m.active=true;m.idle=0;
    const road=u.from&&u.to?ENGINE_MAP.travelFor(s,u.from,u.to):null;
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
      if(r.rule.trigger.marchPreparation&&!eventRow(m,r).marchReady)continue;
      const {sources,context}=skillContext(s,u,'status',details,true),source=sources.find(x=>x.id===r.heroId);
      if(!source||!EFFECTS.eligibleRule(r.rule.trigger.once&&r.rule.trigger.consume!=='eligible'?{...r.rule,condition:undefined}:r.rule,source,context))continue;
      const relief=candidates.some(x=>x.skillId===r.skillId&&x.heroId===r.heroId&&x.rule.hook==='reinforce')&&reinforcementCity(s,u)&&reinforcementEnemies(s,u,reinforcementCity(s,u)).length;
      if(!relief&&eventEligible(s,u,r,details))commitSkillEvent(s,u,r,target,m,queuedHits);
      // The first qualifying contact is spent even if its source is temporarily suppressed.
      if(r.rule.trigger.once){const row=eventRow(m,r);row.sortieUsed=true;if(r.rule.trigger.marchPreparation){row.marchReady=false;row.marchClock=0;}}
    }
    // A periodic gain can reach nine layers on this step. Sync those buffs before switching targets or raising the banner.
    for(const r of candidates)if(r.rule.hook==='combatTime'&&r.rule.trigger.resetAfter===0){
      const row=eventRow(m,r);
      if(!target||target.troops<=0||!unitHostile(s,u,target)||!eventEligible(s,u,r,details)){row.clock=0;continue;}
      if(entered&&r.rule.trigger.onEntry)commitSkillEvent(s,u,r,target,m);
      const period=r.rule.trigger.every;
      row.clock+=seconds;
      while(row.clock>=period-1e-9){
        row.clock=Math.max(0,row.clock-period);
        if(commitSkillEvent(s,u,r,target,m))syncSkillStatuses(s,u);
      }
    }
    // Resolve changes of target before condition skills such as the rally banner.
    if(target?.troops>0&&unitHostile(s,u,target))for(const r of candidates)if(r.rule.trigger.targetChange){
      const row=eventRow(m,r),previous=row.targets[0];
      if(previous?.[0]===target.id&&previous[1]===target.owner)continue;
      row.targets=[[target.id,target.owner]];
      row.clock=1;
      if((previous||r.rule.trigger.initialTarget)&&eventEligible(s,u,r,details))commitSkillEvent(s,u,r,target,m);
    }
    for(const r of candidates)if(r.rule.hook==='condition'&&!r.rule.trigger.resetCooldown&&eventEligible(s,u,r,details)&&commitSkillEvent(s,u,r,target,m)&&r.rule.trigger.once)eventRow(m,r).sortieUsed=true;
    for(const r of candidates)if(r.rule.hook==='combatTarget'&&!r.rule.trigger.targetChange){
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
    for(const r of candidates)if(r.rule.hook==='combatThreshold'){
      const row=eventRow(m,r),t=r.rule.trigger;
      if(!eventEligible(s,u,r,details)){
        if(t.resetAfter===0)row.clock=0;
        continue;
      }
      if(row.consumed||seconds<=0)continue;
      row.clock=Math.min(t.after,row.clock+seconds);
      if(row.clock>=t.after-1e-9&&commitSkillEvent(s,u,r,target,m)){
        if(t.once==='sortie'){row.sortieUsed=true;row.clock=0;}
        else row.consumed=true;
      }
    }
    for(const r of candidates)if(r.rule.hook==='combatTime'&&r.rule.trigger.resetAfter!==0&&eventEligible(s,u,r,details)){
      // A pre-balance deadlock clock can already exceed the new interval; only
      // settle the pending pulse once this unit actually accumulates battle time.
      if(r.skillId==='s_chengong.baimensijie'&&r.ruleId==='cycle'&&seconds<=0)continue;
      if(r.rule.trigger.battleFury||r.rule.trigger.battleCharge)continue;
      if(r.rule.effects[0]?.handler==='combatModifiers'){const row=eventRow(m,r),effect=r.rule.effects[0];if(r.rule.trigger.afterLoss&&!row.lossStarted||row.stacks>=effect.maxStacks)continue;row.clock+=seconds;const gained=Math.floor((row.clock+1e-9)/r.rule.trigger.every);row.stacks=Math.min(effect.maxStacks,row.stacks+gained);row.clock=row.stacks===effect.maxStacks?0:Math.max(0,row.clock-gained*r.rule.trigger.every);continue;}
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
    for(const hit of hits){const {a:u,b:target}=hit;if(!hit.normal||!hit.attempted||!u||!(u.defense!==undefined?localHeroes(s,u).some(h=>h.jiufaZhonghui):[u.hero,...(u.deputies??[])].some(id=>normalAttackHeroIds.has(id)))||u.troops<=0||target.troops<=0||!unitHostile(s,u,target))continue;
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
  function dispatchEquipmentArmor(s,hits,credits,remaining,before,escaped){
    for(const hit of hits){const u=hit.b;if(!u||u.defense!==undefined||!u.fighting||u.troops<=0||u.skillEvents?.rules.some(row=>row.lampUntil>s.time)||!(hit.normal||hit.activeSkill&&!hit.dot)||!(hit.amount>0))continue;
      const all=eventCandidates(s,u),rules=all.filter(r=>r.rule.trigger.armorWard),m=rules.length&&eventMemory(s,u,false,all);if(!m)continue;
      for(const r of rules){const row=eventRow(m,r);if(s.time+1e-9<row.wardReadyAt||!eventEligible(s,u,r,{opponent:hit.a,battle:u.fieldTarget?'field':'siege'}))continue;row.wardReadyAt=s.time+r.rule.trigger.armorWard.interval;row.wardStacks++;if(row.wardStacks===r.rule.trigger.armorWard.layers){row.wardStacks=0;commitSkillEvent(s,u,r,u,m);}}
    }
    for(const c of credits){const u=c.source,target=c.target,total=remaining.get(target),start=before.get(target);if(!u||u.defense!==undefined||u.troops<=0||!(total>0)||!(start>0))continue;
      const actual=c.amount*Math.min(escaped.has(target)?Math.max(0,start-1):start,total)/total;if(!(actual>0))continue;
      const all=eventCandidates(s,u),rules=all.filter(r=>r.rule.trigger.armorDevour),m=rules.length&&eventMemory(s,u,false,all);if(!m)continue;
      for(const r of rules)if(eventEligible(s,u,r,{opponent:target,battle:u.fieldTarget?'field':'siege'})){const row=eventRow(m,r);row.devour=Math.min(r.rule.trigger.armorDevour.capacity,row.devour+actual*r.rule.trigger.armorDevour.damageRatio);}
    }
  }
  function dispatchAttackEvents(s,hits){
    for(const hit of hits)if(hit.normal&&hit.field&&hit.amount>0&&hit.a?.troops>0&&hit.b?.troops>0&&hit.a.defense===undefined&&hit.b.defense===undefined&&unitHostile(s,hit.a,hit.b)){
      for(const [source,target] of [[hit.a,hit.b],[hit.b,hit.a]]){
        const rule=eventCandidates(s,source).find(r=>r.skillId==='s_lvbu.yuanmentianwei'&&r.rule.effects.some(e=>e.handler==='sweepDamage'));
        if(rule&&eventEligible(s,source,rule,{opponent:target,battle:'field',damageKind:'normal',targetKind:'army'}))applyYuanmenMark(s,target,source);
      }
    }
    // These bounded packages were accepted before casualties and spent their cooldown once.
    for(const hit of hits)if(hit.b.troops>0)for(const g of hit.hitGrants??[])applyNamedStatus(s,hit.b,g.status,g.duration,hit.a,{sourceHeroId:g.heroId,...(g.equipmentId?{equipmentGrant:{equipmentId:g.equipmentId,skillId:g.skillId,ruleId:g.ruleId,at:s.time}}:{})});
    for(const hit of hits)if(hit.actualLoss>0)for(const strike of hit.prepared??[]){
      if(strike.snapshot)resolvePreparedInjury(s,hit.b,strike.snapshot,strike.bonus);
      if(strike.lossStatus&&hit.b.troops>0)applyNamedStatus(s,hit.b,strike.lossStatus,strike.lossDuration,hit.a,{sourceHeroId:strike.heroId});
    }
    for(const hit of hits){const {a:u,b:target}=hit;if(!u||!hit.normal&&!hit.activeSkill||hit.amount<=0||u.troops<=0||!unitHostile(s,u,target))continue;
      if(hit.normal&&hit.amount>0&&target.troops>0)for(const status of u.statuses??[]){const g=status.equipmentGrant,rule=g&&equipmentEventRule(s,status.sourceHeroId,g);if(!rule?.trigger.dragonMight||status.negative||!statusAvailable(s,u,status))continue;const mark=rule.effects.find(e=>e.handler==='grantStatus'&&e.status==='cowardice');if(mark)applyNamedStatus(s,target,mark.status,mark.duration,u,{sourceHeroId:status.sourceHeroId,equipmentGrant:{equipmentId:g.equipmentId,skillId:g.skillId,ruleId:g.ruleId,at:s.time}});}
      if(hit.normal)dispatchCouncilHit(s,hit);
      const candidates=eventCandidates(s,u);
      if(!hit.normal&&!candidates.some(r=>r.rule.trigger.fireSpread))continue;
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      const details={mightGap:hit.mightGap,waterType:hit.field?battleTerrain(u,target,s)?.waterType??null:null,opponent:target,battle:hit.field?'field':'siege',damageKind:'normal',targetKind:target.defense!==undefined?'city':'army'};
      for(const r of candidates){
        if(r.rule.trigger.armorWard||r.rule.trigger.armorDevour||r.rule.trigger.dragonRage||r.rule.trigger.reflectControl)continue;
        if(!hit.normal&&!r.rule.trigger.fireSpread)continue;
        if(r.rule.trigger.unengagedTarget&&!hit.openingEvents?.includes(eventKey(r)))continue;
        if(r.rule.effects.some(e=>['preparedStrike','hitDamage','openingStrike'].includes(e.handler)))continue;
        const threshold=r.rule.trigger.stackThreshold;if(threshold&&!hit.stackTransitions?.some(g=>g.heroId===r.heroId&&g.skillId===r.skillId&&g.ruleId===threshold.grant&&g.before<threshold.stacks&&g.after>=threshold.stacks))continue;
        const eligible=(r.rule.hook==='chargeHit'?hit.charge:r.rule.hook==='afterDamage'&&(r.rule.trigger.on==='hit'||hit.actualLoss>0))&&(!r.rule.trigger.critical||hit.criticalHits>0)&&eventEligible(s,u,r,details);
        if(eligible){
          if(r.rule.trigger.everyHits){const row=eventRow(m,r);if(r.rule.trigger.resetOnTargetChange)resetHitCounterTarget(m,r,target);if((s.heroes.find(h=>h.id===r.heroId)?.skillCooldowns?.readyAt[r.skillId]??0)>s.time)continue;row.attackCount=(row.attackCount??0)+1;if(row.attackCount<r.rule.trigger.everyHits)continue;row.attackCount=0;}
          for(let i=0;i<(r.rule.trigger.critical?hit.criticalHits:1);i++)commitSkillEvent(s,u,r,target,m);
        }
        if(r.rule.hook==='afterDamage'&&r.rule.trigger.firstAttack||r.rule.hook==='chargeHit'&&r.rule.trigger.once&&hit.charge&&(!r.equipmentId||eligible))eventRow(m,r).sortieUsed=true;
      }syncSkillStatuses(s,u);
    }
  }
  function dispatchConsumedStatus(s,u,consumed,hook){
    const grants=consumed.filter(e=>e.sortieGrant&&e.sourceUnitId===u.id);
    const council=consumed.filter(e=>e.councilHeroId&&e.councilHeroId===e.sourceHeroId&&!e.sortieGrant&&e.until==='sortieEnd');
    if((!grants.length&&!council.length)||u.troops<=0)return;
    const candidates=eventCandidates(s,u);
    const m=eventMemory(s,u,false,candidates);if(!m)return;
    for(const r of candidates)if(r.rule.hook===hook&&(grants.some(e=>e.sourceHeroId===r.heroId&&e.sortieGrant.skillId===r.skillId&&e.sortieGrant.ruleId===r.rule.trigger.grant)||r.rule.scope==='council'&&council.some(e=>e.sourceHeroId===r.heroId&&councilGrantStatus(r,e.type)))&&eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,null,m);
  }
  function councilGrantStatus(r,type){const effect=r.def.rules.find(x=>x.hook==='councilDeparture')?.effects[0];return !!effect?.grants?.some(g=>g.status===type&&g.until==='sortieEnd');}
  function dispatchShieldEvents(s,frames){
    for(const {unit:u,status:e} of frames){
      if(!e.eventGrant||e.sourceUnitId!==u.id||u.troops<=0)continue;
      const candidates=eventCandidates(s,u);
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      for(const r of candidates)if(r.rule.hook==='shieldDepleted'&&r.heroId===e.sourceHeroId&&r.skillId===e.eventGrant.skillId&&r.rule.trigger.grant===e.eventGrant.ruleId){
        const grant=eventRow(m,{...r,ruleId:r.rule.trigger.grant}),producer=r.def.rules.find(x=>x.id===r.rule.trigger.grant);
        if(!grant)continue;
        if(producer?.effects.some(x=>x.handler==='valleyShield')){
          // A sortie-end shield has no timed window. The depleted status is removed by absorbShield,
          // so its exact provenance can be consumed only once without another persistent counter.
          if(!grant.sortieUsed||e.until!=='sortieEnd'||e.type!=='shield')continue;
          if(eventEligible(s,u,r,{}))commitSkillEvent(s,u,r,null,m);
          continue;
        }
        if(grant.consumed||grant.windowUntil<=s.time||e.eventGrant.at+producer.trigger.opensWindow!==grant.windowUntil)continue;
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
      recordDiplomacyVictory(s,u.owner,target.owner);recordRescueDefeat(s,u,target);recordLongyouVictory(s,u,target.owner);
      const candidates=eventCandidates(s,u);
      const m=eventMemory(s,u,false,candidates);if(!m)continue;
      for(const r of candidates)if(r.rule.hook==='unitDefeated'&&eventEligible(s,u,r,{targetKind:'army'}))commitSkillEvent(s,u,r,target,m);
    }
  }
  function validateSkillEvents(s){
    // Preserve timers already earned in saves made before the balance changes.
    const pendingShields=[];
    const legacyCooldowns={'zhang.paoxiao':25,'yanliang.baimayangwei':30,'guanyinping.hunvchengwei':40,'madai.jieji':40,'guanxing.fenlie':45,'pangde.xiaojiang':40,'guohuai.exian':90,'taishici.shenshe':15,'zhangren.luofengshefu':40};
    const finite=n=>Number.isFinite(n)&&n>=0,targetOwner=owner=>owner===null||Object.hasOwn(factionsFor(s),owner);
    for(const h of s.heroes)if(h.skillCooldowns!==undefined){const m=h.skillCooldowns;
      if(!exactKeys(m,['version','readyAt'])||m.version!==1||!eventObject(m.readyAt)||!Object.keys(m.readyAt).length)throw Error('技能事件冷却无效');
      for(const [id,at] of Object.entries(m.readyAt)){const def=SKILLS.registry.byId[id];if(!def||!SKILLS.registry.bindings[h.id]?.includes(id)||(!def.rules.some(r=>r.trigger?.cooldown)&&!legacyCooldowns[id])||!finite(at)||at>s.time+Math.max(def.cooldown??0,legacyCooldowns[id]??0))throw Error('技能事件冷却引用无效');}
    }
    for(const u of [...s.cities,...s.armies]){
      if(u.skillExpedition!==undefined){const g=u.skillExpedition,mission=skillExpedition(s,{...u,troops:Math.max(1,u.troops)});if(!exactKeys(g,['heroId','skillId','ruleId','firstBattleAt'])||!mission||u.overflowReturn||!(g.firstBattleAt===null||finite(g.firstBattleAt)&&g.firstBattleAt<=s.time))throw Error('技能出征记录无效');}
      if(u.sortieAttributes!==undefined){const grants=u.sortieAttributes;if(u.defense!==undefined||!Array.isArray(grants)||!grants.length||grants.length>32||new Set(grants.map(g=>JSON.stringify([g?.heroId,g?.skillId,g?.ruleId]))).size!==grants.length)throw Error('出征属性记录无效');for(const g of grants){const rule=SKILLS.registry.byId[g?.skillId]?.rules.find(r=>r.id===g?.ruleId);if(!exactKeys(g,['heroId','skillId','ruleId'])||g.heroId!==u.hero||!SKILLS.registry.bindings[g.heroId]?.includes(g.skillId)||rule?.hook!=='departure'||!rule.effects.some(e=>e.handler==='departureAttributes'))throw Error('出征属性来源无效');}}
      const m=u.skillEvents;
      if(m!==undefined){
        const candidates=eventCandidates(s,u),byKey=new Map(candidates.map(r=>[eventKey(r),r]));
        if(!exactKeys(m,['version','owner','active','idle','rules'])||m.version!==1||m.owner!==u.owner||typeof m.active!=='boolean'||!finite(m.idle)||m.idle>5||m.active&&m.idle>=5||!Array.isArray(m.rules)||!m.rules.length||m.rules.length>byKey.size||new Set(m.rules.map(eventKey)).size!==m.rules.length)throw Error('技能战斗会话无效');
        for(const row of m.rules){const r=byKey.get(eventKey(row));
          if(!exactKeys(row,['heroId','skillId','ruleId',...(row.equipmentId!==undefined?['equipmentId','source']:[]),'clock','windowUntil','consumed',...(row.entryUsed!==undefined?['entryUsed']:[]),...(row.entryIdle!==undefined?['entryIdle']:[]),...(row.sortieUsed!==undefined?['sortieUsed']:[]),...(row.battleUsed!==undefined?['battleUsed']:[]),...(row.marchClock!==undefined?['marchClock','marchReady']:[]),...(row.lampUntil!==undefined?['lampUntil','lampPresent']:[]),...(row.dragonStacks!==undefined?['dragonStacks','dragonPending']:[]),...(row.wardStacks!==undefined?['wardStacks','wardReadyAt']:[]),...(row.devour!==undefined?['devour','devourClock']:[]),...(row.splashReadyAt!==undefined?['splashReadyAt']:[]),...(row.spreadReadyAt!==undefined?['spreadReadyAt']:[]),...(row.sealReadyAt!==undefined?['sealReadyAt']:[]),...(row.chargeStacks!==undefined?['chargeStacks']:[]),...(row.furyStart!==undefined?['furyStart','furyMinimum']:[]),...(row.lossStarted!==undefined?['lossStarted']:[]),...(row.timedTarget!==undefined?['timedTarget']:[]),...(row.targetIdle!==undefined?['targetIdle']:[]),...(row.attackCount!==undefined?['attackCount']:[]),...(row.attackTarget!==undefined?['attackTarget']:[]),...(row.stacks!==undefined?['stacks']:[]),...(row.targets!==undefined?['targets']:[]),...(row.openingTargets!==undefined?['openingTargets']:[]),...(row.arrivalSite!==undefined?['arrivalSite']:[]),...(row.battleBuff!==undefined?['battleBuff']:[])])||!r||(row.equipmentId!==undefined&&row.source!=='equipment')||!finite(row.clock)||!finite(row.windowUntil)||typeof row.consumed!=='boolean')throw Error('技能事件规则记录无效');
          const t=r.rule.trigger;
          if(t.unengagedTarget){if(row.openingTargets===undefined)row.openingTargets=[];if(!Array.isArray(row.openingTargets)||row.openingTargets.length>s.armies.length||row.openingTargets.some(p=>!Array.isArray(p)||p.length!==2||!s.armies.some(v=>v.id===p[0]&&v.owner===p[1]&&sameBattle(s,u,v)&&unitHostile(s,u,v)))||new Set(row.openingTargets.map(p=>JSON.stringify(p))).size!==row.openingTargets.length)throw Error('未交战目标资格记录无效');}else if(row.openingTargets!==undefined)throw Error('未交战目标资格来源无效');
          if(t.rearmAfter){if(row.entryUsed===undefined&&row.entryIdle===undefined){row.entryUsed=true;row.entryIdle=0;}if(typeof row.entryUsed!=='boolean'||!finite(row.entryIdle)||row.entryIdle>t.rearmAfter||row.entryIdle===t.rearmAfter&&row.entryUsed)throw Error('独立脱战重置记录无效');}else if(row.entryUsed!==undefined||row.entryIdle!==undefined)throw Error('独立脱战重置来源无效');
          if(t.resetOnTargetChange){if(row.attackTarget===undefined)row.attackTarget=null;const target=row.attackTarget;if(target!==null&&(!Array.isArray(target)||target.length!==2||typeof target[0]!=='string'||!target[0]||!targetOwner(target[1]))||row.attackCount>0&&!target||m.idle===5&&(row.attackCount>0||target!==null))throw Error('命中计数目标无效');}else if(row.attackTarget!==undefined)throw Error('命中计数目标来源无效');
          if(t.everyAttacks||t.everyHits){if(row.attackCount===undefined)row.attackCount=0;if(!Number.isSafeInteger(row.attackCount)||row.attackCount<0||row.attackCount>=(t.everyAttacks??t.everyHits)||row.attackCount>0&&(s.heroes.find(h=>h.id===r.heroId)?.skillCooldowns?.readyAt[r.skillId]??0)>s.time)throw Error('普通攻击累计次数无效');}else if(row.attackCount!==undefined)throw Error('普通攻击计数来源无效');
          const battlePackage=r.rule.effects.find(e=>e.handler==='battlePackage');
          const packageDuration=battlePackage&&battlePackageDuration(battlePackage,u,r.heroId);
          if(battlePackage){
            if(row.battleBuff===undefined)row.battleBuff=false;
            if(typeof row.battleBuff!=='boolean'||row.battleBuff&&(row.sortieUsed!==true||m.idle>=5&&!row.windowUntil)||
              packageDuration&&row.windowUntil>0&&(!row.battleBuff||row.windowUntil<=s.time||row.windowUntil>s.time+packageDuration))throw Error('战斗效果包记录无效');
            // The previous rules recorded an active window before its shield was awarded.
            if(packageDuration&&row.windowUntil>0&&!row.consumed)pendingShields.push({u,r,row,e:battlePackage});
          }else if(row.battleBuff!==undefined)throw Error('战斗效果包来源无效');
          if(r.rule.hook==='reinforce'){if(row.arrivalSite===undefined)row.arrivalSite=u.progress>=1?[u.to,u.owner]:null;if(row.arrivalSite!==null&&(!Array.isArray(row.arrivalSite)||row.arrivalSite.length!==2||!city(s,row.arrivalSite[0])||row.arrivalSite[1]!==u.owner))throw Error('援军抵达记录无效');}else if(row.arrivalSite!==undefined)throw Error('援军抵达来源无效');
          if(t.marchPreparation){if(row.marchClock===undefined&&row.marchReady===undefined){row.marchClock=0;row.marchReady=false;row.sortieUsed=true;}if(!finite(row.marchClock)||row.marchClock>t.marchSeconds||typeof row.marchReady!=='boolean'||row.marchReady&&row.marchClock!==t.marchSeconds||row.sortieUsed&&row.marchReady)throw Error('行军准备记录无效');}else if(row.marchClock!==undefined||row.marchReady!==undefined)throw Error('行军准备来源无效');
          if(t.rescueLamp){if(row.lampUntil===undefined&&row.lampPresent===undefined){row.lampUntil=0;row.lampPresent=[];}if(!finite(row.lampUntil)||row.lampUntil>s.time+t.rescueLamp.duration||row.lampUntil>0&&(!row.sortieUsed||row.lampUntil<s.time)||!Array.isArray(row.lampPresent)||new Set(row.lampPresent).size!==row.lampPresent.length||row.lampPresent.some(id=>typeof id!=='string'||!/^a[1-9][0-9]*$/.test(id)||Number(id.slice(1))>=s.nextArmy)||!row.lampUntil&&row.lampPresent.length)throw Error('续命记录无效');}else if(row.lampUntil!==undefined||row.lampPresent!==undefined)throw Error('续命来源无效');
          if(t.dragonRage){if(row.dragonStacks===undefined&&row.dragonPending===undefined){row.dragonStacks=0;row.dragonPending=false;}if(!Number.isInteger(row.dragonStacks)||row.dragonStacks<0||row.dragonStacks>=t.dragonRage.layers||typeof row.dragonPending!=='boolean')throw Error('龙势记录无效');}else if(row.dragonStacks!==undefined||row.dragonPending!==undefined)throw Error('龙势来源无效');
          if(t.armorWard){if(row.wardStacks===undefined&&row.wardReadyAt===undefined){row.wardStacks=0;row.wardReadyAt=0;}if(!Number.isInteger(row.wardStacks)||row.wardStacks<0||row.wardStacks>=t.armorWard.layers||!finite(row.wardReadyAt)||row.wardReadyAt>s.time+t.armorWard.interval)throw Error('宝光记录无效');}else if(row.wardStacks!==undefined||row.wardReadyAt!==undefined)throw Error('宝光来源无效');
          if(t.armorDevour){if(row.devour===undefined&&row.devourClock===undefined){row.devour=0;row.devourClock=0;}if(!finite(row.devour)||row.devour>t.armorDevour.capacity||!finite(row.devourClock)||row.devourClock>=t.armorDevour.period)throw Error('吞噬记录无效');}else if(row.devour!==undefined||row.devourClock!==undefined)throw Error('吞噬来源无效');
          if(t.fireSplash){
            if(row.splashReadyAt===undefined)row.splashReadyAt=0;
            // An active cooldown from an older save keeps its original expiry.
            const maxCooldown=r.equipmentId==='treasure_朱雀宝玉'?Math.max(10,t.fireSplash.cooldown):t.fireSplash.cooldown;
            if(!finite(row.splashReadyAt)||row.splashReadyAt>s.time+maxCooldown)throw Error('燎原冷却无效');
          }else if(row.splashReadyAt!==undefined)throw Error('燎原来源无效');
          if(t.fireSpread){if(row.spreadReadyAt===undefined)row.spreadReadyAt=0;if(!finite(row.spreadReadyAt)||row.spreadReadyAt>s.time+5)throw Error('火焰传播冷却无效');}else if(row.spreadReadyAt!==undefined)throw Error('火焰传播来源无效');
          if(t.bladeSeal){if(row.sealReadyAt===undefined)row.sealReadyAt=0;if(!finite(row.sealReadyAt)||row.sealReadyAt>s.time+8)throw Error('双剑冷却记录无效');}else if(row.sealReadyAt!==undefined)throw Error('双剑冷却来源无效');
          if(t.battleCharge){if(row.chargeStacks===undefined){row.chargeStacks=0;row.clock=0;}if(!Number.isInteger(row.chargeStacks)||row.chargeStacks<0||row.chargeStacks>3||row.chargeStacks===3&&row.clock!==0)throw Error('蓄势记录无效');}else if(row.chargeStacks!==undefined)throw Error('蓄势来源无效');
          if(t.battleFury){if(row.furyStart===undefined){row.furyStart=null;row.furyMinimum=null;}if(!(row.furyStart===null&&row.furyMinimum===null)&&(!finite(row.furyStart)||!finite(row.furyMinimum)||row.furyMinimum>row.furyStart))throw Error('战意记录无效');}else if(row.furyStart!==undefined||row.furyMinimum!==undefined)throw Error('战意来源无效');
          if(t.afterLoss){if(row.lossStarted===undefined&&row.stacks===undefined&&row.clock===0){row.lossStarted=false;row.stacks=0;}if(typeof row.lossStarted!=='boolean'||!Number.isInteger(row.stacks)||row.stacks<0||row.stacks>r.rule.effects[0].maxStacks||!row.lossStarted&&(row.stacks!==0||row.clock!==0)||row.stacks===r.rule.effects[0].maxStacks&&row.clock!==0||m.idle===5&&(row.lossStarted||row.stacks!==0))throw Error('受损交战积累无效');}
          else if(t.sameTarget){
            if(row.timedTarget===undefined&&row.targetIdle===undefined&&row.stacks===undefined&&row.clock===0){row.timedTarget=null;row.targetIdle=0;row.stacks=0;}
            const target=row.timedTarget;
            if(row.lossStarted!==undefined||!finite(row.targetIdle)||row.targetIdle>5||!Number.isInteger(row.stacks)||row.stacks<0||row.stacks>r.rule.effects[0].maxStacks||target!==null&&(!Array.isArray(target)||target.length!==2||!city(s,target[0])||!targetOwner(target[1]))||target===null&&(row.clock!==0||row.stacks!==0)||(row.targetIdle===5||m.idle===5)&&target!==null||row.stacks===r.rule.effects[0].maxStacks&&row.clock!==0)throw Error('同目标交战积累无效');
          }else if(r.rule.effects[0]?.handler==='combatModifiers'){
            if(row.lossStarted!==undefined||!Number.isInteger(row.stacks)||row.stacks<0||row.stacks>r.rule.effects[0].maxStacks||row.stacks===r.rule.effects[0].maxStacks&&row.clock!==0||m.idle===5&&(row.stacks!==0||row.clock!==0))throw Error('野战交战积累无效');
          }else if(row.lossStarted!==undefined||row.stacks!==undefined)throw Error('交战叠层来源无效');
          if(!t.sameTarget&&(row.timedTarget!==undefined||row.targetIdle!==undefined))throw Error('同目标交战来源无效');
          if(row.sortieUsed!==undefined&&(!(t.once==='sortie'||t.firstAttack)||typeof row.sortieUsed!=='boolean'))throw Error('技能出征次数无效');
          if((t.once==='sortie'||t.firstAttack)&&row.sortieUsed===undefined)row.sortieUsed=true;
          if(t.once==='sortie'&&!row.sortieUsed&&row.windowUntil>0)throw Error('未使用的出征事件不能有窗口');
          if(t.once==='battle'){if(row.battleUsed===undefined)row.battleUsed=m.idle<5&&(m.active||unitFighting(s,u));if(typeof row.battleUsed!=='boolean'||m.idle===5&&row.battleUsed)throw Error('每战一次记录无效');}else if(row.battleUsed!==undefined)throw Error('每战一次来源无效');
          if(r.rule.hook==='combatTarget'||t.perTarget){if(!Array.isArray(row.targets)||row.targets.some(p=>!Array.isArray(p)||p.length!==2||!targetOwner(p[1])||typeof p[0]!=='string'||!p[0])||new Set(row.targets.map(p=>JSON.stringify(p))).size!==row.targets.length||!t.perTarget&&((t.allBesiegers?row.clock<t.after-1e-9:row.clock<=t.after)&&row.targets.length||row.clock>t.after+1)||m.idle===5&&(row.clock>0||row.targets.length))throw Error('交战目标记录无效');}else if(row.targets!==undefined)throw Error('交战目标规则无效');
          if(t.targetChange&&(row.targets.length>1||row.clock!==row.targets.length))throw Error('切换目标记录无效');
          // Older saves retain accumulated seconds from the previous, longer interval.
          const savedPeriod=t.battleCharge&&r.equipmentId==='weapon_麒麟弓'?Math.max(t.every,5):r.skillId==='s_chengong.baimensijie'&&r.ruleId==='cycle'?Math.max(t.every,12):t.every;
          if(['combatTarget','combatThreshold'].includes(r.rule.hook)?false:savedPeriod?row.clock>=savedPeriod:row.clock!==0)throw Error('技能交战周期无效');
          if(!packageDuration&&(t.opensWindow?row.windowUntil>s.time+t.opensWindow:row.windowUntil!==0||row.consumed&&!['combatThreshold','cityThreshold','moraleThreshold'].includes(r.rule.hook)))throw Error('技能事件窗口无效');
          if(r.rule.hook==='combatThreshold'&&(row.clock>t.after||row.consumed&&row.clock!==t.after||m.idle===5&&(row.clock!==0||row.consumed)))throw Error('交战一次阈值记录无效');
          if(row.windowUntil===0&&row.consumed&&!['combatThreshold','cityThreshold','moraleThreshold'].includes(r.rule.hook))throw Error('技能窗口消费记录无效');
        }
      }
      for(const e of u.statuses||[]){if(e.equipmentGrant){const origin=s.armies.find(a=>a.id===e.sourceUnitId);const special=equipmentEventRule(s,e.sourceHeroId,e.equipmentGrant)?.trigger,dragon=special?.dragonMight,tiger=special?.tigerWatch;if(dragon||tiger){const h=s.heroes.find(x=>x.id===e.sourceHeroId);if(!h?.owner||!/^a[1-9][0-9]*$/.test(e.sourceUnitId)||Number(e.sourceUnitId.slice(1))>=s.nextArmy||!e.negative&&(u.defense!==undefined||u.owner!==h.owner)||tiger&&(!e.negative||e.type!=='tigerMark'))throw Error('装备状态来源无效');}else if(u.defense!==undefined&&!e.negative||!origin||![origin.hero,...(origin.deputies??[])].includes(e.sourceHeroId)||!e.negative&&origin!==u)throw Error('装备状态来源无效');}if(e.type==='storesBurning'&&(u.defense===undefined||e.until!==undefined||e.expiresAt>Math.max(s.time,e.startsAt??0)+12))throw Error('粮仓失火状态无效');if(e.until==='unitEnd'&&!e.negative&&u.defense===undefined)throw Error('驻城状态单位无效');if(e.troopGuard&&(u.defense!==undefined||e.sourceUnitId!==u.id||e.troopGuard.at>s.time))throw Error('兵力阈值状态来源无效');if(e.castGrant&&(e.castGrant.at>s.time||u.defense!==undefined||e.sourceUnitId!==u.id))throw Error('施法状态来源无效');if(e.battleGrant&&!battleGrantActive(u,e))throw Error('战斗护盾来源无效');if(e.skillModifier){const rule=SKILLS.registry.byId[e.skillModifier.skillId]?.rules.find(r=>r.id===e.skillModifier.ruleId),dispatch=rule?.effects.find(x=>x.handler==='dispatchArmy');if(dispatch&&(!u.skillExpedition||u.skillExpedition.heroId!==e.sourceHeroId||u.skillExpedition.skillId!==e.skillModifier.skillId||u.skillExpedition.ruleId!==e.skillModifier.ruleId||u.skillExpedition.firstBattleAt===null||e.expiresAt!==u.skillExpedition.firstBattleAt+dispatch.firstBattle.duration))throw Error('出征首战状态来源无效');}if(e.skillChoice?.appliedAt>s.time)throw Error('技能模式时间无效');if(e.sortieGrant&&(u.defense!==undefined||e.sourceUnitId!==u.id))throw Error('出征状态来源无效');if(e.eventGrant&&(e.eventGrant.at>s.time||e.sourceUnitId!==u.id)||e.skillGrant&&(e.skillGrant.battleAt!==undefined?(u.defense!==undefined||e.skillGrant.battleAt>s.time):residentEnemyGrant(e)?!s.cities.some(c=>c.id===e.sourceUnitId):targetEnemyGrant(e)?e.sourceUnitId===u.id||!/^a[1-9][0-9]*$/.test(e.sourceUnitId):e.sourceUnitId!==u.id)||e.skillModifier&&!e.negative&&e.sourceUnitId!==u.id)throw Error('技能状态来源时间或单位无效');}
    }
    for(const {u,r,row,e} of pendingShields){
      if(u.troops>0)grantBattlePackageShield(s,u,r,e);
      row.consumed=true;
    }
    // Legacy in-progress battles receive no new entry award during import; repeating validation is inert.
    for(const u of [...s.cities,...s.armies])eventMemory(s,u,true);
  }
    return {advanceCityThresholds, advanceCombatSkills, advanceEquipmentLamps, advanceEquipmentMarch, advanceEquipmentThresholds, advanceMoraleThresholds, advanceReinforcementSkills,
      battleGrantActive, cleanupSkillEvents, commitSkillEvent, defeatCredits, dispatchAllyInjury,
      dispatchAttackEvents, dispatchEquipmentArmor, dispatchConsumedStatus, dispatchDefeatEvents, dispatchLossTakenEvents,
      dispatchMarkHits, dispatchNormalAttackCounts, dispatchReinforcementReceived, dispatchShieldEvents,
      eventCandidates, eventEligible, eventHeroIds, eventMemory, eventRow, idleSkillEvents,
      rememberOpeningTargets, skillExpedition, spendEventCooldown, validateSkillEvents};
  }
  if (typeof module !== 'undefined') module.exports = EngineSkillEvents;
  root.EngineSkillEvents = EngineSkillEvents;
})(typeof globalThis !== 'undefined' ? globalThis : this);
