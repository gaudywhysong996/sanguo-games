const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const hero=(s,id)=>s.heroes.find(h=>h.id===id);

// A fresh registry per fixture keeps bindings and synthetic definitions isolated.
function fixture(bindings,extraDefs=[]){
  const ctx=vm.createContext({console,structuredClone});
  const defs=S.registry.list.map(({effects,when,condition,...d})=>copy(d));
  for(const def of extraDefs)defs.push(copy(def));
  const registry=S.createRegistry(defs,bindings);
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={aiCastCitySkills,aiOfficerScore,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);
  for(const c of s.cities){c.governor=null;c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=10000;}
  return {e,s};
}
// Hostile armies cannot transit enemy territory, so march a friendly army and
// flip its owner afterwards to stage an attacker on a specific road.
function hostileOnRoad(e,s,from,to,progress=0){
  assert(e.send(s,from,to,.6,null));
  const a=s.armies.at(-1);a.owner='shu';a.progress=progress;
  return a;
}

test('pass-defender skill scores defense under a damaged pass and nothing at a normal city',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia'),pass=e.city(s,'wuguan');
  h.city=pass.id;pass.durability=pass.maxDurability*.3;
  const before=JSON.stringify(s);
  const atPass=e.stationedProfile(s,pass,h,'resident');
  assert.equal(JSON.stringify(s),before);
  // 关城死战: damageDealt +20% below half durability (16) + fatigue on besiegers (5).
  near(atPass.defense,21);assert.equal(atPass.economy,0);assert.equal(atPass.support,0);
  const city=e.city(s,'xiangyang');
  const atCity=e.stationedProfile(s,city,h,'resident');
  assert.equal(atCity.defense,0);
  const plain=e.stationedProfile(s,e.city(s,'changan'),hero(s,'cao'),'resident');
  assert.equal(plain.defense,0);assert.equal(plain.fit,0);
});

test('stationed defender reduces the reserve an attacked city must hold',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia'),pass=e.city(s,'wuguan');
  h.city=pass.id;pass.troops=300;
  hostileOnRoad(e,s,'wan','wuguan',.5);
  const withHero=e.aiDefensePlan(s,'wei').find(d=>d.c.id===pass.id).reserve;
  h.city='xiangyang';
  const without=e.aiDefensePlan(s,'wei').find(d=>d.c.id===pass.id).reserve;
  assert(withHero<without);
});

test('AI moves a station-skill hero to a pressured pass, never a plain officer',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia');h.city='changan';
  const pass=e.city(s,'wuguan');pass.troops=200;
  hostileOnRoad(e,s,'wan','wuguan',1);
  const before=JSON.stringify(s);
  const plan=e.aiStationPlan(s,'wei');
  assert.equal(JSON.stringify(s),before);
  assert(plan);assert.equal(plan.hero,'xia');assert.equal(plan.to,pass.id);
  assert(plan.reason.includes('承压'));
  const plain=fixture({xia:[]});
  assert.equal(plain.e.aiStationPlan(plain.s,'wei'),null);
});

test('station planning never strips a frontier post of its only commander',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia');h.city='changan';
  Object.assign(hero(s,'cao'),{city:'changan',command:30,might:30,intelligence:40,politics:80});
  const pass=e.city(s,'wuguan');pass.troops=200;
  hostileOnRoad(e,s,'wan','wuguan',1);
  assert.equal(e.aiStationPlan(s,'wei'),null);
});

test('station AI code names no hero and reads skill semantics from the registry',()=>{
  const source=readBrowserSource('engine.js');
  const ids=new Set(require('../src/heroes.js').heroes.map(h=>h.id));
  for(const [start,end] of [['// Stationing value is derived','function aiOfficerRole'],['function aiOfficerScore','function aiAttachment']]){
    const block=source.slice(source.indexOf(start),source.indexOf(end));
    assert(block.length>500,start);
    for(const id of ids)assert(!new RegExp('\\b'+id+'\\b').test(block),`hero id ${id} appears in ${start}`);
  }
});

