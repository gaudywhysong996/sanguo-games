const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const city=(s,id)=>E.city(s,id);
function place(s,id,cityId){Object.assign(s.heroes.find(h=>h.id===id),{owner:city(s,cityId).owner,city:cityId,command:75,might:75,intelligence:75,politics:75});}
function step(s,ai=false){if(!ai)s.aiClock=0;E.tick(s,.25);}
function groups(s){return new Set(s.armies.filter(a=>a.owner==='wei'&&a.operation).map(a=>a.operation.target+':'+a.operation.rally));}

// A seven-site faction keeps one formal operation; jiangxia is already under
// attack from wan, and the other three shu cities are soft or empty.
function committedSevenSite(){
  const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=7;
  for(const c of s.cities){c.rate=0;c.grainRate=0;c.grain=4000;c.money=4000;c.governor=null;}
  for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});
  for(const c of s.cities)Object.assign(c,{owner:'wei',troops:1200,morale:100});
  for(const id of ['jiangxia','yongan','changsha','chai'])Object.assign(city(s,id),{owner:'shu',troops:100,grain:0,money:0});
  place(s,'xia','wan');place(s,'guan','shangyong');
  assert(E.send(s,'wan','jiangxia',(400+1e-7)/1200,'xia'));
  const a=s.armies.at(-1);a.operation={target:'jiangxia',rally:'wan',phase:'attack',startedAt:0};a.march.destination='jiangxia';
  return s;
}

