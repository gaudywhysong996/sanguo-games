const assert=require('node:assert/strict');
const T=require('../src/technologies.js');
const {copy,engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('advanceJiufaCoup','startHeroTransfer','unitHostile','researchGateReason','aiManageOfficers');
const id='jf_wei_gaopingling',tech=T.find(id),rules=tech.trigger;
const make=(player='shu')=>E.createMapGame({mapId:'jiufa',player,rngState:17});
const sima=s=>s.heroes.find(h=>h.id==='sima');
const grant=(s,time)=>{s.time=time;E.tick(s,0);};
const waves=s=>s.armies.filter(a=>a.jiufaCoupWave>=0);
const cao=s=>s.heroes.find(h=>h.id===rules.opponent);
const hanguForce=s=>s.armies.find(a=>a.jiufaCoupWave===-1);
const gate=owner=>({researchGate:{completedEvent:{owner:'wei',tech:id,name:'高平陵之变'}}});

{
  const s=make();grant(s,6000);
  const h=sima(s),luoyang=E.city(s,'luoyang'),before=s.rngState;
  assert(E.jiufaCoupOfficerLocked(s,h));assert(E.localHeroes(s,luoyang).includes(h),'锁定武将仍驻城');
  assert(!E.aiOfficerFacts(s,luoyang).leadable.includes(h),'不能出征的武将不能占据可用主将位置');
  const plans=E.aiOfficerCandidates(s,'wei');
  assert(plans.length);assert(plans.every(p=>p.hero!==h.id&&p.swap?.hero!==h.id),'不能将锁定武将列入调遣');
  E.aiManageOfficers(s,'wei');
  assert.equal(h.city,'luoyang');assert(!h.transfer);assert(s.heroes.some(x=>x.owner==='wei'&&x.transfer),'可用武将仍能正常调遣');
  assert.equal(s.rngState,before);E.validate(copy(s));
}
{
  const s=make('wei');grant(s,6000);grant(s,6300);
  assert.equal(s.jiufaCoup,undefined);
  assert(!E.jiufaCoupOfficerLocked(s,sima(s)));
}
{
  const s=make();sima(s).city='changan';
  grant(s,6000);
  assert.equal(sima(s).transfer?.destination,'luoyang');
  assert(E.jiufaCoupOfficerLocked(s,sima(s)));
  grant(s,6300);assert.equal(s.jiufaCoup,undefined,'司马懿未到洛阳');
  const arriving=sima(s).transfer;
  assert(arriving);arriving.leg=arriving.route.length-2;arriving.progress=.99999;
  E.tick(s,.25);
  assert.equal(sima(s).city,'luoyang');
  E.tick(s,.25);assert(s.jiufaCoup);
  assert(!E.jiufaCoupOfficerLocked(s,sima(s)));
}
{
  const s=make();grant(s,6000);
  s.research.wei.completed.push('jf_wei_caoshuang_shu');
  grant(s,6300);assert.equal(s.jiufaCoup,undefined,'太傅称病后才开始的兴势战事仍须先结算');
}
{
  const s=make();grant(s,6000);
  assert(E.jiufaCoupOfficerLocked(s,sima(s)));
  assert(!E.startHeroTransfer(s,'sima','hangu'));
  assert.equal(E.previewExpedition(s,'luoyang',.5,'sima').reason,'hero');
  grant(s,6299.75);assert.equal(s.jiufaCoup,undefined);
  grant(s,6300);
  const luoyang=E.city(s,'luoyang'),hangu=E.city(s,'hangu'),tongguan=E.city(s,'tongguan');
  assert(!E.jiufaCoupOfficerLocked(s,sima(s)));
  assert(E.aiOfficerFacts(s,luoyang).leadable.includes(sima(s)),'剧情解除锁定后恢复出征资格');
  assert(E.jiufaCoupRebelSite(s,hangu));
  assert.equal(cao(s).city,hangu.id);
  assert(E.jiufaCoupOfficer(s,cao(s)));
  assert(E.localHeroes(s,hangu).includes(cao(s)));
  assert(!E.startHeroTransfer(s,cao(s).id,'luoyang'));
  const old=copy(s);delete old.jiufaCoup.hanguOrder;cao(old).city='luoyang';
  E.validate(old);E.advanceJiufaCoup(old);
  assert.equal(cao(old).city,hangu.id,'旧版进行中存档在下次推进补上驻关');
  const garrison=hangu.troops;
  s.time=6300+rules.hanguSortieAt;E.advanceJiufaCoup(s);
  const relief=hanguForce(s);
  assert.equal(relief.hero,cao(s).id);
  assert.equal(relief.from,hangu.id);
  assert.equal(relief.to,luoyang.id);
  assert.equal(relief.troops,Math.min(cao(s).troopLimit,Math.floor(garrison*rules.hanguSortieRatio)));
  assert.equal(hangu.troops,garrison-relief.troops);
  assert(E.unitHostile(s,relief,luoyang));
  assert(!E.unitHostile(s,relief,waves(s)[0]));
  const inFlight=E.validate(copy(s));E.advanceJiufaCoup(inFlight);
  assert.equal(hanguForce(inFlight).id,relief.id);
  assert.equal(E.city(inFlight,hangu.id).troops,hangu.troops,'读档不重复抽兵');
  const invalid=copy(s);invalid.jiufaCoup.hanguOrder='muster';
  assert.throws(()=>E.validate(invalid),/保皇军部队记录无效/);
  assert.equal(hangu.owner,null);
  assert.equal(luoyang.owner,'wei');
  assert.deepEqual(waves(s).map(a=>a.troops),[250]);
  assert(E.unitHostile(s,waves(s)[0],luoyang));
  assert(!E.unitHostile(s,waves(s)[0],hangu));
  assert(!E.unitHostile(s,waves(s)[0],E.city(s,'hanzhong')));
  assert.equal(E.researchGateReason(s,'shu',gate()),'须先达成「高平陵之变」');
  const stats=[sima(s).politics,sima(s).intelligence,sima(s).jiufaRen];
  tongguan.troops=50;
  s.time=6334.75;E.advanceJiufaCoup(s);assert.equal(waves(s).length,1);
  s.time=6335;E.advanceJiufaCoup(s);assert.equal(waves(s).at(-1).troops,250);
  E.advanceJiufaCoup(s);assert.equal(waves(s).length,2);
  s.time=6360;E.advanceJiufaCoup(s);
  assert(E.jiufaCoupRebelSite(s,tongguan));assert.equal(tongguan.troops,200);
  assert(s.research.wei.completed.includes(rules.reports.gate));
  const restored=E.validate(copy(s));
  s.time=6375;E.advanceJiufaCoup(s);assert.equal(waves(s).length,3);assert.equal(waves(s).at(-1).troops,200);
  restored.time=6375;E.advanceJiufaCoup(restored);assert.deepEqual(waves(restored),waves(s));
  s.time=6400;E.advanceJiufaCoup(s);assert.equal(waves(s).length,4);assert.equal(waves(s).at(-1).troops,200);
  s.time=6460;E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,null,'潼关响应后第160秒不结算');
  assert.equal(waves(s).length,4);
  s.time=6475;E.advanceJiufaCoup(s);
  assert.equal(waves(s).at(-1).troops,200);assert.equal(waves(s).length,5);
  E.advanceJiufaCoup(s);assert.equal(waves(s).length,5);
  E.validate(copy(s));
  s.time=6519.75;E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,null);
  s.time=6520;E.advanceJiufaCoup(s);
  assert.equal(s.jiufaCoup.result,'deadline');assert.equal(waves(s).length,0);
  assert.equal(hangu.owner,'wei');assert.equal(tongguan.owner,'wei');
  assert(!E.jiufaCoupOfficer(s,cao(s)));assert.equal(cao(s).army,null);assert.equal(cao(s).city,hangu.id);
  assert.deepEqual([sima(s).politics,sima(s).intelligence,sima(s).jiufaRen],[stats[0]+5,stats[1]+5,stats[2]]);
  assert.equal(E.researchGateReason(s,'shu',gate()),'');
  const finished=E.validate(copy(s));E.advanceJiufaCoup(finished);
  assert.equal(sima(finished).politics,stats[0]+5);
  const previous=copy(finished);delete previous.jiufaCoup.tongguanReliefOrdered;previous.jiufaCoup.nextWave=4;
  previous.research.wei.eventAt[id]=previous.jiufaCoup.startedAt+160;
  assert.deepEqual(E.validate(copy(previous)).jiufaCoup,previous.jiufaCoup,'已完成的160秒旧档不重开政变');
  const legacy=copy(finished);delete legacy.jiufaCoup.tongguanReliefOrdered;legacy.jiufaCoup.nextWave=3;legacy.research.wei.eventAt[id]=legacy.jiufaCoup.startedAt+120;
  E.validate(legacy);const stable=copy(legacy);E.validate(legacy);assert.deepEqual(legacy,stable,'旧版120秒已完成档保留结局与奖励');
}
{
  const s=make();grant(s,6000);grant(s,6300);
  E.city(s,'tongguan').troops=900;E.city(s,'tongguan').veterans=450;
  s.time=6360;E.advanceJiufaCoup(s);
  assert.equal(E.city(s,'tongguan').troops,700);
  assert.equal(E.city(s,'tongguan').veterans,350);
}
{
  const s=make();grant(s,6000);grant(s,6300);
  // 活跃战局运行到洛阳开战，并使用真实围攻扣除守军。
  E.tick(s,29.75);const capital=E.city(s,'luoyang'),before=capital.troops;
  E.tick(s,2.25);assert(capital.troops<before);
  assert(s.research.wei.completed.includes(rules.reports.oath));
  E.validate(copy(s));
  for(let i=0;i<1200&&!s.research.wei.completed.includes(id);i++)E.tick(s,.25);
  assert(s.research.wei.completed.includes(id));
  E.validate(copy(s));
}
{
  const s=make();grant(s,6000);
  E.city(s,'hangu').owner='shu';grant(s,6300);
  assert(!s.jiufaCoup.hanguJoined);
  for(const a of waves(s))a.troops=0;
  E.tick(s,.25);
  assert.equal(s.jiufaCoup.result,null,'第一批被击败不取消后续批次');
  for(const wave of rules.waves.slice(1)){s.time=s.jiufaCoup.startedAt+wave.at;E.advanceJiufaCoup(s);for(const a of waves(s))a.troops=0;}
  E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,'defeated');
  assert.equal(E.city(s,'hangu').owner,'shu');
  assert(!s.research.wei.completed.includes(rules.reports.gate));
}
{
  const s=make();grant(s,8700);
  E.tick(s,120);
  const loaded=E.validate(copy(s));
  assert.equal(loaded.jiufaCoup.startedAt,8700,'旧档保留原政变开场日期');
  assert.equal(loaded.research.wei.eventAt[id],s.research.wei.eventAt[id]);
  assert.equal(sima(loaded).politics,sima(s).politics);
}
{
  const s=make();grant(s,6000);grant(s,6300);
  for(const wave of rules.waves.slice(1)){s.time=6300+wave.at;E.advanceJiufaCoup(s);}
  const attacker=waves(s)[0];attacker.progress=1;
  s.time=6520;E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,null,'220秒洛阳交战时不强制清兵');
  assert(!s.research.wei.completed.includes(id));assert.equal(waves(s).length,5);
  const loaded=E.validate(copy(s));loaded.time=6800;E.advanceJiufaCoup(loaded);
  assert.equal(loaded.jiufaCoup.result,null,'持续交战无额外超时上限，读档也不提前结束');
  for(const a of waves(loaded))a.troops=0;
  E.advanceJiufaCoup(loaded);assert.equal(loaded.jiufaCoup.result,'deadline');assert(loaded.research.wei.completed.includes(id));
  E.validate(copy(loaded));
}
{
  const s=make();grant(s,6000);grant(s,6300);
  for(const wave of rules.waves.slice(1)){s.time=6300+wave.at;E.advanceJiufaCoup(s);}
  for(const a of s.armies.filter(a=>a.jiufaCoupWave!==undefined))a.troops=0;
  E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,null,'响应关口未收复不能提前平乱');
  for(const site of s.jiufaCoup.heldSites)E.city(s,site).owner='wei';s.jiufaCoup.heldSites=[];
  E.advanceJiufaCoup(s);assert.equal(s.jiufaCoup.result,'defeated');E.validate(copy(s));
}
{
  const s=make();grant(s,6000);grant(s,6300);
  const t=E.city(s,'tongguan'),h=E.city(s,'hangu');
  t.troops=500;t.veterans=100;
  s.time=6360;E.advanceJiufaCoup(s);
  s.time=6389.75;E.advanceJiufaCoup(s);
  assert.equal(t.troops,500);
  s.time=6390;E.advanceJiufaCoup(s);
  const relief=s.armies.find(a=>a.jiufaCoupWave===-2);
  assert.equal(relief.troops,150);assert.equal(relief.veterans,30);
  assert.equal(t.troops,350);assert.equal(t.veterans,70);
  assert.equal(relief.from,t.id);assert.equal(relief.to,h.id);
  const loaded=E.validate(copy(s));E.advanceJiufaCoup(loaded);
  const column=loaded.armies.find(a=>a.jiufaCoupWave===-2),target=E.city(loaded,h.id);
  const before=target.troops;
  column.progress=1;E.tick(loaded,0);
  assert.equal(target.troops,before+150);
  assert(!loaded.armies.some(a=>a.jiufaCoupWave===-2));
  E.advanceJiufaCoup(loaded);
  assert.equal(E.city(loaded,t.id).troops,350);
  E.validate(copy(loaded));
}
{
  const s=make();grant(s,6000);grant(s,6300);
  s.time=6360;E.advanceJiufaCoup(s);
  const h=E.city(s,'hangu'),t=E.city(s,'tongguan'),before=t.troops;
  h.owner='wei';s.jiufaCoup.heldSites=s.jiufaCoup.heldSites.filter(id=>id!==h.id);
  s.time=6390;E.advanceJiufaCoup(s);
  assert.equal(t.troops,before);
  assert(!s.armies.some(a=>a.jiufaCoupWave===-2));
}
{
  const s=make();grant(s,6000);
  E.city(s,'hangu').owner='shu';grant(s,6300);
  s.time=6459.75;E.advanceJiufaCoup(s);
  assert.equal(s.jiufaCoup.result,null);
  assert.equal(waves(s).length,4);
  s.time=6460;E.advanceJiufaCoup(s);
  assert.equal(s.jiufaCoup.result,'deadline','潼关未响应仍按第160秒结算');
  assert.equal(s.jiufaCoup.nextWave,4);
}
console.log('PASS 高平陵之变：潼关增援、条件延时与后方追加出兵、关口收复、交战延期与读档');
