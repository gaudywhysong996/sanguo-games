const fs=require('node:fs');
const html=fs.readFileSync('tools/national-map-redesign.html','utf8');
function section(start,end){const a=html.indexOf(start),b=html.indexOf(end,a);if(a<0||b<0)throw Error(`missing ${start}`);return html.slice(a,b);}
const coords=section('  const anchors=','  const initial=new Map(');
const sea=section('  const seaTexture=','  function inLand(');
const river=section('  const path=points','  // 交叉检测使用');
const label=section('  function siteLabelLayout(){','  // 样例仅检查');
const cities=section('  const cityScale=','  function draw(){');
const styles=html.split(/\r?\n/).filter(line=>line.includes('.sites .site-building')||line.includes('.sites .site-building .faction-flag')).map(line=>line.trim().replaceAll('.sites ','.national-site ')).join('\n');
const css=styles.replaceAll('.national-site [data-kind="pass"]','.national-site[data-kind="pass"]')+'\n.national-site[data-faction] .site-building .front,.national-site[data-faction] .site-building .pass-wall{fill:var(--site-faction-color);fill-opacity:.82}.national-water .secondary{stroke-width:2.2}.national-water .yangtze-glint{stroke:#e7edda;stroke-width:.36;stroke-opacity:.65}';
const tail=String.raw`
  const designLabels=siteLabelLayout(),k=1.25,offset={x:180,y:70};
  const toWorld=p=>({x:offset.x+p.x*k,y:offset.y+p.y*k});
  const byId=Object.freeze(Object.fromEntries(W.sites.map(site=>{
    const p=toWorld(position(site.id)),label=designLabels.get(site.id);
    return [site.id,Object.freeze({...site,x:p.x,y:p.y,labelX:label.x*k,labelY:label.y*k,labelAnchor:label.anchor,labelFont:label.font*k,labelHidden:!!label.hidden})];
  })));
  function worldRoad(a,b){return roadPoints(a,b).map(toWorld);}
  function roadPath(a,b){return path(worldRoad(a,b));}
  function roadPosition(a,b,t){const points=worldRoad(a,b),lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y)),total=lengths.reduce((s,n)=>s+n,0);let d=Math.max(0,Math.min(1,t))*total;for(let i=0;i<lengths.length;i++){if(d<=lengths[i]||i===lengths.length-1){const f=lengths[i]?d/lengths[i]:0;return {x:points[i].x+(points[i+1].x-points[i].x)*f,y:points[i].y+(points[i+1].y-points[i].y)*f};}d-=lengths[i];}return points[0];}
  function renderSite(site,{color,mark}={}){const f=color&&mark?{color,mark}:null;return '<g class="national-site" data-kind="'+site.kind+'"'+(f?' data-faction="true" style="--site-faction-color:'+color+'"':'')+' transform="scale('+(k*markerScale*1.1)+')">'+siteBuilding(site)+factionBadge(site,f)+'</g>';}
  function renderBase(prefix){
    const landPaths=geo.land.map(ring=>'<path d="'+path(ring.map(([lon,lat])=>project(lon,lat)))+'Z"/>').join('');
    const terrain=prefix==='atlas'?'atlas-terrain-layer':'scenario-terrain-layer',region=(prefix==='atlas'?'atlas-region-layer':'scenario-region-layer')+' national-region-labels';
    return '<defs><style>'+CSS+'</style><linearGradient id="national-land" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1ecd9"/><stop offset="1" stop-color="#e6dfc6"/></linearGradient><linearGradient id="national-ocean" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#bfd2c6"/><stop offset=".52" stop-color="#b2cabe"/><stop offset="1" stop-color="#a7c1b6"/></linearGradient><pattern id="national-paper" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="5" cy="10" r=".6" fill="#a99e7c" opacity=".13"/><path d="M21 23l3-1" stroke="#a99e7c" stroke-width=".5" opacity=".12"/></pattern><clipPath id="national-land-clip">'+landPaths+'</clipPath></defs><g transform="translate('+offset.x+' '+offset.y+') scale('+k+')"><rect width="1292" height="1288" fill="url(#national-ocean)"/>'+seaTexture+'<g fill="none" stroke="#e9f1e7" stroke-width="5" opacity=".28" pointer-events="none">'+landPaths+'</g><g fill="url(#national-land)" stroke="#9daf9e" stroke-width="1.7" stroke-linejoin="round">'+landPaths+'</g><rect width="1292" height="1288" fill="url(#national-paper)" clip-path="url(#national-land-clip)" pointer-events="none"/><g class="'+terrain+'" pointer-events="none"><image href="tools/national-map-relief.svg" width="1292" height="1288" clip-path="url(#national-land-clip)"/><g class="national-water" fill="none" stroke="#a5bfae" stroke-linecap="round" stroke-linejoin="round"><image href="tools/national-map-water-joins.svg" width="1292" height="1288"/>'+geo.rivers.filter(r=>r.name!=='Yellow'&&r.name!=='Yangtze').map(drawRiver).join('')+geo.rivers.filter(r=>r.name==='Yellow').map(drawRiver).join('')+drawYangtze(geo.rivers.filter(r=>r.name==='Yangtze'))+'</g><image href="tools/national-map-rural.svg" width="1292" height="1288"/></g><g class="'+region+'" fill="#768b79" opacity=".7" font-family="KaiTi,serif" font-size="10" letter-spacing="1" pointer-events="none"><text x="480" y="520">秦岭</text><text x="630" y="270">太行山</text><text x="480" y="586">巴山</text><text x="330" y="720">成都平原</text><text x="780" y="398">泰山</text><text x="830" y="432">沂蒙</text></g><g fill="#678e86" opacity=".65" font-family="KaiTi,serif" font-size="11" pointer-events="none"><text x="888" y="300">渤海</text><text x="1020" y="450">黄海</text><text x="1010" y="720">东海</text></g></g>';
  }
  const api=Object.freeze({byId,roadPath,roadPosition,renderBase,renderSite});
  root.NationalMapArt=api;
})(typeof globalThis!=='undefined'?globalThis:this);
`;
// 沿用底稿的地理标注，避免战局中漏掉山地、平原与河流名称。
const geographyLabels=[...html.matchAll(/<text class="(regional-name|geography-name(?: river-name)?)" x="([^"]+)" y="([^"]+)">([^<]+)<\/text>/g)].map(([,kind,x,y,name])=>`<text x="${x}" y="${y}"${kind.includes('river')?' fill="#678e86"':''}>${name}</text>`).join('');
if(!geographyLabels)throw Error('missing draft geography labels');
const oldLabels='<text x="480" y="520">秦岭</text><text x="630" y="270">太行山</text><text x="480" y="586">巴山</text><text x="330" y="720">成都平原</text><text x="780" y="398">泰山</text><text x="830" y="432">沂蒙</text>';
if(!tail.includes(oldLabels))throw Error('missing generated geography label slot');
let generatedTail=tail.replace(oldLabels,geographyLabels);
// 山林与田园跟随山川开关，河湖保留在底图上，沿用既有控件行为。
const reliefEnd=String.raw`clip-path="url(#national-land-clip)"/><g class="national-water"`;
const ruralStart=String.raw`+'</g><image href="tools/national-map-rural.svg"`;
if(!generatedTail.includes(reliefEnd)||!generatedTail.includes(ruralStart))throw Error('missing terrain layer boundaries');
generatedTail=generatedTail.replace(reliefEnd,String.raw`clip-path="url(#national-land-clip)"/></g><g class="national-water"`)
  .replace(ruralStart,String.raw`+'</g><g class="'+terrain+'" pointer-events="none"><image href="tools/national-map-rural.svg"`);
