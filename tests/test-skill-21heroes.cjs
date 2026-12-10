const assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('../src/engine.js'),S=require('../src/skills.js'),F=require('../src/effects.js'),H=require('../src/heroes.js');
let passed=0;const test=(name,run)=>{run();passed++;console.log('PASS '+name)};
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function game(){const s=E.createGame();for(const c of s.cities){c.money=10000;c.grain=3000;}return s;}
function clearCity(s,cityId){for(const h of s.heroes)if(h.city===cityId){h.city=null;h.army=null;h.transfer=null;}const c=E.city(s,cityId);c.governor=null;return c;}
function hero(s,id,{owner='shu',city=null}={}){for(let i=0;i<s.heroes.length;i++)if(s.heroes[i].id===id){s.heroes.splice(i,1);break;}const h={...H.byId[id],owner,city,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);return h;}
function resident(s,id,cityId){const c=clearCity(s,cityId);const h=hero(s,id,{city:cityId});return [c,h];}
function governor(s,id,cityId){const [c,h]=resident(s,id,cityId);c.governor=id;return [c,h];}
function army(s,heroId,extra={}){const a={id:'a'+s.nextArmy++,owner:extra.owner??'shu',hero:heroId,from:extra.from??'jiangling',to:extra.to??'yongan',progress:.5,troops:1000,wounded:0,morale:100,cavalry:0,archers:0,shields:0,statuses:[],skillEvents:{rules:[]},fieldTarget:null,fighting:false,deputies:[],...extra};s.armies.push(a);if(heroId){const h=hero(s,heroId,{owner:a.owner,city:null});h.army=a.id;}return a;}
function siege(s,c,troops=500,from='xiangyang'){const a={id:'a'+s.nextArmy++,owner:'wei',hero:'cao',from,to:c.id,progress:1,troops,wounded:0,morale:100,statuses:[],skillEvents:{rules:[]},fieldTarget:null,fighting:true,deputies:[]};s.armies.push(a);return a;}
test('the 26 new skills are registered with the planned scopes and bindings',()=>{
  const plan={
    'huangfusong.changshehuogong':'commander','huangfusong.wenxuchizhong':'officer','zhujun.shengdongjixi':'officer','zhujun.mingjiang':'officer',
    'luzhi.ruzong':'governor','luzhi.chizhong':'officer','zumao.chizeyoudi':'officer','zhangyan.heishanfeiyan':'officer','baoxin.jibeisishi':'officer',
    'caochun.changbanzhuifeng':'officer','chendao.baierwei':'officer','huojun.jiamenggushou':'resident','dengzhi.heheerguo':'envoy',
    'caozhang.huangxuxiaoyong':'officer','liufeng.fujunzhiyong':'officer','mengda.fanglinggongxin':'commander','menghuo.nanmanwang':'officer',
    'menghuo.nanzhongguixin':'governor','zhurong.feidao':'officer','gongsundu.yuehaigeju':'governor','gongsunkang.liaodongshoucheng':'resident',
    'diaochan.biyuelijian':'officer','xiahouba.chejijichi':'officer','zhugeke.dongxingdi':'resident','yanghu.huaiyuan':'governor','yanghu.pingwuzhice':'governor'};
  assert.equal(Object.keys(plan).length,26);
  for(const [id,scope] of Object.entries(plan)){const def=S.registry.byId[id];assert(def,id);assert.equal(def.scope,scope,id);assert(def.name&&def.description,id);}
  const bound=new Set(Object.entries(S.registry.bindings).filter(([h])=>['huangfusong','zhujun','luzhi','zumao','zhangyan','baoxin','caochun','chendao','huojun','dengzhi','caozhang','liufeng','mengda','menghuo','zhurong','gongsundu','gongsunkang','diaochan','xiahouba','zhugeke','yanghu'].includes(h)).flatMap(([,ids])=>ids));
  assert.deepEqual(bound,new Set(Object.keys(plan)));
  assert.equal(S.registry.list.length,363);
  const specs=JSON.parse(fs.readFileSync('data/skill-specifications.json','utf8'));
  assert.equal(specs.skills.length,363);
  for(const id of Object.keys(plan)){const spec=specs.skills.find(x=>x.implementation?.runtimeId===id);assert(spec,id+' spec');assert(spec.openIssues.every(x=>x.resolution?.status==='resolved'),id);}
});

