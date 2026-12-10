const assert=require('node:assert/strict'),G=require('../src/scenario-war.js'),W=require('../src/world-map.js'),E=require('../src/engine.js');
let s=G.create('张角');assert.equal(s.war.cities.length,56);assert.equal(s.war.heroes.length,264);assert.equal(s.war.alliances.length,21);
assert.equal(G.city(s,'nanpi').troops,1700);assert.equal(G.city(s,'nanpi').grain,3300);
// Permanent opening bias: yellow weighs the Han court 1.2x over the one-city
// factions, and the reverse direction or other targets stay untouched.
{const w=s.war,base=from=>2**((50-E.factionAffinity(w,'张角',from))/50);
assert(Math.abs(E.factionAttackWeight(w,'张角','何进')-base('何进')*1.2)<1e-9);
assert(Math.abs(E.factionAttackWeight(w,'张角','刘焉')-base('刘焉'))<1e-9);
assert(Math.abs(E.factionAttackWeight(w,'刘焉','张角')-2**((50-E.factionAffinity(w,'刘焉','张角'))/50))<1e-9);
assert.equal(E.factionAttackWeight(w,'张角',null),1);}
const rateState=G.create('张角'),rateCity=G.city(rateState,'nanpi'),initialRates=G.cityRates(rateState,'nanpi');assert.equal(initialRates.governorId,'zhangjiao');assert.equal(initialRates.troops,0);assert.equal(initialRates.grain,E.grainProduction(rateState.war,rateCity));assert.equal(initialRates.money,E.moneyProduction(rateState.war,rateCity));rateCity.troops=500;rateCity.durability=50;const activeRates=G.cityRates(rateState,'nanpi');assert(activeRates.troops>0);assert.equal(activeRates.durability,E.wallRepairRate(rateState.war,rateCity));rateCity.recoveryUntil=rateState.war.time+45;const recoveryRates=G.cityRates(rateState,'nanpi');assert.equal(recoveryRates.recoveryRemaining,45);assert(Math.abs(recoveryRates.grain-activeRates.grain*.4)<1e-9);
for(const [id,troops,grain,money] of [['hulao',900,3200,700],['hangu',600,2600,500],['tongguan',800,3200,600]]){const pass=G.city(s,id);assert.equal(pass.owner,'何进');assert.equal(pass.troops,troops);assert.equal(pass.grain,grain);assert.equal(pass.money,money);}
let quote=G.quote(s,'张角','nanpi','pingyuan',100,'zhangjiao');assert(quote.ok&&quote.time>0);
const cavalryQuote=G.quote(s,'张角','nanpi','pingyuan',100,'zhangjiao',null,'cavalry');assert(cavalryQuote.ok);assert(cavalryQuote.money>quote.money);assert(cavalryQuote.time<quote.time);
assert(G.dispatch(s,'张角','nanpi','pingyuan',100,'zhangjiao').ok);assert.equal(G.city(s,'nanpi').troops,1600);
assert.equal(G.armyComposition(s.war.armies[0]).ordinary,100);
const invalid=structuredClone(s);invalid.war.armies[0].cavalry=101;assert.throws(()=>G.validate(invalid));
const mixed=G.create('张角'),mixedQuote=G.quote(mixed,'张角','nanpi','pingyuan',100,'zhangjiao',null,{cavalry:30,archers:20,shields:10});assert(mixedQuote.ok);assert.deepEqual(mixedQuote.composition,{ordinary:40,cavalry:30,archers:20,shields:10,flyingBears:0,imperialGuards:0,xiliangCavalry:0,bingzhouVeterans:0,whiteHorse:0,yellowFollowers:0});assert(G.dispatch(mixed,'张角','nanpi','pingyuan',100,'zhangjiao',null,{cavalry:30,archers:20,shields:10}).ok);G.tick(mixed,1);assert(Math.abs(Object.values(G.armyComposition(mixed.war.armies[0])).reduce((a,b)=>a+b,0)-mixed.war.armies[0].troops)<1e-6);
G.tick(s,25);G.validate(JSON.parse(JSON.stringify(s)));assert.equal(s.war.heroes.find(h=>h.id==='zhangjiao').city,'pingyuan');
assert(G.route(s,'pingyuan','ye','张角'));
const capture=G.create('张角'),neutral=G.city(capture,'shouchun');assert.equal(neutral.troops,350);const q=G.dispatch(capture,'张角','runan','shouchun',400,'zhangmancheng');assert(q.ok);capture.war.armies.find(a=>a.id===q.id).progress=1;for(let i=0;i<100&&neutral.owner===null;i++){capture.war.aiClock=0;G.tick(capture,1);}assert.equal(neutral.owner,'张角');
assert.equal(G.treaty(s,'张角','何进').reason,'target-limit');G.validate(JSON.parse(JSON.stringify(s)));
let battle=G.create('张角');const defended=G.city(battle,'ye');defended.troops=60;defended.durability=15;
const attack=G.dispatch(battle,'张角','pingyuan','ye',400,'zhangliang');assert(attack.ok);battle.war.armies[0].progress=1;for(let i=0;i<45&&defended.owner!=='张角';i++){battle.war.aiClock=0;G.tick(battle,1);}
assert.equal(defended.owner,'张角');G.validate(JSON.parse(JSON.stringify(battle)));
const crossing=G.create('张角');assert(G.dispatch(crossing,'张角','pingyuan','ye',100,'zhangliang').ok);assert(G.dispatch(crossing,'何进','ye','pingyuan',100,'yuanshao').ok);
G.tick(crossing,18);assert.equal(G.armies(crossing).find(a=>a.id==='a1').phase,'field');assert.equal(G.armies(crossing).find(a=>a.id==='a2').phase,'field');G.validate(JSON.parse(JSON.stringify(crossing)));
console.log('PASS 黄巾全国状态、地理行军、出兵结算、野战攻城、时间推进、联盟与读档');
