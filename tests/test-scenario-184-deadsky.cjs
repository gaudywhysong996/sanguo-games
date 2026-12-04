const assert=require('node:assert/strict'),E=require('../src/engine.js'),G=require('../src/scenario-war.js'),C=require('../src/technologies.js'),S190=require('../src/scenario-190.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const near=(a,b,msg)=>assert(Math.abs(a-b)<1e-7,msg||`${a} != ${b}`),copy=s=>JSON.parse(JSON.stringify(s));
function world(id='张角'){const s=G.create(id),w=s.war,c=G.city(s,'nanpi');c.troops=0;c.grain=1000;c.money=1000;c.publicSupport=100;c.governor=null;return {s,w,c};}
function without(w){const off=copy(w);off.research['张角'].completed=off.research['张角'].completed.filter(id=>id!=='yt_deadSky');delete off.research['张角'].eventAt;return off;}

test('目录：苍天已死是开局功业，380秒窗口带征兵、产粮、税收、普攻与攻下补发数值',()=>{
  const t=C.find('yt_deadSky');
  assert.equal(t.profile,'yellowTurbans');assert.equal(t.acquisition,'event');assert.equal(t.implementation,'runtime');
  assert.equal(t.trigger.type,'scenarioStart');assert.equal(t.trigger.once,true);
  assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.windowEffects,{duration:380,effects:{recruit:1.2,grain:1.7,money:.4,attack:.5},captureAttack:.05,captureDuration:15,captureSupport:40,captureDurability:30});
  assert.deepEqual(t.effects,{targetBias:{city:'chenliu',weight:1.5,duration:380}},'窗口内陈留进攻权重×1.5');
  assert(Object.values(C.factionTrees190).every(tree=>!tree.some(x=>x.id==='yt_deadSky')),'190各势力树不含该功业');
  assert(!C.treeFor('hanCourt','yellow-turbans-184').some(x=>x.id==='yt_deadSky'),'其他势力树不含该功业');
});

