const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+(e.stack||e));}};
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b,t=1e-8)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
function engine(bindings){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bindings)};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,combatHit,advanceCombatSkills,cityRecruitmentFactor,cityProductionFactor,'),ctx);return ctx.GameEngine;}
function game(bindings){const e=engine(bindings),s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;}return {e,s};}
function seat(f,id,city='jiangling'){const c=f.e.city(f.s,city),x=f.s.heroes.find(y=>y.id===id);delete x.retreat;Object.assign(x,{owner:'shu',city,army:null,transfer:null});c.owner='shu';c.governor=null;return {c,h:x};}
function council(skill,id='zhao'){const f=game({liu:[],zhao:[skill]});seat(f,id);return f;}
function choose(f,skill,id='zhao',hero='liu',deputies=[],to='xiangyang'){return f.e.send(f.s,'jiangling',to,.3,hero,deputies,null,false,[{heroId:id,skillId:skill}]);}
function armyTarget(f){return f.s.armies.at(-1);}
function field(bindings){const f=game(bindings);const a0=f.e.city(f.s,'jiangling'),b0=f.e.city(f.s,'xiangyang');a0.troops=5000;b0.troops=5000;assert(f.e.send(f.s,'jiangling','xiangyang',.4,'liu'));assert(f.e.send(f.s,'xiangyang','jiangling',.4,'xia'));const a=f.s.armies.at(-2),b=f.s.armies.at(-1);a.troops=b.troops=5000;a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;for(const x of [a,b])x.effectBattle={joinedAt:0,ambushUsed:false,intercepted:[],chargeUsed:false};return {e:f.e,s:f.s,a,b};}
function hit(f,from,to){f.e.settleHits(f.s,[f.e.combatHit(f.s,from,to,0,true)],null);}
const row=(f,skill)=>f.a.skillEvents?.rules?.find(x=>x.skillId===skill);

test('清议按本人当前有效智力20%增加出征部队智力并授予一次洞察',()=>{
  const f=council('xiahouxuan.qingyi'),h=f.s.heroes.find(x=>x.id==='zhao'),expected=f.e.heroEffectiveStats(h).intelligence*.2;
  near(expected,14);
  assert(choose(f,'xiahouxuan.qingyi'));
  const a=armyTarget(f),attr=a.councilAttributes.find(x=>x.skillId==='xiahouxuan.qingyi');
  assert(attr);near(attr.value,expected);
  const withAttr=f.e.armyCombatStats(f.s,a).intelligence,saved=a.councilAttributes;a.councilAttributes=[];const plain=f.e.armyCombatStats(f.s,a).intelligence;a.councilAttributes=saved;
  near(withAttr-plain,expected);
  const insight=(a.statuses||[]).find(x=>x.type==='insight');assert(insight);assert.equal(insight.councilHeroId,'zhao');assert.equal(insight.until,'sortieEnd');
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
});

test('旧军议设策仍按有效智力30%，清议口径不影响其他军议来源',()=>{
  const f=council('chengong.shece'),h=f.s.heroes.find(x=>x.id==='zhao');
  assert(choose(f,'chengong.shece'));
  const attr=armyTarget(f).councilAttributes.find(x=>x.skillId==='chengong.shece');
  near(attr.value,f.e.heroEffectiveStats(h).intelligence*.3);
  const g=council('xiahouxuan.qingyi');assert(choose(g,'xiahouxuan.qingyi'));
  const qingyi=armyTarget(g).councilAttributes.find(x=>x.skillId==='xiahouxuan.qingyi');
  near(qingyi.value,f.e.heroEffectiveStats(g.s.heroes.find(x=>x.id==='zhao')).intelligence*.2);
});

test('缓征军议报价与实际扣费同为八五折并持续固志至出征结束',()=>{
  const f=council('qiaozhou.huanzheng'),c=f.e.city(f.s,'jiangling');
  const base=f.e.previewExpedition(f.s,'jiangling',.3,'liu'),selected=f.e.previewExpedition(f.s,'jiangling',.3,'liu',null,[],[{heroId:'zhao',skillId:'qiaozhou.huanzheng'}]);
  assert(base.ok&&selected.ok);near(selected.cost,base.cost*.85,1);
  const grain=c.grain;assert(choose(f,'qiaozhou.huanzheng'));assert.equal(grain-c.grain,selected.cost);
  const a=armyTarget(f),resolve=(a.statuses||[]).find(x=>x.type==='resolve');assert(resolve);assert.equal(resolve.until,'sortieEnd');assert.equal(resolve.councilHeroId,'zhao');
  assert(a.councilModifiers.some(x=>x.skillId==='qiaozhou.huanzheng'));
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  const bad=copy(f.s);delete bad.heroes.find(h=>h.id==='zhao').councilArmy;assert.throws(()=>f.e.validate(bad));
});

