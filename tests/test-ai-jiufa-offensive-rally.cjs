const assert=require('node:assert/strict');
const {make,engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('aiOperations','aiDecisionContext','advanceSupplyTransports');
const {aiPrepareOffensiveRally,aiExpedition}=E.aiOperations;

function fixture(){
  const s=make('wei');s.time=650;
  const donor=E.city(s,'yangping'),rally=E.city(s,'shiying'),target=E.city(s,'qishan');
  for(const c of s.cities)Object.assign(c,{owner:c===target?'wei':'shu',governor:null,troops:0,grain:0,money:0,publicSupport:100});
  Object.assign(donor,{troops:1200,grain:10000,money:4000});
  Object.assign(rally,{troops:450,grain:300,money:2500});
  Object.assign(target,{troops:200,grain:1500});
  const context=E.aiDecisionContext();
  return {s,donor,rally,target,context,prepare:need=>aiPrepareOffensiveRally(s,'shu',rally,target,need,context)};
}

{
  const {s,donor,rally,prepare}=fixture();
  rally.troops=700;
  assert(prepare(400),'据点缺粮时发运输队');
  assert.equal(s.armies.length,0);
  const first=s.supplyTransports[0];
  assert.equal(first.origin,donor.id);
  assert.equal(first.destination,rally.id);
  assert.equal(first.grain,1600);
  assert(prepare(400),'第一车未覆盖余下缺口时可发下一车');
  assert.equal(s.supplyTransports.length,2);
  assert(!prepare(400),'在途货物已覆盖需求时等待到达');
  E.advanceSupplyTransports(s,1000);
  assert(rally.grain>=3300);
}
{
  const {s,donor,rally,target,prepare}=fixture();
  const frontHero=s.heroes.find(h=>h.owner==='shu'&&h.city===rally.id);
  frontHero.city='wudu';
  Object.assign(rally,{troops:200,grain:5500});
  assert(prepare(500),'粮足而前线缺将时调一队带将兵马');
  assert.equal(s.supplyTransports.length,0);
  const army=s.armies[0];
  assert.equal(army.march.origin,donor.id);
  assert.equal(army.march.destination,rally.id);
  assert(army.hero);
  assert.equal(army.operation,undefined);
  assert.equal(army.expeditionKm,undefined,'友方调兵按增援结算');
  assert(!prepare(500),'同城已有部队在途时不重复派军');
  s.aiClock=-1000;
  for(let step=0;step<600&&s.armies.includes(army);step++)E.tick(s,.25);
  assert.equal(s.heroes.find(h=>h.id===army.hero).city,rally.id);
  for(const c of s.cities)if(c!==target)c.owner='shu';
  const context=E.aiDecisionContext();
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  assert(s.armies.some(a=>a.march.origin===rally.id&&a.march.destination===target.id),'调军实际入城后，本地编队攻打前方据点');
}
{
  const {s,rally,target,context}=fixture();
  Object.assign(rally,{troops:850,grain:5500});
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  assert(s.armies.some(a=>a.march.origin===rally.id&&a.march.destination===target.id),'前线已有足够兵粮时可以直接开战');
  assert.equal(s.supplyTransports.length,0);
}
{
  const {s,rally,target,context}=fixture();
  target.troops=900;
  for(let n=0;n<50&&!s.supplyTransports.length&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  assert(s.supplyTransports.some(t=>t.destination===rally.id&&t.grain>0),'正式决策在直攻不足时可以先备粮');
  assert.equal(s.armies.length,0);
}
{
  const {s,donor,rally}=fixture();
  for(const h of s.heroes.filter(h=>h.owner==='shu'&&(h.city===donor.id||h.city===rally.id))){
    h.city=rally.id;
    h.troopLimit=400;
  }
  const plan=E.aiExpeditionPlan(s,rally,450);
  assert(plan.length<=1,'兵力不足以编两支成规模队伍时集中给一队');
  assert(plan[0]?.hero,'有本地武将时由武将领兵');
  rally.troops=850;rally.grain=5500;
  const full=E.aiExpeditionPlan(s,rally,450);
  assert.deepEqual(full.map(a=>a.troops),[400]);
}
{
  const {s,rally,target,context}=fixture();
  rally.grain=9000;target.troops=600;
  const hero=s.heroes.find(h=>h.owner==='shu'&&h.city===rally.id);
  hero.troopLimit=400;
  for(const commander of [hero.id,null]){
    assert(E.send(s,rally.id,target.id,150.00001/rally.troops,commander));
    s.armies.at(-1).operation={rally:rally.id,target:target.id,startedAt:s.time,phase:'gather'};
  }
  rally.troops=550;
  context.defended=true;
  const oldArmies=[...s.armies],oldTroops=rally.troops,oldGrain=rally.grain;
  aiExpedition(s,'shu',context);
  assert.deepEqual(s.armies,oldArmies,'有空间补员时沿用原有两队');
  assert.equal(oldArmies[0].troops,400,'优先补满带将队');
  assert(oldArmies[1].troops>150&&oldArmies[1].troops<=400,'仍缺兵时再补无将队');
  assert.equal(oldTroops-rally.troops,oldArmies.reduce((n,a)=>n+a.troops,0)-300);
  assert(rally.grain<oldGrain,'补员支付新兵行军粮');
  aiExpedition(s,'shu',context);
  assert.deepEqual(s.armies,oldArmies,'已有兵力达到战役门槛时不会再发一队');
}
{
  const {s,donor,rally,target,context}=fixture();
  rally.grain=9000;target.troops=550;
  const hero=s.heroes.find(h=>h.owner==='shu'&&h.city===rally.id);
  hero.troopLimit=400;
  for(const commander of [hero.id,null]){
    assert(E.send(s,rally.id,target.id,150.00001/rally.troops,commander));
    s.armies.at(-1).operation={rally:rally.id,target:target.id,startedAt:s.time,phase:'gather'};
  }
  rally.troops=0;
  context.defended=true;
  aiExpedition(s,'shu',context);
  assert.equal(s.armies.length,2,'现有队伍容量足够时优先运补');
  assert(s.supplyTransports.some(t=>t.origin===donor.id&&t.destination===rally.id&&t.troops>0));
  aiExpedition(s,'shu',context);
  assert.equal(s.supplyTransports.length,1,'运补在途时不重复编队或发车');
  E.advanceSupplyTransports(s,1000);
  aiExpedition(s,'shu',context);
  assert.equal(s.armies.length,2);
  assert(s.armies.reduce((n,a)=>n+a.troops,0)>=E.aiProjectedAttackRequirement(s,'shu',target));
}
{
  const {s,donor,rally,target,context}=fixture();
  for(const h of s.heroes.filter(h=>h.owner==='shu'))h.city='wudu';
  donor.troops=0;
  rally.troops=850;rally.grain=5500;
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  const force=s.armies.filter(a=>a.operation?.target===target.id);
  assert.equal(force.length,1,'缺将时仍能派一支足额无将队');
  assert.equal(force[0].hero,null);
  assert.equal(force[0].troops,400);
}
{
  const {s,rally,target}=fixture();
  const leader=s.heroes.find(h=>h.owner==='shu'&&h.city===rally.id);
  for(const h of s.heroes.filter(h=>h.owner==='shu'&&h!==leader))h.city='wudu';
  leader.troopLimit=400;
  rally.troops=1150;rally.grain=8000;
  assert.deepEqual(E.aiExpeditionPlan(s,rally,800,target.id).map(a=>[a.hero,a.troops]),
    [[leader.id,400],[null,400]],'可用主将带满，剩余兵力足够时再编一支无将队');
}
for(const size of [175,200,210]){
  const {s,donor,rally,target,context}=fixture();
  donor.troops=0;
  const total=2*size;
  rally.troops=Math.ceil(total/.7);rally.grain=8000;target.troops=Math.round(size*1.475);
  const leaders=s.heroes.filter(h=>h.owner==='shu'&&['liuyin','huoyi'].includes(h.id));
  assert.equal(leaders.length,2);
  for(const h of s.heroes.filter(h=>h.owner==='shu'))h.city='wudu';
  for(const h of leaders)Object.assign(h,{city:rally.id,troopLimit:400,command:90,might:90,intelligence:90});
  const compact=E.aiExpeditionPlan(s,rally,total,target.id,null,size-20);
  assert.deepEqual(compact.map(a=>a.troops),[Math.min(total,400)],'一个大队可完成任务时保留集中编队');
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  const columns=s.armies.filter(a=>a.operation?.target===target.id);
  assert.deepEqual(columns.map(a=>a.troops),[size,size],'两名合适主将按可用兵力编队并实际出征');
  assert.deepEqual(columns.map(a=>a.hero).sort(),leaders.map(h=>h.id).sort());
  for(const a of columns)a.troops=150;
  aiExpedition(s,'shu');
  assert.equal(s.armies.length,2,'两支既有带将队优先一起补员');
  assert(columns.every(a=>a.troops>150));
  assert(Math.abs(columns[0].troops-columns[1].troops)<=1,'补员按战役缺口分给两位主将');
  assert(columns.every(a=>a.troops<250),'达到进攻需求即停止补员');
}
for(const defenders of [275,550]){
  const {s,donor,rally,target,context}=fixture();
  const nearby=E.city(s,'wudu');
  Object.assign(nearby,{troops:850,grain:8000,money:2000});
  rally.grain=9000;target.troops=defenders;
  const hero=s.heroes.find(h=>h.owner==='shu'&&h.city===rally.id);
  hero.troopLimit=400;
  for(const commander of [hero.id,null]){
    assert(E.send(s,rally.id,target.id,150.00001/rally.troops,commander));
    s.armies.at(-1).operation={rally:rally.id,target:target.id,startedAt:s.time-275,phase:'gather'};
  }
  rally.troops=0;
  const late=E.dispatchSupplyTransport(s,'shu',donor.id,rally.id,0,0,400);
  assert(late.ok&&late.time>25);
  context.defended=true;
  aiExpedition(s,'shu',context);
  const replacement=s.supplyTransports.find(t=>t.id!==late.id);
  assert.equal(replacement?.origin,nearby.id,'来不及的运输队不能挡住前线运补');
  assert.equal(replacement.troops,Math.ceil(E.aiProjectedAttackRequirement(s,'shu',target)-300-1e-9),
    '运兵量按当轮真实缺口，可低于常规出兵规模');
  assert.equal(s.armies.length,2,'使用赶得上的车队为原部队补员');
  E.advanceSupplyTransports(s,20);
  assert(s.supplyTransports.some(t=>t.id===late.id));
  aiExpedition(s,'shu',context);
  assert.equal(s.armies.length,2);
  assert(s.armies.reduce((n,a)=>n+a.troops,0)>=E.aiProjectedAttackRequirement(s,'shu',target));
}
{
  const {s,donor,rally,target,context}=fixture();
  const nearby=E.city(s,'wudu');
  Object.assign(nearby,{troops:900,grain:8000,money:2000});
  rally.troops=0;target.troops=295;
  assert(E.send(s,donor.id,rally.id,400.00001/donor.troops,null,[],null,false,[],target.id));
  const late=s.armies[0];
  late.march.destination=target.id;
  late.march.via=rally.id;
  late.operation={rally:rally.id,target:target.id,startedAt:s.time-275,phase:'gather'};
  assert(late.troops>=E.aiProjectedAttackRequirement(s,'shu',target));
  context.defended=true;
  aiExpedition(s,'shu',context);
  assert.deepEqual(s.armies.slice(1).map(a=>a.march.origin),[nearby.id],
    '赶不及的出征部队不占当轮兵额，由能按时集结的邻军补足');
}
{
  const {s,donor,rally,target,context}=fixture();
  target.owner=null;target.troops=0;donor.troops=0;
  Object.assign(rally,{troops:850,grain:8000});
  assert.equal(E.aiProjectedAttackRequirement(s,'shu',target),0);
  context.defended=true;
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',context);
  assert.equal(s.armies.length,1,'无守军目标仍需要派军占领，并只投入一队');
  const [army]=s.armies;
  assert.equal(army.operation.target,target.id);
  assert(army.troops>=30);
  for(let n=0;n<9;n++)aiExpedition(s,'shu',context);
  assert.equal(s.armies.length,1,'在途部队已满足门槛时不重复发兵');
}
{
  const {s,donor,rally,target,context}=fixture();
  Object.assign(rally,{troops:200,grain:5500});
  target.troops=275;
  context.defended=true;
  const remote=E.aiSafePlan(s,donor,target.id);
  assert(remote.reduce((n,a)=>n+a.troops,0)>=E.aiProjectedAttackRequirement(s,'shu',target),
    '远方已有足够兵粮直攻，不能仅测试打不起时备战');
  const need=E.aiProjectedAttackRequirement(s,'shu',target);
  assert(aiPrepareOffensiveRally(s,'shu',rally,target,need,context,Infinity,true));
  assert.equal(s.armies.length,0,'选择备战分支时向前线运兵');
  assert.equal(s.supplyTransports[0]?.origin,donor.id);
  assert.equal(s.supplyTransports[0]?.destination,rally.id);
  assert(s.supplyTransports[0].troops>0);
  const sent=s.supplyTransports.length;
  for(let n=0;n<3;n++)assert(aiPrepareOffensiveRally(s,'shu',rally,target,need,context,Infinity,true));
  assert.equal(s.armies.length,0,'备战分支在运兵在途时等待');
  assert.equal(s.supplyTransports.length,sent,'在途兵力覆盖缺口后不重复发车');
  E.advanceSupplyTransports(s,300);
  for(let n=0;n<50&&!s.armies.length;n++)aiExpedition(s,'shu',E.aiDecisionContext());
  assert(s.armies.length>0,'入城备战后恢复进攻');
  assert(s.armies.every(a=>a.march.origin===rally.id),'由前线本地重新出征');
  assert(s.armies.every(a=>a.expeditionKm===0),'新远征里程从前线起算');
}
{
  let direct=0,staged=0,local=0;
  for(let seed=1;seed<=64;seed++){
    const {s,rally,target,context}=fixture();
    s.rngState=seed*7919;
    Object.assign(rally,{troops:200,grain:5500});target.troops=275;context.defended=true;
    aiExpedition(s,'shu',context);
    if(s.armies.some(a=>a.operation?.target===target.id))direct++;
    if(s.supplyTransports.some(t=>t.destination===rally.id))staged++;
    const near=fixture();near.s.rngState=seed*7919;
    Object.assign(near.rally,{troops:700,grain:5500});near.target.troops=275;near.context.defended=true;
    aiExpedition(near.s,'shu',near.context);
    if(near.s.armies.some(a=>a.operation?.target===near.target.id))local++;
  }
  assert(direct>0,'长途直攻保留非零机会，不再强制先运输');
  assert(staged>0,'长途降权让出的机会可以选择运输备战');
  assert(local>direct,'同组种子下，本地备足兵力比依赖长途部队更容易直接进攻');
}
console.log('PASS 九伐 AI 编队、运输、集结补员、无将备选、到阵时限、前线备战与空城出兵');
