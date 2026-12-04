const assert=require('node:assert/strict');
const E=require('../src/engine.js'), T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const {completeResearch,awardEventTech,cleanupSkillEvents,advanceSupplyTransports,rearAutoSupplyTransport,aiSupplyTransport,changanSiegeBonus,attackDamage}=engineExposing(
  'completeResearch','awardEventTech','cleanupSkillEvents','advanceSupplyTransports','rearAutoSupplyTransport','aiSupplyTransport','changanSiegeBonus','attackDamage'
);

function fund(c){
  Object.assign(c,{troops:1000,grain:7000,money:5000});
}

{
  const id='jf_shu_changan_secured',s=make('shu'),capital=E.city(s,'changan'),south=E.city(s,'ziwugu'),east=E.city(s,'tongguan');
  Object.assign(south,{owner:'shu',governor:null});
  function seize(state,origin){
    fund(E.city(state,origin));
    const target=E.city(state,'changan');
    Object.assign(target,{troops:0,governor:null});
    assert(E.send(state,origin,target.id,.4,null,[],null,true));
    state.armies.at(-1).progress=1;E.tick(state,0);
    assert.equal(target.owner,E.city(state,origin).owner);
  }
  s.time=10;seize(s,south.id);
  assert.equal(capital.jiufaShuControlSince,10);
  // 模拟进度已跳至关东集兵授予时点的旧档，独立验证功业后的170秒门槛。
  capital.troops=1200;s.time=230;E.tick(s,0);
  assert.equal(s.research.wei.eventAt.jf_wei_guandong_levies,230);
  s.time=399.99;E.tick(s,0);
  assert(!s.ended);
  s.time=400;capital.troops=1000;E.tick(s,0);
  assert(!s.ended,'恰好1000名守军未达标');

  const recapture=E.validate(copy(s));
  seize(recapture,east.id);
  assert.equal(E.city(recapture,capital.id).jiufaShuControlSince,undefined);
  recapture.time=410;seize(recapture,south.id);
  const retaken=E.city(recapture,capital.id);
  assert.equal(retaken.jiufaShuControlSince,410);
  retaken.troops=1200;
  recapture.time=610.01;E.tick(recapture,0);
  assert(!recapture.ended,'旧版的200秒门槛不再触发新胜局');
  recapture.time=660;E.tick(recapture,0);
  assert(!recapture.ended,'重夺后恰好250秒仍未达标');
  recapture.time=660.01;E.tick(recapture,0);
  assert(recapture.ended);

  const old=copy(s);delete old.cities.find(c=>c.id==='changan').jiufaShuControlSince;
  E.validate(old);E.city(old,capital.id).troops=1200;E.tick(old,0);
  assert(!old.ended);
  assert.equal(E.city(old,capital.id).jiufaShuControlSince,400);

  capital.troops=1001;fund(east);
  assert(E.send(s,east.id,capital.id,.4,null,[],null,true));
  const siege=s.armies.at(-1);siege.progress=1;E.tick(s,0);
  assert(!s.ended,'围攻期间继续计时，但暂不结算');
  assert.equal(capital.jiufaShuControlSince,10);
  s.armies=s.armies.filter(a=>a!==siege);cleanupSkillEvents(s);
  E.tick(s,0);
  assert.equal(s.winner,'shu');
  assert(s.ended);
  assert.equal(s.research.shu.eventAt[id],400);
  const loaded=E.validate(copy(s));E.tick(loaded,5);
  assert.equal(loaded.time,400);
  const legacyVictory=copy(s);
  legacyVictory.cities.find(c=>c.id===capital.id).jiufaShuControlSince=190;
  assert.equal(E.validate(legacyVictory).winner,'shu','旧规则已经结算的胜局可以读档');
  legacyVictory.cities.find(c=>c.id===capital.id).jiufaShuControlSince=200;
  assert.throws(()=>E.validate(legacyVictory),/长安守定终局记录无效/);
  const invalid=copy(s);invalid.ended=false;
  assert.throws(()=>E.validate(invalid),/长安守定终局记录无效/);
  console.log('PASS 长安守定检查170秒、连续占领、守兵及停止围攻，蜀军终局胜利');
}

{
  const s=make('shu'),merit=T.find('jf_wei_guandong_levies');
  const {from,via,destination,interval,waves}=merit.effects.reinforcements;
  const path=[from,...E.supplyTransportRoute(s,'wei',via,destination).path];
  const arrivals=waves.map((wave,index)=>path.slice(1).reduce((seconds,to,leg)=>
    seconds+E.armyTravelTime(s,{owner:'wei',from:path[leg],to,troops:wave.troops,...wave.attachment}),
  merit.trigger.seconds+index*interval));
  assert(Math.max(...arrivals)<T.find('jf_shu_changan_secured').trigger.heldSeconds,'畅通时三州军在连守门槛前抵达');
}

