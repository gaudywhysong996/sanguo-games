const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)};
function fixture(){
  const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceCombatSkills,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_chengong';
  for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
  assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;
  const friend={...a,id:'ally',hero:null,deputies:[],statuses:[],fieldTarget:b.id};s.armies.push(friend);
  return {e,s,a,b,h,friend};
}
test('battle entry grants allies statuses and active skill targets allies',()=>{
  const f=fixture(),{e,s,a,b,h,friend}=f;e.advanceCombatSkills(s,a,.25,.25,'field',b);
  assert(e.hasStatus(s,a,'sijie'));assert(e.hasStatus(s,friend,'sijie'));assert(e.hasStatus(s,friend,'huace'));
  assert(e.castSkill(s,h.id,'s_chengong.baimensijie',friend.id).ok);assert.equal(s.skillRuntime[h.id+':s_chengong.baimensijie'].readyAt,30);
});
test('deputy can protect an allied faction army in the same field battle',()=>{
  const {e,s,a,b,h,friend}=fixture();a.hero=null;a.deputies=[h.id];friend.owner='wu';s.alliances.push(['shu','wu']);
  e.advanceCombatSkills(s,a,.25,.25,'field',b);assert(e.hasStatus(s,friend,'sijie'));assert(e.castSkill(s,h.id,'s_chengong.baimensijie',friend.id).ok);
});
test('rescues a marked ally once with sacrifice and a ten second shield',()=>{
  const f=fixture(),{e,s,a,b,friend}=f;e.advanceCombatSkills(s,a,.25,.25,'field',b);a.troops=100;friend.troops=10;
  e.settleHits(s,[{a:b,b:friend,amount:20,normal:true,field:true}],null,true);
  assert.equal(a.troops,80);assert.equal(friend.troops,1);const shield=friend.statuses.find(x=>x.type==='shield');assert(shield);assert.equal(shield.shield,80);assert.equal(shield.expiresAt,s.time+10);
  friend.statuses=friend.statuses.filter(x=>x.type!=='shield');e.settleHits(s,[{a:b,b:friend,amount:10,normal:true,field:true}],null,true);assert.equal(friend.troops,0);assert.equal(a.troops,80);
});
test('eight second pulse targets lowest sortie ratio and fifteen second pulse shields marked allies',()=>{
  const {e,s,a,b,friend}=fixture();a.sortieTroops=200;friend.sortieTroops=200;a.troops=200;friend.troops=180;
  e.advanceCombatSkills(s,a,.25,.25,'field',b);friend.troops=100;friend.wounded=50;
  s.time=8;e.advanceCombatSkills(s,a,7.75,7.75,'field',b);
  assert(!e.hasStatus(s,friend,'sijie'));assert(friend.troops>100);assert(e.hasStatus(s,a,'sijie'));
  s.time=15;e.advanceCombatSkills(s,a,7,7,'field',b);assert(e.hasStatus(s,a,'shield'));assert(!e.hasStatus(s,friend,'shield'));
});
test('simultaneous lethal damage or lethal counter prevents rescue',()=>{
  for(const counter of [false,true]){const {e,s,a,b,friend}=fixture();e.advanceCombatSkills(s,a,.25,.25,'field',b);a.troops=10;friend.troops=5;
    let hits;if(counter){e.applyNamedStatus(s,b,'retaliate',20);hits=[{a,b,amount:100,normal:true,field:true},{a:b,b:friend,amount:10,normal:true,field:true}];}
    else hits=[{a:b,b:a,amount:20,normal:true,field:true},{a:b,b:friend,amount:10,normal:true,field:true}];
    e.settleHits(s,hits,null,true);assert.equal(a.troops,0);assert.equal(friend.troops,0);
  }
});
test('a counter absorbed by the rescuer shield does not prevent rescue',()=>{
  const {e,s,a,b,friend}=fixture();e.advanceCombatSkills(s,a,.25,.25,'field',b);a.troops=10;friend.troops=5;
  b.hero=null;assert(e.applyNamedStatus(s,a,'shield',20,a,{shieldAmount:20}));assert(e.hasStatus(s,a,'shield'));e.applyNamedStatus(s,b,'retaliate',20);
  e.settleHits(s,[{a,b,amount:100,normal:true,field:true},{a:b,b:friend,amount:10,normal:true,field:true}],null,true);
  assert.equal(a.troops,8);assert.equal(friend.troops,1);
});
test('loss-triggered reflected damage in the same exchange prevents rescue',()=>{
  const {e,s,a,b,friend}=fixture();e.advanceCombatSkills(s,a,.25,.25,'field',b);a.troops=10;friend.troops=5;
  e.settleHits(s,[{a,b,amount:100,normal:true,field:true},{a:b,b:friend,amount:10,normal:true,field:true}],null,true);
  assert.equal(a.troops,0);assert.equal(friend.troops,0);
});
test('direct skill loss in a field battle can trigger rescue',()=>{
  const {e,s,a,b,friend}=fixture();e.advanceCombatSkills(s,a,.25,.25,'field',b);a.troops=100;friend.troops=5;
  e.dealTroopLoss(s,friend,10,b);assert.equal(friend.troops,1);assert.equal(a.troops,80);
});
test('rescue usage survives two campaign save validations',()=>{
  const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);
  instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));instance._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={settleHits,advanceCombatSkills,'),file);
  const e=instance.exports,s=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')).create('董卓').war;
  const h=s.heroes.find(x=>x.id==='s_chengong');Object.assign(h,{owner:'董卓',city:'luoyang'});h.arrival.status='affiliated';
  const city=e.city(s,'luoyang');city.troops=30000;city.grain=1e7;
  assert(e.send(s,'luoyang','hulao',.1,h.id));assert(e.send(s,'luoyang','hulao',.1,null));
  const [a,friend]=s.armies,b={...friend,id:'a'+s.nextArmy++,owner:'袁绍',statuses:[]};s.armies.push(b);
  for(const u of [a,friend,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===b?a.id:b.id});
  e.advanceCombatSkills(s,a,.25,.25,'field',b);friend.troops=5;e.settleHits(s,[{a:b,b:friend,amount:10,normal:true,field:true}],null,true);
  assert.equal(friend.troops,1);assert(a.skillEvents.rules.find(r=>r.ruleId==='rescue').sortieUsed);
  const copy=x=>JSON.parse(JSON.stringify(x)),first=e.validate(copy(s)),second=e.validate(copy(first));assert.deepEqual(second,first);
  assert(first.armies.find(x=>x.id===a.id).skillEvents.rules.find(r=>r.ruleId==='rescue').sortieUsed);
});
console.log(`${passed} Shen Chengong combat tests passed`);
