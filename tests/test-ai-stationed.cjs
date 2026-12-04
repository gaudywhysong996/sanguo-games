const assert=require('node:assert/strict'),E=require('../src/engine.js'),G=require('../src/scenario-war.js'),H=require('../src/heroes.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
function emptyDemo(){const s=E.createGame();for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});return s;}
function hero(s,id,owner,city){const h={...H.byId[id],owner,city,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);return h;}

test('city-skill profiles are derived by rule scope and site kind, not by hero id',()=>{
  const s=emptyDemo(),pass=E.city(s,'wuguan'),city=E.city(s,'changan');
  const fuqian=hero(s,'fuqian','wei',pass.id);
  assert(E.stationedProfile(s,pass,fuqian,'resident').defense>0);
  fuqian.city=city.id;
  assert.equal(E.stationedProfile(s,city,fuqian,'resident').defense,0,'傅佥关城技能不得在普通城市生效');
  const yanghu=hero(s,'yanghu','wei',city.id);
  const profile=E.stationedProfile(s,city,yanghu,'governor');
  assert(profile.economy>0&&profile.support>0,'怀远/平吴之策应计入经济与支持分');
  const zhanglu=hero(s,'zhanglu','wei',city.id);
  assert(E.stationedProfile(s,city,zhanglu,'resident').active>0,'可施放的驻城技能应计为主动价值');
});

test('station planning sends a qualified resident to a pass without being an AI player faction',()=>{
  const w=G.create('何进').war;
  for(const c of w.cities)if(['changan','tongguan','hulao'].includes(c.id))c.owner='张角';
  Object.assign(w.heroes.find(h=>h.id==='fuqian'),{owner:'张角',city:'changan',army:null,transfer:null});
  Object.assign(w.heroes.find(h=>h.id==='zhangbao'),{owner:'张角',city:'changan',army:null,transfer:null});
  const plan=E.aiStationPlan(w,'张角');
  assert(plan,'应产生驻城调配');
  assert.equal(plan.hero,'fuqian');
  assert.equal(plan.from,'changan');
  assert(E.isPass(E.city(w,plan.to)),'傅佥应被前置到关口而不是普通城市');
});

test('research keeps running in a safe rear city while another city is critical',()=>{
  const s=E.createGame();
  for(const c of s.cities){c.grain=4000;c.money=4000;c.rate=0;c.grainRate=0;}
  s.time=60;
  const hanzhong=E.city(s,'hanzhong'),changan=E.city(s,'changan');
  hanzhong.troops=50;
  assert(E.send(s,'shangyong','hanzhong',.5,'xu'));
  s.armies.at(-1).progress=.5;
  assert(E.aiDefensePlan(s,'wei').find(d=>d.c.id==='hanzhong').critical,'前置条件：汉中告急');
  const hanzhongGrain=hanzhong.grain;
  E.aiResearch(s,'wei');
  assert.equal(s.research.wei.active?.city,'changan','应由未受攻击的后方城继续研究');
  assert(changan.grain<4000,'研究应由长安支付粮草');
  assert.equal(hanzhong.grain,hanzhongGrain,'告急城市不应再承担研究支出');
  E.validate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
});

test('research uses a qualified rear governor to reduce the actual quote',()=>{
  const s=G.create('何进').war;s.time=60;
  for(const c of s.cities){c.owner='张角';c.grain=0;c.money=0;c.governor=null;}
  const rear=E.city(s,'hanzhong'),richer=E.city(s,'changan');
  Object.assign(rear,{grain:4000,money:4000,troops:400});
  Object.assign(richer,{grain:5000,money:4000,troops:400});
  const h=s.heroes.find(h=>h.id==='luzhi');Object.assign(h,{owner:'张角',city:rear.id,army:null,transfer:null,injuryRemaining:0});
  rear.governor=h.id;
  const constrained=JSON.parse(JSON.stringify(s));E.city(constrained,rear.id).grain=900;
  E.aiResearch(constrained,'张角');
  assert.equal(constrained.research['张角'].active?.city,richer.id,'有优惠的城市仍须保留出征粮草');
  const economical=JSON.parse(JSON.stringify(s)),donghe=economical.heroes.find(x=>x.id==='donghe');
  Object.assign(donghe,{owner:'张角',city:rear.id,army:null,transfer:null,injuryRemaining:0});E.city(economical,rear.id).governor=donghe.id;
  E.aiResearch(economical,'张角');
  assert.equal(economical.research['张角'].active?.city,rear.id,'耗时相同时应利用较低的研究费用');
  const rng=s.rngState;E.aiResearch(s,'张角');
  const active=s.research['张角'].active;assert(active);
  assert.equal(active.city,rear.id,'安全等级相同时应利用研究技能，而不是只按存粮排序');
  assert.equal(s.rngState,rng);
  const t=E.factionTechnologies(s,'张角').find(x=>x.id===active.id);
  assert(Math.abs(active.duration-t.duration*.88)<1e-9);
  assert(Math.abs(rear.grain-(4000-t.cost*.8))<1e-9);
});