test('缓征不能由出征者自选、重复名额或无效来源授予，失败保持原子',()=>{
  const f=council('qiaozhou.huanzheng'),c=f.e.city(f.s,'jiangling'),before=JSON.stringify(f.s);
  assert.equal(f.e.send(f.s,'jiangling','xiangyang',.3,'liu',[],null,false,[{heroId:'liu',skillId:'qiaozhou.huanzheng'}]),false);
  assert.equal(JSON.stringify(f.s),before);
  assert.equal(f.e.send(f.s,'jiangling','xiangyang',.3,'liu',[],null,false,[{heroId:'zhao',skillId:'qiaozhou.huanzheng'},{heroId:'zhao',skillId:'qiaozhou.huanzheng'}]),false);
  assert.equal(JSON.stringify(f.s),before);
  assert.equal(f.e.send(f.s,'jiangling','xiangyang',.3,'liu',[],null,false,[{heroId:'zhao',skillId:'qiaozhou.ximin'}]),false);
  assert.equal(JSON.stringify(f.s),before);
  near(c.grain,10000);
});

test('智囊授予整军至出征结束并在首次接战时追加看破12秒，仅一次',()=>{
  const f=council('huanfan.zhinang');assert(choose(f,'huanfan.zhinang'));
  const a=armyTarget(f),regroup=(a.statuses||[]).find(x=>x.type==='regroup');assert(regroup);assert.equal(regroup.until,'sortieEnd');assert.equal(regroup.councilHeroId,'zhao');
  assert(!f.e.hasStatus(f.s,a,'seeThrough'));
  assert(f.e.send(f.s,'xiangyang','jiangling',.3,'xia'));const b=f.s.armies.at(-1);
  a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;
  f.e.advanceCombatSkills(f.s,a,1,1,'field',b);
  const see=(a.statuses||[]).find(x=>x.type==='seeThrough');assert(see);near(see.expiresAt,12);assert.equal(see.councilHeroId,'zhao');
  const task=a.councilTasks.find(x=>x.skillId==='huanfan.zhinang');assert.equal(task.triggeredAt,0);
  f.s.time=20;f.e.advanceCombatSkills(f.s,a,1,1,'field',b);near((a.statuses||[]).find(x=>x.type==='seeThrough')?.expiresAt??12,12);
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
});

test('明鉴只有本来源军议洞察实际抵挡负面后才授予固志20秒',()=>{
  const f=council('xinxianying.mingjian');assert(choose(f,'xinxianying.mingjian'));
  const a=armyTarget(f),insight=(a.statuses||[]).find(x=>x.type==='insight');assert(insight);assert.equal(insight.councilHeroId,'zhao');
  assert.equal(f.e.applyNamedStatus(f.s,a,'poison',10),false);assert(!f.e.hasStatus(f.s,a,'insight'));
  const resolve=(a.statuses||[]).find(x=>x.type==='resolve');assert(resolve);near(resolve.expiresAt,20);assert.equal(resolve.councilHeroId,'zhao');
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  const g=council('xinxianying.mingjian');assert(choose(g,'xinxianying.mingjian'));
  const u=armyTarget(g);u.statuses=u.statuses.filter(x=>x.type!=='insight');
  assert(g.e.applyNamedStatus(g.s,u,'insight',30));assert.equal(g.e.applyNamedStatus(g.s,u,'poison',10),false);
  assert.equal(g.e.hasStatus(g.s,u,'resolve'),false);
  const h=council('xinxianying.mingjian');assert(h.e.send(h.s,'jiangling','xiangyang',.3,'liu'));const hu=armyTarget(h);
  assert(h.e.applyNamedStatus(h.s,hu,'insight',30));assert.equal(h.e.hasStatus(h.s,hu,'resolve'),false);
  assert.equal(h.e.applyNamedStatus(h.s,hu,'poison',10),false);assert.equal(h.e.hasStatus(h.s,hu,'resolve'),false);
});

