const assert=require('node:assert/strict');
const {copy,engineExposing:exposing}=require('./jiufa-fixtures.cjs');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const ID='jf_shu_frontworks',PRE='jf_guobing',LABOR='jf_shu_laomin';
const make=player=>E.createMapGame({mapId:'jiufa',player,rngState:31});
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const G=exposing('attackDamage','siteSiegeDefenseDamageFactor');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('蜀树新增研究「前线修筑」，费用、时长、前置和作用域只在目录声明',()=>{
  const t=T.find(ID),shu=T.treeFor('jiufaShu','jiufa-253'),wei=T.treeFor('jiufaWei','jiufa-253');
  assert(t);assert.equal(t.name,'前线修筑');assert.equal(t.profile,'jiufaShu');assert.equal(t.acquisition,'research');
  assert.deepEqual(t.requires,[PRE]);assert.equal(t.cost,1000);assert.equal(t.moneyCost,500);assert.equal(t.duration,40);
  assert.deepEqual(t.improves,{[LABOR]:{grain:-.1}});assert.deepEqual(t.effects,{siteSiegeDefenseReduction:{hanzhong:.1,yangping:.1}});
  assert(shu.includes(t));assert.equal(wei.some(row=>row.id===ID),false);
  assert.equal(T.treeFor('jiufaShu','yellow-184'),null);assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
});

test('「谁执国柄？」未完成时锁定；完成后按1000粮、500钱和40秒研究',()=>{
  const s=make('shu');assert.match(E.researchQuote(s,'shu',ID,'chengdu').reason,/前置科技/);
  s.time=200;s.research.shu.completed.push(PRE);s.research.shu.eventAt[PRE]=200;
  const quote=E.researchQuote(s,'shu',ID,'chengdu');assert(quote.ok,quote.reason);
  assert.equal(quote.cost,1000);assert.equal(quote.moneyCost,500);assert.equal(quote.duration,40);
  const city=E.city(s,'chengdu'),grain=city.grain,money=E.factionMoney(s,'shu');
  assert(E.startResearch(s,'shu',ID,'chengdu').ok);
  near(grain-city.grain,1000);near(money-E.factionMoney(s,'shu'),500);
  assert.equal(s.research.shu.active.readyAt,240);
  E.tick(s,39.75);assert(!s.research.shu.completed.includes(ID));assert.equal(s.research.shu.active.id,ID);
  E.tick(s,.25);assert(s.research.shu.completed.includes(ID));assert.equal(s.research.shu.active,null);
  const before=E.validate(copy(s));before.research.shu.completed=before.research.shu.completed.filter(id=>id!==ID);
  near(E.technologyEffects(s,'shu',T.find(LABOR)).grain-E.technologyEffects(before,'shu',T.find(LABOR)).grain,-.1,'在劳民伤财当前征粮惩罚上再加重10个百分点');
  near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:hanzhong'),.1);
  near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:yangping'),.1);
  near(E.technologyBonus(before,'shu','siteSiegeDefenseReduction:hanzhong'),0);
});

test('完成后仅减少汉中、阳平关守方承受的攻城普攻，免伤按百分点相加',()=>{
  const base=make('shu'),upgraded=make('shu');upgraded.research.shu.completed.push(ID);
  near(G.siteSiegeDefenseDamageFactor(base,'shu','hanzhong'),1);
  near(G.siteSiegeDefenseDamageFactor(upgraded,'shu','hanzhong'),.9,'汉中免伤0%→10%');
  near(G.siteSiegeDefenseDamageFactor(base,'shu','yangping'),1);
  near(G.siteSiegeDefenseDamageFactor(upgraded,'shu','yangping'),.7/.8,'阳平关免伤20%→30%');
  near(G.siteSiegeDefenseDamageFactor(upgraded,'shu','changan'),1,'其他据点不增加免伤');
  const hit=(siteId,from,upgraded)=>{
    const s=make('shu'),target=E.city(s,siteId);
    target.owner='shu';target.troops=4000;target.durability=target.maxDurability;
    if(upgraded)s.research.shu.completed.push(ID);
    const attacker={id:'test-siege-army',owner:'wei',from,to:siteId,troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
    E.applyNamedStatus(s,attacker,'berserk',30);
    return G.attackDamage(s,attacker,target,0,()=>.999,false,false).amount;
  };
  // 子午谷两段自2026-11-03起带×0.8道路减益，单跳伤害本就只剩几点，再减10个百分点会被四舍五入抹平，
  // 所以免伤的对照走没有道路减益的褒中一线；子午谷只用来验证道路倍率确实进了攻城结算。
  const hanzhongBase=hit('hanzhong','baozhong',false),hanzhongTech=hit('hanzhong','baozhong',true);
  assert(hanzhongBase>hanzhongTech);assert(Math.abs(hanzhongTech/hanzhongBase-.9)<.1,'汉中免伤0%→10%');
  assert(hit('hanzhong','ziwugu',false)<hanzhongBase,'子午谷段的×0.8同样进入攻城结算');
  assert.equal(E.technologyBonus(base,'shu','siteSiegeDefenseReduction:changan'),0,'其他据点没有据点免伤加值');
});

console.log(`${passed} frontworks tests passed`);
