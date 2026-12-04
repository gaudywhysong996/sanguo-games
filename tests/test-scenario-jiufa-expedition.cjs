const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js'),S=require('../src/scenario-jiufa.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b,tol=1e-9,msg)=>assert(Math.abs(a-b)<=tol,`${a} != ${b}${msg?'（'+msg+'）':''}`);
const SHU='jf_shu_expedition',WEI='jf_wei_expedition';
// 远征走两条既有出兵通道：粮耗与「河运」「西向之策」同键相加（−2 即按基础的 3 倍计），
// 行军费乘在每人0.2钱的基础军费上；新增配属费、驻扎耗粮与征兵都不在本项范围内。
const strip=(s,...ids)=>{for(const owner of ['shu','wei'])s.research[owner].completed=s.research[owner].completed.filter(x=>!ids.includes(x));return s;};
function quote(s,owner){
  const c=s.cities.find(x=>x.owner===owner&&S.byId[x.id]?.kind==='city');assert(c,`${owner} 缺少用于报价的普通城市`);
  c.troops=5000;c.grain=1e6;c.money=1e6;
  const q=E.previewExpedition(s,c.id,.2,null);assert(q.ok&&q.troops>=30,`${owner} 出兵报价失败：${q.reason}`);
  return {troops:q.troops,grainPerSoldier:q.cost/q.troops,marchPerSoldier:q.marchCost/q.troops,moneyCost:q.moneyCost,marchCost:q.marchCost};
}
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('魏蜀各多一项开局自动完成的远征研究，通用树与别的剧本不受影响',()=>{
  for(const [id,profile] of [[SHU,'jiufaShu'],[WEI,'jiufaWei']]){
    const t=T.find(id);
    assert.equal(t.name,'远征');assert.equal(t.profile,profile);assert.equal(t.acquisition,'research');assert(t.autoCompleteOnStart);
    assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
    assert.deepEqual(t.effects,{sortieGrainReduction:-2.8,marchMoneyIncrease:1});
    assert.equal(t.trigger,undefined);assert.equal(t.windowEffects,undefined);
    assert.equal(t.eventDialog,undefined);assert.equal(t.openingEvent,undefined);
  }
  const shu=T.treeFor('jiufaShu','jiufa-253'),wei=T.treeFor('jiufaWei','jiufa-253');
  assert.equal(shu.indexOf(T.find(SHU)),shu.indexOf(T.find('jf_shu_fatigue'))+1,'蜀国远征接在疲敝之后');
  assert.equal(wei.indexOf(T.find(WEI)),wei.indexOf(T.find('jf_wei_fatigue'))+1,'魏国远征接在疲敝之后');
  assert.equal(wei.some(x=>x.id===SHU),false);assert.equal(shu.some(x=>x.id===WEI),false);
  assert.equal(T.common.some(t=>t.name==='远征'),false,'远征不进通用科技');
  for(const tree of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(tree.every(t=>t.name!=='远征'),'184／190 剧本不带远征');
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaWei','yellow-184'),null);
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.deepEqual(s.research.shu.completed,['jf_chengxiang','jf_shu_fatigue',SHU,'jf_shu_years_at_war','jf_shu_mindlow','jf_shu_laomin']);
    assert.deepEqual(s.research.wei.completed,['jf_wei_fatigue',WEI,'jf_wei_years_at_war','jf_wei_beijiang']);
    assert.equal(s.research.shu.completed.filter(x=>x===SHU).length,1,'蜀方整局只登记一次');
    assert.equal(s.research.wei.completed.filter(x=>x===WEI).length,1,'魏方整局只登记一次');
    assert.equal(s.research.shu.active,null);assert.equal(s.research.wei.active,null,'不占研究队列');
    assert.equal(s.research.shu.eventAt?.[SHU],undefined);assert.equal(s.research.wei.eventAt?.[WEI],undefined,'不记功业时间');
  }
});

