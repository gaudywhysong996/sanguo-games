const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const hero=(s,id)=>s.heroes.find(h=>h.id===id),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=10000;}s.aiClock=0;return s;}
function tick(s,seconds){for(let i=0;i<seconds*4;i++){s.aiClock=0;E.tick(s,.25);}}
function battle(){const s=game();assert(E.send(s,'jiangling','xiangyang',.4,'liu'));const target=s.armies[0];target.progress=1;E.tick(s,.25);assert(target.fighting);return {s,target};}
test('Liu Bei works as commander or deputy only on the capturing army',()=>{
  for(const officers of [['liu',[]],['zhao',['liu']],['zhao',[]]]){
    const s=game();hero(s,'zhao').city='jiangling';const c=E.city(s,'xiangyang');c.troops=0;
    assert(E.send(s,'jiangling',c.id,.4,...officers));s.armies[0].progress=1;E.tick(s,.25);
    assert.equal(c.recoveryUntil-s.time,officers[0]==='liu'||officers[1].includes('liu')?0:45);
    near(E.grainProduction(s,c),0);assert.equal(c.owner,'shu');
  }
});
test('Hanshi raises ordinary-city recruitment and floors only natural support loss at 90',()=>{
  const s=game(),c=E.city(s,'jiangling'),liu=hero(s,'liu');c.rate=2;c.troops=100;c.publicSupport=100;c.governor=null;
  near(E.recruitmentRate(s,c),2*.75*1.2);liu.city='yongan';near(E.recruitmentRate(s,c),2*.75);liu.city=c.id;
  c.durability=0;c.publicSupport=91;tick(s,4);near(c.publicSupport,90);assert.equal(E.publicSupportRate(s,c),0);
  c.publicSupport=89;tick(s,4);near(c.publicSupport,89);c.durability=E.cityMaxDurability(c,s);assert(E.publicSupportRate(s,c)>0);
});
test('Zhao deputy contribution is additive after normal weakest-stat replacement, never mutates officers',()=>{
  const s=game(),liu=hero(s,'liu'),zhao=hero(s,'zhao');Object.assign(liu,{command:70,might:20,intelligence:80,politics:40});Object.assign(zhao,{command:90,might:100,intelligence:70,politics:60});
  const before=JSON.stringify(s.heroes),stats=E.armyCombatStats(s,{hero:'liu',deputies:['zhao']});
  assert.deepEqual([stats.command,stats.might,stats.intelligence,stats.politics],[88,110,94,52]);assert.equal(JSON.stringify(s.heroes),before);
  assert.equal(E.armyCombatStats(s,{hero:'zhao',deputies:[]}).command,90);
});
test('Longdan enforces 90 on departure, combat and garrison, then ceases after Zhao leaves',()=>{
  const s=game();E.city(s,'yongan').morale=50;assert(E.send(s,'yongan','jiangling',.5,'zhao'));const a=s.armies[0];assert.equal(a.morale,90);
  a.progress=1;E.tick(s,.25);const c=E.city(s,'jiangling');c.morale=60;E.tick(s,.25);assert.equal(c.morale,90);
  assert(E.send(s,c.id,'xiangyang',.4,'zhao'));const b=s.armies[0];b.morale=90;b.progress=1;tick(s,8);assert.equal(b.morale,90);
  assert.equal(E.moraleFloor(s,c),0);
});
test('negative statuses are rejected and existing ones purged, positive statuses persist',()=>{
  const s=game(),c=E.city(s,'jiangling'),z=E.city(s,'yongan');const status={id:'test-slow',negative:true,expiresAt:20,modifiers:[{hook:'production',stat:'grainProduction',operation:'percent',value:-.5}]};
  assert.equal(E.applyStatus(s,z,status),false);assert.equal(z.statuses,undefined);assert(E.applyStatus(s,c,status));
  c.grainRate=4;c.grain=1000;const reduced=E.grainProduction(s,c);hero(s,'zhao').city=c.id;assert(E.grainProduction(s,c)>reduced);E.tick(s,.25);assert.equal(c.statuses.length,0);
  assert(E.applyStatus(s,c,{...status,id:'positive',negative:false}));assert.equal(c.statuses.length,1);
});
test('rescue dispatch caps 50 percent and charges only the source, then travels two and a half times as fast',()=>{
  const {s,target}=battle(),origin=E.city(s,'yongan');origin.troops=1400;origin.grain=1000;
  const quote=E.previewSupport(s,'zhao',target.id);assert.equal(quote.troops,400);assert.equal(quote.cost,800);
  assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(x=>x.hero==='zhao');assert.equal(origin.grain,200);assert.equal(origin.troops,1000);assert.equal(a.to,'jiangling');
  near(E.armyTravelTime(s,a),E.travelTime(a.from,a.to)/2.5);const before=a.progress;E.tick(s,.25);near(a.progress-before,.625/E.travelTime(a.from,a.to));
  assert(E.applyStatus(s,a,{id:'speed-test',negative:false,expiresAt:10,modifiers:[{hook:'movement',stat:'movementSpeed',operation:'percent',value:.2}]}));near(E.armyTravelTime(s,a),E.travelTime(a.from,a.to)/2.7);
  a.progress=1;E.tick(s,.25);assert.equal(a.from,'jiangling');assert.equal(a.to,'xiangyang');assert.equal(hero(s,'zhao').army,a.id);assert.equal(a.troops,400);
});
test('rescue rejects insufficient grain, invalid targets and away officers without consuming anything',()=>{
  const {s,target}=battle();E.city(s,'yongan').grain=10;const before=JSON.stringify(s);assert.equal(E.castSkill(s,'zhao','jiuzhu',target.id).reason,'grain');assert.equal(JSON.stringify(s),before);
  assert.equal(E.castSkill(s,'zhao','jiuzhu','missing').ok,false);assert.equal(JSON.stringify(s),before);
  E.city(s,'yongan').grain=10000;assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);assert.equal(E.castSkill(s,'zhao','jiuzhu',target.id).reason,'away');
});
test('rescue reaches the actual field encounter without merging friendly armies',()=>{
  const s=game();E.send(s,'jiangling','xiangyang',.4,'liu');E.send(s,'xiangyang','jiangling',.4,'xia');s.armies.forEach(a=>a.progress=.5);E.tick(s,.25);
  const target=s.armies[0];assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(a=>a.hero==='zhao');a.progress=1;E.tick(s,.25);a.progress=.499;
  E.tick(s,.25);assert(a.fighting);near(a.progress,target.progress);assert.equal(s.armies.length,3);assert(E.hasStatus(s,target,'shield'));assert.equal(a.support.shieldGranted,true);
});
test('Longdan grants one last stand only after battle troops fall strictly below half',()=>{
  const s=game();assert(E.send(s,'yongan','jiangling',.5,'zhao'));const a=s.armies[0],c=E.city(s,'jiangling');c.owner='wei';a.troops=a.sortieTroops/2;a.progress=1;
  E.tick(s,.25);assert(!E.hasStatus(s,a,'lastStand'));a.troops-=.01;E.tick(s,.25);assert(E.hasStatus(s,a,'lastStand'));const expires=a.statuses.find(x=>x.type==='lastStand').expiresAt;
  a.troops=1;tick(s,1);assert.equal(a.statuses.find(x=>x.type==='lastStand').expiresAt,expires);
});
test('rescue follows a surviving field winner and enters the captured city',()=>{
  const {s,target}=battle();assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(a=>a.hero==='zhao');
  E.city(s,'xiangyang').troops=0;E.tick(s,.25);assert.equal(E.city(s,'xiangyang').owner,'shu');assert(!s.armies.includes(target));
  a.progress=1;E.tick(s,.25);assert.equal(a.to,'xiangyang');a.progress=1;E.tick(s,.25);assert.equal(hero(s,'zhao').city,'xiangyang');assert(!s.armies.includes(a));
});
test('defeated rescue target causes return to its departure city, including reversing on the battle road',()=>{
  const {s,target}=battle();assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(a=>a.hero==='zhao');a.progress=1;E.tick(s,.25);a.progress=.4;
  target.troops=0;E.tick(s,.25);assert(a.support.returning);assert.equal(a.to,'jiangling');assert(a.progress>.6);
  a.progress=1;E.tick(s,.25);assert.equal(hero(s,'zhao').city,'jiangling');
});
test('edict blocks only the specified direction and expires at the exact boundary',()=>{
  const s=game(),listed=E.listSkillTargets(s,'cao','xietianzi');assert.deepEqual(new Set(listed.map(t=>t.id)),new Set(['shu','wu']));assert(listed.every(t=>t.kind==='faction'));
  assert(E.castSkill(s,'cao','xietianzi','shu').ok);assert.equal(E.canDispatchTo(s,'shu','wei'),false);assert(E.canDispatchTo(s,'wei','shu'));assert(E.canDispatchTo(s,'shu','wu'));
  const before=JSON.stringify(s);assert.equal(E.send(s,'jiangling','xiangyang',.4,'liu'),false);assert.equal(JSON.stringify(s),before);assert(E.send(s,'jiangling','yongan',.4,'liu'));
  s.time=119.999;assert.equal(E.canDispatchTo(s,'shu','wei'),false);s.time=120;assert(E.canDispatchTo(s,'shu','wei'));
});
test('the issuer first successful dispatch against the banned faction compresses the edict to 15 seconds',()=>{
  const s=game();assert(E.castSkill(s,'cao','xietianzi','jiangling').ok);assert.equal(s.dispatchBans[0].expiresAt,120);
  assert(E.send(s,'changan','jiangling',.4,'cao'));assert.equal(s.dispatchBans[0].expiresAt,15);assert(s.logs.some(x=>x.text.includes('压缩至15秒')));
});
test('edict uses and cooldown survive saves and invalid casts are atomic',()=>{
  const s=game();let before=JSON.stringify(s);assert.equal(E.castSkill(s,'cao','xietianzi','changan').ok,false);assert.equal(JSON.stringify(s),before);
  assert(E.castSkill(s,'cao','xietianzi','jiangling').ok);before=JSON.stringify(s);assert.equal(E.castSkill(s,'cao','xietianzi','chai').reason,'cooldown');assert.equal(JSON.stringify(s),before);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(E.skillAvailability(loaded,'cao','xietianzi').remaining,300);s.time=300;
  assert(E.castSkill(s,'cao','xietianzi','chai').ok);s.time=600;assert.equal(E.skillAvailability(s,'cao','xietianzi').reason,'uses');assert.equal(E.validate(JSON.parse(JSON.stringify(s))).skillRuntime['cao:xietianzi'].uses,2);
  const g=game(),neutral=E.city(g,'yongan');neutral.owner=null;before=JSON.stringify(g);assert.equal(E.castSkill(g,'cao','xietianzi','yongan').reason,'target');assert.equal(JSON.stringify(g),before);assert(!E.listSkillTargets(g,'cao','xietianzi').some(t=>t.id==='yongan'));
});
test('AI obeys edicts and enemy Cao invokes one when threatened without stopping existing armies',()=>{
  const s=game();hero(s,'cao').owner='shu';hero(s,'cao').city='jiangling';assert(E.castSkill(s,'cao','xietianzi','xiangyang').ok);
  s.aiClock=9;E.city(s,'jiangling').troops=10;E.tick(s,.25);assert(!s.armies.some(a=>a.owner==='wei'&&E.city(s,a.to).owner==='shu'));
  const t=game();assert(E.send(t,'jiangling','xiangyang',.4,'liu'));t.aiClock=9;E.tick(t,.25);assert.equal(t.skillRuntime['cao:xietianzi'].uses,1);assert(t.armies.some(a=>a.hero==='liu'));assert.equal(E.canDispatchTo(t,'shu','wei'),false);
});
test('Weicai adds 30 percent token progress across travel and stops on leaving the faction',()=>{
  const s=game(),h=hero(s,'cao');h.owner='shu';h.city='jiangling';assert.equal(E.recruitTokenRate(s,'shu'),1.3);
  assert(E.transferHero(s,'cao','yongan'));assert.equal(E.recruitTokenRate(s,'shu'),1.3);tick(s,40);near(s.recruitClock,52);assert.equal(s.tokens,2);
  tick(s,14);assert.equal(s.tokens,3);near(s.recruitClock,.2);h.owner=null;assert.equal(E.recruitTokenRate(s,'shu'),1);
});
test('Weicai ruler bonuses cover chance, deputy replacement and capped departure morale',()=>{
  const s=game(),cao=hero(s,'cao'),zhao=hero(s,'zhao');near(E.recruitmentChance(s,'wei',.7),.85);near(E.recruitmentChance(s,'wei',.9),.95);near(E.recruitmentChance(s,'wei',0),0);
  Object.assign(cao,{command:70,might:20,intelligence:80});Object.assign(zhao,{owner:'wei',city:'changan',command:60,might:100,intelligence:60});E.city(s,'yongan').governor=null;near(E.armyCombatStats(s,{owner:'wei',hero:'cao',deputies:['zhao']}).might,170);
  E.city(s,'changan').morale=105;assert(E.send(s,'changan','jiangling',.4,'cao',['zhao']));near(s.armies[0].morale,110);
  s.rulers.leaders.wei=null;near(E.recruitmentChance(s,'wei',.7),.7);near(E.armyCombatStats(s,{owner:'wei',hero:'cao',deputies:['zhao']}).might,110);
});
test('v8 migration initializes skill state once and rejects invalid v9 states',()=>{
  const s=game();s.version=8;delete s.skillRuntime;delete s.dispatchBans;E.validate(s);assert.equal(s.version,E.CONFIG.version);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
  for(const mutate of [s=>delete s.skillRuntime,s=>delete s.dispatchBans,s=>s.skillRuntime['cao:xietianzi'].uses=3,s=>s.skillRuntime['cao:xietianzi'].readyAt=-1,s=>s.dispatchBans.push({source:'cao',issuer:'wei',target:'shu',expiresAt:121}),s=>s.cities[0].statuses=[{id:'invalid'}]]){const bad=game();mutate(bad);assert.throws(()=>E.validate(bad));}
});
test('support orders and speed survive saves and malformed missions are rejected',()=>{
  const {s,target}=battle();assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);tick(s,1);const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded,s);E.tick(s,.25);E.tick(loaded,.25);assert.deepEqual(loaded,s);
  const a=loaded.armies.find(a=>a.support);a.support.destination='missing';assert.throws(()=>E.validate(loaded));
});
test('rescue is blocked by an edict and alliance changes return existing rescue orders',()=>{
  const {s,target}=battle();E.castSkill(s,'cao','xietianzi','yongan');const before=JSON.stringify(s);
  assert.equal(E.castSkill(s,'zhao','jiuzhu',target.id).reason,'ban');assert.equal(JSON.stringify(s),before);
  s.time=120.25;assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(x=>x.hero==='zhao');s.alliances.push(['shu','wei']);
  E.tick(s,.25);assert(a.support.returning);a.progress=1;E.tick(s,.25);assert.equal(hero(s,'zhao').city,'jiangling');
});
test('rescue chooses an available home if the original rally city falls',()=>{
  const {s,target}=battle();assert(E.castSkill(s,'zhao','jiuzhu',target.id).ok);const a=s.armies.find(x=>x.hero==='zhao');
  target.troops=0;E.city(s,'jiangling').owner='wei';E.tick(s,.25);assert(a.support.returning);assert.equal(a.to,'shangyong');a.progress=1;E.tick(s,.25);
  assert.equal(hero(s,'zhao').city,'shangyong');assert.equal(s.armies.some(x=>x.hero==='zhao'),false);
});
console.log(`${passed} hero skill tests passed`);
