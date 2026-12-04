const assert=require('node:assert/strict'),E=require('../src/engine.js'),{createHarness}=require('./test-world-map.cjs');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function game(){const s=E.createGame();s.rngState=1;for(const c of s.cities){c.grain=4000;c.money=1000;c.rate=0;c.grainRate=0;c.moneyRate=0;}return s;}
function tick(s,seconds=.25){for(let i=0;i<seconds*4;i++){s.aiClock=0;E.tick(s,.25);}}
const elite={kind:'elites',ratio:.2};
test('400 soldiers with 80 elite cost 80 military plus 160 training, without added manpower',()=>{const s=game(),c=E.city(s,'jiangling'),before=c.troops;const q=E.previewExpedition(s,c.id,.5,'liu',elite);assert.equal(q.troops,400);assert.equal(q.elites,80);assert.equal(q.moneyCost,240);assert(E.send(s,c.id,'xiangyang',.5,'liu',[],elite));assert.equal(s.armies[0].troops,400);assert.equal(c.troops+400,before);assert.equal(c.money,760);assert.equal(c.grain,3200);E.validate(s);});
test('pooled funds pay origin first, then only friendly treasuries including pass departures',()=>{const s=game();for(const c of s.cities)c.money=0;E.city(s,'wan').money=30;E.city(s,'changan').money=50;E.city(s,'jiangling').money=999;const q=E.previewExpedition(s,'wuguan',.5,null);assert.equal(q.moneyCost,30);assert(E.send(s,'wuguan','wan',.5));close(E.factionMoney(s,'wei'),50);assert.equal(E.city(s,'jiangling').money,999);});
test('insufficient money or invalid attachments leave all state unchanged',()=>{for(const attachment of [elite,{kind:'horse',ratio:.2},{kind:'elites',ratio:.5}]){const s=game();for(const c of s.cities)c.money=0;const before=JSON.stringify(s);assert.equal(E.send(s,'jiangling','xiangyang',.5,'liu',[],attachment),false);assert.equal(JSON.stringify(s),before);}const s=game(),before=JSON.stringify(s);assert(!E.send(s,'jiangling','xiangyang',.5,'missing',[],elite));assert.equal(JSON.stringify(s),before);});
test('ordinary marching costs money; officer-only transfer and automatic overflow do not',()=>{const s=game();const before=E.factionMoney(s,'shu');assert(E.send(s,'jiangling','yongan',.5));close(before-E.factionMoney(s,'shu'),80);const after=E.factionMoney(s,'shu');E.city(s,'yongan').troops=E.cityCapacity(E.city(s,'yongan'));s.armies[0].progress=1;tick(s);close(E.factionMoney(s,'shu'),after);assert(s.armies[0].overflowReturn);assert(E.send(s,'jiangling','yongan',0,'liu'));close(E.factionMoney(s,'shu'),after);});
test('existing composition is carried proportionally and training charges only newly converted regulars',()=>{const s=game(),c=E.city(s,'jiangling');c.troops=1000;c.veterans=100;c.elites=200;const q=E.previewExpedition(s,c.id,.4,null,elite);close(q.veterans,40);close(q.elites,80);assert.equal(q.trainingCost,0);assert(E.send(s,c.id,'yongan',.4,null,[],elite));close(c.elites,120);close(c.veterans,60);const q2=E.previewExpedition(s,c.id,.5,null,{kind:'veterans',ratio:.4});close(q2.trainingCost,90);assert(q2.veterans+q2.elites<=q2.troops);});
test('ordinary damage scales by troop shares; DOT remains unaffected',()=>{const s=game(),a={troops:700,morale:100,elites:140},b={troops:700,morale:100};close(E.attachmentEffects(a).attack,1.12);close(E.attachmentEffects(a).taken,.94);assert(E.losses(s,a,b,0,0,()=>1).b>E.losses(s,b,b,0,0,()=>1).b);const c=E.city(s,'jiangling');c.troops=400;c.elites=80;E.dealTroopLoss(s,c,100);close(c.troops,300);close(c.elites,60);close(c.woundedElites,7);});
test('casualties and wounded retain proportional composition; annihilation loses all',()=>{const s=game(),c=E.city(s,'jiangling');c.troops=400;c.veterans=80;c.elites=80;E.dealTroopLoss(s,c,100);close(c.veterans,60);close(c.elites,60);close(c.wounded,35);close(c.woundedVeterans,7);close(c.woundedElites,7);tick(s,6);close(c.troops,301.75);close(c.elites,60.35);close(c.woundedElites,6.65);E.dealTroopLoss(s,c,1000);assert.equal(c.woundedElites,0);assert.equal(c.elites,0);E.validate(s);});
test('capacity split demobilizes accepted elite and wounded while overflow retains its own composition',()=>{const s=game(),c=E.city(s,'yongan');c.troops=E.cityCapacity(c)-100;assert(E.send(s,'jiangling',c.id,.5,'liu',[],elite));const a=s.armies[0];a.wounded=20;a.woundedElites=4;a.progress=1;tick(s);close(c.elites,0);close(c.woundedElites,0);close(a.elites,60);assert.equal(a.troops,300);assert.equal(a.hero,null);assert.equal(a.woundedElites,0);E.validate(s);E.city(s,'jiangling').troops=E.cityCapacity(E.city(s,'jiangling'));a.progress=1;tick(s);assert(!s.armies.includes(a));E.validate(s);});
test('capture discards defeated composition and demobilizes surviving attackers',()=>{const s=game(),c=E.city(s,'xiangyang');c.troops=0;c.wounded=10;c.woundedElites=10;assert(E.send(s,'jiangling',c.id,.5,'liu',[],elite));s.armies[0].progress=1;tick(s);assert.equal(c.owner,'shu');close(c.elites,0);close(c.woundedElites,0);E.validate(s);});
test('recruitment creates ordinary soldiers, preserving the number of elites',()=>{const s=game(),c=E.city(s,'jiangling');c.troops=400;c.elites=80;c.rate=2;tick(s);assert(c.troops>400);close(c.elites,80);});
test('v18 saves migrate to ordinary troops once; v19 rejects absent or excessive composition',()=>{const s=game();s.version=18;for(const c of s.cities)for(const k of ['veterans','elites','woundedVeterans','woundedElites'])delete c[k];E.validate(s);assert.equal(s.version,E.CONFIG.version);assert(s.cities.every(c=>c.elites===0));s.cities[0].elites=10;E.validate(s);assert.equal(s.cities[0].elites,0);const copy=JSON.parse(JSON.stringify(s));E.validate(copy);assert.deepEqual(copy,s);for(const patch of [{elites:-1},{elites:Infinity},{elites:undefined},{veterans:10000},{woundedElites:1}]){const bad=game();Object.assign(bad.cities[0],patch);assert.throws(()=>E.validate(bad));}});
test('save continuation preserves paid composition without additional charge',()=>{const s=game();E.send(s,'jiangling','xiangyang',.5,'liu',[],elite);const t=E.validate(JSON.parse(JSON.stringify(s)));tick(s,2);tick(t,2);assert.deepEqual(s,t);});
test('AI cannot budget unfunded soldiers and can launch after sufficient taxes',()=>{const s=game(),c=E.city(s,'changan');for(const x of s.cities)x.money=0;assert.equal(E.aiExpeditionPlan(s,c).length,0);c.money=80;assert(E.aiExpeditionPlan(s,c).reduce((n,p)=>n+p.troops,0)<=400);});
test('funded AI equips real armies and pays from its own treasury',()=>{const s=game();for(const c of s.cities){c.money=10000;c.grain=5000;c.troops=c.owner==='wei'?1200:30;}const before=E.factionMoney(s,'wei');s.aiClock=9;E.tick(s,.25);const armies=s.armies.filter(a=>a.owner==='wei');assert(armies.length>0);assert(armies.some(a=>a.cavalry>0));close(before-E.factionMoney(s,'wei'),armies.reduce((n,a)=>n+Math.ceil(a.troops*.2)+a.cavalry*2+a.archers+a.shields,0));E.validate(s);});
test('UI exposes exact unit counts and combined prices',()=>{const h=createHarness(true);h.get('home-enter').onclick();assert(h.get('city-panel').innerHTML.includes('兵种配置'));assert(!/id="composition-cavalry"[^>]*disabled/.test(h.get('city-panel').innerHTML));h.get('ratio').oninput({target:{value:'100'}});h.get('composition-cavalry').oninput({target:{value:'80'}});assert.equal(h.get('composition-auto').checked,false);assert(h.get('grain-cost').textContent.includes('240'));assert(h.get('grain-cost').textContent.includes('骑兵 80'));assert(h.get('grain-cost').textContent.includes('12.0%'));assert(!h.get('city-panel').innerHTML.includes('直接输入人数即切换'));const input=h.get('composition-cavalry');input.value='23';input.oninput({target:input});h.get('composition-step-fifty').onclick();h.get('composition-up-cavalry').onclick();assert.equal(input.value,'73');h.get('composition-down-cavalry').onclick();assert.equal(input.value,'23');h.get('composition-step-twenty').onclick();h.get('composition-up-cavalry').onclick();assert.equal(input.value,'43');assert.equal(h.get('composition-step-twenty').attributes['aria-pressed'],'true');assert.equal(h.get('composition-step-fifty').attributes['aria-pressed'],'false');h.get('composition-step-ten').onclick();let prevented=false;input.onkeydown({key:'ArrowDown',preventDefault(){prevented=true;}});assert(prevented);assert.equal(input.value,'33');input.value='395';h.get('composition-up-cavalry').onclick();assert.equal(input.value,'400');input.value='5';h.get('composition-down-cavalry').onclick();assert.equal(input.value,'0');});
test('AI attack fields cavalry and archers while defense leans on shields',()=>{const s=game(),c=E.city(s,'changan');c.troops=1200;const attack=E.aiAttachment(s,c,400,'attack'),defense=E.aiAttachment(s,c,400,'defense');assert(attack.cavalry>0&&attack.archers>0);assert(attack.archers>=attack.shields);assert(defense.shields>defense.cavalry);assert(defense.shields>attack.shields);E.validate(s);});
test('AI prefers its unlocked special corps over generic arms in both postures',()=>{const s=game();s.factionTechnologyProfiles={wei:'youzhou'};const unlock=id=>{const t=E.factionTechnologies(s,'wei').find(t=>t.id===id);for(const r of t.requires??[])unlock(r);if(!s.research.wei.completed.includes(id))s.research.wei.completed.push(id);};unlock('gs_whiteHorse');const c=E.city(s,'changan');c.troops=1200;c.money=10000;for(const k of ['whiteHorse','cavalry','archers','shields'])c[k]=0;const attack=E.aiAttachment(s,c,400,'attack'),defense=E.aiAttachment(s,c,400,'defense');assert(attack.whiteHorse>attack.cavalry);assert(attack.whiteHorse>100);assert(defense.whiteHorse>0);E.validate(s);});
// ---- 未完成功业的兵种门槛：pending 时凑最低门槛，进入 completed 后立即失效 ----
function achievement(profile,requires,pending){
  const s=game();
  s.factionTechnologyProfiles={wei:profile,wu:'yellowTurbans'};
  const unlock=id=>{const t=E.factionTechnologies(s,'wei').find(x=>x.id===id);if(!t)return;for(const r of t.requires??[])unlock(r);if(!s.research.wei.completed.includes(id))s.research.wei.completed.push(id);};
  for(const id of requires)unlock(id);
  for(const t of E.factionTechnologies(s,'wei'))if(t.acquisition==='event'&&!(pending??[]).includes(t.id))unlock(t.id);
  const c=E.city(s,'changan');c.troops=1200;c.money=20000;
  for(const k of ['cavalry','archers','shields','whiteHorse','xiliangCavalry','bingzhouVeterans','flyingBears','imperialGuards','yellowFollowers'])c[k]=0;
  return s;
}
const attach=(s,troops,intent,objective)=>E.aiAttachment(s,E.city(s,'changan'),troops,intent,objective);
const mounted=a=>a.cavalry+a.xiliangCavalry;
const ratioOf=troops=>(troops+1e-7)/1200;
test('pending cavalry-total achievement is met and completing it restores the plain baseline',()=>{
  const s=achievement('xiliang',['mt_cavalry'],['mt_qiang']),rngBefore=s.rngState;
  const boosted=attach(s,250,'attack');
  assert(mounted(boosted)>=150);
  assert(boosted.cavalry+boosted.archers+boosted.shields+boosted.xiliangCavalry<=Math.floor(250*.64));
  assert.equal(E.previewExpedition(s,'changan',ratioOf(250),null,boosted).ok,true);
  s.research.wei.completed.push('mt_qiang');
  const done=attach(s,250,'attack');
  assert(mounted(done)<150);
  assert.deepEqual(done,attach(achievement('xiliang',['mt_cavalry']),250,'attack'));
  assert.equal(s.rngState,rngBefore);
});
test('pending special-corps troop minimum is fielded and drops out once completed',()=>{
  const s=achievement('youzhou',['gs_whiteHorse'],['gs_frontier']);
  const boosted=attach(s,400,'attack');
  assert(boosted.whiteHorse>=200&&boosted.whiteHorse<=Math.floor(400*.64));
  s.research.wei.completed.push('gs_frontier');
  assert.deepEqual(attach(s,400,'attack'),attach(achievement('youzhou',['gs_whiteHorse']),400,'attack'));
});
test('relief achievement troop minimum also shapes defensive reinforcements',()=>{
  const s=achievement('youzhou',['gs_whiteHorse'],['gs_breakSiege']);
  assert(attach(s,250,'defense').whiteHorse>=100);
  s.research.wei.completed.push('gs_breakSiege');
  assert.deepEqual(attach(s,250,'defense'),attach(achievement('youzhou',['gs_whiteHorse']),250,'defense'));
});
test('composition achievement meets each arm ratio without overstuffing one arm',()=>{
  const s=achievement('bingzhou',['dy_veterans'],['dy_might']);
  const boosted=attach(s,320,'attack');
  assert(boosted.cavalry>=80&&boosted.bingzhouVeterans>=80);
  assert(boosted.cavalry<160);
  s.research.wei.completed.push('dy_might');
  assert.deepEqual(attach(s,320,'attack'),attach(achievement('bingzhou',['dy_veterans']),320,'attack'));
});
test('capture achievement only binds when the final target matches its cities',()=>{
  const s=achievement('xiliang',['mt_cavalry'],['mt_gate']);
  const plain=attach(achievement('xiliang',['mt_cavalry']),180,'attack');
  assert(mounted(attach(s,180,'attack','changan'))>=100);
  assert.deepEqual(attach(s,180,'attack','wan'),plain);
  assert.deepEqual(attach(s,180,'attack'),plain);
  s.research.wei.completed.push('mt_gate');
  assert.deepEqual(attach(s,180,'attack','changan'),plain);
});
test('capture achievement only binds when the final target matches its profile',()=>{
  const s=achievement('youzhou',['gs_whiteHorse'],['gs_south']);
  const plain=attach(achievement('youzhou',['gs_whiteHorse']),250,'attack');
  assert(attach(s,250,'attack','changsha').whiteHorse>=150);
  assert.deepEqual(attach(s,250,'attack','wan'),plain);
  s.research.wei.completed.push('gs_south');
  assert.deepEqual(attach(s,250,'attack','changsha'),plain);
});
test('several pending achievements only chase the unmet minimum',()=>{
  const s=achievement('youzhou',['gs_whiteHorse'],['gs_frontier','gs_breakSiege']);
  assert(attach(s,400,'attack').whiteHorse>=200);
  s.research.wei.completed.push('gs_frontier');
  assert.deepEqual(attach(s,400,'attack'),attach(achievement('youzhou',['gs_whiteHorse'],['gs_breakSiege']),400,'attack'));
  assert(attach(s,400,'attack').whiteHorse>=100);
});
test('a locked corps is never fielded and the plain mix still departs',()=>{
  const s=achievement('youzhou',[],['gs_frontier']);
  const before=attach(s,400,'attack');
  assert.equal(before.whiteHorse,0);
  assert.deepEqual(attach(s,400,'attack'),before);
  s.research.wei.completed.push('gs_frontier');
  assert.deepEqual(attach(s,400,'attack'),before);
  assert.equal(E.previewExpedition(s,'changan',ratioOf(400),null,before).ok,true);
});
test('a minimum above the attachment ceiling falls back instead of blocking the march',()=>{
  const s=achievement('xiliang',['mt_cavalry'],['mt_qiang']);
  const before=attach(s,200,'attack');
  assert(mounted(before)<150);
  assert.deepEqual(before,attach(achievement('xiliang',['mt_cavalry']),200,'attack'));
  assert.equal(E.previewExpedition(s,'changan',ratioOf(200),null,before).ok,true);
});
test('an unfunded threshold mix falls back to the affordable plain mix',()=>{
  const pending=achievement('youzhou',['gs_whiteHorse'],['gs_frontier']);
  const boosted=attach(pending,400,'attack'),plain=attach(achievement('youzhou',['gs_whiteHorse']),400,'attack');
  const boostCost=E.previewExpedition(pending,'changan',ratioOf(400),null,boosted).moneyCost;
  const plainCost=E.previewExpedition(pending,'changan',ratioOf(400),null,plain).moneyCost;
  assert(boostCost>plainCost);
  const s=achievement('youzhou',['gs_whiteHorse'],['gs_frontier']);
  for(const c of s.cities)if(c.owner==='wei')c.money=0;
  const funds=Math.max(plainCost,801);
  assert(funds<boostCost);
  E.city(s,'changan').money=funds;
  close(E.factionMoney(s,'wei'),funds);
  assert.equal(E.previewExpedition(s,'changan',ratioOf(400),null,plain).ok,true);
  assert.deepEqual(attach(s,400,'attack'),plain);
});

