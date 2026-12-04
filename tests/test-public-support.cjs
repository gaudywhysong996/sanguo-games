const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`),test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
function setup(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=4000;}const c=E.city(s,'xiangyang');c.publicSupport=50;c.maxDurability=100;c.durability=25;c.troops=4000;for(const h of s.heroes)h.politics=0;E.send(s,'jiangling',c.id,.4,'');s.armies[0].progress=1;return {s,c,a:s.armies[0]};}
test('siege always lowers support and does not stack with damaged walls',()=>{for(const wall of [100,50,49,40,25,0]){const {s,c}=setup();c.durability=wall;near(E.publicSupportRate(s,c),-.4);E.tick(s,.25);near(c.publicSupport,49.9);}});
test('peaceful damaged walls drain support until half durability and panic doubles this loss',()=>{for(const [wall,rate] of [[100,.1],[50,.1],[49,-.01],[40,-.1],[25,-.25],[0,-.5]]){const {s,c}=setup();s.armies=[];c.durability=wall;near(E.publicSupportRate(s,c),rate);E.tick(s,.25);near(c.publicSupport,50+rate*.25);}const {s,c}=setup();s.armies=[];E.applyNamedStatus(s,c,'panic',10);near(E.publicSupportRate(s,c),-.5);E.tick(s,.25);near(c.publicSupport,49.875);});
test('many armies do not multiply loss and panic doubles decline exactly once',()=>{const {s,c,a}=setup();s.armies.push({...a,id:'a99',deputies:[]});near(E.publicSupportRate(s,c),-.4);E.applyNamedStatus(s,c,'panic',10);near(E.publicSupportRate(s,c),-.8);E.tick(s,.25);near(c.publicSupport,49.8);});
test('peaceful recovery uses highest resident politics, caps at 110 and does not require governor',()=>{for(const [politics,rate] of [[0,.1],[55,.1275],[75,.1375],[79.9,.13995],[80,.14],[80.1,.1402],[90,.16],[100,.18],[110,.2],[150,.2]]){const {s,c}=setup();s.armies=[];c.durability=50;c.governor=null;s.heroes.find(h=>h.city===c.id).politics=politics;near(E.publicSupportRate(s,c),rate);E.tick(s,.25);near(c.publicSupport,50+rate*.25);}});
test('in-transit and allied troops do not prevent recovery, and support stays in bounds',()=>{const {s,c,a}=setup();c.durability=50;a.progress=.2;near(E.publicSupportRate(s,c),.1);a.progress=1;s.alliances.push(['shu','wei']);near(E.publicSupportRate(s,c),.1);s.armies=[];c.publicSupport=99.99;E.tick(s,.25);near(c.publicSupport,100);const t=setup();t.c.publicSupport=.01;t.c.durability=0;E.tick(t.s,.25);near(t.c.publicSupport,0);});
test('partial-step arrival only charges actual siege time and captures reduce support',()=>{const {s,c,a}=setup();a.progress=1-.125/E.armyTravelTime(s,a);E.tick(s,.25);near(c.publicSupport,50-.25*.125-.4*.125);const t=setup();t.c.troops=0;E.tick(t.s,.25);assert.equal(t.c.owner,'shu');near(t.c.publicSupport,40);});
test('save reload continues changes without replenishing support and ended games stop',()=>{const {s,c}=setup();E.tick(s,.25);const loaded=E.validate(JSON.parse(JSON.stringify(s)));E.tick(s,.25);E.tick(loaded,.25);near(E.city(loaded,c.id).publicSupport,c.publicSupport);s.ended=true;const before=c.publicSupport;E.tick(s,1);near(c.publicSupport,before);});
test('production uses fractional linear support with exact 20 and 80 boundaries',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E),c=E.city(s,'jiangling');s.heroes.find(h=>h.id==='liu').city=null;c.troops=100;c.grain=4000;c.rate=2;c.grainRate=4;c.governor=null;
 for(const [support,factor] of [[0,0],[19.999,0],[20,.2],[30,19/60],[50,.55],[50.5,.55+.5*.7/60],[79.999,.9-.001*.7/60],[80,1],[100,1]]){
  c.publicSupport=support;near(E.publicSupportProductionFactor(c),factor);near(E.recruitmentRate(s,c),2*E.CONFIG.recruitmentPace*E.CONFIG.cityProductionPace*factor);near(E.grainProduction(s,c),4*E.CONFIG.cityProductionPace*factor);
 }
 const pass=s.cities.find(E.isPass);pass.publicSupport=50;near(E.recruitmentRate(s,pass),0);near(E.grainProduction(s,pass),0);
});
test('support reduces base before politics and additive skills, followed by occupation and siege',()=>{
 const {s,c}=setup();c.troops=100;c.rate=2;c.grainRate=4;c.recoveryUntil=45;
 const h=s.heroes.find(h=>h.city===c.id);h.politics=110;c.governor=h.id;
 E.applyStatus(s,c,{id:'production-test',negative:false,expiresAt:10,modifiers:[{hook:'production',stat:'recruitment',operation:'add',value:2},{hook:'production',stat:'grainProduction',operation:'add',value:3}]});
 near(E.recruitmentRate(s,c),(2*E.CONFIG.recruitmentPace*E.CONFIG.cityProductionPace*.55*1.3+2)*.4*.5);near(E.grainProduction(s,c),(4*E.CONFIG.cityProductionPace*.55*1.5+3)*.4*.5);
 c.publicSupport=19.999;near(E.recruitmentRate(s,c),0);near(E.grainProduction(s,c),0);
});
test('low support stops actual production without removing stock and survives reload',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E),c=E.city(s,'jiangling');c.troops=100;c.grain=4000;c.publicSupport=10;
 E.tick(s,.25);near(c.troops,100);near(c.grain,4000);
 const loaded=E.validate(JSON.parse(JSON.stringify(s))),copy=E.city(loaded,c.id);near(copy.publicSupport,c.publicSupport);near(E.recruitmentRate(loaded,copy),0);
 c.publicSupport=20;const recruit=E.recruitmentRate(s,c),grain=E.grainProduction(s,c);E.tick(s,.25);near(c.troops,100+recruit*.25);near(c.grain,4000+grain*.25);
});
test('capture deducts a fixed ten once, clamps at zero and is not waived by Liu Bei or amplified by panic',()=>{
 for(const initial of [5,20,80,100]){
  const s=require('./testing-fixtures.cjs').fundedGame(E);for(const city of s.cities){city.rate=0;city.grainRate=0;city.grain=4000;}
  const c=E.city(s,'xiangyang');c.troops=0;c.publicSupport=initial;E.applyNamedStatus(s,c,'panic',10);
  assert(E.send(s,'jiangling',c.id,.4,'liu'));assert(E.send(s,'jiangling',c.id,.4,''));s.armies.forEach(a=>a.progress=1);E.tick(s,.25);
  near(c.publicSupport,Math.max(0,initial-10));near(c.recoveryUntil,s.time);
  const copy=E.validate(JSON.parse(JSON.stringify(s)));near(E.city(copy,c.id).publicSupport,c.publicSupport);
 }
});
console.log(`${passed} public support tests passed`);
