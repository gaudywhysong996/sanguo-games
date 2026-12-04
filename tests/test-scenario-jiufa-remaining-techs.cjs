const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function grant(s,owner,id){const t=T.find(id);assert(t,id);for(const p of t.requires)grant(s,owner,p);if(!s.research[owner].completed.includes(id))s.research[owner].completed.push(id);}
function fund(s,owner){for(const c of s.cities)if(c.owner===owner){c.grain=100000;c.money=100000;}}
function sortie(s,owner,cityId){const c=E.city(s,cityId);c.troops=5000;c.grain=100000;c.money=100000;c.governor=null;const q=E.previewExpedition(s,c.id,.2,null);assert(q.ok,q.reason);return {grain:q.cost/q.troops,march:q.marchCost/q.troops,troops:q.troops};}

test('目录跳过完全重复的建议并隔离魏蜀科技',()=>{
  const shu=T.treeFor('jiufaShu','jiufa-253'),wei=T.treeFor('jiufaWei','jiufa-253');
  for(const t of [...shu,...wei])assert(!['汉中积粟','汉中营寨'].includes(t.name),`${t.name} 不应重复`);
  const liaison=T.find('jf_shu_longyou_liaison'),transport=T.find('jf_wei_longyou_transport');
  assert(shu.includes(liaison)&&!wei.includes(liaison));assert(wei.includes(transport)&&!shu.includes(transport));
  assert.deepEqual(liaison.requires,['jf_shu_liangzhou']);assert.deepEqual(liaison.improves,{jf_shu_expedition:{marchMoneyIncrease:-.1}});
  assert.deepEqual(transport.requires,['jf_wei_guanzhong_grain']);assert.deepEqual(transport.researchGate,{ownedSite:'tianshui'});
  assert.deepEqual(transport.improves,{jf_wei_expedition:{sortieGrainReduction:.05}});
});

test('陇右联络需真实遥望凉州，支付完成后改善科技当前行军费并与西向独立乘算',()=>{
  const s=make('shu'),id='jf_shu_longyou_liaison',target=T.find('jf_shu_expedition'),c=E.city(s,'chengdu');
  s.time=6300;E.tick(s,0);fund(s,'shu');
  assert.match(E.researchQuote(s,'shu',id,c.id).reason,/前置/);
  E.city(s,'wudu').owner='shu';E.city(s,'wudu').governor=null;E.tick(s,0);
  assert(s.research.shu.completed.includes('jf_shu_liangzhou'));
  assert(E.chooseEventOption(s,'shu','jf_xixiang','west').ok);
  const before=E.technologyEffects(s,'shu',target).marchMoneyIncrease,quotedBefore=sortie(s,'shu',c.id).march;
  near(before,1);near(quotedBefore,.38);
  const grain=c.grain,money=E.factionMoney(s,'shu'),q=E.startResearch(s,'shu',id,c.id);assert(q.ok,q.reason);
  near(q.cost,800);near(q.moneyCost,1500);near(q.duration,70);near(grain-c.grain,q.cost);near(money-E.factionMoney(s,'shu'),q.moneyCost);
  E.tick(s,q.duration);assert(s.research.shu.completed.includes(id));
  near(E.technologyEffects(s,'shu',target).marchMoneyIncrease,.9);const after=sortie(s,'shu',c.id);near(after.march,Math.ceil(after.troops*.2*1.9*.95-1e-9)/after.troops);
  const loaded=E.validate(copy(s));near(E.technologyEffects(loaded,'shu',target).marchMoneyIncrease,.9);near(sortie(loaded,'shu',c.id).march,after.march);
  assert.equal(loaded.research.shu.completed.filter(x=>x===id).length,1);
});

test('陇右转运须关中转粮和天水归魏，支付研究后只改善魏国远征粮耗',()=>{
  const s=make('wei'),id='jf_wei_longyou_transport',target=T.find('jf_wei_expedition'),c=E.city(s,'changan');
  s.time=9900;E.tick(s,0);fund(s,'wei');
  const home=E.city(s,'wei-rear'),tianshui=E.city(s,'tianshui');home.grain=100000;tianshui.grain=100000;E.tick(s,0);
  assert(s.research.wei.completed.includes('jf_wei_guanzhong_grain'),'资源达标后实际授予关中转粮');
  fund(s,'wei');tianshui.owner='shu';assert.match(E.researchQuote(s,'wei',id,c.id).reason,/天水/);tianshui.owner='wei';
  const saved=s.research.wei.completed;s.research.wei.completed=saved.filter(x=>x!=='jf_wei_guanzhong_grain');assert.match(E.researchQuote(s,'wei',id,c.id).reason,/前置/);s.research.wei.completed=saved;
  const before=E.technologyEffects(s,'wei',target).sortieGrainReduction,shuBefore=E.technologyBonus(s,'shu','sortieGrainReduction'),grain=c.grain,money=E.factionMoney(s,'wei');
  const q=E.startResearch(s,'wei',id,c.id);assert(q.ok,q.reason);near(q.cost,1200);near(q.moneyCost,1000);near(q.duration,54);near(grain-c.grain,q.cost);near(money-E.factionMoney(s,'wei'),q.moneyCost);
  E.tick(s,q.duration);assert(s.research.wei.completed.includes(id));near(E.technologyEffects(s,'wei',target).sortieGrainReduction,before+.05);near(E.technologyBonus(s,'shu','sortieGrainReduction'),shuBefore);
  const loaded=E.validate(copy(s));near(E.technologyEffects(loaded,'wei',target).sortieGrainReduction,before+.05);assert.equal(loaded.research.wei.completed.filter(x=>x===id).length,1);
});

test('魏国现有及高平陵后计划全部叠加仍留出功业减耗预算',()=>{
  const s=make('wei');s.time=16000;
  // 后置研究目前因高平陵尚未接入而锁定；只在纯数值推演中模拟完成，不把此状态当合法存档。
  for(const id of ['jf_wei_guanlong_supply','jf_wei_border_rotation','jf_wei_western_rations','jf_wei_longyou_transport','jf_wei_court_coordination','jf_wei_guanlong_corridor','jf_wei_caoshuang_shu','jf_wei_hanzhong_advantage','riverTransport'])grant(s,'wei',id);
  near(E.technologyBonus(s,'wei','sortieGrainReduction'),-.6);near(sortie(s,'wei','changan').grain,3.2);
  s.research.wei.eventAt={jf_wei_caoshuang_shu:s.time};near(E.technologyBonus(s,'wei','sortieGrainReduction'),-.3);near(sortie(s,'wei','changan').grain,2.6);
});
console.log(`${passed} 九伐剩余科技 tests passed`);
