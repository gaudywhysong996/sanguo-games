// 武将调遣只处理行程与存档字段；道路、城池、内政官与技能状态由主引擎注入。
(function (root) {
  'use strict';
  function EngineTransfers(deps) {
    const {CONFIG, city, cleanupSkillEvents, dismissGovernor, friendlyRoute, jiufaCoupOfficerLocked, linked,
      log, loseFactionHome, playerFaction, roadDistance, routeDistance, technologyBonus}=deps;
    function transferHero(s,heroId,to){return s.heroes.some(h=>h.id===heroId&&h.owner===playerFaction(s))&&startHeroTransfer(s,heroId,to);}
    function startHeroTransfer(s,heroId,to,{coupOrder=false}={}){
      const h=s.heroes.find(h=>h.id===heroId);if(s.ended||!h||!h.owner||!h.city||h.army||h.transfer||h.city===to)return false;
      if(!coupOrder&&jiufaCoupOfficerLocked(s,h))return false;
      const route=friendlyRoute(s,h.city,to,h.owner);if(!route||route.length<2)return false;
      dismissGovernor(s,h.id,true);h.transfer={route,leg:0,progress:0,destination:to,returning:false};h.city=null;cleanupSkillEvents(s);
      log(s,`${h.name}从${city(s,route[0]).name}调遣至${city(s,to).name}，预计${Math.ceil(routeDistance(s,route)/heroTransferSpeed(s,h))}秒，不携带兵力。`);return true;
    }
    function canStartTransfer(s,heroId,to){const h=s.heroes.find(h=>h.id===heroId);return !s.ended&&!!h&&!!h.owner&&!!h.city&&!h.army&&!h.transfer&&h.city!==to&&!jiufaCoupOfficerLocked(s,h)&&friendlyRoute(s,h.city,to,h.owner)?.length>=2;}
    function transferPosition(s,h){const t=h.transfer;if(!t)return null;const a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);return {x:a.x+(b.x-a.x)*t.progress,y:a.y+(b.y-a.y)*t.progress};}
    function heroTransferSpeed(s,h){return CONFIG.travelSpeed/(1-technologyBonus(s,h.owner,'transferTime'));}
    function transferRemaining(s,h){const t=h.transfer;if(!t)return 0;const a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);return (roadDistance(a.id,b.id,s)*(1-t.progress)+routeDistance(s,t.route.slice(t.leg+1)))/heroTransferSpeed(s,h);}
    function advanceTransfers(s,dt){for(const h of s.heroes){if(!h.transfer)continue;let distance=heroTransferSpeed(s,h)*dt;
      while(h.transfer&&distance>0){let t=h.transfer,a=city(s,t.route[t.leg]),b=city(s,t.route[t.leg+1]);
        if(b.owner!==h.owner){
          if(a.owner===h.owner){h.transfer={route:[b.id,a.id],leg:0,progress:1-t.progress,destination:a.id,returning:true};log(s,`${h.name}的调遣路线受阻，正在返回${a.name}。`);t=h.transfer;[a,b]=[b,a];}
          else{const p=transferPosition(s,h),home=s.cities.filter(c=>c.owner===h.owner).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];h.transfer=null;h.city=home?.id??null;if(!home)loseFactionHome(s,h);log(s,`${h.name}行程两端失守，${home?'紧急撤回'+home.name:'转为在野'}。`);break;}
        }
        const length=roadDistance(a.id,b.id,s),left=length*(1-t.progress);
        if(distance<left){t.progress+=distance/length;break;}
        distance-=left;
        if(t.returning||b.id===t.destination){h.city=b.id;h.transfer=null;log(s,`${h.name}已${t.returning?'返回':'调遣抵达'}${b.name}。`);break;}
        const route=friendlyRoute(s,b.id,t.destination,h.owner);
        if(!route){h.city=b.id;h.transfer=null;log(s,`${h.name}后续路线中断，留驻${b.name}。`);break;}
        h.transfer={route,leg:0,progress:0,destination:t.destination,returning:false};
      }
    }}
    function validateTransfers(s){for(const h of s.heroes){if(h.transfer===undefined)h.transfer=null;const t=h.transfer;if(t===null)continue;
      if(typeof t!=='object'||!h.owner||h.city!==null||h.army!==null||!Array.isArray(t.route)||t.route.length<2||t.route.length>s.cities.length||new Set(t.route).size!==t.route.length||!Number.isInteger(t.leg)||t.leg<0||t.leg>=t.route.length-1||typeof t.progress!=='number'||!Number.isFinite(t.progress)||t.progress<0||t.progress>=1||typeof t.returning!=='boolean'||t.destination!==t.route[t.route.length-1]||t.route.some((id,i)=>!city(s,id)||(i>0&&!linked(t.route[i-1],id,s))))throw Error('武将调遣数据无效');
    }}
    return {transferHero,startHeroTransfer,canStartTransfer,transferPosition,heroTransferSpeed,transferRemaining,advanceTransfers,validateTransfers};
  }
  if(typeof module!=='undefined')module.exports=EngineTransfers;
  root.EngineTransfers=EngineTransfers;
})(typeof globalThis!=='undefined'?globalThis:this);
