// A03 boundary matrix: one shared officer口径 for "统兵官", "非内政型" and "实际可出征者".
// Every row asserts that the shared queries, the frontier/governance planners and
// aiExpeditionPlan agree, so a city the AI calls "已补将" really can lead a sortie.
// Usage: node tests/test-ai-officer-facts.cjs
const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const hero=(s,id)=>s.heroes.find(h=>h.id===id);
function game(){
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;
  for(const c of s.cities){c.governor=null;c.troops=200;c.rate=0;c.grainRate=0;c.grain=4000;}
  for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});
  return s;
}
function place(s,id,city,stats={}){
  const h=hero(s,id);
  Object.assign(h,{owner:'wei',city,command:30,might:30,intelligence:40,politics:80,...stats});
  h.injuryRemaining=stats.injury||0;delete h.skillGovernance;
  if(stats.skillGovernance)h.skillGovernance=stats.skillGovernance;
  return h;
}
const leadable=(s,city)=>E.aiOfficerFacts(s,E.city(s,city)).leadable.map(h=>h.id).sort();
const commanders=(s,city)=>E.aiOfficerFacts(s,E.city(s,city)).commanders.map(h=>h.id).sort();
// March-ready city: enough troops and grain for one led squad, one weak neighbour to attack.
function armed(s,city){const c=E.city(s,city);c.troops=600;c.grain=800;E.city(s,'shangyong').troops=10;for(const x of s.cities)if(x.owner!=='wei'){x.troops=10000;x.grain=800;}return c;}

