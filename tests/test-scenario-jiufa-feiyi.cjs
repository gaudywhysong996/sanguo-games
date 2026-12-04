const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const ID='jf_shu_feiyi_hanzhong',PRE='jf_jiangwan_illness',LABOR='jf_shu_laomin',DUE=6000;
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('费祎驻汉中归属蜀国，保留用户提供的弹窗与数值',()=>{
  const t=T.find(ID);assert(t);assert.equal(t.name,'费祎驻汉中');assert.equal(t.profile,'jiufaShu');assert.equal(t.acquisition,'event');
  assert(t.requires.includes(PRE));assert.equal(t.trigger.year,239);assert.equal(t.trigger.month,10);assert.equal(t.trigger.requiresOwnedSite,'hanzhong');
  assert.deepEqual(t.improves,{[LABOR]:{grain:.05}});assert.deepEqual(t.effects,{siteDurabilityInstant:{hanzhong:10}});
  assert.equal(t.eventDialog.caption,'汉中 · 军府');assert.equal(t.eventDialog.confirmLabel,'清点军粮，修整城防');
  assert.equal(t.eventDialog.effectText,'费祎主持汉中军务，清点粮草，修整城防。随着各处事务逐渐理顺，蜀中征粮将有所恢复。');
  assert.deepEqual(t.eventDialog.body,[
    '蒋琬病笃后，汉中的军政事务仍需有人主持。朝廷商议过后，命费祎料理北方军务，统筹汉中守备与粮草转运。',
    '费祎抵达汉中先召集各营官吏，查看守军名册、仓储簿册和沿途转运的记录。几卷竹简摊开在案上，有的记着各营现存军粮，有的记着道路修缮所需的钱物。',
    '军议之中，有将领提起陇右的动静，认为魏国边地兵马调动，蜀军应当及早筹备，寻找北进的机会。',
    '费祎听后，没有立刻作答。他翻看粮册，问道：“若要出兵，沿途粮草能接应几日？汉中守军所需，又该从何处补足？”',
    '众人商议许久，各营所报并不完全一致。费祎下令先重新核查仓储，清点沿途粮站，再将各处缺额送入军府；汉中田地与百姓的负担，也要一并查明。',
    '随后，又巡视城防，询问修缮所需，命官吏依轻重缓急拨付木石钱粮，不得耽误守备，也不得过度征调百姓。',
    '数日后，新的簿册陆续送到军府。城外运粮的车队往来不绝，墙上的损处也开始修补。北方战事尚无定论，汉中的粮草与守备，却已重新安排起来。'
  ]);
  assert(T.visibleMerit(t));assert(T.treeFor('jiufaShu','jiufa-253').includes(t));assert(!T.treeFor('jiufaWei','jiufa-253').includes(t));
});

test('239年10月边界授予一次，三种视角均归蜀且旧档读写幂等',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player);s.time=DUE-.25;E.tick(s,0);
    assert(s.research.shu.completed.includes(PRE));assert(!s.research.shu.completed.includes(ID));
    const city=E.city(s,'hanzhong');city.durability=20;
    const base=E.technologyEffects(s,'shu',T.find(LABOR)),before=base.grain,wei=E.technologyBonus(s,'wei','grain'),rng=s.rngState;
    s.time=DUE;E.tick(s,0);
    assert(s.research.shu.completed.includes(ID));assert(!s.research.wei.completed.includes(ID));
    assert.equal(s.research.shu.eventAt[ID],DUE);near(city.durability,30);
    const after=E.technologyEffects(s,'shu',T.find(LABOR));near(after.grain,before+.05);
    near(after.money,base.money);near(after.supportRecovery,base.supportRecovery);near(E.technologyBonus(s,'wei','grain'),wei);assert.equal(s.rngState,rng);
    const loaded=E.validate(copy(s));E.tick(loaded,0);E.validate(loaded);
    assert.equal(loaded.research.shu.completed.filter(id=>id===ID).length,1);
    assert.equal(loaded.research.shu.eventAt[ID],DUE);near(E.city(loaded,'hanzhong').durability,30);
    near(E.technologyEffects(loaded,'shu',T.find(LABOR)).grain,before+.05);
  }
});

test('汉中失守则等待，收复后补授；费祎归属和位置不构成门槛',()=>{
  const s=make('shu');s.time=DUE-.25;E.tick(s,0);const city=E.city(s,'hanzhong');
  city.owner='wei';city.governor=null;const feiyi=s.heroes.find(h=>h.id==='feiyi');assert(feiyi);feiyi.owner='wei';
  s.time=DUE;E.tick(s,0);assert(!s.research.shu.completed.includes(ID));
  city.owner='shu';city.durability=20;E.tick(s,0);assert(s.research.shu.completed.includes(ID));near(city.durability,30);
  assert.equal(feiyi.owner,'wei','剧情不强制调动或改变费祎归属');
});

test('改善劳民伤财的当前值可以跨零，修城封顶且围城时即时生效',()=>{
  const s=make('shu');s.time=DUE-.25;E.tick(s,0);const city=E.city(s,'hanzhong');
  s.research.shu.completed.push('jf_shu_shoushi','jf_hanzhong_tuntian');
  const before=E.technologyEffects(s,'shu',T.find(LABOR)).grain;near(before,0);
  const max=E.cityMaxDurability(city,s);city.durability=max-5;
  s.armies.push({id:'feiyi-siege',owner:'wei',troops:100,progress:1,from:'baozhong',to:'hanzhong'});
  s.time=DUE;E.tick(s,0);assert(s.research.shu.completed.includes(ID));near(city.durability,max);
  near(E.technologyEffects(s,'shu',T.find(LABOR)).grain,.05);
  assert.equal(E.publicSupportRate(s,city)<0,true,'围城自然损失规则仍然存在');
});

console.log(`${passed} 费祎驻汉中 tests passed`);
