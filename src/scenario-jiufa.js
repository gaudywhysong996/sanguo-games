(function(root){
  'use strict';
  const appearances=typeof module!=='undefined'?require('./hero-appearances.js'):root.HeroAppearances;
  // Map-only scenario data: the rule tables below are static design; initial stocks live in
  // initialResources rather than on site records, and nothing here runs a settlement loop.
  const isPlainObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const regions=Object.freeze({
    liangzhou:Object.freeze({name:'凉州',color:'#8a7440',x:500,y:280}),
    yongzhou:Object.freeze({name:'雍州',color:'#7d7048',x:1030,y:520}),
    sili:Object.freeze({name:'司隶',color:'#6f6a55',x:1580,y:450}),
    yizhou:Object.freeze({name:'益州',color:'#4d7161',x:1020,y:1328}),
    jingzhou:Object.freeze({name:'荆州',color:'#5f7355',x:1500,y:1180})
  });
  const sites=Object.freeze([
    {id:'wuwei',name:'武威',kind:'city',size:'medium',faction:'wei',region:'liangzhou',x:250,y:250,label:{dx:0,dy:48},notes:'凉州治所，河西走廊东端。魏国西线后方，距主战场较远。'},
    {id:'anding',name:'安定',kind:'city',size:'medium',faction:'wei',region:'yongzhou',x:760,y:430,label:{dx:0,dy:48},notes:'安定郡治临泾，连接凉州与关中的北道要地。'},
    {id:'tianshui',name:'天水',kind:'city',size:'medium',faction:'wei',region:'yongzhou',x:500,y:650,label:{dx:-34,dy:7,anchor:'end'},notes:'按冀县（今甘谷一带）设置的天水郡代表节点，位于上邽西北。魏军由此支援陇右。'},
    {id:'changan',name:'长安',kind:'city',size:'large',faction:'wei',region:'yongzhou',x:1230,y:700,label:{dx:0,dy:50},notes:'关中中枢，魏国在关中的军政核心，也是北伐的最终目标。'},
    {id:'luoyang',name:'洛阳',kind:'city',size:'large',faction:'wei',region:'sili',x:1580,y:710,label:{dx:0,dy:50},notes:'魏国都城，司隶核心。经潼关、函谷关与关中西线相连。'},
    {id:'shangyong',name:'上庸',kind:'city',size:'medium',faction:'wei',region:'jingzhou',x:1330,y:1060,label:{dx:0,dy:50},notes:'汉水上游东出荆州的门户，魏国新城郡所在。'},
    {id:'hanzhong',name:'汉中',kind:'city',size:'medium',faction:'shu',region:'yizhou',x:930,y:990,label:{dx:0,dy:50},notes:'蜀汉北伐的前进基地，汉水上游重镇。阳平关扼其西北。'},
    {id:'zitong',name:'梓潼',kind:'city',size:'medium',faction:'shu',region:'yizhou',x:700,y:1310,label:{dx:32,dy:5,anchor:'start'},notes:'蜀北门户，金牛道南段重镇，位于涪江以东，北接剑阁、南屏成都。'},
    {id:'chengdu',name:'成都',kind:'city',size:'large',faction:'shu',region:'yizhou',x:540,y:1480,label:{dx:-40,dy:5,anchor:'end'},notes:'蜀汉都城，北伐兵粮的根本。北面经绵竹关通往梓潼，西北另由涪水关扼守阴平来路。'},
    {id:'wei-rear',name:'后方城市',shortName:'魏后方',kind:'rear',faction:'wei',region:'sili',x:1660,y:980,label:{dx:0,dy:54},notes:'洛阳以东的魏国腹地郡县聚合，为关中各城提供后援。'},
    {id:'shu-rear',name:'后方城市',shortName:'蜀后方',kind:'rear',faction:'shu',region:'yizhou',x:430,y:1560,label:{dx:0,dy:54},notes:'成都以南的蜀汉郡县聚合，为北伐提供兵粮与补充。'},
    {id:'tongguan',name:'潼关',kind:'pass',faction:'wei',region:'sili',x:1370,y:700,label:{dx:0,dy:33},notes:'关中通往洛阳的东大门，潼关道由此出关。'},
    {id:'hangu',name:'函谷关',kind:'pass',faction:'wei',region:'sili',x:1480,y:700,label:{dx:0,dy:-29},notes:'洛阳西面的关隘，与潼关共同锁住崤函通道。'},
    {id:'wuguan',name:'武关',kind:'pass',faction:'wei',region:'yongzhou',x:1280,y:900,label:{dx:28,dy:6,anchor:'start'},notes:'关中东南关隘，武关道经此通往南阳、上庸。'},
    {id:'yangping',name:'阳平关',kind:'pass',faction:'shu',region:'yizhou',x:740,y:955,label:{dx:-6,dy:-30},notes:'汉中西北门户，陈仓道与金牛道在此交汇，是北伐走廊的锁钥。'},
    {id:'baishui',name:'白水关',kind:'pass',faction:'shu',region:'yizhou',x:550,y:1062,label:{dx:-28,dy:6,anchor:'end'},notes:'蜀汉北境关隘，北接阳平关，南通葭萌、剑阁。'},
    {id:'jiange',name:'剑阁',kind:'pass',faction:'shu',region:'yizhou',x:700,y:1215,label:{dx:-28,dy:6,anchor:'end'},notes:'剑门天险，金牛道上护卫成都北面的雄关。'},
    {id:'jiameng',name:'葭萌关',kind:'pass',faction:'shu',region:'yizhou',x:770,y:1135,label:{dx:0,dy:-30},notes:'昭化一带的要隘，位于剑阁东北，金牛道上的水陆节点。'},
    {id:'fushui',name:'涪水关',kind:'pass',faction:'shu',region:'yizhou',x:505,y:1215,label:{dx:28,dy:6,anchor:'start'},notes:'按平武南坝一带设置的涪江上游关隘示意点，位于梓潼西北，扼守阴平南下支路，南接绵竹关；名称沿用剧本设定，不等同涪县。'},
    {id:'mianzhu',name:'绵竹关',kind:'pass',faction:'shu',region:'yizhou',x:620,y:1440,label:{dx:-30,dy:-6,anchor:'end'},notes:'成都北面最后一道关隘，涪水关失守后即退守此地。'},
    {id:'jieting',name:'街亭',kind:'place',faction:'wei',region:'yongzhou',x:750,y:600,label:{dx:0,dy:-25},notes:'陇山西侧要地。228年马谡失守于此，蜀军第一次北伐由此退兵。'},
    {id:'zuli',name:'祖厉',kind:'place',faction:'wei',region:'liangzhou',x:560,y:365,label:{dx:0,dy:-25},notes:'按会宁郭城驿一带设置的祖厉示意点，作为武威东出安定的中转府；位置与分段里程为剧本规划。'},
    {id:'jincheng',name:'金城',kind:'place',faction:'wei',region:'liangzhou',x:300,y:480,label:{dx:-25,dy:6,anchor:'end'},notes:'按今兰州西固一带的金城县设置，不与金城郡或榆中混同；武威南下陇右的西侧走廊中转府，古址取示意位置。'},
    {id:'xiangwu',name:'襄武',kind:'place',faction:'wei',region:'yongzhou',x:395,y:560,label:{dx:-25,dy:6,anchor:'end'},notes:'曹魏陇西郡治，按今陇西县一带设置，位于天水代表点西北，衔接金城与天水。'},
    {id:'yumi',name:'隃麋',kind:'place',faction:'wei',region:'yongzhou',x:880,y:625,label:{dx:0,dy:-25},notes:'隃（yú）麋，按今千阳一带设置；曹魏时为县，位于陈仓西北，作为街亭—陈仓陇山道的中转府。'},
    {id:'shanggui',name:'上邽',kind:'place',faction:'wei',region:'yongzhou',x:660,y:710,label:{dx:28,dy:5,anchor:'start'},notes:'今天天水市区一带的上邽，位于冀县东南；本图与天水郡代表节点分别标示。'},
    {id:'qishan',name:'祁山',kind:'place',faction:'wei',region:'yongzhou',x:470,y:805,label:{dx:-26,dy:7,anchor:'end'},notes:'礼县一带的祁山，位于渭水以南、上邽西南，是武都通往陇右的北伐通道。'},
    {id:'shiying',name:'石营',kind:'place',faction:'shu',region:'yizhou',x:535,y:855,label:{dx:22,dy:-15,anchor:'start'},notes:'按西和石堡一带设置的蜀军前进据点示意，归蜀为剧本设计；武都北出须先经祁山，再分趋天水或经董亭转攻南安。'},
    {id:'dongting',name:'董亭',kind:'place',faction:'wei',region:'yongzhou',x:390,y:750,label:{dx:-25,dy:14,anchor:'end'},notes:'《三国志·姜维传》记253年出石营、经董亭、围南安；具体古址存考，本图抽象为趋天水与南安的分路点，归魏为剧本设计。'},
    {id:'nanan',name:'南安',kind:'place',faction:'wei',region:'yongzhou',x:285,y:600,label:{dx:-22,dy:-17,anchor:'end'},notes:'陇右南安郡代表府点，非福建南安；按獂道、今陇西—漳县一带示意，253年姜维围攻目标，北接襄武、东通董亭。'},
    {id:'wuzhangyuan',name:'五丈原',kind:'place',faction:'shu',region:'yongzhou',x:1030,y:755,label:{dx:27,dy:6,anchor:'start'},notes:'郿附近渭水南岸、斜谷口西侧的台地，234年诸葛亮驻军与屯田地；本图按剧本架空设计改为蜀方褒斜道出山前哨，魏军退守郿口。'},
    {id:'chencang',name:'陈仓',kind:'place',faction:'wei',region:'yongzhou',x:960,y:690,label:{dx:0,dy:-38},notes:'关中西部重镇，陈仓道北口。由陈仓南下可直抵阳平关。'},
    {id:'mei',name:'郿',kind:'place',faction:'wei',region:'yongzhou',x:1090,y:680,label:{dx:0,dy:-36},notes:'扶风郡要地，褒斜道北口，东距长安不远。'},
    {id:'yinpan',name:'阴盘',kind:'place',faction:'wei',region:'yongzhou',x:875,y:490,label:{dx:-26,dy:5,anchor:'end'},notes:'安定郡东南的阴盘县，泾水谷地要地，是由安定东出长安的第一站。'},
    {id:'qi',name:'漆',kind:'place',faction:'wei',region:'yongzhou',x:1005,y:555,label:{dx:25,dy:5,anchor:'start'},notes:'新平郡治漆县，泾水中游重镇，连接安定与扶风。'},
    {id:'huaili',name:'槐里',kind:'place',faction:'wei',region:'yongzhou',x:1125,y:625,label:{dx:0,dy:-27},notes:'扶风郡槐里县，渭北要地，东距长安不远。'},
    {id:'ziwugu',name:'子午谷',kind:'place',faction:'wei',region:'yongzhou',x:1110,y:880,label:{dx:27,dy:6,anchor:'start'},notes:'秦岭子午道，长安与汉中之间的险道，谷口在长安以南。'},
    {id:'baozhong',name:'褒中',kind:'place',faction:'shu',region:'yizhou',x:945,y:905,label:{dx:-27,dy:5,anchor:'end'},notes:'褒斜道南段，汉中西北门户。'},
    {id:'chian',name:'赤岸',kind:'place',faction:'shu',region:'yizhou',x:1000,y:820,label:{dx:-30,dy:7,anchor:'end'},notes:'褒水峡谷要地，褒斜道中段，北出郿县、南达汉中。'},
    {id:'dingjunshan',name:'定军山',kind:'place',faction:'shu',region:'yizhou',x:830,y:1040,label:{dx:0,dy:34},notes:'汉中西南屏障。219年黄忠在此斩夏侯渊，蜀军遂取汉中。'},
    {id:'wudu',name:'武都',kind:'place',faction:'shu',region:'yizhou',x:620,y:890,label:{dx:-29,dy:5,anchor:'end'},notes:'按郡治下辨（今成县一带）设置的陇南节点，并非今陇南市武都区。229年蜀汉攻取武都、阴平，此图归蜀。'},
    {id:'yinping',name:'阴平',kind:'place',faction:'shu',region:'yizhou',x:400,y:1020,label:{dx:-28,dy:5,anchor:'end'},notes:'阴平道起点，由陇南向川北翻山，经江油方向绕开剑阁；本图以涪水关代表其出山端。'}
  ].map(site=>Object.freeze(site)));
  const terrainTypes=Object.freeze({
    plain:Object.freeze({id:'plain',label:'平原道路',detour:1.12,speed:1}),
    hills:Object.freeze({id:'hills',label:'丘陵道路',detour:1.2,speed:.85}),
    mountain:Object.freeze({id:'mountain',label:'山路',detour:1.3,speed:.75}),
    gorge:Object.freeze({id:'gorge',label:'险峻山道',detour:1.45,speed:.55})
  });
  const roads=Object.freeze([
    // 增补府点拆分旧走廊；分段为规划值，原总里程、地形与正常耗时保持不变。
    {from:'wuwei',to:'zuli',via:[395,285],terrain:'hills',distanceKm:350},
    {from:'zuli',to:'anding',via:[665,390],terrain:'hills',distanceKm:264},
    {from:'wuwei',to:'jincheng',via:[245,380],terrain:'hills',distanceKm:365,label:'金城道'},
    {from:'jincheng',to:'xiangwu',via:[325,535],terrain:'hills',distanceKm:180},
    {from:'xiangwu',to:'tianshui',via:[460,590],terrain:'hills',distanceKm:115},
    {from:'anding',to:'jieting',via:[760,510],terrain:'mountain',distanceKm:188},
    {from:'jieting',to:'shanggui',via:[735,675],terrain:'mountain',distanceKm:62},
    {from:'shanggui',to:'tianshui',via:[580,650],terrain:'hills',distanceKm:48},
    {from:'anding',to:'yinpan',via:[815,450],terrain:'hills',distanceKm:48},
    {from:'yinpan',to:'qi',via:[940,515],terrain:'hills',distanceKm:39},
    {from:'qi',to:'huaili',via:[1070,585],terrain:'hills',distanceKm:109},
    {from:'huaili',to:'changan',via:[1190,665],terrain:'plain',distanceKm:42},
    {from:'jieting',to:'yumi',via:[815,600],terrain:'mountain',distanceKm:135,label:'陇山道'},
    {from:'yumi',to:'chencang',via:[930,645],terrain:'mountain',distanceKm:70},
    {from:'chencang',to:'mei',via:[1025,665],terrain:'plain',distanceKm:41},
    {from:'mei',to:'changan',via:[1160,665],terrain:'plain',distanceKm:118},
    {from:'tianshui',to:'qishan',via:[525,735],terrain:'mountain',distanceKm:81,label:'祁山道'},
    {from:'qishan',to:'shiying',via:[510,820],terrain:'mountain',distanceKm:43},
    {from:'shiying',to:'wudu',via:[575,865],terrain:'mountain',distanceKm:50},
    {from:'qishan',to:'dongting',via:[430,815],terrain:'mountain',distanceKm:60},
    {from:'dongting',to:'tianshui',via:[475,730],terrain:'mountain',distanceKm:40},
    {from:'dongting',to:'nanan',via:[300,730],terrain:'mountain',distanceKm:105},
    {from:'nanan',to:'xiangwu',via:[335,565],terrain:'hills',distanceKm:70},
    {from:'wudu',to:'yangping',via:[675,925],terrain:'mountain',distanceKm:134},
    {from:'wudu',to:'yinping',via:[495,965],terrain:'mountain',distanceKm:173},
    {from:'yinping',to:'fushui',via:[345,1165],terrain:'gorge',distanceKm:330,label:'阴平道'},
    {from:'yangping',to:'hanzhong',via:[835,972],terrain:'mountain',distanceKm:52,label:'金牛道'},
    {from:'dingjunshan',to:'hanzhong',via:[880,1030],terrain:'hills',distanceKm:47},
    {from:'hanzhong',to:'baozhong',via:[936,951],terrain:'hills',distanceKm:34},
    {from:'baozhong',to:'chian',via:[985,850],terrain:'gorge',distanceKm:76},
    {from:'chian',to:'wuzhangyuan',via:[1005,780],terrain:'gorge',distanceKm:120,label:'褒斜道'},
    {from:'wuzhangyuan',to:'mei',via:[1080,730],terrain:'gorge',distanceKm:33},
    {from:'hanzhong',to:'ziwugu',via:[1030,925],terrain:'gorge',distanceKm:201},
    {from:'ziwugu',to:'changan',via:[1150,790],terrain:'gorge',distanceKm:128,label:'子午道'},
    {from:'chencang',to:'yangping',via:[855,820],terrain:'gorge',distanceKm:219,label:'陈仓道'},
    {from:'hanzhong',to:'shangyong',via:[1120,1070],terrain:'mountain',distanceKm:408,label:'汉水道'},
    {from:'shangyong',to:'wuguan',via:[1320,985],terrain:'gorge',distanceKm:219,label:'武关道'},
    {from:'wuguan',to:'changan',via:[1245,805],terrain:'mountain',distanceKm:239},
    {from:'changan',to:'tongguan',via:[1305,692],terrain:'hills',distanceKm:154},
    {from:'tongguan',to:'hangu',via:[1425,692],terrain:'hills',distanceKm:74},
    {from:'hangu',to:'luoyang',via:[1535,692],terrain:'hills',distanceKm:185},
    {from:'luoyang',to:'wei-rear',via:[1660,835],terrain:'hills',distanceKm:215},
    {from:'shangyong',to:'wei-rear',via:[1510,1045],terrain:'hills',distanceKm:250},
    {from:'yangping',to:'baishui',via:[650,1008],terrain:'mountain',distanceKm:174},
    {from:'baishui',to:'jiameng',via:[665,1075],terrain:'gorge',distanceKm:68},
    {from:'jiange',to:'jiameng',via:[750,1185],terrain:'gorge',distanceKm:51},
    {from:'jiange',to:'zitong',via:[715,1260],terrain:'gorge',distanceKm:156},
    // 省略涪县等中间节点；主干与阴平西线在绵竹关汇合，里程为规划估值。
    {from:'zitong',to:'mianzhu',via:[695,1380],terrain:'hills',distanceKm:150},
    {from:'fushui',to:'mianzhu',via:[515,1355],terrain:'hills',distanceKm:138},
    {from:'mianzhu',to:'chengdu',via:[578,1462],terrain:'plain',distanceKm:97},
    {from:'chengdu',to:'shu-rear',via:[485,1520],terrain:'plain',distanceKm:120}
  ].map(road=>Object.freeze(road)));
  // Decorative geography only; the renderer skips glyphs that would cover a site.
  const terrain=Object.freeze({
    ranges:Object.freeze([
      Object.freeze({name:'祁连山',x:100,y:320,count:6,dx:32,dy:24,size:24,label:{x:140,y:280,rotate:30}}),
      Object.freeze({name:'乌鞘岭',x:280,y:400,count:2,dx:22,dy:22,size:18,label:{x:165,y:450,rotate:35}}),
      Object.freeze({name:'陇山',x:820,y:440,count:6,dx:9,dy:45,size:23,label:{x:785,y:530,rotate:80}}),
      Object.freeze({name:'秦岭',x:720,y:835,count:9,dx:75,dy:-1,size:24,label:{x:1180,y:795,rotate:0}}),
      Object.freeze({name:'大巴山',x:780,y:1110,count:6,dx:80,dy:-4,size:22,label:{x:1120,y:1170,rotate:-3}}),
      Object.freeze({name:'岷山',x:250,y:1210,count:5,dx:18,dy:70,size:24,label:{x:200,y:1345,rotate:78}}),
      Object.freeze({name:'子午岭',x:1010,y:440,count:4,dx:36,dy:34,size:20,label:{x:1110,y:420,rotate:25}})
    ]),
    rivers:Object.freeze([
      // 黄河西段经金城附近北折，东段在潼关附近转东；与渭水共用汇入口。
      Object.freeze({name:'黄河',path:'M80 550C145 530 230 520 285 495C340 465 335 415 375 370C430 300 540 245 650 210C900 150 1190 180 1360 190C1480 190 1460 420 1430 570C1410 665 1405 690 1440 700C1550 690 1650 640 1780 615',label:{x:1455,y:430,rotate:82}}),
      Object.freeze({name:'渭水',path:'M340 650C410 635 460 640 510 655C580 675 640 680 720 700C900 720 1030 705 1150 722C1270 740 1360 712 1440 700',label:{x:1290,y:730,rotate:-4}}),
      Object.freeze({name:'泾水',path:'M720 435C780 515 830 575 920 620C1010 665 1090 700 1175 722',label:{x:940,y:645,rotate:35}}),
      Object.freeze({name:'汉水',path:'M720 1018C850 1008 970 1060 1090 1052C1230 1042 1350 1010 1470 1020C1580 1028 1680 1002 1780 992',label:{x:1470,y:1003,rotate:-2}}),
      Object.freeze({name:'嘉陵江',path:'M680 1025C700 1085 745 1105 780 1135C830 1195 865 1285 920 1380',label:{x:845,y:1265,rotate:67}}),
      Object.freeze({name:'涪水',path:'M420 1110C430 1170 470 1200 500 1230C540 1290 560 1340 650 1390C740 1460 800 1530 870 1600',label:{x:650,y:1425,rotate:42}})
    ])
  });
  const factionDefs=Object.freeze([
    Object.freeze({id:'wei',name:'魏',color:'#536c91',ink:'#f8f5ea',leaderId:'caorui',capitalId:'luoyang',technologyProfile:'jiufaWei'}),
    Object.freeze({id:'shu',name:'蜀',color:'#427568',ink:'#f8f5ea',leaderId:'liushan',capitalId:'chengdu',technologyProfile:'jiufaShu'})
  ]);
  // 253/1 has no appearance node of its own; use the latest prior snapshot (249/1).
  // Only these 249–253 casualties stay on the roster; everyone else dead by 253 is still dropped.
  const relaxedDeathIds=Object.freeze(['sima','caoshuang','heyan','huanfan','xumiao','tianyu','dengzhi','menghuo','mazhong']);
  // 本图以特殊武将「九伐孤忠｜姜维」取代普通姜维：普通姜维整条排除，特殊武将按刘禅归属入蜀。
  // 曹芳 232 年生、239 年才入嗣为皇位继承人，开局 234 年 10 月他只有两岁，整条排除；
  // 本图的魏帝是曹叡（226—239 在位），他在 249/1 表里已记为 x，靠 heroOverrides 强制入册。
  const excludedHeroIds=Object.freeze(['jiangwei','caofang','s_lvbu','s_chengong','s_cao','s_yuanshao','s_zhang','s_lumeng']);
  // 名册再放宽一档：诸葛亮卒年（234 年）及以后仍在世的九名魏蜀将官按 253 年归属留册，
  // 他们在 249/1 表里已记为 x，所以要用 heroOverrides 直接指定归属，ignoreDeaths 管不到。
  // 羊祜 253 年在野且默认城濮阳不在本图，直接编入魏。
  // 曹叡走同一套：239 年卒、249/1 表记 x，但 234 年 10 月开局他是在位魏帝，必须入册并驻洛阳。
  const lateOfficerIds=Object.freeze(['chenqun','xinpi','yanghu','manchong','huangquan','jiangwan','wangping','madai','weiyan']);
  const heroOverrides=Object.freeze({
    caorui:Object.freeze({assignment:'曹叡'}),
    xiahouba:Object.freeze({assignment:'刘禅'}),
    s_jiangwei:Object.freeze({assignment:'刘禅'}),
    chenqun:Object.freeze({assignment:'曹芳'}),
    xinpi:Object.freeze({assignment:'曹芳'}),
    yanghu:Object.freeze({assignment:'曹芳'}),
    manchong:Object.freeze({assignment:'曹芳'}),
    huangquan:Object.freeze({assignment:'曹芳'}),
    jiangwan:Object.freeze({assignment:'刘禅'}),
    wangping:Object.freeze({assignment:'刘禅'}),
    madai:Object.freeze({assignment:'刘禅'}),
    weiyan:Object.freeze({assignment:'刘禅'})
  });
  // The 249/1 workbook lines late Wei under 曹芳/司马懿 and Shu under 刘禅; fold those labels into the two scenario factions.
  const factionAliases=Object.freeze({
    曹操:'魏',曹丕:'魏',曹叡:'魏',曹芳:'魏',曹爽:'魏',司马懿:'魏',司马师:'魏',司马昭:'魏',曹髦:'魏',曹奂:'魏',
    刘备:'蜀',刘禅:'蜀'
  });
  const appearanceRoster=appearances.buildRoster({year:253,month:1,exclude:excludedHeroIds,overrides:heroOverrides,ignoreDeaths:relaxedDeathIds});
  const heroes=Object.freeze(appearanceRoster.map(hero=>{
    if(hero.status!=='faction')return hero;
    const faction=factionAliases[hero.assignment];
    return faction?Object.freeze({...hero,faction}):Object.freeze({...hero,status:'unconfigured',faction:null,reason:'missing-faction'});
  }));
  const factions=Object.freeze(factionDefs.map(faction=>Object.freeze({
    ...faction,
    heroIds:Object.freeze(heroes.filter(hero=>hero.status==='faction'&&hero.faction===faction.name).map(hero=>hero.id))
  })));
  const byId=Object.freeze(Object.fromEntries(sites.map(site=>[site.id,site])));
  const siteOwners=Object.freeze(Object.fromEntries(sites.map(site=>[site.id,site.faction])));
  const factionSites=Object.freeze(Object.fromEntries(factions.map(faction=>{
    const owned=sites.filter(site=>site.faction===faction.id);
    return [faction.id,Object.freeze({
      cityIds:Object.freeze(owned.filter(site=>site.kind==='city').map(site=>site.id)),
      passIds:Object.freeze(owned.filter(site=>site.kind==='pass').map(site=>site.id)),
      placeIds:Object.freeze(owned.filter(site=>site.kind==='place').map(site=>site.id)),
      rearIds:Object.freeze(owned.filter(site=>site.kind==='rear').map(site=>site.id)),
      siteIds:Object.freeze(owned.map(site=>site.id))
    })];
  })));
  // 初始驻将按剧本配置：后方城市不驻人，关口与前线小据点可驻守；资料表只记录势力归属。
  const garrisons=Object.freeze(Object.fromEntries(Object.entries({
    luoyang:['caorui','simashi','simazhao','simafu','xinxianying','sima','chenqun'],
    changan:['caoshuang','xinpi','manchong'],
    tianshui:['dengai'],
    shangyong:['yanghu','huangquan'],
    wuwei:['wangchang'],
    anding:['tianyu'],
    tongguan:['zhugedan'],
    hangu:['xiahouxuan'],
    wuguan:['wangji'],
    chencang:['guohuai'],
    jieting:['guanqiujian'],
    qishan:['chentai'],
    mei:['zhonghui'],
    nanan:['xumiao'],
    shanggui:['heyan'],
    dongting:['huanfan'],
    hanzhong:['zhangyi','liaohua','fuqian','wangping','madai','weiyan'],
    yangping:['s_jiangwei','xiahouba'],
    baishui:['zhangni'],
    jiange:['huoyi'],
    jiameng:['luoxian'],
    fushui:['mazhong'],
    mianzhu:['guanyinping'],
    wudu:['menghuo'],
    shiying:['liuyin'],
    yinping:['huangchong'],
    dingjunshan:['zongyu'],
    baozhong:['dongjue'],
    chian:['fanjian'],
    zitong:['jiangwan'],
    chengdu:['liushan','feiyi','qiaozhou','zhangshao','dengzhi']
  }).map(([siteId,ids])=>[siteId,Object.freeze(ids)])));
  const initialHeroCities=Object.freeze(Object.fromEntries(Object.entries(garrisons).flatMap(([siteId,ids])=>ids.map(id=>[id,siteId]))));
  const heroById=Object.freeze(Object.fromEntries(heroes.map(hero=>[hero.id,hero])));
  const factionNameById=Object.freeze(Object.fromEntries(factions.map(faction=>[faction.id,faction.name])));
  for(const [siteId,ids] of Object.entries(garrisons)){
    const site=byId[siteId];
    if(!site||site.kind==='rear')throw new Error(`武将驻城配置了后方或无效据点 ${siteId}`);
    for(const id of ids){
      const hero=heroById[id];
      if(!hero||hero.status!=='faction'||hero.faction!==factionNameById[site.faction])throw new Error(`武将 ${id} 的驻城与势力不符`);
    }
  }
  const stationed=new Set(Object.values(garrisons).flat());
  if(stationed.size!==Object.keys(initialHeroCities).length)throw new Error('武将驻城配置重复');
  for(const hero of heroes)if(hero.status==='faction'&&!stationed.has(hero.id))throw new Error(`武将 ${hero.id} 缺少驻城`);
  for(const id of lateOfficerIds){
    const hero=heroById[id];
    if(!hero||hero.status!=='faction'||!stationed.has(id))throw new Error(`放宽留册的将官 ${id} 未入册或未配置驻城`);
    if(hero.death===null||hero.death<234)throw new Error(`放宽留册的将官 ${id} 不属于诸葛亮死后的时间线`);
  }
  const heroSource='武将归属与登场状态取公共登场资料：以227/2与249/1表为参照，取249/1快照建立253年1月名册；为丰富名册，249年1月后去世的9人仍保留在册（司马懿、曹爽、何晏、桓范、徐邈、田豫、邓芝、孟获、马忠），不按253年卒年剔除。另放宽到诸葛亮卒年（234年及以后）仍在世的9人：魏的陈群、辛毗、满宠、黄权与在野的羊祜，蜀的蒋琬、王平、马岱、魏延，用 heroOverrides 直接指定归属并配置驻城，不再按卒年剔除。夏侯霸249年后入蜀，本图按253年改属蜀。开局纪年234年10月的魏帝是曹叡（226—239在位），他在249/1表里已记为x，同样用 heroOverrides 强制入册并驻洛阳；曹芳232年生、239年才入嗣，开局只有两岁，整条排除不入本图名册。普通姜维不列入本图名册，改由特殊武将「九伐孤忠｜姜维」按编辑表第263行入册，四维与九伐／天任取自该条。驻城为剧本配置，资料表只记所属势力。';
  function links(id){
    return roads.filter(road=>road.from===id||road.to===id).map(road=>Object.freeze({...road,other:road.from===id?road.to:road.from}));
  }
  function neighbors(id){return links(id).map(link=>byId[link.other]);}
  const roadKey=(a,b)=>a<b?`${a}|${b}`:`${b}|${a}`;
  const roadByPair=new Map(roads.map(road=>[roadKey(road.from,road.to),road]));
  function roadBetween(a,b){return roadByPair.get(roadKey(a,b))||null;}
  // AI 进攻硬性避开这些秦岭／汉水／阴平险路：此前的减速和伤害折损只会降低评分，
  // 对战略目标仍可能不够。此表只参与新攻击目标筛选，不封道路，不影响支援、调遣或旧军令。
  const aiAttackBlockedRoads=Object.freeze([
    Object.freeze(['hanzhong','ziwugu']),Object.freeze(['ziwugu','changan']),
    Object.freeze(['hanzhong','shangyong']),Object.freeze(['wudu','yinping']),
    Object.freeze(['yinping','fushui'])
  ]);
  const aiAttackBlockedRoadKeys=new Set(aiAttackBlockedRoads.map(([from,to])=>roadKey(from,to)));
  for(const [from,to] of aiAttackBlockedRoads)if(!roadByPair.has(roadKey(from,to)))throw new Error(`AI进攻禁行道路未登记：${from}-${to}`);
  function aiAttackRoadBlocked(from,to){return aiAttackBlockedRoadKeys.has(roadKey(from,to));}
  const baseSpeedKmPerSecond=6;
  const travelByRoad=new Map(),adjacency=new Map(sites.map(site=>[site.id,[]]));
  for(const road of roads){
    const type=terrainTypes[road.terrain];
    if(!type)throw new Error(`未知地形 ${road.terrain}：${road.from}-${road.to}`);
    travelByRoad.set(roadKey(road.from,road.to),Object.freeze({
      distanceKm:road.distanceKm,
      speedFactor:type.speed,
      terrainId:type.id,
      terrain:type.label,
      terrainTags:Object.freeze([type.id]),
      baseSeconds:road.distanceKm/(baseSpeedKmPerSecond*type.speed)
    }));
    adjacency.get(road.from).push(Object.freeze({to:road.to,road}));
    adjacency.get(road.to).push(Object.freeze({to:road.from,road}));
  }
  for(const edges of adjacency.values())Object.freeze(edges);
  function travel(a,b){return travelByRoad.get(roadKey(a,b))??null;}
  // 历史行军与地形作为依据；逐段减速均为游戏平衡值，不预演历史事件。
  const marchModifiers=Object.freeze([
    // 子午谷两侧双向重减速：既体现险道，也让 AI 的直达进攻评分计入更长行军时间。
    {id:'ziwugu-extra-slow',label:'子午道险阻',speedDelta:-.4,pairs:[['hanzhong','ziwugu'],['ziwugu','changan']]},
    {id:'yinping-extra-slow',label:'阴平绝险',speedDelta:-.35,pairs:[['yinping','fushui']]},
    {id:'wudu-yinping-slow',label:'阴平北道崎岖',speedDelta:-.6,pairs:[['wudu','yinping']]},
    {id:'wudu-yangping-slow',label:'陇南山道',speedDelta:-.1,pairs:[['wudu','yangping']]},
    {id:'baoxie-extra-slow',label:'褒斜栈道',speedDelta:-.1,pairs:[['hanzhong','baozhong'],['baozhong','chian'],['chian','wuzhangyuan'],['wuzhangyuan','mei']]},
    {id:'chencang-extra-slow',label:'陈仓谷道',speedDelta:-.15,pairs:[['chencang','yangping']]},
    {id:'hanshui-extra-slow',label:'汉水峡谷',speedDelta:-.45,pairs:[['hanzhong','shangyong']]},
    {id:'baishui-extra-slow',label:'白水山道',speedDelta:-.1,pairs:[['yangping','baishui']]},
    {id:'jiange-extra-slow',label:'剑阁险径',speedDelta:-.15,pairs:[['baishui','jiameng'],['jiange','jiameng']]}
  ].map(({id,label,speedDelta,pairs})=>{
    const keys=Object.freeze(pairs.map(([from,to])=>roadKey(from,to)));
    return Object.freeze({id,label,speedDelta,roadKeys:keys,
      apply:({from,to})=>keys.includes(roadKey(from,to))?{speedDelta}:null});
  }));
  // 关口常驻免伤：数值只写在下面这一处，战斗与 UI 共用同一份配置，不按 id 特判。
  const passDefenseConfig=Object.freeze({
    generalReduction:0.2,
    extraReductions:Object.freeze([
      Object.freeze({siteId:'jiange',label:'剑门天险',extra:0.1})
    ])
  });
  const reductionPercent=value=>`${Math.round(value*100)}%`;
  function assertReductionValue(value,label){
    if(!Number.isFinite(value)||value<0||value>=1)throw new TypeError(`${label}必须是 [0,1) 内的有限数`);
  }
  // 通用值与额外值在本规则内部加算（剑阁 0.2+0.1=0.3），不是逐层相乘。
  function passReductionTable(config){
    assertReductionValue(config.generalReduction,'关口通用免伤');
    const entries=sites.filter(site=>site.kind==='pass');
    if(!entries.length)throw new TypeError('关口免伤规则找不到任何 pass 据点');
    const reductions=Object.fromEntries(entries.map(site=>[site.id,config.generalReduction]));
    for(const entry of config.extraReductions){
      if(!(entry&&typeof entry==='object'&&typeof entry.siteId==='string'))throw new TypeError('关口免伤额外项必须是带 siteId 的对象');
      if(!Object.prototype.hasOwnProperty.call(reductions,entry.siteId))throw new TypeError(`关口免伤额外项 ${entry.siteId} 不是现有关口`);
      if(reductions[entry.siteId]!==config.generalReduction)throw new TypeError(`关口免伤额外项 ${entry.siteId} 重复登记`);
      assertReductionValue(entry.extra,`关口 ${entry.siteId} 的额外免伤`);
      if(entry.extra<=0)throw new TypeError(`关口 ${entry.siteId} 的额外免伤必须大于 0`);
      const total=Number((config.generalReduction+entry.extra).toFixed(4));
      assertReductionValue(total,`关口 ${entry.siteId} 的合计免伤`);
      reductions[entry.siteId]=total;
    }
    return Object.freeze(reductions);
  }
  const passReductions=passReductionTable(passDefenseConfig);
  const passExtraSummary=passDefenseConfig.extraReductions.length?`，其中${passDefenseConfig.extraReductions.map(entry=>`${byId[entry.siteId].name}共降低${reductionPercent(passReductions[entry.siteId])}`).join('、')}`:'';
  const passDefenseSummary=`所有关口守军受到的最终伤害额外降低${reductionPercent(passDefenseConfig.generalReduction)}${passExtraSummary}，永久生效`;
  // 免伤作用在守军受到的伤害上，因此只在攻城方造成伤害时按 road.to（被攻据点）折算。
  function passDamageFactor(road){
    if(!road)return 1;
    const reduction=passReductions[road.to];
    return reduction===undefined?1:1-reduction;
  }
  const combatRules=Object.freeze({
    expeditionDistance:Object.freeze({freeKm:50,stepKm:50,grainPerStep:.2,moralePerStep:5,maxSteps:4}),
    fieldDamageFactor:0.9,
    siegeAttackDamageFactor:0.9,
    siegeDefenseDamageFactor:1,
    passDefense:Object.freeze({
      generalReduction:passDefenseConfig.generalReduction,
      extraReductions:passDefenseConfig.extraReductions,
      reductions:passReductions,
      summary:passDefenseSummary
    }),
    roadDamageRules:Object.freeze([
      Object.freeze({id:'yinping-cliff-damage',label:'阴平缘崖',from:'yinping',to:'fushui',factor:.75}),
      Object.freeze({id:'yinping-north-damage',label:'阴平北道狭险',from:'wudu',to:'yinping',factor:.6}),
      Object.freeze({id:'chencang-valley-damage',label:'陈仓谷道作战受限',from:'chencang',to:'yangping',factor:.9}),
      Object.freeze({id:'hanshui-valley-damage',label:'汉水峡谷作战受限',from:'hanzhong',to:'shangyong',factor:.8}),
      Object.freeze({id:'ziwugu-south-damage',label:'子午谷南道栈险',from:'hanzhong',to:'ziwugu',factor:.8}),
      Object.freeze({id:'ziwugu-north-damage',label:'子午谷北道栈险',from:'ziwugu',to:'changan',factor:.8})
    ]),
    note:`野战中部队造成伤害×0.9；攻城方造成伤害×0.9；守城方造成伤害×1，既不受道路减益也不受关口免伤影响（关口免伤只减免守军受到的伤害）。${passDefenseSummary}；免伤倍率与基础攻城倍率、道路倍率相乘。战斗规则已接入九伐战局结算。`
  });
  // 可选道路对野战双方及沿该道路攻城的一方生效；不包含基础地形倍率。
  function combatDamageFactor(mode,role,road,roadRelief=0){
    if(road!==undefined&&(!isPlainObject(road)||!roadBetween(road.from,road.to)))throw new TypeError('战斗道路必须为相邻据点的 {from,to}');
    const rule=road&&combatRules.roadDamageRules.find(item=>roadKey(item.from,item.to)===roadKey(road.from,road.to));
    const roadFactor=rule?rule.factor+(1-rule.factor)*roadRelief:1;
    if(mode==='field')return combatRules.fieldDamageFactor*roadFactor;
    if(mode==='siege'){
      if(role==='attacker')return combatRules.siegeAttackDamageFactor*roadFactor*passDamageFactor(road);
      if(role==='defender')return combatRules.siegeDefenseDamageFactor;
      throw new TypeError('攻城伤害需要 role 为 attacker 或 defender');
    }
    throw new TypeError(`未知战斗模式 ${mode}`);
  }
  const emptyModifiers=Object.freeze([]);
  function normalizeOptions(options){
    if(options===undefined||options===null)return {modifiers:marchModifiers,context:undefined};
    if(!isPlainObject(options))throw new TypeError('行军选项必须是对象');
    const extra=options.modifiers??emptyModifiers;
    if(!Array.isArray(extra))throw new TypeError('行军修正 modifiers 必须是数组');
    for(let index=0;index<extra.length;index++)modifierRule(extra[index],index);
    return {modifiers:extra.length?Object.freeze([...marchModifiers,...extra]):marchModifiers,context:options.context};
  }
  function modifierRule(modifier,index){
    if(typeof modifier==='function')return {id:`modifier-${index+1}`,apply:payload=>modifier(payload)};
    if(isPlainObject(modifier)&&typeof modifier.apply==='function')return modifier;
    throw new TypeError(`第 ${index+1} 个行军修正必须是函数或带 apply 的对象`);
  }
  function modifierChange(result,index,rule){
    if(typeof result==='number')result={speedFactor:result};
    if(!isPlainObject(result))throw new TypeError(`第 ${index+1} 个行军修正的返回值无效`);
    const {speedFactor,speedDelta,timeMultiplier,addSeconds}=result;
    if(speedFactor===undefined&&speedDelta===undefined&&timeMultiplier===undefined&&addSeconds===undefined)throw new TypeError(`第 ${index+1} 个行军修正没有速度、耗时或加时字段`);
    for(const [key,value] of [['speedFactor',speedFactor],['speedDelta',speedDelta],['timeMultiplier',timeMultiplier],['addSeconds',addSeconds]])if(value!==undefined&&!Number.isFinite(value))throw new TypeError(`第 ${index+1} 个行军修正的 ${key} 必须是有限数字`);
    if(speedFactor!==undefined&&speedFactor<=0)throw new TypeError(`第 ${index+1} 个行军修正的 speedFactor 必须大于 0`);
    if(timeMultiplier!==undefined&&timeMultiplier<=0)throw new TypeError(`第 ${index+1} 个行军修正的 timeMultiplier 必须大于 0`);
    return {id:String(result.id??rule.id??`modifier-${index+1}`),label:String(result.label??rule.label??''),speedFactor,speedDelta,timeMultiplier,addSeconds};
  }
  function marchProfileFor(from,to,{modifiers,context}){
    const base=travel(from,to);
    if(!base)return null;
    let speedMultiplier=1,speedDelta=0,timeMultiplier=1,addSeconds=0;
    const effectiveSpeed=()=>base.speedFactor*speedMultiplier+speedDelta;
    const currentSeconds=()=>Math.max(0,base.baseSeconds*(base.speedFactor/effectiveSpeed())*timeMultiplier+addSeconds);
    const applied=[];
    for(let index=0;index<modifiers.length;index++){
      const rule=modifierRule(modifiers[index],index);
      const current=Object.freeze({
        from,to,distanceKm:base.distanceKm,terrainId:base.terrainId,terrain:base.terrain,
        baseSpeedFactor:base.speedFactor,speedFactor:effectiveSpeed(),baseSeconds:base.baseSeconds,
        seconds:currentSeconds(),timeMultiplier,addSeconds
      });
      const result=rule.apply({from,to,base:current,context});
      if(result===undefined||result===null)continue;
      const change=modifierChange(result,index,rule);
      if(change.speedFactor!==undefined)speedMultiplier*=change.speedFactor;
      if(change.speedDelta!==undefined)speedDelta+=change.speedDelta;
      if(change.timeMultiplier!==undefined)timeMultiplier*=change.timeMultiplier;
      if(change.addSeconds!==undefined)addSeconds+=change.addSeconds;
      const speed=effectiveSpeed(),seconds=currentSeconds();
      if(!(speed>0))throw new RangeError(`第 ${index+1} 个行军修正使速度降至 0 或以下`);
      if(!Number.isFinite(seconds)||!Number.isFinite(speed))throw new RangeError(`第 ${index+1} 个行军修正产生了无效耗时`);
      const record={id:change.id,label:change.label};
      if(change.speedFactor!==undefined)record.speedFactor=change.speedFactor;
      if(change.speedDelta!==undefined)record.speedDelta=change.speedDelta;
      if(change.timeMultiplier!==undefined)record.timeMultiplier=change.timeMultiplier;
      if(change.addSeconds!==undefined)record.addSeconds=change.addSeconds;
      applied.push(Object.freeze(record));
    }
    return Object.freeze({
      from,to,distanceKm:base.distanceKm,terrainId:base.terrainId,terrain:base.terrain,
      baseSpeedFactor:base.speedFactor,speedFactor:effectiveSpeed(),baseSeconds:base.baseSeconds,
      seconds:currentSeconds(),timeMultiplier,addSeconds,modifiers:Object.freeze(applied)
    });
  }
  function marchProfile(a,b,options){return marchProfileFor(a,b,normalizeOptions(options));}
  function marchTime(a,b,options){
    const profile=marchProfile(a,b,options);
    return profile?profile.seconds:null;
  }
  // Dijkstra over normal march seconds; modifiers can change both the cost and the chosen road.
  function route(a,b,options,allows=()=>true){
    if(!byId[a]||!byId[b])return null;
    const normalized=normalizeOptions(options);
    if(a===b)return [a];
    const costs=new Map([[a,0]]),previous=new Map(),settled=new Set();
    while(settled.size<sites.length){
      let current=null,best=Infinity;
      for(const site of sites){const cost=costs.get(site.id);if(!settled.has(site.id)&&cost!==undefined&&cost<best){current=site.id;best=cost;}}
      if(current===null)break;
      settled.add(current);
      if(current===b)break;
      for(const edge of adjacency.get(current)){
        if(settled.has(edge.to)||!allows(edge.to))continue;
        const next=best+(marchProfileFor(current,edge.to,normalized)?.seconds??Infinity);
        if(next<(costs.get(edge.to)??Infinity)){costs.set(edge.to,next);previous.set(edge.to,current);}
      }
    }
    if(!settled.has(b))return null;
    const path=[b];while(path[0]!==a)path.unshift(previous.get(path[0]));
    return path;
  }
  function routePlan(a,b,options,allows){
    if(!byId[a]||!byId[b])return null;
    const path=route(a,b,options,allows);
    if(!path)return null;
    const legs=[];let distanceKm=0,seconds=0;
    for(let index=1;index<path.length;index++){
      const leg=marchProfile(path[index-1],path[index],options);
      legs.push(leg);distanceKm+=leg.distanceKm;seconds+=leg.seconds;
    }
    return Object.freeze({from:a,to:b,path:Object.freeze(path),legs:Object.freeze(legs),distanceKm,seconds});
  }
  // 据点容量与生产规则：集中在本表，不写进 site 对象；引擎经 siteRules 读取并用于战局结算。
  // 城池与关口沿用全国战局既有标准（自动征兵上限×1.5＝驻军容量，×5＝粮仓／金库容量；关口取全国关仓常数）。
  const rearProductionRatio=2.5;
  const ruleFields=Object.freeze({
    autoRecruitLimit:'number',garrisonCapacity:'number',granaryCapacity:'number',vaultCapacity:'number',
    maxDurability:'numberOrNull',defense:'numberOrNull',recruitmentBase:'number',grainBase:'number',moneyBase:'number',
    hasFortification:'boolean',hasPublicSupport:'boolean',canAppointGovernor:'boolean'
  });
  const ruleDefaults=Object.freeze({hasFortification:true,hasPublicSupport:true,canAppointGovernor:true});
  function ruleProfile(id,label,values){
    return Object.freeze({id,label,...ruleDefaults,...values});
  }
  const profiles=Object.freeze({
    // 本图没有小城；这一档只作为“小据点必须全部低于小城”的参照标准。
    'city-small':ruleProfile('city-small','小城',Object.freeze({autoRecruitLimit:1000,garrisonCapacity:1500,granaryCapacity:5000,vaultCapacity:5000,maxDurability:60,defense:.15,recruitmentBase:1.2,grainBase:2.4,moneyBase:.7})),
    'city-medium':ruleProfile('city-medium','中城',Object.freeze({autoRecruitLimit:1200,garrisonCapacity:1800,granaryCapacity:6000,vaultCapacity:6000,maxDurability:80,defense:.22,recruitmentBase:1.6,grainBase:3,moneyBase:1.1})),
    'city-large':ruleProfile('city-large','大城',Object.freeze({autoRecruitLimit:1400,garrisonCapacity:2100,granaryCapacity:7000,vaultCapacity:7000,maxDurability:100,defense:.3,recruitmentBase:2,grainBase:4,moneyBase:1.7})),
    // 关口有城防与士气，但不设民心、不可任命内政官，也不自动征兵、不产粮产钱。
    pass:ruleProfile('pass','关口',Object.freeze({autoRecruitLimit:0,garrisonCapacity:1200,granaryCapacity:12000,vaultCapacity:3000,maxDurability:80,defense:.3,recruitmentBase:0,grainBase:0,moneyBase:0,hasPublicSupport:false,canAppointGovernor:false})),
    // 小据点档：2026-11-02 起三项容量上限各 +200 兵／+400 粮／+100 钱，仍是全图最低档（严格低于小城）。
    // 扩容只改这一处基础值，历史特性按倍率乘在档值上，因此新增部分照常吃增益；自动征兵上限与产量不动。
    place:ruleProfile('place','小据点',Object.freeze({autoRecruitLimit:700,garrisonCapacity:1200,granaryCapacity:3900,vaultCapacity:3600,maxDurability:45,defense:.12,recruitmentBase:.9,grainBase:1.6,moneyBase:.5})),
    // 后方城市：无城防、无民心、不可任命内政官；征兵上限与驻军容量一致，余粮兵钱可自动直送邻点。
    rear:ruleProfile('rear','后方城市',Object.freeze({autoRecruitLimit:3200,garrisonCapacity:3200,granaryCapacity:16000,vaultCapacity:12000,maxDurability:null,defense:null,recruitmentBase:2.4,grainBase:4.8,moneyBase:2,hasFortification:false,hasPublicSupport:false,canAppointGovernor:false}))
  });
  // 单点覆盖：集中登记只与规则档不同的字段，其余继续沿用该档数值；UI 不按 id 特判。
  // 蜀汉凭险固守的剧本设计：全部蜀属关口驻军上限在关口档上 +200，
  // 阳平关与剑阁作为北伐锁钥与成都屏障各再 +100；汉中作为兵粮集散地在城档上 +300。
  const shuPassBonus=Object.freeze({front:200,key:300});
  // 子午谷与阴平是两条只能沿栈道上行的险道，刻意压在小据点档之下：驻军 −400、粮仓 −1000、金库 −2000，
  // 三项产量另按绝对值定档（征兵 .2、产粮 .8、税收 .1），让这两处只能靠邻点直送维持，不给自己留成建制屯驻与自养的余量。
  const hazardPlace=Object.freeze({garrisonCapacity:profiles.place.garrisonCapacity-400,granaryCapacity:profiles.place.granaryCapacity-1000,vaultCapacity:profiles.place.vaultCapacity-2000,recruitmentBase:.2,grainBase:.8,moneyBase:.1});
  const siteOverrides=Object.freeze({
    yangping:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.key}),
    jiange:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.key}),
    baishui:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),
    jiameng:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),
    fushui:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),
    mianzhu:Object.freeze({garrisonCapacity:profiles.pass.garrisonCapacity+shuPassBonus.front}),
    hanzhong:Object.freeze({garrisonCapacity:profiles['city-medium'].garrisonCapacity+300}),
    ziwugu:hazardPlace,
    yinping:hazardPlace
  });
  // 覆盖表必须与「蜀属关口」名单严格一致，地图归属若再调整不会漏关。
  for(const site of sites){
    const overridden=Object.hasOwn(siteOverrides,site.id);
    if(site.kind==='pass'&&site.faction==='shu'&&!overridden)throw new Error(`蜀属关口 ${site.id} 缺少驻军上限覆盖`);
    if(overridden&&site.kind==='pass'&&site.faction!=='shu')throw new Error(`关口 ${site.id} 不属于蜀方却被覆盖驻军上限`);
  }
  // 历史特性：以相对规则档基础值的百分比倍率集中登记；解析顺序为规则档 → 历史倍率 →
  // siteOverrides 绝对覆盖 → siteRules 临时绝对覆盖（临时覆盖不回写）。倍率是游戏化设计值，不是史实测量。
  const bonusFields=Object.freeze({
    autoRecruitLimit:Object.freeze({label:'自动征兵上限',round:'integer'}),
    garrisonCapacity:Object.freeze({label:'驻军上限',round:'integer'}),
    granaryCapacity:Object.freeze({label:'粮仓上限',round:'integer'}),
    vaultCapacity:Object.freeze({label:'金库上限',round:'integer'}),
    maxDurability:Object.freeze({label:'城防上限',round:'integer'}),
    defense:Object.freeze({label:'城防减伤',round:'rate'}),
    recruitmentBase:Object.freeze({label:'基础征兵',round:'rate'}),
    grainBase:Object.freeze({label:'基础产粮',round:'rate'}),
    moneyBase:Object.freeze({label:'基础税收',round:'rate'})
  });
  function assertBonusMultipliers(multipliers,label){
    if(!isPlainObject(multipliers))throw new TypeError(`${label} 的倍率表必须是对象`);
    const fields=Object.keys(multipliers);
    if(!fields.length)throw new TypeError(`${label} 的倍率表为空`);
    for(const field of fields){
      if(!bonusFields[field]||!ruleFields[field])throw new TypeError(`${label} 含未知历史特性字段 ${field}`);
      const multiplier=multipliers[field];
      if(!Number.isFinite(multiplier)||multiplier<=0)throw new TypeError(`${label} 的 ${field} 倍率必须是大于 0 的有限数`);
    }
    return Object.freeze(multipliers);
  }
  function siteBonus(label,basis,multipliers){
    return Object.freeze({label,basis,multipliers:assertBonusMultipliers(multipliers,`历史特性 ${label}`)});
  }
  const siteBonuses=Object.freeze({
    chencang:siteBonus('陈仓重镇','《三国志·曹真传》记曹真预判诸葛亮再出陈仓、令郝昭治城，陈仓道北口转运重镇；倍率为设计值。',{granaryCapacity:2,maxDurability:4/3,defense:1.25}),
    dingjunshan:siteBonus('定军粮垒','汉中争夺中的粮秣与屏障节点抽象，倍率为设计值，史书未给出比例。',{grainBase:1.4}),
    hanzhong:siteBonus('北伐总仓','蜀汉北伐长期前进基地与兵粮集散地。',{granaryCapacity:1.5,vaultCapacity:1.25}),
    chengdu:siteBonus('天府根本','成都平原为蜀汉根本，北伐兵粮之源。',{grainBase:1.25}),
    shanggui:siteBonus('陇右郡治','天水郡治，陇右军政集结点。',{garrisonCapacity:1.2}),
    changan:siteBonus('关中中枢','关中军政核心，经济修正与既有设定同方向。',{moneyBase:1.3}),
    luoyang:siteBonus('魏都财赋','魏国都城与司隶核心。',{moneyBase:1.45}),
    tongguan:siteBonus('关中东门','潼关道出关隘口，与函谷关共锁崤函通道。',{maxDurability:1.25,defense:1.2}),
    yangping:siteBonus('汉中锁钥','陈仓道与金牛道在此交汇，扼汉中西北门户。',{maxDurability:1.1875,defense:7/6}),
    jiange:siteBonus('剑门天险','剑阁绝壁，金牛道上护卫成都北面的雄关。',{maxDurability:1.25,defense:1.2}),
    shiying:siteBonus('北出前营','《三国志·姜维传》记北伐出石营；设计为依赖后方补给的前进仓营，扩容但降低自产粮，非史料测量。',{granaryCapacity:1.5,garrisonCapacity:1.2,grainBase:.75}),
    qishan:siteBonus('祁山营垒','祁山为北伐争夺通道，本图北出必经；提高城防体现营垒价值，具体倍率为游戏设计。',{maxDurability:4/3,defense:1.25}),
    dongting:siteBonus('陇右分路','《三国志·姜维传》记经董亭趋南安；古址存考，本图按山道分路设计为守备较强、商税较低的节点。',{defense:1.25,moneyBase:.8}),
    nanan:siteBonus('南安粮储','253年北伐围攻目标；将郡级代表府设计为值得争夺的粮源和储粮点，产量与容量倍率不作史实断言。',{grainBase:1.25,granaryCapacity:1.25}),
    xiangwu:siteBonus('陇西征集','曹魏陇西郡治，将其行政集结作用抽象为征募与金库增益，倍率为游戏设计。',{recruitmentBase:1.2,vaultCapacity:1.2}),
    baozhong:siteBonus('褒谷转运','褒斜道南段的既有节点，按转运集散用途提高粮仓与基础税收，不虚构精确历史仓储规模。',{granaryCapacity:1.4,moneyBase:1.2}),
    chian:siteBonus('峡谷坚垒','褒斜谷道中的守险节点，设计为城防较强但耕地产出较低，倍率为地形用途的游戏抽象。',{maxDurability:1.2,defense:1.25,grainBase:.8}),
    wuzhangyuan:siteBonus('渭滨屯田','诸葛亮234年驻五丈原并分兵屯田；按台地守备和屯田潜力设计增益，是据点特性而非会自行变化的事件状态。',{grainBase:1.25,defense:1.25})
  });
  const percentValue=multiplier=>Math.round((multiplier-1)*100);
  const percentLabel=multiplier=>{
    const percent=percentValue(multiplier);
    return percent>0?`+${percent}%`:`${percent}%`;
  };
  function applyBonus(field,value,multiplier){
    return bonusFields[field].round==='integer'?Math.round(value*multiplier):Number((value*multiplier).toFixed(2));
  }
  // 展示文本在加载时一次算好并冻结，UI 只读这些字段，不重算数值、不按 id 特判。
  const siteBonusCards=Object.freeze(Object.fromEntries(Object.entries(siteBonuses).map(([id,bonus])=>{
    const site=byId[id];
    if(!site)throw new Error(`历史特性登记了未知据点 ${id}`);
    const profileId=profileIdFor(site);
    if(!profileId)throw new Error(`历史特性 ${bonus.label} 的据点 ${id} 没有规则档`);
    // 加载时校验倍率落在该档的数值字段上，非法配置会让模块直接加载失败。
    for(const field of Object.keys(bonus.multipliers))if(!Number.isFinite(profiles[profileId][field]))throw new TypeError(`历史特性 ${bonus.label} 的 ${field} 在规则档 ${profileId} 中没有数值`);
    const effects=Object.freeze(Object.entries(bonus.multipliers).map(([field,multiplier])=>Object.freeze({
      field,label:bonusFields[field].label,multiplier,percent:percentValue(multiplier),
      base:profiles[profileId][field],value:applyBonus(field,profiles[profileId][field],multiplier),
      text:`${bonusFields[field].label} ${percentLabel(multiplier)}`
    })));
    return [id,Object.freeze({siteId:id,siteName:site.shortName||site.name,label:bonus.label,basis:bonus.basis,effects,
      summary:effects.map(effect=>effect.text).join(' · ')})];
  })));
  // 规则档 → 历史倍率 → 单点覆盖 的合并结果只与据点本身有关，加载时各算一次并冻结；
  // siteRules 的临时覆盖不回写这张表，只在调用时并入。
  const initialProduction = Object.freeze(Object.fromEntries([
    ...['jieting','zuli','jincheng','yumi','shanggui','qishan','chencang','mei','yinpan','qi','huaili'].map(id=>[id, Object.freeze({recruitmentBase:.7,grainBase:1.4,moneyBase:.3})]),
    ...['wuzhangyuan','dingjunshan','wudu','baozhong','shiying'].map(id=>[id, Object.freeze({recruitmentBase:.6,grainBase:1.3,moneyBase:.3})])
  ]));
  const ruleBases=Object.freeze(Object.fromEntries(sites.flatMap(site=>{
    const profileId=profileIdFor(site);
    if(!profileId)return [];
    const card=siteBonusCards[site.id];
    const historical=card?Object.freeze(Object.fromEntries(card.effects.map(effect=>[effect.field,effect.value]))):null;
    return [[site.id,Object.freeze({...profiles[profileId],...(historical??{}),...(siteOverrides[site.id]??{})})]];
  })));
  function profileIdFor(site){
    if(!isPlainObject(site))return null;
    if(site.kind==='rear')return 'rear';
    if(site.kind==='pass')return 'pass';
    if(site.kind==='place')return 'place';
    if(site.kind==='city'){const id=`city-${site.size}`;return profiles[id]?id:null;}
    return null;
  }
  function normalizeRulePatch(patch,label){
    if(patch===undefined||patch===null)return null;
    if(!isPlainObject(patch))throw new TypeError(`${label} 必须是对象`);
    for(const key of Object.keys(patch)){
      const kind=ruleFields[key];
      if(!kind)throw new TypeError(`${label} 含未知字段 ${key}`);
      const value=patch[key];
      if(kind==='boolean'&&typeof value!=='boolean')throw new TypeError(`${label} 的 ${key} 必须是布尔值`);
      else if(kind==='numberOrNull'&&!(value===null||Number.isFinite(value)&&value>=0))throw new TypeError(`${label} 的 ${key} 必须是非负数字或 null`);
      else if(kind==='number'&&!(Number.isFinite(value)&&value>=0))throw new TypeError(`${label} 的 ${key} 必须是非负数字`);
    }
    return patch;
  }
  function resolveRules(site,patch){
    const profileId=profileIdFor(site),base=profiles[profileId];
    const merged={...ruleBases[site.id],...(initialProduction[site.id]??{}),...(patch||{})};
    // 后方产量单一来源：蜀方基数×魏方倍率，魏后方三项基础产量即为蜀后方的 2.5 倍。
    const ratio=site.kind==='rear'&&site.faction==='wei'?rearProductionRatio:1;
    const scaled=value=>Number((value*ratio).toFixed(2));
    return Object.freeze({
      siteId:site.id,siteName:site.shortName||site.name,kind:site.kind,size:site.size??null,faction:site.faction,
      profileId,profileLabel:base.label,
      autoRecruitLimit:merged.autoRecruitLimit,garrisonCapacity:merged.garrisonCapacity,
      granaryCapacity:merged.granaryCapacity,vaultCapacity:merged.vaultCapacity,
      maxDurability:merged.maxDurability,defense:merged.defense,
      // 常驻守城免伤是独立战斗规则，与上方的城防耐久／城防减伤数值无关，非关口为 null。
      siegeDamageReduction:passReductions[site.id]??null,
      recruitmentBase:scaled(merged.recruitmentBase),grainBase:scaled(merged.grainBase),moneyBase:scaled(merged.moneyBase),
      hasFortification:merged.hasFortification,hasPublicSupport:merged.hasPublicSupport,
      canAppointGovernor:merged.canAppointGovernor,productionRatio:ratio,
      bonus:siteBonusCards[site.id]||null
    });
  }
  // 未知 id、非据点对象一律返回 null；覆盖字段名或取值非法则抛 TypeError。
  function siteRules(siteOrId,overrides){
    const site=typeof siteOrId==='string'?byId[siteOrId]:siteOrId;
    if(!isPlainObject(site)||!profileIdFor(site))return null;
    return resolveRules(site,normalizeRulePatch(overrides,`${site.id} 的规则覆盖`));
  }
  // 运输专用查询：后方仅发往第一跳，禁止用多段最短路替代直连道路。
  function canTransport(from,to){
    if(typeof from!=='string'||typeof to!=='string'||!Object.hasOwn(byId,from)||!Object.hasOwn(byId,to))return false;
    const source=byId[from],target=byId[to];
    return !!(source&&target&&from!==to&&(source.kind!=='rear'||roadBetween(from,to)));
  }
  function transportRoutePlan(from,to,options,allows){
    if(!canTransport(from,to))return null;
    if(allows&&(!allows(from)||!allows(to)))return null;
    if(byId[from].kind!=='rear')return routePlan(from,to,options,allows);
    const leg=marchProfile(from,to,options);
    return Object.freeze({from,to,path:Object.freeze([from,to]),legs:Object.freeze([leg]),distanceKm:leg.distanceKm,seconds:leg.seconds});
  }
  // 初始钱粮兵为本剧本开局（234年十月）的建局值，不写在 site 上；建局时由地图注册表读取。
  // 加载时按 siteRules 的驻军、粮仓、金库上限逐项校验；总量是设计取舍，不是史实统计。
  // 2026-11-02 两轮西线减压：第一轮动长安、潼关、函谷关、武威、上庸、郿与襄武、南安，蜀方成都、剑阁、梓潼、白水关、葭萌关、定军山；
  // 第二轮再压阴盘、漆、赤岸、武关、绵竹关、上邽、安定、潼关、子午谷、定军山、洛阳、梓潼的开局兵力与部分粮草，长安随后再让出100兵。
  // 两轮都只动库存，不动规则档；关口与城池的容量上限另有各自配置。
  const initialResources=Object.freeze(Object.fromEntries([
    // 魏：六城、三关、十五小据点、一处后方。
    ['luoyang',900,3500,3200],['changan',1200,3200,3000],
    ['tianshui',1200,3400,1300],['anding',800,2800,1000],
    ['wuwei',500,1500,800],['shangyong',700,2300,900],
    ['tongguan',500,3400,700],['hangu',500,2600,500],['wuguan',400,2400,350],
    ['jieting',350,1100,260],['zuli',250,750,160],['jincheng',300,850,180],
    ['xiangwu',300,1400,500],['yumi',300,900,220],['shanggui',400,1500,380],
    ['qishan',400,1100,240],['dongting',350,1000,180],['nanan',300,1400,300],
    ['chencang',600,4000,700],['mei',1150,1000,260],
    // 子午谷 100→150：相邻汉中的压力让它应守约285，守军不足136时缺口就够上 aiDefendFronts 的150门槛，开局长安会连续发车补这条无人进攻的前线。
    ['yinpan',200,850,200],['qi',150,700,180],['huaili',350,1000,260],['ziwugu',150,600,140],
    ['wei-rear',3000,15000,9800],
    // 蜀：三城、六关、七小据点、一处后方。
    ['hanzhong',1300,6000,2600],['zitong',500,2600,1100],['chengdu',500,2300,1000],
    ['yangping',800,5400,550],['baishui',450,2700,320],['jiange',550,3800,450],
    ['jiameng',350,2300,260],['fushui',450,2400,220],['mianzhu',200,2600,300],
    ['shiying',500,2000,300],['baozhong',200,1600,350],['chian',400,1000,180],['wuzhangyuan',1000,1500,600],
    ['dingjunshan',100,2200,220],['wudu',350,1300,220],['yinping',250,800,140],
    ['shu-rear',2400,12500,6500]
  ].map(([id,troops,grain,money])=>[id,Object.freeze({troops,grain,money})])));
  const resourceNotes=Object.freeze({
    魏:'国力较厚：洛阳、长安与魏后方储备充足，潼关、陈仓等关隘粮仓作为西线后盾；兵力分散在凉州、陇右、关中与司隶四段，需要兼顾守备与增援。',
    蜀:'北伐兵力集中在汉中与阳平、剑阁一线，成都与蜀后方提供兵粮；诸关口储备较厚但自产有限，适合凭险固守，出击依赖后方转运。褒斜道出山口的五丈原是本图架空设定的蜀方前哨，与魏方郿口直接对峙。'
  });
  const stockFields=Object.freeze({
    troops:Object.freeze({cap:'garrisonCapacity',label:'兵力',capLabel:'驻军上限'}),
    grain:Object.freeze({cap:'granaryCapacity',label:'粮草',capLabel:'粮仓上限'}),
    money:Object.freeze({cap:'vaultCapacity',label:'金钱',capLabel:'金库上限'})
  });
  for(const site of sites){
    const stock=initialResources[site.id],rules=siteRules(site);
    if(!stock)throw new Error(`据点 ${site.id} 缺少初始钱粮兵`);
    for(const [field,meta] of Object.entries(stockFields)){
      if(!Number.isInteger(stock[field])||stock[field]<0)throw new TypeError(`据点 ${site.id} 的初始${meta.label}必须是非负整数`);
      if(stock[field]>rules[meta.cap])throw new RangeError(`据点 ${site.id} 的初始${meta.label}超过${meta.capLabel}`);
    }
  }
  for(const id of Object.keys(initialResources))if(!byId[id])throw new Error(`初始钱粮兵登记了未知据点 ${id}`);
  const scenario=Object.freeze({
    id:'jiufa-253',title:'九伐中原',shortTitle:'九伐中原',subtitle:'雍益形势图',year:234,month:10,
    eraLabel:'234年 · 蜀汉建兴十二年',mapOnly:false,playable:true,mapId:'jiufa',
    saveKey:'sanguo-jiufa-253-v1',dialogId:'scenario-jiufa-dialog',entryErrorId:'scenario-jiufa-entry-error',recoverId:'scenario-jiufa-recover',openButtonId:'play-jiufa',
    observerStatus:'旁观模式已开始：魏蜀双方由AI治理，进度独立保存。',
    introduction:'蜀汉建兴十二年十月（234年），丞相已于八月病逝五丈原，九伐孤忠｜姜维秉诸葛亮遗志，自汉中出兵陇右，九伐中原。本图聚焦阳平关、汉中、长安、天水之间的北伐走廊，细绘陈仓、街亭、祁山、子午谷、褒斜道等关隘谷道，呈现魏蜀双方城关归属、据点容量、基础产量设计、初始钱粮兵与架空魏蜀武将名册。开局纪年为234年十月，现有武将阵容沿用原剧本设定。',
    note:'战局与预览共用同一张雍益形势图；城关归属与武将阵容沿用原剧本的架空配置，开局纪年为234年十月；据点容量、基础产量、初始钱粮兵与武将名册已接入引擎，独立存档。',
    regions,sites,roads,terrain,terrainTypes,factions,byId,siteOwners,factionSites,
    aiOpeningOffense:Object.freeze({shu:Object.freeze({until:100,multiplier:.2})}),
    diplomacy:Object.freeze({initial:Object.freeze([
      Object.freeze({from:'wei',to:'shu',value:0}),
      Object.freeze({from:'shu',to:'wei',value:0})
    ])}),
    heroes,heroOverrides,heroSource,relaxedDeathIds,lateOfficerIds,excludedHeroIds,garrisons,initialHeroCities,
    profiles,rearProductionRatio,siteOverrides,siteBonuses,bonusFields,siteBonusCards,siteRules,
    initialResources,resourceNotes,
    previousProduction:id=>initialProduction[id]?ruleBases[id]:undefined,
    viewport:Object.freeze({x:60,y:70,w:1680,h:1560}),
    baseSpeedKmPerSecond,marchModifiers,combatRules,combatDamageFactor,aiAttackBlockedRoads,aiAttackRoadBlocked,
    links,neighbors,roadBetween,travel,marchProfile,marchTime,route,routePlan,
    canTransport,transportRoutePlan
  });
  if(typeof module!=='undefined')module.exports=scenario;
  root.ScenarioJiufa=scenario;
})(typeof globalThis!=='undefined'?globalThis:this);
