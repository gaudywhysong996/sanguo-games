// AI 主动施技簇（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 createEngineAiCasting(deps) 里注入共享辅助函数，本模块不复制驻城评分、
// 施技白名单、接触时间、施技阈值与冷却／次数扣除的任何规则；返回的名字就是引擎重新绑定
// 的同名绑定。职责边界：aiCityCastHostile／aiCityCastChoice／aiCastScore 的施技评分、
// aiCastCitySkills 的驻城施技、fieldCastLead／aiCastFieldSkills 的野战施技、aiSkills 的施技
// 调度（禁出兵处理、城市施技、野战施技），全部只在这里定义一次。
// 留在 engine.js 的共享前置件：castEffects／castSkill／quoteSkill／skillActions／
// skillAvailability／casterUnit／heroSkills／city／allied／playerFaction 这些技能原语，玩家
// 与 AI 继续走同一套入口；白名单 AI_CITY_CAST_HANDLERS 与 AI_FIELD_CAST_HANDLERS 只在
// engine-ai-officers.js 定义，由引擎注入本模块，这里不复制第二份。
// 装配顺序：野战施技读取 aiContactLead，因此本模块在 engine.js 里排在 engine-ai-operations.js
// 的注入之后；aiSkills 继续由 tick 按原名调用，本簇不进入 GameEngine 公开 API。
(function (root) {
  'use strict';
  function createEngineAiCasting(deps) {
    const {CONFIG,EFFECTS,SKILLS,AI_CITY_CAST_HANDLERS,AI_FIELD_CAST_HANDLERS,aiContactLead,allied,castEffects,castSkill,casterUnit,city,combatOpponent,criticalChance,heroSkills,playerFaction,quoteSkill,skillActions,skillAvailability,skillEffects,stationModifierScore,stationPressure,stationStatusPoints,strategist} = deps;
  function aiCityCastHostile(s,owner,unit){return !!unit&&unit.owner!==owner&&!allied(s,owner,unit.owner);}
  function aiCityCastChoice(def,choiceId){
    for(const rule of def.rules)for(const effect of rule.effects)if(effect.handler==='castChoice'){
      const choice=effect.choices?.find(c=>c.id===choiceId);if(choice)return choice;
    }
    return null;
  }
  function expectedCriticalGain(s,unit,modifiers){
    if(!unit||!modifiers.some(m=>m.stat==='criticalChance'||m.stat==='criticalDamage'))return 0;
    const opponent=combatOpponent(s,unit);
    const intelligence=strategist(s,unit)?.intelligence??30;
    // With no locked target, assume no intelligence gap for pre-contact casts.
    const enemyIntelligence=opponent?(strategist(s,opponent)?.intelligence??30):intelligence;
    const battle=unit.defense!==undefined||opponent?.defense!==undefined?'siege':'field';
    const current=skillEffects(s,unit,'damage',{battle,damageKind:'normal',opponent});
    const baseChance=criticalChance(intelligence,enemyIntelligence);
    const baseDamage=CONFIG.criticalDamageMultiplier+CONFIG.criticalDamageBonus;
    const criticalBonus=effects=>{
      const chance=EFFECTS.modify(baseChance,'criticalChance',effects,{max:1});
      return chance*(EFFECTS.modify(baseDamage,'criticalDamage',effects)-1);
    };
    return criticalBonus([...current,...modifiers])-criticalBonus(current);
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
          const modifiers=packet.modifiers??[],sign=hostile?-1:1;
          for(const m of modifiers){
            const value=stationModifierScore(m.stat,m.operation,m.value);
            score+=sign*(value.defense+value.economy+value.support)*packetWeight;
          }
          const criticalGain=expectedCriticalGain(s,unit,modifiers);
          if(criticalGain)score+=sign*stationModifierScore('damageDealt','percent',criticalGain).defense*packetWeight;
          if(packet.negative)score+=hostile?1:-1;
        }
        score-=(plan.cost??0)/400;
        continue;
      }
      if(plan.handler==='castBattleDisruption'){score+=plan.packets.reduce((sum,p)=>sum+4+p.amount/100,0);continue;}
      if(plan.handler==='castOfficerStatus'){score+=5+(plan.duration??0)*.02;continue;}
      if(plan.handler==='castYuanMode'){
        const heal=heroSkills(h.id,s).find(candidate=>castEffects(s,h,candidate).some(effect=>effect.handler==='castYuanHeal'));
        const effect=heal&&castEffects(s,h,heal).find(row=>row.handler==='castYuanHeal');
        const canHeal=!!(heal&&effect&&skillAvailability(s,h.id,heal.id).ok&&skillActions.castYuanHeal.targets(s,h,effect).some(target=>quoteSkill(s,h.id,heal.id,target.id).ok));
        if(plan.nextMode==='summon'&&canHeal)score+=20;
        if(plan.nextMode==='attack'&&!canHeal)score+=4;
        continue;
      }
      if(plan.handler==='castYuanHeal'){score+=5+Math.min(4,(plan.amount??0)/100);continue;}
      if(plan.handler==='castFeiCover'){if(plan.allyCount>0)score+=4+Math.min(3,plan.allyCount);continue;}
      if(plan.handler==='castFeiHeal'){if(plan.amount>0)score+=5+Math.min(4,plan.amount/100);continue;}
      if(plan.handler==='castProtectAlly'){
        const unit=s.armies.find(a=>a.id===plan.targetId);
        if(unit){const mark=(unit.statuses??[]).find(e=>e.type==='sijie'&&e.expiresAt>s.time);score+=4+Math.min(4,(unit.wounded??0)/100)+(mark?2:0);}
        continue;
      }
      if(plan.handler==='castMarkedStrike'||plan.handler==='castWeiwustrike'||plan.handler==='castLumengStrike'){
        score+=5+(plan.packets??[]).reduce((sum,packet)=>sum+Math.max(0,Math.min(packet.amount??0,s.armies.find(a=>a.id===packet.targetId)?.troops??0)),0)/100;
        continue;
      }
      if(plan.handler==='castStrike'||plan.handler==='castDuijiu'){
        const target=city(s,plan.targetId)??s.armies.find(a=>a.id===plan.targetId);
        const damage=Math.max(0,Math.min(plan.amount??0,target?.troops??Infinity));
        score+=5+damage/100;continue;
      }
      if(plan.handler==='forceReturn'){score+=6;continue;}
      if(plan.handler==='dismissOfficer'){score+=(plan.chance??0)*6;continue;}
    }
    return score;
  }
  // When the same recall has several equally valuable legal targets, stop the
  // larger column first. Other skills retain their existing deterministic order.
  function castCandidate(s,skillId,targetId,score,quote){
    const recall=(quote.plans??[]).find(plan=>plan.handler==='forceReturn');
    const troops=recall?(s.armies.find(a=>a.id===recall.targetId)?.troops??0):0;
    return {skillId,targetId,score,troops};
  }
  function recallReturning(s,quote){
    return (quote.plans??[]).some(plan=>{
      if(plan.handler!=='forceReturn')return false;
      const a=s.armies.find(unit=>unit.id===plan.targetId);
      return !!(a?.withdrawal||a?.overflowReturn||a?.march?.returning||a?.support?.returning);
    });
  }
  function preferCast(candidate,best){
    if(!best||candidate.score!==best.score)return !best||candidate.score>best.score;
    if(candidate.skillId!==best.skillId)return candidate.skillId<best.skillId;
    return candidate.troops!==best.troops?candidate.troops>best.troops:candidate.targetId<best.targetId;
  }
  function aiCastCitySkills(s){
    for(const h of s.heroes){
      if(!h.owner||h.owner===playerFaction(s)||!h.city||h.army||h.transfer||h.retreat)continue;
      const c=city(s,h.city);
      if(!c||c.owner!==h.owner)continue;
      let best=null;
      for(const def of heroSkills(h.id,s)){
        // Troop-committing orders and the dispatch ban keep their own planners.
        if(def.ai==='dispatchBan'||!SKILLS.hasHook(def,'cast')||def.id===h.skillGovernance?.skillId)continue;
        if(!skillAvailability(s,h.id,def.id).ok)continue;
        const effects=castEffects(s,h,def);
        if(!effects.length||effects.some(e=>e.kind==='modifier'||!AI_CITY_CAST_HANDLERS.has(e.handler)))continue;
        const action=skillActions[effects[0].handler];
        for(const target of action.targets(s,h,effects[0])){
          const quote=quoteSkill(s,h.id,def.id,target.id);
          if(!quote.ok||recallReturning(s,quote))continue;
          const score=aiCastScore(s,h,def,quote);
          if(score<3)continue;
          const candidate=castCandidate(s,def.id,target.id,score,quote);
          if(preferCast(candidate,best))best=candidate;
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
  function aiCastFieldSkills(s,includePlayer=false){
    for(const h of s.heroes){
      if(!h.owner||!includePlayer&&h.owner===playerFaction(s)||!h.army||h.transfer||h.retreat)continue;
      const host=casterUnit(s,h);
      if(!host||host.defense!==undefined||host.withdrawal)continue;
      const engaged=host.fighting||host.fieldTarget||host.progress>=1;
      let contact;
      let best=null;
      for(const def of heroSkills(h.id,s)){
        if(!SKILLS.hasHook(def,'cast')||!skillAvailability(s,h.id,def.id).ok)continue;
        const effects=castEffects(s,h,def);
        if(!effects.length||effects.some(e=>e.kind==='modifier'||!AI_FIELD_CAST_HANDLERS.has(e.handler)))continue;
        const selfOnly=effects.every(e=>e.selector==='self'&&(e.packets??[]).every(p=>p.target==='self'));
        if(!engaged&&selfOnly&&(contact??=aiContactLead(s,host))>fieldCastLead(effects))continue;
        const action=skillActions[effects[0].handler];
        const targets=action.targets(s,h,effects[0]),selections=targets.map(target=>target.id);
        if(effects[0].handler==='castLumengStrike')for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++)selections.push([targets[i].id,targets[j].id]);
        for(const targetId of selections){
          const quote=quoteSkill(s,h.id,def.id,targetId);
          if(!quote.ok||recallReturning(s,quote))continue;
          const score=aiCastScore(s,h,def,quote,1);
          if(score<3)continue;
          const candidate=castCandidate(s,def.id,targetId,score,quote);
          if(preferCast(candidate,best))best=candidate;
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

    // 返回施技评分、驻城施技、野战施技与施技调度的全部实现名。
    return {aiCityCastHostile,aiCityCastChoice,aiCastScore,aiCastCitySkills,fieldCastLead,aiCastFieldSkills,aiSkills};
  }
  if (typeof module !== 'undefined') module.exports = createEngineAiCasting;
  root.EngineAiCasting = createEngineAiCasting;
})(typeof globalThis!=='undefined'?globalThis:this);
