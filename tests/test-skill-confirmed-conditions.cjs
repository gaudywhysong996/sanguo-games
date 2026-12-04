const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function engine(bindings){const ctx=vm.createContext({console,structuredClone}),registry=S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bindings);for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,dispatchAttackEvents,combatHit,'),ctx);return ctx.GameEngine;}
function fixture(id,bindings){const e=engine(bindings??{liu:[id]}),s=require('./testing-fixtures.cjs').fundedGame(e),c=e.city(s,'jiangling');for(const c of s.cities){c.rate=c.grainRate=c.moneyRate=0;c.grain=10000;c.money=10000;}s.rngState=8;return {e,s,c,h:s.heroes.find(h=>h.id==='liu')};}
function pair(id){const f=fixture(id),{e,s}=f;assert(e.send(s,'jiangling','xiangyang',.4,'liu'));assert(e.send(s,'xiangyang','jiangling',.4,'xia'));const [a,b]=s.armies;for(const [u,v] of [[a,b],[b,a]]){u.progress=.5;u.fighting=true;u.fieldTarget=v.id;u.fieldJoinedAt=0;u.effectBattle={joinedAt:0,ambushUsed:false,chargeUsed:true,intercepted:[]};}return {...f,a,b};}
function deputy(id){const f=fixture(id,{zhao:[id]}),{e,s,c}=f,d=s.heroes.find(h=>h.id==='zhao');d.city=c.id;e.city(s,'yongan').governor=null;assert(e.send(s,c.id,'xiangyang',.4,'liu',['zhao']));return {...f,d,a:s.armies[0]};}
const damage=(f,stat='damageDealt',target=f.b)=>f.e.skillValue(f.s,f.a,'damage',stat,100,{opponent:target,battle:'field',damageKind:'normal'});
const production=(f,stat)=>f.e.skillValue(f.s,f.c,'production',stat,100);
test('Cao Zhen guards only as the commander, while Guo Huai gains both bonuses in mountain field battles',()=>{
  const lead=pair('caozhen.yushitonglao'),sub=deputy('caozhen.yushitonglao');
  near(damage(lead,'damageTaken'),95);near(damage(sub,'damageTaken'),100);
  const {e,s,a,b}=pair('guohuai.exian');
  for(const terrainId of ['mountain','gorge','plain']){
    const context={opponent:b,battle:'field',damageKind:'normal',terrainId};
    near(e.skillValue(s,a,'damage','damageDealt',100,context),terrainId==='plain'?100:105);
    near(e.skillValue(s,a,'damage','damageTaken',100,context),terrainId==='plain'?100:95);
  }
});
test('Guo Huai gains eight additional points of normal reduction only while two same-battle enemies target him on mountain roads',()=>{
  const {e,s,a,b}=pair('guohuai.exian');
  assert(e.send(s,'xiangyang','jiangling',.2,null));
  const second=s.armies.at(-1);
  Object.assign(second,{progress:.5,fighting:true,fieldTarget:a.id});
  const guard=(terrainId='mountain',battle='field',damageKind='normal')=>
    e.skillValue(s,a,'damage','damageTaken',100,{opponent:b,terrainId,battle,damageKind});
  near(guard(),87);
  near(guard('gorge'),87);
  near(guard('plain'),100);
  near(guard('mountain','siege'),100);
  near(guard('mountain','field','active'),100);
  delete second.fieldTarget;
  near(guard(),95);
  second.fieldTarget=a.id;
  second.progress=.4;
  near(guard(),95);
  second.progress=.5;
  near(guard(),87);

  const sub=deputy('guohuai.exian');
  Object.assign(sub.a,{fighting:true,progress:.5,fieldTarget:'enemy-one'});
  for(const id of ['enemy-one','enemy-two']){
    sub.s.armies.push({...sub.a,id,owner:'wei',from:sub.a.to,to:sub.a.from,hero:null,deputies:[],fieldTarget:sub.a.id});
  }
  near(sub.e.skillValue(sub.s,sub.a,'damage','damageTaken',100,{terrainId:'mountain',battle:'field',damageKind:'normal'}),100);
});
test('Cao Zhen gains damage after twelve seconds of field combat while at least half the sortie troops remain',()=>{
  const f=pair('caozhen.yushitonglao'),{e,s,a,b}=f,site=e.city(s,'xiangyang');
  const advance=(seconds,battle='field',unit=a,target=b,state=s)=>{
    state.time+=seconds;
    e.advanceCombatSkills(state,unit,battle?seconds:0,seconds,battle,target);
  };
  const boost=(state=s,unit=a,battle='field',damageKind='normal')=>
    e.skillValue(state,unit,'damage','damageDealt',100,{battle,damageKind});
  advance(20,'siege',a,site);
  near(boost(),100);
  advance(11.75);
  near(boost(),100);
  a.troops=a.sortieTroops/2-1;
  advance(.25);
  near(boost(),100);
  a.troops+=1;
  near(boost(),108);
  near(boost(s,a,'field','active'),100);
  near(boost(s,a,'siege'),100);
  const loaded=e.validate(copy(s)),[u,v]=loaded.armies;
  const state=loaded.armies[0].skillEvents.rules.find(rule=>rule.ruleId==='fieldPressure');
  near(boost(loaded,u),108);
  near(damage(f,'damageTaken'),95);
  advance(4.75,null,u,null,loaded);
  advance(.25,'field',u,v,loaded);
  near(boost(loaded,u),108);
  advance(5,null,u,null,loaded);
  near(boost(loaded,u),100);
  advance(11.75,'field',u,v,loaded);
  near(boost(loaded,u),100);
  advance(.25,'field',u,v,loaded);
  near(boost(loaded,u),108);
  state.stacks=2;
  assert.throws(()=>e.validate(copy(loaded)));
});
test('Zhang Liao triggers on shield-absorbed normal hits, shares siege cooldown and preserves it on reload',()=>{const f=pair('zhangliao.lailailai'),{e,s,a,b,h}=f;assert(e.applyNamedStatus(s,b,'shield',60));const hit=e.combatHit(s,a,b,0,true);e.dispatchAttackEvents(s,[{...hit,actualLoss:0}]);assert(e.hasStatus(s,b,'cowardice'));assert(e.hasStatus(s,b,'panic'));assert.equal(h.skillCooldowns.readyAt['zhangliao.lailailai'],12);s.time=8;assert(!e.hasStatus(s,b,'cowardice'));e.dispatchAttackEvents(s,[{...hit,actualLoss:1}]);assert(!e.hasStatus(s,b,'cowardice'));s.time=15;const city=e.city(s,'xiangyang');e.dispatchAttackEvents(s,[{a,b:city,normal:true,field:false,amount:5,actualLoss:0}]);assert(e.hasStatus(s,city,'cowardice'));assert(e.hasStatus(s,city,'panic'));const loaded=e.validate(copy(s));assert.equal(loaded.heroes.find(h=>h.id==='liu').skillCooldowns.readyAt['zhangliao.lailailai'],27);const until=h.skillCooldowns.readyAt['zhangliao.lailailai'];s.time=30;e.dispatchAttackEvents(s,[{a,b,normal:false,amount:5,actualLoss:5}]);assert.equal(h.skillCooldowns.readyAt['zhangliao.lailailai'],until);});
test('Xu Chu adds raw deputy might after the normal lowest-stat replacement without changing other attributes',()=>{const {e,s,a,h,d}=deputy('xuchu.huchi');Object.assign(h,{command:70,might:40,intelligence:80,politics:30});Object.assign(d,{command:80,might:100,intelligence:60,politics:50,injuryRemaining:120});const stats=e.armyCombatStats(s,a);near(stats.might,92.5);assert.equal(stats.command,70);assert.equal(stats.intelligence,80);assert.equal(stats.politics,30);assert.equal(d.might,100);e.validate(copy(s));});
test('Guo Jia grants deputy-only light march for this sortie and multiplies existing terrain travel by the extra speed',()=>{const {e,s,a}=deputy('guojia.bingguishensu');assert(e.hasStatus(s,a,'lightMarch'));a.from='yongan';a.to='jiangling';delete a.march;const time=e.armyTravelTime(s,a),road=require('../src/world-map.js').travel(a.from,a.to),terrain=require('../src/world-map.js').terrainTypes[road.terrainId];near(time,e.travelTime(a.from,a.to)/(1.2*((1+terrain.speed)/2/terrain.speed)));assert.equal(a.statuses.find(x=>x.type==='lightMarch').until,'sortieEnd');const loaded=e.validate(copy(s));assert(e.hasStatus(loaded,loaded.armies[0],'lightMarch'));const f=fixture('guojia.bingguishensu');assert(f.e.send(f.s,f.c.id,'yongan',.4,'liu'));assert(!f.e.hasStatus(f.s,f.s.armies[0],'lightMarch'));});
test('Sun Ce battle aura is removed after battle and cannot affect a city garrison',()=>{const f=pair('sunce.xiaobawang'),{e,s,a,c}=f;e.syncSkillStatuses(s,a);assert(e.hasStatus(s,a,'inspired'));near(damage(f),110);a.fighting=false;e.syncSkillStatuses(s,a);assert(!e.hasStatus(s,a,'inspired'));near(damage(f),100);c.fighting=true;e.syncSkillStatuses(s,c);assert(!e.hasStatus(s,c,'inspired'));});
test('Cao Bao uses current ordinary combat troops at the inclusive 70 percent threshold, excluding wounded',()=>{const f=pair('caobao.danyangjiubu'),{a}=f;a.troops=100;a.cavalry=30;a.wounded=1000;near(damage(f,'damageTaken'),85);a.cavalry=31;near(damage(f,'damageTaken'),100);a.cavalry=0;a.archers=10;a.shields=20;near(damage(f,'damageTaken'),85);});
test('Guan Tong counts only arrived hostile besiegers, including multiple enemy armies, and not equal strength',()=>{const f=fixture('guantong.jianshou'),{e,s,c}=f;assert(e.send(s,'xiangyang',c.id,.2,'xia'));assert(e.send(s,'xiangyang',c.id,.2));const [a,b]=s.armies;c.troops=100;a.troops=60;b.troops=60;const value=()=>e.skillValue(s,c,'damage','damageTaken',100,{battle:'siege',damageKind:'normal'});a.progress=b.progress=1;near(value(),85);b.progress=.99;near(value(),100);b.progress=1;b.fieldTarget=a.id;near(value(),100);delete b.fieldTarget;b.troops=40;near(value(),100);b.troops=41;near(value(),85);b.owner=c.owner;near(value(),100);});
test('Cao Zhen departure morale is atomic and is not awarded again by reload or movement',()=>{const {e,s,c}=fixture('caozhen.yushitonglao');c.morale=105;c.grain=0;assert(!e.send(s,c.id,'yongan',.4,'liu'));assert.equal(c.morale,105);c.grain=10000;assert(e.send(s,c.id,'yongan',.4,'liu'));assert.equal(s.armies[0].morale,115);const loaded=e.validate(copy(s));e.tick(loaded,.25);assert.equal(loaded.armies[0].morale,115);});
test('Pang Tong switches exclusively at unrounded support 95 and requires the governorship',()=>{const f=fixture('pangtong.fengchu');f.c.governor='liu';for(const [support,grain,money,recovery] of [[94.99,130,100,180],[95,140,120,100]]){f.c.publicSupport=support;near(production(f,'grainProduction'),grain);near(production(f,'recruitment'),grain);near(production(f,'moneyProduction'),money);near(production(f,'publicSupportRecovery'),recovery);}f.c.governor=null;near(production(f,'recruitment'),100);});
test('Jiang Wan switches grain bonus to recruitment at actual capacity and rechecks technology and legacy overflow',()=>{const f=fixture('jiangwan.shejizhiqi'),{e,s,c}=f;c.governor='liu';c.grain=e.cityGrainCapacity(c,s)-.01;near(production(f,'recruitment'),120);near(production(f,'grainProduction'),135);c.grain+=.01;near(production(f,'recruitment'),130);near(production(f,'grainProduction'),100);s.research.shu.completed.push('households','granary');near(production(f,'recruitment'),120);c.grain=e.cityGrainCapacity(c,s)+1000;near(production(f,'recruitment'),130);const before=c.grain;e.validate(copy(s));assert.equal(c.grain,before);});
test('Jiang Wan blocks both betrayal and forced dismissal through the shared departure transaction',()=>{const f=fixture('jiangwan.kuanhourongren'),{e,s,c}=f,target=s.heroes.find(h=>h.id==='zhao');c.governor='liu';target.city=c.id;e.city(s,'yongan').governor=null;assert.equal(e.officerDepartureQuote(s,target.id,'betrayal').reason,'protected');assert.equal(e.forceOfficerDeparture(s,target.id,'betrayal').reason,'protected');assert.equal(target.owner,'shu');c.governor=null;const result=e.forceOfficerDeparture(s,target.id,'betrayal');assert(result.ok);assert.equal(result.departureReason,'betrayal');assert.equal(target.owner,null);});
test('Ma Chao shares departure actions and battle aura, with an inclusive ten-point morale gap',()=>{const f=pair('machao.shenwei'),{e,s,a,b}=f;assert.equal(a.morale,110);e.syncSkillStatuses(s,a);assert(e.hasStatus(s,a,'stealMorale'));b.morale=100;near(damage(f),125);a.morale=109.99;near(damage(f),100);a.fighting=false;e.syncSkillStatuses(s,a);assert(!e.hasStatus(s,a,'stealMorale'));const dep=deputy('machao.shenwei');assert.equal(dep.a.morale,100);dep.a.fighting=true;dep.e.syncSkillStatuses(dep.s,dep.a);assert(!dep.e.hasStatus(dep.s,dep.a,'stealMorale'));});
test('Yue Jin starts the five seconds at first contact and never refreshes on later contacts or reload',()=>{const {e,s,c}=fixture('yuejin.xiandeng');assert(e.send(s,c.id,'xiangyang',.4,'liu'));const a=s.armies[0];near(e.skillValue(s,a,'movement','movementSpeed',100),120);assert(!a.statuses?.some(x=>x.skillModifier));s.time=40;a.fighting=true;e.advanceCombatSkills(s,a,1,1,'siege',e.city(s,'xiangyang'));assert.equal(a.statuses.find(x=>x.skillModifier).expiresAt,45);const loaded=e.validate(copy(s)),la=loaded.armies[0];loaded.time=50;e.advanceCombatSkills(loaded,la,0,5,null);e.advanceCombatSkills(loaded,la,1,1,'siege',e.city(loaded,'xiangyang'));assert.equal(la.statuses.find(x=>x.skillModifier).expiresAt,45);near(e.skillValue(loaded,la,'damage','damageDealt',100,{damageKind:'normal'}),100);});
test('Xun You snapshots actual dispatched troop count: 300 shields, 301 sees through; casualties do not switch it',()=>{for(const count of [300,301]){const {e,s,c}=fixture('xunyou.qice');c.troops=1000;assert(e.send(s,c.id,'yongan',count/1000,'liu'));const a=s.armies[0];assert.equal(a.troops,count);assert(e.hasStatus(s,a,count===300?'shield':'seeThrough'));assert.equal(a.statuses[0].until,'sortieEnd');if(count===300)near(a.statuses[0].shield,60);a.troops=100;e.tick(s,.25);assert(e.hasStatus(s,a,count===300?'shield':'seeThrough'));const loaded=e.validate(copy(s));assert.equal(loaded.armies[0].statuses.length,1);}});
test('Cao Ren uses one ironwall reduction and leaving removes only his source',()=>{const {e,s,c,h}=fixture('caoren.jiancheng');const base=e.siegeWear(s,c);e.syncSkillStatuses(s,c);assert(e.hasStatus(s,c,'ironwall'));near(e.siegeWear(s,c),base*.5);e.applyNamedStatus(s,c,'ironwall',30);h.city='shangyong';c.governor=null;e.syncSkillStatuses(s,c);assert.equal(c.statuses.filter(x=>x.skillGrant).length,0);assert(e.hasStatus(s,c,'ironwall'));c.statuses=[];assert(!e.hasStatus(s,c,'ironwall'));});
test('Guo Huai terrain aura requires commander field battle on mountain or gorge',()=>{const {e,s,a,b}=pair('guohuai.exian');for(const [from,to,expected] of [['jiangling','xiangyang',false],['hanzhong','shangyong',true],['yongan','jiangling',true]]){a.from=from;a.to=to;e.syncSkillStatuses(s,a);assert.equal(e.hasStatus(s,a,'holdTerrain'),expected);}delete a.fieldTarget;e.syncSkillStatuses(s,a);assert(!e.hasStatus(s,a,'holdTerrain'));a.fieldTarget=b.id;a.fighting=false;e.syncSkillStatuses(s,a);assert(!e.hasStatus(s,a,'holdTerrain'));});
test('Guo Huai pass ironwall requires a new attack session after cooldown, not continuing combat',()=>{const {e,s,c,h}=fixture('guohuai.exian');e.advanceCombatSkills(s,c,1,1,'siege');assert(!e.hasStatus(s,c,'ironwall'));const pass=e.city(s,'wuguan');pass.owner=h.owner;h.city=pass.id;c.governor=null;e.advanceCombatSkills(s,c,0,0,null);e.advanceCombatSkills(s,pass,1,1,'siege');assert(e.hasStatus(s,pass,'ironwall'));assert.equal(h.skillCooldowns.readyAt['guohuai.exian'],70);s.time=100;e.advanceCombatSkills(s,pass,1,1,'siege');assert(!e.hasStatus(s,pass,'ironwall'));e.advanceCombatSkills(s,pass,0,5,null);e.advanceCombatSkills(s,pass,1,1,'siege');assert(e.hasStatus(s,pass,'ironwall'));assert.equal(h.skillCooldowns.readyAt['guohuai.exian'],170);e.validate(copy(s));h.city=c.id;e.syncSkillStatuses(s,pass);assert(!e.hasStatus(s,pass,'ironwall'));});
test('Yi Ji counts unique direct own ordinary cities, excludes allies and distant cities, and updates immediately',()=>{const f=fixture('yiji.gongzhishuke'),{e,s,c}=f;c.governor='liu';const adjacent=e.roadsFor(s).flatMap(([a,b])=>a===c.id?[b]:b===c.id?[a]:[]).map(id=>e.city(s,id)).filter(x=>!e.isPass(x));assert(adjacent.length>=3);for(const n of s.cities)if(n!==c)n.owner='wei';adjacent[0].owner=adjacent[1].owner=c.owner;near(production(f,'recruitment'),100);adjacent[2].owner=c.owner;near(production(f,'recruitment'),110);adjacent[2].owner='wu';s.alliances.push(['shu','wu']);near(production(f,'recruitment'),100);near(production(f,'moneyProduction'),115);near(production(f,'publicSupportRecovery'),130);});
test('Zhao Hong switches damage reduction at zero durability, recovers with repaired walls and excludes passes',()=>{const {e,s,c,h}=fixture('zhaohong.jucheng');const value=u=>e.skillValue(s,u,'damage','damageTaken',100,{damageKind:'normal',battle:'siege'});c.durability=.01;near(value(c),90);c.durability=0;near(value(c),82);c.durability=1;near(value(c),90);const pass=e.city(s,'wuguan');pass.owner=h.owner;h.city=pass.id;c.governor=null;pass.durability=0;near(value(pass),100);});
test('Liang Xing requires cavalry at least half for both bonuses and target morale strictly below 80',()=>{const f=pair('liangxing.xiliangpiaoqi'),{e,s,a,b}=f;a.troops=100;a.cavalry=50;b.morale=79.99;near(damage(f),115);near(e.skillValue(s,a,'movement','movementSpeed',100),115);b.morale=80;near(damage(f),100);a.cavalry=49;b.morale=50;near(damage(f),100);near(e.skillValue(s,a,'movement','movementSpeed',100),100);near(damage({...f,b:undefined}),100);});
console.log(`${passed} shared condition skill tests passed`);
