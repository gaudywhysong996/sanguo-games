const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function grant(s,owner,id){const t=T.find(id);for(const p of t.requires)grant(s,owner,p);if(!s.research[owner].completed.includes(id))s.research[owner].completed.push(id);}
function perSoldier(s,c){c.troops=5000;c.grain=100000;c.money=100000;const q=E.previewExpedition(s,c.id,.2,null);assert(q.ok,q.reason);return q.cost/q.troops;}

test('魏国粮道研究按日期与前置开放，完成后直接改善远征当前值',()=>{
  for(const [id,due,amount] of [['jf_wei_grain_reserve',1800,.3],['jf_wei_grain_transport',3000,.25],['jf_wei_guanlong_supply',4200,.25]]){
    const s=make('wei'),t=T.find(id),c=E.city(s,'changan');
    s.time=due-1;E.tick(s,.25);
    for(const prerequisite of t.requires)grant(s,'wei',prerequisite);
    c.grain=100000;for(const city of s.cities)if(city.owner==='wei')city.money=100000;
    assert.match(E.researchQuote(s,'wei',id,c.id).reason,/须到/);
    s.time=due;E.tick(s,.25);
    const removed=t.requires[0];s.research.wei.completed=s.research.wei.completed.filter(x=>x!==removed);
    assert.match(E.researchQuote(s,'wei',id,c.id).reason,/前置/);
    s.research.wei.completed.push(removed);
    const before=E.technologyEffects(s,'wei',T.find('jf_wei_expedition')).sortieGrainReduction;
    const quoteBefore=perSoldier(s,c);
    const shuBefore=E.technologyBonus(s,'shu','sortieGrainReduction');
    const quote=E.startResearch(s,'wei',id,c.id);assert(quote.ok,quote.reason);
    near(quote.duration,t.duration*.9); // 崇文观已授予，此后立项缩短10%。
    for(let i=0;s.research.wei.active&&i<500;i++){s.aiClock=0;E.tick(s,.25);}
    assert(s.research.wei.completed.includes(id));
    near(E.technologyEffects(s,'wei',T.find('jf_wei_expedition')).sortieGrainReduction,before+amount);
    near(perSoldier(s,c),quoteBefore-2*amount);
    near(E.technologyBonus(s,'shu','sortieGrainReduction'),shuBefore);
    const loaded=E.validate(copy(s));
    near(E.technologyEffects(loaded,'wei',T.find('jf_wei_expedition')).sortieGrainReduction,before+amount);
  }
});

test('魏国现有全部粮耗改善叠加后仍有惩罚，限时攻势另计',()=>{
  const s=make('wei'),c=E.city(s,'changan');s.time=12000;
  for(const id of ['jf_wei_guanlong_supply','jf_wei_border_rotation','jf_wei_longyou_transport','jf_wei_caoshuang_shu','jf_wei_hanzhong_advantage','riverTransport'])grant(s,'wei',id);
  near(E.technologyEffects(s,'wei',T.find('jf_wei_expedition')).sortieGrainReduction,-1.15);
  near(E.technologyBonus(s,'wei','sortieGrainReduction'),-1.05);
  near(perSoldier(s,c),4.1);
  s.research.wei.eventAt={jf_wei_caoshuang_shu:s.time};
  near(E.technologyBonus(s,'wei','sortieGrainReduction'),-.75);
  near(perSoldier(s,c),3.5);
  s.time+=100;near(E.technologyBonus(s,'wei','sortieGrainReduction'),-1.05);
});

test('汉中营修只在持有的两处据点提高和平修复速度，易主后失效',()=>{
  const s=make('shu'),base=make('shu'),t=T.find('jf_shu_hanzhong_repair');
  assert.deepEqual(t.requires,['jf_shu_frontworks']);
  for(const state of [s,base]){state.time=200;E.tick(state,.25);grant(state,'shu','jf_shu_frontworks');}
  s.research.shu.completed.push(t.id);
  for(const id of ['hanzhong','yangping'])near(E.wallRepairRate(s,E.city(s,id)),E.wallRepairRate(base,E.city(base,id))*1.2);
  near(E.wallRepairRate(s,E.city(s,'baozhong')),E.wallRepairRate(base,E.city(base,'baozhong')));
  for(const id of ['hanzhong','yangping']){
    E.city(s,id).owner='wei';E.city(base,id).owner='wei';
    near(E.wallRepairRate(s,E.city(s,id)),E.wallRepairRate(base,E.city(base,id)));
    E.city(s,id).owner='shu';E.city(base,id).owner='shu';
    near(E.wallRepairRate(s,E.city(s,id)),E.wallRepairRate(base,E.city(base,id))*1.2);
  }
  assert.deepEqual(E.validate(copy(s)).research.shu.completed,s.research.shu.completed);
});
console.log(`${passed} 九伐新增研究 tests passed`);
