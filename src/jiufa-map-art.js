// 九伐中原地图的只读绘制层：预览与战局共用同一份底图、山川、道路与据点画法。
// 这里不读写 DOM，也不持有选中/视角状态；调用方只传入场景数据与绘制状态。
(function(root){
  'use strict';
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const kindLabels=Object.freeze({city:'城池',pass:'关隘',place:'小地名',rear:'后方聚合'});
  const kindShort=Object.freeze({city:'城',pass:'关',place:'地',rear:'后'});
  const renderOrder=Object.freeze({place:0,pass:1,rear:2,city:3});
  const pairKey=(a,b)=>[a,b].sort().join('|');
  const labelBoxes=new WeakMap();
  const staticMarkup=new WeakMap();
  function cachedStaticLayer(S,key,build){let layers=staticMarkup.get(S);if(!layers){layers={};staticMarkup.set(S,layers);}if(layers[key]===undefined)layers[key]=build();return layers[key];}
  function siteLabelBoxes(S){
    let boxes=labelBoxes.get(S);
    if(boxes)return boxes;
    boxes=S.sites.map(site=>{
      const label=site.label||{},factor=site.kind==='place'?.74:site.kind==='pass'?.82:site.kind==='rear'?.86:site.size==='large'?1.12:1;
      const font=30*factor,width=site.name.length*(font+.5),x=site.x+(label.dx||0),y=site.y+(label.dy??51);
      const left=label.anchor==='end'?x-width:label.anchor==='start'?x:x-width/2;
      return {left:left-8,right:left+width+8,top:y-font-8,bottom:y+8};
    });
    labelBoxes.set(S,boxes);
    return boxes;
  }
  function mountainGlyphs(S,range){
    const boxes=siteLabelBoxes(S);
    return Array.from({length:range.count},(_,i)=>{
      const x=range.x+i*range.dx+Math.sin(i*2.1)*7,y=range.y+i*range.dy+Math.sin(i*1.6)*5,h=range.size*(.68+(i%3)*.16);
      // Leave room for site icons and labels; decoration never affects data.
      if(S.sites.some(site=>Math.hypot(site.x-x,site.y-y)<h+42))return '';
      if(boxes.some(box=>x+h>box.left&&x-h<box.right&&y+h*.32>box.top&&y-h*1.05<box.bottom))return '';
      return `<path d="M${x-h} ${y+h*.32}Q${x-h*.45} ${y-h*.62} ${x} ${y-h*1.05}Q${x+h*.48} ${y-h*.5} ${x+h} ${y+h*.32}" fill="none" stroke="#8c987b" stroke-width="1.9" stroke-linecap="round"/><path d="M${x-h*.3} ${y+h*.2}Q${x-h*.05} ${y-h*.35} ${x} ${y-h*1.05}M${x} ${y-h*1.05}Q${x+h*.16} ${y-h*.4} ${x+h*.3} ${y+h*.2}" fill="none" stroke="#8c987b" stroke-width="1.1" opacity=".65"/>`;
    }).join('');
  }
  function renderBaseMarkup(S){
    return `<defs>
      <pattern id="jiufa-paper" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="5" cy="8" r=".9" fill="#9d8f6d" opacity=".16"/><circle cx="18" cy="19" r=".7" fill="#9d8f6d" opacity=".1"/></pattern>
      <radialGradient id="jiufa-ground" cx="52%" cy="42%" r="72%"><stop stop-color="#f4eedc"/><stop offset=".72" stop-color="#ece5cf"/><stop offset="1" stop-color="#e1d9bf"/></radialGradient>
      <radialGradient id="jiufa-site-shadow"><stop offset="0" stop-color="#4f4836" stop-opacity=".2"/><stop offset=".62" stop-color="#4f4836" stop-opacity=".11"/><stop offset="1" stop-color="#4f4836" stop-opacity="0"/></radialGradient>
      <filter id="jiufa-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter>
    </defs>
    <rect x="-400" y="-400" width="2600" height="2440" fill="#e6dfc9"/>
    <rect x="-400" y="-400" width="2600" height="2440" fill="url(#jiufa-ground)"/>
    <g filter="url(#jiufa-soft)" opacity=".5" pointer-events="none">
      <path d="M60 120C220 80 420 130 470 260C500 360 430 470 300 500C180 520 90 440 70 320Z" fill="#aab79b" opacity=".24"/>
      <path d="M470 260C650 200 880 230 1050 260C1230 300 1320 450 1240 590C1150 720 950 740 760 700C600 660 480 560 470 430Z" fill="#b8b08d" opacity=".2"/>
      <path d="M1240 340C1400 300 1580 340 1660 470C1700 560 1650 680 1520 720C1380 760 1260 700 1220 580Z" fill="#aab79b" opacity=".2"/>
      <path d="M420 760C600 700 820 740 940 850C1080 980 1060 1180 940 1340C820 1500 600 1560 430 1470C280 1390 250 1180 320 1000Z" fill="#a9bca8" opacity=".25"/>
      <path d="M1100 980C1260 920 1460 940 1600 1010C1700 1080 1700 1220 1580 1290C1420 1380 1220 1330 1120 1220Z" fill="#b2b89b" opacity=".18"/>
    </g>
    <rect x="-400" y="-400" width="2600" height="2440" fill="url(#jiufa-paper)"/>
    <g class="jiufa-frame" pointer-events="none">
      <rect x="34" y="34" width="1732" height="1572" fill="none" stroke="#b7a883" stroke-width="1.6"/>
      <rect x="45" y="45" width="1710" height="1550" fill="none" stroke="#b7a883" stroke-width=".7" opacity=".65"/>
      <path d="M34 70V34h36M1730 70V34h-36M34 1570v36h36M1730 1570v36h-36" fill="none" stroke="#a8976f" stroke-width="2"/>
    </g>
    <text class="jiufa-map-title" x="900" y="94">雍 益 形 势 图</text>
    <text class="jiufa-map-subtitle" x="900" y="120">魏蜀对峙 · 北伐走廊</text>
    <g class="jiufa-region-layer" pointer-events="none">${Object.values(S.regions).map(region=>`<text x="${region.x}" y="${region.y}" fill="${region.color}">${region.name}</text>`).join('')}</g>
    <g class="jiufa-seal" transform="translate(1670 1516) rotate(-5)" pointer-events="none"><rect width="64" height="64" rx="4" fill="none" stroke="#a14b3c" stroke-width="3"/><rect x="5" y="5" width="54" height="54" rx="2" fill="none" stroke="#a14b3c" stroke-width="1" opacity=".6"/><text x="32" y="28">九</text><text x="32" y="53">伐</text></g>`;
  }
  function renderTerrainMarkup(S){
    const ranges=`<g class="jiufa-ranges" fill="none" stroke-linecap="round">${S.terrain.ranges.map(range=>mountainGlyphs(S,range)).join('')}</g>`;
    const labels=`<g class="jiufa-terrain-labels">${S.terrain.ranges.map(range=>`<text x="${range.label.x}" y="${range.label.y}" transform="rotate(${range.label.rotate} ${range.label.x} ${range.label.y})">${range.name}</text>`).join('')}</g>`;
    const rivers=S.terrain.rivers.map(river=>`<g class="jiufa-river"><path d="${river.path}" fill="none" stroke="#7f9e93" stroke-width="10" stroke-opacity=".16" stroke-linecap="round"/><path d="${river.path}" fill="none" stroke="#a8c2b6" stroke-width="5.2" stroke-linecap="round"/><path d="${river.path}" fill="none" stroke="#d8e6d8" stroke-width="1.1" stroke-opacity=".7" stroke-dasharray="10 14" stroke-linecap="round"/><text x="${river.label.x}" y="${river.label.y}" transform="rotate(${river.label.rotate} ${river.label.x} ${river.label.y})">${river.name}</text></g>`).join('');
    return ranges+labels+rivers;
  }
  function roadPoint(S,road,t){
    const a=S.byId[road.from],b=S.byId[road.to],[cx,cy]=road.via,u=1-t;
    return {x:u*u*a.x+2*u*t*cx+t*t*b.x,y:u*u*a.y+2*u*t*cy+t*t*b.y};
  }
  // 行军进度以 from→to 方向计，道路登记方向相反时先翻转参数再取样。
  function roadPosition(S,from,to,t){
    const a=S.byId[from],b=S.byId[to],road=S.roadBetween(from,to);
    if(!a||!b)return null;
    return road&&road.via?roadPoint(S,road,road.from===from?t:1-t):{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  function renderRoadsMarkup(S,activePairs){
    return S.roads.map(road=>{
      const a=S.byId[road.from],b=S.byId[road.to],rear=road.from.endsWith('-rear')||road.to.endsWith('-rear'),active=activePairs.has(pairKey(road.from,road.to));
      const d=`M${a.x} ${a.y}Q${road.via[0]} ${road.via[1]} ${b.x} ${b.y}`;
      let label='';
      if(road.label){
        const p=roadPoint(S,road,.5),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,flip=Math.abs(angle)>90;
        label=`<text class="jiufa-road-label" x="${p.x}" y="${p.y}" transform="rotate(${flip?angle+180:angle} ${p.x} ${p.y})" dy="${flip?15:-8}">${road.label}</text>`;
      }
      return `<g class="jiufa-road${rear?' rear-road':''}${active?' route-active':''}"><path class="jiufa-road-base" d="${d}"/><path class="jiufa-road-line" d="${d}"/>${label}</g>`;
    }).join('');
  }
  function renderBase(S){return cachedStaticLayer(S,'base',()=>renderBaseMarkup(S));}
  function renderTerrain(S){return cachedStaticLayer(S,'terrain',()=>renderTerrainMarkup(S));}
  function renderRoads(S,activePairs=new Set()){
    if(activePairs.size===0)return cachedStaticLayer(S,'roads',()=>renderRoadsMarkup(S,activePairs));
    return renderRoadsMarkup(S,activePairs);
  }
  function cityGlyph(faction,radius){
    return `<g transform="scale(${(radius/23).toFixed(3)})"><circle r="23" fill="${faction.color}" stroke="#fbf6e8" stroke-width="2.6"/><circle r="23" fill="none" stroke="#4e4431" stroke-opacity=".28" stroke-width="1"/><path d="M-14 8V-1h4v-6h6v4h8v-4h6v6h4V8Z" fill="#fbf6e8"/><path d="M-4 8V3a4 4 0 0 1 8 0v5" fill="${faction.color}"/><path d="M-17 8H17" stroke="#fbf6e8" stroke-width="1.6" stroke-linecap="round"/></g>`;
  }
  function passGlyph(faction){
    return `<path d="M-17-11H17V3L0 17-17 3Z" fill="${faction.color}" stroke="#fbf6e8" stroke-width="2.4" stroke-linejoin="round"/><path d="M-9 5V-2h3v-4h5v3h2v-3h5v4h3V5Z" fill="#fbf6e8"/><path d="M-2 5V1a2 2 0 0 1 4 0v4" fill="${faction.color}"/>`;
  }
  function placeGlyph(faction){
    return `<circle r="8.5" fill="${faction.color}" stroke="#fbf6e8" stroke-width="2.2"/><circle r="2.6" fill="#fbf6e8"/><circle class="jiufa-place-ring" r="14" fill="none" stroke="${faction.color}" stroke-width="1.1" stroke-opacity=".5"/>`;
  }
  function rearGlyph(faction){
    return `<circle cx="-28" cy="6" r="18" fill="${faction.color}" fill-opacity=".78" stroke="#fbf6e8" stroke-width="2"/><circle cx="28" cy="6" r="18" fill="${faction.color}" fill-opacity=".78" stroke="#fbf6e8" stroke-width="2"/><circle cx="0" cy="-5" r="21" fill="${faction.color}" stroke="#fbf6e8" stroke-width="2.4"/><circle cx="0" cy="-5" r="21" fill="none" stroke="#4e4431" stroke-opacity=".25"/><text class="jiufa-rear-char" x="0" y="2" text-anchor="middle">${faction.name}</text>`;
  }
  function garrisonMarkup(text,labelY){
    return `<g class="scenario-city-garrison" aria-hidden="true"><rect x="-25" y="${labelY+5}" width="50" height="15" rx="5"/><text x="0" y="${labelY+16}" text-anchor="middle">驻 ${text}</text></g>`;
  }
  // 预览只传选中与路线状态；战局可追加点击属性和驻军标签，默认参数下输出与抽取前一致。
  function renderSite(S,site,state={}){
    const faction=state.faction||S.factions.find(f=>f.id===site.faction),label=site.label||{},selectedSite=state.selected===site.id,dim=state.activeFaction!=='all'&&site.faction!==state.activeFaction,neighbors=state.neighbors||new Set();
    let radius=0,haloRadius=20,haloY=0,glyph='',shadow='';
    if(site.kind==='city'){radius=site.size==='large'?29:23;haloRadius=radius+10;glyph=cityGlyph(faction,radius);shadow=`<ellipse class="jiufa-site-shadow" cx="0" cy="13" rx="${Math.round(radius*.95)}" ry="5"/>`;}
    else if(site.kind==='pass'){haloRadius=26;glyph=passGlyph(faction);}
    else if(site.kind==='place'){haloRadius=20;glyph=placeGlyph(faction);}
    else {haloRadius=56;haloY=1;glyph=rearGlyph(faction);shadow=`<ellipse class="jiufa-site-shadow" cx="0" cy="16" rx="48" ry="7"/>`;}
    const classes=['jiufa-site',`kind-${site.kind}`,`size-${site.size||'default'}`,`faction-${site.faction}`,...(state.extraClasses||[])];
    if(selectedSite)classes.push('is-selected');
    if(neighbors.has(site.id))classes.push('is-neighbor');
    if(state.origin===site.id)classes.push('is-origin');
    if(dim)classes.push('is-dim');
    const labelY=label.dy??(radius+28),attributes=state.attributes?` ${state.attributes}`:'',garrison=state.garrison?garrisonMarkup(state.garrison,labelY):'',style=`color:${faction.color}${state.garrisonColor?`;--garrison-color:${escape(state.garrisonColor)}`:''}`;
    const ariaLabel=state.ariaLabel??`${escape(site.shortName||site.name)}，${kindLabels[site.kind]}，${faction.name}`,title=state.title??`${escape(site.name)} · ${kindLabels[site.kind]} · ${faction.name}`;
    return `<g class="${classes.join(' ')}" data-jiufa-site="${site.id}"${attributes} role="button" tabindex="0" transform="translate(${site.x} ${site.y})" style="${style}" aria-label="${ariaLabel}"><title>${title}</title>${shadow}<circle class="jiufa-halo" cx="0" cy="${haloY}" r="${haloRadius}"/>${glyph}<text class="jiufa-label" x="${label.dx||0}" y="${labelY}" text-anchor="${label.anchor||'middle'}">${escape(site.name)}</text>${garrison}</g>`;
  }
  function renderSites(S,state={}){
    return S.sites.slice().sort((a,b)=>(renderOrder[a.kind]-renderOrder[b.kind])||(a.y-b.y)).map(site=>renderSite(S,site,state)).join('');
  }
  function renderScene(S,state={}){
    return renderBase(S)+`<g class="jiufa-terrain-layer" pointer-events="none">${renderTerrain(S)}</g><g class="jiufa-road-layer" pointer-events="none">${renderRoads(S,state.activePairs||new Set())}</g>`+renderSites(S,state);
  }
  const Art=Object.freeze({kindLabels,kindShort,renderOrder,pairKey,roadPosition,renderBase,renderTerrain,renderRoads,renderSite,renderSites,renderScene});
  if(typeof module!=='undefined')module.exports=Art;
  root.JiufaMapArt=Art;
})(typeof globalThis!=='undefined'?globalThis:this);
