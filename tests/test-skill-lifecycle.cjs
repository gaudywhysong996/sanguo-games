const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js'),W=require('../src/world-map.js');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),copy=x=>JSON.parse(JSON.stringify(x));
function fixture(ids,army=true,deputy=false){const definitions=S.registry.list.map(({effects,when,condition,...d})=>copy(d)),registry=S.createRegistry(definitions,{...S.registry.bindings,liu:deputy?[]:ids,zhao:deputy?ids:[]}),ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,settleHits,dispatchAttackEvents,combatHit,advanceStatuses,advanceRecovery,captureSkillEffects,updateCivil,dispatchAllyInjury,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=8;const h=s.heroes.find(h=>h.id===(deputy?'zhao':'liu')),c=e.city(s,'jiangling');if(deputy){h.city=c.id;e.city(s,'yongan').governor=null;}let a;if(army){assert(e.send(s,c.id,'xiangyang',.4,'liu',deputy?['zhao']:[]));a=s.armies[0];}else c.governor=h.id;return {e,s,a,c,h};}
function battle(f){const {e,s,a}=f;assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const b=s.armies.at(-1);a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;a.fieldJoinedAt=0;b.fieldJoinedAt=0;a.effectBattle={joinedAt:0,chargeUsed:false,ambushUsed:false,intercepted:[]};b.effectBattle={...a.effectBattle};return b;}
const status=(u,type)=>u.statuses?.find(x=>x.type===type),value=(f,stat='damageDealt',b)=>f.e.skillValue(f.s,f.a,'damage',stat,100,{damageKind:'normal',battle:'field',opponent:b});
const validate=f=>f.e.validate(copy(f.s));
test('sustained statuses preserve external same-name sources on leaving and prevent duplicate pulses',()=>{const f=fixture(['huatuo.mafeisan'],true,true);f.a.wounded=100;f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'healing'));f.e.applyNamedStatus(f.s,f.a,'healing',30);f.s.time=5;f.e.advanceStatuses(f.s,5);near(f.a.wounded,90);assert.equal(f.a.statuses.filter(x=>x.type==='healing').length,2);f.a.deputies=[];f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'healing'));assert.equal(f.a.statuses.filter(x=>x.type==='healing').length,1);});
test('Jiang Wei camp fortification is immediate, persists spent shield across saves and leaves with camp',()=>{const f=fixture(['jiangwei.lianbingjugu']);assert(f.e.setCamp(f.s,f.a.id,true));const shield=status(f.a,'fortify');assert(shield);shield.shield=7;near(f.e.campGrainRate(f.a,f.s),f.a.troops*.003*.70);const saved=validate(f);assert.equal(status(saved.armies[0],'fortify').shield,7);f.e.syncSkillStatuses(f.s,f.a);assert.equal(status(f.a,'fortify').shield,7);assert(f.e.setCamp(f.s,f.a.id,false));assert(!f.e.hasStatus(f.s,f.a,'fortify'));});
test('selective immunities reject only specified negatives and do not grant injury immunity',()=>{for(const [id,types] of [['xuhuang.yafu',['cowardice','confusion','panic']],['yanyan.duantoujiangjun',['cowardice','panic']],['xinpi.chijiedujun',[]]]){const f=fixture([id]);for(const type of types)assert(!f.e.applyNamedStatus(f.s,f.a,type,10));assert(f.e.applyNamedStatus(f.s,f.a,'poison',10));if(id==='xuhuang.yafu'){assert.equal(f.e.moraleFloor(f.s,f.a),85);near(value(f,'damageTaken'),80);}if(id==='yanyan.duantoujiangjun'){f.a.morale=79.99;near(value(f,'damageTaken'),85);f.a.morale=80;near(value(f,'damageTaken'),100);}}});
test('Li Dian raw commander comparisons are independent and do not change original attributes',()=>{const f=fixture(['lidian.fenggong'],true,true),lead=f.s.heroes.find(h=>h.id==='liu');lead.command=90;lead.intelligence=60;f.h.command=80;f.h.intelligence=100;f.h.injuryRemaining=120;const base=f.e.armyCombatStats(f.s,f.a);near(value(f),115);f.h.intelligence=60;const no=f.e.armyCombatStats(f.s,f.a);assert(base.intelligence>no.intelligence);lead.command=80;near(value(f),100);assert.equal(f.h.command,80);});
test('Li Dian reduces direct and periodic active-skill loss only as deputy to a higher raw-command commander',()=>{
  for(const [isDeputy,command,expected] of [[true,90,.85],[true,80,1],[true,79,1],[false,90,1]]){
    const f=fixture(['lidian.fenggong'],true,isDeputy),{e,s,a}=f;
    const lead=s.heroes.find(hero=>hero.id===a.hero);
    lead.command=command;
    lead.injuryRemaining=120;
    if(isDeputy)f.h.command=80;
    // A wounded commander can fall below Li Dian in effective command and still qualify.
    const source=e.city(s,'jiangxia'),activeSkill={heroId:'zhou',skillId:'zhou.huoji'};
    let before=a.troops;
    assert(e.dealTroopLoss(s,a,20,source,{activeSkill}));
    near(before-a.troops,20*expected);
    before=a.troops;
    assert(e.dealTroopLoss(s,a,10,source));
    near(before-a.troops,10);
    near(value(f,'damageTaken'),100);
    assert(e.applyNamedStatus(s,a,'burn',5,source,{sourceHeroId:'zhou',activeSkill}));
    const loaded=validate(f),army=loaded.armies[0];
    loaded.time=1;
    const fullLoss=army.troops*status(army,'burn').burnRate;
    before=army.troops;
    e.advanceStatuses(loaded,1);
    near(before-army.troops,fullLoss*expected);
  }
});
test('Jia Xu and Song Xian use effective target statuses once, not immune residual records',()=>{for(const [id,type,boost] of [['jiaxu.dushi','poison',120],['songxian.chengxierji','panic',115]]){const f=fixture([id]),b=battle(f);near(value(f,'damageDealt',b),100);f.e.applyNamedStatus(f.s,b,type,20);near(value(f,'damageDealt',b),boost);f.e.applyNamedStatus(f.s,b,'confusion',20);near(value(f,'damageDealt',b),boost);if(id==='jiaxu.dushi'){assert.equal(f.e.skillValue(f.s,f.a,'damage','seeThroughAttack',0,{damageKind:'normal',opponent:b}),1);assert(!f.e.hasStatus(f.s,f.a,'seeThrough'));}}});
test('Ji Ling adds ten percent to normal field damage as commander only',()=>{
  const id='jiling.sanjianliangren',f=fixture([id]),b=battle(f);
  near(value(f,'damageDealt',b),110);
  near(f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'normal',battle:'siege',opponent:b}),100);
  near(f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'active',battle:'field',opponent:b}),100);
  const deputy=fixture([id],true,true),enemy=battle(deputy);
  near(value(deputy,'damageDealt',enemy),100);
});
test('conditional fervor keeps independent source stacks and removes only failed source',()=>{const f=fixture(['jiling.sanjianliangren','zhangheng.shizhongchengyong']),b=battle(f);b.troops=200;f.a.troops=240;f.e.syncSkillStatuses(f.s,f.a);assert.equal(f.a.statuses.filter(e=>e.type==='fervor').length,2);f.e.combatHit(f.s,f.a,b,0,true);assert(f.a.statuses.filter(e=>e.type==='fervor').every(e=>e.stacks===1));f.a.troops=239.99;f.e.syncSkillStatuses(f.s,f.a);assert.equal(f.a.statuses.filter(e=>e.type==='fervor').length,1);assert.equal(status(f.a,'fervor').stacks,1);f.a.troops=240;f.e.syncSkillStatuses(f.s,f.a);assert.deepEqual(copy(f.a.statuses.filter(e=>e.type==='fervor').map(e=>e.stacks).sort()),[0,1]);f.a.fieldTarget=null;f.a.fighting=false;f.e.syncSkillStatuses(f.s,f.a);assert(!f.e.hasStatus(f.s,f.a,'fervor'));});
test('Yue Jin reduction is against current stacked target only and resets after five idle seconds',()=>{const f=fixture(['yuejin.fenqiangtugu']),b=battle(f);f.e.syncSkillStatuses(f.s,f.a);for(let i=0;i<5;i++)f.e.combatHit(f.s,f.a,b,0,true);near(value(f,'damageTaken',b),80);near(value(f,'damageTaken',{...b,id:'other'}),100);f.e.advanceRecovery(f.s,f.a,4,false);near(value(f,'damageTaken',b),80);f.e.advanceRecovery(f.s,f.a,1,false);near(value(f,'damageTaken',b),100);});
test('Lu Xian and Shen Pei keep distinct conditional defense and sources',()=>{for(const id of ['luoxian.guchengshouyi','shenpei.sishouyecheng']){const f=fixture([id],false);f.c.durability=f.e.cityMaxDurability(f.c,f.s)*.49;f.e.syncSkillStatuses(f.s,f.c);assert(f.e.hasStatus(f.s,f.c,'resolve'));near(f.e.skillValue(f.s,f.c,'damage','damageTaken',100,{damageKind:'normal'}),id.startsWith('luoxian')?80:90);f.c.durability=f.e.cityMaxDurability(f.c,f.s)*.5;f.e.syncSkillStatuses(f.s,f.c);assert.equal(f.e.hasStatus(f.s,f.c,'resolve'),id.startsWith('luoxian'));f.h.city='yongan';f.e.syncSkillStatuses(f.s,f.c);assert(!f.e.hasStatus(f.s,f.c,'resolve'));}});
test('Tian Chou and He Qi mountain movement/field effects do not erase external stealth',()=>{const f=fixture(['tianchou.lulongyinlu']);const road=W.roads.find(([a,b])=>W.travel(a,b).terrainId==='mountain');[f.a.from,f.a.to]=road;f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'lightMarch'));assert(f.e.hasStatus(f.s,f.a,'stealth'));f.e.applyNamedStatus(f.s,f.a,'stealth',30);f.a.fighting=true;f.e.syncSkillStatuses(f.s,f.a);assert.equal(f.a.statuses.filter(e=>e.type==='stealth').length,1);});
test('Chen Deng and Xin Pi share combat timers with distinct leave/reset policies',()=>{const f=fixture(['chendeng.kuangqijudi'],false);f.e.advanceCombatSkills(f.s,f.c,30,30,'siege');assert(f.e.hasStatus(f.s,f.c,'retaliate'));f.e.applyNamedStatus(f.s,f.c,'retaliate',20);f.h.city='yongan';f.c.governor=null;f.e.syncSkillStatuses(f.s,f.c);assert(f.e.hasStatus(f.s,f.c,'retaliate'));assert.equal(f.c.statuses.filter(e=>e.type==='retaliate').length,1);const g=fixture(['xinpi.chijiedujun']);g.e.advanceCombatSkills(g.s,g.a,19,19,'siege');g.e.advanceCombatSkills(g.s,g.a,0,4,null);g.e.advanceCombatSkills(g.s,g.a,1,1,'siege');assert(g.e.hasStatus(g.s,g.a,'resolve'));});
test('conditional siege skills choose actual largest besieger and obey cooldown while pressure persists',()=>{const f=fixture(['liuyao.gushouqua','xusheng.yichengtuidi','zhuhuan.ruxufenju'],false);f.e.send(f.s,'xiangyang','jiangling',.3,'xia');const a=f.s.armies[0];a.progress=1;a.troops=500;a.fighting=true;f.c.troops=100;f.c.durability=f.e.cityMaxDurability(f.c,f.s)*.5;f.e.advanceCombatSkills(f.s,f.c,1,1,'siege',a);for(const type of ['shield','ironwall','retaliate'])assert(f.e.hasStatus(f.s,f.c,type),type);assert(f.e.hasStatus(f.s,a,'intimidation'));const shield=status(f.c,'shield');shield.shield=1;f.s.time=59;f.e.advanceCombatSkills(f.s,f.c,1,1,'siege',a);assert.equal(shield.shield,1);f.s.time=60;f.e.advanceCombatSkills(f.s,f.c,1,1,'siege',a);assert(status(f.c,'shield').shield>1);});
test('join rewards require earlier same-owner participant and select lowest other morale',()=>{for(const id of ['zhangbao.tongpaofunan','jiangqin.duzhoujinyuan']){const f=fixture([id]),b=battle(f),friend={...f.a,id:'friend',hero:null,deputies:[],fieldJoinedAt:0,morale:50};f.a.fieldJoinedAt=1;f.s.time=1;f.s.armies.push(friend);const road=W.roads.find(([a,b])=>W.travel(a,b).waterType);[f.a.from,f.a.to]=[friend.from,friend.to]=road;[b.to,b.from]=road;f.e.advanceCombatSkills(f.s,f.a,1,1,'field',b);if(id.startsWith('zhangbao')){assert(f.e.hasStatus(f.s,f.a,'doubleStrike'));assert.equal(friend.morale,60);near(value(f,'damageTaken',b),90);friend.fighting=false;near(value(f,'damageTaken',b),100);}else assert(f.e.hasStatus(f.s,friend,'inspired'));}});
test('Guan Xing injury events refresh without cooldown; Ma Wan only responds to actual valid charge packets',()=>{const f=fixture(['guanxing.fenlie']),b=battle(f);assert.equal(f.a.morale,105);f.e.dispatchAllyInjury(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'fervor'));f.s.time=5;f.e.dispatchAllyInjury(f.s,f.a);assert.equal(status(f.a,'fervor').expiresAt,17);const g=fixture(['mawan.zongqichongzhen']),enemy=battle(g);g.a.cavalry=g.a.troops*.3;g.e.dispatchAttackEvents(g.s,[{a:g.a,b:enemy,normal:true,field:true,amount:5,actualLoss:0,charge:false}]);assert(!g.e.hasStatus(g.s,enemy,'weakness'));g.e.dispatchAttackEvents(g.s,[{a:g.a,b:enemy,normal:true,field:true,amount:5,actualLoss:0,charge:true}]);assert(g.e.hasStatus(g.s,enemy,'weakness'));});
test('Gongsun Zan panics only his current target and dispel does not reapply on the same contact',()=>{
  const f=fixture(['gongsunzan.baima']),b=battle(f);
  const step=target=>{f.a.fieldTarget=target.id;f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',target);};
  step(b);
  assert(f.e.hasStatus(f.s,b,'panic'));
  assert(validate(f).armies[1].statuses.some(e=>e.type==='panic'));
  b.statuses=b.statuses.filter(e=>e.type!=='panic');
  step(b);
  assert(!f.e.hasStatus(f.s,b,'panic'));
  const origin=f.e.city(f.s,'xiangyang');origin.troops=1000;origin.grain=origin.money=10000;
  assert(f.e.send(f.s,'xiangyang','jiangling',.2,null));
  const other=f.s.armies.at(-1);
  Object.assign(other,{progress:.5,fieldTarget:f.a.id,fighting:true,fieldJoinedAt:0});
  step(other);assert(f.e.hasStatus(f.s,other,'panic'));
  step(b);assert(!f.e.hasStatus(f.s,other,'panic'));assert(f.e.hasStatus(f.s,b,'panic'));
  f.a.fighting=false;assert(!f.e.hasStatus(f.s,b,'panic'));
  const deputy=fixture(['gongsunzan.baima'],true,true),foe=battle(deputy);
  deputy.e.advanceCombatSkills(deputy.s,deputy.a,.25,.25,'field',foe);
  assert(!deputy.e.hasStatus(deputy.s,foe,'panic'));
});
test('Zhang Xiu breaks the shield on his first attempt and applies fourfold damage and statuses on a hit',()=>{
  for(const landed of [false,true]){
    const f=fixture(['zhangxiu.wanchengyexi']),b=battle(f),before=b.troops;
    const strike=(amount,attempted)=>f.e.settleHits(f.s,[{a:f.a,b,normal:true,field:true,amount,attempted}],null);
    assert(f.e.hasStatus(f.s,f.a,'chargeUp'));
    assert(f.e.applyNamedStatus(f.s,b,'shield',30,f.a,{shieldAmount:100}));
    strike(0,false);assert(f.e.hasStatus(f.s,b,'shield'));assert(f.e.hasStatus(f.s,f.a,'chargeUp'));
    strike(landed?5:0,true);
    assert(!f.e.hasStatus(f.s,b,'shield'));assert(!f.e.hasStatus(f.s,f.a,'chargeUp'));
    near(before-b.troops,landed?20:0);
    assert.equal(status(b,'confusion')?.expiresAt,landed?8:undefined);
    assert.equal(status(b,'healBlock')?.expiresAt,landed?10:undefined);
    const loaded=validate(f),[a,target]=loaded.armies;loaded.time=20;
    const remaining=target.troops;
    f.e.settleHits(loaded,[{a,b:target,normal:true,field:true,amount:5,attempted:true}],null);
    near(remaining-target.troops,5);assert(!f.e.hasStatus(loaded,target,'confusion'));
  }
});
test('Lu Kang aura reselects two weakest other armies and respects 150 threshold and isolation',()=>{const f=fixture(['lukang.zhengjunjingwu']),b=battle(f);const friends=[100,200,300].map((troops,i)=>({...f.a,id:'friend'+i,hero:null,deputies:[],troops}));f.s.armies.push(...friends);const val=u=>f.e.skillValue(f.s,u,'damage','damageTaken',100,{damageKind:'normal',battle:'field',opponent:b});near(val(f.a),80);near(val(friends[0]),80);near(val(friends[1]),80);near(val(friends[2]),100);friends[2].troops=50;near(val(friends[1]),100);near(val(friends[2]),80);f.a.troops=149;near(val(f.a),100);near(val(friends[2]),100);});
test('Cheng Yu delayed slow begins at five seconds and water duration persists across reload',()=>{const f=fixture(['chengyu.juejinjudi'],false);f.e.send(f.s,'xiangyang','jiangling',.3,'xia');const b=f.s.armies[0];assert(f.e.castSkill(f.s,'liu','chengyu.juejinjudi',b.id).ok);assert(f.e.hasStatus(f.s,b,'root'));assert(!f.e.hasStatus(f.s,b,'slow'));const saved=validate(f);saved.time=5;assert(!f.e.hasStatus(saved,saved.armies[0],'root'));assert(f.e.hasStatus(saved,saved.armies[0],'slow'));assert.equal(status(saved.armies[0],'slow').expiresAt,W.travel(b.from,b.to).waterType?35:25);});
test('Xu Chu and Yan Yu modifier packets expire exactly and persist their duration',()=>{for(const id of ['xuchu.luoyi','yanyu.chengyong']){const f=fixture([id]),b=battle(f);if(id.startsWith('xuchu'))assert(f.e.castSkill(f.s,'liu',id,f.a.id).ok);else f.e.advanceCombatSkills(f.s,f.a,1,1,'field',b);near(value(f,'damageDealt',b),id.startsWith('xuchu')?125:120);near(value(f,'damageTaken',b),id.startsWith('xuchu')?120:110);if(id.startsWith('xuchu')){near(value(f,'criticalChance',b),100.5);near(value(f,'criticalDamage',b),100.4);}validate(f);f.s.time=id.startsWith('xuchu')?15:10;near(value(f,'damageDealt',b),100);}});
test('Luo Yi blocks incoming normal attacks for fifteen seconds in both officer roles',()=>{
  const id='xuchu.luoyi';
  for(const deputy of [false,true]){
    const f=fixture([id],true,deputy),b=battle(f);
    const incoming=(s,a,attacker,roll)=>f.e.losses(s,attacker,a,0,0,()=>roll).b;
    assert(incoming(f.s,f.a,b,.149)>0);
    assert(f.e.castSkill(f.s,f.h.id,id,f.a.id).ok);
    const saved=validate(f),[army,enemy]=saved.armies;
    saved.time=14.75;
    assert.equal(incoming(saved,army,enemy,.149),0);
    assert(incoming(saved,army,enemy,.15)>0);
    saved.time=15;
    assert(incoming(saved,army,enemy,.149)>0);
  }
});
test('legacy active modifiers preserve their original duration and only accept known values',()=>{
  const f=fixture(['xuchu.luoyi']);battle(f);
  assert(f.e.castSkill(f.s,'liu','xuchu.luoyi',f.a.id).ok);
  const entry=f.a.statuses.find(e=>e.skillModifier?.skillId==='xuchu.luoyi');
  entry.modifiers=entry.modifiers.filter(m=>m.stat!=='blockChance');
  assert.deepEqual(copy(validate(f).armies[0].statuses),copy(f.a.statuses));
  entry.modifiers.find(m=>m.stat==='damageTaken').value=.25;
  assert.deepEqual(copy(validate(f).armies[0].statuses),copy(f.a.statuses));
  entry.modifiers.find(m=>m.stat==='criticalChance').value=.4;
  entry.modifiers.find(m=>m.stat==='criticalDamage').value=.3;
  assert.deepEqual(copy(validate(f).armies[0].statuses),copy(f.a.statuses));
  entry.modifiers=entry.modifiers.filter(m=>m.stat!=='criticalDamage');
  const damage=entry.modifiers.find(m=>m.stat==='damageTaken');damage.value=.15;
  assert.deepEqual(copy(validate(f).armies[0].statuses),copy(f.a.statuses));
  damage.value=.18;assert.throws(()=>validate(f));
});
test('Longdan grants a sortie-bound inspired status, and Meng Huo adds damage only in the low-troop window',()=>{
  for(const role of ['commander','deputy']){
    const f=fixture(['longdan'],true,role==='deputy');
    const inspired=status(f.a,'inspired');
    assert.equal(inspired.until,'sortieEnd');
    assert.equal(inspired.sourceHeroId,f.h.id);
    const loaded=validate(f);
    assert(f.e.hasStatus(loaded,loaded.armies[0],'inspired'));
  }
  const f=fixture(['menghuo.nanmanwang']),b=battle(f);
  f.a.troops=f.a.sortieTroops*.5;
  f.e.advanceCombatSkills(f.s,f.a,1,1,'field',b);
  assert(!f.e.hasStatus(f.s,f.a,'berserk'));near(value(f,'damageDealt',b),100);
  f.a.troops-=1;
  f.e.advanceCombatSkills(f.s,f.a,1,1,'field',b);
  assert(f.e.hasStatus(f.s,f.a,'berserk'));near(value(f,'damageDealt',b),110);
  f.s.time=10;near(value(f,'damageDealt',b),100);
  f.e.advanceCombatSkills(f.s,f.a,1,1,'field',b);
  assert(!f.e.hasStatus(f.s,f.a,'berserk'));near(value(f,'damageDealt',b),100);
});
test('civil peace qualification, siege grace, departure carry and per-capture recovery survive reload',()=>{const f=fixture(['tianfeng.chizhong','zhangyi.linrongbudai','zhangni.fujingtongmin'],false);f.c.recoveryUntil=40;f.e.updateCivil(f.s,f.c);assert.equal(f.c.recoveryUntil,25);f.e.updateCivil(f.s,f.c);assert.equal(f.c.recoveryUntil,25);f.s.time=30;f.e.updateCivil(f.s,f.c);near(f.e.skillValue(f.s,f.c,'production','recruitment',100),125);f.e.send(f.s,'xiangyang','jiangling',.3,'xia');const b=f.s.armies[0];b.progress=1;f.e.updateCivil(f.s,f.c);f.s.time=44.99;near(f.e.skillValue(f.s,f.c,'production','recruitment',100),100);f.s.time=45;near(f.e.skillValue(f.s,f.c,'production','recruitment',100),100);b.progress=.5;f.e.updateCivil(f.s,f.c);near(f.e.skillValue(f.s,f.c,'production','recruitment',100),100);assert(f.e.transferHero(f.s,'liu','yongan'));near(f.e.skillValue(f.s,f.c,'production','grainProduction',100),120);const saved=validate(f);saved.time+=30;near(f.e.skillValue(saved,saved.cities.find(x=>x.id===f.c.id),'production','grainProduction',100),100);});
test('capture growth is capped at three unique sites, never rewrites base stats; neighboring morale cooldown is per target',()=>{const f=fixture(['zhonghui.jingong','sunce.xijuanjiangdong']);const target=f.e.city(f.s,'xiangyang'),base=f.h.command;f.a.morale=100;f.e.captureSkillEffects(f.s,f.a,target,'wei');assert.equal(f.a.morale,108);assert.equal(f.h.command,base);assert.equal(f.e.heroEffectiveStats(f.h).command,base+5);f.e.captureSkillEffects(f.s,f.a,target,'wei');assert.equal(f.e.heroEffectiveStats(f.h).command,base+5);f.e.captureSkillEffects(f.s,f.a,f.e.city(f.s,'jiangxia'),'wei');assert.equal(f.e.heroEffectiveStats(f.h).command,base+10);near(value(f,'damageTaken'),108);f.e.captureSkillEffects(f.s,f.a,f.e.city(f.s,'shangyong'),'wei');assert.equal(f.e.heroEffectiveStats(f.h).command,base+15);validate(f);const bad=copy(f.s);bad.heroes.find(h=>h.id==='liu').skillCareer['zhonghui.jingong'].push('unknown');assert.throws(()=>f.e.validate(bad));});
test('Zhang Zhao base-only bonus excludes fixed additional production and still receives gates',()=>{const F=require('../src/effects.js'),f=fixture(['zhangzhao.zongshezhongwu'],false);const effects=f.e.skillEffects(f.s,f.c,'production');near(F.modify(100,'grainProduction',[...effects,{kind:'modifier',stat:'grainProduction',operation:'add',value:50}]),165);near(F.modify(100,'recruitment',effects),115);f.c.publicSupport=19;assert.equal(f.e.grainProduction(f.s,f.c),0);});
test('already granted sustained status is not dispelled by later silence',()=>{const f=fixture(['jiangqin.duzhoujinyuan']),b=battle(f),road=W.roads.find(([a,b])=>W.travel(a,b).waterType);[f.a.from,f.a.to]=road;[b.to,b.from]=road;f.e.syncSkillStatuses(f.s,f.a);f.e.applyNamedStatus(f.s,f.a,'silence',20);f.e.syncSkillStatuses(f.s,f.a);assert(f.e.hasStatus(f.s,f.a,'waterCombat'));});
test('skill grants reject tampered source/schema and custom modifier values on reload',()=>{const f=fixture(['jiangwei.lianbingjugu','xuchu.luoyi']);f.e.setCamp(f.s,f.a.id,true);assert(f.e.castSkill(f.s,'liu','xuchu.luoyi',f.a.id).ok);validate(f);for(const mutate of [x=>x.armies[0].statuses.find(e=>e.skillGrant).skillGrant.ruleId='unknown',x=>x.armies[0].statuses.find(e=>e.skillModifier).modifiers[0].value=999]){const bad=copy(f.s);mutate(bad);assert.throws(()=>f.e.validate(bad));}});
test('Ma Wan cannot renew its charge reward on a later field battle in the same sortie',()=>{const f=fixture(['mawan.zongqichongzhen']),b=battle(f);f.a.cavalry=f.a.troops*.3;const hit={a:f.a,b,normal:true,field:true,amount:5,actualLoss:0,charge:true};f.e.dispatchAttackEvents(f.s,[hit]);assert(f.e.hasStatus(f.s,b,'weakness'));f.s.time=20;f.e.advanceCombatSkills(f.s,f.a,0,5,null);f.e.dispatchAttackEvents(f.s,[hit]);assert(!f.e.hasStatus(f.s,b,'weakness'));validate(f);});
test('Sun Ce then recovers morale from a neutral ownerless city while passes stay excluded',()=>{const f=fixture(['sunce.xijuanjiangdong']),target=f.e.city(f.s,'xiangyang');f.a.morale=100;f.e.captureSkillEffects(f.s,f.a,target,null);assert.equal(f.a.morale,108);f.a.morale=100;f.e.captureSkillEffects(f.s,f.a,f.e.city(f.s,'wuguan'),null);assert.equal(f.a.morale,100);validate(f);});
test('multiple morale floors choose the highest instead of summing',()=>{const f=fixture(['xuhuang.yafu','longdan']);assert.equal(f.e.moraleFloor(f.s,f.a),90);});
console.log(`${passed} lifecycle skill tests passed`);
