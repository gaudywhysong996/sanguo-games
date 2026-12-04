// 北疆的刀：235年6月授予魏国的定时功业。后方产出罚的缓解（−30%→−15%）与蜀国民心缓解
// （开局合计−80%→−60%）都是同键相加的长期数值；出兵概率的×0.6只走200秒窗口，且只针对目录
// againstProfile 指出的那一家。蜀方拿的是跨势力伴生条目，不重复弹窗、不在蜀国功业列表挂名，剧情窗沿用防吴通道。
const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b,m)=>assert(Math.abs(a-b)<1e-8,`${m?m+'：':''}${a} != ${b}`);
const WEI='jf_wei_hanlong',SHU='jf_shu_hanlong',BEIJIANG='jf_wei_beijiang',FATIGUE='jf_wei_fatigue',MINDLOW='jf_shu_mindlow',LABOR='jf_shu_laomin',YANGYI='jf_yangyi';
const tech=T.find(WEI),shuTech=T.find(SHU);
const make=player=>E.createMapGame({mapId:'jiufa',player,rngState:31});
const due=s=>((tech.trigger.year-s.startYear)*12+tech.trigger.month-s.startMonth)*100;
const calendar=(s,time)=>E.calendarDate(time,s.startYear,s.startMonth);
function runTo(s,target){for(let guard=0;guard<20000&&s.time<target-1e-6;guard++)E.tick(s,.25);assert(Math.abs(s.time-target)<1e-6,`推进到${target}秒失败，实际${s.time}`);return s;}
// 功业在到点那一 tick 授予，蜀方伴生条目按目录的跨势力通道随后一 tick 发放。
const granted=player=>{const s=make(player);return runTo(s,due(s)+.25);};
const strip=(s,...ids)=>{for(const owner of ['shu','wei'])if(s.research[owner])s.research[owner].completed=s.research[owner].completed.filter(x=>!ids.includes(x));return s;};
const drop=(s,...ids)=>{for(const owner of ['shu','wei'])if(s.research[owner]?.eventAt)for(const id of ids)delete s.research[owner].eventAt[id];return s;};
const drain=s=>{for(const id of ['wei-rear','shu-rear','changan','luoyang','jieting','chengdu'])Object.assign(E.city(s,id),{troops:0,grain:100,money:100,publicSupport:100});};
// 九伐站点规则按 city 对象身份登记，裸 JSON 克隆会回落全国图：对照状态一律先 validate 再摘研究。
const fresh=s=>E.validate(copy(s));
// 会师攻城与驻军创伤是引擎每 tick 自清的战斗记账（engine.js 的 besiegers／capture 清理分支），
// 与功业无关；比较据点时只摘这几个键，库存、归属、容量与产出倍率字段仍逐字比。
const BATTLE_KEYS=['siegeAttackers','siegeCrowd','injuryAttacker','injuryClock','injuryThreat','injuryBonus'];
const settle=cities=>{const out=copy(cities);for(const c of out)for(const k of BATTLE_KEYS)delete c[k];return out;};
const shuCities=s=>s.cities.filter(c=>c.owner==='shu').slice(0,3);
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('目录：魏国定时功业与蜀国伴生条目都只在九伐生效，剧情文案逐字写在目录里',()=>{
  assert.equal(tech.name,'北疆的刀');assert.equal(tech.acquisition,'event');assert.equal(tech.profile,'jiufaWei');
  assert.equal(tech.cost+tech.moneyCost+tech.duration,0);assert.deepEqual(tech.requires,[]);
  assert.deepEqual(tech.trigger,{type:'scenarioCalendar',year:235,month:6,once:true});
  assert.equal(tech.conditionText,'235年6月自动完成');
  assert.deepEqual(tech.effects,{});assert.deepEqual(tech.improves,{[BEIJIANG]:{rearProduction:.15}});
  assert.equal(tech.windowEffects.duration,200);assert.equal(tech.windowEffects.againstProfile,'jiufaShu');
  assert.deepEqual(tech.windowEffects.effects,{offenseAgainstFactor:.6});
  assert.equal(tech.eventDialog.caption,'洛阳 · 北疆急报');assert.equal(tech.eventDialog.confirmLabel,'北疆暂安，魏势未休……');
  assert.deepEqual(tech.eventDialog.body,[
    '魏使传来的消息说，并州以北，鲜卑大人轲比能已死于幽州刺史王雄派出的勇士韩龙之手，其弟继而统领部众。鲜卑诸部离散，彼此侵伐，强者远遁，弱者请服。北边的烽燧，似乎终于消散了',
    '又有消息传入成都：正月里，曹叡已拜司马懿为太尉。自五丈原退兵之后，司马懿再没有主动提起伐蜀。魏廷忙于北疆，洛阳也在观望——他们暂时没有南下的意思',
    '只是，司马懿究竟是在等什么？'
  ]);
  assert.equal(tech.openingEvent,undefined);assert.equal(tech.choice,undefined);
  assert.equal(shuTech.name,'北疆的刀');assert.equal(shuTech.acquisition,'event');assert.equal(shuTech.profile,'jiufaShu');
  assert.deepEqual(shuTech.trigger,{type:'factionTechCompleted',profile:'jiufaWei',tech:WEI,once:true});
  assert.deepEqual(shuTech.effects,{});assert.deepEqual(shuTech.improves,{[MINDLOW]:{supportRecovery:.2}});
  assert.equal(shuTech.windowEffects,undefined,'蜀方只拿常驻数值，不复制魏国的出兵窗口');
  assert.equal(shuTech.eventDialog,undefined,'蜀方伴生条目不重复弹窗');
  assert.equal(shuTech.meritHidden,true,'蜀方承接条目不在本方功业列表挂名');
  assert.equal(tech.meritHidden,undefined,'魏国本尊照常显示');
  assert.equal(T.visibleMerit(tech),true);assert.equal(T.visibleMerit(shuTech),false);
  assert.equal(T.visibleMerit(T.find('jf_fangwu')),true,'魏国防吴仍在魏国功业里');
  for(const id of [MINDLOW,LABOR,BEIJIANG])assert.equal(T.visibleMerit(T.find(id)),false,'开局研究科技不算功业');
  const shuVisible=T.forFaction({technologyProfile:'jiufaShu'},'jiufa-253').filter(T.visibleMerit);
  assert(!shuVisible.includes(shuTech)&&shuVisible.every(t=>t.name!=='北疆的刀'),'蜀国可见功业不含承接条目');
  assert.deepEqual(shuVisible.map(t=>t.id),T.forFaction({technologyProfile:'jiufaShu'},'jiufa-253').filter(t=>t.acquisition==='event'&&t.id!==SHU).map(t=>t.id),'只是摘掉承接条目，其余顺序不变');
  const wei=T.treeFor('jiufaWei','jiufa-253'),shu=T.treeFor('jiufaShu','jiufa-253');
  assert.equal(wei.indexOf(tech),wei.indexOf(T.find('jf_fangwu'))+1,'魏国两条功业相邻');
  assert.equal(wei.at(-1).id,BEIJIANG,'北疆未定仍是魏国开局研究的末位项');
  assert(shu.indexOf(shuTech)<shu.indexOf(T.find(MINDLOW)),'蜀国伴生条目落在功业区，不混进开局研究区');
  assert.equal(shu.filter(t=>t.acquisition==='event').at(-1),shuTech,'蜀国功业里伴生条目排在末位');
  assert.equal(T.find(WEI),tech);assert.equal(T.treeFor('jiufaWei','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
  for(const tree of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(tree.every(t=>t.id!==WEI&&t.id!==SHU),'184／190 科技树不带北疆的刀');
  assert(T.common.every(t=>t.id!==WEI&&t.id!==SHU));
});

test('235年6月授予魏国一次，蜀方伴生条目随后发放，双方都不重复领取也不改据点',()=>{
  assert.equal(due(make('shu')),800,'开局234年10月，235年6月换算到第800秒');
  for(const player of ['shu','wei',null]){
    const s=make(player);
    runTo(s,due(s)-.25);
    assert(!s.research.wei.completed.includes(WEI),'到点前魏国不预支功业');
    assert(!s.research.shu.completed.includes(SHU),'来源未达成时蜀方不领取');
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:235,month:6});
    assert.equal(s.research.wei.completed.filter(x=>x===WEI).length,1,'魏国按纪年领取一次');
    assert.equal(s.research.wei.eventAt[WEI],800,'窗口起点记在授予当刻');
    assert.equal(s.research.shu.completed.includes(WEI),false,'蜀方不领取魏国功业');
    const cities=settle(s.cities),heroes=copy(s.heroes),rng=s.rngState;
    E.tick(s,0);
    assert(s.research.shu.completed.includes(SHU),'来源完成后蜀方下一 tick 内拿到伴生条目');
    assert.equal(s.research.shu.completed.includes(WEI),false);
    assert.equal(s.research.shu.eventAt?.[SHU],undefined,'蜀方条目不记窗口时间');
    assert.equal(s.rngState,rng,'两条功业的授予不新增随机消耗点');
    assert.deepEqual(settle(s.cities),cities,'两条功业都不改写据点库存与容量');
    assert.deepEqual(copy(s.heroes),heroes,'两条功业都不改武将');
    runTo(s,1600);
    assert.equal(s.research.wei.completed.filter(x=>x===WEI).length,1,'整局只授予一次');
    assert.equal(s.research.shu.completed.filter(x=>x===SHU).length,1);
    const snapshot=JSON.stringify(settle(s.cities)),saved=E.validate(copy(s));E.tick(saved,0);
    assert.equal(saved.research.wei.completed.filter(x=>x===WEI).length,1,'重复读档不重授予');
    assert.equal(saved.research.wei.eventAt[WEI],800,'读档不刷新窗口起点');
    assert.equal(saved.research.shu.completed.filter(x=>x===SHU).length,1);
    assert.equal(JSON.stringify(settle(saved.cities)),snapshot,'读档后推进一 tick 不重扣资源');
  }
});

test('魏国后方三项产出由 −30% 缓解为 −15%，只作用于后方城市',()=>{
  const after=granted('wei');
  near(E.technologyEffects(after,'wei',T.find(BEIJIANG)).rearProduction,-.15,'改善的是北疆未定自身');
  near(E.technologyBonus(after,'wei','rearProduction'),-.15,'达成后北疆未定只剩−15%');
  const before=drop(strip(fresh(after),WEI),WEI);
  near(E.technologyBonus(before,'wei','rearProduction'),-.3,'达成前仍是−30%');
  near(E.technologyBonus(after,'shu','rearProduction'),0,'蜀国后方不受魏国生产修正');
  drain(after);drain(before);
  for(const [rate,factor] of [[E.recruitmentRate,.6/.45],[E.grainProduction,.6/.45],[E.moneyProduction,.85/.7]]){
    const a=E.city(after,'wei-rear'),b=E.city(before,'wei-rear');
    assert(rate(before,b)>0,'魏国后方仍有基础产出');
    near(rate(after,a),rate(before,b)*factor,'后方三项按同键相加后的比例回升');
    for(const id of ['changan','luoyang','jieting','chengdu','shu-rear']){
      const x=E.city(after,id),y=E.city(before,id);
      near(rate(after,x),rate(before,y),`${id} 不是魏国后方城市，不受本项影响`);
    }
  }
});

test('蜀国开局民心恢复合计由 −80% 缓解为 −60%，恢复四成',()=>{
  // 「杨仪失势」（235年1月）走同一条 improves 通道，也减轻人心惶惶20个百分点。本用例要量的是
  // 北疆的刀那份承接，所以先把杨仪失势连同它的授予锚点一起摘掉，留下的才是 −0.5−0.3＋0.2 这一组读数。
  const s=drop(strip(granted('shu'),YANGYI),YANGYI);assert(s.research.shu.completed.includes(SHU));
  // 缓解份额只从目录读，别处再改民心数值不必回来改这里的字面量。
  const delta=T.find(SHU).improves[MINDLOW].supportRecovery,before=drop(strip(fresh(s),SHU),SHU);
  near(E.technologyEffects(s,'shu',T.find(MINDLOW)).supportRecovery,E.technologyEffects(before,'shu',T.find(MINDLOW)).supportRecovery+delta,'人心惶惶被缓解的正是目录里那一份');
  near(E.technologyEffects(s,'shu',T.find(LABOR)).supportRecovery,E.technologyEffects(before,'shu',T.find(LABOR)).supportRecovery,'北疆的刀不改善劳民伤财');
  near(E.technologyBonus(s,'shu','supportRecovery'),E.technologyBonus(before,'shu','supportRecovery')+delta,'蜀国民心恢复合计只多出这一份');
  const unpenalized=strip(fresh(s),MINDLOW,LABOR,SHU);
  // 蜀方可能已研究出通用民心科技，比值按同一 support 合计换算，不把别的加成算进本项。
  const base=1+E.technologyBonus(s,'shu','support');
  for(const target of shuCities(s)){
    const id=target.id,c=E.city(s,id),u=E.city(unpenalized,id),p=E.city(before,id);
    c.publicSupport=u.publicSupport=p.publicSupport=50;
    near(E.publicSupportRate(s,c),E.publicSupportRate(unpenalized,u)*(base+E.technologyBonus(s,'shu','supportRecovery'))/base,'获得伴生科技后的恢复倍率按目录合计');
    near(E.publicSupportRate(before,p),E.publicSupportRate(unpenalized,u)*(base+E.technologyBonus(before,'shu','supportRecovery'))/base,'魏国达成前蜀方仍是更低一档');
  }
  const weiCity=E.city(s,'changan'),weiPlain=E.city(unpenalized,'changan');
  weiCity.publicSupport=weiPlain.publicSupport=50;
  near(E.publicSupportRate(s,weiCity),E.publicSupportRate(unpenalized,weiPlain),'蜀国条目不改魏方民心恢复');
  const damaged=x=>{const c=E.city(x,'chengdu');c.publicSupport=50;c.durability=c.maxDurability*.4;return E.publicSupportRate(x,c);};
  assert(damaged(s)<0,'受损城市仍在下降');near(damaged(s),damaged(unpenalized),'下降幅度不变');
});

test('窗口内魏国对蜀国据点的出兵概率×0.6，到期恢复且不误伤别的目标',()=>{
  const s=granted('wei');assert.equal(s.research.wei.eventAt[WEI],800);
  const pick=(state,owner)=>state.cities.find(c=>c.owner===owner);
  const shuTarget=pick(s,'shu'),weiTarget=pick(s,'wei');
  assert(shuTarget&&weiTarget,'九伐图上要有蜀国与魏国据点');
  function plainAt(at){const plain=drop(strip(fresh(s),WEI,SHU),WEI,SHU);plain.time=at;return plain;}
  for(const elapsed of [0,.25,100,199.999]){
    const plain=plainAt(800+elapsed);s.time=800+elapsed;
    assert(E.aiOffenseChance(plain,'wei',pick(plain,'shu'))>0,'对照出兵概率应为正，比值才有意义');
    near(E.aiOffenseChance(s,'wei',shuTarget)/E.aiOffenseChance(plain,'wei',pick(plain,'shu')),.6,`窗口内第${elapsed}秒对蜀出兵概率×0.6`);
    near(E.aiOffenseChance(s,'wei',null),E.aiOffenseChance(plain,'wei',null),'没有归属的进攻判定不打折');
    near(E.aiOffenseChance(s,'shu',weiTarget),E.aiOffenseChance(plain,'shu',pick(plain,'wei')),'蜀对魏不受本功业影响');
  }
  for(const elapsed of [200,200.25,400]){
    const plain=plainAt(800+elapsed);s.time=800+elapsed;
    near(E.aiOffenseChance(s,'wei',shuTarget),E.aiOffenseChance(plain,'wei',pick(plain,'shu')),`第${elapsed}秒窗口到期恢复常值`);
  }
  // 限时窗口与常驻数值互不串门：出兵打折到期后，后方产出的缓解仍留着。
  s.time=1400;
  near(E.technologyBonus(s,'wei','rearProduction'),-.15,'产出的缓解长期有效');
});

console.log(`${passed} 北疆的刀 tests passed`);