test('扬威只累计实际普攻兵损，第五次夹击八秒，冷却不计数且连击不另计',()=>{
  const f=field({liu:['guanqiujian.yangwei']});const skill='guanqiujian.yangwei';
  for(let i=0;i<4;i++)hit(f,f.a,f.b);
  assert.equal(row(f,skill).attackCount,4);assert(!f.e.hasStatus(f.s,f.b,'flanked'));
  hit(f,f.a,f.b);assert.equal(row(f,skill).attackCount,0);
  const flanked=f.e.statusEntries(f.s,f.b).some(x=>x.type==='flanked');assert(flanked);
  const expire=f.s.cities.concat(f.s.armies).flatMap(x=>x.statuses||[]).find(x=>x.type==='flanked'&&x.sourceHeroId==='liu').expiresAt;near(expire,8);
  assert.equal(f.s.heroes.find(x=>x.id==='liu').skillCooldowns.readyAt[skill],25);
  for(let i=0;i<4;i++)hit(f,f.a,f.b);assert.equal(row(f,skill).attackCount,0);near(expire,8);
  f.s.time=25;for(let i=0;i<5;i++)hit(f,f.a,f.b);assert.equal(row(f,skill).attackCount,0);
  assert.equal(f.s.heroes.find(x=>x.id==='liu').skillCooldowns.readyAt[skill],50);
  f.s.time=50;f.e.applyNamedStatus(f.s,f.a,'disarm',10);hit(f,f.a,f.b);assert.equal(row(f,skill).attackCount,0);f.a.statuses=f.a.statuses.filter(x=>x.type!=='disarm');
  f.e.applyNamedStatus(f.s,f.a,'doubleStrike',30);for(let i=0;i<4;i++)hit(f,f.a,f.b);assert.equal(row(f,skill).attackCount,4);
  f.a.fighting=false;f.a.fieldTarget=null;for(let i=0;i<20;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);assert.equal(row(f,skill).attackCount,0);
});

test('乘机只对士气严格较低目标增伤，每场战斗首次有效普攻兵损触发夺气且脱战重置',()=>{
  const f=field({liu:['wangchang.chengji']}),skill='wangchang.chengji';
  f.a.morale=100;f.b.morale=90;
  near(f.e.skillValue(f.s,f.a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:f.b}),1.2);
  f.b.morale=100;near(f.e.skillValue(f.s,f.a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:f.b}),1);
  f.b.morale=90;assert(!f.e.hasStatus(f.s,f.a,'stealMorale'));
  hit(f,f.a,f.b);assert(f.e.hasStatus(f.s,f.a,'stealMorale'));assert.equal(row(f,skill).battleUsed,true);
  const first=(f.a.statuses||[]).find(x=>x.type==='stealMorale').expiresAt;near(first,15);
  hit(f,f.a,f.b);near((f.a.statuses||[]).find(x=>x.type==='stealMorale').expiresAt,first);
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  f.a.fighting=false;f.a.fieldTarget=null;for(let i=0;i<20;i++)f.e.advanceCombatSkills(f.s,f.a,0,.25,null);assert.equal(row(f,skill).battleUsed,false);
  f.s.time=25;f.a.fighting=true;f.a.fieldTarget=f.b.id;f.a.morale=100;f.b.morale=90;hit(f,f.a,f.b);near((f.a.statuses||[]).find(x=>x.type==='stealMorale').expiresAt,40);
  const g=field({liu:['wangchang.chengji']});g.a.morale=90;g.b.morale=100;hit(g,g.a,g.b);assert(!g.e.hasStatus(g.s,g.a,'stealMorale'));assert.equal(row(g,'wangchang.chengji').battleUsed,false);
});

test('讨叛只对民心严格低于60的普通城市生效，缺失民心与关口不触发',()=>{
  const f=game({liu:['mazhong.taopan']});f.e.city(f.s,'jiangling').troops=1000;assert(f.e.send(f.s,'jiangling','xiangyang',.3,'liu'));
  const a=armyTarget(f),target=f.e.city(f.s,'xiangyang'),damage=()=>f.e.skillValue(f.s,a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:target}),siege=()=>f.e.skillValue(f.s,a,'siege','siegeContribution',1,{battle:'siege',targetKind:'city',opponent:target});
  target.publicSupport=59;near(damage(),1.2);near(siege(),1.25);
  target.publicSupport=60;near(damage(),1);near(siege(),1);
  delete target.publicSupport;near(damage(),1);near(siege(),1);
  target.publicSupport=20;target.owner=null;near(damage(),1.2);near(siege(),1.25);
  target.owner='wei';near(damage(),1.2);
  const pass=f.e.city(f.s,'wuguan');pass.publicSupport=50;
  const passDamage=f.e.skillValue(f.s,a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:pass}),passSiege=f.e.skillValue(f.s,a,'siege','siegeContribution',1,{battle:'siege',targetKind:'city',opponent:pass});
  near(passDamage,1);near(passSiege,1);
  const enemyArmy={id:'tmp-army',owner:'wei',defense:undefined,publicSupport:10,troops:100};
  near(f.e.skillValue(f.s,a,'damage','damageDealt',1,{battle:'field',damageKind:'normal',opponent:enemyArmy}),1);
});

