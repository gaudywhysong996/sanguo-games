const assert=require('node:assert/strict'),G=require('../src/scenario-war.js'),E=require('../src/engine.js'),S=require('../src/scenario-184.js'),W=require('../src/world-map.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function test(name,fn){fn();console.log('PASS '+name);}
test('八势力共用主引擎状态、全国道路和184年日历',()=>{
 for(const f of S.factions){const s=G.create(f.name);assert.equal(s.war.scenario,'world');assert.equal(s.war.heroes.length,261);assert.deepEqual(E.roadsFor(s.war),W.roads);assert.equal(E.playerFaction(s.war),f.name);assert.equal(E.aiFactions(s.war).length,7);assert.deepEqual(G.validate(clone(s)),s);assert.deepEqual(E.calendarDate(s.war.time,s.war.startYear,s.war.startMonth),{year:184,month:2});}
 assert.equal(E.createGame().heroes.length,11);
});
test('张角统兵技能与黄巾生产读取主引擎',()=>{
 const s=G.create('张角'),c=G.city(s,'nanpi');assert.equal(E.troopLimit(s.war,'zhangjiao'),500);c.troops=500;c.durability=40;
 const q=G.cityRates(s,c.id);assert.equal(q.grain,E.grainProduction(s.war,c));assert.equal(q.money,E.moneyProduction(s.war,c));assert.equal(q.troops,E.recruitmentRate(s.war,c));assert.equal(q.durability,E.wallRepairRate(s.war,c));
 const before=q.grain;c.publicSupport=10;assert.equal(G.cityRates(s,c.id).grain,0);c.publicSupport=100;assert.equal(G.cityRates(s,c.id).grain,before);
 for(const neutral of s.war.cities.filter(c=>!c.owner)){assert.equal(neutral.troops,S.neutralResources[W.byId[neutral.id].size].troops);assert.equal(E.localHeroes(s.war,neutral).length,0);assert.equal(E.recruitmentRate(s.war,neutral),0);assert.equal(E.grainProduction(s.war,neutral),0);}
});
test('出兵及每秒战斗与直接主引擎推进完全一致，伤兵真实产生',()=>{
 const s=G.create('张角');s.war.rngState=321;assert(G.dispatch(s,'张角','pingyuan','ye',400,'zhangliang').ok);s.war.armies[0].progress=1;
 const direct=clone(s.war);E.tick(direct,1);G.tick(s,1);assert.deepEqual(s.war,direct);assert(s.war.armies[0].wounded>0);assert(G.city(s,'ye').wounded>0);G.validate(s);
 const c=G.city(s,'ye'),full=E.cityDefense(c,s.war);c.durability/=2;assert.equal(E.cityDefense(c,s.war),full/2);
});
test('主动技能由主引擎执行，状态和冷却可存档',()=>{
 const s=G.create('何进'),h=s.war.heroes.find(h=>h.id==='yuanshu'),id='yuanshu.hengzhengbaolian',targets=E.listSkillTargets(s.war,h.id,id);assert(targets.length);const before=E.moneyProduction(s.war,G.city(s,h.city));assert(E.castSkill(s.war,h.id,id,targets[0].id).ok);assert(E.hasStatus(s.war,G.city(s,h.city),'levy'));assert.equal(E.moneyProduction(s.war,G.city(s,h.city)),before*.8);G.validate(s);assert.deepEqual(G.validate(clone(s)),s);
});
test('通用研究支付与到期效果共用主引擎，预览项目不会自动实装',()=>{
 const s=G.create('何进'),w=s.war,c=G.city(s,'luoyang'),before=c.grain;
 // 卢植为洛阳内政官，儒宗使本城研究粮耗−20%：400→320。
 assert(E.startResearch(w,s.player,'households',c.id).ok);assert.equal(c.grain,before-320);w.time=w.research[s.player].active.readyAt;G.tick(s,0);assert(w.research[s.player].completed.includes('households'));assert(!E.factionTechnologies(w,'张角').some(t=>t.implementation==='preview'));G.validate(s);
});
test('攻破中立守军后入城解编退款，使用主引擎占领与库存规则',()=>{
 const s=G.create('何进'),c=G.city(s,'huguan');assert.equal(c.owner,null);assert.equal(c.troops,300);assert(G.dispatch(s,'何进','ye','huguan',400,'yuanshao',null,{cavalry:80,archers:120,shields:40}).ok);s.war.armies[0].progress=1;for(let i=0;i<100&&c.owner===null;i++){s.war.aiClock=0;G.tick(s,1);}assert.equal(c.owner,'何进');assert.equal(c.cavalry,0);assert.equal(c.archers,0);assert.equal(c.shields,0);assert(c.grain>0);assert(c.money>0);assert(c.publicSupport>=0&&c.publicSupport<90);G.validate(s);
});
test('AI实际推进能处理空城，使用主引擎集结军令',()=>{
 const s=G.create('张角');s.war.rngState=123;s.war.aiClock=9;G.tick(s,.25);assert(s.war.armies.length);assert(s.war.armies.every(a=>typeof a.id==='string'&&Array.isArray(a.deputies)));assert(s.war.armies.some(a=>a.operation));G.validate(s);
});
test('陈留多面临敌时按相邻总兵力决定是否供兵外地集结',()=>{
 const s=G.create('张角'),c=G.city(s,'chenliu'),rally=G.city(s,'luoyang'),enemies=['puyang','xiaopei','xuchang'].map(id=>G.city(s,id));assert.equal(E.aiCanSupplyOffense(s.war,c,rally),false);assert.equal(E.aiCanSupplyOffense(s.war,c,c),true);
 for(const enemy of enemies)enemy.troops=100;assert.equal(E.aiCanSupplyOffense(s.war,c,rally),true);
 c.troops=299;assert.equal(E.aiCanSupplyOffense(s.war,c,rally),false);
 for(let seed=1;seed<=24;seed++){const war=G.create('张角');war.war.rngState=seed*2654435761>>>0;war.war.aiClock=9;G.tick(war,.25);const remote=war.war.armies.filter(a=>a.owner==='何进'&&a.march?.origin==='chenliu'&&a.operation?.rally!=='chenliu');assert.equal(remote.length,0);G.validate(war);}
});
function legacy(){const roster=E.createScenarioRoster(S,undefined,{},123),positions=Object.fromEntries(roster.heroes.filter(h=>h.owner).map(h=>[h.id,h.city]));return {player:'张角',roster,war:{version:1,cities:W.sites.map(site=>({id:site.id,owner:S.siteOwners[site.id]??null,...(S.initialResources[site.id]??{troops:0,grain:0,money:0}),durability:site.maxDurability,morale:100,recoveryUntil:0,governor:null})),positions,armies:[],nextArmy:1,aiClock:0,battleClock:0,rngState:123,ended:false,winner:null,logs:[],allianceReadyAt:Object.fromEntries(S.factions.map(f=>[f.name,0]))}};}
test('旧黄巾v1迁移保留在途兵力、位置、编成、钱粮、盟期与随机种子且幂等',()=>{
 const s=legacy(),a={id:1,owner:'张角',troops:100,morale:97,route:['nanpi','pingyuan'],leg:0,progress:.4,phase:'march',fieldWith:null,heroId:'zhangjiao',deputyId:null,composition:{ordinary:40,cavalry:20,archers:30,shields:10}};s.war.armies.push(a);s.war.nextArmy=2;s.war.positions.zhangjiao=1;s.roster.heroes.find(h=>h.id==='zhangjiao').city=null;s.war.cities.find(c=>c.id==='nanpi').troops-=100;
 const before=clone(s),m=G.validate(s);assert.equal(m.roster,undefined);assert.equal(m.war.armies[0].progress,.4);assert.equal(m.war.armies[0].cavalry,20);assert.equal(m.war.heroes.find(h=>h.id==='zhangjiao').army,'a1');assert.equal(m.war.rngState,123);assert.deepEqual(m.war.allianceExpiresAt,before.roster.allianceExpiresAt);for(const c of before.war.cities)for(const k of ['troops','grain','money','durability'])assert.equal(G.city(m,c.id)[k],c[k]);assert.deepEqual(G.validate(clone(m)),m);assert.deepEqual(G.validate(clone(m)),G.validate(clone(m)));
 const invalid=clone(before);invalid.war.armies[0].composition.cavalry=999;assert.throws(()=>G.validate(invalid));
});
test('已研究编成与登场字段非法值拒绝，存档与荆襄隔离',()=>{
 const s=G.create('张角');for(const mutation of [s=>s.war.player='missing',s=>s.war.startYear=208,s=>s.war.heroes.find(h=>h.arrival.status==='pending').arrival.availableAt=-1,s=>s.war.research['张角'].completed.push('missing')]){const bad=clone(s);mutation(bad);assert.throws(()=>G.validate(bad));}assert.throws(()=>G.validate({player:'张角',war:E.createGame()}));
});
test('旧返程军令迁移后仍是返程且不重触发出征',()=>{
 const s=legacy();s.war.armies.push({id:1,owner:'张角',troops:80,morale:90,route:['pingyuan','nanpi'],leg:0,progress:.5,phase:'return',fieldWith:null,heroId:null,deputyId:null,composition:{ordinary:80}});s.war.nextArmy=2;G.validate(s);assert.equal(s.war.armies[0].march.returning,true);assert.equal(G.armies(s)[0].phase,'return');assert.deepEqual(G.validate(clone(s)),s);
});
test('年度成长使用184年而非208年，按期登场后招募消耗主引擎招募令',()=>{
 const s=G.create('何进'),h=s.war.heroes.find(h=>h.arrival.status==='pending'),at=h.arrival.availableAt;assert.equal(s.war.heroes.find(h=>h.id==='huang').skillYears,undefined);
 s.war.time=at-.25;G.tick(s,.25);assert.equal(h.arrival.status,'available');const c=G.city(s,h.city);c.owner=s.player;s.war.rngState=1;const before=s.war.tokens,q=G.recruit(s,s.player,h.id);assert(q.ok&&q.success);assert.equal(s.war.tokens,before-1);assert.equal(h.arrival.status,'recruited');G.validate(s);assert.deepEqual(G.validate(clone(s)),s);
});
test('全国配置启用已有专属树及共同外交赠礼',()=>{
 const s=G.create('公孙瓒');assert(E.factionTechnologies(s.war,s.player).some(t=>t.id==='gs_whiteHorse'));assert(E.factionTechnologies(s.war,'刘焉').some(t=>t.id==='ly_saojing'));
 const giftTarget='张角',before=E.factionAffinity(s.war,giftTarget,s.player),money=E.factionMoney(s.war,s.player);assert(E.giveDiplomacyGift(s.war,s.player,giftTarget,'money',200).ok);assert.equal(E.factionMoney(s.war,s.player),money-200);assert.equal(E.factionAffinity(s.war,giftTarget,s.player),before+2);G.validate(s);
});
test('攻打中立据点的技能目标以空归属记录并可通过校验',()=>{
 const s=G.create('孙坚');s.war.rngState=7;assert(G.dispatch(s,'孙坚','xiapi','guangling',300,'sunjian').ok);
 const a=s.war.armies[0],c=G.city(s,'guangling');a.progress=1;for(let i=0;i<8;i++)E.tick(s.war,.25);
 const armor=a.skillEvents.rules.find(r=>r.skillId==='sunjian.jiangdongmenghu'&&r.ruleId==='armor');
 assert.equal(c.owner,null);assert.equal(JSON.stringify(armor.targets),JSON.stringify([['guangling',null]]));assert.doesNotThrow(()=>G.validate(clone(s)));
});