// The SVG is self-contained. Embed it as a data URL so canvas can read it even
// when index.html is opened directly as file:// (no cross-file canvas taint).
const relief=fs.readFileSync('tools/national-map-relief.svg','utf8').replace('<svg xmlns="http://www.w3.org/2000/svg"','<svg width="1292" height="1288" xmlns="http://www.w3.org/2000/svg"');
const reliefData=Buffer.from(relief,'utf8').toString('base64');
const reliefImage=String.raw`<image href="tools/national-map-relief.svg" width="1292" height="1288"`;
if(!generatedTail.includes(reliefImage))throw Error('missing relief image');
generatedTail=generatedTail.replace(reliefImage,String.raw`<image href="'+reliefHref+'" data-national-relief="true" width="1292" height="1288"`);
const cacheCode=`  let reliefHref='tools/national-map-relief.svg',reliefCacheStarted=false;\n  function cacheRelief(){\n    if(typeof root.Image!=='function'||!root.document?.createElement||!root.URL?.createObjectURL)return;\n    try{const image=new root.Image();image.onload=()=>{try{const canvas=root.document.createElement('canvas');canvas.width=3876;canvas.height=3864;const context=canvas.getContext('2d');if(!context||!canvas.toBlob)return;context.drawImage(image,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(!blob)return;try{reliefHref=root.URL.createObjectURL(blob);for(const node of root.document.querySelectorAll('image[data-national-relief]'))node.setAttribute('href',reliefHref);}catch(_){}},'image/png');}catch(_){}};image.src='data:image/svg+xml;base64,${reliefData}';}catch(_){}\n  }\n  function ensureReliefCache(){if(!reliefCacheStarted&&typeof root.setTimeout==='function'){reliefCacheStarted=true;root.setTimeout(cacheRelief,0);}}\n`;
generatedTail=generatedTail.replace('  function renderBase(prefix){','  function renderBase(prefix){\n    ensureReliefCache();');
const code="// 由 node tools/build-national-map-art.cjs 生成；只适配视觉，不修改世界地图行军数据。\n(function(root){\n  'use strict';\n  const W=root.WorldMap,geo=NationalDraftGeography,markerScale=1/1.5,mapExpansion=1.5,mapZoom=1,activeView='view-national',svg={getBoundingClientRect:()=>({width:1200,height:1200})};\n"+cacheCode+coords+"  const initial=new Map(W.sites.map(site=>[site.id,estimate(site)])),position=id=>initial.get(id);\n"+sea+river+label+cities+"  const CSS="+JSON.stringify(css)+";\n"+generatedTail;
if(process.argv.includes('--check')){
  if(fs.readFileSync('src/national-map-art.js','utf8')!==code){console.error('全国地图视觉适配与底稿不一致，请重新生成');process.exitCode=1;}
  else console.log('全国地图视觉适配与底稿一致');
}else fs.writeFileSync('src/national-map-art.js',code,'utf8');
