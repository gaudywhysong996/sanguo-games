const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js'),J=require('../src/scenario-jiufa.js'),G=require('../src/scenario-war.js').forScenario(J);
const copy=s=>JSON.parse(JSON.stringify(s)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const make=()=>E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
function source(){const s=make();s.time=1000;E.tick(s,0);assert(s.research.shu.completed.includes('jf_baqiu'));return s;}
function grant(s){s.time=s.research.shu.eventAt.jf_baqiu+30;E.tick(s,0);return s;}
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('Wei catalogue and the requested narrative are isolated to jiufa',()=>{
  const t=T.find('jf_fangwu');assert.equal(t.name,'防吴');assert.equal(t.trigger.owner,'shu');assert.equal(t.trigger.seconds,30);
  assert.equal(t.eventDialog.body[0],'急报！');assert.equal(t.eventDialog.body[1],'自宗预使吴归来，巴丘、永安之备稍解。魏国闻孙权增兵巴丘，也恐东吴北进，急令后方郡县抽调守军、征调粮秣');assert.equal(t.eventDialog.confirmLabel,'还好。。还好。。。');
  assert(T.treeFor('jiufaWei',J.id).includes(t));assert.equal(T.treeFor('jiufaWei','coalition-190'),null);
});
test('cross-faction timer fires at source plus 30 seconds and debits once',()=>{
  const s=source(),c=E.city(s,'wei-rear'),stock={troops:c.troops,grain:c.grain,money:c.money},rng=s.rngState;
  s.time+=29.999;E.tick(s,0);assert.deepEqual(s.research.wei.completed,['jf_wei_fatigue','jf_wei_expedition','jf_wei_years_at_war','jf_wei_beijiang','jf_wei_hanlong','jf_wei_palace']);
  grant(s);assert.deepEqual(s.research.wei.completed,['jf_wei_fatigue','jf_wei_expedition','jf_wei_years_at_war','jf_wei_beijiang','jf_wei_hanlong','jf_wei_palace','jf_fangwu']);assert(!s.research.shu.completed.includes('jf_fangwu'));
  for(const [key,cost] of Object.entries({troops:1000,grain:3000,money:800}))near(c[key],Math.max(0,stock[key]-cost));
  const before=JSON.stringify(c),saved=E.validate(copy(s));E.tick(saved,0);assert.equal(JSON.stringify(E.city(saved,c.id)),before);assert.equal(saved.rngState,rng);
  assert.equal(saved.research.wei.eventAt.jf_fangwu,1030);
});
test('insufficient resources clamp independently at zero',()=>{
  const s=source(),c=E.city(s,'wei-rear');Object.assign(c,{troops:20,grain:0,money:500});grant(s);
  assert.deepEqual([c.troops,c.grain,c.money],[0,0,0]);
});
test('100 second window multiplies all Wei production and leaves Shu unchanged',()=>{
  // 「洛阳·宫室营建」的300秒窗口与本条同用 recruitSpeed／grainSpeed 这两个最终倍率键，
  // 而本用例靠时间跳变把两条都开在窗口里；双方一起摘掉宫室营建，量到的才是本条自己的 ×0.6／×0.7／×0.8。
  const s=grant(source()),base=E.validate(copy(s));
  for(const row of [s,base]){row.research.wei.completed=row.research.wei.completed.filter(x=>x!=='jf_wei_palace');delete row.research.wei.eventAt.jf_wei_palace;}
  base.research.wei.completed=base.research.wei.completed.filter(id=>id!=='jf_fangwu');delete base.research.wei.eventAt.jf_fangwu;
  for(const id of ['wei-rear','changan','chengdu'])for(const state of [s,base]){const c=E.city(state,id);c.troops=0;c.grain=2000;c.money=100;}
  for(const elapsed of [0,99.999,100,150]){
    s.time=base.time=1030+elapsed;
    for(const id of ['wei-rear','changan','chengdu'])for(const [rate,multiplier] of [[E.recruitmentRate,.6],[E.grainProduction,.7],[E.moneyProduction,.8]]){
      const c=E.city(s,id),b=E.city(base,id);assert(rate(base,b)>0);near(rate(s,c),rate(base,b)*(c.owner==='wei'&&elapsed<100?multiplier:1));
    }
  }
});
test('source must exist and invalid early stamps or Wei profile ownership are rejected',()=>{
  const noSource=make();noSource.time=50;E.tick(noSource,0);assert(!noSource.research.wei.completed.includes('jf_fangwu'));
  const early=grant(source());early.research.wei.eventAt.jf_fangwu=1029;assert.throws(()=>E.validate(early),/延时功业时间/);
  const orphan=grant(source());orphan.research.shu.completed=orphan.research.shu.completed.filter(id=>id!=='jf_baqiu');delete orphan.research.shu.eventAt.jf_baqiu;
  assert.throws(()=>E.validate(orphan),/延时功业时间/);
  const wrong=make();wrong.factionTechnologyProfiles.shu='jiufaWei';assert.throws(()=>E.validate(wrong),/功业归属/);
});
test('legacy wrapper enables Wei catalogue without immediate debit or replay',()=>{
  const s=G.create('shu');delete s.war.factionTechnologyProfiles.wei;const stocks=JSON.stringify(s.war.cities);G.validate(s);
  assert.equal(s.war.factionTechnologyProfiles.wei,'jiufaWei');assert.equal(JSON.stringify(s.war.cities),stocks);
  const once=JSON.stringify(s);G.validate(s);assert.equal(JSON.stringify(s),once);
});
console.log(`${passed} Fang Wu tests passed`);
