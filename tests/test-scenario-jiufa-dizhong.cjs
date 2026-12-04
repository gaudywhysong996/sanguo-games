const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js'),S=require('../src/scenario-jiufa.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const near=(a,b,msg)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}${msg?'（'+msg+'）':''}`);
const ID='jf_wei_dizhong',EXPEDITION='jf_wei_expedition',SHU_EXPEDITION='jf_shu_expedition',SITE='wudu';
// 235年12月按开局纪年（234年10月、每100游戏秒一个月）落在1400秒；授予当刻只结算一次。
const DUE=1400;
const fire=(player='shu')=>{const s=make(player);s.time=DUE;E.tick(s,0);return s;};
function quote(s,owner){
  const c=s.cities.find(x=>x.owner===owner&&S.byId[x.id]?.kind==='city');assert(c,`${owner} 缺少用于报价的普通城市`);
  c.troops=5000;c.grain=1e6;c.money=1e6;
  const q=E.previewExpedition(s,c.id,.2,null);assert(q.ok&&q.troops>=30,`${owner} 出兵报价失败：${q.reason}`);
  return {troops:q.troops,grainPerSoldier:q.cost/q.troops,marchPerSoldier:q.marchCost/q.troops};
}
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('魏树新增一项定时功业，蜀树与别的剧本都没有它',()=>{
  const t=T.find(ID);
  assert.equal(t.name,'氐众来附');assert.equal(t.profile,'jiufaWei');assert.equal(t.acquisition,'event');
  assert.deepEqual(t.requires,[]);assert.equal(t.cost+t.moneyCost+t.duration,0);
  assert.equal(t.conditionText,'235年12月自动完成');assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:235,month:12,once:true});
  assert.deepEqual(Object.keys(t.effects),['siteNeutralize']);
  assert.equal(t.effects.siteNeutralize.city,SITE);assert.equal(typeof t.effects.siteNeutralize.reason,'string');
  assert.deepEqual(t.improves,{[EXPEDITION]:{sortieGrainReduction:.2,marchMoneyIncrease:-.1}});
  assert.equal(t.windowEffects,undefined);assert.equal(t.choice,undefined);assert.equal(t.openingEvent,undefined);
  const dialog=t.eventDialog;
  assert.equal(dialog.caption,'成都 · 陇右急报');assert.equal(dialog.effectText,'氐众归魏，陇右生变');
  assert.equal(dialog.confirmLabel,'陇右有变，先稳军心为上');
  assert.deepEqual(dialog.body,[
    '急报自陇右来。',
    '武都氐王苻双、强端率部众六千余人归附魏国。消息传至成都，府中一时无人言语。武都与陇右相接，边地部众向背，往往牵动数郡安危。',
    '蒋琬接过急报，目光停在武都一带。魏国方经北疆之事，如今又得氐众归附，西线声势渐长。若任其安抚整编，日后或成陇右之患；若仓促用兵，蜀中方定，粮道与民力都经不起再度耗损。',
    '案上地图摊开，汉中以北山川重叠，道路曲折，如同蜀汉的未来。'
  ]);
  assert(t.description&&t.details,'卡片要有说明与详情');
  const tree=T.treeFor('jiufaWei','jiufa-253');
  assert(tree.includes(t),'魏国科技树包含氐众来附');
  assert(tree.includes(T.find('jf_wei_chongwenguan')),'魏国科技树包含崇文观');
  assert(tree.includes(T.find('jf_wei_fatigue')),'魏国科技树包含开局研究');
  assert.equal(tree.at(-1).id,'jf_wei_beijiang');assert.equal(T.visibleMerit(t),true);
  assert.equal(T.treeFor('jiufaShu','jiufa-253').some(x=>x.id===ID),false,'蜀方没有伴生条目');
  assert.equal(T.treeFor('jiufaWei','coalition-190'),null);assert.equal(T.treeFor('jiufaWei','yellow-184'),null);
  for(const factionTree of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(factionTree.every(x=>x.id!==ID),'184／190 剧本不带本条');
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.equal(s.research.wei.completed.includes(ID),false,'开局不领取');
    assert.equal(s.research.shu.active,null);assert.equal(s.research.wei.active,null,'不占研究队列');
    assert.equal(E.city(s,SITE).owner,'shu','武都开局属蜀');
  }
});

test('235年12月授予魏国一次，记下授予时刻且重复读档不重授予',()=>{
  const probe=make('shu'),rng=probe.rngState;probe.time=DUE;E.tick(probe,0);
  assert.equal(probe.rngState,rng,'授予当刻不消耗随机数');
  const s=fire();
  assert.equal(s.research.wei.completed.filter(x=>x===ID).length,1,'魏国按纪年领取一次');
  assert.equal(s.research.wei.eventAt[ID],DUE,'授予时刻记入 eventAt');
  assert.equal(s.research.shu.completed.includes(ID),false,'不挂到蜀国名下');
  const early=copy(s);early.research.wei.eventAt[ID]=DUE-1;assert.throws(()=>E.validate(early),/延时功业时间无效/);
  const dup=copy(s);dup.research.wei.completed.push(ID);assert.throws(()=>E.validate(dup),/已研究科技无效/);
  const saved=E.validate(copy(s)),site=JSON.stringify(E.city(saved,SITE));
  assert.equal(saved.research.wei.completed.filter(x=>x===ID).length,1,'读档后仍只有一条');
  saved.time=DUE+90;E.tick(saved,0);
  assert.equal(JSON.stringify(E.city(saved,SITE)),site,'此后推进不再改动武都');
  const legacy=copy(s);legacy.research.wei.completed=legacy.research.wei.completed.filter(x=>x!==ID);delete legacy.research.wei.eventAt[ID];
  E.validate(legacy);assert.equal(legacy.research.wei.completed.includes(ID),false,'旧档缺失时读档不补发');
  legacy.time=DUE;E.tick(legacy,0);assert.equal(legacy.research.wei.completed.filter(x=>x===ID).length,1,'下一次结算补授一次');
});

test('武都不属魏时兵粮钱清空并转中立，留守武将按失守败退',()=>{
  // 先跳到本条前十秒，把更早的定时功业一次性结算完，再按0.25秒步进跨过235年12月，
  // 这样这一秒里只有氐众来附改动据点。
  const s=make('shu');s.time=DUE-10;E.tick(s,0);
  const hero=s.heroes.find(h=>h.city===SITE);
  const neutral=()=>s.cities.filter(c=>!c.owner).map(c=>c.id).sort();
  const before=neutral();
  assert(hero&&hero.owner==='shu','武都有蜀国留守武将');
  for(let g=0;g<80&&s.time<DUE-.25-1e-6;g++)E.tick(s,.25);
  E.tick(s,.25);
  assert.equal(s.time,DUE,'正好落在235年12月那一秒');
  const now=E.city(s,SITE);
  assert.equal(now.owner,null,'本城改为中立');
  for(const key of ['troops','grain','money'])near(now[key],0,`${key} 清空`);
  assert.equal(now.governor,null,'守将随城撤走');
  assert(now.durability>0,'城防耐久未被清零');
  assert.deepEqual(neutral(),[...before,SITE].sort(),'本条只多让武都一座据点转中立');
  const moved=s.heroes.find(h=>h.id===hero.id);
  assert.equal(moved.city,null);assert.equal(moved.owner,'shu','本人仍在本方名册里');
  assert(moved.retreat,'按失守同一条败退口径离场');assert.notEqual(moved.retreat.destination,SITE,'败退目的地不回到无人据点');
  assert(s.logs.some(l=>/武都.*改为中立/.test(l.text)),'战报记下武都转中立');
  const saved=E.validate(copy(s));
  assert.equal(E.city(saved,SITE).owner,null,'中立据点读档合法');
  assert.equal(saved.rngState,s.rngState,'读档校验不消耗随机数');
  assert.equal(JSON.stringify(saved.cities.map(c=>[c.id,c.owner,c.troops,c.grain,c.money])),JSON.stringify(s.cities.map(c=>[c.id,c.owner,c.troops,c.grain,c.money])),'读档不重复清空');
});

test('武都已属魏国时清空整条跳过，只留下远征改善',()=>{
  const s=make('wei'),site=E.city(s,SITE);
  site.owner='wei';site.troops=800;site.grain=900;site.money=70;
  const values=[site.troops,site.grain,site.money,site.durability];
  s.time=DUE;E.tick(s,0);
  assert.equal(s.research.wei.completed.includes(ID),true,'功业照常达成');
  const now=E.city(s,SITE);
  assert.equal(now.owner,'wei','不改变自家归属');
  assert.deepEqual([now.troops,now.grain,now.money,now.durability],values,'库存与耐久原样保留');
  near(E.technologyEffects(s,'wei',T.find(EXPEDITION)).sortieGrainReduction,-2.6,'限时跳过不影响改善');
});

test('改善魏国远征：出兵粮草−2.8→−2.6、行军费+1→+0.9，同键相加不叠乘',()=>{
  const before=make('shu'),after=fire('shu'),t=T.find(EXPEDITION);
  assert.equal(t.improvable,true,'魏国远征接受改善');
  assert.deepEqual(E.technologyEffects(before,'wei',t),{sortieGrainReduction:-2.8,marchMoneyIncrease:1},'授予前按目录基础值');
  near(E.technologyEffects(after,'wei',t).sortieGrainReduction,-2.6,'授予后同键相加');
  near(E.technologyEffects(after,'wei',t).marchMoneyIncrease,.9,'行军费改善');
  const cold=quote(copy(before),'wei'),hot=quote(copy(after),'wei');
  near(cold.grainPerSoldier,7.6,'每人2粮×3.8');near(hot.grainPerSoldier,7.2,'基础粮耗乘3.6');
  near(cold.marchPerSoldier,.4,'每人0.2钱×2');near(hot.marchPerSoldier,.38,'+1−0.1＝×1.9');
  assert.equal(hot.troops,cold.troops,'出兵人数不因本项改变');
  near(E.technologyEffects(after,'shu',T.find(SHU_EXPEDITION)).sortieGrainReduction,-2.8,'蜀国远征不受魏国功业影响');
  near(E.technologyBonus(after,'shu','marchMoneyIncrease'),1);
  const dropped=copy(after);dropped.research.wei.completed=dropped.research.wei.completed.filter(x=>x!==ID);
  near(E.technologyBonus(dropped,'wei','sortieGrainReduction'),-2.8,'摘掉本条即恢复基础惩罚');
  const saved=E.validate(copy(after));
  near(E.technologyEffects(saved,'wei',t).sortieGrainReduction,-2.6,'读档后改善仍在且只算一次');
});

test('只动武都自身：容量读数不变，中立据点不再产出',()=>{
  // 九伐站点规则按对象身份登记，两边都用新建局的原位状态读容量，不做 JSON 克隆。
  const plain=make('shu'),awarded=make('shu');
  awarded.research.wei.completed.push(ID);
  for(const id of ['chengdu','hanzhong','yangping']){
    near(E.cityGrainCapacity(E.city(awarded,id),awarded),E.cityGrainCapacity(E.city(plain,id),plain),`${id} 粮仓容量不变`);
    near(E.cityMoneyCapacity(E.city(awarded,id),awarded),E.cityMoneyCapacity(E.city(plain,id),plain),`${id} 金库容量不变`);
    near(E.cityCapacity(E.city(awarded,id),awarded),E.cityCapacity(E.city(plain,id),plain),`${id} 驻军容量不变`);
  }
  assert.equal(S.byId[SITE].kind,'place','武都是小据点，本来就不计民心与产出');
  const s=fire('shu');
  assert(s.cities.filter(c=>!c.owner).map(c=>c.id).includes(SITE),'授予后武都在中立名单里');
  const site=E.city(s,SITE);site.grain=10;
  near(E.grainProduction(s,site),0,'中立据点不再产粮');
  const moved=fire('shu');moved.time=DUE+50;E.tick(moved,.25);
  assert.equal(E.city(moved,SITE).owner,null,'转中立不因后续结算回退');
  assert(moved.research.wei.completed.includes(ID));
});
console.log(`${passed} 氐众来附 tests passed`);
