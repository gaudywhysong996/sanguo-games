(function(){
  'use strict';
  const S=ScenarioJiufa,$=id=>document.getElementById(id),svg=$('jiufa-svg'),bounds=S.viewport;
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const kindLabels={city:'城池',pass:'关隘',place:'小地名',rear:'后方聚合'};
  const kindShort={city:'城',pass:'关',place:'地',rear:'后'};
  const renderOrder={place:0,pass:1,rear:2,city:3};
  let view={...bounds},viewMode='fit',viewAspect=0,selected=null,activeFaction='all',origin=null,route=[],activePlan=null,drag=null,moved=false,lastCamera=null,wheelPanUntil=0;
  const factionOf=site=>S.factions.find(faction=>faction.id===site.faction);
  const factionStock=id=>S.factionSites[id].siteIds.reduce((sum,siteId)=>{const stock=S.initialResources[siteId];return {troops:sum.troops+stock.troops,grain:sum.grain+stock.grain,money:sum.money+stock.money};},{troops:0,grain:0,money:0});
  const pairKey=(a,b)=>[a,b].sort().join('|');
  // 为最大字号预留名称包围盒；装饰山峰同时避让城标与偏移后的文字。
  const siteLabelBoxes=S.sites.map(site=>{
    const label=site.label||{},factor=site.kind==='place'?.74:site.kind==='pass'?.82:site.kind==='rear'?.86:site.size==='large'?1.12:1;
    const font=30*factor,width=site.name.length*(font+.5),x=site.x+(label.dx||0),y=site.y+(label.dy??51);
    const left=label.anchor==='end'?x-width:label.anchor==='start'?x:x-width/2;
    return {left:left-8,right:left+width+8,top:y-font-8,bottom:y+8};
  });
  function mountainGlyphs(range){
    return Array.from({length:range.count},(_,i)=>{
      const x=range.x+i*range.dx+Math.sin(i*2.1)*7,y=range.y+i*range.dy+Math.sin(i*1.6)*5,h=range.size*(.68+(i%3)*.16);
      // Leave room for site icons and labels; decoration never affects data.
      if(S.sites.some(site=>Math.hypot(site.x-x,site.y-y)<h+42))return '';
      if(siteLabelBoxes.some(box=>x+h>box.left&&x-h<box.right&&y+h*.32>box.top&&y-h*1.05<box.bottom))return '';
      return `<path d="M${x-h} ${y+h*.32}Q${x-h*.45} ${y-h*.62} ${x} ${y-h*1.05}Q${x+h*.48} ${y-h*.5} ${x+h} ${y+h*.32}" fill="none" stroke="#8c987b" stroke-width="1.9" stroke-linecap="round"/><path d="M${x-h*.3} ${y+h*.2}Q${x-h*.05} ${y-h*.35} ${x} ${y-h*1.05}M${x} ${y-h*1.05}Q${x+h*.16} ${y-h*.4} ${x+h*.3} ${y+h*.2}" fill="none" stroke="#8c987b" stroke-width="1.1" opacity=".65"/>`;
    }).join('');
  }
  function renderBase(){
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
  function renderTerrain(){
    const ranges=`<g class="jiufa-ranges" fill="none" stroke-linecap="round">${S.terrain.ranges.map(range=>mountainGlyphs(range)).join('')}</g>`;
    const labels=`<g class="jiufa-terrain-labels">${S.terrain.ranges.map(range=>`<text x="${range.label.x}" y="${range.label.y}" transform="rotate(${range.label.rotate} ${range.label.x} ${range.label.y})">${range.name}</text>`).join('')}</g>`;
    const rivers=S.terrain.rivers.map(river=>`<g class="jiufa-river"><path d="${river.path}" fill="none" stroke="#7f9e93" stroke-width="10" stroke-opacity=".16" stroke-linecap="round"/><path d="${river.path}" fill="none" stroke="#a8c2b6" stroke-width="5.2" stroke-linecap="round"/><path d="${river.path}" fill="none" stroke="#d8e6d8" stroke-width="1.1" stroke-opacity=".7" stroke-dasharray="10 14" stroke-linecap="round"/><text x="${river.label.x}" y="${river.label.y}" transform="rotate(${river.label.rotate} ${river.label.x} ${river.label.y})">${river.name}</text></g>`).join('');
    return ranges+labels+rivers;
  }
  function roadPoint(road,t){
    const a=S.byId[road.from],b=S.byId[road.to],[cx,cy]=road.via,u=1-t;
    return {x:u*u*a.x+2*u*t*cx+t*t*b.x,y:u*u*a.y+2*u*t*cy+t*t*b.y};
  }
  function renderRoads(activePairs){
    return S.roads.map(road=>{
      const a=S.byId[road.from],b=S.byId[road.to],rear=road.from.endsWith('-rear')||road.to.endsWith('-rear'),active=activePairs.has(pairKey(road.from,road.to));
      const d=`M${a.x} ${a.y}Q${road.via[0]} ${road.via[1]} ${b.x} ${b.y}`;
      let label='';
      if(road.label){
        const p=roadPoint(road,.5),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,flip=Math.abs(angle)>90;
        label=`<text class="jiufa-road-label" x="${p.x}" y="${p.y}" transform="rotate(${flip?angle+180:angle} ${p.x} ${p.y})" dy="${flip?15:-8}">${road.label}</text>`;
      }
      return `<g class="jiufa-road${rear?' rear-road':''}${active?' route-active':''}"><path class="jiufa-road-base" d="${d}"/><path class="jiufa-road-line" d="${d}"/>${label}</g>`;
    }).join('');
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
  function renderSite(site,neighbors){
    const faction=factionOf(site),label=site.label||{},selectedSite=selected===site.id,dim=activeFaction!=='all'&&site.faction!==activeFaction;
    let radius=0,haloRadius=20,haloY=0,glyph='',shadow='';
    if(site.kind==='city'){radius=site.size==='large'?29:23;haloRadius=radius+10;glyph=cityGlyph(faction,radius);shadow=`<ellipse class="jiufa-site-shadow" cx="0" cy="13" rx="${Math.round(radius*.95)}" ry="5"/>`;}
    else if(site.kind==='pass'){haloRadius=26;glyph=passGlyph(faction);}
    else if(site.kind==='place'){haloRadius=20;glyph=placeGlyph(faction);}
    else {haloRadius=56;haloY=1;glyph=rearGlyph(faction);shadow=`<ellipse class="jiufa-site-shadow" cx="0" cy="16" rx="48" ry="7"/>`;}
    const classes=['jiufa-site',`kind-${site.kind}`,`size-${site.size||'default'}`,`faction-${site.faction}`];
    if(selectedSite)classes.push('is-selected');
    if(neighbors.has(site.id))classes.push('is-neighbor');
    if(origin===site.id)classes.push('is-origin');
    if(dim)classes.push('is-dim');
    return `<g class="${classes.join(' ')}" data-jiufa-site="${site.id}" role="button" tabindex="0" transform="translate(${site.x} ${site.y})" style="color:${faction.color}" aria-label="${escape(site.shortName||site.name)}，${kindLabels[site.kind]}，${faction.name}"><title>${escape(site.name)} · ${kindLabels[site.kind]} · ${faction.name}</title>${shadow}<circle class="jiufa-halo" cx="0" cy="${haloY}" r="${haloRadius}"/>${glyph}<text class="jiufa-label" x="${label.dx||0}" y="${label.dy??(radius+28)}" text-anchor="${label.anchor||'middle'}">${escape(site.name)}</text></g>`;
  }
  function render(){
    const neighbors=new Set(selected?S.neighbors(selected).map(site=>site.id):[]);
    const activePairs=new Set(route.slice(1).map((id,i)=>pairKey(id,route[i])));
    if(!origin&&selected)S.links(selected).forEach(link=>activePairs.add(pairKey(selected,link.other)));
    svg.innerHTML=renderBase()+`<g class="jiufa-terrain-layer" pointer-events="none">${renderTerrain()}</g><g class="jiufa-road-layer" pointer-events="none">${renderRoads(activePairs)}</g>`+S.sites.slice().sort((a,b)=>(renderOrder[a.kind]-renderOrder[b.kind])||(a.y-b.y)).map(site=>renderSite(site,neighbors)).join('');
    applyLayerClasses();applyView();
  }
  function cameraSize(){
    const box=svg.getBoundingClientRect(),aspect=box.width>0&&box.height>0?box.width/box.height:bounds.w/bounds.h;
    return {box,aspect,fit:Math.max(bounds.w,bounds.h*aspect)};
  }
  function applyView(camera=null){
    camera=camera||cameraSize();lastCamera=camera;
    const {box,aspect,fit}=camera,center={x:view.x+view.w/2,y:view.y+view.h/2};
    if(viewMode!=='custom'){
      view.w=fit;view.h=fit/aspect;center.x=bounds.x+bounds.w/2;center.y=bounds.y+bounds.h/2;
    }else if(viewAspect&&aspect!==viewAspect){
      view.w*=aspect/viewAspect;
    }
    view.w=Math.max(520,Math.min(fit,view.w));view.h=view.w/aspect;viewAspect=aspect;
    view.x=view.w>=bounds.w?bounds.x+(bounds.w-view.w)/2:Math.max(bounds.x,Math.min(bounds.x+bounds.w-view.w,center.x-view.w/2));
    view.y=view.h>=bounds.h?bounds.y+(bounds.h-view.h)/2:Math.max(bounds.y,Math.min(bounds.y+bounds.h-view.h,center.y-view.h/2));
    svg.setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);
    const scale=box.width/view.w||1;
    svg.style.setProperty('--jiufa-label-font',`${Math.max(15,Math.min(30,13/scale))}px`);
    $('jiufa-zoom-label').textContent=Math.round(fit/view.w*100)+'%';
    $('jiufa-zoom-in').disabled=view.w<=520;$('jiufa-zoom-out').disabled=view.w>=fit;
  }
  function zoom(factor,point={x:view.x+view.w/2,y:view.y+view.h/2}){
    const {aspect,fit}=cameraSize(),w=Math.max(520,Math.min(fit,view.w*factor)),ratio=w/view.w;
    viewMode='custom';view={x:point.x-(point.x-view.x)*ratio,y:point.y-(point.y-view.y)*ratio,w,h:w/aspect};applyView();
  }
  function position(event){const matrix=svg.getScreenCTM();return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):{x:view.x,y:view.y};}
  function selectSite(id,focus=false){
    const site=S.byId[id];if(!site)return;
    if(activeFaction!=='all'&&site.faction!==activeFaction){activeFaction='all';renderFilters();}
    selected=id;activePlan=origin&&origin!==id?S.routePlan(origin,id):null;route=activePlan?activePlan.path:[];
    if(focus){viewMode='custom';view.w=900;view.h=view.w/cameraSize().aspect;view.x=site.x-view.w/2;view.y=site.y-view.h/2;applyView();}
    render();renderDetail();renderList();
  }
  function renderLegend(){
    const counts=kind=>S.sites.filter(site=>site.kind===kind).length;
    $('jiufa-legend').innerHTML=`<div class="jiufa-legend-factions">${S.factions.map(faction=>{const own=S.factionSites[faction.id],stock=factionStock(faction.id);return `<div class="jiufa-legend-row"><span style="--c:${faction.color}"></span><b>${faction.name}</b><small>${own.cityIds.length}城 · ${own.passIds.length}关 · ${own.placeIds.length}地名 · ${own.rearIds.length}后方<br>初始 兵 ${stock.troops} · 粮 ${stock.grain} · 钱 ${stock.money}</small></div>`;}).join('')}</div><div class="jiufa-legend-kinds"><span><i class="jiufa-kind-dot city"></i>城池 ${counts('city')}</span><span><i class="jiufa-kind-dot pass"></i>关隘 ${counts('pass')}</span><span><i class="jiufa-kind-dot place"></i>小地名 ${counts('place')}</span><span><i class="jiufa-kind-dot rear"></i>后方 ${counts('rear')}</span></div><p class="jiufa-rule-note">初始钱粮兵为253年剧本设计值，尚未接入实际收入与结算；本剧本修正：${S.marchModifiers.map(rule=>`${escape(rule.label)}：${rule.roadKeys.map(key=>key.split('|').map(id=>escape(S.byId[id].name)).join('—')).join('、')}双向速度额外降低${Math.round(-rule.speedDelta*100)}个百分点`).join('；')}；野战与攻城造成伤害降低10%，守城方造成伤害不变；${S.combatRules.passDefense.summary}；${S.combatRules.roadDamageRules.map(rule=>`${escape(rule.label)}：${escape(S.byId[rule.from].name)}—${escape(S.byId[rule.to].name)}野战双方及攻城方最终伤害额外减少${Math.round((1-rule.factor)*100)}%`).join('；')}（守城方不受道路减益；与地形、剧本倍率相乘；战斗规则尚未接入结算）。</p>`;
  }
  function renderFilters(){
    const options=[{id:'all',name:'全部',color:'#6d7a63',count:S.sites.length},...S.factions.map(faction=>({...faction,count:S.factionSites[faction.id].siteIds.length}))];
    $('jiufa-factions').innerHTML=options.map(option=>`<button type="button" data-jiufa-faction="${option.id}" aria-pressed="${activeFaction===option.id}">${option.id==='all'?'':`<span class="jiufa-swatch" style="--c:${option.color}"></span>`}${option.name}<small>${option.count}</small></button>`).join('');
  }
  function ruleMetric(label,value,note){
    return `<article><span>${label}${note?`<small class="scenario-metric-rate">${note}</small>`:''}</span><strong>${escape(value)}</strong></article>`;
  }
  // 历史特性文案全部来自 siteRules 返回值，这里不重算数值、不按 id 特判；无特性时不渲染空区块。
  function bonusCard(bonus){
    if(!bonus)return '';
    return `<p class="jiufa-detail-label">历史特性（游戏化倍率，未接入结算）</p><div class="scenario-city-effects"><h4>${escape(bonus.label)}</h4><ul><li>${escape(bonus.summary)}</li><li>${escape(bonus.basis)}</li></ul></div>`;
  }
  // 关口常驻免伤只读 siteRules 的返回值；非关口没有该字段，就不渲染这一项。
  function siegeReductionLabel(rules){
    const value=rules.siegeDamageReduction;
    if(typeof value!=='number')return '';
    return `<span>守城免伤<b>${Math.round(value*100)}% · 常驻</b></span>`;
  }
  function rulesCard(site){
    const rules=S.siteRules(site);
    if(!rules)return '';
    const tier=rules.profileLabel+(rules.productionRatio>1?` · 产量 ×${rules.productionRatio}`:'');
    const wall=rules.hasFortification?`${rules.maxDurability} · 减伤${Math.round(rules.defense*100)}%`:'无城防';
    const support=rules.hasPublicSupport?'可变动':'无民心';
    const governor=rules.canAppointGovernor?'可任命':'不可任命内政官';
    return `<p class="jiufa-detail-label">据点规则（静态设计，未接入结算）</p><div class="scenario-city-metrics jiufa-site-metrics">${ruleMetric('驻军上限',rules.garrisonCapacity)}${ruleMetric('粮仓上限',rules.granaryCapacity)}${ruleMetric('金库上限',rules.vaultCapacity)}${ruleMetric('自动征兵上限',rules.autoRecruitLimit)}${ruleMetric('基础征兵',rules.recruitmentBase,'/秒')}${ruleMetric('基础产粮',rules.grainBase,'/秒')}${ruleMetric('基础税收',rules.moneyBase,'/秒')}</div><div class="jiufa-meta"><span>规则档<b>${escape(tier)}</b></span><span>城防<b>${escape(wall)}</b></span>${siegeReductionLabel(rules)}<span>民心<b>${escape(support)}</b></span><span>内政官<b>${escape(governor)}</b></span></div>${bonusCard(rules.bonus)}`;
  }
  // 初始存量只读 initialResources；上限只读 siteRules，不在 UI 复制数值。
  function resourcesCard(site){
    const stock=S.initialResources[site.id],rules=S.siteRules(site);
    if(!stock||!rules)return '';
    return `<p class="jiufa-detail-label">初始钱粮兵（预览值，未接入结算）</p><div class="scenario-city-metrics jiufa-site-metrics jiufa-site-resources">${ruleMetric('初始兵力',stock.troops,`上限 ${rules.garrisonCapacity}`)}${ruleMetric('初始粮草',stock.grain,`上限 ${rules.granaryCapacity}`)}${ruleMetric('初始金钱',stock.money,`上限 ${rules.vaultCapacity}`)}</div>`;
  }
  function renderDetail(){
    if(!selected){
      $('jiufa-detail').innerHTML='<div class="atlas-empty-detail"><span>陇右与秦岭之间</span><p>选择城池、关隘或小地名，查看归属、据点规则与相邻道路。也可以设定起点，预览北伐路线。</p></div>';
      return;
    }
    const site=S.byId[selected],faction=factionOf(site),region=S.regions[site.region],links=S.links(site.id);
    const routeText=origin===site.id?'再选择另一处据点，预览两点之间的道路。':activePlan?`${activePlan.path.map(id=>escape(S.byId[id].name)).join(' → ')}<span class="jiufa-route-total">总里程 ${activePlan.distanceKm} 公里 · 正常行军 ${Math.ceil(activePlan.seconds)} 秒</span>`:'两点之间暂未找到道路。';
    const routeHtml=origin?`<div class="atlas-route-note"><b>${escape(S.byId[origin].shortName||S.byId[origin].name)} → ${escape(site.shortName||site.name)}</b><p>${routeText}</p><button id="jiufa-clear-route">清除路线</button></div>`:'';
    $('jiufa-detail').innerHTML=`<div class="jiufa-detail-title"><div><small>${region.name} · ${kindLabels[site.kind]}</small><h3>${escape(site.shortName||site.name)}</h3></div><span class="jiufa-faction-chip" style="--faction:${faction.color}">${faction.name}</span></div><p class="jiufa-note">${escape(site.notes)}</p><div class="jiufa-meta"><span>类别<b>${kindLabels[site.kind]}</b></span><span>归属<b>${faction.name}</b></span><span>相邻据点<b>${links.length}</b></span><span>区域<b>${region.name}</b></span></div>${resourcesCard(site)}${rulesCard(site)}${site.kind==='rear'?`<p class="jiufa-note">运输限制：仅可直送相邻据点（${S.neighbors(site.id).map(neighbor=>escape(neighbor.name)).join('、')}），不可跨据点直送；运输速度暂沿用道路现值。</p>`:''}<p class="jiufa-detail-label">相邻据点与道路</p><div class="atlas-neighbors">${links.map(link=>{const neighbor=S.byId[link.other],owner=factionOf(neighbor),journey=S.travel(site.id,neighbor.id);return `<button type="button" data-jiufa-locate="${neighbor.id}">${escape(neighbor.name)}<small>${kindShort[neighbor.kind]} · ${owner.name}${link.label?' · '+link.label:''}<br>${journey.distanceKm} 公里 · ${Math.ceil(S.marchTime(site.id,neighbor.id))} 秒</small></button>`;}).join('')}</div><button type="button" id="jiufa-set-origin" class="jiufa-route-button">${origin===site.id?'已设为路线起点':'从这里预览路线'}</button>${routeHtml}`;
    $('jiufa-set-origin').onclick=()=>{origin=site.id;route=[];activePlan=null;render();renderDetail();};
    if(origin)$('jiufa-clear-route').onclick=()=>{origin=null;route=[];activePlan=null;render();renderDetail();};
    if(origin)$('jiufa-detail').querySelector('.atlas-route-note')?.scrollIntoView?.({block:'nearest'});
  }
  function renderList(){
    const query=$('jiufa-search').value.trim(),list=S.sites.filter(site=>(activeFaction==='all'||site.faction===activeFaction)&&(!query||site.name.includes(query)||(site.shortName&&site.shortName.includes(query))||kindLabels[site.kind].includes(query)||S.regions[site.region].name.includes(query)||(query==='谷'&&site.kind==='place')));
    $('jiufa-count').textContent=`${list.length} / ${S.sites.length}`;
    $('jiufa-list').innerHTML=list.length?list.map(site=>{const owner=factionOf(site);return `<button type="button" data-jiufa-locate="${site.id}" aria-pressed="${selected===site.id}" title="${kindLabels[site.kind]} · ${owner.name}"><span>${escape(site.shortName||site.name)}</span><small>${kindShort[site.kind]} · ${owner.name}</small></button>`;}).join(''):'<p class="muted">没有找到据点，请调整搜索或势力筛选。</p>';
  }
  function applyLayerClasses(){
    svg.classList.toggle('hide-roads',!$('jiufa-roads').checked);
    svg.classList.toggle('hide-terrain',!$('jiufa-terrain').checked);
    svg.classList.toggle('hide-places',!$('jiufa-places').checked);
    svg.classList.toggle('hide-rear',!$('jiufa-rear').checked);
  }
  const rosterTotal=hero=>hero.command+hero.might+hero.intelligence+hero.politics;
  const stationName=id=>S.byId[S.initialHeroCities[id]]?.name||'待配置';
  const rosterName=hero=>escape(HeroCatalogue.byId[hero.id]?.name||hero.name);
  function rosterRow(hero,leaderId){
    const entry=HeroCatalogue.byId[hero.id];
    if(!entry)return '';
    return `<tr${hero.id===leaderId?' class="is-leader"':''}><th scope="row">${escape(entry.name)}${hero.id===leaderId?'<small class="jiufa-roster-leader">君主</small>':''}</th><td>${escape(stationName(hero.id))}</td><td>${entry.command}</td><td>${entry.might}</td><td>${entry.intelligence}</td><td>${entry.politics}</td></tr>`;
  }
  function renderRoster(){
    const others=S.heroes.filter(hero=>hero.status!=='faction');
    const free=others.filter(hero=>hero.status==='free');
    const unconfigured=others.filter(hero=>hero.status==='unconfigured');
    const missing=unconfigured.filter(hero=>hero.reason==='missing-faction');
    const dead=others.filter(hero=>hero.status==='dead');
    const names=rows=>rows.map(rosterName).join('、');
    const stationed=S.factions.map(faction=>`${faction.name} ${faction.heroIds.length} 将`).join('、');
    $('jiufa-roster-summary').textContent=`共 ${S.heroes.length} 人：${stationed}，均已配置驻城；在野 ${free.length} 人（${names(free)}）；未配置 ${unconfigured.length} 人（${names(unconfigured)}${missing.length?`，其中${names(missing)}属吴，不在本图势力`:''}）；已死亡 ${dead.length} 人。`;
    $('jiufa-roster-body').innerHTML=S.factions.map(faction=>{
      const rows=S.heroes.filter(hero=>hero.status==='faction'&&hero.faction===faction.name)
        .map(hero=>({hero,entry:HeroCatalogue.byId[hero.id]}))
        .filter(row=>row.entry)
        .sort((a,b)=>Number(b.hero.id===faction.leaderId)-Number(a.hero.id===faction.leaderId)||rosterTotal(b.entry)-rosterTotal(a.entry)||a.entry.name.localeCompare(b.entry.name,'zh-Hans-CN'));
      const leader=HeroCatalogue.byId[faction.leaderId],capital=S.byId[faction.capitalId];
      return `<section aria-labelledby="jiufa-roster-${faction.id}"><h3 id="jiufa-roster-${faction.id}"><span class="jiufa-swatch" style="--c:${faction.color}"></span>${escape(faction.name)}<small>君主 ${escape(leader?.name||'—')} · ${rows.length}将 · 治所 ${escape(capital?.name||'—')}</small></h3><div class="yellow-roster-table"><table><thead><tr><th scope="col">武将</th><th scope="col">驻城</th><th scope="col">统率</th><th scope="col">武力</th><th scope="col">智力</th><th scope="col">政治</th></tr></thead><tbody>${rows.map(row=>rosterRow(row.hero,faction.leaderId)).join('')}</tbody></table></div></section>`;
    }).join('');
  }
  function open(){
    $('jiufa-screen').hidden=false;document.body.classList.add('at-jiufa');
    if(!selected)selected='hanzhong';
    render();renderLegend();renderFilters();renderDetail();renderList();applyView();
    $('close-jiufa').focus();
  }
  function close(){
    if($('jiufa-roster-dialog').open)$('jiufa-roster-dialog').close();
    $('jiufa-screen').hidden=true;document.body.classList.remove('at-jiufa');
    viewMode='fit';drag=null;moved=false;$('open-jiufa').focus();
  }
  $('jiufa-roster-open').onclick=()=>{renderRoster();$('jiufa-roster-dialog').showModal();};
  $('jiufa-roster-close').onclick=()=>$('jiufa-roster-dialog').close();
  $('jiufa-roster-dialog').addEventListener('click',event=>{
    const dialog=$('jiufa-roster-dialog');
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  $('jiufa-roster-dialog').addEventListener('close',()=>$('jiufa-roster-open').focus());
  $('open-jiufa').onclick=open;$('close-jiufa').onclick=close;
  $('jiufa-search').oninput=renderList;
  $('jiufa-factions').onclick=event=>{const button=event.target.closest('[data-jiufa-faction]');if(!button)return;activeFaction=button.dataset.jiufaFaction;renderFilters();render();renderList();};
  $('jiufa-screen').addEventListener('click',event=>{const button=event.target.closest('[data-jiufa-locate]');if(button)selectSite(button.dataset.jiufaLocate,true);});
  svg.onpointerdown=event=>{if(event.button!==0)return;moved=false;const camera=lastCamera||cameraSize();drag={id:event.pointerId,site:event.target.closest('[data-jiufa-site]')?.dataset.jiufaSite,clientX:event.clientX,clientY:event.clientY,x:view.x,y:view.y,w:view.w,h:view.h,camera};svg.setPointerCapture(event.pointerId);};
  svg.onpointermove=event=>{if(!drag||drag.id!==event.pointerId)return;const dx=event.clientX-drag.clientX,dy=event.clientY-drag.clientY;if(Math.hypot(dx,dy)>5)moved=true;if(!moved)return;viewMode='custom';view.x=drag.x-dx*drag.w/drag.camera.box.width;view.y=drag.y-dy*drag.h/drag.camera.box.height;applyView(drag.camera);};
  svg.onpointerup=event=>{if(!drag||drag.id!==event.pointerId)return;const site=drag.site;if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);drag=null;if(!moved&&site)selectSite(site);};
  svg.onpointercancel=()=>{drag=null;moved=false;};
  svg.addEventListener('wheel',event=>{event.preventDefault();const now=Date.now(),trackpad=!event.ctrlKey&&event.deltaMode===0&&(Math.abs(event.deltaX||0)>0||Math.abs(event.deltaY)<80||now<wheelPanUntil);if(trackpad){wheelPanUntil=now+220;const box=svg.getBoundingClientRect(),factor=.85;viewMode='custom';view.x+=(event.deltaX||0)*view.w/box.width*factor;view.y+=event.deltaY*view.h/box.height*factor;applyView();return;}wheelPanUntil=0;zoom(event.deltaY>0?1.02:1/1.02,position(event));},{passive:false});
  svg.onkeydown=event=>{const site=event.target.closest('[data-jiufa-site]');if(site&&(event.key==='Enter'||event.key===' ')){event.preventDefault();selectSite(site.dataset.jiufaSite);svg.querySelector(`[data-jiufa-site="${site.dataset.jiufaSite}"]`)?.focus();return;}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(directions[event.key]){event.preventDefault();viewMode='custom';view.x+=directions[event.key][0]*view.w*.1;view.y+=directions[event.key][1]*view.h*.1;applyView();}};
  $('jiufa-screen').addEventListener('keydown',event=>{
    if($('jiufa-screen').hidden||event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName)||event.target.isContentEditable)return;
    const direction={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0]}[event.code]||{w:[0,-1],a:[-1,0],s:[0,1],d:[1,0]}[event.key?.toLowerCase()];
    if(direction){event.preventDefault();viewMode='custom';view.x+=direction[0]*view.w*.06;view.y+=direction[1]*view.h*.06;applyView();}
  });
  $('jiufa-zoom-in').onclick=()=>zoom(1/1.1);$('jiufa-zoom-out').onclick=()=>zoom(1.1);
  $('jiufa-zoom-reset').onclick=()=>{viewMode='fit';applyView();};
  for(const id of ['jiufa-roads','jiufa-terrain','jiufa-places','jiufa-rear'])$(id).onchange=applyLayerClasses;
  window.addEventListener('resize',()=>{if(!$('jiufa-screen').hidden)applyView();});
})();
