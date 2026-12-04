const assert=require('node:assert/strict');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const T=require('../src/technologies.js');
const E=engineExposing('attackDamage','siegeArmyWear','advanceSupplyTransports');
const [merit,tools,forts,siege,supply]=['jf_shu_longbei_advance','jf_shu_anding_siege_tools','jf_wei_anding_forts','jf_wei_anding_siege_seen','jf_wei_jing_supply'];
const close=(actual,wanted)=>assert(Math.abs(actual-wanted)<1e-7,`${actual} ≠ ${wanted}`);
const done=(s,owner,id)=>s.research[owner].completed.includes(id);
function research(s,owner,id,city){
  const c=E.city(s,city);c.grain=6000;c.money=5000;
  const q=E.startResearch(s,owner,id,c.id);assert(q.ok,q.reason);
  s.time+=q.duration;E.tick(s,0);
  assert(done(s,owner,id));
}
assert.deepEqual([tools,forts,supply].map(id=>T.find(id).duration),[60,45,50]);

{
  const s=make('shu'),j=E.city(s,'jieting'),a=E.city(s,'anding');
  j.owner='shu';j.governor=null;
  E.tick(s,0);
  const quote=()=>E.researchQuote(s,'wei',forts,'luoyang');
  s.time=29.99;
  assert.match(quote().reason,/连续控制/);
  j.owner='wei';E.tick(s,0);assert.equal(j.jiufaShuControlSince,undefined);
  j.owner='shu';j.governor=null;E.tick(s,0);
  s.time=59.98;assert.match(quote().reason,/连续控制/);
  s.time=59.99;
  const old=copy(s);delete E.city(old,j.id).jiufaShuControlSince;
  E.validate(old);
  assert.match(E.researchQuote(old,'wei',forts,'luoyang').reason,/连续控制/);
  E.tick(old,0);
  assert.equal(E.city(old,j.id).jiufaShuControlSince,old.time);
  const saved=copy(s);E.validate(saved);E.validate(saved);
  assert.equal(E.city(saved,j.id).jiufaShuControlSince,29.99);
  const invalid=copy(saved);E.city(invalid,j.id).jiufaShuControlSince=s.time+1;
  assert.throws(()=>E.validate(invalid),/街亭占领计时无效/);
  const oldWall=E.cityMaxDurability(a,s);
  research(s,'wei',forts,'luoyang');
  assert.equal(E.cityMaxDurability(a,s),oldWall+25);
  assert.equal(E.technologyBonus(s,'wei','siteSiegeDefenseReduction:anding'),.1);
  a.owner='shu';assert.equal(E.cityMaxDurability(a,s),oldWall);
}

{
  const s=make('shu'),j=E.city(s,'jieting'),a=E.city(s,'anding');
  Object.assign(j,{owner:'shu',governor:null,troops:900,grain:2500,money:5000});
  E.tick(s,0);assert(!done(s,'shu',merit),'须先完成陇山转饷');
  s.research.shu.completed.push('jf_shu_longshan_rations');
  j.grain=2499;E.tick(s,0);assert(!done(s,'shu',merit));
  j.grain=2500;a.owner=null;E.tick(s,0);assert(!done(s,'shu',merit));
  a.owner='wei';E.tick(s,0);assert(done(s,'shu',merit));assert.equal(j.grain,2500);
  j.grain=5000;
  assert(E.send(s,j.id,a.id,.6,null,[],null,true));
  const army=s.armies.at(-1);
  const hit=(attacker)=>E.attackDamage(s,attacker,a,0,()=>1,false,true).amount;
  const base=hit(army),wear=E.siegeArmyWear(s,army,a);
  research(s,'shu',tools,'chengdu');
  assert(hit(army)>base&&Math.abs(hit(army)-base*1.15)<=1.1);
  close(E.siegeArmyWear(s,army,a),wear*1.2);
  const other={...army,march:{...army.march,origin:'shanggui'}};
  assert.equal(hit(other),base);close(E.siegeArmyWear(s,other,a),wear);

  assert(!done(s,'wei',siege),'在路上未算围城');
  const vacant=copy(s);Object.assign(E.city(vacant,a.id),{troops:0,publicSupport:0});
  vacant.armies.at(-1).progress=1-1e-8;E.tick(vacant,.01);
  assert(!done(vacant,'wei',siege),'进驻无守军的据点未形成围城');
  army.progress=1-1e-8;E.tick(s,.01);
  assert(done(s,'wei',siege));
  const y=E.city(s,'yinpan');y.grain=2000;
  const capital=E.city(s,'luoyang');capital.grain=capital.money=6000;
  y.owner='shu';assert.match(E.researchQuote(s,'wei',supply,capital.id).reason,/阴盘/);
  y.owner='wei';a.grain=900;
  const before=E.quoteSupplyTransport(s,'wei',y.id,a.id,300);
  const reverse=E.quoteSupplyTransport(s,'wei',a.id,y.id,300);
  assert(before.ok&&reverse.ok);
  const cap=E.cityGrainCapacity(a,s);
  research(s,'wei',supply,capital.id);
  assert.equal(E.cityGrainCapacity(a,s),Math.round(cap*1.2));
  const actual=E.dispatchSupplyTransport(s,'wei',y.id,a.id,300);
  assert(actual.ok);close(actual.time,before.time/1.3);
  close(E.quoteSupplyTransport(s,'wei',a.id,y.id,300).time,reverse.time);
  const reserve=a.grain;
  E.advanceSupplyTransports(s,actual.time-.01);assert.equal(a.grain,reserve);
  E.advanceSupplyTransports(s,.02);close(a.grain,reserve+300);
  y.owner='shu';
  assert(!E.dispatchSupplyTransport(s,'wei',y.id,a.id,300).ok,'阴盘易手后拒绝发车');
}
console.log('PASS 安定攻防：街亭连续计时、围城解锁、攻城与运输实算、旧档及重复读档');