{
  const {continueMarch,recordChanganApproach}=engineExposing('continueMarch','recordChanganApproach');
  const id='jf_wei_guanzhong_counterattack',s=make('wei');
  const target=E.city(s,'changan'),hub=E.city(s,'luoyang'),gate=E.city(s,'tongguan'),south=E.city(s,'wuguan');
  Object.assign(target,{owner:'shu',governor:null,troops:1200,durability:35});
  cleanupSkillEvents(s);
  for(const city of [hub,gate,south])fund(city);
  assert.match(E.researchQuote(s,'wei',id,hub.id).reason,/前置/);
  assert(awardEventTech(s,'shu','jf_shu_changan_taken'));
  s.time=20;E.tick(s,0);
  assert(s.research.wei.completed.includes('jf_wei_guandong_levies'));
  target.owner='wei';
  assert.match(E.researchQuote(s,'wei',id,hub.id).reason,/长安/);
  target.owner='shu';
  gate.owner=south.owner='shu';
  assert.match(E.researchQuote(s,'wei',id,hub.id).reason,/潼关或武关/);
  gate.owner=south.owner='wei';
  const quote=from=>E.previewExpedition(s,from,.35,null,null,[],[],'changan');
  const grainBefore=[hub,gate,south].map(c=>quote(c.id).cost);
  const q=E.startResearch(s,'wei',id,hub.id);
  assert(q.ok,q.reason);assert.deepEqual([q.cost,q.moneyCost,q.duration],[1200,850,35]);
  s.time=s.research.wei.active.readyAt;completeResearch(s);
  assert.equal(quote(hub.id).cost,grainBefore[0]);
  for(const [index,city] of [gate,south].entries()){
    assert(Math.abs(quote(city.id).cost-grainBefore[index+1]*.85)<=1);
    assert(E.send(s,city.id,target.id,.35,null));
    assert.equal(changanSiegeBonus(s,s.armies.at(-1),target,'attack'),.15);
  }
  assert(E.send(s,hub.id,target.id,.4,null));
  const force=s.armies.at(-1),bonus=army=>changanSiegeBonus(s,army,target,'attack');
  assert.equal(force.to,'hangu');
  force.progress=1;assert(continueMarch(s,force));
  assert.equal(force.to,'tongguan');
  assert.equal(bonus(force),0,'军令经过潼关，尚未到达');
  const blocked=copy(force);
  gate.owner='shu';recordChanganApproach(s,blocked);
  assert.equal(bonus(blocked),0,'敌属关口不记为实际借道');
  gate.owner='wei';
  force.progress=1;assert(continueMarch(s,force));
  assert.equal(force.to,'changan');
  assert.equal(bonus(force),.15);
  force.progress=1;force.morale=100;
  const damage=()=>attackDamage(s,force,target,E.cityDefense(target,s),()=>1).amount;
  const enhanced=damage();
  delete force.jiufaChanganVia;
  assert.equal(bonus(force),0,'仅当前路段起点仍不足以代替实际通过记录');
  assert(enhanced>damage(),'攻城普攻实际应用增伤');
  force.jiufaChanganVia=true;
  E.tick(s,0);
  const loaded=E.validate(copy(s)),saved=loaded.armies.find(a=>a.id===force.id);
  assert.equal(changanSiegeBonus(loaded,saved,E.city(loaded,'changan'),'attack'),.15);
  assert.equal(changanSiegeBonus(s,force,E.city(s,'hanzhong'),'attack'),0);
  console.log('PASS 关中再举的研究门槛、出征粮耗、实际过关及读档');
}

{
  const id='jf_wei_guandong_levies',source='jf_shu_changan_taken';
  let s=make('shu');
  const armyWaves=()=>s.armies.filter(a=>a.jiufaGuandongWave!==undefined);
  const advanceTo=time=>{s.time=time;E.tick(s,0);};
  assert(!E.send(s,'wei-rear','luoyang',.2,null),'普通出兵仍不可从后方出发');
  E.city(s,'changan').owner='shu';E.city(s,'changan').governor=null;cleanupSkillEvents(s);
  advanceTo(100);
  assert.equal(armyWaves().length,0);
  assert(awardEventTech(s,'shu',source));
  advanceTo(119.99);assert.equal(armyWaves().length,0);
  const rear=E.city(s,'wei-rear'),stocks=[rear.troops,rear.grain,rear.money];
  advanceTo(120);
  assert.equal(s.research.wei.eventAt[id],120);
  assert.equal(s.research.wei.guandongWavesSent,1);
  assert.equal(armyWaves().length,2);
  assert.deepEqual([rear.troops,rear.grain,rear.money],stocks);
  s=E.validate(copy(s));
  advanceTo(129.99);assert.equal(armyWaves().length,2);
  E.tick(s,.02);assert.equal(armyWaves().length,5);
  assert(armyWaves().filter(a=>a.jiufaGuandongWave===1).every(a=>a.progress>0),'跨过发兵时刻时按剩余时间行军');
  s=E.validate(copy(s));
  advanceTo(139.99);assert.equal(armyWaves().length,5);
  advanceTo(140);assert.equal(armyWaves().length,7);
  const expected=[[2,300,150,0,0],[3,250,0,125,0],[2,400,0,0,200]];
  for(const [i,[count,...composition]] of expected.entries()){
    const groups=armyWaves().filter(a=>a.jiufaGuandongWave===i);
    assert.equal(groups.length,count);
    for(const army of groups){
      assert.deepEqual([army.troops,army.shields,army.archers,army.cavalry],composition);
      assert.deepEqual([army.from,army.to,E.armyDestination(army)],['wei-rear','luoyang','changan']);
    }
  }
  const early=copy(s);early.time=139.99;
  assert.throws(()=>E.validate(early),/关东集兵波次记录无效/);
  const forged=copy(s);forged.armies.at(-1).jiufaGuandongWave=3;
  assert.throws(()=>E.validate(forged),/关东集兵部队记录无效/);
  for(const a of armyWaves())a.progress=1;
  E.tick(s,0);
  assert(armyWaves().every(a=>a.from==='luoyang'&&E.armyDestination(a)==='changan'));
  s=E.validate(copy(s));
  s.armies=[];cleanupSkillEvents(s);
  s=E.validate(copy(s));
  advanceTo(160);assert.equal(armyWaves().length,0,'所有援军离场后读档也不重复刷兵');
  assert.equal(s.research.wei.guandongWavesSent,3);
  console.log('PASS 关东集兵的20/30/40秒三波、兵种、洛阳接续、存档与去重');
}

