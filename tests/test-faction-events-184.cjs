const assert=require('node:assert/strict'),E=require('../src/engine.js'),G=require('../src/scenario-war.js'),{fundedGame}=require('./testing-fixtures.cjs');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const near=(a,b,msg)=>assert(Math.abs(a-b)<1e-7,msg||`${a} != ${b}`),copy=s=>JSON.parse(JSON.stringify(s));
function game(profile){const s=fundedGame(E);s.factionTechnologyProfiles={shu:profile};for(const c of s.cities){c.governor=null;c.grain=10000;c.money=10000;c.publicSupport=100;c.rate=0;c.grainRate=0;c.moneyRate=0;}return s;}
function unlock(s,ids){for(const id of ids){const t=E.factionTechnologies(s,'shu').find(t=>t.id===id);assert(t,id);unlock(s,t.requires);if(!s.research.shu.completed.includes(id))s.research.shu.completed.push(id);}}
function step(s,dt){s.aiClock=-10000;E.tick(s,dt);s.aiClock=0;}
function moveHero(s,id,city){const h=s.heroes.find(h=>h.id===id);h.city=city;h.owner=E.city(s,city).owner;delete h.army;return h;}
function clearFights(s){for(const a of s.armies){const h=s.heroes.find(h=>h.army===a.id);if(h){delete h.army;h.city='jiangling';}}s.armies=[];}
function fieldArmy(s,{from='jiangling',to='xiangyang',own=320,enemy=400,attachment=null,hero=null,enemyOwner='wei'}={}){
  const src=E.city(s,from);src.troops=Math.max(src.troops,400);
  if(hero)moveHero(s,hero,from);
  assert(E.send(s,from,to,Math.min(.9,Math.max(.05,own/src.troops)),hero,[],attachment),`send ${from}->${to}`);
  const a=s.armies.at(-1);a.troops=own;a.progress=.5;
  const b=copy(a);Object.assign(b,{id:'enemy',owner:enemyOwner,hero:null,deputies:[],troops:enemy,from:a.to,to:a.from,progress:.5,morale:100,fighting:false});
  delete b.march;delete b.eventWatch;delete b.whiteHorseEncounter;delete b.effectBattle;delete b.statuses;delete b.fieldTarget;delete b.banner;
  for(const k of ['cavalry','archers','shields','xiliangCavalry','bingzhouVeterans','whiteHorse','yellowFollowers','flyingBears','imperialGuards','veterans','elites','wounded','woundedCavalry','woundedArchers','woundedShields','woundedXiliangCavalry','woundedBingzhouVeterans','woundedWhiteHorse','woundedYellowFollowers','woundedFlyingBears','woundedImperialGuards'])b[k]=0;
  s.armies.push(b);return {a,b};
}
function finish(s,a,b,limit=200){for(let i=0;i<limit&&b.troops>0&&a.troops>0;i++){s.aiClock=0;E.tick(s,1);}s.aiClock=0;return b.troops<=0&&a.troops>0;}
function reliefTick(s,{white=200,from='yongan',city='jiangling'}={}){
  const c=E.city(s,city),src=E.city(s,from);src.troops=Math.max(src.troops,400);c.troops=Math.max(c.troops,400);
  assert(E.send(s,from,city,.8,null,[],{whiteHorse:white,archers:0,shields:0,cavalry:0}),'relief send');
  const a=s.armies.at(-1);a.progress=1;
  const b=copy(a);Object.assign(b,{id:'siege'+s.time,owner:'wei',hero:null,deputies:[],troops:1,from:a.from,to:a.to,progress:1,morale:100,fighting:false});
  delete b.march;delete b.whiteHorseEncounter;delete b.eventWatch;delete b.effectBattle;delete b.statuses;delete b.fieldTarget;
  for(const k of ['cavalry','archers','shields','xiliangCavalry','bingzhouVeterans','whiteHorse','yellowFollowers','flyingBears','imperialGuards','veterans','elites'])b[k]=0;
  s.armies.push(b);s.battleClock=1;s.aiClock=0;E.tick(s,1);s.aiClock=0;return {a,b,c};
}
function worldPrep(s,id,troops,owner,money=5000){const c=G.city(s,id);c.troops=troops;c.grain=money;c.money=money;c.rate=0;c.grainRate=0;c.moneyRate=0;c.governor=null;if(owner!==undefined)c.owner=owner;return c;}
function worldUnlock(w,owner,ids){for(const id of ids){const t=E.factionTechnologies(w,owner).find(t=>t.id===id);assert(t,id);worldUnlock(w,owner,t.requires);if(!w.research[owner].completed.includes(id))w.research[owner].completed.push(id);}}
function battleStep(w){w.aiClock=-10000;w.battleClock=1;E.tick(w,.25);w.aiClock=0;}

test('黄天当立：8座普通城市触发，跌破后暂停征兵与新军士气加成',()=>{
  const s=game('yellowTurbans');
  for(const id of ['changan','hanzhong','wan','xiangyang','jiangxia'])E.city(s,id).owner='shu';
  step(s,.25);
  assert(s.research.shu.completed.includes('yt_heaven'));
  assert.equal(s.research.shu.ytHeavenAt,undefined);
  const c=E.city(s,'yongan');c.rate=2;c.troops=0;
  const hot=E.recruitmentRate(s,c);
  E.city(s,'jiangxia').owner='wu';
  const cold=E.recruitmentRate(s,c);
  near(cold,hot/1.25);
  E.city(s,'jiangling').troops=400;
  assert(E.send(s,'jiangling','changsha',.3,null));assert.equal(s.armies.at(-1).morale,100);
  E.city(s,'jiangxia').owner='shu';
  assert(E.send(s,'jiangling','changsha',.3,null));assert.equal(s.armies.at(-1).morale,103);
  assert(E.validate(copy(s)));
});

test('党锢解禁：首次失城补民心并开启1200秒研究、征兵加成',()=>{
  const s=game('hanCourt');
  for(const id of ['yongan','shangyong'])E.city(s,id).publicSupport=70;
  const lost=E.city(s,'jiangling');lost.troops=0;E.city(s,'xiangyang').troops=400;
  assert(E.send(s,'xiangyang','jiangling',.4,null));s.armies.at(-1).progress=1;step(s,.25);
  assert.equal(lost.owner,'wei');
  assert(s.research.shu.completed.includes('han_factions'));
  const at=s.research.shu.hanFactionsAt;assert.equal(at,.25);
  assert(E.city(s,'yongan').publicSupport>=80&&E.city(s,'yongan').publicSupport<90);
  assert(E.city(s,'shangyong').publicSupport>=80&&E.city(s,'shangyong').publicSupport<90);
  assert.equal(E.researchQuote(s,'shu','households','yongan').duration,45);
  const city=E.city(s,'yongan');city.rate=2;city.troops=0;
  const hot=E.recruitmentRate(s,city);
  s.time=at+1199;near(E.recruitmentRate(s,city),hot);
  s.time=at+1200;near(E.recruitmentRate(s,city),hot/1.1);assert.equal(E.researchQuote(s,'shu','households','yongan').duration,60);
  E.city(s,'shangyong').troops=0;E.city(s,'wan').troops=400;
  assert(E.send(s,'wan','shangyong',.4,null));s.armies.at(-1).progress=1;step(s,.25);
  assert.equal(s.research.shu.hanFactionsAt,at);
  assert.equal(s.research.shu.completed.filter(id=>id==='han_factions').length,1);
  assert(E.validate(copy(s)));
});

