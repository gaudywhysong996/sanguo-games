// 正式远征连续失利后的限时蓄兵；骚扰与机会出击由原专项守护。
const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const operations=require('../src/engine-ai-operations.js')({
  city:(s,id)=>s.cities.find(c=>c.id===id),
  allied:(s,a,b)=>a===b||s.alliances.some(pair=>pair.includes(a)&&pair.includes(b))
});
const {beginAssault,observeAssaults,assaultGoal}=operations;
let passed=0;
function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(error){process.exitCode=1;console.error('FAIL '+name+'\n'+error.stack);}}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.time=0;s.aiAssaultMemory=[];return s;}
function finishAttack(s,target,lowest,refilled){
  beginAssault(s,'wei',target);
  target.troops=lowest;
  s.armies.push({owner:'wei',troops:100,operation:{target:target.id}});
  observeAssaults(s,'wei');s.armies.pop();observeAssaults(s,'wei');
  target.troops=refilled;s.time++;observeAssaults(s,'wei');
}
function rallyGame(){
  const s=game();s.rngState=7;
  for(const c of s.cities){c.troops=c.owner==='wei'?0:10000;c.rate=0;c.grainRate=0;c.grain=4000;c.governor=null;}
  E.city(s,'shangyong').troops=2000;
  for(const id of ['hanzhong','changan','wan'])E.city(s,id).troops=1200;
  for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});
  for(const [id,home] of [['xia','hanzhong'],['zhuge','hanzhong'],['guan','changan'],['zhang','changan'],['huang','wan'],['xu','wan']])Object.assign(s.heroes.find(h=>h.id===id),{owner:'wei',city:home,command:75,might:75,intelligence:75,politics:75});
  return s;
}

test('only actual defender replenishment counts, regardless of wall damage',()=>{
  const s=game(),target=E.city(s,'shangyong');target.troops=1000;target.durability=80;
  finishAttack(s,target,600,900);target.durability=0;
  assert.equal(s.aiAssaultMemory[0].failures,1);
  finishAttack(s,target,500,800);
  const row=s.aiAssaultMemory[0];
  assert.equal(row.failures,0);assert.equal(row.holdUntil,s.time+90);assert.equal(row.boostUntil,s.time+270);
  assert.equal(assaultGoal(s,'wei',target,1000),1300);
  E.validate(JSON.parse(JSON.stringify(s)));
});
test('combat records the low point even when replenishment occurs before the next AI decision',()=>{
  const s=game(),target=E.city(s,'shangyong');target.troops=1000;
  beginAssault(s,'wei',target);
  assert(E.dealTroopLoss(s,target,300));
  const row=s.aiAssaultMemory[0];assert(row.lowestTroops<1000);
  target.troops=950;observeAssaults(s,'wei');
  assert.equal(row.failures,1);
});
test('lasting defender losses or capture reset the failure streak',()=>{
  const s=game(),target=E.city(s,'shangyong');target.troops=1000;
  finishAttack(s,target,600,900);assert.equal(s.aiAssaultMemory[0].failures,1);
  finishAttack(s,target,500,500);s.time+=91;observeAssaults(s,'wei');assert.equal(s.aiAssaultMemory[0].failures,0);
  finishAttack(s,target,300,450);assert.equal(s.aiAssaultMemory[0].failures,1);
  beginAssault(s,'wei',target);target.owner='wei';observeAssaults(s,'wei');
  assert.equal(s.aiAssaultMemory[0].failures,0);
});
test('stronger-wave target expires, so the AI cannot wait indefinitely',()=>{
  const s=game(),target=E.city(s,'shangyong');target.troops=1000;
  finishAttack(s,target,600,900);finishAttack(s,target,500,800);
  s.time=s.aiAssaultMemory[0].holdUntil;assert.equal(assaultGoal(s,'wei',target,1000),1300);
  s.time=s.aiAssaultMemory[0].boostUntil;assert.equal(assaultGoal(s,'wei',target,1000),1000);
});
test('the AI resumes its normal attack or harassment choice after expiry',()=>{
  const s=rallyGame(),target=E.city(s,'shangyong');
  s.aiAssaultMemory.push({owner:'wei',target:target.id,failures:0,holdUntil:90,boostUntil:270,tracking:false,pendingUntil:0,initialTroops:2000,lowestTroops:1000,targetOwner:'shu'});
  s.aiClock=9;E.tick(s,.25);
  assert(!s.armies.some(a=>a.owner==='wei'&&a.operation?.target===target.id));
  const resumed=rallyGame();resumed.time=270;
  resumed.aiAssaultMemory.push({...s.aiAssaultMemory[0]});resumed.aiClock=9;E.tick(resumed,.25);
  assert(resumed.armies.some(a=>a.owner==='wei'&&E.armyDestination(a)===target.id));
  E.validate(s);E.validate(resumed);
});
test('missing old-save history starts empty and forged history is rejected',()=>{
  const s=game();delete s.aiAssaultMemory;
  E.validate(s);assert.deepEqual(s.aiAssaultMemory,[]);
  const once=JSON.stringify(s);E.validate(s);assert.equal(JSON.stringify(s),once);
  const target=E.city(s,'shangyong');beginAssault(s,'wei',target);
  const saved=JSON.stringify(s);E.validate(JSON.parse(saved));
  const bad=JSON.parse(saved);bad.aiAssaultMemory[0].failures=3;
  assert.throws(()=>E.validate(bad),/AI蓄兵记录无效/);
  const stuck=JSON.parse(saved);stuck.aiAssaultMemory[0].holdUntil=1e9;stuck.aiAssaultMemory[0].boostUntil=1e9;
  assert.throws(()=>E.validate(stuck),/AI蓄兵记录无效/);
});
console.log(passed+' AI assault reserve tests passed');
