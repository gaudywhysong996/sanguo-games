(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const duel=GameEngine.fieldDuel,heroes=[...duel.blankHeroes,...(duel.specialHeroes??[]),...HeroCatalogue.heroes];
  const specialById=new Map((duel.specialHeroes??[]).map(hero=>[hero.id,hero]));
  const officerIdentity=id=>specialById.get(id)?.baseId??id;
  const blanksById=new Map(duel.blankHeroes.map(hero=>[hero.id,hero]));
  const dialog=$('field-duel'),form=$('field-duel-form'),result=$('field-duel-result');
  const start=$('field-duel-start'),stop=$('field-duel-stop'),status=$('field-duel-status');
  const counts=[$('field-duel-count-a'),$('field-duel-count-b')],speed=$('field-duel-speed');
  const roadSelect=$('field-duel-road');
  const teamNames=['甲方','乙方'];
  const teamLabel=(faction,index)=>`${teamNames[faction]}第 ${index+1} 队`;
  const stackOptions=max=>Array.from({length:max+1},(_,n)=>`<option value="${n}">${n} 层</option>`).join('');
  const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const equipmentSlots=[['weapon','兵器'],['mount','坐骑'],['treasure','宝物']];
  function equipmentFields(role,label){
    return `<div data-duel-gear-role="${role}"><strong>${label}</strong><div class="duel-gear">${equipmentSlots.map(([slot,name])=>`<div><input type="hidden" data-duel-gear="${slot}" value=""><button class="duel-gear-slot" type="button" data-duel-gear-open="${slot}" aria-label="选择${label}${name}" aria-haspopup="dialog"><small>${name}</small><span>未装备</span></button></div>`).join('')}</div></div>`;
  }
  const gearDialog=$('duel-equipment-dialog'),gearTabs=$('duel-equipment-tabs'),gearSearch=$('duel-equipment-search'),gearList=$('duel-equipment-list');
  const gearById=new Map(EquipmentData.items.map(item=>[item.id,item])),fantasyGear=new Set(EquipmentData.fantasyIds);
  const statLabels={command:'统率',might:'武力',intelligence:'智力',politics:'政治'};
  const searchKey=value=>String(value??'').normalize('NFKC').toLowerCase();
  const heroFactions=[['all','全部'],['wei','魏'],['shu','蜀'],['wu','吴'],['qun','群'],['blank','白板']];
  const heroFaction=hero=>blanksById.has(hero.id)?'blank':(globalThis.HeroDetailViewer?.factionFor(officerIdentity(hero.id))??'qun');
  const gearStats=item=>Object.entries(statLabels).filter(([key])=>item.attributes?.[key]).map(([key,label])=>`${label}${item.attributes[key]>0?'+':''}${item.attributes[key]}`).join(' · ')||'无四维加成';
  const gearDescription=item=>[item.description,...(item.skills??[]).map(id=>globalThis.SkillCatalogue?.registry?.byId[id]?.name??id),...(item.enhancements??[]).map(e=>`增强${globalThis.SkillCatalogue?.registry?.byId[e.skillId]?.name??e.skillId}`)].filter(Boolean).join('、')||'暂无特殊效果。';
  let gearPicker=null;
  function gearGroup(){return gearPicker.side.querySelector(`[data-duel-gear-role="${gearPicker.role}"]`);}
  function gearInput(){return gearGroup().querySelector(`[data-duel-gear="${gearPicker.slot}"]`);}
  function refreshGearSlot(group,slot){const input=group.querySelector(`[data-duel-gear="${slot}"]`),button=group.querySelector(`[data-duel-gear-open="${slot}"]`),name=gearById.get(input.value)?.name??'未装备',label=equipmentSlots.find(([key])=>key===slot)[1];button.querySelector('span').textContent=name;button.setAttribute('aria-label',`${group.dataset.duelGearRole==='main'?'主将':'副将'}${label}：${name}，选择装备`);}
  function renderGearPicker(){
    const selected=gearInput().value,term=searchKey(gearSearch.value.trim()),slotName=equipmentSlots.find(([key])=>key===gearPicker.slot)[1];
    gearTabs.innerHTML=equipmentSlots.map(([key,label])=>`<button type="button" data-gear-tab="${key}" aria-pressed="${key===gearPicker.slot}">${label}</button>`).join('');
    $('duel-equipment-current').textContent=`当前${slotName}：${gearById.get(selected)?.name??'未装备'}`;
    $('duel-equipment-clear').disabled=!selected;
    const items=EquipmentData.items.filter(item=>item.slot===gearPicker.slot&&(!term||[item.name,item.id,gearDescription(item),gearStats(item)].some(text=>searchKey(text).includes(term))));
    const group=(title,rows)=>rows.length?`<section class="duel-equipment-section"><h3>${title}<span>${rows.length} 件</span></h3><div class="duel-equipment-grid">${rows.map(item=>`<button type="button" class="duel-equipment-item" data-gear-item="${esc(item.id)}" aria-pressed="${item.id===selected}"><span class="duel-equipment-item-head"><strong>${esc(item.name)}</strong>${item.id===selected?'<em>已装备</em>':''}</span><span class="duel-equipment-stats">${esc(gearStats(item))}</span><span class="duel-equipment-effect">${esc(gearDescription(item))}</span></button>`).join('')}</div></section>`:'';
    gearList.innerHTML=group('普通装备',items.filter(item=>!fantasyGear.has(item.id)))+group('神话与幻想',items.filter(item=>fantasyGear.has(item.id)))||'<p class="duel-equipment-empty">没有找到符合条件的装备。</p>';
  }
  function openGear(button){
    closePicker();const side=button.closest('.duel-side'),group=button.closest('[data-duel-gear-role]'),role=group.dataset.duelGearRole,officer=side.querySelector(`[data-duel-slot="${role}"]`);
    gearPicker={side,role,slot:button.dataset.duelGearOpen,opener:button};gearSearch.value='';
    $('duel-equipment-owner').textContent=`${teamLabel(Number(side.dataset.duelFaction),Number(side.dataset.duelTeam))} · ${role==='main'?'主将':'副将'} · ${officer.querySelector('strong').textContent}`;
    renderGearPicker();gearDialog.showModal();gearSearch.focus();
  }
  function selectGear(id){gearInput().value=id;refreshGearSlot(gearGroup(),gearPicker.slot);renderGearPicker();}
  gearTabs.addEventListener('click',event=>{const button=event.target.closest('[data-gear-tab]');if(!button||!gearPicker)return;gearPicker.slot=button.dataset.gearTab;gearSearch.value='';renderGearPicker();gearSearch.focus();});
  gearList.addEventListener('click',event=>{const button=event.target.closest('[data-gear-item]');if(button&&gearPicker&&gearById.get(button.dataset.gearItem)?.slot===gearPicker.slot){selectGear(button.dataset.gearItem);gearList.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}});
  gearSearch.addEventListener('input',event=>{if(gearPicker&&!event.isComposing)renderGearPicker();});
  gearSearch.addEventListener('compositionend',()=>{if(gearPicker)renderGearPicker();});
  $('duel-equipment-clear').addEventListener('click',()=>{if(gearPicker)selectGear('');});
  $('duel-equipment-close').addEventListener('click',()=>gearDialog.close());
  gearDialog.addEventListener('close',()=>{const opener=gearPicker?.opener;gearPicker=null;opener?.focus();});
  let timer=null,opener=null,initialized=false,picker=null,activeTeam=0;
  const customSelects=[];
  function closeSelects(except=null){for(const entry of customSelects)if(entry.details!==except)entry.details.open=false;}
  function syncSelect(entry){
    const {select,summary,options,details}=entry,chosen=select.selectedOptions[0];
    summary.querySelector('span').textContent=chosen?.textContent??'';
    summary.setAttribute('aria-label',`${entry.label}：${chosen?.textContent??''}`);
    for(const option of options)option.setAttribute('aria-pressed',String(option.dataset.duelOption===select.value));
    const disabled=select.matches(':disabled');summary.setAttribute('aria-disabled',String(disabled));summary.tabIndex=disabled?-1:0;
    if(disabled)details.open=false;
  }
  function syncSelects(){for(const entry of customSelects)syncSelect(entry);}
  function setupSelect(select){
    const parent=select.parentElement,label=[...parent.childNodes].filter(node=>node.nodeType===3).map(node=>node.textContent.trim()).join(' ').trim()||'选择';
    const details=document.createElement('details');details.className='duel-select';
    const summary=document.createElement('summary');summary.className='duel-select-value';summary.setAttribute('aria-haspopup','true');summary.append(document.createElement('span'));
    const menu=document.createElement('div');menu.className='duel-select-menu';menu.setAttribute('role','group');menu.setAttribute('aria-label',label);
    const options=[...select.options].map(source=>{const button=document.createElement('button');button.type='button';button.className='duel-select-option';button.dataset.duelOption=source.value;button.textContent=source.textContent;button.disabled=source.disabled;menu.append(button);return button;});
    details.append(summary,menu);select.insertAdjacentElement('afterend',details);select.hidden=true;
    const entry={select,details,summary,options,label};customSelects.push(entry);select.addEventListener('change',()=>syncSelect(entry));syncSelect(entry);
  }

  function renderSetup(){
    const roadTypes=[['plain','平原'],['hills','丘陵'],['mountain','山路'],['gorge','险峻山道'],['river','河流'],['greatRiver','大河']];
    const representatives=new Map();
    for(const road of duel.roads().filter(road=>road.mapId==='world')){
      const profile=WorldMap.travel(road.from,road.to),type=profile.waterType||profile.terrainId;
      if(!representatives.has(type)||road.id===duel.defaultRoad)representatives.set(type,road);
    }
    roadSelect.innerHTML=roadTypes.filter(([type])=>representatives.has(type)).map(([type,label])=>`<option value="${esc(representatives.get(type).id)}">${label}</option>`).join('');
    roadSelect.value=duel.defaultRoad;
    const options=Array.from({length:duel.teamLimit},(_,i)=>`<option value="${i+1}">${i+1} 队</option>`).join('');
    for(const count of counts)count.innerHTML=options;
    const makeCard=(faction,index)=>`<fieldset class="duel-side" data-duel-faction="${faction}" data-duel-team="${index}">
      <legend>${teamLabel(faction,index)}</legend>
      <div class="duel-officers">${[['main','主将'],['deputy','副将']].map(([role,label])=>`<button class="duel-officer" type="button" data-duel-slot="${role}" aria-expanded="false"><small>${label}</small><strong>选择${label}</strong></button>`).join('')}</div>
      <div class="duel-picker" data-duel-picker hidden><input type="search" data-duel-search aria-label="搜索武将姓名" placeholder="输入姓名，点击结果选将" autocomplete="off"><div class="duel-hero-filters" role="group" aria-label="武将分类">${heroFactions.map(([id,label])=>`<button type="button" data-duel-hero-faction="${id}" aria-pressed="${id==='all'}">${label}</button>`).join('')}</div><div class="duel-pick-results" data-duel-matches></div></div>
      <label>总兵力<input type="number" data-duel-troops min="1" max="${duel.troopLimit}" step="1" value="400"></label>
      <label data-duel-valley hidden>姜维开战「伐」层数<select>${stackOptions(duel.valleyMax)}</select></label>
      <label data-duel-ren hidden>司马懿开战「忍」层数<select>${stackOptions(duel.renMax)}</select></label>
      <label data-duel-reserve hidden>邓艾开战「储」层数<select>${stackOptions(duel.reserveMax)}</select></label>
      <details class="duel-gear-panel"><summary class="duel-gear-heading"><strong>装备配置</strong><span>选择装备可查看效果</span></summary>${equipmentFields('main','主将')}${equipmentFields('deputy','副将')}</details>
      <details><summary>编成 <span data-duel-mix></span></summary><div class="duel-units">
        ${duel.units.map(unit=>`<label>${esc(unit.name)}<input type="number" data-duel-unit="${unit.id}" min="0" step="1" value="0"></label>`).join('')}
      </div></details>
    </fieldset>`;
    $('field-duel-sides').innerHTML=`<nav class="duel-team-tabs" aria-label="队伍选择">${Array.from({length:duel.teamLimit},(_,i)=>`<button type="button" data-duel-team-tab="${i}" aria-pressed="${i===0}">第 ${i+1} 队</button>`).join('')}</nav>`+teamNames.map((_,faction)=>`<div class="duel-team-column" data-duel-faction="${faction}">${Array.from({length:duel.teamLimit},(_,i)=>makeCard(faction,i)).join('')}<div class="duel-team-empty" data-duel-empty="${faction}" hidden>该方未配置此队</div></div>`).join('');
    for(const side of allSides()){
      setOfficer(side.querySelector('[data-duel-slot="main"]'),side.dataset.duelTeam==='0'?['zhao','xia'][Number(side.dataset.duelFaction)]:undefined);
      setOfficer(side.querySelector('[data-duel-slot="deputy"]'));
      updateMix(side);
    }
    updateScale();
    for(const select of form.querySelectorAll('select'))setupSelect(select);
  }
  function allSides(){return [...form.querySelectorAll('.duel-side')];}
  function sides(){return allSides().filter(side=>!side.hidden);}
  function updateTeamPage(){
    const total=Math.max(...counts.map(count=>Number(count.value)||1));
    activeTeam=Math.min(activeTeam,total-1);
    for(const side of allSides())side.classList?.toggle('duel-team-inactive',Number(side.dataset.duelTeam)!==activeTeam);
    for(const tab of form.querySelectorAll('[data-duel-team-tab]')){const index=Number(tab.dataset.duelTeamTab);tab.hidden=index>=total;tab.setAttribute('aria-pressed',String(index===activeTeam));}
    for(const empty of form.querySelectorAll('[data-duel-empty]'))empty.hidden=activeTeam<Number(counts[Number(empty.dataset.duelEmpty)].value);
  }
  function updateScale(){
    closePicker();
    for(const side of allSides())side.hidden=Number(side.dataset.duelTeam)>=Number(counts[Number(side.dataset.duelFaction)].value);
    updateTeamPage();
    const taken=new Set();
    let cleared=false;
    for(const side of sides())for(const slot of side.querySelectorAll('[data-duel-slot]')){
      const id=slot.dataset.hero;
      if(!id||blanksById.has(id))continue;
      if(taken.has(officerIdentity(id))){setOfficer(slot);cleared=true;}
      else taken.add(officerIdentity(id));
    }
    if(cleared)status.textContent='已清除重复上场的武将，请重新选择。';
  }
  function setOfficer(button,id){
    const changed=button.dataset.hero!==(id||'');
    button.dataset.hero=id||'';
    const hero=blanksById.get(id)??specialById.get(id)??HeroCatalogue.byId[id];
    button.querySelector('strong').textContent=hero?.name||(button.dataset.duelSlot==='main'?'选择主将':'不带副将');
    const side=button.closest('.duel-side');
    const gear=side.querySelector(`[data-duel-gear-role="${button.dataset.duelSlot}"]`);
    if(gear){gear.hidden=!id;if(changed)for(const input of gear.querySelectorAll('[data-duel-gear]')){input.value='';refreshGearSlot(gear,input.dataset.duelGear);}}
    side.querySelector('[data-duel-valley]').hidden=![...side.querySelectorAll('[data-duel-slot]')].some(slot=>slot.dataset.hero===duel.valleyHero);
    side.querySelector('[data-duel-ren]').hidden=side.querySelector('[data-duel-slot="main"]').dataset.hero!==duel.renHero;
    side.querySelector('[data-duel-reserve]').hidden=side.querySelector('[data-duel-slot="main"]').dataset.hero!==duel.reserveHero;
  }
  function showMatches(){
    const {button,box}=picker;
    const term=box.querySelector('[data-duel-search]').value.trim().toLowerCase();
    const taken=new Set(sides().flatMap(side=>[...side.querySelectorAll('[data-duel-slot]')]).filter(slot=>slot!==button).map(slot=>officerIdentity(slot.dataset.hero)));
    const matches=heroes.filter(h=>(picker.faction==='all'||heroFaction(h)===picker.faction)&&(blanksById.has(h.id)||!taken.has(officerIdentity(h.id)))&&(h.name.toLowerCase().includes(term)||h.id.toLowerCase().includes(term)));
    if(term)matches.sort((a,b)=>Number(b.name===term)-Number(a.name===term)||Number(b.name.startsWith(term))-Number(a.name.startsWith(term)));
    const clear=button.dataset.duelSlot==='deputy'?'<button type="button" data-duel-pick="">不带副将</button>':'';
    for(const tab of box.querySelectorAll('[data-duel-hero-faction]'))tab.setAttribute('aria-pressed',String(tab.dataset.duelHeroFaction===picker.faction));
    box.querySelector('[data-duel-matches]').innerHTML=clear+(matches.length?matches.map(h=>`<button type="button" data-duel-pick="${h.id}"><strong>${esc(h.name)}</strong><small>${blanksById.has(h.id)?`四维 ${h.command} · 无技能`:`统 ${h.command} · 武 ${h.might}`}</small></button>`).join(''):'<p>没有可选武将，试试其他分类或名字。</p>');
  }
  function closePicker(restoreFocus=false){
    if(!picker)return;
    picker.box.hidden=true;
    picker.button.setAttribute('aria-expanded','false');
    if(restoreFocus)picker.button.focus();
    picker=null;
  }
  function openPicker(button){
    if(picker?.button===button){closePicker(true);return;}
    closePicker();
    const box=button.closest('.duel-side').querySelector('[data-duel-picker]');
    picker={button,box,faction:'all'};
    box.hidden=false;
    button.setAttribute('aria-expanded','true');
    const input=box.querySelector('[data-duel-search]');
    input.value='';
    showMatches();
    input.focus();
  }
  function readSide(side){
    const stacks=selector=>{const field=side.querySelector(selector);return field.hidden?undefined:Number(field.querySelector('select').value);};
    const equipment={};
    for(const role of ['main','deputy']){
      const group=side.querySelector(`[data-duel-gear-role="${role}"]`);
      if(!group.hidden){const values=Object.fromEntries([...group.querySelectorAll('[data-duel-gear]')].filter(select=>select.value).map(select=>[select.dataset.duelGear,select.value]));if(Object.keys(values).length)equipment[role]=values;}
    }
    return {side:Number(side.dataset.duelFaction),team:Number(side.dataset.duelTeam),valleys:stacks('[data-duel-valley]'),ren:stacks('[data-duel-ren]'),reserve:stacks('[data-duel-reserve]'),
      hero:side.querySelector('[data-duel-slot="main"]').dataset.hero,deputy:side.querySelector('[data-duel-slot="deputy"]').dataset.hero||null,
      equipment,
      troops:side.querySelector('[data-duel-troops]').valueAsNumber,
      composition:Object.fromEntries([...side.querySelectorAll('[data-duel-unit]')].map(input=>[input.dataset.duelUnit,input.value===''?0:input.valueAsNumber]))};
  }
  function updateMix(side){
    const {troops,composition}=readSide(side);
    const special=Object.values(composition).reduce((a,b)=>a+b,0),line=side.querySelector('[data-duel-mix]');
    line.textContent=!Number.isFinite(troops-special)?'':special>troops?'兵种总数超限':`普通兵 ${troops-special}`;
  }
  function finish(){
    if(timer!==null)clearTimeout(timer);
    timer=null;
    start.disabled=false;
    roadSelect.disabled=false;
    for(const count of counts)count.disabled=false;
    stop.hidden=true;
    for(const side of sides())side.disabled=false;
    syncSelects();
  }
  function showBattle(state,lineups,roadLabel,marchTimes,lineupByArmyId,ownerSides){
    const time=Math.floor(state.time*10)/10;
    result.hidden=false;
    const cards=state.armies.map(army=>{
      const entry=lineupByArmyId.get(army.id),parent=lineupByArmyId.get(army.yuanSummon?.sourceId),side=entry?.lineup.side??parent?.lineup.side??ownerSides.get(army.owner);
      const officers=[army.hero,...army.deputies].map(id=>state.heroes.find(h=>h.id===id)).filter(Boolean);
      const names=officers.map(h=>h.name).join('、')||(army.yuanSummon?'临时骑兵':'无主将部队');
      const jiangwei=officers.find(h=>h.id===duel.valleyHero);
      const valleys=jiangwei?Object.values(jiangwei.skillValleys??{}).reduce((sum,n)=>sum+n,0):null;
      const ren=officers[0]?.jiufaRen;
      const renText=ren===undefined?'':` · 忍 ${ren} 层${GameEngine.hasStatus(state,army,'renCounterattack')?' · 后发制人':''}`;
      const reserveText=entry?.lineup.reserve===undefined?'':` · 储 ${entry.lineup.reserve} 层`;
      const yuanText=army.hero==='s_yuanshao'?` · ${army.yuanMode==='summon'?'召兵':'突击'}形态`:'';
      const summonStats=army.yuanSummon?GameEngine.armyCombatStats?.(state,army):null;
      const summonStatText=summonStats?` · 统 ${Math.round(summonStats.command*10)/10} · 武 ${Math.round(summonStats.might*10)/10} · 智 ${Math.round(summonStats.intelligence*10)/10}`:'';
      const battleStatuses=(GameEngine.statusEntries?.(state,army)??[]).filter(row=>row.type==='huwei'||row.type==='yehuo'||row.id==='feiRage').map(row=>` · ${esc(row.name)}`).join('');
      const seconds=entry?marchTimes[entry.index]:null,marchText=Number.isFinite(seconds)?` · 全程行军 ${seconds.toFixed(1)} 秒`:'';
      const troops=Math.ceil(army.troops),initial=entry?.lineup.troops??army.sortieTroops??Math.max(1,troops),remaining=Math.min(troops,initial);
      const label=entry?teamLabel(side,entry.lineup.team):`${teamNames[side]??'友方'}援军`;
      return {side,html:`<article class="${troops===0?'duel-defeated':''}"><header><small>${label}</small><strong>${esc(names)}</strong>${troops===0?'<b>已溃散</b>':''}</header><progress value="${remaining}" max="${initial}" aria-label="${label}剩余兵力"></progress><span>可战 <b>${troops}</b> · 伤兵 ${Math.floor(army.wounded)} · 士气 ${Math.round(army.morale)}${valleys===null?'':` · 伐 ${valleys} 层`}${renText}${reserveText}${yuanText}${summonStatText}${battleStatuses}${marchText}</span></article>`};
    });
    const columns=teamNames.map((_,side)=>`<div class="duel-team-column" data-duel-faction="${side}">${cards.filter(card=>card.side===side).map(card=>card.html).join('')}</div>`).join('');
    result.innerHTML=`<h3>战况 <small>${esc(roadLabel)} · ${time} 游戏秒</small></h3><div class="duel-scoreboard">${columns}</div>${state.logs.length?`<ul class="duel-log" aria-label="最近战报">${state.logs.slice(0,5).map(row=>`<li>${Math.floor(row.time)} 秒 · ${esc(row.text)}</li>`).join('')}</ul>`:''}`;
  }
  function run(event){
    event.preventDefault();
    if(timer!==null)return;
    const lineups=sides().map(readSide);
    let state;
    try{state=duel.create(lineups,undefined,roadSelect.value);}catch(error){status.textContent=error.message;return;}
    const roadLabel=roadSelect.selectedOptions[0].textContent;
    const marchTimes=state.armies.map(army=>duel.travelTime(state,army));
    const lineupByArmyId=new Map(state.armies.map((army,index)=>[army.id,{lineup:lineups[index],index}]));
    const ownerSides=new Map(state.armies.map((army,index)=>[army.owner,lineups[index].side]));
    closePicker();
    for(const side of sides())side.disabled=true;
    start.disabled=true;
    roadSelect.disabled=true;
    for(const count of counts)count.disabled=true;
    syncSelects();
    stop.hidden=false;
    status.textContent='交战中…';
    showBattle(state,lineups,roadLabel,marchTimes,lineupByArmyId,ownerSides);
    result.scrollIntoView({block:'nearest'});
    function frame(){
      for(let step=0;step<Number(speed.value)&&!state.ended;step++)duel.advance(state);
      showBattle(state,lineups,roadLabel,marchTimes,lineupByArmyId,ownerSides);
      if(!state.ended){timer=setTimeout(frame,250);return;}
      const winner=ownerSides.get(state.winner);
      status.textContent=winner!==undefined?`${teamNames[winner]}获胜` : state.armies.every(a=>a.troops<=0)?'双方兵力耗尽，平局':'达到时限，双方未分胜负';
      start.textContent='再打一场';
      finish();
    }
    timer=setTimeout(frame,250);
  }

  function open(event){
    opener=event.currentTarget;
    if(!initialized){renderSetup();initialized=true;}
    dialog.showModal();
  }
  for(const id of ['open-field-duel','library-field-duel'])$(id).addEventListener('click',open);
  form.addEventListener('submit',run);
  for(const count of counts)count.addEventListener('change',updateScale);
  form.addEventListener('click',event=>{
    const teamTab=event.target.closest('[data-duel-team-tab]');
    if(teamTab){const index=Number(teamTab.dataset.duelTeamTab),total=Math.max(...counts.map(count=>Number(count.value)||1));if(Number.isInteger(index)&&index>=0&&index<total){closePicker();closeSelects();activeTeam=index;updateTeamPage();}return;}
    const option=event.target.closest('[data-duel-option]');
    if(option){const entry=customSelects.find(x=>x.details===option.closest('.duel-select'));if(entry&&!entry.select.matches(':disabled')&&!option.disabled){entry.select.value=option.dataset.duelOption;entry.select.dispatchEvent(new Event('change',{bubbles:true}));entry.details.open=false;entry.summary.focus();}return;}
    const selectSummary=event.target.closest('.duel-select-value');
    if(selectSummary){const entry=customSelects.find(x=>x.summary===selectSummary);if(entry?.select.matches(':disabled'))event.preventDefault();else if(entry)closeSelects(entry.details);return;}
    closeSelects();
    const gear=event.target.closest('[data-duel-gear-open]');
    if(gear){openGear(gear);return;}
    const heroFactionTab=event.target.closest('[data-duel-hero-faction]');
    if(heroFactionTab&&picker&&picker.box.contains(heroFactionTab)&&heroFactions.some(([id])=>id===heroFactionTab.dataset.duelHeroFaction)){picker.faction=heroFactionTab.dataset.duelHeroFaction;showMatches();return;}
    const slot=event.target.closest('[data-duel-slot]');
    if(slot){openPicker(slot);return;}
    const choice=event.target.closest('[data-duel-pick]');
    if(choice&&picker){setOfficer(picker.button,choice.dataset.duelPick);closePicker(true);}
    else if(picker&&!picker.box.contains(event.target))closePicker();
  });
  form.addEventListener('keydown',event=>{
    const select=event.target.closest('.duel-select');
    if(select){const entry=customSelects.find(x=>x.details===select);if(event.key==='Escape'&&select.open){event.preventDefault();event.stopPropagation();select.open=false;entry.summary.focus();return;}
      if((event.key==='ArrowDown'||event.key==='ArrowUp')&&entry&&!entry.select.matches(':disabled')){event.preventDefault();closeSelects(select);select.open=true;const options=entry.options.filter(x=>!x.disabled),current=options.indexOf(event.target),index=current<0?Math.max(0,options.findIndex(x=>x.dataset.duelOption===entry.select.value)):(current+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;options[index]?.focus();return;}}
    if(!picker||event.isComposing||!picker.box.contains(event.target))return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closePicker(true);}
    if(event.key==='Enter'&&event.target.matches('[data-duel-search]')){
      event.preventDefault();
      picker.box.querySelector('[data-duel-pick]:not([data-duel-pick=""])')?.click();
    }
  });
  form.addEventListener('compositionend',event=>{
    if(picker&&event.target.matches('[data-duel-search]'))showMatches();
  });
  form.addEventListener('input',event=>{
    const side=event.target.closest('.duel-side');
    if(!side)return;
    if(event.target.matches('[data-duel-search]')&&picker&&!event.isComposing)showMatches();
    if(event.target.matches('[data-duel-troops],[data-duel-unit]'))updateMix(side);
  });
  stop.addEventListener('click',()=>{finish();status.textContent='已停止。';});
  dialog.addEventListener('click',event=>{if(!event.target.closest('.duel-select'))closeSelects();});
  $('field-duel-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{closePicker();closeSelects();if(timer!==null){finish();status.textContent='已停止。';}opener?.focus();});
})();
