const assert=require('node:assert/strict'),E=require('../src/engine.js'),{createHarness}=require('./test-world-map.cjs');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;for(const c of s.cities){c.grain=4000;c.rate=0;c.grainRate=0;}return s;}
function advance(s,seconds){for(let i=0;i<seconds*4;i++){s.aiClock=0;E.tick(s,.25);}}
function done(s,owner,ids){s.research[owner].completed=[...ids];}
test('ridge fields improve grain and baggage train keeps legacy research deadlines without refunds',()=>{
  const s=game(),c=E.city(s,'jiangling');c.grain=0;c.grainRate=4;
  done(s,'shu',['wellfields','terraces','colonies']);const before=E.grainProduction(s,c);
  s.research.shu.completed.push('ridgeFields');assert(Math.abs(E.grainProduction(s,c)/before-1.37/1.25)<1e-9);
  c.grain=4000;done(s,'shu',['drillground','barracks','commandery']);
  const grain=c.grain,money=E.factionMoney(s,'shu'),q=E.startResearch(s,'shu','baggageTrain',c.id);
  assert(q.ok);assert.equal(q.duration,120);assert.equal(grain-c.grain,1000);assert.equal(money-E.factionMoney(s,'shu'),350);
  for(const duration of [120,150,135]){
    s.research.shu.active={id:'baggageTrain',city:c.id,startedAt:0,readyAt:duration,...(duration===135?{duration}:{})};
    const loaded=JSON.parse(JSON.stringify(s));E.validate(loaded);E.validate(loaded);assert.deepEqual(loaded,s);
  }
});
test('river transport accepts either prerequisite, validates both routes and preserves active deadlines',()=>{
  for(const ids of [[],['market','inn','postRoad'],['market','bazaar','priceoffice','inn','transport']]){
    const s=game();done(s,'shu',ids);
    assert.equal(E.researchQuote(s,'shu','riverTransport','jiangling').ok,ids.length>0);
    if(!ids.length){s.research.shu.completed.push('riverTransport');assert.throws(()=>E.validate(s));continue;}
    assert(E.startResearch(s,'shu','riverTransport','jiangling').ok);
    const copy=JSON.parse(JSON.stringify(s));E.validate(copy);E.validate(copy);assert.deepEqual(copy,s);
    s.research.shu.active=null;s.research.shu.completed.push('riverTransport');E.validate(s);
  }
  const s=game();done(s,'shu',['households','office','granary','relief']);
  assert.equal(E.researchQuote(s,'shu','academy','jiangling').duration,120);
  s.research.shu.active={id:'academy',city:'jiangling',startedAt:0,readyAt:180};E.validate(s);
  assert.equal(s.research.shu.active.readyAt,180,'旧档在研学宫不重算到期时间');
  const stable=JSON.stringify(s);E.validate(s);assert.equal(JSON.stringify(s),stable);
  s.research.shu.active.duration=162;s.research.shu.active.readyAt=162;E.validate(s);
  s.research.shu.active=null;done(s,'shu',['drillground','barracks','commandery','training']);assert.equal(E.technologyBonus(s,'shu','attack'),.13);
});
test('military siege research displays effects and expands the canvas for its fourth row',()=>{
  const h=createHarness(true),s=game();h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('research-open').onclick();
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'military'}})}});
  const html=h.get('research-tree').innerHTML;
  for(const text of ['盾车掩进','攻城战法','免伤 +5个百分点','增伤 +10个百分点','冲车攻垒','可战兵≥150时，城防耐久损耗 +20%','工坊、盾车掩进','height:552px','5%→6%'])assert(html.includes(text),text);
  assert(!html.includes('undefined'));
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'commerce'}})}});
  assert(h.get('research-tree').innerHTML.includes('漕运 或 驿道'),'界面明确展示二选一前置');
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'agriculture'}})}});
  const agriculture=h.get('research-tree').innerHTML;
  for(const text of ['备荒仓','存粮低于30%','屯田、社仓','700</b> 钱'])assert(agriculture.includes(text),text);
  h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'interior'}})}});
  const interior=h.get('research-tree').innerHTML;
  for(const text of ['劝业安民','粮税民心减产减轻三分之一','官署、平淮所','900</b> 钱'])assert(interior.includes(text),text);
});
test('41 unique technologies form acyclic prerequisite branches with bounded grain and money costs',()=>{assert.equal(E.TECHNOLOGIES.length,41);const seen=new Set();for(const t of E.TECHNOLOGIES){assert(!seen.has(t.id));assert(t.requires.every(id=>seen.has(id)));assert(t.cost>=(t.branch==='commerce'?200:400)&&t.cost<=1300);assert(t.moneyCost>=150&&t.moneyCost<=900);assert(t.duration>=60&&t.duration<=180);seen.add(t.id);}assert(E.TECHNOLOGIES.every(t=>t.branch!=='faction'));});
test('新增通用经济科技各需双前置，按目录扣款并可存读档继续研究',()=>{
  const cases=[
    ['reserveGranary',['wellfields','terraces','colonies','communalGranary'],900,700,110],
    ['regionalMarkets',['market','bazaar','inn','postRoad','merchant'],900,850,140],
    ['civilRecovery',['households','office','market','bazaar','priceoffice'],1000,900,140]
  ];
  for(const [id,prerequisites,grain,money,seconds] of cases){
    const s=game(),c=E.city(s,'jiangling');
    c.money=2000;
    const tech=E.technologyCatalogue.find(id);
    for(const missing of tech.requires){
      done(s,'shu',prerequisites.filter(p=>p!==missing));
      assert.equal(E.researchQuote(s,'shu',id,c.id).ok,false,missing);
    }
    done(s,'shu',prerequisites);
    const q=E.startResearch(s,'shu',id,c.id);
    assert(q.ok);assert.deepEqual([q.cost,q.moneyCost,q.duration],[grain,money,seconds]);
    assert.equal(c.grain,4000-grain);assert.equal(c.money,2000-money);
    advance(s,seconds-.25);
    assert(!s.research.shu.completed.includes(id));
    const loaded=E.validate(JSON.parse(JSON.stringify(s)));
    advance(loaded,.25);
    assert(loaded.research.shu.completed.includes(id));
    assert(!loaded.research.wei.completed.includes(id));
  }
});
test('备荒仓按当前仓容与围城即时切换，民心不足仍停产',()=>{
  const s=game(),c=E.city(s,'jiangling'),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  c.governor=null;c.grainRate=4;c.publicSupport=100;
  done(s,'shu',['wellfields','terraces','colonies','communalGranary']);
  const limit=E.cityGrainCapacity(c,s)*.3;
  c.grain=limit-10;
  const base=E.grainProduction(s,c);
  assert(base>0);
  s.research.shu.completed.push('reserveGranary');
  near(E.grainProduction(s,c),base*1.25);
  E.tick(s,.25);near(c.grain,limit-10+base*1.25*.25);
  c.grain=limit;near(E.grainProduction(s,c),base);
  c.grain=limit-1;
  assert(E.send(s,'xiangyang',c.id,.4));
  s.armies.at(-1).progress=1;
  near(E.grainProduction(s,c),base*.5);
  c.publicSupport=19;near(E.grainProduction(s,c),0);
});
test('九伐备荒仓覆盖小据点，后方城市沿用原产量',()=>{
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  const sites=['baozhong','shu-rear'].map(id=>E.city(s,id));
  for(const c of sites){c.grain=10;c.publicSupport=100;c.governor=null;}
  s.research.shu.completed.push('wellfields','terraces','colonies','communalGranary');
  const before=sites.map(c=>E.grainProduction(s,c));
  assert(before.every(n=>n>0));
  s.research.shu.completed.push('reserveGranary');
  const speed=1+E.technologyBonus(s,'shu','grainSpeed');
  assert(Math.abs(E.grainProduction(s,sites[0])-before[0]*(speed+.25)/speed)<1e-8);
  assert.equal(E.grainProduction(s,sites[1]),before[1]);
});
test('劝业安民只缓解有内政官的和平据点粮税减产',()=>{
  const s=game(),c=E.city(s,'jiangling');
  Object.assign(c,{governor:'liu',grainRate:4,rate:2,troops:100,grain:1000,money:1000,publicSupport:100});
  assert(E.cityGovernor(s,c));
  done(s,'shu',['households','office','market','bazaar','priceoffice','civilRecovery']);
  const rates=[E.grainProduction,E.moneyProduction,E.recruitmentRate];
  const base=rates.map(rate=>rate(s,c));
  assert(base.every(value=>value>0));
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  const expect=(economic,recruit)=>{
    const factors=[economic,economic,recruit];
    rates.forEach((rate,i)=>near(rate(s,c),base[i]*factors[i]));
  };
  for(const [support,economic,recruit] of [[19.99,0,0],[20,.2+.8/3,.2],[50,.7,.55],[80,1,1]]){
    c.publicSupport=support;
    expect(economic,recruit);
  }
  c.publicSupport=50;
  const beforeGrain=c.grain,beforeMoney=c.money;
  E.tick(s,.25);
  near(c.grain-beforeGrain,base[0]*.7*.25);
  near(c.money-beforeMoney,base[1]*.7*.25);
  c.publicSupport=50;
  c.recoveryUntil=s.time+45;
  expect(.7*.4,.55*.4);
  c.recoveryUntil=0;
  assert(E.send(s,'xiangyang',c.id,.4));
  s.armies.at(-1).progress=1;
  expect(.55*.5,.55*.5);
  s.armies.length=0;
  c.governor=null;
  const vacantRates=rates.map(rate=>rate(s,c));
  s.research.shu.completed.pop();
  rates.forEach((rate,i)=>near(rate(s,c),vacantRates[i]));
});
test('劝业安民覆盖九伐小据点，由该据点的现任内政官决定',()=>{
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  const c=E.city(s,'baozhong');
  assert(E.cityGovernor(s,c));
  c.publicSupport=50;
  s.research.shu.completed.push('households','office','market','bazaar','priceoffice');
  const rates=[E.grainProduction,E.moneyProduction],base=rates.map(rate=>rate(s,c));
  assert(base.every(value=>value>0));
  s.research.shu.completed.push('civilRecovery');
  rates.forEach((rate,i)=>assert(Math.abs(rate(s,c)-base[i]*.7/.55)<1e-8));
});
test('new saves contain separate empty research for all factions',()=>{const s=game();assert.equal(s.version,E.CONFIG.version);s.research.shu.completed.push('wellfields');assert.equal(s.research.wei.completed.length,0);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);});
test('v16 migration only fills missing research and never grants free technology',()=>{const s=game();s.version=16;delete s.research;E.validate(s);assert.equal(s.version,E.CONFIG.version);assert.deepEqual(s.research.shu,{completed:[],active:null});s.version=16;done(s,'shu',['wellfields']);E.validate(s);assert.deepEqual(s.research.shu.completed,['wellfields']);});
test('research charges local grain and faction money exactly once; duplicate and foreign requests are atomic',()=>{const s=game(),c=E.city(s,'jiangling'),other=E.city(s,'yongan'),g=other.grain,m=E.factionMoney(s,'shu');assert(E.startResearch(s,'shu','wellfields',c.id).ok);assert.equal(c.grain,3600);assert.equal(other.grain,g);assert.equal(E.factionMoney(s,'shu'),m-150);const before=JSON.stringify(s);for(const [owner,id,city] of [['shu','wellfields',c.id],['shu','canals',c.id],['wei','wellfields',c.id],['wei','wellfields','wuguan']])assert(!E.startResearch(s,owner,id,city).ok);assert.equal(JSON.stringify(s),before);});
test('prerequisites, insufficient grain and siege block starts without spending',()=>{const s=game();assert(!E.startResearch(s,'shu','equalfields','jiangling').ok);E.city(s,'jiangling').grain=399;assert(!E.startResearch(s,'shu','wellfields','jiangling').ok);E.city(s,'jiangling').grain=4000;E.send(s,'xiangyang','jiangling',.5,'xia');s.armies[0].progress=1;assert(!E.startResearch(s,'shu','wellfields','jiangling').ok);});
test('completion is exact, survives loading and is never duplicated',()=>{const s=game();E.startResearch(s,'shu','wellfields','jiangling');advance(s,59.5);assert.equal(E.technologyBonus(s,'shu','grain'),0);const loaded=E.validate(JSON.parse(JSON.stringify(s)));advance(s,.5);advance(loaded,.5);assert.deepEqual(loaded,s);assert.equal(E.technologyBonus(s,'shu','grain'),.07);advance(s,1);assert.deepEqual(s.research.shu.completed,['wellfields']);assert.equal(s.research.shu.active,null);});
test('a step crossing completion splits production at the boundary',()=>{const s=game(),c=E.city(s,'jiangling');E.startResearch(s,'shu','wellfields',c.id);advance(s,59.75);c.grainRate=4;c.governor=null;const before=c.grain;E.tick(s,.5);assert(Math.abs(c.grain-before-(4*.75*.25+4*.75*1.07*.25))<1e-9);});
test('research follows its faction when the funding city changes owner',()=>{const s=game();E.startResearch(s,'shu','wellfields','jiangling');E.city(s,'jiangling').owner='wei';E.city(s,'jiangling').governor=null;for(const h of s.heroes)if(h.city==='jiangling'){h.city='yongan';}advance(s,60);assert.equal(E.technologyBonus(s,'shu','grain'),.07);assert.equal(E.technologyBonus(s,'wei','grain'),0);E.validate(s);});
test('production bonuses stack within a faction but preserve stoppage and capacity',()=>{const s=game(),c=E.city(s,'jiangling');c.grainRate=4;c.rate=2;c.troops=100;const grain=E.grainProduction(s,c),recruit=E.recruitmentRate(s,c);done(s,'shu',['wellfields','terraces','canals','waterwheel','colonies','equalfields','households','granary','drillground','barracks']);assert(Math.abs(E.grainProduction(s,c)/grain-1.56)<1e-9);assert(Math.abs(E.recruitmentRate(s,c)/recruit-1.18)<1e-9);c.publicSupport=19;assert.equal(E.grainProduction(s,c),0);assert.equal(E.recruitmentRate(s,c),0);c.publicSupport=100;c.grain=E.cityGrainCapacity(c,s);assert.equal(E.grainProduction(s,c),0);c.troops=E.cityRecruitLimit(c);assert.equal(E.recruitmentRate(s,c),0);assert.equal(E.cityCapacity(c),2100);});
test('wall and public-support recovery bonuses do not affect negative public support or other factions',()=>{const s=game(),c=E.city(s,'jiangling');s.heroes.find(h=>h.id==='liu').city=null;c.publicSupport=80;const repair=E.wallRepairRate(s,c),wear=E.siegeWear(s,c),support=E.publicSupportRate(s,c);done(s,'shu',E.TECHNOLOGIES.map(t=>t.id));assert(Math.abs(E.wallRepairRate(s,c)/repair-1.30)<1e-9);assert(Math.abs(E.siegeWear(s,c)/wear-.84)<1e-9);assert(Math.abs(E.publicSupportRate(s,c)/support-1.40)<1e-9);c.durability=0;assert.equal(E.publicSupportRate(s,c),-.5);assert.equal(E.technologyBonus(s,'wei','repair'),0);});
test('academy shortens only new research and infirmary raises wounded conversion',()=>{
 const s=game();assert.equal(E.researchQuote(s,'shu','wellfields','jiangling').duration,60);done(s,'shu',['households','office','granary','relief','academy']);assert(Math.abs(E.researchQuote(s,'shu','wellfields','jiangling').duration-54)<1e-9);E.startResearch(s,'shu','wellfields','jiangling');assert(Math.abs(s.research.shu.active.readyAt-54)<1e-9);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
 const old=game();E.startResearch(old,'shu','wellfields','jiangling');old.research.shu.completed.push('households','office','granary','relief','academy');const readyAt=old.research.shu.active.readyAt;E.validate(old);assert.equal(old.research.shu.active.readyAt,readyAt);
 const unitGame=require('./testing-fixtures.cjs').fundedGame(E);E.send(unitGame,'jiangling','xiangyang',.4,'liu');const army=unitGame.armies[0];E.dealTroopLoss(unitGame,army,100);assert.equal(army.wounded,35);
 const hospitalGame=require('./testing-fixtures.cjs').fundedGame(E);E.send(hospitalGame,'jiangling','xiangyang',.4,'liu');const treated=hospitalGame.armies[0];done(hospitalGame,'shu',['drillground','barracks','infirmary']);E.dealTroopLoss(hospitalGame,treated,100);assert.equal(treated.wounded,40);
});
test('post road shortens the same road march by eight percent',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);E.send(s,'jiangling','xiangyang',.4,'liu');const army=s.armies[0],base=E.armyTravelTime(s,army);done(s,'shu',['market','inn','postRoad']);assert(Math.abs(E.armyTravelTime(s,army)-base*.92)<1e-9);
 army.progress=.4;const loaded=JSON.parse(JSON.stringify(s));E.validate(loaded);E.validate(loaded);assert.deepEqual(loaded,s);assert(Math.abs(E.armyTravelTime(loaded,loaded.armies[0])-base*.92)<1e-9);
});
test('infirmary recovery adds with a faction tech sharing the effect',()=>{
 const healed=(ids,profile)=>{const s=require('./testing-fixtures.cjs').fundedGame(E);if(profile)s.factionTechnologyProfiles={shu:profile};E.send(s,'jiangling','yongan',.4,'liu');const a=s.armies[0];a.camped=true;a.campClock=0;a.woundedClock=0;a.wounded=100;a.morale=100;done(s,'shu',ids);const troops=a.troops;advance(s,6);return a.troops-troops;};
 assert.equal(healed(['drillground','barracks','infirmary']),6);
 assert.equal(healed(['drillground','barracks','infirmary','yt_mutualAid'],'yellowTurbans'),12);
});
test('乡里互助给本势力全部城市产粮+10%与民心自然恢复+30%',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.factionTechnologyProfiles={shu:'yellowTurbans'};
 const c=E.city(s,'jiangling');c.grainRate=4;c.rate=2;c.troops=100;c.publicSupport=80;c.governor=null;c.grain=0;c.durability=E.cityMaxDurability(c,s);
 const grain=E.grainProduction(s,c),support=E.publicSupportRate(s,c);
 assert(grain>0&&support>0,'对照产量与民心恢复须为正值');
 done(s,'shu',['yt_mutualAid']);
 assert(Math.abs(E.grainProduction(s,c)/grain-1.1)<1e-9);
 assert(Math.abs(E.publicSupportRate(s,c)/support-1.3)<1e-9);
 assert.equal(E.technologyBonus(s,'wei','grain'),0,'其他势力拿不到黄巾科技');
 assert.equal(E.technologyBonus(s,'wei','supportRecovery'),0);
});
test('military law lowers combat morale loss without touching starvation',()=>{
 const D=require('./jiufa-fixtures.cjs').engineExposing('combatMoraleLossRate'),s=game();E.send(s,'jiangling','xiangyang',.4,'liu');const a=s.armies[0],rate=D.combatMoraleLossRate(s,a);
 done(s,'shu',['drillground','barracks','militaryLaw']);assert(Math.abs(D.combatMoraleLossRate(s,a)-rate*.85)<1e-9,'自然战斗士气流失准确减少15%');
 const starved=ids=>{const s=require('./testing-fixtures.cjs').fundedGame(E);E.send(s,'jiangling','yongan',.4,'liu');const a=s.armies[0];a.morale=100;done(s,'shu',ids);assert(E.applyNamedStatus(s,a,'starvation',20));advance(s,9);return a.morale;};
 assert.equal(starved([]),97);
 assert.equal(starved(['drillground','barracks','militaryLaw']),97);
 const field=ids=>{const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;E.send(s,'jiangling','xiangyang',.4,'liu');E.send(s,'xiangyang','jiangling',.4,'xia');done(s,'shu',ids);advance(s,20);return s.armies.find(a=>a.owner==='shu');};
 const base=field([]),law=field(['drillground','barracks','militaryLaw']);
 assert(base.fighting&&law.fighting);
 assert.equal(law.morale,base.morale);
 assert(law.moraleClock<base.moraleClock);
});
test('military research increases normal damage without changing troop cap',()=>{const s=game();s.heroes=[];const a={owner:'shu',troops:700,morale:100},b={owner:'wei',troops:1000,morale:100};const initial=E.losses(s,a,b,0,0,()=>1).b;done(s,'shu',['drillground','barracks','commandery','training']);assert(E.losses(s,a,b,0,0,()=>1).b>initial);assert.equal(E.troopLimit(s,null),400);});
test('malformed v17 and invalid old research are rejected',()=>{for(const change of [s=>delete s.research,s=>delete s.research.wei,s=>s.research.shu.completed=['missing'],s=>s.research.shu.completed=['wellfields','wellfields'],s=>s.research.shu.completed=['equalfields'],s=>s.research.shu.active={id:'wellfields',city:'jiangling',startedAt:0,readyAt:1},s=>s.research.shu.active={id:'wellfields',city:'wuguan',startedAt:0,readyAt:60},s=>{s.version=16;s.research=null;}]){const s=game();change(s);assert.throws(()=>E.validate(s));}});
test('AI researches with ample grain but keeps scarce reserves',()=>{for(const stocked of [false,true]){const s=game();s.time=60;for(const c of s.cities){c.troops=100;c.grain=stocked?6000:200;}s.aiClock=9;E.tick(s,.25);assert.equal(!!s.research.wei.active,stocked);assert.equal(!!s.research.wu.active,stocked);}});
test('ended games cannot start or advance research',()=>{const s=game();E.startResearch(s,'shu','wellfields','jiangling');s.ended=true;const before=JSON.stringify(s);assert(!E.startResearch(s,'wei','wellfields','changan').ok);E.tick(s,100);assert.equal(JSON.stringify(s),before);});
test('UI exposes branches, funding, prerequisites, start and empty placeholders',()=>{const h=createHarness(true),s=game();h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('research-open').onclick();assert(h.get('research-dialog').open);assert(h.get('research-tree').innerHTML.includes('井田'));assert(h.get('research-tree').innerHTML.includes('<path'));h.get('research-city').value='jiangling';h.get('research-tree').onclick({target:{closest:()=>({dataset:{research:'wellfields'}})}});assert(h.get('research-progress').innerHTML.includes('正在研究'));h.get('save').onclick();const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));assert.equal(saved.research.shu.active.id,'wellfields');for(const branch of ['commerce','faction']){h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch}})}});assert(!h.get('research-tree').innerHTML.includes('data-research'));}h.get('research-close').onclick();assert(!h.get('research-dialog').open);});
test('research closes on backdrop clicks but keeps inner whitespace and controls open',()=>{const h=createHarness(true),d=h.get('research-dialog');h.get('research-open').onclick();d.getBoundingClientRect=()=>({left:100,right:900,top:80,bottom:650});d.onclick({target:d,clientX:110,clientY:90});assert(d.open);d.onclick({target:h.get('research-city'),clientX:50,clientY:50});assert(d.open);d.onclick({target:d,clientX:50,clientY:90});assert(!d.open);});
test('research modal freezes time and preserves running or manually paused state on close',()=>{for(const originallyPaused of [false,true]){const h=createHarness(true),s=game();h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();if(!originallyPaused)h.get('pause').onclick();const time=()=>{h.get('save').onclick();return JSON.parse(h.storage.get('sanguo-demo-v1')).time;};const before=time();h.get('research-open').onclick();h.tick();assert.equal(time(),before);assert.equal(h.get('research-pause').disabled,true);h.get('research-close').onclick();h.tick();assert.equal(time(),before+(originallyPaused?0:.25));}});
test('栈道转输新立项需要修整粮道和蒋琬驻汉中，旧档进度保留',()=>{
  const {make,copy}=require('./jiufa-fixtures.cjs'),s=make('shu'),r=s.research.shu,c=E.city(s,'hanzhong'),id='jf_shu_plank_transport',merit='jf_jiangwan_hanzhong';
  c.grain=3000;c.money=3000;
  r.completed.push('jf_hanzhong_tuntian','jf_shu_supply_road');
  const before=JSON.stringify(s);assert.equal(E.startResearch(s,'shu',id,c.id).ok,false);assert.equal(JSON.stringify(s),before,'缺功业时不扣资源');
  s.time=4000;E.tick(s,0);assert(r.completed.includes(merit));
  r.completed=r.completed.filter(x=>x!=='jf_shu_supply_road');assert.equal(E.researchQuote(s,'shu',id,c.id).ok,false,'仅功业不够');
  r.completed.push('jf_shu_supply_road');assert.equal(E.startResearch(s,'shu',id,c.id).ok,true);
  const legacy=copy(s);legacy.research.shu.completed=legacy.research.shu.completed.filter(x=>x!==merit);delete legacy.research.shu.eventAt[merit];
  assert.equal(E.validate(legacy).research.shu.active.id,id,'旧档在研不失效');assert(!legacy.research.shu.completed.includes(merit),'不补发功业');
  legacy.research.shu.active=null;legacy.research.shu.completed.push(id);E.validate(legacy);const stable=copy(legacy);E.validate(legacy);assert.deepEqual(legacy,stable);
  legacy.research.shu.completed=legacy.research.shu.completed.filter(x=>x!=='jf_shu_supply_road');assert.throws(()=>E.validate(legacy),/科技前置缺失/,'原有前置仍严格校验');
});
test('雍凉屯垦需梯田与236年，收费一次、按时完成并永久改善魏国两项科技',()=>{
  const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs'),s=make('wei'),id='jf_wei_yongliang_farming',T=E.technologyCatalogue,t=T.find(id),c=E.city(s,'wuwei');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),read=(state,id)=>E.technologyEffects(state,'wei',T.find(id));
  assert.deepEqual(t.requires,['terraces']);assert.deepEqual(t.researchGate,{calendar:{year:236,month:1}});assert.equal(t.duration,60);
  c.grain=5000;c.money=3000;c.governor=null;
  assert(!E.startResearch(s,'wei',id,c.id).ok);s.research.wei.completed.push('wellfields','terraces');s.time=1499.75;E.tick(s,0);
  assert.match(E.researchQuote(s,'wei',id,c.id).reason,/236年1月/);
  const blocked=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),blocked);
  s.time=1500;E.tick(s,0);c.grain=5000;c.money=3000;const quote=E.researchQuote(s,'wei',id,c.id);
  assert(quote.ok);assert.equal(quote.cost,2000);assert.equal(quote.moneyCost,1200);assert.equal(quote.duration,60);
  const grain=c.grain,money=E.factionMoney(s,'wei'),fatigue=read(s,'jf_wei_fatigue'),expedition=read(s,'jf_wei_expedition');
  assert(E.startResearch(s,'wei',id,c.id).ok);near(c.grain,grain-2000);near(E.factionMoney(s,'wei'),money-1200);
  const started=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),started);
  s.time=s.research.wei.active.readyAt-.25;E.tick(s,0);assert(!s.research.wei.completed.includes(id));E.tick(s,.25);assert(s.research.wei.completed.includes(id));
  near(read(s,'jf_wei_fatigue').grain-fatigue.grain,.1);near(read(s,'jf_wei_expedition').sortieGrainReduction-expedition.sortieGrainReduction,.1);near(read(s,'jf_wei_expedition').marchMoneyIncrease-expedition.marchMoneyIncrease,-.05);
  const base=E.validate(copy(s));base.research.wei.completed=base.research.wei.completed.filter(x=>x!==id);
  near(E.expeditionGrain(100,base,E.city(base,c.id))-E.expeditionGrain(100,s,c),20);
  const internal=engineExposing('marchMoneyRate');near(internal.marchMoneyRate(base,'wei')-internal.marchMoneyRate(s,'wei'),.01);
  near(E.technologyBonus(s,'shu','grain'),E.technologyBonus(base,'shu','grain'));near(E.technologyBonus(s,'shu','sortieGrainReduction'),E.technologyBonus(base,'shu','sortieGrainReduction'));
  assert(!E.researchQuote(s,'shu',id,'hanzhong').ok);const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  const old=E.validate(copy(base));assert(!old.research.wei.completed.includes(id),'旧档不会自动补研究');
  assert(!T.treeFor('jiufaShu','jiufa-253').some(x=>x.id===id));
});
test('边军轮戍需雍凉屯垦，收费与完成边界正确，永久改善与前置叠加',()=>{
  const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs'),s=make('wei'),T=E.technologyCatalogue,id='jf_wei_border_rotation',t=T.find(id),c=E.city(s,'wuwei');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),read=id=>E.technologyEffects(s,'wei',T.find(id));
  assert.deepEqual(t.requires,['jf_wei_yongliang_farming']);assert.equal(t.cost,2000);assert.equal(t.moneyCost,1500);assert.equal(t.duration,80);
  s.time=1500;E.tick(s,0);c.grain=5000;c.money=4000;c.governor=null;s.research.wei.completed.push('wellfields','terraces');
  const blocked=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),blocked);
  s.research.wei.completed.push('jf_wei_yongliang_farming');
  const fatigue=read('jf_wei_fatigue'),expedition=read('jf_wei_expedition'),grain=c.grain,money=E.factionMoney(s,'wei');
  const quote=E.startResearch(s,'wei',id,c.id);assert(quote.ok);assert.equal(quote.duration,80);near(c.grain,grain-2000);near(E.factionMoney(s,'wei'),money-1500);
  const started=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),started);
  s.time=s.research.wei.active.readyAt-.25;E.tick(s,0);assert(!s.research.wei.completed.includes(id));E.tick(s,.25);assert(s.research.wei.completed.includes(id));
  near(read('jf_wei_fatigue').movementSpeed-fatigue.movementSpeed,.1);near(read('jf_wei_fatigue').grain,fatigue.grain);
  near(read('jf_wei_expedition').sortieGrainReduction-expedition.sortieGrainReduction,.1);near(read('jf_wei_expedition').marchMoneyIncrease-expedition.marchMoneyIncrease,-.05);
  const base=E.validate(copy(s));base.research.wei.completed=base.research.wei.completed.filter(x=>x!==id);
  near(E.expeditionGrain(100,base,E.city(base,c.id))-E.expeditionGrain(100,s,c),20);
  const internal=engineExposing('marchMoneyRate');near(internal.marchMoneyRate(base,'wei')-internal.marchMoneyRate(s,'wei'),.01);
  for(const key of ['movementSpeed','sortieGrainReduction','marchMoneyIncrease'])near(E.technologyBonus(s,'shu',key),E.technologyBonus(base,'shu',key));
  const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  const old=E.validate(copy(base));assert(!old.research.wei.completed.includes(id));assert(!E.researchQuote(s,'shu',id,'hanzhong').ok);
});
test('洛阳整饬238年解锁，永久减轻魏后方三项生产减益5个百分点',()=>{
  const {make,copy}=require('./jiufa-fixtures.cjs'),s=make('wei'),T=E.technologyCatalogue,id='jf_wei_luoyang_reform',t=T.find(id),c=E.city(s,'wuwei');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  assert.deepEqual(t.requires,[]);assert.deepEqual(t.researchGate,{calendar:{year:238,month:1}});assert.equal(t.cost,1000);assert.equal(t.moneyCost,1300);assert.equal(t.duration,80);
  s.time=3899.75;E.tick(s,0);c.grain=5000;c.money=4000;c.governor=null;
  assert.match(E.researchQuote(s,'wei',id,c.id).reason,/238年1月/);const blocked=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),blocked);
  s.time=3900;E.tick(s,0);const grain=c.grain,money=E.factionMoney(s,'wei'),before=E.technologyEffects(s,'wei',T.find('jf_wei_beijiang')).rearProduction;
  const quote=E.startResearch(s,'wei',id,c.id);assert(quote.ok);assert.equal(quote.duration,72,'崇文观已有10%研究耗时优惠');near(c.grain,grain-1000);near(E.factionMoney(s,'wei'),money-1300);
  const started=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),started);
  s.time=s.research.wei.active.readyAt-.25;E.tick(s,0);assert(!s.research.wei.completed.includes(id));E.tick(s,.25);assert(s.research.wei.completed.includes(id));
  near(E.technologyEffects(s,'wei',T.find('jf_wei_beijiang')).rearProduction-before,.05);
  const base=E.validate(copy(s));base.research.wei.completed=base.research.wei.completed.filter(x=>x!==id);
  for(const cityId of ['wei-rear','changan','shu-rear']){
    const a=E.city(s,cityId),b=E.city(base,cityId);a.troops=b.troops=100;a.grain=b.grain=100;a.money=b.money=100;
    for(const [read,key] of [[E.recruitmentRate,'recruit'],[E.grainProduction,'grain'],[E.moneyProduction,'money']]){
      const denominator=1+E.technologyBonus(base,a.owner,key)+E.technologyBonus(base,a.owner,'rearProduction');
      near(read(s,a),read(base,b)*(cityId==='wei-rear'?(denominator+.05)/denominator:1));
    }
  }
  const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  E.validate(base);assert(!base.research.wei.completed.includes(id),'旧档不自动补研究');assert(!E.researchQuote(s,'shu',id,'hanzhong').ok);
});
test('关中转饷仅需驿道，按1300粮1800钱60秒研究并永久改善行军费15个百分点',()=>{
  const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs'),s=make('wei'),T=E.technologyCatalogue,id='jf_wei_guanzhong_supply',t=T.find(id),c=E.city(s,'wuwei');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  assert.deepEqual(t.requires,['postRoad']);assert.equal(t.researchGate,undefined);assert.equal(t.cost,1300);assert.equal(t.moneyCost,1800);assert.equal(t.duration,60);
  c.grain=5000;c.money=4000;c.governor=null;const blocked=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),blocked);
  const unlock=id=>{if(s.research.wei.completed.includes(id))return;for(const prerequisite of T.find(id).requires)unlock(prerequisite);s.research.wei.completed.push(id);};unlock('postRoad');
  const before=E.technologyEffects(s,'wei',T.find('jf_wei_expedition')),grain=c.grain,money=E.factionMoney(s,'wei');
  const quote=E.startResearch(s,'wei',id,c.id);assert(quote.ok);assert.equal(quote.duration,60);near(c.grain,grain-1300);near(E.factionMoney(s,'wei'),money-1800);
  const started=JSON.stringify(s);assert(!E.startResearch(s,'wei',id,c.id).ok);assert.equal(JSON.stringify(s),started);
  s.time=s.research.wei.active.readyAt-.25;E.tick(s,0);assert(!s.research.wei.completed.includes(id));E.tick(s,.25);assert(s.research.wei.completed.includes(id));
  const after=E.technologyEffects(s,'wei',T.find('jf_wei_expedition'));near(after.marchMoneyIncrease-before.marchMoneyIncrease,-.15);near(after.sortieGrainReduction,before.sortieGrainReduction);
  const base=E.validate(copy(s));base.research.wei.completed=base.research.wei.completed.filter(x=>x!==id);
  const internal=engineExposing('marchMoneyRate');near(internal.marchMoneyRate(base,'wei')-internal.marchMoneyRate(s,'wei'),.03);
  near(E.expeditionGrain(100,s,c),E.expeditionGrain(100,base,E.city(base,c.id)));near(E.technologyBonus(s,'shu','marchMoneyIncrease'),E.technologyBonus(base,'shu','marchMoneyIncrease'));
  const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  E.validate(base);assert(!base.research.wei.completed.includes(id));assert(!E.researchQuote(s,'shu',id,'hanzhong').ok);
});
test('养士息民241年解锁，永久改善劳民伤财民心恢复和税收各10个百分点',()=>{
  const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs'),s=make('shu'),T=E.technologyCatalogue,id='jf_shu_rest_people',t=T.find(id),c=E.city(s,'hanzhong');
  const {completeResearch,awardEventTech}=engineExposing('completeResearch','awardEventTech');
  const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
  assert.deepEqual(t.requires,['canals','terraces','jf_shu_shoushi']);assert.deepEqual(t.researchGate,{calendar:{year:241,month:1}});assert.equal(t.cost,1000);assert.equal(t.moneyCost,1200);assert.equal(t.duration,60);
  s.time=7499.75;
  c.grain=5000;c.money=3000;c.governor=null;s.research.shu.completed.push('wellfields');
  for(const only of ['canals','terraces']){
    s.research.shu.completed=s.research.shu.completed.filter(x=>!['canals','terraces'].includes(x));s.research.shu.completed.push(only);
    const blocked=JSON.stringify(s);assert(!E.startResearch(s,'shu',id,c.id).ok);assert.equal(JSON.stringify(s),blocked);
  }
  s.research.shu.completed.push('canals');
  s.time=7500;assert.match(E.researchQuote(s,'shu',id,c.id).reason,/前置/);
  s.time=200;assert(awardEventTech(s,'shu','jf_guobing'));
  s.research.shu.completed.push('jf_shu_shoushi');
  s.time=7499.75;assert.match(E.researchQuote(s,'shu',id,c.id).reason,/241年1月/);
  s.time=7500;const before=E.technologyEffects(s,'shu',T.find('jf_shu_laomin')),grain=c.grain,money=E.factionMoney(s,'shu');
  const quote=E.startResearch(s,'shu',id,c.id);assert(quote.ok);assert.equal(quote.duration,60);near(c.grain,grain-1000);near(E.factionMoney(s,'shu'),money-1200);
  const started=JSON.stringify(s);assert(!E.startResearch(s,'shu',id,c.id).ok);assert.equal(JSON.stringify(s),started);
  const oldQueue=copy(s);oldQueue.research.shu.completed=oldQueue.research.shu.completed.filter(id=>id!=='jf_shu_shoushi');oldQueue.time=6000;oldQueue.research.shu.active.startedAt=5999;oldQueue.research.shu.active.readyAt=6059;
  const resumed=E.validate(oldQueue);resumed.time=6059;completeResearch(resumed);assert(resumed.research.shu.completed.includes(id));assert(E.validate(resumed).research.shu.completed.includes(id));
  s.time=s.research.shu.active.readyAt-.25;completeResearch(s);assert(!s.research.shu.completed.includes(id));s.time+=.25;completeResearch(s);assert(s.research.shu.completed.includes(id));
  const after=E.technologyEffects(s,'shu',T.find('jf_shu_laomin'));near(after.supportRecovery-before.supportRecovery,.1);near(after.money-before.money,.1);near(after.grain,before.grain);
  const base=E.validate(copy(s));base.research.shu.completed=base.research.shu.completed.filter(x=>x!==id);
  const b=E.city(base,c.id);c.publicSupport=b.publicSupport=50;c.durability=b.durability=c.maxDurability;c.money=b.money=100;c.grain=b.grain=100;
  const recovery=state=>1+E.technologyBonus(state,'shu','support')+E.technologyBonus(state,'shu','supportRecovery');
  assert(E.publicSupportRate(base,b)>0);near(E.publicSupportRate(s,c),E.publicSupportRate(base,b)*recovery(s)/recovery(base));
  near(E.moneyProduction(s,c),E.moneyProduction(base,b)*(1+E.technologyBonus(s,'shu','money'))/(1+E.technologyBonus(base,'shu','money')));
  near(E.grainProduction(s,c),E.grainProduction(base,b));near(E.technologyBonus(s,'wei','supportRecovery'),E.technologyBonus(base,'wei','supportRecovery'));near(E.technologyBonus(s,'wei','money'),E.technologyBonus(base,'wei','money'));
  const saved=E.validate(copy(s)),stable=copy(saved);E.validate(saved);assert.deepEqual(saved,stable);
  E.validate(base);assert(!base.research.shu.completed.includes(id));assert(!E.researchQuote(s,'wei',id,'wuwei').ok);
});
test('陇右争险改由陈仓修垒解锁，旧档保留关中守备路线已完成与在研记录',()=>{
  const {make,copy}=require('./jiufa-fixtures.cjs'),s=make('wei'),id='jf_wei_longyou_counterattack',c=E.city(s,'wuwei');
  assert.deepEqual(E.technologyCatalogue.find(id).requires,['jf_wei_chencang_walls']);
  s.time=7500;c.grain=8000;c.money=3000;
  const r=s.research.wei;
  r.completed.push('wellfields','canals','lumber','jf_wei_guanzhong_drill','jf_wei_guanzhong_defense');
  assert.match(E.researchQuote(s,'wei',id,c.id).reason,/前置/);
  r.completed=r.completed.filter(id=>id!=='jf_wei_guanzhong_defense');
  r.completed.push('jf_wei_chencang_walls');
  assert(E.startResearch(s,'wei',id,c.id).ok);
  const saved=copy(s);saved.research.wei.completed=saved.research.wei.completed.filter(id=>id!=='jf_wei_chencang_walls');
  saved.research.wei.completed.push('jf_wei_guanzhong_defense');
  assert.equal(E.validate(saved).research.wei.active.id,id);
  saved.research.wei.active=null;saved.research.wei.completed.push(id);
  assert(E.validate(saved).research.wei.completed.includes(id));
  assert(!saved.research.wei.completed.includes('jf_wei_chencang_walls'));
});
for(const [id,owner,gate,prerequisite,cityId,grain,money,duration,improvement] of [
  ['jf_shu_baishui_defense','shu',8700,'jf_shu_qinling_garrisons','hanzhong',1300,1000,90,null],
  ['jf_wei_luoyang_registry','wei',7500,'jf_wei_luoyang_reform','wuwei',1600,1600,120,{recruit:.1}],
  ['jf_wei_guanxi_drill','wei',9900,'jf_wei_border_rotation','wuwei',1700,1400,100,{attack:.1,movementSpeed:.05}]
]){
  const T=E.technologyCatalogue,t=T.find(id);
  test(`${t.name}按日期和前置开放，支付资源并完成后生效`,()=>{
    const {make,engineExposing}=require('./jiufa-fixtures.cjs');
    const {completeResearch,siteSiegeDefenseDamageFactor}=engineExposing('completeResearch','siteSiegeDefenseDamageFactor');
    const s=make(owner),c=E.city(s,cityId),r=s.research[owner];
    const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
    const readEffect=()=>Object.fromEntries(Object.entries(E.technologyEffects(s,owner,T.find('jf_wei_fatigue'))));
    c.grain=5000;c.money=4000;s.time=gate;
    assert.match(E.researchQuote(s,owner,id,cityId).reason,/前置/);
    r.completed.push(prerequisite);s.time=gate-.25;
    assert.match(E.researchQuote(s,owner,id,cityId).reason,new RegExp(`${t.researchGate.calendar.year}年1月`));
    s.time=gate;
    const beforeMoney=E.factionMoney(s,owner);
    const before=improvement?readEffect():null;
    assert.equal(E.startResearch(s,owner,id,cityId).ok,true);
    near(c.grain,5000-grain);near(E.factionMoney(s,owner),beforeMoney-money);
    assert.equal(r.active.readyAt,gate+duration);
    s.time=r.active.readyAt;completeResearch(s);assert(r.completed.includes(id));
    if(improvement){
      for(const [key,amount] of Object.entries(readEffect()))near(amount,before[key]+(improvement[key]??0));
    }else{
      const pass=E.city(s,'baishui');
      near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:baishui'),.2);
      near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:yangping'),.1);
      assert(siteSiegeDefenseDamageFactor(s,pass.owner,pass.id)<1);
      pass.owner='wei';near(siteSiegeDefenseDamageFactor(s,pass.owner,pass.id),1);
      pass.owner='shu';assert(siteSiegeDefenseDamageFactor(s,pass.owner,pass.id)<1);
    }
  });
}
test('关西阅武自238年1月起开放并仍要求两项前置',()=>{
  const {make}=require('./jiufa-fixtures.cjs');
  const s=make('wei'),id='jf_wei_frontier_muster',c=E.city(s,'wuwei');
  c.grain=5000;c.money=4000;
  s.time=3900;
  s.research.wei.completed.push('jf_wei_border_rotation');
  assert(!E.researchQuote(s,'wei',id,c.id).ok);
  s.research.wei.completed.push('militaryLaw');
  s.time-=.25;
  assert.match(E.researchQuote(s,'wei',id,c.id).reason,/238年1月/);
  s.time+=.25;
  assert(E.researchQuote(s,'wei',id,c.id).ok);
});
test('九伐魏国中期三项科技按日期解锁，并作用于各自的补给、伤兵与攻城路径',()=>{
  const {make,engineExposing}=require('./jiufa-fixtures.cjs');
  const X=engineExposing('completeResearch','siegeArmyWear');
  const s=make('wei'),c=E.city(s,'chencang'),target=E.city(s,'yangping');
  const cases=[
    ['jf_wei_longyou_supply_posts',2100],
    ['jf_wei_guanzhong_infirmaries',2700],
    ['jf_wei_chencang_advance',4500]
  ];
  const army={owner:'wei',hero:null,deputies:[],troops:260,from:c.id,to:target.id,march:{origin:c.id,destination:target.id}};
  const convoy=(from,to)=>E.quoteSupplyTransport(s,'wei',from,to,1).time;
  const grainCost=()=>E.previewExpedition(s,c.id,(260+1e-7)/c.troops,null,null,[],[],target.id,{via:target.id,direct:true}).cost;
  for(const [id,due] of cases){
    const tech=E.technologyCatalogue.find(id);
    s.time=due;
    assert(!E.researchQuote(s,'wei',id,c.id).ok,'须完成科技前置');
    s.research.wei.completed.push(...tech.requires.filter(t=>!s.research.wei.completed.includes(t)));
    Object.assign(c,{grain:8500,money:5000});
    s.time=due-.25;
    assert(!E.researchQuote(s,'wei',id,c.id).ok,'中期开放日前无法立项');
    s.time=due;
    const baseline={convoy:convoy('tianshui','qishan'),reverse:convoy('qishan','tianshui'),grain:grainCost(),wear:X.siegeArmyWear(s,army,target)};
    const order=E.startResearch(s,'wei',id,c.id);
    assert(order.ok,order.reason);
    const grainBeforeCompletion=grainCost();
    s.time=s.research.wei.active.readyAt;X.completeResearch(s);
    assert(s.research.wei.completed.includes(id));
    if(id==='jf_wei_longyou_supply_posts'){
      assert(baseline.convoy>0);
      assert(Math.abs(convoy('tianshui','qishan')*1.25-baseline.convoy)<1e-8);
      assert.equal(convoy('qishan','tianshui'),baseline.reverse);
    }
    if(id==='jf_wei_guanzhong_infirmaries')assert.equal(E.technologyBonus(s,'wei','woundedRecoveryRatio'),.09);
    if(id==='jf_wei_chencang_advance'){
      assert.equal(grainBeforeCompletion,baseline.grain);
      assert(Math.abs(grainCost()-baseline.grain*.88)<=1);
      assert(Math.abs(X.siegeArmyWear(s,army,target)-baseline.wear*1.1)<1e-8);
      assert.equal(X.siegeArmyWear(s,{...army,march:{origin:'mei',destination:target.id}},target),baseline.wear);
    }
  }
});
console.log(`${passed} research tests passed (UI via DOM adapter)`);
