// 西向之议：235年2月授予蜀国的二选一功业。择定前两条都不生效，择定后锁死不可改选；
// 容量按据点类型走 siteCapacity:{kind}:{field}，常驻倍率由 technologyBonus 现读，一次性属性在择定当刻结算一次。
const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js'),S=require('../src/scenario-jiufa.js');
// 本专项移除「人心惶惶」，保持可比较的正向民心恢复基线；「劳民伤财」仍保留，
// 开局民心惩罚与息兵国策的同键叠加由人心惶惶专项覆盖。
const make=player=>{const s=E.createMapGame({mapId:'jiufa',player,rngState:23});s.research.shu.completed=s.research.shu.completed.filter(id=>id!=='jf_shu_mindlow');return s;};
const copy=x=>JSON.parse(JSON.stringify(x));
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol,`${a} != ${b}`);
const tech=T.find('jf_xixiang'),opt=id=>tech.choice.options.find(o=>o.id===id),WEST=opt('west'),BUILD=opt('build');
const due=s=>((tech.trigger.year-s.startYear)*12+tech.trigger.month-s.startMonth)*100;
const calendar=(s,time)=>E.calendarDate(time,s.startYear,s.startMonth);
const kindOf=id=>S.byId[id].kind;
const FIVE=['jiangwan','feiyi','dengzhi','dongjue','qiaozhou'];
function runTo(s,target){for(let guard=0;guard<20000&&s.time<target-1e-6;guard++)E.tick(s,.25);assert(Math.abs(s.time-target)<1e-6,`推进到${target}秒失败，实际${s.time}`);return s;}
const owned=(s,predicate)=>s.cities.filter(c=>c.owner==='shu'&&predicate(c.id));
const passes=s=>owned(s,id=>kindOf(id)==='pass');
const cities=s=>owned(s,id=>kindOf(id)==='city');
const others=s=>owned(s,id=>kindOf(id)!=='pass'&&kindOf(id)!=='city');
// 探路城：本地武将都不在两条国策的名单里，前后比值只剩科技倍率。
function probe(s){const c=s.cities.find(c=>c.owner==='shu'&&kindOf(c.id)==='city'&&!E.localHeroes(s,c).some(h=>FIVE.includes(h.id)||h.id==='s_jiangwei'));assert(c,'缺少不受国策名单影响的蜀国城池');return c;}
function measure(s){
  const c=probe(s),officer=E.localHeroes(s,c).find(h=>h.id!=='s_jiangwei');
  // 兵与存粮都压到远低于上限：驻军上限跟着存粮走，清零会让征兵与生产报价直接归零。
  c.troops=0;c.grain=100;c.money=100;c.publicSupport=60;
  const out={recruit:E.recruitmentRate(s,c),grain:E.grainProduction(s,c),money:E.moneyProduction(s,c),repair:E.wallRepairRate(s,c),support:E.publicSupportRate(s,c)};
  assert(out.recruit>0&&out.grain>0&&out.money>0&&out.repair>0&&out.support>0,`探测值出现零：${JSON.stringify(out)}`);
  out.dispatch=E.expeditionGrain(1000,s,c);
  c.troops=4000;c.grain=1e5;c.money=1e5;
  const q=E.previewExpedition(s,c.id,.2,officer?.id??null);
  assert(q.troops>0&&q.marchCost>0,'预览未领到兵，行军费无从对比');
  out.marchPerSoldier=q.marchCost/q.troops;
  return out;
}
function capacities(s){
  const row=c=>[c.id,E.cityCapacity(c,s),E.cityGrainCapacity(c,s),E.cityMoneyCapacity(c,s)];
  return {pass:passes(s).map(row),city:cities(s).map(row),other:others(s).map(row)};
}
// 按目录原值乘上期望倍率核对整数容量，倍率缺省为一。
function checkCapacities(rows,factor,note){
  for(const [id,garrison,grain,money] of rows){const r=S.siteRules(id);
    assert.equal(garrison,Math.round(r.garrisonCapacity*(factor.garrison??1)),`${note} ${id} 驻军容量`);
    assert.equal(grain,Math.round(r.granaryCapacity*(factor.grain??1)),`${note} ${id} 粮仓容量`);
    assert.equal(money,Math.round(r.vaultCapacity*(factor.money??1)),`${note} ${id} 府库容量`);}
}
const KEYS=['siteCapacity:pass:garrison','siteCapacity:pass:grain','siteCapacity:city:grain','siteCapacity:city:money','siteCapacity:place:garrison','recruitSpeed','sortieGrainReduction','marchMoney','grainSpeed','moneySpeed','support','repair'];
const bonuses=s=>Object.fromEntries(KEYS.map(k=>[k,E.technologyBonus(s,'shu',k)]));
// 开局功业本身就改 recruitSpeed 等键，所以只核对择定前后的差值，不按绝对零断言。
const delta=(a,b)=>{const out={};for(const k of KEYS){const v=b[k]-a[k];if(Math.abs(v)>1e-12)out[k]=+v.toFixed(6);}return out;};
const politics=s=>FIVE.map(id=>s.heroes.find(h=>h.id===id).politics);
// 开局功业的产能窗口（600秒内按 recruitSpeed／grainSpeed 记 −0.3）与国策共用同一批键，
// 所以生产比值按择定前的读数换算，而不是假设基线为零。
const scale=(base,add)=>(1+base+add)/(1+base);
const WEST_DELTA={'siteCapacity:pass:garrison':.2,'siteCapacity:pass:grain':.1,'siteCapacity:city:grain':.1,recruitSpeed:.05,sortieGrainReduction:.05,marchMoney:.05};
const BUILD_DELTA={'siteCapacity:city:grain':.15,'siteCapacity:city:money':.15,grainSpeed:.15,moneySpeed:.05,support:.25,repair:.25};
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}

