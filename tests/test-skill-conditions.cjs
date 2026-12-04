const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/engine.js'),S=require('../src/skills.js'),F=require('../src/effects.js'),H=require('../src/heroes.js'),W=require('../src/world-map.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);},near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=17;return s;}
function hero(s,id,c=E.city(s,'jiangling')){const h={...H.byId[id],owner:c.owner,city:c.id,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);return h;}
function cityFixture(id,owner='shu'){const s=game(),c=s.cities.find(c=>c.owner===owner&&!E.isPass(c)),h=hero(s,id,c);Object.assign(c,{governor:id,troops:100,grain:1500,money:0,publicSupport:95,recoveryUntil:0,durability:c.maxDurability});return {s,c,h};}
function unbound(s,h,fn){const id=h.id,refs=[];for(const c of s.cities)if(c.governor===id){refs.push(()=>c.governor=id);c.governor='unbound';}for(const a of s.armies){if(a.hero===id){refs.push(()=>a.hero=id);a.hero='unbound';}if(a.deputies?.includes(id)){const old=a.deputies;refs.push(()=>a.deputies=old);a.deputies=a.deputies.map(x=>x===id?'unbound':x);}}h.id='unbound';try{return fn();}finally{h.id=id;refs.forEach(f=>f());}}
function armyFixture(id,deputy=false){const s=game(),h=hero(s,id);const a={id:'test-a',owner:'shu',hero:deputy?'liu':id,deputies:deputy?[id]:[],troops:400,cavalry:0,archers:0,shields:0,wounded:0,morale:100,from:'jiangling',to:'xiangyang',progress:.5,statuses:[]};h.city=null;h.army=a.id;if(deputy){const lead=s.heroes.find(x=>x.id==='liu');lead.city=null;lead.army=a.id;}const b={...a,id:'test-b',owner:'wei',hero:null,deputies:[],from:a.to,to:a.from,statuses:[]};s.armies.push(a,b);return {s,a,b,h};}
function road(s,a,b,kind){const r=E.roadsFor(s).find(([x,y])=>W.travel(x,y).waterType===kind);assert(r,'road '+kind);[a.from,a.to]=r;[b.to,b.from]=r;}
const production=['recruitmentRate','grainProduction','moneyProduction','publicSupportRate'];
const rateRatio=(s,c,h,fn)=>E[fn](s,c)/unbound(s,h,()=>E[fn](s,c));
const damageContext={battle:'field',damageKind:'normal',waterType:'river'};

