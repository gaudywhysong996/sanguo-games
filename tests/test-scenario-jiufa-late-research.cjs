const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function grant(s,owner,id){const t=T.find(id);assert(t,id);for(const p of t.requires)grant(s,owner,p);if(!s.research[owner].completed.includes(id))s.research[owner].completed.push(id);}

test('西线转饷按功业、科技和239年1月开放，扣费并改善远征',()=>{
  const s=make('wei'),t=T.find('jf_wei_western_rations'),c=E.city(s,'changan');
  assert.deepEqual(t.requires,['jf_wei_guanlong_supply','jf_wei_ruler_death']);
  s.time=5099;E.tick(s,0);grant(s,'wei','jf_wei_guanlong_supply');
  assert(s.research.wei.completed.includes('jf_wei_ruler_death'));
  for(const city of s.cities)if(city.owner==='wei'){city.money=100000;city.grain=100000;}
  assert.match(E.researchQuote(s,'wei',t.id,c.id).reason,/239年1月/);
  s.time=5100;
  s.research.wei.completed=s.research.wei.completed.filter(id=>id!=='jf_wei_ruler_death');
  assert.match(E.researchQuote(s,'wei',t.id,c.id).reason,/前置/);
  s.research.wei.completed.push('jf_wei_ruler_death');
  const before=E.technologyEffects(s,'wei',T.find('jf_wei_expedition')).sortieGrainReduction;
  const grain=c.grain,money=E.factionMoney(s,'wei'),q=E.startResearch(s,'wei',t.id,c.id);assert(q.ok,q.reason);
  near(q.cost,2800);near(q.moneyCost,2000);near(q.duration,81);
  near(grain-c.grain,q.cost);near(money-E.factionMoney(s,'wei'),q.moneyCost);
  E.tick(s,q.duration);assert(s.research.wei.completed.includes(t.id));
  near(E.technologyEffects(s,'wei',T.find('jf_wei_expedition')).sortieGrainReduction,before+.15);
  near(E.technologyEffects(E.validate(copy(s)),'wei',T.find('jf_wei_expedition')).sortieGrainReduction,before+.15);
});

test('陇右安集需控制天水，完成后增加天水和平民心恢复与城防修复',()=>{
  const s=make('shu'),t=T.find('jf_shu_longyou_settlement'),c=E.city(s,'chengdu'),site=E.city(s,'tianshui');
  assert.deepEqual(t.effects,{siteSupportRecovery:{tianshui:.2},siteRepair:{tianshui:.2}});
  c.grain=100000;for(const city of s.cities)if(city.owner==='shu')city.money=100000;
  assert.match(E.researchQuote(s,'shu',t.id,c.id).reason,/天水/);
  site.owner='shu';site.governor=null;site.publicSupport=50;site.durability=site.maxDurability;
  const grain=c.grain,money=E.factionMoney(s,'shu'),q=E.startResearch(s,'shu',t.id,c.id);assert(q.ok,q.reason);
  near(q.cost,1000);near(q.moneyCost,1200);near(q.duration,60);
  near(grain-c.grain,q.cost);near(money-E.factionMoney(s,'shu'),q.moneyCost);
  E.tick(s,q.duration);assert(s.research.shu.completed.includes(t.id));
  const base=E.validate(copy(s));base.research.shu.completed=base.research.shu.completed.filter(id=>id!==t.id);
  const a=E.city(s,'tianshui'),b=E.city(base,'tianshui');a.publicSupport=b.publicSupport=50;a.durability=a.maxDurability;b.durability=b.maxDurability;
  const common=1+E.technologyBonus(s,'shu','support')+E.technologyBonus(s,'shu','supportRecovery');
  assert(E.publicSupportRate(base,b)>0);near(E.publicSupportRate(s,a),E.publicSupportRate(base,b)*(common+.2)/common);
  near(E.wallRepairRate(s,a),E.wallRepairRate(base,b)*1.2);
  const other=E.city(s,'chengdu'),otherBase=E.city(base,'chengdu');other.publicSupport=otherBase.publicSupport=50;other.durability=other.maxDurability;otherBase.durability=otherBase.maxDurability;
  near(E.publicSupportRate(s,other),E.publicSupportRate(base,otherBase));
  near(E.wallRepairRate(s,other),E.wallRepairRate(base,otherBase));
  a.durability=b.durability=0;assert(E.publicSupportRate(base,b)<0);near(E.publicSupportRate(s,a),E.publicSupportRate(base,b));
  a.durability=a.maxDurability;b.durability=b.maxDurability;
  for(const state of [s,base])state.armies.push({id:'siege-test',owner:'wei',troops:100,progress:1,to:'tianshui'});
  assert(E.publicSupportRate(base,b)<0);near(E.publicSupportRate(s,a),E.publicSupportRate(base,b));
  s.armies.pop();base.armies.pop();
  a.owner=b.owner='wei';a.durability=a.maxDurability;b.durability=b.maxDurability;
  near(E.publicSupportRate(s,a),E.publicSupportRate(base,b));
  near(E.wallRepairRate(s,a),E.wallRepairRate(base,b));
  a.owner=b.owner='shu';near(E.publicSupportRate(s,a),E.publicSupportRate(base,b)*(common+.2)/common);
  const loaded=E.validate(copy(s));near(E.technologyBonus(loaded,'shu','siteSupportRecovery:tianshui'),.2);
  near(E.technologyBonus(loaded,'shu','siteRepair:tianshui'),.2);
});