test('research prefers the faction unit path before unrelated low-column techs',()=>{
  const w=G.create('公孙瓒').war;
  w.time=60;
  const beiping=E.city(w,'beiping');
  Object.assign(beiping,{grain:6000,money:3000});
  E.aiResearch(w,'公孙瓒');
  assert.equal(w.research['公孙瓒'].active?.id,'drillground','白马义从的前置校场应先于商业科技');
  w.research['公孙瓒'].completed.push('drillground');
  w.research['公孙瓒'].active=null;
  E.aiResearch(w,'公孙瓒');
  assert.equal(w.research['公孙瓒'].active?.id,'gs_pastures','解锁白马义从的牧养科技应优先');
});

test('research keeps one sortie of grain instead of hoarding for a large garrison',()=>{
  const play=grain=>{
    const w=G.create('公孙瓒').war;w.time=60;
    const beiping=E.city(w,'beiping');
    Object.assign(beiping,{grain,troops:1000,money:3000});
    E.aiResearch(w,'公孙瓒');return w.research['公孙瓒'].active?.id??null;
  };
  assert.equal(play(2000),'drillground','2000 粮的千兵城应能负担 400 粮的校场');
  assert.equal(play(900),null,'连最便宜的科技也不得跌破一次满编出兵的粮草底线');
});

test('research falls back to a threatened but non-critical city instead of stalling',()=>{
  const w=G.create('公孙瓒').war;w.time=60;
  const beiping=E.city(w,'beiping');
  Object.assign(beiping,{grain:2400,money:3000});
  const ji=E.city(w,'ji');
  Object.assign(ji,{owner:'张角',troops:300,grain:3000,money:3000});
  assert(E.send(w,'ji','beiping',.5,null));
  const defense=E.aiDefensePlan(w,'公孙瓒').find(d=>d.c===beiping);
  assert(defense.attack>0&&!defense.critical,'前置条件：唯一城市受敌但未告急');
  E.aiResearch(w,'公孙瓒');
  assert.equal(w.research['公孙瓒'].active?.city,'beiping','全部城市受敌时不得整体停研');
  w.research['公孙瓒'].active=null;
  Object.assign(beiping,{grain:6000});
  for(let i=0;i<12;i++){Object.assign(ji,{troops:400,grain:5000,money:5000});assert(E.send(w,'ji','beiping',.9,null));}
  assert(E.aiDefensePlan(w,'公孙瓒').find(d=>d.c===beiping).critical,'前置条件：唯一城市告急');
  E.aiResearch(w,'公孙瓒');
  assert.equal(w.research['公孙瓒'].active,null,'城市告急时仍不得立项');
});

test('governor appointment values economy/support skills but keeps a decisive attribute lead',()=>{
  const s=emptyDemo(),c=E.city(s,'changan');
  const yanghu=hero(s,'yanghu','wei',c.id);
  const zhang=s.heroes.find(h=>h.id==='zhang');
  Object.assign(zhang,{owner:'wei',city:c.id,army:null,transfer:null,injuryRemaining:0,command:30,might:30,intelligence:40,politics:85});
  const before=JSON.stringify(s);
  assert.equal(E.aiGovernor(s,c).id,yanghu.id,'同级属性下应选择兼有治理技能者');
  assert.equal(JSON.stringify(s),before,'任命查询不得写入状态');
  zhang.politics=130;
  assert.equal(E.aiGovernor(s,c).id,zhang.id,'明显更高的政治属性仍应胜出');
});

test('governor recomputation is gated by personnel changes',()=>{
  const s=emptyDemo(),c=E.city(s,'changan');
  const yanghu=hero(s,'yanghu','wei',c.id);
  const zhang=s.heroes.find(h=>h.id==='zhang');
  Object.assign(zhang,{owner:'wei',city:c.id,army:null,transfer:null,injuryRemaining:0,command:30,might:30,intelligence:40,politics:85});
  assert.equal(E.aiAppointGovernors(s,'wei'),true);
  assert.equal(c.governor,yanghu.id);
  assert.equal(E.aiAppointGovernors(s,'wei'),false,'无人物变化时不得重复计算内政任命');
  c.grain=1234;
  assert.equal(E.aiAppointGovernors(s,'wei'),false,'资源变化不是人事变化');
  zhang.city='wuguan';
  assert.equal(E.aiAppointGovernors(s,'wei'),true,'驻地变化应触发重算');
});
console.log(`${passed} stationed-skill and research-governor tests passed`);
