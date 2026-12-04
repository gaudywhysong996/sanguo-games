// 势力功业与剧本事件（自 engine.js 原样提取，行为不变）。
// 单一实现：引擎在 createEngineFactionEvents(deps) 里注入共享辅助函数，本模块不复制
// 科技目录、战斗伤害公式、外交、登场调度或 tick 节拍；返回的名字就是引擎重新绑定的
// 同名绑定。功业窗口查询、功业记录与授予、战斗功业结算，以及 createWorldGame 建局
// 时的开场功业（awardScenarioStartTech）都在这里；tickStep／fieldBattles 内的战斗即时
// 快照（围城快照、白马遭遇、功业监视）与依赖 hitA/hitC 等战斗局部变量的守城／围城
// 授予保留原时机：前者由本模块提供小函数、引擎在原处调用，后者仍留在 engine.js，
// 不把伤害公式拖进模块。validateResearch 与总 validate 的调用顺序、错误优先级留在
// engine.js，本模块只提供被它调用的 pruneCoalitionResearch等同名函数。
// 出使型功业（巴丘与永安）跨两边：离场、归国推进与出使记录校验（sendHeroEnvoy／
// completeEnvoys／validateEnvoys）在 engine.js 与败退同簇，本模块只在授予当刻按目录
// effects.envoy 抽人，并在归国回调 applyEnvoyReturn 里按同一个目录发放属性加成。
(function (root) {
  'use strict';
  function createEngineFactionEvents(deps) {
    const {UNITS,CATALOGUE,setFactionRuler,isRear,siteKindOf,GUANDONG_LEVIES,CHANGAN_VICTORY,newArmy}=deps;
    const shuControlSites=['jieting',CHANGAN_VICTORY.trigger.site];
    const {COALITION_190,applyValley,allied,armyDestination,calendarDate,changeFactionAffinity,changePublicSupport,city,cityCapacity,cityGrainCapacity,cityMaxDurability,cityMoneyCapacity,cityRegion,cleanupSkillEvents,clearCityTargetBias,clearGovernanceTarget,dismissGovernor,dispatchSupplyTransport,eventTechActive,eventTriggerSeconds,factionTechnologies,factionsFor,hasFactionTechnology,hasYouzhou,isPass,localHeroes,log,logFactionTechnology,retreatHero,scenarioIdOf,setCityTargetBias,sendHeroEnvoy,unitHostile} = deps;
    // yellowOwner 与功业窗口查询同簇拆入本模块：syncYellowFormerCities／specialUnitMorale
    // 与引擎 tickStep 都按同一个定义调用，不存在第二份实现。
    function profileOwner(s,profile){return Object.keys(s?.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]===profile)??null;}
    function yellowOwner(s){return profileOwner(s,'yellowTurbans');}
    const coupId='jf_wei_gaopingling',illnessId='jf_wei_taifu_illness',hanguWave=-1,tongguanWave=-2;
    const coupRules=s=>factionTechnologies(s,'wei').find(t=>t.id===coupId)?.trigger;
    function jiufaCoupOfficerLocked(s,hero){
      if(jiufaCoupOfficer(s,hero))return true;
      return s.mapId==='jiufa'&&deps.playerFaction(s)!=='wei'&&!s.jiufaCoup&&
        hero?.id==='sima'&&hero.owner==='wei'&&hasFactionTechnology(s,'wei',illnessId);
    }
    function jiufaCoupRebelSite(s,site){
      return site?.owner===null&&Array.isArray(s.jiufaCoup?.heldSites)&&s.jiufaCoup.heldSites.includes(site.id);
    }
    function jiufaCoupOfficer(s,h){
      return !!h&&h.id==='caoshuang'&&h.owner==='wei'&&!!s.jiufaCoup?.hanguOrder&&s.jiufaCoup.result===null;
    }
    function returnCoupOfficer(s,h){
      const gate=city(s,coupRules(s).firstGate);
      h.army=null;h.city=jiufaCoupRebelSite(s,gate)?gate.id:null;
    }
    function advanceHanguSortie(s,coup,rules,elapsed){
      const gate=city(s,rules.firstGate),capital=city(s,rules.capital);
      if(!jiufaCoupRebelSite(s,gate)||elapsed>=rules.duration)return;
      const h=s.heroes.find(h=>h.id===rules.opponent&&h.owner==='wei');
      if(!h)return;
      if(coup.hanguOrder===undefined){
        deps.detachCoupOfficer(s,h);
        h.city=gate.id;coup.hanguOrder='muster';
        cleanupSkillEvents(s);
        log(s,'高平陵之变：曹爽进驻'+gate.name+'，召集守军。');
      }
      if(coup.hanguOrder!=='muster'||elapsed<rules.hanguSortieAt||capital?.owner!=='wei'||!deps.linked(gate.id,capital.id,s))return;
      const troops=Math.min(h.troopLimit,Math.floor(gate.troops*rules.hanguSortieRatio));
      if(troops<=0)return;
      const army=dispatchCoupGarrison(s,gate,capital,troops,h.id,hanguWave);
      h.city=null;h.army=army.id;coup.hanguOrder='sent';
      cleanupSkillEvents(s);
      log(s,'高平陵之变：曹爽率'+troops+'名函谷关守军出关，进逼洛阳。');
    }
    const liveCounts=UNITS.persisted.map(unit=>unit.countField);
    const garrisonCounts=[...liveCounts,'wounded',...UNITS.persisted.map(unit=>unit.woundedField)];
    function dispatchCoupGarrison(s,from,to,troops,hero,wave){
      const composition={};
      for(const key of liveCounts){
        composition[key]=(from[key]??0)*troops/from.troops;
        from[key]=(from[key]??0)-composition[key];
      }
      from.troops-=troops;
      const army=deps.newArmy(s,'wei',from.id,to.id,to.id,troops,hero,[],from.morale,composition);
      army.jiufaCoupWave=wave;s.armies.push(army);
      return army;
    }
    function advanceTongguanRelief(s,coup,rules,gateAt){
      if(coup.tongguanReliefOrdered||s.time<gateAt+rules.tongguanRelief.delay)return;
      coup.tongguanReliefOrdered=true;
      const from=city(s,rules.secondGate),to=city(s,rules.firstGate);
      if(!jiufaCoupRebelSite(s,from)||!jiufaCoupRebelSite(s,to)||!deps.linked(from.id,to.id,s))return;
      const troops=Math.floor(from.troops*rules.tongguanRelief.ratio);
      if(troops<=0)return;
      dispatchCoupGarrison(s,from,to,troops,null,tongguanWave);
      log(s,`高平陵之变：潼关派出${troops}名守军增援函谷关。`);
    }
    function settleCoupRelief(s,army,site){
      if(army.jiufaCoupWave!==tongguanWave)return false;
      const origin=city(s,army.from);
      let remaining=army.troops;
      for(const gate of [site,origin]){
        if(!jiufaCoupRebelSite(s,gate))continue;
        const accepted=Math.min(remaining,Math.max(0,cityCapacity(gate,s)-gate.troops));
        if(accepted<=0)continue;
        deps.mergeMorale(gate,{troops:accepted,morale:army.morale});
        gate.troops+=accepted;remaining-=accepted;
        for(const key of garrisonCounts)gate[key]=(gate[key]??0)+(army[key]??0)*accepted/army.troops;
      }
      const reinforced=jiufaCoupRebelSite(s,site);
      log(s,reinforced?`高平陵之变：潼关援军抵达${site.name}。`:`高平陵之变：${site.name}已失守，潼关援军撤离。`);
      army.troops=0;army.arrived=true;
      return true;
    }
    function flipCoupGate(s,id,rules){
      const gate=city(s,id);
      if(gate?.owner!=='wei')return false;
      for(const h of localHeroes(s,gate))retreatHero(s,h,id,id);
      clearGovernanceTarget(s,id);
      gate.owner=null;
      s.jiufaCoup.heldSites.push(id);
      if(id===rules.secondGate){
        const troops=Math.min(rules.garrisonMax,Math.max(rules.garrisonMin,gate.troops));
        if(troops<gate.troops){
          const scale=troops/gate.troops;
          for(const key of liveCounts)gate[key]=(gate[key]??0)*scale;
        }
        gate.troops=troops;
      }
      cleanupSkillEvents(s);
      log(s,'高平陵之变：'+gate.name+'响应曹爽，暂奉保皇军军令。');
      return true;
    }
    function releaseCoupArmies(s){
      const retired=new Set(s.armies.filter(a=>a.jiufaCoupWave!==undefined).map(a=>a.id));
      s.armies=s.armies.filter(a=>!retired.has(a.id));
      for(const a of s.armies)if(retired.has(a.fieldTarget)){
        delete a.fieldTarget;delete a.fieldJoinedAt;delete a.effectBattle;a.fighting=false;
      }
    }
    function advanceJiufaCoup(s){
      if(s.mapId!=='jiufa'||deps.playerFaction(s)==='wei'||s.ended)return;
      const r=s.research?.wei,rules=coupRules(s);
      if(!r||!rules||r.completed.includes(coupId))return;
      if(!s.jiufaCoup){
        const sima=s.heroes.find(h=>h.id===rules.regent),capital=city(s,rules.capital);
        if(!jiufaCoupOfficerLocked(s,sima)||capital?.owner!=='wei')return;
        if(sima.city!==capital.id){
          if(sima.city&&!sima.army&&!sima.transfer)deps.startHeroTransfer(s,sima.id,capital.id,{coupOrder:true});
          return;
        }
        const illness=factionTechnologies(s,'wei').find(t=>t.id===illnessId);
        if(s.time<eventTriggerSeconds(s,{trigger:rules},'wei')||!factionCampaignReady(s,illness?.trigger.waitForFactionTechOutcome)||deps.factionRuler(s,'wei')?.id!==rules.ruler||
            !s.heroes.some(h=>h.id===rules.opponent&&h.owner==='wei'))return;
        s.jiufaCoup={startedAt:s.time,heldSites:[],hanguJoined:false,nextWave:0,gateChecked:false,result:null};
        s.jiufaCoup.hanguJoined=flipCoupGate(s,rules.firstGate,rules);
        awardEventTech(s,'wei',rules.reports.start);
      }
      const coup=s.jiufaCoup,elapsed=s.time-coup.startedAt;
      advanceHanguSortie(s,coup,rules,elapsed);
      const gateAt=r.eventAt?.[rules.reports.gate],extended=Number.isFinite(gateAt);
      const duration=extended?rules.extendedDuration:rules.duration;
      const waves=extended?[...rules.waves,rules.extendedWave]:rules.waves;
      if(extended&&elapsed<duration)advanceTongguanRelief(s,coup,rules,gateAt);
      const defeated=coup.nextWave>=rules.waves.length&&!coup.heldSites.length&&!s.armies.some(a=>a.jiufaCoupWave!==undefined&&a.troops>0);
      const capital=city(s,rules.capital);
      const capitalFighting=capital?.troops>0&&s.armies.some(a=>a.troops>0&&a.to===capital.id&&a.progress>=1&&!a.withdrawal&&!a.overflowReturn&&unitHostile(s,a,capital));
      if(!capitalFighting&&(defeated||elapsed>=duration)){
        awardEventTech(s,'wei',rules.reports.oath);
        releaseCoupArmies(s);
        for(const id of coup.heldSites){const gate=city(s,id);if(gate?.owner===null)gate.owner='wei';}
        coup.heldSites=[];
        const opponent=s.heroes.find(h=>jiufaCoupOfficer(s,h));
        if(opponent){
          const gate=city(s,rules.firstGate);
          opponent.army=null;
          opponent.city=gate?.owner==='wei'?gate.id:capital?.owner==='wei'?capital.id:s.cities.find(c=>c.owner==='wei')?.id??null;
        }
        delete coup.hanguOrder;
        coup.result=defeated?'defeated':'deadline';
        cleanupSkillEvents(s);
        awardEventTech(s,'wei',coupId);
        return;
      }
      if(s.armies.some(a=>a.jiufaCoupWave!==undefined&&a.to===rules.capital&&a.progress>=1))awardEventTech(s,'wei',rules.reports.oath);
      if(!coup.gateChecked&&elapsed>=rules.secondGateAt){
        coup.gateChecked=true;
        if(coup.heldSites.includes(rules.firstGate)&&flipCoupGate(s,rules.secondGate,rules))awardEventTech(s,'wei',rules.reports.gate);
      }
      while(coup.nextWave<waves.length&&elapsed>=waves[coup.nextWave].at){
        const index=coup.nextWave++,wave=waves[index];
        // 事件在现有道路生成部队，后方驻军与库存不扣减。
        if(city(s,rules.rear)?.owner!=='wei'||city(s,rules.capital)?.owner!=='wei'||!deps.linked(rules.rear,rules.capital,s))continue;
        s.armies.push({...deps.emptyModern(),veterans:0,elites:0,woundedVeterans:0,woundedElites:0,
          id:'a'+s.nextArmy++,owner:'wei',from:rules.rear,to:rules.capital,progress:0,
          troops:wave.troops,hero:null,deputies:[],morale:100,moraleClock:0,wounded:0,woundedClock:0,
          injuryClock:0,injuryThreat:null,fighting:false,camped:false,campClock:0,overflowReturn:false,jiufaCoupWave:index});
        log(s,'保皇军从魏后方向洛阳发兵，兵力'+wave.troops+'。');
      }
    }
    function validateJiufaCoup(s){
      const coup=s.jiufaCoup,marked=s.armies.filter(a=>a.jiufaCoupWave!==undefined);
      const r=s.research?.wei,rules=s.mapId==='jiufa'?coupRules(s):null;
      const completed=id=>!!r?.completed.includes(id);
      if(coup===undefined){
        if(marked.length||completed(coupId)||rules&&Object.values(rules.reports).some(completed))throw Error('高平陵之变记录缺失');
        return;
      }
      if(!rules||!r||!coup||!deps.exactKeys(coup,['startedAt','heldSites','hanguJoined','nextWave','gateChecked','result',...(Object.hasOwn(coup,'hanguOrder')?['hanguOrder']:[]),...(Object.hasOwn(coup,'tongguanReliefOrdered')?['tongguanReliefOrdered']:[])])||
        Object.hasOwn(coup,'tongguanReliefOrdered')&&coup.tongguanReliefOrdered!==true||
        Object.hasOwn(coup,'hanguOrder')&&(!['muster','sent'].includes(coup.hanguOrder)||!coup.hanguJoined||coup.result!==null)||
        !Number.isFinite(coup.startedAt)||coup.startedAt<eventTriggerSeconds(s,{trigger:rules},'wei')||coup.startedAt>s.time||
        r.eventAt?.[rules.reports.start]!==coup.startedAt||!completed(rules.reports.start)||
        typeof coup.hanguJoined!=='boolean'||typeof coup.gateChecked!=='boolean'||
        !Number.isInteger(coup.nextWave)||coup.nextWave<1||coup.nextWave>rules.waves.length+Number(completed(rules.reports.gate))||
        !Array.isArray(coup.heldSites)||new Set(coup.heldSites).size!==coup.heldSites.length||
        coup.heldSites.some(id=>id===rules.firstGate?!coup.hanguJoined||city(s,id)?.owner!==null:
          id!==rules.secondGate||!coup.gateChecked||!completed(rules.reports.gate)||city(s,id)?.owner!==null)||
        ![null,'defeated','deadline'].includes(coup.result)||completed(coupId)!==(coup.result!==null)||
        coup.result!==null&&(coup.heldSites.length||marked.length))throw Error('高平陵之变记录无效');
      const commander=s.heroes.find(h=>jiufaCoupOfficer(s,h)),hanguForce=marked.find(a=>a.jiufaCoupWave===hanguWave);
      if(coup.hanguOrder&&(!commander||commander.transfer||commander.retreat||commander.envoy||
        commander.army!==(hanguForce?.id??null)||commander.city!==(hanguForce||!coup.heldSites.includes(rules.firstGate)?null:rules.firstGate)))throw Error('曹爽临时归属记录无效');
      const lateWave=coup.nextWave>rules.waves.length;
      const lastWaveAt=coup.startedAt+(lateWave?rules.extendedWave:rules.waves[coup.nextWave-1]).at;
      const secondGateAt=coup.startedAt+rules.secondGateAt;
      const gateReportAt=r.eventAt?.[rules.reports.gate],endAt=r.eventAt?.[coupId];
      if(coup.tongguanReliefOrdered&&(!Number.isFinite(gateReportAt)||s.time<gateReportAt+rules.tongguanRelief.delay)||
        lastWaveAt>s.time||coup.gateChecked&&s.time<secondGateAt||
        completed(rules.reports.gate)&&(!coup.hanguJoined||!coup.gateChecked||gateReportAt<secondGateAt)||
        coup.result!==null&&(!Number.isFinite(endAt)||endAt<lastWaveAt||
          // 已按旧版三批120秒完成的存档保留原结局，不重发奖励。
          coup.result==='deadline'&&endAt<coup.startedAt+(lateWave?rules.extendedDuration:coup.nextWave<=3?120:rules.duration)))throw Error('高平陵之变阶段时间无效');
      if(new Set(marked.map(a=>a.jiufaCoupWave)).size!==marked.length||marked.some(a=>{
        const index=a.jiufaCoupWave;
        if(index===hanguWave){
          const h=s.heroes.find(h=>jiufaCoupOfficer(s,h));
          return !h||coup.hanguOrder!=='sent'||s.time<coup.startedAt+rules.hanguSortieAt||a.owner!=='wei'||
            a.hero!==h.id||h.army!==a.id||a.deputies?.length||a.from!==rules.firstGate||a.to!==rules.capital||a.troops>h.troopLimit;
        }
        if(index===tongguanWave)return !coup.tongguanReliefOrdered||a.owner!=='wei'||a.hero!==null||
          a.deputies?.length||a.from!==rules.secondGate||a.to!==rules.firstGate;
        const wave=index===rules.waves.length?rules.extendedWave:rules.waves[index];
        return !Number.isInteger(index)||index<0||index>=coup.nextWave||a.owner!=='wei'||a.hero!==null||
          a.deputies?.length||a.from!==rules.rear||a.to!==rules.capital||a.troops>wave.troops;
      }))throw Error('保皇军部队记录无效');
    }
    function factionTechExclusionReady(s,spec){
      if(spec===undefined)return true;
      if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).some(k=>!['owner','tech'].includes(k))||typeof spec.owner!=='string'||!spec.owner.trim()||typeof spec.tech!=='string'||!spec.tech.trim())return false;
      const completed=s.research?.[spec.owner]?.completed;
      return Array.isArray(completed)&&!completed.includes(spec.tech);
    }
    function factionCampaignReady(s,campaign){
      return !campaign||!hasFactionTechnology(s,campaign.sourceOwner,campaign.sourceTech)||
        campaign.outcomes.some(outcome=>hasFactionTechnology(s,outcome.owner,outcome.tech));
    }
  // ── 功业窗口与效果查询 ──────────────────────────────────────────────
  function factionWindow(s,owner,id,atKey,duration=1200){return hasFactionTechnology(s,owner,id)&&(s.research[owner][atKey]??-Infinity)+duration>s.time;}
  // Achievements keep their award time in research.eventAt; the duration is read from
  // the catalogue so a window cannot drift from the documented effect. 目录若声明
  // windowEffects.atKey，起点改读该旧字段（引擎 technologyBonus 负责回退），旧档无需新增字段。
  // 攻城类功业按名单里
  // 每攻下一座城再延长 windowEffects.captureDuration，名单字段只有这一处映射。
  const EVENT_CAPTURE_FIELDS=Object.freeze({yt_deadSky:'ytDeadSkyCities',sj_riverTiger:'sjRiverTigerCities'});
  // 连续控制型功业（收编禁军）的计时长短只写在目录 trigger.duration，本模块按同一份数据判定，
  // 不再另存一份秒数。
  function holdCitiesDuration(s,owner,id){const t=factionTechnologies(s,owner).find(x=>x.id===id);return t?.trigger?.type==='holdCities'?(t.trigger.duration??0):0;}
  // 「首次攻下某城」型功业：城名、授予对象、排除对象与盟期都只写在目录的 trigger/effects 里，
  // 引擎按数据匹配，功业本身的 completed 记录就是整局一次的开关（completed 已受总校验约束），
  // 因此不需要新的名单字段。结盟本身由 engine.js 在占领序列里调用外交模块的 forceAllianceTerm。
  function awardFirstCityCaptureTech(s,c){
    const grants=[];
    for(const owner of Object.keys(factionsFor(s))){
      const r=s.research?.[owner];if(!r||!Array.isArray(r.completed))continue;
      for(const t of factionTechnologies(s,owner)){
        const g=t.trigger?.type==='firstCityCapture'?t.trigger:null,duration=t.effects?.allianceExtension;
        if(!g||g.once!==true||g.city!==c.id||!Number.isFinite(duration)||duration<=0)continue;
        if(r.completed.includes(t.id)||!eventTechActive(s,owner,t.id))continue;
        r.completed.push(t.id);
        // 目录若给这条功业声明了限时窗口，起点与 awardEventTech 用同一个功业时间戳字段。
        if(t.windowEffects)(r.eventAt??={})[t.id]=s.time;
        grants.push({owner,name:t.name,duration,exclude:g.excludeProfile?profileOwner(s,g.excludeProfile):null});
        logFactionTechnology(s,owner,t.id);
      }
    }
    return grants;
  }
  function eventCaptures(s,owner,id){const field=EVENT_CAPTURE_FIELDS[id];return field?s.research?.[owner]?.[field]?.length??0:0;}
  function eventWindowEnd(s,owner,id){const t=factionTechnologies(s,owner).find(t=>t.id===id&&t.windowEffects);if(!t||t.windowEffects.choiceOption&&s.research?.[owner]?.eventChoices?.[id]!==t.windowEffects.choiceOption)return -Infinity;return ((t.windowEffects.requireAtKey?s.research?.[owner]?.[t.windowEffects.atKey]:s.research?.[owner]?.eventAt?.[id])??-Infinity)+t.windowEffects.duration+eventCaptures(s,owner,id)*(t.windowEffects.captureDuration??0);}
  function eventWindow(s,owner,id){return hasFactionTechnology(s,owner,id)&&s.time<eventWindowEnd(s,owner,id);}
  function ownedOrdinaryCities(s,owner){return s?.cities?.filter(c=>c.owner===owner&&!isPass(c))??[];}
  function yellowHeavenActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='yellowTurbans'&&hasFactionTechnology(s,owner,'yt_heaven')&&ownedOrdinaryCities(s,owner).length>=8;}
  function yellowFourSidesActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='yellowTurbans'&&hasFactionTechnology(s,owner,'yt_fourSides')&&ownedOrdinaryCities(s,owner).length>=12;}
  // 控制城市数型功业的光环数值只在目录里：门槛读 trigger.count，倍率读 effects.recruitAura，
  // 引擎按当前城市数开关同一份数据，不再另写一套常量。
  function cityCountAuraBonus(s,owner,id){
    const t=factionTechnologies(s,owner).find(x=>x.id===id);
    if(!t||t.trigger?.type!=='simultaneousCityOwnership'||!hasFactionTechnology(s,owner,id))return 0;
    return ownedOrdinaryCities(s,owner).length>=(t.trigger.count??Infinity)?(t.effects?.recruitAura??0):0;
  }
  function liuyanPeaceCondition(s,owner){const cities=ownedOrdinaryCities(s,owner);return cities.length>=3&&cities.every(c=>c.publicSupport>=85&&c.durability>=cityMaxDurability(c,s)*.85-1e-9);}
  function liuyanPeaceActive(s,owner){return s?.factionTechnologyProfiles?.[owner]==='liuyan'&&hasFactionTechnology(s,owner,'ly_peace')&&liuyanPeaceCondition(s,owner);}
  // 百战之师的逐胜普攻与士气窗口：计数上限、每次倍率、封顶、开启士气的胜场与窗口都只写在目录，
  // 引擎按 research[owner].sjVeteranWins 实时推导，不另存数值。
  function sunjianVeteranLimits(s,owner){
    const t=factionTechnologies(s,owner).find(t=>t.id==='sj_veterans')??{},e=t.effects??{};
    return {wins:s?.research?.[owner]?.sjVeteranWins??0,max:e.victories??3,moraleAt:e.moraleAt??3,perWin:e.attackPerWin??0,cap:e.attackMax??0,morale:e.dispatchMorale??0,duration:e.benefitDuration??1200};
  }
  function sunjianVeteranAttack(s,owner){
    if(s?.factionTechnologyProfiles?.[owner]!=='sunjian')return 0;
    const l=sunjianVeteranLimits(s,owner);
    return Math.min(l.cap,l.wins*l.perWin);
  }
  function sunjianVeteranMorale(s,owner){
    if(s?.factionTechnologyProfiles?.[owner]!=='sunjian')return 0;
    const l=sunjianVeteranLimits(s,owner);
    return l.wins>=l.moraleAt&&factionWindow(s,owner,'sj_veterans','sjVeteranAt',l.duration)?l.morale:0;
  }
  // 达到目录里的胜场上限后不再记录野战快照（190的破军斩将继续用同一份 eventWatch，互不影响）。
  function sunjianVeteranCounting(s,owner){const l=sunjianVeteranLimits(s,owner);return l.wins<l.max;}
  function specialUnitMorale(s,owner,units=null){let bonus=0;for(const [profile,id,key] of [['hanCourt','han_restoration','hanRestorationAt'],['youzhou','gs_frontier','youzhouGloryAt'],['liuyan','ly_saojing','liuyanReignAt'],['xiliang','mt_guanlong','mtGloryAt'],['sunjian','sj_pobai','sjGloryAt']])if(s?.factionTechnologyProfiles?.[owner]===profile&&factionWindow(s,owner,id,key))bonus=Math.max(bonus,factionTechnologies(s,owner).find(t=>t.id===id)?.effects?.dispatchMorale??5);if(s?.factionTechnologyProfiles?.[owner]==='liangzhou'&&hasFactionTechnology(s,owner,'dz_rewards'))bonus+=5;if(s?.factionTechnologyProfiles?.[owner]==='hanCourt'&&factionWindow(s,owner,'han_jointSiege','hanJointAt',600))bonus+=3;if(yellowHeavenActive(s,owner))bonus=Math.max(bonus,3);bonus=Math.max(bonus,sunjianVeteranMorale(s,owner));if(s?.factionTechnologyProfiles?.[owner]==='youzhou'&&(units?.whiteHorse??0)>0&&factionWindow(s,owner,'gs_south','gsSouthAt',600))bonus=Math.max(bonus,5);const yellow=yellowOwner(s);if(yellow&&owner!==yellow&&factionWindow(s,yellow,'yt_luoyang','ytLuoyangAt'))bonus-=10;return bonus;}
  function youzhouGlory(s,owner){return hasYouzhou(s,owner,'gs_frontier')&&(s.research[owner].youzhouGloryAt??-Infinity)+1200>s.time;}
  function youzhouDiscount(s,owner,kind){return (['cavalry','whiteHorse'].includes(kind)&&hasYouzhou(s,owner,'gs_pastures')?.1:0)+(kind==='whiteHorse'&&youzhouGlory(s,owner)?.15:0);}
  // Liu Yan: the Jizhou achievement grants a one-off 1200-second window (not a permanent recruit bonus).
  function liuyanReign(s,owner){return s?.factionTechnologyProfiles?.[owner]==='liuyan'&&hasFactionTechnology(s,owner,'ly_saojing')&&(s.research[owner].liuyanReignAt??-Infinity)+1200>s.time;}
  // ── 功业记录与授予 ──────────────────────────────────────────────────
  const LEGACY_EVENT_TIME_FIELDS=Object.freeze({yt_luoyang:'ytLuoyangAt',han_restoration:'hanRestorationAt',dz_capital:'dzCapitalAt',mt_guanlong:'mtGloryAt',dy_holdLine:'dyGloryAt',sj_pobai:'sjGloryAt',han_factions:'hanFactionsAt',dz_guard:'dzGuardAt',mt_qiang:'mtQiangAt',han_capitalDefense:'hanCapitalAt',han_jointSiege:'hanJointAt',dz_relief:'dzReliefAt',mt_gate:'mtGateAt',gs_south:'gsSouthAt',ly_hold:'lyHoldAt',sj_twoCities:'sjTwoAt',gs_frontier:'youzhouGloryAt',ly_saojing:'liuyanReignAt',sj_veterans:'sjVeteranAt'});
  const LEGACY_EVENT_LIST_FIELDS=Object.freeze({yt_deadSky:['ytDeadSkyCities'],yt_recapture:['ytFormerCities'],ly_saojing:['liuyanCities'],han_restoration:['han_restorationCities','hanRestorationSites'],sj_twoCities:['sjRaids'],dz_guard:['dzGuardSince'],sj_veterans:['sjVeteranWins'],mt_gate:['mtGateCities']});
  // 190 saves created before this batch may still hold 184 event completions and
  // their legacy counters. Drop only what the current scenario tree no longer has.
  function pruneCoalitionResearch(s){
    if(scenarioIdOf(s)!==COALITION_190||!s.research)return;
    for(const owner of Object.keys(factionsFor(s))){
      const r=s.research[owner];if(!r)continue;
      const allowed=new Set(factionTechnologies(s,owner).map(t=>t.id));
      if(Array.isArray(r.completed))r.completed=r.completed.filter(id=>allowed.has(id));
      if(r.active&&!allowed.has(r.active.id))r.active=null;
      for(const [id,key] of Object.entries(LEGACY_EVENT_TIME_FIELDS))if(!allowed.has(id))delete r[key];
      for(const [id,keys] of Object.entries(LEGACY_EVENT_LIST_FIELDS))if(!allowed.has(id))for(const key of keys)delete r[key];
      if(r.eventAt&&typeof r.eventAt==='object'&&!Array.isArray(r.eventAt))for(const id of Object.keys(r.eventAt))if(!allowed.has(id))delete r.eventAt[id];
    }
  }
  function grantFactionMoney(s,owner,amount,preferredId=null){
    let left=Math.max(0,amount);
    const ids=[preferredId,...s.cities.filter(c=>c.owner===owner).map(c=>c.id)].filter((id,index,rows)=>id&&rows.indexOf(id)===index);
    for(const id of ids){const c=city(s,id);if(!c||c.owner!==owner)continue;const give=Math.min(left,Math.max(0,cityMoneyCapacity(c,s)-c.money));c.money+=give;left-=give;if(left<=0)break;}
    return amount-left;
  }
  // 弃城撤离（死诸葛走生仲达的五丈原）：出发城、目的地与拆分口径只写在目录 effects.evacuate，
  // 本模块不复制运输规则——报价、扣费、在途推进与满仓上限全部走 engine-supply-transport.js。
  // 派队必须赶在改归属之前：报价要求出发城与目标城都还在本方手里。城内不足 1 的零头随弃城留下，
  // 留守武将按失守同一条败退口径离场，避免人被关进无人据点里既不能调遣也不能施技。
  function evacuateSiteForRetreat(s,owner,plan){
    const site=city(s,plan?.from),targets=(Array.isArray(plan?.to)?plan.to:[]).map(id=>city(s,id));
    if(!site||site.owner!==owner||!targets.length||targets.some(t=>!t||t.id===site.id||t.owner!==owner))return false;
    for(let index=0;index<targets.length;index++){
      const rest=targets.length-index,troops=Math.floor(Math.max(0,site.troops)/rest),grain=Math.floor(Math.max(0,site.grain)/rest),money=Math.floor(Math.max(0,site.money)/rest);
      if(troops+grain+money>0)dispatchSupplyTransport(s,owner,site.id,targets[index].id,grain,money,troops);
    }
    for(const h of localHeroes(s,site))retreatHero(s,h,site.id,site.id);
    for(const key of ['troops','grain','money'])if(site[key]<1)site[key]=0;
    site.owner=null;site.governor=null;clearGovernanceTarget(s,site.id);delete site.skillCivil;
    log(s,`${site.name}弃守，兵粮钱分${targets.length}队撤往${targets.map(t=>t.name).join('、')}，本城改为中立。`);
    return true;
  }
  // 部众外迁（氐众来附）：目录只给出据点与一句话原因，本模块在授予当刻结算一次。
  // 该城已在本方手里时整条跳过（魏国自家占着武都就不清空）；否则库存清零、留守武将按失守
  // 同一条败退口径离场、归属改中立，与弃城撤离共用同一套中立化写法，不碰耐久与道路。
  function neutralizeSiteForDefection(s,owner,plan){
    const site=city(s,plan?.city);
    if(!site||site.owner===owner)return false;
    for(const h of localHeroes(s,site))retreatHero(s,h,site.id,site.id);
    for(const key of ['troops','grain','money'])site[key]=0;
    site.owner=null;site.governor=null;clearGovernanceTarget(s,site.id);delete site.skillCivil;
    log(s,`${site.name}${plan.reason??'人口外迁，兵粮钱清空'}，本城改为中立。`);
    return true;
  }
  // 一次性移除武将（魏延抗命）：名册长度固定，运行期身亡保留条目、只把 arrival 改成 dead。
  // 主将／副将／随行、内政官、调遣、败退、出使、流亡、军议与技能引用都在这一处清干净；
  // 本人正领兵时先从主将位移除，有副将由副将接掌、无副将再由随行武将接掌，避免留下悬空引用；
  // 接掌后原主将的出征属性、技能出征与事件记录一并作废，由 cleanupSkillEvents 重建。
  function removeEventHeroes(s,owner,ids){
    for(const id of Array.isArray(ids)?ids:[]){
      const h=s.heroes.find(h=>h.id===id&&h.owner===owner);
      if(!h)continue;
      dismissGovernor(s,h.id);
      for(const a of s.armies){
        const touched=a.hero===id||a.deputies?.includes(id)||a.cargo?.passengers?.includes(id);
        if(touched){
          if(a.hero===id){
            a.hero=a.deputies?.shift()??a.cargo?.passengers?.shift()??null;
            delete a.sortieAttributes;delete a.skillExpedition;
            if(!a.hero&&a.cargo){a.grain=(a.grain??0)+a.cargo.grain;delete a.cargo;}
          }else if(a.deputies?.includes(id))a.deputies=a.deputies.filter(x=>x!==id);
          else a.cargo.passengers=a.cargo.passengers.filter(x=>x!==id);
          delete a.skillEvents;
        }
        // 军议与驻城出兵来源不必随行：即使本人没有随军，也要清掉别军记录里的引用。
        for(const key of ['councilTasks','councilAttributes','councilModifiers']){
          if(!a[key])continue;
          a[key]=a[key].filter(t=>t.heroId!==id);
          if(!a[key].length)delete a[key];
        }
        if(a.sortieAttributes)a.sortieAttributes=a.sortieAttributes.filter(g=>g.heroId!==id);
        if(a.cityDepartureGrants){
          a.cityDepartureGrants=a.cityDepartureGrants.filter(g=>g.heroId!==id);
          if(!a.cityDepartureGrants.length)delete a.cityDepartureGrants;
        }
        if(a.skillExpedition?.heroId===id)delete a.skillExpedition;
        if(a.statuses)a.statuses=a.statuses.filter(e=>e.sourceHeroId!==id&&e.councilHeroId!==id);
        if(a.skillCastUses){
          for(const key of Object.keys(a.skillCastUses))if(key.split(':')[0]===id)delete a.skillCastUses[key];
          if(!Object.keys(a.skillCastUses).length)delete a.skillCastUses;
        }
      }
      for(const c of s.cities){
        if(c.skillCivil){
          if(c.skillCivil.peace?.heroId===id)c.skillCivil.peace=null;
          c.skillCivil.retained=c.skillCivil.retained.filter(r=>r.heroId!==id);
        }
        if(c.statuses)c.statuses=c.statuses.filter(e=>e.sourceHeroId!==id&&e.councilHeroId!==id);
        if(h.city===c.id&&c.skillEvents)delete c.skillEvents;
      }
      if(Array.isArray(s.dispatchBans))s.dispatchBans=s.dispatchBans.filter(b=>b.source!==id);
      h.owner=null;h.city=null;h.army=null;h.transfer=null;h.injuryRemaining=0;
      delete h.retreat;delete h.envoy;delete h.exile;delete h.exileFrom;delete h.skillGovernance;delete h.officerStatuses;delete h.councilArmy;delete h.councilArmies;
      h.arrival={additionalRecruiters:[],status:'dead',year:null,month:null,city:null,availableAt:null};
      log(s,`${h.name}退出战局。`);
    }
    cleanupSkillEvents(s);
  }
  // 继位者仅在功业触发时入册；其记录本身作为已交接标记，旧档只补交接，不重发功业奖励。
  function applyEventSuccession(s,owner,spec){
    if(!spec||s.heroes.some(h=>h.id===spec.heroId))return;
    const source=CATALOGUE.byId[spec.heroId];
    if(!source)throw Error('继位武将无效');
    const previous=s.heroes.find(h=>h.id===spec.previousHeroId);
    if(previous)removeEventHeroes(s,previous.owner,[previous.id]);
    const capital=city(s,spec.city),seat=capital?.owner===owner?capital:s.cities.find(c=>c.owner===owner&&!isRear(c));
    const successor={...source,owner,city:seat?.id??null,army:null,transfer:null,injuryRemaining:0,
      arrival:{additionalRecruiters:[],status:'affiliated',year:null,month:null,city:null,availableAt:null}};
    s.heroes=[...s.heroes,successor];
    if(!setFactionRuler(s,owner,successor.id).ok)throw Error('继位君主任命失败');
    log(s,`${successor.name}继位，成为${factionsFor(s)[owner].name}君主。`);
  }
  function syncEventSuccessions(s){
    for(const owner of Object.keys(factionsFor(s)))for(const t of factionTechnologies(s,owner))
      if(s.research?.[owner]?.completed.includes(t.id)&&t.effects?.rulerSuccession)applyEventSuccession(s,owner,t.effects.rulerSuccession);
  }
  // 功业目录里的一次性武将属性可以写成单个 {heroId,attributes}，也可以按人列成数组（择定型国策
  // 一次给五位文吏）；两种写法走同一条结算，只加原始四维，有效属性按既有口径推导。
  function applyHeroAttributes(s,spec){
    for(const grant of Array.isArray(spec)?spec:spec?[spec]:[]){
      const hero=s.heroes.find(h=>h.id===grant?.heroId);
      if(!hero)continue;
      for(const [key,value] of Object.entries(grant.attributes??{}))hero[key]+=value;
    }
  }
  // 择定一条国策：只在功业已达成、本局还没定策时接受目录里的某个选项id。择定即写入
  // research[owner].eventChoices（整体替换，令科技与容量缓存失效）并结算该选项的一次性效果；
  // 常驻数值由引擎按同一份目录读取，此后不可改选。
  function chooseEventOption(s,owner,id,optionId){
    const t=factionTechnologies(s,owner).find(x=>x.id===id),r=s?.research?.[owner];
    if(!t||!r)return {ok:false,reason:'功业或势力无效'};
    if(!t.choice)return {ok:false,reason:'功业无需择定'};
    if(!r.completed.includes(id))return {ok:false,reason:'功业尚未达成'};
    if(r.eventChoices?.[id]!==undefined)return {ok:false,reason:'国策已经择定'};
    const option=t.choice.options.find(o=>o.id===optionId);
    if(!option)return {ok:false,reason:'国策选项无效'};
    const grant=option.effects?.grantFactionTechnology,grantResearch=grant?s.research?.[grant.owner]:null;
    const grantTech=grant?factionTechnologies(s,grant.owner).find(row=>row.id===grant.tech):null;
    const gate=grantTech?.researchGate?.chosenOption;
    if(grant&&(!grantResearch||!grantTech||grantTech.acquisition!=='research'||grantTech.eventOnly!==true||gate?.tech!==id||gate?.option!==optionId||(gate.owner??grant.owner)!==owner))return {ok:false,reason:'功业授予科技配置无效'};
    const cost=option.effects?.resourceCost,site=cost?city(s,cost.city):null;
    if(cost){
      if(!site||site.owner!==owner)return {ok:false,reason:`须控制${site?.name??cost.city}`};
      for(const key of ['grain','money','troops'])if(Number.isFinite(cost[key])&&cost[key]>0&&(site[key]??0)<cost[key])return {ok:false,reason:`${site.name}${key==='grain'?'粮':key==='money'?'钱':'兵'}不足`};
    }
    if(cost)for(const key of ['grain','money','troops'])if(Number.isFinite(cost[key])&&cost[key]>0)site[key]-=cost[key];
    r.eventChoices={...r.eventChoices,[id]:option.id};
    if(s.mapId==='jiufa'&&owner==='shu'&&id==='jf_shu_route_choice'&&option.id==='alternate'){
      s.jiufaBranchLossEligibility={hanzhong:city(s,'hanzhong')?.owner==='shu',yangping:city(s,'yangping')?.owner==='shu',baishui:city(s,'baishui')?.owner==='shu',jiameng:city(s,'jiameng')?.owner==='shu'};
    }
    if(grant&&!grantResearch.completed.includes(grant.tech))grantResearch.completed.push(grant.tech);
    if(t.windowEffects?.startsOnChoice&&t.windowEffects.choiceOption===option.id)(r.eventAt??={})[id]=s.time;
    applyHeroAttributes(s,option.effects?.heroAttributes);
    if(s.mapId==='jiufa'&&owner==='shu')for(const next of factionTechnologies(s,owner)){
      const trigger=next.trigger,gate=trigger?.chosenOption;
      if(next.acquisition==='event'&&trigger?.type==='jiufaBranchLossOrSelected'&&s.jiufaBranchLossEligibility?.[trigger.site]===false&&(gate?.owner??owner)===owner&&gate?.tech===id&&gate.option===optionId)awardEventTech(s,owner,next.id);
      if(next.acquisition==='event'&&trigger?.type==='scenarioSeconds'&&trigger.seconds===0&&trigger.requiresOwnedSite&&trigger.requiresSiteNotOwner&&(gate?.owner??owner)===owner&&gate?.tech===id&&gate.option===optionId&&next.requires.every(req=>r.completed.includes(req))&&city(s,trigger.requiresOwnedSite)?.owner===owner&&siteNotOwnerReady(s,trigger.requiresSiteNotOwner))awardEventTech(s,owner,next.id);
    }
    if(cost)log(s,`${t.name}：${site.name}拨出${cost.grain??0}粮、${cost.money??0}钱。`);
    log(s,`${factionsFor(s)[owner].name}于${t.name}定下「${option.label}」。`);
    return {ok:true,optionId:option.id,label:option.label};
  }
  function awardEventTech(s,owner,id,{cityId=null}={}){
    const t=factionTechnologies(s,owner).find(t=>t.id===id&&t.acquisition==='event'),r=s.research?.[owner];
    if(!t||!r||!eventTechActive(s,owner,id)||r.completed.includes(id))return false;
    r.completed.push(id);
    if(s.mapId==='jiufa'&&owner==='wei'&&t.heroRenGain){const h=s.heroes.find(h=>h.id==='sima'&&h.owner==='wei');if(h)h.jiufaRen=Math.min(9,(h.jiufaRen??0)+t.heroRenGain);}
    if(owner==='shu'&&t.heroGuardGain)deps.gainJiufaGuard(s,t.heroGuardGain);
    if(s.mapId==='jiufa'&&owner==='shu'&&t.heroZhengGain){
      const h=s.heroes.find(h=>h.id===t.trigger.requiresHero.id&&h.owner===owner);
      if(h)deps.gainJiufaZheng(h,t.heroZhengGain);
    }
    // 授予时刻既给限时窗口起算，也给定时一次性功业留校验锚点（validate 拒绝早于目录触发时刻的档）。
    if(t.windowEffects||Number.isFinite(eventTriggerSeconds(s,t,owner))||['captureByHeroBeforeTech','captureFromProfile','jiufaCoupReport','jiufaBranchSiteLoss','jiufaJiamengMartyrs'].includes(t.trigger?.type)||(s.mapId==='jiufa'&&owner==='shu'&&['段谷之失','陇右得捷'].includes(t.name)))(r.eventAt??={})[id]=s.time;
    // 择定型功业：玩家执掌的一方把国策留给大将军府记事窗决断，AI 执掌或旁观时按目录 autoChoice 当场定策。
    if(t.choice&&s.player!==owner&&!(s.observer===true&&t.choice.observerMayChoose===true))chooseEventOption(s,owner,id,t.choice.autoChoice);
    const effects=t.effects??{},site=cityId?city(s,cityId):null;
    const cost=effects.resourceCost,costSite=cost?city(s,cost.city):null;
    if(costSite?.owner===owner){
      const spent={};for(const key of ['troops','grain','money']){spent[key]=Math.min(costSite[key],Math.max(0,cost[key]??0));costSite[key]=Math.max(0,costSite[key]-spent[key]);}
      log(s,`${t.name}：${costSite.name}调出${spent.troops}兵、${spent.grain}粮、${spent.money}钱。`);
    }
    const grant=effects.siteResourceGrant,grantSite=grant?city(s,grant.city):null;
    if(grantSite?.owner===owner){
      grantSite.troops=Math.max(grantSite.troops,Math.min(cityCapacity(grantSite,s),grantSite.troops+(grant.troops??0)));
      grantSite.grain=Math.max(grantSite.grain,Math.min(cityGrainCapacity(grantSite,s),grantSite.grain+(grant.grain??0)));
      grantSite.money=Math.max(grantSite.money,Math.min(cityMoneyCapacity(grantSite,s),grantSite.money+(grant.money??0)));
    }
    const cap=effects.garrisonCap,capSite=cap?city(s,cap.city):null;
    if(capSite?.owner===owner&&Number.isFinite(cap.troops)&&cap.troops>=0&&capSite.troops>cap.troops){
      const before=capSite.troops,ratio=cap.troops/before;
      for(const unit of UNITS.persisted)capSite[unit.countField]=(capSite[unit.countField]??0)*ratio;
      capSite.troops=cap.troops;
      log(s,`${t.name}：${capSite.name}调出${Math.floor(before-cap.troops)}兵，驻军余${cap.troops}。`);
    }
    const valleys=effects.heroValleys,attributes=effects.heroAttributes;
    if(valleys)applyValley(s,s.heroes.find(h=>h.id===valleys.heroId),{handler:'valleyGain',amount:valleys.amount},valleys.skillId);
    applyHeroAttributes(s,attributes);
    // 全势力即时民心（丞相，丞相！）：授予当刻按当前归属结算一次，关口与后方没有民心、由 changePublicSupport 跳过；
    // 单城附加值并入同一次结算，仍按 0～100 截断。
    const factionSupport=effects.factionSupportInstant,supportBySite=effects.siteSupportInstant;
    if(Number.isFinite(factionSupport)||supportBySite&&typeof supportBySite==='object')for(const c of s.cities){
      if(c.owner!==owner)continue;
      const extra=supportBySite?.[c.id],amount=(Number.isFinite(factionSupport)?factionSupport:0)+(Number.isFinite(extra)?extra:0);
      if(amount)changePublicSupport(s,c,amount);
    }
    if(site?.owner===owner&&Number.isFinite(effects.captureSiteSupport)&&effects.captureSiteSupport>0)changePublicSupport(s,site,effects.captureSiteSupport);
    if(effects.siteDurabilityInstant)for(const [id,amount] of Object.entries(effects.siteDurabilityInstant)){
      const c=city(s,id);if(c?.owner===owner&&Number.isFinite(amount)&&amount>0)c.durability=Math.min(cityMaxDurability(c,s),c.durability+amount);
    }
    // 据点即时拨粮与限时生产修正（氐民入蜀）：粮草只发给仍属蜀国的成都并按仓容封顶；
    // 征粮增益作为已有 city.statuses 的 production 修正保存，读档与到期沿用通用状态通道。
    const grainGrant=effects.siteGrainGrant,grainCity=grainGrant?city(s,grainGrant.city):null;
    if(grainCity&&grainCity.owner===owner&&Number.isFinite(grainGrant.amount)&&grainGrant.amount>0){
      const before=grainCity.grain;grainCity.grain=Math.min(cityGrainCapacity(grainCity,s),before+grainGrant.amount);
      if(grainCity.grain>before)log(s,`${grainCity.name}拨粮安置，入仓${Math.floor(grainCity.grain-before)}粮。`);
    }
    const production=effects.siteProductionWindow,productionCity=production?city(s,production.city):null;
    if(productionCity&&Number.isFinite(production.duration)&&production.duration>0&&production.effects&&typeof production.effects==='object'){
      const modifiers=Object.entries(production.effects).filter(([,value])=>Number.isFinite(value)).map(([stat,value])=>({hook:'production',stat,operation:'percent',value}));
      const id=`${t.name}·${productionCity.name}增产`;
      if(modifiers.length&&!(productionCity.statuses??[]).some(status=>status.id===id)){
        (productionCity.statuses??=[]).push({id,negative:false,expiresAt:s.time+production.duration,modifiers});
      }
    }
    // 一次性离境出使（巴丘与永安的宗预）：时长、归国加成与面板文案都只写在目录 effects.envoy，
    // 本模块只在授予当刻把人抽走并交出功业id，归期与落点由 engine.js 的 sendHeroEnvoy 记录。
    if(effects.envoy)sendHeroEnvoy(s,s.heroes.find(h=>h.id===effects.envoy.hero&&h.owner===owner),id,effects.envoy.duration);
    // 一次性移除武将（魏延抗命）：只移除仍在本势力的本人，军队槽位与随行引用一并清掉。
    if(effects.removeHeroes)removeEventHeroes(s,owner,effects.removeHeroes);
    if(effects.rulerSuccession)applyEventSuccession(s,owner,effects.rulerSuccession);
    // 驻军外调（梓潼减300）：只动本方据点的驻军、最低到0，图上没有这座城或已易主就整条效果跳过。
    const delta=effects.garrisonDelta,garrison=delta?city(s,delta.city):null;
    if(garrison&&garrison.owner===owner&&Number.isFinite(delta.amount)&&delta.amount<0){
      const taken=Math.floor(Math.min(garrison.troops,-delta.amount));garrison.troops-=taken;
      if(taken)log(s,typeof delta.reason==='string'&&delta.reason?`${garrison.name}${delta.reason}${taken}兵，本城驻军余${Math.floor(garrison.troops)}。`:`${garrison.name}调出${taken}兵${delta.to?'驰援'+delta.to:'外调'}，本城驻军余${Math.floor(garrison.troops)}。`);
    }
    if(effects.evacuate)evacuateSiteForRetreat(s,owner,effects.evacuate);
    if(effects.siteNeutralize)neutralizeSiteForDefection(s,owner,effects.siteNeutralize);
    if(Number.isFinite(effects.repairInstant)&&site&&site.owner===owner){const max=cityMaxDurability(site,s);site.durability=Math.min(max,site.durability+max*effects.repairInstant);}
    if(Number.isFinite(effects.moneyGrant))grantFactionMoney(s,owner,effects.moneyGrant,typeof effects.moneyGrantPriority==='string'?effects.moneyGrantPriority:null);
    // 一次性进攻倾向可带期限（duration：授予后N游戏秒，到期自动按中性计算）；
    // 目标城只在本地图存在时才授予；若授予时该城已在己方手中，则不再给进攻倾向
    // （狼子野心：洛阳已在手则无此增益），限时效果照常。
    const bias=effects.targetBias;
    if(bias&&city(s,bias.city)&&city(s,bias.city).owner!==owner)setCityTargetBias(s,owner,[bias.city],bias.weight,Number.isFinite(bias.duration)?s.time+bias.duration:undefined);
    logFactionTechnology(s,owner,id);
    if(id==='jf_wei_caoshuang_shu')awardEventTech(s,owner,'jf_wei_xingshi_advance');
    return true;
  }
  // 出使归国的属性加成由 engine.js 的 completeEnvoys 在把人放回之后回调一次：数值只读目录，
  // 档里不留副本；出使记录随归国删除，因此重复读档与重复 tick 都不会再加。
  const ATTRIBUTE_LOG_NAMES=Object.freeze({command:'统率',might:'武力',intelligence:'智力',politics:'政治'});
  function applyEnvoyReturn(s,h,techId){
    const envoy=h?.owner?factionTechnologies(s,h.owner).find(t=>t.id===techId)?.effects?.envoy:null;
    if(!envoy||envoy.hero!==h.id||!envoy.attributes)return '';
    for(const [key,value] of Object.entries(envoy.attributes))h[key]+=value;
    return Object.entries(envoy.attributes).map(([key,value])=>`${ATTRIBUTE_LOG_NAMES[key]??key}永久+${value}`).join('、');
  }
  // 攻下功业声明的目标城，就结束这条一次性进攻倾向；此后失城或再夺都不复活。
  // 带期限的倾向（虎踞江东的建业×2）跟着窗口到期，不按攻下城市提前清除；延长按名单记录走。
  function clearEventTargetBias(s,owner,cityId){
    const r=s.research?.[owner];if(!r)return;
    for(const t of factionTechnologies(s,owner))if(t.acquisition==='event'&&t.effects?.targetBias?.city===cityId&&t.effects.targetBias.duration===undefined&&r.completed.includes(t.id))clearCityTargetBias(s,owner,[cityId]);
  }
  // 占领民心与整备结算后的奖励，包括首次从指定势力攻占据点的功业。
  // 扬州城市的即时奖励只在功业窗口内生效，同一座城只发一次，记录字段按功业id映射。
  // 带期限的进攻倾向跟着同一窗口，所以记录新城时把它的到期点推到窗口末端。
  function applyEventCaptureRelief(s,a,c,oldOwner){
    const r=s.research?.[a.owner];if(!r||oldOwner===a.owner)return;
    for(const t of factionTechnologies(s,a.owner)){
      const trigger=t.trigger;
      if(t.acquisition==='event'&&trigger?.type==='captureFromProfile'&&trigger.once===true&&
          c.owner===a.owner&&trigger.city===c.id&&s.factionTechnologyProfiles?.[oldOwner]===trigger.fromProfile&&
          eventTechActive(s,a.owner,t.id)){
        awardEventTech(s,a.owner,t.id,{cityId:c.id});
      }
      const relief=t.acquisition==='event'?t.effects?.captureRelief:null,key=EVENT_CAPTURE_FIELDS[t.id];
      if(!relief||!key||!r.completed.includes(t.id)||!eventWindow(s,a.owner,t.id))continue;
      // 州属只认地图绑定，扬州即寿春、庐江、建业、吴、会稽、柴桑、建安，关口与其他州不计。
      if(cityRegion(c)!==relief.region)continue;
      const done=r[key]??(r[key]=[]);
      if(done.includes(c.id))continue;
      done.push(c.id);
      const bias=t.effects?.targetBias;
      if(bias&&Number.isFinite(bias.duration)&&city(s,bias.city)&&s.targetBias?.[a.owner]?.[bias.city])setCityTargetBias(s,a.owner,[bias.city],bias.weight,eventWindowEnd(s,a.owner,t.id));
      const troops=Math.min(cityCapacity(c,s),c.troops+relief.troops),grain=Math.min(cityGrainCapacity(c,s),c.grain+relief.grain),money=Math.min(cityMoneyCapacity(c,s),c.money+relief.money),durability=Math.min(cityMaxDurability(c,s),c.durability+(relief.durability??0)),supportBefore=c.publicSupport;
      const given={troops:troops-c.troops,grain:Math.round(grain-c.grain),money:Math.round(money-c.money),durability:Math.round((durability-c.durability)*100)/100};
      c.recoveryUntil=s.time;c.troops=troops;c.grain=grain;c.money=money;c.durability=durability;
      if(relief.support)changePublicSupport(s,c,relief.support);
      given.support=Math.round((c.publicSupport-supportBefore)*10)/10;
      log(s,`${factionsFor(s)[a.owner].name}夺取${c.name}：${t.name}生效，整备立止，补${given.troops}兵、${given.grain}粮、${given.money}钱、耐久+${given.durability}、民心+${given.support}。`);
    }
  }
  // createWorldGame 的开场功业：按目录里 `trigger.type==='scenarioStart'` 的功业逐个授予，
  // 建局时立即完成，使窗口从 time 0 起算（现为苍天已死、虎踞江东）。
  function awardScenarioStartTech(s){for(const owner of s.factions)for(const t of factionTechnologies(s,owner))if(t.trigger?.type==='scenarioStart'&&eventTechActive(s,owner,t.id))awardEventTech(s,owner,t.id);}
  // Distinct non-allied ordinary cities captured by Liu Yan (enemy or ownerless/neutral); the third awards ly_saojing once.
  // The playable demo has no ownerless cities, so the neutral branch only becomes reachable once a national map is playable.
  function recordLiuyanCapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='liuyan'||!eventTechActive(s,a.owner,'ly_saojing')||isPass(c)||oldOwner===a.owner||allied(s,oldOwner,a.owner))return;
    const v=s.research?.[a.owner];if(!v||v.completed.includes('ly_saojing'))return;
    const sites=v.liuyanCities??(v.liuyanCities=[]);
    if(!sites.includes(c.id)&&sites.length<3)sites.push(c.id);
    if(sites.length>=3){v.completed.push('ly_saojing');v.liuyanReignAt=s.time;logFactionTechnology(s,a.owner,'ly_saojing');}
  }
  function recordHanCityLoss(s,c,oldOwner){
    if(s.factionTechnologyProfiles?.[oldOwner]!=='hanCourt'||!eventTechActive(s,oldOwner,'han_factions')||isPass(c))return;
    const r=s.research?.[oldOwner];if(!r||r.completed.includes('han_factions'))return;
    r.completed.push('han_factions');r.hanFactionsAt=s.time;
    for(const x of s.cities)if(x.owner===oldOwner)changePublicSupport(s,x,10);
    logFactionTechnology(s,oldOwner,'han_factions');
  }
  function syncYellowFormerCities(s){
    const owner=yellowOwner(s);if(!owner)return null;
    const r=s.research?.[owner];if(!r)return null;
    const list=r.ytFormerCities??(r.ytFormerCities=[]);
    for(const c of s.cities)if(c.owner===owner&&!isPass(c)&&!list.includes(c.id))list.push(c.id);
    return {owner,r,list};
  }
  function recordYellowRecapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'||!eventTechActive(s,a.owner,'yt_recapture')||isPass(c)||s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'||allied(s,oldOwner,a.owner))return;
    const r=s.research?.[a.owner],former=r?.ytFormerCities??[];
    if(!r||!former.includes(c.id)||r.completed.includes('yt_recapture'))return;
    r.completed.push('yt_recapture');
    // 首次夺回的补发只认目录 effects，与虎踞江东的攻下补发同一套截断口径：
    // 兵力受本城驻军容量、耐久受本城最大耐久、民心最高100，超出部分不发。
    const relief=factionTechnologies(s,a.owner).find(t=>t.id==='yt_recapture')?.effects??{},before={troops:c.troops,durability:c.durability},supportBefore=c.publicSupport;
    const troops=Math.min(cityCapacity(c,s),c.troops+(relief.recaptureTroops??0)),durability=Math.min(cityMaxDurability(c,s),c.durability+(relief.recaptureDurability??0));
    c.troops=troops;c.durability=durability;
    if(relief.recaptureSupport)changePublicSupport(s,c,relief.recaptureSupport);
    logFactionTechnology(s,a.owner,'yt_recapture');
    log(s,`${factionsFor(s)[a.owner].name}夺回${c.name}：黄旗不倒生效，补${c.troops-before.troops}兵、民心+${Math.round((c.publicSupport-supportBefore)*10)/10}、耐久+${Math.round((c.durability-before.durability)*100)/100}。`);
  }
  // 苍天已死窗口内攻下不同普通城市：记录城市，普攻加成与窗口延长由目录里的
  // captureAttack／captureDuration 派生；攻下当次的民心与耐久补发同样只认目录里的
  // captureSupport／captureDurability，引擎不复制数值，名单里已有的城不重复补。
  // 带期限的目标权重与窗口同源，记录新城时把 until 推到新的窗口末端。
  function recordYellowDeadSkyCapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='yellowTurbans'||isPass(c)||oldOwner===a.owner)return;
    const r=s.research?.[a.owner];if(!r?.completed?.includes('yt_deadSky')||!eventWindow(s,a.owner,'yt_deadSky'))return;
    const list=r.ytDeadSkyCities??(r.ytDeadSkyCities=[]);
    if(list.includes(c.id))return;
    list.push(c.id);
    const t=factionTechnologies(s,a.owner).find(x=>x.id==='yt_deadSky'),bias=t?.effects?.targetBias;
    if(bias&&Number.isFinite(bias.duration)&&city(s,bias.city)&&s.targetBias?.[a.owner]?.[bias.city])setCityTargetBias(s,a.owner,[bias.city],bias.weight,eventWindowEnd(s,a.owner,t.id));
    // 补发口径与其它攻下奖励一致：耐久受本城最大耐久裁断，民心最高100，超出部分不发。
    const relief=t?.windowEffects??{},before={durability:c.durability,support:c.publicSupport};
    c.durability=Math.min(cityMaxDurability(c,s),c.durability+(relief.captureDurability??0));
    if(relief.captureSupport)changePublicSupport(s,c,relief.captureSupport);
    if(before.durability===c.durability&&before.support===c.publicSupport)return;
    log(s,`${factionsFor(s)[a.owner].name}攻下${c.name}：${t.name}生效，民心+${Math.round((c.publicSupport-before.support)*10)/10}、耐久+${Math.round((c.durability-before.durability)*100)/100}。`);
  }
  // 凉州出关窗口内新攻下的普通城市：民心与耐久补发只认目录里的 gateCaptureSupport／
  // gateCaptureDurability，引擎不复制数值。每城整窗口只补一次（名单落在 mtGateCities），
  // 授予当次那一秒的攻占不补，因此达成用的长安／潼关本身不吃这笔奖励；关口与窗口外的攻下都不补。
  function recordXiliangGateCapture(s,a,c,oldOwner){
    if(s.factionTechnologyProfiles?.[a.owner]!=='xiliang'||isPass(c)||oldOwner===a.owner)return;
    const r=s.research?.[a.owner];if(!r?.completed?.includes('mt_gate'))return;
    const t=factionTechnologies(s,a.owner).find(x=>x.id==='mt_gate'),duration=t?.effects?.benefitDuration??0;
    if(!(s.time>(r.mtGateAt??-Infinity))||!factionWindow(s,a.owner,'mt_gate','mtGateAt',duration))return;
    const list=r.mtGateCities??(r.mtGateCities=[]);if(list.includes(c.id))return;
    list.push(c.id);
    const relief=t?.effects??{},before={durability:c.durability,support:c.publicSupport};
    c.durability=Math.min(cityMaxDurability(c,s),c.durability+(relief.gateCaptureDurability??0));
    if(relief.gateCaptureSupport)changePublicSupport(s,c,relief.gateCaptureSupport);
    log(s,`${factionsFor(s)[a.owner].name}攻下${c.name}：凉州出关生效，民心+${Math.round((c.publicSupport-before.support)*10)/10}、耐久+${Math.round((c.durability-before.durability)*100)/100}。`);
  }
  // Two different non-yellow factions must have actually hit the yellow garrison during the siege.
  function recordHanJointSiege(s,c){
    if(isPass(c))return;
    const participants=(c.siegeAttackers??[]).filter(f=>Object.hasOwn(factionsFor(s),f)&&s.factionTechnologyProfiles?.[f]!=='yellowTurbans');
    if(participants.length<2)return;
    const owner=Object.keys(s.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]==='hanCourt');
    const r=s.research?.[owner];if(!r||!eventTechActive(s,owner,'han_jointSiege')||r.completed.includes('han_jointSiege'))return;
    r.completed.push('han_jointSiege');r.hanJointAt=s.time;
    const gain=factionTechnologies(s,owner).find(t=>t.id==='han_jointSiege')?.effects?.mutualAffinity;
    if(gain)for(const from of participants)for(const to of participants)if(from!==to)changeFactionAffinity(s,from,to,gain);
    logFactionTechnology(s,owner,'han_jointSiege');
  }
  function awardJiamengMartyrs(s,c,oldOwner,heroes){
    if(s.mapId!=='jiufa'||oldOwner!=='shu'||c.id!=='jiameng'||c.owner==='shu'||s.research?.shu?.eventChoices?.jf_shu_route_choice!=='alternate')return;
    if(!awardEventTech(s,'shu','jf_shu_branch_jiameng_martyrs'))return;
    s.jiufaJiamengMartyrs={heroes,attacker:c.owner};
    removeEventHeroes(s,'shu',heroes);
    if(c.owner==='wei'&&c.troops>0){
      const before=c.troops,loss=Math.min(before,Math.max(100,Math.min(300,Math.floor(before/2)))),ratio=(before-loss)/before;
      for(const unit of UNITS.persisted)c[unit.countField]=(c[unit.countField]??0)*ratio;
      c.troops=before-loss;
      log(s,`葭萌守军反击，关内魏军折损${Math.floor(loss)}人。`);
    }
  }
  function awardFactionCaptureTech(s,a,c,oldOwner){
    if(c.owner!==oldOwner)delete c.jiufaGuardReinforced;
    if(c.owner!==oldOwner&&shuControlSites.includes(c.id))syncJiufaShuControl(s,c);
    if(s.jiufaCoup?.heldSites.includes(c.id))s.jiufaCoup.heldSites=s.jiufaCoup.heldSites.filter(id=>id!==c.id);
    if(s.mapId==='jiufa'&&oldOwner==='shu'&&c.owner!=='shu'&&s.jiufaBranchLossEligibility?.[c.id]===true){
      // 与同次失守主功业区分：已结算过的首次失守不会在收复后再次触发限定功业。
      const completedBefore=new Set(s.research?.shu?.completed??[]);
      for(const tech of factionTechnologies(s,'shu')){
        const trigger=tech.trigger;
        if(trigger?.type!=='jiufaBranchSiteLoss'||trigger.site!==c.id)continue;
        if(trigger.unlessPreviouslyCompleted&&completedBefore.has(trigger.unlessPreviouslyCompleted))continue;
        if(trigger.requiresHeroOwner&&!s.heroes.some(h=>h.id===trigger.requiresHeroOwner&&h.owner==='shu'))continue;
        awardEventTech(s,'shu',tech.id);
      }
    }
    const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];if(!r||oldOwner===a.owner||allied(s,oldOwner,a.owner))return;
    clearEventTargetBias(s,a.owner,c.id);
    // Reset emergency research before the pass early return. Replacing completed invalidates its effect cache.
    if(profile==='jiufaShu')for(const tech of factionTechnologies(s,a.owner)){
      if(tech.acquisition!=='research'||tech.resetOnCapture!==c.id)continue;
      const completed=r.completed.includes(tech.id),active=r.active?.id===tech.id;
      if(!completed&&!active)continue;
      if(completed)r.completed=r.completed.filter(id=>id!==tech.id);
      if(active)r.active=null;
      log(s,`蜀军收复${c.name}，重置「${tech.name}」。`);
    }
    if(s.mapId==='jiufa'&&profile==='jiufaWei'&&s.factionTechnologyProfiles?.[oldOwner]==='jiufaShu'&&c.id==='hanzhong'&&hasFactionTechnology(s,a.owner,'jf_wei_caoshuang_shu')&&!hasFactionTechnology(s,a.owner,'jf_wei_xingshi_stand_down')){
      if(awardEventTech(s,a.owner,'jf_wei_hanzhong_advantage'))awardEventTech(s,oldOwner,'jf_shu_hanzhong_shock');
    }
    // 攻下即成功业若在目录里声明 effects.captureSupport，授予当次就把该笔民心补发挂到本支军队上，
    // 由 engine.js 的 applyTechCaptureSupport 在占城民心下降与技能民心效果之后消费；数值不在这里复制。
    const award=(id,key)=>{if(!eventTechActive(s,a.owner,id)||r.completed.includes(id))return false;r.completed.push(id);if(key)r[key]=s.time;const support=factionTechnologies(s,a.owner).find(t=>t.id===id)?.effects?.captureSupport;if(Number.isFinite(support))a.techCaptureSupport=support;return true;};
    if(profile==='xiliang'&&['changan','tongguan'].includes(c.id)){
      const cavalry=s.armies.filter(u=>u.troops>0&&u.owner===a.owner&&u.to===c.id&&u.progress>=1&&!u.withdrawal&&!u.overflowReturn).reduce((n,u)=>n+(u.cavalry??0)+(u.xiliangCavalry??0),0);
      if(cavalry>=100&&award('mt_gate','mtGateAt'))logFactionTechnology(s,a.owner,'mt_gate');
    }
    if(scenarioIdOf(s)===COALITION_190&&profile==='xiliang'&&eventTechActive(s,a.owner,'mt_ironGate')&&['changan','tongguan'].includes(c.id)){
      const iron=s.armies.filter(u=>u.troops>0&&u.owner===a.owner&&u.to===c.id&&u.progress>=1&&!u.withdrawal&&!u.overflowReturn).reduce((n,u)=>n+(u.xiliangCavalry??0),0);
      if(iron>=150)awardEventTech(s,a.owner,'mt_ironGate');
    }
    if(scenarioIdOf(s)===COALITION_190&&profile==='liuyan'&&eventTechActive(s,a.owner,'ly_hanzhong')&&c.id==='hanzhong')awardEventTech(s,a.owner,'ly_hanzhong');
    if(scenarioIdOf(s)===COALITION_190&&profile==='sunjian'&&eventTechActive(s,a.owner,'sj_yuxi')&&c.id==='luoyang')awardEventTech(s,a.owner,'sj_yuxi');
    if(isPass(c))return;
    if(profile==='yellowTurbans'&&c.id==='luoyang'&&s.factionTechnologyProfiles?.[oldOwner]==='hanCourt'&&award('yt_luoyang','ytLuoyangAt')){a.skipTechCaptureRecovery=true;logFactionTechnology(s,a.owner,'yt_luoyang');}
    if(profile==='hanCourt'&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&awardDistinct(r,'han_restorationCities',c.id,3)&&r.han_restorationCities.length>=3&&award('han_restoration','hanRestorationAt')){r.hanRestorationCities=[...new Set(r.han_restorationCities)];r.hanRestorationSites=s.cities.filter(x=>x.owner===a.owner&&!isPass(x)).map(x=>x.id);logFactionTechnology(s,a.owner,'han_restoration');}
    if(profile==='liangzhou'&&c.id==='luoyang'&&award('dz_capital','dzCapitalAt')){let left=1000;for(const target of [c,...s.cities.filter(x=>x.owner===a.owner&&x!==c)]){const give=Math.min(left,Math.max(0,cityMoneyCapacity(target,s)-target.money));target.money+=give;left-=give;if(left<=0)break;}logFactionTechnology(s,a.owner,'dz_capital');}
    if(profile==='sunjian'&&award('sj_pobai','sjGloryAt'))logFactionTechnology(s,a.owner,'sj_pobai');
    if(profile==='youzhou'&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&(a.whiteHorse??0)>=150&&hasFactionTechnology(s,a.owner,'gs_whiteHorse')&&award('gs_south','gsSouthAt'))logFactionTechnology(s,a.owner,'gs_south');
    if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_twoCities')&&s.factionTechnologyProfiles?.[oldOwner]==='yellowTurbans'&&!r.completed.includes('sj_twoCities')){
      const raids=r.sjRaids??(r.sjRaids=[]);
      if(!raids.includes(c.id))raids.push(c.id);
      if(raids.length>=2){r.completed.push('sj_twoCities');r.sjTwoAt=s.time;logFactionTechnology(s,a.owner,'sj_twoCities');}
    }
  }
  function awardDistinct(r,key,id,limit){const rows=r[key]??(r[key]=[]);if(!rows.includes(id)&&rows.length<limit)rows.push(id);return true;}
  // 首次受袭型功业在围城快照建立时检查，故即使同一轮守军溃败、据点易主也按受袭前归属判定。
  // 年／月只设最早触发日，实际授予还必须有目录列出的地点正遭敌军进攻。
  function awardOffensiveDispatchTech(s,army,finalCity){
    if(!finalCity||finalCity.owner===army.owner||!unitHostile(s,army,finalCity))return;
    for(const t of factionTechnologies(s,army.owner)){
      const g=t.trigger;
      if(g?.type!=='firstOffensiveDispatch'||!eventTechActive(s,army.owner,t.id))continue;
      if(!factionTechExclusionReady(s,g.unlessFactionTech))continue;
      if(s.time+1e-9<eventTriggerSeconds(s,t,army.owner)||!g.sites?.includes(finalCity.id)||g.targetProfile&&s.factionTechnologyProfiles?.[finalCity.owner]!==g.targetProfile)continue;
      const completed=s.research?.[army.owner]?.completed.includes(t.id);
      if(completed){
        if(t.id==='jf_wei_caoshuang_shu'&&!hasFactionTechnology(s,'wei','jf_wei_xingshi_stand_down')&&!hasFactionTechnology(s,'wei','jf_wei_hanzhong_advantage')&&!hasFactionTechnology(s,'shu','jf_shu_xingshi_defense')){
          army.jiufaXingshiCampaign=true;
          if(eventWindow(s,'wei','jf_wei_xingshi_advance'))army.jiufaXingshiAdvance=finalCity.id;
        }
        continue;
      }
      if(g.requiresHeroOwner&&!s.heroes.some(h=>h.id===g.requiresHeroOwner&&h.owner===army.owner))continue;
      if(t.aiCampaign&&deps.aiFactions(s).includes(army.owner))continue;
      if(awardEventTech(s,army.owner,t.id)&&t.id==='jf_wei_caoshuang_shu'){
        army.jiufaXingshiCampaign=true;
        if(eventWindow(s,'wei','jf_wei_xingshi_advance'))army.jiufaXingshiAdvance=finalCity.id;
      }
      break;
    }
  }
  function dispatchSiegeRelief(s,owner,origins,target){
    for(const id of origins){
      const source=city(s,id);
      if(source?.owner!==owner||!deps.friendlyRoute(s,id,target.id,owner))continue;
      while(source.troops>=30){
        const leaders=localHeroes(s,source).sort((a,b)=>deps.troopLimit(s,b.id)-deps.troopLimit(s,a.id)||b.command-a.command);
        const sent=[...leaders.map(h=>h.id),null].some(leader=>{
          const quote=ratio=>deps.previewExpedition(s,id,ratio,leader,null,[],[],target.id);
          const full=quote(1);
          if(full.ok)return deps.send(s,id,target.id,1,leader);
          if(!['grain','money'].includes(full.reason))return false;
          let lo=30,hi=full.troops-1,best=0;
          while(lo<=hi){
            const troops=Math.floor((lo+hi)/2);
            if(quote((troops+1e-7)/source.troops).ok){best=troops;lo=troops+1;}
            else hi=troops-1;
          }
          return best>0&&deps.send(s,id,target.id,(best+1e-7)/source.troops,leader);
        });
        if(!sent)break;
      }
    }
  }
  function awardFirstSiteAttackTech(s,siegeSites,initialProgress,actualSiege=false,durabilityOnly=false,siegeFrames=siegeSites){
    if(!(siegeSites instanceof Map)||!siegeSites.size)return;
    for(const owner of Object.keys(factionsFor(s))){
      const r=s.research?.[owner];if(!r)continue;
      for(const t of factionTechnologies(s,owner)){
        const g=t.trigger?.type==='firstSiteAttack'?t.trigger:null;
        if(!g||g.once!==true||Boolean(g.actualSiege)!==actualSiege||!eventTechActive(s,owner,t.id)||r.completed.includes(t.id))continue;
        if(durabilityOnly&&g.maxDurability===undefined)continue;
        const due=eventTriggerSeconds(s,t,owner);
        if(!Number.isFinite(due)||s.time+1e-9<due)continue;
        const attackedSite=(Array.isArray(g.sites)?g.sites:[]).find(id=>{
          const target=city(s,id);
          if(actualSiege)return target?.owner===owner&&siegeSites.has(id)&&
            (!g.attacker||siegeFrames.get(id)?.some(({a})=>a.owner===g.attacker&&!a.withdrawal&&!a.overflowReturn&&!a.march?.returning&&!a.support?.returning))&&
            (g.maxDurability===undefined||target.durability<=g.maxDurability);
          const frame=siegeSites.get(id);
          return frame?.owner===owner&&target?.owner===owner&&s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===id&&!a.withdrawal&&!a.overflowReturn&&initialProgress?.has(a.id)&&initialProgress.get(a.id)<1&&unitHostile(s,a,target));
        });
        if(attackedSite&&awardEventTech(s,owner,t.id)){
          if(t.windowEffects?.requireAtKey)r[t.windowEffects.atKey]=s.time;
          if(g.reinforceFrom)dispatchSiegeRelief(s,owner,g.reinforceFrom,city(s,attackedSite));
        }
      }
    }
  }
  function nextGuandongDeparture(s){
    if(s.mapId!=='jiufa')return Infinity;
    const r=s.research.wei,index=r.guandongWavesSent??0,rules=GUANDONG_LEVIES.effects.reinforcements;
    if(index>=rules.waves.length)return Infinity;
    const at=r.eventAt?.[GUANDONG_LEVIES.id];
    return Number.isFinite(at)?at+index*rules.interval:eventTriggerSeconds(s,GUANDONG_LEVIES,'wei');
  }
  function advanceGuandongReinforcements(s){
    if(s.mapId!=='jiufa'||!hasFactionTechnology(s,'wei',GUANDONG_LEVIES.id))return;
    const r=s.research.wei,{from,via,destination,waves}=GUANDONG_LEVIES.effects.reinforcements;
    while(nextGuandongDeparture(s)<=s.time){
      const index=r.guandongWavesSent??0,wave=waves[index];
      for(let i=0;i<wave.count;i++){
        const army=newArmy(s,'wei',from,via,destination,wave.troops,null,[],city(s,from).morale,wave.attachment);
        // 洛阳是后续正常行军的归营点。后方只能作为这次进场的起点。
        army.march.origin=via;
        army.jiufaGuandongWave=index;
        s.armies.push(army);
      }
      r.guandongWavesSent=index+1;
    }
  }
  function validateGuandongReinforcements(s){
    const rules=GUANDONG_LEVIES.effects.reinforcements;
    const r=s.research?.wei,at=r?.eventAt?.[GUANDONG_LEVIES.id],sent=r?.guandongWavesSent;
    const completed=s.mapId==='jiufa'&&r?.completed.includes(GUANDONG_LEVIES.id);
    if(Object.entries(s.research).some(([owner,record])=>record.guandongWavesSent!==undefined&&owner!=='wei')||
      (completed?(!Number.isInteger(sent)||sent<1||sent>rules.waves.length||!Number.isFinite(at)||at+(sent-1)*rules.interval>s.time):sent!==undefined)){
      throw Error('关东集兵波次记录无效');
    }
    const active=rules.waves.map(()=>0);
    for(const army of s.armies){
      const index=army.jiufaGuandongWave;
      if(index===undefined)continue;
      if(!completed||army.owner!=='wei'||!Number.isInteger(index)||index<0||index>=sent||
        ++active[index]>rules.waves[index].count)throw Error('关东集兵部队记录无效');
    }
  }
  function advanceChanganLull(s,sieges){
    if(s.mapId!=='jiufa')return;
    const tech=deps.CHANGAN_REASSAULT,g=tech.trigger,r=s.research.shu;
    if(r.completed.includes(tech.id)||!hasFactionTechnology(s,g.sourceOwner,g.sourceTech))return;
    const target=city(s,g.site);
    if(target.owner!==g.sourceOwner||sieges.get(g.site)?.some(({a})=>a.owner==='shu')||r.changanLastPressureAt===undefined){
      r.changanLastPressureAt=s.time;
      return;
    }
    if(s.time>=r.changanLastPressureAt+g.quietSeconds&&awardEventTech(s,'shu',tech.id))delete r.changanLastPressureAt;
  }
  function campaignStandDownReady(s,owner,g){
    if(s.mapId!=='jiufa'||g.outcomes.some(row=>hasFactionTechnology(s,row.owner,row.tech)))return false;
    const {site,owner:defender}=g.requiresSiteOwner;
    if(city(s,site)?.owner!==defender)return false;
    const sites=factionTechnologies(s,owner).find(t=>t.id===g.tech)?.trigger?.sites;
    if(!sites)return false;
    let deployed=false;
    for(const a of s.armies){
      if(a.owner!==owner||a.troops<=0)continue;
      // 旧档不猜测已撤军的历史；仍在进攻这条战线的部队可按当前目标登记。
      for(const id of [armyDestination(a),a.to]){
        const target=city(s,id);
        if(sites.includes(id)&&target?.owner===defender&&unitHostile(s,a,target))a.jiufaXingshiCampaign=true;
      }
      if(a.jiufaXingshiCampaign)deployed=true;
    }
    return !deployed;
  }
  function syncJiufaShuControl(s,c=null){
    if(s.mapId!=='jiufa')return;
    for(const site of c?[c]:shuControlSites.map(id=>city(s,id))){
      if(site.owner==='shu')site.jiufaShuControlSince??=s.time;
      else delete site.jiufaShuControlSince;
    }
  }
  function jiufaCapitalHeld(s,capital,owner,rule,heldSeconds=rule.heldSeconds){
    return capital.owner===owner&&s.time-(capital.jiufaShuControlSince??s.time)>heldSeconds&&capital.troops>rule.garrison&&
      !deps.besiegers(s,capital).length;
  }
  function settleJiufaCapitalVictory(s){
    if(s.mapId!=='jiufa'||s.ended)return false;
    const tech=CHANGAN_VICTORY,rule=tech.trigger,owner=tech.effects.scenarioVictory;
    if(s.time<eventTriggerSeconds(s,tech,owner)||!tech.requires.every(id=>hasFactionTechnology(s,owner,id))||
      !jiufaCapitalHeld(s,city(s,rule.site),owner,rule)||!awardEventTech(s,owner,tech.id))return false;
    s.ended=true;s.winner=owner;
    return true;
  }
  function validateJiufaCapitalVictory(s){
    const tech=CHANGAN_VICTORY,owner=tech.effects.scenarioVictory;
    if(!hasFactionTechnology(s,owner,tech.id))return;
    // 已结算的胜局按旧版最短守城时间校验，推进中的战局由结算入口读取现行门槛。
    if(s.mapId!=='jiufa'||s.ended!==true||s.winner!==owner||s.research[owner].eventAt?.[tech.id]!==s.time||
      !jiufaCapitalHeld(s,city(s,tech.trigger.site),owner,tech.trigger,tech.trigger.legacyHeldSeconds))throw Error('长安守定终局记录无效');
  }
  function siteNotOwnerReady(s,rule){const site=rule&&city(s,rule.site);return !!site&&typeof rule.owner==='string'&&site.owner!==rule.owner;}
  function awardFactionControlTechs(s){for(const owner of Object.keys(factionsFor(s))){const profile=s.factionTechnologyProfiles?.[owner],r=s.research?.[owner];if(!r)continue;
    // 势力灭亡型功业只看“目标势力是否已无据点且无在外可战部队”，口径与关东破盟一致；
    // 场景里没有该势力时 profileOwner 返回 null，不授予。
    for(const t of factionTechnologies(s,owner))if(t.acquisition==='event'&&t.trigger?.type==='factionEliminated'&&eventTechActive(s,owner,t.id)&&!r.completed.includes(t.id)){
      const target=profileOwner(s,t.trigger.profile);
      if(target&&target!==owner&&!s.cities.some(c=>c.owner===target)&&!s.armies.some(a=>a.owner===target&&a.troops>0))awardEventTech(s,owner,t.id);
    }
    // 跨势力功业：目录声明“某势力完成指定功业后本势力自动获得”（拱卫京师：何进达成京师告急
    // 后马腾、公孙瓒、丁原各得800秒移动加速）。只看来源势力的完成记录，不写额外字段；
    // 来源势力不在本局时 profileOwner 返回 null，跳过。
    for(const t of factionTechnologies(s,owner))if(t.acquisition==='event'&&t.trigger?.type==='factionTechCompleted'&&eventTechActive(s,owner,t.id)&&!r.completed.includes(t.id)){
      const source=profileOwner(s,t.trigger.profile);
      if(source&&source!==owner&&hasFactionTechnology(s,source,t.trigger.tech))awardEventTech(s,owner,t.id);
    }
    // 定时一次性功业（死诸葛走生仲达按开局秒数、巴丘与永安按开局纪年、
    // 魏延抗命按前置授予时刻顺延）：到目录时点后按 requiresOwnedSite／requiresHero 等门槛等待，
    // 条件满足才授予；completed 记录是整局开关，不另写运行期状态。
    for(const t of factionTechnologies(s,owner))if(t.acquisition==='event'&&!['firstSiteAttack','firstOffensiveDispatch','jiufaCoup','jiufaCapitalHold'].includes(t.trigger?.type)&&eventTechActive(s,owner,t.id)&&!r.completed.includes(t.id)){
      const due=eventTriggerSeconds(s,t,owner),requiredSite=t.trigger?.requiresOwnedSite,requiredHero=t.trigger?.requiresHero;
      const meetsHeroRequirement=({id,owner:heroOwner,stationedInCity})=>s.heroes.some(h=>{
        if(h.id!==id||h.owner!==heroOwner)return false;
        if(!stationedInCity)return true;
        const site=h.city?city(s,h.city):null;
        return site?.owner===heroOwner&&siteKindOf(site)==='city'&&!h.army&&!h.transfer&&!h.retreat;
      });
      const heroReady=(!requiredHero||meetsHeroRequirement(requiredHero))&&(t.trigger?.requiresHeroes??[]).every(meetsHeroRequirement);
      const predecessorsReady=t.requires.every(id=>r.completed.includes(id));
      const exclusionReady=factionTechExclusionReady(s,t.trigger?.unlessFactionTech);
      const campaignReady=factionCampaignReady(s,t.trigger?.waitForFactionTechOutcome);
      const anySiteReady=!t.trigger?.requiresAnyOwnedSite||t.trigger.requiresAnyOwnedSite.some(id=>city(s,id)?.owner===owner);
      const requiredOwner=t.trigger?.requiresSiteOwner;
      const ownerReady=!requiredOwner||city(s,requiredOwner.site)?.owner===requiredOwner.owner;
      const notOwnerReady=!t.trigger?.requiresSiteNotOwner||siteNotOwnerReady(s,t.trigger.requiresSiteNotOwner);
      const allSitesReady=(t.trigger?.requiresOwnedSites??[]).every(id=>city(s,id)?.owner===owner);
      const troopsReady=Object.entries(t.trigger?.requiresSiteTroops??{}).every(([id,minimum])=>{
        const site=city(s,id);return site?.owner===owner&&site.troops>=minimum;
      });
      const grainReady=Object.entries(t.trigger?.requiresSiteGrain??{}).every(([id,minimum])=>{
        const site=city(s,id);return site?.owner===owner&&site.grain>=minimum;
      });
      if(Number.isFinite(due)&&s.time+1e-9>=due&&predecessorsReady&&exclusionReady&&campaignReady&&(!requiredSite||city(s,requiredSite)?.owner===owner)&&heroReady&&anySiteReady&&ownerReady&&notOwnerReady&&allSitesReady&&troopsReady&&grainReady&&(t.trigger?.type!=='jiufaCampaignStandDown'||campaignStandDownReady(s,owner,t.trigger)))awardEventTech(s,owner,t.id);
    }
    if(profile==='xiliang'&&eventTechActive(s,owner,'mt_guanlong')&&!r.completed.includes('mt_guanlong')&&['wuwei','tianshui','changan'].every(id=>city(s,id)?.owner===owner)){r.completed.push('mt_guanlong');r.mtGloryAt=s.time;logFactionTechnology(s,owner,'mt_guanlong');}
    if(profile==='xiliang'&&eventTechActive(s,owner,'mt_sanfu')&&!r.completed.includes('mt_sanfu')&&['wuwei','tianshui','anding'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'mt_sanfu');
    if(profile==='youzhou'&&eventTechActive(s,owner,'gs_hezhong')&&!r.completed.includes('gs_hezhong')&&['beiping','ji','jinyang'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'gs_hezhong');
    if(profile==='youzhou'&&eventTechActive(s,owner,'gs_hebei')&&!r.completed.includes('gs_hebei')&&['nanpi','ye','pingyuan'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'gs_hebei');
    if(profile==='yellowTurbans'&&eventTechActive(s,owner,'yt_heaven')&&!r.completed.includes('yt_heaven')&&ownedOrdinaryCities(s,owner).length>=8)awardEventTech(s,owner,'yt_heaven');
    if(profile==='yellowTurbans'&&eventTechActive(s,owner,'yt_fourSides')&&!r.completed.includes('yt_fourSides')&&ownedOrdinaryCities(s,owner).length>=12){r.completed.push('yt_fourSides');logFactionTechnology(s,owner,'yt_fourSides');}
    if(profile==='liuyan'&&eventTechActive(s,owner,'ly_peace')&&!r.completed.includes('ly_peace')&&liuyanPeaceCondition(s,owner)){r.completed.push('ly_peace');logFactionTechnology(s,owner,'ly_peace');}
    if(profile==='liuyan'&&eventTechActive(s,owner,'ly_yizhou')&&!r.completed.includes('ly_yizhou')&&ownedOrdinaryCities(s,owner).length>=7)awardEventTech(s,owner,'ly_yizhou');
    if(profile==='sunjian'&&eventTechActive(s,owner,'sj_jingnan')&&!r.completed.includes('sj_jingnan')&&['changsha','guiyang','wuling'].every(id=>city(s,id)?.owner===owner))awardEventTech(s,owner,'sj_jingnan');
    if(profile==='liangzhou'){
    if(eventTechActive(s,owner,'dz_guard')&&!r.completed.includes('dz_guard')){
      if(!['luoyang','hulao','hangu'].every(id=>city(s,id)?.owner===owner))delete r.dzGuardSince;
      else{if(r.dzGuardSince===undefined)r.dzGuardSince=s.time;if(s.time-(r.dzGuardSince??s.time)>=holdCitiesDuration(s,owner,'dz_guard')-1e-9){r.completed.push('dz_guard');r.dzGuardAt=s.time;delete r.dzGuardSince;logFactionTechnology(s,owner,'dz_guard');}}
    }
    if(eventTechActive(s,owner,'dz_breakCoalition')&&!r.completed.includes('dz_breakCoalition')&&Object.keys(factionsFor(s)).some(f=>f!==owner&&s.factionTechnologyProfiles?.[f]!=='liangzhou'&&!s.cities.some(c=>c.owner===f)&&!s.armies.some(a=>a.owner===f&&a.troops>0)))awardEventTech(s,owner,'dz_breakCoalition');
    if(eventTechActive(s,owner,'dz_swallowEast')&&!r.completed.includes('dz_swallowEast')&&ownedOrdinaryCities(s,owner).length>=8)awardEventTech(s,owner,'dz_swallowEast');
  }
  }}
  // ── 战斗功业结算 ────────────────────────────────────────────────────
  // Resolve swept road encounters before combat, so stopped battles do not drift.
  function awardWhiteHorseVictory(s){for(const a of s.armies){
    if(a.troops<=0||!a.fighting||s.factionTechnologyProfiles?.[a.owner]!=='youzhou'||!eventTechActive(s,a.owner,'gs_frontier')||hasYouzhou(s,a.owner,'gs_frontier'))continue;
    if((a.whiteHorseEncounter||[]).some(e=>e.white>=200&&e.enemy>=150&&e.damaged&&s.armies.some(b=>b.id===e.target&&b.troops<=0))){
      s.research[a.owner].completed.push('gs_frontier');s.research[a.owner].youzhouGloryAt=s.time;logFactionTechnology(s,a.owner,'gs_frontier');
    }
  }}
  function awardFactionBattleVictories(s){
    for(const a of s.armies){
      if(a.troops<=0||!a.fighting||!a.eventWatch?.length)continue;
      const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];if(!profile||!r)continue;
      for(const e of a.eventWatch){
        if(!e.damaged)continue;
        const target=s.armies.find(b=>b.id===e.target);
        if(!target||target.troops>0)continue;
        if(profile==='xiliang'&&eventTechActive(s,a.owner,'mt_qiang')&&!r.completed.includes('mt_qiang')&&e.own<=e.enemy*.8&&e.cavalry>=150){
          r.completed.push('mt_qiang');r.mtQiangAt=s.time;a.morale=Math.min(110,(a.morale??100)+20);logFactionTechnology(s,a.owner,'mt_qiang');
        }
        if(profile==='xiliang'&&eventTechActive(s,a.owner,'mt_qiangyi')&&!r.completed.includes('mt_qiangyi')&&e.own<=e.enemy*.8&&e.cavalry>=200){
          if(awardEventTech(s,a.owner,'mt_qiangyi'))a.morale=Math.min(110,(a.morale??100)+20);
        }
        if(profile==='youzhou'&&eventTechActive(s,a.owner,'gs_breakLine')&&!r.completed.includes('gs_breakLine')&&e.own<=e.enemy*.85&&(e.whiteHorse??0)>=150){
          if(awardEventTech(s,a.owner,'gs_breakLine'))a.morale=Math.min(110,(a.morale??100)+15);
        }
        if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_pojun')&&!r.completed.includes('sj_pojun')&&e.own<=e.enemy*.8){
          if(awardEventTech(s,a.owner,'sj_pojun'))a.morale=Math.min(110,(a.morale??100)+20);
        }
        if(profile==='bingzhou'&&eventTechActive(s,a.owner,'dy_might')&&!r.completed.includes('dy_might')&&e.veterans>=e.own*.25&&e.cavalry>=e.own*.25){
          r.completed.push('dy_might');logFactionTechnology(s,a.owner,'dy_might');
        }
        if(profile==='sunjian'&&eventTechActive(s,a.owner,'sj_veterans')&&e.enemy>=e.own){
          const limits=sunjianVeteranLimits(s,a.owner),wins=limits.wins;
          if(wins<limits.max){r.sjVeteranWins=wins+1;if(!r.completed.includes('sj_veterans')){r.completed.push('sj_veterans');logFactionTechnology(s,a.owner,'sj_veterans');}else log(s,`${factionsFor(s)[a.owner].name}军再胜一场，百战之师累计${wins+1}/${limits.max}。`);if(wins+1===limits.moraleAt)r.sjVeteranAt=s.time;}
        }
      }
      // Keep the engagement-start snapshot; the next fieldBattles pass drops dead
      // targets, and a non-fighting army loses the whole record.
    }
  }
  const longyouSites=new Set(['tianshui','shanggui','qishan','jieting','xiangwu']);
  function longyouCommander(s,a){return s.mapId==='jiufa'&&a.owner==='shu'&&a.hero==='s_jiangwei';}
  function recordLongyouVictory(s,a,enemy,site){
    if(enemy!=='wei'||!longyouCommander(s,a)||calendarDate(s.time,s.startYear,s.startMonth).year<factionTechnologies(s,'shu').find(t=>t.id==='jf_shu_longyou_victory').trigger.year)return;
    const research=s.research.shu;
    if(research.completed.includes('jf_shu_longyou_victory'))return;
    const defeat=factionTechnologies(s,'shu').find(t=>t.name==='段谷之失'&&t.acquisition==='event');
    const defeatAt=defeat?research.eventAt?.[defeat.id]:undefined;
    if(site?!longyouSites.has(site):![a.from,a.to].some(id=>longyouSites.has(id)))return;
    if(!site)a.longyouWins=Math.min(2,(a.longyouWins??0)+1);
    if(Number.isFinite(defeatAt)&&s.time-defeatAt<100)return;
    if(site||a.longyouWins===2)awardEventTech(s,'shu','jf_shu_longyou_victory');
  }
  // 占领民心扣减之后、既有「陇右得捷」判断之后调用；读取实际占领军在入城前的主将快照。
  function recordLongyouFirstVictory(s,a,enemy,site){
    if(s.mapId!=='jiufa'||a?.owner!=='shu'||!site||city(s,site)?.owner!==a.owner)return;
    const r=s.research?.[a.owner];if(!r)return;
    for(const t of factionTechnologies(s,a.owner)){
      const g=t.trigger;
      if(t.acquisition!=='event'||g?.type!=='captureByHeroBeforeTech'||g.once!==true||r.completed.includes(t.id))continue;
      if(a.hero!==g.hero||enemy!==g.enemy||!Array.isArray(g.sites)||!g.sites.includes(site)||g.unlessTech&&r.completed.includes(g.unlessTech))continue;
      awardEventTech(s,a.owner,t.id,{cityId:site});
    }
  }
  function awardJiufaFieldDefeat(s,defeated){
    const owner=profileOwner(s,'jiufaShu');if(!owner)return;
    const r=s.research?.[owner],t=factionTechnologies(s,owner).find(t=>t.trigger?.type==='jiufaFieldDefeat');
    if(!t||!r||r.completed.includes(t.id))return;
    const g=t.trigger,due=eventTriggerSeconds(s,{trigger:{type:'scenarioCalendar',year:g.year,month:g.month}},owner),end=eventTriggerSeconds(s,{trigger:{type:'scenarioCalendar',year:g.endYear,month:g.endMonth}},owner);
    // 先累计同一轮的魏军败队，再判断姜维自身是否溃散，避免双方同归于尽时漏算第二队。
    for(const {source,target} of defeated)if(source?.owner===owner&&source.hero===g.hero&&target?.owner===g.enemy&&Number.isInteger(source.duanguWins))source.duanguWins=Math.min(2,source.duanguWins+1);
    if(s.time<due||s.time>=end)return;
    const victory=factionTechnologies(s,owner).find(x=>x.name===g.protectedBy),victoryAt=victory&&r.completed.includes(victory.id)?r.eventAt?.[victory.id]:null;
    if(Number.isFinite(victoryAt)&&s.time<victoryAt+g.protectionSeconds)return;
    for(const {source,target} of defeated)if(source?.owner===g.enemy&&target?.owner===owner&&target.hero===g.hero&&target.troops<=0&&Number.isInteger(target.duanguWins)&&target.duanguWins<2&&g.sites.some(id=>id===target.from||id===target.to)){
      awardEventTech(s,owner,t.id);break;
    }
  }
  function xingshiSiegeFrames(s){
    if(s.mapId!=='jiufa')return new Map();
    const t=factionTechnologies(s,'shu').find(t=>t.id==='jf_shu_xingshi_defense'),g=t?.trigger;
    if(!g||!hasFactionTechnology(s,'wei',g.sourceTech)||hasFactionTechnology(s,'shu',t.id))return new Map();
    return new Map(g.sites.filter(id=>{
      const c=city(s,id);return c?.owner==='shu'&&s.armies.some(a=>a.owner==='wei'&&a.troops>0&&a.progress>=1&&a.to===id&&unitHostile(s,a,c));
    }).map(id=>[id,'shu']));
  }
  function awardJiufaXingshi(s,{defeated=[],sieges=new Map()}={}){
    if(s.mapId!=='jiufa'||hasFactionTechnology(s,'wei','jf_wei_xingshi_stand_down'))return false;
    const t=factionTechnologies(s,'shu').find(t=>t.id==='jf_shu_xingshi_defense'),g=t?.trigger;
    if(!g||!hasFactionTechnology(s,g.sourceOwner,g.sourceTech)||hasFactionTechnology(s,'shu',t.id)||city(s,'hanzhong')?.owner!=='shu')return false;
    const fieldWin=defeated.some(({source,target})=>source?.owner==='shu'&&target?.owner==='wei'&&target.troops<=0&&g.sites.includes(armyDestination(target))&&city(s,armyDestination(target))?.owner==='shu');
    const siegeWin=[...sieges].some(([id,owner])=>owner==='shu'&&city(s,id)?.owner==='shu'&&g.sites.includes(id)&&!s.armies.some(a=>a.owner==='wei'&&a.troops>0&&a.progress>=1&&a.to===id&&unitHostile(s,a,city(s,id))));
    return (fieldWin||siegeWin)&&awardEventTech(s,'shu',t.id);
  }
  function awardReliefVictory(s,siegeSites){
    let triggered=false;
    for(const [id,frame] of siegeSites){
      const c=city(s,id),owner=frame.owner,r=s.research?.[owner];
      if(!c||!r||isPass(c)||c.owner!==owner||c.troops<=0)continue;
      if(s.armies.some(b=>b.troops>0&&b.to===id&&b.progress>=1&&unitHostile(s,b,c)))continue;
      if(s.factionTechnologyProfiles?.[owner]!=='youzhou'||!eventTechActive(s,owner,'gs_breakSiege'))continue;
      if(!s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===id&&a.owner===owner&&(a.whiteHorse??0)>=100))continue;
      const hadEvent=r.completed.includes('gs_breakSiege');
      if(!hadEvent&&!triggered){triggered=true;r.completed.push('gs_breakSiege');logFactionTechnology(s,owner,'gs_breakSiege');}
      else if(hadEvent){const max=cityMaxDurability(c,s);c.durability=Math.min(max,c.durability+max*.2);log(s,`白马义从为${c.name}解围，城防恢复20%。`);}
    }
  }
  // 西军入援只看「回合开始时该友城正被黄巾围攻、且有董卓部队在城下增援」，不再要求解围结果：
  // 城池是否易主、守军是否残存、城下是否清场都不参与判定。士气与普攻加成落在触发那支援军身上，
  // 因此仍要求它在结算时存活；普攻加成的数值只写在目录 dz_relief.effects.reliefArmyAttack，
  // 由 engine.js 读取，功业本身整局一次。
  function awardDongZhuoRelief(s,siegeSites){
    const dzOwner=Object.keys(s.factionTechnologyProfiles??{}).find(f=>s.factionTechnologyProfiles[f]==='liangzhou');
    const dzr=dzOwner?s.research?.[dzOwner]:null;
    if(!dzOwner||!dzr||!eventTechActive(s,dzOwner,'dz_relief')||dzr.completed.includes('dz_relief'))return;
    for(const [id,frame] of siegeSites){
      const c=city(s,id);
      if(!c||!frame.yellow||frame.owner===dzOwner||!allied(s,dzOwner,frame.owner))continue;
      const relief=s.armies.find(a=>(frame.reliefs??[]).includes(a.id)&&a.troops>0&&a.owner===dzOwner);
      if(!relief)continue;
      dzr.completed.push('dz_relief');dzr.dzReliefAt=s.time;relief.morale=Math.min(110,(relief.morale??100)+10);relief.dzReliefAttack=true;logFactionTechnology(s,dzOwner,'dz_relief');return;
    }
  }
  function awardLiuyanDefense(s,siegeSites){
    for(const [id,frame] of siegeSites){
      const c=city(s,id),owner=frame.owner,r=s.research?.[owner];
      if(!c||!r||!frame.yellow||isPass(c)||c.owner!==owner||c.troops<=0||s.factionTechnologyProfiles?.[owner]!=='liuyan'||!eventTechActive(s,owner,'ly_hold')||r.completed.includes('ly_hold'))continue;
      if(s.armies.some(b=>b.troops>0&&b.progress>=1&&b.to===id&&unitHostile(s,b,c)))continue;
      const hold=factionTechnologies(s,owner).find(t=>t.id==='ly_hold'),tg=hold?.trigger??{};
      if(c.publicSupport<(tg.minimumSupport??60)||c.durability<cityMaxDurability(c,s)*(tg.minimumDurabilityRatio??.5)-1e-9)continue;
      // 补发只认目录 effects：兵力受本城驻军容量、粮草受粮仓容量、耐久受最大耐久、
      // 民心最高100，超出部分不发，与虎踞江东、黄旗不倒同一套截断口径。
      const e=hold?.effects??{},before={troops:c.troops,durability:c.durability,grain:c.grain,support:c.publicSupport};
      r.completed.push('ly_hold');r.lyHoldAt=s.time;
      c.troops=Math.min(cityCapacity(c,s),c.troops+(e.troopsGrant??0));
      c.durability=Math.min(cityMaxDurability(c,s),c.durability+(e.durabilityGrant??0));
      c.grain=Math.min(cityGrainCapacity(c,s),c.grain+(e.grainGrant??0));
      if(e.supportInstant)changePublicSupport(s,c,e.supportInstant);
      logFactionTechnology(s,owner,'ly_hold');
      log(s,`${factionsFor(s)[owner].name}守住${c.name}：州郡固守生效，补${c.troops-before.troops}兵、${Math.round((c.grain-before.grain)*10)/10}粮、民心+${Math.round((c.publicSupport-before.support)*10)/10}、耐久+${Math.round((c.durability-before.durability)*100)/100}。`);
    }
  }
  // ── tickStep／fieldBattles 的小事件快照（引擎在原时机调用） ──────────
  // 围城解围快照：与提取前同构，仅把内联 Map 构造收敛成一个函数，调用时机不变。
  function reliefSiegeFrames(s){return new Map(s.cities.filter(c=>!isPass(c)&&s.armies.some(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&unitHostile(s,a,c))).map(c=>{const attackers=s.armies.filter(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&unitHostile(s,a,c)),reliefs=s.armies.filter(a=>a.troops>0&&a.progress>=1&&a.to===c.id&&!a.withdrawal&&!a.overflowReturn&&!unitHostile(s,a,c)&&armyDestination(a)===c.id);return [c.id,{owner:c.owner,yellow:attackers.some(a=>s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans'),reliefs:reliefs.map(a=>a.id)}];}));}
  function noteCapitalSiegeStart(s,a,c){
    if(a.capitalSiegeStart!==undefined)return;
    const defenderProfile=s.factionTechnologyProfiles?.[c.owner],yellowOnHan=defenderProfile==='hanCourt'&&s.factionTechnologyProfiles?.[a.owner]==='yellowTurbans',coalitionOnLiang=defenderProfile==='liangzhou'&&scenarioIdOf(s)===COALITION_190,youzhouHold=defenderProfile==='youzhou'&&scenarioIdOf(s)===COALITION_190,liuyanHold=defenderProfile==='liuyan'&&scenarioIdOf(s)===COALITION_190;
    if((yellowOnHan||coalitionOnLiang)&&['luoyang','hulao','hangu'].includes(c.id)||youzhouHold&&['beiping','ji'].includes(c.id)||liuyanHold&&['chengdu','zitong','jiange','baishui'].includes(c.id))a.capitalSiegeStart=a.troops;
  }
  // 黄巾围城动众：只读 tickStep 已算好的 sieges 表，围城伤害与减益仍全部留在引擎。
  function awardYellowSiegeCrowd(s,yOwner,sieges){
    const yr=yOwner?s.research?.[yOwner]:null;
    if(yr&&eventTechActive(s,yOwner,'yt_siegeCrowd')&&!yr.completed.includes('yt_siegeCrowd'))for(const [id,entries] of sieges){const c=city(s,id);if(!c.owner||isPass(c))continue;const mine=entries.filter(({a})=>a.owner===yOwner);if(mine.length>=3&&mine.filter(({a})=>a.troops>=150).length>=2){yr.completed.push('yt_siegeCrowd');c.siegeCrowd=true;logFactionTechnology(s,yOwner,'yt_siegeCrowd');break;}}
  }
  function snapshotWhiteHorseEncounters(s,a,enemies){
    a.whiteHorseEncounter=(a.whiteHorseEncounter||[]).filter(e=>enemies(a).some(b=>b.id===e.target));
    for(const b of enemies(a))if(!a.whiteHorseEncounter.some(e=>e.target===b.id))a.whiteHorseEncounter.push({target:b.id,white:a.whiteHorse??0,enemy:b.troops,damaged:false});
  }
  function snapshotEventWatch(s,group,enemies){
    for(const a of group){
      const profile=s.factionTechnologyProfiles?.[a.owner],r=s.research?.[a.owner];
      const youzhouWatch=profile==='youzhou'&&!!r&&eventTechActive(s,a.owner,'gs_breakLine')&&!r.completed.includes('gs_breakLine');
      const sunjianWatch=profile==='sunjian'&&!!r&&(eventTechActive(s,a.owner,'sj_veterans')?sunjianVeteranCounting(s,a.owner):eventTechActive(s,a.owner,'sj_pojun')&&!r.completed.includes('sj_pojun'));
      if(!r||(!['xiliang','bingzhou'].includes(profile)&&!youzhouWatch&&!sunjianWatch)||profile==='xiliang'&&r.completed.includes('mt_qiang')||profile==='bingzhou'&&r.completed.includes('dy_might')){delete a.eventWatch;continue;}
      a.eventWatch=(a.eventWatch||[]).filter(e=>enemies(a).some(b=>b.id===e.target));
      for(const b of enemies(a))if(!a.eventWatch.some(e=>e.target===b.id))a.eventWatch.push({target:b.id,own:a.troops,enemy:b.troops,veterans:a.bingzhouVeterans??0,cavalry:(a.cavalry??0)+(a.xiliangCavalry??0),...(youzhouWatch?{whiteHorse:a.whiteHorse??0}:{}),damaged:false});
    }
  }

    // 返回的全部是引擎重新绑定的同名函数；查询、记录、授予、结算与小快照的守卫都
    // 保持提取前的原样条件，不新增公开 API。
    return {syncJiufaShuControl,settleJiufaCapitalVictory,validateJiufaCapitalVictory,advanceJiufaCoup,settleCoupRelief,validateJiufaCoup,jiufaCoupOfficer,returnCoupOfficer,jiufaCoupOfficerLocked,jiufaCoupRebelSite,syncEventSuccessions,factionWindow,eventWindow,ownedOrdinaryCities,yellowHeavenActive,yellowFourSidesActive,cityCountAuraBonus,yellowOwner,liuyanPeaceCondition,liuyanPeaceActive,sunjianVeteranAttack,sunjianVeteranMorale,specialUnitMorale,youzhouGlory,youzhouDiscount,liuyanReign,pruneCoalitionResearch,grantFactionMoney,awardEventTech,chooseEventOption,awardScenarioStartTech,recordLiuyanCapture,recordHanCityLoss,syncYellowFormerCities,recordYellowRecapture,recordYellowDeadSkyCapture,recordXiliangGateCapture,applyEventCaptureRelief,awardFirstCityCaptureTech,applyEnvoyReturn,recordHanJointSiege,awardFactionCaptureTech,awardJiamengMartyrs,awardDistinct,awardFactionControlTechs,awardOffensiveDispatchTech,awardFirstSiteAttackTech,advanceChanganLull,nextGuandongDeparture,advanceGuandongReinforcements,validateGuandongReinforcements,awardWhiteHorseVictory,awardFactionBattleVictories,longyouCommander,recordLongyouVictory,recordLongyouFirstVictory,awardJiufaFieldDefeat,xingshiSiegeFrames,awardJiufaXingshi,awardReliefVictory,awardDongZhuoRelief,awardLiuyanDefense,reliefSiegeFrames,noteCapitalSiegeStart,awardYellowSiegeCrowd,snapshotWhiteHorseEncounters,snapshotEventWatch};
  }
  if (typeof module !== 'undefined') module.exports = createEngineFactionEvents;
  root.EngineFactionEvents = createEngineFactionEvents;
})(typeof globalThis!=='undefined'?globalThis:this);
