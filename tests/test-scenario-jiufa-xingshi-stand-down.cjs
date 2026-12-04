const assert=require('node:assert/strict');
const {copy,engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('beginWithdrawal');
const start='jf_wei_caoshuang_shu',end='jf_wei_xingshi_stand_down',illness='jf_wei_taifu_illness';
function battle(){
  const s=E.createMapGame({mapId:'jiufa',player:'wei',rngState:17});
  s.time=8400;
  const source=E.city(s,'chencang'),hero=s.heroes.find(h=>h.id==='caoshuang');
  hero.city=source.id;
  Object.assign(source,{troops:2000,grain:10000,money:10000});
  assert(E.send(s,source.id,'yangping',.2,hero.id));
  assert(s.research.wei.completed.includes(start));
  return {s,source};
}
const {s,source}=battle();
assert(E.send(s,source.id,'yangping',.2,null));
E.tick(s,.25);
assert(!s.research.wei.completed.includes(end));
assert(!s.research.wei.completed.includes(illness));
for(const a of s.armies)E.beginWithdrawal(s,a,['shu']);
const saved=E.validate(copy(s));
assert(saved.armies.every(a=>a.jiufaXingshiCampaign===true));
const [first,second]=saved.armies;
first.progress=1;second.progress=.5;
E.tick(saved,.25);
assert(!saved.armies.some(a=>a.id===first.id));
assert(saved.armies.some(a=>a.id===second.id));
assert(!saved.research.wei.completed.includes(end),'仍有参战部队在撤回途中');
second.progress=1;
E.tick(saved,.25);
assert(saved.research.wei.completed.includes(end));
assert(saved.research.wei.completed.includes(illness));
assert.equal(saved.research.wei.eventAt[end],saved.research.wei.eventAt[illness]);
const reloaded=E.validate(copy(saved));E.tick(reloaded,0);
assert.equal(reloaded.research.wei.completed.filter(id=>id===end).length,1);
const invalid=copy(s);invalid.armies[0].jiufaXingshiCampaign=false;
assert.throws(()=>E.validate(invalid),/兴势战役部队记录无效/);
const early=copy(saved);early.research.wei.eventAt[end]=early.research.wei.eventAt[start];
assert.throws(()=>E.validate(early),/延时功业时间无效/);

{
  const {s}=battle();
  delete s.armies[0].jiufaXingshiCampaign;
  delete s.armies[0].jiufaXingshiAdvance;
  const old=E.validate(copy(s));
  E.tick(old,.25);
  assert(!old.research.wei.completed.includes(end));
  assert.equal(old.armies[0].jiufaXingshiCampaign,true);
}

for(const [owner,outcome] of [['shu','jf_shu_xingshi_defense'],['wei','jf_wei_hanzhong_advantage']]){
  const {s}=battle();
  s.research[owner].completed.push(outcome);
  for(const a of s.armies){E.beginWithdrawal(s,a,['shu']);a.progress=1;}
  E.tick(s,.25);
  assert(!s.research.wei.completed.includes(end));
  assert(s.research.wei.completed.includes(illness));
}
console.log('PASS 兴势罢兵：多队撤回、太傅称病衔接、存档及其他战果优先');
