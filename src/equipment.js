(function(root){
  'use strict';
  const slots=Object.freeze(['weapon','mount','treasure']);
  const attributes=Object.freeze(['command','might','intelligence','politics']);
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  function freezeData(value){if(value&&typeof value==='object'){Object.values(value).forEach(freezeData);Object.freeze(value);}return value;}
  const heroes=typeof module!=='undefined'?require('./heroes.js'):root.HeroCatalogue;
  const skillApi=typeof module!=='undefined'?require('./skills.js'):root.SkillCatalogue;
  const modifierHooks=new Set(['attributes','production','damage','capacity','repair','morale','movement','siege','loss','skillDamage','casualty','recovery','campSupply','dispatchCost','status']);
  function createCatalogue(items,skillRegistry){
    if(!Array.isArray(items)||!object(skillRegistry?.byId))throw Error('装备目录或技能目录无效');
    const byId=Object.create(null);
    for(const item of items){
      if(!object(item)||Object.keys(item).some(k=>!['id','name','description','slot','attributes','enhancements','skills','exclusive','injuryProtection','modifiers','events','cooldowns','departure'].includes(k))||typeof item.id!=='string'||!item.id||item.name!==undefined&&(typeof item.name!=='string'||!item.name.trim())||item.description!==undefined&&typeof item.description!=='string'||own(byId,item.id)||!slots.includes(item.slot))throw Error('装备定义无效');
      const stats=item.attributes??{},enhancements=item.enhancements??[],skills=item.skills??[];
      if(!object(stats)||Object.entries(stats).some(([k,v])=>!attributes.includes(k)||!Number.isFinite(v)))throw Error('装备属性无效');
      const branch=(row)=>{
        const skills=row.skills??[],enhancements=row.enhancements??[];
        const modifiers=row.modifiers??[];
        const events=row.events??[];
        const cooldowns=row.cooldowns??[];
        const departure=row.departure??{};
        if(!object(departure)||Object.keys(departure).some(k=>!['shield','morale','troops'].includes(k))||Object.values(departure).some(v=>!Number.isSafeInteger(v)||v<0||v>1000))throw Error('装备出征效果无效');
        const injuryProtection=row.injuryProtection??0;
        if(!Number.isFinite(injuryProtection)||injuryProtection<0||injuryProtection>1)throw Error('装备受伤保护无效');
        if(!Array.isArray(skills)||new Set(skills).size!==skills.length||skills.some(id=>typeof id!=='string'||!own(skillRegistry.byId,id)))throw Error('装备技能无效');
        if(!Array.isArray(enhancements)||enhancements.some(e=>!object(e)||Object.keys(e).some(k=>!['skillId','ruleId','effectIndex','value','optional','field'].includes(k))||typeof e.skillId!=='string'||!e.skillId||e.optional!==undefined&&e.optional!==true||e.field!==undefined&&!['value','ratio','commanderHitDamageRatio','scaleMax'].includes(e.field)||typeof e.ruleId!=='string'||!e.ruleId||!Number.isSafeInteger(e.effectIndex)||e.effectIndex<0||!Number.isFinite(e.value)||(!own(skillRegistry.byId,e.skillId)?e.optional!==true:!Number.isFinite(e.field==='scaleMax'?skillRegistry.byId[e.skillId].rules?.find(r=>r.id===e.ruleId)?.effects?.[e.effectIndex]?.scale?.max:skillRegistry.byId[e.skillId].rules?.find(r=>r.id===e.ruleId)?.effects?.[e.effectIndex]?.[e.field??'value']))))throw Error('装备技能增强无效');
        if(!Array.isArray(modifiers))throw Error('装备数值效果无效');
        if(!Array.isArray(events)||new Set(events.map(e=>e?.id)).size!==events.length)throw Error('装备事件无效');
        if(!Array.isArray(cooldowns)||cooldowns.some(c=>!object(c)||Object.keys(c).some(k=>!['skillId','seconds','optional'].includes(k))||typeof c.skillId!=='string'||!c.skillId||!Number.isFinite(c.seconds)||c.seconds<0||c.optional!==undefined&&c.optional!==true||(!own(skillRegistry.byId,c.skillId)?c.optional!==true:!(skillRegistry.byId[c.skillId].cooldown>0))))throw Error('装备冷却增强无效');
        const eventRows=events.map(e=>{
          if(!object(e)||Object.keys(e).some(k=>!['id','scope','when','condition','status','duration','target','attribute','ratio','hook','damageReduction','reductionBonus','chargeBonus','period','onEntry','shield','campHealRatio','criticalMoraleLoss','cityDamageRatio','thresholdShieldRatio','shieldBonus','thresholdHealRatio','firstFieldShield','battleCriticalDamage','firstFieldCriticalChance','woundedTransferHealRatio','burnExtension','siegeStatus','battleFury','battleCharge','bladeSeal','bladeShadow','bladeOpening','fireSpread','nightRaid','nightStealth','marchPreparation','marchSeconds','marchBonus','marchStat','fieldEscape','defeatRetreatSpeed','defeatInjuryProtection','armorWard','armorDevour','phoenixRevive','splashBurn','dragonMight','rescueLamp','dragonRage','reflectControl','tigerWatch'].includes(k))||typeof e.id!=='string'||!e.id||!['commander','officer'].includes(e.scope)||!object(e.when)||e.when.unitKind?.length!==1||e.when.unitKind[0]!=='army'||Object.entries(e.when).some(([k,v])=>!skillApi.conditionKeys.includes(k)||!Array.isArray(v)||!v.length||v.some(x=>typeof x!=='string'))||e.hook!==undefined&&!['condition','chargeHit','combatTime','campEnter','afterDamage','departure','casualty'].includes(e.hook))throw Error('装备事件无效');
          if(e.tigerWatch!==undefined){const t=e.tigerWatch;if(e.hook!=='combatTime'||e.scope!=='officer'||!object(t)||Object.keys(e).some(k=>!['id','scope','when','hook','tigerWatch'].includes(k))||Object.keys(t).some(k=>!['period','layers','penalty','chance','damage','normalDamage'].includes(k))||!Number.isInteger(t.layers)||t.layers<1||t.layers>5||!Number.isFinite(t.period)||t.period<=0||t.period>3600||![t.penalty,t.chance,t.damage,t.normalDamage].every(n=>Number.isFinite(n)&&n>0&&n<=1))throw Error('虎视规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.reflectControl!==undefined){if(e.reflectControl!==true||e.hook!=='afterDamage'||e.scope!=='officer'||Object.keys(e).some(k=>!['id','scope','when','hook','reflectControl'].includes(k)))throw Error('移祸规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.dragonRage!==undefined){const d=e.dragonRage;if(e.hook!=='afterDamage'||e.scope!=='officer'||!object(d)||Object.keys(e).some(k=>!['id','scope','when','hook','dragonRage'].includes(k))||Object.keys(d).some(k=>!['layers','moraleGain','moraleLoss','bonus'].includes(k))||!Number.isInteger(d.layers)||d.layers<1||d.layers>100||![d.moraleGain,d.moraleLoss].every(n=>Number.isFinite(n)&&n>0&&n<=100)||!Number.isFinite(d.bonus)||d.bonus<=0||d.bonus>10)throw Error('龙势规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.rescueLamp!==undefined){if((!object(e.rescueLamp)||Object.keys(e.rescueLamp).some(k=>!['duration','recovery','blockChance','blockDuration'].includes(k))||!Number.isFinite(e.rescueLamp.duration)||e.rescueLamp.duration<=0||e.rescueLamp.duration>3600||!Number.isFinite(e.rescueLamp.recovery)||e.rescueLamp.recovery<=0||e.rescueLamp.recovery>1||!Number.isFinite(e.rescueLamp.blockChance)||e.rescueLamp.blockChance<=0||e.rescueLamp.blockChance>1||!Number.isFinite(e.rescueLamp.blockDuration)||e.rescueLamp.blockDuration<=0||e.rescueLamp.blockDuration>3600)||e.hook!=='casualty'||e.scope!=='officer'||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','hook','rescueLamp'].includes(k)))throw Error('续命规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.dragonMight!==undefined){if((!object(e.dragonMight)||Object.keys(e.dragonMight).some(k=>!['duration','damage'].includes(k))||!Number.isFinite(e.dragonMight.duration)||e.dragonMight.duration<=0||e.dragonMight.duration>3600||!Number.isFinite(e.dragonMight.damage)||e.dragonMight.damage<=0||e.dragonMight.damage>1)||e.hook!==undefined||e.scope!=='officer'||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','dragonMight'].includes(k)))throw Error('龙威规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.splashBurn!==undefined){if((!object(e.splashBurn)||Object.keys(e.splashBurn).some(k=>!['cooldown','duration'].includes(k))||![e.splashBurn.cooldown,e.splashBurn.duration].every(n=>Number.isFinite(n)&&n>0&&n<=3600))||e.hook!=='combatTime'||e.scope!=='officer'||e.period!==6||Object.keys(e).some(k=>!['id','scope','when','hook','period','splashBurn'].includes(k)))throw Error('装备燎原无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.phoenixRevive!==undefined){if((!object(e.phoenixRevive)||Object.keys(e.phoenixRevive).some(k=>!['minSortie','troops','duration','damageBonus','missChance'].includes(k))||!Number.isFinite(e.phoenixRevive.minSortie)||e.phoenixRevive.minSortie<0||!Number.isSafeInteger(e.phoenixRevive.troops)||e.phoenixRevive.troops<=0||!Number.isFinite(e.phoenixRevive.duration)||e.phoenixRevive.duration<=0||e.phoenixRevive.duration>3600||![e.phoenixRevive.damageBonus,e.phoenixRevive.missChance].every(n=>Number.isFinite(n)&&n>0&&n<=1))||e.hook!=='casualty'||e.scope!=='officer'||Object.keys(e).some(k=>!['id','scope','when','hook','phoenixRevive'].includes(k)))throw Error('装备涅槃无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.armorWard!==undefined||e.armorDevour!==undefined){
            if(e.hook!=='afterDamage'||e.scope!=='officer'||Object.keys(e).some(k=>!['id','scope','when','hook','armorWard','armorDevour'].includes(k))||e.armorWard!==undefined&&(!object(e.armorWard)||e.armorDevour!==undefined||Object.keys(e.armorWard).some(k=>!['layers','interval','shieldRatio','shieldCap','reduction','duration'].includes(k))||!Number.isInteger(e.armorWard.layers)||e.armorWard.layers<1||e.armorWard.layers>100||![e.armorWard.interval,e.armorWard.shieldRatio,e.armorWard.shieldCap,e.armorWard.reduction,e.armorWard.duration].every(n=>Number.isFinite(n)&&n>0)||e.armorWard.shieldRatio>1||e.armorWard.reduction>1||e.armorWard.shieldCap>10000||e.armorWard.interval>3600||e.armorWard.duration>3600)||e.armorDevour!==undefined&&(!object(e.armorDevour)||Object.keys(e.armorDevour).some(k=>!['damageRatio','capacity','period','conversion'].includes(k))||![e.armorDevour.damageRatio,e.armorDevour.capacity,e.armorDevour.period,e.armorDevour.conversion].every(n=>Number.isFinite(n)&&n>0)||e.armorDevour.damageRatio>1||e.armorDevour.conversion>1||e.armorDevour.capacity>10000||e.armorDevour.period>3600))throw Error('装备战斗护甲无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.nightStealth!==undefined){if(e.nightStealth!==true||item.id!=='weapon_宵练剑'||e.hook!=='departure'||Object.keys(e).some(k=>!['id','scope','when','hook','nightStealth'].includes(k)))throw Error('装备隐匿无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.nightRaid!==undefined){if(e.nightRaid!==true||item.id!=='weapon_宵练剑'||e.hook!==undefined||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','nightRaid'].includes(k)))throw Error('装备夜袭无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.fireSpread!==undefined){if(e.fireSpread!==true||item.id!=='weapon_五火神焰扇'||e.hook!=='afterDamage'||e.target!=='target'||Object.keys(e).some(k=>!['id','scope','when','hook','target','fireSpread'].includes(k)))throw Error('火焰传播无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.bladeOpening!==undefined){if(e.bladeOpening!==true||item.id!=='weapon_含光剑'||e.hook!=='afterDamage'||e.target!=='target'||Object.keys(e).some(k=>!['id','scope','when','hook','target','bladeOpening'].includes(k)))throw Error('破绽规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.bladeShadow!==undefined){if(e.bladeShadow!==true||item.id!=='weapon_承影剑'||e.hook!=='afterDamage'||e.target!=='target'||e.when.targetKind?.length!==1||e.when.targetKind[0]!=='army'||Object.keys(e).some(k=>!['id','scope','when','hook','target','bladeShadow'].includes(k)))throw Error('剑影规则无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.bladeSeal!==undefined){if(!['yang','yin'].includes(e.bladeSeal)||item.id!==(e.bladeSeal==='yang'?'weapon_干将':'weapon_莫邪')||e.hook!=='afterDamage'||e.target!=='target'||Object.keys(e).some(k=>!['id','scope','when','hook','target','bladeSeal'].includes(k)))throw Error('双剑印记无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.battleCharge!==undefined){if(e.battleCharge!==true||e.hook!=='combatTime'||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','hook','battleCharge','period','ratio'].includes(k))||!Number.isSafeInteger(e.period)||e.period<1||e.period>3600||!Number.isFinite(e.ratio)||e.ratio<=0||e.ratio>1)throw Error('装备蓄势无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.battleFury!==undefined){if(e.battleFury!==true||e.hook!=='combatTime'||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','hook','battleFury'].includes(k)))throw Error('装备战意无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.fieldEscape!==undefined||e.defeatRetreatSpeed!==undefined){
            if(e.hook!=='casualty'||e.scope!=='officer'||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','hook','fieldEscape','defeatRetreatSpeed','defeatInjuryProtection'].includes(k))||e.fieldEscape!==undefined&&(e.fieldEscape!==true||e.defeatRetreatSpeed!==undefined||e.defeatInjuryProtection!==undefined)||e.fieldEscape===undefined&&(!Number.isFinite(e.defeatRetreatSpeed)||e.defeatRetreatSpeed<=0||e.defeatRetreatSpeed>1||!Number.isFinite(e.defeatInjuryProtection)||e.defeatInjuryProtection<=0||e.defeatInjuryProtection>1))throw Error('装备败退效果无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.hook==='casualty'||e.woundedTransferHealRatio!==undefined){
            if(e.hook!=='casualty'||item.id!=='weapon_圣者宝剑'||e.scope!=='officer'||
              Object.keys(e).some(key=>!['id','scope','hook','when','woundedTransferHealRatio'].includes(key))||
              !Number.isFinite(e.woundedTransferHealRatio)||e.woundedTransferHealRatio<=0||e.woundedTransferHealRatio>1)throw Error('装备溃军伤兵转化无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.siegeStatus!==undefined){if(!['weakness','vulnerable'].includes(e.siegeStatus)||e.when.battle?.length!==1||e.when.battle[0]!=='siege'||e.when.targetKind?.length!==1||e.when.targetKind[0]!=='city'||Object.keys(e).some(k=>!['id','scope','when','siegeStatus','duration'].includes(k))||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600)throw Error('装备攻城状态无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.burnExtension!==undefined){if(e.hook!=='afterDamage'||e.target!=='target'||Object.keys(e).some(k=>!['id','scope','when','hook','target','burnExtension'].includes(k))||e.burnExtension!==5)throw Error('装备燃烧延长无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.marchPreparation!==undefined){if(e.scope!=='officer'||e.hook!==undefined||Object.keys(e).some(k=>!['id','scope','when','duration','marchPreparation','marchSeconds','marchBonus','marchStat'].includes(k))||!['road','mountain'].includes(e.marchPreparation)||!Number.isFinite(e.marchSeconds)||e.marchSeconds<=0||e.marchSeconds>3600||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!['damageDealt','damageReductionBonus'].includes(e.marchStat)||!Number.isFinite(e.marchBonus)||e.marchBonus<=0||e.marchBonus>1)throw Error('装备行军准备无效');return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.firstFieldCriticalChance!==undefined){if(e.scope!=='officer'||e.hook!==undefined||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','condition','duration','firstFieldCriticalChance'].includes(k))||!e.condition||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!Number.isFinite(e.firstFieldCriticalChance)||e.firstFieldCriticalChance<=0||e.firstFieldCriticalChance>1)throw Error('装备首次野战暴击无效');skillApi.validateCondition(e.condition);return freezeData(JSON.parse(JSON.stringify(e)));}
          if(e.battleCriticalDamage!==undefined){
            if(e.scope!=='commander'||e.hook!==undefined||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','duration','battleCriticalDamage'].includes(k))||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!Number.isFinite(e.battleCriticalDamage)||e.battleCriticalDamage<=0||e.battleCriticalDamage>1)throw Error('装备野战暴击效果无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.firstFieldShield!==undefined){
            if(e.scope!=='commander'||e.hook!==undefined||e.when.battle?.length!==1||e.when.battle[0]!=='field'||Object.keys(e).some(k=>!['id','scope','when','firstFieldShield'].includes(k))||!Number.isSafeInteger(e.firstFieldShield)||e.firstFieldShield<1||e.firstFieldShield>1000)throw Error('装备首次野战护盾无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.thresholdShieldRatio!==undefined||e.thresholdHealRatio!==undefined){
            const shield=e.thresholdShieldRatio!==undefined,value=shield?e.thresholdShieldRatio:e.thresholdHealRatio,allowed=['id','scope','when','condition','hook',shield?'thresholdShieldRatio':'thresholdHealRatio',...(shield?['shieldBonus']:[])];
            if(e.hook!=='condition'||!e.condition||Object.keys(e).some(k=>!allowed.includes(k))||!Number.isFinite(value)||value<=0||value>1||shield&&(!Number.isFinite(e.shieldBonus)||e.shieldBonus<0||e.shieldBonus>1000))throw Error('装备兵力阈值效果无效');
            skillApi.validateCondition(e.condition);return freezeData(JSON.parse(JSON.stringify(e)));
          }
          if(e.cityDamageRatio!==undefined){
            if(e.hook!==undefined||e.target!=='target'||e.when.battle?.length!==1||e.when.battle[0]!=='siege'||e.when.targetKind?.length!==1||e.when.targetKind[0]!=='city'||Object.keys(e).some(k=>!['id','scope','when','target','cityDamageRatio'].includes(k))||!Number.isFinite(e.cityDamageRatio)||e.cityDamageRatio<=0||e.cityDamageRatio>1)throw Error('装备城防效果无效');
            return freezeData(JSON.parse(JSON.stringify(e)));
          }
          const target=e.target??'self',isDamage=e.attribute!==undefined||e.ratio!==undefined,isReduction=e.damageReduction!==undefined,isCharge=e.chargeBonus!==undefined;
          const isReductionBonus=e.reductionBonus!==undefined,periodicBurn=e.hook==='combatTime'&&target==='target'&&e.status==='burn';
          if(e.onEntry!==undefined&&(!periodicBurn||e.onEntry!==true))throw Error('装备接战燃烧无效');
          if(e.hook==='afterDamage'?target!=='target'||e.condition!==undefined||e.status!==undefined||e.duration!==undefined||e.period!==undefined||e.shield!==undefined||e.campHealRatio!==undefined||isDamage||isReduction||isReductionBonus||isCharge||!Number.isFinite(e.criticalMoraleLoss)||e.criticalMoraleLoss<=0||e.criticalMoraleLoss>100:e.criticalMoraleLoss!==undefined||(e.hook==='campEnter'?target!=='self'||e.condition!==undefined||e.status!==undefined||e.duration!==undefined||e.period!==undefined||e.shield!==undefined||isDamage||isReduction||isReductionBonus||isCharge||!Number.isFinite(e.campHealRatio)||e.campHealRatio<=0||e.campHealRatio>1:e.campHealRatio!==undefined||(e.hook==='combatTime'?e.scope!=='officer'||e.condition!==undefined||isDamage||isReduction||isReductionBonus||isCharge||!Number.isSafeInteger(e.period)||e.period<1||e.period>3600||(periodicBurn?e.shield!==undefined||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600:target!=='self'||e.status!==undefined||e.duration!==undefined||!Number.isSafeInteger(e.shield)||e.shield<1||e.shield>1000):e.period!==undefined||e.shield!==undefined||(isReductionBonus?e.hook!==undefined&&e.hook!=='condition'||e.hook==='condition'&&!e.condition||target!=='self'||e.hook===undefined&&e.condition!==undefined||e.status!==undefined||isDamage||isReduction||isCharge||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!Number.isFinite(e.reductionBonus)||e.reductionBonus<=0||e.reductionBonus>1:isCharge?e.hook!=='chargeHit'||!e.condition||target!=='self'||e.status!==undefined||isDamage||isReduction||e.duration!==undefined||!Number.isFinite(e.chargeBonus)||e.chargeBonus<=0||e.chargeBonus>1:isReduction?e.hook!=='condition'||!e.condition||target!=='self'||e.status!==undefined||isDamage||!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!Number.isFinite(e.damageReduction)||e.damageReduction<=0||e.damageReduction>1:isDamage?target!=='target'||e.status!==undefined||e.duration!==undefined||e.attribute!=='might'||!Number.isFinite(e.ratio)||e.ratio<=0||e.ratio>1:!Number.isFinite(e.duration)||e.duration<=0||e.duration>3600||!(target==='self'&&['inspired','intercept','fervor'].includes(e.status)||target==='target'&&['weakness','disarm'].includes(e.status))))))throw Error('装备事件效果无效');
          if(target==='target'&&!periodicBurn&&e.hook!=='afterDamage'&&(e.when.battle?.length!==1||e.when.battle[0]!=='field'))throw Error('装备目标事件必须限定野战');
          if(e.condition!==undefined)skillApi.validateCondition(e.condition);
          return freezeData(JSON.parse(JSON.stringify(e)));
        });
        const rows=modifiers.map(m=>{
          if(!object(m)||Object.keys(m).some(k=>!['hook','scope','when','condition','stat','operation','value'].includes(k))||!modifierHooks.has(m.hook)||!skillApi.scopes.includes(m.scope)||!skillApi.stats.includes(m.stat)||!['add','percent','cap','floor'].includes(m.operation)||!Number.isFinite(m.value)||['cap','floor'].includes(m.operation)&&m.value<0)throw Error('装备数值效果无效');
          if(m.when!==undefined&&(!object(m.when)||Object.entries(m.when).some(([key,values])=>!skillApi.conditionKeys.includes(key)||!Array.isArray(values)||!values.length||values.some(v=>typeof v!=='string'))))throw Error('装备数值条件无效');
          if(m.condition!==undefined)skillApi.validateCondition(m.condition);
          return freezeData(JSON.parse(JSON.stringify(m)));
        });
        return {skills:Object.freeze([...skills]),enhancements:Object.freeze(enhancements.map(e=>Object.freeze({...e}))),modifiers:Object.freeze(rows),events:Object.freeze(eventRows),cooldowns:Object.freeze(cooldowns.map(c=>Object.freeze({...c}))),injuryProtection,departure:Object.freeze({...departure})};
      };
      const common=branch(item);let exclusive;
      if(item.exclusive!==undefined){
        const entries=Array.isArray(item.exclusive)?item.exclusive:[item.exclusive],ids=new Set();
        if(!entries.length)throw Error('装备专属分支无效');
        const parsed=entries.map(x=>{
          if(!object(x)||Object.keys(x).some(k=>!['heroId','skills','enhancements','attributes','injuryProtection','modifiers','events','cooldowns','departure'].includes(k))||typeof x.heroId!=='string'||!heroes?.byId||!own(heroes.byId,x.heroId)||ids.has(x.heroId)||!['skills','enhancements','attributes','injuryProtection','modifiers','events','cooldowns','departure'].some(k=>own(x,k)))throw Error('装备专属分支无效');
          const extra=x.attributes??{};if(!object(extra)||Object.entries(extra).some(([k,v])=>!attributes.includes(k)||!Number.isFinite(v)))throw Error('装备专属属性无效');
          ids.add(x.heroId);return Object.freeze({heroId:x.heroId,...branch(x),attributes:Object.freeze({...extra})});
        });
        exclusive=Array.isArray(item.exclusive)?Object.freeze(parsed):parsed[0];
      }
      byId[item.id]=Object.freeze({id:item.id,...(item.name!==undefined?{name:item.name}:{}),...(item.description!==undefined?{description:item.description}:{}),slot:item.slot,attributes:Object.freeze({...stats}),...common,...(exclusive?{exclusive}:{})});
    }
    return Object.freeze({byId:Object.freeze(byId)});
  }
  function validateSlots(value,catalogue){
    if(value===undefined)return;
    if(!object(value)||Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null||Object.keys(value).some(k=>!slots.includes(k)))throw Error('装备槽无效');
    for(const [slot,id] of Object.entries(value))if(id!==null&&(typeof id!=='string'||!own(catalogue.byId,id)||catalogue.byId[id].slot!==slot))throw Error('装备槽物品无效');
  }
  function initialInventory(factions){return Object.fromEntries(Object.keys(factions).map(id=>[id,[]]));}
  function validateInventory(value,factions,catalogue){
    const ids=Object.keys(factions);
    if(!object(value)||Object.keys(value).length!==ids.length||ids.some(id=>!own(value,id))||Object.keys(value).some(id=>!own(factions,id)))throw Error('势力装备库无效');
    for(const id of ids)if(!Array.isArray(value[id])||Array.from(value[id]).some(item=>typeof item!=='string'||!own(catalogue.byId,item)))throw Error('装备库物品无效');
  }
  function equipped(hero,catalogue){
    validateSlots(hero.equipment,catalogue);
    return slots.flatMap(slot=>hero.equipment?.[slot]?[catalogue.byId[hero.equipment[slot]]]:[]);
  }
  function equip(hero,slot,id,catalogue,state){
    const map=typeof module!=='undefined'?require('./engine-map.js'):root.EngineMap;
    if(!state||state.ended||!Array.isArray(state.heroes)||!state.heroes.includes(hero)||!Array.isArray(state.cities)||!hero.owner||!hero.city||hero.army||hero.transfer||hero.retreat||hero.exile)throw Error('武将必须驻守己方城池或关口才能更换装备');
    const city=state.cities.find(c=>c.id===hero.city),site=city&&map.forState(state).byId[city.id];
    if(!city||city.owner!==hero.owner||!site||!['city','pass'].includes(site.kind))throw Error('武将必须驻守己方城池或关口才能更换装备');
    validateSlots(hero.equipment,catalogue);
    if(!slots.includes(slot)||id!==null&&(typeof id!=='string'||!own(catalogue.byId,id)||catalogue.byId[id].slot!==slot))throw Error('装备槽物品无效');
    const inventory=state.equipmentInventory?.[hero.owner];
    if(!Array.isArray(inventory)||Array.from(inventory).some(item=>typeof item!=='string'||!own(catalogue.byId,item)))throw Error('势力装备库无效');
    const previous=hero.equipment?.[slot]??null;
    if(previous===id)return hero.equipment;
    const index=id===null?-1:inventory.indexOf(id);
    if(id!==null&&index<0)throw Error('势力装备库中没有该装备');
    if(index>=0)inventory.splice(index,1);
    if(previous!==null)inventory.push(previous);
    hero.equipment={...hero.equipment,[slot]:id};
    if(previous!==null)for(const unit of [...state.cities,...(state.armies??[])])if(unit.statuses)unit.statuses=unit.statuses.filter(e=>e.sourceHeroId!==hero.id||e.equipmentGrant?.equipmentId!==previous);
    return hero.equipment;
  }
  function aggregateAttributes(hero,base,catalogue){
    const result={...base};
    for(const item of equipped(hero,catalogue)){
      const selected=activeBranch(hero,item);
      for(const additions of [item.attributes,...(selected===item?[]:[selected.attributes])])for(const [key,value] of Object.entries(additions)){
        if(!Number.isFinite(result[key]))throw Error('武将属性无效');
        result[key]+=value;
      }
    }
    return result;
  }
  function grantedSkills(hero,catalogue){
    return equipped(hero,catalogue).flatMap(item=>activeBranch(hero,item).skills.map(skillId=>({skillId,source:'equipment',equipmentId:item.id})));
  }
  const exclusiveBranches=item=>item.exclusive?(Array.isArray(item.exclusive)?item.exclusive:[item.exclusive]):[];
  const activeBranch=(hero,item)=>exclusiveBranches(item).find(branch=>branch.heroId===hero.id)??item;
  function modifiers(hero,hook,catalogue){return equipped(hero,catalogue).flatMap(item=>activeBranch(hero,item).modifiers.filter(rule=>rule.hook===hook).map(rule=>({...rule,source:'equipment',equipmentId:item.id})));}
  function events(hero,catalogue){return equipped(hero,catalogue).flatMap(item=>activeBranch(hero,item).events.map(e=>{
    const effect=e.tigerWatch?{kind:'status',handler:'equipmentTigerWatch',target:'target'}:e.reflectControl?{kind:'status',handler:'equipmentReflectControl',target:'self'}:e.dragonRage?{kind:'status',handler:'equipmentDragonRage',target:'self'}:e.rescueLamp?{kind:'status',handler:'equipmentRescueLamp',target:'self'}:e.dragonMight?{kind:'status',handler:'equipmentDragonMight',target:'self'}:e.splashBurn?{kind:'status',handler:'equipmentFireSplash',target:'self'}:e.phoenixRevive?{kind:'status',handler:'equipmentPhoenixRevive',target:'self',...e.phoenixRevive}:e.armorWard?{kind:'status',handler:'grantEquipmentShield',target:'self',shieldRatio:e.armorWard.shieldRatio,shieldBonus:0,shieldCap:e.armorWard.shieldCap}:e.armorDevour?{kind:'status',handler:'grantEquipmentShield',target:'self',shieldRatio:1,shieldBonus:0,shieldCap:e.armorDevour.capacity*e.armorDevour.conversion,shieldFromDevour:true}:e.fieldEscape?{kind:'status',handler:'equipmentFieldEscape',target:'self'}:e.defeatRetreatSpeed?{kind:'status',handler:'equipmentDefeatRetreat',target:'self',speed:e.defeatRetreatSpeed,injuryProtection:e.defeatInjuryProtection}:e.woundedTransferHealRatio
      ?{kind:'resource',handler:'healTransferredWounded',target:'self',ratio:e.woundedTransferHealRatio}
      :e.marchPreparation?{kind:'status',handler:'grantModifiers',target:'self',duration:e.duration,modifiers:[{kind:'modifier',stat:e.marchStat,operation:e.marchStat==='damageDealt'?'percent':'add',value:e.marchBonus}]}:e.nightStealth?{kind:'status',handler:'grantSortieStatus',target:'self',status:'stealth'}:e.nightRaid?{kind:'status',handler:'equipmentNightRaid',target:'self',duration:8}:e.fireSpread?{kind:'status',handler:'equipmentFireSpread',target:'target'}:e.bladeOpening?{kind:'status',handler:'equipmentBladeOpening',target:'target'}:e.bladeShadow?{kind:'status',handler:'equipmentBladeShadow',target:'target'}:e.bladeSeal?{kind:'status',handler:'equipmentBladeSeal',target:'target',seal:e.bladeSeal}:e.battleCharge?{kind:'status',handler:'equipmentBattleCharge',target:'self',ratio:e.ratio}:e.battleFury?{kind:'status',handler:'equipmentBattleFury',target:'self'}:e.siegeStatus?{kind:'status',handler:'grantStatus',target:'target',status:e.siegeStatus,duration:e.duration}:e.burnExtension?{kind:'status',handler:'extendBurn',target:'target',duration:e.burnExtension}:e.firstFieldCriticalChance?{kind:'status',handler:'grantModifiers',target:'self',duration:e.duration,modifiers:[{kind:'modifier',stat:'criticalChance',operation:'add',value:e.firstFieldCriticalChance}]}:e.battleCriticalDamage?{kind:'status',handler:'grantModifiers',target:'self',duration:e.duration,modifiers:[{kind:'modifier',stat:'criticalDamage',operation:'add',value:e.battleCriticalDamage}]}:e.firstFieldShield?{kind:'status',handler:'grantEquipmentShield',target:'self',shield:e.firstFieldShield}:e.thresholdShieldRatio?{kind:'status',handler:'grantEquipmentShield',target:'self',shieldRatio:e.thresholdShieldRatio,shieldBonus:e.shieldBonus}:e.thresholdHealRatio?{kind:'resource',handler:'healWounded',target:'self',ratio:e.thresholdHealRatio}:e.cityDamageRatio?{kind:'damage',handler:'equipmentWallStrike',target:'target',ratio:e.cityDamageRatio}:e.criticalMoraleLoss?{kind:'resource',handler:'changeMorale',target:'target',amount:-e.criticalMoraleLoss,max:100}:e.campHealRatio?{kind:'resource',handler:'healWounded',target:'self',ratio:e.campHealRatio}:e.shield?{kind:'status',handler:'grantEquipmentShield',target:'self',shield:e.shield}:e.chargeBonus?{kind:'modifier',handler:'equipmentCharge',target:'self',stat:'chargeBonus',operation:'percent',value:e.chargeBonus}:e.damageReduction||e.reductionBonus?{kind:'status',handler:'grantModifiers',target:'self',duration:e.duration,...(e.reductionBonus&&e.hook==='condition'?{equipmentThreshold:true}:{}),modifiers:[e.reductionBonus?{kind:'modifier',stat:'damageReductionBonus',operation:'add',value:e.reductionBonus}:{kind:'modifier',stat:'damageTaken',operation:'percent',value:-e.damageReduction}]}:e.attribute?{kind:'damage',handler:'hitDamage',target:'target',attribute:e.attribute,ratio:e.ratio}:{kind:'status',handler:'grantStatus',target:e.target??'self',status:e.status,duration:e.duration};
    const skillId='equipment:'+item.id,rule={id:e.id,hook:e.hook??'battleEnter',scope:e.scope,when:e.when,...(e.condition?{condition:e.condition}:{}),trigger:e.tigerWatch?{every:e.tigerWatch.period,resetAfter:0,tigerWatch:e.tigerWatch}:e.reflectControl?{once:'battle',reflectControl:true}:e.dragonRage?{dragonRage:e.dragonRage}:e.rescueLamp?{once:'sortie',rescueLamp:e.rescueLamp}:e.phoenixRevive?{once:'sortie',phoenixRevive:true}:e.dragonMight?{once:'sortie',dragonMight:e.dragonMight}:e.splashBurn?{every:e.period,resetAfter:0,fireSplash:e.splashBurn}:e.armorWard?{armorWard:e.armorWard}:e.armorDevour?{armorDevour:e.armorDevour}:e.marchPreparation?{once:'sortie',marchPreparation:e.marchPreparation,marchSeconds:e.marchSeconds}:e.nightStealth?{}:e.nightRaid?{once:'sortie',opensWindow:8}:e.fireSpread?{on:'hit',fireSpread:true}:e.bladeOpening?{on:'hit',bladeOpening:true}:e.bladeShadow?{on:'hit'}:e.bladeSeal?{on:'hit',bladeSeal:true}:e.battleCharge?{battleCharge:true,every:e.period}:e.battleFury?{battleFury:true}:e.siegeStatus?{}:e.burnExtension?{on:'hit',once:'battle'}:e.criticalMoraleLoss?{on:'hit',critical:true}:e.campHealRatio||e.battleCriticalDamage?{}:e.period?{every:e.period,resetAfter:0,...(e.onEntry?{onEntry:true}:{})}:{once:'sortie'},effects:e.tigerWatch?[effect,{kind:'status',handler:'grantStatus',target:'target',status:'tigerMark',duration:Number.MAX_SAFE_INTEGER,pendingHit:true}]:e.reflectControl?[effect,...['cowardice','vulnerable','weakness','confusion','panic','disarm'].map(status=>({kind:'status',handler:'grantStatus',target:'target',status,duration:Number.MAX_SAFE_INTEGER,pendingHit:true}))]:e.dragonMight?[effect,{kind:'status',handler:'grantModifiers',target:'self',duration:e.dragonMight.duration,modifiers:[{kind:'modifier',stat:'damageDealt',operation:'percent',value:e.dragonMight.damage}],pendingHit:true},{kind:'status',handler:'grantStatus',target:'target',status:'cowardice',duration:e.dragonMight.duration,pendingHit:true}]:e.splashBurn?[effect,{kind:'status',handler:'grantStatus',target:'target',status:'burn',duration:e.splashBurn.duration,pendingHit:true}]:e.rescueLamp?[effect,{
        kind:'status',handler:'grantModifiers',target:'self',name:'续命·格挡',duration:e.rescueLamp.blockDuration,
        modifiers:[{kind:'modifier',stat:'blockChance',operation:'add',value:e.rescueLamp.blockChance,hooks:['damage']}]
      }]:e.phoenixRevive?[effect,{
        kind:'status',handler:'grantModifiers',target:'self',name:'涅槃',duration:e.phoenixRevive.duration,
        modifiers:[
          {kind:'modifier',stat:'damageDealt',operation:'percent',value:e.phoenixRevive.damageBonus,hooks:['damage','skillDamage']},
          {kind:'modifier',stat:'missChance',operation:'add',value:e.phoenixRevive.missChance,hooks:['damage']}
        ]
      }]:e.armorWard?[effect,{kind:'status',handler:'grantModifiers',target:'self',duration:e.armorWard.duration,modifiers:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-e.armorWard.reduction}]}]:e.nightRaid?[effect,{kind:'status',handler:'grantStatus',target:'target',status:'panic',duration:10,pendingHit:true}]:e.fireSpread?[effect,{kind:'status',handler:'grantStatus',target:'target',status:'burn',duration:3,pendingHit:true}]:[effect]};
    return {skillId,ruleId:e.id,equipmentId:item.id,source:'equipment',rule,def:{id:skillId,rules:[rule]}};
  }));}
  function injuryProtection(hero,catalogue){return Math.min(1,equipped(hero,catalogue).reduce((sum,item)=>sum+activeBranch(hero,item).injuryProtection,0));}
  function cooldownReduction(hero,skillId,catalogue){return equipped(hero,catalogue).flatMap(item=>activeBranch(hero,item).cooldowns).filter(c=>c.skillId===skillId).reduce((sum,c)=>sum+c.seconds,0);}
  function departure(hero,catalogue){return equipped(hero,catalogue).map(item=>activeBranch(hero,item).departure).reduce((out,row)=>{for(const [key,value] of Object.entries(row))out[key]=(out[key]??0)+value;return out;},{});}
  // Numeric enhancement is an additive adjustment to one configured effect, never a global stat.
  function enhanceEffect(hero,skillId,ruleId,effectIndex,effect,catalogue){
    const deltas=Object.create(null);
    for(const item of equipped(hero,catalogue))for(const e of activeBranch(hero,item).enhancements)if(e.skillId===skillId&&e.ruleId===ruleId&&e.effectIndex===effectIndex){const field=e.field??'value';deltas[field]=(deltas[field]??0)+e.value;}
    const fields=Object.keys(deltas);if(!fields.length)return effect;
    const result={...effect};for(const field of fields){if(field==='scaleMax'){if(!Number.isFinite(result.scale?.max))throw Error('技能效果数值无效');result.scale={...result.scale,max:result.scale.max+deltas[field]};if(result.scale.max<result.scale.min||result.scale.max>1)throw Error('技能上限增强无效');continue;}if(!Number.isFinite(result[field]))throw Error('技能效果数值无效');result[field]+=deltas[field];if(field==='ratio'&&(result[field]<=0||result[field]>10)||field==='commanderHitDamageRatio'&&(result[field]<=0||result[field]>1))throw Error('技能比例增强无效');}
    return result;
  }
  // Only instantaneous modifiers use the common collection path; stateful skills require lifecycle support.
  const safeHooks=new Set(['production','damage','capacity','repair','morale','movement','siege','loss','skillDamage','casualty','recovery','campSupply','dispatchCost']);
  // First-contact equipment effects reuse the existing event runtime; other event types remain rejected.
  const eventStatuses=new Set(['inspired','intercept','resolve']);
  function safeEventRule(rule){
    const trigger=rule.trigger,e=rule.effects?.[0];
    return rule.hook==='battleEnter'&&trigger?.once==='sortie'&&Object.keys(trigger).every(k=>k==='once'||k==='consume')&&(trigger.consume===undefined||trigger.consume==='eligible')&&rule.when?.unitKind?.length===1&&rule.when.unitKind[0]==='army'&&rule.effects.length===1&&e.kind==='status'&&e.handler==='grantStatus'&&e.target==='self'&&eventStatuses.has(e.status)&&Number.isFinite(e.duration)&&e.duration>0&&!e.tether&&!e.until&&e.removeBelowTroops===undefined&&e.durationMode===undefined;
  }
  function validateRuntimeCatalogue(catalogue,registry){
    for(const item of Object.values(catalogue.byId)){
      for(const branch of [item,...exclusiveBranches(item)]){
        for(const id of branch.skills){const def=registry.byId[id];if(def.cooldown||def.maxUses!==undefined||def.sortieUses!==undefined||def.rules.some(r=>!safeEventRule(r)&&(!safeHooks.has(r.hook)||r.trigger||r.effects.some(e=>e.kind!=='modifier'))))throw Error('装备技能类型尚未接入战局');}
        for(const e of branch.enhancements){const def=registry.byId[e.skillId];if(!def&&e.optional)continue;const rule=def?.rules.find(r=>r.id===e.ruleId),effect=rule?.effects[e.effectIndex],ratio=e.field==='ratio'&&rule?.hook==='cast'&&effect?.kind==='damage'&&effect.handler==='castStrike',hitRatio=e.field==='commanderHitDamageRatio'&&rule?.hook==='condition'&&effect?.handler==='battlePackage',scaleMax=e.field==='scaleMax'&&rule?.hook==='damage'&&effect?.kind==='modifier'&&effect.scale?.field==='mightGap',aura=(e.field===undefined||e.field==='value')&&rule?.hook==='aura'&&effect?.kind==='modifier'&&effect.handler==='battleReduction'&&effect.stat==='damageTaken';if(!rule||!effect||!ratio&&!hitRatio&&!aura&&!scaleMax&&(!(safeHooks.has(rule.hook)||rule.hook==='attributes'&&effect.stat==='mightAttack')||effect.kind!=='modifier')||e.field==='ratio'&&!ratio||e.field==='scaleMax'&&!scaleMax||e.field==='commanderHitDamageRatio'&&!hitRatio)throw Error('装备技能增强类型尚未接入战局');}
      }
    }
  }
  const api=Object.freeze({slots,attributes,createCatalogue,validateRuntimeCatalogue,validateSlots,initialInventory,validateInventory,equip,aggregateAttributes,grantedSkills,enhanceEffect,injuryProtection,modifiers,events,cooldownReduction,departure});
  if(typeof module!=='undefined')module.exports=api;
  root.Equipment=api;
})(typeof globalThis!=='undefined'?globalThis:this);
