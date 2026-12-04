const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const hero=(s,id)=>s.heroes.find(h=>h.id===id);
const inbound=(s,to)=>s.heroes.filter(h=>h.owner==='wei'&&h.transfer?.destination===to);
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1;for(const c of s.cities){c.governor=null;c.troops=200;c.rate=0;c.grainRate=0;c.grain=4000;}for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});return s;}
function place(s,id,city,stats={}){Object.assign(hero(s,id),{owner:'wei',city,command:30,might:30,intelligence:40,politics:80,...stats});return hero(s,id);}
function tick(s,seconds,ai=true){for(let i=0;i<seconds*4;i++){if(!ai)s.aiClock=0;E.tick(s,.25);}}
// A staged journey uses the same transfer shape the engine writes, so the planner
// sees a real officer on the road rather than a test-only marker.
function send(s,id,to){const h=hero(s,id),route=E.friendlyRoute(s,h.city,to,'wei');assert(route);h.transfer={route,leg:0,progress:0,destination:to,returning:false};h.city=null;return h;}
let probeCount=0;
// A stand-in enemy column carrying the same garrison bookkeeping a real army has,
// so these fixtures can still be archive-validated.
function threat(s,from,to,progress=0){
  const found=s.armies.find(x=>x.owner==='shu'&&x.to===to);if(found){found.progress=progress;return found;}
  const army={id:'probe-'+(++probeCount),owner:'shu',from,to,progress,troops:300,wounded:0,morale:100,moraleClock:0,
    woundedClock:0,camped:false,campClock:0,overflowReturn:false,injuryClock:0,injuryThreat:null,hero:null,deputies:[],units:[]};
  const proto=E.city(s,from);for(const k of Object.keys(proto))if(typeof proto[k]==='number'&&!Object.hasOwn(army,k))army[k]=0;
  s.armies.push(army);return army;}
// wan and changan each keep two officers who can really lead, so neither post is
// stripped when it lends one away.
const base=()=>{const s=game();
  place(s,'cao','wan',{command:85,might:60,intelligence:40,politics:20});
  place(s,'xia','wan',{command:80,might:50,intelligence:40,politics:20});
  place(s,'sun','wan',{politics:90});
  place(s,'guan','changan',{command:85,might:40,intelligence:40,politics:20});
  place(s,'zhou','changan',{politics:95});
  return s;};
const clerk=id=>({command:20,might:20,intelligence:20,politics:90});

test('every candidate carries a category, source, destination and arrival time',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));threat(s,'jiangling','xiangyang');
  const before=JSON.stringify(s),rows=E.aiOfficerCandidates(s,'wei');
  assert.equal(JSON.stringify(s),before,'规划不得改变战局');
  assert(rows.length);
  for(const r of rows){
    assert(Number.isInteger(r.tier)&&r.tier>=1&&r.tier<=7,r.hero+' 缺类别');
    assert(r.from&&r.to&&r.from!==r.to,r.hero+' 缺来源或目的地');
    assert(r.eta>0,r.hero+' 缺预计抵达时间');assert(typeof r.reason==='string'&&r.reason,r.hero+' 缺原因码');
  }
  for(let i=1;i<rows.length;i++){
    assert(rows[i-1].tier<=rows[i].tier,'类别必须先于收益排序');
    if(rows[i-1].tier===rows[i].tier)assert(rows[i-1].score>=rows[i].score,'同类内按收益降序');
  }
  const urgent=rows[0];assert.equal(urgent.tier,1);assert.equal(urgent.to,'xiangyang');
  assert.equal(E.aiGovernancePlan(s,'wei').hero,urgent.hero);
});

test('an urgent commander gap outranks a skill reinforcement of another post',()=>{
  const s=base();place(s,'zhuge','hanzhong',{command:97,might:25,intelligence:100,politics:100});
  place(s,'liu','hanzhong',{command:85,might:40,intelligence:40,politics:20});
  place(s,'zhang','xiangyang',clerk('zhang'));
  threat(s,'jiangling','xiangyang');threat(s,'shangyong','changan',.5);
  const station=E.aiStationPlan(s,'wei');
  assert(station&&station.tier===2,'承压驻城技能仍是合法候选');
  assert(station.score>=12,'旧的门限下这项增援本来就会抢走本轮');
  const rows=E.aiOfficerCandidates(s,'wei');
  assert.equal(rows[0].tier,1);assert.equal(rows[0].to,'xiangyang');
  s.aiClock=9;E.tick(s,.25);
  assert.equal(hero(s,rows[0].hero).transfer?.destination,'xiangyang','紧急缺将城先补上主将');
  assert.equal(hero(s,'zhuge').city,'hanzhong','技能援将不再压过补将');
  assert.deepEqual(inbound(s,station.to).map(h=>h.id),[]);
});