test('聚众基础征兵+25%，受攻征兵下限抬至75%并与既有三产下限取最大，粮钱不变',()=>{
  const f=game({liu:['zhugedan.juzhong']}),c=f.e.city(f.s,'jiangling'),h=f.s.heroes.find(x=>x.id==='liu');h.city=c.id;c.owner='shu';c.governor='liu';
  near(f.e.skillValue(f.s,c,'production','recruitment',100),125);
  const enemy={id:'tmp-siege',owner:'wei',hero:null,from:'xiangyang',to:'jiangling',progress:1,troops:500,statuses:[],skillEvents:{rules:[]},fieldTarget:null,fighting:true,deputies:[]};f.s.armies.push(enemy);
  near(f.e.cityRecruitmentFactor(f.s,c),.75);near(f.e.cityProductionFactor(f.s,c),.5);
  c.governor=null;near(f.e.cityRecruitmentFactor(f.s,c),.5);
  const g=game({liu:['zhugedan.juzhong','manchong.yanxingjunfa']}),gc=g.e.city(g.s,'jiangling'),gh=g.s.heroes.find(x=>x.id==='liu');gh.city=gc.id;gc.owner='shu';gc.governor='liu';
  g.s.armies.push({...enemy,id:'tmp-siege2'});
  near(g.e.cityRecruitmentFactor(g.s,gc),.9);near(g.e.cityProductionFactor(g.s,gc),.9);
});

test('息民只在未受攻且任内政官时提高产粮与民心恢复，真实受攻即暂停',()=>{
  const f=game({liu:['qiaozhou.ximin']}),c=f.e.city(f.s,'jiangling'),h=f.s.heroes.find(x=>x.id==='liu');h.city=c.id;c.owner='shu';c.governor='liu';
  near(f.e.skillValue(f.s,c,'production','grainProduction',100),125);near(f.e.skillValue(f.s,c,'production','publicSupportRecovery',100),150);
  const marching={id:'tmp-marching',owner:'wei',hero:null,from:'xiangyang',to:'jiangling',progress:.5,troops:500,statuses:[],skillEvents:{rules:[]},fieldTarget:null,fighting:false,deputies:[]};f.s.armies.push(marching);
  near(f.e.skillValue(f.s,c,'production','grainProduction',100),125);near(f.e.skillValue(f.s,c,'production','publicSupportRecovery',100),150);
  marching.progress=1;near(f.e.skillValue(f.s,c,'production','grainProduction',100),100);near(f.e.skillValue(f.s,c,'production','publicSupportRecovery',100),100);
  c.governor=null;marching.progress=.5;near(f.e.skillValue(f.s,c,'production','grainProduction',100),100);near(f.e.skillValue(f.s,c,'production','publicSupportRecovery',100),100);
});

test('每战一次与命中计数记录可重复读档，伪造字段或来源被拒绝',()=>{
  const f=field({liu:['guanqiujian.yangwei','wangchang.chengji']});
  f.a.morale=100;f.b.morale=90;for(let i=0;i<3;i++)hit(f,f.a,f.b);
  const loaded=f.e.validate(copy(f.s));const again=f.e.validate(copy(loaded));assert.equal(JSON.stringify(again),JSON.stringify(loaded));
  const bad=copy(f.s);bad.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.skillId==='wangchang.chengji').battleUsed='yes';assert.throws(()=>f.e.validate(bad));
  const wrong=copy(f.s);wrong.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.skillId==='guanqiujian.yangwei').battleUsed=true;assert.throws(()=>f.e.validate(wrong));
  const old=copy(f.s);delete old.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.skillId==='wangchang.chengji').battleUsed;
  const migrated=f.e.validate(old);assert.equal(migrated.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.skillId==='wangchang.chengji').battleUsed,true);
  assert.equal(JSON.stringify(f.e.validate(copy(migrated))),JSON.stringify(migrated));
});