test('a committed seven-site faction still takes an adjacent empty city without a new operation',()=>{
  const s=committedSevenSite();
  city(s,'yongan').troops=0;
  assert.equal(groups(s).size,1);
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  const sally=s.armies.find(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan');
  assert(sally,'a direct sally should march on the empty city');
  assert(sally.hero);assert(sally.troops>=150&&sally.troops<=400);
  assert.equal(groups(s).size,1,'the running operation keeps the only slot');
  assert.equal(s.armies.filter(a=>a.operation).length,1);
  assert(s.logs.some(l=>l.text.includes('趁永安空虚')));
  E.validate(s);
});

test('the opportunistic sally is refused while the source city is under attack',()=>{
  const s=committedSevenSite();
  Object.assign(city(s,'yongan'),{troops:300,grain:4000,money:1000});
  assert(E.send(s,'yongan','shangyong',(200+1e-7)/300,null));
  const incoming=s.armies.at(-1);incoming.progress=.5;
  assert(E.aiDefensePlan(s,'wei','yongan').find(d=>d.c.id==='shangyong').attack>0);
  const before=s.armies.length;
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(s.armies.length,before);
  E.validate(s);
});

test('a city above one squad of projected defenders is not an opportunistic target',()=>{
  const s=committedSevenSite();
  city(s,'yongan').troops=600;
  assert(Math.ceil(E.aiAttackRequirement(s,'wei',city(s,'yongan'))*1.15)>400);
  const before=s.armies.length;
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(s.armies.length,before);
  E.validate(s);
});

function roadBlocker(s,troops){
  E.city(s,'shangyong').owner='shu';
  place(s,'liu','shangyong');
  assert(E.send(s,'shangyong','yongan',(troops+1e-9)/E.city(s,'shangyong').troops,'liu'));
  const a=s.armies.at(-1);
  E.city(s,'shangyong').owner='wei';
  Object.assign(a,{owner:'shu',progress:.5,camped:true,campClock:0});
  return a;
}

test('a stronger hostile column on the direct road vetoes the sally',()=>{
  const s=committedSevenSite();
  roadBlocker(s,660);
  assert.equal(E.aiDefensePlan(s,'wei','yongan').find(d=>d.c.id==='shangyong').attack,0);
  const before=s.armies.length;
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(s.armies.length,before);
  E.validate(s);
});

test('a weak road screen does not veto a sally that can beat it',()=>{
  const s=committedSevenSite();
  roadBlocker(s,60);
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  assert(s.armies.some(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan'));
  E.validate(s);
});

test('a sally sends enough troops to overcome a moderate road screen',()=>{
  const s=committedSevenSite();
  const blocker=roadBlocker(s,250);
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  const sally=s.armies.find(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan');
  assert(sally&&sally.troops>blocker.troops&&sally.troops<=400);
  assert(sally.troops+1e-9>=blocker.troops*.8*E.factionPolicy(s,'wei').attackThreshold/(.72/.7));
  E.validate(s);
});

test('a sally keeps its reserve when the road screen needs too many troops',()=>{
  const s=committedSevenSite();roadBlocker(s,250);
  city(s,'shangyong').troops=250;
  const before=JSON.stringify(s);
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(JSON.stringify(s),before,'an infeasible sortie spends no troops or random roll');
});

test('an unaffordable preferred sortie does not hide a feasible source',()=>{
  const s=committedSevenSite();
  for(const c of s.cities)if(c.owner==='wei')c.money=0;
  city(s,'wan').money=35;
  Object.assign(city(s,'shangyong'),{flyingBears:1200});
  city(s,'yongan').troops=0;city(s,'changsha').troops=1000;city(s,'chai').troops=1000;
  place(s,'zhao','jiangling');
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  const a=s.armies.find(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan');
  assert(a);assert.equal(a.from,'jiangling');
  E.validate(s);
});

test('a multi-column sortie checks the shared budget before sending anyone',()=>{
  const s=committedSevenSite();roadBlocker(s,250);
  const source=city(s,'shangyong');source.flyingBears=source.troops;
  for(const c of s.cities)if(c.owner==='wei')c.money=0;
  city(s,'wan').money=60;
  place(s,'zhao',source.id);
  for(const id of ['guan','zhao'])s.heroes.find(h=>h.id===id).troopLimit=150;
  const plan=E.aiExpeditionPlan(s,source,251,'yongan');
  assert.equal(plan.length,2);assert.equal(plan.reduce((n,a)=>n+a.troops,0),251);
  const before=JSON.stringify(s);
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(JSON.stringify(s),before,'failed rehearsal leaves troops, treasury and RNG untouched');
  E.validate(s);
});

test('an affordable multi-column sortie sends the complete plan',()=>{
  const s=committedSevenSite();roadBlocker(s,250);
  const source=city(s,'shangyong');place(s,'zhao',source.id);
  for(const id of ['guan','zhao'])s.heroes.find(h=>h.id===id).troopLimit=150;
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  const armies=s.armies.filter(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan');
  assert.equal(armies.length,2);assert.equal(armies.reduce((n,a)=>n+a.troops,0),251);
  E.validate(s);
});

test('the sally launch is gated by the ruler aggressiveness roll',()=>{
  const s=committedSevenSite();city(s,'yongan').troops=0;
  place(s,'cao','wan');assert(E.setFactionRuler(s,'wei','cao').ok);
  s.rngState=7; // first roll ~0.239, below Cao Cao's 0.9575 chance
  assert(E.aiOpportunityStrike(s,'wei',null,'jiangxia'));
  assert(s.armies.some(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan'));
  E.validate(s);
});

test('an unlucky aggressiveness roll cancels the sally without spending troops',()=>{
  const s=committedSevenSite();city(s,'yongan').troops=0;
  place(s,'cao','wan');assert(E.setFactionRuler(s,'wei','cao').ok);
  s.rngState=1862; // first roll ~0.958, above Cao Cao's 0.9575 chance
  const before=s.armies.length,log=s.logs.length;
  assert.equal(E.aiOpportunityStrike(s,'wei',null,'jiangxia'),false);
  assert.equal(s.armies.length,before);
  assert.equal(s.logs.length,log);
  E.validate(s);
});

test('the AI tick launches the sally while the operation keeps its slot',()=>{
  const s=committedSevenSite();
  city(s,'yongan').troops=0;
  s.aiClock=9;step(s,true);
  assert(groups(s).size===1);
  assert(s.armies.some(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='yongan'),'tick should send the sally');
  assert(s.logs.some(l=>l.text.includes('趁永安空虚')));
  E.validate(s);
});

console.log(`${passed} opportunity strike tests passed`);
