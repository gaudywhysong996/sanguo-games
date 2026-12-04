(function(){
  'use strict';
  const S=Scenario184,W=WorldMap,$=id=>document.getElementById(id),esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const factionInk=f=>f.name==='张角'?'#302c24':'#fff';
  let selectedFaction=null;
  const station=id=>W.byId[S.initialHeroCities[id]]?.name||'待配置';
  const total=h=>h.command+h.might+h.intelligence+h.politics;
  const rankedHeroes=f=>f.heroIds.map(id=>HeroCatalogue.byId[id]).sort((a,b)=>Number(b.name===f.name)-Number(a.name===f.name)||total(b)-total(a));
  const labels={unavailable:'未登场',undiscovered:'未发现',free:'在野',unconfigured:'未配置',dead:'已死亡'};
  function renderTerritories(selected){
    $('scenario-184-map').innerHTML=`<title>184年2月初始城市归属</title><rect width="1826" height="1804" fill="#eee9d7"/>`+
      W.roads.map(([a,b])=>{const x=W.byId[a],y=W.byId[b];return `<path d="M${x.x} ${x.y}L${y.x} ${y.y}" fill="none" stroke="#c7c0ac" stroke-width="3"/>`;}).join('')+
      W.sites.map(c=>{
        const owner=S.siteOwners[c.id],f=S.factions.find(f=>f.name===owner),active=owner===selected,r=c.kind==='pass'?13:22,labelY=c.kind==='pass'?37:55,labelSize=c.kind==='pass'?20:27;
        return `<g transform="translate(${c.x} ${c.y})"><title>${esc(c.name)} · ${esc(owner||'空据点')}</title>${active?`<circle r="${r+12}" fill="none" stroke="${f.color}" stroke-width="4"/>`:''}<circle r="${r}" fill="${f?f.color:'#fffdf5'}" stroke="#807863" stroke-width="3"/><text y="5" text-anchor="middle" font-size="${c.kind==='pass'?13:17}" fill="${f?factionInk(f):'#807863'}">${esc(owner?owner.slice(0,1):c.kind==='pass'?'关':'空')}</text><text y="${labelY}" text-anchor="middle" font-size="${labelSize}" fill="#302c24">${esc(c.name)}</text></g>`;
      }).join('');
  }
  function selectFaction(name){
    const faction=S.factions.find(f=>f.name===name);if(!faction)return;
    selectedFaction=faction;
    $('scenario-184-faction-title').textContent=`${name}势力 · ${faction.heroIds.length}人`;
    const p=HeroCatalogue.rulers[faction.leaderId];
    $('scenario-184-note').textContent=`君主 ${p.name} · 扩张 ${p.expansion} / 安民 ${p.welfare} / 冒险 ${p.risk} / 守约 ${p.honor}。武将按开局年月读取共用资料；初始武将与钱粮兵已配置，数值为演义氛围下的游戏折算。`;
    $('scenario-184-cities').textContent=`初始据点 · ${faction.cityIds.length}城${faction.passIds.length?`＋${faction.passIds.length}关`:''}：${faction.siteIds.map(id=>W.byId[id].name).join('、')}`;
    const resources=faction.siteIds.map(id=>({id,...S.initialResources[id]}));
    const totals=resources.reduce((sum,c)=>({troops:sum.troops+c.troops,grain:sum.grain+c.grain,money:sum.money+c.money}),{troops:0,grain:0,money:0});
    $('scenario-184-resources').innerHTML=`<summary><span>初始钱粮兵</span><strong>兵力 ${totals.troops} · 粮草 ${totals.grain} · 金钱 ${totals.money}</strong></summary><div class="yellow-detail-body"><p class="muted">${esc(S.resourceNotes[name])}</p><div class="yellow-resource-table"><table><thead><tr><th>据点</th><th>兵力</th><th>粮草</th><th>金钱</th></tr></thead><tbody>${resources.map(c=>`<tr><th scope="row">${esc(W.byId[c.id].name)}</th><td>${c.troops}</td><td>${c.grain}</td><td>${c.money}</td></tr>`).join('')}</tbody></table></div><small>30座空城和其余7处关口初始兵、粮、钱均为0；进入战局后按时间结算资源。</small></div>`;
    $('scenario-184-affinities').innerHTML=`<summary><span>外交关系</span><strong>查看七方好感与盟约</strong></summary><div class="yellow-detail-body"><p class="muted">0～100，50中立。分别显示双方态度；高好感不等于已结盟。</p><div class="yellow-resource-table"><table><thead><tr><th>势力</th><th>我方→对方</th><th>对方→我方</th><th>初始盟约</th></tr></thead><tbody>${S.factions.filter(f=>f.name!==name).map(f=>{
      const outward=S.diplomacy.initial.find(e=>e.from===name&&e.to===f.name).value;
      const inward=S.diplomacy.initial.find(e=>e.from===f.name&&e.to===name).value;
      const treaty=S.initialAlliances.find(e=>[e.from,e.to].includes(name)&&[e.from,e.to].includes(f.name));
      return `<tr title="${esc(S.affinityReason(name,f.name))}"><th scope="row">${esc(f.name)}</th><td>${outward}</td><td>${inward}</td><td>${treaty?`已结盟 · ${treaty.duration}秒（${treaty.duration/100}个月）`:'未结盟'}</td></tr>`;
    }).join('')}</tbody></table></div><small>以184年政治立场为依据的游戏设定；除张角外七家互相结盟10个月，马腾好感仍为中立。悬停行可看依据，完整说明见游戏机制。</small></div>`;
    renderTerritories(name);
    $('scenario-184-factions').innerHTML=S.factions.map(f=>`<button type="button" data-scenario-faction="${esc(f.name)}" style="--faction-color:${f.color};--faction-ink:${factionInk(f)}" aria-pressed="${f.name===name}"><span>${esc(f.name)}</span><small>${f.cityIds.length}城${f.passIds.length?`＋${f.passIds.length}关`:''} · ${f.heroIds.length}人</small></button>`).join('');
    $('scenario-184-roster').innerHTML=rankedHeroes(faction).slice(0,6).map(h=>`<article><strong>${esc(h.name)}</strong><small>驻城：${esc(station(h.id))}</small><span>统 ${h.command}　武 ${h.might}　智 ${h.intelligence}　政 ${h.politics}</span></article>`).join('');
    $('scenario-184-roster-open').textContent=`查看全部 ${faction.heroIds.length} 名武将 →`;
  }
  $('scenario-184-tech-open').onclick=()=>{if(selectedFaction)window.openTechnologyPreview(S,selectedFaction.name);};
  $('scenario-184-roster-open').onclick=()=>{
    if(!selectedFaction)return;
    $('scenario-184-roster-title').textContent=`${selectedFaction.name}势力 · 全部武将`;
    $('scenario-184-roster-all').innerHTML=rankedHeroes(selectedFaction).map(h=>`<tr><th scope="row">${esc(h.name)}</th><td>${esc(station(h.id))}</td><td>${h.command}</td><td>${h.might}</td><td>${h.intelligence}</td><td>${h.politics}</td></tr>`).join('');
    $('scenario-184-roster-dialog').showModal();
  };
  $('scenario-184-roster-close').onclick=()=>$('scenario-184-roster-dialog').close();
  $('scenario-184-roster-dialog').addEventListener('close',()=>{
    if($('scenario-184-dialog').open)$('scenario-184-roster-open').focus();
  });
  $('scenario-184-intro').textContent=S.introduction;
  const reserves=S.heroes.filter(h=>h.status!=='faction');
  $('scenario-184-reserve-summary').textContent=`其他人物设定 · ${reserves.length}人`;
  $('scenario-184-reserves').innerHTML=Object.entries(labels).map(([status,label])=>{
    const rows=reserves.filter(h=>h.status===status);if(!rows.length)return '';
    return `<section><h4>${label} · ${rows.length}人</h4><p>${rows.map(h=>`${esc(h.name)}${h.location?`（${esc(h.location)}）`:''}`).join('、')}</p></section>`;
  }).join('');
  $('scenario-184-factions').onclick=event=>{const button=event.target.closest('[data-scenario-faction]');if(button)selectFaction(button.dataset.scenarioFaction);};
  $('scenario-184-start').onclick=()=>{if(selectedFaction)window.enterScenario184(selectedFaction.name);};
  $('scenario-184-recover').onclick=()=>{if(selectedFaction)window.enterScenario184(selectedFaction.name,true);};
  $('scenario-184-observe').onclick=()=>window.enterScenario184(null);
  $('open-scenario-184').onclick=()=>$('scenario-184-dialog').showModal();
  $('close-scenario-184').onclick=()=>$('scenario-184-dialog').close();
  $('scenario-184-dialog').addEventListener('click',event=>{
    const dialog=$('scenario-184-dialog');
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  $('scenario-184-dialog').addEventListener('close',()=>{
    if($('scenario-184-roster-dialog').open)$('scenario-184-roster-dialog').close();
    $('open-scenario-184').focus();
  });
  selectFaction('张角');
})();