test('governance templates apply exact declared bonuses equally to all factions',()=>{
  const cases={mateng:[1.2,1,1,1.3],tianyu:[1.15,1,1,1.3],kuailiang:[1.15,1,1.05,1.5],wanglang:[1,1,1.2,1],maliang:[1,1.2,1,1.3]};
  for(const owner of ['shu','wei','wu'])for(const [id,expected] of Object.entries(cases)){const {s,c,h}=cityFixture(id,owner);production.forEach((fn,i)=>near(rateRatio(s,c,h,fn),expected[i]));c.governor=null;production.forEach(fn=>near(rateRatio(s,c,h,fn),1));}
});
test('Kuai Liang compares unrounded support at 90 and does not amplify falling support',()=>{
  const {s,c,h}=cityFixture('kuailiang');c.publicSupport=89.999;near(rateRatio(s,c,h,'recruitmentRate'),1);near(rateRatio(s,c,h,'moneyProduction'),1);near(rateRatio(s,c,h,'publicSupportRate'),1.5);
  c.publicSupport=90;near(rateRatio(s,c,h,'recruitmentRate'),1.15);near(rateRatio(s,c,h,'moneyProduction'),1.05);
  c.durability=0;near(rateRatio(s,c,h,'publicSupportRate'),1);
});
test('Wang Lang switches recovery and tax branches exclusively at exact 80',()=>{
  const {s,c,h}=cityFixture('wanglang');for(const [support,recovery,tax] of [[79.999,1.6,1],[80,1,1.2],[90,1,1.2]]){c.publicSupport=support;near(rateRatio(s,c,h,'publicSupportRate'),recovery);near(rateRatio(s,c,h,'moneyProduction'),tax);}
  c.publicSupport=19;assert.equal(E.moneyProduction(s,c),0);near(rateRatio(s,c,h,'publicSupportRate'),1.6);
});
test('Ma Liang occupation changes recovery to 60 percent without double counting',()=>{
  const {s,c,h}=cityFixture('maliang');s.time=10;c.recoveryUntil=10.001;near(rateRatio(s,c,h,'publicSupportRate'),1.6);near(rateRatio(s,c,h,'grainProduction'),1.2);
  c.recoveryUntil=10;near(rateRatio(s,c,h,'publicSupportRate'),1.3);c.recoveryUntil=9;near(rateRatio(s,c,h,'publicSupportRate'),1.3);
  c.recoveryUntil=50;c.durability=0;near(rateRatio(s,c,h,'publicSupportRate'),1);
});
test('Deng Ai residence needs no appointment and coexists with an appointed governor bonus',()=>{
  const {s,c,h}=cityFixture('dengai');c.governor=null;near(rateRatio(s,c,h,'recruitmentRate'),1.3);near(rateRatio(s,c,h,'grainProduction'),1.3);
  const chen=hero(s,'chendeng',c);c.governor=chen.id;near(E.skillValue(s,c,'production','grainProduction',100),150);
  c.governor=null;near(E.skillValue(s,c,'production','grainProduction',100),130);h.city=null;near(E.skillValue(s,c,'production','grainProduction',100),100);
  h.city=c.id;h.owner='wei';near(E.skillValue(s,c,'production','grainProduction',100),100);
});
test('governance and residence stop on transfer and respect low support, passes and full storage',()=>{
  for(const id of ['mateng','tianyu','kuailiang','wanglang','maliang','dengai']){const {s,c,h}=cityFixture(id);h.transfer={};assert(!E.skillEffects(s,c,'production').some(e=>e.sourceId===id));h.transfer=null;
    c.publicSupport=19;for(const fn of ['recruitmentRate','grainProduction','moneyProduction'])assert.equal(E[fn](s,c),0);
    c.publicSupport=90;c.grain=E.cityGrainCapacity(c,s);c.money=E.cityMoneyCapacity(c,s);assert.equal(E.grainProduction(s,c),0);assert.equal(E.moneyProduction(s,c),0);
    const pass=E.city(s,'wuguan');h.city=pass.id;h.owner=pass.owner;assert.equal(E.grainProduction(s,pass),0);assert.equal(E.recruitmentRate(s,pass),0);
  }
});
test('Han Dang cavalry and archer thresholds are independent, simultaneous and based on current troops',()=>{
  const {s,a,h}=armyFixture('handang');a.cavalry=99.999;a.archers=100;
  near(E.skillValue(s,a,'movement','movementSpeed',100),100);near(E.skillValue(s,a,'damage','damageDealt',100,{damageKind:'normal'}),110);
  a.cavalry=100;near(E.skillValue(s,a,'movement','movementSpeed',100),110);a.archers=99.999;near(E.skillValue(s,a,'damage','damageDealt',100,{damageKind:'normal'}),100);
  a.troops=300;a.wounded=100;near(E.skillValue(s,a,'damage','damageDealt',100,{damageKind:'normal'}),110);
  a.troops=400;a.cavalry=100;near(E.armyTravelTime(s,a),unbound(s,h,()=>E.armyTravelTime(s,a))/1.1);
  near(E.skillValue(s,a,'damage','damageDealt',100,{damageKind:'skill'}),100);
});
test('Ma Tie only accelerates as deputy at 50 percent and shares the movement interface',()=>{
  const {s,a,h}=armyFixture('matie',true);a.cavalry=199.999;near(E.skillValue(s,a,'movement','movementSpeed',100),100);a.cavalry=200;near(E.skillValue(s,a,'movement','movementSpeed',100),115);
  near(E.armyTravelTime(s,a),unbound(s,h,()=>E.armyTravelTime(s,a))/1.15);a.hero=h.id;a.deputies=[];near(E.skillValue(s,a,'movement','movementSpeed',100),100);
});
test('army-only commander bonuses never leak into cities or the deputy slot',()=>{
  for(const id of ['handang','huangzu']){const {s,c}=cityFixture(id);c.archers=c.cavalry=c.troops/2;
    assert.equal(E.skillValue(s,c,'damage','damageDealt',100,damageContext),100);assert.equal(E.skillValue(s,c,'movement','movementSpeed',100),100);
    const f=armyFixture(id,true);f.a.archers=f.a.cavalry=200;near(E.skillValue(f.s,f.a,'damage','damageDealt',100,damageContext),100);
  }
});
test('Huang Zu requires 35 percent archers and field combat on either river class',()=>{
  const {s,a}=armyFixture('huangzu');a.archers=140;
  for(const waterType of ['river','greatRiver']){const ctx={...damageContext,waterType};near(E.skillValue(s,a,'damage','damageDealt',100,ctx),115);near(E.skillValue(s,a,'damage','damageTaken',100,ctx),90);}
  for(const ctx of [{...damageContext,waterType:null},{...damageContext,waterType:'none'},{...damageContext,battle:'siege'},{...damageContext,damageKind:'skill'}])near(E.skillValue(s,a,'damage','damageTaken',100,ctx),100);
  a.archers=139.999;near(E.skillValue(s,a,'damage','damageDealt',100,damageContext),100);
});
test('real attack snapshots feed river facts to both attacker and defender queries',()=>{
  const {s,a,b,h}=armyFixture('huangzu');a.troops=b.troops=700;a.archers=245;
  for(const kind of ['river','greatRiver']){road(s,a,b,kind);const boosted=E.losses(s,a,b,0,0,()=>1),plain=unbound(s,h,()=>E.losses(s,a,b,0,0,()=>1));assert(boosted.b>plain.b);assert(boosted.a<plain.a);}
  road(s,a,b,null);assert.deepEqual(E.losses(s,a,b,0,0,()=>1),unbound(s,h,()=>E.losses(s,a,b,0,0,()=>1)));
});
test('Zhang Yun is deputy-only and water reductions reuse ranked skill stacking',()=>{
  const {s,a,h}=armyFixture('zhangyun',true);near(E.skillValue(s,a,'damage','damageTaken',100,damageContext),85);
  for(const ctx of [{...damageContext,battle:'siege'},{...damageContext,damageKind:'skill'},{...damageContext,waterType:null}])near(E.skillValue(s,a,'damage','damageTaken',100,ctx),100);
  a.hero=h.id;a.deputies=[];near(E.skillValue(s,a,'damage','damageTaken',100,damageContext),100);
  const f=armyFixture('huangzu');f.a.archers=140;const z=hero(f.s,'zhangyun');z.city=null;z.army=f.a.id;f.a.deputies=[z.id];near(E.skillValue(f.s,f.a,'damage','damageTaken',100,damageContext),80);
  E.applyNamedStatus(f.s,f.a,'isolation',10);near(E.skillValue(f.s,f.a,'damage','damageTaken',100,damageContext),90);
});
test('condition queries are pure, typed, and missing recovery facts fail closed',()=>{
  const {s,c}=cityFixture('maliang');c.recoveryUntil=20;const before=JSON.stringify(s);for(let i=0;i<5;i++)E.skillEffects(s,c,'production');assert.equal(JSON.stringify(s),before);
  assert.throws(()=>S.validateCondition({field:'recoveryRemaining',op:'gt',value:'0'}));assert.throws(()=>S.validateCondition({field:'waterType',op:'gte',value:'river'}));
  const def=S.registry.byId['maliang.baimeizuiliang'],effects=F.collect(S.registry,[{id:'maliang',owner:'shu',roles:['governor']}],{owner:'shu',hook:'production',governorId:'maliang'});assert(!effects.some(e=>e.ruleId==='occupation'));assert.equal(def.rules.length,2);
});
test('new query facts require no migration or saved runtime and survive existing v20 saves',()=>{
  const definitions=S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d))),registry=S.createRegistry(definitions,{...S.registry.bindings,liu:['hanshi','maliang.baimeizuiliang']}),ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=e.createGame(),c=e.city(s,'jiangling');c.recoveryUntil=45;c.publicSupport=60;
  const saved=JSON.stringify(s),copy=e.validate(JSON.parse(saved));assert.equal(JSON.stringify(copy),saved);near(e.publicSupportRate(copy,e.city(copy,c.id)),e.publicSupportRate(s,c));assert(!('skillEvents' in c));assert.equal(s.heroes.length,11);assert.equal(s.version,22);
});
console.log(`${passed} skill condition tests passed`);
