const assert=require('node:assert/strict');
const {copy,engineExposing}=require('./jiufa-fixtures.cjs');
const T=require('../src/technologies.js');
const E=engineExposing('completeResearch','siteSiegeDefenseDamageFactor');
const id='jf_shu_jiange_last_stand',labor=T.find('jf_shu_laomin');
const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
const gate=E.city(s,'jiameng'),pass=E.city(s,'jiange');
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
assert.equal(T.find(id).name,'死守剑阁');
assert(!E.factionTechnologies(s,'wei').some(tech=>tech.id===id));
assert(!E.factionTechnologies(E.createGame(),'shu').some(tech=>tech.id===id));
for(const owner of ['shu',null]){
  gate.owner=owner;
  const before=JSON.stringify(s);
  assert.match(E.startResearch(s,'shu',id,'chengdu').reason,/须.*魏.*控制葭萌关/);
  assert.equal(JSON.stringify(s),before,'锁定时不扣资源、不立项');
}
gate.owner='wei';
const quote=E.researchQuote(s,'shu',id,'chengdu');
assert(quote.ok,quote.reason);
const economy=E.technologyEffects(s,'shu',labor);
const base=E.siteSiegeDefenseDamageFactor(s,pass.owner,pass.id);
assert(E.startResearch(s,'shu',id,'chengdu').ok);
gate.owner='shu';
s.time=s.research.shu.active.readyAt;
E.completeResearch(s);
assert(s.research.shu.completed.includes(id),'立项后收复葭萌关，研究照常完成');
const result=E.technologyEffects(s,'shu',labor);
near(result.grain,economy.grain-.15);
near(result.money,economy.money-.15);
near(result.supportRecovery,economy.supportRecovery);
near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:jiange'),.25);
assert(E.siteSiegeDefenseDamageFactor(s,pass.owner,pass.id)<base);
near(E.siteSiegeDefenseDamageFactor(s,'wei',pass.id),1,'易主后魏军不继承免伤');
near(E.technologyBonus(s,'shu','siteSiegeDefenseReduction:baishui'),0);
const loaded=E.validate(copy(s));
near(E.technologyBonus(loaded,'shu','siteSiegeDefenseReduction:jiange'),.25);
assert.equal(JSON.stringify(E.validate(copy(loaded))),JSON.stringify(loaded));

function recaptureBaishui(war){
  const target=E.city(war,'baishui'),origin=E.city(war,'yangping');
  target.owner='wei';target.troops=0;
  assert(E.send(war,origin.id,target.id,.2,null,[],null,true));
  war.armies.at(-1).progress=1;
  E.tick(war,.25);
  assert.equal(target.owner,'shu','通过正常占领路径夺回白水关');
}

recaptureBaishui(loaded);
assert(!loaded.research.shu.completed.includes(id));
near(E.technologyBonus(loaded,'shu','siteSiegeDefenseReduction:jiange'),0,'已预热的科技缓存也立即撤销免伤');
near(E.technologyEffects(loaded,'shu',labor).grain,economy.grain);
near(E.technologyEffects(loaded,'shu',labor).money,economy.money);
assert.match(E.researchQuote(loaded,'shu',id,'chengdu').reason,/魏.*葭萌关/);
E.city(loaded,'jiameng').owner='wei';
E.city(loaded,'chengdu').grain=3000;
E.city(loaded,'chengdu').money=2000;
const retry=E.startResearch(loaded,'shu',id,'chengdu');
assert(retry.ok,retry.reason);
recaptureBaishui(loaded);
assert.equal(loaded.research.shu.active,null,'收复白水关也取消正在进行的本项研究');
loaded.time+=T.find(id).duration;
E.completeResearch(loaded);
assert(!loaded.research.shu.completed.includes(id),'取消的研究不会到期补发');
console.log('PASS 死守剑阁解锁、立项、守城效果、存档和白水关收复重置');
