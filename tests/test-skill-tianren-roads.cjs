const assert=require('node:assert/strict'),W=require('../src/world-map.js');
const {engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('attackDamage'),D=E.fieldDuel;
const blank=D.blankHeroes[0].id;
for(const mapId of ['world','jiufa']){
  const road=D.roads().find(r=>r.mapId===mapId&&(mapId==='jiufa'?r.id==='jiufa:wudu:yinping':W.travel(r.from,r.to).terrainId==='mountain'));
  const s=D.create([{hero:'s_jiangwei',troops:1000,valleys:9},{hero:blank,troops:1000}],42,road.id),a=s.armies[0],b=s.armies[1],h=s.heroes[0];
  a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;
  const context={battle:'field',damageKind:'normal',targetKind:'army'};
  for(const n of [0,1,9]){
    h.skillValleys=n?{'s_jiangwei.jiufa':n}:{};
    assert(Math.abs(E.skillValue(s,a,'damage','roadDamageReduction',0,context)-n*.1)<1e-8);
  }
  h.skillValleys={'s_jiangwei.jiufa':9};
  const hit=()=>E.attackDamage(s,a,b,0,()=>.99,false).amount;
  const relieved=hit(),speed=D.travelTime(s,a);
  // 将本人换到副将位，保留层数但不能继续享受天任主将道路免罚。
  a.hero=null;a.deputies=[h.id];
  assert.equal(E.skillValue(s,a,'damage','roadDamageReduction',0,context),0);
  assert.equal(E.skillValue(s,a,'movement','roadSlowReduction',0),0);
  a.hero=h.id;a.deputies=[];
  const skill=E.heroSkills(h.id).find(x=>x.id==='s_jiangwei.tianren');
  assert(skill.rules.some(r=>r.id==='roadDamage'));assert(relieved>0&&speed>0);
  h.skillValleys={};assert(D.travelTime(s,a)>speed,'两种地图道路减速均按伐减轻');
}
const road=D.roads().find(r=>r.mapId==='world'&&W.travel(r.from,r.to).terrainId==='mountain');
const s=D.create([{hero:'s_jiangwei',troops:1000,valleys:9},{hero:blank,troops:1000}],42,road.id),a=s.armies[0],b=s.armies[1];
const mountain=E.attackDamage(s,a,b,0,()=>.99,false).amount;
const plain=D.roads().find(r=>r.mapId==='world'&&W.travel(r.from,r.to).terrainId==='plain'&&!W.travel(r.from,r.to).waterType);
const p=D.create([{hero:'s_jiangwei',troops:1000,valleys:9},{hero:blank,troops:1000}],42,plain.id);
const full=E.attackDamage(p,p.armies[0],p.armies[1],0,()=>.99,false).amount;
assert(Math.abs(mountain-full*.985)<=1,'山路15%惩罚在9伐时仅保留1.5%，包含最终取整');
const fight=road=>{const s=D.create([{hero:'s_jiangwei',troops:1000,valleys:9},{hero:blank,troops:1000}],42,road);return E.attackDamage(s,s.armies[0],s.armies[1],0,()=>.99,false).amount;};
assert(Math.abs(fight('jiufa:wudu:yinping')-fight('jiufa:hanzhong:shangyong')*.96)<=1,'九伐道路40%惩罚剩4%，保留相同剧本基础伤害倍率');
console.log('PASS 天任道路减益：普通山路实际伤害98.5%、双地图层数、主副将限制');
