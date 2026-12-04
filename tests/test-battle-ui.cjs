const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {createHarness}=require('./test-world-map.cjs');
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
function fixture(){
  const s=require('./testing-fixtures.cjs').fundedGame(E);for(const c of s.cities)c.grain=10000;
  E.send(s,'shangyong','changan',.65,'');E.send(s,'changan','shangyong',.4,'');
  s.armies[0].progress=.3;s.armies[1].progress=.7;
  const h=createHarness(true);h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();return {...h,s};
}
test('speed choices advance fractional game time and pause stops the clock',()=>{
  const h=createHarness(true);h.get('home-enter').onclick();
  const elapsed=()=>{h.get('save').onclick();return JSON.parse(h.storage.get('sanguo-demo-v1')).time;};
  for(const speed of [1,2,4,.8,1]){
    assert.equal(h.get('speed').textContent,`速度 ×${speed}`);
    const before=elapsed();for(let i=0;i<4;i++)h.tick();
    assert(Math.abs(elapsed()-before-speed)<1e-9);
    if(speed===.8){h.get('pause').onclick();const paused=elapsed();h.tick();assert.equal(elapsed(),paused);h.get('pause').onclick();}
    h.get('speed').onclick();
  }
});
test('battle help reads current skill descriptions from the live catalogue',()=>{
  const h=createHarness(true);
  h.get('help').onclick();
  const body=h.get('dialog-body').textContent,{byId}=require('../src/skills.js').registry;
  for(const id of ['zhang.wanrendi','zhang.paoxiao','zhanghe.liaodixianji','taishici.shentinghanzhan','zhuge.wolong','yanxing.zhemaofenji'])assert(body.includes(byId[id].description),id);
});
test('garrison hero opens skill detail and restores the previous pause state',()=>{
  const h=createHarness(true);h.get('home-enter').onclick();assert(h.get('city-panel').innerHTML.includes('data-hero-detail="'));
  const before=()=>{h.get('save').onclick();return JSON.parse(h.storage.get('sanguo-demo-v1')).time;};
  h.get('city-panel').onclick({target:{closest:selector=>selector==='[data-hero-detail]'?{dataset:{heroDetail:'liu'}}:null,dataset:{}}});assert.equal(h.heroDetail().id,'liu');const paused=before();h.tick();assert.equal(before(),paused);h.heroDetail().options.onClose();h.tick();assert.equal(before(),paused+.25);
});
test('hero detail receives the equipped hero and effective battle attributes',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E),hero=s.heroes.find(h=>h.id==='liu');
  hero.equipment={weapon:'weapon_方天画戟',mount:'mount_赤兔马',treasure:'treasure_传国玉玺'};
  const h=createHarness(true);h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();
  h.get('city-panel').onclick({target:{closest:selector=>selector==='[data-hero-detail]'?{dataset:{heroDetail:'liu'}}:null,dataset:{}}});
  assert.equal(h.heroDetail().options.battleHero.equipment.weapon,'weapon_方天画戟');
  assert.equal(h.heroDetail().options.battleStats.command,hero.command+6);
  assert.equal(h.heroDetail().options.battleStats.might,hero.might+12);
});
test('hero detail transfer selects a destination on the map without confirmation',()=>{
  const h=createHarness(true),get=h.get;get('home-enter').onclick();
  get('city-panel').onclick({target:{closest:selector=>selector==='[data-hero-detail]'?{dataset:{heroDetail:'liu'}}:null,dataset:{}}});
  assert.equal(typeof h.heroDetail().options.onTransfer,'function');h.heroDetail().options.onTransfer();
  get('map').onclick({target:{closest:selector=>selector==='[data-city]'?{dataset:{city:'yongan'}}:null}});
  get('save').onclick();const state=JSON.parse(h.storage.get('sanguo-demo-v1'));
  assert.equal(state.heroes.find(hero=>hero.id==='liu').transfer?.destination,'yongan');
});
test('observer entry makes every faction AI controlled and keeps the interface read only',()=>{
  const h=createHarness(true);const realNow=Date.now;Date.now=()=>1700000000000;try{h.get('home-observe').onclick();}finally{Date.now=realNow;}
  assert.equal(h.get('battle-player-label').textContent,'旁观模式');
  assert.equal(h.get('research-open').hidden,true);assert.equal(h.get('tab-recruit').hidden,true);
  assert(!h.get('city-panel').innerHTML.includes('id="order"'));
  for(let i=0;i<36;i++)h.tick();h.get('save').onclick();
  const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));assert.equal(saved.observer,true);assert.equal(E.playerFaction(saved),null);
  assert(saved.armies.some(a=>a.owner==='shu'));
});
test('observer year advance uses normal quarter-second ticks and can be stopped',()=>{
  const h=createHarness(true);h.get('home-enter').onclick();assert.equal(h.get('observer-next-year').hidden,true);
  h.get('home-observe').onclick();assert.equal(h.get('observer-next-year').hidden,false);
  h.get('save').onclick();const expected=JSON.parse(h.storage.get('sanguo-demo-v1'));
  for(let i=0;i<20;i++)E.tick(expected,.25);
  h.get('observer-next-year').onclick();assert.equal(h.get('observer-next-year').textContent,'停止推进');h.tick();
  h.get('observer-next-year').onclick();assert.equal(h.get('observer-next-year').textContent,'推进一年');
  assert.deepEqual(JSON.parse(h.storage.get('sanguo-demo-v1')),expected);
  h.tick();h.get('save').onclick();assert.equal(JSON.parse(h.storage.get('sanguo-demo-v1')).time,5);
});
test('observer year advance stops exactly one year later',()=>{
  let steps=0;const engine={...E,tick(s,dt){assert(dt>0&&dt<=.25);steps++;s.time+=dt;}};
  const h=createHarness(true,engine);h.get('home-observe').onclick();h.get('observer-next-year').onclick();
  for(let i=0;i<240;i++)h.tick();
  assert.equal(steps,4800);assert.equal(JSON.parse(h.storage.get('sanguo-demo-v1')).time,1200);
  assert.equal(h.get('observer-next-year').textContent,'推进一年');h.tick();assert.equal(steps,4800);
});
test('observer year advance stops immediately when the battle ends',()=>{
  let steps=0;const engine={...E,tick(s,dt){s.time+=dt;if(++steps===3){s.ended=true;s.winner='wei';}}};
  const h=createHarness(true,engine);h.get('home-observe').onclick();h.get('observer-next-year').onclick();h.tick();
  assert.equal(steps,3);assert.equal(JSON.parse(h.storage.get('sanguo-demo-v1')).time,.75);
  assert.equal(h.get('dialog').open,true);assert.equal(h.get('observer-next-year').disabled,true);
});
const target=(type,id)=>({closest:selector=>selector===`[data-${type}]`?{dataset:{[type]:id}}:null});
test('opposing armies at one actual point retain distinct readable cards without changing state',()=>{
  const {get,storage,s}=fixture(),html=get('map').innerHTML;
  const positions=[...html.matchAll(/data-army="([^"]+)" data-anchor-x="([^"]+)" data-anchor-y="([^"]+)" transform="translate\(([^ ]+) ([^)]+)\)"/g)];
  assert.equal(positions.length,2);assert(Math.abs(+positions[0][2]-positions[1][2])<1e-8);assert(Math.abs(+positions[0][3]-positions[1][3])<1e-8);
  const [a,b]=positions;assert(Math.abs(a[4]-b[4])>=86||Math.abs(a[5]-b[5])>=50);
  for(const p of positions)for(const c of s.cities)assert(+p[4]+43<=c.x-55||+p[4]-43>=c.x+55||+p[5]+25<=c.y-38||+p[5]-25>=c.y+73);
  assert(html.includes('驻军 '));get('save').onclick();assert.deepEqual(JSON.parse(storage.get('sanguo-demo-v1')),s);
});
test('routine ticks update the battle map incrementally without rebuilding its SVG',()=>{
  const h=fixture(),map=h.get('map'),markup=map.innerHTML;
  for(let i=0;i<4;i++)h.tick();
  assert.equal(map.innerHTML,markup);
});
test('enemy and friendly armies can be selected and filtered; only friendly troops can camp',()=>{
  const {get,s}=fixture();get('map').onclick({target:target('army',s.armies[1].id)});
  assert.equal(get('army-panel').hidden,false);assert.equal(get('city-panel').hidden,true);
  assert(get('army-list').innerHTML.includes(`data-locate-army="${s.armies[1].id}"`));assert(!get('army-list').innerHTML.includes(`data-camp="${s.armies[1].id}"`));assert(get('army-list').innerHTML.includes(`data-camp="${s.armies[0].id}"`));
  get('army-filter').value='wei';get('army-filter').onchange();assert(!get('army-list').innerHTML.includes(`data-locate-army="${s.armies[0].id}"`));
  get('map').onclick({target:target('city','xiangyang')});assert.equal(get('city-panel').hidden,false);assert(!get('map').innerHTML.includes('battle-army is-selected'));
});
test('city search selects the matching city and exposes its actual adjacent roads',()=>{
  const {get,s}=fixture();get('battle-search').value='襄阳';get('battle-search').oninput();assert(get('battle-search-results').innerHTML.includes('data-search-city="xiangyang"'));assert(!get('battle-search-results').innerHTML.includes('data-search-city="changan"'));
  get('battle-search-results').onclick({target:{dataset:{searchCity:'xiangyang'}}});assert.equal(get('battle-search-results').hidden,true);assert.equal(get('city-panel').hidden,false);
  for(const r of E.roadsFor(s).filter(r=>r.includes('xiangyang')))assert(get('city-panel').innerHTML.includes(`data-neighbor="${r.find(id=>id!=='xiangyang')}"`));
});
test('fit and resized cameras preserve aspect ratio and include every city; zoom reverses',()=>{
  const {get,resize,s}=fixture();for(const [w,h] of [[1600,700],[420,800],[1100,720]]){resize(w,h);get('battle-reset').onclick();const [x,y,vw,vh]=get('map').attributes.viewBox.split(' ').map(Number);assert(Math.abs(vw/vh-w/h)<1e-9);assert(s.cities.every(c=>c.x>=x&&c.x<=x+vw&&c.y>=y&&c.y<=y+vh));const before=get('map').attributes.viewBox;get('battle-zoom-in').onclick();assert.notEqual(get('map').attributes.viewBox,before);get('battle-reset').onclick();assert.equal(get('map').attributes.viewBox,before);}
});
test('all four panels switch independently without changing saved gameplay',()=>{
  const {get,storage,s}=fixture();for(const pane of ['city','army','faction','recruit']){get('tab-'+pane).onclick();for(const other of ['city','army','faction','recruit'])assert.equal(get(other+'-panel').hidden,other!==pane);}get('save').onclick();assert.deepEqual(JSON.parse(storage.get('sanguo-demo-v1')),s);
});
test('cross-city targets and gathering mission appear in the panels',()=>{
 const s=require('./testing-fixtures.cjs').fundedGame(E);for(const c of s.cities)c.grain=4000;
 E.send(s,'wan','shangyong',.5);const a=s.armies[0];a.operation={target:'shangyong',rally:'xiangyang',phase:'gather',startedAt:0};a.from='xiangyang';a.to='shangyong';a.progress=0;a.march.via=null;
 const h=createHarness(true);h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();
 assert(h.get('map').innerHTML.includes('集结'));h.get('tab-army').onclick();h.get('army-filter').value='wei';h.get('army-filter').onchange();assert(h.get('army-list').innerHTML.includes('最终目标：上庸'));assert(h.get('army-list').innerHTML.includes('协同集结点：襄阳城外'));
 h.get('map').onclick({target:target('city','shangyong')});assert(h.get('city-panel').innerHTML.includes('跨城可达目标'));assert(h.get('city-panel').innerHTML.includes('data-neighbor="jiangling"'));assert(!h.get('city-panel').innerHTML.includes('data-neighbor="chai"'));
});
test('zero ratio keeps the slider outside hidden controls and allows returning to troop dispatch',()=>{
  const {get}=fixture();
  function sliderIsOutsideHiddenControls(){
    const stack=[];
    for(const tag of get('city-panel').innerHTML.matchAll(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi)){
      if(tag[0].startsWith('</')){stack.pop();continue;}
      if(tag[0].includes('id="ratio"')){
        assert(!stack.some(t=>/\bhidden\b|id="troop-controls"/.test(t)),'slider must not be inside hidden troop controls');return;
      }
      if(!['input','br','hr','img'].includes(tag[1]))stack.push(tag[0]);
    }
    assert.fail('ratio slider missing');
  }
  get('ratio').oninput({target:{value:'35'}});
  get('ratio').oninput({target:{value:'0'}});
  sliderIsOutsideHiddenControls();assert.equal(get('troop-controls').hidden,true);
  assert(get('army-preview').textContent.includes('单独调遣'));
  get('ratio').oninput({target:{value:'40'}});
  assert.equal(get('troop-controls').hidden,false);assert.equal(get('transfer-only').checked,false);
  assert(get('ratio-text').textContent.includes('40%'));
  get('transfer-only').onchange({target:{checked:true,blur(){}}});sliderIsOutsideHiddenControls();
  get('transfer-only').onchange({target:{checked:false,blur(){}}});
  assert(get('ratio-text').textContent.includes('40%'));sliderIsOutsideHiddenControls();
});
test('slider scales command capacity and dispatch matches quoted troops and costs',()=>{
  for(const [garrison,limit,percent,expected,noHero] of [[1050,400,65,260,false],[1050,400,100,400,false],[200,400,100,180,false],[201,400,65,117,false],[1050,200,65,130,false],[1050,200,65,260,true]]){
    const s=require('./testing-fixtures.cjs').fundedGame(E),c=E.city(s,'jiangling');c.troops=garrison;c.grain=4000;
    s.heroes.find(h=>h.id==='liu').troopLimit=limit;
    const {get,storage}=createHarness(true);storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('home-enter').onclick();get('map').onclick({target:target('city','jiangling')});
    if(noHero)get('troops-only').onchange({target:{checked:true,blur(){}}});
    get('ratio').oninput({target:{value:String(percent)}});
    assert(get('ratio-text').textContent.includes(`${expected}人`));assert(get('grain-cost').textContent.includes(`${expected*2} 粮`));
    get('order').onclick();get('map').onclick({target:target('city','xiangyang')});get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(saved.armies[0].troops,expected);
    assert.equal(E.city(saved,'jiangling').grain,4000-expected*2);
    assert.equal(E.factionMoney(s,'shu')-E.factionMoney(saved,'shu'),Math.ceil(expected*.2));
  }
});