// --- 承压城市的内政官换防（守城技能只在担任内政官时生效） ---
// 注册表语义驱动：守城能力来自 governor 作用域下的城防损耗、守军普攻减伤、士气、修复。
const governorHold={id:'test.shoucheng',name:'测试守城',description:'',cooldown:0,rules:[
  {id:'wear',hook:'siege',scope:'governor',when:{unitKind:['city']},effects:[{kind:'modifier',stat:'siegeWear',operation:'percent',value:-.3}]},
  {id:'guard',hook:'damage',scope:'governor',when:{unitKind:['city'],damageKind:['normal']},effects:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.2}]},
  {id:'repair',hook:'repair',scope:'governor',when:{unitKind:['city']},effects:[{kind:'modifier',stat:'wallRepair',operation:'percent',value:.3}]},
  {id:'morale',hook:'morale',scope:'governor',when:{unitKind:['city']},effects:[{kind:'modifier',stat:'moraleLoss',operation:'percent',value:-.2}]}
]};
const thinHold={id:'test.bowshou',name:'测试薄守',description:'',cooldown:0,rules:[
  {id:'guard',hook:'damage',scope:'governor',when:{unitKind:['city'],damageKind:['normal']},effects:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.05}]}
]};
const defenceRows=rows=>rows.filter(r=>String(r.reason).includes('承压换防'));
// 后方长安驻守城武将 zhang 与文官 huang，前线宛城只有普通内政官 sun。
function swapStage(skill,clerkPolitics,specialistPolitics){
  const {e,s}=fixture({zhang:[skill.id]},[governorHold,thinHold]);
  for(const id of ['cao','xia','guan'])Object.assign(hero(s,id),{owner:null,city:null});
  Object.assign(hero(s,'zhang'),{owner:'wei',city:'changan',command:30,might:30,intelligence:40,politics:specialistPolitics});
  Object.assign(hero(s,'huang'),{owner:'wei',city:'changan',command:30,might:30,intelligence:40,politics:90});
  Object.assign(hero(s,'sun'),{owner:'wei',city:'wan',command:30,might:30,intelligence:40,politics:clerkPolitics});
  const wan=e.city(s,'wan');wan.troops=800;wan.durability=wan.maxDurability;
  e.aiAppointGovernors(s,'wei');
  return {e,s,wan};
}
function arrive(e,s,...ids){for(let i=0;i<2000&&ids.some(id=>hero(s,id).transfer);i++){s.aiClock=0;e.tick(s,.25);}}

test('承压前线的守城武将被换成内政官，换防上路后城防结算真的改善',()=>{
  const {e,s,wan}=swapStage(governorHold,95,60);
  const threat=hostileOnRoad(e,s,'xiangyang','wan',1);
  const held=e.stationedProfile(s,wan,hero(s,'zhang'),'governor'),clerk=e.stationedProfile(s,wan,hero(s,'sun'),'governor');
  assert(held.defense>0&&clerk.defense===0,'守城能力读自注册表的 governor 作用域');
  const before=JSON.stringify(s),rng=s.rngState;
  const rows=e.aiOfficerCandidates(s,'wei');
  assert.equal(JSON.stringify(s),before,'规划查询不得改变战局');
  assert.equal(s.rngState,rng,'规划查询不消耗随机数');
  const relief=defenceRows(rows).find(r=>r.to===wan.id);
  assert(relief,'被围且只有普通内政官的前线应有紧急守城换官候选');
  assert.equal(relief.hero,'zhang');assert.equal(relief.from,'changan');
  assert.equal(relief.tier,2,'承压换防与承压驻城同档，不会压过紧急补将');
  assert.equal(relief.swap.hero,'sun');assert.equal(relief.swap.from,wan.id);assert.equal(relief.swap.to,'changan');
  assert(e.aiGovernor(s,wan).id==='sun');
  const wear=e.siegeWear(s,wan),repair=e.wallRepairRate(s,wan);
  s.aiClock=9;e.tick(s,.25);
  assert.equal(hero(s,'zhang').transfer?.destination,wan.id);
  assert.equal(hero(s,'sun').transfer?.destination,'changan');
  assert.equal(s.armies.splice(s.armies.indexOf(threat),1).length,1);
  arrive(e,s,'zhang','sun');
  assert.equal(hero(s,'zhang').city,wan.id);
  assert.equal(e.cityGovernor(s,wan)?.id,'zhang','接任内政官的才是守城武将');
  assert.equal(wan.governor,'zhang');
  assert(e.siegeWear(s,wan)<wear,'城防损耗按注册表语义下降');
  assert(e.wallRepairRate(s,wan)>repair,'修复按注册表语义提高');
  assert.equal(e.aiGovernor(s,e.city(s,'changan')).id,'sun','调走的内政官在后方仍有职司');
  e.validate(s);
});

