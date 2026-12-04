const assert=require('node:assert/strict'),E=require('../src/engine.js'),F=require('../src/effects.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;}return s;}
function army(id,owner='shu'){return {id,owner,from:'jiangling',to:'xiangyang',progress:.5,troops:400,hero:null,deputies:[],morale:100,moraleClock:0,wounded:0,woundedClock:0,cavalry:0,archers:0,shields:0,whiteHorse:0,woundedWhiteHorse:0,woundedCavalry:0,woundedArchers:0,woundedShields:0,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,flyingBears:0,woundedFlyingBears:0,imperialGuards:0,woundedImperialGuards:0,xiliangCavalry:0,woundedXiliangCavalry:0,bingzhouVeterans:0,woundedBingzhouVeterans:0,yellowFollowers:0,woundedYellowFollowers:0,injuryClock:0,injuryThreat:null,camped:false,campClock:0,fighting:true,overflowReturn:false};}
function pair(s){const a=army('a1'),b=army('a2','wei');b.from='xiangyang';b.to='jiangling';s.armies=[a,b];return [a,b];}
function put(s,u,id,d=100,source=null,options){assert(E.applyNamedStatus(s,u,id,d,source,options),id);}
function step(s,t){for(let left=t;left>1e-9;left-=.25){s.aiClock=0;E.tick(s,Math.min(.25,left));}}
function effect(u,id){return u.statuses.find(e=>e.type===id);}
function hit(s,a,b){return E.losses(s,a,b,0,0,()=>1).b;}
test('aliases and invalid requests are safe for every public catalogue name',()=>{
 for(const def of Object.values(F.statusDefinitions))assert.equal(F.statusDefinition(def.name),def);
 const s=game(),[a]=pair(s),before=JSON.stringify(s);
 for(const name of ['constructor','__proto__','unknown',null,{}])assert.equal(E.applyNamedStatus(s,a,name,5),false);
 assert.equal(E.applyNamedStatus(s,null,'burn',5),false);assert.equal(E.applyNamedStatus(s,{},'fortify',5),false);
 assert.equal(E.applyNamedStatus(s,a,'taunt',5),false);assert.equal(E.applyNamedStatus(s,a,'levy',5),false);
 assert.equal(JSON.stringify(s),before);
});
test('shield absorbs direct damage, ignores poison, refreshes to the greater amount, survives movement',()=>{
 const s=game(),[a]=pair(s);s.armies=[a];a.fighting=false;put(s,a,'shield');assert.equal(effect(a,'shield').shield,80);
 E.dealTroopLoss(s,a,30);assert.equal(a.troops,400);assert.equal(effect(a,'shield').shield,50);
 put(s,a,'poison',1);step(s,1);assert.equal(a.troops,392);assert.equal(effect(a,'shield').shield,50);assert(a.progress>.5);
 put(s,a,'shield');assert.equal(effect(a,'shield').shield,78.4);E.dealTroopLoss(s,a,100);assert(Math.abs(a.troops-370.4)<1e-8);assert(!E.hasStatus(s,a,'shield'));
});
test('shield break strips twenty percent before absorbing a normal attack, without wounded',()=>{
 const s=game(),[a,b]=pair(s);put(s,a,'shieldBreak');put(s,b,'shield');put(s,b,'disarm');const expected=80*.8-hit(s,a,b);step(s,1);
 assert.equal(b.troops,400);assert.equal(b.wounded,0);assert.equal(effect(b,'shield').shield,expected);
});
test('slow and reckless compose with terrain and retain vulnerability during combat',()=>{
 const s=game(),[a,b]=pair(s),time=E.armyTravelTime(s,a);put(s,a,'slow');put(s,a,'reckless');assert(Math.abs(E.armyTravelTime(s,a)-time/.7/1.25)<1e-8);
 b.troops=1000;const plain=hit(s,b,a);a.statuses=[];assert(plain>hit(s,b,a));assert(E.setCamp({...s,armies:[{...a,fighting:false}]},'a1',true));
});
test('resolve halves direct and natural morale loss but not intimidation',()=>{
 const s=game(),[a,b]=pair(s);put(s,a,'resolve');assert.equal(E.changeMorale(s,a,-4),-2);put(s,a,'disarm');put(s,b,'disarm');step(s,6);assert.equal(a.morale,97);
 a.morale=110;put(s,a,'intimidation');assert.equal(a.morale,90);
});
test('levy scales city recruitment and money only and obeys caps',()=>{
 const s=game(),c=E.city(s,'jiangling');c.rate=1;c.moneyRate=1;c.troops=100;const r=E.recruitmentRate(s,c),m=E.moneyProduction(s,c);put(s,c,'levy');assert.equal(E.recruitmentRate(s,c),r*1.3);assert.equal(E.moneyProduction(s,c),m*.8);c.publicSupport=0;assert.equal(E.recruitmentRate(s,c),0);
});
test('recuperate heals extra ordinary soldiers while preserving wounded specialties and capacity',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=100;c.wounded=10;c.woundedArchers=5;put(s,c,'recuperate');assert.equal(E.healWounded(s,c,10),12);assert.equal(c.troops,112);assert.equal(c.archers,5);assert.equal(c.wounded,0);
 c.troops=E.cityCapacity(c)-1;c.wounded=10;assert.equal(E.healWounded(s,c,10),1);assert.equal(c.troops,E.cityCapacity(c));assert(c.wounded>9);
});
test('recuperate and fatigue scale natural treatment; healing works in battle and heal block stops both',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=100;c.wounded=100;put(s,c,'recuperate');step(s,4.75);assert.equal(c.wounded,100);step(s,.25);assert.equal(c.wounded,95);assert.equal(c.troops,106);
 const t=game(),[a,b]=pair(t);put(t,a,'disarm');put(t,b,'disarm');a.wounded=100;put(t,a,'healing');put(t,a,'fatigue');step(t,5);assert.equal(a.wounded,100);step(t,5);assert.equal(a.wounded,90);put(t,a,'healBlock');step(t,10);assert.equal(a.wounded,90);assert.equal(E.healWounded(t,a,90),0);
});
test('surrender recovers wounded from twenty percent of each normal attack, follows every healing rule and never invents troops',()=>{
 const s=game(),[a,b]=pair(s);put(s,b,'disarm');put(s,a,'acceptSurrender');a.wounded=100;const dealt=hit(s,a,b);step(s,1);assert(Math.abs(a.troops-400-dealt*.2)<1e-8);assert(Math.abs(a.wounded-(100-dealt*.2))<1e-8);
 const copy=E.validate(JSON.parse(JSON.stringify(s)));step(s,2);step(copy,2);assert.deepEqual(s,copy);
 const t=game(),[x,y]=pair(t);put(t,y,'disarm');put(t,x,'acceptSurrender');put(t,x,'recuperate');x.wounded=100;const doubled=hit(t,x,y);step(t,1);assert(Math.abs(x.troops-400-doubled*.2*1.2)<1e-8);assert(Math.abs(x.wounded-(100-doubled*.2))<1e-8);
 const u=game(),[m,n]=pair(u);put(u,n,'disarm');put(u,m,'acceptSurrender');put(u,m,'healBlock');m.wounded=100;step(u,1);assert.equal(m.troops,400);assert.equal(m.wounded,100);
 const v=game(),[p,q]=pair(v);put(v,q,'disarm');put(v,p,'acceptSurrender');step(v,1);assert.equal(p.troops,400);assert.equal(p.wounded,0);
 const w=game(),[k,l]=pair(w);put(w,l,'disarm');put(w,k,'acceptSurrender');put(w,k,'isolation');k.wounded=100;const self=hit(w,k,l);step(w,1);assert(Math.abs(k.troops-400-self*.2)<1e-8);
 const z=game(),c=E.city(z,'jiangling');c.troops=E.cityCapacity(c)-1;c.wounded=200;const foe=army('a9','wei');foe.from='xiangyang';foe.to='jiangling';foe.progress=1;z.armies=[foe];put(z,c,'acceptSurrender');put(z,foe,'disarm');step(z,1);assert.equal(c.troops,E.cityCapacity(c));assert(c.wounded<200);
});
test('fatigue halves camp and regroup morale recovery',()=>{
 const s=game(),[a]=pair(s);s.armies=[a];a.fighting=false;a.camped=true;a.morale=50;put(s,a,'fatigue');step(s,6);assert.equal(a.morale,50);step(s,6);assert.equal(a.morale,51);
 const t=game(),c=E.city(t,'jiangling');c.morale=50;put(t,c,'fatigue');put(t,c,'regroup');step(t,6);assert.equal(c.morale,51);step(t,1);assert.equal(c.morale,53);
});
test('discern removes one random negative with persisted forty second cooldown',()=>{
 const s=game(),c=E.city(s,'jiangling');put(s,c,'panic');put(s,c,'weakness');put(s,c,'discern');step(s,.25);assert.equal(c.statuses.filter(e=>e.negative).length,1);const ready=effect(c,'discern').readyAt;put(s,c,'discern');assert.equal(effect(c,'discern').readyAt,ready);const copy=E.validate(JSON.parse(JSON.stringify(s)));step(s,40);step(copy,40);assert.deepEqual(s,copy);assert.equal(c.statuses.filter(e=>e.negative).length,0);
});
test('counter scheme reflects to nearest enemy on same road once; no enemy cleanses',()=>{
 const s=game(),[a,b]=pair(s),c=army('a3','wei');c.progress=.9;s.armies.push(c);put(s,a,'counterScheme');put(s,b,'counterScheme');assert.equal(E.applyNamedStatus(s,a,'poison',10,c),false);assert(E.hasStatus(s,b,'poison'));assert(!E.hasStatus(s,a,'poison'));assert(!E.hasStatus(s,c,'poison'));
 s.armies=[a];assert.equal(E.applyNamedStatus(s,a,'weakness',10),false);assert(!E.hasStatus(s,a,'weakness'));
});
test('isolation disables deputy attributes, ally effects, healing, morale and cover while retaining self effects',()=>{
 const s=game(),[a,b]=pair(s),friend=army('a3');s.armies.push(friend);a.hero='liu';a.deputies=['guan'];Object.assign(s.heroes.find(h=>h.id==='liu'),{command:80,might:10,intelligence:80});s.heroes.find(h=>h.id==='guan').might=100;
 assert.equal(E.armyCombatStats(s,a).might,90);put(s,a,'inspired',100,friend);put(s,friend,'cover');put(s,a,'isolation');assert.equal(E.armyCombatStats(s,a).might,10);assert(!E.hasStatus(s,a,'inspired'));assert(!E.applyNamedStatus(s,a,'shield',5,friend));assert.equal(E.changeMorale(s,a,10,friend),0);a.wounded=10;assert.equal(E.healWounded(s,a,10,friend),0);E.dealTroopLoss(s,a,100,b);assert.equal(a.troops,300);assert.equal(friend.troops,400);put(s,a,'shield',5,a);assert(E.hasStatus(s,a,'shield'));
});
test('see through ignores only target self buffs and preserves ally buffs and real state',()=>{
 const s=game(),[a,b]=pair(s),friend=army('a3','wei');s.armies.push(friend);put(s,b,'ironwall');const reduced=hit(s,a,b);put(s,a,'seeThrough');assert(hit(s,a,b)>reduced);assert(E.hasStatus(s,b,'ironwall'));
 b.statuses=[];put(s,b,'ironwall',100,friend);assert.equal(hit(s,a,b),reduced);
 b.statuses=[];put(s,b,'shield');put(s,b,'endurance');put(s,b,'disarm');const shield=effect(b,'shield').shield;step(s,1);assert(b.troops<400);assert.equal(effect(b,'shield').shield,shield);assert(!b.deferredLoss);
});
test('fervor builds to five, refreshes without reset, clears on target change and five idle seconds',()=>{
 const s=game(),[a,b]=pair(s);put(s,a,'fervor');put(s,b,'disarm');step(s,5);assert.equal(effect(a,'fervor').stacks,5);put(s,a,'fervor');assert.equal(effect(a,'fervor').stacks,5);
 b.id='a3';step(s,1);assert.equal(effect(a,'fervor').stacks,1);s.armies=[a];a.camped=true;step(s,5);assert.equal(effect(a,'fervor').stacks,0);
});
test('charge up accrues to thirty percent without attacks, refresh preserves it, then consumes once',()=>{
 const s=game(),[a,b]=pair(s);s.armies=[a];a.camped=true;a.fighting=false;put(s,a,'chargeUp');step(s,15);assert.equal(effect(a,'chargeUp').idle,15);put(s,a,'chargeUp');assert.equal(effect(a,'chargeUp').idle,15);s.armies.push(b);put(s,b,'disarm');const expected=hit(s,a,b);step(s,1);assert.equal(400-b.troops,expected);assert.equal(effect(a,'chargeUp').idle,0);
});
test('retaliation uses actual damage and never recurses or relays through chain or cover',()=>{
 const s=game(),[a,b]=pair(s),friend=army('a3');s.armies.push(friend);put(s,friend,'cover');put(s,friend,'disarm');put(s,a,'retaliate');put(s,a,'chain');put(s,b,'retaliate');put(s,b,'disarm');const expected=hit(s,a,b)*.15;step(s,1);assert(Math.abs(400-a.troops-expected)<1e-8);assert.equal(friend.troops,400);
});
test('battle spirit triggers for an enemy defeat in the same battle once per five seconds',()=>{
 const s=game(),[a,b]=pair(s),c=army('a3','wei');c.progress=.5;s.armies.push(c);put(s,a,'battleSpirit');a.morale=80;E.dealTroopLoss(s,b,1000,a);assert.equal(a.morale,83);E.dealTroopLoss(s,c,1000,a);assert.equal(a.morale,83);assert.equal(effect(a,'battleSpirit').readyAt,5);
});
test('taunt overrides field lock, newest source wins and disappears when source leaves',()=>{
 const s=game(),[a,b]=pair(s),c=army('a3');s.armies.push(c);put(s,a,'disarm');put(s,b,'disarm');put(s,c,'disarm');put(s,b,'taunt',100,a);step(s,.25);assert.equal(b.fieldTarget,a.id);put(s,b,'taunt',100,c);step(s,.25);assert.equal(b.fieldTarget,c.id);s.armies=s.armies.filter(x=>x!==c);step(s,.25);assert(!E.hasStatus(s,b,'taunt'));
});
test('stealth hides enemies but preserves interception and reveals upon siege',()=>{
 const s=game(),[a,b]=pair(s);put(s,b,'stealth');assert(!E.isArmyVisible(s,b,'shu'));assert(E.isArmyVisible(s,b,'wei'));step(s,1);assert(b.fighting);assert(E.hasStatus(s,b,'stealth'));s.armies=[b];b.progress=1;b.fighting=false;step(s,1);assert(!E.hasStatus(s,b,'stealth'));assert(E.isArmyVisible(s,b,'shu'));
});
test('yellow heaven boosts field damage only above 300 and accelerates siege once',()=>{
 const s=game(),[a,b]=pair(s);a.troops=300;const plain=hit(s,a,b);put(s,a,'yellowHeaven');assert.equal(hit(s,a,b),plain);a.troops=400;const stronger=hit(s,a,b);a.statuses=[];assert(stronger>hit(s,a,b));
 function siege(buff){const t=game(),a=army('a1');a.progress=1;a.fighting=false;t.armies=[a];const c=E.city(t,'xiangyang'),d=c.durability;put(t,a,'disarm');if(buff)put(t,a,'yellowHeaven');step(t,1);return [d-c.durability,100-c.publicSupport];}
 const x=siege(false),y=siege(true);assert(Math.abs(y[0]-x[0]*1.5)<1e-8);assert(Math.abs(y[1]-x[1]*1.5)<1e-8);
});
test('council requires resident caster, reserves one living army even after shield depletion and preserves grants on departure',()=>{
 const s=game(),[a,b]=pair(s),c=army('a3');s.armies.push(c);assert(E.applyCouncilStatus(s,'liu',a,'shield',30));E.dealTroopLoss(s,a,80);assert(!E.applyCouncilStatus(s,'liu',c,'shield',30));assert(E.applyCouncilStatus(s,'liu',a,'inspired',30));const h=s.heroes.find(h=>h.id==='liu');h.city=null;assert(E.hasStatus(s,a,'inspired'));assert(!E.applyCouncilStatus(s,'liu',a,'shield',30));h.city='jiangling';a.troops=0;assert(E.applyCouncilStatus(s,'liu',c,'shield',30));
});
test('new memories resume exactly and invalid saves cannot refill or bypass counters',()=>{
 const s=game(),[a,b]=pair(s);put(s,a,'fervor');put(s,a,'shield');put(s,a,'chargeUp');put(s,b,'disarm');step(s,2);const copy=E.validate(JSON.parse(JSON.stringify(s)));step(s,2);step(copy,2);assert.deepEqual(s,copy);
 for(const patch of [{stacks:6},{stacks:-1},{idle:NaN},{targetId:17},{sourceHeroId:'missing'},{shield:-1}]){const t=game(),c=E.city(t,'jiangling');put(t,c,'fervor');Object.assign(c.statuses[0],patch);assert.throws(()=>E.validate(t));}
});
test('isolation never repays suppressed pulses, while council departure does not suppress them',()=>{
 const s=game(),[a]=pair(s),friend=army('a3');s.armies=[a,friend];a.fighting=friend.fighting=false;a.camped=friend.camped=true;
 put(s,a,'inspired',100,friend);put(s,a,'isolation',9);step(s,8);assert.equal(a.morale,100);step(s,1);assert.equal(a.morale,100);step(s,3);assert.equal(a.morale,101);
 const t=game(),[b]=pair(t);t.armies=[b];b.camped=true;b.fighting=false;assert(E.applyCouncilStatus(t,'liu',b,'inspired',100));const h=t.heroes.find(h=>h.id==='liu');h.city=null;step(t,8);h.city='jiangling';step(t,1);assert.equal(b.morale,102);step(t,3);assert.equal(b.morale,103);
});
test('simultaneous shielded and see-through attacks attribute retaliation only to real damage',()=>{
 const s=game(),[a,b]=pair(s),c=army('a3');s.armies.push(c);put(s,b,'shield');put(s,b,'retaliate',100,E.city(s,'xiangyang'));put(s,b,'disarm');put(s,c,'seeThrough');step(s,1);assert.equal(a.troops,400);assert(c.troops<400);assert(b.troops<400);assert(effect(b,'shield').shield>0);
 const t=game(),[x,y]=pair(t);put(t,x,'seeThrough');put(t,y,'retaliate');put(t,y,'disarm');step(t,1);assert(x.troops<400); // Counterattack does not change the original attack's value.
});
test('council locks and all new mandatory memory fields are strictly validated and round-trip',()=>{
 const s=game();assert(E.send(s,'jiangling','xiangyang',.5));const a=s.armies[0];assert(E.applyCouncilStatus(s,'liu',a,'shield',30));assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
 for(const [type,key] of [['shield','shield'],['shield','shieldUntil'],['chargeUp','idle'],['fervor','stacks'],['battleSpirit','readyAt'],['taunt','targetId']]){const t=game(),[a,b]=pair(t);put(t,a,type,30,type==='taunt'?b:null);delete effect(a,type)[key];assert.throws(()=>E.validate(t));}
 const bad=game();bad.heroes[0].councilArmy={};assert.throws(()=>E.validate(bad));
});
test('momentum is army-only, speeds the march and opens one twenty second damage window',()=>{
 const s=game(),[a,b]=pair(s);a.troops=1000;b.troops=1000;
 assert(!E.applyNamedStatus(s,E.city(s,'jiangling'),'momentum',100));
 const base=E.armyTravelTime(s,a);
 put(s,a,'momentum');
 assert(Math.abs(E.armyTravelTime(s,a)-base/1.3)<1e-8);
 const raw=E.troopBaseDamage(a.troops)*E.modifiers().attack*(1-E.modifiers().reduction);
 assert.equal(hit(s,a,b),Math.round(raw));
 step(s,.25);
 const until=effect(a,'momentum').damageUntil;
 assert.equal(until,s.time+20);
 assert.equal(hit(s,a,b),Math.round(raw*1.25));
 put(s,a,'momentum');
 assert.equal(effect(a,'momentum').damageUntil,until);
 assert(Math.abs(E.armyTravelTime(s,a)-base/1.3)<1e-8);
 const before=b.troops;E.dealTroopLoss(s,b,100,a);assert.equal(before-b.troops,125);
 assert.deepEqual(E.validate(JSON.parse(JSON.stringify(s))),s);
 s.time=until+1;
 assert.equal(hit(s,a,b),Math.round(raw));
 step(s,.25);
 assert.equal(effect(a,'momentum').damageUntil,until);
 assert.equal(hit(s,a,b),Math.round(raw));
});
test('momentum opens its window when a siege begins',()=>{
 const s=game(),a=army('a1');a.progress=1;a.fighting=false;s.armies=[a];
 put(s,a,'momentum');step(s,.25);
 assert.equal(effect(a,'momentum').damageUntil,s.time+20);
});
test('momentum boosts attributed poison ticks only while its caster army is alive',()=>{
 const s=game(),[a,b]=pair(s);a.troops=1000;b.troops=1000;
 const h=s.heroes.find(h=>h.id==='zhuge');h.city=null;h.army=a.id;a.hero='zhuge';
 put(s,a,'momentum');step(s,.25);put(s,a,'disarm');put(s,b,'disarm');
 put(s,b,'poison',5,a,{activeSkill:{heroId:'zhuge',skillId:'zhuge.jingtianweidi'}});
 const before=b.troops;step(s,1);assert(Math.abs(before-b.troops-before*.02*1.25)<1e-8);
 const t=game(),[x,y]=pair(t);x.troops=1000;y.troops=1000;
 put(t,x,'momentum');step(t,.25);put(t,x,'disarm');put(t,y,'disarm');
 put(t,y,'poison',5,x,{activeSkill:{heroId:'zhuge',skillId:'zhuge.jingtianweidi'}});
 const y0=y.troops;step(t,1);assert(Math.abs(y0-y.troops-y0*.02)<1e-8);
});
test('momentum windows reject invalid saved timestamps',()=>{
 const t=game(),[x]=pair(t);put(t,x,'momentum');effect(x,'momentum').damageUntil=NaN;assert.throws(()=>E.validate(t));
 const u=game(),[y]=pair(u);put(u,y,'momentum');effect(y,'momentum').damageUntil=-1;assert.throws(()=>E.validate(u));
});
console.log(`${passed} effect catalogue tests passed`);
