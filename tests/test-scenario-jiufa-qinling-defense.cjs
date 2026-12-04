const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');

const merit=T.find('jf_qinling_autumn_defense'),sites=merit.trigger.sites;
const dueOf=s=>((merit.trigger.year-s.startYear)*12+merit.trigger.month-s.startMonth)*100;
const links={chian:'wuzhangyuan',baozhong:'chian',hanzhong:'ziwugu'};
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
function prime(s,time=dueOf(s)){s.time=time;E.tick(s,0);return s;}
function prepareAttack(s,site,source=links[site]){
  const from=E.city(s,source),target=E.city(s,site);
  from.owner='wei';from.troops=5000;from.grain=100000;from.money=100000;
  assert.equal(target.owner,'shu',`${site} must still belong to Shu`);
  assert(E.send(s,source,site,.1,null,[],null,true),`${source} must send an attack to ${site}`);
  const army=s.armies.at(-1);army.progress=1-1e-8;return army;
}

test('目录声明236年3月起对三个指定据点首次受袭，只改善蜀国普攻惩罚',()=>{
  assert.equal(merit.name,'秦岭秋防');assert.equal(merit.trigger.type,'firstSiteAttack');
  assert.deepEqual(sites,['chian','baozhong','hanzhong']);assert.equal(merit.trigger.once,true);
  assert.equal(dueOf(make('shu')),1700);assert.deepEqual(merit.improves,{jf_shu_fatigue:{attack:.1}});
  assert.deepEqual(merit.effects,{});assert.equal(T.treeFor('jiufaShu','jiufa-253').includes(merit),true);
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
});

test('赤岸、褒中、汉中任一处在236年3月后迎来新的敌军攻势都会触发且只触发一次',()=>{
  for(const site of sites){
    const s=prime(make('shu')),due=dueOf(s),before=E.technologyEffects(s,'shu',T.find('jf_shu_fatigue')).attack;
    near(before,-.2);
    prepareAttack(s,site);E.tick(s,.01);
    assert(s.research.shu.completed.includes(merit.id),`${site} should grant the achievement`);
    assert.equal(s.research.shu.eventAt[merit.id],s.time);assert(s.time>=due);
    near(E.technologyEffects(s,'shu',T.find('jf_shu_fatigue')).attack,-.1);
    near(E.technologyEffects(s,'wei',T.find('jf_wei_fatigue')).attack,-.3);
    const once=copy(s),stamp=s.research.shu.eventAt[merit.id],rng=s.rngState;
    for(let i=0;i<10;i++)E.tick(s,.01);
    assert.equal(s.research.shu.completed.filter(id=>id===merit.id).length,1);
    assert.equal(s.research.shu.eventAt[merit.id],stamp,'重复 tick 不刷新授予时刻');
    near(E.technologyEffects(s,'shu',T.find('jf_shu_fatigue')).attack,-.1);
    assert.equal(s.rngState,rng,'功业授予及重复检查不额外消耗随机数');
    E.validate(copy(s));
  }
});

test('236年3月前已经抵达的围城不算新攻势，之后新抵达的部队可以触发',()=>{
  const s=prime(make('shu'),dueOf(make('shu'))-1);
  const first=prepareAttack(s,'hanzhong');E.tick(s,.01);
  assert(first.progress>=1,'第一支部队在日期门槛前已抵达');assert(!s.research.shu.completed.includes(merit.id));
  s.time=dueOf(s);E.tick(s,.01);
  assert(!s.research.shu.completed.includes(merit.id),'持续中的旧围城不会伪装成日期后的首次攻势');
  const second=prepareAttack(s,'hanzhong');E.tick(s,.01);
  assert(second.progress>=1);assert(s.research.shu.completed.includes(merit.id),'新部队在门槛后抵达时触发');
});

test('非指定地点受袭或蜀国已失去指定地点时不会触发',()=>{
  const other=prime(make('shu')),h=E.city(other,'hanzhong');h.owner='wei';h.troops=5000;h.grain=100000;h.money=100000;
  assert(E.send(other,'hanzhong','yangping',.1,null,[],null,true));other.armies.at(-1).progress=1-1e-8;E.tick(other,.01);
  assert(!other.research.shu.completed.includes(merit.id),'非目录地点不触发');

  const lost=prime(make('shu'));const target=E.city(lost,'chian');target.owner='wei';
  const from=E.city(lost,'wuzhangyuan');from.owner='shu';from.troops=5000;from.grain=100000;from.money=100000;
  assert(E.send(lost,'wuzhangyuan','chian',.1,null,[],null,true));lost.armies.at(-1).progress=1-1e-8;E.tick(lost,.01);
  assert(!lost.research.shu.completed.includes(merit.id),'据点已不属蜀国时不触发');
});

test('授予记录必须不早于目录日期，重复校验幂等',()=>{
  const s=prime(make('shu'));prepareAttack(s,'chian');E.tick(s,.01);
  const old=copy(s);old.research.shu.eventAt[merit.id]=dueOf(s)-.01;
  assert.throws(()=>E.validate(old),/延时功业时间无效/);
  const once=copy(s);E.validate(s);assert.deepEqual(s,once);
});

console.log(`PASS ${passed} 秦岭秋防专项`);
