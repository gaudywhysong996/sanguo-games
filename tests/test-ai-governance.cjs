const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const hero=(s,id)=>s.heroes.find(h=>h.id===id);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.governor=null;c.troops=200;c.rate=0;c.grainRate=0;c.grain=4000;}for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});return s;}
function place(s,id,city,stats={}){Object.assign(hero(s,id),{owner:'wei',city,command:30,might:30,intelligence:40,politics:80,...stats});return hero(s,id);}
function tick(s,seconds,ai=true){for(let i=0;i<seconds*4;i++){if(!ai)s.aiClock=0;E.tick(s,.25);}}
function covered(s){place(s,'xia','wan');place(s,'sun','xiangyang');place(s,'zhou','hanzhong');place(s,'cao','changan');}
test('roles distinguish civilian administrators from versatile officers without permanent tags',()=>{
  const s=game(),z=place(s,'zhuge','changan',{command:97,might:25,intelligence:100,politics:100});
  assert.equal(E.aiOfficerRole(z).kind,'versatile');const civilian=place(s,'zhang','changan',{politics:85});assert.equal(E.aiOfficerRole(civilian).kind,'civilian');
  assert.equal(E.aiGovernor(s,E.city(s,'changan')).id,'zhang');civilian.command=95;assert.equal(E.aiOfficerRole(civilian).kind,'versatile');
});
test('AI fills all economic cities when enough officers and friendly routes exist',()=>{
  const s=game();for(const id of ['cao','xia','sun','zhou','zhuge'])place(s,id,'changan');
  const before=JSON.stringify(s),plan=E.aiGovernancePlan(s,'wei');assert(plan);assert.equal(JSON.stringify(s),before);
  s.aiClock=9;E.tick(s,.25);const traveller=hero(s,plan.hero);assert(traveller.transfer);assert.equal(traveller.city,null);assert.equal(traveller.transfer.destination,plan.to);
  const next=E.aiGovernancePlan(s,'wei');assert(!next||next.to!==plan.to);
  tick(s,400);for(const c of s.cities.filter(c=>c.owner==='wei'&&!E.isPass(c)))assert(E.aiGovernor(s,c),c.id);
  assert(s.heroes.filter(h=>h.owner==='wei').every(h=>h.city&&!h.transfer));E.validate(s);
});
test('shortage does not invent officers or empty equally valuable governed cities',()=>{
  const s=game();place(s,'cao','changan');assert.equal(E.aiGovernancePlan(s,'wei'),null);tick(s,60);
  assert.equal(hero(s,'cao').city,'changan');assert.equal(s.heroes.filter(h=>h.owner==='wei').length,1);assert.equal(s.armies.length,0);
});
test('a sole governor stays while pure troop forces can still attack',()=>{
  const s=game();s.rngState=8;place(s,'cao','changan');const c=E.city(s,'changan');c.troops=2000;c.grain=1800;E.city(s,'shangyong').troops=10;
  const plan=E.aiExpeditionPlan(s,c);assert(plan.length);assert(plan.every(a=>!a.hero&&!a.deputies?.length));s.aiClock=9;E.tick(s,.25);
  assert(s.armies.length);assert.equal(hero(s,'cao').city,c.id);assert.equal(E.cityPolitics(s,c).politics,80);
});
test('civilian relief improves governance without locking a capable governor out of expeditions',()=>{
  const s=game();covered(s);Object.assign(hero(s,'zhou'),{owner:null,city:null});
  place(s,'zhuge','hanzhong',{command:97,might:25,intelligence:100,politics:100});place(s,'zhang','changan',{politics:85});
  const target=E.city(s,'hanzhong');target.troops=2000;target.grain=2000;E.city(s,'shangyong').troops=10000;for(const c of s.cities)if(c.owner!=='wei')c.grain=0;s.dispatchBans=[{source:'cao',issuer:'shu',target:'wei',expiresAt:120},{source:'cao',issuer:'wu',target:'wei',expiresAt:120}];
  assert(E.aiExpeditionPlan(s,target).some(a=>a.hero==='zhuge'));
  const plan=E.aiGovernancePlan(s,'wei');assert.equal(plan.to,target.id);assert.equal(E.aiOfficerRole(hero(s,plan.hero)).kind,'civilian');
  s.aiClock=9;E.tick(s,.25);assert.equal(hero(s,'zhuge').city,target.id);const incoming=hero(s,plan.hero);assert(incoming.transfer);
  const saved=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(saved,s);
  tick(s,200,false);assert.equal(incoming.city,target.id);assert.notEqual(E.aiGovernor(s,target).id,'zhuge');
  const ready=E.aiExpeditionPlan(s,target);assert(ready.some(a=>a.hero==='zhuge'||a.deputies?.includes('zhuge')));
  s.dispatchBans=[];target.troops=2000;target.grain=2000;E.city(s,'shangyong').troops=10;s.aiClock=9;E.tick(s,.25);assert(hero(s,'zhuge').army);assert.equal(incoming.city,target.id);E.validate(s);
});
test('AI cannot dispatch through enemy territory and the player API cannot command enemy heroes',()=>{
  const s=game();place(s,'cao','changan');place(s,'zhang','changan');E.city(s,'hanzhong').owner='shu';E.city(s,'wuguan').owner='shu';
  assert.equal(E.aiGovernancePlan(s,'wei'),null);const before=JSON.stringify(s);assert.equal(E.transferHero(s,'cao','wan'),false);assert.equal(JSON.stringify(s),before);
});
test('AI governor journeys resume saved progress and reverse if destination is lost',()=>{
  const s=game();place(s,'cao','changan');place(s,'zhang','changan');const plan=E.aiGovernancePlan(s,'wei');s.aiClock=9;E.tick(s,.25);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));tick(s,1,false);tick(loaded,1,false);assert.deepEqual(loaded,s);
  const h=hero(s,plan.hero);E.city(s,h.transfer.route[h.transfer.leg+1]).owner='wu';E.tick(s,.25);assert(h.transfer?.returning||h.city);E.validate(s);
});
test('a relieved versatile officer in the rear is sent to a leaderless frontier',()=>{
  const s=game();covered(s);E.city(s,'shangyong').owner='wei';place(s,'guan','shangyong');
  place(s,'zhuge','hanzhong',{command:97,might:25,intelligence:100,politics:100});
  const plan=E.aiGovernancePlan(s,'wei');assert.equal(plan.hero,'zhuge');assert.equal(plan.reason,'调往缺将或前线城');
  assert(E.aiGovernor(s,E.city(s,plan.to)));s.aiClock=9;E.tick(s,.25);assert(hero(s,'zhuge').transfer);assert.equal(hero(s,'zhou').city,'hanzhong');E.validate(s);
});
test('high-military governors are regular expedition candidates even for a single squad',()=>{
 for(const command of [74.9,75,95]){
  const s=game(),c=E.city(s,'changan'),h=place(s,'cao',c.id,{command,politics:100,might:30,intelligence:40});c.governor=h.id;c.troops=600;c.grain=800;
  for(const city of s.cities)if(city.owner!=='wei')city.troops=10000;E.city(s,'shangyong').troops=10;
  const before=JSON.stringify(s),plan=E.aiExpeditionPlan(s,c);assert.equal(JSON.stringify(s),before);assert.equal(plan.some(a=>a.hero===h.id),command>=75);
  if(command>=75){s.aiClock=9;E.tick(s,.25);assert(h.army);assert.equal(c.governor,null);assert.equal(E.economicPolitics(s,c).politics,0);E.validate(s);}
 }
});
test('governor leadership follows military potential rather than raw command',()=>{
 const s=game(),c=E.city(s,'changan'),h=place(s,'cao',c.id,{command:69,might:90,intelligence:40,politics:100});c.governor=h.id;c.troops=600;c.grain=800;
 for(const city of s.cities)if(city.owner!=='wei')city.troops=10000;E.city(s,'shangyong').troops=10;
 assert.equal(E.aiOfficerRole(h).military,81);
 const plan=E.aiExpeditionPlan(s,c);assert(plan.some(a=>a.hero===h.id));
});
test('a rear governor trades posts with a frontline clerk so the commander reaches the front',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  const commander=place(s,'xu','hanzhong',{command:90,might:60,intelligence:60,politics:80});
  const clerk=place(s,'zhou','wan',{command:45,might:40,intelligence:50,politics:60});
  place(s,'sun','changan',{politics:40});place(s,'zhuge','xiangyang',{politics:40});
  assert.equal(E.aiOfficerRole(commander).kind,'versatile');assert.equal(E.aiOfficerRole(clerk).kind,'civilian');
  const plan=E.aiGovernancePlan(s,'wei');
  assert.equal(plan.hero,'xu');assert.equal(plan.swap.hero,E.aiGovernor(s,E.city(s,plan.to)).id);
  assert(!E.isPass(E.city(s,plan.to)));assert.equal(E.city(s,plan.to).owner,'wei');
  E.tick(s,.25);
  assert.equal(hero(s,'xu').transfer?.destination,plan.to);
  assert.equal(hero(s,plan.swap.hero).transfer?.destination,'hanzhong');
  E.validate(s);
});
test('a threatened rear post keeps its only commander while an enemy column is inbound',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','hanzhong',{command:90,politics:80});place(s,'zhang','hanzhong',{politics:85});
  place(s,'xia','changan');place(s,'sun','wan');place(s,'zhou','xiangyang');place(s,'huang','shangyong');
  s.armies.push({owner:'shu',from:'shangyong',to:'hanzhong',progress:.5,troops:300,hero:null});
  assert.equal(E.aiGovernancePlan(s,'wei'),null);
  s.armies.length=0;
  assert(E.aiGovernancePlan(s,'wei'));
});
test('release never reinforces a frontier that already holds two commanders',()=>{
  const s=game();
  place(s,'guan','wuguan',{command:80});place(s,'zhang','wuguan',{command:80});
  place(s,'cao','changan');place(s,'zhuge','hanzhong');place(s,'zhou','xiangyang');
  place(s,'xia','wan',{command:85});place(s,'sun','wan',{command:85});
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.to,'xiangyang');
});
test('a leaderless pass with a garrison receives a spare commander',()=>{
  const s=game();E.city(s,'wan').owner='shu';
  place(s,'cao','changan',{command:85});place(s,'xia','changan',{command:85});
  place(s,'sun','xiangyang',{command:80});place(s,'zhou','hanzhong',{command:80});
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'xia');assert.equal(plan.to,'wuguan');
});
test('an endangered garrisoned pass receives a commander before a quiet frontier',()=>{
  const s=game(),pass=E.city(s,'wuguan'),enemy=E.city(s,'wan');enemy.owner='shu';enemy.troops=900;E.city(s,'shangyong').owner='wei';
  place(s,'cao','changan',{command:85});place(s,'xia','changan',{command:85});
  place(s,'sun','xiangyang',{politics:80});place(s,'zhou','hanzhong',{command:80});place(s,'guan','shangyong',{command:80});
  assert(E.send(s,'wan',pass.id,.5));
  const before=JSON.stringify(s),rng=s.rngState,plan=E.aiGovernancePlan(s,'wei');
  assert.equal(JSON.stringify(s),before,'规划只读');assert.equal(s.rngState,rng);
  assert(plan);assert.equal(plan.to,pass.id,'受攻关口应先于安静前线补将');assert.match(plan.reason,/紧急补将/);
  s.aiClock=9;E.tick(s,.25);assert.equal(hero(s,plan.hero).transfer?.destination,pass.id);
  assert.notEqual(E.aiGovernancePlan(s,'wei')?.to,pass.id,'已派且来得及的主将不应重复调遣');
  assert(E.localHeroes(s,E.city(s,'changan')).some(h=>E.aiOfficerRole(h).military>=E.CONFIG.aiCommanderMilitary),'来源保留主将');
  E.validate(JSON.parse(JSON.stringify(s)));
});
test('mid-tier commanders fill a leaderless frontier',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','hanzhong',{command:60,politics:20});place(s,'zhuge','hanzhong');
  place(s,'xia','changan');place(s,'sun','wan');place(s,'zhou','xiangyang');place(s,'huang','shangyong');
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'cao');
});
test('a threatened leaderless frontier takes a rear governor even as the last administrator',()=>{
 const s=game();E.city(s,'shangyong').owner='wei';E.city(s,'jiangxia').owner='wei';
 place(s,'cao','hanzhong',{command:80,politics:80});place(s,'xia','wan',{command:80,politics:80});
 place(s,'sun','xiangyang',{politics:80});
 assert.equal(E.aiGovernor(s,E.city(s,'hanzhong')).id,'cao');assert.equal(E.aiGovernor(s,E.city(s,'wan')).id,'xia');
 assert.equal(E.aiOfficerRole(hero(s,'sun')).kind,'civilian');assert.equal(E.aiGovernor(s,E.city(s,'xiangyang')).id,'sun');
 s.armies.push({id:'shu-threat',owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:300,hero:null});
 const plan=E.aiGovernancePlan(s,'wei');assert(plan);const source=hero(s,plan.hero).city;
 assert.equal(plan.to,'xiangyang');assert.match(plan.reason,/紧急补将/);assert(['cao','xia'].includes(plan.hero));
 s.aiClock=9;E.tick(s,.25);
 assert.equal(hero(s,plan.hero).transfer?.destination,'xiangyang');
 assert.equal(E.aiGovernor(s,E.city(s,source)),null);
 s.armies=s.armies.filter(a=>a.id!=='shu-threat');
 E.validate(s);
});
test('a quiet leaderless frontier keeps the rear last administrator unless the rear can replace him',()=>{
 const s=game();E.city(s,'shangyong').owner='wei';E.city(s,'jiangxia').owner='wei';
 place(s,'cao','hanzhong',{command:80,politics:80});
 assert.equal(E.aiGovernancePlan(s,'wei'),null);
 place(s,'zhang','hanzhong',{politics:30});
 const plan=E.aiGovernancePlan(s,'wei');
 assert(plan);assert.equal(plan.hero,'cao');assert(['shangyong','xiangyang'].includes(plan.to));assert.equal(plan.reason,'调往缺将或前线城');
});
test('a threatened frontier keeps the last commander of another frontier',()=>{
 const s=game();E.city(s,'jiangxia').owner='wei';
 place(s,'cao','hanzhong',{command:85,politics:80});place(s,'sun','xiangyang',{politics:80});
 s.armies.push({owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:300,hero:null});
 assert.equal(E.aiGovernancePlan(s,'wei'),null);
});
test('swap accepts a rear commander with weak governance for a thin front clerk',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'xu','hanzhong',{command:90,might:60,intelligence:60,politics:50});
  place(s,'zhou','wan',{command:20,might:25,intelligence:25,politics:20});
  place(s,'cao','changan');place(s,'sun','xiangyang');
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'xu');assert.equal(plan.to,'wan');
  assert.equal(plan.swap.hero,'zhou');assert.equal(plan.swap.to,'hanzhong');
});
test('the ruler is dispatched like any other officer, including a post swap',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','hanzhong',{command:90,might:60,intelligence:60,politics:50});
  place(s,'zhou','wan',{command:20,might:25,intelligence:25,politics:20});
  place(s,'xu','changan');place(s,'sun','xiangyang');
  assert.equal(E.factionRuler(s,'wei').id,'cao');
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'cao');assert.equal(plan.to,'wan');
  assert.equal(plan.swap.hero,'zhou');assert.equal(plan.swap.to,'hanzhong');
  assert.equal(plan.swap.from,'wan');assert(plan.eta>0&&plan.swap.eta>0);
  s.aiClock=9;E.tick(s,.25);
  assert.equal(hero(s,'cao').transfer?.destination,'wan');
  assert.equal(hero(s,'zhou').transfer?.destination,'hanzhong');
  assert.equal(E.factionRuler(s,'wei').id,'cao');
  E.validate(s);
});
test('a crowded pass sheds a spare commander to a city short of one while keeping a resident',()=>{
  const s=game();
  place(s,'cao','changan');place(s,'xia','wan');place(s,'sun','xiangyang');place(s,'zhou','hanzhong');
  place(s,'guan','wuguan',{command:80});place(s,'zhang','wuguan',{command:80});
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert(['guan','zhang'].includes(plan.hero));assert(!plan.swap);
  assert(!E.isPass(E.city(s,plan.to)));assert.equal(E.city(s,plan.to).owner,'wei');
  E.tick(s,.25);assert(hero(s,plan.hero).transfer);
  assert.equal(s.heroes.filter(h=>h.owner==='wei'&&h.city==='wuguan'&&!h.transfer).length,1);
  E.validate(s);
});
test('a besieged post does not release its surplus garrison',()=>{
  const s=game();
  place(s,'cao','changan');place(s,'xia','wan');place(s,'sun','xiangyang');place(s,'zhou','hanzhong');
  place(s,'guan','wuguan',{command:80});place(s,'zhang','wuguan',{command:80});
  s.armies.push({owner:'shu',from:'changan',to:'wuguan',progress:1,troops:300,hero:null});
  assert.equal(E.aiGovernancePlan(s,'wei'),null);
  s.armies.length=0;
  assert(E.aiGovernancePlan(s,'wei'));
});
test('a city with a spare commander releases him just like a pass',()=>{
  const s=game();
  E.city(s,'shangyong').owner='wei';place(s,'zhang','shangyong',{politics:80});
  place(s,'cao','hanzhong');place(s,'guan','hanzhong',{command:85,politics:40});
  place(s,'xia','changan');place(s,'sun','wan');place(s,'zhou','xiangyang');
  const plan=E.aiGovernancePlan(s,'wei');
  assert(plan);assert.equal(plan.hero,'guan');assert(!plan.swap);
  assert.equal(E.city(s,plan.to).owner,'wei');assert(!E.isPass(E.city(s,plan.to)));
  E.tick(s,.25);assert(hero(s,'guan').transfer);assert.equal(hero(s,'cao').city,'hanzhong');E.validate(s);
});
test('AI officer transfers are paced at 7 game seconds',()=>{
  const s=game();for(const id of ['cao','xia','sun','zhou','zhuge'])place(s,id,'changan');
  const transfers=()=>s.heroes.filter(h=>h.owner==='wei'&&h.transfer).length;
  E.tick(s,.25);assert.equal(transfers(),1);
  tick(s,6,false);assert.equal(transfers(),1);
  tick(s,1,false);assert.equal(transfers(),2);
  E.validate(s);
});
test('injured governors use effective command for eligibility and civilian deputies stay available for governance',()=>{
 const s=game(),c=E.city(s,'changan'),h=place(s,'cao',c.id,{command:80,politics:100,might:30,intelligence:90});c.troops=600;c.grain=800;h.injuryRemaining=100;
 assert(E.aiExpeditionPlan(s,c).every(a=>a.hero!==h.id));h.injuryRemaining=0;assert(E.aiExpeditionPlan(s,c).some(a=>a.hero===h.id));
 const admin=place(s,'zhang',c.id,{politics:105});assert.equal(E.aiGovernor(s,c).id,admin.id);assert(E.aiExpeditionPlan(s,c).every(a=>a.hero!==admin.id&&!a.deputies?.includes(admin.id)));
});
function coolingGame(){
  const s=game();
  place(s,'zhang','changan',{command:80,might:98,intelligence:36,politics:32});
  // A 80-potential officer with politics 40 is a real leader even while he holds the
  // governorship, so changan can lend zhang away and still keep one leader at home.
  place(s,'xia','changan',{command:80,might:60,intelligence:50,politics:40});
  place(s,'liu','hanzhong',{command:20,might:20,intelligence:20,politics:60});
  place(s,'sun','wan',{command:20,might:20,intelligence:20,politics:60});
  place(s,'guan','wan');
  place(s,'xu','xiangyang',{command:20,might:20,intelligence:20,politics:60});
  place(s,'zhao','xiangyang');place(s,'huang','xiangyang');
  return s;
}
function moveTo(s,id,city,stats){const h=place(s,id,city,stats);h.army=null;h.transfer=null;return h;}
function removeHero(s,id){Object.assign(hero(s,id),{owner:null,city:null,army:null,transfer:null});}
function arrive(s,id){const h=hero(s,id);for(let i=0;i<400&&h.transfer;i++)E.tick(s,.25);assert.equal(h.transfer,null);return h;}

