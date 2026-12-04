'use strict';
const assert=require('node:assert/strict');
const E=require('../src/equipment.js');
const S=require('../src/skills.js').registry;
const F=require('../src/effects.js');
const {items,fantasyIds,legacyItems}=require('../src/equipment-data.js');
const live=E.createCatalogue(items,S);
E.validateRuntimeCatalogue(live,S);
assert.equal(new Set(items.map(item=>item.name)).size,items.length,'装备名称不可重复');
assert.equal(new Set(fantasyIds).size,fantasyIds.length);
assert(fantasyIds.includes('weapon_干将')&&fantasyIds.includes('weapon_莫邪'));
assert.deepEqual(live.byId['weapon_干将'].attributes,{might:9});
assert.deepEqual(live.byId['weapon_莫邪'].attributes,{might:9});
assert.deepEqual(live.byId['weapon_金火罐炮'].attributes,{command:3,intelligence:2});
assert.deepEqual(live.byId['treasure_朱雀宝玉'].attributes,{intelligence:6,politics:2});
assert.deepEqual(live.byId['treasure_白虎宝玉'].attributes,{might:7,command:1});
assert.deepEqual(live.byId['treasure_玄武宝玉'].attributes,{command:5,politics:3});
const activeFantasy=new Set(['weapon_承影剑','weapon_圣者宝剑','weapon_蚩尤斧','weapon_麒麟弓','treasure_青龙宝玉','weapon_干将','weapon_莫邪','weapon_含光剑','weapon_芭蕉扇','weapon_宵练剑','weapon_五火神焰扇','weapon_金火罐炮','treasure_朱雀宝玉','treasure_七星灯','treasure_风车轮','treasure_凤凰羽衣','treasure_飞龙道袍','treasure_风神盾','treasure_龙鳞铠','treasure_遁甲天书','treasure_白虎宝玉','treasure_玄武宝玉','mount_赤骥','mount_盗骊','mount_白义','mount_逾轮','mount_山子','mount_渠黄','mount_绿耳','mount_照夜玉狮子','treasure_八宝夜明铠','treasure_吞天麒麟甲']);
assert.deepEqual(live.byId['treasure_八宝夜明铠'].attributes,{command:3,intelligence:1});
assert.deepEqual(live.byId['treasure_吞天麒麟甲'].attributes,{might:4,command:3});
for(const id of fantasyIds){const item=live.byId[id];assert.equal(item.description.startsWith('【技能待实装】'),!activeFantasy.has(id),id);assert.equal(item.modifiers.length+item.events.length>0,activeFantasy.has(id),id);assert(!item.skills.length&&!item.exclusive,id);}
assert(live.byId['weapon_麒麟弓'].description.includes('每3秒积累1层蓄势'));
assert(live.byId['weapon_承影剑'].description.includes('20%概率施加剑影'));
assert(live.byId['treasure_凤凰羽衣'].description.startsWith('涅槃：'));
assert(live.byId['treasure_风神盾'].description.includes('10/15/25的护盾'));
assert(fantasyIds.every(id=>live.byId[id]),'幻想分组必须引用现有装备');
assert(items.slice(-fantasyIds.length).every(item=>fantasyIds.includes(item.id)),'幻想分组应位于目录末尾');
for(const slot of E.slots)assert(items.some(item=>item.slot===slot),`${slot} 目录不可为空`);
for(const item of items){
  assert(item.attributes&&typeof item.attributes==='object',`${item.name} 尚未设计属性`);
  if(fantasyIds.includes(item.id))assert(Object.values(item.attributes).some(value=>value>0),`${item.name} 未配置神器属性`);
  assert.deepEqual(live.byId[item.id].skills,[]);
  assert.deepEqual(live.byId[item.id].enhancements,[]);
}
assert.deepEqual(live.byId['treasure_传国玉玺'].attributes,{command:5,politics:10});
assert.deepEqual(live.byId['treasure_管子'].attributes,{politics:6,intelligence:1});
assert.deepEqual(live.byId['treasure_周礼'].attributes,{politics:6});
assert.deepEqual(live.byId['weapon_方天画戟'].attributes,{might:10});
assert.deepEqual(live.byId['weapon_铁蒺藜骨朵'].attributes,{might:4});
assert(live.byId['weapon_青龙偃月刀'].description.includes('普攻伤害+7%'));
assert.equal(live.byId['weapon_大刀'].description,undefined);
assert.deepEqual(live.byId['weapon_青龙偃月刀'].skills,[]);
assert.deepEqual(live.byId['mount_赤兔马'].attributes,{might:2,command:1});
assert.deepEqual(live.byId['weapon_承影剑'].attributes,{might:10,command:3});
assert.deepEqual(live.byId['mount_赤骥'].attributes,{command:5});
assert.deepEqual(live.byId['treasure_遁甲天书'].attributes,{politics:10,command:3,intelligence:3});
assert(!fantasyIds.includes('treasure_太平要术'));
assert.deepEqual(live.byId['treasure_太平要术'].attributes,{command:2,intelligence:4,politics:2});
assert.deepEqual(live.byId['mount_绝影'].attributes,{might:1});
assert.deepEqual(live.byId['mount_惊帆'].attributes,{command:1});
assert.deepEqual(live.byId['mount_紫骍'].attributes,{command:1});
for(const name of ['黄耳','豹月乌','白鹘','快航'])assert.deepEqual(live.byId['mount_'+name].attributes,{});
assert(!live.byId['mount_玉追']);
assert.deepEqual(live.byId['mount_的卢'].attributes,{command:1});
for(const item of items.filter(x=>x.slot==='weapon'&&!fantasyIds.includes(x.id)&&x.name!=='方天画戟')){
  assert((item.attributes.might??0)<8);
  assert((item.attributes.command??0)<=2);
}
assert.deepEqual(live.byId['weapon_青龙偃月刀'].attributes,{might:7,command:1});
assert.deepEqual(live.byId['weapon_飞景剑'].attributes,{might:3});
assert(!fantasyIds.includes('weapon_飞景剑'));
assert.deepEqual(live.byId['weapon_诸葛连弩'].attributes,{might:5,intelligence:2});
assert.deepEqual(live.byId['mount_白龙'].attributes,{might:1,command:1});
assert.deepEqual(live.byId['treasure_战国策'].attributes,{politics:3,intelligence:2});
assert.deepEqual(live.byId['weapon_李广弓'].attributes,{might:5,command:1});
assert.deepEqual(live.byId['treasure_黄金铠'].attributes,{might:1,command:1});
assert.deepEqual(live.byId['treasure_司马法'].attributes,{command:2,intelligence:2});
assert.deepEqual(live.byId['treasure_孙膑兵法'].attributes,{command:4,intelligence:3});
assert.deepEqual(live.byId['treasure_孟德新书'].attributes,{command:3,intelligence:1});
for(const name of ['黑光铠','明光铠','两当铠','环锁铠','八阵图','木牛流马'])assert(live.byId['treasure_'+name]?.description);
assert.deepEqual(live.byId['treasure_八阵图'].attributes,{command:3,intelligence:3});
assert.deepEqual(live.byId['treasure_木牛流马'].attributes,{});
assert(live.byId['treasure_太平要术'].description.includes('立即增加30可战斗兵力'));
for(const [name,parts] of Object.entries({
  '孙膑兵法':['暴击率+5个百分点','获得20点护盾'],
  '尉缭子':['获得20点护盾'],'魏公子兵法':['获得15点护盾'],
  '连环铠':['技能伤害减少2%','每战斗8秒获得10点护盾','脱战计时清零','受伤概率降低35%'],
  '筒袖铠':['每战斗5秒获得10点护盾','脱战计时清零','受伤概率降低15%'],
  '黑光铠':['普攻减伤2%','每战斗5秒获得8点护盾','脱战计时清零','受伤概率降低20%'],
  '出师表':['士气+5','获得30点护盾','士气改为+10']
}))for(const part of parts)assert(live.byId['treasure_'+name].description.includes(part),`${name}: ${part}`);
assert.equal(live.byId['treasure_史记'].description,undefined);
for(const name of ['皮甲','札甲','鳞甲','筒袖铠','铁甲','铜甲'])assert(live.byId['treasure_'+name]);
for(const name of ['古琴','玉笛','翡翠屏风','豆袋','羽扇','白羽扇','周书阴符','孝经传','和氏璧','浑天仪']){assert(!live.byId['treasure_'+name]);assert(legacyItems.some(item=>item.id==='treasure_'+name));}
assert(!live.byId['weapon_羽扇']&&legacyItems.some(item=>item.id==='weapon_羽扇'));
assert.deepEqual(live.byId['weapon_白羽扇'].attributes,{intelligence:4});
assert(items.filter(x=>x.slot==='weapon'&&x.attributes?.command>0).length>1);
assert(items.filter(x=>x.slot==='mount'&&!fantasyIds.includes(x.id)&&!Object.keys(x.attributes).length).length>10);
const namedHero={equipment:{weapon:'weapon_方天画戟',mount:'mount_赤兔马',treasure:'treasure_传国玉玺'}};
assert.deepEqual(E.aggregateAttributes(namedHero,{command:60,might:50,intelligence:40,politics:30},live),{command:66,might:62,intelligence:40,politics:40});
const divineHero={equipment:{weapon:'weapon_承影剑',mount:'mount_赤骥',treasure:'treasure_遁甲天书'}};
assert.deepEqual(E.aggregateAttributes(divineHero,{command:60,might:50,intelligence:40,politics:30},live),{command:71,might:60,intelligence:43,politics:40});
const skill=Object.values(S.byId).find(d=>d.rules.some(r=>r.effects.some(e=>Number.isFinite(e.value))));
const rule=skill.rules.find(r=>r.effects.some(e=>Number.isFinite(e.value)));
const index=rule.effects.findIndex(e=>Number.isFinite(e.value));
const effect=rule.effects[index];
const C=E.createCatalogue([{id:'test_weapon',slot:'weapon',attributes:{command:5},skills:[skill.id],enhancements:[{skillId:skill.id,ruleId:rule.id,effectIndex:index,value:0.1}]},{id:'test_mount',slot:'mount',attributes:{might:3}}],S);
const h={id:'liu',owner:'shu',city:'jiangling'};
const state={heroes:[h],cities:[{id:'jiangling',owner:'shu'}],equipmentInventory:{shu:['test_weapon','test_mount']}};
const base={command:60,might:50,intelligence:40,politics:30};
E.validateSlots(h.equipment,C);
assert.deepEqual(E.aggregateAttributes(h,base,C),base);
E.equip(h,'weapon','test_weapon',C,state);
E.equip(h,'mount','test_mount',C,state);
assert.deepEqual(E.aggregateAttributes(h,base,C),{...base,command:65,might:53});
assert.deepEqual(E.grantedSkills(h,C),[{skillId:skill.id,source:'equipment',equipmentId:'test_weapon'}]);
assert.equal(E.enhanceEffect(h,skill.id,rule.id,index,effect,C).value,effect.value+0.1);
assert.equal(E.enhanceEffect(h,'other',rule.id,index,effect,C),effect);
assert.throws(()=>E.equip(h,'treasure','test_weapon',C,state));
assert.throws(()=>E.validateSlots({weapon:'missing'},C));
assert.throws(()=>E.validateSlots({other:null},C));
assert.throws(()=>E.createCatalogue([{id:'bad',slot:'weapon',skills:['missing']}],S));
const active=Object.values(S.byId).find(d=>d.rules.some(r=>r.hook==='cast'));
const unsupported=E.createCatalogue([{id:'active',slot:'treasure',skills:[active.id]}],S);
assert.throws(()=>E.validateRuntimeCatalogue(unsupported,S),/尚未接入/);
assert.throws(()=>E.createCatalogue([{id:'bad',slot:'weapon',exclusive:{heroId:'unknown',skills:[]}}],S),/专属/);
assert.throws(()=>E.createCatalogue([{id:'bad',slot:'weapon',exclusive:{heroId:'guan',enhancements:[{skillId:'guan.wusheng',ruleId:'missing',effectIndex:0,value:0.7}]}}],S));
const branchCatalogue=E.createCatalogue([{id:'branches',slot:'weapon',exclusive:{heroId:'guan',skills:['yanbaihu.juzhong']}}],S);
E.validateRuntimeCatalogue(branchCatalogue,S);
assert.equal(E.grantedSkills({id:'guan',equipment:{weapon:'branches'}},branchCatalogue)[0].source,'equipment');
assert.deepEqual(E.grantedSkills({id:'liu',equipment:{weapon:'branches'}},branchCatalogue),[]);
const multi=E.createCatalogue([{id:'multi',slot:'weapon',attributes:{intelligence:4},skills:['yanbaihu.juzhong'],exclusive:[{heroId:'zhuge',attributes:{intelligence:1},skills:[]},{heroId:'guan',attributes:{might:2},enhancements:[]}]}],S);
const baseMulti={command:60,might:50,intelligence:40,politics:30};
assert.deepEqual(E.aggregateAttributes({id:'zhuge',equipment:{weapon:'multi'}},baseMulti,multi),{...baseMulti,intelligence:45});
assert.deepEqual(E.aggregateAttributes({id:'guan',equipment:{weapon:'multi'}},baseMulti,multi),{...baseMulti,might:52,intelligence:44});
assert.deepEqual(E.aggregateAttributes({id:'liu',equipment:{weapon:'multi'}},baseMulti,multi),{...baseMulti,intelligence:44});
assert.deepEqual(E.grantedSkills({id:'zhuge',equipment:{weapon:'multi'}},multi),[]);
assert.equal(E.grantedSkills({id:'liu',equipment:{weapon:'multi'}},multi)[0].source,'equipment');
assert.throws(()=>E.createCatalogue([{id:'dup',slot:'weapon',exclusive:[{heroId:'guan',attributes:{might:1}},{heroId:'guan',attributes:{might:2}}]}],S),/专属/);
assert.throws(()=>E.createCatalogue([{id:'badattr',slot:'weapon',exclusive:{heroId:'guan',attributes:{missing:1}}}],S),/专属属性/);
const sparse=require('../src/skills.js').createRegistry([],{});
assert.throws(()=>E.createCatalogue([{id:'strict',slot:'weapon',enhancements:[{skillId:'missing',ruleId:'r',effectIndex:0,value:1}]}],sparse),/增强/);
E.validateRuntimeCatalogue(E.createCatalogue([{id:'optional',slot:'weapon',enhancements:[{skillId:'missing',ruleId:'r',effectIndex:0,value:1,optional:true}]}],sparse),sparse);
const newHooks=E.createCatalogue([{id:'hooks',slot:'weapon',skills:['huatuo.qingnang','huangfusong.wenxuchizhong','gongdu.suijunhuliang']}],S);
E.validateRuntimeCatalogue(newHooks,S);
E.validateRuntimeCatalogue(E.createCatalogue([{id:'entry',slot:'weapon',skills:['dingyuan.bingzhouwulie']}],S),S);
assert.throws(()=>E.validateRuntimeCatalogue(E.createCatalogue([{id:'unsupported-shield',slot:'weapon',skills:['quyi.fushendaiqi']}],S),S),/尚未接入/);
const protection=E.createCatalogue([{id:'armor',slot:'treasure',injuryProtection:.3,exclusive:{heroId:'guan',injuryProtection:.5}},{id:'horse',slot:'mount',injuryProtection:.6}],S);
assert(Math.abs(E.injuryProtection({id:'liu',equipment:{treasure:'armor',mount:'horse'}},protection)-.9)<1e-9);
assert.equal(E.injuryProtection({id:'guan',equipment:{treasure:'armor',mount:'horse'}},protection),1);
assert.throws(()=>E.createCatalogue([{id:'bad',slot:'weapon',injuryProtection:1.1}],S),/受伤保护/);
E.equip(h,'weapon',null,C,state);
assert.deepEqual(E.grantedSkills(h,C),[]);
assert.equal(E.enhanceEffect(h,skill.id,rule.id,index,effect,C),effect);
assert.deepEqual(E.aggregateAttributes(h,base,C),{...base,might:53});
assert.deepEqual(E.aggregateAttributes(JSON.parse(JSON.stringify(h)),base,C),{...base,might:53});
const equipmentModifier=(skillId,equipmentId,stat,value)=>({kind:'modifier',stat,operation:'percent',value,skillId,sourceId:'liu',source:'equipment',equipmentId,rankCityBonus:true});
for(const [stat,value,expected] of [['damageTaken',-0.1,80],['recruitment',0.1,120],['siegeWear',0.1,120]]){
  const rows=[equipmentModifier('same','weapon',stat,value),equipmentModifier('same','mount',stat,value)];
  assert(Math.abs(F.modify(100,stat,rows)-expected)<1e-9,stat);
}
const bounded=[equipmentModifier('same','weapon','recruitment',0.2),equipmentModifier('same','mount','recruitment',0.2),{kind:'modifier',stat:'recruitment',operation:'cap',value:125}];
assert.equal(F.modify(100,'recruitment',bounded),125);
console.log('装备底层专项通过');
