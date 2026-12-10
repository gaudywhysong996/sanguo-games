(function(root){
  'use strict';
  const mapScale=1.1;
  // Schematic mainland outline in unscaled map coordinates. The northern coast
  // folds west into the Bohai between Liaodong and the Shandong peninsula.
  const landOutline=Object.freeze([
    [-1200,-400],[1540,-400],[1540,-100],[1525,30],[1510,95],[1500,125],
    [1480,146],[1448,159],[1410,169],[1370,184],[1330,207],[1310,222],[1298,238],[1295,252],
    [1301,265],[1315,278],[1335,289],[1356,296],[1378,312],[1404,334],[1434,348],[1466,344],[1494,328],[1516,310],
    [1548,316],[1576,332],[1598,358],[1610,386],[1612,412],
    [1604,440],[1586,468],[1558,496],[1526,520],[1495,540],[1462,556],[1448,575],[1460,605],[1460,625],
    [1485,660],[1500,690],[1485,725],[1485,765],[1495,785],[1505,805],[1535,855],
    [1625,950],[1632,985],[1640,1010],[1638,1035],[1625,1048],[1605,1052],[1585,1045],[1568,1050],[1556,1068],[1550,1090],[1558,1108],[1578,1120],[1600,1128],[1615,1148],[1622,1172],[1620,1200],[1600,1280],
    [1550,1370],[1500,1410],[1450,1430],[1400,1470],[1340,1478],[1280,1488],[1230,1482],
    [1190,1490],[1160,1510],[1135,1495],[1112,1472],[1088,1488],[1060,1515],
    [1030,1540],[1000,1575],[985,1615],[955,1620],[935,1585],[930,1550],
    [890,1520],[850,1505],[800,1500],[750,1515],[710,1530],[660,1560],[630,1600],[600,1680],[560,1800],[560,2200],[-1200,2200]
  ].map(point=>Object.freeze(point)));
  const landPath=`M${landOutline.map(point=>point.join(' ')).join('L')}Z`;
  // City roster reference: https://wikiwiki.jp/sangokushi14/地理
  // Layout follows the supplied panoramic reference, with spacing for readable icons.
  // Original vector terrain and schematic roads; not a surveyed map or copied raster asset.
  const regions={
    you:{name:'幽州',color:'#667e91',x:1160,y:55},bing:{name:'并州',color:'#9c8973',x:810,y:190},
    ji:{name:'冀州',color:'#8f9268',x:1050,y:300},qing:{name:'青州',color:'#728a78',x:1330,y:440},
    yan:{name:'兖州',color:'#ae9264',x:1080,y:555},xu:{name:'徐州',color:'#b29378',x:1290,y:640},
    yu:{name:'豫州',color:'#a18660',x:940,y:780},si:{name:'司隶',color:'#a67f65',x:790,y:455},
    yong:{name:'雍州',color:'#a29478',x:560,y:420},liang:{name:'凉州',color:'#b09a76',x:270,y:140},
    jingbei:{name:'荆北',color:'#768f81',x:890,y:930},jingnan:{name:'荆南',color:'#819673',x:885,y:1245},
    yang:{name:'扬州',color:'#859b91',x:1390,y:1015},yi:{name:'益州',color:'#7e936e',x:365,y:1120},
    jiao:{name:'交州',color:'#999a6a',x:930,y:1485}
  };
  const rows=[
    ['xiangping','襄平','you',1430,105],['beiping','北平','you',1220,140],['ji','蓟','you',1025,120],
    ['jinyang','晋阳','bing',855,250],['nanpi','南皮','ji',1140,250],['pingyuan','平原','ji',1130,365],['ye','邺','ji',965,345],
    ['beihai','北海','qing',1370,355],['puyang','濮阳','yan',1070,475],['chenliu','陈留','yan',980,570],
    ['xiaopei','小沛','xu',1190,550],['xiapi','下邳','xu',1330,575],['guangling','广陵','xu',1395,715],
    ['xuchang','许昌','yu',935,690],['runan','汝南','yu',1030,815],['luoyang','洛阳','si',815,520],
    ['changan','长安','yong',610,485],['anding','安定','yong',520,345],['tianshui','天水','yong',355,465],['wuwei','武威','liang',265,225],
    ['hanzhong','汉中','yi',510,660],['zitong','梓潼','yi',460,825],['chengdu','成都','yi',300,1005],
    ['jiangzhou','江州','yi',495,1135],['yongan','永安','yi',635,985],['jianning','建宁','yi',385,1330],['yunnan','云南','yi',275,1480],
    ['shangyong','上庸','jingbei',660,765],['wan','宛','jingbei',790,690],['xinye','新野','jingbei',845,806],
    ['xiangyang','襄阳','jingbei',790,930],['jiangling','江陵','jingbei',850,1060],['jiangxia','江夏','jingbei',1015,935],
    ['wuling','武陵','jingnan',730,1175],['changsha','长沙','jingnan',1010,1210],['lingling','零陵','jingnan',765,1350],['guiyang','桂阳','jingnan',955,1370],
    ['shouchun','寿春','yang',1165,735],['lujiang','庐江','yang',1220,885],['jianye','建业','yang',1390,855],
    ['wu','吴','yang',1490,975],['kuaiji','会稽','yang',1460,1130],['chai','柴桑','yang',1155,1040],['jianan','建安','yang',1335,1315],
    ['nanhai','南海','jiao',1075,1450],['jiaozhi','交趾','jiao',660,1505]
  ];
  // Static demo tiers, not a particular RTK14 scenario's evolving city levels.
  const sizes=Object.freeze({
    large:Object.freeze({label:'大城',radius:34,labelY:42,maxDurability:100,defense:.30,rate:2}),
    medium:Object.freeze({label:'中城',radius:28,labelY:35,maxDurability:80,defense:.22,rate:1.6}),
    small:Object.freeze({label:'小城',radius:23,labelY:30,maxDurability:60,defense:.15,rate:1.2}),
    pass:Object.freeze({label:'关口',radius:14,labelY:23,maxDurability:80,defense:.30,rate:0})
  });
  // Historical/geographic flavor translated into balancing choices, not measured ancient statistics.
  // Recruitment rates are final BASE troops per game second, before politics/occupation only.
  const profiles={
    xiangping:[65,.17,1.05,'辽东边郡：偏重边防，补兵略慢'],beiping:[65,.18,1.10,'北方边地：防御略强，人口腹地有限'],ji:[85,.24,1.65,'幽州区域中心：军政集散较强'],
    jinyang:[90,.26,1.50,'山西盆地与山地屏障：偏防守'],nanpi:[78,.21,1.75,'河北平原：补兵略强'],pingyuan:[55,.13,1.35,'平原地区：补兵较易，地形防护较弱'],ye:[100,.30,2.25,'河北军政重镇：补兵高于大城基准'],
    beihai:[78,.21,1.70,'齐地腹地：补兵略强'],puyang:[80,.23,1.70,'中原交通节点：攻守较均衡'],chenliu:[95,.28,2.15,'中原平原枢纽：偏补兵'],
    xiaopei:[55,.13,1.25,'平原小城：守备略弱'],xiapi:[85,.24,1.75,'徐州重镇：补兵与守备均略强'],guangling:[60,.15,1.30,'江淮通道：补兵略强'],
    xuchang:[95,.29,2.20,'曹魏政治与屯田背景：偏补兵'],runan:[75,.20,1.80,'汝颍腹地：补兵较强，防护略低'],luoyang:[100,.33,2.20,'汉魏都城基础：防御与补兵均强，战乱损失留给剧本修正'],
    changan:[100,.32,2.10,'关中都城基础：偏重防御'],anding:[65,.18,1.05,'西北边地：补兵较慢'],tianshui:[85,.24,1.45,'陇右山地通道：偏防御'],wuwei:[85,.24,1.40,'河西重镇：守备较强，补兵腹地较窄'],
    hanzhong:[95,.32,1.80,'秦巴之间的盆地与入蜀通道：偏防御'],zitong:[85,.24,1.50,'蜀北通道：偏防御'],chengdu:[100,.29,2.30,'成都平原与蜀汉都城基础：补兵较强'],
    jiangzhou:[85,.24,1.65,'巴地江河枢纽：均衡偏防御'],yongan:[70,.21,1.05,'三峡通道：小城中偏防御，补兵较慢'],jianning:[60,.16,1.00,'南中腹地：补兵较慢'],yunnan:[55,.15,.95,'西南边地：补兵较慢'],
    shangyong:[70,.20,1.00,'山地通道：易守取向，补兵较慢'],wan:[85,.24,1.75,'南阳盆地重镇：补兵较强'],xinye:[55,.13,1.25,'南阳盆地小城：补兵略强，守备较弱'],
    xiangyang:[100,.30,2.10,'汉水与山地屏障、南北枢纽：保持高城防'],jiangling:[100,.31,2.10,'荆州与长江重镇：防御、补兵均较强'],jiangxia:[80,.23,1.55,'江汉水路节点：略偏防御'],
    wuling:[85,.24,1.45,'荆南山地腹地：偏防御'],changsha:[80,.22,1.70,'湘江区域中心：补兵略强'],lingling:[65,.17,1.10,'湘南山地：补兵略慢'],guiyang:[60,.16,1.05,'荆南腹地：补兵略慢'],
    shouchun:[95,.29,2.00,'淮南重镇：保持大城补兵基准'],lujiang:[80,.22,1.65,'江淮腹地：略偏补兵'],jianye:[100,.31,2.15,'孙吴都城与长江屏障：综合较强'],
    wu:[85,.23,1.80,'江东区域中心：补兵较强'],kuaiji:[85,.24,1.70,'会稽腹地与山水地形：守备略强'],chai:[85,.24,1.55,'长江中游水路节点：略偏防御'],jianan:[65,.18,1.00,'东南山地：补兵较慢'],
    nanhai:[80,.22,1.45,'岭南区域中心：补兵略慢'],jiaozhi:[60,.15,1.15,'南方边郡：保持小城防御基准']
  };
  // Grain/game-second: history-inspired agricultural potential, not ancient yield measurements.
  // Sources and per-city rationale are recorded in CITY_BALANCE.md.
  const grainProfiles={
    xiangping:[1.6,'辽东河谷，边地农业腹地有限'],beiping:[1.8,'北方边地，耕作腹地较小'],ji:[2.6,'幽州平原与区域农业腹地'],
    jinyang:[2.5,'汾河盆地，耕地受山地约束'],nanpi:[3.8,'河北平原农业腹地'],pingyuan:[3.4,'黄河下游平原耕地'],ye:[4.2,'河北平原与屯田背景'],
    beihai:[3.6,'齐地平原农业腹地'],puyang:[3.5,'黄河平原农业腹地'],chenliu:[4.0,'中原平原与屯田背景'],
    xiaopei:[2.8,'淮泗平原，小城农业腹地'],xiapi:[3.8,'淮泗流域农业腹地'],guangling:[3.0,'江淮稻作与水网'],
    xuchang:[4.8,'许下屯田：曹魏早期粮食基地'],runan:[4.3,'汝颍平原，屯田农业腹地'],luoyang:[3.8,'伊洛盆地，按正常农业潜力配置'],
    changan:[4.0,'关中灌溉农业，按正常潜力配置'],anding:[1.5,'西北旱作，耕作条件受限'],tianshui:[2.4,'陇右河谷与山地耕作'],wuwei:[2.0,'河西绿洲，灌溉耕地有限'],
    hanzhong:[3.6,'汉中盆地农业，周边山地限制腹地'],zitong:[3.0,'蜀北丘陵与河谷耕作'],chengdu:[5.0,'都江堰灌溉下的成都平原'],
    jiangzhou:[2.8,'巴地丘陵与沿江河谷'],yongan:[1.4,'三峡山地，可耕平地有限'],jianning:[1.8,'南中盆地与山地耕作'],yunnan:[1.6,'西南高原盆地，农业腹地有限'],
    shangyong:[1.5,'山地河谷，可耕平地有限'],wan:[4.0,'南阳盆地农业腹地'],xinye:[3.0,'南阳盆地，小城农业腹地'],
    xiangyang:[4.0,'汉水流域与南阳盆地南缘'],jiangling:[4.4,'江汉平原与荆州农业腹地'],jiangxia:[3.2,'江汉水网，平原与丘陵并存'],
    wuling:[2.7,'洞庭西侧河谷与丘陵'],changsha:[3.4,'湘江河谷农业腹地'],lingling:[2.0,'湘南河谷与山地'],guiyang:[1.8,'荆南丘陵，农业开发潜力折中'],
    shouchun:[4.4,'淮南屯田与陂塘灌溉'],lujiang:[3.6,'江淮屯田与稻作腹地'],jianye:[3.8,'江东农业腹地，按汉末开发程度配置'],
    wu:[4.3,'太湖地区稻作与孙吴屯田'],kuaiji:[4.0,'山会平原与鉴湖灌溉背景'],chai:[3.0,'长江沿岸农业与丘陵腹地'],jianan:[1.6,'东南山地，汉末开发程度有限'],
    nanhai:[2.2,'岭南河谷，按汉末开发程度配置'],jiaozhi:[2.6,'红河平原稻作，按汉末开发程度配置']
  };
  // Economic potential, not measured historical tax receipts; see MONEY_BALANCE.md.
  const moneyBase=Object.freeze({small:.7,medium:1.1,large:1.7,pass:0});
  const moneyProfiles={
    xiangping:[0.85,'边郡市场，按较小税基配置'],
    beiping:[0.8,'北方边地，商业税基从低配置'],
    ji:[1.1,'幽州区域中心，兼具集散职能'],
    jinyang:[1.1,'盆地腹地与区域集散'],
    nanpi:[1.05,'河北农业腹地，税基较稳'],
    pingyuan:[1.0,'平原腹地，采用规模基准'],
    ye:[1.3,'河北政治与物资集散中心'],
    beihai:[1.15,'齐地农商腹地；不直接等同临淄'],
    puyang:[1.1,'中原水陆交通节点'],
    chenliu:[1.2,'中原交通与人口腹地'],
    xiaopei:[0.95,'区域小城，税基略低于基准'],
    xiapi:[1.15,'徐州区域中心与水运集散'],
    guangling:[1.25,'江淮水运与盐业背景，给予商贸修正'],
    xuchang:[1.25,'汉末政治中心带动物资需求'],
    runan:[1.1,'汝南农业与人口腹地'],
    luoyang:[1.45,'汉代都会传统，按长期经济潜力配置'],
    changan:[1.3,'关中都城与商贸传统，未按单一战乱年份配置'],
    anding:[0.8,'西北边地，税基较弱'],
    tianshui:[0.95,'陇右区域集散，规模收益为主'],
    wuwei:[1.05,'河西通道贸易与边地成本折中'],
    hanzhong:[1.05,'汉中盆地农业与跨区通道'],
    zitong:[0.95,'蜀北区域市场，采用温和修正'],
    chengdu:[1.5,'汉代五都之一，蜀锦等手工业与商贸背景'],
    jiangzhou:[1.15,'巴地水运集散节点'],
    yongan:[0.9,'峡江门户，通道价值高于当地税基'],
    jianning:[0.8,'南中地区，按有限开发税基配置'],
    yunnan:[0.7,'西南边地，按较低开发税基配置'],
    shangyong:[0.8,'山地据点，交通与腹地制约税基'],
    wan:[1.4,'汉代宛城都会与冶铁商贸背景'],
    xinye:[1.0,'南阳盆地通道小城'],
    xiangyang:[1.25,'汉水交通与荆北区域中心'],
    jiangling:[1.35,'江陵都会传统与巴蜀、荆楚交通'],
    jiangxia:[1.15,'江汉水运交会，兼具军事集散'],
    wuling:[0.9,'区域农业腹地，商业修正保守'],
    changsha:[1.1,'湘江流域区域中心'],
    lingling:[0.85,'南部腹地，按较低商贸密度配置'],
    guiyang:[0.9,'南部资源腹地，给予温和修正'],
    shouchun:[1.2,'淮南农业与水路集散'],
    lujiang:[1.05,'江淮农业与通道收益'],
    jianye:[1.3,'孙吴政治中心潜力；不套用后世南京财富'],
    wu:[1.3,'吴地都市传统与水网商贸'],
    kuaiji:[1.2,'江东区域中心与沿海资源'],
    chai:[1.1,'长江沿线水运节点'],
    jianan:[0.8,'东南山地，按有限开发税基配置'],
    nanhai:[1.3,'以番禺为代表的岭南港口贸易背景'],
    jiaozhi:[1.05,'红河腹地与南方商路，温和修正'],
  };
  const largeCities=new Set('luoyang changan chengdu jianye ye xuchang chenliu xiangyang jiangling shouchun hanzhong'.split(' '));
  const smallCities=new Set('xiangping beiping pingyuan xiaopei guangling anding shangyong xinye yongan jianning yunnan lingling guiyang jianan jiaozhi'.split(' '));
  // Site terrain is explicit metadata. Skill checks must not infer it from adjacent roads.
  const mountainCities=new Set('jinyang tianshui shangyong xiangyang wuling lingling jianan'.split(' '));
  const cities=Object.freeze(rows.map(([id,name,region,x,y])=>{const size=largeCities.has(id)?'large':smallCities.has(id)?'small':'medium';const [maxDurability,defense,rate,balanceNote]=profiles[id];return Object.freeze({id,name,region,x:x*mapScale,y:y*mapScale,kind:'city',size,terrainTags:Object.freeze(mountainCities.has(id)?['mountain']:[]),maxDurability,defense,rate,grainRate:grainProfiles[id][0],grainNote:grainProfiles[id][1],moneyRate:Number((moneyBase[size]*moneyProfiles[id][0]).toFixed(2)),wealthFactor:moneyProfiles[id][0],moneyNote:moneyProfiles[id][1],balanceNote});}));
  // RTK14 pass roster; coordinates, durability and mitigation are this demo's design.
  // Label offsets keep the short, gate-lined corridors legible without moving cities.
  const passRows=[
    ['huguan','壶关','bing',865,390,85,.30,'太行通道：扼守晋阳通往河北的山口',0,-26,'middle'],
    ['hulao','虎牢关','si',900,500,95,.34,'洛阳东部门户：依险设防，偏重防御',0,-27,'middle'],
    ['tongguan','潼关','si',690,505,100,.36,'关中东口：黄河与秦岭夹峙，防御最强档',0,32,'middle'],
    ['hangu','函谷关','si',755,550,90,.33,'洛阳西侧谷道门户：狭谷利于守备',0,-26,'middle'],
    ['wuguan','武关','yong',720,635,85,.30,'关中至南阳的山地通道：偏重防御',0,31,'middle'],
    ['yangping','阳平关','yi',440,610,95,.35,'汉中西部门户：山地关隘，守备较强',-25,0,'end'],
    ['baishui','白水关','yi',345,705,80,.28,'蜀北通道：关口控制入蜀道路',-22,0,'end'],
    ['jiange','剑阁','yi',490,755,100,.36,'剑门山地险隘：入蜀屏障，防御最强档',22,0,'start'],
    ['fushui','涪水关','yi',430,900,75,.26,'涪水沿线关口：成都北部道路的守备节点',-22,0,'end'],
    ['mianzhu','绵竹关','yi',320,950,80,.28,'成都北部屏障：保护蜀中腹地',-24,0,'end']
  ];
  const passes=Object.freeze(passRows.map(([id,name,region,x,y,maxDurability,defense,balanceNote,labelX,labelY,labelAnchor])=>Object.freeze({id,name,region,x:x*mapScale,y:y*mapScale,kind:'pass',size:'pass',terrainTags:Object.freeze(['mountain']),maxDurability,defense,rate:0,grainRate:0,grainNote:'关口不产粮，出兵使用本关库存',moneyRate:0,wealthFactor:0,moneyNote:'军事关口不设商业税收',balanceNote,labelX,labelY,labelAnchor})));
  const sites=Object.freeze([...cities,...passes]);
  const byId=Object.freeze(Object.fromEntries(sites.map(c=>[c.id,c])));
  // Undirected design connections. Their appearance does not grant movement in the 10-city demo.
  const chains=[
    'xiangping beiping ji jinyang anding wuwei', 'beiping nanpi', 'ji nanpi pingyuan beihai', 'jinyang huguan ye nanpi',
    'ye pingyuan puyang chenliu hulao luoyang hangu tongguan changan tianshui wuwei', 'anding tianshui yangping hanzhong changan',
    'changan wuguan wan',
    'ye puyang xiaopei xiapi guangling jianye wu kuaiji jianan nanhai jiaozhi',
    'beihai xiapi', 'puyang beihai', 'chenliu xiaopei', 'chenliu xuchang runan shouchun guangling',
    'wan xuchang', 'runan xinye', 'shouchun lujiang jianye',
    'hanzhong shangyong wan xinye xiangyang jiangling jiangxia chai lujiang',
    'shangyong xiangyang', 'jiangxia runan', 'jiangxia lujiang', 'chai jianan',
    'hanzhong baishui jiange zitong fushui mianzhu chengdu jiangzhou yongan jiangling wuling lingling jiaozhi',
    'jiangzhou jianning yunnan', 'chengdu jianning jiaozhi', 'yongan wuling',
    'jiangling changsha guiyang nanhai', 'wuling changsha chai', 'lingling guiyang'
  ];
  const unique=new Map();
  for(const chain of chains){const ids=chain.split(' ');for(let i=1;i<ids.length;i++){const pair=[ids[i-1],ids[i]];unique.set([...pair].sort().join('|'),Object.freeze(pair));}}
  const roads=Object.freeze([...unique.values()]);
  // Approximate geographic anchors [latitude, longitude], independent of SVG positions.
  // Historical seats vary by period: these are gameplay proxies, not surveyed ancient routes.
  const geography=Object.freeze(Object.fromEntries(Object.entries({
    xiangping:[41.27,123.17],beiping:[40.00,118.70],ji:[39.90,116.40],jinyang:[37.75,112.45],
    nanpi:[38.05,116.70],pingyuan:[37.16,116.43],ye:[36.28,114.62],beihai:[36.78,118.48],
    puyang:[35.71,115.03],chenliu:[34.67,114.53],xiaopei:[34.73,116.94],xiapi:[34.00,117.95],guangling:[32.39,119.42],
    xuchang:[34.03,113.85],runan:[33.00,114.36],luoyang:[34.72,112.60],changan:[34.30,108.90],
    anding:[35.54,106.68],tianshui:[34.58,105.73],wuwei:[37.93,102.64],hanzhong:[33.07,107.03],
    zitong:[31.64,105.16],chengdu:[30.67,104.07],jiangzhou:[29.56,106.55],yongan:[31.05,109.57],
    jianning:[25.49,103.80],yunnan:[25.48,100.56],shangyong:[32.22,110.23],wan:[33.00,112.53],
    xinye:[32.52,112.36],xiangyang:[32.01,112.14],jiangling:[30.35,112.19],jiangxia:[30.84,114.80],
    wuling:[29.03,111.69],changsha:[28.20,112.98],lingling:[26.23,111.62],guiyang:[25.80,113.03],
    shouchun:[32.57,116.79],lujiang:[31.30,116.94],jianye:[32.06,118.78],wu:[31.30,120.62],
    kuaiji:[30.00,120.58],chai:[29.70,115.90],jianan:[27.05,118.32],nanhai:[23.13,113.27],jiaozhi:[21.12,106.08],
    huguan:[36.11,113.21],hulao:[34.82,113.18],tongguan:[34.61,110.25],hangu:[34.63,110.92],
    wuguan:[33.53,110.66],yangping:[33.12,106.68],baishui:[32.58,105.35],jiange:[32.23,105.57],
    fushui:[31.46,104.74],mianzhu:[31.10,104.20]
  }).map(([id,point])=>[id,Object.freeze(point)])));
  const terrainTypes=Object.freeze({plain:Object.freeze({label:'平原道路',detour:1.12,speed:1,damage:1}),
    hills:Object.freeze({label:'丘陵道路',detour:1.2,speed:.85,damage:1}),mountain:Object.freeze({label:'山路',detour:1.3,speed:.75,damage:.85}),
    gorge:Object.freeze({label:'险峻山道',detour:1.45,speed:.55,damage:.8})});
  const terrainByRoad=new Map(),riverRoads=new Map(),roadKey=(a,b)=>[a,b].sort().join('|');
  // Explicit corridors only: a river drawn across a line on the schematic is not a crossing rule.
  const terrainChains={
    hills:['xiangping beiping ji','ye beihai','beihai xiapi','puyang beihai','hulao luoyang hangu tongguan changan',
      'wuwei anding','wuwei tianshui','wan jiangxia','xiangyang jiangxia','chai lujiang','chai changsha',
      'jiangzhou chengdu','zitong fushui mianzhu','wuling changsha guiyang'],
    mountain:['ji jinyang anding tianshui','jinyang huguan ye','tianshui yangping hanzhong',
      'hanzhong shangyong wan','shangyong xiangyang','changan wuguan wan','changan wan',
      'jiangzhou yongan','yongan wuling','lingling guiyang','kuaiji jianan nanhai jiaozhi',
      'chai jianan','guiyang nanhai','jiangzhou jianning yunnan','chengdu jianning jiaozhi','lingling jiaozhi'],
    gorge:['hanzhong changan shangyong','shangyong yongan','yongan jiangling',
      'hanzhong baishui jiange zitong']
  };
  for(const [terrain,chains] of Object.entries(terrainChains))for(const chain of chains){const ids=chain.split(' ');for(let i=1;i<ids.length;i++)terrainByRoad.set(roadKey(ids[i-1],ids[i]),terrain);}
  const riverTypes={yangtze:{name:'长江',kind:'greatRiver',label:'大河',speed:.7,damage:.8},yellow:{name:'黄河',kind:'river',label:'河流',speed:.8,damage:.9},han:{name:'汉水',kind:'river',label:'河流',speed:.8,damage:.9}};
  const riverCrossings={yangtze:['guangling jianye','lujiang jianye','jiangling changsha','jiangling wuling','jiangxia chai','chai lujiang'],
    yellow:['pingyuan puyang','ye puyang','pingyuan beihai'],han:['wan xiangyang','xinye xiangyang','shangyong xiangyang']};
  for(const [river,links] of Object.entries(riverCrossings))for(const link of links){
    const [a,b]=link.split(' ');riverRoads.set(roadKey(a,b),riverTypes[river]);
  }
  const extraRoads=[['changan','wan'],['changan','shangyong'],['wan','xiangyang'],['wan','jiangxia'],['shangyong','yongan'],['xiangyang','jiangxia']];
  const travelByRoad=new Map(),travelFrom=new Map();
  // travel() runs on every march/AI query; a two-level lookup avoids building a key string each call.
  const remember=(from,to,entry)=>{let row=travelFrom.get(from);if(!row)travelFrom.set(from,row=new Map());row.set(to,entry);};
  for(const [a,b] of [...roads,...extraRoads]){
    const key=roadKey(a,b),terrainId=terrainByRoad.get(key)||'plain',terrain=terrainTypes[terrainId],river=riverRoads.get(key),crossing=!!river;
    const [lat1,lon1]=geography[a],[lat2,lon2]=geography[b],rad=Math.PI/180;
    const hav=Math.sin((lat2-lat1)*rad/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lon2-lon1)*rad/2)**2;
    const directKm=6371*2*Math.asin(Math.sqrt(Math.min(1,hav))),distanceKm=Math.max(1,Math.round(directKm*terrain.detour));
    const speedFactor=terrain.speed*(river?.speed??1);
    const entry=Object.freeze({distanceKm,speedFactor,waterSpeedFactor:river?.speed??1,terrainId,terrain:terrain.label,crossing,river:river?.name??null,waterType:river?.kind??null,waterLabel:river?.label??null,terrainTags:Object.freeze([terrainId,...(river?[river.kind]:[])]),damageFactor:terrain.damage*(river?.damage??1),effectiveDistance:distanceKm/speedFactor});
    travelByRoad.set(key,entry);remember(a,b,entry);remember(b,a,entry);
  }
  function travel(a,b){return travelFrom.get(a)?.get(b)??null;}
  function neighbors(id){return roads.filter(pair=>pair.includes(id)).map(pair=>byId[pair[0]===id?pair[1]:pair[0]]);}
  function route(from,to){
    if(!byId[from]||!byId[to])return null;
    const costs=new Map([[from,0]]),previous=new Map(),pending=new Set(sites.map(c=>c.id));
    while(pending.size){const at=[...pending].sort((a,b)=>(costs.get(a)??Infinity)-(costs.get(b)??Infinity))[0];
      if(!costs.has(at))return null;pending.delete(at);
      if(at===to){const result=[to];while(result[0]!==from)result.unshift(previous.get(result[0]));return result;}
      for(const next of neighbors(at)){if(!pending.has(next.id))continue;const cost=costs.get(at)+travel(at,next.id).effectiveDistance;if(cost<(costs.get(next.id)??Infinity)){costs.set(next.id,cost);previous.set(next.id,at);}}
    }return null;
  }
  for(const r of Object.values(regions))Object.freeze(r);
  const data=Object.freeze({width:1826,height:1804,baseWidth:1660,baseHeight:1640,viewport:Object.freeze({x:180,y:0,w:1640,h:1770}),mapScale,landOutline,landPath,regions:Object.freeze(regions),sizes,moneyBase,cities,passes,sites,byId,roads,neighbors,route,geography,terrainTypes,travel});
  if(typeof module!=='undefined')module.exports=data;
  root.WorldMap=data;
})(typeof globalThis!=='undefined'?globalThis:this);
