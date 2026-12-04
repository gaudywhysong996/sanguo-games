const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,engineExposing}=require('./jiufa-fixtures.cjs');
const G=engineExposing('researchGateReason','attackDamage','siteSiegeDefenseDamageFactor');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('高平陵平乱前锁定后续研究，单独添加完成记录也不能解锁',()=>{
  const s=make('shu');s.time=20000;
  s.research.shu.completed.push('jf_shu_longyou_scout');
  s.research.wei.completed.push('jf_wei_western_rations','jf_wei_gate_survey');
  const checks=[['shu','jf_shu_tianshui_assault','chengdu'],['wei','jf_wei_court_coordination','changan'],['wei','jf_wei_qinling_breach','changan']];
  for(const [owner,id,city] of checks)assert.match(E.researchQuote(s,owner,id,city).reason,/须先达成/);
  assert.match(E.researchQuote(s,'wei','jf_wei_guanlong_corridor','changan').reason,/前置/);
  s.research.wei.completed.push('jf_wei_gaopingling'); // 测试伪造记录只用于拒绝路径，不作为合法存档。
  for(const [owner,id,city] of checks)assert.match(E.researchQuote(s,owner,id,city).reason,/须先达成/);
  assert.throws(()=>E.validate(JSON.parse(JSON.stringify(s))));
});

test('跨势力功业闸门读取指定势力的真实功业，非法配置拒绝',()=>{
  const s=make('shu'),event={owner:'wei',tech:'jf_wei_dizhong',name:'氐众来附'};
  const t={researchGate:{completedEvent:event}};
  assert.match(G.researchGateReason(s,'shu',t),/须先达成/);
  s.research.shu.completed.push('jf_wei_dizhong');
  assert.match(G.researchGateReason(s,'shu',t),/须先达成/);
  s.research.wei.completed.push('jf_wei_dizhong');
  assert.equal(G.researchGateReason(s,'shu',t),'');
  for(const invalid of [null,{},[],{...event,extra:1},{...event,owner:'missing'},{...event,tech:''}])
    assert.equal(G.researchGateReason(s,'shu',{researchGate:{completedEvent:invalid}}),'解锁条件无效');
  assert.match(G.researchGateReason(s,'shu',{researchGate:{completedEvent:{...event,tech:'jf_wei_fatigue'}}}),/尚未接入/,'研究不能冒充功业');
});

test('三项粮道分别改善远征粮耗，朝廷统筹也改善行军费',()=>{
  const s=make('wei'),target=T.find('jf_wei_expedition');let previous=E.technologyEffects(s,'wei',target).sortieGrainReduction;
  const march=E.technologyEffects(s,'wei',target).marchMoneyIncrease;
  for(const [id,delta] of [['jf_wei_western_rations',.15],['jf_wei_court_coordination',.1],['jf_wei_guanlong_corridor',.2]]){
    s.research.wei.completed.push(id);const current=E.technologyEffects(s,'wei',target).sortieGrainReduction;
    near(current-previous,delta);previous=current;
  }
  near(E.technologyEffects(s,'wei',target).marchMoneyIncrease,march-.1);
});

test('天水两项攻城加伤相加，秦岭破阵按蜀方据点相加',()=>{
  const s=make('shu');s.research.shu.completed.push('jf_shu_longyou_scout','jf_shu_tianshui_assault');
  near(E.technologyBonus(s,'shu','siteSiegeAttackBonusAgainstProfile:jiufaWei:tianshui'),.25);
  s.research.wei.completed.push('jf_wei_gate_survey','jf_wei_shu_breach','jf_wei_qinling_breach');
  const ignore=E.technologyBonus(s,'wei','siteSiegeIgnoreReduction:jiufaShu:yangping');
  near(ignore,.3);
  near(E.technologyBonus(s,'wei','siteSiegeIgnoreReduction:jiufaShu:baishui'),.2);
  s.research.shu.completed.push('jf_shu_frontworks','jf_shu_qinling_garrisons','jf_shu_yangping_fortress');
  near(G.siteSiegeDefenseDamageFactor(s,'shu','yangping',ignore),1);
  const attack=(owner,site,from)=>{const target=E.city(s,site);target.troops=4000;const army={id:'gate-test',owner,from,to:site,troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};E.applyNamedStatus(s,army,'berserk',30);return G.attackDamage(s,army,target,0,()=>.999,false,false).amount;};
  const boosted=attack('shu','tianshui','qishan');s.research.shu.completed=s.research.shu.completed.filter(id=>id!=='jf_shu_tianshui_assault');
  const scoutOnly=attack('shu','tianshui','qishan');assert(boosted>scoutOnly);
  const before=attack('shu','tianshui','qishan');s.research.shu.completed.push('jf_shu_tianshui_assault');
  s.factionTechnologyProfiles.wei='jiufaShu';const changed=attack('shu','tianshui','qishan');
  s.research.shu.completed=s.research.shu.completed.filter(id=>id!=='jf_shu_tianshui_assault');
  assert.equal(attack('shu','tianshui','qishan'),changed,'天水非魏方时新增科技不生效');assert(before>0);
});
console.log(`${passed} 高平陵研究闸门 tests passed`);
