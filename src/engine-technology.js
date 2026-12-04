// 科技目录装配、当前效果与汇总缓存；数值仍只来自 technologies.js。
(function(root){
  'use strict';
  function createEngineTechnology(deps){
    const {TECHNOLOGY_CATALOGUE,RUNTIME_FACTION_PROFILES,scenarioIdOf,city,isRear}=deps;
    const changanResearch=(TECHNOLOGY_CATALOGUE.factionTreesJiufa?.jiufaShu??[]).filter(t=>t.effects?.changanSiege);
    const approachSites=changanResearch.flatMap(t=>t.effects.changanSiege.routeSites??[]);
    const counterattack=TECHNOLOGY_CATALOGUE.factionTreesJiufa?.jiufaWei?.find(t=>t.id==='jf_wei_guanzhong_counterattack');
    const disruptionAffectedProfiles=new Set([TECHNOLOGY_CATALOGUE.factionTrees,TECHNOLOGY_CATALOGUE.factionTrees190,TECHNOLOGY_CATALOGUE.factionTreesJiufa].flatMap(trees=>Object.values(trees??{}).flat()).map(t=>t.effects?.enemyRoadDisruption?.affectedProfile).filter(Boolean));
    const factionTechCache=new WeakMap(),technologyBonusCache=new WeakMap();
    function factionTechnologies(s,owner){
      const scenarioId=scenarioIdOf(s),p=s?.factionTechnologyProfiles?.[owner],tree=p?TECHNOLOGY_CATALOGUE.treeFor(p,scenarioId):null;
      const common=TECHNOLOGY_CATALOGUE.commonFor(scenarioId);
      if(!p||!RUNTIME_FACTION_PROFILES.includes(p)||!tree)return common;
      const done=s.research?.[owner]?.completed??null;
      let byOwner=factionTechCache.get(s);
      if(!byOwner)factionTechCache.set(s,byOwner=new Map());
      let row=byOwner.get(owner);
      if(!row||row.profile!==p||row.tree!==tree||row.done!==done||row.length!==(done?.length??0)){
        row={profile:p,tree,done,length:done?.length??0,events:tree.filter(t=>t.windowEffects),list:[...common,...tree.filter(t=>t.implementation==='runtime')]};
        byOwner.set(owner,row);
      }
      return row.list;
    }
    // 择定型功业的选项只在择定后生效；选项和来源功业都可声明 improves。
    // 来源功业另可声明 improvesIfChosen:{tech,option,improves}：只有那条择定型功业择定了指定选项时这份改善才计入。
    // 命中后仍按同一个 improves 通道合并进目标科技的当前读数，与常驻改善同键相加，不另开数值层。
    function technologyEffects(s,owner,t){
      if(!t)return null;
      const option=t.choice?.options.find(o=>o.id===s?.research?.[owner]?.eventChoices?.[t.id]);
      const base=t.choice?option?.effects:t.effects;
      if(!base)return null;
      const done=s?.research?.[owner]?.completed??[];
      if(!t.improvable||!done.includes(t.id))return base;
      let result=base;
      for(const source of factionTechnologies(s,owner)){
        if(!done.includes(source.id))continue;
        const choices=s?.research?.[owner]?.eventChoices,selected=source.choice?.options.find(o=>o.id===choices?.[source.id]),gate=source.improvesIfChosen;
        const improvements=[source.improves?.[t.id],selected?.effects?.improves?.[t.id],gate&&choices?.[gate.tech]===gate.option?gate.improves?.[t.id]:null];
        for(const improvement of improvements){
          if(!improvement)continue;
          if(result===base)result={...base};
          for(const [key,amount] of Object.entries(improvement))if(typeof amount==='number'&&typeof base[key]==='number')result[key]=(result[key]??0)+amount;
        }
      }
      return result;
    }
    function technologyValues(s,owner,done){
      const values=new Map(),add=(key,amount)=>values.set(key,(values.get(key)??0)+amount);
      for(const t of factionTechnologies(s,owner)){
        if(!done.includes(t.id))continue;
        if(t.effect&&typeof t.value==='number')add(t.effect,t.value);
        if(t.extraEffects)for(const [key,amount] of Object.entries(t.extraEffects))if(typeof amount==='number')add(key,amount);
        const effects=technologyEffects(s,owner,t);
        if(!effects)continue;
        for(const [key,amount] of Object.entries(effects)){
          if(typeof amount==='number')add(key,amount);
          else if(['siteCapacity','siteCapacityById'].includes(key)&&amount&&typeof amount==='object'){
            for(const [target,fields] of Object.entries(amount))for(const [field,ratio] of Object.entries(fields))if(typeof ratio==='number')add(`${key}:${target}:${field}`,ratio);
          }else if(['siteRepair','siteRepairByKind','siteDurability','siteSupportRecovery','siteSortieGrainReduction','siteSiegeWearReduction'].includes(key)&&amount&&typeof amount==='object'){
            for(const [siteId,value] of Object.entries(amount))if(typeof value==='number')add(`${key}:${siteId}`,value);
          }else if(key==='siteSiegeDefenseReduction'&&amount&&typeof amount==='object'){
            for(const [siteId,reduction] of Object.entries(amount))if(typeof reduction==='number')add(`siteSiegeDefenseReduction:${siteId}`,reduction);
          }else if(key==='siteSiegeAttackBonus'&&amount&&typeof amount==='object'){
            for(const [siteId,bonus] of Object.entries(amount))if(typeof bonus==='number')add(`siteSiegeAttackBonus:${siteId}`,bonus);
          }else if(['siteSiegeIgnoreReduction','siteSiegeAttackBonusAgainstProfile','siteSiegeAttackBonusAgainstProfileByKind'].includes(key)&&amount&&typeof amount==='object'){
            for(const [profile,sites] of Object.entries(amount))if(sites&&typeof sites==='object')for(const [siteId,value] of Object.entries(sites))if(typeof value==='number')add(`${key}:${profile}:${siteId}`,value);
          }else if(key==='siteSupplySpeedByRoute'&&amount&&typeof amount==='object'){
            for(const [origin,targets] of Object.entries(amount))for(const [target,value] of Object.entries(targets))if(typeof value==='number')add(`${key}:${origin}:${target}`,value);
          }else if(key==='enemyRoadDisruption'&&amount&&typeof amount==='object'&&typeof amount.affectedProfile==='string'&&Array.isArray(amount.roads)){
            for(const field of ['speedPenalty','grainIncrease'])if(typeof amount[field]==='number'&&amount[field]>0)add(`${key}:${amount.affectedProfile}:active:${field}`,amount[field]);
            for(const road of amount.roads){
              if(!Array.isArray(road)||road.length!==2||road.some(id=>typeof id!=='string'))continue;
              const [from,to]=[...road].sort();
              for(const field of ['speedPenalty','grainIncrease'])if(typeof amount[field]==='number')add(`${key}:${amount.affectedProfile}:${from}:${to}:${field}`,amount[field]);
            }
          }else if(['siteSortieGrainReductionByRoute','siteSiegeAttackBonusByOrigin','siteSiegeWearBonusByOrigin'].includes(key)&&amount&&typeof amount==='object'){
            for(const [profile,origins] of Object.entries(amount))for(const [origin,targets] of Object.entries(origins))for(const [target,value] of Object.entries(targets))if(typeof value==='number')add(`${key}:${profile}:${origin}:${target}`,value);
          }
        }
      }
      return values;
    }
    function technologyBonus(s,owner,effect){
      if(!s||!owner)return 0;
      const r=s.research?.[owner],done=r?.completed??null,profile=s.factionTechnologyProfiles?.[owner]??null,captures=r?.ytDeadSkyCities?.length??0,choices=r?.eventChoices??null;
      let byOwner=technologyBonusCache.get(s);
      if(!byOwner)technologyBonusCache.set(s,byOwner=new Map());
      let row=byOwner.get(owner);
      if(!row||row.profile!==profile||row.done!==done||row.length!==(done?.length??0)||row.captures!==captures||row.choices!==choices){row={profile,done,length:done?.length??0,captures,choices,events:factionTechnologies(s,owner).filter(t=>t.windowEffects),values:done?technologyValues(s,owner,done):new Map()};byOwner.set(owner,row);}
      let value=row.values.get(effect)??0;
      if(done)for(const t of row.events)if(done.includes(t.id)&&(!t.windowEffects.choiceOption||choices?.[t.id]===t.windowEffects.choiceOption)){const start=t.windowEffects.requireAtKey?r?.[t.windowEffects.atKey]:r?.eventAt?.[t.id]??(t.windowEffects.atKey?r?.[t.windowEffects.atKey]:undefined);const extra=t.id==='yt_deadSky'?captures*(t.windowEffects.captureDuration??0):0;if(Number.isFinite(start)&&start+t.windowEffects.duration+extra>s.time){let amount=t.windowEffects.effects[effect]??0;if(t.id==='yt_deadSky'&&effect==='attack')amount+=captures*(t.windowEffects.captureAttack??0);value+=amount;}}
      return value;
    }
    function siteCapacityBonus(s,owner,kind,field,siteId){
      if(!field)return 0;
      return (kind?technologyBonus(s,owner,`siteCapacity:${kind}:${field}`):0)+
        (siteId?technologyBonus(s,owner,`siteCapacityById:${siteId}:${field}`):0);
    }
    function roadDisruption(s,affectedOwner,from,to,key){
      const profile=s?.factionTechnologyProfiles?.[affectedOwner];
      if(!disruptionAffectedProfiles.has(profile)||typeof from!=='string'||typeof to!=='string'||!['speedPenalty','grainIncrease'].includes(key))return 0;
      const [first,last]=[from,to].sort(),effect=`enemyRoadDisruption:${profile}:${first}:${last}:${key}`;
      return Object.keys(s.factionTechnologyProfiles??{}).reduce((sum,owner)=>sum+technologyBonus(s,owner,effect),0);
    }
    function roadDisruptionActive(s,affectedOwner,key){
      const profile=s?.factionTechnologyProfiles?.[affectedOwner];
      if(!disruptionAffectedProfiles.has(profile)||!['speedPenalty','grainIncrease'].includes(key))return false;
      const effect=`enemyRoadDisruption:${profile}:active:${key}`;
      return Object.keys(s.factionTechnologyProfiles??{}).some(owner=>technologyBonus(s,owner,effect)>0);
    }
    function rearMobilizationFactor(s,c,field){
      if(s?.mapId!=='jiufa'||!isRear(c))return 1;
      const mobilization=c.owner==='wei'?1+technologyBonus(s,c.owner,`rearMobilization:${field}`):1;
      const output=['recruitSpeed','grainSpeed','moneySpeed'].includes(field)?Math.max(0,1+technologyBonus(s,c.owner,'rearOutputMultiplier')):1;
      return mobilization*output;
    }
    function technologyOriginBonus(s,a,target,key){
      const profile=s.factionTechnologyProfiles?.[target.owner];
      return profile?technologyBonus(s,a.owner,`${key}:${profile}:${a.march?.origin??a.from}:${target.id}`):0;
    }
    function recordChanganApproach(s,a){
      if(s.mapId!=='jiufa'||a.march.destination!=='changan')return;
      if(a.owner==='shu'&&approachSites.includes(a.to))a.jiufaChanganVia=true;
      if(a.owner==='wei'&&counterattack?.effects.changanSiege.routeSites.includes(a.to)&&city(s,a.to)?.owner==='wei')a.jiufaChanganVia=true;
    }
    function activeChanganAttacker(a,target){
      return a.owner==='shu'&&a.troops>0&&a.to===target.id&&a.progress>=1&&!a.fieldTarget&&
        !a.withdrawal&&!a.overflowReturn&&!a.march?.returning&&!a.support?.returning;
    }
    function changanSiegeBonus(s,a,target,key){
      if(target.id!=='changan'||s.mapId!=='jiufa'||
        a.withdrawal||a.overflowReturn||a.march?.returning||a.support?.returning)return 0;
      const origin=a.march?.origin??a.from;
      if(counterattack&&a.owner==='wei'&&target.owner==='shu'){
        const rule=counterattack.effects.changanSiege;
        return key==='attack'&&a.march?.destination===target.id&&s.research.wei.completed.includes(counterattack.id)&&
          (a.jiufaChanganVia||rule.routeSites.includes(origin))?rule.attack:0;
      }
      if(target.owner!=='wei'||a.owner!=='shu'||a.from==='ziwugu')return 0;
      const completed=s.research.shu.completed;
      let bonus=0;
      for(const tech of changanResearch){
        if(!completed.includes(tech.id))continue;
        const rule=tech.effects.changanSiege;
        if(rule[key]===undefined)continue;
        if(rule.origins&&!rule.origins.includes(origin))continue;
        if(rule.requiresSites&&!rule.requiresSites.every(id=>city(s,id)?.owner===a.owner))continue;
        if(rule.routeSites&&!a.jiufaChanganVia&&!rule.routeSites.includes(origin)&&!rule.routeSites.includes(a.from))continue;
        if(rule.maxDurability!==undefined&&target.durability>rule.maxDurability)continue;
        if(rule.simultaneous&&(!activeChanganAttacker(a,target)||!rule.origins.every(id=>id===origin||
          s.armies.some(other=>activeChanganAttacker(other,target)&&(other.march?.origin??other.from)===id))))continue;
        bonus+=rule[key];
      }
      return bonus;
    }
    return {factionTechnologies,technologyEffects,technologyBonus,siteCapacityBonus,technologyOriginBonus,recordChanganApproach,changanSiegeBonus,rearMobilizationFactor,roadDisruption,roadDisruptionActive};
  }
  if(typeof module!=='undefined')module.exports=createEngineTechnology;
  root.EngineTechnology=createEngineTechnology;
})(typeof globalThis!=='undefined'?globalThis:this);
