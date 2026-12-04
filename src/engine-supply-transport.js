// 粮钱兵运输与玩家自动后方补给（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 createEngineSupplyTransport(deps) 里注入共享辅助函数，本模块不复制
// 报价、扣费、推进、满仓、道路失守、AI 配额或运输存档校验规则；返回的名字就是引擎
// 重新绑定的同名绑定。migrateSupplyTransports／validateSupplyTransports 只提供
// validate 的运输补缺与运输字段校验（含非全国档携带运输字段的拒绝）两段，泛用格式、
// RNG、数值检查仍全部留在 engine.js，且这两段不进 GameEngine 公开 API。
(function (root) {
  'use strict';
  function createEngineSupplyTransport(deps) {
    const {HELUO_MOBILIZATION,eventWindow}=deps;
    const {CONFIG, ENGINE_MAP, aiDefensePlan, addCityGrain, addCityMoney, aiHostileBorders, allied, city, cityCapacity, cityGrainCapacity, cityMoneyCapacity, cityRecruitLimit, exactKeys, factionsFor, factionPolicy, friendlyRoute, isRear, linked, log, ordinaryTroops, playerFaction, relationObject, roadDistance, routeDistance, technologyBonus} = deps;
  const SUPPLY_KEEP_RATIOS=[0.2,0.5];
  // Coarse batch thresholds keep the player's automatic depots from trickling one
  // tiny convoy every AI pass; the target's in-flight cargo is reserved first.
  const AUTO_SUPPLY={grainMin:400,moneyMin:200,troopsMin:100,grainMax:1600,moneyMax:1000,troopsMax:500};
  const transportKeys=['id','owner','origin','destination','route','leg','progress','grain','money'];
  // AI 运兵三项：留存比例、单队最低与最高人数、以及在选线评分里每个兵折算的分值。
  // 只在这一处定义，评分与裁剪共用，测试与文档按同一口径引用。
  const AI_TROOP_SUPPLY=Object.freeze({keepRatio:.35,min:100,max:400,value:2});
  const defaultSupplyPolicy=()=>({enabled:false,keepRatio:0.2});
  // 在途货物的唯一汇总口径：目的地与归属同时匹配才算这支车城的到货。发车裁剪、AI 粮草目标、
  // 玩家自动补给的预留，以及 engine-ai-operations／engine-ai-targeting 读的守军到防都是这一份。
  function supplyIncomingCargo(s,c,within=Infinity){let grain=0,money=0,troops=0;for(const t of s?.supplyTransports??[])if(t.destination===c.id&&t.owner===c.owner&&
    (within===Infinity||supplyTransportArrival(s,t)<=within)){grain+=t.grain??0;money+=t.money??0;troops+=t.troops??0;}return {grain,money,troops};}
  function playerSupplyPolicy(s){const p=s?.playerSupply;return p?{enabled:p.enabled,keepRatio:p.keepRatio}:defaultSupplyPolicy();}
  function setPlayerSupplyPolicy(s,policy){
    if(!s||(s.scenario!=='world'&&!(s.scenario==='map'&&s.mapId==='jiufa')))throw Error('自动补给仅用于全国战局');
    if(s.observer===true||!playerFaction(s))throw Error('观察者不可配置自动补给');
    if(!relationObject(policy)||!exactKeys(policy,['enabled','keepRatio'])||typeof policy.enabled!=='boolean'||!SUPPLY_KEEP_RATIOS.includes(policy.keepRatio))throw Error('自动补给配置无效');
    s.playerSupply={enabled:policy.enabled,keepRatio:policy.keepRatio};
    return playerSupplyPolicy(s);
  }
  function supplyTransportRoute(s,owner,from,to){
    if(!s||(s.scenario!=='world'&&s.scenario!=='map')||s.ended||!Object.hasOwn(factionsFor(s),owner)||from===to)return null;
    const map=ENGINE_MAP.forState(s);
    if(map.id===ENGINE_MAP.defaultId){
      const path=friendlyRoute(s,from,to,owner,false);
      return path?{path,seconds:routeDistance(s,path)/CONFIG.travelSpeed}:null;
    }
    const plan=map.transportPlan(from,to,id=>{
      const c=city(s,id);
      return c?.owner===owner&&(!isRear(c)||id===from||id===to);
    });
    return plan?{path:plan.path,seconds:plan.seconds/supplySpeedFactor(s,owner,from,to)}:null;
  }
  function supplySpeedFactor(s,owner,from,to){return 1+technologyBonus(s,owner,`siteSupplySpeedByRoute:${from}:${to}`);}
  function quoteSupplyTransport(s,owner,from,to,grain=0,money=0,troops=0){
    const plan=supplyTransportRoute(s,owner,from,to);
    if(!plan)return {ok:false,reason:'route'};
    const source=city(s,from),validAmount=n=>Number.isSafeInteger(n)&&n>=0;
    if(!validAmount(grain)||!validAmount(money)||!validAmount(troops)||grain+money+troops<=0)return {ok:false,reason:'amount'};
    if(source.grain+1e-9<grain)return {ok:false,reason:'grain'};
    if(source.money+1e-9<money)return {ok:false,reason:'money'};
    // Troops travel as ordinary soldiers; special unit counts stay in the source city.
    if(troops>0&&(source.troops+1e-9<troops||ordinaryTroops(source)+1e-9<troops))return {ok:false,reason:'troops'};
    return {ok:true,route:plan.path,time:plan.seconds,grain,money,troops};
  }
  function dispatchSupplyTransport(s,owner,from,to,grain=0,money=0,troops=0){
    const q=quoteSupplyTransport(s,owner,from,to,grain,money,troops);if(!q.ok)return q;
    const source=city(s,from),id='s'+s.nextSupplyTransport++,transport={id,owner,origin:from,destination:to,route:q.route,leg:0,progress:0,grain,money};
    if(troops>0)transport.troops=troops;
    source.grain-=grain;source.money-=money;source.troops-=troops;
    s.supplyTransports.push(transport);
    // Routine AI convoys are shown on the map/army panel; only the player's own
    // orders belong in the 40-line military feed.
    if(owner===playerFaction(s))log(s,`${factionsFor(s)[owner].name}从${source.name}向${city(s,to).name}发出运输队，运送${grain}粮、${money}钱${troops>0?`、${troops}兵`:''}。`);
    return {...q,id};
  }
  function supplyTransportPosition(t){return {from:t.route[t.leg],to:t.route[t.leg+1],progress:t.progress};}
  function supplyEdgeCost(s,map,from,to){return map.id===ENGINE_MAP.defaultId?roadDistance(from,to,s):map.travel(from,to)?.seconds;}
  function supplyTransportArrival(s,t){
    const map=ENGINE_MAP.forState(s);
    let remaining=0;
    for(let leg=t.leg;leg<t.route.length-1;leg++){
      const from=t.route[leg],to=t.route[leg+1],edge=supplyEdgeCost(s,map,from,to);
      if(city(s,to)?.owner!==t.owner||!Number.isFinite(edge))return Infinity;
      remaining+=edge*(leg===t.leg?1-t.progress:1);
    }
    return remaining/(map.id===ENGINE_MAP.defaultId?CONFIG.travelSpeed:supplySpeedFactor(s,t.owner,t.origin,t.destination));
  }
  function advanceSupplyTransports(s,dt){if(!s.supplyTransports?.length)return;
    const map=ENGINE_MAP.forState(s),ownMap=map.id!==ENGINE_MAP.defaultId,step=ownMap?dt:CONFIG.travelSpeed*dt;
    const completed=new Set();
    for(const t of s.supplyTransports){let distance=ownMap?step*supplySpeedFactor(s,t.owner,t.origin,t.destination):step;
      while(distance>1e-9&&!completed.has(t.id)){
        const from=city(s,t.route[t.leg]),to=city(s,t.route[t.leg+1]);
        // 发车时货物已从起点扣走，起点或身后据点易手都与在途车队无关；只有当前路段前方据点
        // 落入敌手才算道路失守。弃城撤离（死诸葛走生仲达）把起点改为中立因此不再需要专门放行。
        if(!from||!to||to.owner!==t.owner){
          const cargo=[`${Number(t.grain.toFixed(2))}粮`,`${Number(t.money.toFixed(2))}钱`];
          if((t.troops??0)>0)cargo.push(`${t.troops}兵`);
          log(s,`${factionsFor(s)[t.owner].name}运输队道路失守，所载${cargo.join('、')}损失。`);completed.add(t.id);break;}
        if(t.progress>=1-1e-9){
          if(t.leg<t.route.length-2){t.leg++;t.progress=0;continue;}
          const receivedGrain=addCityGrain(to,t.grain,s),receivedMoney=addCityMoney(to,t.money,s);
          let receivedTroops=0;
          if((t.troops??0)>0){receivedTroops=Math.min(t.troops,Math.floor(Math.max(0,cityCapacity(to,s)-to.troops)+1e-9));to.troops+=receivedTroops;t.troops-=receivedTroops;if(t.troops<=1e-9)delete t.troops;}
          t.grain-=receivedGrain;t.money-=receivedMoney;
          if((receivedGrain>0||receivedMoney>0||receivedTroops>0)&&t.owner===playerFaction(s)){
            const cargo=[`${Number(receivedGrain.toFixed(2))}粮`,`${Number(receivedMoney.toFixed(2))}钱`];
            if(receivedTroops>0)cargo.push(`${receivedTroops}兵`);
            log(s,`${to.name}接收运输队${cargo.join('、')}。`);
          }
          if(t.grain<=1e-9&&t.money<=1e-9&&(t.troops??0)<=1e-9)completed.add(t.id);
          break;
        }
        const edge=supplyEdgeCost(s,map,from.id,to.id),remaining=edge*(1-t.progress);
        if(distance+1e-9<remaining){t.progress+=distance/edge;distance=0;}else{distance-=remaining;t.progress=1;}
      }
    }
    s.supplyTransports=s.supplyTransports.filter(t=>!completed.has(t.id));
  }
  // Convoy slots scale with the faction's holdings; a fixed three is far too few
  // once a faction owns most of the map.
  function aiSupplyTransportLimit(s,owner){return Math.min(8,Math.max(3,Math.ceil(s.cities.filter(c=>c.owner===owner).length/3)));}
  function heluoSupplyPriority(s,owner){
    return s.mapId==='jiufa'&&owner==='wei'&&eventWindow(s,owner,HELUO_MOBILIZATION.id)?HELUO_MOBILIZATION.effects.supplyPriority:null;
  }
  // 九伐地图的后方据点没有常规陆路腹地运输调度：它只能把盈余直接送到相邻据点。
  // 此调度对玩家与 AI 一视同仁，不落盘运输策略；在 AI 节拍内每个势力最多发出一队后方补给。
  function rearAutoSupplyTransport(s,owner){
    if(!s||s.scenario!=='map'||s.ended||!Object.hasOwn(factionsFor(s),owner))return false;
    const holdings=s.cities.filter(c=>c.owner===owner),rears=holdings.filter(isRear),active=(s.supplyTransports||[]).filter(t=>t.owner===owner);
    if(!rears.length||active.length>=aiSupplyTransportLimit(s,owner)||active.some(t=>isRear(city(s,t.origin))))return false;
    const defense=aiDefensePlan(s,owner),incoming=id=>supplyIncomingCargo(s,city(s,id)),priority=heluoSupplyPriority(s,owner);let best=null;
    for(const source of rears){
      const grainKeep=Math.min(cityGrainCapacity(source,s),Math.max(1600,cityGrainCapacity(source,s)*.2)),moneyKeep=Math.min(cityMoneyCapacity(source,s),cityMoneyCapacity(source,s)*.2);
      const grainSurplus=Math.max(0,source.grain-grainKeep),moneySurplus=Math.max(0,source.money-moneyKeep),troopKeep=Math.max(cityCapacity(source,s)*AI_TROOP_SUPPLY.keepRatio,defense.find(x=>x.c===source)?.reserve??0),troopSurplus=Math.max(0,ordinaryTroops(source)-troopKeep);
      for(const target of holdings){
        if(target===source||isRear(target)||priority?.rear===source.id&&target.id!==priority.hub||!supplyTransportRoute(s,owner,source.id,target.id))continue;
        const depot=priority?.rear===source.id&&target.id===priority.hub;
        const d=defense.find(x=>x.c===target),front=aiHostileBorders(s,target).length>0||!!d&&(d.attack>0||d.need>0),loads=incoming(target.id),grainCap=cityGrainCapacity(target,s),moneyCap=cityMoneyCapacity(target,s),grainGoal=Math.min(grainCap,front?Math.max(2400,Math.min(target.troops,800)*CONFIG.grainPerSoldier+2400):grainCap*.6),moneyGoal=moneyCap*(front?.6:.45),grainNeed=Math.max(0,grainGoal-target.grain-loads.grain),moneyNeed=Math.max(0,moneyGoal-target.money-loads.money);
        let grain=Math.floor(Math.min(1600,depot?grainCap-target.grain-loads.grain:grainNeed,grainSurplus)),money=Math.floor(Math.min(1000,moneyNeed,moneySurplus)),troops=0;
        if(grain<400)grain=0;if(money<200)money=0;
        // 后方直达的城不一定在前线。平时补到本地征兵上限，承压时仍可补更大的防守缺口。
        const room=Math.max(0,cityCapacity(target,s)-target.troops-loads.troops);
        const garrisonNeed=cityRecruitLimit(target,s)-target.troops-(d?.incoming??loads.troops);
        const troopNeed=depot?room:Math.max(0,garrisonNeed,d?.need??0);
        troops=Math.floor(Math.min(AI_TROOP_SUPPLY.max,troopNeed,room,troopSurplus));
        if(troops<AI_TROOP_SUPPLY.min)troops=0;
        if(grain+money+troops<=0)continue;
        const score=(front?10000:0)+grain+money*.5+troops*AI_TROOP_SUPPLY.value-routeDistance(s,[source.id,target.id])*.01,key=`${source.id}:${target.id}`;
        if(!best||score>best.score||score===best.score&&key<best.key)best={source,target,grain,money,troops,score,key};
      }
    }
    if(!best)return false;
    return dispatchSupplyTransport(s,owner,best.source.id,best.target.id,best.grain,best.money,best.troops).ok;
  }
  function aiSupplyTransport(s,owner){
    if((s.scenario!=='world'&&s.scenario!=='map')||s.ended)return false;
    const priority=heluoSupplyPriority(s,owner);
    if(!priority&&rearAutoSupplyTransport(s,owner))return true;
    const holdings=s.cities.filter(c=>c.owner===owner),active=(s.supplyTransports||[]).filter(t=>t.owner===owner);
    if(holdings.length<2||active.length>=aiSupplyTransportLimit(s,owner))return false;
    const policy=factionPolicy(s,owner),defense=aiDefensePlan(s,owner),incoming=id=>supplyIncomingCargo(s,city(s,id));
    // Cities never eat grain passively; the old 1600 front line only fired after a
    // sortie had already emptied the vault. Front cities now stock two sorties and
    // 60% of their money vault so convoys arrive before the shortage.
    const states=holdings.map(c=>{const d=defense.find(x=>x.c===c),front=aiHostileBorders(s,c).length>0||!!d&&(d.attack>0||d.need>0),loads=incoming(c.id),grainCap=cityGrainCapacity(c,s),moneyCap=cityMoneyCapacity(c,s),grainGoal=Math.min(grainCap,front?Math.max(2400,Math.min(c.troops,800)*CONFIG.grainPerSoldier+2400):Math.max(800,Math.min(c.troops,800)*CONFIG.grainPerSoldier+policy.grainReserve)),moneyGoal=moneyCap*(front?.6:.45);return {c,d,front,grainCap,moneyCap,loads,grainNeed:Math.max(0,grainGoal-c.grain-loads.grain),moneyNeed:Math.max(0,moneyGoal-c.money-loads.money)};});
    // 九伐前线够守并不等于够攻：用普通运兵补足常态兵额，让缺主将的内地驻军也能投入前线。
    // 防守到防已包括普通增援与运输队，统一扣除，避免同一缺口重复发车；全国原有防守口径保留。
    const troopNeed=target=>Math.max(0,target.d?.need??0,priority?.front===target.c.id?
      cityCapacity(target.c,s)-target.c.troops-(target.d?.incoming??target.loads.troops):
      s.mapId==='jiufa'&&target.front?Math.min(cityCapacity(target.c,s),cityRecruitLimit(target.c,s)||CONFIG.passCapacity)-target.c.troops-(target.d?.incoming??target.loads.troops):0);
    const targets=states.filter(x=>!isRear(x.c)&&(x.grainNeed>=400||x.moneyNeed>=200||((x.front||x.c.id===priority?.front)&&troopNeed(x)>=AI_TROOP_SUPPLY.min))).sort((a,b)=>Number(b.front)-Number(a.front)||(b.d?.attack??0)-(a.d?.attack??0)||b.grainNeed-a.grainNeed||b.moneyNeed-a.moneyNeed||a.c.id.localeCompare(b.c.id));
    let best=null;
    for(const target of targets)for(const source of states){if(source===target||source.c.id===priority?.rear||(source.d?.attack??0)>0)continue;const plan=supplyTransportRoute(s,owner,source.c.id,target.c.id);if(!plan)continue;
      const relay=source.c.id===priority?.hub&&target.c.id===priority.front;
      const keepGrain=Math.min(source.grainCap,Math.max(policy.grainReserve+800,source.c.troops*CONFIG.grainPerSoldier+(source.front?800:400))),grainSurplus=Math.max(0,source.c.grain-keepGrain),moneySurplus=Math.max(0,source.c.money-source.moneyCap*.65);
      let grain=Math.floor(Math.min(1600,target.grainNeed,grainSurplus,target.grainCap-target.c.grain-target.loads.grain)),money=Math.floor(Math.min(1000,target.moneyNeed,moneySurplus,target.moneyCap-target.c.money-target.loads.money));
      if(grain<400)grain=0;if(money<200)money=0;
      // 兵只跟着"按自己的粮目标已经吃饱（含在途粮草）"的前线走：目标仍有粮缺口时这一队不搭兵，
      // 等粮到位后下一拍再补，避免新兵进城把存粮当场吃穿（每拍最多发一队的既有节拍不变）。
      // 来源必须是不受攻的后方，留兵取"容量×留存比例"与本城 aiDefensePlan 留守额度的较大者，
      // 只出普通兵；到货兵力同时受目标城容量与已在途运兵预留限制。
      let troops=0;
      if(relay||target.grainNeed<400&&target.front&&target.d){
        const room=Math.max(0,cityCapacity(target.c,s)-target.c.troops-target.loads.troops),surplus=source.front?0:Math.max(0,ordinaryTroops(source.c)-Math.max(cityCapacity(source.c,s)*AI_TROOP_SUPPLY.keepRatio,source.d?.reserve??0));
        troops=Math.floor(Math.min(AI_TROOP_SUPPLY.max,troopNeed(target),room,surplus));
        if(troops<AI_TROOP_SUPPLY.min)troops=0;
      }
      if(grain+money+troops<=0)continue;
      // Compare actual arrival times, including map-specific route speed bonuses.
      // Multiplying by the normal speed preserves the existing distance scale.
      const score=(target.front?10000:0)+(target.d?.attack??0)*10+grain+money*.5+troops*AI_TROOP_SUPPLY.value-plan.seconds*CONFIG.travelSpeed*.01;
      if(!best||relay&&!best.relay||relay===best.relay&&(score>best.score||score===best.score&&[source.c.id,target.c.id].join(':')<[best.source.id,best.target.id].join(':')))best={source:source.c,target:target.c,grain,money,troops,score,relay};
    }
    if(priority&&!best?.relay&&rearAutoSupplyTransport(s,owner))return true;
    if(!best)return false;
    return dispatchSupplyTransport(s,owner,best.source.id,best.target.id,best.grain,best.money,best.troops).ok;
  }
  // Player-only rear-to-front automatic depots. It is deliberately separate from
  // aiSupplyTransport: AI quotas/goals and observer behaviour stay unchanged, and
  // the player policy is off unless explicitly persisted.
  function playerJiufaSupplyTransport(s){
    const owner=playerFaction(s),policy=playerSupplyPolicy(s);
    if(s.scenario!=='map'||s.ended||s.observer||!owner||!policy.enabled)return false;
    const active=s.supplyTransports.filter(t=>t.owner===owner);
    if(active.length>=aiSupplyTransportLimit(s,owner))return false;
    // 普通补给最多使用总配额减一；手动运输同样计入占位，不撤销已有车队。
    // 为特殊后方保留一格，避免长途普通车队占满全部名额而截断第一跳补给。
    const hasRear=s.cities.some(c=>c.owner===owner&&isRear(c));
    if(hasRear&&active.filter(t=>!isRear(city(s,t.origin))).length>=aiSupplyTransportLimit(s,owner)-1)return false;
    const own=s.cities.filter(c=>c.owner===owner&&!isRear(c));
    const threatened=c=>s.armies.some(a=>a.troops>0&&a.to===c.id&&a.owner!==owner&&!allied(s,owner,a.owner));
    const front=c=>aiHostileBorders(s,c).length>0||threatened(c);
    const targets=own.filter(front),sources=own.filter(c=>!front(c)),candidates=[];
    const defense=aiDefensePlan(s,owner),defenseOf=c=>defense.find(d=>d.c===c);
    for(const target of targets){
      const loads=supplyIncomingCargo(s,target),grainCap=cityGrainCapacity(target,s),d=defenseOf(target);
      const troopGoal=Math.min(cityCapacity(target,s),Math.max(cityRecruitLimit(target,s)||CONFIG.passCapacity,d?.attack>0?d.reserve:0));
      const grainGoal=Math.min(grainCap,Math.max(2400,Math.min(troopGoal,800)*CONFIG.grainPerSoldier+2400)),moneyGoal=cityMoneyCapacity(target,s)*.6;
      const room=Math.max(0,grainGoal-target.grain-loads.grain),moneyRoom=Math.max(0,moneyGoal-target.money-loads.money);
      const troopNeed=Math.max(0,troopGoal-target.troops-(d?.incoming??loads.troops));
      const grainReady=target.grain>=grainGoal;
      if(room<AUTO_SUPPLY.grainMin&&moneyRoom<AUTO_SUPPLY.moneyMin&&(!grainReady||troopNeed<AUTO_SUPPLY.troopsMin))continue;
      for(const source of sources){
        let grain=Math.floor(Math.min(AUTO_SUPPLY.grainMax,room,source.grain-policy.keepRatio*cityGrainCapacity(source,s)));
        let money=Math.floor(Math.min(AUTO_SUPPLY.moneyMax,moneyRoom,source.money-policy.keepRatio*cityMoneyCapacity(source,s)));
        const keepTroops=Math.max(policy.keepRatio*cityCapacity(source,s),defenseOf(source)?.reserve??0);
        let troops=grainReady?Math.floor(Math.min(AUTO_SUPPLY.troopsMax,troopNeed,Math.max(0,ordinaryTroops(source)-keepTroops))):0;
        if(grain<AUTO_SUPPLY.grainMin)grain=0;if(money<AUTO_SUPPLY.moneyMin)money=0;if(troops<AUTO_SUPPLY.troopsMin)troops=0;
        if(grain+money+troops<=0)continue;
        const plan=supplyTransportRoute(s,owner,source.id,target.id);if(!plan)continue;
        // 按目标缺口比例选线，而不是比较仓库空位；已在途货物先扣除，下一轮会自然转向其他缺口。
        const need=(grain>0?3*room/grainGoal+(target.grain<grainGoal*.4?1:0):0)+
          (money>0?moneyRoom/Math.max(1,moneyGoal):0)+(troops>0?3*troopNeed/Math.max(1,troopGoal):0);
        const score=((d?.attack>0?6:0)+need)*1000/(1+plan.seconds/180);
        candidates.push({source,target,grain,money,troops,score,key:source.id+':'+target.id});
      }
    }
    candidates.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
    // 发车仍走实际报价校验；候选失效不占用本轮唯一发车机会。
    for(const {source,target,grain,money,troops} of candidates)if(dispatchSupplyTransport(s,owner,source.id,target.id,grain,money,troops).ok)return true;
    return false;
  }
  function playerAutoSupplyTransport(s){
    if(s?.mapId==='jiufa')return playerJiufaSupplyTransport(s);
    if(!s||s.scenario!=='world'||s.ended||s.observer===true)return false;
    const owner=playerFaction(s),policy=playerSupplyPolicy(s);
    if(!owner||!policy.enabled)return false;
    const own=s.cities.filter(c=>c.owner===owner);
    if(own.length<2)return false;
    const threatens=c=>s.armies.some(a=>a.troops>0&&a.to===c.id&&a.owner!==owner&&!allied(s,owner,a.owner));
    const frontier=c=>aiHostileBorders(s,c).length>0;
    const targets=own.filter(c=>frontier(c)||threatens(c));
    const sources=own.filter(c=>!frontier(c)&&!threatens(c));
    if(!targets.length||!sources.length)return false;
    const incoming=id=>supplyIncomingCargo(s,city(s,id));
    let best=null;
    for(const target of targets){
      const arriving=incoming(target.id),grainRoom=Math.max(0,cityGrainCapacity(target,s)-target.grain-arriving.grain),moneyRoom=Math.max(0,cityMoneyCapacity(target,s)-target.money-arriving.money),troopRoom=Math.max(0,cityCapacity(target,s)-target.troops-arriving.troops);
      if(grainRoom<AUTO_SUPPLY.grainMin&&moneyRoom<AUTO_SUPPLY.moneyMin&&troopRoom<AUTO_SUPPLY.troopsMin)continue;
      for(const source of sources){
        const grainSurplus=Math.max(0,source.grain-policy.keepRatio*cityGrainCapacity(source,s)),moneySurplus=Math.max(0,source.money-policy.keepRatio*cityMoneyCapacity(source,s)),troopSurplus=Math.max(0,ordinaryTroops(source)-policy.keepRatio*cityCapacity(source,s));
        let grain=Math.floor(Math.min(AUTO_SUPPLY.grainMax,grainRoom,grainSurplus)),money=Math.floor(Math.min(AUTO_SUPPLY.moneyMax,moneyRoom,moneySurplus)),troops=Math.floor(Math.min(AUTO_SUPPLY.troopsMax,troopRoom,troopSurplus));
        if(grain<AUTO_SUPPLY.grainMin)grain=0;
        if(money<AUTO_SUPPLY.moneyMin)money=0;
        if(troops<AUTO_SUPPLY.troopsMin)troops=0;
        if(grain+money+troops<=0)continue;
        const route=friendlyRoute(s,source.id,target.id,owner,false);if(!route)continue;
        // Nearer and needier fronts first; per-resource minima above keep this a
        // coarse batch decision rather than a per-tick trickle.
        const need=grain/AUTO_SUPPLY.grainMin+money/AUTO_SUPPLY.moneyMin+troops/AUTO_SUPPLY.troopsMin;
        const score=(threatens(target)?1e6:0)+need*1e3-routeDistance(s,route),key=[source.id,target.id].join(':');
        if(!best||score>best.score||score===best.score&&key<best.key)best={source,target,grain,money,troops,score,key};
      }
    }
    if(!best)return false;
    return dispatchSupplyTransport(s,owner,best.source.id,best.target.id,best.grain,best.money,best.troops).ok;
  }
  // 玩家补给每轮只有一个调度入口：特殊后方成功发车后，本轮不再派普通补给。
  function playerSupplyTransportRound(s){
    if(s.scenario==='map'&&rearAutoSupplyTransport(s,playerFaction(s)))return true;
    return playerAutoSupplyTransport(s);
  }
  // v21 全国旧档补空运输列表：仅在整个字段缺失时补默认值，重复读档幂等。
  // 条件与迁移前一致（保留原 scenario==='world' 且 version<22 条件）。
  // 调用点在 validate 的通用格式／RNG／数值检查之前，顺序与拒绝优先级不变。
  function migrateSupplyTransports(s,scenario){
    if(scenario==='world'&&s.version<22||scenario==='map'){if(s.supplyTransports===undefined)s.supplyTransports=[];if(s.nextSupplyTransport===undefined)s.nextSupplyTransport=1;}
    if(scenario==='map'&&s.mapId==='jiufa')delete s.jiufaSupplyLine; // 清除已移除功能的旧档配置
  }

  // 运输字段校验：finite 由 validate 的局部参数显式传入，本模块不复制第二套数值定义。
  // 调用点在 validate 的通用检查之后、AI 招募冷却检查之前；engine 在同一位置无条件调用，
  // 全国与非全国（含携带运输字段的拒绝分支）两段判断都在这里，守卫不散在调用侧。
  function validateSupplyTransports(s,scenario,finite){
    if(scenario==='world'||scenario==='map'){
      const ownMap=ENGINE_MAP.forState(s).id!==ENGINE_MAP.defaultId;
      if((scenario==='world'||s.mapId==='jiufa')&&s.playerSupply!==undefined){const p=s.playerSupply;if(!relationObject(p)||!exactKeys(p,['enabled','keepRatio'])||typeof p.enabled!=='boolean'||!SUPPLY_KEEP_RATIOS.includes(p.keepRatio)||(s.observer===true&&p.enabled))throw Error('自动补给配置无效');}
      if(scenario==='map'&&s.mapId!=='jiufa'&&s.playerSupply!==undefined)throw Error('自动补给仅用于全国战局');
      if(!Array.isArray(s.supplyTransports)||!Number.isSafeInteger(s.nextSupplyTransport)||s.nextSupplyTransport<1)throw Error('运输队数据无效');
      const transportIds=new Set();for(const t of s.supplyTransports){const route=t?.route,withTroops=relationObject(t)&&Object.hasOwn(t,'troops');if(!relationObject(t)||!exactKeys(t,withTroops?[...transportKeys,'troops']:transportKeys)||typeof t.id!=='string'||!/^s[1-9]\d*$/.test(t.id)||transportIds.has(t.id)||!Object.hasOwn(factionsFor(s),t.owner)||!city(s,t.origin)||!city(s,t.destination)||!Array.isArray(route)||route.length<2||route[0]!==t.origin||route.at(-1)!==t.destination||route.some(id=>!city(s,id))||route.slice(1).some((id,i)=>!linked(route[i],id,s))||ownMap&&(new Set(route).size!==route.length||isRear(city(s,t.origin))&&route.length!==2)||!Number.isSafeInteger(t.leg)||t.leg<0||t.leg>route.length-2||!finite(t.progress)||t.progress>1||!finite(t.grain)||!finite(t.money)||withTroops&&(!Number.isSafeInteger(t.troops)||t.troops<0)||t.grain+t.money+(t.troops??0)<=0)throw Error('运输队数据无效');transportIds.add(t.id);}
      if([...transportIds].some(id=>Number(id.slice(1))>=s.nextSupplyTransport))throw Error('运输队编号无效');
    }else{
      if(s.supplyTransports!==undefined||s.nextSupplyTransport!==undefined)throw Error('运输队仅用于全国战局');
      if(s.playerSupply!==undefined)throw Error('自动补给仅用于全国战局');
    }
  }

    // 返回运输六函数与在途货物查询、玩家自动补给三函数、两迁移校验函数；后两者只供 engine.js 的 validate 调用。
    // supplyIncomingCargo 是在途统计的唯一实现，engine-ai-operations／engine-ai-targeting 经引擎注入读取。
    return {supplyTransportRoute, quoteSupplyTransport, dispatchSupplyTransport, supplyTransportPosition, advanceSupplyTransports, aiSupplyTransportLimit, aiSupplyTransport, rearAutoSupplyTransport, supplyIncomingCargo, playerSupplyPolicy, setPlayerSupplyPolicy,  playerAutoSupplyTransport, playerSupplyTransportRound, migrateSupplyTransports, validateSupplyTransports};
  }
  if (typeof module !== 'undefined') module.exports = createEngineSupplyTransport;
  root.EngineSupplyTransport = createEngineSupplyTransport;
})(typeof globalThis!=='undefined'?globalThis:this);
