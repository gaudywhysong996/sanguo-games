const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const id='jf_wei_caoshuang_shu',advance='jf_wei_xingshi_advance',tech=T.find(id),due=5400;
assert.equal(tech.trigger.type,'firstOffensiveDispatch');
assert.equal(tech.eventDialog.confirmLabel,'传令汉中，准备迎敌');
function prepared(time=due,player='wei'){
  const s=player===null?E.createMapGame({mapId:'jiufa',observer:true,rngState:17}):make(player);
  const source=E.city(s,'chencang'),capital=E.city(s,'changan'),hero=s.heroes.find(h=>h.id==='caoshuang');
  s.time=time;capital.governor=null;hero.city=source.id;source.troops=1000;source.grain=10000;source.money=10000;
  capital.troops=capital.grain=capital.money=0;
  return {s,capital,hero};
}
{
  const {s}=prepared(due-.25);assert(E.send(s,'chencang','yangping',.3,'caoshuang'));assert(!s.research.wei.completed.includes(id));
}
{
  const {s,capital,hero}=prepared();hero.owner='shu';assert(E.send(s,'chencang','yangping',.3,null));assert(!s.research.wei.completed.includes(id));
  hero.owner='wei';E.city(s,'yangping').owner='wei';assert(!s.research.wei.completed.includes(id));
}
{
  const {s,capital}=prepared();
  const move=E.technologyBonus(s,'wei','movementSpeed'),grain=E.technologyBonus(s,'wei','sortieGrainReduction'),money=E.technologyBonus(s,'wei','marchMoneyIncrease'),chance=E.aiOffenseChance(s,'wei',E.city(s,'hanzhong'));
  assert(E.send(s,'chencang','yangping',.3,'caoshuang'));assert(s.research.wei.completed.includes(id));
  assert(s.research.wei.completed.includes(advance));
  assert.equal(s.armies[0].jiufaXingshiAdvance,'yangping');
  assert.equal(s.research.wei.eventAt[id],due);assert.equal(capital.troops,600);assert.equal(capital.grain,2500);assert.equal(capital.money,100);
  assert(Math.abs(E.technologyBonus(s,'wei','movementSpeed')-move-.05)<1e-9);
  assert(Math.abs(E.technologyBonus(s,'wei','sortieGrainReduction')-grain-.4)<1e-9);
  assert(Math.abs(E.technologyBonus(s,'wei','marchMoneyIncrease')-money+.2)<1e-9);
  assert.equal(E.technologyBonus(s,'wei','offenseChance'),.1);
  assert(Math.abs(E.aiOffenseChance(s,'wei',E.city(s,'hanzhong'))-chance-.1)<1e-9);
  const saved=copy(s);E.validate(saved);E.validate(saved);assert.equal(saved.research.wei.completed.filter(x=>x===id).length,1);
  s.time=due+100;assert.equal(E.technologyBonus(s,'wei','offenseChance'),0);
  assert(Math.abs(E.technologyBonus(s,'wei','sortieGrainReduction')-grain-.1)<1e-9);
  assert(E.send(s,'chencang','yangping',.3,null));
  assert.equal(s.armies[1].jiufaXingshiAdvance,undefined,'战役窗口结束后，新军不带兴势进兵');
}
const X=engineExposing('aiOperations','aiDecisionContext','aiDepartureCouncils','awardEventTech','siegeArmyWear','attackDamage','skillEffects','activeSkillLoss','newArmy');
{
  const {s}=prepared();
  assert(X.send(s,'chencang','yangping',.3,null));
  const army=s.armies[0],target=X.city(s,'yangping');
  const enemy=X.newArmy(s,'shu',target.id,'chencang','chencang',350,null,[],100);
  const nominal={...army};delete nominal.jiufaXingshiAdvance;
  const hurt=(a,b)=>X.attackDamage(s,a,b,0,()=>1).amount;
  const compare=(actual,expected)=>assert(Math.abs(actual-expected)<=1.1,String(actual)+" != "+expected);
  const effects=X.skillEffects(s,army,'damage',{battle:'siege',damageKind:'normal',opponent:target});
  assert(effects.some(e=>e.stat==='damageDealt'&&e.value===.1));
  assert(effects.some(e=>e.stat==='damageTaken'&&e.value===-.05));
  army.progress=nominal.progress=1;
  compare(hurt(army,target),hurt(nominal,target)*1.1);
  compare(hurt(target,army),hurt(target,nominal)*.95);
  army.progress=nominal.progress=enemy.progress=.5;
  compare(hurt(army,enemy),hurt(nominal,enemy)*1.1);
  compare(hurt(enemy,army),hurt(enemy,nominal)*.95);
  assert.equal(X.activeSkillLoss(s,army,100,null,enemy),95);
  assert.equal(X.activeSkillLoss(s,enemy,100,null,army),100,'魏军主动技能无普攻增伤');
  assert.equal(X.activeSkillLoss(s,army,100,null,null),100,'无敌军来源的兵损不减免');
  s.time=due+101;
  compare(hurt(army,enemy),hurt(nominal,enemy)*1.1);
  for(const change of [{march:{...army.march,destination:'hanzhong'}},{march:{...army.march,returning:true}},{overflowReturn:true}]){
    const changed={...army,...change};
    assert.equal(X.activeSkillLoss(s,changed,100,null,enemy),100,'改令或返程后无减免');
    assert.equal(hurt(changed,enemy),hurt({...nominal,...change},enemy));
  }
  const after=copy(s);
  X.validate(after);
  assert.equal(X.activeSkillLoss(after,after.armies[0],100,null,enemy),95,'在途旧标记读档后继续生效');
}
function aiRound(s){
  const context=X.aiDecisionContext();context.defended=true;
  X.aiOperations.aiExpedition(s,'wei',context);
}
for(const player of ['shu',null]){
  const {s}=prepared(due,player);
  assert(E.send(s,'chencang','yangping',.3,'caoshuang'));
  assert(!s.research.wei.completed.includes(id),'单队出兵不会触发AI战役');
}
{
  const {s,capital}=prepared(due,'shu');
  for(const c of s.cities)if(c.owner==='wei'){c.troops=0;c.grain=0;c.money=0;}
  Object.assign(E.city(s,'chencang'),{troops:600,grain:4500});
  aiRound(s);
  assert(!s.research.wei.completed.includes(id),'兵力和军费不足时保留机会');
  assert(!s.research.wei.completed.includes(advance));
  assert.equal(capital.troops,0,'校验失败没有拨付长安资源');
  assert(!s.armies.some(a=>tech.trigger.sites.includes(E.armyDestination(a))));
}
{
  const {s}=prepared(due,'shu');
  for(const c of s.cities)if(c.owner==='wei'&&!E.isRear(c))Object.assign(c,{troops:1800,grain:10000,money:5000});
  E.city(s,'shiying').owner='wei';
  E.city(s,'wuzhangyuan').owner='shu';
  aiRound(s);
  assert(!s.research.wei.completed.includes(id),'只有陈仓道一路可开战时继续筹备');
  assert(!s.armies.some(a=>a.jiufaXingshiAdvance));
}
{
  const {s}=prepared(due,'shu');
  for(const c of s.cities)if(c.owner==='wei'&&!E.isRear(c))Object.assign(c,{troops:1800,grain:10000,money:5000});
  E.city(s,'wuzhangyuan').owner='shu';
  const stone=E.city(s,'shiying');
  stone.grain=10000;stone.money=5000;
  assert(E.send(s,stone.id,'qishan',.5,null));
  s.armies[0].operation={target:'qishan',rally:stone.id,phase:'gather',startedAt:s.time};
  aiRound(s);
  assert(!s.research.wei.completed.includes(id),'蜀军已在石营集结攻祁山时，侧翼先保住集结点');
  assert(!s.armies.some(a=>a.jiufaXingshiAdvance));
}
{
  const {s}=prepared(due-20,'shu');
  for(const c of s.cities)if(c.owner==='wei'&&!E.isRear(c))Object.assign(c,{troops:1800,grain:10000,money:5000});
  aiRound(s);
  assert(!s.research.wei.completed.includes(id));
  assert(!s.armies.some(a=>tech.trigger.sites.includes(E.armyDestination(a))),'筹备期保留兵力');
  s.time=due;
  const before=copy(s);
  aiRound(s);
  assert(s.research.wei.completed.includes(id)&&s.research.wei.completed.includes(advance));
  assert.equal(s.research.wei.eventAt[id],s.time);
  const wave=s.armies.filter(a=>a.jiufaXingshiAdvance);
  const fronts=Map.groupBy(wave,a=>a.operation.target);
  assert(fronts.size>=2,'整批至少同时打两个据点');
  const main=wave[0].operation.target;
  assert(fronts.get(main).reduce((n,a)=>n+a.troops,0)>=Math.max(900,Math.ceil(E.aiProjectedAttackRequirement(before,'wei',E.city(before,main))*1.2)));
  const rallies=new Set();
  for(const [id,armies] of fronts){
    assert(armies.every(a=>a.operation.startedAt===s.time&&a.operation.rally===armies[0].operation.rally));
    rallies.add(armies[0].operation.rally);
    if(id!==main)assert(armies.reduce((n,a)=>n+a.troops,0)>=Math.max(500,Math.ceil(E.aiProjectedAttackRequirement(before,'wei',E.city(before,id)))));
  }
  assert.equal(rallies.size,fronts.size,'各路使用独立的集结点');
  const one=wave.find(a=>wave.filter(b=>b.march.origin===a.march.origin).length===1);
  assert(one,'期望有据点仅发一队以核算实扣');
  const target=E.city(s,one.operation.target),rally=one.operation.rally;
  const source=E.city(before,one.march.origin),after=E.city(s,source.id);
  const direct=source.id===rally;
  const ratio=(one.troops+1e-7)/source.troops;
  const deputies=one.deputies;
  const councils=X.aiDepartureCouncils(before,source.id,one.hero,deputies);
  const quote=()=>E.previewExpedition(before,source.id,ratio,one.hero,null,deputies,councils,target.id,{via:direct?target.id:rally,direct});
  const without=quote();
  assert(X.awardEventTech(before,'wei',id));
  const withBuff=quote();
  assert(withBuff.cost<without.cost);
  assert.equal(source.grain-after.grain,withBuff.cost,'首队也按已触发功业的粮耗扣费');
  assert(withBuff.moneyCost<without.moneyCost);
  const nominal={...one};delete nominal.jiufaXingshiAdvance;
  assert(Math.abs(E.armyTravelTime(s,one)*1.1-E.armyTravelTime(s,nominal))<1e-8);
  assert(Math.abs(X.siegeArmyWear(s,one,target)-X.siegeArmyWear(s,nominal,target)*1.15)<1e-8);
  const loaded=E.validate(copy(s));assert.equal(loaded.armies.find(a=>a.id===one.id).jiufaXingshiAdvance,target.id);
  const invalid=copy(s);invalid.armies[0].jiufaXingshiAdvance='luoyang';
  assert.throws(()=>E.validate(invalid),/兴势进兵部队记录无效/);
  const stage=a=>Object.assign(a,{from:a.operation.rally,to:a.operation.target,progress:0});
  for(const a of fronts.get(main))stage(a);
  X.aiOperations.updateOperations(s);
  assert(fronts.get(main).every(a=>a.operation.phase==='gather'),'主攻先到也会等侧翼');
  for(const a of wave)stage(a);
  X.aiOperations.updateOperations(s);
  assert(wave.every(a=>a.operation?.phase==='attack'),'各方向按同一轮转入进攻');
}
{
  const {s}=prepared(due,'shu');
  E.city(s,'wuzhangyuan').owner='wei';
  for(const c of s.cities)if(c.owner==='wei'&&!E.isRear(c))Object.assign(c,{troops:1800,grain:10000,money:5000});
  aiRound(s);
  const wave=s.armies.filter(a=>a.jiufaXingshiAdvance);
  assert.deepEqual([...new Set(wave.map(a=>a.operation.target))].sort(),['chian','shiying','yangping']);
}
console.log('PASS 曹爽伐蜀：战前停攻、整批出兵、首队功业加成、存档与限时后续');