test('目录条目是二选一功业：235年2月触发、两条国策与剧情文案都在目录里',()=>{
  assert.equal(tech.name,'西向之议');assert.equal(tech.acquisition,'event');assert.equal(tech.branch,'faction');
  assert.equal(tech.cost,0);assert.equal(tech.moneyCost,0);assert.equal(tech.duration,0);assert.deepEqual(tech.requires,[]);
  assert.equal(tech.trigger.type,'scenarioCalendar');
  assert.deepEqual({year:tech.trigger.year,month:tech.trigger.month,once:tech.trigger.once},{year:235,month:2,once:true});
  assert.equal(tech.conditionText,'235年2月自动完成，须在两条国策中择定其一');
  assert.equal(tech.windowEffects,undefined,'择定型功业不设时限窗口');
  assert.equal(tech.choice.autoChoice,'west');assert.deepEqual(tech.choice.options.map(o=>o.id),['west','build']);
  assert.equal(WEST.label,'定西向之策，整军积粮。以姜维为凉州刺史');
  assert.equal(BUILD.label,'先保国治民，息兵劝农，充实府库，不宜轻动');
  for(const o of tech.choice.options)assert(o.description.length>0&&o.details.length>0,o.id);
  assert.deepEqual(WEST.effects.heroAttributes,[{heroId:'s_jiangwei',attributes:{command:2}}]);
  assert.deepEqual(BUILD.effects.heroAttributes,FIVE.map(id=>({heroId:id,attributes:{politics:3}})));
  assert.equal(tech.eventDialog.caption,'成都 · 大将军府');assert.equal(tech.eventDialog.body.length,6);
  assert.equal(tech.eventDialog.body[0],'成都，大将军府。案上铺着两张图。一张是汉中往东，汉水蜿蜒而下，穿过魏兴、上庸的群山，水路在图上画出一道弧线。另一张铺在西侧，祁山、陇西、凉州，山势一层压着一层，望不到头。姜维站在西边那张图前，没有看东边。');
  assert(tech.eventDialog.body.some(line=>line.includes('凉州胡塞之要，进退有据')),'蒋琬的西向主张写在目录里');
  assert(tech.eventDialog.body.some(line=>line.includes('马忠从建宁还朝')));
  assert.equal(T.find('jf_xixiang'),tech,'目录按id唯一');
  const shuEvents=T.treeFor('jiufaShu','jiufa-253').filter(t=>t.acquisition==='event');
  assert.equal(shuEvents.at(-1).id,'jf_shu_hanlong','蜀国功业里北疆的刀的承接条目排在末位');
  assert(shuEvents.indexOf(tech)>=0&&shuEvents.indexOf(tech)<shuEvents.length-1,'本条功业仍在承接条目之前，不锁死相邻位置');
  assert.equal(T.treeFor('jiufaShu','yellow-184'),null);assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
});

