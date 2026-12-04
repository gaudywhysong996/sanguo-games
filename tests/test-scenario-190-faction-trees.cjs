const assert=require('node:assert/strict'),C=require('../src/technologies.js'),E=require('../src/engine.js'),S190=require('../src/scenario-190.js'),S184=require('../src/scenario-184.js'),War=require('../src/scenario-war.js'),{createHarness}=require('./test-world-map.cjs');
const G190=War.forScenario(S190),G184=War.forScenario(S184),copy=s=>JSON.parse(JSON.stringify(s));
const city=(w,id)=>w.cities.find(c=>c.id===id);

// 董卓（原 test-scenario-190-faction-tech.cjs）
function testDongzhuo(){
  const take=(w,ids,owner)=>{for(const id of ids){const c=w.cities.find(c=>c.id===id);assert(c,id);c.owner=owner;c.governor=null;}};

  // 190 owns a physical copy of the Liangzhou tree; 184 keeps its own entries.
  const tree190=C.factionTrees190.liangzhou,tree184=C.factionTrees.liangzhou;
  assert.equal(tree190.length,9);assert.equal(tree184.length,9);
  assert.equal(tree190.filter(t=>t.acquisition==='event').length,3);
  assert.equal(tree190.filter(t=>t.acquisition==='event').map(t=>t.id).join(','),'dz_defendCapital,dz_breakCoalition,dz_swallowEast');
  for(const id of ['dz_capital','dz_guard','dz_relief','dz_ambition'])assert(!tree190.some(t=>t.id===id),id);
  for(const id of ['dz_xijing','dz_defendCapital','dz_breakCoalition','dz_swallowEast'])assert(!tree184.some(t=>t.id===id),id);
  assert.equal(tree190[0].profile,'liangzhou');
  assert.equal(C.treeInfoFor('liangzhou','coalition-190').scenarioName,'190年反董卓联盟');
  assert.equal(C.treeInfoFor('liangzhou','yellow-turbans-184').scenarioName,'184年黄巾剧本');
  assert.equal(C.forFaction({technologyProfile:'liangzhou'},'coalition-190').length,C.common.length+9);
  assert.equal(C.forFaction({technologyProfile:'liangzhou'},'yellow-turbans-184').length,C.common.length+9);
  assert.equal(C.forFaction({technologyProfile:'liangzhou'}).length,C.common.length+9);
  assert.equal(C.treeFor('xiliang','coalition-190'),C.factionTrees190.xiliang);
  assert.notEqual(C.treeFor('xiliang','coalition-190'),C.factionTrees.xiliang);
  assert.equal(C.treeFor('youzhou','coalition-190'),C.factionTrees190.youzhou);
  assert.notEqual(C.treeFor('youzhou','coalition-190'),C.factionTrees.youzhou);

  const s=G190.create('董卓'),w=s.war;
  const ids=E.factionTechnologies(w,'董卓').map(t=>t.id);
  assert.equal(ids.length,C.common.length+9);
  for(const id of ['dz_xijing','dz_defendCapital','dz_breakCoalition','dz_swallowEast'])assert(ids.includes(id),id);
  for(const id of ['dz_capital','dz_guard','dz_relief','han_capitalDefense','yt_heaven'])assert(!ids.includes(id),id);
  assert.deepEqual(E.factionTechnologies(w,'董卓').filter(t=>t.acquisition==='event').map(t=>t.name),['京师却敌','关东破盟','并吞关东']);

  // Copied research keeps its id, so old 190 progress and unit unlocks still resolve.
  const r=w.research['董卓'];
  for(const id of ['dz_allies','dz_bears','dz_charge','dz_rewards','dz_stores','dz_xijing'])assert(!r.completed.includes(id));
  assert(!E.startResearch(w,'董卓','dz_capital','luoyang').ok);
  const chain=id=>{const t=C.find(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};
  chain('works');
  assert(!E.researchQuote(w,'董卓','dz_xijing','luoyang').ok===false);
  const q=E.researchQuote(w,'董卓','dz_xijing','luoyang');assert.equal(q.cost,640);assert.equal(q.moneyCost,280);assert.equal(q.duration,120);
  const start=E.startResearch(w,'董卓','dz_xijing','luoyang');assert(start.ok);assert.equal(r.active.id,'dz_xijing');assert.equal(r.active.readyAt,120);
  G190.validate(s);
  const round=JSON.parse(JSON.stringify(s));G190.validate(round);assert.equal(round.war.research['董卓'].active.id,'dz_xijing');

  // 厚赏养士的普攻+10%标记同样作用于190（两棵树都有这条研究，剧本不剔除）。
  const s7=G190.create('董卓'),w7=s7.war,r7=w7.research['董卓'];
  const done7=new Set(),add7=id=>{if(done7.has(id))return;const t=C.common.find(x=>x.id===id)||C.factionTrees190.liangzhou.find(x=>x.id===id);assert(t,id);t.requires.forEach(add7);done7.add(id);};
  add7('dz_rewards');
  for(const id of done7)if(!r7.completed.includes(id))r7.completed.push(id);
  city(w7,'changan').troops=2000;
  assert(E.send(w7,'changan','luoyang',.3,null),'190 董卓应能从长安出兵');
  assert.equal(w7.armies.at(-1).dzRewardAttack,true,'190 新出征部队同样带厚赏养士标记');
  G190.validate(s7);
  assert.equal(w7.armies.at(-1).dzRewardAttack,true,'190 读档不剔除厚赏养士标记');

  // 并吞关东: eight ordinary cities, passes excluded, one-off window of recruit and attack.
  // Dong Zhuo starts with Luoyang, Changan, Anding and Tianshui (four ordinary cities; passes excluded).
  const s2=G190.create('董卓'),w2=s2.war;
  take(w2,['xiaopei','guangling','xiangyang'],'董卓');
  G190.tick(s2,0.001);
  assert(!w2.research['董卓'].completed.includes('dz_swallowEast'));
  take(w2,['wan'],'董卓');
  G190.tick(s2,0.001);
  const r2=w2.research['董卓'];
  assert(r2.completed.includes('dz_swallowEast'));assert.equal(r2.eventAt.dz_swallowEast,0.002);
  assert.equal(Math.round(E.technologyBonus(w2,'董卓','attack')*100),3);
  assert.equal(Math.round(E.technologyBonus(w2,'董卓','recruit')*100),10);
  G190.validate(s2);
  w2.time=1300;assert.equal(E.technologyBonus(w2,'董卓','attack'),0);assert.equal(E.technologyBonus(w2,'董卓','recruit'),0);

  // 关东破盟: eliminating a coalition faction grants 800 money, priority to Luoyang.
  const s3=G190.create('董卓'),w3=s3.war;
  take(w3,['luoyang'],'董卓');
  const luoyang=w3.cities.find(c=>c.id==='luoyang');luoyang.money=0;
  for(const c of w3.cities)if(c.owner==='士燮'){c.owner=null;c.governor=null;}
  const moneyBefore=E.factionMoney(w3,'董卓');
  G190.tick(s3,0.001);
  const r3=w3.research['董卓'];
  assert(r3.completed.includes('dz_breakCoalition'));assert.equal(r3.eventAt.dz_breakCoalition,0.001);
  assert.equal(Math.round(E.factionMoney(w3,'董卓')-moneyBefore),800);assert(Math.abs(luoyang.money-800)<1,'洛阳未优先入账');
  assert.equal(Math.round(E.technologyBonus(w3,'董卓','recruit')*100),10);
  assert.equal(Math.round(E.technologyBonus(w3,'董卓','supportRecovery')*100),10);
  G190.validate(s3);

  // 京师却敌: a 350-strong coalition siege on Luoyang is repelled with the city intact.
  // Low public support keeps the defender from sallying out to break the column on the road.
  const s4=G190.create('袁术'),w4=s4.war;
  w4.cities.find(c=>c.id==='luoyang').publicSupport=0;
  w4.heroes.find(h=>h.id==='lvbu').city='changan';
  Object.assign(city(w4,'hulao'),{owner:'袁术',governor:null,troops:1400,grain:5000,money:1000});
  w4.heroes.find(h=>h.id==='yuanshu').city='hulao';
  assert(E.send(w4,'hulao','luoyang',0.4,'yuanshu'));
  let repelled=false;
  for(let i=0;i<150&&!w4.research['董卓'].completed.includes('dz_defendCapital');i++){G190.tick(s4,1);}
  repelled=w4.research['董卓'].completed.includes('dz_defendCapital');
  assert(repelled,'京师却敌未触发');
  assert.equal(w4.cities.find(c=>c.id==='luoyang').owner,'董卓');
  assert(w4.cities.find(c=>c.id==='luoyang').troops>0);
  assert(!w4.armies.some(a=>a.owner==='袁术'));
  const at=w4.research['董卓'].eventAt.dz_defendCapital;assert(Number.isFinite(at));assert(at>0&&at<=w4.time);
  assert.equal(Math.round(E.technologyBonus(w4,'董卓','repair')*100),15);
  assert.equal(Math.round(E.technologyBonus(w4,'董卓','recruit')*100),10);
  G190.validate(s4);

  // Legacy 190 saves may carry 184 event completions and counters; validate drops only those.
  const s5=G190.create('董卓'),w5=s5.war,r5=w5.research['董卓'];
  r5.completed.push('dz_capital','han_capitalDefense','dz_swallowEast','mt_guanlong');
  r5.dzCapitalAt=0;r5.hanCapitalAt=0;r5.dzGuardSince=0;r5.eventAt={dz_capital:0,dz_swallowEast:0};
  G190.validate(s5);
  assert.deepEqual(r5.completed,['dz_swallowEast']);assert.equal(r5.dzCapitalAt,undefined);assert.equal(r5.hanCapitalAt,undefined);assert.equal(r5.dzGuardSince,undefined);
  assert.deepEqual(r5.eventAt,{dz_swallowEast:0});
  const saved=JSON.parse(JSON.stringify(s5));G190.validate(saved);assert.deepEqual(saved.war.research['董卓'].completed,['dz_swallowEast']);
  // 西军入援的随队普攻标记同属184，190 旧档里的标记只剔除、不报错。
  assert(E.send(w5,'changan','luoyang',.4,null));
  w5.armies.at(-1).dzReliefAttack=true;
  G190.validate(s5);
  assert.equal(w5.armies.at(-1).dzReliefAttack,undefined,'190 剔除西军入援标记');
  r5.completed.push('han_capitalDefense');r5.eventAt={han_capitalDefense:0};
  assert.throws(()=>G190.validate(s5),/功业时间记录无效/);

  // 184 Dong Zhuo must not receive the 190 achievements.
  const s6=G184.create('董卓'),w6=s6.war;
  assert.equal(E.factionTechnologies(w6,'董卓').length,C.common.length+9);
  for(const id of ['dz_xijing','dz_defendCapital','dz_breakCoalition','dz_swallowEast'])assert(!E.factionTechnologies(w6,'董卓').some(t=>t.id===id),id);
  take(w6,['wan','runan','xiaopei','guangling','xiangyang','jiangling'],'董卓');
  G184.tick(s6,0.001);
  assert(!w6.research['董卓'].completed.includes('dz_swallowEast'));
  assert(w6.research['董卓'].completed.includes('dz_guard')===false);

  // Shared preview renders the 190 tree and never mutates the demo save.
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S190,'董卓'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const t of tree190)assert(html.includes(t.name),t.name);
  assert(html.includes('190年反董卓联盟'));assert(html.includes('专属研究')||html.includes('功业解锁'));
  for(const name of ['黄旗入洛','入主京师','收编禁军','西军入援'])assert(!html.includes(name),name);
  assert(!html.includes('data-research='));
  h.get('research-close').onclick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  assert(h.openTechnologyPreview(S190,'袁绍'));h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  assert(!h.get('research-tree').innerHTML.includes('京师却敌'));

  console.log('PASS 190董卓专属科技：独立树、6研究3功业、限时窗口、京师却敌、关东破盟、并吞关东、旧档清理与预览隔离');
}

