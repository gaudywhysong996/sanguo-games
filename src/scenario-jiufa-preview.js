// 九伐中原的剧本入口：只负责势力选择与进入战局，地图浏览仍由 scenario-jiufa-map.js 承担。
(function(){
  'use strict';
  const S=ScenarioJiufa,H=HeroCatalogue,$=id=>document.getElementById(id),esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const name=id=>S.byId[id]?.name||id;
  let selected='shu',recoverAvailable=false;
  function totals(id){
    const ids=S.factionSites[id]?.siteIds||[];
    return ids.reduce((sum,siteId)=>{const stock=S.initialResources[siteId]||{};return {troops:sum.troops+(stock.troops||0),grain:sum.grain+(stock.grain||0),money:sum.money+(stock.money||0)};},{troops:0,grain:0,money:0});
  }
  function select(id){
    const faction=S.factions.find(f=>f.id===id);if(!faction)return;
    selected=faction.id;
    $('scenario-jiufa-start').hidden=selected!=='shu';
    const recover=$('scenario-jiufa-recover');
    if(selected==='shu')recover.hidden=!(recoverAvailable&&!$('scenario-jiufa-entry-error').hidden);
    else{recoverAvailable ||= !recover.hidden;recover.hidden=true;}
    const sites=S.factionSites[faction.id],stock=totals(faction.id),leader=H.byId[faction.leaderId]?.name||faction.leaderId;
    $('scenario-jiufa-faction-title').textContent=`${faction.name}势力 · ${faction.heroIds.length}人`;
    $('scenario-jiufa-overview').innerHTML=`<div class="jiufa-entry-lead"><span>君主 <strong>${esc(leader)}</strong></span><span>都城 <strong>${esc(name(faction.capitalId))}</strong></span></div><div class="jiufa-entry-resources"><div><small>初始兵力</small><strong>${stock.troops.toLocaleString('zh-CN')}</strong></div><div><small>初始粮草</small><strong>${stock.grain.toLocaleString('zh-CN')}</strong></div><div><small>初始金钱</small><strong>${stock.money.toLocaleString('zh-CN')}</strong></div></div>`;
    $('scenario-jiufa-cities').textContent=`初始据点 · ${sites.cityIds.length}城${sites.passIds.length?` · ${sites.passIds.length}关`:''}${sites.placeIds.length?` · ${sites.placeIds.length}处小地名`:''}${sites.rearIds.length?` · ${sites.rearIds.length}后方城市`:''}`;
    $('scenario-jiufa-site-list').innerHTML=[['城池',sites.cityIds],['关口',sites.passIds],['小地名',sites.placeIds],['后方城市',sites.rearIds]].filter(([,ids])=>ids.length).map(([label,ids])=>`<p><b>${label}</b><span>${ids.map(id=>esc(name(id))).join('、')}</span></p>`).join('');
    $('scenario-jiufa-note').textContent=selected==='shu'?'战局与地图预览共用雍益形势图，进度独立保存。':'魏方仅供查看；选择蜀汉开局，或旁观全局。';
    $('scenario-jiufa-factions').innerHTML=S.factions.map(f=>{
      const own=S.factionSites[f.id];return `<button type="button" data-jiufa-faction="${esc(f.id)}" style="--faction-color:${f.color};--faction-ink:${f.ink}" aria-pressed="${f.id===faction.id}"><span>${esc(f.name)}</span><small>${own.cityIds.length}城${own.passIds.length?`＋${own.passIds.length}关`:''} · ${f.heroIds.length}人</small></button>`;
    }).join('');
  }
  $('scenario-jiufa-intro').textContent=S.introduction;
  $('scenario-jiufa-factions').onclick=event=>{const button=event.target.closest('[data-jiufa-faction]');if(button)select(button.dataset.jiufaFaction);};
  $('scenario-jiufa-start').onclick=()=>{if(selected==='shu')window.enterScenario253('shu');};
  $('scenario-jiufa-recover').onclick=()=>{if(selected==='shu')window.enterScenario253('shu',true);};
  $('scenario-jiufa-observe').onclick=()=>window.enterScenario253(null);
  $('play-jiufa').onclick=()=>$('scenario-jiufa-dialog').showModal();
  $('close-scenario-jiufa').onclick=()=>$('scenario-jiufa-dialog').close();
  $('scenario-jiufa-dialog').addEventListener('click',event=>{
    const dialog=$('scenario-jiufa-dialog');
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
  $('scenario-jiufa-dialog').addEventListener('close',()=>$('play-jiufa').focus());
  select(selected);
})();