test('开局自动完成并记录时间，读档幂等且不可研究',()=>{
  const {s,w}=world(),r=w.research['张角'];
  assert.deepEqual(r.completed,['yt_deadSky']);assert.equal(r.eventAt.yt_deadSky,0);assert.equal(w.time,0);
  assert.equal(r.active,null);
  assert(w.logs.some(row=>row.text.includes('苍天已死')),'开局军情提示功业达成');
  assert.equal(E.researchQuote(w,'张角','yt_deadSky','nanpi').reason,'功业须在战斗中达成');
  assert.deepEqual(E.validate(copy(w)),w);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('窗口内征兵+120%、产粮+170%、税收+40%、普攻+50%，到期同时消失',()=>{
  const {w,c}=world(),off=without(w),oc=off.cities.find(x=>x.id==='nanpi');
  near(E.recruitmentRate(w,c),E.recruitmentRate(off,oc)*2.2);
  near(E.grainProduction(w,c),E.grainProduction(off,oc)*2.7);
  near(E.moneyProduction(w,c),E.moneyProduction(off,oc)*1.4);
  near(E.technologyBonus(w,'张角','attack'),.5);
  assert(E.recruitmentRate(w,c)>0&&E.grainProduction(w,c)>0&&E.moneyProduction(w,c)>0);
  w.time=379;off.time=379;
  near(E.recruitmentRate(w,c),E.recruitmentRate(off,oc)*2.2);
  near(E.technologyBonus(w,'张角','attack'),.5);
  w.time=380;off.time=380;
  near(E.recruitmentRate(w,c),E.recruitmentRate(off,oc));
  near(E.grainProduction(w,c),E.grainProduction(off,oc));
  near(E.moneyProduction(w,c),E.moneyProduction(off,oc));
  assert.equal(E.technologyBonus(w,'张角','attack'),0,'到期普攻加成消失');
  w.time=0;
  assert(w.research['张角'].completed.includes('yt_deadSky'),'到期不撤销已完成功业');
});

test('窗口内每攻下一座新城：普攻+5%、窗口+15秒、补40民心与30耐久，同城重复不加',()=>{
  const w=G.create('张角').war,ji=E.city(w,'ji');
  ji.troops=1;ji.durability=100;ji.governor=null;
  assert(E.send(w,'nanpi','ji',.3,'zhangjiao'),'应从南皮出兵济');
  for(let i=0;i<800&&ji.owner!=='张角';i++){ji.durability=1;ji.publicSupport=1;E.tick(w,.25);}
  assert.equal(E.city(w,'ji').owner,'张角');
  assert.deepEqual(w.research['张角'].ytDeadSkyCities,['ji']);
  const relief=w.logs.filter(row=>row.text.includes('苍天已死生效'));
  assert.equal(relief.length,1,'首次攻下补发一次');
  assert(relief[0].text.includes('民心+40')&&relief[0].text.includes('耐久+30'),relief[0].text);
  assert(ji.publicSupport>=40&&ji.publicSupport<41,`民心应补至约40：${ji.publicSupport}`);
  near(E.technologyBonus(w,'张角','attack'),.55);
  near(E.technologyBonus(w,'张角','recruit'),1.2);
  assert.deepEqual(w.targetBias?.['张角']?.chenliu,{weight:1.5,until:395},'攻下新城把陈留权重期限推到新的窗口末端');
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1.5);
  ji.owner='刘焉';ji.troops=1;ji.durability=100;ji.governor=null;
  const hero=w.heroes.find(h=>h.city==='nanpi'&&h.owner==='张角'&&!h.army&&!h.transfer);
  assert(hero&&E.send(w,'nanpi','ji',.2,hero.id),'应能再次攻打同一座城');
  for(let i=0;i<800&&ji.owner!=='张角';i++){ji.durability=1;ji.publicSupport=1;E.tick(w,.25);}
  assert.equal(E.city(w,'ji').owner,'张角');
  assert.deepEqual(w.research['张角'].ytDeadSkyCities,['ji'],'同一座城重复占领不重复计数');
  assert.equal(w.logs.filter(row=>row.text.includes('苍天已死生效')).length,1,'同一座城不重复补发民心耐久');
  near(E.technologyBonus(w,'张角','attack'),.55);
  assert.deepEqual(w.targetBias?.['张角']?.chenliu,{weight:1.5,until:395},'同一座城重复占领不重复延长期限');
  w.time=394;
  near(E.technologyBonus(w,'张角','attack'),.55);
  near(E.technologyBonus(w,'张角','recruit'),1.2);
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1.5,'延长后的窗口内陈留权重仍为1.5');
  w.time=395;
  assert.equal(E.technologyBonus(w,'张角','attack'),0,'延长时间到期后普攻清零');
  assert.equal(E.technologyBonus(w,'张角','recruit'),0);
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1,'延长后的窗口到期陈留权重按中性');
  assert.deepEqual(E.validate(copy(w)),w);
  const dup=copy(w);dup.research['张角'].ytDeadSkyCities=['ji','ji'];
  assert.throws(()=>E.validate(dup),/苍天已死攻城记录无效/);
  const ghost=copy(w);ghost.research['张角'].ytDeadSkyCities=['nowhere'];
  assert.throws(()=>E.validate(ghost),/苍天已死攻城记录无效/);
  const orphan=copy(w);orphan.research['张角'].completed=[];delete orphan.research['张角'].eventAt;
  assert.throws(()=>E.validate(orphan),/苍天已死攻城记录无效/);
});

test('窗口到期后攻下的城既不计入名单也不补发民心耐久',()=>{
  const w=G.create('张角').war,ji=E.city(w,'ji');
  w.time=400;
  ji.troops=1;ji.governor=null;
  assert(E.send(w,'nanpi','ji',.3,'zhangjiao'));
  for(let i=0;i<800&&ji.owner!=='张角';i++){ji.durability=1;ji.publicSupport=1;E.tick(w,.25);}
  assert.equal(ji.owner,'张角');
  assert.equal(w.research['张角'].ytDeadSkyCities,undefined,'窗口外不计入名单');
  assert(!w.logs.some(row=>row.text.includes('苍天已死生效')),'窗口外不补发民心耐久');
  assert.equal(E.technologyBonus(w,'张角','attack'),0);
  assert.deepEqual(E.validate(copy(w)),w);
});

