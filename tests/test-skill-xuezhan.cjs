const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),skill='dianwei.xuezhan',near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function fixture(role='commander',extra=[]){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),role==='deputy'?{zhao:[skill],...(extra.length?{liu:extra}:{})}:{liu:[skill,...extra]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,receiveArmy,settleHits,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}e.city(s,'jiangling').troops=1000;s.heroes.find(h=>h.id==='zhao').city='jiangling';assert(e.send(s,'jiangling','xiangyang',.4,'liu',role==='deputy'?['zhao']:[]));const a=s.armies.at(-1);assert(e.send(s,'xiangyang','jiangling',.4,'xia'));const b=s.armies.at(-1);return {e,s,a,b};}
const row=f=>f.a.skillEvents.rules.find(x=>x.skillId===skill),shield=f=>f.a.statuses?.find(x=>x.type==='shield'),value=f=>f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal'});
function fight(f){f.a.progress=f.b.progress=.5;f.a.fighting=f.b.fighting=true;f.a.fieldTarget=f.b.id;f.b.fieldTarget=f.a.id;f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.b);}
const wait=(f,time)=>{f.s.time=time;f.a.fighting=false;f.e.advanceCombatSkills(f.s,f.a,0,time,null);};
const amp=f=>f.e.skillValue(f.s,f.a,'damage','damageReductionAmplifier',1,{damageKind:'normal'});
const reductionBonus=f=>f.e.skillValue(f.s,f.a,'damage','damageReductionBonus',0,{damageKind:'normal'});
const outgoing=(f,damageKind='normal')=>f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind});
test('both officer roles trigger strictly below 30% during combat and grant the shield immediately',()=>{
  for(const role of ['commander','deputy']){
    const f=fixture(role);
    const end=role==='commander'?16:11;
    assert.equal(f.a.sortieTroops,400);
    f.a.troops=120;fight(f);near(value(f),100);near(outgoing(f),100);
    f.a.troops=119;wait(f,1);near(value(f),100);assert(!shield(f));
    f.e.applyNamedStatus(f.s,f.a,'panic',20);
    fight(f);
    assert(!f.e.hasStatus(f.s,f.a,'panic'));
    near(row(f).windowUntil,end);near(value(f),100);near(amp(f),role==='commander'?3:1.5);
    near(reductionBonus(f),role==='commander'?.3:0);
    near(outgoing(f),100);near(outgoing(f,'active'),100);
    near(shield(f).shield,65);
    const loaded=f.e.validate(copy(f.s));near(row({...f,a:loaded.armies[0]}).windowUntil,end);
    const tooLong=copy(f.s);row({...f,a:tooLong.armies[0]}).windowUntil=end+1;
    assert.throws(()=>f.e.validate(tooLong));
    wait(f,end-.01);near(shield(f).shield,65);near(amp(f),role==='commander'?3:1.5);
    near(outgoing(f),100);
    wait(f,end);near(shield(f).shield,65);near(value(f),100);near(amp(f),1);
    near(reductionBonus(f),0);
    near(outgoing(f),100);
    assert(row(f).sortieUsed&&!row(f).battleBuff);
  }
});
test('only a commander in the active window adds direct loss on each normal hit',()=>{
  for(const role of ['commander','deputy']){
    const f=fixture(role);
    f.s.heroes.find(h=>h.id==='liu').might=100;
    const hit=(amount=10,normal=true)=>{
      const before=f.b.troops;
      f.e.settleHits(f.s,[{a:f.a,b:f.b,amount,normal,field:true}],null);
      return before-f.b.troops;
    };
    near(hit(),10);
    f.a.troops=119;fight(f);
    const delay=role==='commander'?15:10;
    f.s.time=delay-.25;
    near(hit(0),0);near(hit(10,false),10);
    near(hit(),role==='commander'?17:10);near(hit(),role==='commander'?17:10);
    f.e.applyNamedStatus(f.s,f.b,'shield',30,f.b,{shieldAmount:100});
    near(hit(),0);
    near(shield({...f,a:f.b}).shield,role==='commander'?83:90);
    f.b.statuses=[];wait(f,delay);
    near(hit(),10);
  }
});
test('real ordinary hits amplify combined mitigation rather than multiplying damage taken',()=>{
  for(const [role,multiplier,baseReduction] of [['commander',3,0],['commander',3,.05],['deputy',1.5,.2]]){
    const extras=baseReduction?[role==='commander'?'caozhen.yushitonglao':'xuhuang.yafu']:[];
    const f=fixture(role,extras);
    const h=f.s.heroes.find(x=>x.id==='liu');
    h.command=0;f.a.troops=119;f.b.troops=700;
    const attacker=f.s.heroes.find(x=>x.id==='xia');
    attacker.command=110;attacker.might=110;
    f.e.applyNamedStatus(f.s,f.b,'berserk',30);
    // Same attack into a defender without reductions provides a rounded upper bound.
    const plain=fixture(role);
    for(const h of plain.s.heroes)Object.assign(h,f.s.heroes.find(x=>x.id===h.id));
    plain.a.troops=119;plain.b.troops=700;plain.e.applyNamedStatus(plain.s,plain.b,'berserk',30);
    const raw=plain.e.losses(plain.s,plain.a,plain.b,0,0,()=>1).a;
    fight(f);near(value(f),100*(1-baseReduction));
    const reduced=f.e.losses(f.s,f.a,f.b,0,0,()=>1).a;
    const combinedReduction=baseReduction+(role==='commander'?.3:0);
    if(combinedReduction*multiplier>=1)assert.equal(reduced,1);
    else assert(Math.abs(reduced-raw*(1-combinedReduction*multiplier))<1);
    const before=f.a.troops;
    f.e.dealTroopLoss(f.s,f.a,15,f.b,{dot:true});
    near(before-f.a.troops,15);
  }
});
test('loading within the reduction window does not recreate an exhausted shield',()=>{
  const f=fixture();f.a.troops=119;fight(f);wait(f,5);
  near(shield(f).shield,65);
  f.e.dealTroopLoss(f.s,f.a,65,f.b);
  assert(!shield(f));
  const loaded=f.e.validate(copy(f.s));
  assert.deepEqual(copy(f.e.validate(copy(loaded))),copy(loaded));
  const g={...f,s:loaded,a:loaded.armies[0],b:loaded.armies[1]};
  assert(!shield(g));
  near(amp(g),3);
  near(outgoing(g),100);
  wait(g,15);assert(!shield(g));near(amp(g),1);
});
test('a shield explicitly pending in the previous rules is granted once on load',()=>{
  const f=fixture();f.a.troops=119;fight(f);wait(f,1);
  row(f).windowUntil=10;
  row(f).consumed=false;
  f.a.statuses=[];
  const loaded=f.e.validate(copy(f.s));
  const g={...f,s:loaded,a:loaded.armies[0],b:loaded.armies[1]};
  near(shield(g).shield,65);
  near(row(g).windowUntil,10);
  assert(row(g).consumed);
  assert.deepEqual(copy(f.e.validate(copy(loaded))),copy(loaded));
});
test('old in-flight saves never gain a retroactive package and malformed deadlines reject',()=>{
  const f=fixture();f.a.troops=119;fight(f);
  for(const change of [r=>r.battleBuff='yes',r=>r.sortieUsed=false,r=>r.windowUntil=16,r=>r.windowUntil=-1]){
    const bad=copy(f.s);change(row({...f,a:bad.armies[0]}));
    assert.throws(()=>f.e.validate(bad));
  }
  const old=copy(f.s);delete old.armies[0].skillEvents;old.armies[0].statuses=[];
  const loaded=f.e.validate(old),g={...f,s:loaded,a:loaded.armies[0],b:loaded.armies[1]};
  fight(g);wait(g,10);assert(!shield(g));
});
test('entering a city clears the shield and the next sortie restores eligibility',()=>{
  const f=fixture();f.a.troops=119;fight(f);
  near(shield(f).shield,65);
  const c=f.e.city(f.s,'yongan');c.troops=f.e.cityCapacity(c);
  f.e.receiveArmy(f.s,f.a,c);
  assert.equal(f.a.skillEvents,undefined);
  wait(f,10);assert(!shield(f));
  assert(f.e.send(f.s,c.id,'jiangling',.2,'liu'));
  const g={...f,a:f.s.armies.at(-1)};g.a.troops=1;fight(g);
  near(shield(g).shield,65);
});
test('shield follows existing larger-shield refresh rules',()=>{
  const f=fixture();f.a.troops=119;
  f.e.applyNamedStatus(f.s,f.a,'shield',20,f.a,{shieldAmount:80});
  fight(f);near(shield(f).shield,80);
  wait(f,10);near(shield(f).shield,80);
  assert.equal(f.a.statuses.filter(e=>e.type==='shield').length,1);
});
console.log(`${passed} low-troop battle package tests passed`);