test('按开局纪年在235年2月只授予蜀国一次，魏方不领取',()=>{
  assert.equal(due(make('shu')),400,'开局234年10月，每100游戏秒一个月');
  for(const player of ['shu','wei',null]){
    const s=make(player);
    runTo(s,due(s)-.25);
    assert.deepEqual(calendar(s,s.time),{year:235,month:1});
    assert.equal(s.research.shu.completed.includes('jf_xixiang'),false,'235年1月不提前授予');
    E.tick(s,.25);
    assert.deepEqual(calendar(s,s.time),{year:235,month:2});
    assert(s.research.shu.completed.includes('jf_xixiang'),'蜀国功业由蜀方持有');
    assert.equal(s.research.wei.completed.includes('jf_xixiang'),false,'魏方不领取蜀国功业');
    assert.equal(s.research.shu.eventAt.jf_xixiang,due(s));
    for(let i=0;i<400;i++)E.tick(s,.25);
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_xixiang').length,1,'整局只授予一次');
    assert.equal(s.research.shu.eventAt.jf_xixiang,due(s),'重复 tick 不刷新授予时刻');
    E.validate(copy(s));
  }
});

test('玩家方授予后保持待择定且两条都不生效，魏方与旁观按目录自动定西向',()=>{
  const s=make('shu');runTo(s,due(s)-.25);
  const jiangwei=s.heroes.find(h=>h.id==='s_jiangwei'),commandBefore=jiangwei.command,politicsBefore=politics(s);
  const before=capacities(s),base=measure(s),bonusBefore=bonuses(s);
  E.tick(s,.25);
  assert.equal(s.research.shu.eventChoices,undefined,'玩家方不由引擎代定国策');
  assert.deepEqual(bonuses(s),bonusBefore,'待择定时科技读数与授予前一致');
  assert.deepEqual(delta(bonusBefore,bonuses(s)),{});
  checkCapacities(before.pass,{},'授予前');
  const now=capacities(s);
  checkCapacities(now.pass,{},'待择定期间');
  checkCapacities(now.city,{},'待择定期间');
  checkCapacities(now.other,{},'待择定期间');
  assert.deepEqual(now,before,'待择定不改任何容量');
  assert.equal(jiangwei.command,commandBefore,'待择定不加统率');
  assert.deepEqual(politics(s),politicsBefore,'待择定不加政治');
  assert.deepEqual(measure(s),base,'待择定不改生产与出征成本');
  for(const player of ['wei',null]){
    const ai=make(player);runTo(ai,due(ai)-.25);
    const hero=ai.heroes.find(h=>h.id==='s_jiangwei'),held=hero.command,ref=bonuses(ai);
    E.tick(ai,.25);
    assert.deepEqual(ai.research.shu.eventChoices,{jf_xixiang:'west'},'AI 执掌或旁观按 autoChoice 定策');
    assert.deepEqual(delta(ref,bonuses(ai)),WEST_DELTA,'自动定策立即按西向读数');
    assert.equal(hero.command,held+2,'自动定策当刻结算一次性属性');
    assert(ai.logs.some(l=>l.text.includes('西向之议')&&l.text.includes(WEST.label)),'战报记录定策');
    checkCapacities(capacities(ai).pass,{garrison:1.2,grain:1.1},'AI 定西向');
    checkCapacities(capacities(ai).other,{},'小据点与后方');
    E.validate(copy(ai));
    assert.equal(ai.heroes.find(h=>h.id==='s_jiangwei').command,held+2,'读档不重复加统率');
  }
});

