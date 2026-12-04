const assert=require('node:assert/strict');
const {engineExposing,copy}=require('./jiufa-fixtures.cjs');
const E=engineExposing('aiOfficerRoadWeight','aiSquadPower','aiSiegeDetails');
const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17}),c=E.city(s,'changan'),target=E.city(s,'ziwugu');target.owner='shu';
const h=s.heroes.find(h=>h.id==='dengai');h.owner='wei';h.city=c.id;h.jiufaReserveGrain=1500;s.research.wei.completed.push('jf_wei_dengai_tuntian');
const unit={hero:h.id,troops:300},before=JSON.stringify(s);
const high=E.aiOfficerRoadWeight(s,c,unit,target.id);assert(high>1&&high<=1.15);assert.equal(JSON.stringify(s),before,'规划只读，不扣储、不消耗随机数');
const power=E.aiSquadPower(s,c,unit,E.aiSiegeDetails(s,c,target.id),target.id);
h.jiufaReserveGrain=300;const low=E.aiOfficerRoadWeight(s,c,unit,target.id);assert(low>1&&low<high);
h.jiufaReserveGrain=0;assert.equal(E.aiOfficerRoadWeight(s,c,unit,target.id),1);
assert(power>E.aiSquadPower(s,c,unit,E.aiSiegeDetails(s,c,target.id),target.id),'道路收益进入实际编队评分');
h.jiufaReserveGrain=1500;assert.equal(E.aiOfficerRoadWeight(s,c,{hero:'caoshuang',deputies:['dengai'],troops:300},target.id),1,'储只对主将生效');
assert.equal(E.aiOfficerRoadWeight(s,c,unit,null),1);target.owner='wei';assert.equal(E.aiOfficerRoadWeight(s,c,unit,target.id),1);
target.owner='shu';s.research.wei.completed=s.research.wei.completed.filter(id=>id!=='jf_wei_dengai_tuntian');assert.equal(E.aiOfficerRoadWeight(s,c,unit,target.id),1,'未解锁不预支');
const w=E.createGame();w.heroes=[...w.heroes,{...require('../src/heroes.js').byId.zhanghe,owner:'wei',city:'changan',army:null,transfer:null,injuryRemaining:0}];
// 使用实际地图道路，比较同一军队有无道路专长副将；不靠伪造技能。
let tested=false,plainTested=false;
for(const road of E.roadsFor(w)){
  const from=road.from??road[0],to=road.to??road[1];if(!E.city(w,from)||!E.city(w,to))continue;
  const a=E.city(w,from),b=E.city(w,to);a.owner='wei';b.owner='shu';
  const specialist=w.heroes.find(h=>h.id==='zhanghe');specialist.owner='wei';specialist.city=from;
  const gain=E.aiOfficerRoadWeight(w,a,{hero:'caoshuang',deputies:['zhanghe'],troops:300},to);
  if(gain>1){assert(gain<=1.15);tested=true;}
  const profile=require('../src/world-map.js').travel(from,to);
  if(profile.terrainId==='plain'&&!profile.waterType&&(profile.damageFactor??1)===1){assert.equal(gain,1,'无道路惩罚时不偏爱免罚副将');plainTested=true;}
}
assert(tested,'普通地图道路与渡河免罚可通过副将生效');
assert(plainTested,'覆盖普通道路中性评分');
console.log('PASS 同城选将道路收益：实际险路、储层数、主副将限制、友方/未解锁中性、规划只读');
