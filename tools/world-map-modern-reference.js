// Natural Earth 1:110m land, public domain: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson
// Cropped modern coastline and approximate city anchors for visual registration only.
const modernCoastSegments=[[[121.3213,18.5041],[121.9376,18.2186],[122.246,18.479],[122.337,18.2249],[122.1743,17.8103],[122.5157,17.0935],[122.2523,16.2624],[121.6628,15.931],[121.5051,15.1248]],[[119.9209,15.4063],[119.8838,16.3637],[120.2865,16.0346],[120.39,17.5991],[120.7159,18.5052],[121.3213,18.5041]],[[110.3392,18.6784],[109.4752,18.1977],[108.6552,18.5077],[108.6262,19.3679],[109.1191,19.821],[110.2116,20.1013],[110.7866,20.0775],[111.0101,19.6959],[110.5706,19.2559],[110.3392,18.6784]],[[121.1756,22.7909],[120.7471,21.9706],[120.2201,22.8149],[120.1062,23.5563],[120.6947,24.5385],[121.495,25.2955],[121.9512,24.9976],[121.7778,24.3943],[121.1756,22.7909]],[[134.6384,34.1492],[134.7664,33.8063],[134.2034,33.2012],[133.7929,33.522],[133.2803,33.2896],[133.0149,32.7046],[132.3631,32.9894],[132.3712,33.4636],[132.9244,34.0603],[133.493,33.9446],[133.9041,34.3649],[134.6384,34.1492]],[[133.3403,34.3759],[132.1568,33.9049],[130.9861,33.8858],[132.0,33.15],[131.3328,31.4504],[130.6863,31.0296],[130.2024,31.4182],[130.4477,32.3195],[129.8147,32.6103],[129.4085,33.2961],[130.3539,33.6042],[130.8785,34.2327],[131.8842,34.7497],[132.6177,35.4334],[134.6083,35.7316]],[[134.8695,43.3983],[133.5369,42.8115],[132.9063,42.7985],[132.2781,43.2845],[130.9359,42.5527],[130.7801,42.2201],[130.4001,42.2801],[129.9659,41.9413],[129.6675,41.6011],[129.7053,40.8829],[129.1881,40.6619],[129.0105,40.4855],[128.6335,40.1899],[127.9675,40.0255],[127.5335,39.7569],[127.5021,39.3239],[127.3855,39.2135],[127.7833,39.0509],[128.3497,38.6123],[129.2129,37.4325],[129.4605,36.7843],[129.4683,35.6321],[129.0915,35.0825],[128.1859,34.8905],[127.3865,34.4757],[126.4857,34.3901],[126.3739,34.9347],[126.5593,35.6847],[126.1175,36.7255],[126.8603,36.8939],[126.1747,37.7497],[125.6891,37.9401],[125.5685,37.7521],[125.2753,37.6691],[125.2401,37.8573],[124.9811,37.9489],[124.7123,38.1083],[124.9861,38.5485],[125.2219,38.6659],[125.1329,38.8487],[125.3867,39.3879],[125.3211,39.5515],[124.7375,39.6603],[124.2657,39.9285],[122.8677,39.6379],[122.1315,39.1705],[121.0547,38.8975],[121.5861,39.3609],[121.3769,39.7503],[122.1687,40.4225],[121.6405,40.9465],[120.7687,40.5935],[119.6397,39.8981],[119.0235,39.2523],[118.0427,39.2043],[117.5327,38.7377],[118.0597,38.0615],[118.8783,37.8973],[118.9117,37.4485],[119.7029,37.1565],[120.8235,37.8705],[121.7113,37.4811],[122.3579,37.4545],[122.5201,36.9307],[121.1043,36.6513],[120.6371,36.1115],[119.6647,35.6099],[119.1513,34.9099],[120.2275,34.3605],[120.6205,33.3767],[121.2291,32.4603],[121.9081,31.6923],[121.8919,30.9493],[121.2643,30.6763],[121.5035,30.1429],[122.0921,29.8325],[121.9385,29.0181],[121.6845,28.2255],[121.1257,28.1357],[120.3955,27.0533],[119.5855,25.7409],[118.6569,24.5475],[117.2817,23.6245],[115.8907,22.7829],[114.7639,22.6681],[114.1525,22.2239],[113.8069,22.5483],[113.2411,22.0515],[111.8437,21.5505],[110.7855,21.3973],[110.4441,20.3411],[109.8899,20.2825],[109.6277,21.0083],[109.8645,21.3951],[108.5229,21.7153],[108.0503,21.5525],[106.7151,20.6969],[105.8817,19.7521],[105.6621,19.0583],[106.4269,18.0041],[107.3619,16.6975],[108.2695,16.0797],[108.8771,15.2767]]];
function registeredModernCoast(W,avoidSites=false,projection='geographic'){
  const anchors=[
    ['xiangping',123.17,41.27],['beiping',118.16,39.63],['ji',116.41,39.9],
    ['nanpi',116.7,38.05],['pingyuan',116.43,37.17],['beihai',118.8,36.7],
    ['xiapi',117.96,34.32],['guangling',119.42,32.4],['jianye',118.8,32.06],
    ['wu',120.59,31.3],['kuaiji',120.58,30.0],['jianan',118.32,27.03],
    ['nanhai',113.26,23.13],['jiaozhi',105.85,21.03],
    ['luoyang',112.45,34.62],['changan',108.94,34.34],['chengdu',104.07,30.67]
  ].map(([id,lon,lat])=>({lon,lat,x:W.byId[id].x,y:W.byId[id].y}));
  const mean=key=>anchors.reduce((sum,a)=>sum+a[key],0)/anchors.length;
  const lon0=mean('lon'),lat0=mean('lat'),x0=mean('x'),y0=mean('y');
  const latitudeScale=-anchors.reduce((sum,a)=>sum+(a.lat-lat0)*(a.y-y0),0)/anchors.reduce((sum,a)=>sum+(a.lat-lat0)**2,0);
  const longitudeScale=latitudeScale*Math.cos(lat0*Math.PI/180);
  const base=(lon,lat)=>({x:(lon-100)*65*W.mapScale,y:(43-lat)*80*W.mapScale});
  function project(lon,lat){
    // Equirectangular projection with one shared scale: no local coastline warping.
    if(projection==='geographic')return [+(x0+(lon-lon0)*longitudeScale).toFixed(1),+(y0-(lat-lat0)*latitudeScale).toFixed(1)];
    const p=base(lon,lat);let sx=0,sy=0,total=0;
    for(const a of anchors){const d2=(lon-a.lon)**2+(lat-a.lat)**2,weight=1/(d2+.25);const b=base(a.lon,a.lat);sx+=(a.x-b.x)*weight;sy+=(a.y-b.y)*weight;total+=weight;}
    return [+(p.x+sx/total).toFixed(1),+(p.y+sy/total).toFixed(1)];
  }
  function avoid(point){
    let [x,y]=point;
    for(let pass=0;pass<4;pass++)for(const site of W.sites){
      const radius=W.sizes[site.size].radius+8,dx=x-site.x,dy=y-site.y,d=Math.hypot(dx,dy);
      if(d<radius){const nx=d?dx/d:1,ny=d?dy/d:0;x=site.x+nx*radius;y=site.y+ny*radius;}
    }
    return [+x.toFixed(1),+y.toFixed(1)];
  }
  return modernCoastSegments.map(segment=>{
    const projected=segment.map(([lon,lat])=>project(lon,lat)),points=[];
    for(let i=0;i<projected.length;i++){
      const current=projected[i];if(!i){points.push(current);continue;}
      const previous=projected[i-1],steps=avoidSites?Math.ceil(Math.hypot(current[0]-previous[0],current[1]-previous[1])/5):1;
      for(let step=1;step<=steps;step++){const t=step/steps;points.push([previous[0]+(current[0]-previous[0])*t,previous[1]+(current[1]-previous[1])*t]);}
    }
    return points.map((point,i)=>{const [x,y]=avoidSites?avoid(point):point;return (i?'L':'M')+x+' '+y;}).join(' ');
  }).join(' ');
}
// Close the longest mainland coast outside the game viewport; islands are kept separate.
// Coordinates are converted back to the unscaled land-art coordinate system.
function modernDraftLandPath(W,avoidSites=false,projection='geographic'){
  const segments=registeredModernCoast(W,avoidSites,projection).split('M').filter(Boolean);
  const mainland=segments.map(s=>[...s.matchAll(/(?:L|^)(-?[\d.]+) (-?[\d.]+)/g)].map(m=>[Number(m[1]),Number(m[2])])).sort((a,b)=>b.length-a.length)[0];
  if(!mainland?.length)throw new Error('现代大陆海岸数据为空');
  const first=mainland[0],last=mainland[mainland.length-1],points=[[-1400,-500],[2400,-500],[2400,first[1]],...mainland,[last[0],2400],[-1400,2400]];
  return 'M'+points.map(([x,y])=>`${+(x/W.mapScale).toFixed(2)} ${+(y/W.mapScale).toFixed(2)}`).join('L')+'Z';
}