test('择定西向：姜维统率加二、关隘驻军加两成、城池与关隘粮仓加一成、征兵与出征成本各降半成',()=>{
  const s=make('shu');runTo(s,due(s));
  const jiangwei=s.heroes.find(h=>h.id==='s_jiangwei'),commandBefore=jiangwei.command,effectiveBefore=E.heroEffectiveStats(jiangwei).command;
  const politicsBefore=politics(s),base=measure(s),before=capacities(s),bonusBefore=bonuses(s);
  const result=E.chooseEventOption(s,'shu','jf_xixiang','west');
  assert.equal(result.ok,true);assert.equal(result.optionId,'west');assert.equal(result.label,WEST.label);
  assert.deepEqual(s.research.shu.eventChoices,{jf_xixiang:'west'});
  assert.equal(jiangwei.command,commandBefore+2,'原始统率加二');
  assert.equal(E.heroEffectiveStats(jiangwei).command,effectiveBefore+2,'有效统率同步加二');
  assert.deepEqual(politics(s),politicsBefore,'息兵名单的政治不受西向影响');
  assert.deepEqual(delta(bonusBefore,bonuses(s)),WEST_DELTA,'西向只改这一组读数');
  const after=capacities(s);
  checkCapacities(after.pass,{garrison:1.2,grain:1.1},'西向');
  checkCapacities(after.city,{grain:1.1},'西向');
  checkCapacities(after.other,{},'西向');
  assert(after.pass.length>0&&after.city.length>0&&after.other.length>0,'三类据点都要有蜀方持有样本');
  for(const row of after.other)assert.deepEqual(row,before.other.find(x=>x[0]===row[0]),`${row[0]} 小据点与后方不参与`);
  near(measure(s).recruit/base.recruit,scale(bonusBefore.recruitSpeed,.05),1e-9);
  // 远征把出兵粮耗的同类读数压到 −2，西向的 −5% 与它同键相加，比值按基线读数换算而非叠乘。
  near(measure(s).dispatch/base.dispatch,(1-(bonusBefore.sortieGrainReduction+.05))/(1-bonusBefore.sortieGrainReduction),1e-3);
  near(measure(s).marchPerSoldier/base.marchPerSoldier,.95,1e-3);
  for(const key of ['grain','money','repair','support'])assert.equal(measure(s)[key],base[key],`${key} 不受西向影响`);
  assert(s.logs.some(l=>l.text.includes('西向之议')&&l.text.includes(WEST.label)));
  for(const again of ['west','build']){const r=E.chooseEventOption(s,'shu','jf_xixiang',again);
    assert.equal(r.ok,false);assert.equal(r.reason,'国策已经择定',again);}
  assert.equal(jiangwei.command,commandBefore+2,'改选失败不再加属性');
  const saved=E.validate(copy(s));E.validate(saved);
  assert.equal(saved.heroes.find(h=>h.id==='s_jiangwei').command,commandBefore+2,'重复读档不再加统率');
  assert.deepEqual(capacities(saved),after);
});

test('择定息兵：五人政治各加三、城池粮仓与府库各加一成半、征粮税收与民心城防恢复提速',()=>{
  const s=make('shu');runTo(s,due(s));
  const jiangwei=s.heroes.find(h=>h.id==='s_jiangwei'),commandBefore=jiangwei.command;
  const politicsBefore=politics(s),base=measure(s),before=capacities(s),bonusBefore=bonuses(s);
  const result=E.chooseEventOption(s,'shu','jf_xixiang','build');
  assert.equal(result.ok,true);assert.equal(result.optionId,'build');
  assert.deepEqual(s.research.shu.eventChoices,{jf_xixiang:'build'});
  assert.deepEqual(politics(s),politicsBefore.map(v=>v+3),'五人政治各加三');
  assert.deepEqual(FIVE.map(id=>E.heroEffectiveStats(s.heroes.find(h=>h.id===id)).politics),politicsBefore.map(v=>v+3),'有效政治同步加三');
  assert.equal(jiangwei.command,commandBefore,'息兵不动统率');
  assert.deepEqual(delta(bonusBefore,bonuses(s)),BUILD_DELTA,'息兵只改这一组读数');
  const after=capacities(s);
  checkCapacities(after.city,{grain:1.15,money:1.15},'息兵');
  checkCapacities(after.pass,{},'息兵');
  checkCapacities(after.other,{},'息兵');
  for(const row of after.pass)assert.deepEqual(row,before.pass.find(x=>x[0]===row[0]),`${row[0]} 关口不随息兵扩容`);
  // 五人政治各加三还会经「本方最强内政官政治」抬升其它城池的产出，所以比值按上限断言，
  // 既锁死一成半的乘数，又不假装政治联锁不存在。
  for(const [key,expect] of [['grain',scale(bonusBefore.grainSpeed,.15)],['money',scale(bonusBefore.moneySpeed,.05)],['repair',scale(bonusBefore.repair,.25)],['support',scale(bonusBefore.support,.25)]]){
    const ratio=measure(s)[key]/base[key];assert(ratio>expect-1e-9&&ratio<expect*1.01,`${key} 比值 ${ratio}，期望约 ${expect}`);}
  for(const key of ['recruit','dispatch']){const ratio=measure(s)[key]/base[key];
    assert(ratio>1-1e-9&&ratio<1.02,`${key} 比值 ${ratio} 不应出现西向的 +5%`);}
  assert(s.logs.some(l=>l.text.includes('西向之议')&&l.text.includes(BUILD.label)));
  const saved=E.validate(copy(s));
  assert.deepEqual(saved.research.shu.eventChoices,{jf_xixiang:'build'});
  assert.deepEqual(politics(saved),politics(s),'读档不重复加政治');
});

