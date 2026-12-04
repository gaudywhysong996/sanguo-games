(function(root){
  'use strict';
  // Data only. Combat, payments and persistence are handled by the engine.
  const defaults={marchMoneyPerSoldier:.2,grainPerSoldier:2};
  const definitions=[
    {id:'ordinary',name:'普通兵',implementation:'active',configurable:false,attachmentCost:0,effects:{}},
    {id:'veterans',name:'劲卒',implementation:'legacy',configurable:false,countField:'veterans',woundedField:'woundedVeterans',attachmentCost:1,effects:{attack:.3,taken:-.15}},
    {id:'elites',name:'精锐',implementation:'legacy',configurable:false,countField:'elites',woundedField:'woundedElites',attachmentCost:2,effects:{attack:.6,taken:-.3}},
    {id:'cavalry',name:'骑兵',implementation:'active',configurable:true,countField:'cavalry',woundedField:'woundedCavalry',attachmentCost:2,effects:{speed:.3,charge:.6},terrain:{requiresRoad:true,blocked:['mountain','gorge'],blockedWater:true}},
    {id:'archers',name:'弓兵',implementation:'active',configurable:true,countField:'archers',woundedField:'woundedArchers',attachmentCost:1,effects:{attack:.5,taken:.2},terrain:{scales:{mountain:.5,gorge:.5}}},
    {id:'shields',name:'盾兵',implementation:'active',configurable:true,countField:'shields',woundedField:'woundedShields',attachmentCost:1,effects:{taken:-.3}},
    {id:'flyingBears',name:'飞熊军',implementation:'active',runtimeReady:true,configurable:false,profile:'liangzhou',requires:'dz_bears',source:'ordinary',countField:'flyingBears',woundedField:'woundedFlyingBears',attachmentCost:3.5,marchMoneyPerSoldier:.3,grainPerSoldier:2,effects:{attack:.4,taken:-.2,speed:.25,charge:.9},terrain:{requiresRoad:true,blocked:['mountain','gorge'],blockedWater:true},scaling:'currentTroopShare',details:'行军与首次普通冲撞仅在非山地、非渡河道路生效，攻守城无冲撞；普通攻防不受上述地形禁用限制。每场野战普通冲撞一次；骁骑冲阵的额外冲击另按每次出征一次。'},
    {id:'imperialGuards',name:'羽林军',implementation:'active',runtimeReady:true,configurable:false,profile:'hanCourt',requires:'han_guards',source:'ordinary',countField:'imperialGuards',woundedField:'woundedImperialGuards',attachmentCost:3,marchMoneyPerSoldier:.3,grainPerSoldier:2,effects:{attack:.4,taken:-.25},scaling:'currentTroopShare'},
    {id:'xiliangCavalry',name:'西凉铁骑',implementation:'active',runtimeReady:true,configurable:false,profile:'xiliang',requires:'mt_cavalry',source:'ordinary',countField:'xiliangCavalry',woundedField:'woundedXiliangCavalry',attachmentCost:3.5,marchMoneyPerSoldier:.3,grainPerSoldier:2,effects:{attack:.3,taken:-.15,speed:.35,charge:.7,blockChance:.15},terrain:{requiresRoad:true,blocked:['mountain','gorge'],blockedWater:true},scaling:'currentTroopShare',details:'满编有15%概率完全格挡一次普通攻击，混编按当前可战人数占比折算。格挡不受地形限制，不抵挡直接技能、持续伤害或城防损耗；行军与冲撞在山路、峡谷及渡河失效，攻守城无冲撞。'},
    {id:'bingzhouVeterans',name:'并州锐士',implementation:'active',runtimeReady:true,configurable:false,profile:'bingzhou',requires:'dy_veterans',source:'ordinary',countField:'bingzhouVeterans',woundedField:'woundedBingzhouVeterans',attachmentCost:2.5,marchMoneyPerSoldier:.25,grainPerSoldier:2,effects:{attack:.3,taken:-.2},scaling:'currentTroopShare',details:'满编普通攻击提高30%，受到普通伤害降低20%；混编按当前可战人数占比折算。没有行军加速、首击冲撞、格挡或袭扰，不重复叠加盾兵效果。'},
    {id:'whiteHorse',name:'白马义从',implementation:'active',runtimeReady:true,configurable:false,profile:'youzhou',requires:'gs_whiteHorse',source:'ordinary',countField:'whiteHorse',woundedField:'woundedWhiteHorse',attachmentCost:3.5,marchMoneyPerSoldier:.3,grainPerSoldier:2,effects:{attack:.4,taken:-.1,speed:.5,charge:.2,missChance:.08},terrain:{requiresRoad:true,blocked:['mountain','gorge'],blockedWater:true},scaling:'currentTroopShare',details:'独立骑射兵：混编按当前可战人数占比折算，不叠加普通骑、弓、盾效果。行军及普通首击冲撞在山路、峡谷、渡河失效，攻守城无冲撞；基础攻防保留，不具备格挡。袭扰使攻击本队的敌军普攻最多有8%概率未命中，混编按白马占比折算，不受地形限制；不影响敌军攻击其他队伍，不影响技能直接伤害、持续伤害或城防损耗。游骑袭扰另限干燥平原/丘陵野战，不提供额外攻击次数或射程。'},
    {id:'yellowFollowers',name:'黄巾众',implementation:'active',runtimeReady:true,configurable:false,profile:'yellowTurbans',requires:'yt_followers',source:'ordinary',countField:'yellowFollowers',woundedField:'woundedYellowFollowers',attachmentCost:0,marchMoneyPerSoldier:.1,grainPerSoldier:2,effects:{attack:-.2,taken:.1},scaling:'currentTroopShare'}
  ];
  function deepFreeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(deepFreeze);Object.freeze(value);}return value;}
  const byId=Object.fromEntries(definitions.map(t=>[t.id,t]));
  const configurable=definitions.filter(t=>t.implementation==='active'&&t.configurable);
  const persisted=definitions.filter(t=>t.countField&&t.implementation!=='preview');
  const legacyRatios=[.2,.4];
  const api=deepFreeze({defaults,definitions,byId,configurable,persisted,legacyRatios});
  if(typeof module!=='undefined')module.exports=api;
  root.UnitCatalogue=api;
})(typeof globalThis!=='undefined'?globalThis:this);
