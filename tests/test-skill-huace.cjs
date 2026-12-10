const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)};
function fixture(){
  const ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,addHuace:(...args)=>battleEvents.addHuace(...args),addMoushi:(...args)=>battleEvents.addMoushi(...args),'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),lv=s.heroes.find(h=>h.id==='liu'),cg=s.heroes.find(h=>h.id==='zhao');
  lv.id='s_lvbu';cg.id='s_chengong';cg.city='jiangling';
  for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.troops=3000;}
  assert(e.send(s,'jiangling','xiangyang',.25,lv.id));assert(e.send(s,'jiangling','xiangyang',.25,cg.id));assert(e.send(s,'xiangyang','jiangling',.25,'xia'));
  const [a,source,enemy]=s.armies;for(const u of [a,source,enemy])Object.assign(u,{progress:.5,fighting:true});a.fieldTarget=source.fieldTarget=enemy.id;enemy.fieldTarget=a.id;
  assert(e.addHuace(s,a,source));return {e,s,a,source,enemy,lv};
}
test('moushi multiplies all three effective battle attributes and caps at four stacks',()=>{
  const {e,s,a}=fixture(),before=e.armyCombatStats(s,a);
  for(let n=1;n<=5;n++){assert(e.addMoushi(s,a));const stats=e.armyCombatStats(s,a),factor=1+.03*Math.min(n,4);for(const key of ['command','might','intelligence'])assert(Math.abs(stats[key]-before[key]*factor)<1e-8,key);}
});
test('only the next successful cast consumes the cooldown bonus, including after the status expires',()=>{
  const {e,s,a,enemy,lv}=fixture();a.huaceCooldownReady=true;s.time=20;
  assert(!e.quoteSkill(s,lv.id,'s_lvbu.yuanmentianwei','missing').ok);assert.equal(a.huaceCooldownReady,true);
  assert(e.castSkill(s,lv.id,'s_lvbu.yuanmentianwei',enemy.id).ok);assert.equal(s.skillRuntime[lv.id+':s_lvbu.yuanmentianwei'].readyAt,52);assert.equal(a.huaceCooldownReady,undefined);
});
test('a multi-target damaging cast rolls huace at most once and affects the subsequent cooldown',()=>{
  const {e,s,a,enemy,lv}=fixture();const second={...enemy,id:'extra1',hero:null,deputies:[],statuses:[],fieldTarget:a.id},third={...second,id:'extra2'};s.armies.push(second,third);
  s.rngState=1;assert(e.castSkill(s,lv.id,'s_lvbu.yuanmentianwei',enemy.id).ok);
  const mark=a.statuses.find(x=>x.type==='moushi');assert(mark);assert.equal(mark.stacks,1);assert.equal(a.huaceCooldownReady,true);assert.equal(s.skillRuntime[lv.id+':s_lvbu.yuanmentianwei'].readyAt,40);
  s.time=40;assert(e.castSkill(s,lv.id,'s_lvbu.yuanmentianwei',enemy.id).ok);assert.equal(s.skillRuntime[lv.id+':s_lvbu.yuanmentianwei'].readyAt,72);
});
test('fully shielded direct damage does not roll huace or create a bonus',()=>{
  const {e,s,a,enemy,lv}=fixture();assert(e.applyNamedStatus(s,enemy,'shield',20,enemy,{shieldAmount:1000}));
  s.rngState=1;const before=s.rngState;assert(e.castSkill(s,lv.id,'s_lvbu.yuanmentianwei',enemy.id).ok);
  assert.equal(s.rngState,before);assert(!e.hasStatus(s,a,'moushi'));assert.equal(a.huaceCooldownReady,undefined);
});
console.log(`${passed} huace tests passed`);