test('a dispatched officer may return to the city just left during the 90-second cooldown',()=>{
  const s=coolingGame(),plan=E.aiGovernancePlan(s,'wei');
  assert.equal(plan.hero,'zhang');assert.equal(plan.to,'hanzhong');
  E.tick(s,.25);
  assert.equal(hero(s,'zhang').transfer?.destination,'hanzhong');
  arrive(s,'zhang');
  moveTo(s,'liu','changan',{command:20,might:20,intelligence:20,politics:60});
  moveTo(s,'xia','hanzhong',{command:80,might:60,intelligence:50,politics:40});
  const back=E.aiGovernancePlan(s,'wei');
  assert(back);assert.equal(back.hero,'zhang');assert.equal(back.to,'changan');
});

test('the cooldown blocks other destinations until it expires',()=>{
  const s=coolingGame(),plan=E.aiGovernancePlan(s,'wei');
  assert.equal(plan.hero,'zhang');assert.equal(plan.to,'hanzhong');
  E.tick(s,.25);
  arrive(s,'zhang');
  // Shangyong friendly again leaves hanzhong an unguarded rear post, so the only
  // reason nothing moves is the cooldown: zhang is the sole officer who can lead a
  // sortie and every other post already has its administrator.
  E.city(s,'shangyong').owner='wei';
  for(const id of ['xia','guan','zhao','huang','liu','sun','xu'])removeHero(s,id);
  moveTo(s,'liu','hanzhong',{command:20,might:20,intelligence:20,politics:60});
  moveTo(s,'huang','changan',{command:20,might:20,intelligence:20,politics:60});
  moveTo(s,'sun','wan',{command:20,might:20,intelligence:20,politics:60});
  moveTo(s,'xu','shangyong',{command:20,might:20,intelligence:20,politics:60});
  moveTo(s,'zhao','xiangyang',{command:20,might:20,intelligence:20,politics:60});
  assert.equal(E.aiGovernancePlan(s,'wei'),null);
  tick(s,120,false);
  assert.notEqual(hero(s,'zhang').transfer?.destination??hero(s,'zhang').city,'hanzhong');
});
console.log(`${passed} governance tests passed`);