{
  const id='jf_shu_changan_taken',mobilization='jf_wei_heluo_mobilization';
  function take(s,oldOwner){
    const source=E.city(s,'ziwugu'),target=E.city(s,'changan');
    Object.assign(source,{owner:'shu',governor:null});fund(source);
    Object.assign(target,{owner:oldOwner,troops:0,governor:null});
    assert(E.send(s,source.id,target.id,.4,null,[],null,true));
    s.armies.at(-1).progress=1;
    E.tick(s,0);
    assert.equal(target.owner,'shu');
  }
  const neutral=make('shu');take(neutral,null);
  assert(!neutral.research.shu.completed.includes(id),'进驻无主长安不会授予');
  const quick=make('shu');take(quick,'wei');
  assert.equal(quick.research.shu.eventAt[id],0,'直接攻克无需前置功业');

  const s=make('shu');
  assert(awardEventTech(s,'wei','jf_wei_changan_alarm'));
  s.time=30;assert(awardEventTech(s,'wei',mobilization));
  s.time=40;take(s,'wei');
  assert.equal(s.research.shu.eventAt[id],40);
  assert.equal(s.research.wei.eventAt[mobilization],30);
  assert.equal(E.technologyBonus(s,'wei','rearMobilization:recruitSpeed'),2.2);
  assert(!s.ended,'首次攻克只登记功业');
  const loaded=E.validate(copy(s));
  loaded.time=70;take(loaded,'wei');
  assert.equal(loaded.research.shu.completed.filter(key=>key===id).length,1);
  assert.equal(loaded.research.shu.eventAt[id],40,'再次攻克保留首次时刻');
  assert.equal(E.technologyBonus(loaded,'wei','rearMobilization:recruitSpeed'),2.2);
  console.log('PASS 汉旗入关记录首次从魏夺城，重夺不重复，河洛总征继续');
}

{
  const s=make('shu'),rear=E.city(s,'wei-rear'),hub=E.city(s,'luoyang'),front=E.city(s,'changan'),source=E.city(s,'ziwugu');
  const alarm='jf_wei_changan_alarm',merit='jf_wei_heluo_mobilization',tech='jf_wei_east_relief';
  Object.assign(source,{owner:'shu',governor:null});fund(source);
  Object.assign(rear,{troops:1000,grain:9000,money:4000});
  s.time=100;
  assert(awardEventTech(s,'wei',alarm));
  assert.match(E.researchQuote(s,'wei',tech,hub.id).reason,/前置/);
  assert(E.send(s,source.id,front.id,.25,null));
  const besieger=s.armies.at(-1);
  besieger.progress=1;front.durability=50;
  s.time=129.75;E.tick(s,0);
  assert(!s.research.wei.completed.includes(merit));
  besieger.progress=.5;
  s.time=130;E.tick(s,0);
  assert(!s.research.wei.completed.includes(merit),'仅行军不算围攻');
  besieger.progress=1;front.durability=55;
  E.tick(s,0);
  assert(!s.research.wei.completed.includes(merit),'修好城防后须打回门槛');
  front.durability=50;
  const rates=(w,c)=>[E.recruitmentRate(w,c),E.grainProduction(w,c),E.moneyProduction(w,c)];
  const caps=(w,c)=>[E.cityRecruitLimit(c,w),E.cityCapacity(c,w),E.cityGrainCapacity(c,w),E.cityMoneyCapacity(c,w)];
  const base=E.validate(copy(s));
  E.tick(s,0);
  assert.equal(s.research.wei.eventAt[merit],130);
  for(const [index,multiplier] of [3.2,3,2.4].entries()){
    const normal=rates(base,E.city(base,rear.id))[index];
    assert(normal>0);
    assert(Math.abs(rates(s,rear)[index]-normal*multiplier)<1e-7);
  }
  const regularCaps=caps(base,E.city(base,rear.id));
  assert.deepEqual(caps(s,rear),regularCaps.map((cap,i)=>Math.round(cap*(i<2?1.2:1.1))));
  for(const id of ['luoyang','shu-rear']){
    assert.deepEqual(caps(s,E.city(s,id)),caps(base,E.city(base,id)));
    assert.deepEqual(rates(s,E.city(s,id)),rates(base,E.city(base,id)));
  }
  const loaded=E.validate(copy(s));assert.equal(loaded.research.wei.eventAt[merit],130);
  const mobilizedRear=E.city(loaded,rear.id),calmRear=E.city(base,rear.id),keys=['troops','grain','money'];
  E.tick(loaded,.1);E.tick(base,.1);
  for(const [i,multiplier] of [3.2,3,2.4].entries()){
    const key=keys[i];
    assert(Math.abs((mobilizedRear[key]-rear[key])-(calmRear[key]-rear[key])*multiplier)<1e-7);
  }
  E.city(loaded,front.id).owner='shu';
  assert.deepEqual(caps(loaded,mobilizedRear),caps(s,rear),'失长安不结束总征');
  loaded.time=340;
  assert.deepEqual(caps(loaded,E.city(loaded,rear.id)),regularCaps);
  const invalid=copy(s);invalid.research.wei.eventAt[merit]=129;
  assert.throws(()=>E.validate(invalid),/延时功业时间无效/);

  rear.troops=2600;
  Object.assign(hub,{troops:900,grain:4500,money:6000});
  Object.assign(front,{troops:400,grain:500});
  const route=E.supplyTransportRoute(s,'wei',hub.id,front.id);
  const q=E.startResearch(s,'wei',tech,hub.id);
  assert(q.ok,q.reason);
  assert.deepEqual([q.cost,q.moneyCost,q.duration],[1250,800,35]);
  s.time=s.research.wei.active.readyAt;completeResearch(s);
  assert.equal(E.supplyTransportRoute(s,'wei',hub.id,front.id).seconds,route.seconds/1.25);
  assert(rearAutoSupplyTransport(s,'wei'));
  const first=s.supplyTransports.at(-1);
  assert.deepEqual(first.route,[rear.id,hub.id],'后方车队只走洛阳一跳');
  assert(first.grain>0&&first.troops>0);
  advanceSupplyTransports(s,E.supplyTransportRoute(s,'wei',rear.id,hub.id).seconds+.01);
  assert(!s.supplyTransports.some(t=>t.id===first.id));
  assert(aiSupplyTransport(s,'wei'));
  const convoy=s.supplyTransports.at(-1);
  assert.equal(convoy.origin,hub.id);
  assert.equal(convoy.destination,front.id);
  assert(convoy.grain>0);
  const contested=E.city(s,convoy.route[1]);
  contested.owner='shu';
  advanceSupplyTransports(s,1);
  assert(!s.supplyTransports.some(t=>t.id===convoy.id),'前方路段失守按旧规则处理');
  console.log('PASS 河洛总征的受攻门槛、后方独占倍率、容量、读档与两段调运');
}