test('温恤持重 adds wounded conversion while fighting and repairs walls when resident',()=>{
  const s=game(),a=army(s,'huangfusong',{fighting:true});
  near(E.skillValue(s,a,'casualty','woundedRatio',.25),.35);
  a.fighting=false;near(E.skillValue(s,a,'casualty','woundedRatio',.25),.25);
  const [c]=resident(s,'huangfusong','jiangling');
  near(E.skillValue(s,c,'casualty','woundedRatio',.25),.275);
  near(E.skillValue(s,c,'repair','wallRepair',1),1.3);
});

test('声东击西 and 房陵攻心 add siege contribution with their first-contact rules attached',()=>{
  const s=game(),z=army(s,'zhujun');
  near(E.skillValue(s,z,'siege','siegeContribution',1,{battle:'siege',targetKind:'city'}),1.2);
  const m=army(s,'mengda');
  near(E.skillValue(s,m,'siege','siegeContribution',1,{battle:'siege',targetKind:'city'}),1.1);
  for(const [id,ruleId,status,duration] of [['zhujun.shengdongjixi','enter','confusion',6],['huangfusong.changshehuogong','enter','burn',8]]){
    const rule=S.registry.byId[id].rules.find(r=>r.id===ruleId);
    assert.equal(rule.hook,'battleEnter');assert.equal(rule.trigger.once,'sortie');
    assert(rule.effects.some(e=>e.handler==='grantStatus'&&e.status===status&&e.duration===duration),id);
  }
  const drain=S.registry.byId['mengda.fanglinggongxin'].rules.find(r=>r.id==='drain');
  assert.equal(drain.hook,'combatTime');assert.deepEqual(drain.trigger,{every:20,resetAfter:5});
  assert(drain.effects.some(e=>e.handler==='changeMorale'&&e.target==='target'&&e.amount===-3));
});

test('名将 morale floor, 黄须骁勇 might advantage and 车骑疾驰 speed and departure status',()=>{
  const s=game(),z=army(s,'zhujun');
  assert.equal(E.moraleFloor(s,z),80);
  assert.equal(E.moraleFloor(s,army(s,null)),0);
  near(E.skillValue(s,z,'movement','movementSpeed',1),1);
  const c=army(s,'caozhang');
  near(E.skillValue(s,c,'damage','damageDealt',1,{battle:'field',damageKind:'normal',mightGap:10}),1.12);
  near(E.skillValue(s,c,'damage','damageDealt',1,{battle:'field',damageKind:'normal',mightGap:-10}),1.05);
  near(E.skillValue(s,c,'damage','damageDealt',1,{battle:'field',damageKind:'normal',mightGap:0}),1.05);
  near(E.skillValue(s,c,'damage','damageDealt',1,{battle:'siege',damageKind:'normal',mightGap:0}),1);
  const depart=S.registry.byId['zhujun.mingjiang'].rules.find(r=>r.id==='depart');
  assert(depart.effects.some(e=>e.handler==='departureMorale'&&e.amount===10));
  const s2=game();clearCity(s2,'jiangling');resident(s2,'xiahouba','jiangling');
  assert(E.send(s2,'jiangling','yongan',.3,'xiahouba'));
  const a2=s2.armies[0];
  assert(a2.statuses.some(st=>st.type==='intercept'&&st.sortieGrant?.skillId==='xiahouba.chejijichi'&&st.sortieGrant.ruleId==='intercept'));
  assert(a2.skillEvents.rules.some(r=>r.skillId==='xiahouba.chejijichi'&&r.ruleId==='consumed'));
  near(E.skillValue(s2,a2,'movement','movementSpeed',1),1.12);
});

