/* 全国地形结构示意：只用于预览，坐标与战局玩法无关。 */
function renderTerrainDraft(landPath, scale){
  const mountainBelts=[
    ['陇西', 'M-80 80 Q160 50 330 160 T580 300 L535 450 Q330 335 140 420 L-80 365Z'],
    ['秦岭', 'M300 500 Q420 465 535 500 T790 510 L870 565 Q740 570 620 565 T360 590Z'],
    ['太行', 'M870 95 Q925 130 955 220 T990 405 L930 455 Q900 350 860 260 T805 155Z'],
    ['巴山', 'M420 620 Q525 590 650 660 T815 790 L760 850 Q625 740 500 760 L380 710Z'],
    ['蜀西', 'M100 650 Q190 620 255 710 T315 980 Q300 1160 210 1330 L130 1380 L70 1000Z'],
    ['武陵', 'M440 910 Q530 860 625 915 T750 1080 L700 1240 Q600 1110 510 1150 L400 1070Z'],
    ['南岭', 'M560 1310 Q730 1275 860 1325 T1120 1370 L1300 1360 L1380 1450 Q1140 1490 950 1460 T600 1450Z'],
    ['东南丘陵', 'M1210 1050 Q1310 1010 1420 1080 T1510 1230 L1460 1420 Q1320 1380 1220 1290 T1100 1150Z'],
    ['山东丘陵', 'M1320 425 Q1380 380 1450 390 T1560 465 L1530 515 Q1440 485 1370 510 L1290 485Z']
  ];
  const bands=mountainBelts.map(([,d])=>`<path d="${d}"/>`).join('');
  const ridges=[
    'M30 130 Q250 110 430 270 M70 190 Q260 170 470 325 M110 245 Q280 240 480 375',
    'M340 540 Q480 495 610 540 T815 540 M370 560 Q520 520 650 555 T830 560',
    'M840 150 Q900 250 947 400 M865 140 Q930 230 970 380',
    'M440 665 Q560 625 700 735 M470 700 Q580 670 735 770',
    'M160 690 Q230 820 240 1010 T160 1300 M190 675 Q270 820 275 1000 T200 1270',
    'M460 955 Q600 930 685 1100 M470 990 Q590 980 675 1140',
    'M590 1375 Q800 1320 1000 1410 T1340 1410 M620 1410 Q810 1360 1000 1440 T1330 1440',
    'M1200 1100 Q1330 1090 1440 1260 M1190 1140 Q1300 1150 1400 1310',
    'M1335 450 Q1430 405 1530 465'
  ];
  const river=(d,width)=>`<path d="${d}" fill="none" stroke="#668f85" stroke-width="${width+5}" stroke-linecap="round" stroke-linejoin="round" opacity=".30"/><path d="${d}" fill="none" stroke="#7aa499" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#c8ded0" stroke-width="${Math.max(2,width*.14)}" stroke-linecap="round" opacity=".6"/>`;
  return `<defs><clipPath id="draft-land"><path d="${landPath}"/></clipPath><radialGradient id="draft-ground"><stop stop-color="#e9dfbb"/><stop offset="1" stop-color="#cfc69d"/></radialGradient><pattern id="draft-grain" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="3" cy="6" r=".7" fill="#786e50" opacity=".12"/></pattern></defs><g transform="scale(${scale})"><rect x="-1200" y="-400" width="3200" height="2700" fill="#9bbcb2"/><path d="${landPath}" fill="url(#draft-ground)" stroke="#748e7a" stroke-width="4"/><g class="draft-relief" clip-path="url(#draft-land)"><path d="${landPath}" fill="url(#draft-grain)"/><g fill="#b2b98a" opacity=".54"><path d="M780 280 Q1040 160 1260 300 T1540 500 L1470 750 Q1220 800 980 715 T760 530Z"/><path d="M250 820 Q340 760 435 850 T490 1050 Q390 1130 275 1090Z"/><path d="M750 850 Q920 790 1100 865 T1390 890 L1360 1060 Q1150 1030 1000 1100 T750 1030Z"/></g><g fill="#8c9774" opacity=".58">${bands}</g><g fill="none" stroke="#657d69" stroke-width="7" stroke-linecap="round" opacity=".26">${ridges.map(d=>`<path d="${d}"/>`).join('')}</g><g fill="none" stroke="#f0e8c9" stroke-width="3" stroke-linecap="round" opacity=".38">${ridges.map(d=>`<path d="${d}" transform="translate(-5 -5)"/>`).join('')}</g></g><g class="draft-water">${river('M195 423 C340 365 445 295 505 220 C555 115 685 155 785 200 C810 240 770 340 782 415 C880 450 980 420 1075 425 C1160 430 1220 390 1280 330 C1320 295 1340 290 1365 300',19)}${river('M205 1090 C350 1160 450 1190 510 1150 C570 1110 590 1050 640 1035 C725 1010 780 1090 875 1070 C970 1050 1020 1000 1125 980 C1240 955 1260 865 1360 825 C1410 805 1470 820 1505 795',24)}${river('M470 685 C560 710 620 750 680 815 S805 920 890 965 S945 1010 975 1040',8)}${river('M420 855 C410 955 450 1040 485 1155',6)}${river('M1075 750 C1190 700 1290 640 1460 675',6)}</g></g>`;
}