{
  const s=make('shu'),target=E.city(s,'changan');
  const alarm='jf_wei_changan_alarm',supply='jf_shu_wei_west_supply',assault='jf_shu_changan_joint_assault';
  for(const id of ['mei','huaili']){
    const c=E.city(s,id);
    Object.assign(c,{owner:'shu',governor:null});
    fund(c);
  }
  const r=s.research.shu;
  r.completed.push('jf_shu_wei_river_engines','jf_shu_changan_encirclement');
  assert.match(E.researchQuote(s,'shu',assault,'mei').reason,/长安告急/);
  assert(awardEventTech(s,'wei',alarm));
  assert(E.researchQuote(s,'shu',assault,'mei').ok);
  const start=E.previewExpedition(s,'mei',.25,null,null,[],[],'changan');
  const grainCap=E.cityGrainCapacity(E.city(s,'mei'),s);
  const supplyQuote=E.startResearch(s,'shu',supply,'mei');
  assert(supplyQuote.ok,supplyQuote.reason);
  s.time=r.active.readyAt;completeResearch(s);
  assert.equal(E.cityGrainCapacity(E.city(s,'mei'),s),Math.round(grainCap*1.2));
  assert(Math.abs(E.previewExpedition(s,'mei',.25,null,null,[],[],'changan').cost-start.cost*.88)<=1);
  assert(awardEventTech(s,'shu','jf_shu_changan_lull'));
  assert(Math.abs(E.previewExpedition(s,'mei',.25,null,null,[],[],'changan').cost-start.cost*.88*.9)<=1);
  r.completed.push(assault);
  assert(E.send(s,'mei','changan',.25,null));const west=s.armies.at(-1);west.progress=1;
  assert(E.send(s,'huaili','changan',.25,null));const north=s.armies.at(-1);
  const bonus=(a,key)=>changanSiegeBonus(s,a,target,key);
  west.morale=100;west.troops=400;
  target.durability=30;
  assert.equal(bonus(west,'attack'),.1,'第二路在途');
  const damage=()=>attackDamage(s,west,target,E.cityDefense(target,s),()=>1).amount;
  const singleRoadDamage=damage();
  north.progress=1;
  assert.equal(bonus(west,'attack'),.22);
  assert.equal(bonus(north,'ignore'),.10);
  assert(damage()>singleRoadDamage,'攻城普攻实际使用合围加成');
  target.durability=30.01;
  assert.equal(bonus(west,'attack'),.1);
  target.durability=30;north.withdrawal=true;
  assert.equal(bonus(west,'attack'),.1,'退军暂停合围加成');
  console.log('PASS 渭西转饷粮耗叠加及迫垒继攻的城防、双路与撤军门槛');
}

