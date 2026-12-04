const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/engine.js'),S=require('../src/skills.js'),F=require('../src/effects.js'),H=require('../src/heroes.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);},near=(a,b)=>assert(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const ids={maliang:'maliang.tongpinjihao',hansong:'hansong.tonghao',gongsunxu:'gongsunxu.benzouqiuyuan',jianyong:'jianyong.shizheng',xunchen:'xunchen.chenshi',yanpu:'yanpu.shenshibaojing'};
const copy=s=>JSON.parse(JSON.stringify(s));
function fixture(id,owner='shu'){const s=E.createGame(),c=s.cities.find(c=>c.owner===owner),h={...H.byId[id],intelligence:80,owner,city:c.id,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);return {s,c,h};}
function rebound(skill){const definitions=S.registry.list.map(({effects,when,condition,...d})=>copy(d)),registry=S.createRegistry(definitions,{...S.registry.bindings,liu:[skill]}),ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js'),ctx);return ctx.GameEngine;}
function resident(e){const s=e.createGame(),h=s.heroes.find(h=>h.id==='liu');h.intelligence=0;s.rngState=1000;return {s,h,c:e.city(s,h.city)};}
function siege(s,c,overrides={}){const a={id:'enemy',owner:'wei',to:c.id,from:'xiangyang',progress:1,troops:100,fieldTarget:null,...overrides};s.armies.push(a);return a;}
function counts(s,h){s.cities.forEach(c=>c.owner='wu');const normal=s.cities.filter(c=>!E.isPass(c));normal.slice(0,3).forEach(c=>c.owner='shu');normal.slice(3,7).forEach(c=>c.owner='wei');E.city(s,'wuguan').owner='shu';h.city=normal[0].id;return normal;}
test('six envoy definitions share the diplomacy hook; additive points and per-result timings are exact',()=>{
  for(const [id,bonus,duration,fail] of [['maliang',.1,150,60],['hansong',.08,160,90],['jianyong',.12,150,75],['xunchen',.1,150,90],['yanpu',.15,170,90]]){const {s,h}=fixture(id),before=JSON.stringify(s),q=E.factionAllianceQuote(s,'shu','wei',h);near(q.chance,.46+bonus);assert.equal(q.duration,duration);assert.equal(q.failureCooldown,fail);assert.equal(q.successCooldown,90);assert.equal(E.factionAllianceChance(s,'shu','wei',h),q.chance);assert.equal(JSON.stringify(s),before);}
});
test('only the selected envoy contributes; residents and governors do not leak diplomacy bonuses',()=>{
  const {s,h,c}=fixture('maliang');c.governor=h.id;const other=s.heroes.find(x=>x.id==='liu');other.intelligence=80;near(E.factionAllianceChance(s,'shu','wei',other),.46);
  for(const hook of ['production','damage','capacity'])assert(!E.skillEffects(s,c,hook).some(e=>e.skillId===ids.maliang));
  assert.equal(F.collect(S.registry,[{id:h.id,owner:'shu',roles:['resident','governor','commander']}],{owner:'shu',hook:'diplomacy'}).length,0);
});
test('envoy skill eligibility excludes foreign, absent, travelling and defeated officers',()=>{
  for(const change of [h=>h.owner='wei',h=>h.city=null,h=>h.city='changan',h=>h.transfer={},h=>h.army='a',h=>h.retreat={}]){const {s,h}=fixture('maliang');change(h);near(E.factionAllianceChance(s,'shu','wei',h),.46);assert(!E.allianceEnvoys(s).includes(h));}
  const {s,h}=fixture('hansong');s.heroes=s.heroes.filter(x=>x!==h);near(E.factionAllianceChance(s,'shu','wei',h),.46);
});
test('envoy quotes support all factions and use target-to-proposer attitude',()=>{
  for(const owner of ['shu','wei','wu']){const {s,h}=fixture('hansong',owner),target=owner==='wei'?'shu':'wei';near(E.factionAllianceQuote(s,owner,target,h).chance,.54);E.changeFactionAffinity(s,owner,target,50);near(E.factionAllianceQuote(s,owner,target,h).chance,.54);E.changeFactionAffinity(s,target,owner,10);near(E.factionAllianceQuote(s,owner,target,h).chance,.62);}
});
test('probability additions occur before zero/95-percent clamping; unaffected envoys retain 98 percent',()=>{
  for(const id of Object.keys(ids)){const {s,c,h}=fixture(id);if(id==='gongsunxu')siege(s,c);h.intelligence=1000;near(E.factionAllianceChance(s,'shu','wei',h),.95);}
  const {s,h}=fixture('maliang');h.intelligence=0;E.changeFactionAffinity(s,'wei','shu',-50);near(E.factionAllianceChance(s,'shu','wei',h),.05);
  const f=fixture('gongsunxu');f.h.intelligence=1000;near(E.factionAllianceChance(f.s,'shu','wei',f.h),.98);
  near(E.factionAllianceChance(s,'shu','wei',{intelligence:1000}),.98);
});
test('Gongsun Xu requires actual hostile siege, counts any friendly site including a pass, and never stacks per site',()=>{
  const {s,c,h}=fixture('gongsunxu');const a=siege(s,c,{progress:.99});near(E.factionAllianceChance(s,'shu','wei',h),.46);a.progress=1;a.fieldTarget='enemy2';near(E.factionAllianceChance(s,'shu','wei',h),.46);a.fieldTarget=null;a.troops=0;near(E.factionAllianceChance(s,'shu','wei',h),.46);a.troops=100;a.owner='shu';near(E.factionAllianceChance(s,'shu','wei',h),.46);a.owner='wei';s.alliances=[['shu','wei']];near(E.factionAllianceChance(s,'shu','wei',h),.46);s.alliances=[];near(E.factionAllianceChance(s,'shu','wei',h),.61);
  const pass=E.city(s,'wuguan');pass.owner='shu';siege(s,pass,{id:'second'});near(E.factionAllianceChance(s,'shu','wei',h),.61);a.progress=0;near(E.factionAllianceChance(s,'shu','wei',h),.61);s.armies=[];near(E.factionAllianceChance(s,'shu','wei',h),.46);
});
test('Xun Chen and Yan Pu compare all owned sites including passes, with exclusive less/equal/more branches',()=>{
  for(const [id,less,equal,more,duration] of [['xunchen',.1,.1,.15,150],['yanpu',.15,.05,.05,170]]){const {s,h}=fixture(id),normal=counts(s,h);near(E.factionAllianceChance(s,'shu','wei',h),.46+equal);assert.equal(E.factionAllianceQuote(s,'shu','wei',h).duration,duration);E.city(s,'wuguan').owner='wei';near(E.factionAllianceChance(s,'shu','wei',h),.46+less);E.city(s,'wuguan').owner='shu';normal[3].owner='shu';near(E.factionAllianceChance(s,'shu','wei',h),.46+more);assert.equal(E.factionAllianceQuote(s,'shu','wei',h).duration,duration);}
});
test('cap modifier is order-independent, takes the strictest cap and does not join bonus rankings',()=>{
  const add={kind:'modifier',stat:'allianceChance',operation:'add',value:.2},cap={...add,operation:'cap',value:.95},lower={...cap,value:.9};near(F.modify(.8,'allianceChance',[cap,add,lower]),.9);near(F.modify(.8,'allianceChance',[lower,add,cap]),.9);
  const city=[{...add,stat:'grainProduction',value:10,sourceId:'a',skillId:'s',rankCityBonus:true},{...cap,stat:'grainProduction',value:105,sourceId:'a',skillId:'s',rankCityBonus:true}];near(F.modify(100,'grainProduction',city),105);
  const def=value=>[{id:'cap',name:'cap',hook:'diplomacy',scope:'envoy',effects:[{...cap,value}]}];assert.throws(()=>S.createRegistry(def(-1),{}));assert.throws(()=>S.createRegistry(def(Infinity),{}));assert.throws(()=>S.validateCondition({field:'siteCountGap',op:'gt',value:'0'}));assert.throws(()=>S.validateCondition({field:'besiegedSiteCount',op:'gte',value:true}));
});
test('failed attempts use one roll, shorten only the requested faction cooldown and preserve resources and office',()=>{
  for(const [skill,seconds] of [[ids.maliang,60],[ids.jianyong,75]]){const e=rebound(skill),{s}=resident(e),before=copy(s),r=e.alliance(s,'wei','liu');assert(r.ok&&!r.success);assert.equal(s.rngState,(Math.imul(1664525,1000)+1013904223)>>>0);assert.equal(s.allianceReadyAt.wei,seconds);assert.equal(s.allianceReadyAt.wu,0);assert.equal(s.alliances.length,0);before.rngState=s.rngState;before.logs=copy(s.logs);before.allianceReadyAt=copy(s.allianceReadyAt);assert.equal(JSON.stringify(s),JSON.stringify(before));}
});
test('invalid or cooling attempts never reroll or shorten existing cooldown; changing envoy keeps it',()=>{
  const e=rebound(ids.maliang),{s}=resident(e);e.alliance(s,'wei','liu');for(const [f,id] of [['wei','liu'],['wei','xu'],['shu','liu'],['missing','liu'],['wu','cao'],['wu',null]]){const before=JSON.stringify(s);assert(!e.alliance(s,f,id).ok);assert.equal(JSON.stringify(s),before);}s.time=59.75;assert.equal(e.alliance(s,'wei','liu').remaining,.25);s.time=60;assert(e.alliance(s,'wei','liu').ok);
});
test('successful envoys always retain 90-second cooldown; extended term is frozen at commit and logged accurately',()=>{
  for(const [skill,duration] of [[ids.maliang,150],[ids.jianyong,150],[ids.hansong,160],[ids.yanpu,170]]){const e=rebound(skill),{s,h}=resident(e);s.rngState=1;const r=e.alliance(s,'wei','liu');assert(r.success);assert.equal(s.allianceReadyAt.wei,90);assert.equal(s.allianceExpiresAt['shu:wei'],duration);assert(s.logs.some(l=>l.text.includes(`缔结${duration}游戏秒联盟`)));e.appointGovernor(s,h.city,null);assert(e.transferHero(s,'liu','yongan'));assert.equal(s.allianceExpiresAt['shu:wei'],duration);const serialized=JSON.stringify(s);assert.equal(JSON.stringify(e.validate(e.validate(JSON.parse(serialized)))),serialized);}
});
test('extended alliance expires exactly once through the shared expiry path and survives partial-step reload',()=>{
  const e=rebound(ids.yanpu),{s}=resident(e);s.rngState=1;e.alliance(s,'wei','liu');s.time=169.9;s.diplomacy.nextBetrayalAt=200;const loaded=e.validate(copy(s));e.tick(s,.25);const first=170-loaded.time;e.tick(loaded,first);e.tick(loaded,.25-first);assert.equal(JSON.stringify(s),JSON.stringify(loaded));assert(!e.allied(s,'shu','wei'));assert.equal(s.logs.filter(l=>l.text.includes('联盟到期')).length,1);e.tick(s,.25);assert.equal(s.logs.filter(l=>l.text.includes('联盟到期')).length,1);
});
test('manual break and failure remove or omit deadlines without resetting cooldown',()=>{
  const e=rebound(ids.hansong),{s}=resident(e);assert(!e.alliance(s,'wei','liu').success);assert.equal(Object.keys(s.allianceExpiresAt).length,0);s.time=90;s.rngState=1;assert(e.alliance(s,'wei','liu').success);const rng=s.rngState,ready=s.allianceReadyAt.wei;assert.equal(e.alliance(s,'wei').action,'break');assert.equal(s.rngState,rng);assert.equal(s.allianceReadyAt.wei,ready);assert.equal(Object.keys(s.allianceExpiresAt).length,0);
});
test('old saves keep recorded deadlines and lack of new runtime fields; malformed current deadlines remain rejected',()=>{
  const e=rebound(ids.hansong),s=e.createGame();s.alliances=[['shu','wei']];s.allianceExpiresAt={'shu:wei':120};const loaded=e.validate(copy(s));assert.equal(loaded.allianceExpiresAt['shu:wei'],120);assert.equal(s.version,22);assert.equal(s.heroes.length,11);assert(!s.heroes.some(h=>h.skillCooldowns));const bad=copy(s);bad.allianceExpiresAt['shu:wei']='130';assert.throws(()=>e.validate(bad));
});
test('alliance commits a fresh quote after conditions change; merely previewing does not advance RNG',()=>{
  const e=rebound(ids.xunchen),{s,h}=resident(e);const normal=counts(s,h),before=JSON.stringify(s),q=e.factionAllianceQuote(s,'shu','wei',h);assert.equal(JSON.stringify(s),before);near(q.chance,.4);normal[3].owner='shu';s.rngState=1000;const r=e.alliance(s,'wei','liu');near(r.chance,.45);assert(!r.success);
});
test('DOM button timing tooltip uses the same quote and the committed extended countdown',()=>{
  const e=rebound(ids.hansong),original={quote:E.factionAllianceQuote,alliance:E.alliance};let harness;
  try{E.factionAllianceQuote=e.factionAllianceQuote;E.alliance=e.alliance;harness=require('./test-world-map.cjs').createHarness(true);}finally{E.factionAllianceQuote=original.quote;E.alliance=original.alliance;}
  const {s}=resident(e);s.rngState=1;harness.storage.set('sanguo-demo-v1',JSON.stringify(s));harness.get('load').onclick();assert(harness.get('diplomacy').innerHTML.includes('成功盟期160秒；成功冷却90秒；失败冷却90秒'));harness.get('diplomacy').onclick({target:{dataset:{ally:'wei'}}});assert(harness.get('diplomacy').innerHTML.includes('已结盟 · 剩余160秒'));harness.get('save').onclick();assert.equal(JSON.parse(harness.storage.get('sanguo-demo-v1')).allianceExpiresAt['shu:wei'],160);
});
console.log(`${passed} skill diplomacy tests passed (UI via DOM adapter)`);