test('儒宗, 平吴之策 and 越海割据 governor economy with water march bonus',()=>{
  const s=game(),[c]=governor(s,'luzhi','jiangling');
  near(E.skillValue(s,c,'research','researchDuration',100),88);
  near(E.skillValue(s,c,'research','researchGrainCost',100),80);
  near(E.skillValue(s,c,'research','researchMoneyCost',100),90);
  const tech=E.TECHNOLOGIES.find(t=>!t.requires.length&&t.cost>0&&t.moneyCost>0),before=JSON.stringify(s),quote=E.researchQuote(s,'shu',tech.id,c.id);
  assert(quote.ok);near(quote.cost,tech.cost*.8);near(quote.moneyCost,tech.moneyCost*.9);near(quote.duration,tech.duration*.88);assert.equal(JSON.stringify(s),before,'同时报价不得修改战局');
  const insight=S.registry.byId['luzhi.ruzong'].rules.find(r=>r.id==='insight');
  assert.equal(insight.scope,'commander');
  assert(insight.effects.some(e=>e.handler==='grantSortieStatus'&&e.status==='insight'));
  const s2=game(),[c2]=governor(s2,'yanghu','jiangling');
  near(E.skillValue(s2,c2,'research','researchDuration',100),90);
  const grainBase=(()=>{const g=c2.governor;c2.governor=null;const v=E.cityGrainCapacity(c2,s2);c2.governor=g;return v;})();
  near(E.cityGrainCapacity(c2,s2)/grainBase,1.15);
  near(E.skillValue(s2,c2,'dispatchCost','dispatchGrainCost',100),85);
  const s3=game(),[c3]=governor(s3,'gongsundu','jiangling');
  near(E.skillValue(s3,c3,'production','recruitment',1),1.12);
  const moneyBase=(()=>{const g=c3.governor;c3.governor=null;const v=E.cityMoneyCapacity(c3,s3);c3.governor=g;return v;})();
  near(E.cityMoneyCapacity(c3,s3)/moneyBase,1.1);
  const g=army(s3,'gongsundu',{from:'wan',to:'xiangyang'});
  near(E.skillValue(s3,g,'movement','movementSpeed',1),1.2);
});

test('持重, 葭萌孤守, 东兴堤 and 辽东守成 protect their resident cities',()=>{
  const s=game(),[c]=resident(s,'luzhi','jiangling');
  c.durability=49;c.maxDurability=100;c.troops=500;
  near(E.skillValue(s,c,'status','negativeImmunity',0,{statusType:'confusion'}),1);
  near(E.skillValue(s,c,'damage','damageTaken',1,{damageKind:'normal'}),.9);
  c.durability=80;near(E.skillValue(s,c,'damage','damageTaken',1,{damageKind:'normal'}),1);
  const s2=game(),[c2]=resident(s2,'huojun','jiangling');c2.troops=100;
  near(E.skillValue(s2,c2,'damage','damageTaken',1,{damageKind:'normal'}),1);
  siege(s2,c2,500);near(E.skillValue(s2,c2,'damage','damageTaken',1,{damageKind:'normal'}),.83);
  const s3=game(),[c3]=resident(s3,'zhugeke','jiangling');c3.troops=100;
  near(E.skillValue(s3,c3,'siege','siegeWear',1),.8);
  near(E.cityMaxDurability(c3,s3)/c3.maxDurability,1.2);
  siege(s3,c3,500);near(E.skillValue(s3,c3,'damage','damageTaken',1,{damageKind:'normal'}),.94);
  const s4=game(),[c4]=resident(s4,'gongsunkang','jiangling');
  near(E.skillValue(s4,c4,'repair','wallRepair',1),1.25);
  near(E.skillValue(s4,c4,'production','publicSupportRecovery',1),1.1);
  near(E.skillValue(s4,c4,'production','recruitment',1),1.1);
  siege(s4,c4,500);near(E.skillValue(s4,c4,'production','recruitment',1),1);
});

test('黑山飞燕 and 南蛮王 use mountain terrain, 飞刀 adds flat field damage',()=>{
  const s=game(),z=army(s,'zhangyan',{from:'shangyong',to:'xiangyang'});
  near(E.skillValue(s,z,'movement','movementSpeed',1),1.2);
  near(E.skillValue(s,z,'movement','terrainSlowReduction',0),.5);
  near(E.skillValue(s,z,'damage','damageDealt',1,{battle:'field',damageKind:'normal',terrainId:'mountain'}),1.2);
  near(E.skillValue(s,z,'damage','damageDealt',1,{battle:'field',damageKind:'normal',terrainId:'plain'}),1);
  const m=army(s,'menghuo',{from:'shangyong',to:'xiangyang'});
  near(E.skillValue(s,m,'movement','movementSpeed',1),1.15);
  near(E.skillValue(s,m,'damage','damageDealt',1,{battle:'field',damageKind:'normal',terrainId:'gorge'}),1.15);
  const r=army(s,'zhurong');
  near(E.skillValue(s,r,'damage','damageDealt',1,{battle:'field',damageKind:'normal'}),1.3);
  near(E.skillValue(s,r,'damage','damageDealt',1,{battle:'siege',damageKind:'normal'}),1);
});

