const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const S184=require('../src/scenario-184.js'),S190=require('../src/scenario-190.js'),SJ=require('../src/scenario-jiufa.js');
const E=require('../src/engine.js'),W=require('../src/world-map.js'),G=require('../src/scenario-war.js'),H=require('../src/heroes.js'),T=require('../src/technologies.js');
const JiufaMapArt=require('../src/jiufa-map-art.js');

function makeNode(id){
  const classes=new Set(),node={
    id,hidden:true,textContent:'',innerHTML:'',value:'',checked:true,disabled:false,open:false,inert:false,attributes:{},events:{},style:{values:{},setProperty(name,value){this.values[name]=value;}},
    classList:{toggle(name,on){on?classes.add(name):classes.delete(name);},add(name){classes.add(name);},remove(name){classes.delete(name);},contains(name){return classes.has(name);}},
    focus(options){this.focused=true;this.focusOptions=options;},blur(){},close(){this.open=false;},showModal(){this.open=true;},
    setAttribute(key,value){this.attributes[key]=String(value);},getAttribute(key){return this.attributes[key]??null;},
    addEventListener(name,fn){this.events[name]=fn;},
    getBoundingClientRect(){return {width:1100,height:720,left:0,top:0,right:1100,bottom:720};},
    querySelector(){return null;},querySelectorAll(){return [];},contains(){return false;},
    setPointerCapture(){this.captured=true;},hasPointerCapture(){return true;},releasePointerCapture(){this.captured=false;}
  };
  Object.defineProperty(node,'classList',{value:node.classList,enumerable:true});
  return node;
}

const ids=[...fs.readFileSync('index.html','utf8').matchAll(/id="([^"]+)"/g)].map(match=>match[1]);
const nodes=Object.fromEntries(ids.map(id=>[id,makeNode(id)]));
const classes=new Set(),storage=new Map(),windowEvents={};let scenarioTimer=null;
const context={
  JSON,Date,setInterval:fn=>{scenarioTimer=fn;return 1;},
  Scenario184:S184,Scenario190:S190,ScenarioJiufa:SJ,WorldMap:W,GameEngine:E,ScenarioWar:G,HeroCatalogue:H,TechnologyCatalogue:T,SkillCatalogue:require('../src/skills.js'),JiufaMapArt,
  document:{getElementById:id=>{assert(nodes[id],'missing node '+id);return nodes[id];},body:{classList:{add:name=>classes.add(name),remove:name=>classes.delete(name),toggle(name,on){on?classes.add(name):classes.delete(name);},contains:name=>classes.has(name)}},activeElement:null},
  localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)},
  confirm:()=>false,addEventListener:(name,fn)=>{(windowEvents[name]??=[]).push(fn);}
};
context.window=context;
vm.createContext(context);
vm.runInNewContext(readBrowserSource('world-map-art.js'),context);
vm.runInNewContext(fs.readFileSync('tools/national-map-geography.js','utf8'),context);
vm.runInNewContext(readBrowserSource('national-map-art.js'),context);
vm.runInNewContext(readBrowserSource('scenario-map-layout.js'),context);
context.HeroAppearances=require('../src/hero-appearances.js');
context.HeroLibraryData=require('../src/hero-library-data.js');
vm.runInNewContext(readBrowserSource('hero-library.js'),context);
const scenarioPlaySource=readBrowserSource('scenario-play.js').replace('  function refreshResearchProgress(){','  root.__testResearchState=()=>state;root.__testResearchRefresh=()=>refreshResearchProgress();\n  function refreshResearchProgress(){');
vm.runInNewContext(scenarioPlaySource,context);
vm.runInNewContext(readBrowserSource('scenario-jiufa-preview.js'),context);

const page=()=>nodes['scenario-184-play-map'];
const details=()=>nodes['scenario-184-city-details'];
const clickCity=id=>page().onclick({target:{closest:selector=>selector==='[data-city]'?{dataset:{city:id}}:null}});
const clickDetails=button=>details().onclick({target:{closest:selector=>selector==='button'?button:null}});
const pickTarget=()=>nodes['scenario-quick-dispatch'].onclick({target:{closest:selector=>selector==='[data-quick-target]'?{}:null}});
const setDraftFields=()=>{const quick=nodes['scenario-quick-dispatch'];quick.onchange({target:{value:'yanghu',hasAttribute:name=>name==='data-quick-lead'}});quick.oninput({target:{value:'300',hasAttribute:name=>name==='data-quick-troops'}});};
const closeDialogs=()=>{for(const node of Object.values(nodes))node.open=false;};

let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};

test('the 253 entry dialog offers Wei, Shu and observer and starts a session',()=>{
  storage.clear();
  const home=fs.readFileSync('index.html','utf8');
  assert(home.indexOf('class="yellow-entry jiufa-entry"')<home.indexOf('class="scenario-card"'),'九伐入口排在荆襄之前');
  assert(nodes['scenario-jiufa-intro'].textContent.includes('九伐中原'));
  nodes['play-jiufa'].onclick();
  assert.equal(nodes['scenario-jiufa-dialog'].open,true);
  const list=nodes['scenario-jiufa-factions'].innerHTML;
  assert(list.includes('data-jiufa-faction="wei"')&&list.includes('data-jiufa-faction="shu"'));
  assert(list.includes('aria-pressed="true"'));
  assert(nodes['scenario-jiufa-faction-title'].textContent.includes('蜀势力 · 25人'));
  assert.equal(nodes['scenario-jiufa-start'].hidden,false);
  assert(nodes['scenario-jiufa-overview'].innerHTML.includes('初始兵力'));
  assert(nodes['scenario-jiufa-cities'].textContent.includes('初始据点'));
  assert(nodes['scenario-jiufa-site-list'].innerHTML.includes('城池'));
  nodes['scenario-jiufa-factions'].onclick({target:{closest:()=>({dataset:{jiufaFaction:'wei'}})}});
  assert(nodes['scenario-jiufa-faction-title'].textContent.includes('魏势力 · 25人'));
  assert.equal(nodes['scenario-jiufa-start'].hidden,true);
  assert.equal(nodes['scenario-jiufa-recover'].hidden,true);
  nodes['scenario-jiufa-start'].onclick();
  assert.equal(storage.has('sanguo-jiufa-253-v1'),false,'选魏时不能通过入口开局');
  nodes['scenario-jiufa-factions'].onclick({target:{closest:()=>({dataset:{jiufaFaction:'shu'}})}});
  assert(nodes['scenario-jiufa-faction-title'].textContent.includes('蜀势力 · 25人'));
  assert(nodes['scenario-jiufa-overview'].innerHTML.includes('成都'));
  assert.equal(nodes['scenario-jiufa-start'].hidden,false);
  nodes['scenario-jiufa-start'].onclick();
  const saved=JSON.parse(storage.get('sanguo-jiufa-253-v1'));
  assert.equal(saved.player,'shu');
  clickCity('hanzhong');
  assert(details().innerHTML.includes('守 0/5'),'驻将卡片显示王平的守层');
  assert(saved.war.research.shu.completed.includes('jf_chengxiang'));
  assert(saved.war.research.shu.completed.includes('jf_shu_fatigue'));
  assert(saved.war.research.wei.completed.includes('jf_wei_fatigue'));
  assert.equal(saved.war.mapId,'jiufa');assert.equal(saved.war.startYear,234);assert.equal(saved.war.startMonth,10);
  assert.equal(nodes['scenario-184-screen'].hidden,false);
  assert(nodes['scenario-184-play-title'].textContent.includes('蜀势力'));
  assert(classes.has('at-scenario'));
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
  const merit=nodes['scenario-184-research'].innerHTML;
  assert(merit.includes('丞相，丞相！')&&merit.includes('已达成'));
  assert(!merit.includes('为报君恩轻一死')&&merit.includes('士气−50')&&merit.includes('永久各+5'));
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'faction'}}:null}});
  const factionTree=nodes['scenario-184-research'].innerHTML;
  assert(factionTree.includes('收拾旧山河')&&factionTree.includes('民心自然恢复速度惩罚减轻20个百分点')&&factionTree.includes('征粮速度惩罚减轻10个百分点'),'蜀国新科技按固定改善量显示，避免叠加后误导');
  assert(factionTree.includes('当前效果：民心自然恢复−50%'),'人心惶惶显示当前数值');
  assert(factionTree.includes('当前效果：征粮−25%，税收−30%，民心自然恢复−30%'),'劳民伤财显示当前数值');
  assert.equal(nodes['jiufa-opening-event'].open,true);
  const poem=nodes['jiufa-elegy-poem'].innerHTML;
  assert.equal((poem.match(/<p>/g)||[]).length,4);
  for(const row of poem.match(/<p>.*?<\/p>/g))assert.equal((row.match(/<span>/g)||[]).length,4);
  assert(poem.includes('为报君恩轻一死，')&&poem.includes('舍身一死至诚存。'));
  assert.equal(nodes['jiufa-elegy-confirm'].textContent,'丞相！丞相！！！');
  nodes['scenario-184-pause'].onclick();assert.equal(nodes['scenario-184-pause'].textContent,'继续');
  let prevented=false;nodes['jiufa-opening-event'].oncancel({preventDefault(){prevented=true;}});assert(prevented);
  nodes['jiufa-elegy-confirm'].onclick();assert.equal(nodes['jiufa-opening-event'].open,false);
  assert.equal(context.enterScenario253('shu'),true);assert.equal(nodes['jiufa-opening-event'].open,false);
  closeDialogs();
  // 后续交互夹具以魏方操作上庸，和本项蜀方功业验收分别建局。
  storage.clear();
  nodes['play-jiufa'].onclick();
  assert.equal(context.enterScenario253('wei'),true);closeDialogs();
});

