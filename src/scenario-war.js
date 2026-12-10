(function(root){
  'use strict';
  const W=typeof module!=='undefined'?require('./world-map.js'):root.WorldMap;
  const M=typeof module!=='undefined'?require('./engine-map.js'):root.EngineMap;
  const S184=typeof module!=='undefined'?require('./scenario-184.js'):root.Scenario184;
  const H=typeof module!=='undefined'?require('./heroes.js'):root.HeroCatalogue;
  const E=typeof module!=='undefined'?require('./engine.js'):root.GameEngine;
  const units=E.unitCatalogue;
  const runtimeUnits=units.persisted.filter(x=>x.runtimeReady);
  const heroExpansionBatches=[
    ['huangfusong','zhujun','luzhi','zumao','zhangyan','baoxin','caochun','chendao','huojun','dengzhi','caozhang','liufeng','mengda','menghuo','zhurong','gongsundu','gongsunkang','diaochan','xiahouba','zhugeke','yanghu'],
    ['caoshuang','xiahouxuan','wangji','guanqiujian','zhugedan','heyan','qiaozhou','huoyi','zongyu','dongjue','simafu','huanfan','wangchang','xumiao','xinxianying','fanjian','huangchong','zhangshao','liuyin','mazhong'],
    ['s_jiangwei'],
    ['s_lvbu'],
    ['s_chengong'],
    ['s_cao'],
    ['s_yuanshao'],
    ['s_zhang'],
    ['s_lumeng']
  ];
  // 旧档缺的必须正好是最近若干整批扩充武将；缺失形状对不上时不迁移，交给 validate 拒绝。
  function heroExpansionIds(savedIds){
    for(let k=0;k<heroExpansionBatches.length;k++){
      const missing=new Set(heroExpansionBatches.slice(k).flat());
      if(missing.size!==H.heroes.length-savedIds.size||[...missing].some(id=>savedIds.has(id)))continue;
      if(H.heroes.some(h=>!savedIds.has(h.id)&&!missing.has(h.id)))continue;
      return missing;
    }
    return null;
  }
  const selectableUnits=new Set(['ordinary',...units.configurable.map(x=>x.id),...runtimeUnits.map(x=>x.id)]);
  function composition(troops,input='ordinary'){
    if(typeof input==='string')input={[input]:troops};
    if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(id=>!selectableUnits.has(id)))return null;
    const out=Object.fromEntries([...selectableUnits].map(id=>[id,Number(input[id]??0)]));
    if(Object.values(out).some(n=>!Number.isFinite(n)||n<0||!Number.isInteger(n)))return null;
    const specialized=[...selectableUnits].filter(id=>id!=='ordinary').reduce((sum,id)=>sum+out[id],0);
    if(!Object.hasOwn(input,'ordinary'))out.ordinary=troops-specialized;
    return Math.abs(Object.values(out).reduce((a,b)=>a+b,0)-troops)<1e-6&&out.ordinary>=0?out:null;
  }

  function createApi(S,{legacy=false}={}){
    // 地图剧本（九伐中原）的势力键是引擎 id（wei／shu），展示名只在 factionName 转换一次；
    // 全国剧本沿用势力名作为键。除创建与校验分支外，两条线路共用同一套投影与操作。
    const mapId=typeof S.mapId==='string'&&S.mapId!=='world'?S.mapId:null,map=mapId?M.get(mapId):null,isMap=!!map;
    const factionKey=f=>isMap?f.id:f.name;
    const loyalist={id:"jiufa-loyalist",name:"保皇军",color:"#895639",ink:"#fff2d8"};
    const factionInfo=owner=>isMap&&owner===loyalist.id?loyalist:S.factions.find(f=>factionKey(f)===owner)||null;
    const factionName=owner=>factionInfo(owner)?.name??owner;
    const factions=S.factions.map(factionKey),byId=id=>isMap?map.byId[id]:W.byId[id],label=S.shortTitle||'黄巾';
    const legacyHero=(s,id)=>s.roster.heroes.find(h=>h.id===id);
    const city=(s,id)=>E.city(s.war,id);
    const allies=(s,a,b)=>E.allied(s.war,a,b);
    const ownedHeroes=(s,owner,id)=>s.war.heroes.filter(h=>h.owner===owner&&(id===undefined||h.city===id&&!h.army&&!h.transfer&&!h.retreat));
    const route=(s,from,to,owner)=>E.armyRoute(s.war,from,to,owner);
    const cap=(c,s)=>E.cityCapacity(c,s?.war),recruitCap=c=>E.cityRecruitLimit(c),grainCap=(c,s)=>E.cityGrainCapacity(c,s?.war),moneyCap=(c,s)=>E.cityMoneyCapacity(c,s?.war);
    const troopLimit=(id,s)=>E.troopLimit(s.war,id);
    const armyComposition=a=>Object.fromEntries([['ordinary',Math.max(0,a.troops-units.persisted.reduce((n,u)=>n+(a[u.countField]??0),0))],...units.configurable.map(u=>[u.id,a[u.countField]??0]),...runtimeUnits.map(u=>[u.id,a[u.countField]??0])]);
    // Read-only UI projection. The saved army remains the main engine's object.
    function armies(s){return s.war.armies.filter(a=>E.isArmyVisible(s.war,a,s.player)).map(a=>({...a,owner:a.jiufaCoupWave===undefined?a.owner:loyalist.id,heroId:a.hero,deputyId:a.deputies[0]??null,composition:armyComposition(a),route:[a.from,a.to,...(E.armyDestination(a)!==a.to?[E.armyDestination(a)]:[])],leg:0,phase:a.camped?'camp':a.withdrawal||a.overflowReturn||a.march?.returning?'return':a.fieldTarget?'field':a.progress>=1?'siege':'march'}));}
    function cityRates(s,id){const c=city(s,id),w=s.war,underSiege=w.armies.some(a=>a.troops>0&&a.to===id&&a.progress>=1&&!a.fieldTarget&&!E.allied(w,a.owner,c.owner));
      return {troops:E.recruitmentRate(w,c),grain:E.grainProduction(w,c),money:E.moneyProduction(w,c),durability:underSiege||c.durability>=E.cityMaxDurability(c,w)?0:E.wallRepairRate(w,c),support:E.publicSupportRate(w,c),underSiege,recoveryRemaining:Math.max(0,c.recoveryUntil-w.time),governorId:c.governor,governorPolitics:E.economicPolitics(w,c).politics};
    }
    function create(player,roster){
      const observer=player===null;if(!observer&&!factions.includes(player))throw Error('剧本势力无效');
      if(isMap)return {player,...(S.id==='jiufa-253'?{openingEventAcknowledged:false,eventDialogAcknowledged:[]}:{}),war:E.createMapGame({mapId,player,observer,targetBias:S.targetBias})};
      roster=roster||E.createScenarioRoster(S);
      const cities=W.sites.map(site=>({id:site.id,owner:site.kind==='pass'?(S.passOwners[site.id]??null):(roster.cities.find(c=>c.id===site.id)?.owner??null),...(S.initialResources[site.id]??S.neutralResources[site.size])}));
      const factionDefinitions=Object.fromEntries(S.factions.map(f=>[f.name,{name:f.name,leader:f.name,color:f.color}]));
      const factionTechnologyProfiles=Object.fromEntries(S.factions.filter(f=>f.technologyProfile).map(f=>[f.name,f.technologyProfile]));
      const war=E.createWorldGame({player,factionDefinitions,roster,cities,factionTechnologyProfiles,observer,targetBias:S.targetBias});
      return {player,war};
    }
    function migrate(s){
      validateLegacy(s);const old=s.war,next=create(s.player,s.roster),w=next.war;
      for(const c of old.cities)Object.assign(E.city(w,c.id),c);
      w.time=s.roster.time;w.rngState=old.rngState;w.nextArmy=old.nextArmy;w.aiClock=old.aiClock;w.battleClock=old.battleClock;w.ended=old.ended;w.winner=old.ended?(old.winner===s.player?'unification':'defeat'):null;
      for(const c of w.cities)if(c.governor&&!E.canGovern(w.heroes.find(h=>h.id===c.governor)))c.governor=null;
      w.logs=old.logs.map(l=>({time:l.time,text:l.message}));
      for(const f of E.aiFactions(w))w.allianceReadyAt[f]=old.allianceReadyAt[s.player]??0;
      w.armies=old.armies.map(a=>({id:'a'+a.id,owner:a.owner,from:a.route[a.leg],to:a.route[a.leg+1],progress:a.progress,troops:a.troops,hero:a.heroId,deputies:a.deputyId?[a.deputyId]:[],morale:a.morale,moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,veterans:0,elites:0,woundedVeterans:0,woundedElites:0,...Object.fromEntries([...units.configurable,...runtimeUnits].flatMap(u=>[[u.countField,a.composition[u.id]??0],[u.woundedField,0]])),camped:false,campClock:0,overflowReturn:false,fighting:a.phase==='field'||a.phase==='siege',...(a.phase==='field'?{fieldTarget:'a'+a.fieldWith,fieldJoinedAt:w.time}:{}),march:{origin:a.route[0],destination:a.route.at(-1),via:null,...(a.phase==='return'?{returning:true}:{})}}));
      for(const h of w.heroes)if(h.owner){const at=old.positions[h.id];h.city=typeof at==='string'?at:null;h.army=typeof at==='number'?'a'+at:null;}
      E.validate(w);s.war=w;delete s.roster;return s;
    }
    function migrateExpandedHeroes(w,player){
      if(!Array.isArray(w.heroes))return w;
      const savedIds=new Set(w.heroes.map(h=>h.id));
      if(savedIds.size!==w.heroes.length)return w;
      const expansion=heroExpansionIds(savedIds);if(!expansion)return w;
      const roster=E.createScenarioRoster(S,undefined,{},w.rngState);
      const reference=create(player,roster).war,candidate=structuredClone(w);
      for(const original of reference.heroes.filter(h=>expansion.has(h.id))){
        const h=structuredClone(original);
        if(h.arrival.status==='pending'&&h.arrival.availableAt<=candidate.time){h.arrival.status='available';h.city=h.arrival.city;}
        if(h.owner&&h.city&&candidate.cities.find(c=>c.id===h.city)?.owner!==h.owner)h.city=null;
        candidate.heroes.push(h);
      }
      if(candidate.skillRuntime&&typeof candidate.skillRuntime==='object'&&!Array.isArray(candidate.skillRuntime))for(const [key,value] of Object.entries(reference.skillRuntime))if(expansion.has(key.split(':')[0])&&!Object.hasOwn(candidate.skillRuntime,key))candidate.skillRuntime[key]=structuredClone(value);
      E.validate(candidate);
      return candidate;
    }
    // 234年10月开局在位的魏帝是曹叡（226—239），旧九伐档的名册里是239年才即位的曹芳。
    // 名册只有这一处形状差：整条换上曹叡的武将记录，位置随曹芳，君主、内政官、军队主副将、
    // AI招募目标、出兵禁令与技能运行时里的引用一并改；已含曹叡或缺曹芳的存档原样返回，重复读档幂等。
    function migrateJiufaRuler(w,player){
      if(S.id!=='jiufa-253'||!Array.isArray(w.heroes)||w.scenario!=='map')return w;
      const old=w.heroes.find(h=>h.id==='caofang');
      if(!old||w.heroes.some(h=>h.id==='caorui'))return w;
      const source=create(player).war.heroes.find(h=>h.id==='caorui');
      if(!source)return w;
      const candidate=structuredClone(w),target=candidate.heroes.find(h=>h.id==='caofang');
      const replacement=structuredClone(source);
      Object.assign(replacement,{owner:old.owner,city:old.city,army:old.army,transfer:structuredClone(old.transfer??null),injuryRemaining:old.injuryRemaining,arrival:structuredClone(old.arrival??replacement.arrival)});
      candidate.heroes[candidate.heroes.indexOf(target)]=replacement;
      for(const c of candidate.cities)if(c.governor==='caofang')c.governor='caorui';
      for(const a of candidate.armies){if(a.hero==='caofang')a.hero='caorui';if(Array.isArray(a.deputies))a.deputies=a.deputies.map(d=>d==='caofang'?'caorui':d);}
      for(const f of Object.keys(candidate.rulers?.leaders??{}))if(candidate.rulers.leaders[f]==='caofang')candidate.rulers.leaders[f]='caorui';
      for(const [owner,row] of Object.entries(candidate.aiRecruitLastTarget??{}))if(row?.heroId==='caofang')delete candidate.aiRecruitLastTarget[owner];
      if(Array.isArray(candidate.dispatchBans))candidate.dispatchBans=candidate.dispatchBans.filter(b=>b.source!=='caofang');
      for(const k of Object.keys(candidate.skillRuntime??{}))if(k.split(':')[0]==='caofang')delete candidate.skillRuntime[k];
      E.validate(candidate);return candidate;
    }
    function validate(s){
      if(!s||!(factions.includes(s.player)||s.player===null&&s.war?.observer)||!s.war)throw Error(`${label}战局格式无效`);
      if(s.openingEventAcknowledged!==undefined&&(S.id!=='jiufa-253'||typeof s.openingEventAcknowledged!=='boolean'))throw Error('开局事件确认记录无效');
      // 功业记事窗的确认按功业id记数组，一条功业只弹一次；只接受本剧本携带，旧档的退兵单值布尔就地迁移。
      if(s.retreatEventAcknowledged!==undefined){
        if(S.id!=='jiufa-253'||typeof s.retreatEventAcknowledged!=='boolean')throw Error('功业记事确认记录无效');
        if(s.retreatEventAcknowledged)s.eventDialogAcknowledged=[...new Set([...(Array.isArray(s.eventDialogAcknowledged)?s.eventDialogAcknowledged:[]),'jf_zouzhongda'])];
        delete s.retreatEventAcknowledged;
      }
      if(s.eventDialogAcknowledged!==undefined&&(S.id!=='jiufa-253'||!Array.isArray(s.eventDialogAcknowledged)||!s.eventDialogAcknowledged.every(id=>typeof id==='string'&&id)||new Set(s.eventDialogAcknowledged).size!==s.eventDialogAcknowledged.length))throw Error('功业记事确认记录无效');
      if(isMap){
        if(S.id==='jiufa-253'&&s.war.scenario==='map'&&s.war.mapId===map.id)s.war=migrateJiufaRuler(s.war,s.player);
        if(S.id==='jiufa-253'&&s.war.scenario==='map'&&s.war.mapId===map.id){
          s.war.factionTechnologyProfiles??={};
          if(s.war.factionTechnologyProfiles.wei===undefined)s.war.factionTechnologyProfiles.wei='jiufaWei';
        }
        // 沿用原存储键与名册；旧九伐档只迁移纪年（253/1 与 234/1 两代开局都归到剧本现值），不重建战局或补发开局奖励。
        if(S.id==='jiufa-253'&&S.year===234&&s.war.scenario==='map'&&s.war.mapId===map.id&&(s.war.startYear===253||s.war.startMonth===1)){
          E.validate(s.war);
          const year=E.calendarDate(s.war.time,S.year,S.month).year;
          s.war.startYear=S.year;
          s.war.startMonth=S.month;
          for(const h of s.war.heroes)if(h.skillYears)for(const id of Object.keys(h.skillYears))h.skillYears[id]=Math.min(h.skillYears[id],year);
        }
        // 地图战局只认自己的地图标识与名册月份；全国存档换到本键会在这里被拒绝。
        if(s.war.scenario!=='map'||s.war.mapId!==map.id||s.war.player!==s.player||!!s.war.observer!==(s.player===null)||s.war.startYear!==S.year||s.war.startMonth!==map.rosterDefinition.month||s.war.factions?.length!==factions.length||s.war.factions.some(f=>!factions.includes(f)))throw Error(`${label}战局配置无效`);
        E.validate(s.war);return s;
      }
      if(s.war.version===1){if(!legacy)throw Error(`${label}战局格式无效`);return migrate(s);}
      if(s.war.scenario!=='world'||s.war.player!==s.player||!!s.war.observer!==(s.player===null)||s.war.startYear!==S.year||s.war.startMonth!==S.month||s.war.factions?.length!==factions.length||s.war.factions.some(f=>!factions.includes(f)))throw Error(`${label}战局配置无效`);
      s.war.factionTechnologyProfiles??={};for(const f of S.factions)if(f.technologyProfile)s.war.factionTechnologyProfiles[f.name]=f.technologyProfile;
      s.war=migrateExpandedHeroes(s.war,s.player);
      E.validate(s.war);return s;
    }
    function quote(s,owner,from,to,troops,heroId=null,deputyId=null,input='ordinary',councils=[]){
      const w=s.war,c=city(s,from),path=E.armyRoute(w,from,to,owner,{owner,hero:heroId,deputies:deputyId?[deputyId]:[],troops});
      if(w.ended||!factions.includes(owner)||c?.owner!==owner||!path||!E.canDispatchTo(w,owner,city(s,to).owner))return {ok:false,reason:'道路不通或当前不能出兵'};
      if(!Number.isInteger(troops)||troops<30||troops>Math.floor(c.troops*.9)||troops>E.troopLimit(w,heroId))return {ok:false,reason:'出兵人数超限'};
      const mix=composition(troops,input);if(!mix)return {ok:false,reason:'兵种编成无效'};
      const attachments=Object.fromEntries([...units.configurable,...runtimeUnits].map(u=>[u.id,mix[u.id]??0]));
      const q=E.previewExpedition(w,from,(troops+1e-7)/c.troops,heroId,attachments,deputyId?[deputyId]:[],councils,to);
      if(!q.ok)return {...q,reason:({hero:'武将不可出征',grain:q.expeditionDistance?.grainIncrease>0?`本城粮草不足，远征需 ${q.cost} 粮`:q.roadGrainFactor>1?`本城粮草不足，本次出征需 ${q.cost} 粮`:'本城粮草不足',route:'道路不通',money:'势力金钱不足',composition:'兵种编成或解锁条件不符',council:'军议配置无效'})[q.reason]??'无法出兵'};
      const a={owner,hero:heroId,deputies:deputyId?[deputyId]:[],troops,...attachments};
      return {...q,grain:q.cost,money:q.moneyCost,composition:mix,route:path,attachments,time:path.slice(1).reduce((n,id,i)=>n+E.armyTravelTime(w,{...a,from:path[i],to:id}),0)};
    }
    function dispatch(s,owner,from,to,troops,heroId=null,deputyId=null,input='ordinary',councils=[]){
      const q=quote(s,owner,from,to,troops,heroId,deputyId,input,councils);if(!q.ok)return q;
      const id='a'+s.war.nextArmy;
      return E.send(s.war,from,to,(troops+1e-7)/city(s,from).troops,heroId,deputyId?[deputyId]:[],q.attachments,false,councils)?{ok:true,id,time:q.time,...(q.expeditionDistance?{grain:q.grain,expeditionDistance:q.expeditionDistance}:{}),...(q.roadGrainFactor>1?{grain:q.grain,roadGrainFactor:q.roadGrainFactor}:{})}:{ok:false,reason:'出兵条件已改变'};
    }
    const supplyQuote=(s,owner,from,to,grain,money,troops=0)=>owner===s.player?E.quoteSupplyTransport(s.war,owner,from,to,grain,money,troops):{ok:false,reason:'route'};
    const supplyDispatch=(s,owner,from,to,grain,money,troops=0)=>owner===s.player?E.dispatchSupplyTransport(s.war,owner,from,to,grain,money,troops):{ok:false,reason:'route'};
    const supplyPolicy=s=>E.playerSupplyPolicy(s.war);
    const setSupplyPolicy=(s,policy)=>{if(s.player===null)throw Error('观察者不可配置自动补给');return E.setPlayerSupplyPolicy(s.war,policy);};
    function supplyTransports(s){return (s.war.supplyTransports||[]).filter(t=>s.player===null||t.owner===s.player).map(t=>({...t,...E.supplyTransportPosition(t)}));}
    const governor=(s,owner,id,heroId)=>owner===s.player&&E.appointGovernor(s.war,id,heroId);
    const recruitQuote=(s,owner,id,envoyId)=>owner===s.player?E.recruitQuote(s.war,id,s.war.heroes.find(h=>h.id===id)?.city,envoyId):{ok:false,reason:'invalid',chance:0};
    const recruit=(s,owner,id,envoyId)=>owner===s.player?E.attemptRecruit(s.war,id,s.war.heroes.find(h=>h.id===id)?.city,envoyId):{ok:false,reason:'invalid',success:false,chance:0};
    const recruitable=(s,id)=>s.war.heroes.filter(h=>!h.owner&&h.arrival?.status==='available'&&h.city===id&&city(s,id)?.owner===s.player);
    const treaty=(s,owner,target,envoyId)=>owner===s.player?E.alliance(s.war,target,envoyId??E.allianceEnvoys(s.war).sort((a,b)=>b.intelligence-a.intelligence)[0]?.id):{ok:false,reason:'invalid'};
    function tick(s,dt){if(!Number.isFinite(dt)||dt<0||dt>10000)throw Error('推进时间无效');const pending=new Set(s.war.heroes.filter(h=>h.arrival?.status==='pending').map(h=>h.id));E.tick(s.war,dt);return s.war.heroes.filter(h=>pending.has(h.id)&&h.arrival.status==='available').map(h=>h.id);}
    function validateLegacy(s){
      if(!s||!factions.includes(s.player)||!s.war||s.war.version!==1||s.roster?.scenarioId!==S.id)throw Error(`${label}战局格式无效`);
      E.validateScenarioRoster(s.roster);
      const w=s.war;
      if(!Array.isArray(w.cities)||w.cities.length!==W.sites.length||new Set(w.cities.map(c=>c.id)).size!==W.sites.length||!Array.isArray(w.armies)||!Number.isSafeInteger(w.nextArmy)||w.nextArmy<1||!Number.isFinite(w.aiClock)||w.aiClock<0||w.aiClock>=9||!Number.isFinite(w.battleClock)||w.battleClock<0||w.battleClock>=1||!Number.isInteger(w.rngState)||w.rngState<1||w.rngState>4294967295||typeof w.ended!=='boolean'||(w.winner!==null&&!factions.includes(w.winner))||!Array.isArray(w.logs)||!w.allianceReadyAt||factions.some(f=>!Number.isFinite(w.allianceReadyAt[f])||w.allianceReadyAt[f]<0))throw Error(`${label}战局状态无效`);
      const finite=n=>Number.isFinite(n)&&n>=0;
      for(const c of w.cities){
        const site=byId(c.id);
        if(!site||c.owner!==null&&!factions.includes(c.owner)||!finite(c.troops)||!finite(c.grain)||!finite(c.money)||!finite(c.durability)||c.durability>site.maxDurability||!finite(c.morale)||c.morale>110||!finite(c.recoveryUntil)||c.governor!==null&&(!H.byId[c.governor]||site.kind==='pass'||w.positions[c.governor]!==c.id||legacyHero(s,c.governor)?.owner!==c.owner))throw Error(`${label}城市状态无效`);
        if(site.kind==='city'&&s.roster.cities.find(x=>x.id===c.id)?.owner!==c.owner)throw Error(`${label}城市归属不同步`);
      }
      if(!w.positions||typeof w.positions!=='object'||Array.isArray(w.positions))throw Error(`${label}武将位置无效`);
      for(const h of s.roster.heroes.filter(h=>h.owner)){
        if(!Object.hasOwn(w.positions,h.id))throw Error(`${label}武将位置缺失`);
        const at=w.positions[h.id];
        if(at!==null&&!w.cities.some(c=>c.id===at&&c.owner===h.owner)&&!w.armies.some(a=>a.id===at&&a.owner===h.owner&&[a.heroId,a.deputyId].includes(h.id)))throw Error(`${label}武将位置无效`);
      }
      if(Object.keys(w.positions).some(id=>!legacyHero(s,id)?.owner))throw Error(`${label}多余武将位置`);
      if(new Set(w.armies.map(a=>a.id)).size!==w.armies.length)throw Error(`${label}军队重复`);
      for(const a of w.armies){
        if(a.composition===undefined){a.composition=composition(a.troops,a.unitId??'ordinary');delete a.unitId;}
        const total=a.composition&&Object.values(a.composition).reduce((sum,n)=>sum+n,0);
        if(!a.composition||Object.keys(a.composition).some(id=>!selectableUnits.has(id))||Object.values(a.composition).some(n=>!finite(n))||Math.abs(total-a.troops)>1e-6||!Number.isSafeInteger(a.id)||a.id<1||a.id>=w.nextArmy||!factions.includes(a.owner)||!finite(a.troops)||a.troops<=0||!finite(a.morale)||a.morale>110||!Array.isArray(a.route)||a.route.length<2||a.route.some((id,i)=>!byId(id)||(i>0&&!W.travel(id,a.route[i-1])))||!Number.isInteger(a.leg)||a.leg<0||a.leg>=a.route.length-1||!finite(a.progress)||a.progress>1||!['march','siege','return','field'].includes(a.phase)||a.phase==='field'&&(!Number.isSafeInteger(a.fieldWith)||!w.armies.some(other=>other.id===a.fieldWith&&other.fieldWith===a.id&&other.phase==='field'))||a.heroId!==null&&(!legacyHero(s,a.heroId)||w.positions[a.heroId]!==a.id)||a.deputyId!==null&&(!legacyHero(s,a.deputyId)||w.positions[a.deputyId]!==a.id||a.deputyId===a.heroId))throw Error(`${label}军队状态无效`);
      }
      return s;
    }

    return {create,validate,city,cityRates,ownedHeroes,allies,route,quote,dispatch,supplyQuote,supplyDispatch,supplyTransports,supplyPolicy,setSupplyPolicy,governor,recruitQuote,recruit,recruitable,treaty,tick,cap,recruitCap,grainCap,moneyCap,troopLimit,armies,armyComposition,
      isMap,mapId,site:byId,factionId:factionKey,factionInfo,factionName,factionList:S.factions.map(f=>({...f,key:factionKey(f)}))};
  }

  const api=createApi(S184,{legacy:true}),cache=new WeakMap([[S184,api]]);
  api.forScenario=def=>{
    if(!def||typeof def!=='object'||typeof def.id!=='string'||!Array.isArray(def.factions))throw Error('剧本配置无效');
    let found=cache.get(def);if(!found){found=createApi(def);cache.set(def,found);}return found;
  };
  if(typeof module!=='undefined')module.exports=api;root.ScenarioWar=api;
})(typeof globalThis!=='undefined'?globalThis:this);