test('守城武将可直接接任时不送走原内政官；不承压就不做紧急换官',()=>{
  const {e,s,wan}=swapStage(governorHold,40,60);
  hostileOnRoad(e,s,'xiangyang','wan',1);
  const relief=defenceRows(e.aiOfficerCandidates(s,'wei')).find(r=>r.to===wan.id);
  assert(relief&&relief.hero==='zhang');
  assert.equal(relief.swap,undefined,'能凭治理接任时不必把普通内政官调走');
  const quiet=swapStage(governorHold,40,60);
  const before=JSON.stringify(quiet.s),rng=quiet.s.rngState;
  const rows=quiet.e.aiOfficerCandidates(quiet.s,'wei');
  assert.equal(JSON.stringify(quiet.s),before);assert.equal(quiet.s.rngState,rng);
  assert.equal(defenceRows(rows).length,0,'安静城市不会仅因 defense 换官');
  assert(rows.every(r=>r.to!==quiet.wan.id||r.tier>2));
  quiet.s.aiClock=9;quiet.e.tick(quiet.s,.25);
  assert(quiet.s.heroes.every(h=>!h.transfer||h.transfer.destination!==quiet.wan.id));
  assert.equal(quiet.e.cityGovernor(quiet.s,quiet.wan).id,'sun','安静前线的内政任命保持不变');
  quiet.e.validate(quiet.s);
});

test('守城收益不足、来源失主将、无合法路线与关口都不做换官',()=>{
  const thin=swapStage(thinHold,95,60);
  hostileOnRoad(thin.e,thin.s,'xiangyang','wan',1);
  assert.equal(defenceRows(thin.e.aiOfficerCandidates(thin.s,'wei')).length,0,'微小的守城增益抵不过巨大的内政损失');
  const lastLeader=swapStage(governorHold,95,30);
  hostileOnRoad(lastLeader.e,lastLeader.s,'xiangyang','wan',1);
  assert.equal(defenceRows(lastLeader.e.aiOfficerCandidates(lastLeader.s,'wei')).length,0,'前线来源不能送走唯一能带兵出城的主将');
  const noRoute=swapStage(governorHold,95,60);
  noRoute.e.city(noRoute.s,'wuguan').owner='shu';
  hostileOnRoad(noRoute.e,noRoute.s,'xiangyang','wan',1);
  assert.equal(noRoute.e.friendlyRoute(noRoute.s,'changan','wan','wei'),null);
  assert.equal(defenceRows(noRoute.e.aiOfficerCandidates(noRoute.s,'wei')).length,0,'没有合法友方路线就不调遣');
  const besiegedSource=swapStage(governorHold,95,60);
  hostileOnRoad(besiegedSource.e,besiegedSource.s,'xiangyang','wan',1);
  hostileOnRoad(besiegedSource.e,besiegedSource.s,'shangyong','changan',1);
  assert.equal(defenceRows(besiegedSource.e.aiOfficerCandidates(besiegedSource.s,'wei')).length,0,'被围的来源城市不外派守城武将');
  const pass=swapStage(governorHold,95,60);
  const gate=pass.e.city(pass.s,'wuguan');gate.troops=200;
  hostileOnRoad(pass.e,pass.s,'changan','wuguan',1);
  assert(defenceRows(pass.e.aiOfficerCandidates(pass.s,'wei')).every(r=>r.to!==gate.id),'关口不任命内政官，也就不做内政换防');
});

