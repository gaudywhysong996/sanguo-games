const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');

const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const KEYS={recruit:-.25,grain:-.25,attack:-.3,movementSpeed:-.35};
const strip=s=>{for(const owner of ['shu','wei'])s.research[owner].completed=s.research[owner].completed.filter(id=>!id.endsWith('_fatigue'));return s;};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('both factions automatically complete a free research rather than an achievement',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player);
    for(const owner of ['shu','wei']){
      const id=`jf_${owner}_fatigue`,t=T.find(id),r=s.research[owner];
      assert.equal(t.name,'兵困马乏');assert.equal(t.acquisition,'research');assert(t.autoCompleteOnStart);
      assert.equal(t.cost+t.moneyCost+t.duration,0);assert.equal(r.completed.filter(x=>x===id).length,1);assert.equal(r.active,null);
      assert.equal(r.eventAt?.[id],undefined);assert.equal(t.eventDialog,undefined);
    }
  }
});
test('四项修正写在同一份目录里并按同键读入，税收不再参与',()=>{
  for(const owner of ['shu','wei']){
    const t=T.find(`jf_${owner}_fatigue`);
    assert.deepEqual(t.effects,KEYS);assert(!('money'in t.effects),'税收已摘掉');
    assert(t.description.includes('征兵速度−25%')&&t.description.includes('征粮速度−25%')&&t.description.includes('普通攻击伤害−30%')&&t.description.includes('移动速度−35%'));
    assert(!t.description.includes('税收')&&!t.details.includes('税收−'),'文案不再报旧数字');
    const s=make('shu'),bare=strip(make('shu'));
    // 用「摘掉疲敝」前后的差值来隔离本项，蜀国开局的「劳民伤财」等同类键不参与比对。
    for(const [key,value] of Object.entries({...KEYS,money:0,marchSpeed:0}))near(E.technologyBonus(s,owner,key)-E.technologyBonus(bare,owner,key),value,key);
    assert.deepEqual(strip(make('shu')).research.shu.completed.filter(id=>id==='jf_shu_fatigue'),[]);
  }
});
test('fatigue lowers production permanently, while stocks and original rates stay unchanged',()=>{
  const fresh=make('shu');
  // 双方都摘掉魏国「北疆未定」与蜀国「劳民伤财」，否则量到的是几项相加后的比例。
  const drop=(s,id)=>{for(const owner of ['shu','wei'])s.research[owner].completed=s.research[owner].completed.filter(x=>x!==id);return s;};
  const clear=s=>drop(drop(s,'jf_wei_beijiang'),'jf_shu_laomin');
  const s=clear(E.validate(copy(fresh)));
  const base=drop(drop(clear(E.validate(copy(fresh))),'jf_shu_fatigue'),'jf_wei_fatigue');
  assert.deepEqual(s.cities,base.cities);
  for(const id of ['shu-rear','wei-rear','chengdu','changan'])for(const state of [s,base])Object.assign(E.city(state,id),{troops:0,grain:100,money:100,publicSupport:100});
  for(const time of [0,600,5000]){
    s.time=base.time=time;
    // 税收不再受疲敝影响，比值必须是 1。
    for(const id of ['shu-rear','wei-rear','chengdu','changan'])for(const [rate,factor] of [[E.recruitmentRate,.55/.8],[E.grainProduction,.75],[E.moneyProduction,1]]){
      const c=E.city(s,id),b=E.city(base,id);assert(rate(base,b)>0);near(rate(s,c),rate(base,b)*factor);
    }
  }
});
test('移动速度降到65%：同一段道路的耗时是原来的1/0.65倍',()=>{
  const s=make('shu'),base=strip(make('shu')),road=E.roadsFor(s).find(r=>r.length===2);
  assert(road,'九伐细图必须有相邻两站道路');
  for(const owner of ['shu','wei']){
    const unit={owner,from:road[0],to:road[1],troops:1000,progress:0,statuses:[]};
    const withFatigue=E.armyTravelTime(s,unit),without=E.armyTravelTime(base,{...unit});
    assert(without>0&&withFatigue>without,`${owner} 疲敝后必须更慢：${withFatigue} vs ${without}`);
    assert(Math.abs(withFatigue/without-1/.65)<1e-6,`${owner} 耗时比例 ${withFatigue/without} != 1/0.65`);
    near(E.technologyBonus(s,owner,'movementSpeed'),-.35);
  }
});
test('普通攻击伤害降到七成：同一支蜀军对同一目标的结算低于无疲敝',()=>{
  const G=engineExposing('attackDamage');
  const hit=drop=>{
    const s=G.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
    const from=s.cities.find(c=>c.owner==='shu'&&c.troops>=1200),hero=s.heroes.find(h=>h.city===from.id);
    assert(from&&hero,'蜀方需要有可出征的城池与驻城武将');
    const to=G.roadsFor(s).find(r=>r.includes(from.id)).find(id=>id!==from.id);
    assert(G.send(s,from.id,to,.9,hero.id));
    Object.assign(hero,{command:100,might:100});
    const army=s.armies.at(-1);army.troops=5000;army.morale=100;
    const foe={id:'foe',owner:'wei',from:to,to,troops:5000,progress:.5,statuses:[],morale:100,wounded:0};
    s.armies.push(foe);army.fieldTarget=foe.id;foe.fieldTarget=army.id;
    if(drop)strip(s);
    return G.attackDamage(s,army,foe,0,()=>.999,false,false).amount;
  };
  const withFatigue=hit(false),without=hit(true);
  assert(withFatigue<without,`${withFatigue} 必须低于无疲敝的 ${without}`);
  // 结算取整，10/14＝0.714；反向或改量都会跳出这条带。
  assert(Math.abs(withFatigue/without-.7)<=.05,`${withFatigue}/${without} 不是七成`);
});
test('legacy research records are supplemented once without cost, reward replay or RNG consumption',()=>{
  const s=strip(make('shu'));
  const cities=JSON.stringify(s.cities),heroes=JSON.stringify(s.heroes),rng=s.rngState;
  E.validate(s);assert.equal(JSON.stringify(s.cities),cities);assert.equal(JSON.stringify(s.heroes),heroes);assert.equal(s.rngState,rng);
  const once=JSON.stringify(s);E.validate(s);assert.equal(JSON.stringify(s),once);
  const saved=E.validate(copy(s));assert.equal(JSON.stringify(saved),once);
  const bad=copy(s);bad.research.shu.completed.push('jf_shu_fatigue');assert.throws(()=>E.validate(bad),/已研究科技/);
  for(const owner of ['shu','wei'])assert.equal(T.treeFor(`jiufa${owner==='shu'?'Shu':'Wei'}`,'coalition-190'),null);
});
console.log(`${passed} fatigue tests passed`);
