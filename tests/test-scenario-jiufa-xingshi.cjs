const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardJiufaXingshi','xingshiSiegeFrames');
const id='jf_shu_xingshi_defense',tech=T.find(id);
assert.equal(tech.trigger.sourceTech,'jf_wei_caoshuang_shu');
assert.equal(tech.eventDialog.confirmLabel,'犒赏守军，修整营寨');
function setup(){const s=make('shu'),han=E.city(s,'hanzhong');s.time=9001;han.publicSupport=40;han.durability=10;s.research.wei.completed.push(tech.trigger.sourceTech);(s.research.wei.eventAt??={})[tech.trigger.sourceTech]=9000;return s;}
const defeat={source:{owner:'shu'},target:{owner:'wei',troops:0,from:'chencang',to:'yangping',march:{destination:'yangping'}}};
{
  const s=setup();s.research.wei.completed=s.research.wei.completed.filter(x=>x!==tech.trigger.sourceTech);
  assert.equal(X.awardJiufaXingshi(s,{defeated:[defeat]}),false);
  s.research.wei.completed.push(tech.trigger.sourceTech);E.city(s,'hanzhong').owner='wei';
  assert.equal(X.awardJiufaXingshi(s,{defeated:[defeat]}),false);
}
{
  const s=setup(),han=E.city(s,'hanzhong'),attack=E.technologyBonus(s,'shu','attack'),speed=E.technologyBonus(s,'shu','movementSpeed');
  assert.equal(X.awardJiufaXingshi(s,{defeated:[defeat]}),true);
  assert.equal(han.publicSupport,45);assert.equal(han.durability,30);
  assert(Math.abs(E.technologyBonus(s,'shu','attack')-attack-.05)<1e-9);
  assert(Math.abs(E.technologyBonus(s,'shu','movementSpeed')-speed-.05)<1e-9);
  assert.equal(X.awardJiufaXingshi(s,{defeated:[defeat]}),false);
  const saved=copy(s);E.validate(saved);E.validate(saved);assert.equal(saved.research.shu.completed.filter(x=>x===id).length,1);
}
{
  const s=setup(),army={id:'test-wei',owner:'wei',troops:100,progress:1,to:'yangping'};
  s.armies.push(army);const frames=X.xingshiSiegeFrames(s);assert(frames.has('yangping'));
  s.armies.pop();assert.equal(X.awardJiufaXingshi(s,{sieges:frames}),true);
  assert(s.research.shu.completed.includes(id));
}
console.log('PASS 兴势拒敌：前置与汉中归属、击败进攻军、围攻结束、即时与科技效果、幂等');
