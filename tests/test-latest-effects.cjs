const assert=require('node:assert/strict'),E=require('../src/engine');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.rate=0;c.grainRate=0;}return s;}
function pair(s){const a={id:'a1',owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:1000,hero:null,deputies:[],morale:100,moraleClock:0,overflowReturn:false,cavalry:0,archers:0,shields:0,whiteHorse:0,woundedWhiteHorse:0,woundedCavalry:0,woundedArchers:0,woundedShields:0,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,flyingBears:0,woundedFlyingBears:0,imperialGuards:0,woundedImperialGuards:0,xiliangCavalry:0,woundedXiliangCavalry:0,bingzhouVeterans:0,woundedBingzhouVeterans:0,yellowFollowers:0,woundedYellowFollowers:0,wounded:0,woundedClock:0,camped:false,campClock:0,injuryClock:0,injuryThreat:null,fighting:true},b={...a,id:'a2',owner:'wei',from:'xiangyang',to:'jiangling'};s.armies=[a,b];return [a,b];}
function put(s,u,id,d=100){assert(E.applyNamedStatus(s,u,id,d));}
function advance(s,t){for(let i=0;i<t*4;i++){s.aiClock=0;E.tick(s,.25);}}
test('endurance delays thirty percent, settles raw over five seconds and resumes saves',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=1000;put(s,c,'endurance',2);E.dealTroopLoss(s,c,100);assert.equal(c.troops,930);assert.equal(c.deferredLoss[0].amount,30);advance(s,2);assert.equal(c.troops,930);put(s,c,'insightGuard');advance(s,1);assert.equal(c.troops,924);const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,4);advance(copy,4);assert.deepEqual(s,copy);assert(Math.abs(c.troops+c.wounded-935)<1e-8);assert(c.troops>900);assert(!c.deferredLoss);
 const bad=require('./testing-fixtures.cjs').fundedGame(E);E.city(bad,'jiangling').deferredLoss=[{amount:10,paid:11,start:0,end:5}];assert.throws(()=>E.validate(bad));
});
test('refreshing endurance postpones unpaid debt without erasing it or compounding reductions',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=1000;put(s,c,'endurance',2);E.dealTroopLoss(s,c,100);advance(s,1);put(s,c,'endurance',5);assert.equal(c.deferredLoss[0].start,6);advance(s,5);assert(Math.abs(c.troops+c.wounded-954.5)<1e-8);advance(s,5);assert(Math.abs(c.troops+c.wounded-935)<1e-8);assert(c.troops>900);
});
test('last stand restores two morale per second for ten seconds and buffs only first six',()=>{
 const s=game(),[a,b]=pair(s);s.armies=[];const c=E.city(s,'jiangling');c.morale=80;put(s,c,'lastStand',100);assert.equal(c.statuses.find(e=>e.type==='lastStand').expiresAt,10);advance(s,10);assert.equal(c.morale,101);
 s.armies=[a,b];s.time=0;const before=E.losses(s,a,b,0,0,()=>1).b;put(s,a,'lastStand');const m=E.modifiers();assert.equal(E.losses(s,a,b,0,0,()=>1).b,Math.round(E.troopBaseDamage(a.troops)*m.attack*(1-m.reduction)*1.15));s.time=6;assert.equal(E.losses(s,a,b,0,0,()=>1).b,before);
});
test('strip armor halves only command reduction and dull weapons skips alternating attacks',()=>{
 const s=game(),[a,b]=pair(s);b.hero='cao';const m=E.modifiers(E.armyCombatStats(s,b)),att=E.modifiers();put(s,b,'stripArmor');assert.equal(E.losses(s,a,b,0,.3,()=>1).b,Math.round(E.troopBaseDamage(a.troops)*att.attack*(1-m.reduction*.5)*(1-.3))); // default intelligence has no penetration
 b.hero=null;put(s,b,'disarm');put(s,a,'dullWeapons');advance(s,1);const first=b.troops;assert(first<1000);advance(s,1);assert.equal(b.troops,first);put(s,a,'dullWeapons');advance(s,1);assert(b.troops<first);const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,1);advance(copy,1);assert.deepEqual(copy,s);
});
test('cover protects all colocated friends once and never loops between protectors',()=>{
 const s=game(),[a,b]=pair(s),c={...a,id:'a3'},d={...a,id:'a4'};s.armies.push(c,d);put(s,c,'cover');put(s,d,'cover');E.dealTroopLoss(s,a,100);assert.equal(a.troops,920);assert.equal(c.troops,980);assert.equal(d.troops,1000);
 E.dealTroopLoss(s,c,100);assert.equal(c.troops,900);assert.equal(c.wounded,35);assert.equal(d.troops,980);assert.equal(a.troops,920);
 c.progress=.2;d.progress=.2;E.dealTroopLoss(s,a,100);assert.equal(a.troops,820);
 const city=E.city(s,'jiangling');city.troops=1000;c.progress=1;c.to=city.id;c.from='yongan';E.dealTroopLoss(s,city,100);assert.equal(city.troops,920);assert.equal(c.troops,880);
});
test('unpaid endurance damage follows returning troops into the garrison',()=>{
 const s=game();assert(E.send(s,'jiangling','yongan',.4,'liu'));const a=s.armies[0],c=E.city(s,'yongan');put(s,a,'endurance',2);E.dealTroopLoss(s,a,100);a.progress=1;advance(s,.25);assert.equal(s.armies.length,0);assert.equal(c.deferredLoss[0].amount,30);const total=c.troops+c.wounded;advance(s,6.75);assert(Math.abs(c.troops+c.wounded-(total-30*.65))<1e-8);assert(!c.deferredLoss);
});
console.log(`${passed} latest effect tests passed`);
