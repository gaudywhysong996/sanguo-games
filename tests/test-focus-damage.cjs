const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function setup(count,list){
 const s=require('./testing-fixtures.cjs').fundedGame(E);s.aiClock=-1000;
 const army=(id,owner,troops,reverse=false)=>({id,owner,troops,hero:null,deputies:[],from:reverse?'xiangyang':'jiangling',to:reverse?'jiangling':'xiangyang',progress:.5,morale:100,moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,camped:false,campClock:0});
 const troops=list||Array.from({length:count},(_,i)=>100+i*50);
 const target=army('target','wei',10000,true),attackers=troops.map((t,i)=>army('a'+i,'shu',t));s.armies=[target,...attackers];return {s,target,attackers};
}
const total=damages=>damages.sort((a,b)=>b-a).reduce((n,d,i)=>n+Math.max(1,Math.round(d*([1,.8,.7,.6][i]??.55))),0);
test('one through seven attackers use descending damage and the fifth-plus floor',()=>{
 for(let n=1;n<=7;n++)for(const reverse of [false,true]){
  const {s,target,attackers}=setup(n),expected=total(attackers.map(a=>E.losses(s,a,target,0,0,()=>1).b));
  if(reverse)s.armies.reverse();E.tick(s,1);assert.equal(10000-target.troops,expected);
 }
});
test('disarmed units do not consume slots and casualty conversion uses reduced damage',()=>{
 const {s,target,attackers}=setup(5);E.applyNamedStatus(s,attackers[4],'disarm',10);
 const expected=total(attackers.slice(0,4).map(a=>E.losses(s,a,target,0,0,()=>1).b));E.tick(s,1);
 assert.equal(10000-target.troops,expected);assert(Math.abs(target.wounded-expected*.35)<1e-8);
});
test('different targets have independent full-strength first attacks',()=>{
 const {s,target,attackers}=setup(2),other={...target,id:'other'};s.armies.push(other);
 attackers[0].fieldTarget=target.id;attackers[1].fieldTarget=other.id;
 const expected=attackers.map((a,i)=>E.losses(s,a,i?other:target,0,0,()=>1).b);E.tick(s,1);
 assert.equal(10000-target.troops,expected[0]);assert.equal(10000-other.troops,expected[1]);
});
test('surrounded splash pays non-target besiegers 30% for two and 20% for three or more',()=>{
 const run=(list,ratio)=>{const {s,target,attackers}=setup(list.length,list);
  const main=E.losses(s,target,attackers[0],0,0,()=>1).b,expected=ratio===null?0:Math.max(1,Math.round(main*ratio));
  E.tick(s,1);assert.equal(target.fieldTarget,'a0');
  attackers.slice(1).forEach((a,i)=>assert.equal(list[i+1]-a.troops,expected));};
 run([200,200],E.CONFIG.surroundSplashDamage);
 run([200,200,200],E.CONFIG.surroundSplashMinimum);
 run([200,200,200,200],E.CONFIG.surroundSplashMinimum);
 run([200],null);run([100,200],null);run([200,100],null);
 assert.equal(E.CONFIG.surroundSplashDamage,.3);assert.equal(E.CONFIG.surroundSplashMinimum,.2);
});
console.log(`${passed} focus damage tests passed`);