test('military potential 49/50/65/74/75 with politics 80 leaves only the 75 row able to sortie',()=>{
  const s=game();
  for(const command of [49,50,65,74,75])place(s,'cao','changan',{command});
  // Distinct ids are not available for every row, so check the label ladder separately.
  for(const [id,command]of[['cao',49],['xia',50],['sun',65],['zhou',74],['zhuge',75]]){
    const h=hero(s,id);Object.assign(h,{owner:'wei',city:'changan',command,might:30,intelligence:40,politics:80,injuryRemaining:0});
    assert.equal(E.aiOfficerRole(h).military,command);
    assert.equal(E.aiOfficerRole(h).kind,command>=75?'versatile':'civilian',id);
  }
  assert.deepEqual(commanders(s,'changan'),['zhuge'],'政治≥50、军事50～74的人员不再计为统兵官');
  assert.deepEqual(leadable(s,'changan'),['zhuge']);
  const c=armed(s,'changan');
  assert.deepEqual(E.aiExpeditionPlan(s,c).filter(a=>a.hero).map(a=>a.hero),['zhuge']);
});
test('low politics keeps 50..74 a usable leader and 49 only a resident',()=>{
  const s=game();
  place(s,'zhou','changan',{politics:95});
  place(s,'cao','changan',{command:60,might:20,intelligence:20,politics:20});
  place(s,'xia','changan',{command:40,might:20,intelligence:20,politics:20});
  assert.equal(E.aiOfficerRole(hero(s,'cao')).kind,'military');
  assert.deepEqual(leadable(s,'changan'),['cao','xia']);
  assert.deepEqual(commanders(s,'changan'),['cao'],'军事<50不计统兵官，但仍可领兵出征');
  const c=armed(s,'changan');
  const plan=E.aiExpeditionPlan(s,c);
  assert(plan.length,'有兵有粮才评估出征');
  assert(plan.every(a=>!a.hero||['cao','xia'].includes(a.hero)),'出征主将只取共享口径下的可用主将');
  hero(s,'cao').owner=null;hero(s,'cao').city=null;
  assert(E.aiExpeditionPlan(s,E.city(s,'changan')).some(a=>a.hero==='xia'),'军事49以下的低政治驻将仍可代替出征');
});
test('a governor leads only while healthy and at 75 potential, and the rule binds only him',()=>{
  const s=game();
  const able=place(s,'cao','changan',{command:90,politics:80});
  assert.deepEqual(leadable(s,'changan'),['cao'],'未受伤、军事≥75的治理者可以出征');
  assert.equal(E.aiOfficerFacts(s,E.city(s,'changan')).governor.id,'cao');
  able.injuryRemaining=10;
  assert.deepEqual(leadable(s,'changan'),[],'受伤的治理者留守');
  assert.equal(E.aiCanLeadSortie(able,null),true,'同一个人不是治理者时资格恢复');
  able.injuryRemaining=0;able.command=74;
  assert.deepEqual(leadable(s,'changan'),[],'74的治理者仍按出征规则留守内政');
  // A 60-potential officer is a real leader while someone else governs, and keeps
  // the same eligibility check the expedition planner uses.
  const mid=place(s,'zhang','changan',{command:60,might:20,intelligence:20,politics:30});
  assert.equal(E.aiOfficerRole(mid).kind,'military');
  assert.equal(E.aiCanLeadSortie(mid,mid),false,'同样的人一旦被任为治理者就留守');
  assert.equal(E.aiCanLeadSortie(mid,able),true,'非治理者不受文武兼备线限制');
  assert.deepEqual(leadable(s,'changan'),['zhang']);
});
test('a city held only by administrators is short of leaders and cannot lead a sortie',()=>{
  const s=game();
  place(s,'zhang','hanzhong',{politics:95});
  const c=armed(s,'hanzhong');
  assert.deepEqual(leadable(s,'hanzhong'),[]);
  assert.deepEqual(E.aiExpeditionPlan(s,c).filter(a=>a.hero),[],'纯内政城只能无将出兵');
  assert(E.aiExpeditionPlan(s,c).length,'无将增援本身不被禁止');
});
test('an injured high-military governor is neither an expedition leader nor a transfer',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','hanzhong',{command:95,politics:80,injury:100});
  place(s,'guan','hanzhong',{command:85,politics:20});
  place(s,'xia','changan');place(s,'sun','wan');place(s,'zhou','xiangyang');
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.notEqual(plan.hero,'cao');
  const c=armed(s,'hanzhong');
  assert.deepEqual(leadable(s,'hanzhong'),['guan']);
  assert.deepEqual(commanders(s,'hanzhong'),['guan']);
  assert(E.aiExpeditionPlan(s,c).every(a=>a.hero!=='cao'));
});
test('a governance-linked officer counts as a leader but is never dispatched',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','changan',{command:85,politics:20,skillGovernance:{city:'wan',kind:'grain',remaining:60}});
  place(s,'guan','changan',{command:80,politics:20});
  place(s,'xia','wan',{politics:95});
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan,JSON.stringify(plan));assert.notEqual(plan.hero,'cao');
  assert.equal(plan.hero,'guan');
  s.aiClock=9;E.tick(s,.25);
  assert.equal(hero(s,'cao').city,'changan','远程治理关联者仍由治理规划留在原位');
  assert.equal(hero(s,'guan').transfer?.destination,plan.to);
});
test('backfilling a leaderless frontier hands it an officer aiExpeditionPlan can pick',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';E.city(s,'wan').owner='shu';
  place(s,'zhang','shangyong',{politics:95});
  place(s,'cao','changan',{command:85,politics:20});
  place(s,'zhuge','changan',{politics:90});
  place(s,'sun','xiangyang',{politics:90});place(s,'zhou','hanzhong',{politics:90});
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'cao');assert.equal(plan.to,'shangyong');
  const front=E.city(s,'shangyong');front.troops=600;front.grain=1200;E.city(s,'yongan').troops=120;
  assert.equal(E.aiExpeditionPlan(s,front).every(a=>!a.hero),true,'补将前无法领兵');
  s.aiClock=9;E.tick(s,.25);
  const traveller=hero(s,'cao');assert(traveller.transfer,'前线补将通过真实 tick 下达');
  for(let i=0;i<1600&&traveller.transfer;i++){s.aiClock=0;E.tick(s,.25);}
  assert.equal(traveller.city,'shangyong');
  assert(E.aiExpeditionPlan(s,front).some(a=>a.hero==='cao'),'抵达后同一人已可领兵出征');
  E.validate(s);
});
test('a threatened source lends a commander only while one real leader stays',()=>{
  const s=game();
  // hanzhong is threatened by an inbound column and holds one real leader plus a
  // pure administrator; lending the leader would leave nobody able to sortie.
  place(s,'zhang','hanzhong',{politics:95});
  place(s,'cao','hanzhong',{command:85,might:20,intelligence:20,politics:20});
  place(s,'xia','hanzhong',{command:70,might:30,intelligence:30,politics:60});
  place(s,'sun','changan',{politics:90});       // leaderless frontier, wants a commander
  place(s,'guan','wan',{politics:90});place(s,'huang','xiangyang',{politics:90});
  s.armies.push({owner:'shu',from:'shangyong',to:'hanzhong',progress:.5,troops:300,hero:null});
  assert.deepEqual(leadable(s,'hanzhong'),['cao'],'政治≥50、军事70的人员不是可用主将');
  assert.deepEqual(leadable(s,'changan'),[]);
  const blocked=E.aiGovernancePlan(s,'wei');
  assert(!blocked||blocked.hero!=='cao',JSON.stringify(blocked));
  // The same post with a second real leader can lend the better one: safety is the
  // state after the officer leaves, not a headcount of two names on paper.
  hero(s,'xia').politics=40;
  assert.deepEqual(leadable(s,'hanzhong'),['cao','xia']);
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'cao');assert.equal(plan.to,'changan');
});
console.log(`${passed} officer fact tests passed`);
