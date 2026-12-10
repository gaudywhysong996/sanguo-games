(function(root){
  'use strict';
  const Skills=typeof module!=='undefined'?require('./skills.js'):root.SkillCatalogue;
  function conditionValue(node,context){
    if(node.all){const values=node.all.map(n=>conditionValue(n,context));return values.includes(false)?false:values.includes(null)?null:true;}
    if(node.any){const values=node.any.map(n=>conditionValue(n,context));return values.includes(true)?true:values.includes(null)?null:false;}
    if(node.not){const value=conditionValue(node.not,context);return value===null?null:!value;}
    const value=context[node.field];
    // Missing facts remain unknown even under NOT; incomplete contexts cannot enable a rule.
    if(typeof value!==Skills.facts[node.field]||typeof value==='number'&&!Number.isFinite(value))return null;
    switch(node.op){case 'eq':return value===node.value;case 'ne':return value!==node.value;case 'lt':return value<node.value;case 'lte':return value<=node.value;case 'gt':return value>node.value;case 'gte':return value>=node.value;default:return null;}
  }
  const matchesCondition=(node,context)=>!node||conditionValue(node,context)===true;
  function eligibleRule(rule,source,context){
    const roles=source.roles||[];
    if(rule.scope==='commander'&&!roles.includes('commander'))return false;
    if(rule.scope==='officer'&&!roles.some(r=>['commander','deputy','resident'].includes(r)))return false;
    if(rule.scope==='envoy'&&!roles.includes('envoy'))return false;
    if(rule.scope==='resident'&&!roles.includes('resident'))return false;
    if(rule.scope==='council'&&!roles.includes('council'))return false;
    if(rule.scope==='governor'&&!roles.includes('governor'))return false;
    if(rule.when&&Object.entries(rule.when).some(([field,values])=>field==='role'?!roles.some(role=>values.includes(role)):!values.includes(context[field])))return false;
    return matchesCondition(rule.condition,context);
  }
  // Registries are deeply frozen, so flattened hook rows can be reused across ticks.
  const hookSet=new Set(Skills.hooks),ruleCache=new WeakMap();
  function hookRows(registry,hook,sourceId){
    let byHook=ruleCache.get(registry);
    if(!byHook)ruleCache.set(registry,byHook=new Map());
    let bySource=byHook.get(hook);
    if(!bySource)byHook.set(hook,bySource=new Map());
    let rows=bySource.get(sourceId);
    if(rows)return rows;
    rows=[];
    for(const id of registry.bindings[sourceId]||[]){
      const def=registry.byId[id],rules=registry.byHook[hook][id];
      if(!rules||!rules.length)continue;
      for(const rule of rules){
        let needsContext=!!(rule.when||rule.condition);
        if(!needsContext)for(const effect of rule.effects)if(effect.scale){needsContext=true;break;}
        rows.push({skillId:id,cooldown:def.cooldown,rule,key:sourceId+'|'+id+'|'+rule.id,needsContext});
      }
    }
    bySource.set(sourceId,rows);
    return rows;
  }
  // A context is a value snapshot. This module never changes game state or rolls RNG.
  const seenRows=new Set();
  function collect(registry,sources,context){
    if(!hookSet.has(context.hook))throw Error('未知技能触发点');
    const result=[],seen=seenRows;seen.clear();
    const enhanced=new Set();
    for(const source of sources){
      if(!source||!source.owner||source.owner!==context.owner)continue;
      const rows=hookRows(registry,context.hook,source.id);
      const nativeIds=source.nativeCombatSuppressed?[]:(source.nativeSkillIds??registry.bindings[source.id]??[]);
      const extras=[];
      for(const grant of source.equipmentSkills??[]){
        if(nativeIds.includes(grant.skillId))continue;
        const def=registry.byId[grant.skillId];
        for(const rule of registry.byHook[context.hook]?.[grant.skillId]??[]){
          extras.push({skillId:grant.skillId,cooldown:def.cooldown,rule,key:JSON.stringify([source.id,grant.skillId,rule.id,grant.equipmentId]),needsContext:!!(rule.when||rule.condition||rule.effects.some(e=>e.scale)),equipmentId:grant.equipmentId});
        }
      }
      let merged=null;
      for(const row of extras.length?[...rows,...extras]:rows){
        const rule=row.rule;
        if(!row.equipmentId&&(source.nativeCombatSuppressed||source.nativeSkillIds&&!source.nativeSkillIds.includes(row.skillId)))continue;
        if(source.blockCooldown&&row.cooldown>0)continue;
        if(seen.has(row.key))continue;
        // Scope checks read source.roles only; avoid merging a context no rule consumes.
        if(row.needsContext)merged??=source.hasFacts===false?context:{...context,...source.facts};
        if(!eligibleRule(rule,source,merged))continue;
        seen.add(row.key);
        for(const [effectIndex,effect] of rule.effects.entries()){
          const fact=effect.scale&&merged[effect.scale.field];
          if(effect.scale&&!Number.isFinite(fact))continue;
          const rowEffect={...effect,sourceId:source.id,skillId:row.skillId,ruleId:rule.id,scope:rule.scope};
          const enhancementKey=JSON.stringify([source.id,row.skillId,rule.id,effectIndex]);
          if(source.enhanceEquipmentEffect&&!enhanced.has(enhancementKey)){Object.assign(rowEffect,source.enhanceEquipmentEffect(row.skillId,rule.id,effectIndex,rowEffect));enhanced.add(enhancementKey);}
          if(rowEffect.scale)rowEffect.value+=Math.max(rowEffect.scale.min,Math.min(rowEffect.scale.max,fact*rowEffect.scale.ratio));
          if(row.equipmentId){rowEffect.source='equipment';rowEffect.equipmentId=row.equipmentId;}
          if(context.cityBonusRanking)rowEffect.rankCityBonus=source.id!==context.governorId;
          result.push(Object.freeze(rowEffect));
        }
      }
    }
    return result;
  }
  function modify(base,stat,effects,{min=0,max=Infinity}={}){
    if(!Number.isFinite(base)||!Skills.stats.includes(stat)||min>max)throw Error('数值查询无效');
    if(stat==='siegeWear'){
      const groups=new Map();
      for(const e of effects)if(e.kind==='modifier'&&e.stat===stat&&!['cap','floor'].includes(e.operation)&&e.skillId&&e.sourceId&&e.source!=='equipment'){
        const key=e.skillId+'|'+e.operation,bySource=groups.get(key)||new Map();
        bySource.set(e.sourceId,(bySource.get(e.sourceId)||0)+e.value);groups.set(key,bySource);
      }
      const seen=new Set();effects=effects.flatMap(e=>{
        if(e.kind!=='modifier'||e.stat!==stat||['cap','floor'].includes(e.operation)||!e.skillId||!e.sourceId||e.source==='equipment')return [e];
        const key=e.skillId+'|'+e.operation;if(seen.has(key))return [];seen.add(key);
        return [{...e,value:Math.min(...groups.get(key).values())}];
      });
    }
    let add=0,percent=0,basePercent=0;
    const skillReductions=new Map(),uniqueReductions=new Map(),cityBonuses={add:new Map(),percent:new Map()};
    for(const e of effects)if(e.kind==='modifier'&&e.stat===stat){
      if(e.operation==='cap'){max=Math.min(max,e.value);continue;}
      if(e.operation==='floor'){min=Math.max(min,e.value);continue;}
      if(e.baseOnly){basePercent+=e.value;continue;}
      if(e.source==='equipment'){if(e.operation==='add')add+=e.value;else percent+=e.value;}
      else if(e.rankCityBonus&&['recruitment','grainProduction','moneyProduction','publicSupportRecovery'].includes(stat)&&e.value>0&&e.skillId&&e.sourceId){
        const group=cityBonuses[e.operation],key=e.sourceId+'|'+e.skillId;
        group.set(key,(group.get(key)||0)+e.value);
      }else if(e.operation==='add')add+=e.value;
      else if(stat==='damageTaken'&&e.value<0&&e.skillId&&e.sourceId){
        // Rank skills, not individual modifier rows; status modifiers have no skillId.
        const key=e.sourceId+'|'+e.skillId;
        skillReductions.set(key,(skillReductions.get(key)||0)-e.value);if(e.uniqueSkill)uniqueReductions.set(key,e.skillId);
      }else percent+=e.value;
    }
    const weighted=group=>[...group.values()].sort((a,b)=>b-a).reduce((sum,value,i)=>sum+value*([1,.5,.1][i]||0),0);
    add+=weighted(cityBonuses.add);percent+=weighted(cityBonuses.percent);
    const unique=new Map();for(const [key,id] of uniqueReductions){unique.set(id,Math.max(unique.get(id)||0,skillReductions.get(key)||0));skillReductions.delete(key);}for(const [id,value] of unique)skillReductions.set(id,value);
    const ranked=[...skillReductions.values()].sort((a,b)=>b-a);
    percent-=(ranked[0]||0)+(ranked[1]||0)*.5+(ranked[2]||0)*.1;
    // Other modifiers retain additive stacking. City governors bypass bonus ranking.
    return Math.min(max,Math.max(min,(base+add)*(1+percent)+base*basePercent));
  }
  function availability(def,runtime={readyAt:0,uses:0},now=0){
    if(!Number.isFinite(now)||now<0||!Number.isFinite(runtime.readyAt)||runtime.readyAt<0||!Number.isSafeInteger(runtime.uses)||runtime.uses<0)throw Error('技能运行状态无效');
    if(def.maxUses!==undefined&&runtime.uses>=def.maxUses)return {ok:false,reason:'uses',remaining:0};
    if(runtime.readyAt>now)return {ok:false,reason:'cooldown',remaining:runtime.readyAt-now};
    return {ok:true,reason:null,remaining:0};
  }
  function activated(def,runtime={readyAt:0,uses:0},now=0,cooldownReduction=0){
    const check=availability(def,runtime,now);if(!check.ok)return {ok:false,...check};
    if(!Number.isFinite(cooldownReduction)||cooldownReduction<0)throw Error('冷却缩减无效');
    return {ok:true,runtime:{readyAt:now+(def.cooldown||0)*(1-Math.min(1,cooldownReduction)),uses:runtime.uses+1}};
  }
  function plan(effects,context,handlers={}){
    // Non-numeric effects require explicit handlers. Never silently execute partial skills.
    const pending=effects.filter(e=>e.kind!=='modifier');
    for(const effect of pending)if(!Object.prototype.hasOwnProperty.call(handlers,effect.handler)||typeof handlers[effect.handler]!=='function')throw Error('未实现效果处理器：'+effect.handler);
    return pending.map(effect=>handlers[effect.handler](effect,context));
  }
  const statusDefinitions=Object.freeze(Object.fromEntries([
    ['weiwu','魏武',false],['caoSteal','对酒夺势',true],['sijie','死节',false],['sijieGuard','死节守护',false],['huace','画策',false],['moushi','谋势',false],['yuanmen','辕门',true],['tigerMark','虎视',true],['battleSpirit','战意',false],['isolation','孤立',true],['stealth','隐匿',false],
    ['recuperate','休整',false],['healing','疗伤',false],['fatigue','疲敝',true],['yellowHeaven','黄天当立',false],
    ['discern','洞悉',false],['seeThrough','看破',false],['counterScheme','反计',false],
    ['fervor','奋战',false],['retaliate','反击',false],['slow','迟滞',true],['healBlock','封疗',true],
    ['levy','强征',false],['shieldBreak','破盾',false],['taunt','挑衅',true],['chargeUp','蓄势',false],
    ['resolve','固志',false],['reckless','冒进',false],['shield','护盾',false],['acceptSurrender','纳降',false],
    ['intimidation','威慑',true],['holdTerrain','据险',false],['breakFormation','破阵',true],
    ['mountainAmbush','山伏',false],['regroup','整军',false],['insight','洞察',false],['insightGuard','洞察减伤',false],
    ['waterCombat','水战',false],['stealMorale','夺气',false],['fortify','筑垒',false],
    ['endurance','坚忍',false],['lastStand','背水',false],['stripArmor','卸甲',true],['cover','掩护',false],['dullWeapons','钝兵',true],
    ['lightMarch','轻装',false],['burnStores','焚仓',false],['storesBurning','粮仓失火',true],['intercept','迎击',false],
    ['silence','禁言',true],['misorder','错令',true],['panic','恐慌',true],['disarm','缴械',true],
    ['confusion','混乱',true],['inspired','激昂',false],['poison','中毒',true],
    ['pierce','破军',false],['starvation','断粮',true],['root','定身',true],
    ['stun','眩晕',true],['weakness','虚弱',true],['vulnerable','易伤',true],
    ['burn','燃烧',true],['berserk','狂暴',false],['ironwall','铁壁',false],
    ['chain','连环',true],['cowardice','怯战',true],['huwei','虎威',true],['yehuo','业火',true],['doubleStrike','连击',false],['flanked','夹击',true],
    ['momentum','乘胜',false],['banner','汉旗',false],['renCounterattack','后发制人',false],
    ['bladeYang','阳印',true],['bladeYin','阴印',true],['bladeShadow','剑影',true],['bladeOpening','破绽',true]
  ].map(([id,name,negative])=>[id,Object.freeze({id,name,negative,...(id==='berserk'?{normalDamageDealt:1.3,normalDamageTaken:1.2}:{})})])));
  function statusDefinition(type){return typeof type==='string'?(Object.hasOwn(statusDefinitions,type)?statusDefinitions[type]:Object.values(statusDefinitions).find(d=>d.name===type)||null):null;}
  const api=Object.freeze({statusDefinition,statusDefinitions,matchesCondition,eligibleRule,collect,modify,availability,activated,plan});
  if(typeof module!=='undefined')module.exports=api;root.SkillEffects=api;
})(typeof globalThis!=='undefined'?globalThis:this);
