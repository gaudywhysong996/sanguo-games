const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;const test=(name,run)=>{run();passed++;console.log('PASS '+name)},copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(E.CONFIG.defeatExileWindow,600);

// 荆襄: 巫(吴) owns jiangxia, changsha, chai. Two are handed over without a capture,
// so changsha is the last city actually lost and must fix the resurfacing site.
function fixture({straggler=false,keepArmy=false}={}){
  const s=E.createGame();s.rngState=12345;
  for(const c of s.cities)if(c.owner==='wei'){c.troops=0;c.rate=0;c.grainRate=0;c.moneyRate=0;}
  if(keepArmy)assert(E.send(s,'changsha','chai',.3,null));
  for(const id of ['jiangxia','chai']){const c=E.city(s,id);c.owner='shu';c.governor=null;}
  if(straggler){const h=s.heroes.find(h=>h.id==='sun');h.owner=null;h.city=null;h.exileFrom='wu';}
  E.city(s,'changsha').troops=0;
  assert(E.send(s,'jiangling','changsha',.5,'liu'));
  s.armies.find(a=>a.owner==='shu'&&a.to==='changsha').progress=1;
  E.tick(s,1);
  return s;
}
const wuHeroes=s=>s.heroes.filter(h=>['sun','zhou'].includes(h.id));

test('extinction records the last lost city and sends every officer there within half a year, log included',()=>{
  const s=fixture(),fall=s.factionFall?.wu;
  assert.deepEqual(fall,{cityId:'changsha',at:1});
  assert.equal(E.city(s,'changsha').owner,'shu');
  assert(!['jiangxia','chai'].some(id=>E.city(s,id).owner==='wu'));
  for(const h of wuHeroes(s)){
    assert.equal(h.owner,null);assert.equal(h.city,null);assert.equal(h.army,null);assert.equal(h.retreat,undefined);assert.equal(h.exileFrom,undefined);
    assert.equal(h.exile.city,'changsha');
    assert(h.exile.readyAt>=fall.at);
    assert(h.exile.readyAt<=fall.at+E.CONFIG.defeatExileWindow);
  }
  assert(s.logs.some(l=>l.text.includes('势力灭亡')&&l.text.includes(E.city(s,'changsha').name)));
  assert.equal(JSON.stringify(E.validate(copy(s))),JSON.stringify(E.validate(copy(E.validate(copy(s))))));
});

test('officers surface exactly at their random time as recruitable free agents in the same city',()=>{
  const s=fixture(),sun=s.heroes.find(h=>h.id==='sun'),zhou=s.heroes.find(h=>h.id==='zhou');
  sun.exile.readyAt=s.time+5;
  E.tick(s,4.9);
  assert.equal(s.time,5.9);assert(sun.exile);assert.equal(sun.city,null);
  E.tick(s,.1);
  assert.equal(s.time,6);assert.equal(sun.exile,undefined);assert.equal(sun.owner,null);
  assert.equal(sun.city,'changsha');
  assert.equal(sun.arrival.status,'available');assert.equal(sun.arrival.city,'changsha');
  assert.equal(sun.arrival.year,208);assert.equal(sun.arrival.month,1);assert.equal(sun.arrival.availableAt,0);
  assert.deepEqual(sun.arrival.additionalRecruiters,[]);
  assert(s.logs.some(l=>l.text===`${sun.name}在${E.city(s,'changsha').name}现身，成为在野武将。`));
  assert(E.recruitQuote(s,'sun','changsha').ok);
  assert.equal(zhou.exile.city,'changsha');
  E.validate(copy(s));
});

test('random times are seeded once: identical fixtures match, and a loaded copy ticks identically',()=>{
  const a=fixture(),b=fixture(),times=s=>wuHeroes(s).map(h=>h.exile.readyAt);
  assert.deepEqual(times(a),times(b));
  assert(new Set(times(a)).size>1);
  const loaded=E.validate(copy(a));
  for(let i=0;i<700;i++){E.tick(a,1);E.tick(loaded,1);}
  assert.equal(JSON.stringify(a),JSON.stringify(loaded));
  assert(wuHeroes(a).every(h=>h.owner===null&&h.city==='changsha'&&h.arrival?.status==='available'&&h.exile===undefined));
  E.validate(copy(a));
});

