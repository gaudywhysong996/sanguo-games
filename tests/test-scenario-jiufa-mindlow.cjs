const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const ID='jf_shu_mindlow',LABOR='jf_shu_laomin';
const withoutOpeningPenalty=s=>{s.research.shu.completed=s.research.shu.completed.filter(id=>id!==ID&&id!==LABOR);return s;};
// 两项开局民心修正同类相加：supportRecovery −0.5−0.3＝−0.8，和平恢复乘0.2。
const recover=(s,id)=>{const c=s.cities.find(c=>c.id===id);c.publicSupport=50;return E.publicSupportRate(s,c);};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('蜀树多一项开局自动完成的研究，魏树与别的剧本不受影响',()=>{
  const t=T.find(ID);
  assert.equal(t.name,'人心惶惶');assert.equal(t.acquisition,'research');assert(t.autoCompleteOnStart);
  assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.effects,{supportRecovery:-.5});assert.equal(t.trigger,undefined);assert.equal(t.windowEffects,undefined);
  assert.equal(t.eventDialog,undefined);assert.equal(t.openingEvent,undefined);
  const labor=T.find(LABOR);assert.equal(labor.name,'劳民伤财');assert.equal(labor.acquisition,'research');assert(labor.autoCompleteOnStart);
  assert.deepEqual(labor.effects,{grain:-.25,money:-.3,supportRecovery:-.3});assert.equal(labor.cost+labor.moneyCost+labor.duration,0);
  const tree=T.treeFor('jiufaShu','jiufa-253').map(t=>t.id);
  assert(tree.indexOf(ID)<tree.indexOf(LABOR)&&tree.indexOf(LABOR)<tree.indexOf('jf_shu_shoushi'),'两项开局研究在可研究的收拾旧山河之前');
  assert.equal(T.treeFor('jiufaWei','jiufa-253').some(x=>x.id===ID),false);
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.deepEqual(s.research.shu.completed,['jf_chengxiang','jf_shu_fatigue','jf_shu_expedition','jf_shu_years_at_war',ID,LABOR]);
    assert.equal(s.research.shu.completed.filter(id=>id===ID).length,1,'整局只登记一次');
    assert.equal(s.research.shu.completed.filter(id=>id===LABOR).length,1,'劳民伤财整局只登记一次');
    assert.equal(s.research.shu.active,null,'不占研究队列');
    assert.equal(s.research.shu.eventAt?.[ID],undefined,'不记功业时间');
    assert.deepEqual(s.research.wei.completed,['jf_wei_fatigue','jf_wei_expedition','jf_wei_years_at_war','jf_wei_beijiang'],'魏方不领取蜀国研究');
  }
});
test('两项开局科技使蜀方和平恢复合计降至两成、魏方不变且不加重下降',()=>{
  const s=make('shu'),base=withoutOpeningPenalty(copy(s));
  near(E.technologyBonus(s,'shu','supportRecovery'),-.8,'−50与−30个百分点相加');
  near(E.technologyBonus(s,'shu','grain'),-.5,'征粮含兵困马乏−25%与劳民伤财−25%');
  near(E.technologyBonus(s,'shu','money'),-.3,'税收由劳民伤财降低');
  for(const id of ['chengdu','hanzhong','zitong'])near(recover(s,id),recover(base,id)*.2);
  assert(recover(base,'chengdu')>0,'去掉两项开局惩罚后蜀方仍能恢复');
  near(recover(s,'changan'),recover(base,'changan'));
  near(recover(s,'changan'),recover(withoutOpeningPenalty(copy(make('wei'))),'changan'));
  // 城防受损造成的民心下降走独立公式，不受人心惶惶影响。
  const damaged=x=>{const c=x.cities.find(c=>c.id==='chengdu');c.publicSupport=50;c.durability=c.maxDurability*.4;return E.publicSupportRate(x,c);};
  assert(damaged(s)<0,'受损城市仍在下降');near(damaged(s),damaged(base),'下降幅度不变');
  const fresh=make('shu'),untouched=withoutOpeningPenalty(copy(fresh));
  for(const id of ['chengdu','hanzhong','changan'])near(fresh.cities.find(c=>c.id===id).publicSupport,untouched.cities.find(c=>c.id===id).publicSupport,'开局民心数值不被改写');
});
test('与同类民心恢复科技相加后再乘，旧档只补登记一次',()=>{
  const s=make('shu'),chosen=copy(s);
  for(const st of [s,chosen])if(!st.research.shu.completed.includes('jf_xixiang')){st.research.shu.completed.push('jf_xixiang');st.research.shu.eventAt.jf_xixiang=0;st.research.shu.eventChoices={jf_xixiang:'build'};}
  const plain=recover(withoutOpeningPenalty(chosen),'chengdu');
  near(recover(s,'chengdu'),plain*.36,'−80% 与息兵 +25% 相加为×0.45，相对息兵基线×1.25为36%');
  const legacy=withoutOpeningPenalty(make('shu'));
  const cities=JSON.stringify(legacy.cities),heroes=JSON.stringify(legacy.heroes),rng=legacy.rngState;
  E.validate(legacy);
  assert.deepEqual(legacy.research.shu.completed,['jf_chengxiang','jf_shu_fatigue','jf_shu_expedition','jf_shu_years_at_war',ID,LABOR]);
  assert.equal(JSON.stringify(legacy.cities),cities);assert.equal(JSON.stringify(legacy.heroes),heroes);assert.equal(legacy.rngState,rng);
  const once=JSON.stringify(legacy);E.validate(legacy);assert.equal(JSON.stringify(legacy),once);
  assert.equal(JSON.stringify(E.validate(copy(legacy))),once,'重复读档幂等');
  const dup=copy(legacy);dup.research.shu.completed.push(ID);assert.throws(()=>E.validate(dup),/已研究科技/);
});
console.log(`${passed} 人心惶惶 tests passed`);