test('a reinforced threatened post still outranks a quiet frontier backfill',()=>{
  const s=game();
  place(s,'cao','wan',{command:85,might:60,intelligence:40,politics:20});
  place(s,'sun','wan',{command:85,might:40,intelligence:40,politics:20});
  place(s,'zhuge','changan',{command:97,might:25,intelligence:100,politics:100});
  place(s,'guan','changan',{command:85,might:40,intelligence:40,politics:20});
  place(s,'zhou','changan',{politics:95});
  place(s,'liu','xiangyang',{command:85,might:40,intelligence:40,politics:20});
  place(s,'xu','xiangyang',{politics:90});
  place(s,'xia','hanzhong',{politics:90});
  threat(s,'jiangling','xiangyang');
  const rows=E.aiOfficerCandidates(s,'wei');
  assert(rows.some(r=>r.tier===3),'安静前线同样缺将,本来会抢在这一轮');
  assert.equal(rows[0].tier,2);assert.equal(rows[0].to,'xiangyang');
  s.aiClock=9;E.tick(s,.25);
  assert.equal(hero(s,'zhuge').transfer?.destination,'xiangyang','守城收益先于安静前线的补位');
});

test('an inbound administrator does not answer a call for a commander',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));place(s,'xu','xiangyang',{politics:85});
  threat(s,'jiangling','xiangyang');
  send(s,'sun','xiangyang');
  assert.equal(inbound(s,'xiangyang').length,1);
  const rows=E.aiOfficerCandidates(s,'wei');
  assert(rows.some(r=>r.tier===1&&r.to==='xiangyang'),'文官在途不封锁主将需求');
  s.aiClock=9;E.tick(s,.25);
  const leaders=inbound(s,'xiangyang').filter(h=>E.aiOfficerRole(h).kind!=='civilian');
  assert.equal(leaders.length,1,'补将确实上路');
  assert(leaders[0].id!=='sun');
});

test('a commander who arrives before the danger already covers the post',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));
  place(s,'guan','hanzhong',{command:85,might:40,intelligence:40,politics:0});
  threat(s,'jiangling','xiangyang');
  send(s,'cao','xiangyang');
  const rows=E.aiOfficerCandidates(s,'wei');
  assert(rows.every(r=>r.to!=='xiangyang'),'在途主将赶得上,不再堆第二人');
  assert.equal(rows[0].tier,4,'紧急名额让位给本轮真正缺的一项任务');
  s.aiClock=9;E.tick(s,.25);
  assert.equal(inbound(s,'xiangyang').length,1,'来将仍只有一名');
  assert(s.heroes.some(h=>h.owner==='wei'&&h.transfer&&h.transfer.destination==='hanzhong'),'没有紧急人选时本轮不空转');
});

test('a commander too slow to outrun the danger leaves room for one closer rescue',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));place(s,'guan','changan',{command:85,might:40,intelligence:40,politics:20});
  place(s,'liu','xiangyang',clerk('liu'));
  threat(s,'jiangling','xiangyang');
  send(s,'guan','xiangyang');
  assert(hero(s,'guan').transfer.leg===0);
  const rows=E.aiOfficerCandidates(s,'wei');
  const rescue=rows.find(r=>r.tier===1&&r.to==='xiangyang');
  assert(rescue,'远方的来将赶不上威胁,近处的人选仍可补位');
  assert(rescue.eta<133,'更近的人选才允许补第二人');
  s.aiClock=9;E.tick(s,.25);
  assert(inbound(s,'xiangyang').length===2,'有边界的补位确实上路');
});

