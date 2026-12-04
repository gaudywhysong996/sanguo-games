const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function fixture(heroId,skill,owner='wei'){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{[heroId]:[skill]})};vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);const tpl=s.heroes.find(h=>h.id==='liu');const h={...copy(tpl),id:heroId,name:heroId,owner,city:s.cities.find(c=>c.owner===owner).id,army:null,transfer:null,retreat:null};s.heroes.push(h);return {e,s,h};}
const T=o=>({might:50,command:50,intelligence:50,politics:50,city:null,...o});
test('诱抚: 招募成功率+10个百分点，封顶95%',()=>{const f=fixture('kuaiyue','kuaiyue.youfu');near(f.e.recruitmentChance(f.s,'wei',.5),.6);near(f.e.recruitmentChance(f.s,'wei',.9),.95);});
test('荐龙: 招募+15个百分点，从敌方城市招募再+5个百分点',()=>{const f=fixture('xu','xu.jianlong');near(f.e.recruitmentChance(f.s,'wei',.5),.65);near(f.e.recruitmentChance(f.s,'wei',.5,T({city:'jiangling'})),.7);});
test('识才: 目标原始武力或统率≥80才+10个百分点',()=>{const f=fixture('sufei','sufei.shicai');near(f.e.recruitmentChance(f.s,'wei',.5,T({might:60})),.5);near(f.e.recruitmentChance(f.s,'wei',.5,T({might:85})),.6);near(f.e.recruitmentChance(f.s,'wei',.5,T({command:90})),.6);});
test('典论/荆襄学府: 目标原始智力或政治≥80才+10个百分点（学府另需君主）',()=>{
  const f=fixture('caopi','caopi.dianlun');near(f.e.recruitmentChance(f.s,'wei',.5,T({intelligence:60})),.5);near(f.e.recruitmentChance(f.s,'wei',.5,T({politics:85})),.6);
  const g=fixture('liubiao','liubiao.jingxiangxuefu');near(g.e.recruitmentChance(g.s,'wei',.5,T({intelligence:85})),.5);   // 非君主无加成
  assert(g.e.setFactionRuler(g.s,'wei','liubiao').ok!==false);near(g.e.recruitmentChance(g.s,'wei',.5,T({intelligence:85})),.6);
});
console.log(`${passed} 招募成功率 tests passed`);
