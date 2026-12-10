// 斗蛐蛐的建局、选路和时钟。正式战局提供通用行军、野战与技能结算。
(function (root) {
  'use strict';
  function EngineFieldDuel(deps) {
    const {CONFIG, PERSISTED_UNITS, CATALOGUE, ENGINE_MAP, SKILLS, valleyGainEffects, jiufaRenMax, applyZhonghuiRebelForm, validateDuelEquipment,
      createGame, city, newArmy, applyValley, enforceProtections, departureSkillEffects, eventMemory, advanceMoraleThresholds, advanceYuanCavalry,
      advanceEquipmentLamps, advanceDeferredLoss, syncSkillStatuses, advanceStatuses, settleBanners, injuryFrame, fieldBattles, settleInjuries,
      armyTravelTime,aiCastFieldSkills}=deps;

    const duelUnits=Object.freeze(PERSISTED_UNITS.filter(unit=>unit.implementation==='active'));
    const duelTroopLimit=10000,duelTimeLimit=600,duelTeamLimit=4;
    const duelBlanks=Object.freeze([60,70,80,90].map(stat=>Object.freeze({
      id:`duel_blank_${stat}`,name:`白板武将 · ${stat}`,command:stat,might:stat,intelligence:stat,politics:stat,troopLimit:CONFIG.defaultTroopLimit
    })));
    const duelValleyHero='s_jiangwei',duelValleySkill='s_jiangwei.jiufa',duelValleyMax=valleyGainEffects.get(duelValleySkill)?.max??0;
    // Sandbox state can use 忍 on either team without turning on any campaign events.
    const zhonghui=SKILLS.jiufaZhonghui;
    const duelZhonghui=Object.freeze({...CATALOGUE.byId[zhonghui.hero],...zhonghui.attributes,id:zhonghui.duelId,baseId:zhonghui.hero,name:zhonghui.name});
    const duelRenHero='sima',fieldDuelStates=new WeakSet();
    const isFieldDuel=s=>fieldDuelStates.has(s);
    const defaultDuelRoad='world:jiangling:xiangyang';
    let duelRoadCatalogue;
    function duelRoads(){
      if(duelRoadCatalogue)return duelRoadCatalogue;
      duelRoadCatalogue=Object.freeze(ENGINE_MAP.ids.flatMap(mapId=>{
        const map=ENGINE_MAP.get(mapId),group=mapId==='jiufa'?'九伐中原':'全国地图';
        return map.roadPairs.flatMap(([left,right])=>{
          // Keep Jiangling on the first team for the original duel.
          const [from,to]=mapId==='world'&&left==='xiangyang'&&right==='jiangling'?[right,left]:[left,right];
          const first=map.byId[from],last=map.byId[to],road=map.travel(from,to);
          if(!road||first?.kind==='rear'||last?.kind==='rear')return [];
          const label=`${first.name}—${last.name} · ${road.terrain}${road.waterLabel?` · ${road.waterLabel}`:''}`;
          return [Object.freeze({id:`${mapId}:${from}:${to}`,mapId,group,from,to,label})];
        });
      }));
      return duelRoadCatalogue;
    }
    const duelReserve=SKILLS.jiufaReserve;
    function createFieldDuel(sides,seed,roadId=defaultDuelRoad){
      const road=duelRoads().find(row=>row.id===roadId);
      if(!road)throw Error('请选择斗蛐蛐道路。');
      const countError=`甲乙双方都须各有 1 至 ${duelTeamLimit} 支队伍。`;
      if(!Array.isArray(sides)||sides.length<2||sides.length>2*duelTeamLimit)throw Error(countError);
      const officers=new Set(),teamCounts=[0,0];
      const lineups=sides.map((side,index)=>{
        const faction=side?.side??(index===0?0:1);
        if(faction!==0&&faction!==1)throw Error('队伍须归属甲方或乙方。');
        teamCounts[faction]++;
        if(!side?.hero)throw Error('请为每支队伍选择主将。');
        const roster=[side.hero,side.deputy].filter(id=>id!=null).map((selectedId,slot)=>{
          const rebel=selectedId===duelZhonghui.id,id=rebel?zhonghui.hero:selectedId;
          const blank=duelBlanks.find(h=>h.id===id);
          if(blank)return {...blank,id:`${blank.id}_${index}_${slot}`};
          if(!Object.hasOwn(CATALOGUE.byId,id))throw Error('所选武将不存在。');
          if(officers.has(id))throw Error('同一名武将只能占一个位置。');
          officers.add(id);
          const officer={...CATALOGUE.byId[id]};
          if(rebel)applyZhonghuiRebelForm(officer);
          return officer;
        });
        if(side.equipment!==undefined){
          if(!side.equipment||typeof side.equipment!=='object'||Array.isArray(side.equipment)||Object.keys(side.equipment).some(role=>!['main','deputy'].includes(role)))throw Error('武将装备配置无效。');
          for(const [index,role] of ['main','deputy'].entries()){
            const gear=side.equipment[role];
            if(gear===undefined)continue;
            validateDuelEquipment(gear);
            if(!roster[index])throw Error('未选择副将，不能配置副将装备。');
            roster[index].equipment={...gear};
          }
        }
        const valleys=side.valleys;
        if(valleys!==undefined&&(!roster.some(h=>h.id===duelValleyHero)||!Number.isInteger(valleys)||valleys<0||valleys>duelValleyMax))throw Error(`九伐孤忠｜姜维的开战「伐」须为 0 至 ${duelValleyMax} 层。`);
        const ren=side.ren;
        if(ren!==undefined&&(side.hero!==duelRenHero||!Number.isInteger(ren)||ren<0||ren>jiufaRenMax))throw Error(`仅司马懿担任主将时可设置开战「忍」，范围为 0 至 ${jiufaRenMax} 层。`);
        const reserve=side.reserve;
        if(reserve!==undefined&&(side.hero!==duelReserve.hero||!Number.isInteger(reserve)||reserve<0||reserve>duelReserve.max))throw Error(`仅邓艾担任主将时可设置开战「储」，范围为 0 至 ${duelReserve.max} 层。`);
        if(!Number.isSafeInteger(side.troops)||side.troops<1||side.troops>duelTroopLimit)throw Error(`总兵力须为 1 至 ${duelTroopLimit} 的整数。`);
        let specialists=0;
        const composition={};
        for(const [id,count] of Object.entries(side.composition??{})){
          const unit=duelUnits.find(unit=>unit.id===id);
          if(!unit||!Number.isSafeInteger(count)||count<0)throw Error('兵种数量须为非负整数。');
          specialists+=count;
          composition[unit.countField]=count;
        }
        if(specialists>side.troops)throw Error('特殊兵种合计不能超过总兵力。');
        return {faction,roster,valleys,ren,reserve,troops:side.troops,composition};
      });
      if(teamCounts.some(n=>n<1||n>duelTeamLimit))throw Error(countError);
      const s=createGame();
      fieldDuelStates.add(s);
      if(Number.isInteger(seed))s.rngState=seed>>>0;
      s.logs=[];
      const ends=[road.from,road.to],map=ENGINE_MAP.get(road.mapId);
      if(road.mapId!==ENGINE_MAP.defaultId)s.mapId=road.mapId;
      const templates=['jiangling','xiangyang'].map(id=>city(s,id));
      s.cities=ends.map((id,i)=>({...templates[i],id,name:map.byId[id].name,governor:null,troops:0}));
      ENGINE_MAP.rememberState(s,map);
      s.heroes=[];
      delete s.rulers;
      lineups.forEach(({faction,roster,valleys,ren,reserve,troops,composition})=>{
        const from=ends[faction],to=ends[1-faction],owner=city(s,from).owner;
        const [hero,...deputies]=roster.map(h=>h.id);
        const a=newArmy(s,owner,from,to,to,troops,hero,deputies,100,composition);
        a.progress=.5;
        if(reserve>0)a.jiufaReserve={stacks:reserve,openingUsed:false};
        s.armies.push(a);
        for(const h of roster){
          Object.assign(h,{owner,city:null,army:a.id,transfer:null,injuryRemaining:0});
          s.heroes.push(h);
          if(h.id===duelValleyHero&&valleys>0)applyValley(s,h,{handler:'valleyGain',amount:valleys},duelValleySkill);
          if(h.id===duelRenHero&&hero===h.id)h.jiufaRen=ren??0;
        }
      });
      for(const [index,a] of s.armies.entries()){
        enforceProtections(s,a);
        // The preset is the exact opening stack count, including zero.
        departureSkillEffects(s,a,{skipValleyGain:lineups[index].valleys!==undefined});
        eventMemory(s,a);
        advanceMoraleThresholds(s,a,true);
      }
      return s;
    }

    // The sandbox shares field combat and its skill/status lifecycle without world turns or campaign saves.
    function advanceFieldDuel(s){
      if(s.ended)return;
      const dt=.25;
      s.time+=dt;
      advanceYuanCavalry(s);
      s.battleClock+=dt;
      const round=s.battleClock>=CONFIG.battleInterval;
      if(round)s.battleClock-=CONFIG.battleInterval;
      advanceEquipmentLamps(s);
      advanceDeferredLoss(s);
      for(const a of s.armies)syncSkillStatuses(s,a);
      advanceStatuses(s,dt);
      settleBanners(s);
      for(const a of s.armies)enforceProtections(s,a);
      const livingOwners=()=>new Set(s.armies.filter(a=>a.troops>0).map(a=>a.owner));
      if(livingOwners().size>1){
        const injuries=injuryFrame(s);
        fieldBattles(s,dt,round,injuries,new Set());
        settleInjuries(s,injuries,dt);
        // 双方共用正式野战的施技选择、目标校验与冷却；不执行城市技能或世界AI回合。
        if(round&&livingOwners().size>1)aiCastFieldSkills(s,true);
      }
      const survivors=livingOwners();
      if(survivors.size<2||s.time>=duelTimeLimit){
        s.ended=true;
        s.winner=survivors.size===1?[...survivors][0]:null;
      }
    }

    const fieldDuel=Object.freeze({create:createFieldDuel,advance:advanceFieldDuel,units:duelUnits,troopLimit:duelTroopLimit,teamLimit:duelTeamLimit,blankHeroes:duelBlanks,specialHeroes:Object.freeze([duelZhonghui]),valleyHero:duelValleyHero,valleyMax:duelValleyMax,renHero:duelRenHero,renMax:jiufaRenMax,reserveHero:duelReserve.hero,reserveMax:duelReserve.max,roads:duelRoads,defaultRoad:defaultDuelRoad,travelTime:armyTravelTime});
    return {fieldDuel,isFieldDuel};
  }
  if(typeof module!=='undefined')module.exports=EngineFieldDuel;
  root.EngineFieldDuel=EngineFieldDuel;
})(typeof globalThis!=='undefined'?globalThis:this);
