// 关系查询与评分层：加载武将目录与数据工厂，装配一次数据后对外提供 HeroRelationships。
(function(root){
  'use strict';
  const C=typeof module!=='undefined'?require('./heroes.js'):root.HeroCatalogue;
  const buildRelationshipData=typeof module!=='undefined'?require('./relationships-data.js'):root.HeroRelationshipData;
  const {identities,byId,leaders,sources,recruitmentConfig,profiles,personal,phases}=buildRelationshipData(C);
  function phaseRelation(base,kind,target,other,phaseIds){
    const matches=phases.filter(p=>phaseIds.includes(p.id)&&p.kind===kind&&p.target===target&&p.other===other);
    if(matches.length>1)throw Error('同一关系不能同时启用冲突阶段');
    return matches[0]||base;
  }
  function validatePhases(ids){if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!phases.some(p=>p.id===id)))throw Error('关系阶段无效');}

  const tiers={reject:0,dislike:.45,neutral:1.5,preferred:2.5,highlyPreferred:3,bonded:4};
  function hero(id){if(!Object.hasOwn(byId,id))throw Error('未知武将：'+id);return profiles[id];}
  function lordRelation(targetId,leaderId,phaseIds=[]){const p=hero(targetId);hero(leaderId);validatePhases(phaseIds);const base=p.lords[leaderId]||{coefficient:p.defaultLord,source:'draft',note:'默认态度；未声明友好不等于厌恶。'};return phaseRelation(base,'lord',targetId,leaderId,phaseIds);}
  function personalRelation(targetId,envoyId,phaseIds=[]){hero(targetId);hero(envoyId);validatePhases(phaseIds);const base=personal[targetId]?.[envoyId]||{coefficient:1,source:'draft',note:'无特殊个人关系，不加不减。'};return phaseRelation(base,'personal',targetId,envoyId,phaseIds);}
  function evaluate({targetId,leaderId,envoyId=null,activeLeaderIds=[],phaseIds=[]}){
    if(targetId===leaderId||targetId===envoyId)throw Error('目标不能是招募君主或使者本人');
    const preference=lordRelation(targetId,leaderId,phaseIds);
    if(!Array.isArray(activeLeaderIds))throw Error('activeLeaderIds必须是数组');
    activeLeaderIds.forEach(hero);if(envoyId!==null)hero(envoyId);
    const bond=envoyId===null?{coefficient:1,source:'draft',note:'未指定使者。'}:personalRelation(targetId,envoyId,phaseIds);
    // Veto first: neither personal friendship nor a defeated old master can override it.
    if(preference.coefficient===0||bond.coefficient===0)return {coefficient:0,blocked:true,reason:preference.coefficient===0?'hatedLeader':'hatedEnvoy',lord:preference.coefficient,envoy:bond.coefficient,loyalty:1,loyaltyRules:[]};
    const rules=hero(targetId).loyalty.filter(r=>activeLeaderIds.includes(r.leader)&&leaderId!==r.leader&&!r.acceptedLeaders?.includes(leaderId)&&envoyId!==r.leader);
    // Multiple protected lords use the strongest single restriction, not stacked penalties.
    const loyalty=rules.length?Math.min(...rules.map(r=>r.multiplier)):1;
    return {coefficient:preference.coefficient*bond.coefficient*loyalty,blocked:false,reason:null,lord:preference.coefficient,envoy:bond.coefficient,loyalty,loyaltyRules:rules.map(r=>r.leader)};
  }
  function recruitmentChance(options){const relation=evaluate(options);return relation.blocked?0:Math.min(recruitmentConfig.maxChance,recruitmentConfig.baseChance*relation.coefficient);}
  function matrix(){return identities.map(h=>({hero:h.id,lords:Object.fromEntries(leaders.map(id=>[id,h.id===id?null:lordRelation(h.id,id).coefficient]))}));}
  function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
  const api=freeze({version:5,status:'integrated',identities,byId,leaders,sources,tiers,recruitmentConfig,recruitmentChance,profiles,personal,phases,lordRelation,personalRelation,evaluate,matrix});
  if(typeof module!=='undefined')module.exports=api;root.HeroRelationships=api;
})(typeof globalThis!=='undefined'?globalThis:this);