// ---- 190 年重叠门槛：窄门槛（铁骑 150）与宽门槛（骑兵合计 200）共用同一批人数 ----
function xiliang190(pending){
  const s=game();
  s.scenario='world';s.startYear=190;
  s.factionTechnologyProfiles={wei:'xiliang',wu:'yellowTurbans'};
  const unlock=id=>{const t=E.factionTechnologies(s,'wei').find(x=>x.id===id);if(!t)return;for(const r of t.requires??[])unlock(r);if(!s.research.wei.completed.includes(id))s.research.wei.completed.push(id);};
  unlock('mt_cavalry');
  for(const t of E.factionTechnologies(s,'wei'))if(t.acquisition==='event'&&!(pending??[]).includes(t.id))unlock(t.id);
  const c=E.city(s,'changan');c.troops=1200;c.money=20000;
  for(const k of ['cavalry','archers','shields','whiteHorse','xiliangCavalry'])c[k]=0;
  return s;
}
test('overlapping 190 thresholds share the narrow corps minimum until both are done',()=>{
  const s=xiliang190(['mt_qiangyi','mt_ironGate']),rngBefore=s.rngState;
  const both=attach(s,320,'attack','changan');
  assert(both.xiliangCavalry>=150);
  assert(mounted(both)>=200);
  assert(both.cavalry+both.archers+both.shields+both.xiliangCavalry<=Math.floor(320*.64));
  assert.equal(E.previewExpedition(s,'changan',ratioOf(320),null,both).ok,true);
  s.research.wei.completed.push('mt_ironGate');
  const wide=attach(s,320,'attack','changan');
  assert(mounted(wide)>=200);
  assert(wide.xiliangCavalry<150);
  s.research.wei.completed.push('mt_qiangyi');
  assert.deepEqual(attach(s,320,'attack','changan'),attach(xiliang190([]),320,'attack','changan'));
  assert.equal(s.rngState,rngBefore);
});

console.log(`${passed} attachment tests passed (DOM adapter, not browser layout)`);