test('择定入口只接受已达成且带 choice 的功业',()=>{
  const s=make('shu');
  assert.deepEqual(E.chooseEventOption(s,'shu','jf_xixiang','west'),{ok:false,reason:'功业尚未达成'});
  assert.equal(s.research.shu.eventChoices,undefined,'失败择定不写字段');
  runTo(s,due(s));
  assert.equal(E.chooseEventOption(s,'shu','jf_xixiang','north').reason,'国策选项无效');
  assert.equal(E.chooseEventOption(s,'shu','jf_chengxiang','west').reason,'功业无需择定');
  assert.equal(E.chooseEventOption(s,'shu','no_such_tech','west').reason,'功业或势力无效');
  assert.equal(E.chooseEventOption(s,'wu','jf_xixiang','west').reason,'功业或势力无效');
  assert.equal(s.research.shu.eventChoices,undefined,'无效择定不落档');
  assert.equal(E.chooseEventOption(s,'shu','jf_xixiang','west').ok,true);
  assert.deepEqual(bonuses(s)['siteCapacity:pass:garrison'],.2);
});

test('择定字段被篡改的存档一律拒绝，缺字段的旧档保持待择定',()=>{
  const s=make('shu');runTo(s,due(s));E.chooseEventOption(s,'shu','jf_xixiang','build');
  const good=copy(s);E.validate(good);
  const tamper=[
    [v=>{v.research.shu.eventChoices='build';},/功业国策择定无效/],
    [v=>{v.research.shu.eventChoices=['build'];},/功业国策择定无效/],
    [v=>{v.research.shu.eventChoices={jf_xixiang:'north'};},/功业国策择定无效/],
    [v=>{v.research.shu.eventChoices={jf_xixiang:null};},/功业国策择定无效/],
    [v=>{v.research.shu.eventChoices={jf_zouzhongda:'west'};},/功业国策择定无效/],
    [v=>{v.research.shu.eventChoices={no_such:'west'};},/功业国策择定无效/],
    [v=>{delete v.research.shu.eventChoices.jf_xixiang;v.research.shu.completed=v.research.shu.completed.filter(id=>id!=='jf_xixiang');},/功业/],
  ];
  for(const [mutate,expected] of tamper){const v=copy(good);mutate(v);assert.throws(()=>E.validate(v),expected);}
  // 从未择定是合法状态：字段缺失时 validate 不代玩家决断，也不补效果。
  const legacy=make('shu');runTo(legacy,due(legacy));
  const raw=make('shu');runTo(raw,due(raw)-.25);
  const restored=E.validate(copy(legacy));
  assert.equal(restored.research.shu.eventChoices,undefined,'缺字段不猜测历史决断');
  assert.deepEqual(capacities(restored),capacities(raw),'待择定旧档容量按原值');
  assert.deepEqual(politics(restored),politics(raw),'待择定旧档不改政治');
});

test('易主的据点不再享受容量加成，夺回后按同一目录恢复',()=>{
  const s=make('shu');runTo(s,due(s));E.chooseEventOption(s,'shu','jf_xixiang','west');
  const target=passes(s).find(c=>E.cityCapacity(c,s)!==S.siteRules(c.id).garrisonCapacity);
  assert(target,'关隘应已扩容');
  const raw=S.siteRules(target.id);
  target.owner='wei';
  assert.equal(E.cityCapacity(target,s),raw.garrisonCapacity,'魏方持有按原值');
  assert.equal(E.cityGrainCapacity(target,s),raw.granaryCapacity,'魏方持有粮仓按原值');
  target.owner='shu';
  assert.equal(E.cityCapacity(target,s),Math.round(raw.garrisonCapacity*1.2),'夺回后按蜀方加成');
  assert.equal(E.cityGrainCapacity(target,s),Math.round(raw.granaryCapacity*1.1));
  E.validate(copy(s));
});

console.log(`${passed} 西向之议 tests passed`);
