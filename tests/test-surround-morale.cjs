const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function setup(n,siege=false){
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.aiClock=-1000;s.battleClock=-1000;
  for(const h of s.heroes){h.command=40;h.might=30;h.intelligence=30;}
  const army=(id,owner,reverse=false)=>({id,owner,troops:400,from:reverse?'xiangyang':'jiangling',to:reverse?'jiangling':'xiangyang',progress:siege?1:.5,hero:null,deputies:[],morale:100,moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,camped:false,campClock:0});
  const target=siege?E.city(s,'xiangyang'):army('target','wei',true);
  target.troops=10000;
  const attackers=Array.from({length:n},(_,i)=>army('enemy'+i,'shu'));
  s.armies=siege?attackers:[target,...attackers];
  return {s,target,attackers};
}
const fatigue=u=>100-u.morale+u.moraleClock;
test('field and siege pressure follow 1/1.2/1.4/1.6/1.8 and cap at five',()=>{
  for(const siege of [false,true])for(let n=1;n<=7;n++){
    const {s,target}=setup(n,siege);E.tick(s,.25);
    near(fatigue(target),.25/3*(1+.2*Math.min(4,n-1)));
  }
});
test('150 inclusive, wounded excluded, and crossing threshold recomputes',()=>{
  for(const siege of [false,true]){
    const {s,target,attackers}=setup(3,siege);
    attackers[1].troops=150;attackers[2].troops=149;attackers[2].wounded=1000;
    E.tick(s,.25);near(fatigue(target),.25/3*1.2);
    attackers[1].troops=149;E.tick(s,.25);near(fatigue(target),.25/3*2.2);
    attackers[0].troops=100;E.tick(s,.25);near(fatigue(target),.25/3*3.2);
  }
});
test('disarmed and stunned attackers do not increase pressure',()=>{
  for(const siege of [false,true]){
    const {s,target,attackers}=setup(3,siege);
    E.applyNamedStatus(s,attackers[1],'disarm',10);E.applyNamedStatus(s,attackers[2],'stun',10);
    E.tick(s,.25);near(fatigue(target),.25/3);
  }
});
test('flanked takes max with surrounding, panic multiplies for armies only',()=>{
  for(const siege of [false,true])for(const n of [2,5]){
    const {s,target}=setup(n,siege);
    E.applyNamedStatus(s,target,'flanked',10);E.applyNamedStatus(s,target,'panic',10);
    E.tick(s,.25);near(fatigue(target),.25/3*Math.max(1+.2*(n-1),1.5)*(siege?1:2));
  }
});
test('weaker defenders keep two-second base under surrounding',()=>{
  const {s,target,attackers}=setup(3);
  const h=s.heroes.find(h=>h.owner==='shu');h.command=90;h.might=90;h.city=null;h.army=attackers[0].id;attackers[0].hero=h.id;
  target.fieldTarget=attackers[0].id;E.tick(s,.25);near(fatigue(target),.25/2*1.4);
});
test('late arrivals contribute only their actual time in field and siege',()=>{
  for(const siege of [false,true]){
    const {s,target,attackers}=setup(2,siege),late=attackers[1];
    late.progress=(siege?1:.5)-.1/E.armyTravelTime(s,late);
    E.tick(s,.25);near(fatigue(target),(.1+.15*1.2)/3);
  }
});
test('nearby troops and enemies targeting a different unit do not count',()=>{
  const {s,target,attackers}=setup(3);
  const other={...target,id:'other'};s.armies.push(other);
  target.fieldTarget=attackers[0].id;attackers[0].fieldTarget=target.id;
  attackers[1].fieldTarget=other.id;attackers[2].progress=.1;
  E.tick(s,.25);near(fatigue(target),.25/3);
});
test('fatigue progress survives save validation and disengagement pauses it',()=>{
  const {s,target}=setup(3,true);E.tick(s,.25);
  // Use standard dispatched armies for strict save validation.
  const t=require('./testing-fixtures.cjs').fundedGame(E);
  E.send(t,'jiangling','xiangyang',.4);t.armies[0].moraleClock=target.moraleClock;
  const restored=E.validate(JSON.parse(JSON.stringify(t)));
  near(restored.armies[0].moraleClock,target.moraleClock);
  const before=fatigue(target);s.armies=[];E.tick(s,.25);near(fatigue(target),before);
});
console.log(`${passed} surround morale tests passed`);
