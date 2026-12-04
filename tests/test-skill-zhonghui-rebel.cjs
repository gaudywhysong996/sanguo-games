const assert=require('node:assert/strict');
const {copy,engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('dispatchAttackEvents','dispatchNormalAttackCounts','advanceCombatSkills');
const {jiufaZhonghui:form}=require('../src/skills.js');
const hero=form.hero,blank=E.fieldDuel.blankHeroes[0].id;
const rebel={hero:form.duelId,side:0,troops:400};
const opponent=(hero=blank,troops=400)=>({hero,side:1,troops});
const status=(u,type)=>u.statuses?.find(v=>v.type===type);
function field(enemies){
  const s=E.fieldDuel.create([rebel,...enemies],17);
  for(const [i,u] of s.armies.entries()){
    u.fighting=true;
    u.fieldTarget=s.armies[i===0?1:0].id;
  }
  return s;
}
function attack(s,a,b,loss){
  const hits=[{a,b,amount:loss,actualLoss:loss,attempted:true,normal:true,field:true}];
  E.dispatchNormalAttackCounts(s,hits);
  E.dispatchAttackEvents(s,hits);
}
{
  const s=field([opponent('caoren'),{...opponent('guan',700),equipment:{main:{weapon:'weapon_方天画戟'}}},opponent(blank,600),opponent(blank,300)]);
  const [a,main,large,other,untouched]=s.armies;
  const h=s.heroes.find(v=>v.id===hero);
  assert.equal(h.name,'矫诏问鼎｜钟会');
  assert.deepEqual(Object.keys(form.attributes).map(k=>h[k]),[96,58,103,88]);
  assert.deepEqual(E.heroSkills(hero,s).map(d=>d.name),['密檄夺令','腹中藏锋']);
  assert.deepEqual(E.heroSkills(hero).map(d=>d.name),['谲书','矜功']);
  assert.throws(()=>E.fieldDuel.create([rebel,opponent(hero)],17),/只能占一个位置/);
  assert(E.applyNamedStatus(s,large,'ironwall',20,large));
  const attributes=()=>E.skillEffects(s,large,'attributes',{battle:'field',opponent:a}).filter(effect=>effect.sourceId==='guan');
  assert(attributes().length>0);
  const quote=E.quoteSkill(s,hero,form.active,main.id);
  assert(quote.ok,JSON.stringify(quote));
  const packets=quote.plans[0].packets;
  assert.deepEqual(packets.map(p=>[p.targetId,p.duration,p.lock]),[[main.id,12,4],[large.id,8,0],[other.id,8,0]]);
  for(const [i,u] of [main,large,other].entries())assert.equal(packets[i].amount,E.combatPairStats(s,a,u)[0].intelligence*(i===0?.75:.4));
  assert(E.castSkill(s,hero,form.active,main.id).ok);
  assert.equal(E.skillAvailability(s,hero,form.active).remaining,45);
  assert.equal(E.skillAvailability(s,'caoren','caoren.bamenjinsuo').reason,'silenced');
  assert.equal(attributes().length,0);
  assert(E.hasStatus(s,large,'ironwall'));
  assert(Math.abs(E.skillValue(s,large,'damage','damageDealt',100,{damageKind:'normal',battle:'field',opponent:a})-105)<1e-8);
  assert(!status(untouched,'misorder'));
  for(const u of [main,large,other]){
    assert.equal(status(u,'poison').expiresAt,8);
    assert.equal(u.jiufaPoisonReadyAt,20);
  }
  s.time=4;
  assert(E.skillAvailability(s,'caoren','caoren.bamenjinsuo').ok);
  assert(E.hasStatus(s,main,'misorder'));
  s.time=8;
  assert(!E.hasStatus(s,large,'misorder'));
  assert(attributes().length>0);
  attack(s,a,other,1);
  attack(s,a,other,1);
  assert.equal(status(other,'poison').expiresAt,8);
  s.time=20;
  attack(s,a,other,1);
  attack(s,a,other,1);
  assert.equal(status(other,'poison').expiresAt,28);
}
{
  const s=field([opponent(),opponent()]),[a,first,second]=s.armies;
  assert(E.applyNamedStatus(s,first,'insight',10,first));
  assert(E.castSkill(s,hero,form.active,first.id).ok);
  assert(first.troops<400);
  assert(!status(first,'misorder')&&!status(first,'poison'));
  assert.equal(first.jiufaPoisonReadyAt,undefined);
  s.time=10;
  attack(s,a,first,1);
  attack(s,a,second,0);
  attack(s,a,first,1);
  assert(!status(first,'poison'),'换目标时未造成兵损也要重置计数');
  a.fighting=false;
  E.advanceCombatSkills(s,a,0,.25,null);
  a.fighting=true;
  attack(s,a,first,1);
  assert(!status(first,'poison'),'脱战后重新计数');
  attack(s,a,first,1);
  assert.equal(status(first,'poison').expiresAt,18);
}
{
  const s=E.fieldDuel.create([rebel,opponent()],17);
  for(let i=0;i<16;i++)E.fieldDuel.advance(s);
  assert(s.logs.some(log=>JSON.stringify(log).includes('密檄夺令')));
}
{
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  const h=s.heroes.find(v=>v.id===hero),chengdu=E.city(s,'chengdu');
  assert(!E.activateJiufaZhonghui(s));
  assert.deepEqual(E.heroSkills(hero,E.validate(copy(s))).map(d=>d.name),['谲书','矜功']);
  const invalid=copy(s);
  invalid.heroes.find(v=>v.id===hero).jiufaZhonghui=true;
  assert.throws(()=>E.validate(invalid),/钟会自立记录无效/);
  const route='jf_shu_route_choice';
  s.time=5200;
  s.research.shu.completed.push(route);
  s.research.shu.eventAt[route]=s.time;
  assert(E.chooseEventOption(s,'shu',route,'alternate').ok);
  assert(!E.activateJiufaZhonghui(s),'选择架空线本身不触发钟会变身');
  const faction=form.faction;
  s.factions.push(faction);
  s.factionDefinitions[faction]={name:'钟会军',color:'#906989'};
  s.research[faction]={completed:[],active:null};
  s.equipmentInventory[faction]=[];
  s.allianceReadyAt[faction]=0;
  s.rulers.leaders[faction]=null;
  s.diplomacy.values[faction]={shu:0,wei:0};
  s.diplomacy.values.shu[faction]=0;
  s.diplomacy.values.wei[faction]=0;
  chengdu.owner=faction;
  chengdu.governor=null;
  const origin=E.city(s,h.city);
  if(origin.governor===hero)origin.governor=null;
  h.owner=faction;
  h.city=chengdu.id;
  h.injuryRemaining=5;
  const troops=chengdu.troops;
  const step=copy(s);
  E.tick(step,0);
  assert(step.heroes.find(v=>v.id===hero).jiufaZhonghui);
  assert(E.activateJiufaZhonghui(s));
  assert.strictEqual(s.heroes.find(v=>v.id===hero),h);
  assert.equal(h.injuryRemaining,5);
  assert(!E.activateJiufaZhonghui(s));
  assert.equal(chengdu.troops,troops);
  const loaded=E.validate(copy(s));
  assert(loaded.heroes.find(v=>v.id===hero).jiufaZhonghui);
  assert.deepEqual(E.validate(copy(loaded)),loaded);
  {
    const defending=copy(loaded),pass=E.city(defending,'mianzhu'),capital=E.city(defending,'chengdu');
    for(const count of [80,150,120]){
      Object.assign(pass,{troops:2000,grain:20000,money:3000});
      assert(E.send(defending,pass.id,capital.id,count/pass.troops,null,[],null,true));
      Object.assign(defending.armies.at(-1),{progress:1,fighting:true});
    }
    const [small,large,medium]=defending.armies;
    assert.deepEqual(E.listSkillTargets(defending,hero,form.active).map(x=>x.id),[large.id]);
    assert(E.castSkill(defending,hero,form.active,large.id).ok);
    assert.equal(status(large,'misorder').castLockedUntil,defending.time+4);
    for(const u of [small,medium])assert.equal(status(u,'misorder').expiresAt,defending.time+8);
  }
  {
    const attacking=copy(loaded),pass=E.city(attacking,'mianzhu'),capital=E.city(attacking,'chengdu');
    Object.assign(capital,{troops:1500,grain:20000,money:3000});
    assert(E.send(attacking,capital.id,pass.id,400/capital.troops,hero,[],null,true));
    Object.assign(attacking.armies[0],{progress:1,fighting:true});
    const quote=E.quoteSkill(attacking,hero,form.active,pass.id);
    assert(quote.ok,JSON.stringify(quote));
    assert.deepEqual(quote.plans[0].packets.map(x=>x.targetId),[pass.id]);
    assert(E.castSkill(attacking,hero,form.active,pass.id).ok);
    const saved=E.validate(copy(attacking));
    assert(E.hasStatus(saved,E.city(saved,pass.id),'misorder'));
  }
}
console.log('PASS 神将钟会的野战、攻守城、错令、上毒间隔、斗蛐蛐自动施法与架空转换存档');
