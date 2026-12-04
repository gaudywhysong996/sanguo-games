const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('awardJiamengMartyrs');
const ROUTE='jf_shu_route_choice',ID='jf_shu_branch_jiameng_martyrs',LOSS='jf_shu_branch_jiameng_lost';
function pending(){const s=make('shu');s.time=5200;s.research.shu.completed.push(ROUTE);(s.research.shu.eventAt??={})[ROUTE]=s.time;return s;}
function choose(s,option='alternate'){assert(E.chooseEventOption(s,'shu',ROUTE,option).ok);return s;}
function hero(s,id){return s.heroes.find(h=>h.id===id);}
function prepare(s,ids=[]){
  for(const id of ['luoxian','huangchong']){for(const c of s.cities)if(c.governor===id)c.governor=null;hero(s,id).city=ids.includes(id)?'jiameng':'chengdu';}
  const origin=E.city(s,'baishui'),target=E.city(s,'jiameng');
  Object.assign(origin,{owner:'wei',governor:null,troops:1200,grain:10000,money:5000});
  Object.assign(target,{owner:'shu',troops:0,governor:null});
  return {origin,target};
}
function capture(s,count=400,ids=[]){
  const {origin,target}=prepare(s,ids);
  assert(E.send(s,origin.id,target.id,.5,null,[],null,true));
  const army=s.armies.at(-1);army.troops=count;army.veterans=Math.floor(count/3);army.elites=Math.floor(count/4);army.flyingBears=Math.floor(count/6);army.progress=1;
  E.tick(s,0);assert.equal(target.owner,'wei');return target;
}
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
test('路线二夺关时按失守前驻将确定殉国人物并可读档',()=>{
  for(const ids of [[],['luoxian'],['huangchong'],['luoxian','huangchong']]){
    const s=choose(pending());s.time++;capture(s,400,ids);
    assert(s.research.shu.completed.includes(ID));assert.deepEqual(s.jiufaJiamengMartyrs,{heroes:ids,attacker:'wei'});
    for(const id of ['luoxian','huangchong'])assert.equal(hero(s,id).arrival?.status==='dead',ids.includes(id),id);
    const loaded=E.validate(copy(E.validate(copy(s))));assert(loaded.research.shu.completed.includes(ID));
    for(const id of ids)assert.equal(hero(loaded,id).arrival.status,'dead');
  }
});
test('选择路线一及尚未选择路线二时失守不触发',()=>{
  for(const s of [choose(pending(),'normal'),pending()]){
    const c=capture(s,400,['luoxian','huangchong']);assert(!s.research.shu.completed.includes(ID));assert.equal(c.troops,400);
    assert.notEqual(hero(s,'luoxian').arrival?.status,'dead');assert.notEqual(hero(s,'huangchong').arrival?.status,'dead');
  }
});
test('选线前葭萌已失守，收复后再次失守仍可触发独立功业',()=>{
  const s=pending();E.city(s,'jiameng').owner='wei';choose(s);assert.equal(s.jiufaBranchLossEligibility.jiameng,false);
  capture(s,400);assert(!s.research.shu.completed.includes(LOSS));assert(s.research.shu.completed.includes(ID));
});
test('兵损下限上限、低于下限与奇数都按夺关实际入城人数结算',()=>{
  for(const [before,after] of [[50,0],[100,0],[150,50],[400,200],[401,201],[600,300],[1000,700]]){
    const s=choose(pending()),c=capture(s,before);assert.equal(c.troops,after,`入城 ${before} 人`);
    assert.equal(c.veterans,0,'老兵入城先按原规则改编');assert.equal(c.elites,0,'精锐入城先按原规则改编');
    assert(Math.abs(c.flyingBears-Math.floor(before/6)*after/before)<1e-8,`飞熊军比例 ${before}: ${c.flyingBears}`);
    assert(c.veterans+c.elites<=c.troops);E.validate(copy(s));
  }
});
test('驻城的老兵、精锐和特殊兵种均只按损失比例缩减一次',()=>{
  const s=choose(pending()),c=E.city(s,'jiameng');Object.assign(c,{owner:'wei',troops:400,veterans:100,elites:80,flyingBears:60});
  X.awardJiamengMartyrs(s,c,'shu',[]);assert.equal(c.troops,200);assert.equal(c.veterans,50);assert.equal(c.elites,40);assert.equal(c.flyingBears,30);
});
test('非魏夺关不执行魏军兵损（隔离测试，九伐当前仅有魏蜀）',()=>{
  const s=choose(pending()),c=E.city(s,'jiameng');Object.assign(c,{owner:'wu',troops:400,veterans:100,elites:80,flyingBears:60});
  X.awardJiamengMartyrs(s,c,'shu',[]);assert(s.research.shu.completed.includes(ID));assert.equal(c.troops,400);assert.equal(c.veterans,100);assert.equal(c.elites,80);assert.equal(c.flyingBears,60);
});
test('失守功业只触发一次，收复后再夺不再次折损魏军',()=>{
  const s=choose(pending());assert.equal(capture(s,400).troops,200);s.time++;
  assert.equal(capture(s,400).troops,400);assert.equal(s.research.shu.completed.filter(id=>id===ID).length,1);
});
test('人物不属于蜀国不会因驻地而被移除',()=>{
  const s=choose(pending());hero(s,'huangchong').owner='wei';hero(s,'huangchong').city='changan';
  capture(s,400,['luoxian']);assert.equal(hero(s,'luoxian').arrival.status,'dead');assert.equal(hero(s,'huangchong').owner,'wei');
});
test('候选人是君主时不得被剧情杀死',()=>{
  for(const id of ['luoxian','huangchong']){
    const s=choose(pending());s.rulers.leaders.shu=id;
    capture(s,400,[id]);assert.notEqual(hero(s,id).arrival?.status,'dead');assert(!s.jiufaJiamengMartyrs.heroes.includes(id));
  }
});
test('旧档缺失记录可读，功业达成后的坏记录必须拒绝',()=>{
  const old=choose(pending());delete old.jiufaJiamengMartyrs;
  const loaded=E.validate(copy(E.validate(copy(old))));assert.equal(loaded.jiufaJiamengMartyrs,undefined);
  capture(loaded,400,['luoxian']);assert(loaded.research.shu.completed.includes(ID));
  const mutations=[
    s=>delete s.jiufaJiamengMartyrs,
    s=>{s.jiufaJiamengMartyrs=null;},
    s=>{s.jiufaJiamengMartyrs.heroes=['luoxian','luoxian'];},
    s=>{s.jiufaJiamengMartyrs.heroes=['jiangwei'];},
    s=>{s.jiufaJiamengMartyrs.attacker='shu';},
    s=>{s.jiufaJiamengMartyrs.extra=true;},
    s=>{s.research.shu.eventAt[ID]=5199;},
    s=>{delete s.research.shu.eventAt[ID];},
    s=>{s.research.shu.eventChoices[ROUTE]='normal';}
  ];
  for(const mutate of mutations){const invalid=copy(loaded);mutate(invalid);assert.throws(()=>E.validate(invalid));}
});
console.log(`${passed} 项葭萌殉国专项通过`);
