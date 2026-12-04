// 外交与联盟（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 EngineDiplomacy(deps) 里注入共享辅助函数，本模块不复制好感度、
// 盟约、背盟、使节、救援、抗黄联盟或 AI 结盟评估规则；返回的名字就是引擎重新绑定的
// 同名绑定。relationFactions／relationObject／relationPair 与 changeFactionAffinity
// 留在 engine.js（其它模块先于本模块注入，避免依赖环），本模块只接收它们。
// 本模块依赖 engine-faction-events.js 的 eventWindow，因此注入顺序必须先功业事件、
// 后外交、再登场名册；不读写 DOM／storage，不抽签，随机数只由引擎传入 combatRandom。
(function (root) {
  'use strict';
  function EngineDiplomacy(deps) {
    const {CONFIG,EFFECTS,SKILLS,TECHNOLOGIES,aiArrivalTime,aiFactions,aiOffenseMultiplier,allied,armyDestination,armyGathering,changeFactionAffinity,checkEnd,city,cityGrainCapacity,cityMoneyCapacity,coalitionAttackWillingness=1,combatRandom,eventTechActive,eventWindow,factionGrowthBonuses,factionPersonality,factionPolicy,factionTechnologies,factionsFor,isPass,linked,log,logFactionTechnology,moraleMultiplier,playerFaction,relationFactions,relationObject,relationPair,skillSourceFacts,technologyBonus,touchAlliances,treatyEnded,unitHostile} = deps;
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
  // 对黄巾的攻势意愿加成有两处来源：州郡合讨按盟期给成员，功业（京师告急）按完成记录永久生效。
  // 同类加成取较大值而不是相乘，避免两项同时生效时叠成2.25倍；倍率本身只写在科技目录。
  function yellowAttackWillingness(s,owner,target){
    if(!target?.owner||s.factionTechnologyProfiles?.[target.owner]!=='yellowTurbans')return 1;
    const e=s.antiYellowCoalition,done=s.research?.[owner]?.completed;
    let factor=antiYellowCoalitionActive(s)&&e.members.includes(owner)?coalitionAttackWillingness:1;
    if(Array.isArray(done))for(const t of factionTechnologies(s,owner)){const value=t.effects?.yellowAttackWillingness;if(done.includes(t.id)&&Number.isFinite(value)&&value>factor)factor=value;}
    return factor;
  }
  // 另有一条加算口径：拱卫京师等功业在窗口内给本势力对黄巾目标的出兵概率提高若干个百分点，
  // 数值只写在目录 windowEffects.effects.yellowAttackChance，由 technologyBonus 汇总，
  // 与上面的倍率通道互不覆盖——倍率仍是倍率，百分点加在倍率之后、封顶之前。
  function yellowAttackChanceBonus(s,owner,target){
    if(!target?.owner||s.factionTechnologyProfiles?.[target.owner]!=='yellowTurbans')return 0;
    return technologyBonus(s,owner,'yellowAttackChance');
  }
  // 恐敌型功业（死诸葛走生仲达）：敌手在窗口内时本势力的出兵概率按目录
  // windowEffects.enemyOffenseStages（或单段 effects.enemyOffenseMultiplier）折算，
  // 阶段按原授予时刻累计，不重置计时；多条取最小倍率，与君主性格、
  // aiOffenseMultiplier 等既有倍率相乘；只降概率，不改兵力、伤害与行军。
  function enemyOffenseFactor(s,owner){
    let factor=1;
    for(const holder of Object.keys(factionsFor(s))){
      if(holder===owner||allied(s,owner,holder))continue;
      for(const t of factionTechnologies(s,holder)){
        const window=t.windowEffects,stages=window?.enemyOffenseStages;
        const elapsed=s.time-(s.research?.[holder]?.eventAt?.[t.id]??Infinity);
        const value=stages?stages.find(stage=>elapsed>=0&&elapsed<stage.until)?.multiplier:window?.effects?.enemyOffenseMultiplier;
        if(Number.isFinite(value)&&value>=0&&value<factor&&eventWindow(s,holder,t.id))factor=value;
      }
    }
    return factor;
  }
  // 边患暂安型功业（北疆的刀）：持有方在窗口内只对目录 againstProfile 指出的那一家收兵，
  // 倍率只写在 windowEffects.effects.offenseAgainstFactor，多条取最小值；只作用在
  // 出兵概率这一层，与恐敌倍率、君主性格、aiOffenseMultiplier 相乘，对第三方与中立据点无差别，
  // 到期由 eventWindow 自然恢复，不改兵力、伤害与行军。
  function offenseAgainstFactor(s,owner,target){
    const profile=target?.owner?s.factionTechnologyProfiles?.[target.owner]:null;
    if(!profile)return 1;
    let factor=1;
    for(const t of factionTechnologies(s,owner)){
      const window=t.windowEffects;
      if(window?.againstProfile!==profile)continue;
      const value=window.effects?.offenseAgainstFactor;
      if(Number.isFinite(value)&&value>=0&&value<factor&&eventWindow(s,owner,t.id))factor=value;
    }
    return factor;
  }
  // 苍天已死 steers the opening window: the 何进 front rolls twice as often and
  // every other owned-faction front only a sixtieth as often. Neutral sites keep the normal
  // roll so the uprising still spreads into empty cities.
  function aiOffenseChance(s,owner,target){let chance=factionPolicy(s,owner).attackChance*yellowAttackWillingness(s,owner,target)*enemyOffenseFactor(s,owner)*offenseAgainstFactor(s,owner,target);
    if(target?.owner&&eventWindow(s,owner,'yt_deadSky'))chance*=s.factionTechnologyProfiles?.[target.owner]==='hanCourt'?2:.06;
    const opening=deps.ENGINE_MAP.forState(s).aiOpeningOffense?.[owner];
    const factor=opening&&s.time<opening.until&&aiFactions(s).includes(owner)?opening.multiplier:1;
    return (Math.min(1,chance+yellowAttackChanceBonus(s,owner))*aiOffenseMultiplier(s,owner)+technologyBonus(s,owner,'offenseChance'))*factor;
  }
  function triggerAntiYellowCoalition(s,duration){
    if(s.antiYellowCoalition||s.scenario!=='world')return false;
    if(!Number.isFinite(duration)||duration<=0)throw Error('州郡合讨时长无效');
    const profiles=s.factionTechnologyProfiles??{},han=Object.keys(profiles).find(f=>profiles[f]==='hanCourt'),yellow=Object.keys(profiles).find(f=>profiles[f]==='yellowTurbans');
    if(!han||!yellow||!factionAlive(s,han)||s.cities.filter(c=>c.owner===yellow&&!isPass(c)).length<10)return false;
    const members=relationFactions(s).filter(f=>f!==yellow&&factionAlive(s,f)).sort(),expiresAt=s.time+duration;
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
  // 强制结盟条款的通用写法：把仍存续的势力两两成盟，时长由调用方从科技目录读入，本模块不复制数值。
  // 已有盟约在 max(当前时刻,原到期) 上继续加长，没有盟约的从当前时刻起算；两种都写入有限到期时间，
  // 与总校验「每条在册盟约都要有到期时刻」的口径一致，不新增随机数消耗点。
  function forceAllianceTerm(s,excluded,duration){
    if(!Number.isFinite(duration)||duration<=0)return {created:0,extended:0};
    const members=relationFactions(s).filter(f=>f!==excluded&&factionAlive(s,f)).sort();
    let created=0,extended=0;
    for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
      const a=members[i],b=members[j],key=allianceKey(a,b);
      if(s.alliances.some(p=>p.includes(a)&&p.includes(b))){s.allianceExpiresAt[key]=Math.max(s.allianceExpiresAt[key]??0,s.time)+duration;extended++;continue;}
      s.alliances.push([a,b]);touchAlliances();recordTreatyRelation(s,a,b,'formed');s.allianceExpiresAt[key]=s.time+duration;created++;
    }
    return {created,extended};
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

    return {validateRelationChanges,validateDiplomacy,relationAllied,relationBehavior,validateRelationBehavior,recordFactionAttack,armyPressuring,armyOrderedAgainst,recordTreatyRelation,diplomacyGiftQuote,giveDiplomacyGift,recordDiplomacyVictory,recordRescueDefeat,settleDiplomacyRescues,initializeDiplomacy,factionAffinity,applyFactionRelationEffect,applyTechnologyDiplomacy,allianceIntelligenceBonus,factionAllianceQuote,factionAllianceChance,betrayalChance,baseBetrayalChance,offenseTargetBias,factionAttackWeight,antiYellowCoalitionActive,antiYellowCoalitionPairLocked,aiOffenseChance,triggerAntiYellowCoalition,forceAllianceTerm,rollFactionBetrayals,erodeWarAffinity,advanceDiplomacy,allianceEnvoys,allianceChance,allianceRemaining,allianceKey,allianceDurationRemaining,expireAlliances,alliancePartnerCount,canInitiateAlliance,validateAllianceOffers,factionAlive,pendingAllianceOffers,proposeAlliance,respondAllianceOffer,factionStrength,factionDominant,aiAllianceEvaluation,setAiAllianceCooldown,aiProposeAlliance,alliance};
  }
  if (typeof module !== 'undefined') module.exports = EngineDiplomacy;
  root.EngineDiplomacy = EngineDiplomacy;
})(typeof globalThis!=='undefined'?globalThis:this);
