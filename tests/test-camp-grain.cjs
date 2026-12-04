const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=12;for(const c of s.cities){c.rate=0;c.grainRate=0;c.governor=null;c.grain=10000;}return s;}
function army(s,to='xiangyang'){assert(E.send(s,'jiangling',to,.4));const a=s.armies.at(-1);a.troops=400;a.wounded=100;a.morale=80;assert(E.setCamp(s,a.id,true));return a;}
function advance(s,seconds){for(let t=0;t<seconds;t+=.25){s.aiClock=0;E.tick(s,.25);}}
test('500 total soldiers consume 90 per minute, including wounded after healing',()=>{
 const s=game(),a=army(s),c=E.city(s,'jiangling'),before=c.grain;close(E.campGrainRate(a),1.5);advance(s,60);close(before-c.grain,90);close(a.troops+a.wounded,500);assert(a.wounded<100);close(a.morale,90);close(E.campGrainRate(a),1.5);
});
test('nearest supply uses actual road position and geographic distances in both layouts',()=>{
 for(const scenario of ['passes','classic']){
 const s=game();s.scenario=scenario;if(scenario==='classic')s.cities=s.cities.filter(c=>c.id!=='wuguan');
 const ids=s.cities.map(c=>c.id),d=new Map(ids.map(id=>[id,new Map(ids.map(j=>[j,id===j?0:Infinity]))]));
 for(const [x,y] of E.roadsFor(s)){d.get(x).set(y,E.roadDistance(x,y));d.get(y).set(x,E.roadDistance(x,y));}
 for(const k of ids)for(const i of ids)for(const j of ids)d.get(i).set(j,Math.min(d.get(i).get(j),d.get(i).get(k)+d.get(k).get(j)));
 for(const [from,to] of E.roadsFor(s))for(const progress of [.1,.5,.9]){
 const a={from,to,progress,owner:'shu'},len=E.roadDistance(from,to);
 const distances=c=>Math.min(len*progress+d.get(from).get(c.id),len*(1-progress)+d.get(to).get(c.id));
 const expected=s.cities.filter(c=>c.owner==='shu').sort((a,b)=>distances(a)-distances(b)||a.id.localeCompare(b.id))[0];
 assert.equal(E.campSupplyCity(s,a).id,expected.id);
 }
 for(const c of s.cities){c.x=1;c.y=1;}assert.equal(E.campSupplyCity(s,{from:'jiangling',to:'yongan',progress:.9,owner:'shu'}).id,'yongan');
 }
});
test('ownership changes switch supply; allies cannot supply and absence stops recovery',()=>{
 const s=game(),a=army(s,'yongan');a.progress=.9;assert.equal(E.campSupplyCity(s,a).id,'yongan');E.city(s,'yongan').owner='wei';s.alliances=[['shu','wei']];assert.notEqual(E.campSupplyCity(s,a).owner,'wei');
 for(const c of s.cities)c.owner='wei';assert.equal(E.campSupplyCity(s,a),null);advance(s,6);close(a.morale,80);close(a.wounded,100);close(a.campClock,0);
});
test('empty closest stock never drains a more distant city and no starvation penalty is added',()=>{
 const s=game(),a=army(s),c=E.city(s,'jiangling');c.grain=0;const other=E.city(s,'yongan'),before=other.grain;advance(s,6);close(other.grain,before);close(a.morale,80);close(a.troops,400);close(a.wounded,100);close(a.woundedClock,0);
});
test('shared grain is proportional, independent of army ordering and stops at zero',()=>{
 function run(reverse){const s=game(),a=army(s),b=army(s);b.troops=200;b.wounded=50;E.city(s,'jiangling').grain=2.25*3;if(reverse)s.armies.reverse();advance(s,6);close(E.city(s,'jiangling').grain,0);close(a.campClock,3);close(b.campClock,3);close(a.woundedClock,3);close(b.woundedClock,3);return [a.campClock,b.campClock];}
 assert.deepEqual(run(false),run(true));
});
test('ongoing production supplies both camps proportionally and saves preserve fractional progress',()=>{
 const s=game(),a=army(s),b=army(s),c=E.city(s,'jiangling');c.grain=0;c.grainRate=1.5;advance(s,6);close(a.campClock,2.25);close(b.campClock,2.25);close(a.woundedClock,2.25);close(c.grain,0);const loaded=E.validate(JSON.parse(JSON.stringify(s)));advance(s,11);advance(loaded,11);assert.deepEqual(s,loaded);close(a.morale,81);close(a.wounded,95);close(b.wounded,95);
});
test('full health and morale still cost grain, marching and combat stop camp consumption',()=>{
 const s=game(),a=army(s),c=E.city(s,'jiangling');a.troops=500;a.wounded=0;a.morale=100;const before=c.grain;advance(s,6);close(before-c.grain,9);E.setCamp(s,a.id,false);const grain=c.grain;advance(s,1);close(c.grain,grain);
 E.setCamp(s,a.id,true);assert(E.send(s,'xiangyang','jiangling',.4));const b=s.armies.at(-1);b.progress=1-a.progress;E.applyNamedStatus(s,a,'disarm',100);E.applyNamedStatus(s,b,'disarm',100);advance(s,6);assert(a.fighting);close(c.grain,grain);
});
test('peaceful city recovery remains free, passes can supply from their existing stock',()=>{
 const s=game(),c=E.city(s,'jiangling');c.wounded=100;const before=c.grain;advance(s,6);close(c.wounded,95);close(c.grain,before);
 const a={from:'wuguan',to:'wan',progress:.1,owner:'wei',troops:500,wounded:0};assert.equal(E.campSupplyCity(s,a).id,'wuguan');
});
test('camp controls show source, cost, shortage and saves remain usable',()=>{
 const {createHarness}=require('./test-world-map.cjs'),{get,storage}=createHarness(true),s=game(),a=army(s);E.city(s,'jiangling').grain=0;storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();const text=get('army-list').innerHTML;assert(text.includes('供粮：江陵'));assert(text.includes('1.5粮/秒'));assert(text.includes('缺粮'));assert.equal(E.validate(JSON.parse(JSON.stringify(s))).version,E.CONFIG.version);
});
console.log(`${passed} camp grain tests passed`);