test('长坂追锋 and 白毦卫 key off cavalry and shield ratios',()=>{
  const s=game(),opp={id:'a2',owner:'wei',troops:500};
  const c=army(s,'caochun',{cavalry:400});
  near(E.skillValue(s,c,'movement','movementSpeed',1),1.2);
  near(E.skillValue(s,c,'damage','chargeBonus',1,{damageKind:'normal'}),2.3);
  near(E.skillValue(s,c,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:opp}),1.15);
  c.cavalry=200;near(E.skillValue(s,c,'movement','movementSpeed',1),1);
  near(E.skillValue(s,c,'damage','chargeBonus',1,{damageKind:'normal'}),1);
  const d=army(s,'chendao',{shields:400});
  near(E.skillValue(s,d,'damage','damageTaken',1,{damageKind:'normal'}),.75);
  const rescue=S.registry.byId['chendao.baierwei'].rules.find(r=>r.id==='rescue');
  assert.equal(rescue.hook,'officerInjured');assert.equal(rescue.trigger.once,'sortie');
  assert.deepEqual(rescue.condition,{field:'commanderIsInjured',op:'eq',value:1});
});

test('副军之勇 contributes attributes only as deputy and 济北死士 guards below half strength',()=>{
  const s=game(),opp={id:'a2',owner:'wei',troops:500};hero(s,'liufeng',{owner:'shu'});
  const a=army(s,null,{deputies:['liufeng']});const hlf=s.heroes.find(h=>h.id==='liufeng');hlf.army=a.id;
  const attrs=E.skillEffects(s,a,'attributes');
  assert(attrs.some(e=>e.handler==='officerContribution'&&e.sourceId==='liufeng'&&e.ratio===.08&&e.attributes.includes('command')&&e.attributes.includes('might')));
  near(E.skillValue(s,a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:opp}),1.1);
  const lead=army(s,'liufeng');
  assert(!E.skillEffects(s,lead,'attributes').some(e=>e.handler==='officerContribution'));
  const s2=game();hero(s2,'baoxin',{owner:'shu'});
  const b=army(s2,null,{deputies:['baoxin'],sortieTroops:2000,troops:800});const hb=s2.heroes.find(h=>h.id==='baoxin');hb.army=b.id;
  near(E.skillValue(s2,b,'damage','damageTaken',1,{damageKind:'normal'}),.92);
  b.sortieTroops=0;near(E.skillValue(s2,b,'damage','damageTaken',1,{damageKind:'normal'}),1);
  const record=S.registry.byId['baoxin.jibeisishi'].rules.find(r=>r.id==='record');
  assert.deepEqual(record.when.role,['deputy']);
  const s3=game();clearCity(s3,'jiangling');resident(s3,'liu','jiangling');hero(s3,'baoxin',{city:'jiangling'});
  assert(E.send(s3,'jiangling','yongan',.3,'liu',['baoxin']));
  const a3=s3.armies[0];assert.equal(a3.sortieTroops,a3.troops);
  assert(a3.skillEvents.rules.some(r=>r.skillId==='baoxin.jibeisishi'&&r.ruleId==='lastStand'));
});

test('南中归心 boosts recovery and recruitment and sets morale floor while besieged',()=>{
  const s=game(),[c]=governor(s,'menghuo','jiangling');c.troops=100;
  near(E.skillValue(s,c,'production','publicSupportRecovery',1),1.2);
  near(E.skillValue(s,c,'production','recruitment',1),1.1);
  assert.equal(E.moraleFloor(s,c),0);
  siege(s,c,500);
  assert.equal(E.moraleFloor(s,c),70);
  const rage=S.registry.byId['menghuo.nanmanwang'].rules.find(r=>r.id==='rage');
  assert.equal(rage.trigger.once,'sortie');
  assert(rage.effects.some(e=>e.handler==='grantStatus'&&e.status==='berserk'&&e.duration===10));
});

test('怀远 applies civil bonuses at home and recruitment aura to adjacent cities only',()=>{
  const s=game(),[c]=governor(s,'yanghu','jiangling');
  near(E.skillValue(s,c,'production','publicSupportRecovery',1),1.3);
  near(E.skillValue(s,c,'production','grainProduction',1),1.2);
  near(E.skillValue(s,c,'production','recruitment',1),1.1);
  clearCity(s,'yongan');clearCity(s,'shangyong');
  const yongan=E.city(s,'yongan'),shangyong=E.city(s,'shangyong');
  near(E.skillValue(s,yongan,'production','recruitment',1),1.1);
  near(E.skillValue(s,shangyong,'production','recruitment',1),1);
});

