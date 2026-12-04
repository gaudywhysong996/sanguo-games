// AI 防守与战役行动（自 engine.js 拆分；九伐剧本可配置新攻势的禁用道路）。
// 单一实现：引擎在 createEngineAiOperations(deps) 里注入共享辅助函数，本模块不复制
// 城防压力、集结行军、战役状态机、机会评分或远征编成的任何规则；返回的名字就是引擎
// 重新绑定的同名绑定。职责边界：aiDefensePlan／aiSafePlan 的防守调度、aiDefendFronts 与
// aiInterceptColumns 的增援与道路拦截、armyGathering／aiArmyRoadState／aiArmyContactTime／
// aiContactLead 的行军道路读取、operationGroups／aiCapitalCampaign／aiOperationState／
// updateOperations／cancelOperation 的集结与战役状态、aiHarassment／aiRoadInterception／
// aiOpportunityStrike／aiExpedition 的试探、截击、机会进攻与正式远征，以及 aiRoadAttackWeight
// 的进攻道路减益权重，全部只在这里定义一次。
// 留在 engine.js 的共享前置件：aiArrivalTime 与 aiDecisionContext／clearAiDecisionContext／
// aiDecisionRoute（武将调遣与外交模块同样读取）、aiExpeditionPlan／aiAttachment／
// optimizeAiOfficers（编成与驻城评分簇，走 engine-ai-officers 的注入环）与 attackRoadDamageFactor
// （战斗结算所用道路倍率的只读入口，倍率本身只在剧本目录里）。
// 装配顺序：本模块依赖驻城价值、目标估值、功业窗口、外交权重与在途运输货物汇总，因此在
// engine.js 里排在外交与运输模块之后注入；反向依赖（aiDefensePlan 供驻城调遣与运输、
// armyGathering 供外交）由 engine.js 用同名转发闭包延后读取，避免 TDZ，两边都不保留第二份实现。
// 这些函数不进 GameEngine 公开 API：引擎只在 api 里继续暴露原有的同名绑定。
(function (root) {
  'use strict';
  function createEngineAiOperations(deps) {
    const {CONFIG, aiArrivalTime, aiAttachment, aiAttackRoadBlocked, aiDecisionContext, aiDecisionRoute, aiDepartureCouncils, aiExpeditionPlan, allied, armyDestination, armyRoute, armyTravelTime, attackRoadDamageFactor, canDispatchTo, city, cityCapacity, cityDefense, cityRecruitLimit, clearAiDecisionContext, combatRandom, factionMoney, factionPolicy, factionTechnologies, factionsFor, friendlyRoute, isPass, isRear, linked, log, marchMoneyRate, moraleMultiplier, routeDistance, sameBattle, send, travelTime, unitHostile, stationDefenseValue, rulerAllowsOffense, aiTroopRequirement, aiTargetDefenseFactor, aiProjectedAttackRequirement, aiTargetReinforcements, aiTargetValue, aiCityTargetBias, aiDistantTargetRoute, aiForwardedTargetBias, aiEffectiveTargetBias, aiOffenseChance, antiYellowCoalitionActive, factionAttackWeight, factionDominant, recordFactionAttack, eventWindow, supplyIncomingCargo} = deps;
  // This is an offensive-choice filter only. Keep defense, reinforcement and officer-transfer
  // routing on the ordinary road graph; existing attack orders also continue unchanged.
  const aiAttackRouteAllowed=(s,route)=>Array.isArray(route)&&route.length>1&&route.slice(1).every((to,index)=>!aiAttackRoadBlocked(s,route[index],to));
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
    const targets=s.cities.filter(t=>!isRear(t)&&!allied(s,owner,t.owner)&&canDispatchTo(s,t.owner,owner));
    // Ownership and operation status do not change during this read-only plan.
    const friendlyArmies=s.armies.filter(a=>a.owner===owner&&!a.operation);
    const plan=s.cities.filter(c=>c.owner===owner&&!isRear(c)).map(c=>{
      let attack=0,deadline=60;
      for(const a of s.armies){
        if(!unitHostile(s,c,a))continue;
        // The two fronts share reserves. Account for enemy orders already
        // assembling so the offensive rehearsal does not leave that front open.
        const arrival=context?.xingshiPreparation&&a.operation?.phase==='gather'&&a.operation.target===c.id?60:aiArrivalTime(s,a,c.id);
        if(arrival<=60){attack+=a.troops;deadline=Math.min(deadline,arrival);}
      }
      const potential=targets.filter(t=>t.id!==objective&&linked(c.id,t.id,s)).map(t=>Math.min(t.troops*.7,t.grain/CONFIG.grainPerSoldier,moneyOf(t.owner)/rateOf(t.owner))).sort((a,b)=>b-a);
      const pressure=(potential[0]||0)*.35+potential.slice(1).reduce((n,v)=>n+v*.15,0);
      // Stationed city skills raise the garrison's effective protection, so fewer troops must stay home.
      const stationDefense=attack>0?stationDefenseValue(s,c,stationCache):0;
      const protection=(1+Math.min(.4,cityDefense(c,s)))*moraleMultiplier(c.morale)*(1+Math.min(.3,stationDefense*.01));
      const staticReserve=Math.ceil(Math.max(pressure>=30?200:0,pressure/Math.max(.5,protection)));
      const reserve=Math.max(staticReserve,Math.ceil((pressure+attack*1.1)/Math.max(.5,protection)));
      // 在途运输队的兵力同样是这座城的到防：它已经扣款发车、不可召回，计入 cover 才能避免
      // 防守调度在一队运兵还在路上时再派第二队，也才会把快抵达的前线算成不再缺兵。
      let incoming=0;
      for(const a of friendlyArmies)if(!unitHostile(s,c,a)&&aiArrivalTime(s,a,c.id)<=deadline)incoming+=a.troops;
      incoming+=supplyIncomingCargo(s,c).troops;
      const cover=Math.min(cityCapacity(c,s),c.troops+incoming),need=Math.max(0,reserve-cover);
      return {c,reserve,staticReserve,incoming,need,attack,deadline,critical:need>Math.max(100,reserve*.2)};
    });
    if(context)context.defense.set(key,plan);
    return plan;
  }
  // 驻城防御的边际权重＝该城未补上的缺口／守军预留（都取 aiDefensePlan 的结果）。缺口为零
  // 的安静据点权重为 0，因此驻城收益只会影响确实需要守备的城市，不会凭空抬高任何人选。
  function aiStationRelief(d){return d?Math.min(1,Math.max(0,d.need/Math.max(1,d.reserve))):0;}
  // 来源城自身已有来敌时，它的 stationDefense 正按满额生效、抬高 aiDefensePlan 该守的预留，
  // 带走 resident 守将的代价当场全额兑现；可供兵的后方缺口比例几乎为 0，体现不了这一代价，
  // 所以按 aiDefensePlan 的同一口径全额扣回，无来敌才退回未补缺口比例。
  function aiStationSourceWeight(d){return d&&d.attack>0?1:aiStationRelief(d);}
  // reinforce 只在紧急增援己方承压城市时给出（该城的 aiDefensePlan 行）；进攻、集结、机会出击与
  // 道路拦截都不传，编队优化器因此保持原有的战斗／攻城选择。驻城收益复用同一份驻城缓存，规划只读。
  function aiOffenseDistance(s,c,objective,via=objective){
    if(s.mapId!=='jiufa'||!objective)return null;
    return deps.expeditionDistanceQuote(s,c.id,objective,{owner:c.owner,troops:0},{via})??null;
  }
  function aiDistanceReadiness(s,c,distance){
    if(!distance?.moraleLoss)return 1;
    const start=Math.max(0,Math.min(110,c.morale+deps.technologyBonus(s,c.owner,'dispatchMorale')));
    return moraleMultiplier(Math.max(0,start-distance.moraleLoss))/moraleMultiplier(start);
  }
  function aiSafePlan(s,c,objective=null,context=null,reinforce=null,distance=aiOffenseDistance(s,c,objective),assaultNeed=null){
    const defense=aiDefensePlan(s,c.owner,objective,context).find(d=>d.c===c);
    // Incoming reinforcements never authorize emptying the source before they arrive.
    const price=distance?deps.expeditionGrain(100,s,c,null,[],[],objective,(1+distance.grainIncrease)*(distance.roadGrainFactor??1))/100:CONFIG.grainPerSoldier;
    const grainBudget=objective===null||price<=0?Infinity:Math.max(0,(c.grain-factionPolicy(s,c.owner).grainReserve)/price);
    return aiExpeditionPlan(s,c,Math.min(grainBudget,Math.max(0,c.troops-defense.reserve)),objective,reinforce?{city:reinforce.c,stations:context?.stations,weight:aiStationRelief(reinforce),sourceWeight:aiStationSourceWeight(defense)}:null,assaultNeed);
  }
  function aiHostileBorders(s,c){return s.cities.filter(t=>!isRear(t)&&linked(c.id,t.id,s)&&!allied(s,c.owner,t.owner)&&canDispatchTo(s,c.owner,t.owner));}
  // A multi-front city may fund a remote rally only while its garrison matches the adjacent hostile total.
  function aiCanSupplyOffense(s,c,rally,borderCache=null){
    if(c===rally)return true;
    if(borderCache?.has(c))return borderCache.get(c);
    const borders=aiHostileBorders(s,c),allowed=borders.length<2||c.troops>=borders.reduce((n,t)=>n+t.troops,0);
    borderCache?.set(c,allowed);return allowed;
  }
  function aiDefendFronts(s,owner,context=null){
    const needs=aiDefensePlan(s,owner,null,context).filter(d=>d.need>=150).sort((a,b)=>Number(b.attack>0)-Number(a.attack>0)||b.need-a.need||a.c.id.localeCompare(b.c.id));
    for(const d of needs){
      // Capacity must absorb every column already bound for the city, including
      // reinforcements that cannot arrive before the current attack deadline.
      // 在途运输队的兵力同样占住目的城容量，否则陆路增援与运兵会一起撞进满城。
      const assigned=s.armies.filter(a=>a.owner===owner&&!unitHostile(s,a,d.c)&&a.troops>0&&!a.camped&&!a.fieldTarget&&armyDestination(a)===d.c.id).reduce((n,a)=>n+a.troops,0)+supplyIncomingCargo(s,d.c).troops;
      let room=Math.min(d.need,cityCapacity(d.c,s)-d.c.troops-assigned);
      const donors=s.cities.filter(c=>c.owner===owner&&!isRear(c)&&c.id!==d.c.id).map(c=>({c,route:aiDecisionRoute(s,c.id,d.c.id,owner,context)})).filter(x=>x.route).sort((a,b)=>routeDistance(s,a.route)-routeDistance(s,b.route));
      for(const {c} of donors){if(room<150)break;for(const order of aiSafePlan(s,c,null,context,d)){
        const n=Math.min(order.troops,Math.floor(room));if(n<150)continue;
        if(send(s,c.id,d.c.id,(n+1e-7)/c.troops,order.hero,order.deputies||[],aiAttachment(s,c,n,'defense'),false,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[]))){room-=n;clearAiDecisionContext(context);log(s,`${factionsFor(s)[owner].name}军优先增援承压据点${d.c.name}。`);}
      }}
    }
  }
  // A threatened garrison with a real surplus may step outside the walls and
  // meet the approaching column on its own road. Only a column the sortie can
  // actually beat is worth the risk; the sally then returns to its walls.
  function aiInterceptFeasible(s,c,origin,plan,need){
    const destination=city(s,origin);
    if(!destination||isRear(destination)||!linked(c.id,origin,s)||!canDispatchTo(s,c.owner,destination.owner))return false;
    if(plan[0].troops>=need){
      const order=plan[0],n=Math.min(order.troops,Math.max(150,need)),deputies=order.deputies||[];
      const quote=deps.previewExpedition(s,c.id,Math.min(.9,(n+1e-7)/c.troops),order.hero,aiAttachment(s,c,n,'defense'),deputies,aiDepartureCouncils(s,c.id,order.hero,deputies),origin,{via:origin,direct:true,path:null});
      return quote.ok&&quote.troops>=need;
    }
    return deps.withUncachedAiDispatch(()=>{
      const trial=structuredClone(s),source=city(trial,c.id);let sent=0;
      for(const order of plan){
        if(sent>=need)break;
        const n=Math.min(order.troops,Math.max(150,need-sent)),deputies=order.deputies||[];
        if(n<150||!send(trial,c.id,origin,Math.min(.9,(n+1e-7)/source.troops),order.hero,deputies,aiAttachment(trial,source,n,'defense'),true,aiDepartureCouncils(trial,c.id,order.hero,deputies)))return false;
        const sortie=trial.armies.at(-1);sortie.sallyHome=c.id;sent+=sortie.troops;
      }
      return sent>=need;
    });
  }
  function aiInterceptColumns(s,owner,context=null){
    let best=null;
    const defense=new Map(aiDefensePlan(s,owner,null,context).map(d=>[d.c,d]));
    // One pass over the armies builds everything the per-city checks need.
    const sallied=new Set(),outgoing=new Set(),inbound=new Map();
    for(const a of s.armies){
      if(a.troops<=0)continue;
      if(a.owner===owner&&a.jiufaCoupWave===undefined){if(a.sallyHome)sallied.add(a.sallyHome);outgoing.add(a.from+'>'+a.to);continue;}
      const list=inbound.get(a.to);
      if(list)list.push(a);else inbound.set(a.to,[a]);
    }
    for(const c of s.cities){
      if(c.owner!==owner||isPass(c)||isRear(c)||c.troops<=0||!rulerAllowsOffense(s,c))continue;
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
        // Exclude only this road's incoming attackers from the existing defense
        // reserve; columns approaching from other roads still threaten the city.
        let selectedAttack=0;
        for(const a of coming){
          if(a.from!==origin||!unitHostile(s,c,a))continue;
          const arrival=context?.xingshiPreparation&&a.operation?.phase==='gather'&&a.operation.target===c.id?60:aiArrivalTime(s,a,c.id);
          if(arrival<=60)selectedAttack+=a.troops;
        }
        let homeReserve=d.staticReserve;
        if(d.attack>selectedAttack){
          const station=stationDefenseValue(s,c,context?.stations??null);
          const protection=(1+Math.min(.4,cityDefense(c,s)))*moraleMultiplier(c.morale)*(1+Math.min(.3,station*.01));
          // Floor the removed contribution so rounding cannot understate the remaining reserve.
          homeReserve=Math.max(homeReserve,d.reserve-Math.floor(selectedAttack*1.1/Math.max(.5,protection)));
        }
        // Reinforcements still on the road cannot replace troops before they arrive.
        const room=Math.max(0,c.troops-homeReserve-150);
        if(room<need)continue;
        const plan=aiExpeditionPlan(s,c,room,null).filter(order=>order.hero&&order.troops>=150);
        if(plan.reduce((n,order)=>n+order.troops,0)+1e-9<need)continue;
        // Prefer the column that threatens the most troops, then the nearest one.
        const eta=(1-enemy.progress)*armyTravelTime(s,enemy),score=threat*1000-Math.min(999,eta);
        if((!best||score>best.score||score===best.score&&(enemy.id<best.enemy.id||enemy.id===best.enemy.id&&c.id<best.city.id))&&aiInterceptFeasible(s,c,origin,plan,need))best={city:c,origin,plan,need,enemy,score};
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
  const AI_FIELD_REST=Object.freeze({
    startMinimum:35,startShare:.18,resumeMinimum:15,resumeShare:.08,
    safetySeconds:24,supplyStartSeconds:36,supplyKeepSeconds:12
  });
  function aiCanRestOnRoad(s,a,defense){
    if(a.fighting||a.fieldTarget||a.progress>=1||a.withdrawal||a.overflowReturn||a.sallyHome||
      a.march?.returning||a.support||a.jiufaXingshiCampaign||a.jiufaCoupWave!==undefined||a.jiufaGuandongWave!==undefined||deps.hasStatus(s,a,'healBlock'))return false;
    if(a.operation&&(a.operation.phase==='gather'||s.armies.some(b=>b!==a&&b.owner===a.owner&&b.troops>0&&
      b.operation?.target===a.operation.target&&b.operation?.rally===a.operation.rally)))return false;
    const from=city(s,a.from),next=city(s,a.to),destination=city(s,armyDestination(a));
    if(from?.owner!==a.owner||next?.owner!==a.owner&&a.progress>.5||
      defense.get(from.id)?.attack>0||defense.get(destination?.id)?.attack>0)return false;
    if(next?.id===destination?.id&&next?.owner===a.owner&&cityCapacity(next,s)-next.troops>=a.troops&&
      (1-a.progress)*armyTravelTime(s,a)<=AI_FIELD_REST.safetySeconds)return false;
    const atCamp={...a,camped:true};
    return !s.armies.some(enemy=>enemy!==a&&aiArmyContactTime(s,atCamp,enemy)<=AI_FIELD_REST.safetySeconds);
  }
  function aiMaintainFieldCamps(s,owner,context=null){
    if(s.mapId!=='jiufa')return;
    const threshold=a=>a.camped?Math.max(AI_FIELD_REST.resumeMinimum,a.troops*AI_FIELD_REST.resumeShare)
      :Math.max(AI_FIELD_REST.startMinimum,a.troops*AI_FIELD_REST.startShare);
    const candidates=s.armies.filter(a=>a.owner===owner&&a.troops>0&&(a.camped||(a.wounded??0)>=threshold(a)));
    if(!candidates.length)return;
    const defense=new Map(aiDefensePlan(s,owner,null,context).map(row=>[row.c.id,row]));
    const supply=deps.campSupply(s);
    const reserve=factionPolicy(s,owner).grainReserve;
    candidates.sort((a,b)=>Number(b.camped)-Number(a.camped)||(b.wounded??0)/b.troops-(a.wounded??0)/a.troops||a.id.localeCompare(b.id));
    for(const a of candidates){
      const source=deps.campSupplyCity(s,a);
      const group=source&&supply.get(source.id),included=group?.armies.includes(a);
      const rate=source?deps.campGrainRate(a,s,source):0;
      const demand=(group?.rate??0)+(included?0:rate);
      const supplySeconds=a.camped?AI_FIELD_REST.supplyKeepSeconds:AI_FIELD_REST.supplyStartSeconds;
      const needsRest=a.camped?(a.wounded??0)>threshold(a):(a.wounded??0)>=threshold(a);
      const camp=!!(needsRest&&source&&!isRear(source)&&!(defense.get(source.id)?.attack>0)&&
        source.grain>=reserve+demand*supplySeconds&&aiCanRestOnRoad(s,a,defense));
      if(camp===a.camped||!deps.changeArmyCamp(s,a,camp))continue;
      if(camp){
        if(group){group.armies.push(a);group.rate+=rate;}
        else supply.set(source.id,{city:source,armies:[a],rate});
      }else if(included){
        group.armies=group.armies.filter(b=>b!==a);
        group.rate-=rate;
      }
      clearAiDecisionContext(context);
      log(s,camp?`${factionsFor(s)[owner].name}军在${city(s,a.from).name}附近扎营休整。`
        :`${factionsFor(s)[owner].name}军拔营，继续行军。`);
    }
  }
  function aiContactLead(s,a){
    let best=Infinity;
    for(const b of s.armies){if(b===a||b.troops<=0)continue;const time=aiArmyContactTime(s,a,b);if(time<best)best=time;}
    return best;
  }
  function operationGroups(s,owner){const groups=new Map();for(const a of s.armies){if(a.troops<=0||!a.operation||(owner&&a.owner!==owner))continue;const o=a.operation,key=[a.owner,o.rally,o.target].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(a);}return [...groups.values()];}
  // 只观察正式战役。短促骚扰、机会出击、守城支援不计作失败，也不改变它们的决策入口。
  const ASSAULT_HOLD=90,ASSAULT_BOOST_WINDOW=270,ASSAULT_REFILL_WINDOW=90,ASSAULT_BOOST=1.3,AI_GATHER_TIMEOUT=300;
  function assaultMemory(s,owner,target){return s.aiAssaultMemory?.find(row=>row.owner===owner&&row.target===target)??null;}
  function assaultGoal(s,owner,target,base){const row=assaultMemory(s,owner,target.id);return row?.boostUntil>s.time?Math.ceil(base*ASSAULT_BOOST):base;}
  function observeAssaults(s,owner){
    for(const row of s.aiAssaultMemory??[]){
      if(row.owner!==owner)continue;
      const target=city(s,row.target);
      if(!target||target.owner!==row.targetOwner||allied(s,owner,target.owner)){row.tracking=false;row.pendingUntil=0;row.failures=0;row.holdUntil=0;row.boostUntil=0;continue;}
      const active=s.armies.some(a=>a.owner===owner&&a.troops>0&&a.operation?.target===row.target);
      if(row.tracking){
        row.lowestTroops=Math.min(row.lowestTroops,target.troops);
        if(active)continue;
        row.tracking=false;row.pendingUntil=s.time+ASSAULT_REFILL_WINDOW;
      }
      if(!row.pendingUntil)continue;
      // 城防磨损不代表战果；只有守军确实从本次低点补回，才视为一轮徒劳攻势。
      const refill=Math.max(50,row.initialTroops*.1);
      if(target.troops>=row.initialTroops*.8&&target.troops>=row.lowestTroops+refill){
        row.pendingUntil=0;
        if(++row.failures>=2){row.failures=0;row.holdUntil=s.time+ASSAULT_HOLD;row.boostUntil=s.time+ASSAULT_BOOST_WINDOW;}
      }else if(s.time>=row.pendingUntil){row.pendingUntil=0;row.failures=0;}
    }
  }
  function beginAssault(s,owner,target){
    s.aiAssaultMemory??=[];
    let row=assaultMemory(s,owner,target.id);
    if(!row){row={owner,target:target.id,failures:0,holdUntil:0,boostUntil:0,tracking:false,pendingUntil:0,initialTroops:0,lowestTroops:0,targetOwner:target.owner};s.aiAssaultMemory.push(row);}
    if(!row.tracking){row.tracking=true;row.pendingUntil=0;row.initialTroops=target.troops;row.lowestTroops=target.troops;row.targetOwner=target.owner;}
  }
  function aiCapitalCampaign(s,owner){
    const completed=s.research?.[owner]?.completed;
    if(!Array.isArray(completed))return null;
    const tech=factionTechnologies(s,owner).find(t=>completed.includes(t.id)&&t.effects?.capitalCampaign);
    const config=tech?.effects.capitalCampaign,goal=config&&city(s,config.target);
    if(!goal||isRear(goal)||goal.owner===owner||allied(s,owner,goal.owner)||!canDispatchTo(s,owner,goal.owner)||aiCityTargetBias(s,owner,goal)<=1)return null;
    const gateway=s.cities.some(c=>c.owner===owner&&linked(c.id,goal.id,s))?goal:aiDistantTargetRoute(s,owner,goal)?.gateway;
    return gateway&&!isRear(gateway)&&canDispatchTo(s,owner,gateway.owner)?{config,goal,gateway}:null;
  }
  function aiCampaignGoal(campaign,target,requirement){return Math.max(campaign?.gateway.id===target.id?campaign.config.minimumCommitment:400,Math.ceil(requirement*(campaign?.gateway.id===target.id?campaign.config.commitmentRatio:1.15)));}
  function aiLaunchGoal(s,owner,target,campaign,requirement){
    const stronger=assaultMemory(s,owner,target.id)?.boostUntil>s.time;
    const goal=assaultGoal(s,owner,target,campaign?.gateway.id===target.id||stronger?aiCampaignGoal(campaign,target,requirement):requirement);
    // A vacant site still needs a legal army to take it.
    return s.mapId==='jiufa'?Math.max(30,goal):goal;
  }
  function aiOperationState(s,group,context=null,campaign=null){
    const target=city(s,group[0].operation.target),rally=city(s,group[0].operation.rally),owner=group[0].owner;
    const attacking=group.some(a=>a.operation.phase==='attack');
    const within=attacking?Infinity:Math.max(0,AI_GATHER_TIMEOUT-(s.time-group[0].operation.startedAt));
    const arriving=s.mapId==='jiufa'&&!attacking?group.filter(a=>!a.fighting&&!a.camped&&!a.fieldTarget&&
      (armyGathering(a)||aiArrivalTime(s,a,rally.id)<within)):group;
    const committed=arriving.reduce((n,a)=>n+a.troops,0),requirement=aiProjectedAttackRequirement(s,owner,target,context);
    const goal=s.mapId==='jiufa'?aiLaunchGoal(s,owner,target,campaign,requirement):assaultGoal(s,owner,target,aiCampaignGoal(campaign,target,requirement));
    const effective=group.reduce((n,a)=>n+a.troops*moraleMultiplier(a.morale),0),effectiveRequirement=requirement*moraleMultiplier(target.morale);
    return {group,target,rally,committed,requirement,goal,attacking,arriving,within,hopeless:attacking&&effective+1e-9<effectiveRequirement*CONFIG.aiHopelessOperationRatio};
  }
  // Large factions may press several fronts at once; slots grow every eight owned sites.
  function aiOperationLimit(s,owner){const sites=s.cities.filter(c=>c.owner===owner&&!isRear(c)).length;return sites<CONFIG.aiParallelOperationCities?1:Math.min(CONFIG.aiMaximumOperations,1+Math.floor(sites/CONFIG.aiParallelOperationCities));}
  function aiIndependentOperation(states,target,rally){return states.every(state=>state.target.id!==target.id&&state.rally.id!==rally.id&&state.target.id!==rally.id&&state.rally.id!==target.id);}
  function cancelOperation(s,a){
    const o=a.operation;delete a.operation;
    if(a.from===o.rally&&a.to===o.target){const origin=a.march?.origin??o.rally;[a.from,a.to]=[a.to,a.from];a.progress=1-a.progress;delete a.transitTrail;a.march={origin,destination:a.to,via:null,returning:true};}
    else if(a.march){a.march.destination=o.rally;a.march.via=null;a.march.returning=true;}
  }
  function updateOperations(s){
    const campaigns=new Map();
    const groups=operationGroups(s),openingAt=s.research?.wei?.eventAt?.jf_wei_caoshuang_shu;
    const openingWave=group=>group[0].owner==='wei'&&group[0].operation.startedAt===openingAt&&group.some(a=>a.jiufaXingshiAdvance===a.operation.target);
    const openingReady=groups.filter(openingWave).every(group=>group.some(a=>a.operation.phase==='attack')||
      group.every(a=>armyGathering(a)&&!a.fighting&&!a.camped)&&
      group.reduce((n,a)=>n+a.troops,0)+1e-9>=aiProjectedAttackRequirement(s,'wei',city(s,group[0].operation.target)));
    for(const group of groups){
      const o=group[0].operation,target=city(s,o.target),home=city(s,o.rally),owner=group[0].owner;
      if(!campaigns.has(owner))campaigns.set(owner,aiCapitalCampaign(s,owner));
      const campaign=campaigns.get(owner);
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
        if(s.time-o.startedAt>=AI_GATHER_TIMEOUT){for(const a of group)if(a.operation)cancelOperation(s,a);log(s,`${factionsFor(s)[owner].name}军因守城压力取消集结。`);}
        continue;
      }
      const launch=aiLaunchGoal(s,owner,target,campaign,aiProjectedAttackRequirement(s,owner,target));
      const timedOut=s.time-o.startedAt>=AI_GATHER_TIMEOUT;
      if(attacking||total+1e-9>=launch&&(!openingWave(group)||openingReady||timedOut)){for(const a of group)a.operation.phase='attack';if(!attacking)log(s,`${factionsFor(s)[owner].name}军在${home.name}城外集结${Math.floor(total)}人，联合进攻${target.name}。`);}
      else if(s.time-Math.min(...group.map(a=>a.operation.startedAt))>=AI_GATHER_TIMEOUT){for(const a of group)cancelOperation(s,a);log(s,`${factionsFor(s)[owner].name}军集结超时，返回友城休整。`);}
    }
  }
  function aiHarassment(s,owner,source,target,context=null){
    if(!source||!target||isRear(source)||isRear(target)||source.owner!==owner||allied(s,owner,target.owner)||!linked(source.id,target.id,s)||!aiAttackRouteAllowed(s,[source.id,target.id])||!rulerAllowsOffense(s,source,factionDominant(s,owner,target.owner)))return false;
    if(aiXingshiPreparation(s,owner)?.sites.includes(target.id)||s.armies.some(a=>a.owner===owner&&a.troops>0&&armyDestination(a)===target.id))return false;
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
  function aiOpportunityFeasible(s,c,target,plan){
    if(plan.length===1){
      const order=plan[0],deputies=order.deputies||[],councils=aiDepartureCouncils(s,c.id,order.hero,deputies);
      const quote=deps.previewExpedition(s,c.id,Math.min(.9,(order.troops+1e-7)/c.troops),order.hero,null,deputies,councils,target.id,{via:target.id,direct:false,path:null});
      return quote.ok&&quote.troops===order.troops;
    }
    // Separate columns share the same garrison and treasury; rehearse their actual submissions in isolation.
    return deps.withUncachedAiDispatch(()=>{
      const trial=structuredClone(s),source=city(trial,c.id);
      for(const order of plan){
        const deputies=order.deputies||[],councils=aiDepartureCouncils(trial,c.id,order.hero,deputies);
        if(!send(trial,c.id,target.id,Math.min(.9,(order.troops+1e-7)/source.troops),order.hero,deputies,null,false,councils,target.id)||trial.armies.at(-1).troops!==order.troops)return false;
      }
      return true;
    });
  }
  // A running operation occupies the faction's attack slot, but a bordering
  // city within one squad of projected defenders is cheap enough for the local
  // garrison to take directly; it never becomes a gathering operation.
  function aiOpportunityStrike(s,owner,context=null,excludeTarget=null){
    let best=null;const preparation=aiXingshiPreparation(s,owner);
    for(const t of s.cities){
      if(t.id===excludeTarget||preparation?.sites.includes(t.id)||isRear(t)||t.owner===owner||allied(s,owner,t.owner)||!canDispatchTo(s,owner,t.owner))continue;
      if(s.armies.some(a=>a.owner===owner&&a.troops>0&&armyDestination(a)===t.id))continue;
      const defenders=t.troops+aiTargetReinforcements(s,t),factor=aiTargetDefenseFactor(s,t,context),goal=Math.max(150,Math.ceil(aiTroopRequirement(s,owner,defenders*factor)*1.15));
      if(goal>400)continue;
      const dominant=factionDominant(s,owner,t.owner);
      for(const c of s.cities){
        if(c.owner!==owner||isRear(c)||!linked(c.id,t.id,s)||!aiAttackRouteAllowed(s,[c.id,t.id])||!rulerAllowsOffense(s,c,dominant))continue;
        const defense=aiDefensePlan(s,owner,t.id,context).find(d=>d.c===c);
        if(!defense||defense.attack>0||defense.critical||c.troops-defense.reserve<goal)continue;
        const intercepted=aiRoadInterception(s,owner,c.id,t.id);
        const interceptionNeed=aiTroopRequirement(s,owner,intercepted);
        // Only enlarge a cheap sortie when it can outnumber the road screen.
        const sortieGoal=goal+1e-9<interceptionNeed?Math.max(goal,Math.floor(intercepted)+1,Math.ceil(interceptionNeed-1e-9)):goal;
        if(sortieGoal>400||c.troops-defense.reserve<sortieGoal)continue;
        // A garrisoned pass can sortie without a resident officer, just as it
        // can join an ordinary planned operation with unnamed squads.
        const plan=aiExpeditionPlan(s,c,sortieGoal,t.id).filter(order=>order.hero||isPass(c)),troops=plan.reduce((n,a)=>n+a.troops,0);
        if(troops<sortieGoal)continue;
        if(intercepted>0&&troops+1e-9<aiTroopRequirement(s,owner,intercepted))continue;
        const score=aiTargetValue(s,owner,t)*aiCityTargetBias(s,owner,t)+(defenders<=0?.05:0)-defenders*factor*.0005-travelTime(c.id,t.id,s)*.001;
        if((!best||score>best.score||score===best.score&&(t.id<best.target.id||t.id===best.target.id&&c.id<best.source.id))&&aiOpportunityFeasible(s,c,t,plan))best={target:t,source:c,plan,score};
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
  // 进攻道路的减伤只参与「选哪个目标」，不参与能不能打：倍率取战斗结算给进攻方的那一份，
  // 正式攻势的终点是攻城，所以按 siege 阶段取；权重限制在 0.85～1.05，最重只扣 15% 分。
  function aiRoadAttackWeight(s,from,to){
    return Math.max(.85,Math.min(1.05,1+.375*(attackRoadDamageFactor(s,from,to,'siege')-1)));
  }
  function aiRallyArrivals(s,owner,rally,within=Infinity){
    return s.armies.filter(a=>a.owner===owner&&a.troops>0&&!a.operation&&!a.withdrawal&&armyDestination(a)===rally.id&&
      (within===Infinity||!a.fighting&&aiArrivalTime(s,a,rally.id)<=within));
  }
  function aiPrepareOffensiveRally(s,owner,rally,target,requirement,context,within=Infinity,stage=false){
    if(s.mapId!=='jiufa'||!target.owner||allied(s,owner,target.owner)||rally.owner!==owner||
      !linked(rally.id,target.id,s)||!aiAttackRouteAllowed(s,[rally.id,target.id]))return false;
    const localDistance=aiOffenseDistance(s,rally,target.id);
    if(!localDistance)return false;
    const defense=aiDefensePlan(s,owner,target.id,context);
    const station=defense.find(row=>row.c===rally);
    if(!station||station.attack>0||station.critical)return false;

    const forming=within!==Infinity;
    const arrivalWindow=stage?AI_GATHER_TIMEOUT:within;
    const incoming=supplyIncomingCargo(s,rally,arrivalWindow);
    const arriving=aiRallyArrivals(s,owner,rally,arrivalWindow);
    const attackTroops=Math.min(cityCapacity(rally,s)-station.reserve,Math.max(forming?0:300,Math.min(800,Math.ceil(requirement))));
    if(attackTroops<(forming?1:150))return false;
    const grainReserve=factionPolicy(s,owner).grainReserve;
    const grainGoal=Math.min(deps.cityGrainCapacity(rally,s),grainReserve+
      deps.expeditionGrain(attackTroops,s,rally,null,[],[],target.id,(1+localDistance.grainIncrease)*(localDistance.roadGrainFactor??1)));
    const grainNeed=Math.ceil(grainGoal-rally.grain-incoming.grain-1e-9);
    const available=rally.troops-station.reserve;
    const localTroops=forming?Math.min(available,deps.ordinaryTroops(rally)):available;
    // 备战库存还须覆盖编队器原有的七成出兵限制，不能把「可出征人数」当作城内总兵额。
    const garrisonGoal=stage?Math.min(cityCapacity(rally,s),Math.max(station.reserve+attackTroops,Math.ceil(attackTroops/CONFIG.aiSortieTroopRatio))):station.reserve+attackTroops;
    const troopNeed=Math.ceil((stage?garrisonGoal-rally.troops:attackTroops-localTroops)-incoming.troops-arriving.reduce((n,a)=>n+deps.ordinaryTroops(a),0)-1e-9);
    const grainMinimum=forming?Math.max(1,Math.min(400,grainNeed)):400;
    const troopMinimum=forming||stage?Math.max(1,Math.min(150,troopNeed)):150;
    // 新攻势的远方补给先真正入城，再从前线重新出征；仅有在途兵粮不算已经备战完成。
    // 有限到达窗口避免坏路或极远车队让前线无限等待。既有集结的补员口径不变。
    const waiting=()=>stage&&(incoming.grain>0&&rally.grain<grainGoal||
      (incoming.troops>0||arriving.length>0)&&rally.troops<garrisonGoal||arriving.some(a=>a.hero)&&!deps.localHeroes(s,rally).some(h=>h.id!==rally.governor));
    if(grainNeed<grainMinimum&&troopNeed<troopMinimum)return waiting();

    const sources=defense.filter(({c,attack,critical})=>c!==rally&&attack===0&&!critical)
      .map(({c,reserve})=>({c,reserve,path:aiDecisionRoute(s,c.id,rally.id,owner,context)}))
      .filter(({c,path})=>path&&(forming||aiOffenseDistance(s,c,target.id,rally.id)?.grainIncrease>localDistance.grainIncrease+.1))
      .map(row=>({...row,eta:forming||stage?deps.supplyTransportRoute(s,owner,row.c.id,rally.id)?.seconds??Infinity:routeDistance(s,row.path)}))
      .filter(row=>!forming&&!stage||row.eta<arrivalWindow);
    sources.sort((a,b)=>a.eta-b.eta||a.c.id.localeCompare(b.c.id));
    const canTransport=s.supplyTransports.filter(t=>t.owner===owner).length<deps.aiSupplyTransportLimit(s,owner);
    const hasLeader=forming||deps.localHeroes(s,rally).some(h=>h.id!==rally.governor)||arriving.some(a=>a.hero);
    for(const {c,reserve} of sources){
      const grainKeep=Math.max(grainReserve+800,c.troops*CONFIG.grainPerSoldier);
      const grain=grainNeed>=grainMinimum?Math.max(0,Math.floor(Math.min(1600,grainNeed,c.grain-grainKeep))):0;
      const troops=grainNeed<grainMinimum&&hasLeader?Math.max(0,Math.floor(Math.min(400,troopNeed,deps.ordinaryTroops(c)-Math.max(reserve,200)))):0;
      if(canTransport&&(grain>=grainMinimum||troops>=troopMinimum)&&deps.dispatchSupplyTransport(s,owner,c.id,rally.id,grain,0,troops).ok){
        clearAiDecisionContext(context);
        return true;
      }
      if(forming||grainNeed>=400||troopNeed<150||arriving.some(a=>a.from===c.id||a.march?.origin===c.id))continue;
      const order=aiSafePlan(s,c,null,context).find(a=>a.hero&&a.troops>=150);
      if(!order)continue;
      const n=Math.min(400,troopNeed,order.troops);
      if(send(s,c.id,rally.id,(n+1e-7)/c.troops,order.hero,order.deputies??[])){
        clearAiDecisionContext(context);
        return true;
      }
    }
    return waiting();
  }
  function aiFillRallyColumns(s,owner,rally,target,group,missing,context){
    const defense=aiDefensePlan(s,owner,target.id,context).find(row=>row.c===rally);
    if(defense.attack>0)return 0;
    const grainReserve=factionPolicy(s,owner).grainReserve;
    const rate=marchMoneyRate(s,owner);
    const distance=aiOffenseDistance(s,rally,target.id);
    const columns=group.filter(a=>armyGathering(a)&&!a.camped&&!a.fighting&&!a.fieldTarget)
      .sort((a,b)=>Number(!!b.hero)-Number(!!a.hero)||a.troops-b.troops||a.id.localeCompare(b.id));
    const headroom=a=>Math.max(0,Math.floor(deps.troopLimit(s,a.hero)-a.troops));
    let added=0;
    for(const [index,a] of columns.entries()){
      if(added>=missing)break;
      const left=Math.ceil(missing-added-1e-9);
      const peers=columns.slice(index+1).filter(b=>!!b.hero===!!a.hero&&headroom(b)>0);
      const share=Math.max(Math.ceil(left/(peers.length+1)),left-peers.reduce((n,b)=>n+headroom(b),0));
      let low=0,high=Math.floor(Math.min(share,headroom(a),deps.ordinaryTroops(rally),rally.troops-defense.reserve));
      const grainCost=n=>deps.expeditionGrain(n,s,rally,a.hero,a.deputies,[],target.id,(1+(distance?.grainIncrease??0))*(distance?.roadGrainFactor??1));
      const money=factionMoney(s,owner);
      while(low<high){
        const n=Math.ceil((low+high)/2);
        if(grainCost(n)<=rally.grain-grainReserve&&Math.ceil(n*rate-1e-9)<=money+1e-9)low=n;
        else high=n-1;
      }
      if(low<Math.min(30,share,left))continue;
      rally.troops-=low;
      rally.grain-=grainCost(low);
      deps.payFactionMoney(s,rally,Math.ceil(low*rate-1e-9));
      deps.mergeMorale(a,{troops:low,morale:rally.morale});
      a.troops+=low;
      added+=low;
      log(s,`${factionsFor(s)[owner].name}军在${rally.name}为集结部队补入${low}人。`);
    }
    if(added)clearAiDecisionContext(context);
    return added;
  }
  function aiUsableAssaultColumn(order,missing){
    return order.troops>=CONFIG.aiAssaultColumnMinimum||order.troops+1e-9>=missing;
  }
  function aiColumnRallyTime(s,source,rally,order){
    if(source===rally)return 0;
    const unit={...order,owner:source.owner};
    const route=armyRoute(s,source.id,rally.id,source.owner,unit);
    return route?deps.armyRouteTime(s,unit,route):Infinity;
  }
  function aiXingshiPreparation(s,owner){
    if(s.mapId!=='jiufa'||owner!=='wei'||!deps.aiFactions(s).includes(owner))return null;
    const tech=factionTechnologies(s,owner).find(t=>t.id==='jf_wei_caoshuang_shu');
    const config=tech?.aiCampaign,trigger=tech?.trigger;
    if(!config)return null;
    const due=deps.eventTriggerSeconds(s,tech,owner);
    const done=s.research[owner].completed;
    if(s.time<due-config.prepareSeconds||done.includes(tech.id)||
      s.research[trigger.unlessFactionTech.owner].completed.includes(trigger.unlessFactionTech.tech)||
      !s.heroes.some(h=>h.id===trigger.requiresHeroOwner&&h.owner===owner))return null;
    const heldByTarget=id=>s.factionTechnologyProfiles?.[city(s,id)?.owner]===trigger.targetProfile;
    const mainSites=trigger.sites.filter(heldByTarget);
    const sites=[...mainSites,...config.flankSites.filter(heldByTarget)];
    return mainSites.length?{...config,id:tech.id,due,mainSites,sites}:null;
  }
  function dispatchXingshiColumn(s,params,target,rally){
    if(!send(s,...params))return null;
    const a=s.armies.at(-1);
    a.march.destination=target;a.march.via=params[0]===rally?null:rally;
    a.operation={target,rally,phase:'gather',startedAt:s.time};
    a.jiufaXingshiCampaign=true;
    a.jiufaXingshiAdvance=target;
    return a;
  }
  function aiBuildXingshiFront(trial,owner,{target,rally,goal}){
    const staging=city(trial,rally.id);
    const context=aiDecisionContext();
    context.xingshiPreparation=true;
    const donors=aiDefensePlan(trial,owner,target.id,context)
      .filter(({c,attack,critical})=>!attack&&!critical&&aiCanSupplyOffense(trial,c,staging)&&rulerAllowsOffense(trial,c,factionDominant(trial,owner,target.owner)))
      .flatMap(({c})=>{
        const route=aiDecisionRoute(trial,c.id,rally.id,owner,context);
        if(!route)return [];
        return aiSafePlan(trial,c,target.id,context,null,aiOffenseDistance(trial,c,target.id,rally.id),goal)
          .filter(order=>order.troops>=CONFIG.aiAssaultColumnMinimum)
          .map(order=>({c,order,eta:aiColumnRallyTime(trial,c,staging,{...order,jiufaXingshiAdvance:target.id,march:{destination:target.id}})}));
      })
      .filter(row=>row.eta<AI_GATHER_TIMEOUT)
      .sort((a,b)=>Number(!!b.order.hero)-Number(!!a.order.hero)||a.eta-b.eta||b.order.troops-a.order.troops||a.c.id.localeCompare(b.c.id));
    const orders=[];let total=0;
    for(const {c,order} of donors){
      const direct=c===staging,destination=direct?target.id:rally.id,deputies=order.deputies??[],troops=order.troops;
      const params=[c.id,destination,(troops+1e-7)/c.troops,order.hero,deputies,aiAttachment(trial,c,troops,'attack',target.id),direct,aiDepartureCouncils(trial,c.id,order.hero,deputies),target.id];
      const army=dispatchXingshiColumn(trial,params,target.id,rally.id);
      if(!army)continue;
      if(!direct&&aiArrivalTime(trial,army,rally.id)>=AI_GATHER_TIMEOUT)return null;
      orders.push(params);total+=army.troops;
      if(total>=goal)break;
    }
    return total>=goal?{target,rally,orders,total}:null;
  }
  function aiCommitXingshiWave(s,owner,plan,preparation){
    return deps.withUncachedAiDispatch(()=>{
      const trial=structuredClone(s),fronts=[];
      if(!deps.awardEventTech(trial,owner,preparation.id))return false;
      for(const option of plan){
        const front=aiBuildXingshiFront(trial,owner,option);
        if(!front)return false;
        fronts.push(front);
      }
      // Every front spends from one trial so the same troops and stock cannot
      // qualify two attacks. Replay only after all fronts pass.
      deps.awardEventTech(s,owner,preparation.id);
      for(const {target,rally,orders} of fronts){
        for(const params of orders)dispatchXingshiColumn(s,params,target.id,rally.id);
        beginAssault(s,owner,target);
        recordFactionAttack(s,owner,target.owner);
      }
      log(s,`魏军向${fronts.map(({target})=>target.name).join('、')}同时出兵，首批共${fronts.reduce((n,f)=>n+f.total,0)}人。`);
      return true;
    });
  }
  function aiPlanXingshi(s,owner,preparation,decisionContext){
    const options=[];
    const context=aiDecisionContext();
    context.xingshiPreparation=true;
    const active=operationGroups(s,owner).map(group=>aiOperationState(s,group,context));
    for(const id of preparation.sites){
      const target=city(s,id);
      if(allied(s,owner,target.owner)||!canDispatchTo(s,owner,target.owner)||
        s.armies.some(a=>a.owner===owner&&armyDestination(a)===id))continue;
      const defense=aiDefensePlan(s,owner,id,context);
      const required=aiProjectedAttackRequirement(s,owner,target,context);
      const goal=Math.max(preparation.minimumCommitment,Math.ceil(required*preparation.commitmentRatio));
      const supportGoal=Math.max(preparation.minimumSupport,Math.ceil(required));
      for(const {c:rally,attack,critical} of defense){
        if(attack||critical||!linked(rally.id,id,s)||!aiAttackRouteAllowed(s,[rally.id,id])||!aiIndependentOperation(active,target,rally))continue;
        if(defense.some(d=>d.critical&&aiDecisionRoute(s,rally.id,d.c.id,owner,context)))continue;
        options.push({target,rally,goal,supportGoal,time:travelTime(rally.id,id,s)});
      }
    }
    options.sort((a,b)=>a.supportGoal-b.supportGoal||a.time-b.time||a.target.id.localeCompare(b.target.id)||a.rally.id.localeCompare(b.rally.id));
    const compatible=(a,b)=>a.target!==b.target&&a.rally!==b.rally;
    const primary=options.filter(row=>preparation.mainSites.includes(row.target.id));
    if(s.time>=preparation.due)for(const main of primary){
      const support=options.filter(row=>compatible(main,row)).map(row=>({...row,goal:row.supportGoal}));
      for(const [index,side] of support.entries()){
        for(const extra of support.slice(index+1)){
          if(compatible(side,extra)&&aiCommitXingshiWave(s,owner,[main,side,extra],preparation)){
            clearAiDecisionContext(decisionContext);
            return true;
          }
        }
      }
      for(const side of support)if(aiCommitXingshiWave(s,owner,[main,side],preparation)){
        clearAiDecisionContext(decisionContext);
        return true;
      }
    }
    const prepared=new Set();
    for(const {target,rally,goal,supportGoal} of options){
      if(prepared.has(rally.id)||prepared.size>=2)continue;
      const need=preparation.mainSites.includes(target.id)?goal:supportGoal;
      if(aiPrepareOffensiveRally(s,owner,rally,target,need,context)||
        aiPrepareOffensiveRally(s,owner,rally,target,need,context,AI_GATHER_TIMEOUT))prepared.add(rally.id);
    }
    if(prepared.size)clearAiDecisionContext(decisionContext);
    return false;
  }
  function aiExpedition(s,owner,context=null){
    context=context??aiDecisionContext();
    // A shared context may already have spent the emergency reinforcement pass
    // before research, so offense must not repeat it.
    if(!context.defended){aiDefendFronts(s,owner,context);context.defended=true;}
    observeAssaults(s,owner);
    const preparation=aiXingshiPreparation(s,owner);
    if(preparation&&aiPlanXingshi(s,owner,preparation,context))return;
    const campaign=aiCapitalCampaign(s,owner),activeStates=operationGroups(s,owner).map(group=>aiOperationState(s,group,context,campaign));
    // A stop-loss operation keeps its own armies but no longer holds an attack slot.
    const liveStates=activeStates.filter(state=>!state.hopeless),capitalState=campaign&&liveStates.find(state=>state.target.id===campaign.gateway.id);
    const ownedSources=s.cities.filter(c=>c.owner===owner&&!isRear(c)&&c.troops>380),sourcesFor=dominant=>ownedSources.filter(c=>rulerAllowsOffense(s,c,dominant)).map(c=>({c}));
    // Reuse only during read-only candidate evaluation, never after dispatch changes a garrison.
    const borderCache=new Map();
    // The extra slot exists only for a genuinely fundable capital assault. A
    // distant preference alone must never freeze the ordinary expansion AI.
    const campaignReady=!!campaign&&!capitalState&&liveStates.length<aiOperationLimit(s,owner)+campaign.config.reserveOperationSlots&&s.cities.some(b=>{
      if(b.owner!==owner||isRear(b)||!linked(b.id,campaign.gateway.id,s)||!aiAttackRouteAllowed(s,[b.id,campaign.gateway.id])||!aiIndependentOperation(activeStates,campaign.gateway,b))return false;
      if(aiDefensePlan(s,owner,campaign.gateway.id,context).some(d=>d.critical&&aiDecisionRoute(s,b.id,d.c.id,owner,context)))return false;
      const dominant=factionDominant(s,owner,campaign.gateway.owner);
      const total=sourcesFor(dominant).filter(({c})=>aiCanSupplyOffense(s,c,b,borderCache)&&aiDecisionRoute(s,c.id,b.id,owner,context)).reduce((n,{c})=>n+aiSafePlan(s,c,campaign.gateway.id,context,null,aiOffenseDistance(s,c,campaign.gateway.id,b.id)).reduce((v,a)=>v+a.troops,0),0);
      const memory=assaultMemory(s,owner,campaign.gateway.id);
      return !(memory?.holdUntil>s.time)&&total+1e-9>=assaultGoal(s,owner,campaign.gateway,aiCampaignGoal(campaign,campaign.gateway,aiProjectedAttackRequirement(s,owner,campaign.gateway,context)));
    });
    let state=capitalState&&capitalState.committed+1e-9<capitalState.goal?capitalState:campaignReady?null:activeStates.filter(state=>!state.hopeless&&state.committed+1e-9<state.goal).sort((a,b)=>a.committed/a.goal-b.committed/b.goal||a.target.id.localeCompare(b.target.id))[0];
    const mayOpenOperation=campaignReady||(!capitalState?.group?.length||!campaign?.config.pauseOtherNewOperations)&&liveStates.length<aiOperationLimit(s,owner)&&liveStates.every(state=>state.committed+1e-9>=state.requirement);
    if(!state&&!mayOpenOperation)state=activeStates[0];
    const openingOperation=!state;
    let group=state?.group,target=state?.target,rally=state?.rally;
    if(!target){
      const choices=[],forwardedBias=aiForwardedTargetBias(s,owner);
      const coalition=s.antiYellowCoalition,coalitionMember=antiYellowCoalitionActive(s)&&coalition.members.includes(owner);
      for(const t of s.cities){if(preparation?.sites.includes(t.id)||isRear(t)||allied(s,owner,t.owner)||!canDispatchTo(s,owner,t.owner))continue;
        const dominant=factionDominant(s,owner,t.owner);
        const coalitionTarget=coalitionMember&&t.owner===coalition.yellow;
        if(coalitionTarget&&s.armies.some(a=>a.owner===owner&&a.troops>0&&armyDestination(a)===t.id))continue;
        // All rally candidates for this target are evaluated before any orders are sent.
        let targetMetrics,targetValue;
        for(const b of s.cities.filter(c=>c.owner===owner&&!isRear(c))){
          const direct=linked(b.id,t.id,s),attackRoute=direct?[b.id,t.id]:coalitionTarget?armyRoute(s,b.id,t.id,owner):null;
          if(!attackRoute||!aiAttackRouteAllowed(s,attackRoute))continue;
          if(!aiIndependentOperation(activeStates,t,b))continue;
          if(aiDefensePlan(s,owner,t.id,context).some(d=>d.critical&&aiDecisionRoute(s,b.id,d.c.id,owner,context)))continue;
          if(!targetMetrics){
            const defenders=t.troops+aiTargetReinforcements(s,t),factor=aiTargetDefenseFactor(s,t,context),requirement=aiTroopRequirement(s,owner,defenders*factor);
            targetMetrics={defenders,factor,requirement,threshold:aiLaunchGoal(s,owner,t,campaign,requirement)};
          }
          const {defenders,factor,requirement,threshold}=targetMetrics;
          const donors=sourcesFor(dominant).filter(({c})=>aiCanSupplyOffense(s,c,b,borderCache)&&aiDecisionRoute(s,c.id,b.id,owner,context)).map(({c})=>{
            const distance=aiOffenseDistance(s,c,t.id,b.id);
            const plan=aiSafePlan(s,c,t.id,context,null,distance,threshold);
            const ready=s.mapId==='jiufa'?plan.filter(a=>aiUsableAssaultColumn(a,threshold))
              .map(a=>({troops:a.troops,eta:aiColumnRallyTime(s,c,b,a),marchWeight:distance?
                Math.max(.5,1/(1+distance.grainIncrease*.5+distance.moraleLoss/100)):1})).filter(a=>a.eta<AI_GATHER_TIMEOUT):[];
            const troops=(s.mapId==='jiufa'?ready:plan).reduce((n,a)=>n+a.troops,0);
            return {route:aiDecisionRoute(s,c.id,b.id,owner,context),troops,effective:troops*aiDistanceReadiness(s,c,distance),ready};
          });
          const total=donors.reduce((n,row)=>n+row.troops,0),effective=donors.reduce((n,row)=>n+row.effective,0);
          let gatheringTime=0,marchWeight=1;
          if(s.mapId==='jiufa'){
            let strength=0,weightedStrength=0;
            for(const order of donors.flatMap(row=>row.ready).sort((a,b)=>a.eta-b.eta)){
              const used=Math.min(order.troops,Math.max(0,threshold-strength));
              gatheringTime=order.eta;strength+=used;weightedStrength+=used*order.marchWeight;
              if(strength+1e-9>=threshold)break;
            }
            if(strength>0)marchWeight=weightedStrength/strength;
          }else gatheringTime=donors.reduce((n,{route})=>n+routeDistance(s,route),0)/CONFIG.travelSpeed;
          const marchTime=gatheringTime+(direct?travelTime(b.id,t.id,s):routeDistance(s,attackRoute)/CONFIG.travelSpeed);
          const memory=assaultMemory(s,owner,t.id);
          if(total>=30||s.mapId==='jiufa'&&t.owner&&direct&&donors.some(({route})=>route.length>1))choices.push({t,b,total,requirement,marchWeight,feasible:!(memory?.holdUntil>s.time)&&total+1e-9>=threshold,reserving:!!memory&&(memory.holdUntil>s.time||memory.boostUntil>s.time&&total+1e-9<threshold),remote:!direct,score:effective/Math.max(100,defenders*factor)*(targetValue??(targetValue=aiTargetValue(s,owner,t)))*aiEffectiveTargetBias(s,owner,t,forwardedBias)*aiRoadAttackWeight(s,attackRoute[attackRoute.length-2],attackRoute[attackRoute.length-1])*marchWeight-marchTime*.001});
        }
      }
      choices.sort((a,b)=>b.score-a.score||a.t.id.localeCompare(b.t.id)||a.b.id.localeCompare(b.b.id));
      if(!choices.length)return;
      const hasFeasible=choices.some(choice=>choice.feasible),eligible=hasFeasible?choices.filter(choice=>choice.feasible):choices.filter(choice=>!choice.reserving);
      if(!eligible.length)return;
      const capitalGateway=campaign?.gateway;
      // One best rally per target: extra bordering cities must not buy extra lottery tickets.
      const margin=Math.max(.3,Math.abs(eligible[0].score)*.3),seen=new Set();
      const candidates=eligible.filter(choice=>{
        if(seen.has(choice.t.id)||choice.score<eligible[0].score-margin)return false;
        seen.add(choice.t.id);return true;
      });
      // A feasible Han front must reach the lottery during the opening event.
      // Otherwise nearby neutral cities can exclude it before the doubled
      // attack chance is ever checked. Keep the usual shortlist after expiry.
      const deadSky=hasFeasible&&eventWindow(s,owner,'yt_deadSky');
      if(deadSky){
        const han=eligible.find(choice=>s.factionTechnologyProfiles?.[choice.t.owner]==='hanCourt');
        if(han&&!seen.has(han.t.id))candidates.push(han);
      }
      if(hasFeasible&&coalitionMember){
        const yellow=eligible.find(choice=>choice.t.owner===coalition.yellow);
        if(yellow&&!seen.has(yellow.t.id))candidates.push(yellow);
      }
      const capital=capitalGateway&&eligible.find(choice=>choice.t.id===capitalGateway.id);
      if(capital&&!seen.has(capital.t.id))candidates.push(capital);
      const weights=candidates.map(choice=>Math.max(1,1+(choice.score-eligible[0].score+margin)/margin)*factionAttackWeight(s,owner,choice.t.owner));
      if(deadSky){
        const han=candidates.map((choice,i)=>s.factionTechnologyProfiles?.[choice.t.owner]==='hanCourt'?i:-1).filter(i=>i>=0);
        const hanWeight=han.reduce((n,i)=>n+weights[i],0),otherWeight=weights.reduce((n,w)=>n+w,0)-hanWeight;
        if(hanWeight>0&&otherWeight>hanWeight)for(const i of han)weights[i]*=otherWeight/hanWeight;
      }
      if(coalitionMember){
        const yellow=candidates.map((choice,i)=>choice.t.owner===coalition.yellow?i:-1).filter(i=>i>=0);
        const yellowWeight=yellow.reduce((n,i)=>n+weights[i],0),otherWeight=weights.reduce((n,w)=>n+w,0)-yellowWeight;
        if(yellowWeight>0&&otherWeight>yellowWeight)for(const i of yellow)weights[i]*=otherWeight/yellowWeight;
      }
      if(capital){
        const index=candidates.findIndex(choice=>choice.t.id===capital.t.id),otherWeight=weights.reduce((n,w)=>n+w,0)-weights[index];
        // Keep a safe route to the capital prominent even when empty neutral
        // sites outscore its defended gateway. This affects the draw only.
        if(otherWeight>0&&weights[index]*3<otherWeight*7)weights[index]=otherWeight*7/3;
      }
      let pick=campaignReady&&capital?capital:candidates[0];
      if(!campaignReady&&candidates.length>1){
        let roll=combatRandom(s)*weights.reduce((n,w)=>n+w,0);
        for(let i=0;i<candidates.length;i++){roll-=weights[i];if(roll<0){pick=candidates[i];break;}}
      }
      const chance=aiOffenseChance(s,owner,pick.t);
      // 长途只降权，不强制先运输。复用一次战意抽签：直攻权重让出的区间用于备战，
      // 其余区间仍休整；短途兵力已能满足门槛时 marchWeight=1，维持原出兵概率。
      const directChance=chance*(pick.feasible?pick.marchWeight:1),roll=directChance<1?combatRandom(s):0;
      if(roll>=chance)return;
      if(roll>=directChance){
        aiPrepareOffensiveRally(s,owner,pick.b,pick.t,
          aiLaunchGoal(s,owner,pick.t,campaign,pick.requirement),context,Infinity,true);
        return;
      }
      if(!pick.feasible){
        if(!aiPrepareOffensiveRally(s,owner,pick.b,pick.t,pick.requirement,context))aiHarassment(s,owner,pick.b,pick.t,context);
        return;
      }
      if(pick.remote){
        let committed=0;
        for(const c of ownedSources.filter(c=>rulerAllowsOffense(s,c,factionDominant(s,owner,pick.t.owner))&&aiCanSupplyOffense(s,c,pick.b)&&aiDecisionRoute(s,c.id,pick.b.id,owner,context))){
          for(const order of aiSafePlan(s,c,pick.t.id,context)){
            if(committed+1e-9>=pick.requirement||!order.hero)break;
            if(!send(s,c.id,pick.t.id,Math.min(.9,(order.troops+1e-7)/c.troops),order.hero,order.deputies||[],aiAttachment(s,c,order.troops,'attack',pick.t.id),false,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[])))break;
            committed+=s.armies[s.armies.length-1].troops;clearAiDecisionContext(context);
          }
        }
        return;
      }
      target=pick.t;rally=pick.b;
    }
    if(preparation?.sites.includes(target.id)||rally.owner!==owner||allied(s,owner,target.owner)||!canDispatchTo(s,owner,target.owner))return;
    if(aiDefensePlan(s,owner,target.id,context).some(d=>d.critical&&aiDecisionRoute(s,rally.id,d.c.id,owner,context)))return;
    const jiufa=s.mapId==='jiufa',existing=state?.committed??0,requirement=aiProjectedAttackRequirement(s,owner,target,context);
    const goal=jiufa?aiLaunchGoal(s,owner,target,campaign,requirement):assaultGoal(s,owner,target,aiCampaignGoal(campaign,target,requirement));
    const suppressReinforcements=state?.hopeless===true;
    let committed=existing;
    const attachOperation=(c,a)=>{
      beginAssault(s,owner,target);recordFactionAttack(s,owner,target.owner);a.march.destination=target.id;a.march.via=c.id===rally.id?null:rally.id;
      a.operation={target:target.id,rally:rally.id,phase:group?.some(a=>a.operation.phase==='attack')?'attack':'gather',startedAt:group?.[0].operation.startedAt??s.time};
    };
    const within=state?.within??AI_GATHER_TIMEOUT;
    let columnCapacity=0,awaitingColumns=state?.arriving.some(a=>!armyGathering(a))??false;
    const canWaitForRally=()=>{
      if(state?.attacking||within<=0||columnCapacity+1e-9<goal)return false;
      const missing=Math.ceil(goal-committed-1e-9);
      const defense=aiDefensePlan(s,owner,target.id,context).find(row=>row.c===rally);
      if(defense.attack)return false;
      const inbound=supplyIncomingCargo(s,rally,within);
      const troops=aiRallyArrivals(s,owner,rally,within).reduce((n,a)=>n+deps.ordinaryTroops(a),inbound.troops);
      const room=Math.max(0,Math.min(cityCapacity(rally,s)-rally.troops,troops));
      const grain=Math.min(deps.cityGrainCapacity(rally,s),rally.grain+inbound.grain);
      const distance=aiOffenseDistance(s,rally,target.id);
      const cost=deps.expeditionGrain(missing,s,rally,null,[],[],target.id,(1+(distance?.grainIncrease??0))*(distance?.roadGrainFactor??1));
      if((awaitingColumns||room>0||inbound.grain>0||inbound.money>0)&&
        Math.min(deps.ordinaryTroops(rally)+room,rally.troops+room-defense.reserve)>=missing&&
        grain-factionPolicy(s,owner).grainReserve>=cost&&
        factionMoney(s,owner)+inbound.money>=Math.ceil(missing*marchMoneyRate(s,owner)-1e-9))return true;
      return aiPrepareOffensiveRally(s,owner,rally,target,missing,context,within);
    };
    if(jiufa&&!suppressReinforcements&&committed+1e-9<goal&&group?.length&&!state.attacking){
      committed+=aiFillRallyColumns(s,owner,rally,target,state.arriving,goal-committed,context);
      columnCapacity=state.arriving.reduce((n,a)=>n+Math.max(a.troops,deps.troopLimit(s,a.hero)),0);
      if(committed+1e-9<goal&&canWaitForRally())return;
    }
    // Only a faction with a clear upper hand ignores the support floor and commits full columns.
    const overwhelming=factionDominant(s,owner,target.owner),sources=sourcesFor(overwhelming);
    // Nearby donors reach the rally first, shortening the gathering window.
    const donorRoutes=new Map(sources.map(({c})=>[c.id,aiDecisionRoute(s,c.id,rally.id,owner,context)])),donorDistance=id=>donorRoutes.get(id)?routeDistance(s,donorRoutes.get(id)):Infinity;
    const compareSources=(a,b)=>Number(b.c===rally)-Number(a.c===rally)||donorDistance(a.c.id)-donorDistance(b.c.id)||a.c.id.localeCompare(b.c.id);
    if(jiufa&&!suppressReinforcements&&committed+1e-9<goal){
      const columns=sources.filter(({c})=>aiCanSupplyOffense(s,c,rally)&&donorRoutes.get(c.id)).flatMap(({c})=>
        aiSafePlan(s,c,target.id,context,null,aiOffenseDistance(s,c,target.id,rally.id),goal-committed)
          .map(order=>({c,order,eta:aiColumnRallyTime(s,c,rally,order)}))).filter(column=>column.eta<within);
      while(columns.length&&committed+1e-9<goal){
        if(canWaitForRally())break;
        const missing=goal-committed,canFinish=column=>column.order.troops+1e-9>=missing;
        const timelyStrength=column=>column.order.troops/(1+column.eta/AI_GATHER_TIMEOUT);
        columns.sort((a,b)=>Number(!!b.order.hero)-Number(!!a.order.hero)||
          Number(canFinish(b))-Number(canFinish(a))||
          (canFinish(a)&&canFinish(b)?a.eta-b.eta||a.order.troops-b.order.troops:timelyStrength(b)-timelyStrength(a))||
          compareSources(a,b));
        const {c,order}=columns.shift();
        if(!aiUsableAssaultColumn(order,missing))continue;
        const destination=c.id===rally.id?target.id:rally.id;
        const deputies=order.deputies??[],troops=order.troops;
        if(!send(s,c.id,destination,(troops+1e-7)/c.troops,order.hero,deputies,aiAttachment(s,c,troops,'attack',target.id),c===rally,aiDepartureCouncils(s,c.id,order.hero,deputies),target.id))continue;
        const a=s.armies[s.armies.length-1];attachOperation(c,a);committed+=a.troops;
        columnCapacity+=Math.max(a.troops,deps.troopLimit(s,a.hero));
        awaitingColumns||=!armyGathering(a);
        clearAiDecisionContext(context);
      }
    }
    if(!jiufa)for(const {c} of sources.sort(compareSources)){
      if(suppressReinforcements||committed>=goal||!aiCanSupplyOffense(s,c,rally)||!aiDecisionRoute(s,c.id,rally.id,owner,context))continue;
      const requirement=aiProjectedAttackRequirement(s,owner,target,context),plan=aiSafePlan(s,c,target.id,context,null,aiOffenseDistance(s,c,target.id,rally.id)).filter(order=>order.troops>=150||order.troops>requirement);
      if(!plan.length)continue;
      const commitment=.85+combatRandom(s)*.15;
      for(const planned of plan){
        const minimum=planned.troops>=150?150:Math.max(30,Math.ceil(requirement-1e-9));
        const thresholdShare=Math.max(0,Math.ceil(requirement-committed-1e-9))/planned.troops;
        const troops=overwhelming?planned.troops:Math.min(planned.troops,Math.max(minimum,Math.floor(planned.troops*Math.min(1,Math.max(commitment,thresholdShare)))));
        const destination=c.id===rally.id?target.id:rally.id;
        if(!send(s,c.id,destination,Math.min(.9,(troops+1e-7)/c.troops),planned.hero,planned.deputies||[],aiAttachment(s,c,troops,'attack',target.id),false,aiDepartureCouncils(s,c.id,planned.hero,planned.deputies||[]),target.id))break;
        clearAiDecisionContext(context);
        const a=s.armies[s.armies.length-1];attachOperation(c,a);committed+=a.troops;
        if(committed>=goal)break;
      }
    }
    // Rear garrisons also fill depleted frontier cities, without filling an already full city.
    if(!jiufa&&rally.troops<Math.min(cityRecruitLimit(rally)||CONFIG.passCapacity,400)){
      const incoming=s.armies.filter(a=>a.owner===owner&&!unitHostile(s,rally,a)&&!a.operation&&armyDestination(a)===rally.id).reduce((n,a)=>n+a.troops,0)+supplyIncomingCargo(s,rally).troops;
      let room=Math.min(cityCapacity(rally,s)-rally.troops,400-rally.troops)-incoming;
      for(const c of s.cities){if(room<150)break;if(c.owner!==owner||isRear(c)||c.id===rally.id||!aiDecisionRoute(s,c.id,rally.id,owner,context)||s.cities.some(t=>!isRear(t)&&linked(c.id,t.id,s)&&!allied(s,owner,t.owner)))continue;
        for(const order of aiSafePlan(s,c,target.id,context)){const troops=Math.min(order.troops,Math.floor(room));if(troops<150)continue;if(send(s,c.id,rally.id,(troops+1e-7)/c.troops,order.hero,order.deputies||[],aiAttachment(s,c,troops,'attack',target.id),false,aiDepartureCouncils(s,c.id,order.hero,order.deputies||[]))){room-=troops;clearAiDecisionContext(context);}}
      }
    }
    // Troops left after the operation's own needs may still take a soft neighbor.
    if(activeStates.length&&!openingOperation&&!(capitalState&&campaign?.config.pauseOtherNewOperations))aiOpportunityStrike(s,owner,context,target.id);
  }

    // 返回防守调度、道路拦截、集结／战役状态、机会进攻与远征的全部实现名。
    return {aiDefensePlan,aiSafePlan,aiHostileBorders,aiCanSupplyOffense,aiDefendFronts,aiInterceptColumns,aiMaintainFieldCamps,armyGathering,aiArmyRoadState,aiArmyContactTime,aiContactLead,operationGroups,aiCapitalCampaign,aiCampaignGoal,aiOperationState,aiOperationLimit,aiIndependentOperation,cancelOperation,updateOperations,aiHarassment,aiRoadInterception,aiOpportunityStrike,aiExpedition,aiPrepareOffensiveRally,aiRoadAttackWeight,assaultGoal,observeAssaults,beginAssault};
  }
  if (typeof module !== 'undefined') module.exports = createEngineAiOperations;
  root.EngineAiOperations = createEngineAiOperations;
})(typeof globalThis!=='undefined'?globalThis:this);
