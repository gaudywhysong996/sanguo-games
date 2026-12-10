const assert=require('node:assert/strict'),vm=require('node:vm');
const {readBrowserSource}=require('./browser-source.cjs');
const ctx=vm.createContext({console,structuredClone});
for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={applyCasualties:battleEvents.applyCasualties,addSijie:battleEvents.addSijie,addHuace:battleEvents.addHuace,addMoushi:battleEvents.addMoushi,'),ctx);
const E=ctx.GameEngine,copy=x=>JSON.parse(JSON.stringify(x));let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(){
 const s=E.createGame(),h=s.heroes.find(h=>h.id==='liu');s.heroes.push({...copy(h),id:'s_chengong'});
 const source={id:'a1',owner:'shu',from:'jiangling',to:'xiangyang',progress:.5,troops:400,wounded:0,hero:'s_chengong',deputies:[],morale:100,moraleClock:0,injuryClock:0,injuryThreat:null,fighting:true};
 const enemy={...source,id:'a2',owner:'wei',from:'xiangyang',to:'jiangling',hero:null},target={...source,id:'a3',hero:'liu'};s.armies=[source,enemy,target];s.nextArmy=4;return {s,source,enemy,target};
}
test('sijie snapshots troops and restores lost troops or half the wounded',()=>{
 const {s,source,target}=fixture();assert(E.addSijie(s,target,source));let mark=target.statuses.find(x=>x.type==='sijie');assert.equal(mark.sijieTroops,400);assert.equal(mark.expiresAt,20);
 target.troops=300;target.wounded=200;assert(E.addSijie(s,target,source));assert.equal(target.troops,400);assert.equal(target.wounded,100);assert(!E.hasStatus(s,target,'sijie'));assert(E.hasStatus(s,target,'sijieGuard'));assert.equal(target.statuses.find(x=>x.type==='sijieGuard').expiresAt,8);
});
test('sijie adds twenty points to new wounded and stops on consumption or expiry',()=>{
 const f=fixture(),{s,source,target}=f;
 E.applyCasualties(s,target,100);assert(Math.abs(target.wounded-35)<1e-8);
 assert(E.addSijie(s,target,source));E.applyCasualties(s,target,100);assert(Math.abs(target.wounded-90)<1e-8);
 assert(E.addSijie(s,target,source));const wounded=target.wounded;E.applyCasualties(s,target,50);assert(Math.abs(target.wounded-wounded-17.5)<1e-8);
 const g=fixture();assert(E.addSijie(g.s,g.target,g.source));g.s.time=20;E.applyCasualties(g.s,g.target,100);assert(Math.abs(g.target.wounded-35)<1e-8);
});
test('sijie combines with casualty skill bonuses and respects the existing floor ordering',()=>{
 for(const [hero,expected] of [['huangfusong',65],['zhangjiao',70]]){
  const {s,source,target}=fixture(),base=copy(s.heroes.find(h=>h.id==='liu'));
  s.heroes.push({...base,id:hero});target.hero=hero;
  assert(E.addSijie(s,target,source));E.applyCasualties(s,target,100);assert(Math.abs(target.wounded-expected)<1e-8);
 }
});
test('isolation suppresses externally granted sijie wounded bonus',()=>{
 const {s,source,target}=fixture();assert(E.addSijie(s,target,source));assert(E.applyNamedStatus(s,target,'isolation',10));
 E.applyCasualties(s,target,100);assert(Math.abs(target.wounded-35)<1e-8);
});
test('wounded conversion remains capped at one hundred percent',()=>{
 const {s,source,target}=fixture(),base=copy(s.heroes.find(h=>h.id==='liu'));
 s.heroes.push({...base,id:'s_jiangwei',skillValleys:{'s_jiangwei.jiufa':9}},{...base,id:'huangfusong'});target.hero='s_jiangwei';target.deputies=['huangfusong'];
 assert(E.addSijie(s,target,source));E.applyCasualties(s,target,100);assert(Math.abs(target.wounded-100)<1e-8);
});
test('sijie increases the wounded transferred when a marked army is defeated',()=>{
 const {s,source,target}=fixture(),receiver={...target,id:'a4',hero:'liu',statuses:[]};target.hero=null;target.troops=100;s.armies.push(receiver);s.nextArmy=5;
 assert(E.addSijie(s,target,source));const transfers=[];E.applyCasualties(s,target,100,transfers);
 assert.equal(target.troops,0);assert.equal(transfers.length,1);assert(Math.abs(transfers[0].wounded-55)<1e-8);
});
test('sijie restores prior wounded and caps actual troops at 35 percent of snapshot',()=>{
 const a=fixture();assert(E.addSijie(a.s,a.target,a.source));a.target.troops=370;a.target.wounded=100;assert(E.addSijie(a.s,a.target,a.source));assert.equal(a.target.troops,420);assert.equal(a.target.wounded,50);
 const b=fixture();assert(E.addSijie(b.s,b.target,b.source));b.target.troops=100;b.target.wounded=500;assert(E.addSijie(b.s,b.target,b.source));assert.equal(b.target.troops,240);assert.equal(b.target.wounded,360);
 const c=fixture();assert(E.addSijie(c.s,c.target,c.source));c.target.troops=100;c.target.wounded=20;assert(E.addSijie(c.s,c.target,c.source));assert.equal(c.target.troops,120);assert.equal(c.target.wounded,0);
});
test('sijie still consumes and grants guard when healing is blocked',()=>{
 const {s,source,target}=fixture();assert(E.addSijie(s,target,source));target.troops=300;target.wounded=200;assert(E.applyNamedStatus(s,target,'healBlock',10));
 assert(E.addSijie(s,target,source));assert.equal(target.troops,300);assert.equal(target.wounded,200);assert(!E.hasStatus(s,target,'sijie'));assert(E.hasStatus(s,target,'sijieGuard'));
});
test('yuanmen can block sijie healing without blocking the guard',()=>{
 const {s,source,target,enemy}=fixture();s.heroes.push({...copy(s.heroes.find(h=>h.id==='liu')),id:'s_lvbu'});enemy.hero='s_lvbu';
 assert(E.addSijie(s,target,source));target.troops=300;target.wounded=200;assert(E.applyYuanmenMark(s,target,enemy));s.rngState=1972;
 assert(E.addSijie(s,target,source));assert.equal(target.troops,300);assert.equal(target.wounded,200);assert(!E.hasStatus(s,target,'sijie'));assert(E.hasStatus(s,target,'sijieGuard'));
});
test('recuperation cannot increase the final restoration beyond the snapshot cap',()=>{
 const {s,source,target}=fixture();assert(E.addSijie(s,target,source));target.troops=100;target.wounded=500;assert(E.applyNamedStatus(s,target,'recuperate',10));
 assert(E.addSijie(s,target,source));assert(Math.abs(target.troops-240)<1e-8);
});
test('sijie guard reduces normal attacks and pierce ignores it',()=>{
 const {s,source,target,enemy}=fixture(),damage=()=>E.losses(s,enemy,target,0,0,()=>1).b;
 const base=damage();assert(E.addSijie(s,target,source));assert(E.addSijie(s,target,source));assert.equal(damage(),Math.round(base*.85));
 assert(E.applyNamedStatus(s,enemy,'pierce',10));assert(damage()>=base);
});
test('huace retains its source, moushi caps and refreshes even after source leaves',()=>{
 const {s,source,target}=fixture();assert(E.addHuace(s,target,source));s.armies=s.armies.filter(a=>a!==source);
 for(let i=1;i<=5;i++){s.time=i;assert(E.addMoushi(s,target));const m=target.statuses.find(x=>x.type==='moushi');assert.equal(m.stacks,Math.min(i,4));assert.equal(m.expiresAt,s.time+15);assert.equal(m.sourceUnitId,source.id);assert(E.statusEntries(s,target).some(e=>e.name===`谋势·${Math.min(i,4)}层`));}
});
test('phoenix revival preserves undispellable sijie',()=>{
 const Module=require('node:module'),path=require('node:path'),file=require.resolve('../src/engine.js'),instance=new Module(file,module);
 instance.filename=file;instance.paths=Module._nodeModulePaths(path.dirname(file));
 instance._compile(require('./browser-source.cjs').readSource('engine.js').replace('const api={','const api={settleHits,addSijie:battleEvents.addSijie,'),file);
 const engine=instance.exports,s=engine.fieldDuel.create([{hero:'liu',troops:400,side:0,equipment:{main:{treasure:'treasure_凤凰羽衣'}}},{hero:'lvbu',troops:400,side:1},{hero:'s_chengong',troops:400,side:0}],42);
 const [target,enemy,source]=s.armies;for(const a of s.armies){a.progress=.5;a.fighting=true;}assert(engine.addSijie(s,target,source));s.armies=s.armies.filter(a=>a!==source);
 engine.settleHits(s,[{a:enemy,b:target,amount:10000,normal:true,field:true}],null,true);
 assert.equal(target.troops,150);assert(engine.hasStatus(s,target,'sijie'));
});
test('state data rejects bad snapshots and stack counts',()=>{
 const {s,source,target}=fixture();assert(E.addSijie(s,target,source));assert(E.addHuace(s,target,source));assert(E.addMoushi(s,target));
 const sj=copy(target.statuses.find(x=>x.type==='sijie')),ms=copy(target.statuses.find(x=>x.type==='moushi'));
 for(const bad of [{...sj,sijieTroops:-1},{...sj,sourceHeroId:'liu'},{...sj,sourceUnitId:'a2'},{...sj,sourceUnitId:'a999'},{...sj,expiresAt:s.time+21},{...ms,stacks:5},{...ms,nextCooldown:true}])assert.equal(E.applyStatus(s,target,bad),false);
});
test('world save preserves support statuses and rejects corrupted fields on reload',()=>{
 const e=require('../src/engine.js'),G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war;
 const h=s.heroes.find(x=>x.id==='s_chengong');h.owner='董卓';h.city='luoyang';h.arrival.status='affiliated';
 const city=e.city(s,'luoyang');city.troops=30000;city.grain=1e7;assert(e.send(s,'luoyang','hulao',.1,'s_chengong'));const a=s.armies[0];
 assert(e.applyNamedStatus(s,a,'sijie',20,a,{sourceHeroId:'s_chengong'}));assert(e.applyNamedStatus(s,a,'huace',15,a,{sourceHeroId:'s_chengong'}));assert(e.applyNamedStatus(s,a,'moushi',15,a,{sourceHeroId:'s_chengong'}));
 a.huaceCooldownReady=true;
 const first=e.validate(copy(s)),second=e.validate(copy(first));assert.deepEqual(second,first);assert.equal(first.armies[0].huaceCooldownReady,true);
 for(const mutate of [x=>x.armies[0].statuses.find(g=>g.type==='sijie').sijieTroops=-1,x=>x.armies[0].statuses.find(g=>g.type==='moushi').stacks=5,x=>x.armies[0].statuses.find(g=>g.type==='huace').sourceHeroId='liu',x=>x.armies[0].statuses.find(g=>g.type==='huace').sourceUnitId='a999',x=>x.armies[0].huaceCooldownReady=1]){const bad=copy(first);mutate(bad);assert.throws(()=>e.validate(bad));}
});
test('world save retains historical source after support army leaves',()=>{
 const e=require('../src/engine.js'),G=require('../src/scenario-war.js').forScenario(require('../src/scenario-190.js')),s=G.create('董卓').war;
 const h=s.heroes.find(x=>x.id==='s_chengong');h.owner='董卓';h.city='luoyang';h.arrival.status='affiliated';
 const city=e.city(s,'luoyang');city.troops=30000;city.grain=1e7;
 assert(e.send(s,'luoyang','hulao',.1,'s_chengong'));assert(e.send(s,'luoyang','hulao',.1,'lvbu'));
 const [source,target]=s.armies;assert(e.applyNamedStatus(s,target,'huace',15,source,{sourceHeroId:'s_chengong'}));
 s.armies=s.armies.filter(a=>a!==source);h.army=null;h.city='luoyang';
 const first=e.validate(copy(s)),second=e.validate(copy(first));assert.deepEqual(second,first);assert(e.hasStatus(second,second.armies[0],'huace'));
});
console.log(`${passed} god chengong status tests passed`);
