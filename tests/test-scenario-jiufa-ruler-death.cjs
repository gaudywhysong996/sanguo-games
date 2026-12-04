const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js'),S=require('../src/scenario-jiufa.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const internal=engineExposing('awardEventTech'),merit=T.find('jf_wei_ruler_death');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('魏主过世为238年1月魏国功业，完整剧情和200秒征兵窗口由目录声明',()=>{
  assert.deepEqual(merit.trigger,{type:'scenarioCalendar',year:238,month:1,once:true});
  assert.equal(merit.profile,'jiufaWei');assert(T.visibleMerit(merit));assert.deepEqual(merit.requires,[]);
  assert.equal(merit.cost+merit.moneyCost+merit.duration,0);
  assert.deepEqual(merit.windowEffects,{duration:200,effects:{recruit:-.1}});
  assert.equal(merit.eventDialog.caption,'成都 · 消息');assert.equal(merit.eventDialog.confirmLabel,'继续探听魏廷消息');
  assert.equal(merit.eventDialog.effectText,'魏主去世，新君继位，魏廷由曹爽与司马懿辅政。魏国征兵暂受影响，待朝局稳定后将有所恢复。');
  assert.equal(merit.eventDialog.body.length,5);assert(merit.eventDialog.body.at(-1).endsWith('恐怕不是一道遗诏说得清的'));
  assert(!T.treeFor('jiufaShu','jiufa-253').includes(merit));
});
test('三种视角到期一次性降低有民心据点民心，曹爽司马懿永久加属性',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player);s.time=3899.75;E.tick(s,0);assert(!s.research.wei.completed.includes(merit.id));
    const stats=new Map(s.heroes.map(h=>[h.id,{command:h.command,politics:h.politics,might:h.might,intelligence:h.intelligence}]));
    for(const c of s.cities)if(c.owner==='wei'&&S.siteRules(c.id).hasPublicSupport)c.publicSupport=c.id==='changan'?5:50;
    const supports=new Map(s.cities.map(c=>[c.id,c.publicSupport])),rng=s.rngState;
    s.time=3900;E.tick(s,0);assert.equal(s.research.wei.eventAt[merit.id],3900);assert(!s.research.shu.completed.includes(merit.id));assert.equal(s.rngState,rng);
    for(const c of s.cities){const delta=c.owner==='wei'&&S.siteRules(c.id).hasPublicSupport?10:0;near(c.publicSupport,Math.max(0,supports.get(c.id)-delta));}
    for(const id of ['caoshuang','sima']){
      const h=s.heroes.find(h=>h.id===id),before=stats.get(id);near(h.command,before.command+2);near(h.politics,before.politics+3);near(h.might,before.might);near(h.intelligence,before.intelligence);
    }
    const saved=E.validate(copy(s)),stable=copy(saved);assert.equal(internal.awardEventTech(saved,'wei',merit.id),false);E.validate(saved);assert.deepEqual(saved,stable);
  }
});
test('魏国征兵减10个百分点，前线后方均生效，其他生产不变且200秒准时恢复',()=>{
  const s=make('shu');s.time=3900;E.tick(s,0);const base=E.validate(copy(s));
  base.research.wei.completed=base.research.wei.completed.filter(id=>id!==merit.id);delete base.research.wei.eventAt[merit.id];
  for(const time of [3900,4099.75,4100,4200]){
    s.time=base.time=time;const active=time<4100;
    near(E.technologyBonus(s,'wei','recruit')-E.technologyBonus(base,'wei','recruit'),active?-.1:0);
    for(const id of ['changan','wei-rear','chengdu','shu-rear']){
      const c=E.city(s,id),b=E.city(base,id);c.troops=b.troops=100;c.grain=b.grain=100;c.money=b.money=100;c.publicSupport=b.publicSupport=100;
      const denominator=1+E.technologyBonus(base,c.owner,'recruit')+(E.isRear(c)?E.technologyBonus(base,c.owner,'rearProduction'):0);
      near(E.recruitmentRate(s,c),E.recruitmentRate(base,b)*(active&&c.owner==='wei'?(denominator-.1)/denominator:1));
      near(E.grainProduction(s,c),E.grainProduction(base,b));near(E.moneyProduction(s,c),E.moneyProduction(base,b));
    }
  }
  E.tick(s,0);E.validate(copy(s));assert.equal(s.research.wei.eventAt[merit.id],3900);
});
test('旧档补授从当前时刻起算，过早或缺失的授予时间拒绝',()=>{
  const s=make('shu');s.time=4000;E.validate(s);E.tick(s,0);assert.equal(s.research.wei.eventAt[merit.id],4000);
  for(const value of [undefined,3899,-1]){
    const invalid=copy(s);if(value===undefined)delete invalid.research.wei.eventAt[merit.id];else invalid.research.wei.eventAt[merit.id]=value;
    assert.throws(()=>E.validate(invalid),/功业时间/);
  }
  s.time=4199.75;near(E.technologyBonus(s,'wei','recruit'),-.5);
  s.time=4200;near(E.technologyBonus(s,'wei','recruit'),-.4);
});
test('功业触发后曹叡退出、曹芳入魏继位，往返存档不回退',()=>{
  const G=require('../src/scenario-war.js').forScenario(S),session=G.create('shu'),s=session.war;
  assert.equal(E.factionRuler(s,'wei').id,'caorui');assert(!s.heroes.some(h=>h.id==='caofang'));
  const length=s.heroes.length;s.time=3900;E.tick(s,0);
  const old=s.heroes.find(h=>h.id==='caorui'),next=s.heroes.find(h=>h.id==='caofang');
  assert.equal(old.owner,null);assert.equal(old.arrival.status,'dead');assert.equal(old.city,null);assert.equal(old.army,null);assert.equal(old.transfer,null);
  assert.equal(next.owner,'wei');assert.equal(next.city,'luoyang');assert.equal(next.arrival.status,'affiliated');assert.equal(s.heroes.length,length+1);
  assert.equal(E.factionRuler(s,'wei').id,'caofang');assert.equal(s.rulers.leaders.wei,'caofang');
  const loaded=G.validate(copy(session));assert.equal(E.factionRuler(loaded.war,'wei').id,'caofang');
  const stable=copy(loaded);G.validate(loaded);assert.deepEqual(loaded,stable);
  E.tick(loaded.war,.25);E.validate(copy(loaded.war));assert.equal(E.factionRuler(loaded.war,'wei').id,'caofang');
  assert(E.setFactionRuler(loaded.war,'wei','sima').ok);G.validate(loaded);assert.equal(E.factionRuler(loaded.war,'wei').id,'sima','重复读档不覆盖玩家后来任命的君主');
});
test('旧档已达成功业只补交接，数值、时间和已读记录不重置',()=>{
  const G=require('../src/scenario-war.js').forScenario(S),session=G.create('shu'),s=session.war,original=copy(s.heroes.find(h=>h.id==='caorui'));
  s.time=3900;E.tick(s,0);s.heroes=s.heroes.filter(h=>h.id!=='caofang');
  s.heroes[s.heroes.findIndex(h=>h.id==='caorui')]=original;s.rulers.leaders.wei='caorui';session.eventDialogAcknowledged=[merit.id];
  const supports=s.cities.map(c=>c.publicSupport),attributes=s.heroes.filter(h=>['sima','caoshuang'].includes(h.id)).map(h=>[h.command,h.politics]),research=copy(s.research),rng=s.rngState;
  const loaded=G.validate(copy(session));assert.equal(E.factionRuler(loaded.war,'wei').id,'caofang');assert.equal(loaded.war.heroes.find(h=>h.id==='caorui').arrival.status,'dead');
  assert.deepEqual(loaded.war.cities.map(c=>c.publicSupport),supports);assert.deepEqual(loaded.war.heroes.filter(h=>['sima','caoshuang'].includes(h.id)).map(h=>[h.command,h.politics]),attributes);
  assert.deepEqual(loaded.war.research,research);assert.equal(loaded.war.rngState,rng);assert.deepEqual(loaded.eventDialogAcknowledged,[merit.id]);
  const stable=copy(loaded);G.validate(loaded);assert.deepEqual(loaded,stable);
});
test('曹叡领兵由副将接掌，内政官及调遣引用清除，洛阳失守改驻己方据点',()=>{
  const s=make('wei'),h=s.heroes.find(h=>h.id==='caorui'),deputy=s.heroes.find(h=>h.id==='simashi'),c=E.city(s,'changan');
  E.city(s,'luoyang').governor='caorui';h.city='changan';deputy.city='changan';
  c.troops=1200;c.grain=10000;c.money=5000;
  assert(E.send(s,'changan','tianshui',.25,'caorui',['simashi']));
  E.city(s,'luoyang').owner='shu';s.time=3900;E.tick(s,0);
  assert.equal(s.armies[0].hero,'simashi');assert(!s.cities.some(c=>c.governor==='caorui'));
  assert(!s.armies.some(a=>a.hero==='caorui'||a.deputies?.includes('caorui')));assert.equal(h.army,null);
  const next=E.factionRuler(s,'wei');assert(next&&next.id==='caofang');assert.equal(E.city(s,next.city).owner,'wei');assert(!E.isRear(E.city(s,next.city)));
  E.validate(copy(s));
  const moving=make('wei'),m=moving.heroes.find(h=>h.id==='caorui');assert(E.transferHero(moving,m.id,'changan'));
  moving.time=3900;E.tick(moving,0);assert.equal(m.transfer,null);assert.equal(m.arrival.status,'dead');E.validate(copy(moving));
});
test('未达成功业不能额外夹带曹芳记录',()=>{
  const s=make('shu'),late=make('shu');late.time=3900;E.tick(late,0);
  s.heroes.push(copy(late.heroes.find(h=>h.id==='caofang')));assert.throws(()=>E.validate(s),/存档格式|武将数据/);
});
console.log(`${passed} ruler death tests passed`);