test('紧急缺主将仍排在承压换官之前，补上主将后同一城才轮到换防',()=>{
  const {e,s,wan}=swapStage(governorHold,95,60);
  // 其他城市兵力压低，免得出兵计划先把候补主将带走。
  for(const c of s.cities)if(c.id!==wan.id)c.troops=120;
  hostileOnRoad(e,s,'xiangyang','wan',1);
  // 后方留两名真能带兵出城的主将，补将任务才合法。
  Object.assign(hero(s,'guan'),{owner:'wei',city:'changan',command:85,might:60,intelligence:60,politics:30});
  Object.assign(hero(s,'xia'),{owner:'wei',city:'changan',command:80,might:60,intelligence:40,politics:30});
  const rows=e.aiOfficerCandidates(s,'wei');
  assert.equal(rows[0].tier,1);assert.equal(rows[0].to,wan.id);
  assert.equal(defenceRows(rows).length,0,'真实主将缺口这一轮压住守城换官');
  s.aiClock=9;e.tick(s,.25);
  assert.equal(hero(s,rows[0].hero).transfer?.destination,wan.id,'紧急补将确实上路');
  assert.equal(hero(s,'zhang').transfer,null,'守城换官不会抢在补将之前');
  // 同一座承压城市一旦有了能带兵的主将，换防才成为本轮任务。
  const held=swapStage(governorHold,95,60);
  Object.assign(hero(held.s,'cao'),{owner:'wei',city:held.wan.id,command:85,might:60,intelligence:60,politics:30});
  hostileOnRoad(held.e,held.s,'xiangyang',held.wan.id,1);
  const next=held.e.aiOfficerCandidates(held.s,'wei');
  assert.equal(next[0].tier,2);assert.equal(next[0].hero,'zhang');assert.equal(next[0].to,held.wan.id);
  assert(String(next[0].reason).includes('承压换防'));
  held.s.aiClock=9;held.e.tick(held.s,.25);
  assert.equal(hero(held.s,'zhang').transfer?.destination,held.wan.id,'没有主将缺口时本轮就换防');
  assert.equal(hero(held.s,'sun').transfer?.destination,'changan','换防两段一起上路，原内政官合法调往来源');
});

// --- 承压城市的紧急增援编队：优先携带抵达后能以 resident 身份守城的武将 ---
// 守城收益全部读注册表的 resident 语义（城防损耗、守军普攻减伤、士气流失），不写死武将或城市。
const residentHold={id:'test.zhuchengshou',name:'测试驻城守',description:'',cooldown:0,rules:[
  {id:'wear',hook:'siege',scope:'resident',when:{unitKind:['city']},effects:[{kind:'modifier',stat:'siegeWear',operation:'percent',value:-.2}]},
  {id:'guard',hook:'damage',scope:'resident',when:{unitKind:['city'],damageKind:['normal']},effects:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.2}]},
  {id:'morale',hook:'morale',scope:'resident',when:{unitKind:['city']},effects:[{kind:'modifier',stat:'moraleLoss',operation:'percent',value:-.2}]}
]};
const thinResident={id:'test.bowei',name:'测试薄卫',description:'',cooldown:0,rules:[
  {id:'guard',hook:'damage',scope:'resident',when:{unitKind:['city'],damageKind:['normal']},effects:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.04}]}
]};
// 后方长安只住着守城将 zhang 与一名普通带兵将 guan；前线宛城被围且守军不足，长安凑得出一个增援名额。
// sourceThreat 再给长安本身压上一路来敌，用来验证来源城的 resident 防御价值被扣回。
function reinforcementStage(skill,holder,challenger,homeTroops,frontTroops,sourceThreat){
  const {e,s}=fixture({zhang:[skill.id]},[residentHold,thinResident]);
  for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});
  for(const c of s.cities){c.troops=0;c.money=10000;c.morale=100;c.governor=null;}
  Object.assign(hero(s,'zhang'),{owner:'wei',city:'changan',command:holder[0],might:holder[1],intelligence:60,politics:40});
  Object.assign(hero(s,'guan'),{owner:'wei',city:'changan',command:challenger[0],might:challenger[1],intelligence:60,politics:40});
  Object.assign(hero(s,'xu'),{owner:'wei',city:'hanzhong',command:70,might:70,intelligence:70,politics:40});
  const rear=e.city(s,'changan'),front=e.city(s,'wan');
  rear.troops=homeTroops;Object.assign(front,{troops:frontTroops,durability:front.maxDurability});
  e.city(s,'xiangyang').troops=600;hostileOnRoad(e,s,'xiangyang','wan',.5);e.city(s,'xiangyang').troops=0;
  if(sourceThreat){e.city(s,'hanzhong').troops=600;hostileOnRoad(e,s,'hanzhong','changan',.5);e.city(s,'hanzhong').troops=0;}
  return {e,s,rear,front};
}
const NEAR_STRENGTH=[[82,70],[90,70]];   // 两将战力接近：人选由收益决定
const CLEAR_GAP=[[60,60],[95,95]];       // 守城将明显弱于对手：真实战斗评分说话
const rowFor=(e,s,c)=>e.aiDefensePlan(s,'wei').find(d=>d.c===c);
const carries=(plan,id)=>plan.some(o=>o.hero===id||(o.deputies||[]).includes(id));
const squadSizes=plan=>plan.map(o=>o.troops).join(',');

