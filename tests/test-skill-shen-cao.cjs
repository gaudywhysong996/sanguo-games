const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(){
 const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
 vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,addWeiwu:battleEvents.addWeiwu,stealCaoStats:battleEvents.stealCaoStats,'),ctx);
 const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),h=s.heroes.find(x=>x.id==='liu');h.id='s_cao';h.command=100;h.intelligence=100;h.might=75;
 for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
 assert(e.send(s,'jiangling','xiangyang',.4,h.id));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));
 const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=b.id;b.fieldTarget=a.id;return {e,s,a,b,h};
}
function addEnemy(f,id){const x={...f.b,id,hero:null,deputies:[],statuses:[],fieldTarget:f.a.id};f.s.armies.push(x);return x;}
test('entry and eight-second pulses select up to three enemies and add one layer',()=>{
 const {e,s,a,b}=fixture(),f={e,s,a,b},c=addEnemy(f,'c'),d=addEnemy(f,'d'),z=addEnemy(f,'z');
 e.advanceCombatSkills(s,a,.25,.25,'field',b);assert(e.hasStatus(s,b,'starvation'));assert(e.hasStatus(s,c,'starvation'));assert(e.hasStatus(s,d,'starvation'));assert(!e.hasStatus(s,z,'starvation'));assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,1);
 s.time=8;e.advanceCombatSkills(s,a,7.75,7.75,'field',b);assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,2);
});
test('blocked starvation does not grant a layer',()=>{const {e,s,a,b}=fixture();e.applyNamedStatus(s,b,'insight',20);e.advanceCombatSkills(s,a,.25,.25,'field',b);assert(!e.hasStatus(s,b,'starvation'));assert(!e.hasStatus(s,a,'weiwu'));});
test('area cast deals damage before applying starvation and gains at most one layer',()=>{
 const f=fixture(),{e,s,a,b,h}=f,c=addEnemy(f,'c'),d=addEnemy(f,'d');const q=e.quoteSkill(s,h.id,'s_cao.weiwuhuibian',b.id);assert(q.ok);assert.equal(q.plans[0].packets.length,3);assert.equal(q.plans[0].packets[0].amount,50);
 assert(e.castSkill(s,h.id,'s_cao.weiwuhuibian',b.id).ok);assert([b,c,d].every(x=>x.troops<900&&e.hasStatus(s,x,'starvation')));assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,1);assert.equal(s.skillRuntime[h.id+':s_cao.weiwuhuibian'].readyAt,25);
});
test('steal modifies effective stats, deals damage, and has independent cooldown',()=>{
 const {e,s,a,b,h}=fixture(),before=e.armyCombatStats(s,a),enemyBefore=e.armyCombatStats(s,b);
 const q=e.quoteSkill(s,h.id,'s_cao.duijiudangge',b.id);assert(q.ok);assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);
 const after=e.armyCombatStats(s,a),enemyAfter=e.armyCombatStats(s,b);assert(Math.abs(after.command-before.command-enemyBefore.command*.15)<1e-7);assert(Math.abs(enemyAfter.intelligence-enemyBefore.intelligence*.85)<1e-7);assert(b.troops<900);assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,1);assert.equal(s.skillRuntime[h.id+':s_cao.duijiudangge'].readyAt,40);assert(e.quoteSkill(s,h.id,'s_cao.weiwuhuibian',b.id).ok);
});
test('counter scheme stops attribute theft but not strike damage or the cooldown',()=>{
 const {e,s,a,b,h}=fixture(),before=e.armyCombatStats(s,a);e.applyNamedStatus(s,b,'counterScheme',20);assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);
 assert(b.troops<900);assert(!e.hasStatus(s,b,'caoSteal'));assert(!e.hasStatus(s,a,'caoSteal'));assert(!e.hasStatus(s,a,'weiwu'));assert.equal(e.armyCombatStats(s,a).command,before.command);assert.equal(s.skillRuntime[h.id+':s_cao.duijiudangge'].readyAt,40);
});
test('repeated pulses cap at five layers and short disengagement pauses the clock',()=>{
 const {e,s,a,b}=fixture();const step=(n,battle)=>e.advanceCombatSkills(s,a,battle?n:0,n,battle,b);
 step(4,'field');s.time=6;step(2,null);step(3,'field');assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,1);
 s.time=8;step(1,'field');assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,2);
 for(let i=0;i<5;i++){s.time+=8;step(8,'field');}assert.equal(a.statuses.find(x=>x.type==='weiwu').stacks,5);
});
test('attribute steal does not compound on the same target',()=>{
 const {e,s,a,b,h}=fixture(),initial=e.armyCombatStats(s,b);assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);
 s.time=40;assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);const after=e.armyCombatStats(s,b);assert(Math.abs(after.command-initial.command*.85)<1e-7);assert(Math.abs(after.intelligence-initial.intelligence*.85)<1e-7);
});
test('five weiwu layers boost normal and active damage but not other direct or damage over time',()=>{
 const x=fixture(),y=fixture();for(let i=0;i<5;i++)assert(y.e.addWeiwu(y.s,y.a));
 const normal1=x.e.losses(x.s,x.a,x.b,0,0,()=>1).b,normal2=y.e.losses(y.s,y.a,y.b,0,0,()=>1).b;assert(Math.abs(normal2-normal1*1.4)<=1);
 const origin={heroId:'s_cao',skillId:'s_cao.duijiudangge'};
 for(const options of [{activeSkill:origin},{},{activeSkill:origin,dot:true}]){
  x.b.troops=y.b.troops=900;x.e.dealTroopLoss(x.s,x.b,100,x.a,options);y.e.dealTroopLoss(y.s,y.b,100,y.a,options);
  const loss1=900-x.b.troops,loss2=900-y.b.troops;assert(Math.abs(loss2-loss1*(options.activeSkill&&!options.dot?1.4:1))<1e-7);
 }
});
test('a newly gained layer does not amplify either cast that grants it',()=>{
 for(const id of ['s_cao.weiwuhuibian','s_cao.duijiudangge']){
  const actual=fixture(),control=fixture();
  if(id==='s_cao.weiwuhuibian')control.e.dealTroopLoss(control.s,control.b,control.e.armyCombatStats(control.s,control.a).intelligence*.5,control.a,{activeSkill:{heroId:'s_cao',skillId:id}});
  else{assert(control.e.stealCaoStats(control.s,control.a,control.b));const [stats,enemy]=control.e.combatPairStats(control.s,control.a,control.b);for(const key of ['might','intelligence']){const ratio=Math.min(.5,.15+Math.max(0,stats[key]-enemy[key])*.01);control.e.dealTroopLoss(control.s,control.b,stats[key]*ratio,control.a,{activeSkill:{heroId:'s_cao',skillId:id}});}}
  assert(actual.e.castSkill(actual.s,actual.h.id,id,actual.b.id).ok);assert(Math.abs(actual.b.troops-control.b.troops)<1e-7,id);assert.equal(actual.a.statuses.find(x=>x.type==='weiwu').stacks,1);
 }
});
test('duijiu compares effective stats after theft at zero and five weiwu layers',()=>{
 for(const [layers,expected] of [[0,65.375],[5,91.525]]){const f=fixture();for(let i=0;i<layers;i++)assert(f.e.addWeiwu(f.s,f.a));const before=f.b.troops;assert(f.e.castSkill(f.s,f.h.id,'s_cao.duijiudangge',f.b.id).ok);assert(Math.abs(before-f.b.troops-expected)<1e-7);}
});
test('duijiu independently clamps negative, equal, moderate and large attribute gaps',()=>{
 for(const [might,intelligence,expected] of [[100,120,26.25],[75,100,26.25],[55,80,61.25],[40,65,87.5],[5,30,87.5]]){
  const {e,s,a,b,h}=fixture(),enemy=s.heroes.find(x=>x.id==='xia');enemy.might=might;enemy.intelligence=intelligence;
  assert(e.applyNamedStatus(s,b,'counterScheme',20));const snapshot=JSON.stringify(s),rng=s.rngState;
  const quote=e.quoteSkill(s,h.id,'s_cao.duijiudangge',b.id);assert(quote.ok);assert(Math.abs(quote.plans[0].amount-expected)<1e-7);assert.equal(JSON.stringify(s),snapshot);assert.equal(s.rngState,rng);
  const before=b.troops;assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);assert(Math.abs(before-b.troops-expected)<1e-7,`${might}/${intelligence}`);
 }
});
test('duijiu matches might against the selected target rather than the locked opponent',()=>{
 const f=fixture(),{e,s,a,b,h}=f,selected=addEnemy(f,'selected'),zhang=s.heroes.find(x=>x.id==='zhang');
 const locked=s.heroes.find(x=>x.id==='xia');locked.might=150;zhang.might=10;zhang.city=null;zhang.army=a.id;zhang.owner=a.owner;a.deputies=['zhang'];
 const before=selected.troops;assert(e.castSkill(s,h.id,'s_cao.duijiudangge',selected.id).ok);assert(Math.abs(before-selected.troops-89.75)<1e-7,`实际兵损 ${before-selected.troops}`);
});
test('duijiu two damage packets trigger huace at most once',()=>{
 const {e,s,a,b,h}=fixture(),support={...a,id:'a3',hero:'s_chengong',deputies:[],statuses:[],fieldTarget:b.id};s.nextArmy=4;s.armies.push(support);s.heroes.push({...h,id:'s_chengong',army:support.id});
 assert(e.applyNamedStatus(s,a,'huace',15,support,{sourceHeroId:'s_chengong'}));s.rngState=1;
 assert(e.castSkill(s,h.id,'s_cao.duijiudangge',b.id).ok);assert.equal(a.statuses.find(x=>x.type==='moushi').stacks,1);assert.equal(a.huaceCooldownReady,true);
});
console.log(`${passed} Shen Cao tests passed`);