{
  const s=make('shu'), source=E.city(s,'ziwugu'), target=E.city(s,'changan');
  const merit='jf_wei_changan_alarm', tech='jf_wei_changan_redoubts';
  fund(source);source.owner='shu';
  const funding=E.city(s,'luoyang');fund(funding);
  s.research.wei.completed.push('jf_wei_guanzhong_drill','jf_wei_guanzhong_defense');
  assert.match(E.researchQuote(s,'wei',tech,funding.id).reason,/前置/);
  assert(E.send(s,source.id,target.id,.4,null,[],null,true));
  E.tick(s,.01);
  assert(!s.research.wei.completed.includes(merit),'行军途中不触发');
  s.armies.at(-1).progress=1-1e-8;
  E.tick(s,.01);
  assert(!s.research.wei.completed.includes(merit),'高耐久围城不触发');
  const gates=['tongguan','hangu','wuguan'];
  for(const id of gates){const gate=E.city(s,id);fund(gate);gate.grain=10000;}
  target.durability=50.01;s.battleClock=E.CONFIG.battleInterval;
  E.tick(s,.01);
  assert(target.durability<=50,'实际城防损耗跨过门槛');
  assert(s.research.wei.completed.includes(merit));
  assert.equal(s.research.wei.changanAlarmAt,s.time);
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:changan'),.2);
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:luoyang'),0);
  for(const id of gates){
    const relief=s.armies.filter(a=>a.owner==='wei'&&a.march?.origin===id);
    assert(relief.length>1,'按带兵上限分队');
    assert(relief.every(a=>E.armyDestination(a)===target.id));
    assert.equal(relief.reduce((n,a)=>n+a.troops,0)+E.city(s,id).troops,1000);
    assert(E.city(s,id).troops<34,'可派出的驻军全部调走');
  }
  assert.match(E.researchQuote(s,'wei',tech,funding.id).reason,/前置/);
  const loaded=E.validate(copy(s)),before=loaded.nextArmy;
  E.tick(loaded,0);
  assert.equal(loaded.nextArmy,before,'读档不重复调兵');
  loaded.time=s.time+99.99;
  assert.equal(E.technologyBonus(loaded,'wei','siteSiegeDefenseReduction:changan'),.2);
  loaded.time=s.time+100;
  assert.equal(E.technologyBonus(loaded,'wei','siteSiegeDefenseReduction:changan'),.1);
  const old=copy(s);delete old.research.wei.changanAlarmAt;
  assert.equal(E.technologyBonus(E.validate(old),'wei','siteSiegeDefenseReduction:changan'),.1);
  const invalid=copy(s);invalid.research.wei.changanAlarmAt+=.01;
  assert.throws(()=>E.validate(invalid),/长安告急防守时间无效/);
  console.log('PASS 长安告急由实际耐久损耗触发，三关分队赴援，100秒免伤及读档');
}

{
  let s=make('shu');
  const alarm='jf_wei_changan_alarm',merit='jf_shu_changan_lull';
  for(const id of ['mei','huaili','ziwugu']){
    const source=E.city(s,id);
    Object.assign(source,{owner:'shu',governor:null,morale:70});
    fund(source);
  }
  cleanupSkillEvents(s);
  s.time=100;
  E.tick(s,0);
  assert.equal(s.research.shu.changanLastPressureAt,undefined);
  assert(awardEventTech(s,'wei',alarm));
  E.tick(s,0);
  assert.equal(s.research.shu.changanLastPressureAt,100);
  s.time=119.75;
  assert(E.send(s,'ziwugu','changan',.25,null));
  s.armies.at(-1).progress=1;
  E.tick(s,0);
  assert.equal(s.research.shu.changanLastPressureAt,119.75,'实际围攻重新计时');
  s.armies.pop();
  cleanupSkillEvents(s);
  s=E.validate(copy(s));
  const before=s.research.shu;
  s.time=139.5;E.tick(s,0);
  assert(!before.completed.includes(merit));
  s.time=139.75;E.tick(s,0);
  assert(before.completed.includes(merit));
  assert.equal(before.changanLastPressureAt,undefined);
  assert.equal(before.eventAt[merit],139.75);

  const quote=(state,id)=>E.previewExpedition(state,id,.25,null,null,[],[],'changan');
  const baseline=copy(s);baseline.research.shu.changanReassaultUsed=2;
  assert(E.send(baseline,'mei','changan',.25,null));
  const baseMorale=baseline.armies.at(-1).morale;
  const expired=copy(s);expired.time+=60;
  assert(E.send(expired,'mei','changan',.25,null));
  assert.equal(expired.armies.at(-1).morale,baseMorale);
  assert.equal(expired.research.shu.changanReassaultUsed,undefined);

  const mei=E.city(s,'mei'),grain=mei.grain;
  const expected=quote(s,'mei');
  assert(expected.ok);
  const undiscounted=quote(expired,'huaili').cost;
  assert(Math.abs(quote(s,'huaili').cost-undiscounted*.9)<=1);
  mei.grain=0;
  assert(!E.send(s,'mei','changan',.25,null));
  mei.grain=grain;
  assert(E.send(s,'mei','chencang',.25,null));
  assert(E.send(s,'ziwugu','changan',.25,null));
  assert.equal(before.changanReassaultUsed,undefined,'失败或其他路线不占名额');
  fund(mei);
  assert(E.send(s,'mei','changan',.25,null));
  assert.equal(grain-mei.grain,expected.cost);
  assert.equal(s.armies.at(-1).morale,baseMorale+10);
  assert.equal(before.changanReassaultUsed,1);
  s=E.validate(copy(s));
  assert(E.send(s,'huaili','changan',.25,null));
  assert.equal(s.research.shu.changanReassaultUsed,2);
  fund(E.city(s,'mei'));
  assert(E.send(s,'mei','changan',.25,null));
  assert.equal(s.armies.at(-1).morale,baseMorale);
  const invalid=copy(s);invalid.research.shu.changanReassaultUsed=3;
  assert.throws(()=>E.validate(invalid),/久攻不下功业记录无效/);
  console.log('PASS 久攻不下：停攻计时、围攻重置、两队粮耗与士气、读档和窗口期');
}

