(function(){
  'use strict';
  const $=id=>document.getElementById(id),keys=['command','might','intelligence','politics'],labels=['统率','武力','智力','政治'];
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const searchText=value=>String(value??'').normalize('NFKC').toLowerCase();
  const forms=new Map((globalThis.GameEngine?.fieldDuel?.specialHeroes??[]).map(hero=>[hero.id,hero]));
  const libraryHeroes=[...HeroCatalogue.heroes,...forms.values()];
  const libraryHero=id=>forms.get(id)??HeroCatalogue.byId[id];
  const fullScenarioProfiles=new Set(['s_jiangwei',...forms.keys()]);
  function skills(h){
    const registry=globalThis.SkillCatalogue?.registry;
    const zhonghui=globalThis.SkillCatalogue?.jiufaZhonghui;
    if(forms.has(h.id)&&h.id===zhonghui?.duelId)return [zhonghui.active,zhonghui.passive].map(id=>registry.byId[id]);
    const live=(registry?.bindings[h.id]??[]).map(id=>registry.byId[id]);
    const reference=HeroLibraryData.skills[h.id]??(live.length?live:[{name:'',description:''},{name:'',description:''}]);
    const byName=new Map(live.map(skill=>[skill.name,skill]));
    return reference.map(slot=>byName.get(slot.name)??slot);
  }
  const skillNames=h=>skills(h).map(s=>s.name);
  $('hero-library-top').onclick=()=>{$('hero-library-screen').scrollTop=0;};
  $('equipment-library-top').onclick=()=>{$('equipment-library-screen').scrollTop=0;};
  $('equipment-library-fantasy').onclick=()=>{
    const screen=$('equipment-library-screen'),heading=$('equipment-library-rows').querySelector('.equipment-group');
    if(heading)screen.scrollTop+=heading.getBoundingClientRect().top-screen.getBoundingClientRect().top;
  };
  const scenarioHeroes=['s_jiangwei','sima','wangping','liaohua','dengai',...forms.keys()];
  let scenarioOpener=null;
  function renderScenarioHeroes(heroId){
    $('library-scenarios-content').innerHTML=scenarioHeroes.filter(id=>!heroId||id===heroId).map(id=>{
      const hero=libraryHero(id);if(!hero)return '';
      const entries=skills(hero).map(skill=>{
        const text=skill.description||'';
        const start=text.indexOf('九伐中原');
        const description=fullScenarioProfiles.has(id)?text:start<0?'':text.slice(start);
        return description?`<section><h4>${escape(skill.name)}</h4><p>${escape(description)}</p></section>`:'';
      }).filter(Boolean);
      return entries.length?`<article class="scenario-hero"><h3>${escape(hero.name)}</h3>${entries.join('')}</article>`:'';
    }).join('');
  }
  function openScenarios(opener,heroId){scenarioOpener=opener;renderScenarioHeroes(heroId);$('library-scenarios-dialog').showModal();}
  $('library-scenarios-open').onclick=()=>openScenarios($('library-scenarios-open'));
  $('library-scenarios-close').onclick=()=>$('library-scenarios-dialog').close();
  $('library-scenarios-dialog').addEventListener('close',()=>scenarioOpener?.focus());
  const equipmentCategories=['weapon','mount','treasure'];
  let equipmentCategory='weapon';
  function renderEquipment(){
    const items=globalThis.EquipmentData?.items??[],query=searchText($('equipment-library-search').value.trim());
    const equipmentSkills=item=>[...(item.skills??[]),...(item.enhancements??[]).map(e=>e.skillId)].map(id=>globalThis.SkillCatalogue?.registry?.byId[id]?.name??id);
    const rows=items.filter(item=>query?[item.name,item.id,item.description,...equipmentSkills(item)].some(value=>searchText(value).includes(query)):item.slot===equipmentCategory),fantasy=new Set(globalThis.EquipmentData?.fantasyIds??[]);
    for(const category of equipmentCategories)$('equipment-category-'+category).setAttribute('aria-pressed',String(category===equipmentCategory));
    $('equipment-library-count').textContent=`${rows.length} / ${items.length} 件`;
    let fantasyHeading=false;
    $('equipment-library-rows').innerHTML=rows.map(item=>{
      const heading=fantasy.has(item.id)&&!fantasyHeading?(fantasyHeading=true,'<tr class="equipment-group"><th colspan="7" scope="colgroup">神话与幻想</th></tr>'):'';
      const names=(item.skills??[]).map(id=>globalThis.SkillCatalogue?.registry?.byId[id]?.name??id);
      const enhanced=(item.enhancements??[]).map(e=>`增强${globalThis.SkillCatalogue?.registry?.byId[e.skillId]?.name??e.skillId}`);
      const special=[item.description,...names,...enhanced].filter(Boolean).join('、')||'—';
      const slot={weapon:'兵器',mount:'坐骑',treasure:'宝物'}[item.slot]??'—';
      return `${heading}<tr><th scope="row">${escape(item.name||item.id)}</th><td>${escape(slot)}</td>${keys.map(key=>{const v=item.attributes===undefined?undefined:(item.attributes[key]??0);return `<td>${v===undefined?'—':(v>0?'+':'')+escape(v)}</td>`;}).join('')}<td class="skill-name">${escape(special)}</td></tr>`;
    }).join('');
    $('equipment-library-fantasy').disabled=!fantasyHeading;
    $('equipment-library-fantasy').title=fantasyHeading?'直达神话与幻想':'当前结果没有神话装备';
    $('equipment-library-empty').hidden=rows.length>0;
    $('equipment-library-empty').textContent=items.length?'没有找到符合条件的装备。':'暂无装备。';
  }
  function closeEquipment(){
    $('equipment-library-screen').hidden=true;$('home-screen').hidden=false;$('open-equipment-library').focus();
  }
  $('open-equipment-library').onclick=()=>{$('home-screen').hidden=true;$('equipment-library-screen').hidden=false;renderEquipment();$('equipment-library-back').focus();};
  $('equipment-library-back').onclick=closeEquipment;
  $('equipment-library-search').oninput=renderEquipment;
  for(const category of equipmentCategories)$('equipment-category-'+category).onclick=()=>{equipmentCategory=category;$('equipment-library-search').value='';renderEquipment();};
  $('equipment-library-screen').addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeEquipment();}});
  const factions=['all','wei','shu','wu','qun'];
  const factionByRuler=new Map([
    ...['曹操','曹丕','曹叡','曹芳','司马懿','司马师','司马昭'].map(name=>[name,'wei']),
    ...['刘备','刘禅'].map(name=>[name,'shu']),
    ...['孙坚','孙策','孙权','孙亮','孙休','孙皓'].map(name=>[name,'wu'])
  ]);
  // Library categories are stable across campaigns. These entries fill roster gaps
  // or keep a representative allegiance for officers with several assignments.
  const factionOverrides=Object.freeze({
    chengong:'qun', liuzhang:'qun', yujin:'wei', yanghu:'wei', pangtong:'shu', s_jiangwei:'shu'
  });
  const libraryFactions=new Map(libraryHeroes.map(hero=>{
    const appearance=HeroAppearances.byId[hero.id];
    const assignment=appearance?.timeline.findLast(point=>factionByRuler.has(point.assignment))?.assignment;
    const baseId=hero.id.startsWith('s_')?hero.id.slice(2):null;
    const baseAssignment=baseId&&HeroAppearances.byId[baseId]?.timeline.findLast(point=>factionByRuler.has(point.assignment))?.assignment;
    return [hero.id,factionOverrides[hero.id]??factionByRuler.get(assignment)??(baseId&&factionOverrides[baseId])??factionByRuler.get(baseAssignment)??'qun'];
  }));
  let selectedFaction='all',effectsOpener=null,detailCloseCallback=null;
  function render(){
    const query=searchText($('library-search').value.trim());
    const rows=libraryHeroes.filter(h=>
      (selectedFaction==='all'||libraryFactions.get(h.id)===selectedFaction)&&
      (!query||[h.name,h.id,...skills(h).flatMap(skill=>[skill.name,skill.description])].some(value=>searchText(value).includes(query)))
    );
    for(const faction of factions)$('library-faction-'+faction).setAttribute('aria-pressed',String(faction===selectedFaction));
    $('library-count').textContent=`${rows.length} / ${libraryHeroes.length} 条`;
    $('library-rows').innerHTML=rows.map(h=>`<tr data-hero-id="${escape(h.id)}"><th scope="row"><button type="button" data-hero-id="${escape(h.id)}" aria-haspopup="dialog">${escape(h.name)}</button></th>${keys.map(k=>`<td class="${h[k]>=90?'stat-high':''}">${h[k]}</td>`).join('')}${skillNames(h).map(name=>`<td class="skill-name">${escape(name)}</td>`).join('')}</tr>`).join('');
    $('library-empty').hidden=rows.length>0;
  }
  function openDetail(id,options={}){
    const h=libraryHero(id);if(!h)return;
    $('detail-name').textContent=h.name;
    const formId=options.libraryMode?[...forms.values()].find(form=>form.baseId===id)?.id:null;
    const scenarioId=formId??id;
    const scenarioButton=$('detail-scenarios-open');scenarioButton.hidden=!scenarioHeroes.includes(scenarioId);
    scenarioButton.onclick=scenarioButton.hidden?null:()=>openScenarios(scenarioButton,scenarioId);
    const stats=options.battleStats??h;
    $('detail-stats').innerHTML=keys.map((key,i)=>`<div><dt>${labels[i]}</dt><dd>${escape(stats[key])}</dd></div>`).join('');
    const battleHero=options.battleHero,equipmentSection=$('detail-equipment');
    equipmentSection.hidden=!battleHero;
    $('detail-equipment-slots').innerHTML=battleHero?equipmentCategories.map((slot,i)=>{
      const id=battleHero.equipment?.[slot],item=[...(globalThis.EquipmentData?.items??[]),...(globalThis.EquipmentData?.legacyItems??[])].find(entry=>entry.id===id&&entry.slot===slot);
      const bonus=item?keys.filter(key=>item.attributes?.[key]).map(key=>`${labels[keys.indexOf(key)]}${item.attributes[key]>0?'+':''}${item.attributes[key]}`).join(' · '):'';
      const description=item?.description?`<small>${escape(item.description)}</small>`:'';
      return `<div><dt>${['兵器','坐骑','宝物'][i]}</dt><dd>${escape(item?.name??(id?'未知装备':'未装备'))}</dd>${item?`<small>${escape(bonus||'无四维加成')}</small>`:''}${description}</div>`;
    }).join(''):'';
    const scenario=$('detail-scenario'),special=options.scenarioDetail;
    scenario.hidden=!special;
    scenario.innerHTML=special?`<header><h3 id="detail-scenario-title">九伐中原专属 · ${escape(special.name)}</h3><span>${escape(special.status)}</span></header>${special.lines.map(line=>`<p>${escape(line)}</p>`).join('')}`:'';
    $('detail-skills').innerHTML=skills(h).map((skill,i)=>{
      let description=skill.description||'暂无技能描述。';
      const scenarioStart=description.indexOf('九伐中原');
      if(options.libraryMode&&scenarioHeroes.includes(id)&&!fullScenarioProfiles.has(id)&&scenarioStart>=0)description=description.slice(0,scenarioStart).trim()+'（九伐中原专属机制请在「特殊剧本」中查看。）';
      return `<section class="detail-skill"><div class="skill-heading"><span>技能${i===0?'一':'二'}</span><h4>${escape(skill.name||'未配置')}</h4></div><div class="skill-description" aria-label="技能${i===0?'一':'二'}效果">${escape(description)}</div></section>`;
    }).join('');
    detailCloseCallback=typeof options.onClose==='function'?options.onClose:null;
    const transfer=$('detail-transfer');transfer.hidden=typeof options.onTransfer!=='function';
    transfer.onclick=transfer.hidden?null:()=>{options.onTransfer();$('hero-detail').close();};
    $('hero-detail').showModal();
  }
  function renderEffects(){
    const query=searchText($('library-effects-search').value.trim()),category=$('library-effects-filter').value;
    const berserk=globalThis.SkillEffects?.statusDefinitions?.berserk;
    const rows=HeroLibraryData.effects.map(e=>e.name==='狂暴'&&e.category==='状态效果'&&berserk?{...e,description:`受普通攻击伤害+${Math.round((berserk.normalDamageTaken-1)*100)}%，普通攻击增伤+${Math.round((berserk.normalDamageDealt-1)*100)}%`}:e).filter(e=>(!category||e.category===category)&&(!query||[e.name,e.category,e.description].some(value=>searchText(value).includes(query))));
    $('library-effects-count').textContent=`${rows.length} / ${HeroLibraryData.effects.length} 项`;
    $('library-effects-rows').innerHTML=rows.map(e=>`<tr><th scope="row">${escape(e.name)}</th><td>${escape(e.category)}</td><td>${escape(e.description)}</td></tr>`).join('');
    $('library-effects-empty').hidden=rows.length>0;
  }
  function openEffects(opener){
    effectsOpener=opener;renderEffects();$('library-effects-dialog').showModal();
  }
  $('library-effects-open').onclick=()=>openEffects($('library-effects-open'));
  $('detail-effects-open').onclick=()=>openEffects($('detail-effects-open'));
  $('library-effects-search').oninput=renderEffects;
  $('library-effects-filter').onchange=renderEffects;
  $('library-effects-close').onclick=()=>$('library-effects-dialog').close();
  $('library-effects-dialog').addEventListener('close',()=>effectsOpener?.focus());
  function closeLibrary(){
    if($('library-scenarios-dialog').open)$('library-scenarios-dialog').close();
    if($('library-effects-dialog').open)$('library-effects-dialog').close();
    if($('hero-detail').open)$('hero-detail').close();
    $('hero-library-screen').hidden=true;
    $('home-screen').hidden=false;
    $('open-hero-library').focus();
  }
  $('open-hero-library').onclick=()=>{
    $('home-screen').hidden=true;
    $('hero-library-screen').hidden=false;
    $('library-back').focus();
  };
  $('library-back').onclick=closeLibrary;
  $('hero-library-screen').addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!$('hero-detail').open&&!$('library-effects-dialog').open&&!$('library-scenarios-dialog').open){event.preventDefault();closeLibrary();}
  });
  $('library-search').oninput=render;
  for(const faction of factions)$('library-faction-'+faction).onclick=()=>{selectedFaction=faction;render();};
  $('library-rows').onclick=event=>{const row=event.target.closest('[data-hero-id]');if(row)openDetail(row.dataset.heroId,{libraryMode:true});};
  $('detail-close').onclick=()=>$('hero-detail').close();
  $('hero-detail').addEventListener('close',()=>{const callback=detailCloseCallback;detailCloseCallback=null;callback?.();});
  for(const id of ['hero-detail','library-effects-dialog','library-scenarios-dialog']){
    const dialog=$(id);
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog||!dialog.open)return;
      if(id==='hero-detail'&&($('library-effects-dialog').open||$('library-scenarios-dialog').open))return;
      const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
    });
  }
  render();
  globalThis.HeroDetailViewer=Object.freeze({open:openDetail,factionFor:id=>libraryFactions.get(id)??'qun'});
})();
