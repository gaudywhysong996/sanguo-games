const assert=require('node:assert/strict');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const G=require('../src/scenario-war.js').forScenario(require('../src/scenario-jiufa.js'));
const T=require('../src/technologies.js');
const E=engineExposing('attackDamage','newArmy');
const merit='jf_shu_jieting_camp',rations='jf_shu_longshan_rations',relief='jf_wei_anding_relief',forts='jf_wei_yumi_forts';
assert.deepEqual([rations,relief,forts].map(id=>T.find(id).duration),[50,40,40]);
const fund=c=>Object.assign(c,{grain:5000,money:5000,troops:900});
function research(s,owner,id,city){
  const q=E.startResearch(s,owner,id,city);
  assert(q.ok,q.reason);
  s.time+=q.duration;
  E.tick(s,0);
  assert(s.research[owner].completed.includes(id));
}

{
  const session=G.create('shu'),s=session.war,street=E.city(s,'jieting');
  for(const id of ['tianshui','shanggui','jieting','anding'])E.city(s,id).governor=null;
  const done=()=>s.research.shu.completed.includes(merit);
  E.city(s,'tianshui').owner='shu';street.owner='shu';street.troops=350;
  E.tick(s,0);assert(!done(),'还须控制上邽');
  E.city(s,'shanggui').owner='shu';street.troops=349;
  E.tick(s,0);assert(!done(),'驻军未到350');
  street.troops=350;
  E.tick(s,0);assert(done());
  assert.equal(s.research.shu.eventAt[merit],s.time);
  const funding=E.city(s,'chengdu');
  fund(funding);fund(street);
  const oldCap=E.cityGrainCapacity(street,s);
  research(s,'shu',rations,funding.id);
  assert.equal(E.cityGrainCapacity(street,s),Math.round(oldCap*1.25));
  const base=E.previewExpedition(s,street.id,200/street.troops+1e-7,null).cost;
  for(const target of ['yumi','anding']){
    const q=G.quote(session,'shu',street.id,target,200);
    assert(q.ok,q.reason);
    assert.equal(q.grain,Math.ceil(base*.8*(1+q.expeditionDistance.grainIncrease)-1e-9));
  }
  const anding=E.city(s,'anding');
  anding.owner='shu';assert.equal(G.quote(session,'shu',street.id,'anding',200).grain,base);
  anding.owner=null;assert.equal(G.quote(session,'shu',street.id,'anding',200).grain,base);
  const quote=G.quote(session,'shu',street.id,'yumi',200);
  const staged=copy(s);
  const stagedStreet=E.city(staged,street.id);
  const stagedQuote=E.previewExpedition(staged,street.id,200/stagedStreet.troops+1e-7,null,null,[],[],'yumi',{via:'shanggui'});
  assert(stagedQuote.cost>quote.grain);
  stagedStreet.grain=stagedQuote.cost;
  assert(E.send(staged,street.id,'shanggui',200/stagedStreet.troops+1e-7,null,[],null,false,[],'yumi'));
  assert.equal(stagedStreet.grain,0,'集结路段按最终目标计费');
  street.grain=quote.grain;
  assert(G.dispatch(session,'shu',street.id,'yumi',200).ok,'按指定目标的优惠报价成功扣费');
  assert.equal(street.grain,0);
  const saved=copy(s);
  for(const c of saved.cities)c.governor=null;
  E.validate(saved);E.validate(saved);
  assert.equal(saved.research.shu.completed.filter(id=>id===merit).length,1);
}

{
  const s=make('shu'),street=E.city(s,'jieting'),anding=E.city(s,'anding'),yumi=E.city(s,'yumi'),funding=E.city(s,'luoyang');
  fund(funding);fund(anding);fund(street);
  assert.match(E.researchQuote(s,'wei',relief,funding.id).reason,/蜀.*街亭/);
  street.owner='shu';
  yumi.owner='shu';
  assert.match(E.researchQuote(s,'wei',forts,funding.id).reason,/隃麋/);
  yumi.owner='wei';
  const oldCap=E.cityCapacity(yumi,s);
  research(s,'wei',forts,funding.id);
  assert.equal(E.cityCapacity(yumi,s),Math.round(oldCap*1.15));
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:yumi'),.1);
  yumi.owner='shu';assert.equal(E.cityCapacity(yumi,s),oldCap);

  const a=E.newArmy(s,'wei',anding.id,street.id,street.id,700,null,[],100);
  const hit=(army,c=street)=>E.attackDamage(s,army,c,0,()=>1,false,true).amount;
  const baseline=hit(a);
  research(s,'wei',relief,funding.id);
  const actual=hit(a);
  assert(actual>baseline&&Math.abs(actual-baseline*1.2)<=1.2,`${actual} 对比 ${baseline}`);
  assert.equal(hit({...a,march:{...a.march,origin:'yumi'}}),baseline,'只强化从安定出发的攻城军');
}
console.log('PASS 街亭立营、陇山转饷、安定回援、隃麋列寨的触发、研究、结算与存档');
