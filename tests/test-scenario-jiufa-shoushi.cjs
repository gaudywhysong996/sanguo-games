const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const ID='jf_shu_shoushi',PREREQ='jf_guobing',HANLONG='jf_shu_hanlong',MINDLOW='jf_shu_mindlow',LABOR='jf_shu_laomin',FATIGUE='jf_shu_fatigue';
const dueOf=s=>{const t=T.find(PREREQ).trigger;return (t.year-s.startYear)*12+t.month-s.startMonth;};
// 研究、扣费与效果都走通用科技通道，测试按目录的纪年换算推进到前置功业授予的那一秒。
function grant(s){const due=dueOf(s)*100;for(let g=0;g<8000&&s.time<due-.25-1e-6;g++)E.tick(s,.25);E.tick(s,.25);assert(s.research.shu.completed.includes(PREREQ),'前置功业已授予');return s;}
const drop=(s,...ids)=>{for(const owner of ['shu','wei'])s.research[owner].completed=s.research[owner].completed.filter(x=>!ids.includes(x));return s;};
const add=(s,...ids)=>{for(const id of(ids.length?ids:[ID]))if(!s.research.shu.completed.includes(id))s.research.shu.completed.push(id);return s;};
const prep=(s,id)=>{const c=s.cities.find(c=>c.id===id);Object.assign(c,{troops:0,grain:100,money:100,publicSupport:100});return c;};
const recruit=(s,id)=>E.recruitmentRate(s,prep(s,id)),grain=(s,id)=>E.grainProduction(s,prep(s,id)),money=(s,id)=>E.moneyProduction(s,prep(s,id));
const recover=(s,id)=>{const c=s.cities.find(c=>c.id===id);c.publicSupport=50;return E.publicSupportRate(s,c);};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('蜀树新增一项需要研究的科技，魏树与别的剧本都没有它',()=>{
  const t=T.find(ID);
  assert.equal(t.name,'收拾旧山河');assert.equal(t.acquisition,'research');assert(!t.autoCompleteOnStart,'不是开局自动完成');
  assert.deepEqual(t.requires,[PREREQ]);assert.equal(t.cost,1000);assert.equal(t.moneyCost,1500);assert.equal(t.duration,30);
  assert.deepEqual(t.effects,{});assert.deepEqual(t.improves,{[LABOR]:{supportRecovery:.2,grain:.1}});
  assert.equal(t.trigger,undefined);assert.equal(t.windowEffects,undefined);assert.equal(t.eventDialog,undefined);
  assert.equal(t.openingEvent,undefined);assert.equal(t.choice,undefined);
  assert.equal(T.treeFor('jiufaShu','jiufa-253').at(-1).id,ID);
  assert.equal(T.treeFor('jiufaWei','jiufa-253').some(x=>x.id===ID),false);
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.equal(s.research.shu.completed.includes(ID),false,'开局不领取，需要自己研究');
    assert.equal(s.research.shu.active,null,'开局不占研究队列');
  }
});
test('前置未达成不可研究，达成后由研究城市投1000粮并统筹拨付1500钱',()=>{
  const s=make('shu');
  const blocked=E.researchQuote(s,'shu',ID,'chengdu');
  assert.equal(blocked.ok,false);assert.match(blocked.reason,/前置科技/);
  grant(s);
  const q=E.researchQuote(s,'shu',ID,'chengdu');
  assert(q.ok,q.reason);assert.equal(q.cost,1000);assert.equal(q.moneyCost,1500);assert.equal(q.duration,30);
  const cd=E.city(s,'chengdu'),cityGrain=cd.grain,cityMoney=cd.money,total=E.factionMoney(s,'shu');
  const start=E.startResearch(s,'shu',ID,'chengdu');assert(start.ok,start.reason);
  near(cityGrain-cd.grain,1000,'只从研究城市扣粮');
  near(total-E.factionMoney(s,'shu'),1500,'金钱按势力总额统筹拨付');
  near(cd.money,Math.max(0,cityMoney-1500),'该城先被扣，不足由同势力其余城市补足');
  assert(s.cities.every(c=>c.money>=0));
  assert.deepEqual(s.research.shu.active,{id:ID,city:'chengdu',startedAt:s.time,readyAt:s.time+30});
  assert.match(E.startResearch(s,'shu',ID,'hanzhong').reason,/已有研究进行中/);
});
test('关口、他城与不足的资源都不能开研究，30秒后完成且只结算一次',()=>{
  const s=grant(make('shu'));
  assert.match(E.researchQuote(s,'shu',ID,'mianzhu').reason,/本势力普通城市/,'关口不能出资');
  assert.match(E.researchQuote(s,'shu',ID,'changan').reason,/本势力普通城市/,'他方城市不能出资');
  const poor=grant(make('shu'));E.city(poor,'chengdu').grain=999;assert.match(E.researchQuote(poor,'shu',ID,'chengdu').reason,/粮草不足/);
  const broke=grant(make('shu'));for(const c of broke.cities)if(c.owner==='shu')c.money=0;assert.match(E.researchQuote(broke,'shu',ID,'chengdu').reason,/势力金钱不足/);
  E.startResearch(s,'shu',ID,'chengdu');
  const ready=s.research.shu.active.readyAt;
  assert.equal(ready,s.time+30,'目录的30秒就是队列的到期时刻');
  const opening=recover(s,'chengdu');
  assert(opening>0,'完成前按开局合计−0.5−0.3恢复，即基线的两成');
  for(let g=0;g<8000&&s.time<ready-.25-1e-6;g++)E.tick(s,.25);
  assert.equal(s.time,ready-.25);
  assert(!s.research.shu.completed.includes(ID),'30秒未到不结算');
  assert.equal(s.research.shu.active.id,ID,'到期前仍占着研究队列');
  const pending=grain(s,'chengdu');
  E.tick(s,.25);
  assert.equal(s.time,ready,'按秒切分，正好落在到期那一秒');
  assert(s.research.shu.completed.includes(ID),'30秒一到即完成');
  assert.equal(s.research.shu.active,null,'完成后腾出研究队列');
  assert(grain(s,'chengdu')>pending,'完成后征粮回升');
  near(recover(s,'chengdu'),opening*2,'完成后民心恢复由两成升到四成');
  for(let g=0;g<80;g++)E.tick(s,.25);
  assert.equal(s.research.shu.completed.filter(x=>x===ID).length,1,'整局只完成一次');
  const saved=E.validate(copy(s)),again=JSON.stringify(saved.cities);
  near(E.technologyEffects(saved,'shu',T.find(LABOR)).grain,-.15,'旧式已完成记录读取改善后的数值');
  assert.equal(saved.research.shu.completed.filter(x=>x===ID).length,1,'读档后仍只有一条完成记录');
  assert.equal(JSON.stringify(E.validate(copy(saved)).cities),again,'读档校验不重复扣资源');
  const legacy=make('shu');E.validate(legacy);
  assert.equal(legacy.research.shu.completed.includes(ID),false,'旧档不补发，需要自行研究');
  const dup=copy(s);dup.research.shu.completed.push(ID);assert.throws(()=>E.validate(dup),/已研究科技/);
});
test('开局惩罚与后续科技同键相加，再乘 (1+Σ)',()=>{
  const base=drop(make('shu'),MINDLOW,LABOR,ID,HANLONG),plain=recover(base,'chengdu');
  assert(plain>0,'无低落基线仍在恢复');
  near(recover(make('shu'),'chengdu'),plain*.2,'开局−0.5−0.3＝恢复两成');
  near(recover(add(make('shu')),'chengdu'),plain*.4,'开局−0.5−0.3＋0.2＝恢复四成');
  near(recover(add(make('shu'),ID,HANLONG),'chengdu'),plain*.6,'开局−0.5−0.3＋0.2＋0.2＝恢复六成');
  const g0=grain(drop(make('shu'),FATIGUE,LABOR,ID),'chengdu');
  near(grain(make('shu'),'chengdu'),g0*.5,'兵困马乏−0.25与劳民伤财−0.25相加为×0.50');
  near(grain(add(make('shu')),'chengdu'),g0*.6,'−0.25−0.25＋0.1＝×0.60，相加而非叠乘');
  assert(grain(add(make('shu')),'chengdu')>grain(make('shu'),'chengdu'),'征粮确实回升');
  for(const [fn,key] of [[recruit,'征兵'],[money,'税收']])near(fn(add(make('shu')),'chengdu'),fn(make('shu'),'chengdu'),`${key}不受收拾旧山河影响`);
  const withTech=add(make('shu')),without=make('shu');
  for(const id of ['wei-rear','changan','luoyang'])for(const fn of [recruit,grain,money])near(fn(withTech,id),fn(without,id));
});
test('收拾旧山河只改善劳民伤财自身，缺少目标时不凭空发加成',()=>{
  const s=make('shu'),labor=T.find(LABOR),mind=T.find(MINDLOW);
  near(E.technologyEffects(s,'shu',labor).grain,-.25);near(E.technologyEffects(s,'shu',labor).supportRecovery,-.3);
  add(s,ID);near(E.technologyEffects(s,'shu',labor).grain,-.15);near(E.technologyEffects(s,'shu',labor).supportRecovery,-.1);
  near(E.technologyEffects(s,'shu',mind).supportRecovery,-.5);
  const without=drop(make('shu'),LABOR),withUpgrade=add(drop(make('shu'),LABOR),ID);
  near(E.technologyBonus(withUpgrade,'shu','grain'),E.technologyBonus(without,'shu','grain'));
});
console.log(`${passed} 收拾旧山河 tests passed`);
