const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const copy=x=>JSON.parse(JSON.stringify(x));
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(){
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;
  const original=s.heroes.find(h=>h.id==='liu');s.heroes.push({...copy(original),id:'s_lvbu'});
  const a={id:'lvbu_army',owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:1000,wounded:100,hero:'s_lvbu',deputies:[],morale:100,moraleClock:0,injuryClock:0,injuryThreat:null,fighting:true,fieldTarget:'enemy'};
  const b={...copy(a),id:'enemy',owner:'wei',from:'xiangyang',to:'jiangling',hero:null,fieldTarget:'lvbu_army'};s.armies=[a,b];return {s,a,b};
}
function seeds(chance){let low,high;for(let i=1;!low||!high;i++){const roll=((Math.imul(1664525,i)+1013904223)>>>0)/4294967296;if(roll<chance&&!low)low=i;if(roll>=chance&&!high)high=i;}return {low,high};}
test('mark stacks, refresh, cooldown and consumption',()=>{
 const {s,a,b}=fixture();assert(E.applyYuanmenMark(s,b,a));assert.equal(E.yuanmenStacks(s,b,a),1);assert(!E.applyYuanmenMark(s,b,a));
 for(let i=0;i<9;i++){s.time+=2;assert(E.applyYuanmenMark(s,b,a));}assert.equal(E.yuanmenStacks(s,b,a),8);assert.equal(b.statuses.find(x=>x.type==='yuanmen').expiresAt,s.time+15);
 assert.equal(E.consumeYuanmen(s,b,a,3),3);assert.equal(E.yuanmenStacks(s,b,a),5);assert.equal(E.consumeYuanmen(s,b,a,99),5);assert.equal(E.yuanmenStacks(s,b,a),0);
});
test('counter scheme blocks and consumes the application opportunity',()=>{
 const {s,a,b}=fixture();assert(E.applyNamedStatus(s,b,'counterScheme',10));assert(!E.applyYuanmenMark(s,b,a));assert.equal(E.yuanmenStacks(s,b,a),0);assert(!a.statuses?.some(x=>x.type==='yuanmen'));
 b.statuses=[];assert(!E.applyYuanmenMark(s,b,a));s.time+=2;assert(E.applyYuanmenMark(s,b,a));
});
test('immunity and insight block the mark',()=>{
 const {s,a,b}=fixture(),zhao=s.heroes.find(h=>h.id==='zhao');assert(zhao);zhao.owner=b.owner;zhao.city=null;zhao.army=b.id;b.hero='zhao';
 assert(!E.applyYuanmenMark(s,b,a));assert.equal(E.yuanmenStacks(s,b),0);b.hero=null;s.time+=2;
 assert(E.applyNamedStatus(s,b,'insight',10));assert(!E.applyYuanmenMark(s,b,a));assert.equal(E.yuanmenStacks(s,b),0);assert(!E.hasStatus(s,b,'insight'));
});
test('healing and shield are independently suppressed only when useful',()=>{
 const {s,a,b}=fixture(),{low,high}=seeds(.15);assert(E.applyYuanmenMark(s,b,a));
 s.rngState=low;assert.equal(E.healWounded(s,b,20),0);assert.equal(b.wounded,100);
 s.rngState=high;assert.equal(E.healWounded(s,b,20),20);assert.equal(b.wounded,80);
 s.rngState=low;assert(!E.applyNamedStatus(s,b,'shield',10,b,{shieldAmount:120}));assert(!E.hasStatus(s,b,'shield'));
 s.rngState=high;assert(E.applyNamedStatus(s,b,'shield',10,b,{shieldAmount:120}));assert(E.hasStatus(s,b,'shield'));
 b.wounded=0;s.rngState=low;assert.equal(E.healWounded(s,b,20),0);assert.equal(s.rngState,low);
 s.rngState=low;assert(E.applyNamedStatus(s,b,'shield',10,b,{shieldAmount:50}));assert.equal(s.rngState,low);
 b.wounded=100;assert(E.applyNamedStatus(s,b,'healBlock',10,a));s.rngState=low;assert.equal(E.healWounded(s,b,20),0);assert.equal(s.rngState,low);
});
test('status validation rejects malformed marks',()=>{
 const {s,a,b}=fixture();assert(E.applyYuanmenMark(s,b,a));const mark=copy(b.statuses.find(x=>x.type==='yuanmen'));
 for(const change of [x=>x.stacks=9,x=>x.stacks=0,x=>x.sourceHeroId='liu',x=>x.expiresAt=s.time+16,x=>delete x.sourceUnitId]){const bad=copy(mark);change(bad);assert.equal(E.applyStatus(s,b,bad),false);}
});
test('world save retains marks and per-target cooldown across repeated loads',()=>{
 const G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war;
 const h=s.heroes.find(x=>x.id==='s_lvbu');h.owner='董卓';h.city='luoyang';h.arrival.status='affiliated';
 const c=E.city(s,'luoyang');c.troops=30000;c.grain=1e7;
 assert(E.send(s,'luoyang','hulao',.1,'s_lvbu'));assert(E.send(s,'chenliu','hulao',.2,'cao'));
 const [a,b]=s.armies;assert(E.applyYuanmenMark(s,b,a));
 const first=E.validate(copy(s)),second=E.validate(copy(first));assert.deepEqual(second,first);
 assert.equal(E.yuanmenStacks(second,second.armies[1],second.armies[0]),1);
 for(const corrupt of [x=>x.armies[1].statuses.find(e=>e.type==='yuanmen').stacks=9,x=>x.armies[0].yuanmenCooldowns[0][1]=x.time+3,x=>x.armies[0].yuanmenCooldowns[0][0]='']){
   const invalid=copy(first);corrupt(invalid);assert.throws(()=>E.validate(invalid));
 }
});
console.log(`${passed} yuanmen status tests passed`);
