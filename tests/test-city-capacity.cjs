const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=123;for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=4000;}return s;}
function step(s,dt=.25){s.aiClock=0;E.tick(s,dt);}
function send(s,hero=null,deputies=[]){assert(E.send(s,'jiangling','yongan',.4,hero,deputies));return s.armies.at(-1);}
test('city scale sets recruitment 1000/1200/1400 and capacity 1500/1800/2100',()=>{
 const s=game();for(const [id,recruit,capacity] of [['yongan',1000,1500],['jiangxia',1200,1800],['jiangling',1400,2100],['wuguan',0,1200]]){const c=E.city(s,id);assert.equal(E.cityRecruitLimit(c),recruit);assert.equal(E.cityCapacity(c),capacity);}
});
test('recruitment clamps exactly at both size and grain limits without spending grain',()=>{
 const s=game(),c=E.city(s,'yongan');c.governor=null;c.troops=999.9;c.rate=10;step(s);close(c.troops,1000);close(c.grain,4000);close(E.recruitmentRate(s,c),0);
 c.troops=399.9;c.grain=800;step(s);close(c.troops,400);close(c.grain,800);step(s);close(c.troops,400);c.grain=810;step(s);close(c.troops,401.875);c.grain=100;step(s);close(c.troops,401.875);
});
test('new production can unlock recruitment and arrival stops it above the automatic limit',()=>{
 const s=game(),c=E.city(s,'yongan');c.governor=null;c.troops=500;c.grain=1000;c.grainRate=4;c.rate=10;step(s);close(c.troops,500.375);c.troops=1100;close(E.recruitmentRate(s,c),0);step(s);close(c.troops,1100);
});
test('partial overflow keeps main and deputy officers in destination and returns only excess',()=>{
 const s=game(),target=E.city(s,'yongan'),source=E.city(s,'jiangling');assert(E.recruit(s,'guan','jiangling'));target.troops=1400;target.morale=100;const a=send(s,'liu',['guan']),total=a.troops;a.morale=60;a.wounded=20;a.progress=1;const grain=source.grain;step(s);
 close(target.troops,1500);close(target.morale,(1400*100+100*60)/1500);close(target.wounded,20);close(target.grain,4240);close(a.troops,total-100);assert(a.overflowReturn);assert.equal(a.from,'yongan');assert.equal(a.to,'jiangling');close(a.progress,0);assert.equal(a.hero,null);assert.deepEqual(a.deputies,[]);close(a.wounded,0);close(source.grain,grain);
 for(const id of ['liu','guan']){const h=s.heroes.find(h=>h.id===id);assert.equal(h.city,'yongan');assert.equal(h.army,null);}assert.equal(target.governor,'zhao');assert.doesNotThrow(()=>E.validate(s));
});
test('full destination returns all soldiers but retains officers; original morale unchanged',()=>{
 const s=game(),c=E.city(s,'yongan');c.troops=1500;c.morale=100;const a=send(s,'liu'),n=a.troops;a.progress=1;step(s);close(a.troops,n);close(c.troops,1500);close(c.morale,100);close(c.grain,4000);
 assert.equal(s.heroes.find(h=>h.id==='liu').city,'yongan');assert(a.overflowReturn);
});
test('return to a full source disappears without affecting troops, morale, wounds or debts',()=>{
 const s=game(),c=E.city(s,'yongan'),home=E.city(s,'jiangling');c.troops=1500;const a=send(s);a.progress=1;step(s);home.troops=2100;home.morale=73;home.wounded=10;const before=JSON.parse(JSON.stringify(home));a.progress=1;a.wounded=20;a.deferredLoss=[{amount:10,paid:0,start:s.time+100,end:s.time+105}];step(s);assert(!s.armies.includes(a));const after=JSON.parse(JSON.stringify(home));delete before.moraleRecoveryClock;delete after.moraleRecoveryClock;assert.deepEqual(after,before);
});
test('return accepts only free capacity and never bounces again',()=>{
 const s=game(),c=E.city(s,'yongan'),home=E.city(s,'jiangling');c.troops=1500;const a=send(s);a.progress=1;step(s);home.troops=2050;home.morale=100;const grain=home.grain;a.morale=60;a.progress=1;step(s);close(home.troops,2100);close(home.grain,grain+100);close(home.morale,(2050*100+50*60)/2100);assert(!s.armies.includes(a));
});
test('multiple reinforcements share remaining capacity, preserving all officers',()=>{
 const s=game(),c=E.city(s,'yongan');c.troops=1400;const a=send(s,'liu'),b=send(s);a.progress=b.progress=1;const n=a.troops+b.troops;step(s);close(c.troops,1500);close(s.armies.reduce((n,a)=>n+a.troops,0),n-100);assert(s.armies.every(a=>a.overflowReturn&&a.hero===null));
});
test('wounded recovery pauses at capacity and never overshoots remaining space',()=>{
 const s=game(),c=E.city(s,'yongan');c.troops=1500;c.wounded=100;c.woundedClock=5.75;step(s);close(c.woundedClock,5.75);close(c.wounded,100);c.troops=1499;step(s);close(c.troops,1500);close(c.wounded,99);close(c.woundedClock,0);
});
test('occupation of a city also respects capacity for oversized legacy armies',()=>{
 const s=game(),c=E.city(s,'xiangyang');assert(E.send(s,'jiangling',c.id,.4,'liu'));const a=s.armies[0];a.troops=2300;a.progress=1;c.troops=0;step(s);close(c.troops,2100);close(c.grain,7000);close(a.troops,200);assert(a.overflowReturn);assert.equal(a.to,'jiangling');assert.equal(s.heroes.find(h=>h.id==='liu').city,c.id);
});
test('deferred losses divide proportionally and follow excess back instead of duplicating',()=>{
 const s=game(),c=E.city(s,'yongan');c.troops=1400;const a=send(s);a.troops=400;a.deferredLoss=[{amount:40,paid:0,start:100,end:105}];a.progress=1;step(s);close(c.deferredLoss[0].amount,10);close(c.deferredLoss[0].paid,0);close(a.deferredLoss[0].amount,30);close(a.deferredLoss[0].paid,0);assert.doesNotThrow(()=>E.validate(s));
});
test('overflow returns persist through reload, v14 migrates once and oversized old garrisons survive',()=>{
 const s=game(),c=E.city(s,'yongan');c.troops=1500;const a=send(s);a.progress=1;step(s);const copy=E.validate(JSON.parse(JSON.stringify(s)));step(s);step(copy);assert.deepEqual(copy,s);
 const old=game(),b=send(old);old.version=14;delete b.overflowReturn;E.city(old,'yongan').troops=5000;E.validate(old);assert.equal(old.version,E.CONFIG.version);assert.equal(b.overflowReturn,false);step(old);close(E.city(old,'yongan').troops,5000);
 for(const value of [undefined,'true',1]){const bad=JSON.parse(JSON.stringify(s));bad.armies[0].overflowReturn=value;assert.throws(()=>E.validate(bad));}
 const bad=game(),d=send(bad,'liu');d.overflowReturn=true;assert.throws(()=>E.validate(bad));
});
test('UI shows both city limits, grain stop reason and overflow return status',()=>{
 const {createHarness}=require('./test-world-map.cjs'),{get,storage}=createHarness(true),s=game();E.city(s,'jiangling').grain=0;storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});const html=get('city-panel').innerHTML;assert(html.includes('1,050 / 2100'));assert(html.includes('自动征兵上限'));assert(html.includes('粮草限制'));
 const t=game();E.city(t,'yongan').troops=1500;const a=send(t);a.progress=1;step(t);storage.set('sanguo-demo-v1',JSON.stringify(t));get('load').onclick();assert(get('army-list').innerHTML.includes('返程'));
});
test('arrival grants twice accepted soldiers and wounded, once only including captures and reloads',()=>{
 for(const target of ['yongan','xiangyang','wuguan']){
  const s=game(),c=E.city(s,target);c.troops=0;c.wounded=17;
  const from=target==='wuguan'?'changan':'jiangling';
  assert(E.send(s,from,target,.4,''));const a=s.armies.at(-1);a.troops=300.5;a.wounded=99.5;a.progress=1;
  const grain=c.grain;step(s);close(c.grain,grain+800);assert(!s.armies.includes(a));
  const copy=E.validate(JSON.parse(JSON.stringify(s)));step(copy);close(E.city(copy,target).grain,grain+800);
 }
});
test('grain capacity follows automatic recruitment limit and production fills only available room',()=>{
 const s=game();for(const [id,limit] of [['yongan',5000],['jiangxia',6000],['jiangling',7000],['wuguan',12000]])close(E.cityGrainCapacity(E.city(s,id)),limit);
 const c=E.city(s,'yongan');c.grain=4999.9;c.grainRate=10;c.governor=null;step(s);close(c.grain,5000);close(E.grainProduction(s,c),0);
 c.grain-=1;assert(E.grainProduction(s,c)>0);step(s);close(c.grain,5000);
});
test('reinforcements and captures cap added grain without losing accepted troops or wounded',()=>{
 for(const target of ['yongan','xiangyang']){const s=game(),c=E.city(s,target);c.troops=0;c.grain=E.cityGrainCapacity(c)-10;assert(E.send(s,'jiangling',target,.4,''));const a=s.armies.at(-1);a.progress=1;a.wounded=20;const troops=a.troops;step(s);close(c.grain,E.cityGrainCapacity(c));close(c.troops,troops);close(c.wounded,20);}
});
test('over-cap save stocks survive validation and ticks but cannot gain more grain',()=>{
 const s=game(),c=E.city(s,'yongan');c.grain=20000;c.grainRate=10;c.troops=0;E.validate(s);step(s);close(c.grain,20000);close(E.grainProduction(s,c),0);
 const a=send(s);a.progress=1;step(s);close(c.grain,20000);const copy=E.validate(JSON.parse(JSON.stringify(s)));close(E.city(copy,c.id).grain,20000);
});
console.log(`${passed} city capacity tests passed`);
