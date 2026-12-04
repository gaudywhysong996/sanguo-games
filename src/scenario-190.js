(function(root){
  'use strict';
  const appearances=typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances;
  const factionNames=['董卓','袁绍','曹操','马腾','韩馥','刘备','刘岱','孔融','陶谦','袁术','孙坚','刘表','刘焉','张鲁','公孙瓒','公孙度','士燮'];
  // The 190/1 appearance workbook lists Tian Chou under Liu Yu, but Liu Yu is not in
  // the 237-officer catalogue. Keep Tian Chou's location and make him a free officer.
  const heroOverrides=Object.freeze({tianchou:Object.freeze({assignment:'蓟(野)'})});
  const heroes=appearances.buildRoster({year:190,month:1,factions:factionNames,overrides:heroOverrides});
  // Faction membership and appearance states come from the 190/1 workbook snapshot.
  // City ownership is scenario setup: the workbook records factions, not their seats.
  const territories=[
    ['董卓','#6e7d88',['luoyang','changan','tianshui','anding']],
    ['袁绍','#9c4c52',['nanpi']],
    ['曹操','#566f9d',['chenliu']],
    ['马腾','#9a7134',['wuwei']],
    ['韩馥','#84745a',['ye']],
    ['刘备','#4f7a5a',['pingyuan']],
    ['刘岱','#7a6a98',['puyang']],
    ['孔融','#4f7f8f',['beihai']],
    ['陶谦','#a8823f',['xiapi','xiaopei','guangling']],
    ['袁术','#b58a3c',['wan','runan']],
    ['孙坚','#c34458',['changsha']],
    ['刘表','#6d8f6a',['xiangyang','jiangling','jiangxia','xinye']],
    ['刘焉','#5650a0',['chengdu','zitong','jiangzhou','yongan','jianning']],
    ['张鲁','#7d8f4f',['hanzhong']],
    ['公孙瓒','#db6b24',['beiping','ji']],
    ['公孙度','#47728a',['xiangping']],
    ['士燮','#8a5f7a',['jiaozhi','nanhai']]
  ];
  const passTerritories=Object.freeze({
    董卓:Object.freeze(['hulao','hangu','tongguan','wuguan']),
    刘焉:Object.freeze(['baishui','jiange','fushui','mianzhu']),
    张鲁:Object.freeze(['yangping'])
  });
  // Internal city garrisons; the workbook gives no city for affiliated officers at 190/1.
  const garrisons=Object.freeze(Object.fromEntries(Object.entries({
    luoyang:['dongzhuo','liru','wangyun','lvbu','huaxiong','lijue','guosi','zhangliao','xunyou'],
    changan:['huangfusong','zhujun','jiaxu','niufu'],
    tianshui:['zhangxiu','fanchou','huzhen'],
    anding:['gaoshun','songxian','weixu'],
    nanpi:['yuanshao','tianfeng','yanliang','wenchou','gaolan','quyi','shenpei','xuyou','yuantan','yuanxi','gaogan','guotu','fengji','chunyuqiong'],
    chenliu:['cao','xia','caoren','caohong','xiahouyuan','yuejin','lidian','chengong','caoxiu','caochun'],
    wuwei:['machao','pangde','mateng','hansui','yanxing','chenggongying','chengyi','liangxing','chengyin','mawan'],
    ye:['zhanghe','jushou','hanfu','xunchen','xinping','xinpi'],
    pingyuan:['liu','guan','zhang','tianyu','jianyong'],
    puyang:['yujin','liudai','baoxin'],
    beihai:['taishici','kongrong','wuanguo','sunshao'],
    xiapi:['taoqian','mizhu','chengui'],
    xiaopei:['caobao','zangba'],
    guangling:['chendeng','wanglang','mifang'],
    wan:['yuanshu'],
    runan:['jiling'],
    changsha:['zhou','sunce','sunjian','huanggai','chengpu','handang','zumao'],
    xiangyang:['liubiao','kuailiang','kuaiyue'],
    jiangling:['caimao','zhangyun'],
    jiangxia:['huangzu','liuqi'],
    xinye:['liupan'],
    chengdu:['liuyan','liuzhang'],
    zitong:['yanyan'],
    jiangzhou:['huangquan'],
    yongan:['liugui'],
    jianning:['wuyi'],
    hanzhong:['zhanglu','yanpu'],
    beiping:['gongsunzan','gongsunyue','gongsunxu','yangang'],
    ji:['tiankai','shanjing','gongsunfan'],
    xiangping:['gongsundu','gongsunkang'],
    jiaozhi:['shixie']
  }).map(([id,ids])=>[id,Object.freeze(ids)])));
  const initialHeroCities=Object.freeze(Object.fromEntries(Object.entries(garrisons).flatMap(([city,ids])=>ids.map(id=>[id,city]))));
  // Compressed game-balance values; the workbook roster is not a resource simulation.
  const initialResources=Object.freeze(Object.fromEntries([
    ['luoyang',1900,6800,5000],['changan',1700,6500,4200],
    ['tianshui',1000,4000,1500],['anding',700,2800,1000],
    ['hulao',800,3000,700],['hangu',600,2400,500],
    ['tongguan',800,3000,600],['wuguan',500,2000,400],
    ['nanpi',1400,5000,2600],['ye',1500,6000,2600],
    ['pingyuan',800,3000,900],['puyang',900,3500,1300],
    ['chenliu',1300,4800,2200],['beihai',900,3300,1300],
    ['xiapi',1300,5000,2100],['xiaopei',700,2600,800],
    ['guangling',700,2800,1000],['wan',1400,5200,2200],
    ['runan',900,3500,1400],['changsha',1100,4000,1500],
    ['xiangyang',1600,6000,2800],['jiangling',1300,5000,2100],
    ['jiangxia',800,3200,1200],['xinye',600,2400,800],
    ['chengdu',1800,6800,3200],['zitong',1000,4000,1300],
    ['jiangzhou',900,3600,1300],['yongan',600,2400,800],
    ['jianning',500,2000,600],['hanzhong',1000,4000,1600],
    ['beiping',1200,4200,1600],['ji',900,3200,1100],
    ['wuwei',1200,3800,1200],['xiangping',900,3200,1200],
    ['jiaozhi',600,2400,900],['nanhai',500,2000,900],
    ['baishui',500,2000,400],['jiange',700,2800,500],
    ['fushui',500,2000,400],['mianzhu',500,2000,400],
    ['yangping',600,2400,400]
  ].map(([id,troops,grain,money])=>[id,Object.freeze({troops,grain,money})])));
  const neutralResources=Object.freeze(Object.fromEntries(Object.entries({small:250,medium:300,large:350,pass:300}).map(([size,troops])=>[size,Object.freeze({troops,grain:0,money:0})])));
  const resourceNotes=Object.freeze({
    董卓:'挟天子据京畿，四城四关，兵力与钱粮居全国之首；须分守洛阳、长安与西凉通道。',
    袁绍:'渤海一城，武将与兵力集中；联盟中实力雄厚，但缺乏纵深。',
    曹操:'陈留为兖州要冲，兵力钱粮居中，须在联盟与四战之地间周旋。',
    马腾:'西凉边军骑兵充足，钱粮偏薄，依靠马超、庞德等将领。',
    韩馥:'冀州钱粮丰厚，邺城单城集中防守，人才以文官与张郃为主。',
    刘备:'平原小城，兵少粮薄，依靠关羽、张飞与联盟支援。',
    刘岱:'兖州东部据点，兵力有限，与曹操、袁绍相邻。',
    孔融:'北海一城，文治较好，太史慈为重要战力。',
    陶谦:'徐州三城，钱粮较足，但兵力分散于下邳、小沛、广陵。',
    袁术:'南阳与汝南两城，兵粮中等，联盟中与袁绍、刘表关系紧张。',
    孙坚:'长沙一城，江东猛将集中，钱粮有限但进攻能力强。',
    刘表:'荆州四城，钱粮充裕、纵深最大，兵力分散于襄阳、江陵、江夏、新野。',
    刘焉:'益州五城四关，地形封闭，钱粮充足，适合稳守发展。',
    张鲁:'汉中与阳平关，据点集中，依靠关隘防守。',
    公孙瓒:'北平与蓟两城，边军骑兵较强，南面与袁绍接壤。',
    公孙度:'辽东襄平孤城，远离中原，兵粮自足但扩张困难。',
    士燮:'交州两城，远离主战场，钱粮较少，适合远交自保。'
  });
  const leaderIds={董卓:'dongzhuo',袁绍:'yuanshao',曹操:'cao',马腾:'mateng',韩馥:'hanfu',刘备:'liu',刘岱:'liudai',孔融:'kongrong',陶谦:'taoqian',袁术:'yuanshu',孙坚:'sunjian',刘表:'liubiao',刘焉:'liuyan',张鲁:'zhanglu',公孙瓒:'gongsunzan',公孙度:'gongsundu',士燮:'shixie'};
  const technologyProfiles={董卓:'liangzhou',马腾:'xiliang',公孙瓒:'youzhou',刘焉:'liuyan',孙坚:'sunjian'};
  const factions=Object.freeze(territories.map(([name,color,cityIds])=>{const passIds=passTerritories[name]??Object.freeze([]);return Object.freeze({name,color,leaderId:leaderIds[name],technologyProfile:technologyProfiles[name]??null,cityIds:Object.freeze(cityIds),passIds,siteIds:Object.freeze([...cityIds,...passIds]),heroIds:Object.freeze(heroes.filter(h=>h.faction===name).map(h=>h.id))});}));
  const cityOwners=Object.freeze(Object.fromEntries(factions.flatMap(f=>f.cityIds.map(id=>[id,f.name]))));
  const passOwners=Object.freeze(Object.fromEntries(factions.flatMap(f=>f.passIds.map(id=>[id,f.name]))));
  const siteOwners=Object.freeze({...cityOwners,...passOwners});
  const coalition=factionNames.filter(name=>name!=='董卓');
  const pairKey=(a,b)=>[a,b].sort().join('|');
  const baseAffinities=Object.freeze(Object.fromEntries([
    [['刘焉','张鲁'],30],[['袁绍','袁术'],30],[['孙坚','刘表'],35],[['公孙瓒','袁绍'],40],
    [['刘表','袁术'],40],[['曹操','陶谦'],50],[['曹操','刘备'],55],[['刘备','袁术'],55],
    [['刘表','刘备'],55],[['刘岱','曹操'],60],[['刘岱','袁绍'],65],[['孔融','刘备'],70],
    [['刘焉','马腾'],55],[['公孙度','士燮'],55],[['孙坚','袁术'],60],[['刘备','公孙瓒'],85],
    [['曹操','袁绍'],80]
  ].map(([[a,b],value])=>[pairKey(a,b),value])));
  function baseAffinity(a,b){return baseAffinities[pairKey(a,b)]??(a===b?100:65);}
  function initialAffinity(from,to){
    if(from==='董卓')return pairKey(from,to)===pairKey('董卓','马腾')?30:20;
    if(to==='董卓')return pairKey(from,to)===pairKey('董卓','马腾')?35:15;
    return baseAffinity(from,to);
  }
  const affinityPairs=[];
  for(let i=0;i<factionNames.length;i++)for(let j=i+1;j<factionNames.length;j++)affinityPairs.push([factionNames[i],factionNames[j]]);
  const diplomacy=Object.freeze({initial:Object.freeze(affinityPairs.flatMap(([a,b])=>[
    Object.freeze({from:a,to:b,value:initialAffinity(a,b)}),Object.freeze({from:b,to:a,value:initialAffinity(b,a)})
  ]))});
  const initialAlliances=Object.freeze(coalition.flatMap((from,i)=>coalition.slice(i+1).map(to=>Object.freeze({from,to,duration:3600}))));
  function affinityReason(a,b){
    const key=pairKey(a,b),same=(x,y)=>key===pairKey(x,y);
    if(key.includes('董卓'))return '董卓挟天子把持朝政，关东诸侯对其好感极低；董卓也视诸侯为可胁迫的对手。';
    if(same('刘焉','张鲁'))return '张鲁据汉中，刘焉据益州，双方互有戒备；讨董联盟没有消除地方矛盾。';
    if(same('袁绍','袁术'))return '袁氏兄弟在联盟中仍互相轻视，好感低于一般诸侯。';
    if(same('孙坚','刘表'))return '孙坚与刘表在荆州边界存在旧怨，联盟下仍保持警惕。';
    if(same('公孙瓒','袁绍'))return '公孙瓒与袁绍争夺河北，联盟关系不等于私交。';
    if(same('刘备','公孙瓒'))return '刘备与公孙瓒有同窗旧谊，初始好感较高。';
    if(same('曹操','袁绍'))return '曹操与袁绍为旧友，初始好感较高。';
    if(same('曹操','陶谦'))return '曹操与陶谦在徐州问题上互有戒心。';
    if(same('公孙度','士燮'))return '交州与辽东远离中原，参与联盟但彼此联系有限。';
    return '同为关东讨董诸侯，初期以联盟合作为主；好感不代表永久同盟。';
  }
  const scenario=Object.freeze({id:'coalition-190',title:'反董卓联盟',year:190,month:1,playable:true,
    saveKey:'sanguo-coalition-190-v1',shortTitle:'反董卓',eraLabel:'190年 · 反董卓联盟',technologyLabel:'190年反董卓联盟',
    dialogId:'scenario-190-dialog',openButtonId:'open-scenario-190',entryErrorId:'scenario-190-entry-error',recoverId:'scenario-190-recover',
    observerStatus:'旁观战局已开始，十七方势力均由AI控制。',
    introduction:'黄巾之乱结束后不久，宫中的何进与十常侍内斗，两败俱伤。西凉董卓乘乱入京，挟天子以令诸侯，以压倒性的军势君临朝廷。\n关东诸侯不满董卓专权，推袁绍为盟主，合兵讨伐。天下再度陷入战火。',
    source:'hero-appearances.js',heroes,factions,cityOwners,passOwners,siteOwners,heroOverrides,initialHeroCities,initialResources,neutralResources,resourceNotes,diplomacy,initialAlliances,affinityReason});
  if(typeof module!=='undefined')module.exports=scenario;
  root.Scenario190=scenario;
})(typeof globalThis!=='undefined'?globalThis:this);
