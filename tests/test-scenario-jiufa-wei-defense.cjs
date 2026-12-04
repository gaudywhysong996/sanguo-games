const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,engineExposing}=require('./jiufa-fixtures.cjs');
const G=engineExposing('attackDamage','siteSiegeDefenseDamageFactor');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('关中守备只增加本方长安守城普通攻击免伤',()=>{
  const s=make('wei');s.research.wei.completed.push('jf_wei_guanzhong_defense');
  near(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:changan'),.1);
  near(G.siteSiegeDefenseDamageFactor(s,'wei','changan'),.9);
  near(G.siteSiegeDefenseDamageFactor(s,'wei','tianshui'),1);
  near(G.siteSiegeDefenseDamageFactor(s,'shu','changan'),1);
  const a={id:'shu-test',owner:'shu',from:'huaili',to:'changan',troops:2000,morale:100,progress:1,statuses:[],hero:null,deputies:[]};
  const c=E.city(s,'changan');c.troops=4000;E.applyNamedStatus(s,a,'berserk',30);
  const upgraded=G.attackDamage(s,a,c,0,()=>.999,false,false).amount;
  s.research.wei.completed=s.research.wei.completed.filter(x=>x!=='jf_wei_guanzhong_defense');
  const plain=G.attackDamage(s,a,c,0,()=>.999,false,false).amount;
  assert(plain>upgraded,'攻击长安的实际普攻兵损减少');
  s.research.wei.completed.push('jf_wei_guanzhong_defense');c.owner='shu';
  const lost=G.attackDamage(s,a,c,0,()=>.999,false,false).amount;
  s.research.wei.completed=s.research.wei.completed.filter(x=>x!=='jf_wei_guanzhong_defense');
  assert.equal(G.attackDamage(s,a,c,0,()=>.999,false,false).amount,lost,'长安易主后不惠及新城主');
});

test('城池缮修只加城市关口的和平修城，围城或易主时不生效',()=>{
  const t=T.find('jf_wei_city_repairs');assert.deepEqual(t.effects,{siteRepairByKind:{city:.15,pass:.15}});
  const base=make('wei'),up=make('wei');for(const state of [base,up])state.research.wei.completed.push('lumber');up.research.wei.completed.push(t.id);
  for(const id of ['changan','tongguan'])near(E.wallRepairRate(up,E.city(up,id)),E.wallRepairRate(base,E.city(base,id))*1.15);
  for(const id of ['qishan','wei-rear'])near(E.wallRepairRate(up,E.city(up,id)),E.wallRepairRate(base,E.city(base,id)));
  const normal=make('wei'),enhanced=make('wei');enhanced.research.wei.completed.push(t.id);
  for(const state of [normal,enhanced]){const city=E.city(state,'yangping');city.owner='wei';city.durability=20;assert(E.send(state,'hanzhong','yangping',.2,null));state.armies[0].progress=1;}
  E.tick(normal,.25);E.tick(enhanced,.25);
  near(E.city(normal,'yangping').durability,E.city(enhanced,'yangping').durability);
  const old=E.city(base,'changan'),changed=E.city(up,'changan');old.owner=changed.owner='shu';
  near(E.wallRepairRate(up,changed),E.wallRepairRate(base,old));
});
console.log(`${passed} 九伐魏国防御科技 tests passed`);