{
  const s=make('wei'),r=s.research.wei,capital=E.city(s,'changan'),funding=E.city(s,'luoyang');
  const preparation='jf_wei_guanzhong_consolidation',walls='jf_wei_changan_redoubts',alarm='jf_wei_changan_alarm';
  fund(funding);
  r.completed.push('jf_wei_guanzhong_drill','jf_wei_guanzhong_defense');
  Object.assign(E.city(s,'chencang'),{owner:'shu',governor:null});
  assert.match(E.researchQuote(s,'wei',preparation,funding.id).reason,/天水/);
  const tianshui=E.city(s,'tianshui'),anding=E.city(s,'anding');
  tianshui.owner='shu';tianshui.governor=null;
  assert.match(E.researchQuote(s,'wei',preparation,funding.id).reason,/安定/);
  anding.owner='shu';anding.governor=null;
  capital.owner='shu';
  assert.match(E.researchQuote(s,'wei',preparation,funding.id).reason,/长安/);
  capital.owner='wei';
  const beforeCapacity=E.cityCapacity(capital,s),beforeWear=E.siegeWear(s,capital);
  const beforeRepair=E.wallRepairRate(s,capital),beforeMax=E.cityMaxDurability(capital,s);
  const ai=copy(s);ai.time=100;
  E.aiResearch(ai,'wei');
  assert.equal(ai.research.wei.active?.id,preparation);
  const q=E.startResearch(s,'wei',preparation,funding.id);
  assert(q.ok,q.reason);assert.equal(q.duration,45);
  anding.owner='wei';
  s.time=r.active.readyAt;completeResearch(s);
  assert.equal(E.cityCapacity(capital,s),Math.round(beforeCapacity*1.2));
  assert(Math.abs(E.siegeWear(s,capital)-beforeWear*.8)<1e-8);
  assert(Math.abs(E.wallRepairRate(s,capital)-beforeRepair*1.25)<1e-8);
  assert.equal(E.technologyBonus(s,'wei','siteSiegeWearReduction:luoyang'),0);
  assert(!r.completed.includes(alarm));
  fund(funding);
  const second=E.startResearch(s,'wei',walls,funding.id);
  assert(second.ok,second.reason);assert.equal(second.duration,60);
  s.time=r.active.readyAt;completeResearch(s);
  assert.equal(E.cityMaxDurability(capital,s),beforeMax+10);
  assert.equal(capital.durability,beforeMax,'提高上限不直接补耐久');
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:changan'),.2);
  capital.owner='shu';
  assert.equal(E.cityCapacity(capital,s),beforeCapacity);
  assert.equal(E.cityMaxDurability(capital,s),beforeMax);
  capital.owner='wei';
  const old=copy(s);
  old.research.wei.completed=old.research.wei.completed.filter(id=>id!==preparation);
  assert(awardEventTech(old,'wei',alarm));
  cleanupSkillEvents(old);
  assert(E.validate(old).research.wei.completed.includes(walls));
  assert(!old.research.wei.completed.includes(preparation));
  console.log('PASS 关中收防双据点门槛、长安实际耐久损耗及增垒旧档');
}

{
  const s=make('shu'), home=E.city(s,'hanzhong'), target=E.city(s,'tianshui');
  const merit='jf_shu_tianshui_foothold', tech='jf_shu_longyou_depot';
  const {year,month}=T.find(merit).trigger,due=((year-s.startYear)*12+month-s.startMonth)*100;
  target.owner='shu';target.grain=3500;s.time=due-1;
  E.tick(s,0);assert(!s.research.shu.completed.includes(merit));
  s.time=due;target.grain=3499;
  E.tick(s,0);assert(!s.research.shu.completed.includes(merit));
  target.grain=3500;home.owner='wei';
  E.tick(s,0);assert(!s.research.shu.completed.includes(merit));
  home.owner='shu';
  E.tick(s,0);assert(s.research.shu.completed.includes(merit));
  const funding=E.city(s,'chengdu');fund(funding);
  assert.match(E.researchQuote(s,'shu',tech,funding.id).reason,/前置/);
  s.research.shu.completed.push('jf_shu_longyou_settlement');
  target.owner='wei';assert.match(E.researchQuote(s,'shu',tech,funding.id).reason,/天水/);
  target.owner='shu';
  const key='sortieGrainReduction',expedition=T.find('jf_shu_expedition');
  const before=E.technologyEffects(s,'shu',expedition)[key];
  const q=E.startResearch(s,'shu',tech,funding.id);assert(q.ok,q.reason);
  E.tick(s,q.duration);
  assert(Math.abs(E.technologyEffects(s,'shu',expedition)[key]-before-.2)<1e-8);
  console.log('PASS 陇右立足检查日期、双城归属与本地军粮');
}

