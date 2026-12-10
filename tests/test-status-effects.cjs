const assert=require('node:assert/strict'),E=require('../src/engine.js'),F=require('../src/effects.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.aiClock=0;s.rngState=1;for(const c of s.cities){c.rate=0;c.grainRate=0;}return s;}
function units(s){const a={id:'a1',owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:10000,hero:null,deputies:[],morale:100,moraleClock:0,injuryClock:0,injuryThreat:null,fighting:true},b={...a,id:'a2',owner:'wei',from:'xiangyang',to:'jiangling'};s.armies=[a,b];return [a,b];}
function put(s,u,type,d=100,source){assert(E.applyNamedStatus(s,u,type,d,source));}
function hit(s,a,b,roll=()=>1){return E.losses(s,a,b,0,0,roll).b;}
const raw=E.troopBaseDamage(10000)*E.modifiers().attack*(1-E.modifiers().reduction);
test('78 definitions, Chinese aliases, refresh and atomic invalid application',()=>{
 assert.equal(Object.keys(F.statusDefinitions).length,78);assert.equal(F.statusDefinition('错令'),F.statusDefinitions.misorder);const s=game(),[a]=units(s);put(s,a,'虚弱',10);put(s,a,'weakness',20);assert.equal(a.statuses.length,1);assert.equal(a.statuses[0].expiresAt,20);
 const before=JSON.stringify(s);assert(!E.applyNamedStatus(s,a,'未定义效果',10));assert(!E.applyNamedStatus(s,a,'poison',0));assert.equal(JSON.stringify(s),before);
 const flag=game(),[u]=units(flag);put(flag,u,'汉旗',30);assert.equal(u.statuses[0].type,'banner');assert.equal(u.statuses[0].negative,false,'汉旗为正面状态');
 assert.equal(F.statusDefinition('后发制人'),F.statusDefinitions.renCounterattack);
 assert.equal(F.statusDefinitions.renCounterattack.negative,false);
});
test('damage statuses and cowardice apply at their designated layers',()=>{
 for(const [type,mult] of [['panic',.9],['weakness',.8],['inspired',1.1],['berserk',1.3]]){const s=game(),[a,b]=units(s);put(s,a,type);assert.equal(hit(s,a,b),Math.round(raw*mult));}
 for(const [type,mult] of [['confusion',1.1],['vulnerable',1.2],['berserk',1.2],['flanked',1.2],['ironwall',.8]]){const s=game(),[a,b]=units(s);put(s,b,type);assert.equal(hit(s,a,b),Math.round(raw*mult));}
 const s=game(),[a,b]=units(s);a.morale=50;put(s,a,'cowardice');assert.equal(hit(s,a,b),Math.round(raw*.2));a.morale=106;assert.equal(hit(s,a,b),Math.round(raw*1.1));
});
test('disarm and stun produce zero attacks; root only stops movement',()=>{
 for(const type of ['disarm','stun']){const s=game(),[a,b]=units(s);put(s,a,type);assert.equal(hit(s,a,b),0);}
 for(const type of ['root','stun']){const s=game(),[a]=units(s);s.armies=[a];a.progress=.2;put(s,a,type);assert.equal(E.armyTravelTime(s,a),Infinity);E.tick(s,.25);assert.equal(a.progress,.2);}
 const s=game(),[a,b]=units(s);put(s,a,'root');assert(hit(s,a,b)>0);
});
test('silence blocks cooldown skills and trigger collection, not zero cooldown skills',()=>{
 const s=game(),c=E.city(s,'changan');put(s,c,'silence');assert.equal(E.skillAvailability(s,'cao','xietianzi').reason,'silenced');
 const before=JSON.stringify(s);assert.equal(E.castSkill(s,'cao','xietianzi','jiangling').ok,false);assert.equal(JSON.stringify(s),before);
 const registry=require('../src/skills.js').createRegistry([{id:'x',name:'x',hook:'damage',scope:'resident',cooldown:10,effects:[{kind:'modifier',stat:'damageDealt',operation:'percent',value:1}]}],{cao:['x']});
 assert.equal(E.skillEffects(s,c,'damage',{},registry).length,0);
});
test('poison and burning pulse on current troops, include final pulse and survive save reload',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=10000;put(s,c,'poison',2);
 E.tick(s,.75);assert.equal(c.troops,10000);E.tick(s,.25);assert.equal(c.troops,9800);
 const copy=E.validate(JSON.parse(JSON.stringify(s)));for(let i=0;i<4;i++){E.tick(s,.25);E.tick(copy,.25);}assert.deepEqual(copy,s);assert.equal(c.troops,9604);assert.equal(c.statuses.length,0);
 for(const [diff,rate] of [[-20,.008],[0,.008],[15,.02],[30,.032],[60,.032]]){
  const t=game(),[a,b]=units(t);a.hero='liu';b.hero='cao';Object.assign(t.heroes.find(h=>h.id==='liu'),{intelligence:70+diff,command:40,might:30});Object.assign(t.heroes.find(h=>h.id==='cao'),{intelligence:70,command:40,might:30});
  put(t,b,'burn',1,a);assert(Math.abs(b.statuses[0].burnRate-rate)<1e-9);t.armies=[b];b.progress=.1;E.tick(t,1);assert.equal(b.troops,10000*(1-rate));
 }
});
test('inspired gains morale, starvation drops it, panic and flanked alter loss rate',()=>{
 const s=game(),c=E.city(s,'jiangling');put(s,c,'inspired',5);for(let i=0;i<20;i++)E.tick(s,.25);assert.equal(c.morale,101);
 const t=game(),d=E.city(t,'jiangling');put(t,d,'starvation',3);for(let i=0;i<12;i++)E.tick(t,.25);assert.equal(d.morale,99);
 for(const [type,expected] of [['panic',98],['flanked',99]]){const u=game(),[a]=units(u);put(u,a,type);for(let i=0;i<12;i++)E.tick(u,.25);assert.equal(a.morale,expected);if(type==='flanked')assert.equal(a.moraleClock,.5);}
 const v=game(),city=E.city(v,'jiangling');put(v,city,'panic');E.changePublicSupport(v,city,-3);assert.equal(city.publicSupport,94);E.changePublicSupport(v,city,2);assert.equal(city.publicSupport,96);const recovery=E.publicSupportRate(v,city);E.tick(v,.25);assert(Math.abs(city.publicSupport-(96+recovery*.25))<1e-9);
});
test('pierce ignores defender reductions and preserves vulnerabilities',()=>{
 const s=game(),[a,b]=units(s);put(s,a,'pierce');put(s,b,'ironwall');put(s,b,'vulnerable');
 E.applyStatus(s,b,{id:'mixed',negative:false,expiresAt:10,modifiers:[{hook:'damage',stat:'damageTaken',operation:'percent',value:-.5},{hook:'damage',stat:'damageTaken',operation:'percent',value:.1}]});
 assert.equal(hit(s,a,b),Math.round(E.troopBaseDamage(10000)*E.modifiers().attack*1.1*1.2));
 const c=E.city(s,'xiangyang');assert.equal(E.losses(s,a,c,0,.9,()=>1).b,Math.round(E.troopBaseDamage(10000)*E.modifiers().attack));
});
test('ironwall halves siege wear and vulnerable modifies all troop losses',()=>{
 const s=game(),c=E.city(s,'xiangyang'),wear=E.siegeWear(s,c);put(s,c,'ironwall');assert.equal(E.siegeWear(s,c),wear*.5);
 const [a]=units(s);put(s,a,'ironwall');put(s,a,'vulnerable');E.dealTroopLoss(s,a,100);assert.equal(a.troops,9904);
});
test('double strike rolls once with no recursion and confusion can hit friendlies',()=>{
 const s=game(),[a,b]=units(s);put(s,a,'doubleStrike');let calls=0;assert.equal(hit(s,a,b,()=>{calls++;return 0;}),2*Math.round(raw));assert.equal(calls,1);
 const t=game(),[x,y]=units(t),friend={...x,id:'a3'};t.armies=[x,friend,y];put(t,x,'confusion');put(t,friend,'disarm');put(t,y,'disarm');E.tick(t,1);assert(friend.troops<10000);assert.equal(y.troops,10000);
});
test('chain shares once to nearby fighting allies and excludes remote troops',()=>{
 const s=game(),[a,b]=units(s),friend={...a,id:'a3'},remote={...a,id:'a4',progress:.1};s.armies=[a,b,friend,remote];put(s,a,'chain');put(s,friend,'chain');
 E.dealTroopLoss(s,a,100,b);assert.equal(a.troops,9900);assert.equal(friend.troops,9980);assert.equal(remote.troops,10000);
});
test('Longdan rejects all negative built-ins, named save metadata is validated',()=>{
 const s=game(),c=E.city(s,'yongan');for(const d of Object.values(F.statusDefinitions))if(d.negative)assert(!E.applyNamedStatus(s,c,d.id,10));put(s,c,'inspired');
 for(const change of [e=>e.type='unknown',e=>e.negative=true,e=>e.nextPulse=-1,e=>e.burnRate=.5,e=>e.modifiers.push({})]){const bad=JSON.parse(JSON.stringify(s));change(E.city(bad,'yongan').statuses[0]);assert.throws(()=>E.validate(bad));}
});
test('starvation acceleration changes timing, not just loss size',()=>{
 const s=game(),[a]=units(s);s.armies=[a];put(s,a,'panic');put(s,a,'starvation');for(let i=0;i<6;i++)E.tick(s,.25);assert.equal(a.morale,99);
});
test('siege confusion may attack another attacker while ironwall has no siege troop reduction',()=>{
 const s=game(),c=E.city(s,'xiangyang'),[a,b]=units(s);a.to=c.id;a.progress=1;b.owner='shu';b.from=a.from;b.to=c.id;b.progress=1;
 put(s,a,'confusion');put(s,b,'disarm');put(s,c,'disarm');s.rngState=100000; // first random > .5 chooses the other attacker
 E.tick(s,1);assert(b.troops<10000);assert.equal(c.troops,750);
 const t=game(),[x]=units(t),city=E.city(t,'xiangyang');x.progress=1;const before=E.losses(t,city,x,0,0,()=>1).b;put(t,x,'ironwall');assert.equal(E.losses(t,city,x,0,0,()=>1).b,before);
});
test('starvation fractional progress resumes and expired roots release movement',()=>{
 const s=game(),c=E.city(s,'jiangling');put(s,c,'starvation',6);for(let i=0;i<5;i++)E.tick(s,.25);
 const restored=E.validate(JSON.parse(JSON.stringify(s)));for(let i=0;i<7;i++){E.tick(s,.25);E.tick(restored,.25);}assert.deepEqual(s,restored);assert.equal(c.morale,99);
 const t=game(),[a]=units(t);t.armies=[a];a.progress=.2;put(t,a,'root',.5);E.tick(t,.25);assert.equal(a.progress,.2);E.tick(t,.25);assert(a.progress>.2);assert.equal(a.statuses.length,0);
});
console.log(`${passed} status effect tests passed`);
