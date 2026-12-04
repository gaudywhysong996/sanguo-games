const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const X=engineExposing('newArmy','receiveArmy','attackDamage','syncJiufaGuardSieges');
const wangping=s=>s.heroes.find(h=>h.id==='wangping');
const tech=T.find('jf_wangping_hanzhong');
assert.deepEqual(tech.trigger,{type:'scenarioCalendar',year:239,month:1,once:true,requiresOwnedSite:'hanzhong'});
assert.deepEqual(tech.effects.siteSiegeDefenseReduction,{hanzhong:.05,yangping:.05});
assert.equal(tech.eventDialog.confirmLabel,'令王平督守汉中');
const due=((239-234)*12+1-10)*100;
for(const player of ['shu','wei',null]){
  const s=make(player);s.time=due-.5;
  const before=['hanzhong','yangping','jiange'].map(id=>E.technologyBonus(s,'shu',`siteSiegeDefenseReduction:${id}`));
  E.city(s,'hanzhong').owner='wei';E.tick(s,.25);
  assert(!s.research.shu.completed.includes(tech.id),'汉中失守时等待');
  E.city(s,'hanzhong').owner='shu';E.tick(s,.25);
  assert(s.research.shu.completed.includes(tech.id),'重新控制汉中后授予');
  assert.equal(s.research.shu.eventAt[tech.id],due);
  assert.equal(wangping(s).jiufaGuard,1);
  for(const [i,id] of ['hanzhong','yangping','jiange'].entries())assert(Math.abs(E.technologyBonus(s,'shu',`siteSiegeDefenseReduction:${id}`)-before[i]-([.05,.05,0][i]))<1e-9);
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:hanzhong'),0);
  const saved=copy(s);E.validate(saved);E.validate(saved);assert.equal(saved.research.shu.completed.filter(id=>id===tech.id).length,1);
  assert.equal(wangping(saved).jiufaGuard,1);
  delete wangping(saved).jiufaGuard;
  E.validate(saved);E.validate(saved);
  assert.equal(wangping(saved).jiufaGuard,0,'旧档不补发已结算的功业层数');
}
{
  const s=make('shu'),h=wangping(s);
  h.owner='wei';h.city='chencang';
  s.time=due;
  E.tick(s,0);
  assert(s.research.shu.completed.includes(tech.id));
  assert.equal(h.jiufaGuard,0,'离蜀时不领取首层');
}
{
  const s=make('shu'),h=wangping(s),c=X.city(s,'yangping');
  const configure=()=>{
    h.city=c.id;h.army=null;
    c.troops=100;
  };
  configure();
  function siege(to=c.id,from='chencang'){
    const a=X.newArmy(s,'wei',from,to,to,5000,null,[],100);
    a.progress=1;
    s.armies.push(a);
    return a;
  }
  function reinforce(troops,{target=c,from='hanzhong',...extra}={}){
    const a=X.newArmy(s,'shu',from,target.id,target.id,troops,null,[],100);
    Object.assign(a,{progress:1,...extra});
    s.armies.push(a);
    X.receiveArmy(s,a,target);
    s.armies=s.armies.filter(row=>row!==a);
  }
  function lift(a){
    s.armies=s.armies.filter(row=>row!==a);
    X.syncJiufaGuardSieges(s);
  }
  let enemy=siege();
  reinforce(100);assert.equal(h.jiufaGuard,0,'须先完成王平督汉中');
  lift(enemy);
  s.time=due;E.tick(s,0);configure();
  assert.equal(h.jiufaGuard,1);
  reinforce(100);assert.equal(h.jiufaGuard,1,'和平时不积累');
  enemy=siege();
  c.troops=X.cityCapacity(c,s)-99;
  reinforce(200);assert.equal(h.jiufaGuard,1,'按实际收兵量结算');
  c.troops=100;
  h.city='hanzhong';
  reinforce(100);assert.equal(h.jiufaGuard,1,'须由王平本人驻守');
  h.city=c.id;
  reinforce(99,{wounded:200});assert.equal(h.jiufaGuard,1,'伤兵与此前分批援兵不计入门槛');
  reinforce(100);assert.equal(h.jiufaGuard,2);
  reinforce(101);assert.equal(h.jiufaGuard,2,'每场围城只记一次');
  const saved=copy(s);X.validate(saved);X.validate(saved);
  assert.equal(X.city(saved,c.id).jiufaGuardReinforced,true);
  assert.equal(wangping(saved).jiufaGuard,2);
  const invalid=copy(saved);wangping(invalid).jiufaGuard=6;
  assert.throws(()=>X.validate(invalid),/守层记录无效/);
  lift(enemy);assert.equal(c.jiufaGuardReinforced,undefined);
  const jiameng=X.city(s,'jiameng');
  jiameng.troops=100;h.city=jiameng.id;
  for(let i=0;i<4;i++){
    const threat=siege(jiameng.id,'baishui');
    reinforce(100,{target:jiameng,from:'jiange'});
    assert.equal(h.jiufaGuard,Math.min(5,3+i));
    lift(threat);
  }
  h.city=c.id;
  c.troops=X.cityCapacity(c,s);
  enemy=siege();
  enemy.troops=700;
  const damage=()=>X.attackDamage(s,enemy,c,0,()=>1,false,true).amount;
  h.jiufaGuard=0;
  const base=damage();
  h.jiufaGuard=5;
  const guarded=damage();
  assert(guarded<base&&Math.abs(guarded-base*.9)<1,`满层使最终普攻伤害额外乘0.9: ${base} -> ${guarded}`);
  const guardEffects=()=>X.skillEffects(s,c,'damage',{battle:'siege',damageKind:'normal',opponent:enemy})
    .filter(e=>e.stat==='siegeGarrisonDamageTaken');
  assert.deepEqual(guardEffects().map(e=>e.value),[-.1]);
  h.city='hanzhong';
  assert.equal(guardEffects().length,0,'王平离开即失效');
}
{
  const s=make('shu'),h=wangping(s),origin=X.city(s,'hanzhong'),target=X.city(s,'yangping');
  s.time=due;
  X.tick(s,0);
  h.city=target.id;
  target.troops=100;
  origin.grain=origin.money=5000;
  const enemy=X.newArmy(s,'wei','chencang',target.id,target.id,500,null,[],100);
  enemy.progress=1;
  s.armies.push(enemy);
  assert(X.send(s,origin.id,target.id,.2,''));
  const relief=s.armies.at(-1);
  assert(relief.troops>=100);
  relief.progress=1;
  X.tick(s,.1);
  assert.equal(h.jiufaGuard,2,'正常派遣的部队在战局推进中入城增层');
  assert(!s.armies.includes(relief));
}
console.log('PASS 王平督汉中：授予、足额增援、围城去重、满层减伤与存档');