test('和合二国 raises alliance odds by site gap and 闭月离间 disables an enemy army once',()=>{
  const src={id:'dengzhi',owner:'shu',roles:['envoy'],facts:{}};
  const less=F.collect(S.registry,[src],{hook:'diplomacy',owner:'shu',siteCountGap:-2});
  near(F.modify(.5,'allianceChance',less),.65);
  near(F.modify(.9,'allianceChance',less),.95);
  near(F.modify(0,'allianceDuration',less),15);
  const more=F.collect(S.registry,[src],{hook:'diplomacy',owner:'shu',siteCountGap:0});
  near(F.modify(.5,'allianceChance',more),.58);
  near(F.modify(0,'allianceDuration',more),15);
  const s=game();clearCity(s,'jiangling');const env=resident(s,'dengzhi','jiangling')[1];
  const clone={...H.byId['dengzhi'],id:'envoyclone',name:'结盟官',owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0};s.heroes.push(clone);
  const weiWith=E.factionAllianceQuote(s,'shu','wei',env),weiPlain=E.factionAllianceQuote(s,'shu','wei',clone);
  near(weiWith.chance-weiPlain.chance,.15);near(weiWith.duration-weiPlain.duration,15);
  const wuWith=E.factionAllianceQuote(s,'shu','wu',env),wuPlain=E.factionAllianceQuote(s,'shu','wu',clone);
  near(wuWith.chance-wuPlain.chance,.08);near(wuWith.duration-wuPlain.duration,15);
  const s2=game();resident(s2,'diaochan','jiangling');
  const enemy={id:'a'+s2.nextArmy++,owner:'wei',hero:null,from:'xiangyang',to:'jiangling',progress:.3,troops:500,wounded:0,morale:100,statuses:[],skillEvents:{rules:[]},fieldTarget:null,fighting:false,deputies:[]};
  s2.armies.push(enemy);
  const targetId=enemy.id;
  const actions=E.listSkillActions(s2,'diaochan');
  const cast=actions.find(x=>x.id==='diaochan.biyuelijian');
  assert(cast);assert.equal(cast.availability.ok,true);
  const targets=E.listSkillTargets(s2,'diaochan','diaochan.biyuelijian');
  assert(targets.some(t=>t.id===targetId));
  assert(E.castSkill(s2,'diaochan','diaochan.biyuelijian',targetId).ok);
  assert(E.hasStatus(s2,enemy,'confusion'));assert.equal(enemy.morale,95);
  assert.equal(s2.skillRuntime['diaochan:diaochan.biyuelijian'].uses,1);
  const second=E.castSkill(s2,'diaochan','diaochan.biyuelijian',targetId);
  assert.equal(second.ok,false);assert.equal(second.reason,'cooldown');
});

test('event rules carry their planned triggers and the save round trip survives a departing 车骑疾驰 army',()=>{
  const fire=S.registry.byId['huangfusong.changshehuogong'].rules.find(r=>r.id==='enter');
  assert.deepEqual(fire.when,{unitKind:['army'],battle:['field']});
  assert(fire.effects.some(e=>e.handler==='changeMorale'&&e.target==='target'&&e.amount===-5));
  assert(fire.effects.some(e=>e.handler==='grantStatus'&&e.status==='panic'&&e.duration===5));
  const lure=S.registry.byId['zumao.chizeyoudi'].rules[0];
  assert.equal(lure.hook,'injuryIntercept');
  const intercept=lure.effects[0];assert.equal(intercept.handler,'deputyIntercept');assert.equal(intercept.duration,10);
  assert(intercept.modifiers.some(m=>m.stat==='damageDealt'&&m.value===.15));
  const consumed=S.registry.byId['xiahouba.chejijichi'].rules.find(r=>r.id==='consumed');
  assert.deepEqual(consumed.trigger,{grant:'intercept'});
  assert(consumed.effects.some(e=>e.handler==='grantStatus'&&e.status==='inspired'&&e.duration===12));
  const s=game();clearCity(s,'jiangling');resident(s,'xiahouba','jiangling');
  assert(E.send(s,'jiangling','yongan',.3,'xiahouba'));
  assert(s.armies[0].statuses.some(st=>st.type==='intercept'&&st.sortieGrant?.skillId==='xiahouba.chejijichi'));
});
console.log(`${passed} 21-hero skill tests passed`);