test('修垣安坊按首次夺城解锁，只加速蜀属长安的正向恢复',()=>{
  const {awardEventTech,completeResearch}=engineExposing('awardEventTech','completeResearch');
  const s=make('shu'),id='jf_shu_changan_restoration',c=E.city(s,'chengdu'),capital=E.city(s,'changan');
  c.grain=100000;c.money=100000;
  Object.assign(capital,{owner:'shu',governor:null,publicSupport:50,durability:60});
  assert.match(E.researchQuote(s,'shu',id,c.id).reason,/前置/);
  assert(awardEventTech(s,'shu','jf_shu_changan_taken'));
  capital.owner='wei';
  assert.match(E.researchQuote(s,'shu',id,c.id).reason,/长安/);
  capital.owner='shu';
  const supportBefore=E.publicSupportRate(s,capital),repairBefore=E.wallRepairRate(s,capital);
  const common=1+E.technologyBonus(s,'shu','support')+E.technologyBonus(s,'shu','supportRecovery');
  const q=E.startResearch(s,'shu',id,c.id);
  assert(q.ok,q.reason);
  assert.deepEqual([q.cost,q.moneyCost,q.duration],[1100,800,20]);
  s.time=s.research.shu.active.readyAt;completeResearch(s);
  assert(s.research.shu.completed.includes(id));
  near(E.wallRepairRate(s,capital),repairBefore*1.6);
  near(E.publicSupportRate(s,capital),supportBefore*(common+.4)/common);
  capital.durability=0;
  const damaged=E.publicSupportRate(s,capital);
  s.research.shu.completed=s.research.shu.completed.filter(key=>key!==id);
  near(E.publicSupportRate(s,capital),damaged);
});

test('渭上转输加速三条走廊的长安运输，报价和实际到货一致',()=>{
  const {completeResearch,advanceSupplyTransports}=engineExposing('completeResearch','advanceSupplyTransports');
  const s=make('shu'),id='jf_shu_wei_river_transport',capital=E.city(s,'changan'),c=E.city(s,'chengdu');
  const origins=['hanzhong','baozhong','chian','wuzhangyuan','yangping','chencang','mei','anding','yinpan','qi','huaili'];
  for(const key of [...origins,'changan','dingjunshan']){
    Object.assign(E.city(s,key),{owner:'shu',governor:null,grain:2000});
  }
  c.grain=100000;c.money=100000;capital.grain=0;
  assert.match(E.researchQuote(s,'shu',id,c.id).reason,/前置/);
  grant(s,'shu','jf_shu_wei_west_supply');
  const routes=origins.map(from=>E.supplyTransportRoute(s,'shu',from,'changan'));
  assert(routes.every(Boolean));
  const unrelated=E.supplyTransportRoute(s,'shu','dingjunshan','changan');
  const relay=E.supplyTransportRoute(s,'shu','hanzhong','baozhong');
  const reverse=E.supplyTransportRoute(s,'shu','changan','hanzhong');
  const cap=E.cityCapacity(capital,s);
  const q=E.startResearch(s,'shu',id,c.id);
  assert(q.ok,q.reason);
  assert.deepEqual([q.cost,q.moneyCost,q.duration],[1350,950,30]);
  s.time=s.research.shu.active.readyAt;completeResearch(s);
  assert.equal(E.cityCapacity(capital,s),Math.round(cap*1.15));
  for(const [i,from] of origins.entries())near(E.supplyTransportRoute(s,'shu',from,'changan').seconds,routes[i].seconds/1.3);
  near(E.supplyTransportRoute(s,'shu','dingjunshan','changan').seconds,unrelated.seconds);
  near(E.supplyTransportRoute(s,'shu','hanzhong','baozhong').seconds,relay.seconds);
  near(E.supplyTransportRoute(s,'shu','changan','hanzhong').seconds,reverse.seconds);

  const convoy=E.dispatchSupplyTransport(s,'shu','hanzhong','changan',500);
  assert(convoy.ok);
  advanceSupplyTransports(s,convoy.time-.01);
  assert.equal(capital.grain,0);
  advanceSupplyTransports(s,.02);
  assert.equal(capital.grain,500);
  capital.owner='wei';
  assert.equal(E.supplyTransportRoute(s,'shu','hanzhong','changan'),null);
});

console.log(`${passed} 九伐后续研究 tests passed`);
