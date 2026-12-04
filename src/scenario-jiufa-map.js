(function(){
  'use strict';
  const S=ScenarioJiufa,$=id=>document.getElementById(id),svg=$('jiufa-svg'),bounds=S.viewport,Art=JiufaMapArt;
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const {kindLabels,kindShort,pairKey}=Art;
  let view={...bounds},viewMode='fit',viewAspect=0,selected=null,activeFaction='all',origin=null,route=[],activePlan=null,drag=null,moved=false,lastCamera=null,wheelPanUntil=0;
  const factionOf=site=>S.factions.find(faction=>faction.id===site.faction);
  const factionStock=id=>S.factionSites[id].siteIds.reduce((sum,siteId)=>{const stock=S.initialResources[siteId];return {troops:sum.troops+stock.troops,grain:sum.grain+stock.grain,money:sum.money+stock.money};},{troops:0,grain:0,money:0});
  function render(){
    const neighbors=new Set(selected?S.neighbors(selected).map(site=>site.id):[]);
    const activePairs=new Set(route.slice(1).map((id,i)=>pairKey(id,route[i])));
    if(!origin&&selected)S.links(selected).forEach(link=>activePairs.add(pairKey(selected,link.other)));
    svg.innerHTML=Art.renderScene(S,{selected,activeFaction,origin,neighbors,activePairs});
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
    $('jiufa-legend').innerHTML=`<div class="jiufa-legend-factions">${S.factions.map(faction=>{const own=S.factionSites[faction.id],stock=factionStock(faction.id);return `<div class="jiufa-legend-row"><span style="--c:${faction.color}"></span><b>${faction.name}</b><small>${own.cityIds.length}城 · ${own.passIds.length}关 · ${own.placeIds.length}地名 · ${own.rearIds.length}后方<br>初始 兵 ${stock.troops} · 粮 ${stock.grain} · 钱 ${stock.money}</small></div>`;}).join('')}</div><div class="jiufa-legend-kinds"><span><i class="jiufa-kind-dot city"></i>城池 ${counts('city')}</span><span><i class="jiufa-kind-dot pass"></i>关隘 ${counts('pass')}</span><span><i class="jiufa-kind-dot place"></i>小地名 ${counts('place')}</span><span><i class="jiufa-kind-dot rear"></i>后方 ${counts('rear')}</span></div><p class="jiufa-rule-note">初始钱粮兵为本剧本开局值，进入战局后按时间实时结算；本剧本修正：${S.marchModifiers.map(rule=>`${escape(rule.label)}：${rule.roadKeys.map(key=>key.split('|').map(id=>escape(S.byId[id].name)).join('—')).join('、')}双向速度额外降低${Math.round(-rule.speedDelta*100)}个百分点`).join('；')}；野战与攻城造成伤害降低10%，守城方造成伤害不变；${S.combatRules.passDefense.summary}；${S.combatRules.roadDamageRules.map(rule=>`${escape(rule.label)}：${escape(S.byId[rule.from].name)}—${escape(S.byId[rule.to].name)}野战双方及攻城方最终伤害额外减少${Math.round((1-rule.factor)*100)}%`).join('；')}（守城方不受道路减益；与地形、剧本倍率相乘；战斗规则已接入战局结算）。</p>`;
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
    return `<p class="jiufa-detail-label">历史特性（实际基础收入见据点规则）</p><div class="scenario-city-effects"><h4>${escape(bonus.label)}</h4><ul><li>${escape(bonus.summary)}</li><li>${escape(bonus.basis)}</li></ul></div>`;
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
    return `<p class="jiufa-detail-label">据点规则（战局实时采用）</p><div class="scenario-city-metrics jiufa-site-metrics">${ruleMetric('驻军上限',rules.garrisonCapacity)}${ruleMetric('粮仓上限',rules.granaryCapacity)}${ruleMetric('金库上限',rules.vaultCapacity)}${ruleMetric('自动征兵上限',rules.autoRecruitLimit)}${ruleMetric('基础征兵',rules.recruitmentBase,'/秒')}${ruleMetric('基础产粮',rules.grainBase,'/秒')}${ruleMetric('基础税收',rules.moneyBase,'/秒')}</div><div class="jiufa-meta"><span>规则档<b>${escape(tier)}</b></span><span>城防<b>${escape(wall)}</b></span>${siegeReductionLabel(rules)}<span>民心<b>${escape(support)}</b></span><span>内政官<b>${escape(governor)}</b></span></div>${bonusCard(rules.bonus)}`;
  }
  // 初始存量只读 initialResources；上限只读 siteRules，不在 UI 复制数值。
  function resourcesCard(site){
    const stock=S.initialResources[site.id],rules=S.siteRules(site);
    if(!stock||!rules)return '';
    return `<p class="jiufa-detail-label">初始钱粮兵（开局值）</p><div class="scenario-city-metrics jiufa-site-metrics jiufa-site-resources">${ruleMetric('初始兵力',stock.troops,`上限 ${rules.garrisonCapacity}`)}${ruleMetric('初始粮草',stock.grain,`上限 ${rules.granaryCapacity}`)}${ruleMetric('初始金钱',stock.money,`上限 ${rules.vaultCapacity}`)}</div>`;
  }
  function renderDetail(){
    if(!selected){
      $('jiufa-detail').innerHTML='<div class="atlas-empty-detail"><span>陇右与秦岭之间</span><p>选择城池、关隘或小地名，查看归属、据点规则与相邻道路。也可以设定起点，预览北伐路线。</p></div>';
      return;
    }
    const site=S.byId[selected],faction=factionOf(site),region=S.regions[site.region],links=S.links(site.id);
    const routeText=origin===site.id?'再选择另一处据点，预览两点之间的道路。':activePlan?`${activePlan.path.map(id=>escape(S.byId[id].name)).join(' → ')}<span class="jiufa-route-total">总里程 ${activePlan.distanceKm} 公里 · 正常行军 ${Math.ceil(activePlan.seconds)} 秒</span>`:'两点之间暂未找到道路。';
    const routeHtml=origin?`<div class="atlas-route-note"><b>${escape(S.byId[origin].shortName||S.byId[origin].name)} → ${escape(site.shortName||site.name)}</b><p>${routeText}</p><button id="jiufa-clear-route">清除路线</button></div>`:'';
    $('jiufa-detail').innerHTML=`<div class="jiufa-detail-title"><div><small>${region.name} · ${kindLabels[site.kind]}</small><h3>${escape(site.shortName||site.name)}</h3></div><span class="jiufa-faction-chip" style="--faction:${faction.color}">${faction.name}</span></div><p class="jiufa-note">${escape(site.notes)}</p><div class="jiufa-meta"><span>类别<b>${kindLabels[site.kind]}</b></span><span>归属<b>${faction.name}</b></span><span>相邻据点<b>${links.length}</b></span><span>区域<b>${region.name}</b></span></div>${resourcesCard(site)}${rulesCard(site)}${site.kind==='rear'?`<p class="jiufa-note">盈余会自动运往相邻据点；手动运输也仅可直送相邻据点（${S.neighbors(site.id).map(neighbor=>escape(neighbor.name)).join('、')}），不可跨据点直送；运输速度暂沿用道路现值。</p>`:''}<p class="jiufa-detail-label">相邻据点与道路</p><div class="atlas-neighbors">${links.map(link=>{const neighbor=S.byId[link.other],owner=factionOf(neighbor),journey=S.travel(site.id,neighbor.id);return `<button type="button" data-jiufa-locate="${neighbor.id}">${escape(neighbor.name)}<small>${kindShort[neighbor.kind]} · ${owner.name}${link.label?' · '+link.label:''}<br>${journey.distanceKm} 公里 · ${Math.ceil(S.marchTime(site.id,neighbor.id))} 秒</small></button>`;}).join('')}</div><button type="button" id="jiufa-set-origin" class="jiufa-route-button">${origin===site.id?'已设为路线起点':'从这里预览路线'}</button>${routeHtml}`;
    $('jiufa-set-origin').onclick=()=>{origin=site.id;route=[];activePlan=null;render();renderDetail();};
    if(origin)$('jiufa-clear-route').onclick=()=>{origin=null;route=[];activePlan=null;render();renderDetail();};
    if(origin)$('jiufa-detail').querySelector('.atlas-route-note')?.scrollIntoView?.({block:'nearest'});
  }
  function renderList(){
    const query=$('jiufa-search').value.trim().normalize('NFKC').toLowerCase(),list=S.sites.filter(site=>(activeFaction==='all'||site.faction===activeFaction)&&(!query||site.name.includes(query)||site.id.toLowerCase().includes(query)||(site.shortName&&site.shortName.includes(query))||kindLabels[site.kind].includes(query)||S.regions[site.region].name.includes(query)||factionOf(site)?.name.includes(query)||(query==='谷'&&site.kind==='place')));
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
    // 空组不再输出“在野 0 人（）”这类空括号。
    const group=(label,rows,extra='')=>rows.length?`${label} ${rows.length} 人（${names(rows)}${extra}）；`:'';
    $('jiufa-roster-summary').textContent=`共 ${S.heroes.length} 人：${stationed}，均已配置驻城；${group('在野',free)}${group('未配置',unconfigured,missing.length?`，其中${names(missing)}属吴，不在本图势力`:'')}已死亡 ${dead.length} 人。`;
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
  svg.addEventListener('wheel',event=>{event.preventDefault();const now=Date.now(),wheelDelta=event.wheelDeltaY??event.wheelDelta,mouseWheel=!event.deltaX&&Number.isFinite(wheelDelta)&&Math.abs(wheelDelta)>=120&&Math.abs(wheelDelta)%120===0&&Math.abs(wheelDelta+event.deltaY*3)>1,trackpad=!mouseWheel&&!event.ctrlKey&&event.deltaMode===0&&(Math.abs(event.deltaX||0)>0||Math.abs(event.deltaY)<80||now<wheelPanUntil);if(trackpad){wheelPanUntil=now+220;const box=svg.getBoundingClientRect(),factor=.85;viewMode='custom';view.x+=(event.deltaX||0)*view.w/box.width*factor;view.y+=event.deltaY*view.h/box.height*factor;applyView();return;}wheelPanUntil=0;zoom(event.deltaY>0?1.02:1/1.02,position(event));},{passive:false});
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
