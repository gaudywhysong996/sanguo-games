const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {fundedGame}=require('./testing-fixtures.cjs');
const {make}=require('./jiufa-fixtures.cjs');

const scenarios=[
  {name:'荆襄',start:()=>fundedGame(E),source:'jiangling',target:'xiangyang'},
  {name:'九伐中原',start:()=>make('wei'),source:'chencang',target:'yangping'}
];

function siege(scenario,troopCounts,progresses=[]){
  const s=scenario.start(),from=E.city(s,scenario.source),target=E.city(s,scenario.target);
  s.aiClock=-10000;
  s.rngState=2468;
  s.heroes=[];
  for(const c of s.cities)c.governor=null;
  Object.assign(from,{troops:5000,grain:50000,money:50000});
  Object.assign(target,{troops:1000,rate:0});
  E.applyNamedStatus(s,target,'berserk',30);
  for(const [index,troops] of troopCounts.entries()){
    assert(E.send(s,from.id,target.id,(troops+.5)/from.troops));
    const army=s.armies.at(-1);
    assert.equal(army.troops,troops);
    army.progress=progresses[index]??1;
  }
  E.tick(s,1);
  return s.armies.map((army,i)=>troopCounts[i]-army.troops);
}

const rows=[[1],[.9,.6],[.8,.5,.4],[.7,.4,.3,.3],[.7,.4,.3,.3,.3],[.7,.4,.3,.3,.3,.3]];
for(const row of rows)assert.deepEqual(row.map((_,i)=>E.siegeCounterattackFactor(row.length,i)),row);
assert.equal(E.siegeCounterattackFactor(12,11),.3);

for(const scenario of scenarios){
  const baseline=siege(scenario,[400])[0];
  assert(baseline>0);
  // Deliberately out of troop order, including a besieger below the separate 150-man wall-wear threshold.
  const troopCounts=[100,400,200,360,240,320];
  const damage=factor=>Math.max(1,Math.round(baseline*factor));
  for(const row of rows){
    const troops=troopCounts.slice(0,row.length),ranked=[...troops].sort((a,b)=>b-a);
    assert.deepEqual(siege(scenario,troops),troops.map(n=>damage(row[ranked.indexOf(n)])),scenario.name+' '+row.length+'队');
  }
  assert.deepEqual(siege(scenario,[240,240]),[damage(.9),damage(.6)],'同时抵达按原顺序');
  assert.deepEqual(siege(scenario,[240,240],[.999,1]),[damage(.6),damage(.9)],'本轮先到者优先');
  assert.deepEqual(siege(scenario,[240,240,400],[1,1,0]),[damage(.9),damage(.6),0],'未抵达者不计入围城');
  console.log('PASS '+scenario.name+'按兵力分配守军反击，四队后每新增一队再承受30%');
}