test('入主京师：攻下洛阳即授予（洛阳原主不限汉室），此后本势力普攻永久+10%',()=>{
  function seize(save,from,owner){
    const war=save.war,l=G.city(save,'luoyang');
    worldPrep(save,from,2000,'董卓',9000);
    Object.assign(l,{owner,governor:null,troops:0,grain:900,money:900,durability:1,publicSupport:10,recoveryUntil:0,rate:0,grainRate:0,moneyRate:0});
    assert(E.send(war,from,'luoyang',.4,null),`send ${from}->luoyang`);
    war.armies.at(-1).troops=900;
    for(let i=0;i<200&&l.owner!=='董卓';i++){war.aiClock=0;E.tick(war,1);}
    war.aiClock=0;return l;
  }
  const s=G.create('董卓'),w=s.war;w.armies=[];w.aiClock=0;
  const baseAttack=E.technologyBonus(w,'董卓','attack');
  const l=seize(s,'hulao','张角');
  assert.equal(l.owner,'董卓');
  assert(w.research['董卓'].completed.includes('dz_capital'),'洛阳原主是黄巾同样授予');
  const at=w.research['董卓'].dzCapitalAt;
  assert(at<=w.time&&w.time-at<1,'授予时间记在攻下洛阳当次');
  near(E.technologyBonus(w,'董卓','attack'),baseAttack+.1);
  l.owner='张角';seize(s,'hulao','张角');
  assert.equal(l.owner,'董卓','再次攻下洛阳');
  assert.equal(w.research['董卓'].completed.filter(id=>id==='dz_capital').length,1,'整局只触发一次');
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('收编禁军：连续驻守200秒、失守重置、永久征兵与产粮、限时配属减免',()=>{
  const s=G.create('董卓'),w=s.war;
  const take=(id,owner)=>{const c=G.city(s,id);c.owner=owner;c.governor=null;delete c.skillEvents;delete c.effectBattle;};
  for(const id of ['luoyang','hulao','hangu'])take(id,'董卓');
  step(w,.25);assert.equal(w.research['董卓'].dzGuardSince,.25);
  take('hangu','何进');step(w,.25);assert.equal(w.research['董卓'].dzGuardSince,undefined);
  take('hangu','董卓');step(w,.25);const since=w.research['董卓'].dzGuardSince;assert.equal(since,w.time);
  w.time+=199;step(w,.25);assert(!w.research['董卓'].completed.includes('dz_guard'));
  w.time+=2;step(w,.25);
  assert(w.research['董卓'].completed.includes('dz_guard'));
  const at=w.research['董卓'].dzGuardAt;
  const c=G.city(s,'tianshui');c.rate=2;c.troops=0;
  const hot=E.recruitmentRate(w,c),base=copy(w);
  base.research['董卓'].completed=base.research['董卓'].completed.filter(id=>id!=='dz_guard');
  near(hot,E.recruitmentRate(base,c)*1.2);
  near(E.grainProduction(w,c),E.grainProduction(base,c)*1.1);
  assert.equal(E.technologyBonus(w,'董卓','grain'),.1);
  c.troops=400;
  const training=()=>E.previewExpedition(w,'tianshui',.5,null,{cavalry:100,archers:0,shields:0}).trainingCost;
  assert.equal(training(),170);
  w.time=at+600;assert.equal(training(),200);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('羌胡来附：以少胜多授予士气与600秒骑兵配属减免',()=>{
  const s=game('xiliang');
  const {a,b}=fieldArmy(s,{own:320,enemy:400,attachment:{cavalry:200,archers:0,shields:0},hero:'guan'});
  assert(finish(s,a,b));
  assert(s.research.shu.completed.includes('mt_qiang'));
  const at=s.research.shu.mtQiangAt;assert.equal(at,s.time);
  assert(a.morale>=105&&a.morale<=110,`morale ${a.morale}`);
  E.city(s,'jiangling').troops=400;
  const training=()=>E.previewExpedition(s,'jiangling',.5,null,{cavalry:100,archers:0,shields:0}).trainingCost;
  assert.equal(training(),180);
  s.time=at+600;assert.equal(training(),200);
  const even=game('xiliang'),evenFight=fieldArmy(even,{own:320,enemy:320,attachment:{cavalry:200,archers:0,shields:0},hero:'guan'});
  assert(finish(even,evenFight.a,evenFight.b));assert(!even.research.shu.completed.includes('mt_qiang'));
  const light=game('xiliang'),lightFight=fieldArmy(light,{own:320,enemy:400,attachment:{cavalry:100,archers:0,shields:0},hero:'guan'});
  assert(finish(light,lightFight.a,lightFight.b));assert(!light.research.shu.completed.includes('mt_qiang'));
});

test('并州雄武：混合编成胜利只授予功业，此后新出征部队永久携带普攻+8%与受伤−5%',()=>{
  const s=game('bingzhou');unlock(s,['dy_veterans']);
  const {a,b}=fieldArmy(s,{own:320,enemy:400,attachment:{bingzhouVeterans:100,cavalry:100,archers:0,shields:0},hero:'guan'});
  assert(finish(s,a,b));
  assert(s.research.shu.completed.includes('dy_might'));
  // 达成时不追溯在外部队：触发这支队既不再挂旗，也没有新标记。
  assert.equal(a.banner,undefined);assert.equal(a.bingzhouMight,undefined);
  E.city(s,'jiangling').troops=400;assert(E.send(s,'jiangling','changsha',.3,null));
  const fresh=s.armies.at(-1);assert.equal(fresh.bingzhouMight,true,'达成后新出征部队带标记');
  const reloaded=E.validate(copy(s));assert.equal(reloaded.armies.find(x=>x.id===fresh.id).bingzhouMight,true,'读档后标记保留');
  const legacy=copy(s);legacy.armies.find(x=>x.id===fresh.id).banner='dy_might';
  assert.equal(E.validate(legacy).armies.find(x=>x.id===fresh.id).banner,undefined,'旧军旗在载入时清除');
  const bad=copy(s);bad.armies.find(x=>x.id===fresh.id).bingzhouMight='flag';assert.throws(()=>E.validate(bad),/并州雄武加成记录无效/);
  const results=[];
  for(const might of [false,true]){
    const g=game('bingzhou'),fight=fieldArmy(g,{own:4000,enemy:2000,hero:'guan'});
    fight.a.morale=100;if(might)fight.a.bingzhouMight=true;g.rngState=12345;
    for(let i=0;i<15;i++){g.aiClock=0;E.tick(g,1);}
    results.push({enemy:fight.b.troops,own:fight.a.troops});
  }
  assert(results[1].enemy<results[0].enemy,`并州雄武普攻 ${results[1].enemy} !< ${results[0].enemy}`);
  assert(results[1].own>results[0].own,`并州雄武受伤 ${results[1].own} !> ${results[0].own}`);
});

test('白马解围：解围胜利触发，后续修复20%城防并提高增援速度',()=>{
  const s=game('youzhou');unlock(s,['gs_whiteHorse']);
  E.city(s,'yongan').troops=400;
  assert(E.send(s,'yongan','jiangling',.2,null));
  const reinforcement=s.armies.at(-1),base=E.armyTravelTime(s,reinforcement);
  const c=E.city(s,'jiangling');c.durability=40;
  reliefTick(s);
  assert(s.research.shu.completed.includes('gs_breakSiege'));
  near(E.armyTravelTime(s,reinforcement),base/1.05);
  const before=c.durability;reliefTick(s);
  assert(c.durability-before>E.cityMaxDurability(c,s)*.18,`repair ${c.durability-before}`);
  assert(E.validate(copy(s)));
  const weak=game('youzhou');unlock(weak,['gs_whiteHorse']);E.city(weak,'jiangling').durability=40;
  reliefTick(weak,{white:90});
  assert(!weak.research.shu.completed.includes('gs_breakSiege'));
});

test('州境无事：三城安定触发，粮产与民心恢复+10%，条件破坏暂停',()=>{
  const s=game('liuyan');
  for(const c of s.cities){c.publicSupport=100;c.durability=E.cityMaxDurability(c,s);}
  const c=E.city(s,'jiangling');c.grainRate=10;c.grain=0;c.rate=2;c.troops=0;
  const baseGrain=E.grainProduction(s,c),baseSupport=E.publicSupportRate(s,c);
  step(s,.25);
  assert(s.research.shu.completed.includes('ly_peace'));
  near(E.grainProduction(s,c),baseGrain*1.1);
  near(E.publicSupportRate(s,c),baseSupport*1.1);
  E.city(s,'yongan').publicSupport=84;
  near(E.grainProduction(s,c),baseGrain);near(E.publicSupportRate(s,c),baseSupport);
  E.city(s,'yongan').publicSupport=85;E.city(s,'yongan').durability=E.cityMaxDurability(E.city(s,'yongan'),s)*.85;
  near(E.grainProduction(s,c),baseGrain*1.1);
  E.city(s,'yongan').durability=E.cityMaxDurability(E.city(s,'yongan'),s)*.85-1e-3;
  near(E.grainProduction(s,c),baseGrain);
  assert(s.research.shu.completed.includes('ly_peace'));
  assert(E.validate(copy(s)));
});

test('百战之师：累计五胜每胜普攻+1%封顶+5%，第三胜开600秒出征士气+5且四五胜不刷新',()=>{
  const s=game('sunjian');let thirdAt=null;
  for(let n=0;n<5;n++){
    clearFights(s);
    const {a,b}=fieldArmy(s,{own:320,enemy:400,hero:'guan'});
    assert(finish(s,a,b),`fight ${n+1}`);
    assert.equal(s.research.shu.sjVeteranWins,n+1);
    if(n===0)assert(s.research.shu.completed.includes('sj_veterans'));
    if(n<2)assert.equal(s.research.shu.sjVeteranAt,undefined,'第三胜之前不开士气窗口');
    if(n===2){thirdAt=s.research.shu.sjVeteranAt;assert(thirdAt>0);}
    if(n===4)assert.equal(s.research.shu.sjVeteranAt,thirdAt,'第四、五胜不刷新士气窗口');
  }
  clearFights(s);
  const {a,b}=fieldArmy(s,{own:320,enemy:400,hero:'guan'});
  assert(finish(s,a,b),'sixth fight');
  assert.equal(s.research.shu.sjVeteranWins,5,'满五胜后不再累计');
  clearFights(s);E.city(s,'jiangling').troops=400;
  assert(E.send(s,'jiangling','xiangyang',.5,null));assert.equal(s.armies.at(-1).morale,105);
  s.time=thirdAt+600;E.city(s,'jiangling').troops=400;
  assert(E.send(s,'jiangling','xiangyang',.5,null));assert.equal(s.armies.at(-1).morale,100);
  const loss=wins=>{
    const g=game('sunjian'),fight=fieldArmy(g,{own:4000,enemy:2000,hero:'guan'});
    g.research.shu.sjVeteranWins=wins;if(wins)g.research.shu.completed=['sj_veterans'];
    fight.a.morale=100;g.rngState=12345;
    for(let i=0;i<30;i++){g.aiClock=0;E.tick(g,1);}
    return 2000-fight.b.troops;
  };
  const[l0,l3,l5,l8]=[loss(0),loss(3),loss(5),loss(8)];
  assert(l3>l0&&l5>l3,`胜场逐步提高普攻 ${l0}/${l3}/${l5}`);
  assert.equal(l8,l5,`封顶+5% ${l5} vs ${l8}`);
  assert(Math.abs(l5/l0-1.05)<.01,`五胜普攻倍率 ${l5}/${l0} 应约 1.05`);
});

test('功业记录校验：时间戳、驻守、胜场、野战记录、旧军旗清除与并州雄武标记非法值拒绝',()=>{
  const han=game('hanCourt');han.research.shu.completed=['han_factions'];han.research.shu.hanFactionsAt=0;
  assert.doesNotThrow(()=>E.validate(copy(han)));
  delete han.research.shu.hanFactionsAt;assert.throws(()=>E.validate(han));
  const dz=game('liangzhou');dz.research.shu.completed=['dz_guard'];dz.research.shu.dzGuardAt=0;
  assert.doesNotThrow(()=>E.validate(copy(dz)));
  dz.research.shu.dzGuardSince=0;assert.throws(()=>E.validate(dz));
  delete dz.research.shu.dzGuardSince;delete dz.research.shu.dzGuardAt;assert.throws(()=>E.validate(dz));
  const mt=game('xiliang');mt.research.shu.completed=['mt_qiang'];mt.research.shu.mtQiangAt=0;
  assert.doesNotThrow(()=>E.validate(copy(mt)));
  delete mt.research.shu.mtQiangAt;assert.throws(()=>E.validate(mt));
  const sj=game('sunjian');sj.research.shu.completed=['sj_veterans'];sj.research.shu.sjVeteranWins=1;
  assert.doesNotThrow(()=>E.validate(copy(sj)));
  sj.research.shu.sjVeteranWins=0;assert.throws(()=>E.validate(sj));
  sj.research.shu.sjVeteranWins=6;assert.throws(()=>E.validate(sj),'超过五次拒绝');
  sj.research.shu.sjVeteranWins=4;sj.research.shu.sjVeteranAt=0;assert.doesNotThrow(()=>E.validate(copy(sj)),'四胜带第三次时间戳合法');
  sj.research.shu.sjVeteranAt=undefined;delete sj.research.shu.sjVeteranAt;assert.throws(()=>E.validate(sj),'三次以上必须有士气窗口时间戳');
  const three=game('sunjian');three.research.shu.completed=['sj_veterans'];three.research.shu.sjVeteranWins=3;
  assert.throws(()=>E.validate(three));
  three.research.shu.sjVeteranAt=0;assert.doesNotThrow(()=>E.validate(copy(three)));
  const war=game('xiliang');assert(E.send(war,'jiangling','xiangyang',.4,null));
  const army=war.armies.at(-1);
  army.eventWatch=[{target:'missing',own:160,enemy:200,veterans:0,cavalry:150,damaged:true}];
  assert.doesNotThrow(()=>E.validate(copy(war)));
  army.eventWatch[0].damaged='yes';assert.throws(()=>E.validate(war));
  delete army.eventWatch;
  // 军旗通道已取消：旧档里任意取值的 banner 都在载入时清除，不再报错，也不再作为加成来源。
  for(const legacy of ['dy_might','bad']){const t=copy(war);t.armies.at(-1).banner=legacy;assert.equal(E.validate(t).armies.at(-1).banner,undefined,'旧军旗字段在载入时清除');}
  army.bingzhouMight=true;assert.throws(()=>E.validate(war),/并州雄武加成记录无效/,'非并州profile的部队不得带该标记');
  delete army.bingzhouMight;assert.doesNotThrow(()=>E.validate(copy(war)));
});

test('四方响应：同时控制12座普通城市授予，跌破后暂停征兵加成',()=>{
  const s=G.create('张角'),w=s.war;w.armies=[];w.aiClock=0;
  for(const id of ['xiangping','beiping','ji','jinyang','ye','beihai']){const c=G.city(s,id);c.owner='张角';c.governor=null;}
  step(w,.25);
  assert(w.research['张角'].completed.includes('yt_fourSides'));
  assert.equal(w.research['张角'].ytFourSidesAt,undefined);
  const c=G.city(s,'nanpi');c.rate=2;c.troops=0;
  w.research['张角'].completed=w.research['张角'].completed.filter(id=>id!=='yt_heaven'&&id!=='yt_deadSky');
  // 剔除已完成列表必须同时剔除对应的功业时间，否则校验按“功业时间记录无效”拒绝。
  for(const id of ['yt_heaven','yt_deadSky'])if(w.research['张角'].eventAt)delete w.research['张角'].eventAt[id];
  const hot=E.recruitmentRate(w,c);
  const no=copy(w);no.research['张角'].completed=no.research['张角'].completed.filter(id=>id!=='yt_fourSides');
  const base=E.recruitmentRate(no,no.cities.find(x=>x.id==='nanpi'));
  near(hot,base*1.2);
  G.city(s,'beihai').owner='何进';
  near(E.recruitmentRate(w,c),base);
  assert(E.validate(copy(w)));
});

test('围城动众：触发后黄巾围城队常驻城防损耗+30%，当次围城攻城伤害+100%',()=>{
  function crowdRun(pre,weak=0,{neutral=false,force=false}={}){
    const s=G.create('张角'),w=s.war;w.armies=[];w.battleClock=0;w.aiClock=0;
    if(pre)w.research['张角'].completed.push('yt_siegeCrowd');
    for(const from of ['nanpi','pingyuan','puyang']){worldPrep(s,from,1500);assert(E.send(w,from,'ye',.4,null),`send ${from}`);w.armies.at(-1).progress=1;}
    for(let i=0;i<weak;i++)w.armies[w.armies.length-1-i].troops=100;
    const ye=G.city(s,'ye');ye.troops=5000;ye.durability=60;ye.governor=null;
    if(neutral)ye.owner=null;
    if(force)ye.siegeCrowd=true;
    w.battleClock=1;step(w,1);
    return {w,ye};
  }
  const A=crowdRun(false),B=crowdRun(true),C=crowdRun(false,2);
  assert(A.w.research['张角'].completed.includes('yt_siegeCrowd'));
  assert.equal(A.ye.siegeCrowd,true);
  assert.equal(B.ye.siegeCrowd,undefined,'已完成科技不再写当次标记');
  near(60-A.ye.durability,60-B.ye.durability);
  assert(60-C.ye.durability<60-B.ye.durability,'无科技对照城防损耗更低');
  const dmgA=5000-A.ye.troops,dmgB=5000-B.ye.troops;
  assert(dmgB>0);assert(dmgA>dmgB*1.8&&dmgA<dmgB*2.3,`当次攻城伤害 ${dmgA}/${dmgB}`);
  assert(!C.w.research['张角'].completed.includes('yt_siegeCrowd'));
  assert.equal(C.ye.siegeCrowd,undefined);
  A.w.armies=[];
  step(A.w,.25);
  assert.equal(A.ye.siegeCrowd,undefined);
  assert(E.validate(copy(A.w)));
  // 中立城市既不触发功业，也不吃当次加伤；常驻城防损耗照旧生效。
  const N1=crowdRun(true,0,{neutral:true}),N2=crowdRun(false,0,{neutral:true}),N3=crowdRun(true,0,{neutral:true,force:true});
  assert.equal(N1.ye.siegeCrowd,undefined,'中立城不写当次标记');
  assert.equal(N3.ye.siegeCrowd,undefined,'残留在中立城的标记会被清除');
  assert.equal(5000-N1.ye.troops,5000-N2.ye.troops,'中立城不吃当次加伤');
  assert.equal(5000-N3.ye.troops,5000-N2.ye.troops,'中立城即使带标记也不加伤');
  near((60-N1.ye.durability)/(60-N2.ye.durability),1.3);
});

test('黄旗不倒：首次夺回旧城补200兵40民心30耐久，此后夺回只缩短整备',()=>{
  function start(pre){
    const s=G.create('张角'),w=s.war;
    // 苍天已死窗口内的攻下补发（民心+40、耐久+30）与本功业数值叠加，先关掉这条开局功业，
    // 让本组只测黄旗不倒；剔除已完成名单必须同时删掉功业时间，否则校验拒绝。
    w.research['张角'].completed=w.research['张角'].completed.filter(id=>id!=='yt_deadSky');
    if(w.research['张角'].eventAt)delete w.research['张角'].eventAt.yt_deadSky;
    w.armies=[];w.aiClock=0;step(w,.25);
    if(pre)w.research['张角'].completed.push('yt_recapture');
    return {s,w,nanpi:G.city(s,'nanpi')};
  }
  const g=start(false);
  assert(g.w.research['张角'].ytFormerCities.includes('nanpi'));
  const {s,w,nanpi}=g;
  const invade=({s:game,w:world,nanpi:c})=>{
    c.owner='何进';c.governor=null;c.troops=0;c.publicSupport=50;c.durability=0;
    worldPrep(game,'pingyuan',800);worldPrep(game,'nanpi',0,'何进');
    assert(E.send(world,'pingyuan','nanpi',.5,null));
    world.armies.at(-1).progress=1;
    step(world,.25);
  };
  // 对照局先把功业标成已完成：同一场攻城只走占城与整备，不发首次补发。
  const control=start(true);invade(control);
  assert.equal(control.nanpi.owner,'张角');
  const idle=control.nanpi.troops;
  assert(E.cityCapacity(control.nanpi)>idle+200,'对照驻军容量须留出200兵，否则补兵会被截断');
  assert.equal(control.nanpi.publicSupport,40,'对照不发民心');
  assert.equal(control.nanpi.durability,0,'对照不发耐久');
  near(control.nanpi.recoveryUntil-control.w.time,25,'已完成功业的夺回仍缩短20秒整备');
  invade(g);
  assert.equal(nanpi.owner,'张角');
  assert(w.research['张角'].completed.includes('yt_recapture'));
  assert.equal(nanpi.troops,idle+200,'首次夺回补200兵力');
  assert.equal(nanpi.publicSupport,80);
  assert.equal(nanpi.durability,30);
  near(nanpi.recoveryUntil-w.time,45,'首次夺回当次仍按45秒整备');
  invade(g);
  assert.equal(nanpi.owner,'张角');
  assert.equal(nanpi.troops,idle,'第二次夺回不再补兵');
  assert.equal(nanpi.publicSupport,40);
  assert.equal(nanpi.durability,0);
  near(nanpi.recoveryUntil-w.time,25);
  assert.equal(w.research['张角'].completed.filter(id=>id==='yt_recapture').length,1);
  assert(E.validate(copy(w)));
});

test('京畿保卫：击溃300人黄巾攻城恢复15%城防，600秒修复+10%',()=>{
  function capitalRun(atk=400){
    const s=G.create('何进'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;
    const l=G.city(s,'luoyang');l.troops=1200;l.durability=20;l.governor=null;
    worldPrep(s,'hulao',atk,'张角');
    assert(E.send(w,'hulao','luoyang',.9,null));
    const a=w.armies.at(-1);a.progress=1;
    let jump=null,n=0;
    while(w.armies.some(x=>x.id===a.id)&&n<80){
      const before=l.durability;step(w,1);n++;
      if(jump===null&&w.research['何进'].completed.includes('han_capitalDefense'))jump=l.durability-before;
    }
    return {s,w,l,jump,n};
  }
  const A=capitalRun();
  assert(A.jump!==null);
  const max=E.cityMaxDurability(A.l,A.w);
  assert(A.jump>max*.13,`jump ${A.jump}`);
  near(A.w.research['何进'].hanCapitalAt,A.w.time);
  const no=copy(A.w);delete no.research['何进'].hanCapitalAt;
  const noCity=no.cities.find(c=>c.id==='luoyang');
  near(E.wallRepairRate(A.w,A.l),E.wallRepairRate(no,noCity)*1.1);
  A.w.time=A.w.research['何进'].hanCapitalAt+600;
  near(E.wallRepairRate(A.w,A.l),E.wallRepairRate(no,noCity));
  assert.doesNotThrow(()=>G.validate(copy(A.s)));
  const weak=capitalRun(299);
  assert(!weak.w.research['何进'].completed.includes('han_capitalDefense'));
});

test('诸军会师：两个非黄巾势力同城攻城得手，互相+15好感且新军+3士气',()=>{
  const s=G.create('何进'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;
  const target=G.city(s,'nanpi');target.owner='张角';target.governor=null;target.troops=5000;target.rate=0;target.grainRate=0;target.moneyRate=0;
  worldPrep(s,'ye',1500,'何进');worldPrep(s,'ji',1500,'刘焉');
  w.diplomacy.values['何进']['刘焉']=60;w.diplomacy.values['刘焉']['何进']=60;
  assert(E.send(w,'ye','nanpi',.8,null));
  assert(E.send(w,'ji','nanpi',.8,null));
  for(const a of w.armies)a.progress=1;
  w.battleClock=1;step(w,1);
  assert.deepEqual(target.siegeAttackers.slice().sort(),['何进','刘焉'].sort());
  const before={a:E.factionAffinity(w,'何进','刘焉'),b:E.factionAffinity(w,'刘焉','何进')};
  target.troops=0;
  step(w,.25);
  assert.equal(target.owner,'何进');
  assert(w.research['何进'].completed.includes('han_jointSiege'));
  near(w.research['何进'].hanJointAt,w.time);
  assert(E.factionAffinity(w,'何进','刘焉')>=before.a+15);
  assert(E.factionAffinity(w,'刘焉','何进')>=before.b+15);
  worldPrep(s,'luoyang',1500,'何进');worldPrep(s,'hulao',1500,'何进');
  assert(E.send(w,'luoyang','hulao',.2,null));
  assert.equal(w.armies.at(-1).morale,103);
  const at=w.research['何进'].hanJointAt;
  w.time=at+600;worldPrep(s,'luoyang',1500,'何进');
  assert(E.send(w,'luoyang','hulao',.2,null));
  assert.equal(w.armies.at(-1).morale,100);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('西军入援：董卓增援遭黄巾攻城的友城即授予（不论解围成败），该军士气+10与永久普攻+50%、600秒增援速度',()=>{
  function reliefRun(yellowTroops){
    const s=G.create('何进'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;
    const c=worldPrep(s,'changan',400,'何进');c.publicSupport=80;
    worldPrep(s,'hanzhong',400,'张角');
    worldPrep(s,'tianshui',600,'董卓');
    assert(E.send(w,'hanzhong','changan',.1,null));
    assert(E.send(w,'tianshui','anding',.8,null));
    const y=w.armies[0],r=w.armies[1];
    y.progress=1;y.troops=yellowTroops;
    Object.assign(r,{from:'tianshui',to:'changan',progress:1,march:{origin:'tianshui',destination:'changan',via:null}});
    battleStep(w);
    return {s,w,c,r};
  }
  const A=reliefRun(1);
  assert(A.w.research['董卓'].completed.includes('dz_relief'));
  near(A.w.research['董卓'].dzReliefAt,A.w.time);
  assert.equal(A.w.armies.find(a=>a.id===A.r.id).morale,110);
  assert.equal(A.w.armies.find(a=>a.id===A.r.id).dzReliefAttack,true,'触发那支援军带永久普攻加成');
  assert.equal(A.c.owner,'何进');
  const hot=E.armyTravelTime(A.w,A.r);
  const no=copy(A.w);delete no.research['董卓'].dzReliefAt;
  const cold=E.armyTravelTime(no,no.armies.find(a=>a.id===A.r.id));
  near(hot,cold/1.3);
  A.w.time=A.w.research['董卓'].dzReliefAt+600;
  near(E.armyTravelTime(A.w,A.r),cold);
  assert.doesNotThrow(()=>G.validate(copy(A.s)));
  const B=reliefRun(400);
  assert(B.w.research['董卓'].completed.includes('dz_relief'),'未解围同样触发');
  assert.equal(B.w.armies.find(a=>a.id===B.r.id).morale,110,'增援部队士气加成照发');
  assert.equal(B.w.armies.find(a=>a.id===B.r.id).dzReliefAttack,true);
  assert.equal(B.w.research['董卓'].completed.filter(id=>id==='dz_relief').length,1,'只触发一次');
  assert.doesNotThrow(()=>G.validate(copy(B.s)));
  const ratio=[];
  for(const bonus of [false,true]){
    const g=game('liangzhou'),fight=fieldArmy(g,{own:4000,enemy:2000,hero:'guan'});
    fight.a.morale=100;if(bonus)fight.a.dzReliefAttack=true;g.rngState=12345;
    for(let i=0;i<15;i++){g.aiClock=0;E.tick(g,1);}
    ratio.push(2000-fight.b.troops);
  }
  assert(ratio[1]>ratio[0],`入援普攻 ${ratio[0]} vs ${ratio[1]}`);
  assert(Math.abs(ratio[1]/ratio[0]-1.5)<.03,`西军入援普攻倍率 ${ratio[0]}→${ratio[1]} 应约 1.50`);
  const bad=game('liangzhou'),badArmy=fieldArmy(bad,{hero:'guan'});
  badArmy.a.dzReliefAttack='yes';assert.throws(()=>E.validate(bad),/西军入援/);
  const wrong=game('liangzhou'),wrongArmy=fieldArmy(wrong);
  wrongArmy.a.dzReliefAttack=true;wrongArmy.a.owner='wei';assert.throws(()=>E.validate(wrong),/西军入援/);
});

test('西军入援：过境部队不计为实际增援',()=>{
  const s=G.create('何进'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;
  const c=worldPrep(s,'changan',400,'何进');c.publicSupport=80;
  worldPrep(s,'hanzhong',400,'张角');worldPrep(s,'tianshui',600,'董卓');
  assert(E.send(w,'hanzhong','changan',.1,null));
  assert(E.send(w,'tianshui','anding',.8,null));
  const y=w.armies[0],r=w.armies[1];
  y.progress=1;y.troops=1;
  Object.assign(r,{from:'tianshui',to:'changan',progress:1,march:{origin:'tianshui',destination:'anding',via:null}});
  battleStep(w);
  assert.equal(c.owner,'何进');
  assert(!w.research['董卓'].completed.includes('dz_relief'));
  assert.equal(w.armies.find(a=>a.id===r.id).morale,100);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

function unalign(w,a='董卓',b='何进'){const pair=(x,y)=>[x,y].sort().join(':');w.alliances=w.alliances.filter(p=>pair(...p)!==pair(a,b));delete w.allianceExpiresAt[pair(a,b)];}
function eliminateYellow(w){for(const c of w.cities)if(c.owner==='张角')c.owner='何进';for(const a of w.armies)if(a.owner==='张角')a.troops=0;}

test('狼子野心：黄巾灭亡授予，洛阳权重×2与300秒行军速度、征兵、产粮、普攻四重加成，到期失效',()=>{
  const s=G.create('董卓'),w=s.war;
  assert(!w.research['董卓'].completed.includes('dz_ambition'));
  const base={recruit:E.technologyBonus(w,'董卓','recruit'),grain:E.technologyBonus(w,'董卓','grain'),attack:E.technologyBonus(w,'董卓','attack'),movementSpeed:E.technologyBonus(w,'董卓','movementSpeed'),marchSpeed:E.technologyBonus(w,'董卓','marchSpeed')};
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),1);
  unalign(w);eliminateYellow(w);step(w,.25);
  assert(w.research['董卓'].completed.includes('dz_ambition'));
  const at=w.research['董卓'].eventAt.dz_ambition;near(at,w.time);
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),2);
  near(E.technologyBonus(w,'董卓','recruit'),base.recruit+.2);
  near(E.technologyBonus(w,'董卓','grain'),base.grain+.2);
  near(E.technologyBonus(w,'董卓','attack'),base.attack+.3);
  near(E.technologyBonus(w,'董卓','movementSpeed'),base.movementSpeed+.2);
  near(E.technologyBonus(w,'董卓','marchSpeed'),base.marchSpeed,'不再走行军时间缩短通道');
  w.time=at+299;near(E.technologyBonus(w,'董卓','attack'),base.attack+.3);
  w.time=at+300;near(E.technologyBonus(w,'董卓','attack'),base.attack);near(E.technologyBonus(w,'董卓','recruit'),base.recruit);
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),2,'权重不随300秒窗口到期');
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('狼子野心：授予时洛阳已在董卓手中则不给进攻权重，限时加成照常',()=>{
  const s=G.create('董卓'),w=s.war;
  for(const id of ['luoyang','hulao','hangu']){const c=G.city(s,id);c.owner='董卓';c.governor=null;delete c.skillEvents;}
  const base=E.technologyBonus(w,'董卓','recruit');
  unalign(w);eliminateYellow(w);step(w,.25);
  assert(w.research['董卓'].completed.includes('dz_ambition'));
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),1);
  near(E.technologyBonus(w,'董卓','recruit'),base+.2);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('狼子野心：董卓攻下洛阳后清除进攻权重',()=>{
  const s=G.create('董卓'),w=s.war;
  unalign(w);eliminateYellow(w);step(w,.25);
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),2);
  const l=G.city(s,'luoyang'),d=G.city(s,'hulao');
  assert.equal(l.owner,'何进');
  Object.assign(d,{owner:'董卓',troops:2000,grain:9000,money:9000,rate:0,grainRate:0,moneyRate:0,governor:null});delete d.skillEvents;
  Object.assign(l,{troops:0,durability:1,grain:900,money:900,recoveryUntil:0,governor:null,publicSupport:100});delete l.skillEvents;
  assert(E.send(w,'hulao','luoyang',.4,null));w.armies.at(-1).troops=2000;
  for(let i=0;i<600&&l.owner!=='董卓';i++){w.aiClock=-1e9;E.tick(w,1);}
  w.aiClock=0;assert.equal(l.owner,'董卓');
  assert.equal(E.aiCityTargetBias(w,'董卓','luoyang'),1,'攻下洛阳即清除权重');
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('凉州出关：骑兵攻下长安或潼关授予600秒配属减免，不再有触发部队士气',()=>{
  const s=G.create('马腾'),w=s.war;w.armies=[];w.aiClock=0;
  worldPrep(s,'tianshui',800,'马腾');
  const changan=worldPrep(s,'changan',0,'张角');
  assert(E.send(w,'tianshui','changan',.8,null,[],{cavalry:200,archers:0,shields:0}));
  w.armies.at(-1).progress=1;
  step(w,.25);
  assert.equal(changan.owner,'马腾');
  assert(w.research['马腾'].completed.includes('mt_gate'));
  assert.equal(changan.morale,100,'达成当次不再给部队士气，进城民心也不带+10');
  assert.equal(w.research['马腾'].mtGateCities,undefined,'达成当次不写攻占名单');
  worldPrep(s,'wuwei',400,'马腾');
  const hot=E.previewExpedition(w,'wuwei',.5,null,{cavalry:100,archers:0,shields:0}).trainingCost;
  const no=copy(w);delete no.research['马腾'].mtGateAt;
  const cold=E.previewExpedition(no,'wuwei',.5,null,{cavalry:100,archers:0,shields:0}).trainingCost;
  assert.equal(cold-hot,8);
  w.time=w.research['马腾'].mtGateAt+600;
  assert.equal(E.previewExpedition(w,'wuwei',.5,null,{cavalry:100,archers:0,shields:0}).trainingCost,cold);
  assert.doesNotThrow(()=>G.validate(copy(s)));
  const p=G.create('马腾'),pw=p.war;pw.armies=[];pw.aiClock=0;
  worldPrep(p,'changan',800,'马腾');
  const pass=worldPrep(p,'tongguan',0,'张角',1000);
  assert(E.send(pw,'changan','tongguan',.8,null,[],{cavalry:200,archers:0,shields:0}));
  pw.armies.at(-1).progress=1;
  step(pw,.25);
  assert.equal(pass.owner,'马腾');
  assert(pw.research['马腾'].completed.includes('mt_gate'));
  const thin=G.create('马腾'),tw=thin.war;tw.armies=[];tw.aiClock=0;
  worldPrep(thin,'tianshui',800,'马腾');worldPrep(thin,'changan',0,'张角');
  assert(E.send(tw,'tianshui','changan',.8,null,[],{cavalry:99,archers:0,shields:0}));
  tw.armies.at(-1).progress=1;
  step(tw,.25);
  assert(!tw.research['马腾'].completed.includes('mt_gate'));
});

test('凉州出关：600秒窗口内新攻下的普通城市补民心20与城防30，同城一次、关口与窗口外不补',()=>{
  const s=G.create('马腾'),w=s.war;w.armies=[];w.aiClock=0;
  worldPrep(s,'tianshui',800,'马腾');
  const changan=worldPrep(s,'changan',0,'张角');changan.publicSupport=90;changan.durability=60;
  assert(E.send(w,'tianshui','changan',.8,null,[],{cavalry:200,archers:0,shields:0}));
  w.armies.at(-1).progress=1;step(w,.25);w.armies=[];
  assert.equal(changan.owner,'马腾');assert(w.research['马腾'].completed.includes('mt_gate'));
  const at=w.research['马腾'].mtGateAt;
  near(changan.publicSupport,80,'达成当次的那座长安不补民心');
  near(changan.durability,60,'达成当次的那座长安不补城防');
  function capture(from,id){
    worldPrep(s,from,4000,'马腾');
    const t=worldPrep(s,id,0,'张角');t.publicSupport=70;t.durability=20;
    assert(E.send(w,from,id,.8,null,[],{cavalry:200,archers:0,shields:0}),`send ${from}->${id}`);
    w.armies.at(-1).progress=1;step(w,.25);w.armies=[];return t;
  }
  w.time=at+1;
  const wuwei=capture('tianshui','wuwei');
  assert.equal(wuwei.owner,'马腾');
  near(wuwei.publicSupport,80,'窗口内新攻下的城补民心20（占城下降10后再+20）');
  near(wuwei.durability,50,'窗口内新攻下的城补城防耐久30');
  assert.deepEqual(w.research['马腾'].mtGateCities,['wuwei'],'名单只记已补发过的城');
  wuwei.owner='张角';
  const again=capture('tianshui','wuwei');
  assert.equal(again.owner,'马腾');
  near(again.publicSupport,60,'同一座城窗口内只补一次');
  near(again.durability,20,'同一座城不再补耐久');
  assert.deepEqual(w.research['马腾'].mtGateCities,['wuwei'],'重复攻下不写名单');
  const pass=capture('changan','tongguan');
  assert.equal(pass.owner,'马腾');
  near(pass.publicSupport,60,'关口不吃这笔补发');
  near(pass.durability,20,'关口不补耐久');
  assert.deepEqual(w.research['马腾'].mtGateCities,['wuwei'],'关口不入名单');
  const reloaded=G.validate(copy(s));
  assert.deepEqual(reloaded.war.research['马腾'].mtGateCities,['wuwei'],'读档保留名单');
  const rw=reloaded.war;rw.armies=[];rw.aiClock=0;
  worldPrep(reloaded,'tianshui',4000,'马腾');
  const twice=worldPrep(reloaded,'wuwei',0,'张角');twice.publicSupport=70;twice.durability=20;
  assert(E.send(rw,'tianshui','wuwei',.8,null,[],{cavalry:200,archers:0,shields:0}),'读档后仍能出兵');
  rw.armies.at(-1).progress=1;step(rw,.25);
  assert.equal(twice.owner,'马腾');
  near(twice.publicSupport,60,'读档名单继续挡住同城补发');
  near(twice.durability,20,'读档后不再补耐久');
  w.time=at+601;
  const late=capture('tianshui','anding');
  assert.equal(late.owner,'马腾');
  near(late.publicSupport,60,'窗口到期后攻下不再补');
  near(late.durability,20,'窗口到期后不补耐久');
  assert.deepEqual(w.research['马腾'].mtGateCities,['wuwei'],'窗口外不入名单');
  assert.doesNotThrow(()=>G.validate(copy(s)),'窗口外的存档照常通过校验');
  for(const bad of [['hulao'],['wuwei','wuwei'],['nowhere'],'x']){const t=copy(s);t.war.research['马腾'].mtGateCities=bad;assert.throws(()=>G.validate(t),/凉州出关占城记录无效/,'名单结构非法应被拒');}
  const other=copy(s.war);other.factionTechnologyProfiles['马腾']='liangzhou';assert.throws(()=>E.validate(other),/已研究科技无效/,'换用他树profile时该名单连同功业一起被拒');
  const noDone=copy(s);noDone.war.research['马腾'].completed=noDone.war.research['马腾'].completed.filter(id=>id!=='mt_gate');delete noDone.war.research['马腾'].mtGateAt;
  assert.throws(()=>G.validate(noDone),/凉州出关占城记录无效/,'未达成却带名单应被拒');
});

test('边骑南下：150白马攻下黄巾城市后，600秒内白马出征士气+5',()=>{
  const s=G.create('公孙瓒'),w=s.war;w.armies=[];w.aiClock=0;
  worldUnlock(w,'公孙瓒',['gs_whiteHorse']);
  worldPrep(s,'beiping',800,'公孙瓒');
  const c=worldPrep(s,'xiangping',0,'张角');
  assert(E.send(w,'beiping','xiangping',.8,null,[],{whiteHorse:200,archers:0,shields:0,cavalry:0}));
  w.armies.at(-1).progress=1;
  step(w,.25);
  assert.equal(c.owner,'公孙瓒');
  assert(w.research['公孙瓒'].completed.includes('gs_south'));
  worldPrep(s,'beiping',800,'公孙瓒');
  assert(E.send(w,'beiping','xiangping',.2,null,[],{whiteHorse:100,archers:0,shields:0,cavalry:0}));
  assert.equal(w.armies.at(-1).morale,105);
  w.time=w.research['公孙瓒'].gsSouthAt+600;
  worldPrep(s,'beiping',800,'公孙瓒');
  assert(E.send(w,'beiping','xiangping',.2,null,[],{whiteHorse:100,archers:0,shields:0,cavalry:0}));
  assert.equal(w.armies.at(-1).morale,100);
  assert.doesNotThrow(()=>G.validate(copy(s)));
  const n=G.create('公孙瓒'),nw=n.war;nw.armies=[];nw.aiClock=0;
  worldPrep(n,'beiping',800,'公孙瓒');worldPrep(n,'xiangping',0,'张角');
  assert(E.send(nw,'beiping','xiangping',.8,null));
  const na=nw.armies.at(-1);na.progress=1;na.whiteHorse=200;
  step(nw,.25);
  assert(!nw.research['公孙瓒'].completed.includes('gs_south'));
  const pass=G.create('公孙瓒'),pw=pass.war;pw.armies=[];pw.aiClock=0;
  worldUnlock(pw,'公孙瓒',['gs_whiteHorse']);
  worldPrep(pass,'jinyang',800,'公孙瓒');worldPrep(pass,'huguan',0,'张角',1000);
  assert(E.send(pw,'jinyang','huguan',.8,null,[],{whiteHorse:200,archers:0,shields:0,cavalry:0}));
  pw.armies.at(-1).progress=1;
  step(pw,.25);
  assert.equal(G.city(pass,'huguan').owner,'公孙瓒');
  assert(!pw.research['公孙瓒'].completed.includes('gs_south'));
});

test('州郡固守：击退黄巾且民心40、城防20%达标，补10民心、30耐久、200兵与400粮并提升恢复10%',()=>{
  function holdRun(support,durabilityRatio,{grain=5000,completed=false}={}){
    const s=G.create('刘焉'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;w.rngState=24680;
    const c=worldPrep(s,'ji',400,'刘焉');
    c.grain=grain;c.publicSupport=support;c.durability=E.cityMaxDurability(c,w)*durabilityRatio;
    if(completed)w.research['刘焉'].completed.push('ly_hold');
    worldPrep(s,'nanpi',400,'张角');
    assert(E.send(w,'nanpi','ji',.1,null));
    const a=w.armies.at(-1);a.progress=1;a.troops=1;
    battleStep(w);
    return {s,w,c};
  }
  const A=holdRun(70,.6,{grain:100});
  assert(A.c.owner==='刘焉');
  assert(A.w.research['刘焉'].completed.includes('ly_hold'));
  assert.equal(A.c.publicSupport,80);
  // 同一随机种子下预置已达成（不再补发）作对照，差值即目录补发量。
  const B=holdRun(70,.6,{grain:100,completed:true});
  assert(!B.w.research['刘焉'].completed.includes('ly_hold')||B.w.research['刘焉'].lyHoldAt===undefined);
  near(A.c.troops-B.c.troops,200);
  near(A.c.grain-B.c.grain,400);
  near(A.c.durability-B.c.durability,30);
  assert.equal(B.c.publicSupport,70);
  // 耐久补发受本城最大耐久截断。
  const capped=holdRun(70,.9,{grain:100});
  assert.equal(capped.c.durability,E.cityMaxDurability(capped.c,capped.w));
  const no=copy(A.w);delete no.research['刘焉'].lyHoldAt;
  const noCity=no.cities.find(c=>c.id==='ji');
  near(E.publicSupportRate(A.w,A.c),E.publicSupportRate(no,noCity)*1.1);
  A.w.time=A.w.research['刘焉'].lyHoldAt+600;
  near(E.publicSupportRate(A.w,A.c),E.publicSupportRate(no,noCity));
  assert.doesNotThrow(()=>G.validate(copy(A.s)));
  assert(!holdRun(35,.8).w.research['刘焉'].completed.includes('ly_hold'),'民心40以下不触发');
  assert(!holdRun(70,.15).w.research['刘焉'].completed.includes('ly_hold'),'战后城防不足最大耐久20%不触发');
  assert(holdRun(40,.6).w.research['刘焉'].completed.includes('ly_hold'),'民心40即为达标');
  assert(holdRun(70,.25).w.research['刘焉'].completed.includes('ly_hold'),'战后城防仍在20%以上即达标');
});

test('筑城高垒：开局授予，守城普通攻击伤害降低30%，扫清州境达成后永久失效',()=>{
  const fresh=G.create('刘焉'),fw=fresh.war;
  assert(fw.research['刘焉'].completed.includes('ly_buildWalls'));
  assert.equal(fw.research['刘焉'].eventAt?.ly_buildWalls,undefined);
  assert.doesNotThrow(()=>G.validate(copy(fresh)));
  assert(!G.create('张角').war.research['张角'].completed.includes('ly_buildWalls'));
  function siege(mutate){
    const s=G.create('刘焉'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;w.rngState=97531;
    const c=G.city(s,'ji');c.troops=800;c.grain=1000;c.money=1000;c.publicSupport=100;c.rate=0;c.grainRate=0;c.moneyRate=0;c.governor=null;
    const src=G.city(s,'nanpi');src.troops=800;src.grain=1000;src.money=1000;src.rate=0;src.grainRate=0;src.moneyRate=0;src.governor=null;
    if(mutate)mutate(w);
    assert(E.send(w,'nanpi','ji',.5,null));const a=w.armies.at(-1);a.progress=1;
    for(let i=0;i<8;i++)battleStep(w);
    return {s,w,c};
  }
  const walls=siege();
  const none=siege(w=>{w.research['刘焉'].completed=w.research['刘焉'].completed.filter(id=>id!=='ly_buildWalls');});
  const after=siege(w=>{const r=w.research['刘焉'];r.completed.push('ly_saojing');r.liuyanCities=['luoyang','changan','chengdu'];r.liuyanReignAt=0;});
  assert.equal(walls.c.owner,'刘焉');
  const loss=x=>800-x.c.troops;
  assert(loss(walls)<loss(none),`walls ${loss(walls)} !< ${loss(none)}`);
  assert(Math.abs(loss(walls)-loss(none)*.7)<=2,`walls ${loss(walls)} vs none ${loss(none)}`);
  near(walls.c.durability,none.c.durability);            // 城防耐久损耗不受影响
  assert.equal(loss(after),loss(none));near(after.c.durability,none.c.durability); // 失效后与未获加成一致
  assert.doesNotThrow(()=>G.validate(copy(after.s)));
});

test('京师告急：达成后150秒内何进据点守军承受普通攻击−30%，野战与城防损耗不变，到期或旧档缺时间戳都不生效',()=>{
  function siege(mutate){
    const s=G.create('何进'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;w.rngState=97531;
    const c=G.city(s,'ye');c.troops=800;c.grain=1000;c.money=1000;c.publicSupport=100;c.rate=0;c.grainRate=0;c.moneyRate=0;c.governor=null;
    const src=G.city(s,'nanpi');src.troops=800;src.grain=1000;src.money=1000;src.rate=0;src.grainRate=0;src.moneyRate=0;src.governor=null;
    if(mutate)mutate(w);
    assert(E.send(w,'nanpi','ye',.5,null),'应从南皮出兵邺城');const a=w.armies.at(-1);a.progress=1;
    for(let i=0;i<8;i++)battleStep(w);
    return {s,w,c,loss:800-c.troops};
  }
  const grant=w=>{const r=w.research['何进'];r.completed.push('han_luoyangPact');r.eventAt={han_luoyangPact:w.time};};
  const none=siege(),active=siege(grant);
  const expired=siege(w=>{grant(w);w.research['何进'].eventAt.han_luoyangPact=w.time-150;});
  const legacy=siege(w=>{w.research['何进'].completed.push('han_luoyangPact');});
  assert.equal(active.c.owner,'何进','八步内不应易主');
  assert(active.loss<none.loss,`窗口内兵损 ${active.loss} 应低于未授予 ${none.loss}`);
  assert(Math.abs(active.loss-none.loss*.7)<=2,`窗口内 ${active.loss} vs 未授予 ${none.loss} 应约七成`);
  assert.equal(expired.loss,none.loss,'窗口到期后与未授予一致');
  assert.equal(legacy.loss,none.loss,'旧档缺功业时间戳时不追溯补发窗口');
  near(active.c.durability,none.c.durability);
  assert.equal(Math.round(E.technologyBonus(active.w,'何进','defenseReduction')*100),30);
  assert.equal(E.technologyBonus(expired.w,'何进','defenseReduction'),0);
  assert.doesNotThrow(()=>G.validate(copy(active.s)));
  const round=copy(active.s);G.validate(round);
  assert.equal(Math.round(E.technologyBonus(round.war,'何进','defenseReduction')*100),30,'重复读档窗口仍在');
  const bad=copy(active.s);bad.war.research['何进'].eventAt.han_luoyangPact='yes';
  assert.throws(()=>G.validate(bad),/功业时间记录无效/);
  const stray=copy(active.s);stray.war.research['何进'].eventAt.han_luoyangPact=active.w.time+100;
  assert.throws(()=>G.validate(stray),/功业时间记录无效/);
  // 野战不享受该减免：同一夹具下带窗口与不带的兵损完全一致。
  function field(withWindow){
    const s=game('hanCourt');const a=fieldArmy(s,{own:320,enemy:400});
    if(withWindow){s.research.shu.completed.push('han_luoyangPact');s.research.shu.eventAt={han_luoyangPact:s.time};}
    return {s,b:a.b};
  }
  const plain=field(false),guarded=field(true);
  for(let i=0;i<20&&plain.b.troops>0&&guarded.b.troops>0;i++){plain.s.aiClock=0;guarded.s.aiClock=0;E.tick(plain.s,1);E.tick(guarded.s,1);}
  assert.equal(guarded.b.troops,plain.b.troops,'守城免伤不影响野战');
});


test('江淮破贼：连续攻下两座黄巾城得600秒窗口，失城不清进度，新出征普攻+10%、对黄巾出兵概率+20个百分点',()=>{
  const s=G.create('孙坚'),w=s.war;w.armies=[];w.aiClock=0;w.battleClock=0;
  const capture=(target)=>{worldPrep(s,'xiapi',1200,'孙坚');const c=worldPrep(s,target,0,'张角');assert(E.send(w,'xiapi',target,.5,null),`send ${target}`);w.armies.at(-1).progress=1;step(w,.25);return c;};
  assert.equal(capture('xiaopei').owner,'孙坚');
  assert.deepEqual(w.research['孙坚'].sjRaids,['xiaopei']);
  assert(!w.research['孙坚'].completed.includes('sj_twoCities'));
  assert.equal(capture('beihai').owner,'孙坚');
  assert(w.research['孙坚'].completed.includes('sj_twoCities'));
  near(w.research['孙坚'].sjTwoAt,w.time);
  near(E.technologyBonus(w,'孙坚','yellowAttackChance'),.2,'窗口内对黄巾出兵概率加20个百分点');
  assert.equal(E.technologyBonus(w,'张角','yellowAttackChance'),0,'其他势力不受影响');
  worldPrep(s,'xiapi',1200,'孙坚');
  assert(E.send(w,'xiapi','xiaopei',.2,null));
  assert.equal(w.armies.at(-1).sjRaidBonus,true,'窗口内新出征部队带普攻加成');
  assert.doesNotThrow(()=>G.validate(copy(s)));
  const yellow=w.cities.find(c=>c.owner==='张角'),other=w.cities.find(c=>c.owner!=='张角'&&c.owner!=='孙坚');
  const policy=E.factionPolicy(w,'孙坚').attackChance,mult=E.aiOffenseMultiplier(w,'孙坚');
  near(E.aiOffenseChance(w,'孙坚',yellow),Math.min(1,policy+.2)*mult,'窗口内对黄巾目标出兵概率');
  near(E.aiOffenseChance(w,'孙坚',other),Math.min(1,policy)*mult,'非黄巾目标不加算');
  w.time=w.research['孙坚'].sjTwoAt+600;
  assert.equal(E.technologyBonus(w,'孙坚','yellowAttackChance'),0,'到期后加算消失');
  near(E.aiOffenseChance(w,'孙坚',yellow),Math.min(1,policy)*mult,'到期后出兵概率恢复');
  worldPrep(s,'xiapi',1200,'孙坚');assert(E.send(w,'xiapi','xiaopei',.2,null));
  assert.equal(w.armies.at(-1).sjRaidBonus,undefined,'到期后新出征不带加成');
  const results=[];
  for(const bonus of [false,true]){
    const g=game('sunjian'),fight=fieldArmy(g,{own:4000,enemy:2000,hero:'guan'});
    fight.a.morale=100;if(bonus)fight.a.sjRaidBonus=true;g.rngState=12345;
    for(let i=0;i<15;i++){g.aiClock=0;E.tick(g,1);}
    results.push(2000-fight.b.troops);
  }
  assert(results[1]>results[0],`raid attack ${results[0]} vs ${results[1]}`);
  assert(Math.abs(results[1]/results[0]-1.1)<.02,`江淮破贼普攻倍率 ${results[0]}→${results[1]} 应约 1.10`);
  const r=G.create('孙坚'),rw=r.war;rw.armies=[];rw.aiClock=0;rw.battleClock=0;
  worldPrep(r,'xiapi',1200,'孙坚');worldPrep(r,'xiaopei',0,'张角');
  assert(E.send(rw,'xiapi','xiaopei',.5,null));rw.armies.at(-1).progress=1;step(rw,.25);
  assert.deepEqual(rw.research['孙坚'].sjRaids,['xiaopei']);
  const xiapi=G.city(r,'xiapi');xiapi.troops=0;xiapi.publicSupport=70;
  worldPrep(r,'beihai',600,'张角');
  assert(E.send(rw,'beihai','xiapi',.5,null));
  rw.armies.at(-1).progress=1;step(rw,.25);
  assert.equal(xiapi.owner,'张角');
  assert.deepEqual(rw.research['孙坚'].sjRaids,['xiaopei'],'失去己方普通城市不再清空连续攻城进度');
  assert(!rw.research['孙坚'].completed.includes('sj_twoCities'));
  worldPrep(r,'xiaopei',1200,'孙坚');worldPrep(r,'puyang',0,'张角');
  assert(E.send(rw,'xiaopei','puyang',.5,null));rw.armies.at(-1).progress=1;step(rw,.25);
  assert.equal(G.city(r,'puyang').owner,'孙坚');
  assert(rw.research['孙坚'].completed.includes('sj_twoCities'),'失城后第二座黄巾城仍授予功业');
  assert.doesNotThrow(()=>G.validate(copy(r)));
});

test('新功业记录校验：旧城、连续占城、围攻快照与加成标记非法值拒绝',()=>{
  const yt=game('yellowTurbans');
  yt.research.shu.ytFormerCities=['jiangling'];assert.doesNotThrow(()=>E.validate(copy(yt)));
  yt.research.shu.ytFormerCities=['jiangling','jiangling'];assert.throws(()=>E.validate(yt));
  yt.research.shu.ytFormerCities=['missing'];assert.throws(()=>E.validate(yt));
  yt.research.shu.ytFormerCities=['wuguan'];assert.throws(()=>E.validate(yt));
  const han=game('hanCourt');han.research.shu.ytFormerCities=['jiangling'];assert.throws(()=>E.validate(han));
  const sj=game('sunjian');
  sj.research.shu.sjRaids=['jiangling'];assert.doesNotThrow(()=>E.validate(copy(sj)));
  sj.research.shu.sjRaids=['jiangling','yongan','changan'];assert.throws(()=>E.validate(sj));
  sj.research.shu.sjRaids=['jiangling','wuguan'];assert.throws(()=>E.validate(sj));
  delete sj.research.shu.sjRaids;
  assert(E.send(sj,'jiangling','xiangyang',.4,null));
  const sa=sj.armies.at(-1);
  sa.sjRaidBonus=true;assert.doesNotThrow(()=>E.validate(copy(sj)));
  sa.sjRaidBonus='yes';assert.throws(()=>E.validate(sj));
  const sv=game('yellowTurbans');
  assert(E.send(sv,'jiangling','xiangyang',.4,null));
  const sva=sv.armies.at(-1);
  sva.capitalSiegeStart=400;assert.doesNotThrow(()=>E.validate(copy(sv)));
  sva.capitalSiegeStart=0;assert.throws(()=>E.validate(sv));
  delete sva.capitalSiegeStart;
  const svc=E.city(sv,'jiangling');
  svc.siegeCrowd=true;assert.doesNotThrow(()=>E.validate(copy(sv)));
  svc.siegeCrowd='yes';assert.throws(()=>E.validate(sv));
  svc.siegeCrowd=true;svc.siegeAttackers=['wei'];assert.doesNotThrow(()=>E.validate(copy(sv)));
  svc.siegeAttackers=['wei','wei'];assert.throws(()=>E.validate(sv));
  svc.siegeAttackers=['bad'];assert.throws(()=>E.validate(sv));
  for(const [profile,id,key] of [['hanCourt','han_capitalDefense','hanCapitalAt'],['hanCourt','han_jointSiege','hanJointAt'],['liangzhou','dz_relief','dzReliefAt'],['xiliang','mt_gate','mtGateAt'],['youzhou','gs_south','gsSouthAt'],['liuyan','ly_hold','lyHoldAt'],['sunjian','sj_twoCities','sjTwoAt']]){
    const g=game(profile);g.research.shu.completed=[id];g.research.shu[key]=0;
    assert.doesNotThrow(()=>E.validate(copy(g)),id);
    delete g.research.shu[key];
    assert.throws(()=>E.validate(g),id);
  }
});

test('黄天当立：达成时按目录写入洛阳AI进攻权重×4，黄巾首次攻下洛阳后一次性清除',()=>{
  const s=G.create('张角'),w=s.war;w.armies=[];w.aiClock=0;
  for(const id of ['ye','beihai']){const c=G.city(s,id);c.owner='张角';c.governor=null;}
  step(w,.25);
  assert(w.research['张角'].completed.includes('yt_heaven'),'黄巾控制8座普通城市应授予黄天当立');
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),4,'达成后洛阳权重×4');
  assert.deepEqual(w.targetBias['张角'].luoyang,{weight:4},'一次性权重不写期限');
  G.city(s,'beihai').owner='何进';step(w,.25);
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),4,'跌破门槛只暂停光环，不清除权重');
  G.city(s,'beihai').owner='张角';step(w,.25);
  assert.equal(w.research['张角'].completed.filter(id=>id==='yt_heaven').length,1,'重新达标不重复授予');
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),4,'重新达标也不刷新权重');
  const l=G.city(s,'luoyang');worldPrep(s,'luoyang',0,'何进');l.durability=0;
  worldPrep(s,'hulao',2000,'张角');
  assert(E.send(w,'hulao','luoyang',.9,null),'虎牢→洛阳出兵');
  w.armies.at(-1).progress=1;
  for(let i=0;i<10&&l.owner!=='张角';i++)step(w,1);
  assert.equal(l.owner,'张角');
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),1,'攻下后回到中性');
  assert.equal(w.targetBias?.['张角']?.luoyang,undefined,'攻下后清除洛阳权重');
  assert.deepEqual(Object.keys(w.targetBias?.['张角']??{}),['chenliu'],'同一行只留仍在窗口内的陈留权重');
  l.owner='何进';step(w,.25);
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),1,'失回洛阳不复活权重');
  assert(E.validate(copy(w)));
});

test('黄天当立的洛阳权重只在地图设有洛阳时写入，小地图与旧档都不补发',()=>{
  const s=game('yellowTurbans');
  for(const id of ['changan','hanzhong','wan','xiangyang','jiangxia'])E.city(s,id).owner='shu';
  step(s,.25);
  assert(s.research.shu.completed.includes('yt_heaven'),'荆襄仍应正常授予黄天当立');
  assert.equal('targetBias' in s,false,'地图没有洛阳时不写权重');
  const old=G.create('张角'),w=old.war;w.armies=[];w.aiClock=0;
  w.research['张角'].completed.push('yt_heaven');
  for(const id of ['ye','beihai']){const c=G.city(old,id);c.owner='张角';c.governor=null;}
  step(w,.25);
  assert.equal(w.targetBias?.['张角']?.luoyang,undefined,'旧档里已完成的功业不补发洛阳权重');
  assert.equal(E.aiCityTargetBias(w,'张角','luoyang'),1);
  assert(E.validate(copy(w)));
});

test('黄旗入洛：授予当次洛阳民心立即+50，封顶截断，此后夺回洛阳不重复发放',()=>{
  function seize(save,from,support){
    const war=save.war,l=G.city(save,'luoyang');
    worldPrep(save,from,2000,'张角',9000);
    Object.assign(l,{owner:'何进',governor:null,troops:0,grain:900,money:900,durability:1,publicSupport:support,recoveryUntil:0,rate:0,grainRate:0,moneyRate:0});
    assert(E.send(war,from,'luoyang',.4,null),`send ${from}->luoyang`);
    war.armies.at(-1).troops=900;
    for(let i=0;i<200&&l.owner!=='张角';i++){war.aiClock=0;E.tick(war,1);}
    war.aiClock=0;return l;
  }
  const s=G.create('张角'),w=s.war;w.armies=[];w.aiClock=0;
  const control=copy(s),idleRecord=control.war.research['张角'];
  idleRecord.completed.push('yt_luoyang');idleRecord.ytLuoyangAt=0;
  assert.deepEqual(E.validate(copy(control.war)),control.war,'预先完成的洛阳功业带合法时间');
  const l=seize(s,'hulao',10),idle=seize(control,'hulao',10);
  assert.equal(l.owner,'张角');assert.equal(idle.owner,'张角');
  assert(w.research['张角'].completed.includes('yt_luoyang'),'首次攻下洛阳授予黄旗入洛');
  near(l.publicSupport,idle.publicSupport+50,'民心在占城下降之后补50');
  assert(l.recoveryUntil<=w.time&&w.time-l.recoveryUntil<1,'授予当次洛阳免除整备减产');
  assert(idle.recoveryUntil>control.war.time,'已完成的对照组照常进入整备期');
  assert(!w.armies.some(a=>'techCaptureSupport'in a),'补发字段随占领消费，不留在部队上');
  const capSave=G.create('张角'),capControl=G.create('张角'),capIdleRecord=capControl.war.research['张角'];
  capIdleRecord.completed.push('yt_luoyang');capIdleRecord.ytLuoyangAt=0;
  const capped=seize(capSave,'hulao',80),capIdle=seize(capControl,'hulao',80);
  assert(capped.publicSupport>99&&capped.publicSupport<=100,'民心最高100，超出的部分不发');
  assert(capped.publicSupport-capIdle.publicSupport<50,'封顶时只补到100');
  l.owner='何进';const again=seize(s,'hulao',30);
  idle.owner='何进';const againIdle=seize(control,'hulao',30);
  assert.equal(again.owner,'张角');
  near(again.publicSupport,againIdle.publicSupport,'再次攻下洛阳不重复发放民心');
  assert(E.validate(copy(w)));
});

test('虎踞江东：开局达成，窗口内建业权重×2，扬州每座城首次攻下免整备并补350兵1200粮150钱＋民心60、耐久+40、窗口与权重各延10秒',()=>{
  const s=G.create('孙坚'),w=s.war,r=w.research['孙坚'];w.armies=[];w.aiClock=0;
  assert(r.completed.includes('sj_riverTiger'),'孙坚战局开局直接完成虎踞江东');
  assert.equal(r.eventAt.sj_riverTiger,0,'窗口从创建战局起算');
  assert.deepEqual(w.targetBias['孙坚'].jianye,{weight:2,until:400},'建业权重×2并写明到期');
  assert.equal(E.aiCityTargetBias(w,'孙坚','jianye'),2);
  function seize(save,from,to,skip,support=0,max=0){
    const war=save.war,rec=war.research['孙坚'],dst=G.city(save,to);
    if(skip)(rec.sjRiverTigerCities??=[]).push(to);
    worldPrep(save,from,2000,'孙坚',9000);
    Object.assign(dst,{owner:'张角',governor:null,troops:0,grain:900,money:900,durability:1,publicSupport:support,recoveryUntil:0,rate:0,grainRate:0,moneyRate:0});
    if(max)dst.maxDurability=max;
    const hero=war.heroes.find(h=>h.id==='sunjian');hero.city=from;hero.owner='孙坚';delete hero.army;
    assert(E.send(war,from,to,.4,'sunjian',[],{cavalry:0,archers:0,shields:0}),`send ${from}->${to}`);
    war.armies.at(-1).troops=900;
    for(let i=0;i<200&&dst.owner!=='孙坚';i++){war.aiClock=0;E.tick(war,1);}
    war.aiClock=0;return dst;
  }
  const control=copy(s);
  const seized=seize(s,'lujiang','jianye'),idle=seize(control,'lujiang','jianye',true);
  assert.equal(seized.owner,'孙坚');
  assert.equal(seized.troops,idle.troops+350,'每城补350兵力');
  assert.equal(Math.round(seized.grain),Math.round(idle.grain)+1200,'每城补1200粮草');
  assert.equal(Math.round(seized.money),Math.round(idle.money)+150,'每城补150金钱');
  assert(Math.abs(seized.durability-(idle.durability+40))<.01,'每城城防耐久+40');
  assert(Math.abs(seized.publicSupport-(idle.publicSupport+60))<.5,'每城民心+60');
  assert(seized.recoveryUntil<=w.time&&w.time-seized.recoveryUntil<1,'占领整备立刻清零');
  assert(idle.recoveryUntil>control.war.time,'对照组仍处整备期');
  assert.deepEqual(r.sjRiverTigerCities,['jianye'],'建业已记一次');
  assert.equal(E.aiCityTargetBias(w,'孙坚','jianye'),2,'攻下建业不提前清除权重');
  assert.deepEqual(w.targetBias['孙坚'].jianye,{weight:2,until:410},'首座扬州城把窗口与建业权重一并延到410');
  const capSave=copy(s),capped=seize(capSave,'lujiang','shouchun',false,80,40);
  assert(capped.publicSupport>99&&capped.publicSupport<=100,'民心最高100，超出的60点不发');
  assert.equal(capped.durability,E.cityMaxDurability(capped,capSave.war),'耐久最多补到本城最大耐久，超出的部分不发');
  assert.deepEqual(capSave.war.research['孙坚'].sjRiverTigerCities,['jianye','shouchun'],'封顶城照常写入占城记录');
  assert.equal(capSave.war.targetBias['孙坚'].jianye.until,420,'封顶城照常延长窗口');
  const second=seize(s,'shouchun','lujiang');
  assert.equal(second.troops,1250,'窗口内第二座扬州城照常发放');
  assert.deepEqual(r.sjRiverTigerCities,['jianye','lujiang'],'逐城各记一次');
  assert.equal(w.targetBias['孙坚'].jianye.until,420,'第二座扬州城再延10秒');
  G.city(s,'jianye').owner='张角';G.city(s,'jianye').troops=0;
  const again=seize(s,'lujiang','jianye');
  assert.equal(again.troops,900,'同一座城窗口内只发放一次');
  assert(again.recoveryUntil>w.time,'重复攻下不再免整备');
  assert(again.publicSupport<1,'重复攻下不再涨民心');
  assert.deepEqual(r.sjRiverTigerCities,['jianye','lujiang'],'重复攻下不新增记录');
  assert.equal(w.targetBias['孙坚'].jianye.until,420,'重复攻下同城不再延长');
  assert(E.validate(copy(w)));
  const extended=copy(s),extIdle=copy(s);extended.war.time=390;extIdle.war.time=390;
  assert.equal(E.aiCityTargetBias(extended.war,'孙坚','jianye'),2,'两座扬州城把窗口推到420');
  const idleThird=seize(extIdle,'lujiang','shouchun',true),third=seize(extended,'lujiang','shouchun');
  assert(extended.war.time>400&&extended.war.time<420,'行军27秒后约417秒破城，已越过基础400秒但未到延长后的420秒');
  assert.equal(third.troops,idleThird.troops+350,'延长出来的窗口内攻下照常补兵');
  assert.deepEqual(extended.war.research['孙坚'].sjRiverTigerCities,['jianye','lujiang','shouchun'],'第三座扬州城入列');
  assert.equal(extended.war.targetBias['孙坚'].jianye.until,430,'第三城把窗口与建业权重一并推到430');
  const ended=copy(extended);ended.war.time=430;
  assert.equal(E.aiCityTargetBias(ended.war,'孙坚','jianye'),1,'延长后的窗口一到权重按中性');
  const outsideEnd=seize(ended,'jianye','wu');
  assert.equal(outsideEnd.troops,900,'延长到期后攻下扬州城不再补兵');
  assert(outsideEnd.recoveryUntil>ended.war.time,'延长到期后不再免整备');
  assert.deepEqual(ended.war.research['孙坚'].sjRiverTigerCities,['jianye','lujiang','shouchun'],'到期攻下不写记录');
  assert(E.validate(copy(extended.war)));
  const late=copy(s);late.war.time=500;
  assert.equal(E.aiCityTargetBias(late.war,'孙坚','jianye'),1,'窗口到期后权重按中性');
  const outside=seize(late,'chai','lujiang');
  assert.equal(outside.troops,900,'到期后攻下扬州城不再补兵');
  assert(outside.publicSupport<1,'到期后攻下不再涨民心');
  assert(outside.recoveryUntil>late.war.time,'到期后不再免整备');
  const nonYangSave=copy(s),nonYangIdleSave=copy(s);
  const nonYang=seize(nonYangSave,'wuling','changsha'),nonYangIdle=seize(nonYangIdleSave,'wuling','changsha',true);
  assert.equal(nonYang.troops,nonYangIdle.troops,'非扬州城不发放');
  assert.equal(nonYang.publicSupport,nonYangIdle.publicSupport,'非扬州城不涨民心');
  assert(Math.abs(nonYang.durability-nonYangIdle.durability)<.01,'非扬州城不补耐久');
  assert.deepEqual(nonYangSave.war.research['孙坚'].sjRiverTigerCities,['jianye','lujiang'],'非扬州城不写占城记录');
  assert.equal(nonYangSave.war.targetBias['孙坚'].jianye.until,420,'非扬州城不延长窗口');
  const save=copy(s);
  for(const value of [['wuling'],['jianye','jianye'],'jianye']){
    const bad=copy(save);bad.war.research['孙坚'].sjRiverTigerCities=value;
    assert.throws(()=>E.validate(bad.war),/虎踞江东占城记录无效/,JSON.stringify(value));
  }
  const orphan=copy(save);orphan.war.research['孙坚'].sjRiverTigerCities=['jianye'];
  orphan.war.research['孙坚'].completed=orphan.war.research['孙坚'].completed.filter(id=>id!=='sj_riverTiger');
  delete orphan.war.research['孙坚'].eventAt.sj_riverTiger;
  assert.throws(()=>E.validate(orphan.war),/虎踞江东占城记录无效/,'未完成功业不携带占城记录');
  const legal=copy(save);legal.war.research['孙坚'].sjRiverTigerCities=['jianye','lujiang','shouchun'];
  assert(E.validate(legal.war));
});

test('拱卫京师：何进达成京师告急后马腾、公孙瓒、丁原各得800秒移速+60%、征兵+30%、普攻+30%、对黄巾出兵概率+10个百分点',()=>{
  const s=G.create('马腾'),w=s.war,ids={马腾:'mt_guardCapital',公孙瓒:'gs_guardCapital',丁原:'dy_guardCapital'};
  const unit={from:'wuwei',to:'tianshui',owner:'马腾',troops:500,units:{}},base=E.armyTravelTime(w,unit);
  step(w,.25);
  for(const [owner,id] of Object.entries(ids))assert(!w.research[owner].completed.includes(id),'何进未达成前不授予');
  w.research['何进'].completed.push('han_luoyangPact');
  step(w,.25);
  for(const [owner,id] of Object.entries(ids)){assert(w.research[owner].completed.includes(id),owner);assert(Number.isFinite(w.research[owner].eventAt?.[id]),owner);}
  near(E.armyTravelTime(w,unit),base/1.6);
  for(const owner of Object.keys(ids))for(const [key,value] of [['movementSpeed',.6],['recruit',.3],['attack',.3],['yellowAttackChance',.1]])near(E.technologyBonus(w,owner,key),value,`${owner}.${key}`);
  assert.equal(E.technologyBonus(w,'张角','movementSpeed'),0,'其他势力不受影响');
  assert(!w.antiYellowCoalition||w.antiYellowCoalition.expiresAt<=w.time,'本夹具未叠加州郡合讨倍率');
  const yellow=w.cities.find(c=>c.owner==='张角'),policy=E.factionPolicy(w,'马腾').attackChance,mult=E.aiOffenseMultiplier(w,'马腾');
  assert(policy+.1<1,'加算不触顶才能验证百分点');
  near(E.aiOffenseChance(w,'马腾',yellow),Math.min(1,policy+.1)*mult,'窗口内对黄巾出兵概率加10个百分点');
  near(E.aiOffenseChance(w,'马腾',E.city(w,'wuwei')),Math.min(1,policy)*mult,'非黄巾目标不加算');
  const at=w.research['马腾'].eventAt.mt_guardCapital;
  w.time=at+799;near(E.armyTravelTime(w,unit),base/1.6);near(E.aiOffenseChance(w,'马腾',yellow),Math.min(1,policy+.1)*mult);
  w.time=at+800;near(E.armyTravelTime(w,unit),base);
  near(E.aiOffenseChance(w,'马腾',yellow),Math.min(1,policy)*mult,'到期后出兵概率恢复');
  for(const owner of Object.keys(ids))for(const key of ['movementSpeed','recruit','attack','yellowAttackChance'])assert.equal(E.technologyBonus(w,owner,key),0,`${owner}.${key}`);
  assert.doesNotThrow(()=>G.validate(copy(s)));
});

test('黄天当立让安全可攻的洛阳前哨明显优先于其他目标',()=>{
  const draw=(powered,seed)=>{
    const s=G.create(null).war;
    for(const id of ['chenliu','beihai']){const c=E.city(s,id);Object.assign(c,{owner:'张角',troops:id==='chenliu'?1200:100,grain:5000,money:5000,durability:E.cityMaxDurability(c,s),publicSupport:100});}
    E.city(s,'hulao').troops=308;E.city(s,'luoyang').troops=308;s.rngState=seed;E.tick(s,.25);
    assert(s.research['张角'].completed.includes('yt_heaven'));
    if(!powered)s.targetBias['张角']['luoyang'].weight=1;
    s.time=1000;s.aiClock=9;E.tick(s,.25);
    return s.armies.some(a=>a.owner==='张角'&&a.march?.destination==='hulao');
  };
  let powered=0,neutral=0;
  for(let seed=1;seed<=20;seed++){powered+=Number(draw(true,seed));neutral+=Number(draw(false,seed));}
  assert(powered>=15&&powered>=neutral+6,`洛阳前哨入选 powered=${powered}, neutral=${neutral}`);
});
test('黄天当立在其他两线已出兵时仍为洛阳前哨保留攻势名额',()=>{
  const s=G.create(null).war;
  for(const id of ['chenliu','beihai'])Object.assign(E.city(s,id),{owner:'张角',troops:1200,grain:5000,money:5000,publicSupport:100});
  E.city(s,'hulao').troops=308;E.tick(s,.25);
  for(const [from,to] of [['nanpi','beiping'],['xuchang','wan']]){
    Object.assign(E.city(s,from),{troops:1200,grain:5000,money:5000});
    assert(E.send(s,from,to,.4));s.armies.at(-1).operation={target:to,rally:from,phase:'attack',startedAt:s.time};
  }
  assert.equal(E.aiOperationLimit(s,'张角'),2);
  s.time=1000;s.aiClock=9;E.tick(s,.25);
  const active=s.armies.filter(a=>a.owner==='张角'&&a.operation);
  assert.deepEqual([...new Set(active.map(a=>a.operation.target))].sort(),['beiping','hulao','wan']);
  assert(active.filter(a=>a.operation.target==='hulao').reduce((n,a)=>n+a.troops,0)>=900);
  E.validate(JSON.parse(JSON.stringify(s)));
  s.aiClock=9;E.tick(s,.25);
  assert.deepEqual([...new Set(s.armies.filter(a=>a.owner==='张角'&&a.operation).map(a=>a.operation.target))].sort(),['beiping','hulao','wan'],'洛阳战役仍在时不再新开河北战线');
});
test('黄天当立洛阳战役的集结放行要求至少900人且达到140%预计兵力',()=>{
  const s=G.create(null).war;
  for(const id of ['chenliu','beihai'])Object.assign(E.city(s,id),{owner:'张角',troops:1200,grain:5000,money:5000,publicSupport:100});
  Object.assign(E.city(s,'hulao'),{owner:'张角',troops:1200,grain:5000,money:5000,publicSupport:100});
  E.city(s,'luoyang').troops=1500;E.tick(s,.25);
  const group=[];
  for(const troops of [400,400,100]){assert(E.send(s,'hulao','luoyang',(troops+1e-7)/E.city(s,'hulao').troops));const a=s.armies.at(-1);a.operation={target:'luoyang',rally:'hulao',phase:'gather',startedAt:s.time};group.push(a);}
  s.aiClock=0;E.tick(s,.25);assert(group.every(a=>a.operation.phase==='gather'));
  E.city(s,'luoyang').troops=600;E.tick(s,.25);assert(group.every(a=>a.operation.phase==='attack'));
  E.validate(JSON.parse(JSON.stringify(s)));
});
test('洛阳战役已在进行时暂停新开河北攻势，前线兵力不足则恢复通常扩张',()=>{
  const setup=()=>{const s=G.create('何进').war;for(const id of ['chenliu','beihai'])Object.assign(E.city(s,id),{owner:'张角',troops:id==='chenliu'?1200:100,grain:5000,money:5000,publicSupport:100});E.city(s,'hulao').troops=308;E.tick(s,.25);s.time=1000;return s;};
  const focused=setup();assert(E.send(focused,'chenliu','hulao',(400+1e-7)/E.city(focused,'chenliu').troops));
  const army=focused.armies.at(-1);army.operation={target:'hulao',rally:'chenliu',phase:'attack',startedAt:focused.time};
  focused.aiClock=9;E.tick(focused,.25);
  assert.deepEqual([...new Set(focused.armies.filter(a=>a.owner==='张角'&&a.operation).map(a=>a.operation.target))],['hulao']);
  const fallback=setup();E.city(fallback,'hulao').troops=5000;fallback.rngState=1;fallback.aiClock=9;E.tick(fallback,.25);
  assert(fallback.armies.some(a=>a.owner==='张角'&&a.march?.destination!=='hulao'),'洛阳前哨不可安全攻取时仍能向其他方向出兵');
});
console.log(`${passed} faction event tests passed`);
