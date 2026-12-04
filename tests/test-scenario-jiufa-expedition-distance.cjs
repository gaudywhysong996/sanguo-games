const assert=require('node:assert/strict');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const J=require('../src/scenario-jiufa.js'),G=require('../src/scenario-war.js').forScenario(J);
const E=engineExposing('advanceExpeditionDistance','continueMarch','aiSafePlan');
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
{
  const s=G.create('shu'),w=s.war;
  for(const id of ['yangping','shiying','wudu'])Object.assign(E.city(w,id),{troops:800,grain:8000,morale:100});
  const long=G.quote(s,'shu','yangping','qishan',300);
  assert.deepEqual(long.route,['yangping','wudu','shiying','qishan']);
  assert.equal(long.expeditionDistance.km,227);
  near(long.expeditionDistance.grainIncrease,.708);
  near(long.expeditionDistance.moraleLoss,17.7);
  assert.equal(long.grain,3895);
  const short=G.quote(s,'shu','shiying','qishan',300);
  assert.deepEqual(short.expeditionDistance,{km:43,grainIncrease:0,moraleLoss:0});
  assert.equal(short.grain,2280);
  assert.equal(G.quote(s,'shu','yangping','shiying',300).expeditionDistance,undefined);
  E.city(w,'qishan').owner=null;
  assert.equal(G.quote(s,'shu','yangping','qishan',300).grain,2280,'无主据点不计远征惩罚');
  E.city(w,'qishan').owner='wei';
  const city=E.city(w,'yangping');
  city.grain=long.grain-1;
  assert.match(G.dispatch(s,'shu',city.id,'qishan',300).reason,/远征需 3895 粮/);
  assert.equal(city.troops,800);
  city.grain=long.grain;
  assert(G.dispatch(s,'shu',city.id,'qishan',300).ok);
  assert.equal(city.grain,0);
  const army=w.armies.at(-1),morale=army.morale;
  E.advanceExpeditionDistance(w,army,.5);
  assert(army.morale<morale);
  E.advanceExpeditionDistance(w,army,.5);
  army.progress=1;assert(E.continueMarch(w,army));
  assert(army.expeditionKm>50,'经过武都不清零');
  E.advanceExpeditionDistance(w,army,1);
  army.progress=1;assert(E.continueMarch(w,army));
  assert.equal(army.from,'shiying');
  E.advanceExpeditionDistance(w,army,1);
  near(army.expeditionKm,227);near(army.morale,morale-17.7);
  E.advanceExpeditionDistance(w,army,0);near(army.morale,morale-17.7);
  E.advanceExpeditionDistance(w,army,1);near(army.morale,morale-20);
  E.validate(copy(w));
  const invalid=copy(w);invalid.armies.at(-1).expeditionKm=251;
  assert.throws(()=>E.validate(invalid),/远征里程记录无效/);
}
{
  const w=make('shu'),city=E.city(w,'yangping');
  city.grain=8000;
  const q=E.previewExpedition(w,city.id,.375,null,null,[],[],'qishan',{via:'wudu'});
  assert(q.ok);assert.equal(q.expeditionDistance.km,227);
  city.grain=q.cost;
  assert(E.send(w,city.id,'wudu',.375,null,[],null,false,[],'qishan'),'集结途中也按实际最终目标收费');
  assert.equal(city.grain,0);
  assert.equal(w.armies.at(-1).expeditionKm,0);
}
{
  const w=make('shu'),source=E.city(w,'yangping');
  source.grain=8000;
  w.aiClock=-1000;
  assert(E.send(w,source.id,'qishan',.375,null));
  const army=w.armies.at(-1),startingMorale=army.morale;
  for(let step=0;step<600&&(army.to!=='qishan'||army.progress<1);step++)E.tick(w,.25);
  assert(w.armies.includes(army)&&army.to==='qishan'&&army.progress===1);
  near(army.expeditionKm,227);
  assert(army.morale<=startingMorale-17.7+1e-7,'引擎推进实际逐段扣士气');
}
{
  const w=make('wei'),reserve=E.factionPolicy(w,'shu').grainReserve;
  const plan=id=>{
    const source=E.city(w,id);
    Object.assign(source,{troops:1200,grain:4000,money:5000,morale:100,governor:null});
    const state=JSON.stringify(w),orders=E.aiSafePlan(w,source,'qishan');
    assert.equal(JSON.stringify(w),state,'AI 远征预算只读');
    const billed=orders.reduce((sum,a)=>{
      const q=E.previewExpedition(w,id,(a.troops+1e-7)/source.troops,a.hero,null,a.deputies??[],[],'qishan');
      assert(q.ok);
      return sum+q.cost;
    },0);
    assert(billed<=source.grain-reserve);
    return orders.reduce((sum,a)=>sum+a.troops,0);
  };
  const far=plan('yangping'),nearby=plan('shiying');
  assert(far>=150&&far<nearby,'粮草相同，AI 给较长路线编组的兵力更少');
}
console.log('PASS 远征按实际地理里程报价、扣粮和逐段扣士气，验证 AI 预算、集结、豁免与读档');