test('homeless officers already tracked by exileFrom join the batch when their faction dies',()=>{
  const s=fixture({straggler:true}),sun=s.heroes.find(h=>h.id==='sun'),zhou=s.heroes.find(h=>h.id==='zhou');
  for(const h of [sun,zhou]){
    assert.equal(h.owner,null);assert.equal(h.city,null);assert.equal(h.exile.city,'changsha');
    assert(h.exile.readyAt>=s.factionFall.wu.at&&h.exile.readyAt<=s.factionFall.wu.at+E.CONFIG.defeatExileWindow);
  }
  assert.equal(sun.exileFrom,undefined);
  E.validate(copy(s));
});

test('a faction still holding a field army is alive: no exile until its last army is gone',()=>{
  const s=fixture({keepArmy:true}),army=s.armies.find(a=>a.owner==='wu');
  assert.equal(E.city(s,'changsha').owner,'shu');
  assert.deepEqual(s.factionFall.wu,{cityId:'changsha',at:null});
  assert(army&&army.troops>0);
  assert(wuHeroes(s).every(h=>h.exile===undefined));
  assert(s.heroes.find(h=>h.id==='sun').owner==='wu');
  E.validate(copy(s));
  army.troops=0;
  E.tick(s,1);
  assert(!s.armies.some(a=>a.owner==='wu'));
  assert(s.factionFall.wu.at>=1&&s.factionFall.wu.at<=s.time);
  for(const h of wuHeroes(s)){
    assert.equal(h.owner,null);assert.equal(h.exile.city,'changsha');
    assert(h.exile.readyAt>=s.factionFall.wu.at&&h.exile.readyAt<=s.factionFall.wu.at+E.CONFIG.defeatExileWindow);
  }
  E.validate(copy(s));
});

test('the resurfacing city is fixed even if it changes hands before the appearance tick',()=>{
  const s=fixture(),c=E.city(s,'changsha');
  for(const id of ['chai']){const t=E.city(s,id);t.troops=0;}
  c.owner='wei';c.governor=null;c.troops=0;s.aiRecruitReadyAt={wei:1e9};
  let guard=0;while(wuHeroes(s).some(h=>h.exile)&&guard++<700)E.tick(s,1);
  assert(guard<700);
  assert.equal(c.owner,'wei');
  for(const h of wuHeroes(s)){
    assert.equal(h.owner,null);assert.equal(h.city,'changsha');assert.equal(h.arrival.city,'changsha');
    assert.equal(h.arrival.status,'available');assert(h.arrival.availableAt<=s.time);
  }
  E.validate(copy(s));
});

test('malformed fall, exile and exileFrom records are rejected without touching valid ones',()=>{
  const base=fixture();
  const reject=mutate=>{const bad=copy(base);mutate(bad);assert.throws(()=>E.validate(bad));};
  for(const fall of [null,[],'x',{cityId:'changsha',at:0,extra:1},{cityId:'nowhere',at:0},{cityId:'changsha',at:-1},{cityId:'changsha',at:'x'},{cityId:'changsha',at:base.time+1}])reject(b=>{b.factionFall.wu=fall;});
  reject(b=>{b.factionFall.nope={cityId:'changsha',at:0};});
  reject(b=>{b.factionFall={};b.heroes.find(h=>h.id==='zhuge').exileFrom='nope';});
  reject(b=>{b.heroes.find(h=>h.id==='liu').exileFrom='wu';});
  for(const exile of [[],{readyAt:-1,city:'changsha'},{readyAt:'x',city:'changsha'},{readyAt:0,city:'nowhere'},{readyAt:0,city:'changsha',extra:1}]){
    reject(b=>{b.heroes.find(h=>h.id==='sun').exile=exile;});
  }
  reject(b=>{b.heroes.find(h=>h.id==='sun').owner='wu';});
  reject(b=>{b.heroes.find(h=>h.id==='sun').city='changsha';});
  reject(b=>{b.heroes.find(h=>h.id==='sun').retreat={readyAt:0,destination:null};});
  const moved=copy(base);
  moved.heroes.find(h=>h.id==='sun').exile.city='chai';
  assert(E.validate(moved));
});

console.log(`${passed} faction exile tests passed`);
