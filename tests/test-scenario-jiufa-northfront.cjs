const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const ID='jf_wei_beijiang',FATIGUE='jf_wei_fatigue',EXPEDITION='jf_wei_expedition';
// 北疆未定走「同类相加」的生产修正层，且只在 isRear(c) 的魏国后方城市生效。
const strip=(s,...ids)=>{for(const owner of ['shu','wei'])s.research[owner].completed=s.research[owner].completed.filter(x=>!ids.includes(x));return s;};
const weiState=(...ids)=>strip(E.validate(copy(make('wei'))),...ids);
const drain=s=>{for(const id of ['wei-rear','shu-rear','changan','luoyang','jieting','chengdu'])Object.assign(E.city(s,id),{troops:0,grain:100,money:100,publicSupport:100});};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('魏树多一项开局自动完成的研究，蜀树与别的剧本不受影响',()=>{
  const t=T.find(ID);
  assert.equal(t.name,'北疆未定');assert.equal(t.acquisition,'research');assert(t.autoCompleteOnStart);
  assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.effects,{rearProduction:-.3});assert.equal(t.trigger,undefined);assert.equal(t.windowEffects,undefined);
  assert.equal(t.eventDialog,undefined);assert.equal(t.openingEvent,undefined);
  assert.equal(T.treeFor('jiufaWei','jiufa-253').at(-1).id,ID);
  assert.equal(T.treeFor('jiufaShu','jiufa-253').some(x=>x.id===ID),false);
  assert.equal(T.treeFor('jiufaWei','coalition-190'),null);
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.deepEqual(s.research.wei.completed,[FATIGUE,EXPEDITION,'jf_wei_years_at_war',ID],'魏国开局免费研究按目录顺序登记');
    assert.equal(s.research.wei.completed.filter(x=>x===ID).length,1,'整局只登记一次');
    assert.equal(s.research.wei.active,null,'不占研究队列');
    assert.equal(s.research.wei.eventAt?.[ID],undefined,'不记功业时间');
    assert.equal(s.research.shu.completed.includes(ID),false,'蜀方不领取魏国研究');
  }
});
test('魏国后方三项产出按合计比例下降，库存与容量不变',()=>{
  const both=weiState(),plain=weiState(FATIGUE,ID);
  drain(both);drain(plain);
  for(const time of [0,600,5000]){
    both.time=plain.time=time;
    for(const [rate,factor] of [[E.recruitmentRate,.25/.8],[E.grainProduction,.45],[E.moneyProduction,.7]]){
      const c=E.city(both,'wei-rear'),b=E.city(plain,'wei-rear');assert(rate(plain,b)>0,'魏国后方仍有基础产出');
      near(rate(both,c),rate(plain,b)*factor);
    }
  }
  // 只改运行时产出比例，不改写落盘的库存、容量与基础产量字段。
  const s=make('wei'),noBeijiang=weiState(ID);
  assert.deepEqual(copy(E.city(s,'wei-rear')),copy(E.city(noBeijiang,'wei-rear')));
  for(const fn of [E.cityRecruitLimit,E.cityCapacity])near(fn(E.city(s,'wei-rear'),s),fn(E.city(noBeijiang,'wei-rear'),noBeijiang));
});
test('只影响魏国后方：蜀国后方、魏国前方与关口小据点都不参与',()=>{
  const withBeijiang=weiState(),noBeijiang=weiState(ID);
  drain(withBeijiang);drain(noBeijiang);
  for(const id of ['shu-rear','changan','luoyang','jieting','chengdu'])for(const rate of [E.recruitmentRate,E.grainProduction,E.moneyProduction]){
    near(rate(withBeijiang,E.city(withBeijiang,id)),rate(noBeijiang,E.city(noBeijiang,id)));
  }
});
test('与兵困马乏同键相加后再乘，旧档只补登记一次',()=>{
  const plain=weiState(FATIGUE,ID),fatigueOnly=weiState(ID),both=weiState();
  drain(plain);drain(fatigueOnly);drain(both);
  for(const [rate,combined,increment] of [[E.recruitmentRate,.25/.8,.25/.55],[E.grainProduction,.45,.45/.75],[E.moneyProduction,.7,.7]]){
    const c=E.city(both,'wei-rear');
    near(rate(both,c),rate(plain,E.city(plain,'wei-rear'))*combined);
    near(rate(both,c),rate(fatigueOnly,E.city(fatigueOnly,'wei-rear'))*increment,'相加而非叠乘');
  }
  const s=make('wei');s.research.wei.completed=s.research.wei.completed.filter(x=>x!==ID);
  const cities=JSON.stringify(s.cities),heroes=JSON.stringify(s.heroes),rng=s.rngState;
  E.validate(s);
  assert.equal(JSON.stringify(s.cities),cities,'补登记不扣资源');assert.equal(JSON.stringify(s.heroes),heroes);assert.equal(s.rngState,rng);
  assert.deepEqual(s.research.wei.completed,[FATIGUE,EXPEDITION,'jf_wei_years_at_war',ID],'旧档补齐后顺序与新建局一致');
  const once=JSON.stringify(s);E.validate(s);assert.equal(JSON.stringify(s),once,'重复读档幂等');
  const saved=E.validate(copy(s));assert.equal(JSON.stringify(saved),once);
  const bad=copy(s);bad.research.wei.completed.push(ID);assert.throws(()=>E.validate(bad),/已研究科技/);
});
console.log(`${passed} north front tests passed`);