test('the shared battle page draws the 42 jiufa sites, 51 roads and its own viewport',()=>{
  const svg=page().innerHTML;
  assert.equal((svg.match(/data-city="/g)||[]).length,42);
  assert.equal((svg.match(/class="jiufa-road-line"/g)||[]).length,51);
  assert(svg.includes('jiufa-terrain-layer')&&svg.includes('jiufa-road-layer')&&svg.includes('jiufa-region-layer'));
  assert(svg.includes(`translate(${SJ.byId.hanzhong.x} ${SJ.byId.hanzhong.y})`));
  assert(svg.includes('小地名')&&svg.includes('后方聚合'));
  const [x,y,w,h]=page().attributes.viewBox.split(' ').map(Number);
  assert(x>=SJ.viewport.x&&y>=SJ.viewport.y&&x+w<=SJ.viewport.x+SJ.viewport.w+1e-6&&y+h<=SJ.viewport.y+SJ.viewport.h+1e-6,page().attributes.viewBox);
  assert(page().style.values['--jiufa-label-font']);
  nodes['scenario-184-roads'].checked=false;nodes['scenario-184-roads'].onchange();
  assert(page().classList.contains('hide-roads'));
  nodes['scenario-184-roads'].checked=true;nodes['scenario-184-roads'].onchange();
  assert.equal(page().classList.contains('hide-roads'),false);
});

test('city sidebars distinguish own, enemy, place and rear nodes',()=>{
  clickCity('shangyong');
  assert(nodes['scenario-184-city-title'].textContent.includes('上庸 · 魏'));
  assert(details().innerHTML.includes('我方据点'));
  clickCity('hanzhong');
  assert(nodes['scenario-184-city-title'].textContent.includes('汉中 · 蜀'));
  assert(details().innerHTML.includes('他方据点'));
  assert(details().innerHTML.includes('选择我方城池后可任命内政官、招募和出兵。'));
  clickCity('qishan');
  assert(details().innerHTML.includes('我方据点'));
  assert(page().innerHTML.includes('祁山')&&page().innerHTML.includes('小地名'));
  clickCity('wei-rear');
  assert(details().innerHTML.includes('我方据点'));
  assert(details().innerHTML.includes('后方聚合据点无城防与民心'));
  assert(!details().innerHTML.includes('<span>城防<small'));
  assert(!details().innerHTML.includes('<span>民心<small'));
  assert(!details().innerHTML.includes('内政官 <select'));
  assert.equal(E.isRear(E.city(G.forScenario(SJ).create('wei').war,'wei-rear')),true);
});

test('the dispatch form sends a numeric force from an own city to an enemy city',()=>{
  E.city(context.__testResearchState().war,'shangyong').grain=5000;
  clickCity('shangyong');
  setDraftFields();
  pickTarget();
  assert(nodes['scenario-184-play-status'].textContent.includes('请点击高亮'));
  clickCity('hanzhong');
  const saved=JSON.parse(storage.get('sanguo-jiufa-253-v1'));
  assert.equal(saved.war.armies.length,1,saved.war.armies);
  assert.equal(saved.war.armies[0].owner,'wei');
  assert.equal(saved.war.armies[0].hero,'yanghu');
  assert.equal(saved.war.armies[0].troops,300);
  assert.equal(saved.war.armies[0].march.origin,'shangyong');
  assert.equal(saved.war.armies[0].march.destination,'hanzhong');
  assert(nodes['scenario-184-play-status'].textContent.includes('预计'));
  assert(nodes['scenario-184-play-status'].textContent.includes('含远征加耗'));
  assert(page().innerHTML.includes('data-army="a1"'));
});

test('transport drafts respect the rear direct-only rule in the shared panel',()=>{
  clickCity('wei-rear');
  details().querySelector=selector=>{
    if(selector==='[data-supply-grain]')return {value:'100'};
    if(selector==='[data-supply-money]')return {value:'50'};
    if(selector==='[data-supply-troops]')return {value:'0'};
    if(selector==='[data-supply-target]')return {value:'luoyang'};
    if(selector==='[data-field="troops"]')return {value:'300'};
    if(selector==='[data-field="lead"]')return {value:'wangji'};
    if(selector==='[data-field="deputy"]')return {value:''};
    if(/^\[data-unit="/.test(selector))return {value:'0'};
    return null;
  };
  clickDetails({dataset:{supplyDispatch:''},hasAttribute:name=>name==='data-supply-dispatch'});
  const saved=JSON.parse(storage.get('sanguo-jiufa-253-v1'));
  assert.equal(saved.war.supplyTransports.length,1);
  assert.equal(saved.war.supplyTransports[0].origin,'wei-rear');
  assert.equal(saved.war.supplyTransports[0].destination,'luoyang');
  assert.deepEqual(saved.war.supplyTransports[0].route,['wei-rear','luoyang']);
  assert(nodes['scenario-184-play-status'].textContent.includes('运输队已出发'));
});

test('pause and drag pause-resume reuse the shared map controls',()=>{
  const svg=page();
  clickCity('shangyong');
  assert.equal(nodes['scenario-184-pause'].textContent,'继续');
  nodes['scenario-184-pause'].onclick();
  assert.equal(nodes['scenario-184-pause'].textContent,'暂停');
  const before=svg.attributes.viewBox;
  svg.onpointerdown({button:0,pointerId:1,clientX:100,clientY:100});
  svg.onpointermove({pointerId:1,clientX:40,clientY:50});
  assert.notEqual(svg.attributes.viewBox,before);
  svg.onpointerup({pointerId:1,clientX:40,clientY:50});
  assert.equal(nodes['scenario-184-pause'].textContent,'暂停');
  nodes['scenario-184-pause'].onclick();
  assert.equal(nodes['scenario-184-pause'].textContent,'继续');
});

test('the independent save continues, protects corruption and backs up on recover',()=>{
  const key='sanguo-jiufa-253-v1',before=storage.get(key);
  assert.equal(context.enterScenario253('wei'),true);
  let state=JSON.parse(storage.get(key));
  assert.equal(state.player,'wei');assert.equal(state.war.armies.length,1);
  assert(nodes['scenario-184-play-status'].textContent.includes('已接续'));
  storage.set(key,'{损坏的存档');
  assert.equal(context.enterScenario253('wei'),false);
  assert.equal(storage.get(key),'{损坏的存档');
  assert.equal(nodes['scenario-jiufa-entry-error'].hidden,false);
  assert.match(nodes['scenario-jiufa-entry-error'].textContent,/存档无法读取/);
  assert.equal(nodes['scenario-jiufa-recover'].hidden,false);
  nodes['scenario-jiufa-factions'].onclick({target:{closest:()=>({dataset:{jiufaFaction:'wei'}})}});
  assert.equal(nodes['scenario-jiufa-recover'].hidden,true);
  nodes['scenario-jiufa-factions'].onclick({target:{closest:()=>({dataset:{jiufaFaction:'shu'}})}});
  assert.equal(nodes['scenario-jiufa-recover'].hidden,false);
  assert.equal(context.enterScenario253('wei',true),true);
  const backup=[...storage].find(([name])=>name.startsWith(key+'-backup-'));
  assert(backup);assert.equal(backup[1],'{损坏的存档');
  state=JSON.parse(storage.get(key));
  assert.equal(state.player,'wei');assert.equal(state.war.armies.length,0);
  storage.set('sanguo-yellow-184-v1',before);
});

test('cross-map saves cannot masquerade under the jiufa key or the reverse',()=>{
  storage.clear();
  const key='sanguo-jiufa-253-v1';
  const world=G.create('何进');
  storage.set(key,JSON.stringify({player:world.player,war:world.war}));
  assert.equal(context.enterScenario253('wei'),false);
  assert.match(nodes['scenario-jiufa-entry-error'].textContent,/存档无法读取|战局格式无效|战局配置无效/);
  assert.equal(storage.get(key),JSON.stringify({player:world.player,war:world.war}),'the foreign save is not overwritten');
  const local=G.forScenario(SJ).create('wei');
  storage.set('sanguo-yellow-184-v1',JSON.stringify({player:local.player,war:local.war}));
  assert.equal(context.enterScenario184('何进'),false);
  assert.match(nodes['scenario-184-entry-error'].textContent,/存档无法读取|战局格式无效|战局配置无效/);
  storage.clear();
});

test('switching 253 to 184/190 replaces the base map and can return to 253',()=>{
  storage.clear();
  assert.equal(context.enterScenario253('wei'),true);
  assert(page().innerHTML.includes('jiufa-terrain-layer'));
  assert.equal(context.enterScenario184('何进'),true,nodes['scenario-184-entry-error'].textContent);
  assert(!page().innerHTML.includes('jiufa-terrain-layer'));
  assert(!page().innerHTML.includes('jiufa-road-layer'));
  assert(page().innerHTML.includes('scenario-roads-layer'));
  assert(Math.abs(Number(page().attributes.viewBox.split(' ')[2])-1640/1.2)<1e-8);
  assert(nodes['scenario-184-play-title'].textContent.includes('何进势力'));
  assert.equal(context.enterScenario190('董卓'),true);
  assert(!page().innerHTML.includes('jiufa-terrain-layer'));
  assert(nodes['scenario-184-play-title'].textContent.includes('董卓势力'));
  assert(storage.has('sanguo-coalition-190-v1'));
  assert.equal(context.enterScenario253(null,true),true);
  assert(page().innerHTML.includes('jiufa-terrain-layer'));
  assert.equal(JSON.parse(storage.get('sanguo-jiufa-253-v1')).player,null);
  assert(nodes['scenario-184-play-title'].textContent.includes('旁观全局 · 2方并立'));
  clickCity('hanzhong');
  assert(details().innerHTML.includes('旁观模式仅查看战局'));
  storage.clear();
});

test('toolbar restart opens the elegy and legacy saves catch up exactly once without rewards',()=>{
  storage.clear();context.confirm=()=>true;
  assert.equal(context.enterScenario253('shu',true),true);
  nodes['jiufa-elegy-confirm'].onclick();
  assert.equal(JSON.parse(storage.get('sanguo-jiufa-253-v1')).openingEventAcknowledged,true);
  nodes['scenario-184-new'].onclick();assert.equal(nodes['jiufa-opening-event'].open,true);
  assert.equal(JSON.parse(storage.get('sanguo-jiufa-253-v1')).openingEventAcknowledged,false);
  nodes['jiufa-elegy-confirm'].onclick();
  const old=JSON.parse(storage.get('sanguo-jiufa-253-v1'));delete old.openingEventAcknowledged;
  old.war.time=100;
  // 兼容没有开局功业的旧局：只补看剧情，不补发功业及武将奖励。
  old.war.research.shu.completed=old.war.research.shu.completed.filter(id=>T.find(id)?.autoCompleteOnStart);delete old.war.research.shu.eventAt;
  const before=JSON.stringify(old.war);storage.set('sanguo-jiufa-253-v1',JSON.stringify(old));
  assert.equal(context.enterScenario253('shu'),true);assert.equal(nodes['jiufa-opening-event'].open,true);
  nodes['jiufa-elegy-confirm'].onclick();
  const saved=JSON.parse(storage.get('sanguo-jiufa-253-v1'));assert.equal(saved.openingEventAcknowledged,true);
  assert.equal(JSON.stringify(saved.war),before);
  assert.equal(context.enterScenario253('shu'),true);assert.equal(nodes['jiufa-opening-event'].open,false);
  const api=G.forScenario(SJ);for(const value of ['true',1,null,{}])assert.throws(()=>api.validate({...saved,openingEventAcknowledged:value}),/确认记录/);
  const legacy={...saved};delete legacy.openingEventAcknowledged;api.validate(legacy);assert.equal(legacy.openingEventAcknowledged,undefined);
  api.validate(saved);assert.equal(saved.openingEventAcknowledged,true);
  context.confirm=()=>false;storage.clear();
});

test('功业记事只弹纸质小窗、逐条确认写入存档且不重放',()=>{
  storage.clear();
  const api=G.forScenario(SJ),retreat=T.find('jf_zouzhongda'),weiyan=T.find('jf_weiyan'),baqiu=T.find('jf_baqiu');
  const dueOf=state=>{const g=baqiu.trigger;return ((g.year-state.war.startYear)*12+g.month-state.war.startMonth)*100;};
  const session=api.create('shu'),due=dueOf(session);
  for(let i=0;i<2000&&session.war.time<due-1e-6;i++)G.tick(session,.25);
  assert.equal(session.war.time,due);
  assert(session.war.research.shu.completed.includes('jf_zouzhongda')&&session.war.research.shu.completed.includes('jf_weiyan')&&session.war.research.shu.completed.includes('jf_baqiu'));
  assert.equal(session.war.research.shu.eventAt.jf_weiyan,session.war.research.shu.eventAt.jf_zouzhongda+weiyan.trigger.seconds);
  assert.equal(session.war.research.shu.eventAt.jf_baqiu,due);
  storage.set('sanguo-jiufa-253-v1',JSON.stringify(session));
  assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
  // 开局挽歌优先：挽歌未确认时不叠第二层弹窗。
  assert.equal(nodes['jiufa-opening-event'].open,true);assert.equal(nodes['jiufa-merit-event'].open,false);
  nodes['jiufa-elegy-confirm'].onclick();
  // 两条未确认的记事按达成时刻排序，一次只开一条。
  assert.equal(nodes['jiufa-merit-event'].open,true);
  assert.equal(nodes['jiufa-merit-caption'].textContent,`${retreat.eventDialog.caption} · 蜀`);
  assert.equal(nodes['jiufa-merit-title'].textContent,retreat.name);
  assert.equal(nodes['jiufa-merit-body'].innerHTML,retreat.eventDialog.body.map(line=>`<p>${line}</p>`).join(''));
  assert.equal(nodes['jiufa-merit-quote'].textContent,retreat.eventDialog.quote,'引文原样取自目录，不另加括号');
  assert.equal(nodes['jiufa-merit-quote'].hidden,false);
  assert.equal(nodes['jiufa-merit-effect'].textContent,retreat.eventDialog.effectText);
  assert.equal(nodes['jiufa-merit-confirm'].textContent,retreat.eventDialog.confirmLabel);
  assert.equal(nodes['scenario-184-pause'].textContent,'继续','记事窗打开时战局是暂停的');
  nodes['scenario-184-pause'].onclick();assert.equal(nodes['scenario-184-pause'].textContent,'继续','窗开着不能改暂停状态');
  let prevented=false;nodes['jiufa-merit-event'].oncancel({preventDefault(){prevented=true;}});assert(prevented,'Esc 不能绕过记事窗');
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-event'].open,true,'下一条记事接续弹出');
  assert.equal(nodes['jiufa-merit-title'].textContent,weiyan.name);
  assert.equal(nodes['jiufa-merit-caption'].textContent,`${weiyan.eventDialog.caption} · 蜀`);
  assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,4);
  for(const line of weiyan.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
  assert.equal(nodes['jiufa-merit-quote'].hidden,true,'四段记事没有引文行');
  assert.equal(nodes['jiufa-merit-effect'].textContent,weiyan.eventDialog.effectText);
  assert.equal(nodes['jiufa-merit-confirm'].textContent,weiyan.eventDialog.confirmLabel);
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-event'].open,true,'下一条记事接续弹出');
  assert.equal(nodes['jiufa-merit-title'].textContent,baqiu.name);
  assert.equal(nodes['jiufa-merit-caption'].textContent,`${baqiu.eventDialog.caption} · 蜀`);
  assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,3);
  for(const line of baqiu.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
  assert.equal(nodes['jiufa-merit-quote'].hidden,true,'三段记事没有引文行');
  assert.equal(nodes['jiufa-merit-effect'].textContent,baqiu.eventDialog.effectText);
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-event'].open,false);
  let saved=JSON.parse(storage.get('sanguo-jiufa-253-v1'));
  assert.deepEqual(saved.eventDialogAcknowledged,['jf_zouzhongda','jf_weiyan','jf_baqiu']);
  assert.equal(saved.openingEventAcknowledged,true);
  assert.equal(saved.war.time,due,'确认不推进战局');
  // 出使中的武将在军势面板按目录文案显示去向。
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'forces'}})}});
  const heroes=nodes['scenario-184-play-heroes'].innerHTML;
  assert(heroes.includes(`出使吴境 ${baqiu.effects.envoy.duration}秒`)&&heroes.includes('宗预'),heroes);
  assert(!heroes.includes('出使中'));
  // 功业栏同步列出三条功业，文案同样只来自目录；蜀方只是魏国功业的数值承接方，不在本方功业里挂名。
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
  const merits=nodes['scenario-184-research'].innerHTML;
  assert(merits.includes(retreat.name)&&merits.includes(weiyan.name)&&merits.includes(baqiu.name)&&merits.includes('已达成'));
  assert(merits.includes(retreat.conditionText)&&merits.includes(weiyan.conditionText)&&merits.includes(baqiu.conditionText));
  assert(!/<h4>北疆的刀<\/h4>/.test(merits),'蜀国功业栏不列魏国功业的蜀方承接条目');
  assert.equal(nodes['jiufa-merit-event'].open,false,'功业栏不会重复弹记事窗');
  assert.equal(context.enterScenario253('shu'),true);
  assert.equal(nodes['jiufa-merit-event'].open,false,'已确认的接续档不重放');
  assert.equal(nodes['jiufa-opening-event'].open,false);
  for(const value of ['true',1,null,{},['ok',2]])assert.throws(()=>api.validate({...saved,eventDialogAcknowledged:value}),/确认记录/);
  // 旧的单条布尔字段迁移成数组，只补看还没确认的那条。
  const legacy={...saved};delete legacy.eventDialogAcknowledged;legacy.retreatEventAcknowledged=true;
  api.validate(legacy);assert.deepEqual(legacy.eventDialogAcknowledged,['jf_zouzhongda']);assert.equal(legacy.retreatEventAcknowledged,undefined);
  storage.set('sanguo-jiufa-253-v1',JSON.stringify(legacy));
  assert.equal(context.enterScenario253('shu'),true);
  assert.equal(nodes['jiufa-merit-event'].open,true,'旧档缺字段时补看一次');
  assert.equal(nodes['jiufa-merit-title'].textContent,weiyan.name,'已确认的退兵记事不重放，先补看魏延抗命');
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-title'].textContent,baqiu.name,'魏延抗命确认后接续巴丘与永安');
  nodes['jiufa-merit-confirm'].onclick();
  assert.deepEqual(JSON.parse(storage.get('sanguo-jiufa-253-v1')).eventDialogAcknowledged,['jf_zouzhongda','jf_weiyan','jf_baqiu']);
  assert.equal(JSON.parse(storage.get('sanguo-jiufa-253-v1')).retreatEventAcknowledged,undefined);
  // 纸质小窗不复用挽歌的全屏暗色：独立类名、更窄尺寸、backdrop 不做模糊去色。
  const home=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('src/style.css','utf8');
  assert(home.includes('<dialog id="jiufa-merit-event" class="jiufa-merit-dialog"'));
  assert(!home.includes('jiufa-merit-dialog jiufa-elegy-dialog'));
  assert(!home.includes('jiufa-retreat')&&!css.includes('jiufa-retreat'),'旧类名已清干净');
  const width=rule=>Number(/width:min\((\d+)px/.exec(css.match(new RegExp(`\\.${rule}-dialog\\{[^}]*`))[0])[1]);
  assert.equal(width('jiufa-merit'),560);assert.equal(width('jiufa-elegy'),960);
  assert(!/\.jiufa-merit-dialog::backdrop\{[^}]*(backdrop-filter|blur)/.test(css));
  assert(/\.jiufa-merit-dialog\{[^}]*background:#f7f2e5/.test(css));
  assert(/\.jiufa-merit-body p\{[^}]*text-align:left/.test(css));
  closeDialogs();storage.clear();
});

test('魏国防吴功业在蜀汉与旁观模式显示急报原文',()=>{
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=1000;E.tick(saved.war,0);saved.war.time+=30;E.tick(saved.war,0);
    assert(saved.war.research.wei.completed.includes('jf_fangwu'));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!=='jf_fangwu'&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'防吴');
    assert(nodes['jiufa-merit-body'].innerHTML.includes('<p>急报！</p>'));
    assert(nodes['jiufa-merit-body'].innerHTML.includes('魏国闻孙权增兵巴丘'));
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'还好。。还好。。。');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('魏国宫室营建急报向蜀汉与旁观显示，蜀国功业栏不挂名',()=>{
  const palace=T.find('jf_wei_palace');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=600;E.tick(saved.war,0);
    assert(saved.war.research.wei.completed.includes('jf_wei_palace'));assert(!saved.war.research.shu.completed.includes('jf_wei_palace'));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!=='jf_wei_palace'&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true,'魏国功业同样走通用记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'洛阳 · 宫室营建 · 魏','抬头标出归属势力');
    assert.equal(nodes['jiufa-merit-title'].textContent,palace.name);
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,3);
    for(const line of palace.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-quote'].hidden,true,'三段记事没有引文行');
    assert.equal(nodes['jiufa-merit-effect'].textContent,palace.eventDialog.effectText);
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'宫阙虽新，仓廪未实');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.at(-1),'jf_wei_palace');
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const merits=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const wei=/data-observer-merit="wei"[\s\S]*?<\/details>/.exec(merits);assert(wei,'旁观模式按势力列出功业名单');
      assert(wei[0].includes('is-done">洛阳·宫室营建'),'旁观把本条记在魏国名下且已达成');
      assert(wei[0].includes('is-pending">北疆的刀'),'235年6月才到点的魏国功业仍是待达成');
    }else{
      assert(merits.includes('巴丘与永安')&&merits.includes('已达成'),'蜀国功业栏照常列出本方功业');
      assert(!merits.includes('洛阳·宫室营建'),'蜀国功业栏目不出现魏国功业');
    }
    assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,false,'已确认的记事不重放');
  }
  closeDialogs();storage.clear();
});
test('蜀国杨仪失势记事窗照常弹出，功业栏把本条记在蜀国名下',()=>{
  const yangyi=T.find('jf_yangyi');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=300;E.tick(saved.war,0);
    assert(saved.war.research.shu.completed.includes('jf_yangyi'),'235年1月的蜀国功业已达成');
    assert.equal(saved.war.research.shu.eventAt.jf_yangyi,300,'授予锚点按纪年换算落在300秒');
    assert(!saved.war.research.wei.completed.includes('jf_yangyi'),'魏方不领取蜀国功业');
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!=='jf_yangyi'&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true,'蜀国功业走同一座记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 朝堂 · 蜀','抬头标出归属势力');
    assert.equal(nodes['jiufa-merit-title'].textContent,yangyi.name);
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,4);
    for(const line of yangyi.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-quote'].hidden,true,'四段记事没有引文行');
    assert.equal(nodes['jiufa-merit-effect'].textContent,'杨仪离开朝堂，蜀汉政局暂受波动。待风波平息民心将逐渐安定。');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'遣杨仪往汉嘉');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.at(-1),'jf_yangyi');
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const merits=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const shu=/data-observer-merit="shu"[\s\S]*?<\/details>/.exec(merits);assert(shu,'旁观模式按势力列出功业名单');
      assert(shu[0].includes('is-done">杨仪失势'),'旁观把本条记在蜀国名下且已达成');
      assert(shu[0].includes('is-pending">西向之议'),'235年2月才到点的蜀国功业仍是待达成');
    }else{
      assert(merits.includes('杨仪失势')&&merits.includes('已达成'),'蜀国功业栏照常列出本方这一条');
      assert(!merits.includes('洛阳·宫室营建'),'蜀国功业栏目仍不出现魏国功业');
    }
    assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,false,'已确认的记事不重放');
  }
  closeDialogs();storage.clear();
});
test('长安告急以蜀军前营视角呈现城墙缺口',()=>{
  closeDialogs();storage.clear();
  const saved=G.forScenario(SJ).create('shu'),w=saved.war,id='jf_wei_changan_alarm';
  const source=E.city(w,'ziwugu'),target=E.city(w,'changan');
  Object.assign(source,{owner:'shu',troops:1000,grain:10000,money:5000,governor:null});
  assert(E.send(w,source.id,target.id,.4,null,[],null,true));
  w.armies.at(-1).progress=1;target.durability=50;
  E.tick(w,0);
  assert(w.research.wei.completed.includes(id));
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(w.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'),nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-title'].textContent,'长安告急');
  assert.equal(nodes['jiufa-merit-caption'].textContent,'长安城西 · 蜀军前营 · 蜀');
  assert.match(nodes['jiufa-merit-body'].innerHTML,/缺口有多宽/);
  assert(!/援军|潼关|函谷关|武关/.test(nodes['jiufa-merit-body'].innerHTML+nodes['jiufa-merit-effect'].textContent));
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'前军整队，准备登城。');
  nodes['jiufa-merit-confirm'].onclick();
  closeDialogs();storage.clear();
});
test('长安守定在蜀军终局仍可阅读，确认后保持胜局且读档不重播',()=>{
  closeDialogs();storage.clear();
  const {awardEventTech,cleanupSkillEvents}=require('./jiufa-fixtures.cjs').engineExposing('awardEventTech','cleanupSkillEvents');
  for(const player of ['shu',null]){
    const saved=G.forScenario(SJ).create(player),w=saved.war,id='jf_shu_changan_secured';
    Object.assign(E.city(w,'changan'),{owner:'shu',governor:null,troops:1100});cleanupSkillEvents(w);
    assert(awardEventTech(w,'shu','jf_shu_changan_taken'));
    E.tick(w,0);
    w.time=20;E.tick(w,0);
    w.time=250.25;E.tick(w,0);
    assert.equal(w.winner,'shu');
    assert(w.ended&&w.research.shu.completed.includes(id));
    saved.openingEventAcknowledged=true;
    storage.set(SJ.saveKey,JSON.stringify(saved));
    assert(context.enterScenario253(player),nodes['scenario-jiufa-entry-error'].textContent);
    assert(nodes['jiufa-merit-event'].open,'终局可优先展示功业');
    assert.equal(nodes['jiufa-merit-title'].textContent,'长安守定');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'丞相，伯约复命。');
    assert.match(nodes['jiufa-merit-body'].innerHTML,/一同送去.*替他把名册裹严了些/s);
    assert.match(nodes['scenario-184-play-title'].textContent,/北伐告成.*蜀军获胜/);
    nodes['jiufa-merit-confirm'].onclick();
    assert(context.enterScenario253(player));
    assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.match(nodes['scenario-184-play-title'].textContent,/北伐告成.*蜀军获胜/);
    closeDialogs();storage.clear();
  }
});
test('关东集兵显示探报，实际援军在地图上用三州军号',()=>{
  closeDialogs();storage.clear();
  const {awardEventTech,cleanupSkillEvents}=require('./jiufa-fixtures.cjs').engineExposing('awardEventTech','cleanupSkillEvents');
  const saved=G.forScenario(SJ).create('shu'),w=saved.war,id='jf_wei_guandong_levies';
  Object.assign(E.city(w,'changan'),{owner:'shu',governor:null});cleanupSkillEvents(w);
  assert(awardEventTech(w,'shu','jf_shu_changan_taken'));
  for(const time of [20,30,40]){w.time=time;E.tick(w,0);}
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(w.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'),nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-title'].textContent,'关东集兵');
  assert.equal(nodes['jiufa-merit-caption'].textContent,'长安 · 西门城楼 · 蜀');
  assert.match(nodes['jiufa-merit-body'].innerHTML,/一名探子自关东回来/);
  assert(!/兖州|青州|冀州|盾兵|弓兵|骑兵/.test(nodes['jiufa-merit-body'].innerHTML));
  assert.equal(nodes['jiufa-merit-effect'].textContent,'探报洛阳增兵，已有车马沿官道西行。');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'传令，修垣增哨。');
  for(const name of ['兖州军','青州军','冀州军'])assert(nodes['scenario-184-play-map'].innerHTML.includes(name),name);
  nodes['jiufa-merit-confirm'].onclick();
  assert(context.enterScenario253('shu'));
  assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('汉旗入关展示巷战与各门报定，确认后读档不再弹出',()=>{
  closeDialogs();storage.clear();
  const saved=G.forScenario(SJ).create('shu'),w=saved.war,id='jf_shu_changan_taken';
  const source=E.city(w,'ziwugu'),target=E.city(w,'changan');
  Object.assign(source,{owner:'shu',troops:1000,grain:10000,money:5000,governor:null});
  Object.assign(target,{troops:0,governor:null});
  assert(E.send(w,source.id,target.id,.4,null,[],null,true));
  w.armies.at(-1).progress=1;
  E.tick(w,0);
  assert.equal(target.owner,'shu');
  assert(w.research.shu.completed.includes(id));
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(w.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'),nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-title'].textContent,'汉旗入关');
  assert.equal(nodes['jiufa-merit-caption'].textContent,'长安西门 · 蜀');
  assert.match(nodes['jiufa-merit-body'].innerHTML,/在府门前放下兵刃.*东门、南门先后报定.*末一骑从北门来/s);
  assert.equal(nodes['jiufa-merit-effect'].textContent,'蜀军攻入长安，诸营分守城门。');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'传报成都，长安已下。');
  nodes['jiufa-merit-confirm'].onclick();
  assert(context.enterScenario253('shu'));
  assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('河洛总征在蜀国视角显示关东驰援记事',()=>{
  closeDialogs();storage.clear();
  const {awardEventTech}=require('./jiufa-fixtures.cjs').engineExposing('awardEventTech');
  const saved=G.forScenario(SJ).create('shu'),w=saved.war,id='jf_wei_heluo_mobilization';
  const source=E.city(w,'ziwugu'),target=E.city(w,'changan');
  Object.assign(source,{owner:'shu',troops:1000,grain:10000,money:5000,governor:null});
  assert(awardEventTech(w,'wei','jf_wei_changan_alarm'));
  assert(E.send(w,source.id,target.id,.25,null));
  w.armies.at(-1).progress=1;target.durability=50;
  w.time=30;E.tick(w,0);
  assert(w.research.wei.completed.includes(id));
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(w.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'),nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-title'].textContent,'河洛总征');
  assert.equal(nodes['jiufa-merit-caption'].textContent,'长安城外 · 蜀军中军帐 · 蜀');
  assert.match(nodes['jiufa-merit-body'].innerHTML,/驿券/);
  assert.equal(nodes['jiufa-merit-effect'].textContent,'魏国征发河洛兵粮，关东驰援日紧。');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'传令诸营，莫误攻期。');
  nodes['jiufa-merit-confirm'].onclick();
  assert(context.enterScenario253('shu'));
  assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('久攻不下显示蜀军中军帐记事，确认后不重播',()=>{
  closeDialogs();storage.clear();
  const {awardEventTech}=require('./jiufa-fixtures.cjs').engineExposing('awardEventTech');
  const saved=G.forScenario(SJ).create('shu'),w=saved.war,id='jf_shu_changan_lull';
  assert(awardEventTech(w,'wei','jf_wei_changan_alarm'));
  E.tick(w,0);
  w.time=20;E.tick(w,0);
  assert(w.research.shu.completed.includes(id));
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(w.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'),nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-title'].textContent,'久攻不下');
  assert.equal(nodes['jiufa-merit-caption'].textContent,'长安城外 · 蜀军中军帐 · 蜀');
  assert.match(nodes['jiufa-merit-body'].innerHTML,/强弩俯射/);
  assert.equal(nodes['jiufa-merit-effect'].textContent,'蜀军撤换疲卒，从郿、槐里调兵接替前营。');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'传令，更番再攻');
  nodes['jiufa-merit-confirm'].onclick();
  assert(context.enterScenario253('shu'));
  assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('元俭督军显示汉中记事，确认后不重播也不重复赠层',()=>{
  closeDialogs();storage.clear();
  const id='jf_liaohua_command',merit=T.find(id),saved=G.forScenario(SJ).create('shu');
  saved.war.time=2400;
  E.tick(saved.war,0);
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));
  assert(context.enterScenario253('shu'));
  assert(nodes['jiufa-merit-event'].open);
  assert.equal(nodes['jiufa-merit-caption'].textContent,'汉中 · 都督府 · 蜀');
  assert.equal(nodes['jiufa-merit-title'].textContent,'元俭督军');
  for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
  assert.equal(nodes['jiufa-merit-effect'].textContent,'廖化奉命整顿前军，收拢归营将士。');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'归营的弟兄，先给粮。');
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.at(-1),id);
  assert(context.enterScenario253('shu'));
  assert(!nodes['jiufa-merit-event'].open);
  assert.equal(context.__testResearchState().war.heroes.find(h=>h.id==='liaohua').jiufaZheng,1);
  closeDialogs();storage.clear();
});
test('蜀国后主观汶记事窗照常弹出，功业栏把本条记在蜀国名下',()=>{
  const guanwen=T.find('jf_guanwen');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=1900;E.tick(saved.war,0);
    assert(saved.war.research.shu.completed.includes('jf_guanwen'),'236年5月的蜀国功业已达成');
    assert.equal(saved.war.research.shu.eventAt.jf_guanwen,1900,'授予锚点按纪年换算落在1900秒');
    assert(!saved.war.research.wei.completed.includes('jf_guanwen'),'魏方不领取蜀国功业');
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!=='jf_guanwen'&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true,'蜀国功业走同一座记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'湔县 · 观阪 · 蜀','抬头标出归属势力');
    assert.equal(nodes['jiufa-merit-title'].textContent,guanwen.name);
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,6,'六段记事全部渲染');
    for(const line of guanwen.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-quote'].hidden,true,'记事没有引文行');
    assert.equal(nodes['jiufa-merit-effect'].textContent,'后主观汶而归，命官员留意各郡春耕。随着田地渐复，蜀中粮食生产将有所恢复。');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'传令各郡，勿误农时');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.at(-1),'jf_guanwen');
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const merits=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const shu=/data-observer-merit="shu"[\s\S]*?<\/details>/.exec(merits);assert(shu,'旁观模式按势力列出功业名单');
      assert(shu[0].includes('is-done">后主观汶'),'旁观把本条记在蜀国名下且已达成');
      assert(!shu[0].includes('北疆的刀'),'蜀方承接那条隐藏功业不进名单');
    }else{
      assert(merits.includes('后主观汶')&&merits.includes('已达成'),'蜀国功业栏照常列出本方这一条');
      assert(!merits.includes('洛阳·宫室营建'),'蜀国功业栏目仍不出现魏国功业');
    }
    assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,false,'已确认的记事不重放');
  }
  closeDialogs();storage.clear();
});
test('魏国氐众来附急报向蜀汉与旁观显示，武都清空一事只在记事窗讲剧情',()=>{
  const dizhong=T.find('jf_wei_dizhong');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=1400;E.tick(saved.war,0);
    assert(saved.war.research.wei.completed.includes(dizhong.id));assert(!saved.war.research.shu.completed.includes(dizhong.id));
    assert.equal(E.city(saved.war,'wudu').owner,null,'武都按目录改为中立');
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==dizhong.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true,'魏国功业同样走通用记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 陇右急报 · 魏','抬头标出归属势力');
    assert.equal(nodes['jiufa-merit-title'].textContent,dizhong.name);
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,4);
    for(const line of dizhong.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-quote'].hidden,true,'四段记事没有引文行');
    assert.equal(nodes['jiufa-merit-effect'].textContent,'氐众归魏，陇右生变','效果文案不泄漏数值');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'陇右有变，先稳军心为上');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.at(-1),dizhong.id);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const merits=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const wei=/data-observer-merit="wei"[\s\S]*?<\/details>/.exec(merits);assert(wei,'旁观模式按势力列出功业名单');
      assert(wei[0].includes(`is-done">${dizhong.name}`),'旁观把本条记在魏国名下且已达成');
    }else{
      assert(!merits.includes(dizhong.name),'蜀国功业栏目不出现魏国功业');
      assert(!merits.includes('陇右急报'),'蜀国栏目也不借魏国记事文案');
    }
    assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,false,'已确认的记事不重放');
  }
  closeDialogs();storage.clear();
});
test('魏国崇文观记事窗向蜀汉与旁观显示，功业仍只记在魏国名下',()=>{
  const merit=T.find('jf_wei_chongwenguan');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=1800;E.tick(saved.war,0);
    assert(saved.war.research.wei.completed.includes(merit.id));assert(!saved.war.research.shu.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true,'魏国功业使用通用记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 魏境消息 · 魏');
    assert.equal(nodes['jiufa-merit-title'].textContent,'崇文观');
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,5);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-effect'].textContent,'魏廷设置崇文观，征召文士');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'知晓了');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const merits=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const wei=/data-observer-merit="wei"[\s\S]*?<\/details>/.exec(merits);assert(wei,'旁观模式按势力列出功业名单');
      assert(wei[0].includes('is-done">崇文观'),'旁观在魏国功业栏显示已达成');
    }else assert(!merits.includes('data-tech="jf_wei_chongwenguan"'),'蜀国功业栏不列魏国条目');
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后不重放');
  }
  closeDialogs();storage.clear();
});
test('陇右初捷记事窗向蜀汉、魏国与旁观显示，并在确认后不重放',()=>{
  const merit=T.find('jf_shu_longyou_first');assert(merit);
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player),s=saved.war;
    const from=E.city(s,'shiying'),target=E.city(s,'qishan'),hero=s.heroes.find(h=>h.id==='s_jiangwei');
    assert.equal(from.owner,'shu');assert.equal(target.owner,'wei');assert(hero);
    hero.city=from.id;from.troops=5000;from.grain=100000;from.money=100000;target.troops=0;
    assert(E.send(s,from.id,target.id,.2,hero.id),'姜维率军实际出征');
    s.armies[s.armies.length-1].progress=1;for(let i=0;i<8&&target.owner==='wei';i++)E.tick(s,.25);
    assert.equal(target.owner,'shu');assert(s.research.shu.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(s.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'陇右初捷');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'陇右 · 蜀军营中 · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,'姜维率军在陇右取得初捷。蜀军安置守备、整顿行伍，为后续行动做好准备。');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'安置守军，传报成都');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('名尊权移记事窗向蜀、魏与旁观显示原文且确认后不重放',()=>{
  const merit=T.find('jf_wei_mingzun');
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=4200;E.tick(saved.war,0);assert(saved.war.research.wei.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'名尊权移');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 魏境消息 · 魏');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'记下魏廷动向');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('太傅称病向蜀、魏与旁观展示正文并在确认后不重放',()=>{
  const merit=T.find('jf_wei_taifu_illness');
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=6000;E.tick(saved.war,0);assert(saved.war.research.wei.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'太傅称病');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 大将军府 · 魏');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'再探太傅府消息');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('高平陵之变按阶段显示蜀国军报，并在确认后保存进度',()=>{
  const full=T.find('jf_wei_gaopingling'),{reports}=full.trigger;
  closeDialogs();storage.clear();const saved=G.forScenario(SJ).create('shu');
  saved.war.rngState=17;saved.war.time=6300;E.tick(saved.war,0);
  assert(saved.war.jiufaCoup);
  for(let i=0;i<1600&&!saved.war.research.wei.completed.includes(full.id);i++)E.tick(saved.war,.25);
  assert(saved.war.research.wei.completed.includes(full.id));
  const stageIds=[reports.start,reports.oath,reports.gate,full.id].filter(id=>saved.war.research.wei.completed.includes(id));
  saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>!stageIds.includes(id)&&T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
  for(const id of stageIds){
    const stage=T.find(id);
    assert.equal(nodes['jiufa-merit-title'].textContent,stage.eventDialog.title??stage.name);
    assert.equal(nodes['jiufa-merit-confirm'].textContent,stage.eventDialog.confirmLabel);
    if(id===reports.start)assert.match(nodes['jiufa-merit-body'].innerHTML,/司马懿反了[？?]/);
    if(id===reports.gate)assert.match(nodes['jiufa-merit-body'].innerHTML,/东进，讨司马懿/);
    if(id===full.id){
      assert.match(nodes['jiufa-merit-body'].innerHTML,/洛水之誓，终究还是一句空谈/);
      assert.equal(nodes['jiufa-merit-effect'].textContent,full.eventDialog.effectText);
      assert.match(nodes['jiufa-merit-body'].innerHTML,/核查|查验文书/);
    }
    nodes['jiufa-merit-confirm'].onclick();
  }
  assert.equal(context.enterScenario253('shu'),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('费祎驻汉中记事窗向蜀汉、魏国与旁观显示原文且确认后不重放',()=>{
  const merit=T.find('jf_shu_feiyi_hanzhong');
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=6000;E.tick(saved.war,0);assert(saved.war.research.shu.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'费祎驻汉中');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'汉中 · 军府 · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'清点军粮，修整城防');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('蜀国秦岭秋防记事窗向蜀汉、魏国与旁观显示，功业只列在蜀国名下',()=>{
  const merit=T.find('jf_qinling_autumn_defense');
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=1700;E.tick(saved.war,0);
    assert(!saved.war.research.shu.completed.includes(merit.id),'只到236年3月不会自动完成受袭功业');
    saved.war.research.shu.completed.push(merit.id);saved.war.research.shu.eventAt[merit.id]=saved.war.time;
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true,'三种视角共用受袭功业记事窗');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 军情 · 蜀');
    assert.equal(nodes['jiufa-merit-title'].textContent,merit.name);
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,7);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-effect'].textContent,'敌军进犯，蜀汉整顿秦岭沿线守备，调度兵马粮草，以备后续战事。');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'整顿守备，策应前线');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const html=nodes['scenario-184-research'].innerHTML;
    if(player===null){const shu=/data-observer-merit="shu"[\s\S]*?<\/details>/.exec(html);assert(shu&&shu[0].includes('is-done">秦岭秋防'),'旁观功业栏把本条列在蜀国名下');}
    else if(player==='shu')assert(html.includes('秦岭秋防')&&html.includes('已达成'),'蜀国功业栏列出已达成本条');
    else assert(!html.includes('秦岭秋防'),'魏国功业栏不列蜀国功业');
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后不重放');
  }
  closeDialogs();storage.clear();
});
test('蜀国姜维督军按239年纪年触发，三种视角共用朝堂记事窗',()=>{
  const merit=T.find('jf_jiangwei_general'),due=((merit.trigger.year-234)*12+merit.trigger.month-10)*100;
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player),hero=saved.war.heroes.find(h=>h.id==='s_jiangwei'),command=hero.command;
    saved.war.time=due;E.tick(saved.war,0);
    assert(saved.war.research.shu.completed.includes(merit.id),'蜀国持有姜维时，定时功业到期授予');
    assert.equal(saved.war.research.shu.eventAt[merit.id],due);assert(hero.command>=command+2);
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 大将军府 · 蜀');
    assert.equal(nodes['jiufa-merit-title'].textContent,'姜维督军');
    assert.equal((nodes['jiufa-merit-body'].innerHTML.match(/<p>/g)||[]).length,4);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`),line);
    assert.equal(nodes['jiufa-merit-effect'].textContent,'姜维受命督理北方军务，蜀军整军备粮，北面军务渐有统属。');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,'谨奉军令，整军备战');
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const html=nodes['scenario-184-research'].innerHTML;
    if(player===null){const shu=/data-observer-merit="shu"[\s\S]*?<\/details>/.exec(html);assert(shu&&shu[0].includes('is-done">姜维督军'),'旁观功业栏把本条列在蜀国名下');}
    else if(player==='shu')assert(html.includes('姜维督军')&&html.includes('已达成'),'蜀国功业栏列出已达成本条');
    else assert(!html.includes('姜维督军'),'魏国功业栏不列蜀国功业');
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后不重放');
  }
  closeDialogs();storage.clear();
});
test('路线二四处失守记事按顺序显示并确认，三种视角存读档不重放',()=>{
  const ids=['jf_shu_branch_hanzhong_lost','jf_shu_branch_yangping_lost','jf_shu_branch_baishui_lost','jf_shu_branch_jiameng_lost'],route='jf_shu_route_choice';
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();
    const saved=G.forScenario(SJ).create(player),war=saved.war;
    war.time=5200;
    war.research.shu.completed.push(route);
    (war.research.shu.eventAt??={})[route]=war.time;
    assert(E.chooseEventOption(war,'shu',route,'alternate').ok);
    assert.deepEqual(war.jiufaBranchLossEligibility,{hanzhong:true,yangping:true,baishui:true,jiameng:true});
    war.time=5201;
    for(const id of ids){war.research.shu.completed.push(id);war.research.shu.eventAt[id]=war.time;}
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(id=>!ids.includes(id)&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));
    assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    for(const id of ids){
      const merit=T.find(id);assert(merit?.eventDialog,id);
      assert.equal(nodes['jiufa-merit-event'].open,true,id);
      assert.equal(nodes['jiufa-merit-title'].textContent,merit.eventDialog.title??merit.name);
      assert.equal(nodes['jiufa-merit-caption'].textContent,merit.eventDialog.caption+' · 蜀');
      for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes('<p>'+line+'</p>'),id);
      assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);
      nodes['jiufa-merit-confirm'].onclick();
      assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id));
    }
    assert.equal(nodes['jiufa-merit-event'].open,false);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
    const html=nodes['scenario-184-research'].innerHTML;
    if(player===null){
      const start=html.indexOf('data-observer-merit="shu"'),end=html.indexOf('</details>',start);
      assert(start>=0&&end>start&&ids.every(id=>html.slice(start,end).includes('is-done">'+T.find(id).name)));
    }else if(player==='shu'){
      assert(ids.every(id=>html.includes(T.find(id).name)));
    }else{
      assert(ids.every(id=>!html.includes(T.find(id).name)));
    }
    assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,false,'确认后读档不重放');
  }
  closeDialogs();storage.clear();
});
test('阳平关失守后傅佥殉国军报依次展示，确认后读档不重播',()=>{
  const ids=['jf_shu_branch_yangping_lost','jf_shu_branch_fuqian_fallen'],route='jf_shu_route_choice';
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();
    const saved=G.forScenario(SJ).create(player),war=saved.war;
    war.time=5200;war.research.shu.completed.push(route);(war.research.shu.eventAt??={})[route]=war.time;
    assert(E.chooseEventOption(war,'shu',route,'alternate').ok);
    const origin=E.city(war,'chencang'),target=E.city(war,'yangping');
    Object.assign(origin,{owner:'wei',governor:null,troops:1000,grain:10000,money:5000});
    Object.assign(target,{troops:0,governor:null});
    assert(E.send(war,origin.id,target.id,.4,null,[],null,true));
    war.time=5201;war.armies.at(-1).progress=1;E.tick(war,0);
    assert(ids.every(id=>war.research.shu.completed.includes(id)),'实际攻占应授予两条功业');
    assert.equal(war.heroes.find(h=>h.id==='fuqian').arrival.status,'dead');
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(id=>!ids.includes(id)&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));
    assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    for(const id of ids){
      const merit=T.find(id);
      assert.equal(nodes['jiufa-merit-event'].open,true,id);
      assert.equal(nodes['jiufa-merit-title'].textContent,merit.name);
      assert.equal(nodes['jiufa-merit-caption'].textContent,merit.eventDialog.caption+' · 蜀');
      assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);
      assert.equal(nodes['jiufa-merit-confirm'].textContent,merit.eventDialog.confirmLabel);
      for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes('<p>'+line+'</p>'),id);
      nodes['jiufa-merit-confirm'].onclick();
      assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id),id);
    }
    assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,false,'读档不重复弹出');
  }
  closeDialogs();storage.clear();
});
test('旁观者可以在路线功业弹窗选择第二路线',()=>{
  closeDialogs();storage.clear();
  const session=G.forScenario(SJ).create(null),war=session.war,id='jf_shu_route_choice';
  war.time=5200;E.tick(war,0);
  assert(war.research.shu.completed.includes(id));
  assert.equal(war.research.shu.eventChoices?.[id],undefined);
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));
  assert.equal(context.enterScenario253(null),true,nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-event'].open,true);
  assert.equal(nodes['jiufa-merit-choices'].hidden,false);
  assert(nodes['jiufa-merit-choices'].innerHTML.includes('data-merit-choice="alternate"'));
  nodes['jiufa-merit-choices'].onclick({target:{closest:()=>({dataset:{meritChoice:'alternate'}})}});
  const saved=JSON.parse(storage.get(SJ.saveKey));
  assert.equal(saved.war.research.shu.eventChoices[id],'alternate');
  assert(saved.war.research.wei.completed.includes('jf_wei_branch_mobilization'));
  assert.equal(nodes['jiufa-merit-event'].open,false);
  closeDialogs();storage.clear();
});
test('白水选线前已失时南中复叛紧接路线择定弹出并只确认一次',()=>{
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();
    const session=G.forScenario(SJ).create(player),war=session.war,route='jf_shu_route_choice',revolt='jf_shu_branch_nanzhong_revolt';
    const pass=E.city(war,'baishui');pass.owner='wei';pass.governor=null;
    for(const h of war.heroes)if(h.owner==='shu'&&h.city==='baishui')h.city='chengdu';
    war.time=5200;E.tick(war,0);assert(war.research.shu.completed.includes(route));
    session.openingEventAcknowledged=true;
    session.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(key=>key!==route&&T.find(key)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-title'].textContent,T.find(route).name);
    nodes['jiufa-merit-choices'].onclick({target:{closest:()=>({dataset:{meritChoice:'alternate'}})}});
    assert.equal(nodes['jiufa-merit-event'].open,true,'路线确认后应直接接续举国赴难');
    assert.equal(nodes['jiufa-merit-title'].textContent,'举国赴难');
    nodes['jiufa-merit-confirm'].onclick();
    assert.equal(nodes['jiufa-merit-event'].open,true,'举国赴难确认后应接续南中军报');
    assert.equal(nodes['jiufa-merit-title'].textContent,'南中复叛');
    assert.equal(nodes['jiufa-merit-caption'].textContent,T.find(revolt).eventDialog.caption+' · 蜀');
    assert.equal(nodes['jiufa-merit-confirm'].textContent,T.find(revolt).eventDialog.confirmLabel);
    const saved=JSON.parse(storage.get(SJ.saveKey));assert(saved.eventDialogAcknowledged.includes(route));assert(!saved.eventDialogAcknowledged.includes(revolt));assert(saved.war.research.shu.completed.includes(revolt));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(revolt));
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后读档不重播');
  }
  closeDialogs();storage.clear();
});
test('南中复叛延迟功业在三种视角展示完整军报，确认后读档不重播',()=>{
  const route='jf_shu_route_choice',loss='jf_shu_branch_baishui_lost',id='jf_shu_branch_nanzhong_revolt',merit=T.find(id);
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const session=G.forScenario(SJ).create(player),war=session.war;
    war.time=5200;war.research.shu.completed.push(route);(war.research.shu.eventAt??={})[route]=war.time;
    assert(E.chooseEventOption(war,'shu',route,'alternate').ok);
    war.time=5201;war.research.shu.completed.push(loss);war.research.shu.eventAt[loss]=war.time;
    const pass=E.city(war,'baishui');pass.owner='wei';pass.governor=null;
    for(const h of war.heroes)if(h.owner==='shu'&&h.city==='baishui')h.city='chengdu';
    war.time=5230.99;E.tick(war,0);assert(!war.research.shu.completed.includes(id));
    war.time=5231;E.tick(war,0);assert(war.research.shu.completed.includes(id));
    session.openingEventAcknowledged=true;
    session.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,merit.name);
    assert.equal(nodes['jiufa-merit-caption'].textContent,merit.eventDialog.caption+' · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes('<p>'+line+'</p>'));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id));
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后读档不重播');
  }
  closeDialogs();storage.clear();
});
test('举国赴难在三种视角显示固定军报，确认后读档不重播',()=>{
  const route='jf_shu_route_choice',id='jf_shu_branch_jiange_mobilization',merit=T.find(id);
  assert(merit?.eventDialog);assert.equal(merit.name,'举国赴难');
  for(const player of ['shu','wei',null]){
    closeDialogs();storage.clear();const session=G.forScenario(SJ).create(player),war=session.war;
    war.time=5200;war.research.shu.completed.push(route);(war.research.shu.eventAt??={})[route]=war.time;
    assert(E.chooseEventOption(war,'shu',route,'alternate').ok);
    const pass=E.city(war,'baishui');pass.owner='wei';pass.governor=null;
    for(const h of war.heroes)if(h.owner==='shu'&&h.city==='baishui')h.city='chengdu';
    // 固定文案：人物没有处于剧情所描写的地点，也不阻碍功业与军报。
    for(const h of war.heroes)if(['liushan','feiyi','s_jiangwei'].includes(h.id)&&h.owner==='shu'){
      for(const c of war.cities)if(c.governor===h.id)c.governor=null;
      h.city=h.id==='s_jiangwei'?'chengdu':'zitong';
    }
    E.tick(war,0);assert(war.research.shu.completed.includes(id));
    session.openingEventAcknowledged=true;
    session.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(key=>key!==id&&T.find(key)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253(player),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,merit.name);
    assert.equal(nodes['jiufa-merit-caption'].textContent,merit.eventDialog.caption+' · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);
    assert.equal(nodes['jiufa-merit-confirm'].textContent,merit.eventDialog.confirmLabel);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes('<p>'+line+'</p>'));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(nodes['jiufa-merit-event'].open,false);
    assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id));
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false,'确认后读档不重播');
  }
  closeDialogs();storage.clear();
});
test('魏廷总动员科技卡标明由功业完成',()=>{
  closeDialogs();storage.clear();const session=G.forScenario(SJ).create('wei');
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253('wei'),true);
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'faction'}}:null}});
  const html=nodes['scenario-184-research'].innerHTML;
  assert(html.includes('魏廷总动员'));assert(html.includes('由功业自动完成'));assert(html.includes('山河抉择：路线二：历史架空'));
  assert(html.includes('须由功业事件授予'));
  for(const id of ['jf_wei_branch_mobilization','jf_wei_branch_logistics','jf_wei_branch_gate_assault']){
    const card=html.match(new RegExp('<article class="scenario-tech-node [^"]+" data-tech="'+id+'">[\\s\\S]*?</article>'))?.[0];
    assert(card,'应显示科技卡：'+id);
    assert(card.includes('<span class="scenario-tech-exclusive">路线二专属</span>'),'路线二科技应显示专属标记：'+id);
  }
  const normalCard=html.match(/<article class="scenario-tech-node [^"]+" data-tech="jf_wei_guanzhong_drill">[\s\S]*?<\/article>/)?.[0];
  assert(normalCard,'应显示普通科技卡');
  assert(!normalCard.includes('scenario-tech-exclusive'),'普通科技不应显示专属标记');
  closeDialogs();storage.clear();
});
test('西向之议记事窗给出两条国策，择定一条才落档且不重放',()=>{
  storage.clear();
  const api=G.forScenario(SJ),xixiang=T.find('jf_xixiang'),west=xixiang.choice.options.find(o=>o.id==='west'),build=xixiang.choice.options.find(o=>o.id==='build');
  const session=api.create('shu'),due=((xixiang.trigger.year-session.war.startYear)*12+xixiang.trigger.month-session.war.startMonth)*100;
  for(let i=0;i<3000&&session.war.time<due-1e-6;i++)G.tick(session,.25);
  assert.equal(session.war.time,due);
  assert(session.war.research.shu.completed.includes('jf_xixiang'));
  assert.equal(session.war.research.shu.eventChoices,undefined,'玩家方授予时不代定国策');
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>id!=='jf_xixiang'&&T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));
  assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-event'].open,true);
  assert.equal(nodes['jiufa-merit-title'].textContent,xixiang.name);
  assert.equal(nodes['jiufa-merit-effect'].textContent,xixiang.eventDialog.effectText,'未择定时摘要不写既定国策');
  assert.equal(nodes['jiufa-merit-choices'].hidden,false);
  assert.equal((nodes['jiufa-merit-choices'].innerHTML.match(/data-merit-choice/g)||[]).length,2);
  for(const o of xixiang.choice.options){assert(nodes['jiufa-merit-choices'].innerHTML.includes(`<strong>${o.label}</strong></button>`),o.id);assert(!nodes['jiufa-merit-choices'].innerHTML.includes(o.description),o.id);}
  assert.equal(nodes['jiufa-merit-confirm'].hidden,true,'待择定时不给确认按钮');
  assert.equal(nodes['jiufa-merit-footer'].hidden,true,'待择定时不留下空的页脚分隔线');
  nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-event'].open,true,'未择定不能绕过国策');
  assert.equal(nodes['scenario-184-play-status'].textContent,'须在两条国策中择定其一。');
  assert.equal(JSON.parse(storage.get(SJ.saveKey)).war.research.shu.eventChoices,undefined,'拒绝的确认不落档');
  const choose=id=>nodes['jiufa-merit-choices'].onclick({target:{closest:()=>({dataset:{meritChoice:id}})}});
  choose('north');
  assert.equal(nodes['jiufa-merit-event'].open,true,'目录外的选项无效');
  assert.equal(nodes['scenario-184-play-status'].textContent,'国策选项无效');
  choose('build');
  assert.equal(nodes['jiufa-merit-event'].open,false);
  const saved=JSON.parse(storage.get(SJ.saveKey));
  assert.equal(saved.war.research.shu.eventChoices.jf_xixiang,'build');
  assert.equal(saved.eventDialogAcknowledged.at(-1),'jf_xixiang','择定与已读在同一次点击写入');
  assert.equal(nodes['scenario-184-play-status'].textContent,`国策已定：${build.label}。`);
  // 功业栏把既定国策写在卡片上，未选的另一条不冒充生效。
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
  const merits=nodes['scenario-184-research'].innerHTML;
  assert(merits.includes('已达成 · 已择定')&&merits.includes(`既定「${build.label}」`)&&merits.includes(build.description),merits.slice(0,600));
  assert(!merits.includes(`既定「${west.label}」`),'未择定的西向不写成生效');
  assert.equal(context.enterScenario253('shu'),true);
  assert.equal(nodes['jiufa-merit-event'].open,false,'已择定并确认的记事不重放');
  closeDialogs();storage.clear();
});
test('汉中议粮记事窗按汉中现有粮钱禁用不足的北运选项',()=>{
  storage.clear();const api=G.forScenario(SJ),merit=T.find('jf_hanzhong_grain'),session=api.create('shu');
  session.war.time=((merit.trigger.year-session.war.startYear)*12+merit.trigger.month-session.war.startMonth)*100;
  G.tick(session,0);assert(session.war.research.shu.completed.includes(merit.id),'235年10月授予汉中议粮');
  const h=E.city(session.war,'hanzhong');h.grain=799;h.money=300;
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
  assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'汉中议粮');
  assert(nodes['jiufa-merit-choices'].innerHTML.includes('data-merit-choice="expedition" disabled'),'汉中粮不足时北运按钮禁用');
  assert(nodes['jiufa-merit-choices'].innerHTML.includes('data-merit-choice="farming"'),'劝农选项仍可选');
  nodes['jiufa-merit-choices'].onclick({target:{closest:()=>({dataset:{meritChoice:'expedition'}})}});
  assert.equal(nodes['jiufa-merit-event'].open,true,'即使模拟绕过禁用按钮，引擎仍拒绝资源不足的选择');
  assert.equal(nodes['scenario-184-play-status'].textContent,'汉中粮不足');
  const saved=JSON.parse(storage.get(SJ.saveKey));assert.equal(saved.war.research.shu.eventChoices?.[merit.id],undefined);
  assert.equal(E.city(saved.war,'hanzhong').grain,799);assert.equal(E.city(saved.war,'hanzhong').money,300);
  closeDialogs();storage.clear();
});
test('辽东用兵显示魏国消息，确认后读档不重放',()=>{
  const merit=T.find('jf_wei_liaodong');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);saved.war.time=4100;E.tick(saved.war,0);
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'辽东用兵');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 魏境消息 · 魏');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'留意魏境军情');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('魏主过世记事完整显示并且确认后不重放',()=>{
  const merit=T.find('jf_wei_ruler_death');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);saved.war.time=3900;E.tick(saved.war,0);
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'魏主过世');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 消息 · 魏');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'继续探听魏廷消息');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('静观魏廷显示两项择定，选择落档且读档不重放',()=>{
  const merit=T.find('jf_shu_watch_wei');
  for(const option of merit.choice.options){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create('shu');saved.war.time=4000;E.tick(saved.war,0);
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253('shu'),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'静观魏廷');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 大将军府 · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    for(const o of merit.choice.options){assert(nodes['jiufa-merit-choices'].innerHTML.includes(`data-merit-choice="${o.id}"`));assert(nodes['jiufa-merit-choices'].innerHTML.includes(o.label));}
    nodes['jiufa-merit-choices'].onclick({target:{closest:()=>({dataset:{meritChoice:option.id}})}});
    const loaded=JSON.parse(storage.get(SJ.saveKey));assert.equal(loaded.war.research.shu.eventChoices[merit.id],option.id);
    assert.equal(nodes['jiufa-merit-event'].open,false);assert.equal(context.enterScenario253('shu'),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('关中转粮同时达标后弹窗，确认读档不重复扣粮',()=>{
  const merit=T.find('jf_wei_guanzhong_grain');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);saved.war.time=7499.75;E.tick(saved.war,0);
    for(const [id,minimum] of Object.entries(merit.trigger.requiresSiteGrain))E.city(saved.war,id).grain=minimum;
    E.tick(saved.war,0);assert(!saved.war.research.wei.completed.includes(merit.id));
    E.tick(saved.war,.25);assert(saved.war.research.wei.completed.includes(merit.id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'关中转粮');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'成都 · 魏境消息 · 魏');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'留意关中粮道');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();const before=JSON.parse(storage.get(SJ.saveKey)).war.cities.find(c=>c.id==='wei-rear').grain;
    assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
    assert.equal(JSON.parse(storage.get(SJ.saveKey)).war.cities.find(c=>c.id==='wei-rear').grain,before);
  }
  closeDialogs();storage.clear();
});
test('遥望凉州占有任意目标后显示汉中军议并在确认后不重放',()=>{
  const merit=T.find('jf_shu_liangzhou');
  for(const player of ['shu',null]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);saved.war.time=3899.75;E.tick(saved.war,0);
    const wudu=E.city(saved.war,'wudu');wudu.owner='shu';wudu.governor=null;delete wudu.skillEvents;E.tick(saved.war,.25);
    assert(saved.war.research.shu.completed.includes(merit.id));saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id&&T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    assert.equal(nodes['jiufa-merit-event'].open,true);assert.equal(nodes['jiufa-merit-title'].textContent,'遥望凉州');
    assert.equal(nodes['jiufa-merit-caption'].textContent,'汉中 · 军议 · 蜀');
    assert.equal(nodes['jiufa-merit-effect'].textContent,merit.eventDialog.effectText);assert.equal(nodes['jiufa-merit-confirm'].textContent,'探查陇右，筹备粮道');
    for(const line of merit.eventDialog.body)assert(nodes['jiufa-merit-body'].innerHTML.includes(`<p>${line}</p>`));
    nodes['jiufa-merit-confirm'].onclick();assert.equal(context.enterScenario253(player),true);assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
test('长功业与连续记事打开时聚焦标题并重置到开头',()=>{
  closeDialogs();storage.clear();const saved=G.forScenario(SJ).create('shu');
  const due=id=>{const g=T.find(id).trigger;return ((g.year-saved.war.startYear)*12+g.month-saved.war.startMonth)*100;};
  saved.war.time=due('jf_wei_ruler_death');E.tick(saved.war,0);saved.war.time=Math.max(saved.war.time+1,due('jf_shu_watch_wei'));E.tick(saved.war,0);
  const pending=['jf_wei_ruler_death','jf_shu_watch_wei'];saved.openingEventAcknowledged=true;
  saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>!pending.includes(id)&&T.find(id)?.eventDialog);
  nodes['jiufa-merit-event'].scrollTop=900;storage.set(SJ.saveKey,JSON.stringify(saved));assert(context.enterScenario253('shu'));
  assert.equal(nodes['jiufa-merit-title'].textContent,'魏主过世');assert.equal(nodes['jiufa-merit-event'].scrollTop,0);
  assert.equal(nodes['jiufa-merit-title'].focusOptions.preventScroll,true);
  nodes['jiufa-merit-event'].scrollTop=1200;nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-title'].textContent,'静观魏廷');assert.equal(nodes['jiufa-merit-event'].scrollTop,0,'择定型记事也从顶部显示');
  const html=fs.readFileSync('index.html','utf8');
  assert.match(html,/id="jiufa-merit-title"[^>]*tabindex="-1"[^>]*autofocus/);
  assert(!/id="jiufa-merit-confirm"[^>]*autofocus/.test(html));
  closeDialogs();storage.clear();
});
test('邓艾督屯向蜀汉报送斥候军情，并在天水显示储层',()=>{
  closeDialogs();storage.clear();
  const merit=T.find('jf_wei_dengai_tuntian'),session=G.forScenario(SJ).create('shu');
  session.war.time=((merit.trigger.year-session.war.startYear)*12+merit.trigger.month-session.war.startMonth)*100;
  G.tick(session,0);
  assert(session.war.research.wei.completed.includes(merit.id));
  session.war.heroes.find(h=>h.id==='dengai').jiufaReserveGrain=600;
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>id!==merit.id);
  storage.set(SJ.saveKey,JSON.stringify(session));
  assert.equal(context.enterScenario253('shu'),true);
  assert.equal(nodes['jiufa-merit-title'].textContent,'邓艾督屯');
  assert(nodes['jiufa-merit-caption'].textContent.includes('汉中 · 都督府'));
  assert(nodes['jiufa-merit-body'].innerHTML.includes('从陇右回来的斥候'));
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'传令各关，留意山道。');
  nodes['jiufa-merit-confirm'].onclick();
  clickCity('tianshui');
  assert(details().innerHTML.includes('储 2/5'));
  closeDialogs();storage.clear();
});
test('街亭立营达标后向蜀汉显示记事',()=>{
  closeDialogs();storage.clear();
  const session=G.forScenario(SJ).create('shu'),id='jf_shu_jieting_camp';
  for(const site of ['tianshui','shanggui','jieting']){
    const c=E.city(session.war,site);c.owner='shu';c.governor=null;
  }
  E.city(session.war,'jieting').troops=350;
  G.tick(session,0);
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(key=>key!==id);
  storage.set(SJ.saveKey,JSON.stringify(session));
  assert.equal(context.enterScenario253('shu'),true);
  assert.equal(nodes['jiufa-merit-title'].textContent,'街亭立营');
  assert.equal(nodes['jiufa-merit-confirm'].textContent,'安营点粮');
  nodes['jiufa-merit-confirm'].onclick();
  assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id));
  closeDialogs();storage.clear();
});
test('所有功业记事使用简短玩家文案，不泄漏数值或AI机制',()=>{
  const events=Object.values(T.factionTreesJiufa).flat().filter(t=>t.eventDialog);
  assert.equal(events.length,63);
  for(const t of events){
    const text=t.eventDialog.effectText;
    assert(typeof text==='string'&&text.length>0&&text.length<=(['jf_jiangwan_hanzhong','jf_wei_ruler_death'].includes(t.id)?60:40),t.id);
    assert(!/[0-9%×]|AI|自动达成|自动完成|中立|概率|倍率/.test(text),t.id);
    assert.notEqual(text,t.description,t.id);
  }
});
test('已完成改善后科技卡显示目标科技当前数值',()=>{
  for(const player of ['shu','wei']){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create(player);
    saved.war.time=7500;E.tick(saved.war,0);
    saved.war.research.shu.completed.push('jf_shu_shoushi');
    if(player==='shu')assert(E.chooseEventOption(saved.war,'shu','jf_hanzhong_grain','expedition').ok,'择定北运后改善远征');
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(saved.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));assert.equal(context.enterScenario253(player),true);
    nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
    nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'faction'}}:null}});
    const html=nodes['scenario-184-research'].innerHTML;
    if(player==='shu'){
      // 239年1月姜维督军已改善兵困马乏；汉中议粮北运与收拾旧山河也按当前择定和完成状态计入科技卡。
      const mindlow=E.technologyEffects(saved.war,'shu',T.find('jf_shu_mindlow')).supportRecovery;
      assert(Math.abs(mindlow)<1e-8,'辽东用兵改善后人心惶惶的减益已抵消');
      assert(html.includes('当前效果：民心自然恢复+0%'));
      assert(html.includes('当前效果：征兵−25%，征粮−25%，普攻伤害−15%，移动速度−25%'));
      assert(saved.war.research.shu.completed.includes('jf_shu_feiyi_hanzhong'));
      assert.match(html,/当前效果：征粮[+−]0%，税收−15%，民心自然恢复\+0%/);
      assert(html.includes('当前效果：出兵粮草消耗提高250%，出征行军费提高100%'),'择定后的出兵粮耗改善显示在远征卡片');
      assert(html.includes('前线修筑')&&html.includes('1000粮 · 500钱 · 40秒'),'蜀国科技卡展示前置达成后的研究费用与时长');
      assert(html.includes('汉中营修')&&html.includes('1200粮 · 800钱 · 60秒'),'蜀国科技卡展示汉中营修及其费用');
      assert(html.includes('陇右察防')&&html.includes('蜀军攻打魏国控制的天水'),'蜀国科技卡展示陇右察防及限定目标');
      assert(html.includes('天水攻坚')&&html.includes('陇右安集'),'蜀国科技卡展示后续天水研究');
      assert(html.includes('陇右联络'),'蜀国科技卡展示陇右联络');
    }else{
      assert(html.includes('当前效果：后方征兵、征粮、税收−15%'));
      assert(html.includes('当前效果：出兵粮草消耗提高255%，出征行军费提高90%'),'魏国功业改善后的远征数值同步显示');
      for(const name of ['关中积粮','关中转运','关陇粮道'])assert(html.includes(name),`${name}应显示在魏国科技树`);
      for(const name of ['察关测垒','汉中破防','伐蜀破垒'])assert(html.includes(name),`${name}应显示在魏国科技树`);
      for(const name of ['西线转饷','朝廷统筹','关陇通衢','秦岭破阵'])assert(html.includes(name),`${name}应显示在魏国科技树`);
      for(const name of ['关中守备','城池缮修','陇右转运','边军整备'])assert(html.includes(name),`${name}应显示在魏国科技树`);
    }
    if(player==='wei')assert(!html.includes('前线修筑'),'前线修筑不进入魏国科技树');
  }
  closeDialogs();storage.clear();
});
test('功业页把已达成的折成卡片上方的一条名单，待达成与择定型仍铺卡片',()=>{
  storage.clear();
  const api=G.forScenario(SJ),session=api.create('shu'),xixiang=T.find('jf_xixiang'),build=xixiang.choice.options.find(o=>o.id==='build');
  for(let i=0;i<4000&&session.war.time<420;i++)G.tick(session,.25);
  session.war.research.shu.eventChoices={jf_xixiang:'build'};
  const merits=T.treeFor('jiufaShu','jiufa-253').filter(t=>t.acquisition==='event'&&T.visibleMerit(t)),done=merits.filter(t=>session.war.research.shu.completed.includes(t.id));
  assert(done.some(t=>t.id==='jf_guobing')&&done.some(t=>t.id==='jf_xixiang'),'时间推进后两条定时功业应已达成');
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));
  assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
  nodes['scenario-184-research'].onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'events'}}:null}});
  const html=nodes['scenario-184-research'].innerHTML,section=html.indexOf('data-tech-branch="events"'),grid=html.indexOf('scenario-event-grid',section),cut=html.indexOf('data-event-archive',section);
  assert(section>0&&cut>section&&cut<grid,'已达成的功业折成卡片上方的一条名单');
  const archive=html.slice(section,grid),cards=html.slice(grid);
  assert(cards.includes('data-tech="jf_dajiangjun"')&&cards.includes('大将军开府'),'未达成的功业仍按详细卡片铺开');
  assert(!cards.includes('data-tech="jf_guobing"'),'已达成的普通功业不再占一张长卡片');
  assert(archive.includes(`已达成 ${done.length}/${merits.length} 项`)&&archive.includes('谁执国柄？'),'折叠名单给出计数与单行名单');
  assert(cards.includes('data-tech="jf_xixiang"')&&cards.includes('已达成 · 已择定')&&cards.includes(`既定「${build.label}」`)&&cards.includes(build.description),'择定型功业达成后仍留在主区显示既定国策');
  const panel=nodes['scenario-184-research'],readPanel=panel.querySelector;
  panel.querySelector=selector=>selector==='.scenario-event-archive'?{open:true}:null;
  for(const category of ['faction','events'])panel.onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:category}}:null}});
  assert(panel.innerHTML.includes('data-event-archive="yes" open'),'名单展开后重绘不收起');
  panel.querySelector=readPanel;
  closeDialogs();storage.clear();
});
test('九伐专属科技按剧本阶段排列并保留研究交互',()=>{
  closeDialogs();storage.clear();
  const session=G.forScenario(SJ).create('shu');session.war.time=200;E.tick(session.war,0);
  for(const c of session.war.cities)if(c.owner==='shu'){c.grain=10000;c.money=10000;}
  session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert.equal(context.enterScenario253('shu'),true);
  const panel=nodes['scenario-184-research'];
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
  panel.onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'faction'}}:null}});
  panel.onchange({target:{value:'chengdu',hasAttribute:name=>name==='data-research-city'}});
  const factionHTML=()=>{const html=panel.innerHTML,start=html.indexOf('data-tech-branch="faction"'),end=html.indexOf('data-tech-branch="events"',start);return html.slice(start,end<0?undefined:end);};
  const before=storage.get(SJ.saveKey);
  assert.match(factionHTML(),/scenario-tech-scroll[\s\S]*scenario-tech-tree/);
  assert.match(panel.innerHTML,/→ 剧本阶段/);
  const levels=factionHTML().split('<section class="scenario-tech-level').slice(1);
  const levelOf=id=>levels.findIndex(html=>html.includes('data-tech="'+id+'"'));
  assert.equal(levelOf('jf_shu_frontworks'),0);
  assert.equal(levelOf('jf_shu_longyou_liaison'),1);
  assert.equal(levelOf('jf_shu_longyou_scout'),1);
  assert.match(factionHTML(),/data-tech="jf_shu_longyou_scout"[^]*?前置 · 陇右联络<\/small>/);
  assert.equal(levelOf('jf_shu_tianshui_assault'),2);
  assert.equal(levelOf('jf_shu_longshan_rations'),3);
  assert.equal(levelOf('jf_shu_anding_siege_tools'),3);
  assert.equal(levelOf('jf_shu_wei_river_engines'),3);
  assert.equal(levelOf('jf_shu_changan_encirclement'),3);
  assert(levelOf('jf_shu_hanzhong_repair')>levelOf('jf_shu_frontworks'),'汉中营修排在前置研究之后');
  assert.match(factionHTML(),/class="scenario-tech-node completed" data-tech="jf_shu_mindlow"/);
  assert.match(factionHTML(),/class="scenario-tech-node locked" data-tech="jf_shu_tianshui_assault"/);
  assert.match(factionHTML(),/class="scenario-tech-node available" data-tech="jf_shu_shoushi"/);
  const liveCity=E.city(context.__testResearchState().war,'chengdu');
  liveCity.grain=0;context.__testResearchRefresh();
  assert.match(factionHTML(),/class="scenario-tech-node locked" data-tech="jf_shu_shoushi"/);
  liveCity.grain=10000;context.__testResearchRefresh();
  assert.match(factionHTML(),/class="scenario-tech-node available" data-tech="jf_shu_shoushi"/);
  assert.equal(storage.get(SJ.saveKey),before,'阶段树浏览与刷新不修改战局存档');
  panel.onclick({target:{closest:selector=>selector==='[data-research]'?{dataset:{research:'jf_shu_shoushi'}}:null}});
  assert.equal(JSON.parse(storage.get(SJ.saveKey)).war.research.shu.active.id,'jf_shu_shoushi');
  assert.match(factionHTML(),/class="scenario-tech-node running" data-tech="jf_shu_shoushi"/);
  closeDialogs();storage.clear();
});
test('九伐魏国科技按实际开放阶段分列，战场条件型科技不挤在基础栏',()=>{
  closeDialogs();storage.clear();
  assert(context.enterScenario253('wei',true));closeDialogs();
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
  const panel=nodes['scenario-184-research'];
  panel.onclick({target:{closest:selector=>selector==='[data-tech-category]'?{dataset:{techCategory:'faction'}}:null}});
  const html=panel.innerHTML.split('data-tech-branch="faction"')[1].split('data-tech-branch="events"')[0];
  const levels=html.split('<section class="scenario-tech-level').slice(1);
  const levelOf=id=>levels.findIndex(level=>level.includes('data-tech="'+id+'"'));
  assert.equal(levelOf('jf_wei_guanzhong_drill'),0);
  assert.equal(levelOf('jf_wei_breach_engines'),1);
  assert.equal(levelOf('jf_wei_court_coordination'),2);
  assert.equal(levelOf('jf_wei_shanggui_defense'),2);
  assert.equal(levelOf('jf_wei_anding_forts'),3);
  assert.equal(levelOf('jf_wei_changan_redoubts'),3);
  closeDialogs();storage.clear();
});
test('九伐可保存自动补给开关和留存比例，并说明粮钱普通兵补给',()=>{
  storage.clear();closeDialogs();assert(context.enterScenario253('shu'));clickCity('chengdu');
  assert.match(details().innerHTML,/后方自动补给/);assert.match(details().innerHTML,/粮草、金钱与普通兵/);assert.match(details().innerHTML,/粮草实际到位后再运兵/);
  clickDetails({dataset:{},hasAttribute:key=>key==='data-auto-supply-toggle'});
  assert.deepEqual(JSON.parse(storage.get(SJ.saveKey)).war.playerSupply,{enabled:true,keepRatio:.2});
  clickDetails({dataset:{autoSupplyKeep:'0.5'},hasAttribute:()=>false});
  assert.deepEqual(JSON.parse(storage.get(SJ.saveKey)).war.playerSupply,{enabled:true,keepRatio:.5});
  clickDetails({dataset:{},hasAttribute:key=>key==='data-auto-supply-toggle'});
  assert.deepEqual(JSON.parse(storage.get(SJ.saveKey)).war.playerSupply,{enabled:false,keepRatio:.5});
  closeDialogs();storage.clear();
});
test('对局驻将与随军武将展示伤势及伐忍守储整，读数随状态更新',()=>{
  closeDialogs();storage.clear();assert(context.enterScenario253('shu',true));closeDialogs();
  const session=context.__testResearchState(),w=session.war,j=w.heroes.find(h=>h.id==='s_jiangwei');
  j.injuryRemaining=73.2;j.skillValleys={'s_jiangwei.jiufa':3};clickCity(j.city);
  assert(details().innerHTML.includes('受伤 · 74秒'));assert(details().innerHTML.includes('伐 3/9'));assert(details().innerHTML.includes('脱战时间'));
  j.injuryRemaining=0;j.skillValleys={'s_jiangwei.jiufa':4};clickCity(j.city);
  assert(!details().innerHTML.includes('受伤 ·'));assert(details().innerHTML.includes('伐 4/9'));
  const sima=w.heroes.find(h=>h.id==='sima');sima.jiufaRen=2;clickCity(sima.city);assert(details().innerHTML.includes('忍 2/9'));
  const wang=w.heroes.find(h=>h.id==='wangping');wang.jiufaGuard=2;clickCity(wang.city);assert(details().innerHTML.includes('守 2/5'));
  const liao=w.heroes.find(h=>h.id==='liaohua');liao.jiufaZheng=3;clickCity(liao.city);assert(details().innerHTML.includes('整 3/5'));
  const from=E.city(w,j.city);from.troops=800;from.grain=10000;from.money=3000;
  assert(E.send(w,from.id,'hanzhong',.3,j.id));j.injuryRemaining=40;
  const army=w.armies.at(-1);nodes['scenario-184-play-armies'].onclick({target:{closest:()=>({dataset:{armyCard:army.id}})}});
  const html=nodes['scenario-184-army-inspector'].innerHTML;assert(html.includes('伐 4/9'));assert(html.includes('受伤 · 40秒'));
  closeDialogs();storage.clear();
});
test('武将详情直接调遣并点击地图目标执行，敌将与调遣中不可调遣',()=>{
  storage.clear();closeDialogs();assert(context.enterScenario253('shu'));closeDialogs();
  const {war:w}=context.__testResearchState(),h=w.heroes.find(x=>x.id==='s_jiangwei'),from=h.city;
  const enemy=w.heroes.find(x=>x.owner==='wei'&&x.city);clickCity(enemy.city);
  details().onclick({target:{closest:()=>({dataset:{heroDetail:enemy.id}})}});assert.equal(nodes['detail-transfer'].hidden,true,'敌方武将不可调遣');nodes['detail-close'].onclick();
  clickCity(from);details().onclick({target:{closest:()=>({dataset:{heroDetail:h.id}})}});
  assert(nodes['hero-detail'].open);assert.equal(nodes['detail-transfer'].hidden,false);
  nodes['detail-transfer'].onclick();assert.equal(nodes['hero-detail'].open,false);
  clickCity('changan');assert.equal(h.city,from,'敌城不可调遣');
  const dest=w.cities.find(c=>c.owner==='shu'&&c.id!==from&&E.friendlyRoute(w,from,c.id,'shu',true));assert(dest);
  clickCity(dest.id);assert.equal(h.transfer?.destination,dest.id);assert.equal(h.city,null);
  assert.equal(JSON.parse(storage.get(SJ.saveKey)).war.heroes.find(x=>x.id===h.id).transfer.destination,dest.id);
  const roster=nodes['scenario-184-play-heroes'];roster.onclick({target:{closest:()=>({dataset:{heroDetail:h.id}})}});
  assert.equal(nodes['detail-transfer'].hidden,true,'调遣中不可再次下令');nodes['detail-close'].onclick();
  context.HeroDetailViewer.open(h.id);assert.equal(nodes['detail-transfer'].hidden,true,'图鉴不能沿用局内按钮');nodes['detail-close'].onclick();
  closeDialogs();storage.clear();
});
test('九伐武将详情从驻城、名册、随军显示专属机制与实时层数',()=>{
  closeDialogs();storage.clear();assert(context.enterScenario253(null,true));closeDialogs();
  const {war:w}=context.__testResearchState(),detail=nodes['detail-scenario'];
  const hero=id=>w.heroes.find(h=>h.id===id),close=()=>nodes['detail-close'].onclick();
  function clickHero(container,id){
    container.onclick({target:{closest:selector=>['button','[data-hero-detail]'].includes(selector)?{dataset:{heroDetail:id}}:null}});
    assert(nodes['hero-detail'].open);
  }
  const sima=hero('sima');sima.jiufaRen=6;clickCity(sima.city);clickHero(details(),'sima');
  assert.match(detail.innerHTML,/忍 6\/9 · 待高平陵之变/);
  assert.match(detail.innerHTML,/后发制人/);
  close();
  clickCity(hero('wangping').city);clickHero(details(),'wangping');
  assert.match(detail.innerHTML,/守 0\/5 · 待王平督汉中/);
  assert.match(detail.innerHTML,/白水关、葭萌关/);
  close();
  hero('liaohua').jiufaZheng=3;clickHero(details(),'liaohua');
  assert.match(detail.innerHTML,/整 3\/5/);
  assert.match(detail.innerHTML,/每满40人/);
  close();
  const deng=hero('dengai'),roster=nodes['scenario-184-play-heroes'];
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'forces'}})}});
  assert.match(roster.innerHTML,/<button[^>]*data-hero-detail="dengai"/);
  clickHero(roster,'dengai');
  assert.match(detail.innerHTML,/储 0\/5 · 待邓艾督屯/);
  close();
  w.research.wei.completed.push('jf_wei_dengai_tuntian');
  deng.jiufaReserveGrain=750;
  clickHero(roster,'dengai');
  assert.match(detail.innerHTML,/储 2\/5/);
  assert.match(detail.innerHTML,/150 \/ 300 粮/);
  close();
  deng.city='chencang';
  const from=E.city(w,deng.city);from.troops=1000;from.grain=10000;from.money=3000;
  assert(E.send(w,from.id,'yangping',.3,deng.id,[],null,true));
  const army=w.armies.at(-1);
  nodes['scenario-184-play-armies'].onclick({target:{closest:()=>({dataset:{armyCard:army.id}})}});
  const inspector=nodes['scenario-184-army-inspector'];
  assert.match(inspector.innerHTML,/<button[^>]*data-hero-detail="dengai"/);
  clickHero(inspector,'dengai');
  assert.match(detail.innerHTML,/随军储 2\/5/);
  assert.match(detail.innerHTML,/首击加成待用/);
  close();
  clickHero(roster,'s_jiangwei');
  assert(detail.hidden);
  assert.match(nodes['detail-skills'].innerHTML,/九伐/);
  close();
  context.HeroDetailViewer.open('dengai');
  assert(detail.hidden);
  assert.equal(detail.innerHTML,'');
  close();
  closeDialogs();storage.clear();
});
test('栈道加耗在友方增援报价、扣粮和界面提示一致，不产生远征里程',()=>{
  closeDialogs();storage.clear();context.enterScenario253('wei',true);
  const session=context.__testResearchState(),w=session.war,route='jf_shu_route_choice';
  w.time=5200;w.research.shu.completed.push(route);(w.research.shu.eventAt??={})[route]=w.time;
  assert(E.chooseEventOption(w,'shu',route,'alternate').ok);
  w.research.shu.completed.push('jf_shu_branch_burn_plank');
  const source=E.city(w,'yangping'),target=E.city(w,'baishui');
  for(const c of [source,target]){c.owner='wei';c.governor=null;}
  for(const h of w.heroes)if((h.city===source.id||h.city===target.id)&&h.owner!=='wei')h.city='chengdu';
  Object.assign(source,{grain:10000,money:5000,troops:1000});
  w.heroes.find(h=>h.id==='yanghu').city=source.id;
  const quote=G.forScenario(SJ).quote(session,'wei',source.id,target.id,300,'yanghu');
  assert(quote.ok,quote.reason);assert.equal(quote.roadGrainFactor,1.2);assert.equal(quote.expeditionDistance,undefined);
  const before=source.grain;clickCity(source.id);setDraftFields();pickTarget();clickCity(target.id);
  assert.equal(source.grain,before-quote.grain);assert.equal(w.armies.at(-1).expeditionKm,undefined);
  assert(nodes['scenario-184-play-status'].textContent.includes('栈道加耗'));
  assert(nodes['scenario-184-play-status'].textContent.includes(String(quote.grain)));
  closeDialogs();storage.clear();
});
test('quick dispatch chooses and cancels a map target, then sends the shared draft',()=>{
  context.enterScenario253('wei',true);
  const state=context.__testResearchState(),source=E.city(state.war,'shangyong');
  source.grain=5000;source.money=5000;source.troops=1000;
  clickCity('shangyong');setDraftFields();
  clickDetails({dataset:{},hasAttribute:()=>false});
  const quick=nodes['scenario-quick-dispatch'],button={closest:()=>({})};
  assert.equal(quick.hidden,false);
  assert(quick.innerHTML.includes('未含路线与远征加耗'));
  assert.match(quick.innerHTML,/选择目标/);
  quick.onclick({target:button});
  assert.match(quick.innerHTML,/取消选目标/);
  quick.onclick({target:button});
  assert.match(quick.innerHTML,/选择目标/);
  quick.onclick({target:button});
  clickCity('hanzhong');
  assert(state.war.armies.some(a=>a.hero==='yanghu'&&a.troops===300&&a.march.destination==='hanzhong'));
});
test('quick troop presets update the shared draft and respect the commander limit',()=>{
  context.enterScenario253('wei',true);
  const state=context.__testResearchState(),source=E.city(state.war,'shangyong');source.troops=400;
  clickCity('shangyong');
  details().querySelector=()=>null;
  details().querySelectorAll=()=>[];
  const quick=nodes['scenario-quick-dispatch'],choose=percent=>quick.onclick({target:{closest:selector=>selector==='[data-quick-percent]'?{dataset:{quickPercent:String(percent)}}:null}});
  for(const [percent,amount] of [[.5,180],[.7,252],[.9,360]]){choose(percent);assert.match(quick.innerHTML,new RegExp(`data-quick-troops[^>]*value="${amount}"`));}
  source.troops=2000;const limit=E.troopLimit(state.war,null);for(const [percent,amount] of [[.5,Math.floor(limit*.5)],[.7,Math.floor(limit*.7)],[.9,limit]]){choose(percent);assert.match(quick.innerHTML,new RegExp(`data-quick-troops[^>]*value="${amount}"`));}
});
test('shared dispatch draft retains councils and composition across city changes',()=>{
  context.enterScenario253('wei',true);
  const state=context.__testResearchState(),source=E.city(state.war,'shangyong');source.grain=5000;source.money=5000;source.troops=1000;
  const councils={innerHTML:''};details().querySelector=selector=>selector==='[data-councils]'?councils:null;details().querySelectorAll=()=>[];
  clickCity('shangyong');setDraftFields();
  details().oninput({target:{dataset:{unit:'cavalry'},value:'20'}});
  details().onchange({target:{dataset:{council:'huangquan.shenshichizhong',councilHero:'huangquan'},checked:true}});
  clickCity('luoyang');clickCity('shangyong');
  assert.match(councils.innerHTML,/data-council="huangquan\.shenshichizhong"[^>]*checked/);
  assert.match(details().innerHTML,/data-unit="cavalry"[^>]*value="20"/);
  assert.doesNotMatch(details().innerHTML,/data-field="(?:lead|troops)"/);
  assert.match(nodes['scenario-quick-dispatch'].innerHTML,/data-quick-troops[^>]*value="300"/);
  assert.match(nodes['scenario-quick-dispatch'].innerHTML,/option value="yanghu" selected/);
  const quick=nodes['scenario-quick-dispatch'],chooseTarget=()=>quick.onclick({target:{closest:selector=>selector==='[data-quick-target]'?{}:null}});
  chooseTarget();details().oninput({target:{dataset:{unit:'cavalry'},value:'30'}});
  assert.match(quick.innerHTML,/选择目标/);assert.match(nodes['scenario-184-play-status'].textContent,/重新选择目标/);
  chooseTarget();clickCity('hanzhong');
  const army=state.war.armies.find(a=>a.hero==='yanghu');assert(army);assert.equal(G.armyComposition(army).cavalry,30);
});
test('dispatch configuration remembers its expanded state for each city',()=>{
  context.enterScenario253('wei',true);details().querySelector=()=>null;details().querySelectorAll=()=>[];
  clickCity('shangyong');
  assert.match(details().innerHTML,/data-dispatch-city="shangyong" open/);
  let config={dataset:{dispatchCity:'shangyong'},open:true};
  details().querySelector=selector=>selector==='.scenario-dispatch-config'?config:null;
  clickCity('luoyang');config={dataset:{dispatchCity:'luoyang'},open:false};clickCity('shangyong');
  assert.match(details().innerHTML,/data-dispatch-city="shangyong" open/);
  config={dataset:{dispatchCity:'shangyong'},open:false};clickCity('shangyong');
  assert.match(details().innerHTML,/data-dispatch-city="shangyong"\s*>/);
});
test('九伐科技筛选按状态、效果和路线组合，并跟随研究条件变化',()=>{
  closeDialogs();storage.clear();assert(context.enterScenario253('shu',true));closeDialogs();
  const panel=nodes['scenario-184-research'],war=context.__testResearchState().war;
  war.time=200;E.tick(war,0);
  for(const city of war.cities)if(city.owner==='shu'){city.grain=10000;city.money=10000;}
  nodes['scenario-panel-tabs'].onclick({target:{closest:()=>({dataset:{scenarioPanel:'research'}})}});
  panel.onchange({target:{value:'chengdu',hasAttribute:name=>name==='data-research-city'}});
  const select=(kind,value)=>panel.onclick({target:{closest:selector=>selector===`[data-tech-${kind}]`?{dataset:{[{status:'techStatus',effect:'techEffect',route:'techRoute',category:'techCategory'}[kind]]:value}}:null}});
  const results=()=>panel.innerHTML.split('data-tech-branch="all"')[1].split('data-tech-branch="interior"')[0];
  select('status','available');
  assert.match(results(),/data-tech="jf_shu_shoushi"/);
  assert.doesNotMatch(results(),/scenario-tech-node (?:locked|completed|running)|scenario-event-card/);
  E.city(war,'chengdu').grain=0;context.__testResearchRefresh();
  assert.doesNotMatch(results(),/data-tech="jf_shu_shoushi"/,'资源变化后可研究列表即时刷新');
  E.city(war,'chengdu').grain=10000;context.__testResearchRefresh();
  assert.match(results(),/data-tech="jf_shu_shoushi"/);
  select('status','done');assert.match(results(),/data-tech="jf_shu_mindlow"/);
  assert.doesNotMatch(results(),/scenario-tech-node (?:available|locked|running)|scenario-event-card pending/);
  select('status','locked');assert.match(results(),/data-tech="jf_shu_branch_baishui_defense"/);
  assert.match(results(),/scenario-event-card pending/);
  select('status','all');select('effect','defense');
  assert.match(results(),/data-tech="jf_shu_branch_baishui_defense"/);
  select('effect','transport');assert.match(results(),/data-tech="jf_shu_branch_burn_plank"/);
  select('effect','all');select('route','exclude-alternate');
  assert.doesNotMatch(results(),/data-tech="jf_shu_branch_(?:baishui_defense|burn_plank|hanzhong_lost)"/);
  assert.match(results(),/data-tech="jf_shu_frontworks"/,'公共科技保留');
  select('route','current');assert.match(results(),/data-tech="jf_shu_branch_burn_plank"/,'未选路线时保留两条路线');
  (war.research.shu.eventChoices??={}).jf_shu_route_choice='normal';context.__testResearchRefresh();
  assert.doesNotMatch(results(),/data-tech="jf_shu_branch_burn_plank"/);
  war.research.shu.eventChoices.jf_shu_route_choice='alternate';context.__testResearchRefresh();
  assert.match(results(),/data-tech="jf_shu_branch_burn_plank"/);
  select('route','all');select('category','faction');
  assert.match(panel.innerHTML,/data-tech-category="faction" aria-pressed="true"/);
  closeDialogs();storage.clear();
});
test('九伐魏国按蜀国已选路线筛选跨势力专属科技',()=>{
  closeDialogs();storage.clear();assert(context.enterScenario253('wei',true));closeDialogs();
  const panel=nodes['scenario-184-research'],war=context.__testResearchState().war;
  const select=value=>panel.onclick({target:{closest:selector=>selector==='[data-tech-route]'?{dataset:{techRoute:value}}:null}});
  const results=()=>panel.innerHTML.split('data-tech-branch="all"')[1].split('data-tech-branch="interior"')[0];
  select('exclude-alternate');assert.doesNotMatch(results(),/data-tech="jf_wei_branch_gate_assault"/);
  select('current');(war.research.shu.eventChoices??={}).jf_shu_route_choice='normal';context.__testResearchRefresh();
  assert.doesNotMatch(results(),/data-tech="jf_wei_branch_gate_assault"/);
  war.research.shu.eventChoices.jf_shu_route_choice='alternate';context.__testResearchRefresh();
  assert.match(results(),/data-tech="jf_wei_branch_gate_assault"/);
  closeDialogs();storage.clear();
});
test('九伐旁观推进一年按小步结算并支持停止',()=>{
  closeDialogs();storage.clear();const session=G.forScenario(SJ).create(null);session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert(context.enterScenario253(null));
  const live=context.__testResearchState(),expected=JSON.parse(JSON.stringify(live)),api=G.forScenario(SJ),button=nodes['scenario-184-next-year'];
  assert.equal(button.hidden,false);for(let i=0;i<20;i++)api.tick(expected,.25);
  button.onclick();assert.equal(button.textContent,'停止推进');scenarioTimer();button.onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(live)),expected);assert.equal(button.textContent,'推进一年');
  scenarioTimer();assert.equal(live.war.time,5);closeDialogs();storage.clear();
});
test('九伐旁观推进到功业记事时立即暂停，确认后继续',()=>{
  closeDialogs();storage.clear();const session=G.forScenario(SJ).create(null);session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert(context.enterScenario253(null));
  const live=context.__testResearchState();live.war.time=99.75;nodes['scenario-184-next-year'].onclick();scenarioTimer();
  assert.equal(live.war.time,100);assert.equal(nodes['jiufa-merit-event'].open,true);
  scenarioTimer();assert.equal(live.war.time,100,'弹窗期间不能继续推进');
  for(let i=0;i<10&&nodes['jiufa-merit-event'].open;i++)nodes['jiufa-merit-confirm'].onclick();
  assert.equal(nodes['jiufa-merit-event'].open,false,'连续功业逐条确认');
  scenarioTimer();assert(live.war.time>100,'确认后继续剩余的一年');
  nodes['scenario-184-next-year'].onclick();closeDialogs();storage.clear();
});
test('九伐旁观推进恰好一年后自动停止',()=>{
  closeDialogs();storage.clear();const session=G.forScenario(SJ).create(null);session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert(context.enterScenario253(null));
  const live=context.__testResearchState(),api=G.forScenario(SJ),tick=api.tick;let steps=0;
  try{api.tick=(s,dt)=>{assert(dt>0&&dt<=.25);steps++;s.war.time+=dt;return [];};
    nodes['scenario-184-next-year'].onclick();for(let i=0;i<240;i++)scenarioTimer();
    assert.equal(steps,4800);assert.equal(live.war.time,1200);assert.equal(nodes['scenario-184-next-year'].textContent,'推进一年');
    scenarioTimer();assert.equal(steps,4800);
  }finally{api.tick=tick;closeDialogs();storage.clear();}
});
test('九伐旁观推进到终点恰逢记事，确认后仍保持暂停',()=>{
  closeDialogs();storage.clear();const session=G.forScenario(SJ).create(null);session.openingEventAcknowledged=true;
  session.eventDialogAcknowledged=Object.values(session.war.research).flatMap(r=>r.completed).filter(id=>T.find(id)?.eventDialog);
  storage.set(SJ.saveKey,JSON.stringify(session));assert(context.enterScenario253(null));
  const live=context.__testResearchState(),api=G.forScenario(SJ),tick=api.tick;
  try{
    nodes['scenario-184-next-year'].onclick();live.war.time=1199.75;
    api.tick=(s,dt)=>{s.war.time+=dt;s.war.research.shu.completed.push('jf_baqiu');(s.war.research.shu.eventAt??={}).jf_baqiu=s.war.time;return [];};
    scenarioTimer();assert.equal(live.war.time,1200);assert.equal(nodes['jiufa-merit-event'].open,true);
    nodes['jiufa-merit-confirm'].onclick();scenarioTimer();
    assert.equal(live.war.time,1200);assert.equal(nodes['scenario-184-pause'].textContent,'继续');
  }finally{api.tick=tick;closeDialogs();storage.clear();}
});
test('葭萌殉国按实际驻关人物呈现对应文本，读档保留并确认后不重复',()=>{
  const route='jf_shu_route_choice',id='jf_shu_branch_jiameng_martyrs';
  for(const ids of [[],['luoxian'],['huangchong'],['luoxian','huangchong']]){
    closeDialogs();storage.clear();const saved=G.forScenario(SJ).create('shu'),war=saved.war;
    war.time=5200;war.research.shu.completed.push(route);(war.research.shu.eventAt??={})[route]=war.time;
    assert(E.chooseEventOption(war,'shu',route,'alternate').ok);
    for(const heroId of ['luoxian','huangchong']){
      for(const c of war.cities)if(c.governor===heroId)c.governor=null;
      war.heroes.find(h=>h.id===heroId).city=ids.includes(heroId)?'jiameng':'chengdu';
    }
    const origin=E.city(war,'baishui'),target=E.city(war,'jiameng');
    Object.assign(origin,{owner:'wei',governor:null,troops:1000,grain:10000,money:5000});
    Object.assign(target,{troops:0,governor:null});
    assert(E.send(war,origin.id,target.id,.4,null,[],null,true));war.time++;war.armies.at(-1).progress=1;E.tick(war,0);
    assert(war.research.shu.completed.includes(id));
    saved.openingEventAcknowledged=true;
    saved.eventDialogAcknowledged=Object.values(war.research).flatMap(r=>r.completed).filter(x=>x!==id&&T.find(x)?.eventDialog);
    storage.set(SJ.saveKey,JSON.stringify(saved));
    assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,true);
    const body=nodes['jiufa-merit-body'].innerHTML;
    assert.equal(body.includes('罗宪'),ids.includes('luoxian'));assert.equal(body.includes('黄崇'),ids.includes('huangchong'));
    nodes['jiufa-merit-confirm'].onclick();
    assert(JSON.parse(storage.get(SJ.saveKey)).eventDialogAcknowledged.includes(id));
    assert.equal(context.enterScenario253('shu'),true,nodes['scenario-jiufa-entry-error'].textContent);
    assert.equal(nodes['jiufa-merit-event'].open,false);
  }
  closeDialogs();storage.clear();
});
console.log(`\n${passed} checks passed`);
