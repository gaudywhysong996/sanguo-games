const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const ID='jf_shu_branch_nanzhong_revolt',ROUTE='jf_shu_route_choice';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function beforeAndAfter(){
  const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);
  s.research.shu.eventAt={...(s.research.shu.eventAt??{}),[ROUTE]:s.time};
  const baishui=E.city(s,'baishui');baishui.owner='wei';baishui.governor=null;
  for(const h of s.heroes)if(h.city==='baishui'&&h.owner==='shu')h.city='chengdu';
  assert(E.chooseEventOption(s,'shu',ROUTE,'alternate').ok);
  const r=s.research.shu;
  assert(r.completed.includes(ID),'白水关预先失守时选线应当立即触发南中复叛');
  for(const c of s.cities){c.troops=0;c.grain=100;c.money=100;}
  const before=E.validate(copy(s));before.research.shu.completed=before.research.shu.completed.filter(id=>id!==ID);delete before.research.shu.eventAt[ID];
  return [before,s];
}
const rates=[E.recruitmentRate,E.grainProduction,E.moneyProduction];
{
  assert.equal(T.find(ID).effects.rearOutputMultiplier,-.1);
  const [before,after]=beforeAndAfter(),rear=E.city(after,'shu-rear'),base=E.city(before,'shu-rear');
  for(const rate of rates){assert(rate(before,base)>0);near(rate(after,rear),rate(before,base)*.9);}
  for(const id of ['chengdu','hanzhong','yangping','wei-rear','changan'])for(const rate of rates)
    near(rate(after,E.city(after,id)),rate(before,E.city(before,id)));
  assert.deepEqual(copy(rear),copy(base),'只改变速率，不改写库存或基础字段');
  for(const fn of [E.cityRecruitLimit,E.cityCapacity,E.cityGrainCapacity,E.cityMoneyCapacity])
    near(fn(rear,after),fn(base,before));
  console.log('PASS 蜀后方三项最终生产速率乘0.9，前线、魏国、库存与容量不变');
}
{
  const [before,after]=beforeAndAfter(),c=E.city(after,'shu-rear'),base=E.city(before,'shu-rear');
  // 预热缓存后反复读档与移除，确认倍率不会叠加或残留。
  for(const rate of rates)near(rate(after,c),rate(before,base)*.9);
  const rng=after.rngState,loaded=E.validate(copy(E.validate(copy(after))));
  assert.equal(loaded.rngState,rng);
  for(const rate of rates)near(rate(loaded,E.city(loaded,'shu-rear')),rate(before,base)*.9);
  loaded.research.shu.completed=loaded.research.shu.completed.filter(id=>id!==ID);
  for(const rate of rates)near(rate(loaded,E.city(loaded,'shu-rear')),rate(before,base));
  console.log('PASS 既有减益叠乘、重复读档幂等，移除后缓存立即恢复');
}
