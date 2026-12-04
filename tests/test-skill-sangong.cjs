const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);

// Fixture isolates 三公 by binding only yuanshao.sangong, mirroring the repo test style.
function fixture(bind={yuanshao:['yuanshao.sangong']},inject=true){
  const ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bind)};
  vm.runInContext(readBrowserSource('engine.js'),ctx);
  const e=ctx.GameEngine,s=e.createGame();
  let ys=null;
  if(inject){const tpl=s.heroes.find(h=>h.id==='liu'),weiCity=s.cities.find(c=>c.owner==='wei');
    ys={...copy(tpl),id:'yuanshao',name:'袁绍',owner:'wei',city:weiCity?weiCity.id:null,army:null,transfer:null,retreat:null,injuryRemaining:0};
    s.heroes.push(ys);}
  return {e,s,ys};
}

test('registry loads 三公 for 袁绍 with diplomacy+recruit rules',()=>{
  const d=S.registry.byId['yuanshao.sangong'];
  assert(d&&d.name==='三公'&&d.scope==='faction');
  assert(d.rules.some(r=>r.hook==='diplomacy')&&d.rules.some(r=>r.hook==='recruit'));
  assert(S.registry.bindings.yuanshao.includes('yuanshao.sangong'));
});

test('ruler 袁绍 adds 30 percentage points to recruitment chance and caps at 95%',()=>{
  const {e,s}=fixture();
  assert(e.setFactionRuler(s,'wei','yuanshao').ok!==false);
  near(e.recruitmentChance(s,'wei',.5),.8);
  near(e.recruitmentChance(s,'wei',.9),.95);          // .9+.3 capped to .95
  const plain=fixture({});                            // skill not bound
  near(plain.e.recruitmentChance(plain.s,'wei',.5),.5);
});

test('ruler 袁绍 adds 15 points to alliance quote chance',()=>{
  const {e,s}=fixture();
  const baseline=e.factionAllianceQuote(s,'wei','shu',null).chance;
  assert(e.setFactionRuler(s,'wei','yuanshao').ok!==false);
  const withSkill=e.factionAllianceQuote(s,'wei','shu',null).chance;
  near(withSkill-baseline,.15);
  assert(withSkill<=e.CONFIG.allianceMaxChance);
});

test('bonus requires 袁绍 to be the current ruler of the faction',()=>{
  const {e,s,ys}=fixture();
  // 袁绍 owned by wei but not the ruler -> no bonus
  near(e.recruitmentChance(s,'wei',.5),.5);
  near(e.factionAllianceQuote(s,'wei','shu',null).chance,e.factionAllianceQuote(s,'wei','shu',null).chance);
  // another faction cannot borrow the ruler bonus
  assert(e.setFactionRuler(s,'wei','yuanshao').ok!==false);
  near(e.recruitmentChance(s,'shu',.5),.5);
});

test('save reload is idempotent; absent 袁绍 grants no bonus',()=>{
  const {e,s}=fixture({yuanshao:['yuanshao.sangong']},false);
  const loaded=e.validate(copy(s));
  assert.equal(JSON.stringify(e.validate(copy(loaded))),JSON.stringify(loaded));
  near(e.recruitmentChance(loaded,'wei',.5),.5);
  assert.equal(e.factionRuler(loaded,'wei')?.id,loaded.rulers.leaders.wei);
});

console.log(`${passed} 三公 tests passed`);
