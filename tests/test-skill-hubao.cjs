const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills'),W=require('../src/world-map');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),skill='caoxiu.hubaojiji',near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),qualifies=r=>['plain','hills'].includes(r.terrainId)&&!r.waterType;
function fixture(role='commander'){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{[role==='deputy'?'zhao':'liu']:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,attackDamage,receiveArmy,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}s.heroes.find(h=>h.id==='zhao').city='jiangling';assert(e.send(s,'jiangling','xiangyang',.4,'liu',role==='deputy'?['zhao']:[]));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;for(const u of [a,b])Object.assign(u,{progress:.5,fighting:true,fieldTarget:u===a?b.id:a.id});a.cavalry=a.troops*.5;return {e,s,a,b};}
function road(f,pair){[f.a.from,f.a.to]=pair;[f.b.to,f.b.from]=pair;}
const entry=(f,battle='field')=>f.e.advanceCombatSkills(f.s,f.a,.25,.25,battle,battle==='field'?f.b:f.e.city(f.s,'xiangyang'));
const grant=f=>f.a.statuses?.find(e=>e.type==='inspired'),used=f=>f.a.skillEvents.rules.find(r=>r.skillId===skill).sortieUsed;
const guard=f=>f.a.statuses?.find(e=>e.skillModifier?.skillId===skill);
const damageTaken=(f,damageKind='normal')=>f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{battle:'field',damageKind});
test('movement and charge queries require commander, fifty percent cavalry and dry plain or hills across all roads',()=>{for(const role of ['commander','deputy']){const f=fixture(role);for(const pair of W.roads)for(const ratio of [.499,.5,.8]){road(f,pair);f.a.cavalry=f.a.troops*ratio;const r=W.travel(...pair),on=role==='commander'&&ratio>=.5&&qualifies(r);near(f.e.armyTravelTime(f.s,f.a),f.e.travelTime(...pair)/f.e.attachmentEffects(f.a,r,f.s).speed/(on?1.15:1));near(f.e.skillValue(f.s,f.a,'damage','chargeBonus',1,{battle:'field',damageKind:'normal',terrainId:r.terrainId,waterType:r.waterType??'none'}),on?1.2:1);}}});
test('actual charge calculation boosts only extra cavalry damage and obeys the same terrain and ratio boundary',()=>{const f=fixture();for(const pair of f.e.roadsFor(f.s))for(const ratio of [.4,.5]){road(f,pair);f.a.cavalry=f.a.troops*ratio;const r=W.travel(...pair),extra=f.e.attachmentEffects(f.a,r,f.s).charge-1,base=f.e.attackDamage(f.s,f.a,f.b,0,()=>1,false,false,false).amount,hit=f.e.attackDamage(f.s,f.a,f.b,0,()=>1,false,false,true).amount;assert(Math.abs(hit-base*(1+extra*(qualifies(r)&&ratio>=.5?1.2:1)))<=1.5);if(extra===0)assert.equal(hit,base);}});
test('ineligible road and siege preserve the first field chance and a deputy receives neither entry effect',()=>{
  for(const pair of [['hanzhong','shangyong'],['wan','xiangyang']]){
    const f=fixture();road(f,pair);entry(f);
    assert(!used(f));assert(!grant(f));assert(!guard(f));
    road(f,['xiangyang','jiangxia']);entry(f,'siege');
    assert(!used(f));assert(!guard(f));
    entry(f);assert(used(f));
    near(grant(f).expiresAt,12);near(guard(f).expiresAt,8);
  }
  const d=fixture('deputy');entry(d);assert(!grant(d));assert(!guard(d));
});
test('first eligible road at insufficient ratio consumes both entry rewards without late grant',()=>{
  const f=fixture();f.a.cavalry=f.a.troops*.49;entry(f);
  assert(used(f));assert(!grant(f));assert(!guard(f));
  f.a.cavalry=f.a.troops*.6;entry(f);assert(!grant(f));assert(!guard(f));
  f.e.advanceCombatSkills(f.s,f.a,0,5,null);entry(f);assert(!grant(f));assert(!guard(f));
});
test('the two entry effects expire independently and cannot be replayed by regrouping or dispel',()=>{
  const f=fixture();entry(f);f.a.cavalry=0;
  near(f.e.skillValue(f.s,f.a,'movement','movementSpeed',1),1);
  near(guard(f).expiresAt,8);near(grant(f).expiresAt,12);
  near(damageTaken(f),90);near(damageTaken(f,'active'),100);
  f.s.time=8;near(damageTaken(f),100);assert(f.e.hasStatus(f.s,f.a,'inspired'));
  f.a.statuses=[];f.a.cavalry=f.a.troops;entry(f);
  assert(!grant(f));assert(!guard(f));
  f.e.advanceCombatSkills(f.s,f.a,0,5,null);entry(f);assert(!grant(f));assert(!guard(f));
});
test('actual field entry grants once; saves keep both deadlines and legacy armies do not replay rewards',()=>{
  const f=fixture();f.e.tick(f.s,.25);assert(grant(f));assert(guard(f));
  const end=grant(f).expiresAt,guardEnd=guard(f).expiresAt;
  const s=f.e.validate(copy(f.s)),g={...f,s,a:s.armies[0],b:s.armies[1]};
  entry(g);near(grant(g).expiresAt,end);near(guard(g).expiresAt,guardEnd);
  assert.equal(JSON.stringify(g.e.validate(copy(g.s))),JSON.stringify(g.s));
  const old=fixture();delete old.a.skillEvents;old.e.validate(old.s);entry(old);
  assert(!grant(old));assert(!guard(old));
});
test('entry clears old sortie and a successful new departure can receive the award again',()=>{const f=fixture();entry(f);const c=f.e.city(f.s,'yongan');f.e.receiveArmy(f.s,f.a,c);f.s.armies=f.s.armies.filter(a=>!a.arrived);assert(f.e.send(f.s,c.id,'jiangling',.4,'liu'));f.a=f.s.armies.at(-1);f.a.cavalry=f.a.troops*.5;road(f,['jiangling','xiangyang']);entry(f);assert(grant(f));});
console.log(`${passed} Hubao cavalry and first-road entry tests passed`);
