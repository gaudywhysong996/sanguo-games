(function(root){
  'use strict';
  const appearances=typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances;
  // Remove the faction only: retain Shi Xie as a free officer in Jiaozhi.
  const heroOverrides=Object.freeze({shixie:Object.freeze({assignment:'交趾(野)'})});
  const heroes=appearances.buildRoster({year:184,month:2,overrides:heroOverrides});
  // City positions and banner colors inferred from the user's 600×337 reference.
  // Central banners are partly obscured; keep this scenario assignment separate from WorldMap.
  const territories=[
    ['张角','#f2cc35',['nanpi','pingyuan','puyang','xiaopei','xuchang','runan']],
    ['何进','#716b50',['ye','changan','luoyang','chenliu']],
    ['刘焉','#5650a0',['ji']],
    ['孙坚','#c34458',['xiapi']],
    ['董卓','#788b98',['tianshui']],
    ['丁原','#9f428a',['jinyang']],
    ['马腾','#9a7134',['wuwei']],
    ['公孙瓒','#db6b24',['beiping']]
  ];
  const passTerritories=Object.freeze({何进:Object.freeze(['hulao','hangu','tongguan'])});
  // Scenario balance placement, not a claim about historical postings.
  const garrisons=Object.freeze(Object.fromEntries(Object.entries({
    nanpi:['zhangjiao','heyi','zhangyan'],
    pingyuan:['zhangliang','hanzhong_huangjin'],
    puyang:['zhangbao_huangjin','guanhai','gongdu'],
    xiaopei:['liaohua','zhoucang'],
    xuchang:['bocai','liupi','sunzhong'],
    runan:['zhangmancheng','zhaohong'],
    ye:['yuanshao','zhanghe','kongrong','hanfu'],
    changan:['zangba','liubiao','liudai'],
    luoyang:['hejin','wangyun','taoqian','yuanshu','huangfusong','zhujun','luzhi','baoxin'],
    chenliu:['cao','xunyou','chunyuqiong'],
    ji:['liu','guan','zhang','liuzhang','liuyan','jianyong'],
    xiapi:['sunjian','huanggai','chengpu','handang','zumao'],
    tianshui:['dongzhuo','zhangxiu','liru','lijue','guosi','niufu','fanchou'],
    jinyang:['lvbu','dingyuan','songxian','weixu'],
    wuwei:['pangde','mateng','hansui','yanxing','chengyi'],
    beiping:['gongsunzan','gongsunyue','yangang','tiankai','shanjing','gongsunfan']
  }).map(([id,ids])=>[id,Object.freeze(ids)])));
  const initialHeroCities=Object.freeze(Object.fromEntries(Object.entries(garrisons).flatMap(([city,ids])=>ids.map(id=>[id,city]))));
  // Compressed game-balance values inspired by the novel, not historical quantities.
  // Static scenario setup only; the independent appearance roster does not simulate resources.
  const initialResources=Object.freeze(Object.fromEntries([
    ['nanpi',1700,3300,350],['pingyuan',1300,2700,200],
    ['puyang',1600,3100,250],['xiaopei',1200,2500,150],
    ['xuchang',1700,3300,350],['runan',1500,2900,200],
    ['ye',1400,5200,2000],['changan',1000,4700,2200],
    ['luoyang',1400,6700,4000],['chenliu',1000,5200,1800],
    ['hulao',900,3200,700],['hangu',600,2600,500],
    ['tongguan',800,3200,600],
    ['ji',800,2600,1000],['xiapi',650,2000,600],
    ['tianshui',1100,3200,1200],['jinyang',900,2800,1000],
    ['wuwei',800,2400,700],['beiping',1000,2600,800]
  ].map(([id,troops,grain,money])=>[id,Object.freeze({troops,grain,money})])));
  // Ownerless sites field static local garrisons: no officers, production or AI orders.
  const neutralResources=Object.freeze(Object.fromEntries(Object.entries({small:250,medium:300,large:350,pass:300}).map(([size,troops])=>[size,Object.freeze({troops,grain:0,money:0})])));
  const resourceNotes=Object.freeze({
    张角:'人多财薄，分散起事；每城比原方案多200守军、900粮草，出兵余粮更宽裕；六城兵力均高于本城征兵上限，开局不会自动征兵。',
    何进:'朝廷钱粮最厚，洛阳重储备，邺与陈留重兵迎击黄巾；虎牢、函谷、潼关构成京畿与关中防线。',
    刘焉:'州郡资源支撑新募义军；兵力较少，钱粮足以补充和整备。',
    孙坚:'以小股义军起家，兵钱较少，依靠将领与后续发展。',
    董卓:'边地军势较强，兵力居单城势力之首，钱粮中等。',
    丁原:'并州有备战基础，兵粮居中，依靠吕布等将领作战。',
    马腾:'西凉兵力不弱而财力偏薄，保留一轮出征后的粮食余量。',
    公孙瓒:'北方边军兵力较足，单城钱粮有限。'
  });
  const leaderIds={张角:'zhangjiao',何进:'hejin',刘焉:'liuyan',孙坚:'sunjian',董卓:'dongzhuo',丁原:'dingyuan',马腾:'mateng',公孙瓒:'gongsunzan'};
  const factions=Object.freeze(territories.map(([name,color,cityIds])=>{const passIds=passTerritories[name]??Object.freeze([]);return Object.freeze({name,color,leaderId:leaderIds[name],technologyProfile:name==='张角'?'yellowTurbans':name==='何进'?'hanCourt':name==='董卓'?'liangzhou':name==='马腾'?'xiliang':name==='公孙瓒'?'youzhou':name==='丁原'?'bingzhou':name==='刘焉'?'liuyan':name==='孙坚'?'sunjian':null,cityIds:Object.freeze(cityIds),passIds,siteIds:Object.freeze([...cityIds,...passIds]),heroIds:Object.freeze(heroes.filter(h=>h.faction===name).map(h=>h.id))});}));
  // Unlisted ordinary cities are explicitly neutral when materializing the independent roster.
  const cityOwners=Object.freeze(Object.fromEntries(factions.flatMap(f=>f.cityIds.map(id=>[id,f.name]))));
  const passOwners=Object.freeze(Object.fromEntries(factions.flatMap(f=>f.passIds.map(id=>[id,f.name]))));
  const siteOwners=Object.freeze({...cityOwners,...passOwners});
  // Political alignment at the outbreak, not measured personal friendship.
  // Later anti-Dong conflicts and Liangzhou alignments are deliberately not backdated.
  const affinityPairs=[
    ['张角','何进',0],['张角','刘焉',10],['张角','孙坚',10],
    ['张角','董卓',10],['张角','丁原',10],['张角','马腾',50],['张角','公孙瓒',10],
    ['何进','刘焉',70],['何进','孙坚',70],['何进','董卓',60],
    ['何进','丁原',60],['何进','马腾',50],['何进','公孙瓒',60],
    ['刘焉','孙坚',55],['刘焉','董卓',55],['刘焉','丁原',55],['刘焉','马腾',50],['刘焉','公孙瓒',55],
    ['孙坚','董卓',55],['孙坚','丁原',55],['孙坚','马腾',50],['孙坚','公孙瓒',55],
    ['董卓','丁原',55],['董卓','马腾',50],['董卓','公孙瓒',55],
    ['丁原','马腾',50],['丁原','公孙瓒',55],['马腾','公孙瓒',50]
  ];
  const localLords=new Set(['刘焉','孙坚','董卓','丁原','马腾','公孙瓒']);
  function initialAffinity(from,to,base){
    if(from==='张角')return base;
    if(from==='马腾'&&to==='张角')return 30;
    if(to==='张角')return base;
    if(from==='马腾'||to==='马腾')return 60;
    if(from==='何进'&&localLords.has(to))return Math.min(100,base+10);
    if(to==='何进'&&localLords.has(from))return Math.min(100,base+15);
    if(localLords.has(from)&&localLords.has(to))return Math.min(100,base+15);
    return base;
  }
  const diplomacy=Object.freeze({initial:Object.freeze(affinityPairs.flatMap(([a,b,value])=>[
    Object.freeze({from:a,to:b,value:initialAffinity(a,b,value)}),Object.freeze({from:b,to:a,value:initialAffinity(b,a,value)})
  ]))});
  const coalition=factions.map(f=>f.name).filter(name=>name!=='张角');
  const initialAlliances=Object.freeze(coalition.flatMap((from,i)=>coalition.slice(i+1).map(to=>Object.freeze({from,to,duration:1000}))));
  function affinityReason(a,b){
    if(a==='马腾'||b==='马腾')return a==='张角'||b==='张角'?'马腾对黄巾保持警惕，黄巾对马腾沿用原设定。':'马腾与汉廷官军按开局协作统一为60。';
    if(a==='张角'||b==='张角')return a==='何进'||b==='何进'?'黄巾起事与朝廷镇压的根本对立。':'黄巾与汉廷地方官军立场对立；按阵营推定，并非逐人已有交战记录。';
    if(a==='何进'||b==='何进')return '何进势力代表汉廷：地方诸侯对朝廷在原值上加15，朝廷对地方诸侯加10。';
    return '同属汉廷地方诸侯，双向初始好感在原值上加15；不预设后来的仇怨。';
  }
  const scenario=Object.freeze({id:'yellow-turbans-184',title:'黄巾之乱',year:184,month:2,playable:true,
    saveKey:'sanguo-yellow-184-v1',shortTitle:'黄巾',eraLabel:'184年 · 黄巾之乱',technologyLabel:'184年黄巾剧本',dialogId:'scenario-184-dialog',openButtonId:'open-scenario-184',entryErrorId:'scenario-184-entry-error',recoverId:'scenario-184-recover',observerStatus:'旁观战局已开始，八方势力均由AI控制。',
    introduction:'东汉末期，汉朝极度腐败及混乱，疲惫的百姓寻求着救济。\n此时，太平道教祖张角为推翻汉朝而举兵，世间立刻出现蜂拥的起义者，史称「黄巾之乱」。乱世揭开序幕。',
    source:'hero-appearances.js',heroes,factions,cityOwners,passOwners,siteOwners,heroOverrides,initialHeroCities,initialResources,neutralResources,resourceNotes,diplomacy,initialAlliances,affinityReason});
  if(typeof module!=='undefined')module.exports=scenario;
  root.Scenario184=scenario;
})(typeof globalThis!=='undefined'?globalThis:this);