test('窗口内对何进进攻意愿翻倍、对其他势力降至6%、无主据点不变',()=>{
  const {w}=world(),base=E.factionPolicy(w,'张角').attackChance;
  near(base,.15+.85*.95);
  const han=w.cities.find(c=>c.owner==='何进'),other=w.cities.find(c=>c.owner==='公孙瓒'),neutral=w.cities.find(c=>!c.owner);
  assert(han&&other&&neutral);
  assert.equal(E.aiOffenseChance(w,'张角',han),Math.min(1,base*2));
  near(E.aiOffenseChance(w,'张角',other),base*.06);
  near(E.aiOffenseChance(w,'张角',neutral),base);
  near(E.aiOffenseChance(w,'张角',null),base);
  near(E.aiOffenseChance(w,'何进',han),E.factionPolicy(w,'何进').attackChance,'其他势力不受影响');
  w.time=380;
  near(E.aiOffenseChance(w,'张角',other),base);
  assert.equal(E.aiOffenseChance(w,'张角',han),E.factionPolicy(w,'张角').attackChance);
  w.time=0;
});

test('开局写入陈留进攻权重×1.5，到期按中性计算且不清除字段',()=>{
  const {s,w}=world();
  assert.deepEqual(w.targetBias?.['张角']?.chenliu,{weight:1.5,until:380},'开局写入权重与窗口同一到期点');
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1.5);
  assert.equal(E.aiCityTargetBias(w,'张角','nanpi'),1,'只改陈留，其他城市不变');
  w.time=379;
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1.5);
  w.time=380;
  assert.equal(E.aiCityTargetBias(w,'张角','chenliu'),1,'到期按中性计算');
  assert.deepEqual(w.targetBias['张角'].chenliu,{weight:1.5,until:380},'到期保留字段，与虎踞江东同一口径');
  assert.deepEqual(E.validate(copy(w)),w);
  assert.doesNotThrow(()=>G.validate(copy(s)));
  w.time=0;
});

test('何进方向既有1.2目标权重不因窗口改变',()=>{
  const {w}=world(),affinity=to=>2**((50-E.factionAffinity(w,'张角',to))/50);
  near(E.factionAttackWeight(w,'张角','何进'),1.2*affinity('何进'));
  near(E.factionAttackWeight(w,'张角','公孙瓒'),affinity('公孙瓒'));
  assert.equal(E.factionAttackWeight(w,'张角',null),1);
  w.time=150;
  near(E.factionAttackWeight(w,'张角','何进'),1.2*affinity('何进'));
});

test('旁观开局：可行的何进目标不会被高分中立城截掉',()=>{
  const active=G.create(null),inactive=G.create(null);
  for(const game of [active,inactive])game.war.rngState=777;
  inactive.war.research['张角'].completed=inactive.war.research['张角'].completed.filter(id=>id!=='yt_deadSky');
  delete inactive.war.research['张角'].eventAt.yt_deadSky;
  for(let i=0;i<36;i++){G.tick(active,.25);G.tick(inactive,.25);}
  const yellow=game=>game.war.armies.filter(a=>a.owner==='张角'&&a.operation);
  assert(yellow(active).length>0,'功业开启后张角应正常集结派兵');
  assert(yellow(active).some(a=>E.city(active.war,a.operation.target).owner==='何进'),'应对何进建立攻势');
  assert(yellow(inactive).length>0,'对照组张角也应正常出兵');
  assert(yellow(inactive).every(a=>E.city(inactive.war,a.operation.target).owner!=='何进'),'对照组此时先取中立城');
  const chenliu=E.city(active.war,'chenliu'),initialTroops=chenliu.troops,initialDurability=chenliu.durability;
  for(let i=0;i<204;i++)G.tick(active,.25);
  assert(chenliu.troops<initialTroops&&chenliu.durability<initialDurability,'黄巾应抵达陈留并与何进守军交战');
  assert.deepEqual(E.validate(copy(active.war)),active.war);
});

test('旧档不追溯补发，190与荆襄不受影响',()=>{
  const {w}=world();
  w.research['张角'].completed=[];delete w.research['张角'].eventAt;w.time=600;
  const legacy=E.validate(copy(w));
  assert.deepEqual(legacy.research['张角'].completed,[]);assert.equal(legacy.research['张角'].eventAt,undefined);
  E.tick(legacy,1);
  assert.deepEqual(legacy.research['张角'].completed,[]);
  const w190=G.forScenario(S190).create('董卓').war;
  assert.deepEqual(w190.research['董卓'].completed,[]);
  assert(!E.factionTechnologies(w190,'董卓').some(t=>t.id==='yt_deadSky'));
  const jx=E.createGame();
  assert.deepEqual(jx.research.shu.completed,[]);assert.equal(jx.research.shu.eventAt,undefined);
});

console.log(`${passed}/10 苍天已死 tests passed`);
