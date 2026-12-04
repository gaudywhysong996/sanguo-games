const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const G=engineExposing('attackDamage','siteSiegeDefenseDamageFactor');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function hit(s,owner,site,from){
  const target=E.city(s,site);target.troops=4000;
  const army={id:'breach-test',owner,from,to:site,troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
  E.applyNamedStatus(s,army,'berserk',30);
  return G.attackDamage(s,army,target,0,()=>.999,false,false).amount;
}

test('目录声明四项科技的势力、条件及针对性效果',()=>{
  const gate=T.find('jf_wei_gate_survey'),han=T.find('jf_wei_hanzhong_breach'),shu=T.find('jf_wei_shu_breach'),scout=T.find('jf_shu_longyou_scout');
  assert.deepEqual(gate.requires,['jf_wei_breach_engines']);assert.deepEqual(gate.researchGate,{calendar:{year:238,month:1}});
  assert.deepEqual(gate.effects,{siteSiegeIgnoreReduction:{jiufaShu:{yangping:.1,baishui:.1,jiange:.1}}});
  assert.deepEqual(han.requires,['jf_wei_gate_survey','jf_wei_hanzhong_assault']);assert.deepEqual(han.effects,{siteSiegeIgnoreReduction:{jiufaShu:{hanzhong:.1}}});
  assert.deepEqual(shu.requires,['jf_wei_caoshuang_shu','jf_wei_gate_survey']);assert.deepEqual(shu.effects,{siteSiegeIgnoreReduction:{jiufaShu:{yangping:.1}}});
  assert.deepEqual(scout.requires,['jf_shu_longyou_liaison']);assert.deepEqual(scout.researchGate,{calendar:{year:239,month:1},ownedSite:'qishan'});
  assert.deepEqual(scout.effects,{siteSiegeAttackBonusAgainstProfile:{jiufaWei:{tianshui:.1}}});
  for(const t of [gate,han,shu])assert.equal(t.profile,'jiufaWei');assert.equal(scout.profile,'jiufaShu');
});

test('日期、功业和据点条件阻止提前研究，满足后能正常完成与读档',()=>{
  const w=make('wei'),wc=E.city(w,'changan');wc.grain=1e5;wc.money=1e5;
  assert.match(E.researchQuote(w,'wei','jf_wei_gate_survey',wc.id).reason,/前置/);
  w.research.wei.completed.push('jf_wei_breach_engines');w.time=3899;
  assert.match(E.researchQuote(w,'wei','jf_wei_gate_survey',wc.id).reason,/238年1月/);
  w.time=3900;assert(E.researchQuote(w,'wei','jf_wei_gate_survey',wc.id).ok);
  assert.match(E.researchQuote(w,'wei','jf_wei_hanzhong_breach',wc.id).reason,/前置/);
  assert.match(E.researchQuote(w,'wei','jf_wei_shu_breach',wc.id).reason,/前置/);
  const s=make('shu'),c=E.city(s,'chengdu');c.grain=1e5;c.money=1e5;
  s.time=3900;E.tick(s,0);
  E.city(s,'wudu').owner='shu';E.city(s,'qishan').owner='shu';E.tick(s,0);
  assert(s.research.shu.completed.includes('jf_shu_liangzhou'));
  assert.match(E.researchQuote(s,'shu','jf_shu_longyou_scout',c.id).reason,/前置/);
  const liaison=E.startResearch(s,'shu','jf_shu_longyou_liaison',c.id);assert(liaison.ok,liaison.reason);
  E.tick(s,liaison.duration);
  s.time=5099;
  assert.match(E.researchQuote(s,'shu','jf_shu_longyou_scout',c.id).reason,/239年1月/);
  s.time=5100;E.city(s,'qishan').owner='wei';assert.match(E.researchQuote(s,'shu','jf_shu_longyou_scout',c.id).reason,/祁山/);
  E.city(s,'qishan').owner='shu';const q=E.startResearch(s,'shu','jf_shu_longyou_scout',c.id);assert(q.ok,q.reason);
  const withoutLiaison=save=>{const old=copy(save);old.research.shu.completed=old.research.shu.completed.filter(id=>id!=='jf_shu_longyou_liaison');return old;};
  for(const site of s.cities)if(site.governor&&!E.cityGovernor(s,site))site.governor=null;
  const oldActive=withoutLiaison(s);
  assert.deepEqual(E.validate(oldActive).research.shu.active,s.research.shu.active);
  E.tick(s,q.duration);assert(s.research.shu.completed.includes('jf_shu_longyou_scout'));
  near(E.technologyBonus(s,'shu','siteSiegeAttackBonusAgainstProfile:jiufaWei:tianshui'),.1);
  // 还原合法的祁山归属供旧档验证；科技效果不依赖研究后继续持城。
  Object.assign(E.city(s,'qishan'),{owner:'wei',governor:null});near(E.technologyBonus(s,'shu','siteSiegeAttackBonusAgainstProfile:jiufaWei:tianshui'),.1);
  near(E.technologyBonus(E.validate(copy(s)),'shu','siteSiegeAttackBonusAgainstProfile:jiufaWei:tianshui'),.1);
  const oldCompleted=E.validate(withoutLiaison(s));
  assert(oldCompleted.research.shu.completed.includes('jf_shu_longyou_scout'));
  assert(!oldCompleted.research.shu.completed.includes('jf_shu_longyou_liaison'));
});

test('无视基础与科技免伤的百分点，同类相加并受零下限保护',()=>{
  const s=make('wei');s.research.shu.completed.push('jf_shu_frontworks','jf_shu_qinling_garrisons','jf_shu_yangping_fortress');
  s.research.wei.completed.push('jf_wei_gate_survey','jf_wei_shu_breach','jf_wei_hanzhong_breach');
  near(E.technologyBonus(s,'wei','siteSiegeIgnoreReduction:jiufaShu:yangping'),.2);
  near(G.siteSiegeDefenseDamageFactor(s,'shu','yangping',.2),.7/.8);
  near(G.siteSiegeDefenseDamageFactor(s,'shu','hanzhong',.1),.95);
  near(G.siteSiegeDefenseDamageFactor(s,'shu','hanzhong',1),1);
  near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:yangping'),.3);
});

test('魏破防与蜀攻天水只影响指定守方及据点的攻城普攻',()=>{
  const base=make('wei'),boost=make('wei');
  for(const s of [base,boost])s.research.shu.completed.push('jf_shu_frontworks','jf_shu_qinling_garrisons','jf_shu_yangping_fortress');
  boost.research.wei.completed.push('jf_wei_gate_survey','jf_wei_shu_breach','jf_wei_hanzhong_breach');
  assert(hit(boost,'wei','yangping','chencang')>hit(base,'wei','yangping','chencang'));
  assert.equal(hit(boost,'wei','chian','baozhong'),hit(base,'wei','chian','baozhong'));
  for(const s of [base,boost])s.factionTechnologyProfiles.shu='jiufaWei';
  assert.equal(hit(boost,'wei','yangping','chencang'),hit(base,'wei','yangping','chencang'),'非蜀守方不受影响');
  const plain=make('shu'),scout=make('shu');scout.research.shu.completed.push('jf_shu_longyou_scout');
  assert(hit(scout,'shu','tianshui','qishan')>hit(plain,'shu','tianshui','qishan'));
  assert.equal(hit(scout,'shu','shanggui','tianshui'),hit(plain,'shu','shanggui','tianshui'));
  for(const s of [plain,scout])s.factionTechnologyProfiles.wei='jiufaShu';
  assert.equal(hit(scout,'shu','tianshui','qishan'),hit(plain,'shu','tianshui','qishan'),'非魏守方不受影响');
});
test('野战、守城反击和城防耐久损耗不受新科技影响',()=>{
  const base=make('wei'),boost=make('wei');boost.research.wei.completed.push('jf_wei_gate_survey','jf_wei_shu_breach');
  const army=owner=>({id:`${owner}-field`,owner,from:owner==='wei'?'chencang':'yangping',to:owner==='wei'?'yangping':'chencang',troops:2000,morale:100,progress:.5,statuses:[],hero:null,deputies:[]});
  const field=s=>G.attackDamage(s,army('wei'),army('shu'),0,()=>.999,false,false).amount;
  const counter=s=>{const c=E.city(s,'yangping');c.troops=4000;return G.attackDamage(s,c,army('wei'),0,()=>.999,false,false).amount;};
  assert.equal(field(boost),field(base));assert.equal(counter(boost),counter(base));
  near(E.siegeWear(boost,E.city(boost,'yangping')),E.siegeWear(base,E.city(base,'yangping')));
  near(E.cityMaxDurability(E.city(boost,'yangping'),boost),E.cityMaxDurability(E.city(base,'yangping'),base));
});
console.log(`${passed} 九伐破防科技 tests passed`);
