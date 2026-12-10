const assert=require('node:assert/strict');
const E=require('../src/engine.js');
function legacyGrain(s){s.grain=Object.fromEntries(Object.keys(E.FACTIONS).map(f=>[f,E.factionGrain(s,f)]));for(const c of s.cities)delete c.grain;return s;}
// Combat and routing fixtures fund each city independently so economy is not a prerequisite.
function fundedGame(){const s=require('./testing-fixtures.cjs').fundedGame(E);for(const c of s.cities)c.grain=3000;return s;}
const noHeroSiegeFactor=1+1/583; // Default command 40 contributes weighted 1.25 of 145.75.
const closeSiege=(a,b)=>assert(Math.abs(a-b)<1e-9);
let passed=0;
function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(error){console.error('FAIL '+name+'\n'+error.stack);process.exitCode=1;}}
test('initial state and save round trip',()=>{const s=fundedGame();assert.equal(E.validate(JSON.parse(JSON.stringify(s))).cities.length,11);});
test('retired treasures remain valid in old saves',()=>{const s=fundedGame(),h=s.heroes[0];h.equipment={treasure:'treasure_古琴'};const restored=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(restored.heroes[0].equipment.treasure,'treasure_古琴');assert.equal(E.heroEffectiveStats(restored.heroes[0]).intelligence,h.intelligence+1);assert.equal(E.validate(JSON.parse(JSON.stringify(restored))).heroes[0].equipment.treasure,'treasure_古琴');});
test('old treasure fan and bean bag remain valid in saves',()=>{for(const [name,bonus] of [['羽扇',2],['豆袋',1]]){const s=fundedGame(),h=s.heroes[0];h.equipment={treasure:'treasure_'+name};const restored=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(restored.heroes[0].equipment.treasure,'treasure_'+name);assert.equal(E.heroEffectiveStats(restored.heroes[0]).intelligence,h.intelligence+bonus);}});
test('old fans in both slots remain valid in saves',()=>{for(const [slot,id] of [['weapon','weapon_羽扇'],['treasure','treasure_白羽扇']]){const s=fundedGame(),h=s.heroes[0];h.equipment={[slot]:id};const restored=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(restored.heroes[0].equipment[slot],id);assert.equal(E.heroEffectiveStats(restored.heroes[0]).intelligence,h.intelligence+4);}});
test('send requires road and keeps troop total',()=>{const s=fundedGame(),c=E.city(s,'jiangling'),before=c.troops;assert.equal(E.send(s,c.id,'chai',.5),false);assert(E.send(s,c.id,'xiangyang',.5,'liu'));assert.equal(c.troops+s.armies[0].troops,before);assert.equal(s.heroes.find(h=>h.id==='liu').city,null);});
test('equal armies lose equal troops and walls protect',()=>{const s=fundedGame(),a={troops:1000},b={troops:1000};const l=E.losses(s,a,b);assert.equal(l.a,l.b);assert(E.losses(s,a,b,0,.3).b<l.b);});
test('normal damage caps attacker strength at 700 in field, siege and city defense',()=>{
  const s=fundedGame();s.heroes=[];
  for(const cityAttacker of [false,true])for(const cityDefender of [false,true]){
    const a={troops:700,morale:100,...(cityAttacker?{id:'attacker',defense:0}:{} )},b={troops:10000,morale:100,...(cityDefender?{id:'defender',defense:0}:{} )};
    const baseline=E.losses(s,a,b,0,0,()=>1).b;
    for(const n of [700,701,800,1200,10000]){a.troops=n;assert.equal(E.losses(s,a,b,0,0,()=>1).b,baseline);assert.equal(a.troops,n);}
    a.troops=100;const m=E.modifiers();assert.equal(E.losses(s,a,b,0,0,()=>1).b,Math.round((10*Math.pow(.25,.78))*m.attack*(1-m.reduction)));assert(E.losses(s,a,b,0,0,()=>1).b<baseline);
  }
});
test('siege garrison counterattacks cap damage strength at 500 troops',()=>{
  const run=troops=>{const s=fundedGame(),from=E.city(s,'jiangling'),target=E.city(s,'xiangyang');s.rngState=2468;from.troops=400;target.troops=troops;target.rate=0;assert(E.send(s,from.id,target.id,1));const army=s.armies[0];army.progress=1;const before=army.troops;E.tick(s,1);return before-army.troops;};
  assert(run(450)<run(500));
  assert.equal(run(500),run(800));
});
test('troop damage curve accumulates three continuous bands and caps at 700',()=>{
  const near=(a,b)=>assert(Math.abs(a-b)<1e-9);
  const pace=E.CONFIG.battleDamagePace;
  near(E.troopBaseDamage(0),0);near(E.troopBaseDamage(25),10*Math.pow(.0625,.78)*pace);
  near(E.troopBaseDamage(100),10*Math.pow(.25,.78)*pace);near(E.troopBaseDamage(400),10*pace);
  for(const [n,expected] of [[400,10],[450,10.75],[500,11.5],[550,12.5],[600,13.5],[650,14.75],[700,16],[800,16]])near(E.troopBaseDamage(n),expected*pace);
  assert(E.troopBaseDamage(200)/(10*pace)<.6);
  for(let n=1;n<700;n++)assert(E.troopBaseDamage(n+1)>E.troopBaseDamage(n));
});
test('command outweighs personal might',()=>{const wise=E.modifiers({command:98,might:28}),warrior=E.modifiers({command:60,might:99});assert(wise.attack>warrior.attack);assert(wise.reduction>warrior.reduction);});
test('Liu Bei conquest grants garrison without recovery',()=>{const s=fundedGame(),c=E.city(s,'xiangyang');c.troops=0;c.rate=0;E.send(s,'jiangling',c.id,.5,'liu');s.armies[0].progress=1;E.tick(s,.25);assert.equal(c.owner,'shu');assert.equal(c.recoveryUntil,s.time);assert.equal(s.heroes.find(h=>h.id==='liu').city,c.id);});
test('recovery reduces recruitment to forty percent and expires',()=>{const s=fundedGame(),c=s.cities[0];c.recoveryUntil=45;const before=c.troops;E.tick(s,1);assert(Math.abs(c.troops-before-c.rate*.75*.4)<1e-9);s.time=45;const next=c.troops;E.tick(s,1);assert(Math.abs(c.troops-next-c.rate*.75)<1e-9);});
test('recruitment costs token and refuses duplicate',()=>{const s=fundedGame();assert(E.recruit(s,'zhuge','jiangling'));assert.equal(s.tokens,1);assert.equal(E.recruit(s,'zhuge','jiangling'),false);});
test('recruitment tokens recover to five without banking progress above the cap',()=>{const s=fundedGame();for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;}E.tick(s,180);assert.equal(s.tokens,4);assert.equal(s.recruitClock,40);E.tick(s,600);assert.equal(s.tokens,5);assert.equal(s.recruitClock,0);assert(E.recruit(s,'zhuge','jiangling'));assert.equal(s.tokens,4);E.tick(s,69);assert.equal(s.tokens,4);E.tick(s,1);assert.equal(s.tokens,5);});
test('alliance prevents hostility and permits victory',()=>{const s=fundedGame();s.rngState=1;E.alliance(s,'wei','xu');assert(E.allied(s,'shu','wei'));assert(!s.ended);s.rngState=1;E.alliance(s,'wu','xu');assert.equal(s.winner,'alliance');});
test('opposing armies meet and both suffer loss',()=>{const s=fundedGame();E.send(s,'jiangling','xiangyang',.5);E.send(s,'xiangyang','jiangling',.5);s.armies.forEach(a=>a.progress=.5);const before=s.armies.map(a=>a.troops);E.tick(s,1);assert(s.armies.every((a,i)=>a.fighting&&a.troops<before[i]));});
test('malformed saves rejected',()=>{const s=fundedGame();s.armies.push({owner:'invalid'});assert.throws(()=>E.validate(s));});
test('ten minute simulation remains valid',()=>{const s=fundedGame();for(let i=0;i<2400&&!s.ended;i++)E.tick(s,.25);E.validate(JSON.parse(JSON.stringify(s)));assert(s.cities.every(c=>c.troops>=0));});
test('combat tier marginal bonuses use 4.3 above 100',()=>{
  const near=(a,b)=>assert(Math.abs(a-b)<1e-10);
  for(const [lo,hi,multiplier] of [[0,1,0],[34,35,0],[35,36,.25],[49,50,.25],[50,51,1.3],[69,70,1.3],[70,71,1.6],[84,85,1.6],[85,86,2.4],[89,90,2.4],[90,91,3.2],[94,95,3.2],[95,96,4.2],[98,99,4.2],[99,100,4.2],[100,101,4.3],[109,110,4.3]]){
    const a=E.modifiers({command:lo,might:0}),b=E.modifiers({command:hi,might:0});
    near(b.attack-a.attack,.00225*multiplier);
    const c=E.modifiers({command:0,might:lo}),d=E.modifiers({command:0,might:hi});
    near(d.attack-c.attack,.0009*multiplier);near(d.reduction,c.reduction);
  }
});
test('elite tier totals and fractional stats stay continuous without changing intelligence piercing',()=>{
  for(const [value,weight,reduction] of [[85,53.75,.10425],[90,65.75,.13335],[95,81.75,.17215],[100,102.75,.21995],[105,124.25,.27115],[110,145.75,.32235]]){
    const m=E.modifiers({command:value,might:value});
    assert(Math.abs(m.attack-(1+weight*.00315))<1e-10);
    assert(Math.abs(m.reduction-reduction)<1e-10);
  }
  for(const edge of [85,90,95,100]){
    const lo=E.modifiers({command:edge-.001,might:edge-.001}),hi=E.modifiers({command:edge+.001,might:edge+.001});
    assert(hi.attack>lo.attack&&hi.attack-lo.attack<.00003);
  }
  assert(Math.abs(E.defensePenetration({intelligence:100})-.25)<1e-10);
});
test('attributes above 100 survive saves and reduction stays bounded',()=>{
  const s=fundedGame();s.heroes[0].command=110;s.heroes[0].might=105;
  const restored=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(restored.heroes[0].command,110);
  assert.equal(E.modifiers({command:1000,might:100}).reduction,.6);
  s.heroes[0].command=-1;assert.throws(()=>E.validate(s));
});
test('low attributes grant no bonuses and early gains stay small',()=>{
  for(const value of [0,20,35])assert.deepEqual(E.modifiers({command:value,might:value}),{attack:1,reduction:0});
  const m=E.modifiers({command:50,might:50});
  assert(Math.abs(m.attack-1.0118125)<1e-10);
  assert(Math.abs(m.reduction-.00675)<1e-10);
});
test('critical curve has dead zone, steep midrange and diminishing high-end gains',()=>{
  const p=E.gapCriticalChance;
  for(const gap of [-20,0,1,5])assert.equal(p(gap),0);
  assert(Math.abs(p(20)-.15)<1e-10);
  assert.equal(p(10),.05);
  assert(p(30)-p(20)>p(20)-p(10));
  assert(p(40)-p(20)>p(60)-p(40));
  assert(p(60)-p(50)>p(80)-p(70));
  for(let gap=6;gap<500;gap++){assert(p(gap)>p(gap-1));assert(p(gap)<=.5);}
  assert(E.criticalChance(Number.MAX_VALUE,0)<=.5);
});
test('smarter general crits and multiplier applies before rounding in field and siege',()=>{
  const s=fundedGame(),a={troops:10000,hero:'zhuge'},b={troops:10000,hero:'zhang'};
  for(const wall of [0,.3]){
    const normal=E.losses(s,a,b,0,wall,()=>.999),critical=E.losses(s,a,b,0,wall,()=>0);
    assert(!normal.critA&&!normal.critB);assert(critical.critA&&!critical.critB);
    const ma=E.modifiers(s.heroes.find(h=>h.id===a.hero)),mb=E.modifiers(s.heroes.find(h=>h.id===b.hero));
    const damage=E.troopBaseDamage(a.troops)*ma.attack*(1-mb.reduction)*(1-wall*(1-E.defensePenetration(s.heroes.find(h=>h.id===a.hero))));
    assert.equal(critical.b,Math.round(damage*E.CONFIG.criticalDamageMultiplier));assert.equal(normal.b,Math.round(damage));assert.equal(normal.a,critical.a);
  }
  s.heroes.find(h=>h.id==='zhuge').intelligence=45;
  s.heroes.find(h=>h.id==='zhang').intelligence=40;
  const tie=E.losses(s,a,b,0,0,()=>{throw Error('Should not roll inside dead zone');});assert(!tie.critA&&!tie.critB);
});
test('critical intelligence follows deputy changes and the best city strategist',()=>{
  const s=fundedGame(),lead=s.heroes.find(h=>h.id==='liu'),deputy=s.heroes.find(h=>h.id==='zhao'),foe=s.heroes.find(h=>h.id==='xia'),cityStrategist=s.heroes.find(h=>h.id==='cao');
  Object.assign(lead,{command:100,might:100,intelligence:30});Object.assign(deputy,{intelligence:100});Object.assign(foe,{command:100,might:100,intelligence:70});
  const a={troops:1000,hero:lead.id,deputies:[deputy.id]},b={troops:1000,hero:foe.id};
  assert(E.losses(s,a,b,0,0,()=>.1).critA);
  deputy.intelligence=40;assert(!E.losses(s,a,b,0,0,()=>.1).critA);
  const c=E.city(s,'xiangyang');Object.assign(foe,{city:c.id,intelligence:30});Object.assign(cityStrategist,{city:c.id,command:30,intelligence:100});lead.intelligence=60;a.deputies=[];
  const siege=E.losses(s,a,c,0,0,()=>.01);assert(!siege.critA);assert(siege.critB);
});
test('defending commander can crit without changing attack-side wall penetration',()=>{
  const s=fundedGame(),a={troops:10000,hero:'zhang'},c=E.city(s,'xiangyang');c.troops=10000;
  const h=s.heroes.find(h=>h.id==='xia');h.intelligence=100;
  const noCrit=E.losses(s,a,c,0,.3,()=>.999),crit=E.losses(s,a,c,0,.3,()=>0);
  assert(!crit.critA&&crit.critB);assert(crit.a>noCrit.a);assert.equal(crit.b,noCrit.b);
  h.intelligence=40;assert.deepEqual(E.losses(s,a,c,0,.3,()=>.999),noCrit);
});
test('saved random sequence resumes consistently, including legacy migration',()=>{
  const s=fundedGame();delete s.rngState;E.validate(s);assert.equal(s.rngState,123456789);
  const a={troops:10000,hero:'zhuge'},b={troops:10000,hero:'zhang'};
  E.losses(s,a,b);const restored=E.validate(JSON.parse(JSON.stringify(s)));
  for(let i=0;i<30;i++)assert.deepEqual(E.losses(s,a,b),E.losses(restored,a,b));
  restored.rngState=-1;assert.throws(()=>E.validate(restored));
});
test('seeded critical frequency matches the curve',()=>{
  const s=fundedGame();s.rngState=123456789;
  s.heroes.find(h=>h.id==='zhuge').intelligence=60;
  s.heroes.find(h=>h.id==='zhang').intelligence=40;
  const a={troops:10000,hero:'zhuge'},b={troops:10000,hero:'zhang'};
  let count=0;for(let i=0;i<20000;i++)if(E.losses(s,a,b).critA)count++;
  assert(Math.abs(count/20000-.15)<.015);
});
test('old saves gain intelligence while custom values persist',()=>{
  const old=fundedGame();for(const h of old.heroes)delete h.intelligence;
  E.validate(old);assert.equal(old.heroes.find(h=>h.id==='zhuge').intelligence,100);
  old.heroes[0].intelligence=110;assert.equal(E.validate(JSON.parse(JSON.stringify(old))).heroes[0].intelligence,110);
  old.heroes[0].intelligence=-1;assert.throws(()=>E.validate(old));
});
test('city defense scales linearly with durability and still mitigates critical hits',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');
  assert.equal(c.maxDurability,100);assert.equal(E.cityDefense(c),.3);
  c.durability=50;assert.equal(E.cityDefense(c),.15);
  const a={troops:10000,hero:'zhuge'},b={troops:10000};
  const actual=E.losses(s,a,b,0,E.cityDefense(c),()=>0);
  assert.deepEqual(actual,E.losses(s,a,b,0,.15,()=>0));
  assert(actual.b<E.losses(s,a,b,0,0,()=>0).b);
  c.durability=0;assert.equal(E.cityDefense(c),0);
});
test('siege sums each army contribution then applies qualifying army bonus once',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');c.troops=10000;c.rate=0;
  for(const h of s.heroes){h.politics=0;h.intelligence=30;}
  E.send(s,'jiangling',c.id,.5);E.send(s,'jiangling',c.id,.5);
  s.armies.forEach(a=>a.progress=1);const before=c.durability;
  E.tick(s,.25);assert.equal(c.durability,before);
  E.tick(s,.75);assert(Math.abs(c.durability-(before-3.36*noHeroSiegeFactor))<1e-9);
  E.tick(s,1);assert(Math.abs(c.durability-(before-6.72*noHeroSiegeFactor))<1e-9);
  c.durability=.1;E.tick(s,1);assert.equal(c.durability,0);
});
test('siege bonus uses pre-loss 150 threshold, ignores small and en-route armies and stacks with politics',()=>{
  for(const [counts,bonus] of [[[150,150,150],.4],[[150,150,149],.2],[[149,149,149],0],[[150,149],0],[[500,500,500,500],.6]]){
    for(const fortified of [false,true]){
      const s=fundedGame(),c=E.city(s,'xiangyang');c.troops=10000;c.rate=0;
      for(const h of s.heroes){h.politics=fortified?110:0;h.intelligence=30;}
      E.send(s,'jiangling',c.id,.5,'');const template=s.armies[0];
      s.armies=counts.map((troops,i)=>({...template,id:'a'+(i+1),troops,progress:1,deputies:[]}));
      s.armies.push({...template,id:'a99',troops:500,progress:0,deputies:[]});
      if(fortified)E.applyNamedStatus(s,c,'ironwall',10);
      const before=c.durability;E.tick(s,1);
      const expected=counts.length*1.4*(1+bonus)*(fortified?.25:1)*noHeroSiegeFactor;
      assert(Math.abs(before-c.durability-expected)<1e-9,JSON.stringify({counts,fortified,actual:before-c.durability,expected}));
      if(counts[0]===150){assert(s.armies[0].troops<150);const next=c.durability;E.tick(s,1);assert(Math.abs(next-c.durability-counts.length*1.4*(fortified?.25:1)*noHeroSiegeFactor)<1e-9);}
    }
  }
});
test('siege command and intelligence use piecewise capped weights and effective officers',()=>{
 const s=fundedGame(),h=s.heroes.find(h=>h.id==='guan'),a={hero:h.id,deputies:[]};h.might=110;
 for(const [v,w] of [[35,0],[50,3.75],[70,29.75],[75,37.75],[85,53.75],[90,65.75],[95,81.75],[100,102.75],[110,145.75],[130,145.75]]){h.command=v;h.intelligence=v;closeSiege(E.siegeArmyBonus(s,a),.4*w/145.75);}
 h.command=75;h.intelligence=75;const healthy=E.siegeArmyBonus(s,a);h.injuryRemaining=100;assert(E.siegeArmyBonus(s,a)<healthy);
 h.injuryRemaining=0;h.command=40;h.intelligence=75;const before=E.siegeArmyBonus(s,a);const d=s.heroes.find(h=>h.id==='zhang');d.command=110;a.deputies=[d.id];assert(E.siegeArmyBonus(s,a)>before);
});
test('siege evaluates each army attributes separately before summing contributions',()=>{
 const s=fundedGame(),c=E.city(s,'xiangyang');c.troops=10000;c.rate=0;for(const h of s.heroes)h.politics=0;
 // Use Xu Shu to isolate siege arithmetic from Guan Yu's new +5 sortie attributes.
 const ids=['xu','zhang'];for(const id of ids){const h=s.heroes.find(h=>h.id===id);h.city='jiangling';h.owner='shu';h.might=110;h.command=id==='xu'?110:35;h.intelligence=id==='xu'?35:110;}
 E.city(s,'jiangling').grain=10000;E.send(s,'jiangling',c.id,.4,'xu');E.send(s,'jiangling',c.id,.4,'zhang');s.armies.forEach(a=>a.progress=1);
 const before=c.durability;E.tick(s,1);closeSiege(before-c.durability,1.4*(1.2+1.2)*1.2);
 // A small, high-quality army affects attributes but does not qualify for the 150-person count.
 s.heroes.find(h=>h.id==='xu').intelligence=110;s.armies[0].troops=100;const next=c.durability;E.tick(s,1);closeSiege(next-c.durability,1.4*(1.4+1.2));
});
test('peace and allied arrivals do not wear walls and conquest preserves damage',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');E.city(s,'jiangling').grain=5000;c.durability=40;c.rate=0;
  for(const h of s.heroes)h.politics=0;
  E.tick(s,1);assert.equal(c.durability,40.25);
  c.troops=1;E.send(s,'jiangling',c.id,.5);s.armies[0].progress=1;
  E.tick(s,1);assert.equal(c.owner,'shu');closeSiege(c.durability,40.25-1.4*noHeroSiegeFactor);
  E.send(s,'jiangling',c.id,.5);s.armies[0].progress=1;
  E.tick(s,1);closeSiege(c.durability,40.5-1.4*noHeroSiegeFactor);
});
test('legacy saves initialize walls and new saves preserve damaged or zero walls',()=>{
  const old=fundedGame();for(const c of old.cities){delete c.maxDurability;delete c.durability;}
  E.validate(old);assert(old.cities.every(c=>c.maxDurability>=50&&c.maxDurability<=100&&c.durability===c.maxDurability));
  old.cities[0].durability=0;old.cities[1].durability=34.5;
  const copy=E.validate(JSON.parse(JSON.stringify(old)));assert.equal(copy.cities[0].durability,0);assert.equal(copy.cities[1].durability,34.5);
  copy.cities[0].durability=101;assert.throws(()=>E.validate(copy));
});
test('walls repair slowly up to maximum, including from zero',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');
  for(const h of s.heroes)h.politics=0;
  c.durability=0;E.tick(s,.25);assert.equal(c.durability,.0625);
  E.tick(s,.75);assert.equal(c.durability,.25);
  c.durability=c.maxDurability-.1;E.tick(s,1);assert.equal(c.durability,c.maxDurability);
});
test('repair stops between siege damage rounds and resumes when attackers leave',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');c.durability=50;c.troops=10000;c.rate=0;
  for(const h of s.heroes)h.politics=0;
  E.send(s,'jiangling',c.id,.5);s.armies[0].progress=1;
  E.tick(s,.25);assert.equal(c.durability,50);
  E.tick(s,.75);closeSiege(c.durability,50-1.4*noHeroSiegeFactor);
  s.armies=[];E.tick(s,1);closeSiege(c.durability,50.25-1.4*noHeroSiegeFactor);
});
test('ended games do not repair walls',()=>{
  const s=fundedGame(),c=s.cities[0];c.durability=20;s.ended=true;
  E.tick(s,1);assert.equal(c.durability,20);
});
test('each hit independently rolls using its own target intelligence',()=>{
  const s=fundedGame(),a={troops:10000,hero:'zhuge'},b={troops:10000,hero:'zhang'};
  const values=[.1,.99,.1];let rolls=0;const roll=()=>values[rolls++];
  assert(E.losses(s,a,b,0,0,roll).critA);
  assert(!E.losses(s,a,b,0,0,roll).critA);
  assert(E.losses(s,a,b,0,0,roll).critA);assert.equal(rolls,3);
  const close={troops:10000,hero:'zhou'};
  assert(E.losses(s,a,close,0,0,()=>.04).critA);
  assert(!E.losses(s,a,close,0,0,()=>.06).critA);
});
test('wall penetration and critical damage both apply to the same hit',()=>{
  const s=fundedGame(),a={troops:10000,hero:'zhuge'},b={troops:10000};
  const h=s.heroes.find(h=>h.id==='zhuge');assert.equal(E.defensePenetration(h),.25);
  const ma=E.modifiers(h),mb=E.modifiers(null);
  const critical=E.losses(s,a,b,0,.5,()=>0);
  assert.equal(critical.b,Math.round(E.troopBaseDamage(10000)*ma.attack*(1-mb.reduction)*(1-.5*.75)*E.CONFIG.criticalDamageMultiplier));
  const normal=E.losses(s,a,b,0,.5,()=>.999);assert(critical.b>normal.b);
  h.intelligence=35;assert.equal(E.defensePenetration(h),0);
  assert(E.losses(s,a,b,0,.5,()=>.999).b<normal.b);
  h.intelligence=1000;assert.equal(E.defensePenetration(h),.5);
});
test('100 intelligence independently adds five percentage points with a total cap',()=>{
  assert.equal(E.criticalChance(99,100),0);
  assert.equal(E.criticalChance(100,100),.05);
  assert.equal(E.criticalChance(100,200),.05);
  assert.equal(E.criticalChance(101,106),.05);
  assert.equal(E.criticalChance(100,90),.1);
  assert(Math.abs(E.criticalChance(100,80)-.2)<1e-10);
  assert.equal(E.criticalChance(100,40),.5);
});
test('both 100+ commanders get independent rolls even when tied',()=>{
  const s=fundedGame(),a={troops:10000,hero:'zhuge'},b={troops:10000,hero:'zhou'};
  s.heroes.find(h=>h.id==='zhou').intelligence=100;
  const values=[.04,.06];let calls=0;
  const first=E.losses(s,a,b,0,0,()=>values[calls++]);
  assert(first.critA&&!first.critB);assert.equal(calls,2);
  const second=E.losses(s,a,b,0,0,()=>.04);assert(second.critA&&second.critB);
});
test('combat attribute adjustment does not alter intelligence wall penetration',()=>{
  for(const [stat,weighted] of [[35,0],[50,3.75],[70,23.75],[80,33.75],[85,38.75],[90,44.25],[95,50.75],[100,58.25],[110,75.25]]){
    assert(Math.abs(E.defensePenetration({intelligence:stat})-weighted/58.25*.25)<1e-10);
  }
});
function quietTransferGame(){const s=fundedGame();for(const c of s.cities){c.rate=0;c.troops=100;}return s;}
test('hero dispatch takes a friendly multi-city route without moving troops',()=>{
  const s=quietTransferGame(),h=s.heroes.find(h=>h.id==='xu'),before=s.cities.map(c=>c.troops);
  assert.deepEqual(E.friendlyRoute(s,'shangyong','jiangling','shu'),['shangyong','yongan','jiangling']);
  assert(E.transferHero(s,h.id,'jiangling'));assert.equal(h.city,null);assert.equal(h.army,null);
  assert(!E.localHeroes(s,E.city(s,'shangyong')).includes(h));
  assert(!E.transferHero(s,h.id,'yongan'));assert(!E.send(s,'shangyong','yongan',.5,h.id));
  const seconds=E.transferRemaining(s,h);E.tick(s,1);assert(h.transfer);assert(Math.abs(E.transferRemaining(s,h)-(seconds-1))<1e-8);
  for(let i=0;i<Math.ceil(seconds)*4+4;i++)E.tick(s,.25);
  assert.equal(h.city,'jiangling');assert.equal(h.transfer,null);assert.deepEqual(s.cities.map(c=>c.troops),before);assert.equal(s.armies.length,0);
});
test('invalid hero dispatches are refused',()=>{
  const s=quietTransferGame();
  assert(!E.transferHero(s,'liu','jiangling'));assert(!E.transferHero(s,'liu','xiangyang'));
  assert(!E.transferHero(s,'zhuge','jiangling'));assert(!E.transferHero(s,'cao','wan'));
  E.city(s,'yongan').owner='wei';assert(!E.transferHero(s,'xu','jiangling'));
  E.city(s,'yongan').owner='shu';assert(E.send(s,'jiangling','yongan',.5,'liu'));assert(!E.transferHero(s,'liu','shangyong'));
  s.ended=true;assert(!E.transferHero(s,'zhao','jiangling'));
});
test('a lost target makes a dispatched hero turn back without teleporting',()=>{
  const s=quietTransferGame(),h=s.heroes.find(h=>h.id==='liu');E.transferHero(s,h.id,'yongan');E.tick(s,3);
  const before=E.transferPosition(s,h);E.city(s,'yongan').owner='wei';E.tick(s,.25);
  assert(h.transfer.returning);assert.equal(h.city,null);
  const after=E.transferPosition(s,h);const a=E.city(s,'jiangling'),b=E.city(s,'yongan');assert(Math.abs(Math.hypot(after.x-before.x,after.y-before.y)-Math.hypot(a.x-b.x,a.y-b.y)*.25/E.travelTime(a.id,b.id))<1e-8);
  for(let i=0;i<20;i++)E.tick(s,.25);assert.equal(h.city,'jiangling');assert.equal(h.transfer,null);
});
test('an inaccessible later destination leaves hero in a friendly intermediate city',()=>{
  const s=quietTransferGame(),h=s.heroes.find(h=>h.id==='xu');E.transferHero(s,h.id,'jiangling');
  E.city(s,'jiangling').owner='wei';for(let i=0;i<Math.ceil(E.travelTime('shangyong','yongan')*4)+1;i++)E.tick(s,.25);
  assert.equal(h.city,'yongan');assert.equal(h.transfer,null);
});
test('dispatch saves resume progress and reject incompatible hero states',()=>{
  const s=quietTransferGame();E.transferHero(s,'liu','shangyong');E.tick(s,2);
  const copy=E.validate(JSON.parse(JSON.stringify(s)));
  for(let i=0;i<200;i++){E.tick(s,.25);E.tick(copy,.25);}
  assert.deepEqual(copy,s);
  const bad=quietTransferGame();E.transferHero(bad,'liu','yongan');bad.heroes.find(h=>h.id==='liu').city='jiangling';assert.throws(()=>E.validate(bad));
  const invalid=quietTransferGame();E.transferHero(invalid,'liu','yongan');invalid.heroes.find(h=>h.id==='liu').transfer.route=['jiangling','changan'];assert.throws(()=>E.validate(invalid));
  const legacy=quietTransferGame();for(const h of legacy.heroes)delete h.transfer;E.validate(legacy);assert(legacy.heroes.every(h=>h.transfer===null));
});
test('trapped dispatched heroes retreat safely or become unaffiliated',()=>{
  const s=quietTransferGame(),h=s.heroes.find(h=>h.id==='liu');E.transferHero(s,h.id,'yongan');E.tick(s,1);
  E.city(s,'jiangling').owner='wei';E.city(s,'yongan').owner='wei';E.tick(s,.25);
  assert.equal(h.city,'shangyong');assert.equal(h.transfer,null);
  const t=quietTransferGame(),hero=t.heroes.find(h=>h.id==='liu');E.transferHero(t,hero.id,'yongan');
  for(const c of t.cities)if(c.owner==='shu')c.owner='wei';E.tick(t,.25);
  assert.equal(hero.owner,null);assert.equal(hero.city,null);assert.equal(hero.transfer,null);
});
test('zero troop order dispatches selected hero across friendly roads without creating an army',()=>{
  const s=quietTransferGame(),before=s.cities.map(c=>c.troops);
  assert(E.send(s,'shangyong','jiangling',0,'xu'));
  assert(s.heroes.find(h=>h.id==='xu').transfer);assert.equal(s.armies.length,0);
  assert.deepEqual(s.cities.map(c=>c.troops),before);
});
test('zero troop orders refuse generic generals, mismatched origin and hostile targets',()=>{
  const s=quietTransferGame();
  assert(!E.send(s,'jiangling','yongan',0,''));
  assert(!E.send(s,'jiangling','yongan',0,'xu'));
  assert(!E.send(s,'jiangling','xiangyang',0,'liu'));
  assert(!E.send(s,'jiangling','yongan',-1,'liu'));
  assert(!E.send(s,'jiangling','yongan',NaN,'liu'));
  assert.equal(s.armies.length,0);assert(!s.heroes.some(h=>h.transfer));
});
test('positive five percent order sends exactly the displayed troops and never dispatches alone',()=>{
  const s=quietTransferGame(),c=E.city(s,'jiangling');c.troops=1000;
  assert(E.send(s,c.id,'yongan',.05,'liu'));assert.equal(s.armies[0].troops,50);assert.equal(c.troops,950);
  assert.equal(s.heroes.find(h=>h.id==='liu').transfer,null);
  assert(!E.send(s,'shangyong','yongan',.05,'xu'));assert.equal(s.heroes.find(h=>h.id==='xu').city,'shangyong');
});
test('politics is linear up to 110 then caps all three bonuses',()=>{
  for(const value of [0,1,35,50,55,80,100,110,150]){
    const effect=E.politicalEffects(value),factor=Math.min(110,value)/110;
    assert(Math.abs(effect.recruitmentBonus-factor*.3)<1e-12);
    assert(Math.abs(effect.wearReduction-factor*.5)<1e-12);assert.equal(effect.repairBonus,effect.wearReduction);
  }
  assert.deepEqual(E.politicalEffects(110),E.politicalEffects(1000));
});
test('economy uses appointed politics while walls keep highest resident politics',()=>{
  const s=fundedGame(),c=E.city(s,'jiangling');for(const h of s.heroes)h.politics=0;
  const low=s.heroes.find(h=>h.id==='liu'),high=s.heroes.find(h=>h.id==='zhuge');low.politics=55;high.politics=110;high.owner='shu';high.city=c.id;
  const base=c.rate*.75;assert(E.appointGovernor(s,c.id,high.id));
  assert.equal(E.cityPolitics(s,c).politics,110);assert(Math.abs(E.recruitmentRate(s,c)-base*1.3*1.2)<1e-10);
  assert(E.send(s,c.id,'xiangyang',.1,high.id));assert.equal(E.cityPolitics(s,c).politics,55);
  assert.equal(E.recruitmentRate(s,c),base*1.2);assert(E.appointGovernor(s,c.id,low.id));assert(Math.abs(E.recruitmentRate(s,c)-base*1.15*1.2)<1e-10);
  assert(E.transferHero(s,low.id,'yongan'));assert.equal(E.cityPolitics(s,c).politics,0);assert.equal(E.recruitmentRate(s,c),base);
});
test('political recruitment stacks multiplicatively with occupation penalty',()=>{
  const s=fundedGame(),c=E.city(s,'jiangling');s.heroes.find(h=>h.id==='liu').politics=110;c.recoveryUntil=45;
  const expected=c.rate*.75*.4*1.3*1.2,before=c.troops;
  assert(Math.abs(E.recruitmentRate(s,c)-expected)<1e-10);E.tick(s,1);assert(Math.abs(c.troops-before-expected)<1e-10);
});
test('110 politics halves siege wear and capture uses defending politics for that round',()=>{
  const s=quietTransferGame(),c=E.city(s,'xiangyang');for(const h of s.heroes)h.politics=0;
  s.heroes.find(h=>h.id==='xia').politics=110;c.troops=10000;
  E.city(s,'jiangling').troops=1000;E.send(s,'jiangling',c.id,.5,'liu');s.armies[0].progress=1;
  const before=c.durability,wear=.7*(1+E.siegeArmyBonus(s,s.armies[0]));E.tick(s,1);closeSiege(c.durability,before-wear);
  c.troops=1;E.tick(s,1);assert.equal(c.owner,'shu');closeSiege(c.durability,before-2*wear);
  assert.equal(E.cityPolitics(s,c).politics,0);
});
test('politics accelerates peaceful wall repair and survives legacy migration',()=>{
  const s=quietTransferGame(),c=E.city(s,'jiangling');s.heroes.find(h=>h.id==='liu').politics=110;c.durability=50;
  E.tick(s,1);assert.equal(c.durability,50.375);
  for(const h of s.heroes)delete h.politics;E.validate(s);assert(s.heroes.every(h=>Number.isFinite(h.politics)));
  s.heroes[0].politics=120;assert.equal(E.validate(JSON.parse(JSON.stringify(s))).heroes[0].politics,120);
  s.heroes[0].politics=-1;assert.throws(()=>E.validate(s));
});
test('political repair uses highest resident, stops under siege and caps durability',()=>{
  const s=quietTransferGame(),c=E.city(s,'jiangling');for(const h of s.heroes)h.politics=0;
  const h=s.heroes.find(h=>h.id==='liu');h.politics=55;
  assert.equal(E.wallRepairRate(s,c),.3125);h.politics=110;assert.equal(E.wallRepairRate(s,c),.375);
  h.politics=200;assert.equal(E.wallRepairRate(s,c),.375);
  c.durability=50;E.city(s,'xiangyang').troops=1000;E.send(s,'xiangyang',c.id,.5);s.armies[0].progress=1;
  E.tick(s,.25);assert.equal(c.durability,50);E.tick(s,.75);closeSiege(c.durability,50-.7*noHeroSiegeFactor);
  s.armies=[];E.tick(s,1);closeSiege(c.durability,50.375-.7*noHeroSiegeFactor);
  assert(E.transferHero(s,h.id,'yongan'));assert.equal(E.wallRepairRate(s,c),.25);
  c.durability=c.maxDurability-.01;E.tick(s,.25);assert.equal(c.durability,c.maxDurability);
});
test('garrison combines commander combat stats with highest resident intelligence',()=>{
  const s=fundedGame(),c=E.city(s,'jiangling'),commander=s.heroes.find(h=>h.id==='liu');
  assert(E.recruit(s,'zhuge',c.id));
  const wise=s.heroes.find(h=>h.id==='zhuge');
  commander.command=100;commander.might=80;commander.intelligence=40;
  wise.command=50;wise.might=20;wise.intelligence=100;
  c.troops=1000;
  const enemy={troops:1000};
  const result=()=>E.losses(s,c,enemy,E.cityDefense(c),0,()=>.4);
  const combined=result();assert.equal(combined.critA,true);
  commander.intelligence=60;wise.might=100;wise.command=90;
  assert.deepEqual(result(),combined);
  const defense=E.cityDefense(c),wear=E.siegeWear(s,c),repair=E.wallRepairRate(s,c);
  wise.intelligence=60;assert.equal(result().critA,false);
  assert.equal(E.cityDefense(c),defense);assert.equal(E.siegeWear(s,c),wear);assert.equal(E.wallRepairRate(s,c),repair);
  wise.intelligence=100;
  const attackingHero=s.heroes.find(h=>h.id==='xia');attackingHero.intelligence=90;
  const attacker={troops:1000,hero:attackingHero.id};
  assert.equal(E.losses(s,attacker,c,0,defense,()=>.1).critA,false);
  assert(E.transferHero(s,wise.id,'yongan'));
  assert.equal(result().critA,false);
  assert.equal(E.losses(s,attacker,c,0,defense,()=>.1).critA,true);
  // An army uses only its selected hero, even while other heroes remain in town.
  assert.equal(E.losses(s,{troops:1000,hero:commander.id},enemy,0,0,()=>.4).critA,false);
});
test('global catalogue is separate from scenario membership and runtime state',()=>{
  const catalogue=require('../src/heroes.js'),s=fundedGame();
  assert.equal(catalogue.heroes.length,264);
  assert.equal(new Set(catalogue.heroes.map(h=>h.id)).size,catalogue.heroes.length);
  assert.equal(new Set(catalogue.heroes.map(h=>h.name)).size,catalogue.heroes.length);
  assert.equal(s.heroes.length,11);
  for(const h of catalogue.heroes){
    for(const key of ['command','might','intelligence','politics'])assert(Number.isFinite(h[key])&&h[key]>=0);
    assert(!('owner' in h));assert(!('city' in h));assert(!('skills' in h));
  }
  for(const h of catalogue.heroes.slice(121)){for(const key of ['command','might','intelligence','politics'])assert(Number.isInteger(h[key])&&h[key]<=110);assert.equal(h.troopLimit,400);}
  for(const id of ['mateng','liuzhang','liubiao','gongsunzan','yanbaihu','kongrong','taoqian','liuyao','wenchou','zhugejin','liushan','caorui']){assert(catalogue.byId[id]);assert(!s.heroes.some(h=>h.id===id));assert.equal(E.recruit(s,id,'jiangling'),false);}
  assert(catalogue.byId.lvbu);assert(!s.heroes.some(h=>h.id==='lvbu'));
  for(const id of ['hejin','liudai','hanxuan','caofang']){assert(catalogue.byId[id]);assert(!s.heroes.some(h=>h.id===id));assert.equal(E.recruit(s,id,'jiangling'),false);}
  assert.equal(catalogue.byId.zhangbao.name,'张苞');
  assert.equal(catalogue.byId.zhangbao_huangjin.name,'张宝');
  for(const h of catalogue.heroes.slice(151)){
    assert(!s.heroes.some(existing=>existing.id===h.id));
    assert.equal(E.recruit(s,h.id,'jiangling'),false);
  }
  assert.equal(E.recruit(s,'lvbu','jiangling'),false);
  s.heroes[0].command=110;
  assert.equal(catalogue.byId.liu.command,78);
  assert.equal(fundedGame().heroes[0].command,78);
  const restored=E.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.heroes.length,11);assert.equal(restored.heroes[0].command,110);
});
test('version one recruitment migrates once without compounding base rates or changing walls',()=>{
  const s=fundedGame();s.version=1;delete s.scenario;s.cities=s.cities.filter(c=>!E.isPass(c));for(const h of s.heroes)h.politics=0;
  const c=s.cities[0];c.rate=6;c.maxDurability=80;c.durability=37;c.defense=.22;
  legacyGrain(s);const loaded=E.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.version,E.CONFIG.version);assert.equal(loaded.cities[0].rate,2);
  assert.equal(E.recruitmentRate(loaded,loaded.cities[0]),2*.75);
  assert.equal(loaded.cities[0].durability,37);assert.equal(loaded.cities[0].maxDurability,80);assert.equal(loaded.cities[0].defense,.22);
  assert.equal(E.validate(loaded).cities[0].rate,2);
  assert.equal(E.validate(JSON.parse(JSON.stringify(loaded))).cities[0].rate,2);
});
test('new scenario copies national city balance and applies pace without rewriting base recruitment',()=>{
  const W=require('../src/world-map.js'),s=fundedGame();for(const h of s.heroes){h.politics=0;h.city=null;}
  assert.equal(s.version,E.CONFIG.version);assert.equal(E.CONFIG.recruitmentPace,1);
  for(const c of s.cities){const base=W.byId[c.id];assert.equal(c.rate,base.rate);assert.equal(c.defense,base.defense);assert.equal(c.maxDurability,base.maxDurability);assert.equal(E.recruitmentRate(s,c),c.troops>=E.cityRecruitLimit(c)?0:c.rate*.75);}
  const c=s.cities[0],before=c.troops;E.tick(s,1);assert(Math.abs(c.troops-before-c.rate*.75)<1e-9);
});
test('recruitment pace applies to every faction and survives repeated saves without multiplying city rates',()=>{
  let s=fundedGame();for(const h of s.heroes)h.city=null;for(const c of s.cities){c.troops=100;c.governor=null;c.rate=E.isPass(c)?0:2;c.grainRate=0;c.grain=10000;}
  for(let n=0;n<3;n++)s=E.validate(JSON.parse(JSON.stringify(s)));
  const before=s.cities.map(c=>c.troops);E.tick(s,.25);
  s.cities.forEach((c,i)=>{assert.equal(c.rate,E.isPass(c)?0:2);assert(Math.abs(c.troops-before[i]-(E.isPass(c)?0:.375))<1e-9);});
});
test('new map expands city spacing and requires passing through Wuguan',()=>{
  const s=fundedGame(),a=E.city(s,'changan'),b=E.city(s,'wan'),p=E.city(s,'wuguan');a.grain=p.grain=5000;
  // The 7-second officer round also runs on the first tick; without a second 魏将 there is
  // no relief target, so 曹操 is not pulled off the pass before this arrival is observed.
  Object.assign(s.heroes.find(h=>h.id==='xia'),{owner:null,city:null});
  assert(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)/Math.hypot(435-685,90-185)-1.1)<1e-9);
  assert.deepEqual(E.friendlyRoute(s,'changan','wan','wei'),['changan','wuguan','wan']);
  assert.deepEqual(E.armyRoute(s,a.id,b.id,'wei'),['changan','wuguan','wan']);
  assert(E.send(s,a.id,p.id,.5,'cao'));s.armies[0].progress=1;E.tick(s,.25);
  assert.equal(s.heroes.find(h=>h.id==='cao').city,p.id);assert(p.troops>300);
  assert(E.send(s,p.id,b.id,.5,'cao'));
  assert.equal(E.validate(JSON.parse(JSON.stringify(s))).scenario,'passes');
});
test('passes without recruitment skills never recruit and share politics, repairs, battle and capture',()=>{
  const s=quietTransferGame(),p=E.city(s,'wuguan'),h=s.heroes.find(h=>h.id==='cao');
  // Officer relief would otherwise pull the lone pass officer out on the first tick.
  Object.assign(s.heroes.find(x=>x.id==='xia'),{owner:null,city:null});
  h.city=p.id;h.politics=110;p.durability=40;p.rate=99;
  assert.equal(E.recruitmentRate(s,p),0);assert.throws(()=>E.validate(JSON.parse(JSON.stringify(s))));p.rate=0;
  const troops=p.troops;E.tick(s,1);assert.equal(p.troops,troops);assert.equal(p.durability,40.375);
  assert.equal(E.siegeWear(s,p),.7);
  const a=E.city(s,'changan');a.owner='shu';a.troops=1000;
  assert(E.send(s,a.id,p.id,.5));s.armies[0].progress=1;E.tick(s,1);
  assert(p.troops<troops);closeSiege(p.durability,40.375-.7*noHeroSiegeFactor);
  p.troops=0;E.tick(s,.25);assert.equal(p.owner,'shu');assert.equal(E.recruitmentRate(s,p),0);
  assert(s.logs.some(l=>l.text.includes('关口不征兵')));
  assert(E.recruit(s,'zhuge',p.id));assert.equal(E.cityPolitics(s,p).politics,s.heroes.find(h=>h.id==='zhuge').politics);
  assert.equal(E.validate(JSON.parse(JSON.stringify(s))).cities.find(c=>c.id===p.id).durability,p.durability);
});
test('friendly hero transfer uses gates and survives a saved journey',()=>{
  const s=quietTransferGame(),h=s.heroes.find(h=>h.id==='liu');
  for(const id of ['changan','wuguan','wan']){E.city(s,id).owner='shu';E.city(s,id).governor=null;}h.city='changan';
  assert(E.transferHero(s,h.id,'wan'));assert.deepEqual(h.transfer.route,['changan','wuguan','wan']);
  E.tick(s,.25);const loaded=E.validate(JSON.parse(JSON.stringify(s)));
  const steps=Math.ceil(E.transferRemaining(loaded,loaded.heroes.find(x=>x.id===h.id))*4)+1;for(let i=0;i<steps;i++)E.tick(loaded,.25);
  assert.equal(loaded.heroes.find(x=>x.id===h.id).city,'wan');
});
test('legacy layouts retain active armies, transfers, coordinates and roads',()=>{
  const old=fundedGame();old.version=2;delete old.scenario;old.cities=old.cities.filter(c=>!E.isPass(c));
  for(const c of old.cities){c.x=500+(c.x-500)/1.1;c.y=360+(c.y-360)/1.1;}
  E.city(old,'changan').grain=2000;assert(E.send(old,'changan','wan',.5,'cao'));old.armies[0].progress=.42;
  E.city(old,'changan').owner=E.city(old,'wan').owner='shu';
  const h=old.heroes.find(h=>h.id==='liu');h.city='changan';assert(E.transferHero(old,h.id,'wan'));h.transfer.progress=.37;
  const strip=s=>({cities:s.cities.map(({grain,...c})=>c),armies:s.armies,heroes:s.heroes});const before=JSON.stringify(strip(old));legacyGrain(old);
  const loaded=E.validate(JSON.parse(JSON.stringify(old)));
  assert.equal(loaded.version,E.CONFIG.version);assert.equal(loaded.scenario,'classic');assert.equal(loaded.cities.length,10);
  assert.equal(JSON.stringify(strip(loaded)),before);
  assert(E.linked('changan','wan',loaded));assert(!E.linked('changan','wuguan',loaded));
  const again=E.validate(JSON.parse(JSON.stringify(loaded)));assert.deepEqual(again,loaded);E.tick(again,.25);
});
test('save validation rejects mismatched layouts and malformed gates',()=>{
  for(const mutate of [s=>delete s.scenario,s=>s.scenario='unknown',s=>s.scenario='classic',s=>s.cities.pop(),s=>E.city(s,'wuguan').rate=1,s=>E.city(s,'wuguan').durability=101]){
    const s=fundedGame();mutate(s);assert.throws(()=>E.validate(s));
  }
});
test('geographic movement is independent of visual coordinates and shared by armies and heroes',()=>{
  const s=quietTransferGame(),copy=JSON.parse(JSON.stringify(s));
  for(const c of copy.cities){c.x=c.x*3+100;c.y=c.y*.4+50;}
  for(const game of [s,copy]){assert(E.send(game,'shangyong','yongan',.5,null));assert(E.transferHero(game,'xu','yongan'));E.tick(game,1);}
  const hero=s.heroes.find(h=>h.id==='xu');
  assert.equal(s.armies[0].progress,copy.armies[0].progress);
  assert(Math.abs(s.armies[0].progress-hero.transfer.progress)<1e-12);
  assert(Math.abs(E.transferRemaining(s,hero)-(E.travelTime('shangyong','yongan')-1))<1e-9);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(loaded.armies[0].progress,s.armies[0].progress);
});
test('every national and legacy road has symmetric geographic travel costs and terrain penalties',()=>{
  const W=require('../src/world-map.js');
  for(const [a,b] of [...W.roads,...E.ROADS,...E.roadsFor({scenario:'classic'})]){
    const road=W.travel(a,b);assert(road&&Number.isFinite(road.distanceKm)&&road.distanceKm>0);
    assert(road.speedFactor>0&&road.speedFactor<=1);assert.equal(W.travel(b,a),road);
    assert(Math.abs(E.travelTime(a,b)-road.distanceKm/(E.CONFIG.travelSpeed*road.speedFactor))<1e-9);
  }
  assert.equal(W.travel('hanzhong','changan').speedFactor,.55);
  assert.equal(W.travel('jiangling','changsha').speedFactor,.7);
  assert.equal(W.travel('shangyong','xiangyang').speedFactor,.75*.8);
  for(const [a,b] of [['guangling','jianye'],['lujiang','jianye'],['jiangling','changsha'],['jiangling','wuling'],['jiangxia','chai']]){assert.equal(W.travel(a,b).river,'长江');assert.equal(W.travel(a,b).speedFactor,.7);}
  for(const a of ['pingyuan','ye']){assert.equal(W.travel(a,'puyang').river,'黄河');assert.equal(W.travel(a,'puyang').speedFactor,.8);}
  assert.equal(W.travel('chai','lujiang').river,'长江');
  assert.equal(W.travel('chai','lujiang').speedFactor,.85*.7);
  assert.equal(W.travel('lujiang','chai'),W.travel('chai','lujiang'));
  assert.equal(W.travel('wan','xinye').speedFactor,1);
  assert(W.travel('hanzhong','changan').distanceKm>W.travel('wan','xinye').distanceKm);
  assert.equal(W.travel('hanzhong','missing'),null);
});
test('friendly dispatch chooses minimum travel time among available routes',()=>{
  const s=quietTransferGame();for(const c of s.cities)c.owner='shu';
  const start='hanzhong',end='chai',cost=path=>E.routeDistance(s,path);
  let best=Infinity;
  function visit(path){const at=path.at(-1);if(at===end){best=Math.min(best,cost(path));return;}
    for(const [a,b] of E.roadsFor(s)){const next=a===at?b:b===at?a:null;if(next&&!path.includes(next))visit([...path,next]);}}
  visit([start]);assert(Math.abs(cost(E.friendlyRoute(s,start,end,'shu'))-best)<1e-8);
});
test('grain production uses appointed politics, caps at fifty percent and stops on departure',()=>{
  const s=quietTransferGame(),c=E.city(s,'jiangling'),h=s.heroes.find(h=>h.id==='liu');c.grainRate=4;
  for(const value of [0,55,110,150]){h.politics=value;assert.equal(E.grainProduction(s,c),4*.75*(1+Math.min(value,110)/220));}
  assert(E.recruit(s,'zhuge',c.id));s.heroes.find(h=>h.id==='zhuge').politics=55;
  assert.equal(E.grainProduction(s,c),4*.75*1.5);assert(E.transferHero(s,h.id,'yongan'));assert.equal(E.grainProduction(s,c),4*.75);assert(E.appointGovernor(s,c.id,'zhuge'));assert.equal(E.grainProduction(s,c),4*.75*1.25);
  assert(E.transferHero(s,'zhuge','yongan'));assert.equal(E.grainProduction(s,c),4*.75);
  const gate=E.city(s,'wuguan');gate.grainRate=100;assert.equal(E.grainProduction(s,gate),0);
});
test('cities produce locally and occupation reduces production to forty percent without affecting other stocks',()=>{
  const s=quietTransferGame();for(const c of s.cities)c.grainRate=0;
  const c=E.city(s,'jiangling');c.grainRate=4;c.recoveryUntil=100;s.heroes.find(h=>h.id==='liu').politics=55;
  const before=s.cities.map(c=>c.grain);E.tick(s,.25);
  s.cities.forEach((x,i)=>assert.equal(x.grain,before[i]+(x===c?.375:0)));
  s.ended=true;const stopped=JSON.stringify(s);E.tick(s,1);assert.equal(JSON.stringify(s),stopped);
});
test('local grain charges exact soldiers and rejects orders atomically despite rich neighboring cities',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E),c=E.city(s,'jiangling');c.troops=1001;c.grain=799;E.city(s,'yongan').grain=10000;
  let before=JSON.stringify(s);assert.equal(E.send(s,c.id,'xiangyang',.5,'liu'),false);assert.equal(JSON.stringify(s),before);
  assert.equal(E.previewExpedition(s,c.id,.5,'liu').reason,'grain');
  c.grain=800;before=JSON.stringify(s);assert.equal(E.send(s,c.id,'chai',.5,'liu'),false);assert.equal(JSON.stringify(s),before);
  assert.equal(E.send(s,c.id,'xiangyang',.5,'missing'),false);assert.equal(JSON.stringify(s),before);
  assert(E.send(s,c.id,'xiangyang',.5,'liu'));assert.equal(c.grain,0);assert.equal(s.armies[0].troops,400);assert.equal(c.troops,601);
  assert.equal(E.city(s,'yongan').grain,10000);
});
test('zero grain permits hero transfer and gate reinforcement replenishes grain',()=>{
  const s=quietTransferGame(),a=E.city(s,'changan'),p=E.city(s,'wuguan');E.city(s,'jiangling').grain=0;
  // Keep the pass officer in place so the second march can reuse him.
  Object.assign(s.heroes.find(x=>x.id==='xia'),{owner:null,city:null});
  assert(E.send(s,'jiangling','yongan',0,'liu'));a.grain=200;p.grain=60;
  assert(E.send(s,a.id,p.id,.5,'cao'));assert.equal(a.grain,100);
  s.armies[0].progress=1;for(const c of s.cities)c.grainRate=0;E.tick(s,.25);assert.equal(a.grain,100);assert.equal(p.grain,160);
  assert(E.send(s,p.id,'wan',.2,'cao'));assert.equal(p.grain,100);
});
test('capture transfers existing city grain and future production',()=>{
  const s=quietTransferGame();for(const c of s.cities)c.grainRate=0;
  const c=E.city(s,'xiangyang');c.troops=0;c.grainRate=4;c.grain=321;for(const h of s.heroes)h.politics=0;
  assert(E.send(s,'jiangling',c.id,.5));s.armies[0].progress=1;
  const other=E.city(s,'changan').grain;E.tick(s,.25);assert.equal(c.owner,'shu');assert.equal(c.grain,421.375);
  E.tick(s,.25);assert(Math.abs(c.grain-421.675)<1e-9);assert.equal(E.city(s,'changan').grain,other);
});
test('AI skips locally unaffordable armies and chooses an affordable alternative',()=>{
  const s=quietTransferGame();E.setFactionRuler(s,'wei',null); // Test base grain affordability independently.
  for(const c of s.cities){c.grainRate=0;c.grain=0;}
  E.city(s,'changan').troops=1000;E.city(s,'xiangyang').troops=400;E.city(s,'shangyong').troops=0;
  E.city(s,'xiangyang').grain=560;s.aiClock=9;E.tick(s,.25);
  const army=s.armies.find(a=>a.owner==='wei');assert(army);assert.equal(army.from,'xiangyang');assert(army.troops>=238&&army.troops<=280);assert.equal(E.city(s,'xiangyang').grain,560-army.troops*2);
});
test('v1 v2 and v3 saves receive missing grain only once while retaining ongoing orders',()=>{
  const W=require('../src/world-map.js');
  for(const version of [1,2,3]){
    const s=require('./testing-fixtures.cjs').fundedGame(E);assert(E.send(s,'jiangling','xiangyang',.5,'liu'));s.armies[0].progress=.3;s.version=version;
    if(version<3){delete s.scenario;s.cities=s.cities.filter(c=>!E.isPass(c));}
    for(const c of s.cities){delete c.grain;delete c.grainRate;}
    const orders=JSON.stringify(s.armies),count=s.cities.length;const loaded=E.validate(s);
    assert.equal(loaded.version,E.CONFIG.version);assert.equal(loaded.cities.length,count);assert.equal(JSON.stringify(loaded.armies),orders);
    for(const f of Object.keys(E.FACTIONS))assert.equal(E.factionGrain(loaded,f),3000);
    for(const c of loaded.cities)assert.equal(c.grainRate,W.byId[c.id].grainRate);
    loaded.cities[0].grain=0;assert.deepEqual(E.validate(JSON.parse(JSON.stringify(loaded))),loaded);
  }
});
test('v8 requires complete local grain and legacy pooled fields are strictly validated',()=>{
  for(const mutate of [s=>delete s.cities[0].grain,s=>s.grain={},s=>s.cities[0].grain=-1,s=>s.cities[0].grain=NaN,s=>s.cities[0].grain=Infinity,s=>s.cities[0].grain='20',s=>delete s.cities[0].grainRate,s=>s.cities[0].grainRate=-1,s=>s.cities[0].grainRate=Infinity,s=>E.city(s,'wuguan').grainRate=1]){
    const s=require('./testing-fixtures.cjs').fundedGame(E);mutate(s);assert.throws(()=>E.validate(s));
  }
  for(const value of [undefined,null,[],{shu:-1,wei:1,wu:1},{shu:1,wei:1}]){const old=legacyGrain(require('./testing-fixtures.cjs').fundedGame(E));old.version=7;old.grain=value;assert.throws(()=>E.validate(old));}
});
test('two grain per soldier is paid only by each departing city',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E);for(const f of Object.keys(E.FACTIONS))assert.equal(E.factionGrain(s,f),3000);
  assert(E.send(s,'jiangling','xiangyang',.65,'liu'));assert.equal(E.city(s,'jiangling').grain,200);
  assert(E.send(s,'yongan','jiangling',.65,'zhao'));assert.equal(E.city(s,'yongan').grain,200);
  E.city(s,'shangyong').grain=500;const before=JSON.stringify(s);
  assert.equal(E.send(s,'shangyong','xiangyang',.65,'xu'),false);assert.equal(JSON.stringify(s),before);
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
});
test('v7 pooled migration splits fractional reserves and is idempotent',()=>{
  const s=legacyGrain(require('./testing-fixtures.cjs').fundedGame(E));s.version=7;s.grain={shu:1000.25,wei:0,wu:17.5};
  E.validate(s);assert(!('grain' in s));
  assert(Math.abs(E.factionGrain(s,'shu')-1000.25)<1e-9);assert.equal(E.factionGrain(s,'wei'),0);
  assert(Math.abs(E.city(s,'jiangling').grain-1000.25/3)<1e-9);
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
});
test('occupation grain penalty stacks with politics, expires at the boundary and survives saves',()=>{
  const s=quietTransferGame(),c=E.city(s,'jiangling');c.grainRate=4;c.rate=2;c.recoveryUntil=45;
  s.heroes.find(h=>h.id==='liu').politics=110;
  s.time=44.75;assert.equal(E.grainProduction(s,c),4*.75*1.5*.4);assert.equal(E.recruitmentRate(s,c),2*.75*1.3*.4*1.2);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(E.grainProduction(loaded,E.city(loaded,c.id)),4*.75*1.5*.4);
  s.time=45;assert.equal(E.grainProduction(s,c),4*.75*1.5);assert.equal(E.recruitmentRate(s,c),2*.75*1.3*1.2);
  c.recoveryUntil=s.time+E.CONFIG.recovery;assert.equal(E.grainProduction(s,c),4*.75*1.5*.4);
  const gate=E.city(s,'wuguan');gate.recoveryUntil=100;assert.equal(E.grainProduction(s,gate),0);
});
test('siege halves final city output and stacks with forty-percent occupation recovery',()=>{
  const s=fundedGame(),c=E.city(s,'xiangyang');c.troops=200;c.grain=10000;c.rate=2;c.grainRate=4;
  const h=s.heroes.find(h=>h.city===c.id);h.politics=110;c.governor=h.id;
  const normal=[E.recruitmentRate(s,c),E.grainProduction(s,c)];
  E.send(s,'jiangling',c.id,.5,'');const a=s.armies[0];a.progress=1;
  const check=factor=>{assert(Math.abs(E.recruitmentRate(s,c)-normal[0]*factor)<1e-9);assert(Math.abs(E.grainProduction(s,c)-normal[1]*factor)<1e-9);};
  check(.5);c.recoveryUntil=45;check(.2);
  const before=[c.troops,c.grain];E.tick(s,.25);assert(Math.abs(c.troops-before[0]-normal[0]*.2*.25)<1e-9);assert(Math.abs(c.grain-before[1]-normal[1]*.2*.25)<1e-9);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(E.grainProduction(loaded,E.city(loaded,c.id)),E.grainProduction(s,c));
  a.progress=.5;check(.4);a.progress=1;a.fieldTarget='other';check(.4);delete a.fieldTarget;
  s.alliances.push(['shu','wei']);check(.4);s.alliances=[];a.troops=0;check(.4);a.troops=500;
  s.time=45;check(.5);s.armies=[];check(1);
  const gate=E.city(s,'wuguan');assert.equal(E.grainProduction(s,gate),0);assert.equal(E.recruitmentRate(s,gate),0);
});
function deputyGame(){
  const s=quietTransferGame();for(const c of s.cities)c.grainRate=0;
  for(const id of ['zhao','xu']){const h=s.heroes.find(h=>h.id===id);E.city(s,h.city).governor=null;h.city='jiangling';}
  E.city(s,'jiangling').troops=200;E.city(s,'jiangling').grain=5000;return s;
}
test('deputy example boosts only the original weakest stat without editing officers',()=>{
  const s=deputyGame(),lead=s.heroes.find(h=>h.id==='liu'),b=s.heroes.find(h=>h.id==='zhao'),c=s.heroes.find(h=>h.id==='xu');
  Object.assign(lead,{command:70,might:20,intelligence:85,politics:40});Object.assign(b,{command:110,might:100,intelligence:110,politics:100});c.might=80;
  const before=JSON.stringify(s.heroes),unit={hero:lead.id,deputies:[b.id,c.id]},v=E.armyCombatStats(s,unit);
  assert.deepEqual([v.command,v.might,v.intelligence,v.politics],[92,110,107,60]);assert.equal(v.boost.hero,b.id);assert.equal(JSON.stringify(s.heroes),before);
  b.might=21;c.might=22;assert.equal(E.armyCombatStats(s,unit).might,24.2);
  b.might=99;assert(Math.abs(E.armyCombatStats(s,unit).might-108.9)<1e-10);
});
test('tied lowest stats choose only the greatest gain and never cascade',()=>{
  const s=deputyGame(),lead=s.heroes.find(h=>h.id==='liu'),b=s.heroes.find(h=>h.id==='zhao');
  Object.assign(lead,{command:20,might:20,intelligence:85});Object.assign(b,{command:100,might:110,intelligence:200});
  let v=E.armyCombatStats(s,{hero:lead.id,deputies:[b.id]});assert.deepEqual([v.command,v.might,v.intelligence],[40,121,125]);
  b.command=110;v=E.armyCombatStats(s,{hero:lead.id,deputies:[b.id]});assert.deepEqual([v.command,v.might,v.intelligence],[121,42,125]);
});
test('boosted stats feed attack defense critical chance and penetration',()=>{
  const s=deputyGame(),lead=s.heroes.find(h=>h.id==='liu'),b=s.heroes.find(h=>h.id==='zhao');
  for(const weakest of ['command','might','intelligence']){
    Object.assign(lead,{command:80,might:80,intelligence:80});lead[weakest]=20;Object.assign(b,{command:120,might:120,intelligence:120});
    const unit={troops:1000,hero:lead.id,deputies:[b.id]},enemy={troops:1000};
    const boosted=E.losses(s,unit,enemy,0,.3,()=>.02);
    lead[weakest]=108;for(const key of ['command','might','intelligence'])lead[key]+=24;const direct=E.losses(s,{...unit,deputies:[]},enemy,0,.3,()=>.02);assert.deepEqual(boosted,direct);
  }
});
function legacyDeputySend(s,from,to,ratio,lead,ids){
  if(!E.send(s,from,to,ratio,lead,ids.slice(0,1)))return false;
  const a=s.armies.at(-1);
  for(const id of ids.slice(1)){const h=s.heroes.find(h=>h.id===id);for(const c of s.cities)if(c.governor===id)c.governor=null;h.city=null;h.army=a.id;a.deputies.push(id);}
  E.validate(s);return true;
}
test('new orders reject multiple deputies without spending resources',()=>{
  const s=deputyGame(),before=JSON.stringify(s);assert(!E.send(s,'jiangling','yongan',.5,'liu',['zhao','xu']));assert.equal(JSON.stringify(s),before);
  assert(E.send(s,'jiangling','yongan',.5,'liu',['zhao']));assert.equal(s.heroes.find(h=>h.id==='xu').city,'jiangling');
});
test('all selected officers leave and arrive together without extra grain charges',()=>{
  const s=deputyGame(),before=E.city(s,'jiangling').grain;
  assert(legacyDeputySend(s,'jiangling','yongan',.5,'liu',['zhao','xu']));const army=s.armies[0];assert.deepEqual(army.deputies,['zhao','xu']);
  assert.equal(E.city(s,'jiangling').grain,before-200);assert.equal(E.localHeroes(s,E.city(s,'jiangling')).length,0);
  for(const id of ['liu','zhao','xu']){const h=s.heroes.find(h=>h.id===id);assert.equal(h.city,null);assert.equal(h.army,army.id);}
  assert.equal(E.cityPolitics(s,E.city(s,'jiangling')).politics,0);
  army.progress=1;E.tick(s,.25);for(const id of ['liu','zhao','xu']){const h=s.heroes.find(h=>h.id===id);assert.equal(h.city,'yongan');assert.equal(h.army,null);}
  assert.equal(s.armies.length,0);E.validate(s);
});
test('capture uses real resident politics and Liu Bei removes recovery',()=>{
  const s=deputyGame(),lead=s.heroes.find(h=>h.id==='liu'),b=s.heroes.find(h=>h.id==='zhao');lead.politics=10;b.politics=110;
  const target=E.city(s,'xiangyang');target.troops=0;target.grainRate=4;
  assert(legacyDeputySend(s,'jiangling',target.id,.5,'liu',['zhao','xu']));s.armies[0].progress=1;E.tick(s,.25);
  assert.equal(target.owner,'shu');assert.equal(E.cityPolitics(s,target).politics,110);assert.equal(target.recoveryUntil-s.time,0);assert.equal(E.grainProduction(s,target),4*.75);assert(E.appointGovernor(s,target.id,'zhao'));assert.equal(E.grainProduction(s,target),4*.75*1.5);
  for(const id of ['liu','zhao','xu'])assert.equal(s.heroes.find(h=>h.id===id).city,target.id);
});
test('deputies return from allied destinations and release on defeat or loss of all cities',()=>{
  const s=deputyGame();assert(legacyDeputySend(s,'jiangling','xiangyang',.5,'liu',['zhao','xu']));
  s.alliances.push(['shu','wei']);s.armies[0].progress=1;E.tick(s,.25);assert.equal(s.armies[0].to,'jiangling');
  s.armies[0].progress=1;E.tick(s,.25);for(const id of ['liu','zhao','xu'])assert.equal(s.heroes.find(h=>h.id===id).city,'jiangling');
  for(const homeless of [false,true]){const game=deputyGame();assert(legacyDeputySend(game,'jiangling','yongan',.5,'liu',['zhao','xu']));game.armies[0].troops=0;
    if(homeless)for(const c of game.cities)if(c.owner==='shu')c.owner='wei';E.tick(game,.25);
    for(const id of ['liu','zhao','xu']){const h=game.heroes.find(h=>h.id===id);assert.equal(h.army,null);assert.equal(h.owner,'shu');assert.equal(h.city,null);assert(h.retreat.readyAt>game.time);}
  }
});
test('invalid deputy orders fail atomically and zero troop dispatch stays single officer',()=>{
  for(const [lead,deputies,ratio] of [['liu',['liu'],.5],['liu',['zhao','zhao'],.5],['liu',['cao'],.5],['liu',['missing'],.5],[null,['zhao'],.5],['liu',['zhao'],0],['liu',null,.5]]){
    const s=deputyGame(),before=JSON.stringify(s);assert(!E.send(s,'jiangling','yongan',ratio,lead,deputies));assert.equal(JSON.stringify(s),before);
  }
  const s=deputyGame();assert(E.transferHero(s,'zhao','yongan'));const before=JSON.stringify(s);assert(!E.send(s,'jiangling','yongan',.5,'liu',['zhao']));assert.equal(JSON.stringify(s),before);
});
test('v5 deputy saves resume and v4 single leader saves migrate once',()=>{
  const s=deputyGame();assert(legacyDeputySend(s,'jiangling','yongan',.5,'liu',['zhao','xu']));E.tick(s,1);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded,s);E.tick(s,.25);E.tick(loaded,.25);assert.deepEqual(loaded,s);
  const old=deputyGame();assert(E.send(old,'jiangling','yongan',.5,'liu'));old.version=4;delete old.armies[0].deputies;
  const progress=old.armies[0].progress,grain=E.factionGrain(old,'shu');legacyGrain(old);E.validate(old);assert.equal(old.version,E.CONFIG.version);assert.deepEqual(old.armies[0].deputies,[]);assert.equal(old.armies[0].progress,progress);assert.equal(E.factionGrain(old,'shu'),grain);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(old))),old);
});
test('invalid deputy save references are rejected',()=>{
  const mutations=[s=>delete s.armies[0].deputies,s=>s.armies[0].deputies.push('zhao'),s=>s.armies[0].deputies.push('liu'),s=>s.armies[0].deputies.push(null),s=>s.armies[0].deputies.push('cao'),s=>s.armies[0].hero=null,s=>s.heroes.find(h=>h.id==='zhao').city='jiangling',s=>s.heroes.find(h=>h.id==='zhao').army=null,s=>s.armies[0].deputies=[]];
  for(const mutate of mutations){const s=deputyGame();legacyDeputySend(s,'jiangling','yongan',.5,'liu',['zhao','xu']);mutate(s);assert.throws(()=>E.validate(s));}
});
test('command limits cap actual troops and grain without stacking deputies',()=>{
  assert(require('../src/heroes.js').heroes.every(h=>h.troopLimit===400));
  const s=deputyGame(),c=E.city(s,'jiangling');c.troops=2000;
  const before=E.city(s,'jiangling').grain;
  assert(legacyDeputySend(s,c.id,'yongan',.9,'liu',['zhao','xu']));
  assert.equal(s.armies[0].troops,400);assert.equal(c.troops,1600);assert.equal(E.city(s,'jiangling').grain,before-800);
  assert(E.send(s,c.id,'yongan',.9));assert.equal(s.armies[1].troops,400);
  E.tick(s,.25);assert.equal(s.armies.length,2);
  const custom=fundedGame();custom.heroes.find(h=>h.id==='liu').troopLimit=320;
  assert(E.send(custom,'jiangling','yongan',.9,'liu'));assert.equal(custom.armies[0].troops,320);
});
test('legacy limits migrate without deleting oversized armies and new limits are validated',()=>{
  const s=fundedGame();E.send(s,'jiangling','yongan',.9,'liu');s.armies[0].troops=900;s.version=5;legacyGrain(s);
  for(const h of s.heroes)delete h.troopLimit;
  E.validate(s);assert(s.heroes.every(h=>h.troopLimit===400));assert.equal(s.armies[0].troops,900);
  s.heroes[0].troopLimit=650;assert.equal(E.validate(s).heroes[0].troopLimit,400);
  for(const value of [undefined,0,-1,1.5,Infinity,'500']){const bad=fundedGame();bad.heroes[0].troopLimit=value;assert.throws(()=>E.validate(bad));}
});
function fieldGame(spec){
  const s=fundedGame();s.rngState=123;s.aiClock=-1000;
  const unitFields=Object.fromEntries(E.unitCatalogue.persisted.flatMap(u=>[[u.countField,0],[u.woundedField,0]]));
  s.armies=spec.map(([id,owner,troops,x,reverse=false])=>({id,owner,troops,from:reverse?'xiangyang':'jiangling',to:reverse?'jiangling':'xiangyang',progress:reverse?1-x:x,hero:null,deputies:[],overflowReturn:false,...unitFields,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,wounded:0,woundedClock:0,camped:false,campClock:0,injuryClock:0,injuryThreat:null,fighting:false}));
  return s;
}
test('field 2v2 distributes targets and resolves all attacks simultaneously',()=>{
  const s=fieldGame([['a1','shu',300,.5],['a2','shu',400,.5],['a3','wei',500,.5,true],['a4','wei',200,.5,true]]);
  const expected=[E.losses(s,s.armies[0],s.armies[2]),E.losses(s,s.armies[1],s.armies[3])];
  E.tick(s,1);assert.deepEqual(s.armies.map(a=>a.fieldTarget),['a3','a4','a1','a2']);
  assert.deepEqual(s.armies.map(a=>a.troops),[300-expected[0].a,400-expected[1].a,500-expected[0].b,200-expected[1].b]);
  assert(s.armies.every(a=>a.progress===.5));
});
test('field focus fire grants no extra retaliation and preserves targets',()=>{
  const s=fieldGame([['a1','shu',300,.5],['a2','shu',400,.5],['a3','wei',500,.5,true]]);
  const first=E.losses(s,s.armies[0],s.armies[2]),second=E.losses(s,s.armies[1],s.armies[2]);
  const splash=Math.max(1,Math.round(first.a*E.CONFIG.surroundSplashDamage));
  E.tick(s,1);assert.deepEqual(s.armies.map(a=>a.troops),[300-first.a,400-splash,500-Math.max(first.b,second.b)-Math.max(1,Math.round(Math.min(first.b,second.b)*.9))]);
  const targets=s.armies.map(a=>a.fieldTarget);E.tick(s,.25);assert.deepEqual(s.armies.map(a=>a.fieldTarget),targets);
});
test('reinforcements only join on arrival and field positions stay fixed',()=>{
  const s=fieldGame([['a1','shu',300,.5],['a2','wei',400,.5,true],['a3','shu',200,.3]]);
  E.tick(s,.25);assert(!s.armies[2].fighting);assert.equal(s.armies[2].fieldTarget,undefined);
  s.armies[2].progress=.5-.1/E.travelTime('jiangling','xiangyang');E.tick(s,.25);
  assert(s.armies.every(a=>a.fighting));assert(Math.abs(s.armies[2].progress-.5)<1e-9);
  assert(s.armies[2].fieldJoinedAt>s.armies[0].fieldJoinedAt);
});
test('swept opposing armies stop at contact and allies pass without fighting',()=>{
  const s=fieldGame([['a1','shu',300,.49],['a2','wei',400,.51,true]]);E.tick(s,1);
  assert(s.armies.every(a=>Math.abs(a.progress-.5)<1e-9&&a.fighting));
  s.alliances=[['shu','wei']];E.tick(s,.25);assert(s.armies.every(a=>!a.fighting&&!a.fieldTarget&&a.progress>.5));
});
test('lethal field attacks still fire and excess damage does not transfer',()=>{
  const s=fieldGame([['a1','shu',1,.5],['a2','wei',1,.5,true]]);E.tick(s,1);assert.equal(s.armies.length,0);
  const t=fieldGame([['a1','shu',300,.5],['a2','shu',400,.5],['a3','wei',1,.5,true],['a4','wei',300,.5,true]]);
  t.armies[0].fieldTarget='a3';t.armies[1].fieldTarget='a3';E.tick(t,1);
  assert.equal(t.armies.find(a=>a.id==='a4').troops,300);E.tick(t,.25);
  assert(t.armies.filter(a=>a.owner==='shu').every(a=>a.fieldTarget==='a4'));
});
test('field targets resume through saves and reject malformed metadata',()=>{
  const s=fieldGame([['a1','shu',300,.5],['a2','wei',400,.5,true]]);s.aiClock=0;
  E.tick(s,.25);const copy=E.validate(JSON.parse(JSON.stringify(s)));E.tick(s,.75);E.tick(copy,.75);assert.deepEqual(copy,s);
  const old=fundedGame();E.send(old,'jiangling','xiangyang',.5);assert.doesNotThrow(()=>E.validate(old));
  for(const patch of [{fieldTarget:3},{fieldTarget:'a1'},{fieldJoinedAt:-1},{fieldJoinedAt:Infinity}]){
    const bad=JSON.parse(JSON.stringify(s));Object.assign(bad.armies[0],patch);assert.throws(()=>E.validate(bad));
  }
});
test('morale damage tiers apply last after crit and defense before rounding and casualty cap',()=>{
  const s=fundedGame(),a={troops:1000,hero:'liu'},b={troops:1000,hero:'cao'};
  s.heroes.find(h=>h.id==='liu').intelligence=110;
  const ma=E.modifiers(s.heroes.find(h=>h.id==='liu')),mb=E.modifiers(s.heroes.find(h=>h.id==='cao'));
  const defense=.3*(1-E.defensePenetration(s.heroes.find(h=>h.id==='liu')));
  const raw=E.troopBaseDamage(1000)*ma.attack*(1-mb.reduction)*(1-defense)*E.CONFIG.criticalDamageMultiplier;
  for(const [morale,factor] of [[0,.6],[49,.6],[50,.6],[59,.6],[60,.7],[69,.7],[70,.8],[79,.8],[80,.9],[89,.9],[90,1],[100,1],[105,1],[106,1.1]]){
    assert.equal(E.moraleMultiplier(morale),factor);a.morale=morale;
    const hit=E.losses(s,a,b,0,.3,()=>0);assert.equal(hit.b,Math.round(raw*factor));assert(hit.critA);
  }
  b.troops=1;a.morale=50;assert.equal(E.losses(s,a,b,0,.3,()=>0).b,1);
});
test('morale decreases once per two or three fighting seconds based only on attack attributes',()=>{
  const s=fieldGame([['a1','shu',10000,.5],['a2','wei',10000,.5,true]]);
  s.armies[0].hero='liu';s.armies[1].hero='cao';
  Object.assign(s.heroes.find(h=>h.id==='liu'),{command:40,might:30,intelligence:30});
  Object.assign(s.heroes.find(h=>h.id==='cao'),{command:100,might:100,intelligence:30});
  for(let i=0;i<8;i++)E.tick(s,.25);
  assert.equal(s.armies[0].morale,99);assert.equal(s.armies[1].morale,100);
  for(let i=0;i<4;i++)E.tick(s,.25);
  assert.equal(s.armies[1].morale,99);
  s.alliances=[['shu','wei']];const before=s.armies.map(a=>[a.morale,a.moraleClock]);E.tick(s,.25);
  assert.deepEqual(s.armies.map(a=>[a.morale,a.moraleClock]),before);
});
test('morale counts actual arrival time and focus fire increases fatigue',()=>{
  const s=fieldGame([['a1','shu',10000,.5],['a2','shu',10000,.5],['a3','wei',10000,.5,true]]);
  for(let i=0;i<12;i++)E.tick(s,.25);assert(s.armies.every(a=>a.morale===99));assert(Math.abs(s.armies[2].moraleClock-.2)<1e-8);
  const t=fieldGame([['a1','shu',10000,.5],['a2','wei',10000,.5,true],['a3','shu',10000,.5-.1/E.travelTime('jiangling','xiangyang')]]);
  E.tick(t,.25);assert(Math.abs(t.armies[2].moraleClock-.15/3)<1e-8);
  assert.equal(t.armies[0].moraleClock,.25/3);
});
test('morale can drop below fifty to zero without further damage penalties',()=>{
  const s=fieldGame([['a1','shu',10000,.5],['a2','wei',10000,.5,true]]);
  s.armies[0].morale=50;s.armies[1].morale=0;
  for(let i=0;i<12;i++)E.tick(s,.25);
  assert.equal(s.armies[0].morale,49);assert.equal(s.armies[1].morale,0);
});
test('siege morale uses one defender clock and inherited morale survives capture or reinforcement',()=>{
  const s=fundedGame();s.aiClock=-100;const c=E.city(s,'xiangyang');c.troops=10000;c.rate=0;
  for(const h of s.heroes){h.command=40;h.might=30;h.intelligence=30;}
  E.send(s,'jiangling',c.id,.4);E.send(s,'jiangling',c.id,.4);
  s.armies.forEach(a=>{a.progress=1;a.troops=10000;});
  for(let i=0;i<12;i++)E.tick(s,.25);assert.equal(c.morale,99);assert(s.armies.every(a=>a.morale===99));
  const t=fundedGame(),home=E.city(t,'yongan');home.rate=0;home.morale=100;t.heroes.find(h=>h.id==='zhao').city='shangyong';
  E.city(t,'jiangling').morale=60;E.send(t,'jiangling','yongan',.4,'liu');assert.equal(t.armies[0].morale,60);
  const accepted=Math.min(t.armies[0].troops,E.cityCapacity(home)-home.troops);
  const expected=(home.troops*100+accepted*60)/(home.troops+accepted);
  t.armies[0].progress=1;E.tick(t,.25);assert.equal(home.morale,expected);
  const u=fundedGame(),target=E.city(u,'xiangyang');target.troops=0;target.rate=0;
  E.city(u,'jiangling').morale=70;E.send(u,'jiangling',target.id,.4);u.armies[0].progress=1;E.tick(u,.25);assert.equal(target.morale,70);
});
test('morale save migration preserves partial fatigue and rejects invalid new saves',()=>{
  const old=fundedGame();E.send(old,'jiangling','xiangyang',.4);old.version=6;legacyGrain(old);
  for(const u of [...old.cities,...old.armies]){delete u.morale;delete u.moraleClock;}
  E.validate(old);assert([...old.cities,...old.armies].every(u=>u.morale===100&&u.moraleClock===0));
  old.armies[0].morale=49;old.armies[0].moraleClock=.75;
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(old))),old);
  for(const patch of [{morale:undefined},{morale:-1},{morale:Infinity},{moraleClock:1},{moraleClock:-.1},{moraleClock:undefined}]){
    const bad=JSON.parse(JSON.stringify(old));Object.assign(bad.armies[0],patch);assert.throws(()=>E.validate(bad));
  }
});
test('unattended new game progresses while commander-limited factions may wait for sufficient strength',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;const seen=new Set();
  for(let i=0;i<720&&!s.ended;i++){E.tick(s,.25);for(const a of s.armies)seen.add(a.owner);}
  assert.equal(s.time,180);assert(!s.ended);const weiPlans=s.cities.filter(c=>c.owner==='wei').flatMap(c=>E.aiExpeditionPlan(s,c));assert(seen.has('wei'));assert(seen.has('wu'));assert(weiPlans.every(a=>a.troops<=400));E.validate(JSON.parse(JSON.stringify(s)));
});
test('AI probes with 120 soldiers and reserves the rest when only one commander is available',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=0;c.troops=10000;}
  const source=E.city(s,'changan'),target=E.city(s,'shangyong');source.troops=1200;source.grain=1680;target.troops=800;s.heroes.find(h=>h.id==='cao').politics=0;
  s.aiClock=9;E.tick(s,.25);const armies=s.armies.filter(a=>a.from===source.id);
  assert.equal(armies.length,1);assert.equal(armies[0].troops,120);assert.equal(armies[0].hero,'cao');
  assert(armies.every(a=>a.to===target.id&&a.troops<=E.troopLimit(s,a.hero)));assert.equal(source.troops,1200-armies[0].troops);assert.equal(source.grain,1680-armies[0].troops*2);E.validate(s);
});
test('AI wave respects local grain, custom commander caps, tiny tails and bans',()=>{
  for(const [grain,limit,expected] of [[1020,500,[400]],[1200,320,[320]],[59,500,[]]]){
    const s=require('./testing-fixtures.cjs').fundedGame(E);E.setFactionRuler(s,'wei',null);s.rngState=8; // Base budget/cap contract; ruler reserves are covered by test-ruler-personality.
    for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=0;c.troops=10000;}
    const source=E.city(s,'changan'),target=E.city(s,'shangyong');source.troops=1200.25;source.grain=grain;target.troops=100;
    s.heroes.find(h=>h.id==='cao').troopLimit=limit;s.heroes.find(h=>h.id==='cao').politics=0;s.aiClock=9;E.tick(s,.25);
    assert.equal(s.armies.length,expected.length);s.armies.forEach((a,i)=>assert(a.troops>=Math.floor(expected[i]*.85)&&a.troops<=expected[i]));assert.equal(source.grain,grain-s.armies.reduce((n,a)=>n+a.troops*2,0));
  }
  const s=require('./testing-fixtures.cjs').fundedGame(E);E.city(s,'changan').grain=10000;E.city(s,'shangyong').troops=0;
  s.dispatchBans=[{source:'cao',issuer:'shu',target:'wei',expiresAt:120}];s.aiClock=9;E.tick(s,.25);
  assert(!s.armies.some(a=>a.owner==='wei'&&E.city(s,a.to).owner==='shu'));
});
function multiOfficerAI(){
  const s=require('./testing-fixtures.cjs').fundedGame(E);E.setFactionRuler(s,'wei',null); // Isolate troop budgeting from ruler preferences.
  for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=0;c.troops=10000;}
  const c=E.city(s,'changan'),target=E.city(s,'shangyong');target.troops=100;
  s.heroes.find(h=>h.id==='xia').city=c.id;for(const id of ['cao','xia'])s.heroes.find(h=>h.id===id).politics=0;c.troops=2000;return {s,c,target};
}
test('AI splits 700 troops across commanders and stops once a full column meets the goal',()=>{
  for(const [budget,expected,columns] of [[700,[350,350],[350,350]],[900,[400,400],[400]]]){
    const {s,c,target}=multiOfficerAI();c.grain=budget*2;
    const before=JSON.stringify(s),plan=E.aiExpeditionPlan(s,c);assert.equal(JSON.stringify(s),before);
    assert.deepEqual(plan.map(a=>a.troops),expected);assert.deepEqual(plan.map(a=>a.hero),['cao','xia']);
    s.aiClock=9;E.tick(s,.25);assert.equal(s.armies.length,columns.length);s.armies.forEach((a,i)=>assert.equal(a.troops,columns[i]));
    const sent=s.armies.reduce((n,a)=>n+a.troops,0);assert(s.armies.every(a=>a.to===target.id));assert.equal(new Set(s.armies.map(a=>a.hero)).size,columns.length);assert.equal(c.troops,2000-sent);assert.equal(c.grain,(budget-sent)*2);
    for(const a of s.armies)if(a.hero)assert.equal(s.heroes.find(h=>h.id===a.hero).army,a.id);
    assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
  }
});
test('AI respects commander capacity and reserves the rest without unnamed squads',()=>{
  const {s,c}=multiOfficerAI();s.heroes.find(h=>h.id==='cao').troopLimit=300;s.heroes.find(h=>h.id==='xia').troopLimit=400;c.grain=1400;
  assert.deepEqual(E.aiExpeditionPlan(s,c),[{hero:'cao',troops:300},{hero:'xia',troops:400}]);
  c.grain=2400;const plan=E.aiExpeditionPlan(s,c);assert.deepEqual(plan,[{hero:'cao',troops:300},{hero:'xia',troops:400}]);
  s.aiClock=9;E.tick(s,.25);assert.equal(s.armies.length,2);E.validate(s);
});
test('AI avoids unnecessary tiny squads, reserves garrison and excludes unavailable commanders',()=>{
  const {s,c}=multiOfficerAI();c.grain=1020;assert.deepEqual(E.aiExpeditionPlan(s,c).map(x=>x.troops),[255,255]);
  c.grain=10000;c.troops=1000;assert.equal(E.aiExpeditionPlan(s,c).reduce((n,x)=>n+x.troops,0),700);
  s.heroes.find(h=>h.id==='xia').transfer={};assert.deepEqual(E.aiExpeditionPlan(s,c),[{hero:'cao',troops:400}]);
  c.grain=60;assert.deepEqual(E.aiExpeditionPlan(s,c),[{hero:'cao',troops:30}]);c.grain=59;assert.deepEqual(E.aiExpeditionPlan(s,c),[]);
});
test('AI equal-cap squads conserve affordable manpower and avoid leftover micro squads',()=>{
  for(const budget of [30,59,499,500,501,510,525,531,700,900,1001,1500]){
    const {s,c}=multiOfficerAI();for(const h of s.heroes)if(h.city===c.id)h.city='wancheng';c.governor=null;c.troops=3000;c.grain=budget*2;E.city(s,'shangyong').troops=1;
    s.rngState=123; // Keep AI commitment sampling reproducible.
    const before=JSON.stringify(s),plan=E.aiExpeditionPlan(s,c),counts=plan.map(a=>a.troops);
    assert.equal(JSON.stringify(s),before);assert.equal(counts.reduce((a,b)=>a+b,0),budget);
    assert(counts.every(n=>Number.isInteger(n)&&n>=30&&n<=400));assert(Math.max(...counts)-Math.min(...counts)<=1);
    s.aiClock=9;E.tick(s,.25);const sent=s.armies.reduce((n,a)=>n+a.troops,0),goal=Math.max(400,Math.ceil(E.aiAttackRequirement(s,'wei',E.city(s,'shangyong'))*1.15));assert(sent>=Math.floor(Math.min(budget,goal)*.85)-counts.length&&sent<=budget);assert.equal(c.troops,3000-sent);assert.equal(c.grain,(budget-sent)*2);assert(s.armies.every(a=>a.troops>=30&&a.troops<=400));
  }
});
test('AI assigns complementary deputies across teams and preserves a useful administrator',()=>{
  const {s,c}=multiOfficerAI();c.grain=1600;
  const rows=[['cao',90,80,20,0],['xia',85,20,80,0],['guan',10,10,110,0],['zhang',10,110,10,0],['zhuge',10,10,10,110]];
  for(const [id,command,might,intelligence,politics] of rows)Object.assign(s.heroes.find(h=>h.id===id),{owner:'wei',city:c.id,command,might,intelligence,politics});
  const before=JSON.stringify(s),plan=E.aiExpeditionPlan(s,c);assert.equal(JSON.stringify(s),before);
  assert(plan.find(a=>a.hero==='cao').deputies.includes('guan'));assert(plan.find(a=>a.hero==='xia').deputies.includes('zhang'));
  const used=plan.flatMap(a=>[a.hero,...(a.deputies||[])].filter(Boolean));assert.equal(new Set(used).size,used.length);assert(!used.includes('zhuge'));
  assert.equal(E.armyCombatStats(s,plan.find(a=>a.hero==='cao')).intelligence,99);assert.equal(E.armyCombatStats(s,plan.find(a=>a.hero==='xia')).might,99);
  s.aiClock=9;E.tick(s,.25);assert.equal(s.armies.length,1);assert(s.armies.every(a=>a.deputies.length===1));assert.equal(E.cityPolitics(s,c).politics,110);
  for(const a of s.armies)for(const id of [a.hero,...a.deputies])assert.equal(s.heroes.find(h=>h.id===id).army,a.id);
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
});
test('AI compares effective combat quality rather than command alone',()=>{
  const {s,c}=multiOfficerAI();c.grain=800;
  Object.assign(s.heroes.find(h=>h.id==='cao'),{command:92,might:10,intelligence:10,politics:0});
  Object.assign(s.heroes.find(h=>h.id==='xia'),{command:88,might:90,intelligence:90,politics:0});
  const plan=E.aiExpeditionPlan(s,c);assert.equal(plan.length,1);assert.equal(plan[0].hero,'xia');
});
test('AI values Zhao deputy skill and does not consume the combat random stream',()=>{
  const {s,c}=multiOfficerAI();c.grain=800;s.heroes.find(h=>h.id==='xia').city='xiangyang';
  Object.assign(s.heroes.find(h=>h.id==='cao'),{command:90,might:80,intelligence:70,politics:0});
  Object.assign(s.heroes.find(h=>h.id==='zhao'),{owner:'wei',city:c.id,command:30,might:100,intelligence:100,politics:0});
  const before=JSON.stringify(s),plan=E.aiExpeditionPlan(s,c);assert.equal(JSON.stringify(s),before);assert.equal(plan[0].hero,'cao');assert(plan[0].deputies.includes('zhao'));
  const stats=E.armyCombatStats(s,plan[0]);assert.deepEqual([stats.command,stats.might,stats.intelligence],[96,100,110]);assert.deepEqual(E.aiExpeditionPlan(s,c),plan);
});
test('public support recovery preserves non-production mechanics and capture reduces support',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);assert(s.cities.every(c=>c.publicSupport===100));
 s.cities.forEach(c=>{c.rate=0;c.grainRate=0;c.moneyRate=0;});
 const a=JSON.parse(JSON.stringify(s)),b=JSON.parse(JSON.stringify(s));b.cities.forEach(c=>c.publicSupport=25);
 E.tick(a,.25);E.tick(b,.25);b.cities.forEach(c=>{assert(c.publicSupport>25&&c.publicSupport<=25.05);c.publicSupport=100;});assert.deepEqual(a,b);
 const target=E.city(s,'xiangyang');target.publicSupport=37;target.troops=0;target.rate=0;
 assert(E.send(s,'jiangling','xiangyang',.4));s.armies[0].progress=1;E.tick(s,.25);assert.equal(target.owner,'shu');assert.equal(target.publicSupport,27);
});
test('public support migrates once and validates saved range',()=>{
 const old=require('./testing-fixtures.cjs').fundedGame(E);old.version=11;delete old.cities[0].publicSupport;old.cities[1].publicSupport=0;
 E.validate(old);assert.equal(old.cities[0].publicSupport,100);assert.equal(old.cities[1].publicSupport,0);
 assert.deepEqual(E.validate(JSON.parse(JSON.stringify(old))),old);
 for(const value of [undefined,null,-1,101,Infinity,'100']){const bad=require('./testing-fixtures.cjs').fundedGame(E);bad.cities[0].publicSupport=value;assert.throws(()=>E.validate(bad));}
});
test('separate production paces apply to all factions and old saves without rewriting rates or inventories',()=>{
 let s=E.createGame();s.version=19;for(const h of s.heroes)h.city=null;for(const c of s.cities){c.governor=null;c.troops=100;c.grain=4000;c.money=100;}
 const original=s.cities.map(c=>[c.rate,c.grainRate,c.moneyRate,c.troops,c.grain,c.money]);
 for(let i=0;i<3;i++)s=E.validate(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(s.cities.map(c=>[c.rate,c.grainRate,c.moneyRate,c.troops,c.grain,c.money]),original);
 assert.equal(E.CONFIG.cityProductionPace,.75);assert.equal(E.CONFIG.moneyProductionPace,.72);
 for(const c of s.cities){assert(Math.abs(E.recruitmentRate(s,c)-c.rate*E.CONFIG.recruitmentPace*E.CONFIG.cityProductionPace)<1e-9);assert(Math.abs(E.grainProduction(s,c)-c.grainRate*E.CONFIG.cityProductionPace)<1e-9);assert(Math.abs(E.moneyProduction(s,c)-c.moneyRate*E.CONFIG.moneyProductionPace)<1e-9);}
 const before=s.cities.map(c=>[c.troops,c.grain,c.money]);E.tick(s,.25);
 s.cities.forEach((c,i)=>{assert(Math.abs(c.troops-before[i][0]-c.rate*E.CONFIG.recruitmentPace*E.CONFIG.cityProductionPace*.25)<1e-9);assert(Math.abs(c.grain-before[i][1]-c.grainRate*E.CONFIG.cityProductionPace*.25)<1e-9);assert(Math.abs(c.money-before[i][2]-c.moneyRate*E.CONFIG.moneyProductionPace*.25)<1e-9);});
});
console.log(`${passed} tests passed`);
