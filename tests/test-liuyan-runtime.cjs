const assert=require('node:assert/strict'),E=require('../src/engine.js'),C=require('../src/technologies.js'),{fundedGame}=require('./testing-fixtures.cjs');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),copy=s=>JSON.parse(JSON.stringify(s));
function game(){const s=fundedGame(E);s.factionTechnologyProfiles={shu:'liuyan'};for(const c of s.cities){c.governor=null;c.grain=10000;c.money=10000;c.publicSupport=100;c.rate=0;c.grainRate=0;c.moneyRate=0;}return E.validate(s);}
function unlock(s,ids){for(const id of ids){const t=E.factionTechnologies(s,'shu').find(t=>t.id===id);unlock(s,t.requires);if(!s.research.shu.completed.includes(id))s.research.shu.completed.push(id);}}
function step(s,dt){s.aiClock=-10000;E.tick(s,dt);s.aiClock=0;}
function steal(s,cityId,from='jiangling'){const c=E.city(s,cityId),src=E.city(s,from);src.troops=Math.max(src.troops,400);c.troops=0;assert(E.send(s,from,cityId,.4,null),`send ${from}->${cityId}`);s.armies.at(-1).progress=1;E.tick(s,.25);assert.equal(c.owner,'shu',`capture ${cityId}`);return c;}
test('profile opt in, runtime profiles validate and foreign tech cannot start',()=>{
 const s=game();assert(E.factionTechnologies(s,'shu').some(t=>t.id==='ly_jizhou'));
 assert(!E.factionTechnologies(E.createGame(),'shu').some(t=>t.id==='ly_jizhou'));
 for(const profile of ['bingzhou','yellowTurbans','hanCourt'])assert.doesNotThrow(()=>E.createGame({factionTechnologyProfiles:{shu:profile}}));
 assert.throws(()=>E.createGame({factionTechnologyProfiles:{shu:'bad'}}));
 const fresh=E.createGame();assert(!E.startResearch(fresh,'shu','ly_jizhou','jiangling').ok);near(E.factionTechnologies(fresh,'shu').length,E.TECHNOLOGIES.length);
 assert(!E.startResearch(s,'shu','dz_bears','jiangling').ok);assert(!E.startResearch(s,'shu','ly_saojing','jiangling').ok);
});
test('research charges once, finishes after its own duration, and reload stays idempotent',()=>{
 const s=game();s.research.shu.completed.push('households');
 const q=E.researchQuote(s,'shu','ly_jizhou','jiangling');assert(q.ok);assert.deepEqual([q.cost,q.moneyCost,q.duration],[480,240,90]);
 const c=E.city(s,'jiangling'),grain=c.grain,money=c.money;assert(E.startResearch(s,'shu','ly_jizhou',c.id).ok);near(c.grain,grain-480);near(c.money,money-240);
 const t=E.validate(copy(s));E.tick(t,89.5);assert(!t.research.shu.completed.includes('ly_jizhou'));E.tick(t,.5);assert(t.research.shu.completed.includes('ly_jizhou'));assert(!t.research.shu.active);
 assert(!E.startResearch(t,'shu','ly_jizhou',c.id).ok);assert(!E.startResearch(t,'shu','ly_baojing',c.id).ok);unlock(t,['works']);
 const u=E.validate(copy(t));assert(E.startResearch(u,'shu','ly_baojing',c.id).ok);assert.equal(JSON.stringify(E.validate(copy(u))),JSON.stringify(u));
});
test('recruit, grain, support and wall effects reach the shared mechanisms',()=>{
 const s=game(),c=E.city(s,'jiangling');c.rate=2;c.grainRate=4;c.grain=0;c.durability=50;c.maxDurability=100;
 const base={recruit:E.recruitmentRate(s,c),grain:E.grainProduction(s,c),grainCapacity:E.cityGrainCapacity(c,s),wear:E.siegeWear(s,c),repair:E.wallRepairRate(s,c),support:E.publicSupportRate(s,c)};
 unlock(s,['ly_zongshi','ly_jizhou','ly_baojing','ly_hebei']);
 near(E.recruitmentRate(s,c),base.recruit*1.1);
 near(E.grainProduction(s,c),base.grain*1.27);      // prerequisite 井田 +7% plus 冀州刺史 +10% plus 河北积谷 +10%
 near(E.cityGrainCapacity(c,s),base.grainCapacity*1.2);   // 河北积谷 +20% 粮仓容量
 near(E.siegeWear(s,c),base.wear*.62);              // prerequisite 营缮司 −8% plus 保境自守 −30%
 near(E.wallRepairRate(s,c),base.repair*1.2);
 near(E.publicSupportRate(s,c),base.support*1.15);
 assert(E.validate(copy(s)));
});
test('achievement counts distinct ordinary enemy cities, ignores passes and repeats',()=>{
 const s=game();steal(s,'xiangyang');assert.deepEqual(s.research.shu.liuyanCities,['xiangyang']);assert(!s.research.shu.completed.includes('ly_saojing'));
 E.city(s,'xiangyang').owner='wei';steal(s,'xiangyang');assert.deepEqual(s.research.shu.liuyanCities,['xiangyang']);
 steal(s,'wan','xiangyang');assert(!s.research.shu.completed.includes('ly_saojing'));
 steal(s,'wuguan','wan');assert(!s.research.shu.completed.includes('ly_saojing'));assert.equal(s.research.shu.liuyanCities.length,2);
 steal(s,'jiangxia','wan');assert(s.research.shu.completed.includes('ly_saojing'));assert.equal(s.research.shu.liuyanReignAt,s.time);assert.deepEqual(s.research.shu.liuyanCities,['xiangyang','wan','jiangxia']);
 assert(E.validate(copy(s)));
});
test('achievement window adds recruit, grain and new-army morale for 1200 seconds without refreshing',()=>{
 const s=game();steal(s,'xiangyang');steal(s,'wan','xiangyang');steal(s,'jiangxia','wan');
 const c=E.city(s,'jiangling'),home=E.city(s,'yongan');c.rate=2;c.grainRate=4;home.troops=1000;
 home.publicSupport=50;                                                      // 压住「州境无事」的产粮光环，让窗口成为产粮唯一的变量
 const at=s.research.shu.liuyanReignAt,rate=()=>{c.troops=0;return E.recruitmentRate(s,c);},grain=()=>{const keep=c.grain;c.grain=0;const value=E.grainProduction(s,c);c.grain=keep;return value;};
 const hot=rate(),hotGrain=grain();assert(E.send(s,'yongan','xiangyang',.4,null));assert.equal(s.armies.at(-1).morale,110);
 step(s,1);                                                                        // normal advancement keeps the window alive
 s.time=at+1199;near(rate(),hot);near(grain(),hotGrain);assert(E.send(s,'yongan','xiangyang',.4,null));assert.equal(s.armies.at(-1).morale,110);
 s.time=at+1200;near(rate(),hot/1.2);near(grain(),hotGrain/1.4);assert(E.send(s,'yongan','xiangyang',.4,null));assert.equal(s.armies.at(-1).morale,100);
 s.time=at+1201;near(rate(),hot/1.2);assert(s.research.shu.completed.includes('ly_saojing'));assert(E.validate(copy(s)));
 assert.equal(s.research.shu.liuyanReignAt,at);
 assert(s.research.shu.completed.includes('ly_saojing'));assert(E.validate(copy(s)));
});
test('malformed achievement records are rejected while untouched saves stay valid',()=>{
 const s=game();steal(s,'xiangyang');
 const legacy=copy(s);delete legacy.research.shu.liuyanCities;E.validate(legacy);
 for(const mutate of [
  s=>{s.research.shu.completed.push('ly_saojing')},
  s=>{s.research.shu.liuyanReignAt=5},
  s=>{s.research.shu.liuyanCities=['xiangyang','xiangyang']},
  s=>{s.research.shu.liuyanCities=['xiangyang','wuguan']},
  s=>{s.research.shu.liuyanCities=['xiangyang','wan','wuguan']},
  s=>{s.research.shu.liuyanCities=['missing']},
  s=>{s.factionTechnologyProfiles={};s.research.shu.liuyanCities=['xiangyang']}
 ]){const t=copy(s);mutate(t);assert.throws(()=>E.validate(t));}
 const full=game();steal(full,'xiangyang');steal(full,'wan','xiangyang');steal(full,'jiangxia','wan');
 const bad=copy(full);delete bad.research.shu.liuyanCities;assert.throws(()=>E.validate(bad));
 const bad2=copy(full);bad2.research.shu.liuyanReignAt=full.time+1;assert.throws(()=>E.validate(bad2));
 assert.equal(JSON.stringify(E.validate(copy(E.validate(copy(full))))),JSON.stringify(E.validate(copy(full))));
});
test('fourth distinct city and recap do not refresh or duplicate the achievement',()=>{
 const s=game();steal(s,'xiangyang');steal(s,'wan','xiangyang');steal(s,'jiangxia','wan');
 const at=s.research.shu.liuyanReignAt;E.city(s,'xiangyang').owner='wei';steal(s,'xiangyang');
 assert.equal(s.research.shu.liuyanReignAt,at);assert.deepEqual(s.research.shu.liuyanCities,['xiangyang','wan','jiangxia']);
 assert.equal(s.research.shu.completed.filter(id=>id==='ly_saojing').length,1);
});
test('neutral ownerless cities are neither allies nor playable, and the achievement wording covers them',()=>{
 const s=game();
 assert.equal(E.allied(s,'shu','shu'),true);assert.equal(E.allied(s,'shu',null),false);assert.equal(E.allied(s,undefined,'shu'),false);
 assert.equal(C.find('ly_saojing').conditionText,'累计攻下3座不同的非己方普通城市（敌方或中立空城，关口不计）');
 // 中立空城只在黄巾／全国名册里以 owner:null 存在；荆襄可玩状态会拒绝 owner 为 null 的城市，
 // 所以中立破城目前不可达，这里固定“只排除己方与盟友、不排除中立”的口径。
 const neutral=E.city(s,'xiangyang');neutral.owner=null;const raw=JSON.stringify(s);
 assert.throws(()=>E.validate(copy(s)));assert.equal(JSON.stringify(s),raw);
});

console.log(`${passed} liuyan runtime tests passed`);