test('two officers already on the road are enough for one post',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));
  threat(s,'jiangling','xiangyang');
  send(s,'cao','xiangyang');send(s,'xia','xiangyang');
  assert(E.aiOfficerCandidates(s,'wei').every(r=>r.to!=='xiangyang'),'不双倍堆积');
});

test('a quiet frontier waits for the officer already on the road',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));place(s,'liu','xiangyang',clerk('liu'));
  send(s,'cao','xiangyang');
  assert(E.aiOfficerCandidates(s,'wei').every(r=>r.to!=='xiangyang'),'安静前线按在途计,哪怕来将很慢');
});

test('a post exchange is one task and moves exactly the two officers',()=>{
  const s=game();E.city(s,'shangyong').owner='wei';
  place(s,'cao','hanzhong',{command:90,might:60,intelligence:60,politics:50});
  place(s,'zhou','wan',{command:20,might:25,intelligence:25,politics:20});
  place(s,'xu','changan');place(s,'sun','xiangyang');
  const rows=E.aiOfficerCandidates(s,'wei'),plan=rows[0];
  assert(plan&&plan.swap,'换防候选应作为一项任务出现');
  assert.equal(plan.tier,5);assert.equal(plan.from,'hanzhong');assert.equal(plan.to,'wan');
  assert.equal(plan.swap.from,'wan');assert.equal(plan.swap.to,'hanzhong');
  assert(plan.eta>0&&plan.swap.eta>0);
  s.aiClock=9;E.tick(s,.25);
  assert.equal(s.heroes.filter(h=>h.owner==='wei'&&h.transfer).length,2,'换防两段合计只算一项调遣');
  assert.equal(hero(s,plan.hero).transfer.destination,plan.to);
  assert.equal(hero(s,plan.swap.hero).transfer.destination,plan.swap.to);
  E.validate(s);
});

test('the arrival estimate uses the faction’s own dispatch speed',()=>{
  const s=base();place(s,'zhang','xiangyang',clerk('zhang'));place(s,'liu','hanzhong',{politics:90});
  threat(s,'jiangling','xiangyang');
  const distance=E.routeDistance(s,E.friendlyRoute(s,'wan','xiangyang','wei'));
  const plain=E.aiOfficerCandidates(s,'wei').find(r=>r.hero==='cao'&&r.to==='xiangyang');
  assert(plain);assert.equal(plain.eta,Math.ceil(distance/E.CONFIG.travelSpeed));
  s.research.wei.completed=['inn'];
  const fast=E.aiOfficerCandidates(s,'wei').find(r=>r.hero==='cao'&&r.to==='xiangyang');
  assert.equal(fast.eta,Math.ceil(distance/(E.CONFIG.travelSpeed/(1-E.technologyBonus(s,'wei','transferTime')))));
  assert(fast.eta<plain.eta,'客栈让调遣更快,抵达时间与路程扣分同步');
});

test('a leaderless front with no legal rescuer still lets the lower tasks run',()=>{
  // Only administrators exist, so the urgent category is a real need with zero
  // legal members. The round must fall through, not idle.
  const s=game();
  place(s,'cao','changan',clerk('cao'));place(s,'zhou','hanzhong',clerk('zhou'));
  place(s,'xia','wan',clerk('xia'));place(s,'sun','wan',clerk('sun'));
  threat(s,'shangyong','hanzhong');
  assert.equal(E.aiOfficerFacts(s,E.city(s,'hanzhong')).leadable.length,0,'承压前线确实无主将');
  const rows=E.aiOfficerCandidates(s,'wei');
  assert(rows.length,'没有合法紧急人选时仍要有下一档任务');
  assert(rows.every(r=>r.tier>=4),JSON.stringify(rows[0]));
  assert.equal(rows[0].to,'xiangyang','空城治理补位应成为本轮任务');
  s.aiClock=9;E.tick(s,.25);
  const moving=s.heroes.filter(h=>h.owner==='wei'&&h.transfer);
  assert.equal(moving.length,1,'本轮必须真的派出一人,不能整轮空转');
  assert.equal(moving[0].transfer.destination,'xiangyang');
  assert.equal(hero(s,'zhou').city,'hanzhong','无人被派往补不了的主将缺口');
  E.validate(s);
});

console.log(`${passed} officer priority and ETA tests passed`);