test('stealth enemies disappear from map, roster and counts while own hidden army remains visible',()=>{
  const {get,storage,s}=fixture();const enemy=s.armies[1],own=s.armies[0];
  assert(E.applyNamedStatus(s,enemy,'stealth',30));assert(E.applyNamedStatus(s,own,'stealth',30));
  storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
  assert(!get('map').innerHTML.includes(`data-army="${enemy.id}"`));assert(get('map').innerHTML.includes(`data-army="${own.id}"`));
  assert(!get('army-list').innerHTML.includes(`data-locate-army="${enemy.id}"`));assert.equal(get('army-count').textContent,'1 / 1');
  enemy.statuses=[];storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();assert(get('map').innerHTML.includes(`data-army="${enemy.id}"`));
});

test('generic skill cards quote and submit both rescue and edict through the shared API',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E),cao=s.heroes.find(h=>h.id==='cao');
  const old=E.city(s,cao.city);if(old.governor===cao.id)old.governor=null;
  cao.owner='shu';cao.city='jiangling';
  assert(E.send(s,'jiangling','xiangyang',.4,'liu'));s.armies[0].fighting=true;
  const h=createHarness(true);h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();
  h.get('map').onclick({target:target('city','yongan')});
  assert(h.get('city-panel').innerHTML.includes('skill-zhao-jiuzhu-cast'));
  assert(h.get('city-panel').innerHTML.includes('skill-cao-xietianzi-cast'));
  h.get('skill-cao-xietianzi-target').value='wei';h.get('skill-cao-xietianzi-target').onchange();
  assert.equal(h.get('skill-cao-xietianzi-cast').disabled,false);h.get('skill-cao-xietianzi-cast').onclick();
  assert.equal(h.get('skill-cao-xietianzi-cast').disabled,true);
  h.get('skill-zhao-jiuzhu-target').value=s.armies[0].id;h.get('skill-zhao-jiuzhu-target').onchange();
  assert.equal(h.get('skill-zhao-jiuzhu-cast').disabled,false);assert(h.get('skill-zhao-jiuzhu-state').textContent.includes('军费'));
  h.get('skill-zhao-jiuzhu-cast').onclick();h.get('save').onclick();
  const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));
  assert.equal(saved.skillRuntime['cao:xietianzi'].uses,1);assert.equal(saved.skillRuntime['zhao:jiuzhu'].uses,1);
  assert(saved.armies.some(a=>a.hero==='zhao'&&a.support));assert.equal(saved.dispatchBans.length,1);
});
test('officer target UI labels army commander and deputy and casts personal silence',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;}
  s.heroes.find(h=>h.id==='xu').city='jiangling';s.heroes.find(h=>h.id==='cao').city='xiangyang';
  assert(E.send(s,'xiangyang','jiangling',.3,'xia',['cao']));const h=createHarness(true);
  h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('home-enter').onclick();h.get('map').onclick({target:target('city','jiangling')});
  assert(h.get('city-panel').innerHTML.includes('（主将）'));assert(h.get('city-panel').innerHTML.includes('（副将）'));
  h.get('skill-xu-xu.wuyan-target').value='cao';h.get('skill-xu-xu.wuyan-target').onchange();assert.equal(h.get('skill-xu-xu.wuyan-cast').disabled,false);
  h.get('skill-xu-xu.wuyan-cast').onclick();h.get('save').onclick();const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));
  assert(E.hasOfficerStatus(saved,saved.heroes.find(h=>h.id==='cao'),'silence'));assert(!E.hasOfficerStatus(saved,saved.heroes.find(h=>h.id==='xia'),'silence'));assert(E.hasStatus(saved,saved.armies[0],'breakFormation'));
});
console.log(`${passed} battle UI tests passed (DOM adapter, not browser layout).`);
