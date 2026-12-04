const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=10000;}return s;}
function advance(s,seconds){for(let t=0;t<seconds;t+=.25){s.aiClock=0;E.tick(s,.25);}}
function army(s,to='xiangyang'){assert(E.send(s,'jiangling',to,.4));return s.armies.at(-1);}
function close(a,b){assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);}
test('camp stops movement, restores morale each six seconds and resumes with no marching grain cost',()=>{
 const s=game(),a=army(s);a.morale=80;advance(s,1);const progress=a.progress,grain=E.factionGrain(s,'shu');assert(E.setCamp(s,a.id,true));advance(s,5.75);close(a.progress,progress);close(a.morale,80);advance(s,.25);close(a.morale,81);close(E.factionGrain(s,'shu'),grain-a.troops*.003*6);assert(E.setCamp(s,a.id,false));advance(s,1);assert(a.progress>progress);close(a.morale,81);
});
test('camp cannot be commanded during combat, by enemies, or after game end',()=>{
 const s=game(),a=army(s);a.fighting=true;assert(!E.setCamp(s,a.id,true));a.fighting=false;a.owner='wei';assert(!E.setCamp(s,a.id,true));a.owner='shu';s.ended=true;assert(!E.setCamp(s,a.id,true));
});
test('camp morale caps at 100, does not reduce bonus morale and obeys intimidation',()=>{
 const s=game(),a=army(s);E.setCamp(s,a.id,true);a.morale=99.5;advance(s,6);close(a.morale,100);a.morale=110;advance(s,6);close(a.morale,110);E.applyNamedStatus(s,a,'intimidation',20);a.morale=80;advance(s,6);close(a.morale,80);
});
test('35 percent of actual loss becomes noncombat wounded, with no healing while marching',()=>{
 const s=game(),a=army(s),before=a.troops;E.dealTroopLoss(s,a,100);close(a.troops,before-100);close(a.wounded,35);advance(s,6);close(a.wounded,35);E.setCamp(s,a.id,true);advance(s,5.75);close(a.wounded,35);advance(s,.25);close(a.wounded,33.25);close(a.troops,before-98.25);
});
test('fractional wounds accumulate and last recovery cannot create soldiers',()=>{
 const s=game(),a=army(s);E.dealTroopLoss(s,a,1);E.dealTroopLoss(s,a,1);close(a.wounded,.7);const total=a.troops+a.wounded;E.setCamp(s,a.id,true);advance(s,6);close(a.wounded,0);close(a.troops,total);close(a.woundedClock,0);
});
test('peaceful garrisons recover wounded and passively regain morale, and dispatch leaves wounded behind',()=>{
 const s=game(),c=E.city(s,'jiangling');c.morale=80;E.dealTroopLoss(s,c,100);army(s);close(c.wounded,35);close(s.armies[0].wounded,0);advance(s,6);close(c.wounded,33.25);close(c.morale,81);
});
test('stationary camps are intercepted and recovery pauses throughout combat',()=>{
 const s=game(),a=army(s);a.progress=.5;a.morale=80;a.wounded=100;E.setCamp(s,a.id,true);assert(E.send(s,'xiangyang','jiangling',.4));const b=s.armies.at(-1);b.progress=.49;E.applyNamedStatus(s,a,'disarm',100);E.applyNamedStatus(s,b,'disarm',100);advance(s,2);assert(a.fighting&&b.fighting);close(a.progress,.5);const clock=a.woundedClock,campClock=a.campClock;advance(s,6);close(a.wounded,100);close(a.woundedClock,clock);close(a.campClock,campClock);assert(!E.setCamp(s,a.id,false));b.troops=0;advance(s,.5);assert(a.camped);close(a.progress,.5);
});
test('reinforcement transfers wounded, capture discards defenders and keeps attackers',()=>{
 const s=game(),a=army(s,'yongan'),c=E.city(s,'yongan');a.wounded=20;a.progress=1;c.wounded=30;c.troops=500;advance(s,.25);close(c.wounded,50);assert(!s.armies.includes(a));
 const t=game(),b=army(t),d=E.city(t,'xiangyang');b.wounded=25;b.progress=1;d.troops=0;d.wounded=90;advance(t,.25);assert.equal(d.owner,'shu');close(d.wounded,25);
});
test('sieges pause city wounded recovery, annihilation loses all wounded and overkill creates none',()=>{
 const s=game(),a=army(s),c=E.city(s,'xiangyang');a.progress=1;c.wounded=100;E.applyNamedStatus(s,a,'disarm',100);E.applyNamedStatus(s,c,'disarm',100);advance(s,6);close(c.wounded,100);close(c.woundedClock,0);a.wounded=100;E.dealTroopLoss(s,a,1e6);close(a.troops,0);close(a.wounded,0);advance(s,.25);assert(!s.armies.includes(a));
});
test('shields create no wounded and deferred loss converts only when actually paid',()=>{
 const s=game(),a=army(s);E.applyNamedStatus(s,a,'fortify',30);E.dealTroopLoss(s,a,10);close(a.wounded,0);a.statuses=[];E.applyNamedStatus(s,a,'endurance',2);E.dealTroopLoss(s,a,100);close(a.wounded,24.5);advance(s,7);close(a.wounded,35);
});
test('legacy migration fills only missing values, new saves validate and resume partial clocks',()=>{
 const s=game(),a=army(s);a.wounded=100;a.morale=80;E.setCamp(s,a.id,true);advance(s,3);const copy=E.validate(JSON.parse(JSON.stringify(s)));advance(s,3);advance(copy,3);assert.deepEqual(copy,s);
 const old=game(),b=army(old);old.version=13;for(const u of [...old.cities,...old.armies]){delete u.wounded;delete u.woundedClock;}delete b.camped;delete b.campClock;E.validate(old);assert.equal(old.version,E.CONFIG.version);close(b.wounded,0);assert.equal(b.camped,false);assert.deepEqual(E.validate(JSON.parse(JSON.stringify(old))),old);
 for(const [key,value] of [['wounded',undefined],['wounded',-1],['wounded',Infinity],['woundedClock',6],['campClock',-1],['camped','yes']]){const bad=JSON.parse(JSON.stringify(s));bad.armies[0][key]=value;assert.throws(()=>E.validate(bad));bad.version=13;if(value!==undefined)assert.throws(()=>E.validate(bad));}
});
test('UI renders wounded and camp actions, toggles state and disables combat orders',()=>{
 const {createHarness}=require('./test-world-map.cjs'),{get,storage}=createHarness(true),s=game(),a=army(s);a.wounded=35;
 storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();assert(get('city-panel').innerHTML.includes('伤兵'));assert(get('camp-controls'));get('camp-controls').onclick({target:{dataset:{camp:a.id}}});get('save').onclick();assert(JSON.parse(storage.get('sanguo-demo-v1')).armies[0].camped);assert(get('army-list').innerHTML.includes('继续行军'));get('camp-controls').onclick({target:{dataset:{camp:a.id}}});get('save').onclick();assert(!JSON.parse(storage.get('sanguo-demo-v1')).armies[0].camped);
 a.fighting=true;storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();assert(get('army-list').innerHTML.includes(`data-camp="${a.id}" disabled`));
});
function jiufaWoundedArmy(to='yangping',wounded=100){
 const {engineExposing}=require('./jiufa-fixtures.cjs'),X=engineExposing('aiOperations');
 const s=X.createMapGame({mapId:'jiufa',player:'shu',rngState:17}),c=X.city(s,'chencang');
 Object.assign(c,{troops:1000,grain:8000,money:3000});
 s.research.wei.completed.push('drillground','barracks','infirmary','wellfields','terraces','jf_wei_yongliang_farming','jf_wei_guanzhong_infirmaries');
 assert(X.send(s,c.id,to,.4));
 const a=s.armies.at(-1);
 Object.assign(a,{progress:.25,wounded});
 return {s,c,a,X,review:()=>X.aiOperations.aiMaintainFieldCamps(s,'wei')};
}
test('Jiufa AI camps through the tick loop, heals with shared supply and resumes after recovery',()=>{
 const {s,c,a,X}=jiufaWoundedArmy();
 s.aiClock=8.9;X.tick(s,.25);
 assert(a.camped,'AI round enters a safe supplied camp');
 const progress=a.progress,grain=c.grain,grainRate=c.grainRate;
 c.grainRate=0;
 for(let t=0;t<6;t+=.25){s.aiClock=0;X.tick(s,.25);}
 close(a.progress,progress);
 close(a.wounded,91);
 assert(c.grain<grain);
 c.grainRate=grainRate;
 const loaded=X.validate(JSON.parse(JSON.stringify(s))),b=loaded.armies.find(row=>row.id===a.id);
 assert(b.camped,'AI camp survives save and load');
 b.wounded=12;loaded.aiClock=8.9;X.tick(loaded,.25);assert(!b.camped);
 X.tick(loaded,.25);assert(b.progress>progress);
});
test('Jiufa troops bypass field rest when a safe city is near, supplies are low or an assault is gathering',()=>{
 const nearby=jiufaWoundedArmy('mei');
 nearby.X.city(nearby.s,'mei').troops=0;
 nearby.a.progress=.9;nearby.review();assert(!nearby.a.camped);
 const low=jiufaWoundedArmy();
 low.c.grain=0;low.review();assert(!low.a.camped);
 low.c.grain=8000;low.review();assert(low.a.camped);
 low.c.grain=0;low.review();assert(!low.a.camped);
 const rally=jiufaWoundedArmy();
 rally.a.operation={target:'yangping',rally:'chencang',phase:'gather',startedAt:rally.s.time};
 rally.review();assert(!rally.a.camped);
 const minor=jiufaWoundedArmy('yangping',20);
 minor.review();assert(!minor.a.camped);
});
test('Jiufa AI lifts its camp when enemy troops approach',()=>{
 const {s,a,X,review}=jiufaWoundedArmy();
 review();assert(a.camped);
 const enemy=X.city(s,'yangping');
 Object.assign(enemy,{grain:8000,money:5000,troops:1000});
 assert(X.send(s,'yangping','chencang',.3));
 s.armies.at(-1).progress=.74;
 review();assert(!a.camped);
});
test('Jiufa AI treats same-owner coup armies as hostile when deciding field rest',()=>{
 const {s,a,review}=jiufaWoundedArmy();
 const rebel={...structuredClone(a),id:'test-coup',from:a.to,to:a.from,progress:.74,jiufaCoupWave:0,wounded:0};
 s.armies.push(rebel);review();assert(!a.camped,'nearby coup army blocks starting rest');
 s.armies.pop();review();assert(a.camped,'safe troops may still rest');
 s.armies.push(rebel);review();assert(!a.camped,'an approaching coup army ends rest');
});
console.log(`${passed} camp/wounded tests passed`);
