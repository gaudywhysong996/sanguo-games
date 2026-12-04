const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const internal=engineExposing('awardEventTech');
const merit=T.find('jf_wei_liaodong'),companion=T.find('jf_shu_liaodong');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function atDue(player='shu'){
  const s=make(player);s.time=4100;E.tick(s,0);return s;
}
test('目录声明238年3月、完整剧情、300秒窗口及隐藏蜀方承接',()=>{
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:238,month:3,once:true});
  assert.equal(merit.eventDialog.caption,'成都 · 魏境消息');
  assert.equal(merit.eventDialog.effectText,'魏国远征辽东，蜀汉继续留意关中动向。');
  assert.equal(merit.eventDialog.confirmLabel,'留意魏境军情');assert.equal(merit.eventDialog.body.length,4);
  assert.deepEqual(merit.windowEffects,{duration:300,effects:{rearProduction:-.5}});
  assert(T.visibleMerit(merit));assert(!T.visibleMerit(companion));assert.equal(companion.eventDialog,undefined);
  assert.deepEqual(companion.improves,{jf_shu_mindlow:{supportRecovery:.1}});
  for(const scenario of ['yellow-184','coalition-190'])assert.equal(T.treeFor('jiufaWei',scenario),null);
});
test('三种视角按纪年扣资源一次，兵种同比缩减，读档不重扣或刷新窗口',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player),c=E.city(s,'wei-rear');s.time=4099.75;E.tick(s,0);
    assert(!s.research.wei.completed.includes(merit.id));
    c.troops=2000;c.archers=400;c.shields=200;c.grain=10000;c.money=3000;
    const shu=copy(E.city(s,'shu-rear')),front=copy(E.city(s,'changan')),rng=s.rngState;
    s.time=4100;E.tick(s,0);
    assert.equal(c.troops,500);assert.equal(c.archers,100);assert.equal(c.shields,50);assert.equal(c.wounded,0);
    assert.equal(c.grain,2000);assert.equal(c.money,1000);assert.equal(s.rngState,rng);
    assert.deepEqual(E.city(s,'shu-rear'),shu);assert.deepEqual(E.city(s,'changan'),front);
    assert.equal(s.research.wei.eventAt[merit.id],4100);assert(s.research.shu.completed.includes(companion.id));
    const saved=E.validate(copy(s)),stable=copy(saved);assert.equal(internal.awardEventTech(saved,'wei',merit.id),false);E.validate(saved);assert.deepEqual(saved,stable);
    assert.equal(saved.research.wei.completed.filter(id=>id===merit.id).length,1);
  }
});
test('资源不足不负数，驻军不足不补兵，后方易主不扣敌方库存',()=>{
  for(const owner of ['wei','shu',null]){
    const s=make('shu'),c=E.city(s,'wei-rear');c.owner=owner;c.troops=200;c.grain=100;c.money=50;
    s.time=4100;E.tick(s,0);assert.equal(c.troops,200);
    assert.equal(c.grain,owner==='wei'?0:100);assert.equal(c.money,owner==='wei'?0:50);
  }
});
test('后方三项生产同键减50个百分点，前线与蜀国不变，300秒准时结束',()=>{
  const s=atDue(),base=E.validate(copy(s));base.research.wei.completed=base.research.wei.completed.filter(id=>id!==merit.id);delete base.research.wei.eventAt[merit.id];
  for(const at of [4100,4399.75,4400,4500]){
    s.time=base.time=at;const active=at<4400;
    near(E.technologyBonus(s,'wei','rearProduction')-E.technologyBonus(base,'wei','rearProduction'),active?-.5:0);
    for(const id of ['wei-rear','changan','shu-rear']){
      const c=E.city(s,id),b=E.city(base,id);c.troops=b.troops=100;c.grain=b.grain=100;c.money=b.money=100;
      for(const [read,key] of [[E.recruitmentRate,'recruit'],[E.grainProduction,'grain'],[E.moneyProduction,'money']]){
        const penalty=id==='wei-rear'&&active;
        const denominator=1+E.technologyBonus(base,'wei',key)+E.technologyBonus(base,'wei','rearProduction');
        near(read(s,c),read(base,b)*(penalty?(denominator-.5)/denominator:1));
      }
    }
  }
  E.tick(s,0);const saved=E.validate(copy(s));assert.equal(saved.research.wei.eventAt[merit.id],4100,'到期读档不刷新');
});
test('人心惶惶永久改善10个百分点且允许正值，未完成目标不贡献数值',()=>{
  const s=atDue(),target=T.find('jf_shu_mindlow'),base=copy(s);
  base.research.shu.completed=base.research.shu.completed.filter(id=>id!==companion.id);
  near(E.technologyEffects(s,'shu',target).supportRecovery-E.technologyEffects(base,'shu',target).supportRecovery,.1);
  for(const t of T.treeFor('jiufaShu','jiufa-253'))if(t.improves?.[target.id]&&!s.research.shu.completed.includes(t.id))s.research.shu.completed.push(t.id);
  near(E.technologyEffects(s,'shu',target).supportRecovery,0);
  const shifted={...target,effects:{...target.effects,supportRecovery:-.45}};
  near(E.technologyEffects(s,'shu',shifted).supportRecovery,.05,'基础减益后续减轻时允许改善后为正');
  s.time=5000;near(E.technologyEffects(s,'shu',shifted).supportRecovery,.05);
  s.research.shu.completed=s.research.shu.completed.filter(id=>id!==target.id);near(E.technologyEffects(s,'shu',target).supportRecovery,-.5);
});
test('旧档补授以实际时刻起算，非法授予时间拒绝',()=>{
  const s=make('shu');s.time=4200;E.validate(s);E.tick(s,0);
  assert.equal(s.research.wei.eventAt[merit.id],4200);s.time=4499;near(E.technologyBonus(s,'wei','rearProduction'),-.65);
  s.time=4500;near(E.technologyBonus(s,'wei','rearProduction'),-.15);
  E.tick(s,0);const invalid=copy(s);invalid.research.wei.eventAt[merit.id]=4099;assert.throws(()=>E.validate(invalid),/功业时间/);
});
console.log(`${passed} liaodong tests passed`);
