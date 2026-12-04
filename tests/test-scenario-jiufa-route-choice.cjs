const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const id='jf_shu_route_choice',tech='jf_wei_branch_mobilization';
const copy=s=>JSON.parse(JSON.stringify(s));
const make=(player='shu',observer=false)=>E.createMapGame({mapId:'jiufa',player,observer,rngState:37});
const due=5200;
for(const [player,observer] of [['shu',false],['wei',false],['shu',true]]){
  const s=make(player,observer);s.time=due-.25;E.tick(s,0);assert(!s.research.shu.completed.includes(id));
  s.time=due;E.tick(s,0);assert(s.research.shu.completed.includes(id));
  assert.equal(s.research.shu.eventChoices?.[id],player==='wei'&&!observer?'normal':undefined);
  if(player!=='wei'||observer){assert(E.chooseEventOption(s,'shu',id,'alternate').ok);assert(s.research.wei.completed.includes(tech));assert(!E.chooseEventOption(s,'shu',id,'normal').ok);}
  const reloaded=E.validate(copy(s));assert.equal(reloaded.research.shu.eventChoices?.[id],player==='wei'&&!observer?'normal':'alternate');
}
for(const when of [100,due,due+1000]){
  const s=make();delete s.jiufaRouteEnabled;s.time=when;const a=E.validate(copy(s)),b=E.validate(copy(a));
  E.tick(b,0);assert(!b.research.shu.completed.includes(id));assert.equal(b.jiufaRouteEnabled,undefined);
}
{
  const s=make();s.research.wei.completed.push('jf_wei_changan_alarm');s.time=due;E.tick(s,0);assert(!s.research.shu.completed.includes(id));
}
{
  const s=make();s.jiufaRouteEnabled=false;assert.throws(()=>E.validate(copy(s)),/九伐路线资格无效/);
  const bad=make();delete bad.jiufaRouteEnabled;bad.time=due;bad.research.shu.completed.push(id);bad.research.shu.eventAt[id]=due;assert.throws(()=>E.validate(copy(bad)),/科技前置缺失/);
  const invalid=make();invalid.research.wei.completed.push(tech);assert.throws(()=>E.validate(copy(invalid)),/科技前置缺失/);
}
console.log('PASS 九伐路线选择时机、视角、旧档与校验');