{
  const id='jf_shu_hanzhong_recovered';
  function retake(oldOwner,alreadyDone=false){
    const s=make('shu'), source=E.city(s,'baozhong'), target=E.city(s,'hanzhong');
    fund(source);
    Object.assign(target,{owner:oldOwner,troops:0,durability:30,publicSupport:65,governor:null});
    for(const h of s.heroes)if(h.city===target.id)h.city=source.id;
    if(alreadyDone){
      s.research.shu.completed.push(id);
      s.research.shu.eventAt[id]=0;
    }
    assert(E.send(s,source.id,target.id,.4,null,[],null,true));
    s.armies.at(-1).progress=1-1e-8;
    E.tick(s,1);
    assert.equal(target.owner,'shu');
    return {s,target};
  }
  const neutral=retake(null);
  assert(!neutral.s.research.shu.completed.includes(id));
  const {s,target}=retake('wei'), baseline=retake('wei',true);
  assert.equal(target.publicSupport-baseline.target.publicSupport,10);
  assert.equal(target.durability-baseline.target.durability,20);
  assert.equal(s.research.shu.completed.filter(t=>t===id).length,1);
  const loaded=E.validate(copy(s));
  assert.equal(E.city(loaded,'hanzhong').durability,target.durability);
  assert.equal(loaded.research.shu.eventAt[id],s.research.shu.eventAt[id]);
  console.log('PASS 汉中重归只认从魏军手中首次收复，并在占领结算后修复');
}

{
  const merit='jf_shu_tianshui_taken', guard='jf_shu_longyou_garrison', supply='jf_shu_tianshui_rations';
  function takeTianshui(player){
    const s=make(player), source=E.city(s,'shanggui'), target=E.city(s,'tianshui');
    source.owner='shu';source.governor=null;fund(source);target.troops=0;
    assert(E.send(s,source.id,target.id,.4,null,[],null,true));
    s.armies.at(-1).progress=1-1e-8;
    E.tick(s,1);
    assert.equal(target.owner,'shu');
    assert(s.research.shu.completed.includes(merit));
    s.research.shu.completed.push('jf_shu_longyou_settlement');
    fund(E.city(s,'chengdu'));
    return s;
  }
  const base=takeTianshui('shu'), tianshui=E.city(base,'tianshui');
  const garrison=E.cityCapacity(tianshui,base), granary=E.cityGrainCapacity(tianshui,base);
  assert.match(E.researchQuote(base,'shu',guard,'chengdu').reason,/择定/);
  assert.match(E.researchQuote(base,'shu',supply,'chengdu').reason,/择定/);

  const defense=copy(base);
  assert(E.chooseEventOption(defense,'shu',merit,'guard').ok);
  assert(!E.chooseEventOption(defense,'shu',merit,'supply').ok);
  assert.match(E.researchQuote(defense,'shu',supply,'chengdu').reason,/择定/);
  const guardQuote=E.startResearch(defense,'shu',guard,'chengdu');
  assert(guardQuote.ok,guardQuote.reason);assert.equal(guardQuote.duration,50);
  E.tick(defense,guardQuote.duration);
  assert.equal(E.technologyBonus(defense,'shu','siteSiegeDefenseReduction:tianshui'),.1);
  assert.equal(E.cityCapacity(E.city(defense,'tianshui'),defense),Math.round(garrison*1.15));

  const forward=copy(base);
  assert(E.chooseEventOption(forward,'shu',merit,'supply').ok);
  const funding=E.city(forward,'chengdu'), target=E.city(forward,'tianshui');
  const supplyQuote=E.startResearch(forward,'shu',supply,funding.id);
  assert(supplyQuote.ok,supplyQuote.reason);assert.equal(supplyQuote.duration,70);
  E.tick(forward,supplyQuote.duration);
  assert.equal(E.cityGrainCapacity(target,forward),Math.round(granary*1.25));
  const unresearched=copy(forward);
  unresearched.research.shu.completed=unresearched.research.shu.completed.filter(id=>id!==supply);
  assert.equal(E.expeditionGrain(400,forward,funding),E.expeditionGrain(400,unresearched,E.city(unresearched,'chengdu')));
  const fromTianshui=E.previewExpedition(forward,'tianshui',.5,null);
  const factionFactor=1-E.technologyBonus(forward,'shu','sortieGrainReduction');
  assert.equal(fromTianshui.cost,Math.ceil(fromTianshui.troops*2*factionFactor*.85-1e-9));
  const oldGrain=target.grain;
  assert(E.send(forward,'tianshui','shanggui',.5,null));
  assert.equal(oldGrain-target.grain,fromTianshui.cost);

  const reloaded=E.validate(copy(forward));
  assert.equal(reloaded.research.shu.eventChoices[merit],'supply');
  reloaded.research.shu.completed.push(guard);
  assert.throws(()=>E.validate(reloaded),/科技前置缺失/);
  const aiShu=takeTianshui('wei');
  assert.equal(aiShu.research.shu.eventChoices[merit],'guard');
  console.log('PASS 天水初定两项互斥、50秒戍备、天水15%出兵粮耗与实际扣粮');

  const stockade='jf_wei_shanggui_defense', retake='jf_wei_longyou_retake', fundingCity='changan';
  const beforeCapture=make('wei');fund(E.city(beforeCapture,fundingCity));
  assert.match(E.researchQuote(beforeCapture,'wei',stockade,fundingCity).reason,/天水初定/);

  const wei=takeTianshui('shu'), shanggui=E.city(wei,'shanggui'), qishan=E.city(wei,'qishan');
  fund(E.city(wei,fundingCity));
  assert.equal(wei.research.shu.eventChoices?.[merit],undefined,'魏国解锁不等待蜀方择定');
  assert.match(E.researchQuote(wei,'wei',stockade,fundingCity).reason,/上邽/);
  shanggui.owner='wei';
  const beforeGrainCap=E.cityGrainCapacity(shanggui,wei);
  const defenseQuote=E.startResearch(wei,'wei',stockade,fundingCity);
  assert(defenseQuote.ok,defenseQuote.reason);assert.equal(defenseQuote.duration,40);
  E.tick(wei,defenseQuote.duration);
  assert.equal(E.cityGrainCapacity(shanggui,wei),Math.round(beforeGrainCap*1.2));
  assert.equal(E.technologyBonus(wei,'wei','siteSiegeDefenseReduction:shanggui'),.1);

  assert.match(E.researchQuote(wei,'wei',retake,fundingCity).reason,/前置/);
  wei.research.wei.completed.push('jf_wei_longyou_counterattack');
  shanggui.owner=qishan.owner='shu';
  assert.match(E.researchQuote(wei,'wei',retake,fundingCity).reason,/上邽或祁山/);
  qishan.owner='wei';
  const contested=E.city(wei,'tianshui');contested.owner='wei';
  assert.match(E.researchQuote(wei,'wei',retake,fundingCity).reason,/蜀.*天水/);
  contested.owner='shu';
  const counterQuote=E.startResearch(wei,'wei',retake,fundingCity);
  assert(counterQuote.ok,counterQuote.reason);assert.equal(counterQuote.duration,70);
  E.tick(wei,counterQuote.duration);
  assert.equal(E.technologyBonus(wei,'wei','siteSiegeIgnoreReduction:jiufaShu:tianshui'),.1);
  assert.equal(E.technologyBonus(wei,'wei','siteSiegeIgnoreReduction:jiufaShu:shanggui'),0);
  console.log('PASS 魏军失天水后的40秒整防与天水定向破防');
}

