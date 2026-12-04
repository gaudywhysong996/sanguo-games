const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const first='jf_shu_longyou_first',victory='jf_shu_longyou_victory',fatigue=T.find('jf_shu_fatigue');
const victoryOpensAt=9900;
const positiveFatigue={...fatigue,effects:{...fatigue.effects,movementSpeed:.5}};
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function attack({time=0,site='qishan',old='wei',hero='s_jiangwei',deputy=false,overflow=false,defeatAt=null,alreadyVictory=false,alreadyFirst=false,improved=false}={}){
  const s=make('shu');s.time=time;E.tick(s,0);
  const from=E.city(s,site==='shanggui'?'tianshui':'shiying'),target=E.city(s,site),h=s.heroes.find(h=>h.id===hero);
  from.owner='shu';from.governor=null;from.troops=10000;from.grain=1000000;from.money=1000000;
  for(const c of s.cities)if(c.governor===hero)c.governor=null;
  Object.assign(h,{owner:'shu',city:from.id,army:null});
  if(deputy)Object.assign(s.heroes.find(h=>h.id==='s_jiangwei'),{owner:'shu',city:from.id,army:null});
  const rate=target.rate;Object.assign(target,{owner:old,troops:0,wounded:0,rate:0,publicSupport:70});
  if(alreadyVictory){s.research.shu.completed.push(victory);s.research.shu.eventAt[victory]=time;}
  if(alreadyFirst){s.research.shu.completed.push(first);s.research.shu.eventAt[first]=time;}
  if(defeatAt!==null){s.research.shu.completed.push('jf_duangu_loss');s.research.shu.eventAt.jf_duangu_loss=defeatAt;}
  if(improved)s.research.shu.completed.push('jf_shu_drill');
  assert(E.send(s,from.id,site,.5,hero,deputy?['s_jiangwei']:[]));const a=s.armies.at(-1);
  if(overflow)a.troops=5000;
  const before=E.technologyEffects(s,'shu',fatigue).movementSpeed;
  const positiveBefore=E.technologyEffects(s,'shu',positiveFatigue).movementSpeed;
  a.progress=1;E.tick(s,.25);
  target.rate=rate;
  assert.equal(target.owner,'shu',JSON.stringify({site,army:a,owner:target.owner,troops:target.troops}));
  return {s,a,target,before,positiveBefore};
}
for(const site of ['qishan','shanggui']){
  const f=attack({site}),baseline=attack({site,alreadyFirst:true});
  assert(f.s.research.shu.completed.includes(first));
  near(f.target.publicSupport-baseline.target.publicSupport,10);
  near(E.technologyEffects(f.s,'shu',fatigue).movementSpeed-f.before,.05);
  assert.equal(f.s.research.shu.eventAt[first],f.s.time);
  E.validate(copy(f.s));
  assert.deepEqual(E.validate(copy(E.validate(copy(f.s)))),E.validate(copy(f.s)));
  const loaded=E.validate(copy(E.validate(copy(f.s)))),support=E.city(loaded,site).publicSupport,speed=E.technologyEffects(loaded,'shu',fatigue).movementSpeed;
  E.tick(loaded,0);near(E.city(loaded,site).publicSupport,support);near(E.technologyEffects(loaded,'shu',fatigue).movementSpeed,speed);
}
const improved=attack({improved:true});near(E.technologyEffects(improved.s,'shu',fatigue).movementSpeed-improved.before,.05);
assert(improved.positiveBefore>0);near(E.technologyEffects(improved.s,'shu',positiveFatigue).movementSpeed-improved.positiveBefore,.05);
const overflow=attack({overflow:true});assert(overflow.a.overflowReturn);assert.equal(overflow.a.hero,null);assert(overflow.s.research.shu.completed.includes(first));
const early=attack({time:victoryOpensAt-.5});assert(!early.s.research.shu.completed.includes(victory));assert(early.s.research.shu.completed.includes(first));
const simultaneous=attack({time:victoryOpensAt-.25,overflow:true});assert(simultaneous.s.research.shu.completed.includes(victory));assert(!simultaneous.s.research.shu.completed.includes(first));
const protectedCase=attack({time:victoryOpensAt,defeatAt:victoryOpensAt,overflow:true});assert(!protectedCase.s.research.shu.completed.includes(victory));assert(protectedCase.s.research.shu.completed.includes(first));
const expired=attack({time:victoryOpensAt+100,defeatAt:victoryOpensAt});assert(expired.s.research.shu.completed.includes(victory));assert(!expired.s.research.shu.completed.includes(first));
assert(!attack({alreadyVictory:true}).s.research.shu.completed.includes(first));
assert(!attack({old:'wu'}).s.research.shu.completed.includes(first));
assert(!attack({old:null}).s.research.shu.completed.includes(first));
assert(!attack({hero:'weiyan',deputy:true}).s.research.shu.completed.includes(first));
const oldSave=make('shu');E.city(oldSave,'qishan').owner='shu';E.tick(oldSave,0);assert(!oldSave.research.shu.completed.includes(first));
console.log('PASS 陇右初捷：占领民心、科技改善、时间存档、溢出、得捷优先和段谷保护');