test('紧急增援编队带走清晰的 resident 守城将，普通编队不带',()=>{
  const {e,s,rear,front}=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],400,150,false);
  assert(e.stationedProfile(s,front,hero(s,'zhang'),'resident').defense>0,'守城能力读自注册表的 resident 作用域');
  assert.equal(e.stationedProfile(s,front,hero(s,'guan'),'resident').defense,0,'同行对手没有 resident 防御收益');
  const row=rowFor(e,s,front);
  assert(row.attack>0&&row.need>0,'目标城确有来敌且缺口未补');
  const before=JSON.stringify(s),rng=s.rngState;
  const plain=e.aiSafePlan(s,rear,null),relief=e.aiSafePlan(s,rear,null,null,row);
  assert.equal(JSON.stringify(s),before,'增援规划不得改变战局');
  assert.equal(s.rngState,rng,'增援规划不消耗随机数');
  assert.equal(carries(plain,'zhang'),false,'无增援意图的普通编队不带守城将');
  assert.equal(carries(relief,'zhang'),true,'真实 aiSafePlan 增援上下文把守城将带上');
  assert(relief[0].deputies.includes('zhang'),'守城将以副将随援军出发');
  assert.equal(relief.length,plain.length);assert.equal(squadSizes(relief),squadSizes(plain),'只调整人选，不改动兵力');
});

test('权重为 0、无增援上下文与进攻敌城时保持原有编队顺序',()=>{
  const {e,s,rear,front}=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],400,150,false);
  const plain=e.aiSafePlan(s,rear,null);
  assert.equal(carries(plain,'zhang'),false);
  assert.deepEqual(e.aiExpeditionPlan(s,rear,Infinity),plain,'无上下文的 aiExpeditionPlan 保持原样');
  const quiet=rowFor(e,s,e.city(s,'xiangyang'));
  assert.equal(quiet.need,0);
  assert.deepEqual(e.aiSafePlan(s,rear,null,null,quiet),plain,'缺口为零的安静目标不抬高任何人选');
  assert.deepEqual(e.aiExpeditionPlan(s,rear,Infinity,null,{city:front,weight:0,sourceWeight:1}),plain,'权重为零等于没有收益');
  assert.deepEqual(e.aiExpeditionPlan(s,rear,Infinity,null,{city:rear,weight:1,sourceWeight:1}),plain,'增援本城不产生驻城收益');
  const attack=e.aiSafePlan(s,rear,'shangyong');
  assert.equal(carries(attack,'zhang'),false,'对敌城出兵不会因驻城收益带走守将');
  assert.deepEqual(attack,plain,'两将都没有攻城专长时，进攻编队顺序不变');
});

test('守城增益微小或战力差距明显时不改选增援人选',()=>{
  const small=reinforcementStage(thinResident,NEAR_STRENGTH[0],NEAR_STRENGTH[1],560,260,false);
  const smallRow=rowFor(small.e,small.s,small.front);
  assert(smallRow.need>0&&smallRow.need*4<smallRow.reserve,'校准：目标城只剩很小的未补缺口');
  assert(small.e.stationedProfile(small.s,small.front,hero(small.s,'zhang'),'resident').defense<10,'校准：守城增益本身很小');
  assert.deepEqual(small.e.aiSafePlan(small.s,small.rear,null,null,smallRow),small.e.aiSafePlan(small.s,small.rear,null),'微小增益不足以改变选择');
  const gap=reinforcementStage(residentHold,CLEAR_GAP[0],CLEAR_GAP[1],400,150,false);
  const gapRow=rowFor(gap.e,gap.s,gap.front);
  assert(gapRow.need>0&&gapRow.attack>0);
  assert.deepEqual(gap.e.aiSafePlan(gap.s,gap.rear,null,null,gapRow),gap.e.aiSafePlan(gap.s,gap.rear,null),'驻城收益压不过明显的战力差距');
  assert.equal(carries(gap.e.aiSafePlan(gap.s,gap.rear,null,null,gapRow),'zhang'),false);
});

