const assert=require('node:assert/strict'),E=require('../src/engine.js'),W=require('../src/world-map.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.rate=0;c.grainRate=0;}return s;}
function army(id,owner,from='jiangling',to='xiangyang',progress=.5){return {id,owner,from,to,progress,troops:10000,hero:null,deputies:[],morale:100,moraleClock:0,overflowReturn:false,cavalry:0,archers:0,shields:0,whiteHorse:0,woundedWhiteHorse:0,woundedCavalry:0,woundedArchers:0,woundedShields:0,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,flyingBears:0,woundedFlyingBears:0,imperialGuards:0,woundedImperialGuards:0,xiliangCavalry:0,woundedXiliangCavalry:0,bingzhouVeterans:0,woundedBingzhouVeterans:0,yellowFollowers:0,woundedYellowFollowers:0,wounded:0,woundedClock:0,camped:false,campClock:0,injuryClock:0,injuryThreat:null,fighting:false};}
function pair(s,from,to){const a=army('a1','shu',from,to),b=army('a2','wei',to,from);s.armies=[a,b];return [a,b];}
function put(s,u,id,duration=100){assert(E.applyNamedStatus(s,u,id,duration));}
function advance(s,seconds){for(let n=0;n<Math.round(seconds*4);n++){s.aiClock=0;E.tick(s,.25);}}
function raw(s,a,b){return E.losses(s,a,b,0,0,()=>1).b;}
test('intimidation caps at ninety, blocks recovery and expires; insight is consumed once',()=>{
 const s=game(),c=E.city(s,'jiangling');c.morale=110;put(s,c,'威慑',6);assert.equal(c.morale,90);put(s,c,'inspired',10);advance(s,5);assert.equal(c.morale,90);assert.equal(E.changeMorale(s,c,5),0);E.changeMorale(s,c,-2);assert.equal(c.morale,88);advance(s,1);assert.equal(E.changeMorale(s,c,2),2);
 put(s,c,'insight',100);assert.equal(c.statuses.find(e=>e.type==='insight').expiresAt,s.time+100);assert(!E.applyNamedStatus(s,c,'panic',10));assert(!E.hasStatus(s,c,'insight'));assert(!E.hasStatus(s,c,'panic'));put(s,c,'panic');
 const d=E.city(s,'yongan');d.morale=110;assert(!E.applyNamedStatus(s,d,'intimidation',10));assert.equal(d.morale,110);
});
test('insight grants five seconds of damage reduction and saves remaining duration',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=1000;put(s,c,'insight',30);advance(s,11);assert(E.hasStatus(s,c,'insight'));
 assert(!E.applyNamedStatus(s,c,'poison',10));assert(E.hasStatus(s,c,'insightGuard'));assert(!E.hasStatus(s,c,'insight'));assert(!E.hasStatus(s,c,'poison'));
 E.dealTroopLoss(s,c,100);assert.equal(c.troops,920);
 const enemy=army('a1','wei');s.armies=[enemy];const withGuard=raw(s,enemy,c);const guard=c.statuses.find(e=>e.type==='insightGuard');c.statuses=[];const withoutGuard=raw(s,enemy,c);c.statuses=[guard];assert(withGuard<withoutGuard);
 put(s,enemy,'pierce');const pierced=raw(s,enemy,c);c.statuses=[];assert.equal(raw(s,enemy,c),pierced);c.statuses=[guard];s.armies=[];
 advance(s,2);const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,2.75);advance(copy,2.75);assert.deepEqual(s,copy);assert(E.hasStatus(s,c,'insightGuard'));
 advance(s,.25);assert(!E.hasStatus(s,c,'insightGuard'));E.dealTroopLoss(s,c,100);assert.equal(c.troops,820);
});
test('formation break removes only normal deputy boost and restores it on expiry',()=>{
 const s=game(),[a]=pair(s,'jiangling','xiangyang');a.hero='liu';a.deputies=['guan'];Object.assign(s.heroes.find(h=>h.id==='liu'),{command:70,might:20,intelligence:85});s.heroes.find(h=>h.id==='guan').might=100;
 assert.equal(E.armyCombatStats(s,a).might,90);put(s,a,'breakFormation',2);assert.equal(E.armyCombatStats(s,a).might,20);assert.equal(E.armyCombatStats(s,a).intelligence,85);s.time=2;assert.equal(E.armyCombatStats(s,a).might,90);
});
test('water combat removes only water damage and light march halves ground penalty',()=>{
 for(const [from,to] of [['shangyong','xiangyang'],['chai','lujiang'],['changan','wuguan'],['jiangling','xiangyang']]){
  const s=game(),[a,b]=pair(s,from,to),t=W.travel(from,to),base=E.armyTravelTime(s,a),ground=W.terrainTypes[t.terrainId];put(s,a,'lightMarch');assert(Math.abs(E.armyTravelTime(s,a)-base*ground.speed/((1+ground.speed)/2))<1e-8);
  put(s,a,'waterCombat');const mods=E.modifiers();assert.equal(raw(s,a,b),Math.round(E.troopBaseDamage(a.troops)*mods.attack*(1-mods.reduction)*ground.damage));
 }
});
test('hold terrain requires two hostile selectors and covers mountain and gorge',()=>{
 for(const [from,to,works] of [['changan','wuguan',true],['hanzhong','changan',true],['jiangling','xiangyang',false]]){
  const s=game(),[a,b]=pair(s,from,to),c={...a,id:'a3'};s.armies.push(c);a.fighting=c.fighting=true;a.fieldTarget=c.fieldTarget=b.id;const plain=raw(s,a,b);put(s,b,'holdTerrain');const defended=raw(s,a,b);assert(works?defended<plain:defended===plain);c.fieldTarget=null;assert.equal(raw(s,a,b),plain);
 }
});
test('mountain ambush triggers once per field battle and not on plains',()=>{
 for(const [from,to,works] of [['changan','wuguan',true],['hanzhong','changan',true],['jiangling','xiangyang',false]]){
  const s=game(),[a,b]=pair(s,from,to);put(s,a,'mountainAmbush');put(s,b,'disarm');const baseline=raw(s,a,b);advance(s,1);assert.equal(a.effectBattle.ambushUsed,works);assert.equal(E.hasStatus(s,b,'panic'),works);const m=E.modifiers();const expected=Math.round(E.troopBaseDamage(a.troops)*m.attack*(1-m.reduction)*W.travel(from,to).damageFactor*(works?1.4*E.CONFIG.criticalDamageMultiplier:1));assert.equal(10000-b.troops,expected);
  const expiry=b.statuses?.find(e=>e.type==='panic')?.expiresAt;advance(s,1);assert.equal(b.statuses?.find(e=>e.type==='panic')?.expiresAt,expiry);
  const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,1);advance(copy,1);assert.deepEqual(copy,s);
 }
});
test('intercept deals thirty percent might once and consumes its status',()=>{
 const s=game(),[a,b]=pair(s,'jiangling','xiangyang');put(s,a,'intercept');put(s,b,'disarm');advance(s,.25);assert.equal(b.troops,10000-30*.3);assert(!E.hasStatus(s,a,'intercept'));const after=b.troops;advance(s,.25);assert.equal(b.troops,after);
 const c=army('a3','wei','xiangyang','jiangling');putAfter();function putAfter(){s.armies.push(c);put(s,c,'disarm');}advance(s,.25);assert.equal(c.troops,10000);assert.equal(b.troops,after);assert.deepEqual(a.effectBattle.intercepted,['a2','a3']);
 const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,.25);advance(copy,.25);assert.deepEqual(copy,s);
});
test('regroup waits five idle seconds, heals two per second, stops in combat and respects intimidation',()=>{
 const s=game(),c=E.city(s,'jiangling');c.morale=80;put(s,c,'regroup');advance(s,5);assert.equal(c.morale,81);advance(s,1);assert.equal(c.morale,83);put(s,c,'intimidation',2);advance(s,1);assert.equal(c.morale,83);advance(s,1);assert.equal(c.morale,85);c.morale=99;advance(s,1);assert.equal(c.morale,100);
 const t=game(),[a,b]=pair(t,'jiangling','xiangyang');a.morale=80;put(t,a,'regroup');put(t,a,'disarm');put(t,b,'disarm');advance(t,7);assert(a.morale<=80);assert.equal(a.statuses.find(e=>e.type==='regroup').idle,0);
});
test('morale stealing uses a three second cooldown, survives refresh and cannot steal zero morale',()=>{
 const s=game(),[a,b]=pair(s,'jiangling','xiangyang');a.morale=80;b.morale=100;put(s,a,'stealMorale');put(s,b,'disarm');advance(s,1);assert.equal(a.morale,81);assert.equal(b.morale,99);put(s,a,'stealMorale');advance(s,2);assert.equal(a.morale,80);advance(s,1);assert.equal(a.morale,81);assert.equal(b.morale,97);
 b.morale=0;advance(s,3);assert.equal(a.morale,80);assert.equal(b.morale,0);
});
test('fortify grants fifteen percent shield immediately and refresh does not refill',()=>{
 const s=game(),c=E.city(s,'jiangling');c.troops=1000;put(s,c,'fortify',100);let e=c.statuses.find(e=>e.type==='fortify');assert.equal(e.shield,150);E.dealTroopLoss(s,c,100);assert.equal(c.troops,1000);assert.equal(e.shield,50);put(s,c,'fortify');e=c.statuses.find(e=>e.type==='fortify');assert.equal(e.shield,50);E.dealTroopLoss(s,c,100);assert.equal(c.troops,950);advance(s,3);assert.equal(e.shield,0);
 const copy=E.validate(JSON.parse(JSON.stringify(s)));assert.equal(E.city(copy,c.id).statuses.find(e=>e.type==='fortify').shield,0);
});
test('fortify reduces normal attacks ten percent, survives twenty seconds and ends on movement',()=>{
 const s=game(),[a,b]=pair(s,'jiangling','xiangyang');put(s,b,'fortify',30);const m=E.modifiers();assert.equal(raw(s,a,b),Math.round(E.troopBaseDamage(a.troops)*m.attack*(1-m.reduction)*.9));put(s,a,'pierce');assert.equal(raw(s,a,b),Math.round(E.troopBaseDamage(a.troops)*m.attack));
 s.armies=[b];advance(s,.25);assert(!E.hasStatus(s,b,'fortify'));
 const t=game(),c=E.city(t,'jiangling');put(t,c,'fortify',30);advance(t,21);assert(c.statuses.find(e=>e.type==='fortify').shield>0);const copy=E.validate(JSON.parse(JSON.stringify(t)));advance(t,9);advance(copy,9);assert.deepEqual(t,copy);assert(!E.hasStatus(t,c,'fortify'));
});
test('burn stores destroys one percent every three siege seconds including final pulse',()=>{
 const s=game(),c=E.city(s,'xiangyang'),a=army('a1','shu','jiangling','xiangyang',1);s.armies=[a];c.grain=1000;put(s,a,'burnStores',100);put(s,a,'disarm');put(s,c,'disarm');assert.equal(a.statuses.find(e=>e.type==='burnStores').expiresAt,12);advance(s,2.75);assert.equal(c.grain,1000);advance(s,.25);assert.equal(c.grain,990);advance(s,9);assert(Math.abs(c.grain-1000*.99**4)<1e-8);assert.equal(c.troops,750);
});
test('new effect clocks and battle memory reject malformed saves',()=>{
 const s=game(),c=E.city(s,'jiangling');put(s,c,'regroup');advance(s,5.25);const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,.75);advance(copy,.75);assert.deepEqual(s,copy);
 for(const [key,value] of [['idle',-1],['recovery',1],['shield',NaN],['fortified','yes']]){const bad=JSON.parse(JSON.stringify(s));E.city(bad,c.id).statuses[0][key]=value;assert.throws(()=>E.validate(bad));}
});
console.log(`${passed} extra effect tests passed`);