{
  const X=engineExposing('newArmy','continueMarch','attackDamage','siegeArmyWear','changanSiegeBonus','release');
  const s=make('shu'),r=s.research.shu,capital=E.city(s,'changan'),funding=E.city(s,'chengdu');
  const approach='jf_shu_wei_river_engines',encirclement='jf_shu_changan_encirclement';
  const finish=id=>{
    fund(funding);
    const quote=E.startResearch(s,'shu',id,funding.id);
    assert(quote.ok,quote.reason);
    s.time=r.active.readyAt;completeResearch(s);
  };
  r.completed.push('jf_shu_longyou_scout');
  fund(funding);
  assert.match(E.researchQuote(s,'shu',approach,funding.id).reason,/郿或槐里/);
  E.city(s,'mei').owner='shu';
  finish(approach);
  fund(funding);
  assert.match(E.researchQuote(s,'shu',encirclement,funding.id).reason,/槐里/);
  for(const id of ['huaili','qi','yinpan'])E.city(s,id).owner='shu';
  finish(encirclement);
  const army=X.newArmy(s,'shu','yinpan','qi','changan',250,null,[],100);
  army.progress=1;assert(X.continueMarch(s,army));assert.equal(army.jiufaChanganVia,true);
  army.progress=1;assert(X.continueMarch(s,army));assert.equal(army.from,'huaili');
  const west=X.newArmy(s,'shu','mei','changan','changan',250,null,[],100);
  const shortcut=X.newArmy(s,'shu','ziwugu','changan','changan',250,null,[],100);
  const fromChencang=X.newArmy(s,'shu','chencang','mei','changan',250,null,[],100);
  assert.equal(X.changanSiegeBonus(s,fromChencang,capital,'wear'),.25);
  assert.equal(X.changanSiegeBonus(s,army,capital,'wear'),.25,'从漆通过时记入途经');
  assert.equal(X.changanSiegeBonus(s,west,capital,'wear'),.4);
  assert.equal(X.changanSiegeBonus(s,west,capital,'attack'),.1);
  assert.equal(X.changanSiegeBonus(s,west,capital,'ignore'),.05);
  assert.equal(X.changanSiegeBonus(s,shortcut,capital,'wear'),0);
  assert.equal(X.changanSiegeBonus(s,west,E.city(s,'luoyang'),'wear'),0);
  const wear=X.siegeArmyWear(s,west,capital);
  E.city(s,'huaili').owner='wei';
  assert.equal(X.changanSiegeBonus(s,west,capital,'ignore'),0);
  assert(Math.abs(wear/X.siegeArmyWear(s,west,capital)-1.4/1.15)<1e-9);
  E.city(s,'huaili').owner='shu';
  s.research.wei.completed.push('jf_wei_guanzhong_defense');
  west.troops=700;
  const hit=()=>X.attackDamage(s,west,capital,0,()=>1,false,false,false,Infinity,10).amount;
  const buffed=hit();
  E.city(s,'huaili').owner='wei';
  assert(buffed>hit(),'免伤穿透进入实际普攻');
  const saved=make('shu');
  saved.armies.push(copy(army));saved.nextArmy=s.nextArmy;
  assert.equal(E.validate(copy(saved)).armies[0].jiufaChanganVia,true);
  const legacy=copy(saved);delete legacy.armies[0].jiufaChanganVia;
  assert.equal(E.validate(legacy).armies[0].jiufaChanganVia,undefined);
  saved.armies[0].jiufaChanganVia=false;
  assert.throws(()=>E.validate(saved),/合围长安行军记录无效/);
  X.release(s,army,null);
  assert.equal(army.jiufaChanganVia,undefined);
  console.log('PASS 渭上攻具与合围长安：研究门槛、有效路线、据点失守、攻城伤害与耐久损耗');
}
