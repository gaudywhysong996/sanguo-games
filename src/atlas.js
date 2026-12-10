(function(){
  'use strict';
  const W=WorldMap,A=NationalMapArt,$=id=>document.getElementById(id),svg=$('atlas-svg'),bounds=W.viewport;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let view={...bounds},viewMode='cover',viewAspect=0,selected=null,origin=null,route=[],drag=null,moved=false,lastCamera=null,dragFrame=null;
  // Separate silhouettes so size remains distinguishable without relying on color.
  const castlePaths={
    pass:'<g transform="scale(.72)"><path d="M-29 12V0h6v-6h8V0h8v-6H7V0h8v-6h8V0h6v12Z" fill="currentColor"/><path d="M-12 1v-16h5v-5H7v5h5V1Z" fill="currentColor"/><path d="M-16-20L0-30 16-20Z" fill="currentColor"/><path d="M-29 7H29V12H-29Z" fill="#000" opacity=".1" stroke="none"/><path d="M-5 12V5a5 5 0 0 1 10 0v7" fill="#f7f0db"/><path d="M-24 5h12M12 5h12M-7-11H7M-34 12L-29 1M34 12L29 1" fill="none" stroke="#f7f0db" stroke-width="2" stroke-linecap="round"/></g>',
    small:'<path d="M-15 9V-3H-9V-9H9V-3H15V9Z" fill="currentColor"/><path d="M-12-9L0-18 12-9Z" fill="currentColor"/><path d="M-15 6H15V9H-15Z" fill="#000" opacity=".1" stroke="none"/><path d="M-4 9V3a4 4 0 0 1 8 0V9Z" fill="#f7f0db"/><path d="M-7-3h2m10 0h2M-12 4h2m18 0h2" fill="none" stroke="#f7f0db" stroke-width="1.5" stroke-linecap="round"/>',
    medium:'<path d="M-21 10V-5H-16V-14H-7V-8H7V-14H16V-5H21V10Z" fill="currentColor"/><path d="M-19-14L-11-22-3-14ZM3-14L11-22 19-14Z" fill="currentColor"/><path d="M-21 6H21V10H-21Z" fill="#000" opacity=".1" stroke="none"/><path d="M-5 10V2a5 5 0 0 1 10 0v8Z" fill="#f7f0db"/><path d="M-12-5h3m15 0h3M-16 3h3m23 0h3M-7-8H7" fill="none" stroke="#f7f0db" stroke-width="1.8" stroke-linecap="round"/>',
    large:'<path d="M-29 12V-5H-24V-16H-14V-8H-9V-21H-5V-27H5V-21H9V-8H14V-16H24V-5H29V12Z" fill="currentColor"/><path d="M-27-16L-19-25-11-16ZM11-16L19-25 27-16ZM-10-21L0-31 10-21Z" fill="currentColor"/><path d="M-29 6H29V12H-29Z" fill="#000" opacity=".1" stroke="none"/><path d="M-6 12V2a6 6 0 0 1 12 0v10Z" fill="#f7f0db"/><path d="M-19-5h3m32 0h3M-23 4h3m37 0h3M-5-17h2m6 0h2M-9-8H9" fill="none" stroke="#f7f0db" stroke-width="2" stroke-linecap="round"/><path d="M0-31V-39" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M0-39L12-36 0-32.5Z" fill="currentColor" stroke="#5f5a4b" stroke-width="1.1" stroke-linejoin="round"/>'
  };
  // Soft ground shadow keeps the flat seal readable over roads and hills.
  const cityShadows={large:[27,13.5,3.8],medium:[20,11,3],small:[15,10,2.5],pass:[13,9.5,2.2]};
  const cityShadowPath=size=>{const [rx,cy,ry]=cityShadows[size];return `M${-rx} ${cy}a${rx} ${ry} 0 1 0 ${rx*2} 0a${rx} ${ry} 0 1 0 ${-rx*2} 0`;};
  function render(){
    const highlighted=new Set(route.slice(1).map((id,i)=>[route[i],id].sort().join('|')));
    const neighbors=new Set(selected?W.neighbors(selected).map(c=>c.id):[]);
    svg.innerHTML=`<defs><radialGradient id="atlas-city-glow"><stop offset="0" stop-color="#fbf6e7" stop-opacity=".8"/><stop offset=".58" stop-color="#f7efd9" stop-opacity=".4"/><stop offset="1" stop-color="#f7efd9" stop-opacity="0"/></radialGradient><radialGradient id="atlas-city-shadow"><stop offset="0" stop-color="#4f4836" stop-opacity=".16"/><stop offset=".62" stop-color="#4f4836" stop-opacity=".1"/><stop offset="1" stop-color="#4f4836" stop-opacity="0"/></radialGradient>${Object.entries(castlePaths).map(([size,paths])=>`<g id="atlas-castle-${size}">${paths}</g>`).join('')}</defs>${A.renderBase('atlas')}
    <g class="atlas-road-layer">${W.roads.map(([a,b])=>{const active=highlighted.has([a,b].sort().join('|'));return `<path class="atlas-road ${active?'route-active':''}" d="${A.roadPath(a,b)}"/>`;}).join('')}</g>
    
    <g>${W.sites.map(original=>{const c=A.byId[original.id];return `<g class="atlas-city size-${c.size} ${selected===c.id?'is-selected':''} ${neighbors.has(c.id)?'is-neighbor':''} ${origin===c.id?'is-origin':''}" data-world-city="${c.id}" role="button" tabindex="0" aria-label="${c.name}，${W.regions[c.region].name}，${W.sizes[c.size].label}" transform="translate(${c.x} ${c.y})" style="color:${W.regions[c.region].color}"><title>${c.name} · ${W.regions[c.region].name} · ${W.sizes[c.size].label}</title><circle class="atlas-city-glow" r="${Math.round(W.sizes[c.size].radius*1.5)}"/><path class="atlas-city-shadow" d="${cityShadowPath(c.size)}"/><circle class="atlas-halo" r="${W.sizes[c.size].radius}"/><circle r="18" fill="transparent" pointer-events="all"/>${A.renderSite(c)}<text style="font-size:${c.labelFont}px" x="${c.labelX??0}" y="${c.labelY??W.sizes[c.size].labelY}" text-anchor="${c.labelAnchor??'middle'}">${c.name}</text></g>`;}).join('')}</g>`;
    applyView();renderLayers();
  }
  function cameraSize(){
    const box=svg.getBoundingClientRect(),aspect=box.width>0&&box.height>0?box.width/box.height:bounds.w/bounds.h;
    return {box,aspect,fit:Math.max(bounds.w,bounds.h*aspect),cover:Math.min(bounds.w,bounds.h*aspect)};
  }
  function applyView(camera=null,panOnly=false){
    camera=camera||cameraSize();lastCamera=camera;
    const {box,aspect,fit,cover}=camera;
    const center={x:view.x+view.w/2,y:view.y+view.h/2};
    if(viewMode!=='custom'){
      view.w=viewMode==='cover'?cover:fit;
      center.x=bounds.x+bounds.w/2;center.y=bounds.y+bounds.h/2;
    }else if(viewAspect&&aspect!==viewAspect){
      view.w*=aspect/viewAspect;
    }
    view.w=Math.max(420,Math.min(fit,view.w));view.h=view.w/aspect;viewAspect=aspect;
    view.x=view.w>=bounds.w?bounds.x+(bounds.w-view.w)/2:Math.max(bounds.x,Math.min(bounds.x+bounds.w-view.w,center.x-view.w/2));
    view.y=view.h>=bounds.h?bounds.y+(bounds.h-view.h)/2:Math.max(bounds.y,Math.min(bounds.y+bounds.h-view.h,center.y-view.h/2));
    svg.setAttribute('viewBox',`${view.x} ${view.y} ${view.w} ${view.h}`);
    if(panOnly)return;
    const scale=box.width/view.w||1;
    svg.style.setProperty('--atlas-city-font',`${Math.max(18,Math.min(29,12/scale))}px`);
    $('atlas-zoom-label').textContent=Math.round(fit/view.w*100)+'%';
    $('atlas-zoom-in').disabled=view.w<=420;$('atlas-zoom-out').disabled=view.w>=fit;
  }
  function zoom(factor,point={x:view.x+view.w/2,y:view.y+view.h/2}){
    const {aspect,fit}=cameraSize(),w=Math.max(420,Math.min(fit,view.w*factor)),ratio=w/view.w;
    viewMode='custom';
    view={x:point.x-(point.x-view.x)*ratio,y:point.y-(point.y-view.y)*ratio,w,h:w/aspect};applyView();
  }
  function position(e){const matrix=svg.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):{x:view.x,y:view.y};}
  function selectCity(id,focus=false){
    if(!W.byId[id])return;selected=id;const c=A.byId[id];route=origin?W.route(origin,id)||[]:[];
    if(focus){viewMode='custom';view.w=750;view.h=view.w/cameraSize().aspect;view.x=c.x-view.w/2;view.y=c.y-view.h/2;}
    render();renderDetails();renderList();
  }
  function renderDetails(){
    if(!selected){$('atlas-detail').innerHTML='<div class="atlas-empty-detail"><span>山河尽在眼前</span><p>选择一座城池或关口，查看耐久与相邻道路。也可以选择起点，预览两城之间的路线。</p></div>';return;}
    const c=W.byId[selected],r=W.regions[c.region];
    $('atlas-detail').innerHTML=`<div class="atlas-city-title"><h3>${c.name}</h3><span style="color:${r.color}">${r.name} · ${W.sizes[c.size].label}</span></div><div class="atlas-city-stats"><span>城防耐久<b>${c.maxDurability}</b></span><span>满耐久减伤<b>${Math.round(c.defense*100)}%</b></span><span>常态征兵<b>${c.kind==='pass'?'不征兵':(c.rate*GameEngine.CONFIG.recruitmentPace*GameEngine.CONFIG.cityProductionPace).toFixed(2)+' 人/秒'}</b></span><span>每分钟征兵<b>${Math.round(c.rate*GameEngine.CONFIG.recruitmentPace*GameEngine.CONFIG.cityProductionPace*60)} 人</b></span><span>基础产粮<b>${c.kind==='pass'?'不产粮':(c.grainRate*GameEngine.CONFIG.cityProductionPace).toFixed(2)+' 粮/秒'}</b></span><span>基础税收<b>${(c.moneyRate*GameEngine.CONFIG.moneyProductionPace).toFixed(2)} 钱/秒</b></span><span>富裕系数<b>${c.kind==='pass'?'不征税':'×'+c.wealthFactor.toFixed(2)}</b></span><span>满政治产粮<b>${(c.grainRate*GameEngine.CONFIG.cityProductionPace*1.5).toFixed(2)} 粮/秒</b></span></div><p class="atlas-balance-note">${escape(c.balanceNote)}</p><p class="atlas-balance-note">粮草：${escape(c.grainNote)}（游戏平衡设定）</p><p class="atlas-balance-note">税收：${escape(c.moneyNote)}（游戏平衡设定）</p><p class="atlas-detail-label">相邻据点 · ${W.neighbors(c.id).length}</p><div class="atlas-neighbors">${W.neighbors(c.id).map(n=>`<button data-locate-city="${n.id}">${n.name}<small>${W.travel(c.id,n.id).terrain}${W.travel(c.id,n.id).crossing?' · '+W.travel(c.id,n.id).waterLabel+'（'+W.travel(c.id,n.id).river+'）':''}</small></button>`).join('')}</div><button id="atlas-set-origin">${origin===c.id?'已设为起点':'从这里预览路线'}</button>${origin?`<div class="atlas-route-note"><b>${W.byId[origin].name} → ${c.name}</b><p>${route.length>1?route.map(id=>W.byId[id].name).join(' → ')+`（行军约${Math.ceil(route.slice(1).reduce((sum,id,i)=>sum+GameEngine.travelTime(route[i],id),0))}游戏秒，不计战斗）`:'再选择另一座城池，查看道路路线。'}</p><button id="atlas-clear-route">清除路线</button></div>`:''}`;
    $('atlas-set-origin').onclick=()=>{origin=c.id;selectCity(c.id);};
    if(origin)$('atlas-clear-route').onclick=()=>{origin=null;route=[];render();renderDetails();};
  }
  function renderList(){
    const query=$('atlas-search').value.trim().normalize('NFKC').toLowerCase(),region=$('atlas-region').value;
    const list=W.sites.filter(c=>(!region||c.region===region)&&(!query||c.name.includes(query)||c.id.toLowerCase().includes(query)||(query==='关口'&&c.kind==='pass')||W.regions[c.region].name.includes(query)||(c.id==='wan'&&query==='宛城')||W.neighbors(c.id).some(n=>{const road=W.travel(c.id,n.id);return [road.terrain,road.river,road.waterLabel].some(value=>value&&value.includes(query));})));
    $('atlas-count').textContent=`${list.length} / ${W.sites.length}`;
    $('atlas-city-list').innerHTML=list.map(c=>`<button data-locate-city="${c.id}" title="${W.regions[c.region].name} · ${W.sizes[c.size].label}" aria-pressed="${selected===c.id}"><span>${escape(c.name)}</span><small>${W.sizes[c.size].label}</small></button>`).join('')||'<p class="muted">没有找到城池，请调整搜索或区域。</p>';
  }
  function renderLayers(){for(const [id,layer] of [['atlas-roads','road'],['atlas-terrain','terrain'],['atlas-regions','region']])svg.classList.toggle('hide-'+layer,!$(id).checked);}
  $('atlas-region').insertAdjacentHTML('beforeend',Object.entries(W.regions).map(([id,r])=>`<option value="${id}">${r.name}</option>`).join(''));
  $('atlas-size-legend').innerHTML=Object.entries(W.sizes).map(([size,info])=>`<span><svg viewBox="${size==='large'?'-34 -42 68 58':'-34 -34 68 55'}" aria-hidden="true">${castlePaths[size]}</svg>${info.label}<small>${W.sites.filter(c=>c.size===size).length}</small></span>`).join('');
  $('open-atlas').onclick=()=>{$('atlas-screen').hidden=false;document.body.classList.add('at-atlas');render();renderDetails();renderList();$('close-atlas').focus();};
  function close(){flushDrag();drag=null;$('atlas-screen').hidden=true;document.body.classList.remove('at-atlas');$('open-atlas').focus();}
  $('close-atlas').onclick=close;
  $('atlas-search').oninput=renderList;$('atlas-region').onchange=renderList;
  $('atlas-screen').addEventListener('click',e=>{const button=e.target.closest('[data-locate-city]');if(button)selectCity(button.dataset.locateCity,true);});
  function flushDrag(){if(dragFrame!==null){cancelAnimationFrame(dragFrame);dragFrame=null;if(drag)applyView(drag.camera,true);}}
  svg.onpointerdown=e=>{if(e.button!==0)return;moved=false;const camera=lastCamera||cameraSize();drag={id:e.pointerId,city:e.target.closest('[data-world-city]')?.dataset.worldCity,clientX:e.clientX,clientY:e.clientY,x:view.x,y:view.y,w:view.w,h:view.h,camera};svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;if(Math.hypot(dx,dy)>5)moved=true;if(!moved)return;viewMode='custom';view.x=drag.x-dx*drag.w/drag.camera.box.width;view.y=drag.y-dy*drag.h/drag.camera.box.height;if(dragFrame===null)dragFrame=requestAnimationFrame(()=>{dragFrame=null;if(drag)applyView(drag.camera,true);});};
  svg.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const city=drag.city;flushDrag();if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);drag=null;if(!moved&&city)selectCity(city);};
  svg.onpointercancel=()=>{flushDrag();drag=null;moved=false;};
  svg.addEventListener('wheel',e=>{e.preventDefault();flushDrag();zoom(e.deltaY>0?1.02:1/1.02,position(e));},{passive:false});
  svg.onkeydown=e=>{const city=e.target.closest('[data-world-city]');if(city&&(e.key==='Enter'||e.key===' ')){e.preventDefault();selectCity(city.dataset.worldCity);svg.querySelector(`[data-world-city="${city.dataset.worldCity}"]`).focus();return;}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(directions[e.key]){e.preventDefault();viewMode='custom';view.x+=directions[e.key][0]*view.w*.1;view.y+=directions[e.key][1]*view.h*.1;applyView();}};
  $('atlas-screen').addEventListener('keydown',e=>{
    if($('atlas-screen').hidden||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable)return;
    const direction={KeyW:[0,-1],KeyA:[-1,0],KeyS:[0,1],KeyD:[1,0]}[e.code]||{w:[0,-1],a:[-1,0],s:[0,1],d:[1,0]}[e.key?.toLowerCase()];
    if(direction){e.preventDefault();viewMode='custom';view.x+=direction[0]*view.w*.06;view.y+=direction[1]*view.h*.06;applyView();}
  });
  $('atlas-zoom-in').onclick=()=>zoom(1/1.1);$('atlas-zoom-out').onclick=()=>zoom(1.1);
  $('atlas-reset').onclick=()=>{viewMode='fit';applyView();};
  for(const id of ['atlas-roads','atlas-terrain','atlas-regions'])$(id).onchange=renderLayers;
  window.addEventListener('resize',()=>{if(!$('atlas-screen').hidden){flushDrag();applyView();}});
})();
