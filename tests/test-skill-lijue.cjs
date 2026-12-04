const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),skill='lijue.zhongbingfanque';
function fixture(bind={liu:[skill]},withEnemy=true){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bind)};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;c.troops=100;}e.city(s,'jiangling').troops=1000;assert(e.send(s,'jiangling','xiangyang',.4,'liu'));const a=s.armies.at(-1);let b=null;if(withEnemy){assert(e.send(s,'xiangyang','jiangling',.4,'xia'));b=s.armies.at(-1);}return {e,s,a,b,c:e.city(s,'xiangyang')};}
test('主将攻城贡献 +20%',()=>{const f=fixture(),base=f.e.CONFIG.siegeWearPerRound*(1+f.e.siegeArmyBonus(f.s,f.a));near(f.e.siegeArmyWear(f.s,f.a,f.c),base*1.2);const g=fixture({});near(g.e.siegeArmyWear(g.s,g.a,g.c),g.e.CONFIG.siegeWearPerRound*(1+g.e.siegeArmyBonus(g.s,g.a)));});
test('每累计交战13秒使守军恐慌8秒；野战不触发',()=>{
  const f=fixture();f.e.advanceCombatSkills(f.s,f.a,15,15,'field',f.b);assert(!f.e.hasStatus(f.s,f.b,'panic'));
  f.a.progress=1;f.e.advanceCombatSkills(f.s,f.a,15,15,'siege',f.c);assert(f.e.hasStatus(f.s,f.c,'panic'));near(f.c.statuses.find(x=>x.type==='panic').expiresAt,8);
});
test('随军占领民心额外多损失5点',()=>{
  const run=withSkill=>{const f=fixture(withSkill?{liu:[skill]}:{},false),c=f.c;c.troops=0;c.publicSupport=50;f.a.progress=1;f.e.tick(f.s,.25);return c.publicSupport;};
  assert.equal(run(false),40);assert.equal(run(true),35);
});
test('schema 拒绝非法占领民心值与事件目标',()=>{
  for(const amount of [0,111,'x']){const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[2].effects[0].amount=amount;assert.throws(()=>S.createRegistry([d]));}
  const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[1].hook='afterDamage';assert.throws(()=>S.createRegistry([d]));
});
console.log(`${passed} 纵兵犯阙 tests passed`);
