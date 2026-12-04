(function(root){
  'use strict';
  const W=root.WorldMap;
  // Drawing coordinates follow the spaced city layout, not road/travel geometry.
  // The lower Yellow River takes a schematic Han-era northeast outlet.
  const yellowRiver='M207 414C307 379 437 294 500 219C533 147 562 143 621 149C684 155 744 177 786 196C813 242 773 350 781 414C820 447 876 445 928 432C980 420 1022 439 1067 414C1122 421 1175 427 1215 380C1260 328 1302 282 1335 289L1355 295C1310 304 1270 339 1225 390C1182 443 1120 439 1073 426C1023 451 979 433 932 444C874 459 811 462 769 426C758 348 798 248 774 204C733 187 680 169 619 161C563 155 546 164 510 231C443 309 314 391 213 426Z';
  // A closed water ribbon reads as one river instead of two parallel bank lines.
  const yangtze='M205 1081C280 1133 390 1172 483 1154C548 1140 580 1074 625 1029C675 996 730 1028 787 1053C846 1078 912 1077 966 1034C1016 994 1082 993 1148 963C1207 939 1243 879 1295 836C1338 804 1380 798 1422 805C1455 810 1470 798 1495 785L1505 805C1470 819 1450 823 1418 819C1376 812 1342 820 1305 849C1257 892 1221 954 1155 979C1088 1010 1024 1012 976 1052C916 1097 842 1097 780 1073C728 1049 684 1019 637 1047C591 1094 559 1158 490 1174C388 1195 277 1153 205 1095Z';
  const tributaries='M455 685C515 708 560 715 605 750C650 790 690 845 750 875C800 900 825 930 865 955C900 980 945 1015 970 1040M420 855C405 930 425 1000 458 1055C470 1080 482 1118 485 1160M980 1340C970 1285 980 1225 970 1170C958 1120 972 1075 970 1040M1075 750C1130 730 1185 685 1245 678C1320 670 1385 648 1460 675C1475 680 1485 670 1485 660';
  // Schematic lakes follow nearby cities, with outlets joined to the Yangtze.
  const lakes=[
    {name:'洞庭湖',x:911,y:1176,outlet:'M900 1077C898 1089 901 1099 905 1111',path:'M896 1108C907 1117 918 1105 932 1110L936 1119Q951 1117 954 1128L945 1136Q950 1145 938 1150L925 1146Q916 1158 905 1151L896 1156Q882 1155 884 1145L871 1142Q863 1132 875 1126L883 1127Q883 1114 896 1108Z',waves:'M900 1125q8-3 16 0m9 10q7-3 14 0m-49 5q8-3 16 0',islands:'M913 1138q4-5 7-1q-2 5-7 1Z'},
    {name:'鄱阳湖',x:1255,y:1132,outlet:'M1186 953C1194 977 1205 998 1210 1022',path:'M1208 1019Q1217 1025 1216 1038L1226 1047Q1233 1042 1240 1047L1237 1057Q1252 1062 1255 1072L1247 1077Q1253 1089 1243 1098L1235 1095Q1230 1110 1219 1109L1217 1097Q1203 1099 1200 1090L1208 1080Q1196 1074 1200 1062L1207 1054Q1199 1040 1208 1019Z',waves:'M1214 1054q6-3 12 0m-8 16q9-3 18 0m-16 17q6-2 12 0',islands:'M1224 1080q5-6 8-2q-1 7-8 2Z'},
    {name:'太湖',x:1535,y:1091,path:'M1470 1016Q1484 1008 1493 1014L1500 1011Q1514 1015 1511 1026L1506 1030Q1521 1035 1516 1049L1508 1051Q1506 1065 1493 1063L1488 1058Q1474 1069 1465 1060L1468 1047Q1455 1043 1459 1031L1467 1028Z',waves:'M1475 1028q9-3 18 0m-12 13q9-3 18 0m-21 12q6-2 12 0',islands:'M1497 1045q4-6 7-2q1 5-7 2Z'}
  ];
  // Small schematic offshore islets; they carry no cities, roads or gameplay.
  const islets=[
    'M1450 242l8-2 7 4 1 6 4 4-5 6-8 1-4-5-5-3 2-11Z',
    'M1474 265l6-3 6 2 2 5-3 5-7 1-3-4-2-3Z',
    'M1464 256l3-1 2 2-1 3-3 0-2-2Z',
    'M1496 269l7-3 7 3 1 6 4 4-6 5-7-1-2-5-5-4Z',
    'M1519 258l5-2 4 3-1 4-4 3-4-2-2-4Z',
    'M1630 1238l6-2 5 4-1 5-5 2-5-3-2-4Z',
    'M1098 1508l7-2 5 3 1 5-3 4-6 1-4-3-2-4Z'
  ];
  function renderLakes(prefix){return `<defs><radialGradient id="${prefix}-lake-water" cx="45%" cy="40%" r="70%"><stop stop-color="#b5d0c7"/><stop offset=".7" stop-color="#c3d8ca"/><stop offset="1" stop-color="#d6dfc8"/></radialGradient></defs><g class="${prefix}-lakes" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${lakes.map(l=>`${l.outlet?`<path d="${l.outlet}" fill="none" stroke="#9dbbb0" stroke-width="3.5"/>`:''}<path d="${l.path}" fill="none" stroke="#b8c7ac" stroke-width="5" opacity=".32"/><path d="${l.path}" fill="url(#${prefix}-lake-water)" stroke="#91aea0" stroke-width="1.2"><title>${l.name}（示意）</title></path><path d="${l.waves}" fill="none" stroke="#edf0d9" stroke-width="1.1" opacity=".6"/><path d="${l.islands}" fill="#dbdfc3" stroke="#a7baa2" stroke-width=".6"/>`).join('')}</g><g fill="#708a7e" font-size="13" font-family="KaiTi,serif" letter-spacing="2" text-anchor="middle" pointer-events="none">${lakes.map(l=>`<text x="${l.x}" y="${l.y}" stroke="#e9e4cc" stroke-width="3" paint-order="stroke">${l.name}</text>`).join('')}</g>`;}
  function renderWaterOverlay(prefix){return `<g class="${prefix}-terrain-layer" transform="scale(${W.mapScale})">${renderLakes(prefix)}</g>`;}
  const ranges=[
    // Qilian, Longshan, Qinling and Daba enclose the Guanzhong/Hanzhong basins.
    [95,285,7,32,25,34],[315,380,6,4,30,25],
    [370,560,12,31,3,29],[475,745,7,29,10,25],
    // Taihang east of Jinyang; Yanshan north of the northern cities.
    [905,205,9,2,27,27],[985,62,10,36,1,22],
    // Tai-Shan and Yimeng uplands give the Shandong peninsula its spine.
    [1245,480,5,16,4,20],[1360,480,5,15,6,22],
    // Western Sichuan, Three Gorges, Wuling, Nanling and southeastern hills.
    [205,730,12,5,35,37],[625,900,6,26,6,24],
    [660,1120,7,0,29,27],[700,1420,14,36,-2,24],
    [1190,1130,8,20,24,27],[1390,1175,6,11,27,24]
  ];
  function mountainRange(x,y,count,dx,dy,size){
    const sites=[...W.cities,...W.passes];
    return Array.from({length:count},(_,i)=>{
      const px=x+i*dx+Math.sin(i*2.1)*9,py=y+i*dy+Math.sin(i*1.8)*12,h=size*(.65+(i%3)*.16);
      // Reserve icon and name space; deterministic decoration never changes state.
      if(sites.some(s=>Math.abs(s.x/W.mapScale-px)<h+30&&Math.abs(s.y/W.mapScale+12-py)<h+38))return '';
      return `<path d="M${px-h},${py+h*.4}q${h*.5},${-h*.5} ${h},${-h*1.2}q${h*.45},${h*.65} ${h},${h*1.2}m${-h},${-h*1.2}l${h*.15},${h*.6} ${h*.25},${h*.1}"/>`;
    }).join('');
  }
  function renderBase(prefix){
    const regionClass=`${prefix}-region-layer`,terrainClass=`${prefix}-terrain-layer`,seaClass=`${prefix}-sea-label`,regionNames=prefix==='atlas'?' atlas-region-names':'';
    return `<defs><pattern id="${prefix}-paper" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="4" cy="7" r=".8" fill="#a89b78" opacity=".14"/></pattern><pattern id="${prefix}-sea" width="38" height="38" patternUnits="userSpaceOnUse"><path d="M4 18q8-5 16 0t16 0" fill="none" stroke="#789793" opacity=".12"/></pattern><radialGradient id="${prefix}-land"><stop stop-color="#f2ecd7"/><stop offset="1" stop-color="#e0dcc2"/></radialGradient><linearGradient id="${prefix}-river-water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9ab8ae"/><stop offset=".52" stop-color="#b3cdc1"/><stop offset="1" stop-color="#8fafa5"/></linearGradient><pattern id="${prefix}-river-flow" width="26" height="12" patternUnits="userSpaceOnUse"><path d="M2 7q4-3 8 0t8 0" fill="none" stroke="#f3f4e6" stroke-opacity=".5" stroke-width="1"/></pattern></defs><g transform="scale(${W.mapScale})"><rect x="-1200" y="-400" width="3000" height="2600" fill="#cbdcd4"/><rect x="-1200" y="-400" width="3000" height="2600" fill="url(#${prefix}-sea)"/><path d="${W.landPath}" fill="none" stroke="#b8cec2" stroke-width="26" stroke-opacity=".34"/><path d="${W.landPath}" fill="none" stroke="#aec7bd" stroke-width="11" stroke-opacity=".3"/><path d="${W.landPath}" fill="url(#${prefix}-land)" stroke="#98a795" stroke-width="3"/><path d="${W.landPath}" fill="url(#${prefix}-paper)"/><g class="${prefix}-islets" pointer-events="none">${islets.map(d=>`<path d="${d}" fill="#e7dfc4" stroke="#8e9d88" stroke-width="1.8"/>`).join('')}</g><g class="${terrainClass}"><g fill="#899476" fill-opacity=".10" stroke="#8a9277" stroke-opacity=".22" stroke-width="2">${ranges.map(range=>mountainRange(...range)).join('')}</g><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="${prefix}-river-bank" d="${yellowRiver}" stroke="#6d9085" stroke-opacity=".16" stroke-width="6"/><path class="${prefix}-yellow-river" d="${yellowRiver}" fill="url(#${prefix}-river-water)" stroke="#7ca095" stroke-width="1.2"/><path class="${prefix}-river-flow" d="${yellowRiver}" fill="url(#${prefix}-river-flow)" stroke="none" opacity=".85"/><path class="${prefix}-river-bank" d="${yangtze}" stroke="#6d9085" stroke-opacity=".16" stroke-width="6"/><path class="${prefix}-yangtze" d="${yangtze}" fill="url(#${prefix}-river-water)" stroke="#7ca095" stroke-width="1.2"/><path class="${prefix}-river-flow" d="${yangtze}" fill="url(#${prefix}-river-flow)" stroke="none" opacity=".85"/></g><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path class="${prefix}-tributary-bank" d="${tributaries}" stroke="#9dbcb1" stroke-opacity=".5" stroke-width="5.6"/><path class="${prefix}-tributary-water" d="${tributaries}" stroke="#89aca1" stroke-width="2.8"/><path class="${prefix}-tributary-flow" d="${tributaries}" stroke="#eef2e2" stroke-opacity=".45" stroke-width=".9" stroke-dasharray="5 12"/></g><g class="${prefix}-geography-labels"><text x="580" y="585">秦 岭</text><text x="945" y="220" transform="rotate(88 945 220)">太 行 山</text><text x="175" y="905" transform="rotate(80 175 905)">横 断 山</text><text x="840" y="1445">南 岭</text><text class="${prefix}-river-label" x="1165" y="305">黄 河</text><text class="${prefix}-river-label" x="1008" y="1055" transform="rotate(-8 1008 1055)">长 江</text><text class="${prefix}-river-label" x="840" y="940" transform="rotate(20 840 940)">汉 水</text><text x="1250" y="535">泰 山</text><text x="1395" y="535">沂 蒙</text></g></g><g class="${regionClass}${regionNames}">${Object.values(W.regions).map(r=>`<text x="${r.x}" y="${r.y}" fill="${r.color}">${r.name}</text>`).join('')}</g><text class="${seaClass}" x="1410" y="245" text-anchor="middle">渤 海</text><text class="${seaClass}" x="1570" y="570" transform="rotate(90 1570 570)">黄 海</text><text class="${seaClass}" x="1610" y="1300" transform="rotate(90 1610 1300)">东 海</text><text class="${seaClass}" x="1320" y="1500">南 海</text></g>`;
  }
  root.WorldMapArt=Object.freeze({renderBase,renderWaterOverlay});
})(typeof globalThis!=='undefined'?globalThis:this);