// 公孙瓒（原 test-scenario-190-gongsun-tech.cjs）
function testGongsun(){
  const take=(w,ids,owner)=>{for(const id of ids){const c=city(w,id);assert(c,id);c.owner=owner;c.governor=null;}};
  const step=(w,dt)=>{w.aiClock=-10000;E.tick(w,dt);w.aiClock=0;};
  const unlock=(w,ids)=>{const r=w.research['公孙瓒'],chain=id=>{const t=C.find(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};for(const id of ids)chain(id);};
  const unlockAny=(w,ids,owner)=>{const r=w.research[owner],chain=id=>{const t=C.find(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};for(const id of ids)chain(id);};
  function fieldArmy(w,{own=320,enemy=400,whiteHorse=150}={}){
    city(w,'xiangping').owner='董卓';city(w,'xiangping').governor=null;
    city(w,'beiping').troops=Math.max(city(w,'beiping').troops,800);
    assert(E.send(w,'beiping','xiangping',.5,'gongsunzan',[],{cavalry:0,archers:0,shields:0,whiteHorse}));
    const a=w.armies.at(-1);a.troops=own;a.progress=.5;
    const b=copy(a);Object.assign(b,{id:'enemy',owner:'董卓',hero:null,deputies:[],troops:enemy,from:a.to,to:a.from,progress:.5,morale:100,fighting:false});
    delete b.march;delete b.eventWatch;delete b.whiteHorseEncounter;delete b.effectBattle;delete b.statuses;delete b.fieldTarget;delete b.banner;
    for(const k of ['cavalry','archers','shields','xiliangCavalry','bingzhouVeterans','whiteHorse','yellowFollowers','flyingBears','imperialGuards','veterans','elites','wounded','woundedCavalry','woundedArchers','woundedShields','woundedXiliangCavalry','woundedBingzhouVeterans','woundedWhiteHorse','woundedYellowFollowers','woundedFlyingBears','woundedImperialGuards'])b[k]=0;
    w.armies.push(b);
    for(let i=0;i<200&&b.troops>0&&a.troops>0;i++){w.aiClock=0;E.tick(w,1);}
    w.aiClock=0;return {a,b};
  }

  // The 190 Gongsun tree is a physical copy; the 184 tree keeps its own entries.
  const tree190=C.factionTrees190.youzhou,tree184=C.factionTrees.youzhou;
  assert.equal(tree190.length,10);assert.equal(tree184.length,10);
  assert.equal(tree190.filter(t=>t.acquisition==='event').length,4);
  assert.equal(tree190.filter(t=>t.acquisition==='event').map(t=>t.id).join(','),'gs_hezhong,gs_breakLine,gs_holdNorth,gs_hebei');
  for(const id of ['gs_frontier','gs_breakSiege','gs_south','gs_shoubian','gs_guardCapital'])assert(!tree190.some(t=>t.id===id),id);
  for(const id of ['gs_strikers','gs_hezhong','gs_breakLine','gs_holdNorth','gs_hebei'])assert(!tree184.some(t=>t.id===id),id);
  assert(tree190.every(t=>t.profile==='youzhou'));
  assert.equal(C.treeInfoFor('youzhou','coalition-190').factionName,'公孙瓒');
  assert.equal(C.treeInfoFor('youzhou','coalition-190').scenarioName,'190年反董卓联盟');
  assert.equal(C.treeInfoFor('youzhou','yellow-turbans-184').scenarioName,'184年黄巾剧本');
  assert.equal(C.forFaction({technologyProfile:'youzhou'},'coalition-190').length,C.common.length+10);
  assert.equal(C.forFaction({technologyProfile:'youzhou'},'yellow-turbans-184').length,C.common.length+10);
  assert.equal(C.forFaction({technologyProfile:'youzhou'}).length,C.common.length+10);
  assert.equal(C.treeFor('youzhou','coalition-190'),tree190);
  assert.notEqual(C.treeFor('youzhou','coalition-190'),tree184);

  const s=G190.create('公孙瓒'),w=s.war;
  const ids=E.factionTechnologies(w,'公孙瓒').map(t=>t.id);
  assert.equal(ids.length,C.common.length+10);
  for(const id of ['gs_strikers','gs_hezhong','gs_breakLine','gs_holdNorth','gs_hebei'])assert(ids.includes(id),id);
  for(const id of ['gs_frontier','gs_breakSiege','gs_south','gs_shoubian'])assert(!ids.includes(id),id);
  assert.deepEqual(E.factionTechnologies(w,'公孙瓒').filter(t=>t.acquisition==='event').map(t=>t.name),['幽州合众','白马破阵','燕北守成','河北一统']);

  // Copied research keeps its id, so old 190 progress and the white-horse unlock still resolve.
  const r=w.research['公孙瓒'];
  for(const id of ['gs_pastures','gs_whiteHorse','gs_archery','gs_relief','gs_supply','gs_strikers'])assert(!r.completed.includes(id));
  assert(!E.researchQuote(w,'公孙瓒','gs_strikers','beiping').ok);
  assert(!E.researchQuote(w,'公孙瓒','gs_hezhong','beiping').ok);
  unlock(w,['gs_whiteHorse','training']);
  const q=E.researchQuote(w,'公孙瓒','gs_strikers','beiping');assert.equal(q.cost,900);assert.equal(q.moneyCost,700);assert.equal(q.duration,150);
  assert(E.startResearch(w,'公孙瓒','gs_strikers','beiping').ok);assert.equal(r.active.id,'gs_strikers');assert.equal(r.active.readyAt,150);
  G190.validate(s);
  const round=copy(s);G190.validate(round);assert.equal(round.war.research['公孙瓒'].active.id,'gs_strikers');

  // 幽州突骑 rewrites the white-horse speed and charge multipliers and trims march fees.
  const wq=G190.create('公孙瓒').war;
  unlock(wq,['gs_whiteHorse']);
  const white={owner:'公孙瓒',troops:400,whiteHorse:400};
  assert.equal(Math.round(E.attachmentEffects(white,{terrainId:'plain'},wq).speed*100),150);
  assert.equal(Math.round(E.attachmentEffects(white,{terrainId:'plain'},wq).charge*100),120);
  unlock(wq,['gs_strikers']);
  assert.equal(Math.round(E.attachmentEffects(white,{terrainId:'plain'},wq).speed*100),160);
  assert.equal(Math.round(E.attachmentEffects(white,{terrainId:'plain'},wq).charge*100),125);
  assert.equal(Math.round(E.attachmentEffects(white,{terrainId:'mountain'},wq).speed*100),100);
  assert.equal(Math.round(E.technologyBonus(wq,'公孙瓒','marchMoney')*100),5);

  // 幽州合众: Beiping, Ji and Jinyang; a 1200s window of recruit and support recovery.
  const s2=G190.create('公孙瓒'),w2=s2.war;
  city(w2,'ji').owner='袁绍';city(w2,'ji').governor=null;
  take(w2,['jinyang'],'公孙瓒');
  G190.tick(s2,0.001);
  assert(!w2.research['公孙瓒'].completed.includes('gs_hezhong'));
  take(w2,['ji'],'公孙瓒');
  G190.tick(s2,0.001);
  const r2=w2.research['公孙瓒'];
  assert(r2.completed.includes('gs_hezhong'));assert(Number.isFinite(r2.eventAt.gs_hezhong));
  assert.equal(Math.round(E.technologyBonus(w2,'公孙瓒','recruit')*100),10);
  assert.equal(Math.round(E.technologyBonus(w2,'公孙瓒','supportRecovery')*100),10);
  G190.validate(s2);
  w2.time=r2.eventAt.gs_hezhong+1200;
  assert.equal(E.technologyBonus(w2,'公孙瓒','recruit'),0);assert.equal(E.technologyBonus(w2,'公孙瓒','supportRecovery'),0);

  // 白马破阵: 150 white horses, own troops at most 85% of the enemy, field victory.
  const s3=G190.create('公孙瓒'),w3=s3.war;w3.armies=[];w3.aiClock=0;w3.rngState=987654321;
  unlock(w3,['gs_whiteHorse']);
  const control=G190.create('公孙瓒'),cw=control.war;cw.armies=[];cw.aiClock=0;cw.rngState=987654321;
  unlock(cw,['gs_whiteHorse']);cw.research['公孙瓒'].completed.push('gs_breakLine');
  const {a:win}=fieldArmy(w3,{own:320,enemy:400,whiteHorse:150});
  const {a:plain}=fieldArmy(cw,{own:320,enemy:400,whiteHorse:150});
  const r3=w3.research['公孙瓒'];
  assert(win.troops>0,'白马破阵测试未能获胜');
  assert(r3.completed.includes('gs_breakLine'));assert(Number.isFinite(r3.eventAt.gs_breakLine));
  assert.equal(win.morale,Math.min(110,plain.morale+15));
  assert.equal(Math.round(E.technologyBonus(w3,'公孙瓒','attack')*100),3);
  G190.validate(s3);
  w3.time=r3.eventAt.gs_breakLine+600;assert.equal(E.technologyBonus(w3,'公孙瓒','attack'),0);
  const even=G190.create('公孙瓒'),ew=even.war;ew.armies=[];ew.aiClock=0;
  unlock(ew,['gs_whiteHorse']);
  fieldArmy(ew,{own:400,enemy:400,whiteHorse:150});
  assert(!ew.research['公孙瓒'].completed.includes('gs_breakLine'));
  const light=G190.create('公孙瓒'),lw=light.war;lw.armies=[];lw.aiClock=0;
  unlock(lw,['gs_whiteHorse']);
  fieldArmy(lw,{own:320,enemy:450,whiteHorse:100});
  assert(!lw.research['公孙瓒'].completed.includes('gs_breakLine'));

  // 燕北守成: a 350-strong siege on Beiping is repelled with the city intact.
  const s4=G190.create('董卓'),w4=s4.war;
  city(w4,'ji').owner='董卓';city(w4,'ji').governor=null;city(w4,'ji').troops=700;
  for(const h of w4.heroes)if(h.city==='ji'&&h.owner==='公孙瓒')h.city='beiping';
  w4.heroes.find(h=>h.id==='gaoshun').city='ji';
  city(w4,'beiping').publicSupport=0;
  assert(E.send(w4,'ji','beiping',.5,'gaoshun'));
  for(let i=0;i<150&&!w4.research['公孙瓒'].completed.includes('gs_holdNorth');i++)step(w4,1);
  assert(w4.research['公孙瓒'].completed.includes('gs_holdNorth'),'燕北守成未触发');
  assert.equal(city(w4,'beiping').owner,'公孙瓒');
  assert(city(w4,'beiping').troops>0);
  assert(!w4.armies.some(a=>a.owner==='董卓'));
  const at4=w4.research['公孙瓒'].eventAt.gs_holdNorth;assert(Number.isFinite(at4));assert(at4>0&&at4<=w4.time);
  assert.equal(Math.round(E.technologyBonus(w4,'公孙瓒','wear')*100),10);
  assert.equal(Math.round(E.technologyBonus(w4,'公孙瓒','repair')*100),10);
  G190.validate(s4);
  const thinSiege=G190.create('董卓'),tw=thinSiege.war;
  city(tw,'ji').owner='董卓';city(tw,'ji').governor=null;city(tw,'ji').troops=700;
  for(const h of tw.heroes)if(h.city==='ji'&&h.owner==='公孙瓒')h.city='beiping';
  tw.heroes.find(h=>h.id==='gaoshun').city='ji';
  city(tw,'beiping').publicSupport=0;
  assert(E.send(tw,'ji','beiping',.35,'gaoshun'));
  for(let i=0;i<150&&tw.armies.some(a=>a.owner==='董卓');i++)step(tw,1);
  assert(!tw.research['公孙瓒'].completed.includes('gs_holdNorth'));

  // 河北一统: Nanpi, Ye and Pingyuan; 800 money into Ye, permanent grain, 1200s recruit.
  const s5=G190.create('公孙瓒'),w5=s5.war;
  take(w5,['nanpi','ye'],'公孙瓒');
  G190.tick(s5,0.001);
  assert(!w5.research['公孙瓒'].completed.includes('gs_hebei'));
  take(w5,['pingyuan'],'公孙瓒');
  const ye=city(w5,'ye');ye.money=0;
  const moneyBefore=E.factionMoney(w5,'公孙瓒'),grainBefore=E.technologyBonus(w5,'公孙瓒','grain');
  G190.tick(s5,0.001);
  const r5=w5.research['公孙瓒'];
  assert(r5.completed.includes('gs_hebei'));assert(Number.isFinite(r5.eventAt.gs_hebei));
  assert.equal(Math.round(E.factionMoney(w5,'公孙瓒')-moneyBefore),800);assert(Math.abs(ye.money-800)<1,'邺城未优先入账');
  assert.equal(Math.round((E.technologyBonus(w5,'公孙瓒','grain')-grainBefore)*100),5);
  assert.equal(Math.round(E.technologyBonus(w5,'公孙瓒','recruit')*100),10);
  G190.validate(s5);
  w5.time=r5.eventAt.gs_hebei+1200;
  assert.equal(E.technologyBonus(w5,'公孙瓒','recruit'),0);
  assert.equal(Math.round((E.technologyBonus(w5,'公孙瓒','grain')-grainBefore)*100),5);

  // Legacy 190 saves may carry 184 event completions and their counters; validate drops only those.
  const s6=G190.create('公孙瓒'),w6=s6.war,r6=w6.research['公孙瓒'];
  r6.completed.push('gs_frontier','gs_breakSiege','gs_south','gs_hezhong');
  r6.youzhouGloryAt=0;r6.gsSouthAt=0;r6.eventAt={gs_south:0,gs_hezhong:0};
  G190.validate(s6);
  assert.deepEqual(r6.completed,['gs_hezhong']);assert.equal(r6.youzhouGloryAt,undefined);assert.equal(r6.gsSouthAt,undefined);
  assert.deepEqual(r6.eventAt,{gs_hezhong:0});
  const saved=copy(s6);G190.validate(saved);assert.deepEqual(saved.war.research['公孙瓒'].completed,['gs_hezhong']);
  r6.completed.push('gs_breakLine');r6.eventAt={gs_hezhong:0};
  assert.throws(()=>G190.validate(s6),/功业时间记录无效/);

  // 184 Gongsun Zan keeps its own tree and never receives the 190 achievements.
  const s7=G184.create('公孙瓒'),w7=s7.war;
  assert.equal(E.factionTechnologies(w7,'公孙瓒').length,C.common.length+10);
  for(const id of ['gs_strikers','gs_hezhong','gs_breakLine','gs_holdNorth','gs_hebei'])assert(!E.factionTechnologies(w7,'公孙瓒').some(t=>t.id===id),id);
  take(w7,['jinyang','nanpi','ye','pingyuan'],'公孙瓒');
  G184.tick(s7,0.001);
  assert(!w7.research['公孙瓒'].completed.includes('gs_hezhong'));
  assert(!w7.research['公孙瓒'].completed.includes('gs_hebei'));

  // Shared preview renders the 190 tree and never mutates the demo save.
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S190,'公孙瓒'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const t of tree190)assert(html.includes(t.name),t.name);
  assert(html.includes('190年反董卓联盟'));
  for(const name of ['白马扬威','白马解围','边骑南下'])assert(!html.includes(name),name);
  assert(!html.includes('data-research='));
  h.get('research-close').onclick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  assert(h.openTechnologyPreview(S190,'袁绍'));h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  assert(!h.get('research-tree').innerHTML.includes('河北一统'));

  console.log('PASS 190公孙瓒专属科技：独立树、6研究4功业、幽州合众、白马破阵、燕北守成、河北一统、旧档清理与预览隔离');
}

// 刘焉（原 test-scenario-190-liuyan-tech.cjs）
function testLiuyan(){
  const take=(w,id,owner)=>{const c=city(w,id);assert(c,id);c.owner=owner;c.governor=null;};
  const step=(w,dt)=>{w.aiClock=-10000;E.tick(w,dt);w.aiClock=0;};
  const tree190=C.factionTrees190.liuyan,tree184=C.factionTrees.liuyan;
  const entry=id=>tree190.find(t=>t.id===id)??C.find(id);
  const unlock=(w,ids,owner='刘焉')=>{const r=w.research[owner],chain=id=>{const t=entry(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};for(const id of ids)chain(id);};

  // The 190 Liu Yan tree is a physical copy; the 184 tree keeps its own entries.
  assert.equal(tree190.length,9);assert.equal(tree184.length,8);
  assert.equal(tree190.filter(t=>t.acquisition==='event').length,3);
  assert.equal(tree190.filter(t=>t.acquisition==='event').map(t=>t.id).join(','),'ly_yizhou,ly_hanzhong,ly_shoucheng');
  for(const id of ['ly_saojing','ly_peace','ly_hold','ly_buildWalls'])assert(!tree190.some(t=>t.id===id),id);
  for(const id of ['ly_yantie','ly_dongzhou','ly_yizhou','ly_hanzhong','ly_shoucheng'])assert(!tree184.some(t=>t.id===id),id);
  assert.equal(tree190.find(t=>t.id==='ly_jizhou').name,'州牧总揽');
  assert.equal(tree190.find(t=>t.id==='ly_hebei').name,'天府积谷');
  assert.equal(tree184.find(t=>t.id==='ly_jizhou').name,'冀州刺史');
  assert.equal(tree184.find(t=>t.id==='ly_hebei').name,'河北积谷');
  assert.deepEqual(tree190.find(t=>t.id==='ly_hebei').requires,['colonies','granary','treasury']);
  assert.deepEqual(tree190.find(t=>t.id==='ly_hebei').effects,{grainCapacity:.2,moneyCapacity:.2});
  assert.deepEqual(tree190.find(t=>t.id==='ly_yantie').requires,['market']);
  assert.deepEqual(tree190.find(t=>t.id==='ly_dongzhou').requires,['ly_jizhou','drillground']);
  assert(tree190.every(t=>t.profile==='liuyan'));
  assert.equal(C.treeInfoFor('liuyan','coalition-190').factionName,'刘焉');
  assert.equal(C.treeInfoFor('liuyan','coalition-190').scenarioName,'190年反董卓联盟');
  assert.equal(C.treeInfoFor('liuyan','yellow-turbans-184').scenarioName,'184年黄巾剧本');
  assert.equal(C.forFaction({technologyProfile:'liuyan'},'coalition-190').length,C.common.length+9);
  assert.equal(C.forFaction({technologyProfile:'liuyan'},'yellow-turbans-184').length,C.common.length+8);
  assert.equal(C.forFaction({technologyProfile:'liuyan'}).length,C.common.length+8);
  assert.equal(C.treeFor('liuyan','coalition-190'),tree190);
  assert.notEqual(C.treeFor('liuyan','coalition-190'),tree184);

  const s=G190.create('刘焉'),w=s.war;
  const ids=E.factionTechnologies(w,'刘焉').map(t=>t.id);
  assert.equal(ids.length,C.common.length+9);
  for(const id of ['ly_yantie','ly_dongzhou','ly_yizhou','ly_hanzhong','ly_shoucheng'])assert(ids.includes(id),id);
  for(const id of ['ly_saojing','ly_peace','ly_hold','ly_buildWalls'])assert(!ids.includes(id),id);
  assert.deepEqual(E.factionTechnologies(w,'刘焉').filter(t=>t.acquisition==='event').map(t=>t.name),['益州全境','汉中归附','据险守境']);

  // Copied research keeps its id, so old 190 in-progress projects still resolve.
  const r=w.research['刘焉'];
  assert(!E.researchQuote(w,'刘焉','ly_dongzhou','chengdu').ok);
  unlock(w,['ly_jizhou','drillground']);
  const q=E.researchQuote(w,'刘焉','ly_dongzhou','chengdu');assert.equal(q.cost,900);assert.equal(q.moneyCost,450);assert.equal(q.duration,150);
  assert(E.startResearch(w,'刘焉','ly_dongzhou','chengdu').ok);assert.equal(r.active.id,'ly_dongzhou');assert.equal(r.active.readyAt,150);
  G190.validate(s);
  const round=copy(s);G190.validate(round);assert.equal(round.war.research['刘焉'].active.id,'ly_dongzhou');

  // Six research projects stack onto the common tree.
  const wb=G190.create('刘焉').war;
  unlock(wb,['ly_zongshi','ly_jizhou','ly_baojing','ly_hebei','ly_yantie','ly_dongzhou']);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','support')*100),30);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','recruit')*100),35);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','money')*100),15);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','grainCapacity')*100),46);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','moneyCapacity')*100),45);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','grain')*100),25);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','wear')*100),18);
  assert.equal(Math.round(E.technologyBonus(wb,'刘焉','repair')*100),15);

  // 天府积谷 raises both storages; it replaces the old 河北积谷 grain bonus.
  const wa=G190.create('刘焉').war;
  unlock(wa,['colonies','granary','treasury']);
  const grainBefore=E.cityGrainCapacity(city(wa,'chengdu'),wa),moneyBefore=E.cityMoneyCapacity(city(wa,'chengdu'),wa);
  unlock(wa,['ly_hebei']);
  assert(Math.abs(E.cityGrainCapacity(city(wa,'chengdu'),wa)-grainBefore*(1.46/1.26))<1e-6);
  assert(Math.abs(E.cityMoneyCapacity(city(wa,'chengdu'),wa)-moneyBefore*(1.45/1.25))<1e-6);

  // 益州全境: seven ordinary cities; passes never count. 1200s recruit and grain.
  const s2=G190.create('刘焉'),w2=s2.war;
  for(const h of w2.heroes)if(h.city==='jiangling'&&h.owner==='刘表')h.city='xiangyang';
  for(const h of w2.heroes)if(h.city==='wan'&&h.owner==='袁术')h.city='runan';
  take(w2,'jiangling','刘焉');G190.tick(s2,0.001);
  assert(!w2.research['刘焉'].completed.includes('ly_yizhou'));
  assert.equal(w2.cities.filter(c=>c.owner==='刘焉'&&!E.isPass(c)).length,6);
  take(w2,'wan','刘焉');G190.tick(s2,0.001);
  const r2=w2.research['刘焉'];
  assert(r2.completed.includes('ly_yizhou'));assert(Number.isFinite(r2.eventAt.ly_yizhou));
  assert.equal(Math.round(E.technologyBonus(w2,'刘焉','recruit')*100),10);
  assert.equal(Math.round(E.technologyBonus(w2,'刘焉','grain')*100),10);
  G190.validate(s2);
  w2.time=r2.eventAt.ly_yizhou+1200;
  assert.equal(E.technologyBonus(w2,'刘焉','recruit'),0);assert.equal(E.technologyBonus(w2,'刘焉','grain'),0);

  // 汉中归附: capture Hanzhong, 800 money into Chengdu first, 1200s research speed.
  const s3=G190.create('刘焉'),w3=s3.war;
  assert(E.allied(w3,'刘焉','张鲁'));
  assert.equal(E.alliance(w3,'张鲁','liuyan').action,'break');
  assert(!E.allied(w3,'刘焉','张鲁'));
  city(w3,'hanzhong').troops=30;city(w3,'hanzhong').durability=20;city(w3,'hanzhong').publicSupport=0;
  city(w3,'chengdu').money=0;city(w3,'jianning').money=0;
  assert(E.send(w3,'baishui','hanzhong',1,null));
  const r3=w3.research['刘焉'];
  let chengduBefore=0,jianningBefore=0,chengduAfter=0,jianningAfter=0;
  for(let i=0;i<300&&!r3.completed.includes('ly_hanzhong');i++){
    chengduBefore=city(w3,'chengdu').money;jianningBefore=city(w3,'jianning').money;
    step(w3,1);
    chengduAfter=city(w3,'chengdu').money;jianningAfter=city(w3,'jianning').money;
  }
  assert(r3.completed.includes('ly_hanzhong'),'汉中归附未触发');
  assert.equal(city(w3,'hanzhong').owner,'刘焉');
  assert(Number.isFinite(r3.eventAt.ly_hanzhong));
  assert(chengduAfter-chengduBefore>=800&&chengduAfter-chengduBefore<805,'银钱未优先入成都');
  assert(jianningAfter-jianningBefore<5,'银钱不应分摊到其他城市');
  assert.equal(Math.round(E.technologyBonus(w3,'刘焉','researchTime')*100),15);
  assert.equal(Math.round(E.technologyBonus(w3,'刘焉','supportRecovery')*100),10);
  const quote=(unlock(w3,['market']),E.researchQuote(w3,'刘焉','ly_yantie','chengdu'));assert.equal(quote.ok,true);assert.equal(quote.duration,102);
  G190.validate(s3);
  const at3=r3.eventAt.ly_hanzhong;
  // Recapturing Hanzhong never awards a second grant or resets the window.
  city(w3,'hanzhong').owner='张鲁';city(w3,'hanzhong').troops=10;city(w3,'hanzhong').durability=20;city(w3,'hanzhong').publicSupport=0;
  city(w3,'baishui').troops=800;
  assert(E.send(w3,'baishui','hanzhong',1,null));
  for(let i=0;i<300&&city(w3,'hanzhong').owner!=='刘焉';i++)step(w3,1);
  assert.equal(city(w3,'hanzhong').owner,'刘焉');
  assert.equal(r3.completed.filter(id=>id==='ly_hanzhong').length,1);
  assert.equal(r3.eventAt.ly_hanzhong,at3);
  w3.time=at3+1200;
  assert.equal(E.technologyBonus(w3,'刘焉','researchTime'),0);assert.equal(E.technologyBonus(w3,'刘焉','supportRecovery'),0);

  // 据险守境: a 300+ siege is broken at Chengdu, then at the Jiange pass.
  const s4=G190.create('刘焉'),w4=s4.war;
  city(w4,'jiangzhou').owner='董卓';city(w4,'jiangzhou').governor=null;city(w4,'jiangzhou').troops=630;
  for(const h of w4.heroes)if(h.city==='jiangzhou'&&h.owner==='刘焉')h.city='chengdu';
  w4.heroes.find(h=>h.id==='gaoshun').city='jiangzhou';
  city(w4,'chengdu').publicSupport=0;
  assert(E.send(w4,'jiangzhou','chengdu',.5,'gaoshun'));
  const r4=w4.research['刘焉'];
  let durBefore=0,durAfter=0;
  for(let i=0;i<300&&!r4.completed.includes('ly_shoucheng');i++){
    durBefore=city(w4,'chengdu').durability;
    step(w4,1);
    durAfter=city(w4,'chengdu').durability;
  }
  assert(r4.completed.includes('ly_shoucheng'),'据险守境未触发');
  assert.equal(city(w4,'chengdu').owner,'刘焉');assert(city(w4,'chengdu').troops>0);
  assert(!w4.armies.some(a=>a.owner==='董卓'));
  assert(durAfter-durBefore>=10,'城防未立即修复15%');
  assert(Number.isFinite(r4.eventAt.ly_shoucheng));
  assert.equal(Math.round(E.technologyBonus(w4,'刘焉','wear')*100),10);
  assert.equal(Math.round(E.technologyBonus(w4,'刘焉','repair')*100),15);
  G190.validate(s4);
  w4.time=r4.eventAt.ly_shoucheng+600;
  assert.equal(E.technologyBonus(w4,'刘焉','wear'),0);assert.equal(E.technologyBonus(w4,'刘焉','repair'),0);

  const s5=G190.create('刘焉'),w5=s5.war;
  city(w5,'zitong').owner='董卓';city(w5,'zitong').governor=null;city(w5,'zitong').troops=700;
  for(const h of w5.heroes)if(h.city==='zitong'&&h.owner==='刘焉')h.city='chengdu';
  w5.heroes.find(h=>h.id==='gaoshun').city='zitong';
  city(w5,'jiange').publicSupport=0;
  assert(E.send(w5,'zitong','jiange',.5,'gaoshun'));
  for(let i=0;i<300&&!w5.research['刘焉'].completed.includes('ly_shoucheng');i++)step(w5,1);
  assert(w5.research['刘焉'].completed.includes('ly_shoucheng'),'关口未计入据险守境');
  assert.equal(city(w5,'jiange').owner,'刘焉');
  G190.validate(s5);

  const thin=G190.create('刘焉'),tw=thin.war;
  city(tw,'jiangzhou').owner='董卓';city(tw,'jiangzhou').governor=null;city(tw,'jiangzhou').troops=700;
  for(const h of tw.heroes)if(h.city==='jiangzhou'&&h.owner==='刘焉')h.city='chengdu';
  tw.heroes.find(h=>h.id==='gaoshun').city='jiangzhou';
  city(tw,'chengdu').publicSupport=0;
  assert(E.send(tw,'jiangzhou','chengdu',.35,'gaoshun'));
  for(let i=0;i<300&&tw.armies.some(a=>a.owner==='董卓');i++)step(tw,1);
  assert(!tw.research['刘焉'].completed.includes('ly_shoucheng'));

  // Legacy 190 saves may carry 184 event completions and counters; validate drops only those.
  const s6=G190.create('刘焉'),w6=s6.war,r6=w6.research['刘焉'];
  unlock(w6,['colonies','granary','treasury']);
  const baseCompleted=[...r6.completed];
  r6.completed.push('ly_saojing','ly_peace','ly_hold','ly_buildWalls');
  r6.liuyanCities=['luoyang','changan'];r6.liuyanReignAt=0;r6.lyHoldAt=0;r6.eventAt={ly_saojing:0};
  r6.active={id:'ly_hebei',city:'chengdu',startedAt:0,readyAt:150};
  G190.validate(s6);
  assert.deepEqual(r6.completed,baseCompleted);
  assert.equal(r6.liuyanCities,undefined);assert.equal(r6.liuyanReignAt,undefined);assert.equal(r6.lyHoldAt,undefined);
  assert.deepEqual(r6.eventAt,{});assert.equal(r6.active.id,'ly_hebei');
  const saved=copy(s6);G190.validate(saved);assert.deepEqual(saved.war.research['刘焉'].completed,baseCompleted);
  assert.equal(saved.war.research['刘焉'].active.id,'ly_hebei');
  r6.completed.push('ly_yizhou');r6.eventAt={};
  assert.throws(()=>G190.validate(s6),/功业时间记录无效/);

  // 184 Liu Yan keeps its own tree and never receives the 190 achievements.
  const s7=G184.create('刘焉'),w7=s7.war;
  assert.equal(E.factionTechnologies(w7,'刘焉').length,C.common.length+8);
  for(const id of ['ly_yantie','ly_dongzhou','ly_yizhou','ly_hanzhong','ly_shoucheng'])assert(!E.factionTechnologies(w7,'刘焉').some(t=>t.id===id),id);
  for(const id of ['luoyang','changan','tianshui','anding','wuwei','hanzhong','chengdu'])if(city(w7,id))take(w7,id,'刘焉');
  G184.tick(s7,0.001);
  assert(!w7.research['刘焉'].completed.includes('ly_yizhou'));

  // Shared preview renders the 190 tree and never mutates the demo save.
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S190,'刘焉'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const t of tree190)assert(html.includes(t.name),t.name);
  assert(html.includes('190年反董卓联盟'));
  for(const name of ['冀州刺史','河北积谷','扫清州境','州境无事','州郡固守'])assert(!html.includes(name),name);
  assert(!html.includes('data-research='));
  h.get('research-close').onclick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  assert(h.openTechnologyPreview(S190,'袁绍'));h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  assert(!h.get('research-tree').innerHTML.includes('益州全境'));

  console.log('PASS 190刘焉专属科技：独立树、6研究3功业、天府积谷、益州全境、汉中归附、据险守境、旧档清理与预览隔离');
}

