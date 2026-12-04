const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const ID='jf_wei_branch_logistics',CHOICE='jf_shu_route_choice',MOBILIZATION='jf_wei_branch_mobilization';
const copy=s=>JSON.parse(JSON.stringify(s));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function game(option){
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:31});
  const g=T.find(CHOICE).trigger;
  s.time=((g.year-s.startYear)*12+g.month-s.startMonth)*100;
  s.research.shu.completed.push(CHOICE);(s.research.shu.eventAt??={})[CHOICE]=s.time;
  if(option)assert(E.chooseEventOption(s,'shu',CHOICE,option).ok);
  for(const c of s.cities.filter(c=>c.owner==='wei')){c.grain=4000;c.money=2000;}
  return s;
}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('目录与路线前置隔离，旧档和其他剧本不能研究',()=>{
  const t=T.find(ID);assert(t);assert.equal(t.acquisition,'research');assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.researchGate.chosenOption,{owner:'shu',tech:CHOICE,option:'alternate'});
  assert.deepEqual([t.cost,t.moneyCost,t.duration],[2000,1800,80]);
  assert.deepEqual(t.improves,{jf_wei_fatigue:{recruit:.1,grain:.1},jf_wei_beijiang:{rearProduction:.1}});
  assert(!T.treeFor('jiufaShu','jiufa-253').includes(t));assert(!T.forFaction({technologyProfile:'jiufaWei'},'coalition-190').includes(t));
  for(const option of [null,'normal']){
    const s=game(option);assert(!E.researchQuote(s,'wei',ID,'changan').ok);
    const tampered=copy(s);tampered.research.wei.completed.push(ID);
    assert.throws(()=>E.validate(tampered),/科技前置缺失/);
  }
  const active=game('alternate');assert(E.startResearch(active,'wei',ID,'changan').ok);
  active.research.shu.eventChoices={...active.research.shu.eventChoices,[CHOICE]:'normal'};
  delete active.jiufaBranchLossEligibility;
  active.research.wei.completed=active.research.wei.completed.filter(id=>id!==MOBILIZATION);
  assert.throws(()=>E.validate(copy(active)),/正在研究的科技无效/);
  const old=game();delete old.jiufaRouteEnabled;old.research.shu.completed=old.research.shu.completed.filter(id=>id!==CHOICE);delete old.research.shu.eventAt[CHOICE];
  assert(!E.researchQuote(E.validate(copy(old)),'wei',ID,'changan').ok);
});

test('路线二实际研究扣费，到期完成并在存读档后保持',()=>{
  const s=game('alternate'),c=E.city(s,'changan'),quote=E.researchQuote(s,'wei',ID,c.id);
  assert(quote.ok,quote.reason);const grain=c.grain,money=E.factionMoney(s,'wei');
  assert(E.startResearch(s,'wei',ID,c.id).ok);near(c.grain,grain-quote.cost);near(E.factionMoney(s,'wei'),money-quote.moneyCost);
  const inProgress=E.validate(copy(s));assert.equal(inProgress.research.wei.active.id,ID);
  // 用同一研究截止时刻，不假定其他科技或武将的研究加速为零。
  E.tick(inProgress,quote.duration-.25);assert(!inProgress.research.wei.completed.includes(ID));
  E.tick(inProgress,.25);assert(inProgress.research.wei.completed.includes(ID));
  const loaded=E.validate(copy(inProgress)),again=E.validate(copy(loaded));
  assert.equal(again.research.wei.completed.filter(id=>id===ID).length,1);
});

test('实际生产随改善增加，蜀方不受影响，叠加可转正',()=>{
  const before=game('alternate'),after=E.validate(copy(before));
  for(const s of [before,after])for(const id of ['wellfields','terraces','jf_wei_yongliang_farming','jf_wei_frontier_storehouses'])s.research.wei.completed.push(id);
  after.research.wei.completed.push(ID);
  for(const id of ['jf_wei_fatigue','jf_wei_beijiang'])for(const [key,amount] of Object.entries(T.find(ID).improves[id]))near(E.technologyEffects(after,'wei',T.find(id))[key]-E.technologyEffects(before,'wei',T.find(id))[key],amount);
  assert(E.technologyEffects(after,'wei',T.find('jf_wei_fatigue')).grain>0);
  for(const id of ['changan','wei-rear','chengdu']){
    const a=E.city(after,id),b=E.city(before,id);
    for(const c of [a,b])Object.assign(c,{troops:0,grain:100,money:100,publicSupport:100});
    for(const rate of [E.recruitmentRate,E.grainProduction,E.moneyProduction]){
      const x=rate(after,a),y=rate(before,b);
      if(id==='chengdu'||id==='changan'&&rate===E.moneyProduction)near(x,y);
      else assert(x>y,`${id} 生产未提高`);
    }
  }
});

test('移除总动员不会取消已完成后续研究或使存档失效',()=>{
  const s=game('alternate');s.research.wei.completed.push(ID);
  s.research.wei.completed=s.research.wei.completed.filter(id=>id!==MOBILIZATION);
  const loaded=E.validate(copy(s));assert(loaded.research.wei.completed.includes(ID));
  assert(!loaded.research.wei.completed.includes(MOBILIZATION));
  near(E.technologyEffects(loaded,'wei',T.find('jf_wei_fatigue')).recruit,-.15);
});

test('AI 仅路线二可选择该研究',()=>{
  for(const option of [null,'normal','alternate']){
    const s=game(option);for(const c of s.cities.filter(c=>c.owner==='wei')){c.grain=6000;c.money=3000;}
    E.aiResearch(s,'wei');
    if(option==='alternate')assert.equal(s.research.wei.active?.id,ID,'资源充足时应优先研究');
    else assert.notEqual(s.research.wei.active?.id,ID);
  }
});
console.log(`${passed} 项路线二补给科技检查通过`);
