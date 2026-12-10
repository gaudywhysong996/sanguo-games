const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)};
function fixture(){
  const ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceCombatSkills,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');
  h.id='s_lvbu';h.might=105;h.command=96;
  for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
  assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
  const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;
  return {e,s,a,b,h};
}
function extra(f,id){const b={...f.b,id,hero:null,deputies:[],statuses:[],fieldTarget:f.a.id};f.s.armies.push(b);return b;}
function add(f,target,n){for(let i=0;i<n;i++){f.s.time+=2;f.e.applyYuanmenMark(f.s,target,f.a);}}
test('normal hits mark in both directions, blocked hits do not, cooldown is shared',()=>{
  const f=fixture(),{e,s,a,b}=f;
  e.settleHits(s,[{a,b,amount:10,normal:true,field:true}],null,true);assert.equal(e.yuanmenStacks(s,b,a),1);
  e.settleHits(s,[{a:b,b:a,amount:10,normal:true,field:true}],null,true);assert.equal(e.yuanmenStacks(s,b,a),1);
  s.time=2;e.settleHits(s,[{a:b,b:a,amount:0,normal:true,field:true}],null,true);assert.equal(e.yuanmenStacks(s,b,a),1);
  e.settleHits(s,[{a:b,b:a,amount:10,normal:true,field:true}],null,true);assert.equal(e.yuanmenStacks(s,b,a),2);
});
test('sweep picks the two lowest command enemies every six fighting seconds',()=>{
  const f=fixture(),{e,s,a,b}=f,c=extra(f,'c'),d=extra(f,'d');
  const before=[b,c,d].map(x=>x.troops);e.advanceCombatSkills(s,a,5,5,'field',b);assert.deepEqual([b,c,d].map(x=>x.troops),before);
  s.time=6;e.advanceCombatSkills(s,a,1,1,'field',b);assert.equal([b,c,d].filter((x,i)=>x.troops<before[i]).length,2);assert.equal(b.troops,before[0]);assert(c.troops<before[1]&&d.troops<before[2]);
});
test('short disengagement pauses the sweep; five seconds clears progress',()=>{
  const f=fixture(),{e,s,a,b}=f;const step=(battle,seconds)=>e.advanceCombatSkills(s,a,battle?seconds:0,seconds,battle,b);
  step('field',4);s.time=6;step(null,2);step('field',1);const before=b.troops;
  s.time=7;step('field',1);assert(b.troops<before);
  step('field',4);s.time=12;step(null,5);const next=b.troops;step('field',2);assert.equal(b.troops,next);
});
test('active strike consumes up to three primary marks and all marks from two selected secondary enemies',()=>{
  const f=fixture(),{e,s,a,b,h}=f,c=extra(f,'c'),d=extra(f,'d'),other=extra(f,'z');
  for(let i=0;i<4;i++){s.time=i*2;for(const [unit,count] of [[b,4],[c,4],[d,3],[other,1]])if(i<count)e.applyYuanmenMark(s,unit,a);}
  const q=e.quoteSkill(s,h.id,'s_lvbu.yuanmentianwei',b.id);assert(q.ok,JSON.stringify(q));
  const packets=q.plans[0].packets;assert.equal(packets.length,3);assert.equal(packets[0].consume,3);assert.equal(packets[1].consume,4);assert.equal(packets[2].consume,3);
  const might=e.armyCombatStats(s,a).might;assert(Math.abs(packets[0].amount-might*1.15)<1e-7);assert(Math.abs(packets[1].amount-might*.45)<1e-7);assert(Math.abs(packets[2].amount-might*.45)<1e-7);
  assert(e.castSkill(s,h.id,'s_lvbu.yuanmentianwei',b.id).ok);assert.equal(e.yuanmenStacks(s,b,a),1);assert.equal(e.yuanmenStacks(s,c,a),0);assert.equal(e.yuanmenStacks(s,d,a),0);assert.equal(e.yuanmenStacks(s,other,a),1);
  assert.equal(e.castSkill(s,h.id,'s_lvbu.yuanmentianwei',b.id).reason,'cooldown');
});
test('personal defeat through normal settlement restores morale and wounded',()=>{
  const f=fixture(),{e,s,a,b}=f;a.morale=70;a.wounded=100;b.troops=1;
  e.settleHits(s,[{a,b,amount:10,normal:true,field:true}],null,true);assert.equal(a.morale,80);assert(Math.abs(a.wounded-69.86)<1e-7);
});
console.log(`${passed} Shen Lv Bu combat tests passed`);
