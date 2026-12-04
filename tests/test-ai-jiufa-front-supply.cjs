const assert=require('node:assert/strict'),E=require('../src/engine.js');
function setup(){
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  for(const c of s.cities){
    if(!E.isRear(c))c.owner=c.id==='yinping'?'shu':'wei';
    c.troops=E.isRear(c)?0:(E.cityRecruitLimit(c,s)||1200);
    c.grain=E.isRear(c)?0:E.cityGrainCapacity(c,s);c.money=E.isRear(c)?0:E.cityMoneyCapacity(c,s);
    c.governor=null;delete c.skillEvents;
  }
  // 无将后方同样能通过普通兵运输供给有将前线。
  for(const h of s.heroes)if(h.owner==='wei'){h.city='luoyang';h.army=null;h.transfer=null;}
  const target=E.city(s,'wudu');target.troops=300;
  return {s,target};
}
{
  const {s,target}=setup(),d=E.aiDefensePlan(s,'wei').find(d=>d.c===target);assert.equal(d.need,0);
  const rng=s.rngState;assert(E.aiSupplyTransport(s,'wei'));
  const t=s.supplyTransports[0],source=E.city(s,t.origin);
  assert.equal(t.destination,'wudu');assert.equal(t.troops,400);assert.equal(t.grain,0);
  assert(!s.heroes.some(h=>h.owner==='wei'&&h.city===source.id));
  assert(source.troops>=E.cityCapacity(source,s)*.35);assert.equal(s.rngState,rng);
  assert.equal(E.aiSupplyTransport(s,'wei'),false,'在途400兵已填满常态缺口，不重复发车');
  E.validate(s);E.validate(JSON.parse(JSON.stringify(s)));
}
{
  const {s,target}=setup();target.grain=0;
  assert(E.aiSupplyTransport(s,'wei'));assert.equal(s.supplyTransports[0].troops,undefined,'缺粮先运粮');
}
{
  const {s,target}=setup();target.troops=700;
  assert.equal(E.aiSupplyTransport(s,'wei'),false,'前线已满不额外堆兵');
}
{
  const {s}=setup(),target=E.city(s,'fushui');E.city(s,'wudu').troops=700;target.troops=300;
  assert(E.aiSupplyTransport(s,'wei'));assert.equal(s.supplyTransports[0].destination,'fushui');assert(s.supplyTransports[0].troops>0,'关口也能补充进攻兵力');
}
console.log('PASS 九伐无防守缺口前线补兵、无将内地供兵、在途去重、先粮后兵、满兵停止与关口补兵');
