// 战斗结算核心：武将战斗属性、加权曲线、普攻/技能伤害、损失与攻城损耗集中在此模块。
// 只做派生计算，不写存档；状态、技能、道路与功业窗口由主引擎注入（功业窗口与
// 士气阈值等较晚装配的绑定经运行期 getter 转发，避免装配阶段的 TDZ）。
(function (root) {
  'use strict';
  const SIEGE_COUNTERATTACK_FACTORS=[[1],[.9,.6],[.8,.5,.4],[.7,.4,.3]];
  function EngineCombat(deps) {
    const {PERSISTED_UNITS, CONFIG, SKILLS, EFFECTS, ENGINE_MAP, siteRulesOf, siteKindOf, siegeDefenseReduction,
      siteSiegeDefenseDamageFactor, DONGZHUO_RELIEF_ATTACK, DONGZHUO_DISPATCH_ATTACK, BINGZHOU_MIGHT_ATTACK,
      BINGZHOU_MIGHT_TAKEN, SUNJIAN_RAID_ATTACK, SUNJIAN_SIEGE_ASSAULT, technologyBonus, technologyOriginBonus, changanSiegeBonus, hasFactionTechnology,
      factionRuler, EMPTY_HEROES, allied, city, localHeroes, unitHostile, heroEffectiveStats, skillEffects,
      skillValue, attachmentEffects, ownerProvidesHook, moraleFloor, isIsolated, hasStatus, councilCombatStats,
      XINGSHI_SORTIE, armyDestination}=deps;
    function isMountain(...args){return deps.isMountain(...args);}
    function factionWindow(...args){return deps.factionWindow(...args);}
    function sunjianVeteranAttack(...args){return deps.sunjianVeteranAttack(...args);}
    function advanceMoraleThresholds(...args){return deps.advanceMoraleThresholds(...args);}
    function besiegers(...args){return deps.besiegers(...args);}
    function namedStatus(...args){return deps.namedStatus(...args);}
    function preparedStrikes(...args){return deps.preparedStrikes(...args);}
    function selfStatus(...args){return deps.selfStatus(...args);}
    function combatMoraleLossRate(...args){return deps.combatMoraleLossRate(...args);}
    function canAttack(...args){return deps.canAttack(...args);}
    function statusTaken(...args){return deps.statusTaken(...args);}
    function nearbyArmies(...args){return deps.nearbyArmies(...args);}
    function momentumDamageMultiplier(...args){return deps.momentumDamageMultiplier(...args);}
    function sortieHeroStats(h,unit){
      const base={...h};for(const g of unit.sortieAttributes||[])if(g.heroId===h.id){const rule=SKILLS.registry.byId[g.skillId]?.rules.find(r=>r.id===g.ruleId);for(const e of rule?.effects??[])if(e.handler==='departureAttributes')for(const [key,value] of Object.entries(e.attributes))base[key]+=value;}return heroEffectiveStats(base);
    }
    function baseArmyCombatStats(s,unit){
      const strength=stats=>{const stacks=namedStatus(s,unit,'moushi')?.stacks??0,factor=1+stacks*SKILLS.baimen.moushiAttribute;
        const stolen=namedStatus(s,unit,'caoSteal'),given=unit.hero==='s_cao'?s.armies.map(a=>namedStatus(s,a,'caoSteal')).find(e=>e?.sourceUnitId===unit.id):null;
        const yuan=unit.hero==='s_yuanshao'&&unit.yuanBuffUntil>s.time?SKILLS.yuanForm.healBuffAmount:0;
        return {...stats,command:Math.max(0,stats.command*factor-(stolen?.stealCommand??0)+(given?.stealCommand??0)),might:stats.might*factor+yuan,intelligence:Math.max(0,stats.intelligence*factor+yuan-(stolen?.stealIntelligence??0)+(given?.stealIntelligence??0))};};
      const original=s.heroes.find(h=>h.id===unit.hero),lead=original&&sortieHeroStats(original,unit);
      if(!lead)return strength(councilCombatStats(s,unit,{name:'无主将部队',command:40,might:30,intelligence:30,politics:0,boost:null,...unit.yuanSummon?.attributes}));
      // 主将临时属性先计入本人面板，再和副将补位值比较。
      const attributeEffects=skillEffects(s,unit,'attributes');
      lead.command+=EFFECTS.modify(0,'effectiveCommand',attributeEffects);
      lead.might+=EFFECTS.modify(0,'effectiveMight',attributeEffects);
      lead.intelligence+=EFFECTS.modify(0,'effectiveIntelligence',attributeEffects);
      const result={...lead,boost:null},keys=['command','might','intelligence'];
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
      return strength(councilCombatStats(s,unit,result));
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
      if(u.defense!==undefined){
        const attackers=besiegers(s,u);if(attackers.length<2)return attackers[0]??null;
        let best=attackers[0],bestAttack=combatModifiers(s,best).attack;
        for(let i=1;i<attackers.length;i++){
          const candidate=attackers[i],attack=combatModifiers(s,candidate).attack;
          if((bestAttack-attack||candidate.id.localeCompare(best.id))<0){best=candidate;bestAttack=attack;}
        }
        return best;
      }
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
    function commandReduction(value,commandBonus=0){const command=combatWeightedStat(value),elite=Math.max(0,Math.min(value,90)-80)*.0015+Math.max(0,Math.min(value,100)-90)*.002+Math.max(0,Math.min(value,110)-100)*.0025;return Math.min(.8,Math.min(.6,command*.0018+elite)*(1+commandBonus));}
    function modifiers(h,mightFactor=1,commandBonus=0){const commandValue=h?h.command:40,command=combatWeightedStat(commandValue),might=combatWeightedStat(h?h.might:30);return {attack:1+command*.00225+might*.0009*mightFactor,reduction:commandReduction(commandValue,commandBonus)};}
    function combatModifiers(s,u,stats=general(s,u)){
      const effects=skillEffects(s,u,'attributes');
      return modifiers(stats,EFFECTS.modify(1,'mightAttack',effects),EFFECTS.modify(0,'commandReductionBonus',effects));
    }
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
    // tickStep 每回合重置该容量记忆：重置口随模块给出，避免跨文件共享可变状态。
    function resetTickCityCapacity(){tickCityCapacity=new Map();}
    function clearTickCityCapacity(){tickCityCapacity=null;}
    function cityCapacityEntry(c,s){
      if(!tickCityCapacity||!s)return null;
      const ruler=c.owner?factionRuler(s,c.owner)?.id??'':null,record=c.owner?s.research?.[c.owner]:null,tech=record?.completed?.length??0,
        choices=record?.eventChoices??null,
        // Residents can only change capacity through their own capacity rules, so owners without any skip the scan.
        residents=c.owner&&ownerProvidesHook(s,c.owner,'capacity')?localHeroes(s,c):EMPTY_HEROES;
      let e=tickCityCapacity.get(c);
      if(e&&e.owner===c.owner&&e.governor===c.governor&&e.ruler===ruler&&e.tech===tech&&e.choices===choices&&e.residents.length===residents.length){
        let same=true;for(let i=0;i<residents.length;i++)if(e.residents[i]!==residents[i]){same=false;break;}
        if(same)return e;
      }
      tickCityCapacity.set(c,e={owner:c.owner,governor:c.governor,ruler,tech,choices,residents});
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
      if(siteRulesOf(c))return c.maxDurability+technologyBonus(s,c.owner,`siteDurability:${c.id}`);
      const e=cityCapacityEntry(c,s);
      if(e&&e.maxDurability!==undefined)return e.maxDurability;
      const value=EFFECTS.modify(c.maxDurability*(1+technologyBonus(s,c.owner,'durability')),'maxDurability',cityCapacityEffects(c,s));
      if(e)e.maxDurability=value;
      return value;
    }
    function cityDefense(c,s){const max=cityMaxDurability(c,s);return max>0?c.defense*Math.max(0,Math.min(1,c.durability/max)):0;}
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
    // 被围攻队数只有一个定义：围攻士气倍率与野战溅射比例都按它计数。
    function surroundEligible(s,unit,attacker){return attacker.troops>=150&&unitHostile(s,attacker,unit)&&canAttack(s,attacker);}
    function surroundAttackers(s,unit,group){return group.filter(b=>b!==unit&&b.fieldTarget===unit.id&&surroundEligible(s,unit,b));}
    function advanceSurroundedMorale(s,unit,opponent,seconds,incoming){
      const eligible=incoming.filter(e=>surroundEligible(s,unit,e.a));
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
    function battleTerrain(attacker,defender,s){
      if(attacker.defense!==undefined||defender.defense!==undefined)return null;
      const same=attacker.from===defender.from&&attacker.to===defender.to;
      const opposite=attacker.from===defender.to&&attacker.to===defender.from;
      return (same||opposite)?ENGINE_MAP.travelFor(s,attacker.from,attacker.to):null;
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
    function addXingshiCombatEffects(s,unit,hook,{opponent,damageKind},effects){
      const normal=hook==='damage'&&damageKind==='normal';
      if(!normal&&hook!=='loss')return;
      const target=unit.jiufaXingshiAdvance;
      if(unit.arrived||unit.withdrawal||unit.overflowReturn||unit.march?.returning||
        armyDestination(unit)!==target||city(s,target)?.owner!=='shu'||
        (opponent?.defense!==undefined&&opponent.id!==target)||!unitHostile(s,unit,opponent))return;
      if(normal)effects.push({kind:'modifier',stat:'damageDealt',operation:'percent',value:XINGSHI_SORTIE.normalDamage});
      effects.push({kind:'modifier',stat:'damageTaken',operation:'percent',value:-XINGSHI_SORTIE.damageReduction});
    }
    function attackDamage(s,attacker,defender,defense,roll,extra=true,ambush=false,charge=false,attackTroopCap=Infinity,openingSiegeMultiplier=1){
      if(!canAttack(s,attacker))return {amount:0,critical:false};
      const realDefender=defender;
      if(attackSeesThrough(s,attacker,defender))defender={...defender,statuses:(defender.statuses||[]).filter(e=>e.negative||!selfStatus(s,defender,e))};
      const piercing=hasStatus(s,attacker,'pierce');
      const [ha,hd]=combatPairStats(s,attacker,defender),ma=combatModifiers(s,attacker,ha),md=combatModifiers(s,defender,hd);
      // Army combat stats already include the strategist's intelligence; cities select separately.
      const ia=attacker.defense!==undefined?strategist(s,attacker):ha,id=defender.defense!==undefined?strategist(s,defender):hd;
      const battle=attacker.defense!==undefined||defender.defense!==undefined?'siege':'field';
      const criticalEffects=skillEffects(s,attacker,'damage',{battle,damageKind:'normal',opponent:realDefender});
      const chance=Math.min(1,EFFECTS.modify(criticalChance(ia?.intelligence??30,id?.intelligence??30),'criticalChance',criticalEffects));
      const critical=ambush||chance>0&&roll()<chance;
      const terrain=battleTerrain(attacker,defender,s);
      const context={terrainId:terrain?.terrainId??null,waterType:terrain?.waterType??'none',terrainTags:terrain?.terrainTags??[],battle,targetKind:defender.defense!==undefined?'city':'army',damageKind:'normal'};
      // These damage queries use the same terrain context; collect only when needed.
      let terrainEffects;const terrainValue=(stat,base)=>EFFECTS.modify(base,stat,terrainEffects??(terrainEffects=skillEffects(s,attacker,'damage',context)));
      const wallIgnore=defender.defense!==undefined?Math.max(0,Math.min(1,skillValue(s,attacker,'damage','wallReductionIgnore',0,{...context,opponent:realDefender}))):0;
      const effectiveDefense=piercing?0:defense*(1-defensePenetration(ia))*(1-wallIgnore);
      const commandTaken=piercing?1:1-md.reduction*(hasStatus(s,defender,'stripArmor')?.5:1);
      const base=troopBaseDamage(Math.min(attacker.troops,attackTroopCap))*ma.attack*commandTaken*(1-effectiveDefense)*(critical?(hasStatus(s,attacker,'tigerMark')?Math.max(1,EFFECTS.modify(CONFIG.criticalDamageMultiplier+CONFIG.criticalDamageBonus,'criticalDamage',criticalEffects)):EFFECTS.modify(CONFIG.criticalDamageMultiplier+CONFIG.criticalDamageBonus,'criticalDamage',criticalEffects)):1);
      const chargeFactor=charge?1+(attachmentEffects(attacker,terrain,s).charge-1)*terrainValue('chargeBonus',1):1;
      const prepared=preparedStrikes(s,attacker,realDefender,context);
      const assaultBonus=defender.defense!==undefined&&s.factionTechnologyProfiles?.[attacker.owner]==='sunjian'&&hasFactionTechnology(s,attacker.owner,'sj_xiandeng')&&attacker.to===defender.id?SUNJIAN_SIEGE_ASSAULT:0;
      const timedAttack=factionWindow(s,attacker.owner,'sj_pobai','sjGloryAt')?.1:0;
      const veteranAttack=sunjianVeteranAttack(s,attacker.owner),mightAttack=attacker.bingzhouMight?1+BINGZHOU_MIGHT_ATTACK:1,reliefAttack=attacker.dzReliefAttack?1+DONGZHUO_RELIEF_ATTACK:1,rewardAttack=attacker.dzRewardAttack?1+DONGZHUO_DISPATCH_ATTACK:1;
      const yuanmen=namedStatus(s,realDefender,'yuanmen'),yuanmenBonus=attacker.hero==='s_lvbu'&&yuanmen?.sourceUnitId===attacker.id?yuanmen.stacks*.02:0;
      const weiwu=(namedStatus(s,attacker,'weiwu')?.stacks??0)*SKILLS.caowei.weiwuDamage;
      const outgoing=EFFECTS.modify(base*chargeFactor*attachmentEffects(attacker,terrain,s).attack*(1+technologyBonus(s,attacker.owner,'attack')+timedAttack+veteranAttack)*(1+assaultBonus)*(attacker.sjRaidBonus?1+SUNJIAN_RAID_ATTACK:1)*reliefAttack*rewardAttack*mightAttack,'damageDealt',[...skillEffects(s,attacker,'damage',{...context,opponent:defender,mightGap:(ha?.might??30)-(hd?.might??30)}),...(weiwu?[{kind:'modifier',stat:'damageDealt',operation:'percent',value:weiwu}]:[]),...(yuanmenBonus?[{kind:'modifier',stat:'damageDealt',operation:'percent',value:yuanmenBonus}]:[]),...prepared.map(r=>({kind:'modifier',stat:'damageDealt',operation:'percent',value:r.effect.damageBonus,sourceId:r.heroId,skillId:r.skillId}))])*(hasStatus(s,realDefender,'shield')?skillValue(s,attacker,'damage','shieldTargetMultiplier',1,{...context,opponent:realDefender}):1);
      const defenderDamageEffects=skillEffects(s,defender,'damage',{...context,opponent:attacker,mightGap:(hd?.might??30)-(ha?.might??30)});
      const incomingEffects=defenderDamageEffects.filter(e=>!piercing||e.value>=0);
      const chargeGuards=incomingEffects.filter(e=>e.stat==='chargeDamageTaken').map(e=>({...e,stat:'damageTaken'}));
      // Rank charge-only skill reductions together with ordinary reductions on the extra component.
      const received=chargeFactor>1&&chargeGuards.length?EFFECTS.modify(outgoing/chargeFactor,'damageTaken',incomingEffects)+EFFECTS.modify(outgoing-outgoing/chargeFactor,'damageTaken',[...incomingEffects,...chargeGuards]):EFFECTS.modify(outgoing,'damageTaken',incomingEffects);
      const attachments=attachmentEffects(defender,terrain,s),ignoreShield=Math.max(0,Math.min(1,skillValue(s,attacker,'damage','shieldReductionIgnore',0,{...context,opponent:realDefender})));
      const attachmentTaken=piercing?1+attachments.vulnerability:attachments.taken+(ignoreShield>0?(attachmentEffects({...defender,shields:0},terrain,s).taken-attachments.taken)*ignoreShield:0);
      const entrenched=terrain&&isMountain(terrain.terrainId)&&hasStatus(s,defender,'holdTerrain')&&!piercing&&s.armies.filter(a=>a.fighting&&a.fieldTarget===defender.id&&!allied(s,a.owner,defender.owner)&&battleTerrain(a,realDefender,s)&&nearbyArmies(a,realDefender)).length>=2;
      const statusFactor=statusTaken(s,defender,false,piercing,battle==='field')*(entrenched?.85:1);
      const formationTaken=realDefender.bingzhouMight?1-BINGZHOU_MIGHT_TAKEN:1;
      let defendedDamage=received*attachmentTaken*formationTaken;
      const amplifier=piercing?1:EFFECTS.modify(1,'damageReductionAmplifier',defenderDamageEffects);
      const bonus=piercing?0:EFFECTS.modify(0,'damageReductionBonus',defenderDamageEffects);
      if(amplifier>1||bonus>0){
        // Hold vulnerabilities constant while comparing damage with and without mitigation.
        const unmitigated=EFFECTS.modify(outgoing/commandTaken,'damageTaken',incomingEffects.filter(e=>e.value>=0))
          *(1+attachments.vulnerability)*statusTaken(s,defender,false,true,battle==='field');
        const mitigated=defendedDamage*statusFactor;
        const extraReduction=Math.max(0,unmitigated-mitigated)*(amplifier-1)+unmitigated*bonus*amplifier;
        defendedDamage=Math.max(0,mitigated-extraReduction)/statusFactor;
      }
      const adjusted=defendedDamage*(hasStatus(s,attacker,'panic')?.9:1)*(hasStatus(s,attacker,'weakness')?.8:1)*(hasStatus(s,attacker,'inspired')?1.1:1)*(hasStatus(s,attacker,'berserk')?EFFECTS.statusDefinitions.berserk.normalDamageDealt:1)*momentumDamageMultiplier(s,attacker)*statusFactor;
      const morale=moraleMultiplier(attacker.morale),moraleFactor=morale<1&&hasStatus(s,attacker,'cowardice')?1-2*(1-morale):morale;
      const map=ENGINE_MAP.forState(s),roadRelief=Math.min(1,Math.max((attacker.jiufaReserve?.stacks??0)*SKILLS.jiufaReserve.roadReliefPerStack,terrainValue('roadDamageReduction',0)));
      const terrainTypeDamage=terrain?map.terrainTypes[terrain.terrainId]?.damage??1:1;
      const rawTerrainDamage=(terrain&&(hasStatus(s,attacker,'waterCombat')||terrainValue('waterDamageImmunity',0)>0)?terrainTypeDamage:(terrain?.damageFactor??1))/(terrain&&isMountain(terrain.terrainId)&&skillValue(s,attacker,'movement','mountainPenaltyImmunity',0,{terrainId:terrain.terrainId})>0?terrainTypeDamage:1);
      let terrainDamage=terrainValue('terrainDamage',rawTerrainDamage);
      if(roadRelief&&terrain&&map.id===ENGINE_MAP.defaultId)terrainDamage+=ENGINE_MAP.roadPenaltyRecovery(terrainDamage,roadRelief);
      // 守城方据点承受的普通攻击伤害减免（筑城高垒永久、京师告急限时窗口）全部取自 siegeDefenseReduction。
      const wallGuard=context.battle==='siege'&&defender.defense!==undefined?siegeDefenseReduction(s,defender.owner):0;
      let mapCombat=map.id===ENGINE_MAP.defaultId?1:context.battle==='siege'?(attacker.defense!==undefined?map.combatDamageFactor('siege','defender'):map.combatDamageFactor('siege','attacker',attacker.from,attacker.to,roadRelief)):map.combatDamageFactor('field','attacker',terrain?.from,terrain?.to,roadRelief);
      // Local site improvements add percentage points to the map's existing siege-immunity layer.
      // Divide by its remaining damage factor so road penalties and the scenario's base siege factor stay multiplicative.
      if(context.battle==='siege'&&attacker.defense===undefined){
        const targetProfile=s.factionTechnologyProfiles?.[defender.owner],ignore=(targetProfile?technologyBonus(s,attacker.owner,`siteSiegeIgnoreReduction:${targetProfile}:${defender.id}`):0)+changanSiegeBonus(s,attacker,defender,'ignore');
        mapCombat*=siteSiegeDefenseDamageFactor(s,defender.owner,defender.id,ignore);
        mapCombat*=EFFECTS.modify(1,'siegeGarrisonDamageTaken',defenderDamageEffects);
        const directedBonus=technologyOriginBonus(s,attacker,defender,'siteSiegeAttackBonusByOrigin')+changanSiegeBonus(s,attacker,defender,'attack'),targetKind=targetProfile?siteKindOf(defender):null;
        const kindBonus=targetProfile&&targetKind?technologyBonus(s,attacker.owner,`siteSiegeAttackBonusAgainstProfileByKind:${targetProfile}:${targetKind}`):0;
        mapCombat*=1+technologyBonus(s,attacker.owner,`siteSiegeAttackBonus:${defender.id}`)+(targetProfile?technologyBonus(s,attacker.owner,`siteSiegeAttackBonusAgainstProfile:${targetProfile}:${defender.id}`):0)+kindBonus+directedBonus;
      }
      let amount=Math.min(defender.troops,Math.max(1,Math.round(adjusted*mapCombat*openingSiegeMultiplier*(1-wallGuard)*(context.battle==='field'&&attacker.troops>300&&hasStatus(s,attacker,'yellowHeaven')?1.2:1)*(1+.03*(namedStatus(s,attacker,'fervor')?.targetId===realDefender.id?(namedStatus(s,attacker,'fervor')?.stacks??0):0))*(1+.1*Math.min(3,Math.floor((namedStatus(s,attacker,'chargeUp')?.idle??0)/5)))*terrainDamage*(ambush?1.4:1)*moraleFactor*(namedStatus(s,attacker,'lastStand')?.damageUntil>s.time?1.15:1))));
      const attempted=amount>0,missChance=EFFECTS.modify(normalMissChance(realDefender),'missChance',defenderDamageEffects,{max:1});
      const missed=attempted&&missChance>0&&roll()<missChance;
      const blockChance=EFFECTS.modify(normalBlockChance(realDefender),'blockChance',defenderDamageEffects,{max:1});
      const blocked=attempted&&!missed&&blockChance>0&&roll()<blockChance;
      if(missed||blocked)amount=0;
      let criticalHits=critical&&!missed&&!blocked&&amount>0?1:0;
      let criticalAmount=criticalHits?amount:0;
      const strikeParts=[{amount,criticalHits,attempted}];
      if(extra&&attempted&&hasStatus(s,attacker,'doubleStrike')&&roll()<.2){const extraHit=attackDamage(s,attacker,defender,defense,roll,false,false,false,attackTroopCap);if(!criticalAmount)criticalAmount=extraHit.criticalAmount??0;amount=Math.min(defender.troops,amount+extraHit.amount);criticalHits+=extraHit.criticalHits??0;strikeParts.push(...extraHit.strikeParts);}
      return {amount,critical,criticalHits,criticalAmount,strikeParts,prepared,blocked,missed,mightGap:(ha?.might??30)-(hd?.might??30)};
    }
    function losses(s,a,b,defA=0,defB=0,roll=()=>combatRandom(s)){
      const hitA=attackDamage(s,a,b,defB,roll),hitB=attackDamage(s,b,a,defA,roll);
      return {a:hitB.amount,b:hitA.amount,critA:hitA.critical,critB:hitB.critical};
    }
    function siegeCounterattackFactor(attackerCount,rank=0){
      const row=SIEGE_COUNTERATTACK_FACTORS[Math.max(1,Math.min(attackerCount,SIEGE_COUNTERATTACK_FACTORS.length))-1];
      return row[rank]??row.at(-1);
    }
    function siegeCounterattackFactors(sieges){
      const factors=new Map();
      for(const entries of sieges.values()){
        // Rank a snapshot without changing settlement order. Stable ties keep army order.
        const ranked=entries.filter(({a})=>a.troops>0).sort((left,right)=>right.a.troops-left.a.troops||right.seconds-left.seconds);
        ranked.forEach(({a},index)=>factors.set(a,siegeCounterattackFactor(ranked.length,index)));
      }
      return factors;
    }
    return {resetTickCityCapacity, clearTickCityCapacity, sortieHeroStats, baseArmyCombatStats, general, strategist, combatPairStats, combatOpponent,
      armyCombatStats, weightedStat, combatWeightedStat, commandReduction, modifiers, combatModifiers,
      gapCriticalChance, criticalChance, defensePenetration, combatRandom, cityCapacityEntry, cityCapacityEffects,
      cityMaxDurability, cityDefense, moraleMultiplier, advanceMorale, surroundEligible, surroundAttackers,
      advanceSurroundedMorale, mergeMorale, battleTerrain, troopBaseDamage, attackSeesThrough, normalBlockChance,
      normalMissChance, attackDamage, losses, siegeCounterattackFactor, siegeCounterattackFactors, addXingshiCombatEffects};
  }
  if(typeof module!=='undefined')module.exports=EngineCombat;
  root.EngineCombat=EngineCombat;
})(typeof globalThis!=='undefined'?globalThis:this);