// 马腾（原 test-scenario-190-mateng-tech.cjs）
function testMateng(){
  const take=(w,ids,owner)=>{for(const id of ids){const c=city(w,id);assert(c,id);c.owner=owner;c.governor=null;}};
  const step=(w,dt)=>{w.aiClock=-10000;E.tick(w,dt);w.aiClock=0;};
  const unlock=(w,ids)=>{const r=w.research['马腾'],chain=id=>{const t=C.find(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};for(const id of ids)chain(id);};
  function fieldArmy(w,{own=320,enemy=450,cavalry=200,xiliangCavalry=0,hero='machao'}={}){
    city(w,'wuwei').troops=Math.max(city(w,'wuwei').troops,800);
    assert(E.send(w,'wuwei','tianshui',.5,hero,[],{cavalry,xiliangCavalry,archers:0,shields:0}));
    const a=w.armies.at(-1);a.troops=own;a.progress=.5;
    const b=copy(a);Object.assign(b,{id:'enemy',owner:'董卓',hero:null,deputies:[],troops:enemy,from:a.to,to:a.from,progress:.5,morale:100,fighting:false});
    delete b.march;delete b.eventWatch;delete b.whiteHorseEncounter;delete b.effectBattle;delete b.statuses;delete b.fieldTarget;delete b.banner;
    for(const k of ['cavalry','archers','shields','xiliangCavalry','bingzhouVeterans','whiteHorse','yellowFollowers','flyingBears','imperialGuards','veterans','elites','wounded','woundedCavalry','woundedArchers','woundedShields','woundedXiliangCavalry','woundedBingzhouVeterans','woundedWhiteHorse','woundedYellowFollowers','woundedFlyingBears','woundedImperialGuards'])b[k]=0;
    w.armies.push(b);
    for(let i=0;i<200&&b.troops>0&&a.troops>0;i++){w.aiClock=0;E.tick(w,1);}
    w.aiClock=0;return {a,b};
  }

  // The 190 Ma Teng tree is a physical copy; the 184 tree keeps its own entries.
  const tree190=C.factionTrees190.xiliang,tree184=C.factionTrees.xiliang;
  assert.equal(tree190.length,9);assert.equal(tree184.length,10);
  assert.equal(tree190.filter(t=>t.acquisition==='event').length,3);
  assert.equal(tree184.filter(t=>t.acquisition==='event').length,5);
  assert.equal(tree190.filter(t=>t.acquisition==='event').map(t=>t.id).join(','),'mt_sanfu,mt_qiangyi,mt_ironGate');
  for(const id of ['mt_guanlong','mt_qiang','mt_gate','mt_shoubian','mt_guardCapital'])assert(!tree190.some(t=>t.id===id),id);
  for(const id of ['mt_farmland','mt_sanfu','mt_qiangyi','mt_ironGate'])assert(!tree184.some(t=>t.id===id),id);
  // 五项复制研究在两棵树里同值同文：抚羌安边民心≥80征兵+15%、长驱驰援首击冲撞+100%。
  for(const id of ['mt_pastures','mt_cavalry','mt_relief','mt_frontier','mt_rest']){const a=tree190.find(t=>t.id===id),b=tree184.find(t=>t.id===id);assert.deepEqual(a.effects,b.effects,id);assert.equal(a.description,b.description,id);}
  assert.equal(tree184.find(t=>t.id==='mt_frontier').effects.recruitAtSupport80,.15);
  assert.equal(tree184.find(t=>t.id==='mt_relief').effects.unitEffects.xiliangCavalry.charge,1);
  assert(tree190.every(t=>t.profile==='xiliang'));
  assert.equal(C.treeInfoFor('xiliang','coalition-190').factionName,'马腾');
  assert.equal(C.treeInfoFor('xiliang','coalition-190').scenarioName,'190年反董卓联盟');
  assert.equal(C.treeInfoFor('xiliang','yellow-turbans-184').scenarioName,'184年黄巾剧本');
  assert.equal(C.forFaction({technologyProfile:'xiliang'},'coalition-190').length,C.common.length+9);
  assert.equal(C.forFaction({technologyProfile:'xiliang'},'yellow-turbans-184').length,C.common.length+10);
  assert.equal(C.forFaction({technologyProfile:'xiliang'}).length,C.common.length+10);
  assert.equal(C.treeFor('xiliang','coalition-190'),tree190);
  assert.equal(C.treeFor('youzhou','coalition-190'),C.factionTrees190.youzhou);
  assert.notEqual(C.treeFor('youzhou','coalition-190'),C.factionTrees.youzhou);

  const s=G190.create('马腾'),w=s.war;
  const ids=E.factionTechnologies(w,'马腾').map(t=>t.id);
  assert.equal(ids.length,C.common.length+9);
  for(const id of ['mt_farmland','mt_sanfu','mt_qiangyi','mt_ironGate'])assert(ids.includes(id),id);
  for(const id of ['mt_guanlong','mt_qiang','mt_gate','mt_shoubian','dz_xijing','sj_veterans'])assert(!ids.includes(id),id);
  assert.deepEqual(E.factionTechnologies(w,'马腾').filter(t=>t.acquisition==='event').map(t=>t.name),['关陇归心','羌胡归义','铁骑入关']);

  // Copied research keeps its id so old 190 progress and the unit unlock still resolve.
  const r=w.research['马腾'];
  for(const id of ['mt_pastures','mt_cavalry','mt_relief','mt_frontier','mt_rest','mt_farmland'])assert(!r.completed.includes(id));
  assert(!E.researchQuote(w,'马腾','mt_farmland','wuwei').ok);
  assert(!E.researchQuote(w,'马腾','mt_sanfu','wuwei').ok);
  unlock(w,['mt_frontier','colonies']);
  const q=E.researchQuote(w,'马腾','mt_farmland','wuwei');assert.equal(q.cost,720);assert.equal(q.moneyCost,320);assert.equal(q.duration,120);
  assert(E.startResearch(w,'马腾','mt_farmland','wuwei').ok);assert.equal(r.active.id,'mt_farmland');assert.equal(r.active.readyAt,120);
  G190.validate(s);
  const round=copy(s);G190.validate(round);assert.equal(round.war.research['马腾'].active.id,'mt_farmland');

  // 关陇归心: all three ordinary cities; a window of recruit and support recovery.
  const s2=G190.create('马腾'),w2=s2.war;
  take(w2,['tianshui'],'马腾');
  G190.tick(s2,0.001);
  assert(!w2.research['马腾'].completed.includes('mt_sanfu'));
  take(w2,['anding'],'马腾');
  G190.tick(s2,0.001);
  const r2=w2.research['马腾'];
  assert(r2.completed.includes('mt_sanfu'));assert.equal(r2.eventAt.mt_sanfu,0.002);
  assert.equal(Math.round(E.technologyBonus(w2,'马腾','recruit')*100),10);
  assert.equal(Math.round(E.technologyBonus(w2,'马腾','supportRecovery')*100),10);
  G190.validate(s2);
  w2.time=1300;assert.equal(E.technologyBonus(w2,'马腾','recruit'),0);assert.equal(E.technologyBonus(w2,'马腾','supportRecovery'),0);

  // 铁骑入关: 160 Xiliang cavalry take Changan; 1200s of march speed and recruit.
  const s3=G190.create('马腾'),w3=s3.war;w3.armies=[];w3.aiClock=0;
  unlock(w3,['mt_cavalry']);
  take(w3,['tianshui'],'马腾');city(w3,'tianshui').troops=800;
  const changan=city(w3,'changan');changan.troops=0;changan.governor=null;
  w3.heroes.find(h=>h.id==='lvbu').city='luoyang';
  const recruitBefore=E.technologyBonus(w3,'马腾','recruit');
  assert(E.send(w3,'tianshui','changan',.8,null,[],{xiliangCavalry:160,archers:0,shields:0}));
  w3.armies.at(-1).progress=1;
  for(let i=0;i<8&&changan.owner==='董卓';i++)step(w3,.25);
  assert.equal(changan.owner,'马腾');
  const r3=w3.research['马腾'];
  assert(r3.completed.includes('mt_ironGate'));assert(Number.isFinite(r3.eventAt.mt_ironGate));
  assert.equal(Math.round(E.technologyBonus(w3,'马腾','marchSpeed')*100),8);
  assert(Math.round((E.technologyBonus(w3,'马腾','recruit')-recruitBefore)*100),10);
  G190.validate(s3);
  w3.time=r3.eventAt.mt_ironGate+1200;
  assert.equal(E.technologyBonus(w3,'马腾','marchSpeed'),0);assert.equal(E.technologyBonus(w3,'马腾','recruit'),recruitBefore);
  const thin=G190.create('马腾'),tw=thin.war;tw.armies=[];tw.aiClock=0;
  unlock(tw,['mt_cavalry']);
  take(tw,['tianshui'],'马腾');city(tw,'tianshui').troops=800;
  const bare=city(tw,'changan');bare.troops=0;bare.governor=null;
  tw.heroes.find(h=>h.id==='lvbu').city='luoyang';
  assert(E.send(tw,'tianshui','changan',.8,null,[],{xiliangCavalry:120,archers:0,shields:0}));
  tw.armies.at(-1).progress=1;
  for(let i=0;i<8&&bare.owner==='董卓';i++)step(tw,.25);
  assert.equal(bare.owner,'马腾');assert(!tw.research['马腾'].completed.includes('mt_ironGate'));

  // 羌胡归义: fewer than 80% of the enemy with 200 cavalry, morale and a 600s attack window.
  const s4=G190.create('马腾'),w4=s4.war;w4.armies=[];w4.aiClock=0;
  const {a:win}=fieldArmy(w4,{own:320,enemy:450,cavalry:200});
  const r4=w4.research['马腾'];
  assert(win.troops>0);assert(r4.completed.includes('mt_qiangyi'));assert(Number.isFinite(r4.eventAt.mt_qiangyi));
  assert.equal(win.morale,110);
  assert.equal(Math.round(E.technologyBonus(w4,'马腾','attack')*100),4);
  G190.validate(s4);
  w4.time=r4.eventAt.mt_qiangyi+600;assert.equal(E.technologyBonus(w4,'马腾','attack'),0);
  const even=G190.create('马腾'),ew=even.war;ew.armies=[];ew.aiClock=0;
  fieldArmy(ew,{own:320,enemy:320,cavalry:200});
  assert(!ew.research['马腾'].completed.includes('mt_qiangyi'));
  const light=G190.create('马腾'),lw=light.war;lw.armies=[];lw.aiClock=0;
  fieldArmy(lw,{own:320,enemy:450,cavalry:100});
  assert(!lw.research['马腾'].completed.includes('mt_qiangyi'));
  // Cavalry and Xiliang cavalry count together.
  const mixed=G190.create('马腾'),mw=mixed.war;mw.armies=[];mw.aiClock=0;
  unlock(mw,['mt_cavalry']);
  const {a:mixedA}=fieldArmy(mw,{own:320,enemy:450,cavalry:100,xiliangCavalry:100});
  assert(mixedA.troops>0);assert(mw.research['马腾'].completed.includes('mt_qiangyi'));

  // Legacy 190 saves may carry 184 event completions and their counters; validate drops only those.
  const s5=G190.create('马腾'),w5=s5.war,r5=w5.research['马腾'];
  r5.completed.push('mt_guanlong','mt_qiang','mt_gate','mt_sanfu');
  r5.mtGloryAt=0;r5.mtQiangAt=0;r5.mtGateAt=0;r5.mtGateCities=['changan'];r5.eventAt={mt_gate:0,mt_sanfu:0};
  G190.validate(s5);
  assert.deepEqual(r5.completed,['mt_sanfu']);assert.equal(r5.mtGloryAt,undefined);assert.equal(r5.mtQiangAt,undefined);assert.equal(r5.mtGateAt,undefined);
  assert.equal(r5.mtGateCities,undefined,'190 旧档的凉州出关占城名单一并剔除');
  assert.deepEqual(r5.eventAt,{mt_sanfu:0});
  const saved=copy(s5);G190.validate(saved);assert.deepEqual(saved.war.research['马腾'].completed,['mt_sanfu']);
  r5.completed.push('mt_qiangyi');r5.eventAt={mt_sanfu:0};
  assert.throws(()=>G190.validate(s5),/功业时间记录无效/);

  // 184 Ma Teng keeps its own tree and never receives the 190 achievements.
  const s6=G184.create('马腾'),w6=s6.war;
  assert.equal(E.factionTechnologies(w6,'马腾').length,C.common.length+10);
  for(const id of ['mt_farmland','mt_sanfu','mt_qiangyi','mt_ironGate'])assert(!E.factionTechnologies(w6,'马腾').some(t=>t.id===id),id);
  assert(E.factionTechnologies(w6,'马腾').some(t=>t.id==='mt_shoubian'),'184 开局功业留在 184 树');
  take(w6,['tianshui','anding'],'马腾');
  G184.tick(s6,0.001);
  assert(!w6.research['马腾'].completed.includes('mt_sanfu'));

  // Shared preview renders the 190 tree and never mutates the demo save.
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S190,'马腾'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const t of tree190)assert(html.includes(t.name),t.name);
  assert(html.includes('190年反董卓联盟'));
  assert(!html.includes('data-research='));
  for(const name of ['威震关陇','羌胡来附','凉州出关'])assert(!html.includes(name),name);
  h.get('research-close').onclick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  assert(h.openTechnologyPreview(S190,'袁绍'));h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  assert(!h.get('research-tree').innerHTML.includes('铁骑入关'));

  console.log('PASS 190马腾专属科技：独立树、6研究3功业、关陇归心、铁骑入关、羌胡归义、旧档清理与预览隔离');
}