test('来源城在任太守不因新增驻城收益被带走',()=>{
  const {e,s,rear,front}=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],400,150,false);
  rear.governor='zhang';hero(s,'zhang').politics=95;
  const row=rowFor(e,s,front);
  assert(e.stationedProfile(s,front,hero(s,'zhang'),'resident').defense>0,'该太守正是带驻城收益的武将');
  const before=JSON.stringify(s),rng=s.rngState;
  const plain=e.aiSafePlan(s,rear,null),relief=e.aiSafePlan(s,rear,null,null,row);
  assert.equal(JSON.stringify(s),before);assert.equal(s.rngState,rng);
  assert.equal(carries(plain,'zhang'),false,'普通编队本就不带在任太守');
  assert.deepEqual(relief,plain,'承压增援上下文也不因驻城奖励带走来源城现任太守');
  // 同一场景解除太守任命后，才轮到新增的驻城收益改变选择。
  const free=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],400,150,false);
  assert(carries(free.e.aiSafePlan(free.s,free.rear,null,null,rowFor(free.e,free.s,free.front)),'zhang'),'未任职的驻城将仍按收益带上');
});

test('来源城自身有来敌时按 aiDefensePlan 口径全额扣回 resident 防御价值',()=>{
  const quiet=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],560,150,false);
  const quietRow=rowFor(quiet.e,quiet.s,quiet.front);
  assert(carries(quiet.e.aiSafePlan(quiet.s,quiet.rear,null,null,quietRow),'zhang'),'来源城无来敌时带走守将是净收益');
  const {e,s,rear,front}=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],560,150,true);
  const source=rowFor(e,s,rear),row=rowFor(e,s,front);
  assert(source.attack>0,'来源城已有实际来敌');
  assert.equal(source.need,0,'按旧的未补缺口口径这里权重为 0，体现不了带走守将的代价');
  assert(e.stationedProfile(s,rear,hero(s,'zhang'),'resident').defense>0,'守将在来源城的 resident 防御价值真实存在');
  const before=JSON.stringify(s),rng=s.rngState;
  const plain=e.aiSafePlan(s,rear,null),relief=e.aiSafePlan(s,rear,null,null,row);
  assert.equal(JSON.stringify(s),before);assert.equal(s.rngState,rng);
  assert.equal(carries(plain,'zhang'),false);
  assert.deepEqual(relief,plain,'来敌在场时防御价值被扣回，增援不抽走自家受攻城市的守将');
});

test('真实 tick 的紧急增援军携带守城将，抵达后成为目标城 resident 并降低城防损耗',()=>{
  const {e,s,rear,front}=reinforcementStage(residentHold,NEAR_STRENGTH[0],NEAR_STRENGTH[1],400,150,false);
  const threat=s.armies.find(a=>a.owner==='shu');
  assert(threat&&threat.to===front.id);
  s.aiClock=9;e.tick(s,.25);
  const reinforcement=s.armies.find(a=>a.owner==='wei'&&e.armyDestination(a)===front.id);
  assert(reinforcement,'AI 确实从长安派出增援宛城的纵队');
  assert.equal(reinforcement.hero,'guan');
  assert(reinforcement.deputies.includes('zhang'),'增援军按驻城收益带上守城将');
  const wear=e.siegeWear(s,front);
  assert.equal(s.armies.splice(s.armies.indexOf(threat),1)[0],threat,'移到来敌，让援军按现有机制抵达');
  for(let i=0;i<4000&&s.armies.includes(reinforcement)&&front.owner==='wei';i++){s.aiClock=0;e.tick(s,.25);}
  assert(!s.armies.includes(reinforcement),'援军抵达目标城');
  assert.equal(hero(s,'zhang').city,front.id);assert.equal(hero(s,'zhang').army,null);
  assert(e.localHeroes(s,front).some(h=>h.id==='zhang'),'抵达的武将成为目标城驻将');
  assert(e.stationedProfile(s,front,hero(s,'zhang'),'resident').defense>0,'resident 防御收益按注册表兑现');
  assert(e.siegeWear(s,front)<wear,'城防损耗按注册表语义下降');
  assert.equal(rear.governor,null,'增援不会顺带改写来源城的内政任命');
  e.validate(s);
});