test('旧档缺battleUsed且正在交战时迁移为已使用，本场不再授予，脱战重置后下场正常授予',()=>{
  const f=field({liu:['wangchang.chengji']}),skill='wangchang.chengji';
  f.a.morale=100;f.b.morale=90;hit(f,f.a,f.b);assert.equal(row(f,skill).battleUsed,true);
  const old=copy(f.s),oa=old.armies.find(a=>a.id===f.a.id);
  oa.statuses=(oa.statuses||[]).filter(x=>x.type!=='stealMorale');
  delete oa.skillEvents.rules.find(r=>r.skillId===skill).battleUsed;
  const s=f.e.validate(old),a=s.armies.find(x=>x.id===f.a.id),b=s.armies.find(x=>x.id===f.b.id),rule=()=>a.skillEvents.rules.find(x=>x.skillId===skill);
  assert.equal(rule().battleUsed,true);
  assert.equal(JSON.stringify(f.e.validate(copy(s))),JSON.stringify(s));
  f.e.settleHits(s,[f.e.combatHit(s,a,b,0,true)],null);
  assert.equal(f.e.hasStatus(s,a,'stealMorale'),false);assert.equal(rule().battleUsed,true);
  a.fighting=false;delete a.fieldTarget;for(let i=0;i<20;i++)f.e.advanceCombatSkills(s,a,0,.25,null);
  assert.equal(rule().battleUsed,false);
  delete rule().battleUsed;f.e.validate(s);assert.equal(rule().battleUsed,false);
  s.time=25;a.fighting=true;a.fieldTarget=b.id;a.morale=100;b.morale=90;
  f.e.settleHits(s,[f.e.combatHit(s,a,b,0,true)],null);
  const fresh=(a.statuses||[]).find(x=>x.type==='stealMorale');assert(fresh);near(fresh.expiresAt,40);
});

test('整段技能事件记录缺失且正在交战时迁移保守记为已使用，本场不重复授予',()=>{
  const f=field({liu:['wangchang.chengji']}),skill='wangchang.chengji';
  f.a.morale=100;f.b.morale=90;hit(f,f.a,f.b);assert.equal(row(f,skill).battleUsed,true);
  const old=copy(f.s),oa=old.armies.find(a=>a.id===f.a.id);
  oa.statuses=(oa.statuses||[]).filter(x=>x.type!=='stealMorale');delete oa.skillEvents;
  const s=f.e.validate(old),a=s.armies.find(x=>x.id===f.a.id),b=s.armies.find(x=>x.id===f.b.id);
  assert.equal(a.skillEvents.active,true);
  const rule=a.skillEvents.rules.find(x=>x.skillId===skill);assert(rule);assert.equal(rule.battleUsed,true);
  assert.equal(JSON.stringify(f.e.validate(copy(s))),JSON.stringify(s));
  f.e.settleHits(s,[f.e.combatHit(s,a,b,0,true)],null);
  assert.equal(f.e.hasStatus(s,a,'stealMorale'),false);
  assert.equal(a.skillEvents.rules.find(x=>x.skillId===skill).battleUsed,true);
});

test('已有合法battleUsed布尔在迁移中保留，未交战缺失字段补false',()=>{
  const f=field({liu:['wangchang.chengji']}),skill='wangchang.chengji';
  f.a.morale=90;f.b.morale=100;hit(f,f.a,f.b);assert.equal(row(f,skill).battleUsed,false);
  let s=f.e.validate(copy(f.s)),a=s.armies.find(x=>x.id===f.a.id),rule=()=>a.skillEvents.rules.find(x=>x.skillId===skill);
  assert.equal(rule().battleUsed,false);
  rule().battleUsed=true;s=f.e.validate(s);assert.equal(rule().battleUsed,true);
  assert.equal(JSON.stringify(f.e.validate(copy(s))),JSON.stringify(s));
  a.fighting=false;delete a.fieldTarget;for(let i=0;i<20;i++)f.e.advanceCombatSkills(s,a,0,.25,null);
  delete rule().battleUsed;f.e.validate(s);assert.equal(rule().battleUsed,false);
});

console.log(`${passed} late batch 2 skill tests passed`);