test('双方出兵粮草提高280%、行军费翻倍，库存容量与征兵不变',()=>{
  // 九伐据点容量由建局登记的站点规则给出，因此用同一状态就地摘除本项，不做 JSON 克隆。
  const s=make('shu');
  const rows=x=>x.cities.filter(c=>['shu','wei'].includes(c.owner)&&S.byId[c.id]?.kind==='city')
    .map(c=>[E.cityGrainCapacity(c,x),E.cityMoneyCapacity(c,x),E.cityCapacity(c,x),E.recruitmentRate(x,c)]);
  const stock=JSON.stringify(s.cities),hot=rows(s);
  strip(s,SHU,WEI);
  assert.deepEqual(rows(s),hot,'容量与自动征兵读数不因远征改变');
  assert.equal(JSON.stringify(s.cities),stock,'只改运行时报价，不落盘资源');
  const coldShu=quote(s,'shu'),coldWei=quote(s,'wei');
  const back=make('shu'),hotShu=quote(back,'shu'),hotWei=quote(back,'wei');
  for(const [owner,hotRow,coldRow] of [['shu',hotShu,coldShu],['wei',hotWei,coldWei]]){
    assert.equal(hotRow.troops,coldRow.troops,'同一支出兵人数不因此改变');
    near(coldRow.grainPerSoldier,2);near(hotRow.grainPerSoldier,7.6,1e-9,`${owner} 每人2粮→7.6粮`);
    near(coldRow.marchPerSoldier,.2);near(hotRow.marchPerSoldier,.4,1e-9,`${owner} 每人0.2钱→0.4钱`);
    assert.equal(hotRow.moneyCost,hotRow.marchCost,'新增配属费不受远征影响');
  }
  near(E.CONFIG.grainPerSoldier,2);near(E.CONFIG.marchMoneyPerSoldier,.2,1e-9,'基础常量未被改写');
});

test('与西向之策同键相加而非叠乘',()=>{
  const s=make('shu');
  // 只模拟择定记录以核对加法通道；属性发放与择定幂等由西向之议专项覆盖。
  s.research.shu.completed.push('jf_xixiang');s.research.shu.eventAt.jf_xixiang=0;s.research.shu.eventChoices={jf_xixiang:'west'};
  near(E.technologyBonus(s,'shu','sortieGrainReduction'),-2.75,1e-9,'−2.8 与西向 −5% 相加');
  near(E.technologyBonus(s,'shu','marchMoneyIncrease'),1);near(E.technologyBonus(s,'shu','marchMoney'),.05);
  const hot=quote(s,'shu');
  near(hot.grainPerSoldier,7.5,1e-9,'每人7.6粮按基础粮耗抵扣5个百分点后为7.5');
  near(hot.marchPerSoldier,.38);
  const cold=quote(strip(copy(s),SHU,WEI),'shu');
  near(cold.grainPerSoldier,1.9);near(cold.marchPerSoldier,.19,1e-9,'摘掉远征后只剩西向减免');
});

test('旧九伐档只补登记一次，不改资源也不消耗随机',()=>{
  const legacy=strip(make('shu'),SHU,WEI);
  const cities=JSON.stringify(legacy.cities),heroes=JSON.stringify(legacy.heroes),rng=legacy.rngState;
  E.validate(legacy);
  // 补登记按缺失项追加在末尾，登记顺序只影响列表、不影响读数（科技合计按集合取和）。
  assert.deepEqual(legacy.research.shu.completed,['jf_chengxiang','jf_shu_fatigue','jf_shu_years_at_war','jf_shu_mindlow','jf_shu_laomin',SHU]);
  assert.deepEqual(legacy.research.wei.completed,['jf_wei_fatigue','jf_wei_years_at_war','jf_wei_beijiang',WEI]);
  for(const [owner,id] of [['shu',SHU],['wei',WEI]]){
    assert.equal(legacy.research[owner].completed.filter(x=>x===id).length,1,'补齐后整局仍只有一项');
    near(E.technologyBonus(legacy,owner,'sortieGrainReduction'),-2.8);near(E.technologyBonus(legacy,owner,'marchMoneyIncrease'),1);
  }
  assert.equal(JSON.stringify(legacy.cities),cities,'补登记不扣资源');
  assert.equal(JSON.stringify(legacy.heroes),heroes);assert.equal(legacy.rngState,rng);
  const once=JSON.stringify(legacy);E.validate(legacy);assert.equal(JSON.stringify(legacy),once,'重复读档幂等');
  assert.equal(JSON.stringify(E.validate(copy(legacy))),once);
  const dup=copy(legacy);dup.research.wei.completed.push(WEI);assert.throws(()=>E.validate(dup),/已研究科技/);
});
console.log(`${passed} 远征 tests passed`);