const siegeSkill={id:'test.weicheng',name:'测试围城',description:'',cooldown:0,rules:[{id:'dmg',hook:'damage',scope:'commander',when:{unitKind:['army'],battle:['siege'],targetKind:['city'],damageKind:['normal']},condition:{field:'targetGrain',op:'gte',value:1000},effects:[{kind:'modifier',stat:'damageDealt',operation:'percent',value:0.3}]}]};
function siegeFixture(){
  const {e,s}=fixture({guan:[siegeSkill.id],zhang:[]},[siegeSkill]);
  Object.assign(hero(s,'guan'),{owner:'wei',city:'changan',command:60,might:85,intelligence:70,politics:30});
  Object.assign(hero(s,'zhang'),{owner:'wei',city:'changan',command:75,might:85,intelligence:60,politics:32});
  Object.assign(hero(s,'cao'),{owner:null,city:null});
  const c=e.city(s,'changan');c.troops=800;c.governor=null;
  const target=e.city(s,'wan');target.owner='wu';target.troops=100;target.grain=2000;
  return {e,s,c,target};
}

test('siege-attack skills rate leaders only against a hostile city objective',()=>{
  const {e,s,c,target}=siegeFixture();
  const plan=[{hero:'guan',troops:300},{hero:'zhang',troops:300}];
  const plain=e.aiOfficerScore(s,c,plan);
  assert(e.aiOfficerScore(s,c,plan,target.id)>plain);
  assert.equal(e.aiOfficerScore(s,c,plan,'changan'),plain);
  target.grain=500;
  assert.equal(e.aiOfficerScore(s,c,plan,target.id),plain);
});

test('expedition planning puts the siege specialist in the lead squad while target grain lasts',()=>{
  const {e,s,c,target}=siegeFixture();
  const without=e.aiExpeditionPlan(s,c,Infinity);
  assert.equal(without[0].hero,'zhang');
  assert.equal(without[0].troops,280);assert.equal(without[1].troops,280);
  const withSiege=e.aiExpeditionPlan(s,c,Infinity,target.id);
  assert.equal(withSiege[0].hero,'guan');
  assert.equal(withSiege[0].troops,280);
  target.grain=500;
  const starved=e.aiExpeditionPlan(s,c,Infinity,target.id);
  assert.equal(starved[0].hero,'zhang');
});

test('AI casts an offensive city skill on a marching enemy and an adjacent hostile city',()=>{
  const {e,s}=fixture({zhou:['zhou.huoji']});
  const h=hero(s,'zhou');
  const a=hostileOnRoad(e,s,'xiangyang','jiangxia',.5);
  assert.equal(s.skillRuntime[h.id+':zhou.huoji'],undefined);
  e.aiCastCitySkills(s);
  near(s.skillRuntime[h.id+':zhou.huoji'].readyAt,120);
  assert(e.hasStatus(s,a,'burn'));

  const besiege={id:'test.weicheng2',name:'测试困城',description:'',cooldown:60,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['city']},effects:[{kind:'status',handler:'castChoice',choices:[{id:'besiege',name:'困城',unitKinds:['city'],selector:'adjacentEnemyCity',statuses:[],duration:40,production:0.3}]}]}]};
  const f2=fixture({zhou:[besiege.id]},[besiege]);
  const zhou=f2.s.heroes.find(x=>x.id==='zhou'),target=f2.e.city(f2.s,'xiangyang');
  f2.e.city(f2.s,'wan').owner='wu';
  assert.equal(f2.s.skillRuntime['zhou:'+besiege.id],undefined);
  f2.e.aiCastCitySkills(f2.s);
  near(f2.s.skillRuntime['zhou:'+besiege.id].readyAt,60);
  const row=target.statuses.find(x=>x.skillChoice?.choiceId==='besiege');
  assert(row);assert.equal(row.skillChoice.skillId,besiege.id);
});

console.log(`${passed} station AI tests passed`);