// 孙坚（原 test-scenario-190-sunjian-tech.cjs）
function testSunjian(){
  const take=(w,id,owner)=>{const c=city(w,id);assert(c,id);c.owner=owner;c.governor=null;};
  const step=(w,dt)=>{w.aiClock=-10000;E.tick(w,dt);w.aiClock=0;};
  const tree190=C.factionTrees190.sunjian,tree184=C.factionTrees.sunjian;
  const entry=id=>tree190.find(t=>t.id===id)??C.find(id);
  const unlock=(w,ids,owner='孙坚')=>{const r=w.research[owner],chain=id=>{const t=entry(id);if(!t||r.completed.includes(id))return;for(const p of t.requires)chain(p);r.completed.push(id);};for(const id of ids)chain(id);};
  function fieldArmy(w,{own=320,enemy=450,cavalry=160,hero='sunce',from='changsha',to='wuling',enemyOwner='董卓'}={}){
    city(w,from).troops=Math.max(city(w,from).troops,1200);
    assert(E.send(w,from,to,.5,hero,[],{cavalry,archers:0,shields:0}));
    const a=w.armies.at(-1);a.troops=own;a.progress=.5;
    const b=copy(a);Object.assign(b,{id:'enemy',owner:enemyOwner,hero:null,deputies:[],troops:enemy,from:a.to,to:a.from,progress:.5,morale:100,fighting:false});
    delete b.march;delete b.eventWatch;delete b.whiteHorseEncounter;delete b.effectBattle;delete b.statuses;delete b.fieldTarget;delete b.banner;
    for(const k of ['cavalry','archers','shields','xiliangCavalry','bingzhouVeterans','whiteHorse','yellowFollowers','flyingBears','imperialGuards','veterans','elites','wounded','woundedCavalry','woundedArchers','woundedShields','woundedXiliangCavalry','woundedBingzhouVeterans','woundedWhiteHorse','woundedYellowFollowers','woundedFlyingBears','woundedImperialGuards'])b[k]=0;
    w.armies.push(b);
    for(let i=0;i<200&&b.troops>0&&a.troops>0;i++){w.aiClock=0;E.tick(w,1);}
    w.aiClock=0;return {a,b};
  }

  // The 190 Sun Jian tree is a physical copy; the 184 tree keeps its own entries.
  assert.equal(tree190.length,10);assert.equal(tree184.length,9);
  assert.equal(tree190.filter(t=>t.acquisition==='event').length,4);
  assert.equal(tree190.filter(t=>t.acquisition==='event').map(t=>t.id).join(','),'sj_jingnan,sj_pojun,sj_yuxi,sj_riverTiger');
  for(const id of ['sj_pobai','sj_veterans','sj_twoCities'])assert(!tree190.some(t=>t.id===id),id);
  for(const id of ['sj_qingjun','sj_jingnan','sj_pojun','sj_yuxi'])assert(!tree184.some(t=>t.id===id),id);
  assert.equal(tree190.find(t=>t.id==='sj_zhuanzhan').name,'转战湘洛');
  assert.equal(tree184.find(t=>t.id==='sj_zhuanzhan').name,'转战江淮');
  for(const id of ['sj_zhaomu','sj_shenxian','sj_xiandeng','sj_buqu'])assert.deepEqual(tree190.find(t=>t.id===id).effects,tree184.find(t=>t.id===id).effects,`${id} 的190数值与184同步`);
  assert.deepEqual(tree190.find(t=>t.id==='sj_qingjun').requires,['postRoad']);
  assert.deepEqual(tree190.find(t=>t.id==='sj_qingjun').effects,{marchSpeed:.08});
  assert.equal(tree190.find(t=>t.id==='sj_qingjun').cost,720);
  assert.equal(tree190.find(t=>t.id==='sj_qingjun').moneyCost,360);
  assert.equal(tree190.find(t=>t.id==='sj_qingjun').duration,120);
  assert.deepEqual(tree190.find(t=>t.id==='sj_jingnan').trigger.cities,['changsha','guiyang','wuling']);
  assert.equal(tree190.find(t=>t.id==='sj_pojun').trigger.maxTroopRatio,.8);
  assert.deepEqual(tree190.find(t=>t.id==='sj_pojun').windowEffects,{duration:600,effects:{attack:.04}});
  assert.deepEqual(tree190.find(t=>t.id==='sj_yuxi').trigger.cities,['luoyang']);
  assert.equal(tree190.find(t=>t.id==='sj_yuxi').effects.moneyGrant,800);
  assert.equal(tree190.find(t=>t.id==='sj_yuxi').effects.moneyGrantPriority,'luoyang');
  assert.equal(tree190.find(t=>t.id==='sj_yuxi').effects.supportRecovery,.05);
  assert.deepEqual(tree190.find(t=>t.id==='sj_yuxi').windowEffects,{duration:1200,effects:{researchTime:.15}});
  assert.deepEqual(tree190.find(t=>t.id==='sj_riverTiger').windowEffects,{duration:400,captureDuration:10,effects:{}});
  assert.equal(tree190.find(t=>t.id==='sj_riverTiger').effects.targetBias.duration,400);
  assert.equal(tree190.find(t=>t.id==='sj_riverTiger').effects.captureRelief.region,'yang');
  assert(tree190.every(t=>t.profile==='sunjian'));
  assert.equal(C.treeInfoFor('sunjian','coalition-190').factionName,'孙坚');
  assert.equal(C.treeInfoFor('sunjian','coalition-190').scenarioName,'190年反董卓联盟');
  assert.equal(C.treeInfoFor('sunjian','yellow-turbans-184').scenarioName,'184年黄巾剧本');
  assert.equal(C.forFaction({technologyProfile:'sunjian'},'coalition-190').length,C.common.length+10);
  assert.equal(C.forFaction({technologyProfile:'sunjian'},'yellow-turbans-184').length,C.common.length+9);
  assert.equal(C.forFaction({technologyProfile:'sunjian'}).length,C.common.length+9);
  assert.equal(C.treeFor('sunjian','coalition-190'),tree190);
  assert.notEqual(C.treeFor('sunjian','coalition-190'),tree184);

  const s=G190.create('孙坚'),w=s.war;
  const ids=E.factionTechnologies(w,'孙坚').map(t=>t.id);
  assert.equal(ids.length,C.common.length+10);
  for(const id of ['sj_qingjun','sj_jingnan','sj_pojun','sj_yuxi'])assert(ids.includes(id),id);
  for(const id of ['sj_pobai','sj_veterans','sj_twoCities'])assert(!ids.includes(id),id);
  assert.deepEqual(E.factionTechnologies(w,'孙坚').filter(t=>t.acquisition==='event').map(t=>t.name),['荆南平定','破军斩将','传国玉玺','虎踞江东']);

  // Copied research keeps its id, so old 190 in-progress projects still resolve.
  const r=w.research['孙坚'];
  assert(!E.researchQuote(w,'孙坚','sj_qingjun','changsha').ok);
  unlock(w,['postRoad']);
  const q=E.researchQuote(w,'孙坚','sj_qingjun','changsha');assert.equal(q.ok,true);assert.equal(q.cost,720);assert.equal(q.moneyCost,360);assert.equal(q.duration,120);
  assert(E.startResearch(w,'孙坚','sj_qingjun','changsha').ok);assert.equal(r.active.id,'sj_qingjun');assert.equal(r.active.readyAt,120);
  G190.validate(s);
  const round=copy(s);G190.validate(round);assert.equal(round.war.research['孙坚'].active.id,'sj_qingjun');

  // Six research projects stack onto the common tree; 轻军疾进 adds to 驿道 travel time.
  const wb=G190.create('孙坚').war;
  const pick=(k)=>({recruit:E.technologyBonus(wb,'孙坚','recruit'),combatMoraleLossReduction:E.technologyBonus(wb,'孙坚','combatMoraleLossReduction'),siegeAssault:E.technologyBonus(wb,'孙坚','siegeAssault'),friendlyReinforcementSpeed:E.technologyBonus(wb,'孙坚','friendlyReinforcementSpeed'),support:E.technologyBonus(wb,'孙坚','support'),repair:E.technologyBonus(wb,'孙坚','repair'),woundedRecoveryRatio:E.technologyBonus(wb,'孙坚','woundedRecoveryRatio'),marchSpeed:E.technologyBonus(wb,'孙坚','marchSpeed')});
  const probe={owner:'孙坚',from:'changsha',to:'guiyang'};
  // Prerequisites first, so the deltas below measure the faction techs alone.
  unlock(wb,['postRoad','households','drillground','training','office','granary','relief']);
  const base=pick(),travelBase=E.armyTravelTime(wb,probe);
  unlock(wb,['sj_zhaomu','sj_shenxian','sj_xiandeng','sj_zhuanzhan','sj_buqu','sj_qingjun']);
  const after=pick();
  const near=(a,b)=>Math.abs(a-b)<1e-9;
  assert(near(after.recruit-base.recruit,.15));
  assert(near(after.combatMoraleLossReduction-base.combatMoraleLossReduction,.3));
  assert(near(after.siegeAssault-base.siegeAssault,.2));
  assert(near(after.friendlyReinforcementSpeed-base.friendlyReinforcementSpeed,.12));
  assert(near(after.support-base.support,.2));
  assert(near(after.repair-base.repair,.3));
  assert(near(after.woundedRecoveryRatio-base.woundedRecoveryRatio,.06));
  assert(near(after.marchSpeed-base.marchSpeed,.08));
  assert(near(travelBase,E.travelTime('changsha','guiyang')*.92));
  assert(near(E.armyTravelTime(wb,probe),E.travelTime('changsha','guiyang')*.84));

  // 荆南平定: Changsha, Guiyang and Wuling; 1200s recruitment and tax windows.
  const s2=G190.create('孙坚'),w2=s2.war;
  const recruitBefore=E.technologyBonus(w2,'孙坚','recruit'),moneyBefore=E.technologyBonus(w2,'孙坚','money');
  take(w2,'guiyang','孙坚');G190.tick(s2,0.001);
  assert(!w2.research['孙坚'].completed.includes('sj_jingnan'));
  take(w2,'wuling','孙坚');G190.tick(s2,0.001);
  const r2=w2.research['孙坚'];
  assert(r2.completed.includes('sj_jingnan'));assert(Number.isFinite(r2.eventAt.sj_jingnan));
  assert(near(E.technologyBonus(w2,'孙坚','recruit')-recruitBefore,.1));
  assert(near(E.technologyBonus(w2,'孙坚','money')-moneyBefore,.1));
  G190.validate(s2);
  w2.time=r2.eventAt.sj_jingnan+1200;
  assert(near(E.technologyBonus(w2,'孙坚','recruit'),recruitBefore));assert(near(E.technologyBonus(w2,'孙坚','money'),moneyBefore));

  // 破军斩将: outnumbered field victory, morale +20 and a 600s attack window.
  const s3=G190.create('孙坚'),w3=s3.war;w3.armies=[];w3.aiClock=0;
  const {a:win}=fieldArmy(w3,{own:320,enemy:450});
  const r3=w3.research['孙坚'];
  assert(win.troops>0);assert(r3.completed.includes('sj_pojun'));assert(Number.isFinite(r3.eventAt.sj_pojun));
  assert.equal(win.morale,110);
  assert.equal(Math.round(E.technologyBonus(w3,'孙坚','attack')*100),4);
  G190.validate(s3);
  w3.time=r3.eventAt.sj_pojun+600;assert.equal(E.technologyBonus(w3,'孙坚','attack'),0);
  const even=G190.create('孙坚'),ew=even.war;ew.armies=[];ew.aiClock=0;
  fieldArmy(ew,{own:320,enemy:320});
  assert(!ew.research['孙坚'].completed.includes('sj_pojun'));
  const heavy=G190.create('孙坚'),hw=heavy.war;hw.armies=[];hw.aiClock=0;
  fieldArmy(hw,{own:380,enemy:450});
  assert(!hw.research['孙坚'].completed.includes('sj_pojun'));

  // 传国玉玺: capture Luoyang, 800 money into Luoyang first, permanent support recovery.
  const s4=G190.create('孙坚'),w4=s4.war;
  w4.heroes.find(h=>h.id==='sunce').city='hulao';
  Object.assign(city(w4,'hulao'),{owner:'孙坚',governor:null,troops:600,grain:2500,money:800});
  Object.assign(city(w4,'luoyang'),{troops:20,durability:5,publicSupport:0,money:0,governor:null});
  assert(!E.allied(w4,'孙坚','董卓'));
  assert(E.send(w4,'hulao','luoyang',.5,'sunce'));
  const r4=w4.research['孙坚'];
  let lyBefore=0,changshaBefore=0,lyAfter=0,changshaAfter=0;
  for(let i=0;i<200&&!r4.completed.includes('sj_yuxi');i++){
    lyBefore=city(w4,'luoyang').money;changshaBefore=city(w4,'changsha').money;
    w4.aiClock=0;E.tick(w4,1);
    lyAfter=city(w4,'luoyang').money;changshaAfter=city(w4,'changsha').money;
  }
  assert(r4.completed.includes('sj_yuxi'),'传国玉玺未触发');
  assert.equal(city(w4,'luoyang').owner,'孙坚');
  assert(Number.isFinite(r4.eventAt.sj_yuxi));
  assert(lyAfter-lyBefore>=800,'银钱未优先入洛阳');
  assert(changshaAfter-changshaBefore<5,'银钱不应分摊到其他城市');
  assert.equal(Math.round(E.technologyBonus(w4,'孙坚','supportRecovery')*100),5);
  assert.equal(Math.round(E.technologyBonus(w4,'孙坚','researchTime')*100),15);
  G190.validate(s4);
  const at4=r4.eventAt.sj_yuxi;
  // Recapturing Luoyang never awards a second grant or resets the window.
  city(w4,'luoyang').owner='董卓';city(w4,'luoyang').troops=20;city(w4,'luoyang').durability=5;city(w4,'luoyang').publicSupport=0;
  w4.heroes.find(h=>h.id==='sunce').city='hulao';
  Object.assign(city(w4,'hulao'),{owner:'孙坚',governor:null,troops:600,grain:2500,money:800});
  assert(E.send(w4,'hulao','luoyang',.5,'sunce'));
  for(let i=0;i<200&&city(w4,'luoyang').owner!=='孙坚';i++){w4.aiClock=0;E.tick(w4,1);}
  assert.equal(city(w4,'luoyang').owner,'孙坚');
  assert.equal(r4.completed.filter(id=>id==='sj_yuxi').length,1);
  assert.equal(r4.eventAt.sj_yuxi,at4);
  w4.time=at4+1200;
  assert.equal(E.technologyBonus(w4,'孙坚','researchTime'),0);
  assert.equal(Math.round(E.technologyBonus(w4,'孙坚','supportRecovery')*100),5);

  // 虎踞江东：开局即达成，基础400游戏秒窗口内建业AI权重×2；扬州每座城首次攻下免整备、补350兵1200粮150钱并涨60民心（最高100）、城防耐久+40（最高到本城最大耐久），同时把窗口与权重期限各延10秒。
  function riverTigerCapture(w,{from='lujiang',to='jianye',skipRelief=false,support=0,max=0}={}){
    const src=city(w,from),dst=city(w,to),r=w.research['孙坚'];
    if(skipRelief)(r.sjRiverTigerCities??=[]).push(to);
    Object.assign(src,{owner:'孙坚',governor:null,troops:2000,grain:9000,money:9000,recoveryUntil:0});
    Object.assign(dst,{owner:'董卓',governor:null,troops:0,grain:900,money:900,durability:1,publicSupport:support,recoveryUntil:0,rate:0,grainRate:0,moneyRate:0});
    if(max)dst.maxDurability=max;
    const hero=w.heroes.find(h=>h.id==='sunce');hero.city=from;hero.owner='孙坚';delete hero.army;
    assert(E.send(w,from,to,.4,'sunce',[],{cavalry:0,archers:0,shields:0}),`send ${from}->${to}`);
    w.armies.at(-1).troops=900;
    for(let i=0;i<200&&dst.owner!=='孙坚';i++){w.aiClock=0;E.tick(w,1);}
    w.aiClock=0;return dst;
  }
  const s5=G190.create('孙坚'),w5=s5.war,r5=w5.research['孙坚'];
  assert(r5.completed.includes('sj_riverTiger'),'虎踞江东开局直接完成');
  assert.equal(r5.eventAt.sj_riverTiger,0,'窗口从创建战局起算');
  assert.deepEqual(w5.targetBias['孙坚'].jianye,{weight:2,until:400},'建业权重×2并写明到期');
  assert.equal(E.aiCityTargetBias(w5,'孙坚','jianye'),2);
  const control5=copy(w5);
  const seized=riverTigerCapture(w5),idle=riverTigerCapture(control5,{skipRelief:true});
  assert.equal(seized.owner,'孙坚');
  assert.equal(seized.troops,idle.troops+350,'补350兵力');
  assert.equal(Math.round(seized.grain),Math.round(idle.grain)+1200,'补1200粮草');
  assert.equal(Math.round(seized.money),Math.round(idle.money)+150,'补150金钱');
  assert(Math.abs(seized.durability-Math.min(idle.durability+40,E.cityMaxDurability(seized,w5)))<.01,'每城城防耐久+40，以本城最大耐久为限');
  assert(Math.abs(seized.publicSupport-(idle.publicSupport+60))<.5,'每城民心+60');
  const cap5=copy(w5),capped5=riverTigerCapture(cap5,{from:'lujiang',to:'shouchun',support:80,max:40});
  assert(capped5.publicSupport>99&&capped5.publicSupport<=100,'民心最高100，超出的60点不发');
  assert.equal(capped5.durability,E.cityMaxDurability(capped5,cap5),'耐久最多补到本城最大耐久，超出的部分不发');
  assert.deepEqual(cap5.research['孙坚'].sjRiverTigerCities,['jianye','shouchun'],'封顶城照常写入占城记录');
  assert.deepEqual(cap5.targetBias['孙坚'].jianye,{weight:2,until:420},'封顶城照常延长窗口');
  assert(seized.recoveryUntil<=w5.time&&w5.time-seized.recoveryUntil<1,'整备立刻清零');
  assert(idle.recoveryUntil>control5.time,'对照仍处整备');
  assert.deepEqual(r5.sjRiverTigerCities,['jianye'],'每城记录一次');
  assert.equal(E.aiCityTargetBias(w5,'孙坚','jianye'),2,'攻下建业不提前清除权重');
  assert.deepEqual(w5.targetBias['孙坚'].jianye,{weight:2,until:410},'首座扬州城把窗口与建业权重一并延到410');
  assert(E.validate(copy(w5)));
  const second5=copy(w5),idle5=copy(w5);second5.time=380;idle5.time=380;
  const idleRiver=riverTigerCapture(idle5,{from:'shouchun',to:'lujiang',skipRelief:true}),river5=riverTigerCapture(second5,{from:'shouchun',to:'lujiang'});
  assert(second5.time>400&&second5.time<410,'行军约27秒后于400～410秒间破城，已越过基础窗口');
  assert.equal(river5.troops,idleRiver.troops+350,'延长出的窗口内攻下扬州城照常补兵');
  assert.deepEqual(second5.research['孙坚'].sjRiverTigerCities,['jianye','lujiang'],'第二座扬州城入列');
  assert.deepEqual(second5.targetBias['孙坚'].jianye,{weight:2,until:420},'第二城把窗口与权重一并推到420');
  assert(E.validate(copy(second5)));
  const repeat5=copy(second5),back5=riverTigerCapture(repeat5,{from:'lujiang',to:'jianye'});
  assert.equal(back5.troops,900,'同一座城只算一次，重复攻下不再延长');
  assert(back5.publicSupport<1,'重复攻下不再涨民心');
  assert.deepEqual(repeat5.research['孙坚'].sjRiverTigerCities,['jianye','lujiang'],'重复攻下不新增记录');
  assert.equal(repeat5.targetBias['孙坚'].jianye.until,420,'重复攻下同城权重期限不动');
  const beyond5=copy(second5);beyond5.time=420;
  assert.equal(E.aiCityTargetBias(beyond5,'孙坚','jianye'),1,'延长后的窗口一到权重按中性');
  const late5=copy(w5);late5.time=500;
  assert.equal(E.aiCityTargetBias(late5,'孙坚','jianye'),1,'窗口到期后权重按中性');
  const expired5=copy(late5),shou5=riverTigerCapture(expired5,{from:'shouchun',to:'lujiang'});
  assert.equal(shou5.troops,900,'窗口到期不再补兵');
  assert(shou5.publicSupport<1,'窗口到期不再涨民心');
  assert.equal(expired5.research['孙坚'].sjRiverTigerCities.join(','),'jianye','到期攻占不写记录');
  const nonYang5=copy(w5),wuling5=riverTigerCapture(nonYang5,{from:'changsha',to:'wuling'});
  assert.equal(wuling5.troops,900,'非扬州城不补兵');
  assert(wuling5.publicSupport<1,'非扬州城不涨民心');
  assert.equal(nonYang5.research['孙坚'].sjRiverTigerCities.join(','),'jianye','非扬州城不新增占城记录');
  const save5=copy(s5);
  const cases=[['非扬州城',['wuling']],['重复城市',['jianye','jianye']],['不是数组','jianye']];
  for(const [label,value] of cases){const t=copy(save5);t.war.research['孙坚'].sjRiverTigerCities=value;assert.throws(()=>G190.validate(t),/虎踞江东占城记录无效/,label);}
  const t5=copy(save5);t5.war.research['孙坚'].sjRiverTigerCities=['jianye'];
  t5.war.research['孙坚'].completed=t5.war.research['孙坚'].completed.filter(id=>id!=='sj_riverTiger');
  delete t5.war.research['孙坚'].eventAt.sj_riverTiger;
  assert.throws(()=>G190.validate(t5),/虎踞江东占城记录无效/,'未完成功业不携带占城记录');
  const ok5=copy(save5);ok5.war.research['孙坚'].sjRiverTigerCities=['jianye','lujiang'];G190.validate(ok5);

  // Legacy 190 saves may carry 184 event completions, counters and the raid flag; validate drops only those.
  const s6=G190.create('孙坚'),w6=s6.war,r6=w6.research['孙坚'];
  unlock(w6,['postRoad']);
  const baseCompleted=[...r6.completed];
  assert(E.send(w6,'changsha','wuling',.3,'sunce',[],{archers:0,shields:0}));
  w6.armies.at(-1).sjRaidBonus=true;
  r6.completed.push('sj_pobai','sj_veterans','sj_twoCities');
  r6.sjGloryAt=0;r6.sjVeteranWins=1;r6.sjVeteranAt=0;r6.sjTwoAt=0;r6.sjRaids=['xiaopei'];
  r6.eventAt={sj_pobai:0,sj_twoCities:0,sj_riverTiger:0};
  r6.active={id:'sj_qingjun',city:'changsha',startedAt:0,readyAt:120};
  G190.validate(s6);
  assert.deepEqual(r6.completed,baseCompleted);
  assert.equal(r6.sjGloryAt,undefined);assert.equal(r6.sjVeteranWins,undefined);assert.equal(r6.sjVeteranAt,undefined);
  assert.equal(r6.sjTwoAt,undefined);assert.equal(r6.sjRaids,undefined);
  assert.deepEqual(r6.eventAt,{sj_riverTiger:0});assert.equal(r6.active.id,'sj_qingjun');
  assert.equal(w6.armies[0].sjRaidBonus,undefined);
  const saved=copy(s6);G190.validate(saved);
  assert.deepEqual(saved.war.research['孙坚'].completed,baseCompleted);
  assert.equal(saved.war.research['孙坚'].active.id,'sj_qingjun');
  r6.completed.push('sj_jingnan');r6.eventAt={sj_riverTiger:0};
  assert.throws(()=>G190.validate(s6),/功业时间记录无效/);

  // 184 Sun Jian keeps its own tree and 百战之师 still stops the watch at three wins.
  const s7=G184.create('孙坚'),w7=s7.war;
  assert.equal(E.factionTechnologies(w7,'孙坚').length,C.common.length+9);
  for(const id of ['sj_qingjun','sj_jingnan','sj_pojun','sj_yuxi'])assert(!E.factionTechnologies(w7,'孙坚').some(t=>t.id===id),id);
  for(const id of ['changsha','guiyang','wuling'])if(city(w7,id))take(w7,id,'孙坚');
  G184.tick(s7,0.001);
  assert(!w7.research['孙坚'].completed.some(id=>['sj_jingnan','sj_pojun','sj_yuxi'].includes(id)));
  const s8=G184.create('孙坚'),w8=s8.war;w8.armies=[];w8.aiClock=0;
  const {a:old}=fieldArmy(w8,{own:600,enemy:620,from:'xiapi',to:'guangling',hero:'sunjian',enemyOwner:'张角'});
  assert(old.troops>0);assert(w8.research['孙坚'].completed.includes('sj_veterans'));
  assert.equal(w8.research['孙坚'].sjVeteranWins,1);
  assert(!w8.research['孙坚'].completed.includes('sj_pojun'));
  assert.equal((old.eventWatch??[]).length,1);

  // Shared preview renders the 190 tree and never mutates the demo save.
  const h=createHarness(true);h.get('save').onclick();const before=h.storage.get('sanguo-demo-v1');
  assert(h.openTechnologyPreview(S190,'孙坚'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const t of tree190)assert(html.includes(t.name),t.name);
  assert(html.includes('190年反董卓联盟'));
  for(const name of ['破贼先登','百战之师','江淮破贼','转战江淮'])assert(!html.includes(name),name);
  assert(!html.includes('data-research='));
  h.get('research-close').onclick();h.get('save').onclick();assert.equal(h.storage.get('sanguo-demo-v1'),before);
  assert(h.openTechnologyPreview(S190,'袁绍'));h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'faction'}})}});
  assert(!h.get('research-tree').innerHTML.includes('荆南平定'));

  console.log('PASS 190孙坚专属科技：独立树、6研究4功业、轻军疾进、荆南平定、破军斩将、传国玉玺、虎踞江东、旧档清理与预览隔离');
}

const sections={dongzhuo:testDongzhuo,gongsun:testGongsun,liuyan:testLiuyan,mateng:testMateng,sunjian:testSunjian};
const requested=process.argv[2];
if(requested&&!Object.hasOwn(sections,requested)){
  console.error(`未知章节：${requested}；可用：${Object.keys(sections).join('/')}`);
  process.exit(1);
}
const selected=requested?[[requested,sections[requested]]]:Object.entries(sections);
let failed=0;
for(const [key,fn] of selected){
  try{fn();}
  catch(err){failed++;console.error(`FAIL 190势力科技树[${key}]`);console.error(err&&err.stack||err);}
}
if(failed){console.error(`FAIL 190势力科技树：${failed}/${selected.length} 节失败`);process.exitCode=1;}
else console.log(`PASS 190势力科技树：${selected.length}/${selected.length} 节通过`);
