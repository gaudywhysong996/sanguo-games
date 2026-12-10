const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const W=require('../src/world-map.js');

// Small DOM adapter for event/state checks. This does not test browser layout.
function createHarness(withBattle=false,engineOverride=null){
  const nodes=new Map(),box={width:1100,height:720},windowEvents={},intervals=[],frames=new Map();let nextFrame=0;
  function register(html){for(const match of html.matchAll(/id="([^"\s]+)"/g))if(!nodes.has(match[1]))nodes.set(match[1],makeNode());}
  function makeNode(){return {
    value:'',checked:true,hidden:true,attributes:{},events:{},classes:new Set(),markup:'',
    get innerHTML(){return this.markup;},set innerHTML(value){this.markup=value;register(value);},
    classList:{toggle(){},add(){},remove(){}},style:{setProperty(){}},focus(){},blur(){},contains(){return false;},
    close(){this.open=false;},showModal(){this.open=true;},
    setAttribute(key,value){this.attributes[key]=value;},
    insertAdjacentHTML(where,value){this.markup+=value;register(value);},
    addEventListener(name,fn){this.events[name]=fn;},
    getBoundingClientRect(){return box;},
    getScreenCTM(){return {inverse(){return {};}};},
    setPointerCapture(){},hasPointerCapture(){return true;},releasePointerCapture(){},
    querySelector(){return {focus(){}};}
  };}
  register(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'));
  const get=id=>{assert(nodes.has(id),'Missing element '+id);return nodes.get(id);};
  const storage=new Map();
  let heroDetail=null;const engine=engineOverride??require('../src/engine.js'),context={// 存档在页面里由宿主 realm 解析：注入同一份 JSON，读档对象才与共享给页面的引擎原型一致。
    JSON,WorldMap:W,GameEngine:{...engine,createGame:options=>options?.observer?engine.createGame(options):require('./testing-fixtures.cjs').fundedGame(engine)},HeroCatalogue:require('../src/heroes.js'),HeroDetailViewer:{open(id,options){heroDetail={id,options};}},setInterval(fn,ms){intervals.push({fn,ms});},requestAnimationFrame(fn){const id=++nextFrame;frames.set(id,fn);return id;},cancelAnimationFrame(id){frames.delete(id);},
    SkillCatalogue:require('../src/skills.js'),localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
    document:{getElementById:get,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}}},window:{addEventListener(name,fn){(windowEvents[name]??=[]).push(fn);}},
    DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}};
  vm.createContext(context);
  vm.runInContext(readBrowserSource('world-map-art.js'),context);
  vm.runInContext(fs.readFileSync('tools/national-map-geography.js','utf8'),context);
  vm.runInContext(readBrowserSource('national-map-art.js'),context);
  if(withBattle)vm.runInContext(readBrowserSource('app.js'),context);
  vm.runInContext(readBrowserSource('atlas.js'),context);
  return {get,storage,heroDetail:()=>heroDetail,openTechnologyPreview:(...args)=>context.window.openTechnologyPreview(...args),openBattleResearch:(...args)=>context.window.openBattleResearch(...args),tick(){for(const timer of intervals)if(timer.ms===250)timer.fn();},flushFrames(){const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());},pendingFrames:()=>frames.size,key(event){context.document.onkeydown?.(event);},resize(width,height){Object.assign(box,{width,height});for(const fn of windowEvents.resize||[])fn();}};
}
function insideLand(x,y){let inside=false;const points=W.landOutline;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
function distanceToLandEdge(x,y,a,b){const [ax,ay]=a,[bx,by]=b,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-ax-t*dx,y-ay-t*dy);}
function run(){
  let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
  test('shared map art loads before atlas and scenario views',()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),at=file=>html.indexOf(`src="src/${file}"`);assert(at('world-map.js')<at('world-map-art.js'));assert(at('world-map-art.js')<at('atlas.js'));assert(at('atlas.js')<at('scenario-play.js'));});
  test('national visuals use the same endpoints for roads and both directions of movement',()=>{
    const context={WorldMap:W};vm.runInNewContext(fs.readFileSync('tools/national-map-geography.js','utf8'),context);vm.runInNewContext(readBrowserSource('national-map-art.js'),context);
    const art=context.NationalMapArt;
    for(const [a,b] of W.roads){for(const t of [0,.2,.5,1]){const p=art.roadPosition(a,b,t),q=art.roadPosition(b,a,1-t);assert(Math.hypot(p.x-q.x,p.y-q.y)<1e-6,`${a}-${b} movement differs by direction`);}for(const [id,t] of [[a,0],[b,1]]){const p=art.roadPosition(a,b,t);assert(Math.hypot(p.x-art.byId[id].x,p.y-art.byId[id].y)<1e-6,`${id} road endpoint`);}}
    const city=art.byId.luoyang,red=art.renderSite(city,{color:'#a03224',mark:'董'}),blue=art.renderSite(city,{color:'#345e81',mark:'曹'});assert(red.includes('--site-faction-color:#a03224')&&red.includes('董'));assert(blue.includes('--site-faction-color:#345e81')&&blue.includes('曹'));assert(!art.renderSite(city).includes('faction-preview-mark'));
    for(const id of ['luoyang','wan','xiaopei','hangu']){const s=art.byId[id],owned=art.renderSite(s,{color:'#f2cc35',mark:'张'}),neutral=art.renderSite(s);assert(owned.includes('data-faction="true"')&&owned.includes('--site-faction-color:#f2cc35'),`${id} 应显示实际势力配色`);assert(!neutral.includes('data-faction=')&&!neutral.includes('faction-preview-mark'),`${id} 的空城或地图预览应保持中性`);}
    assert(art.renderBase('scenario').includes('.national-site[data-faction] .site-building .pass-wall'),'关隘须与城池一样有可见的势力色');
    for(const page of ['atlas','scenario'])for(const label of ['横断山','关中','中原','南岭','秦岭','太行山','巴山','汉水','淮水'])assert(art.renderBase(page).includes(`>${label}</text>`),`${page} should retain ${label} label from draft`);
    const relief=fs.readFileSync('tools/national-map-relief.svg','utf8'),wan=relief.match(/<g id="wan-north-foothills"[\s\S]*?<g id="xiaopei-outskirts-trees"/);assert(wan,'宛北与小沛装饰应保留独立图层');assert(wan[0].includes('url(#other-regional-ground-gradient)')&&wan[0].includes('href="#hd-v1-range"'),'宛北复用现有山形与山麓渐变');
  });
  test('46 distinct cities have valid regions, coordinates and roads; every site stays on land',()=>{
    assert.equal(W.cities.length,46);assert.equal(new Set(W.cities.map(c=>c.id)).size,46);
    assert.equal(new Set(W.cities.map(c=>c.name)).size,46);
    for(const c of W.cities){assert(W.regions[c.region]);assert(W.sizes[c.size]);assert(c.x>0&&c.x<W.width&&c.y>0&&c.y<W.height);assert(W.neighbors(c.id).length);assert(c.rate>0&&Number.isFinite(c.rate));assert(c.maxDurability>=50&&c.maxDurability<=100);assert(c.defense>0&&c.defense<.5);assert(c.balanceNote);assert(Number.isFinite(c.grainRate)&&c.grainRate>0);assert(c.grainNote);}
    for(const site of W.sites){const x=site.x/W.mapScale,y=site.y/W.mapScale,edgeDistance=Math.min(...W.landOutline.map((point,i)=>distanceToLandEdge(x,y,point,W.landOutline[(i+1)%W.landOutline.length])));assert(insideLand(x,y),`${site.name} anchor is at sea`);assert(edgeDistance>=W.sizes[site.size].radius,`${site.name} icon crosses the coastline`);}
    assert.deepEqual(Object.keys(W.sizes).map(size=>W.cities.filter(c=>c.size===size).length),[11,20,15,0]);
    const links=new Set();for(const [a,b] of W.roads){assert(W.byId[a]&&W.byId[b]);assert.notEqual(a,b);const key=[a,b].sort().join('|');assert(!links.has(key));links.add(key);}
    for(const name of ['襄平','武威','云南','交趾','南海','吴','建安','广陵'])assert(W.cities.some(c=>c.name===name));
  });
  test('Bohai bay opens between Liaodong and Shandong in both shared maps',()=>{
    assert(!insideLand(1400,240),'渤海湾中心应为海面');
    assert(insideLand(1250,240),'渤海湾西岸应保留河北陆地');
    assert(insideLand(1370,355),'青州北海应位于海湾南岸陆地');
    const {get}=createHarness();get('open-atlas').onclick();
    assert(get('atlas-svg').innerHTML.includes('>渤海</text>'));
    assert(get('atlas-svg').innerHTML.includes('url(#national-land)'));
  });
  test('Shandong opens Laizhou Bay, keeps Beihai inland and names its uplands',()=>{
    assert(!insideLand(1434,330),'莱州湾应为海面');
    assert(insideLand(1434,370),'莱州湾南岸应保留山东陆地');
    assert(insideLand(1550,460),'山东半岛东端应为陆地');
    assert(!insideLand(1640,460),'半岛以东应为海面');
    const city=W.byId.beihai,x=city.x/W.mapScale,y=city.y/W.mapScale;
    const edgeDistance=Math.min(...W.landOutline.map((point,i)=>distanceToLandEdge(x,y,point,W.landOutline[(i+1)%W.landOutline.length])));
    assert(edgeDistance>=W.sizes[city.size].radius,'北海 icon crosses Laizhou Bay');
    const art={WorldMap:W};vm.runInNewContext(readBrowserSource('world-map-art.js'),art);
    const base=art.WorldMapArt.renderBase('scenario');
    assert(base.includes('>泰 山</text>')&&base.includes('>沂 蒙</text>'),'泰山与沂蒙地名应绘入共用底图');
  });
  test('Yellow Sea and East China Sea labels lie at sea on the correct side of the Yangtze mouth',()=>{
    const art={WorldMap:W};vm.runInNewContext(readBrowserSource('world-map-art.js'),art);
    for(const prefix of ['atlas','scenario']){
      const base=art.WorldMapArt.renderBase(prefix);
      for(const [name,minimumY,maximumY] of [['黄 海',350,785],['东 海',805,1450]]){
        const label=base.match(new RegExp(`<text class="${prefix}-sea-label" x="(\\d+)" y="(\\d+)"[^>]*>${name}</text>`));
        assert(label,`${prefix} 缺少${name}标注`);
        const x=Number(label[1]),y=Number(label[2]);
        assert(y>minimumY&&y<maximumY,`${name}应位于对应海域`);
        for(const offset of [0,30,60])assert(!insideLand(x,y+offset),`${name}文字落在陆地上`);
        assert(x*W.mapScale<W.viewport.x+W.viewport.w&& (y+60)*W.mapScale<W.viewport.y+W.viewport.h,`${name}超出地图范围`);
      }
    }
  });
  test('Yangtze mouth ends at the eastern coastline',()=>{
    const art={WorldMap:W};vm.runInNewContext(readBrowserSource('world-map-art.js'),art);
    const river=art.WorldMapArt.renderBase('scenario').match(/class="scenario-yangtze" d="([^"]+)"/);assert(river);
    const mouth=river[1].match(/(\d+) (\d+)L(\d+) (\d+)C/);assert(mouth);
    for(const [x,y] of [[Number(mouth[1]),Number(mouth[2])],[Number(mouth[3]),Number(mouth[4])]]){
      assert(x>1450,'长江口应位于东岸');
      const distance=Math.min(...W.landOutline.map((point,i)=>distanceToLandEdge(x,y,point,W.landOutline[(i+1)%W.landOutline.length])));
      assert(distance<1,'长江水带端点应贴合海岸线');
    }
  });
  test('east coast carves Hangzhou Bay and keeps Wu and Kuaiji inland',()=>{
    assert(!insideLand(1590,1085),'杭州湾应为海面');
    assert(insideLand(1460,1000),'吴与会稽之间应保留陆地');
    for(const id of ['wu','kuaiji']){
      const city=W.byId[id],x=city.x/W.mapScale,y=city.y/W.mapScale;
      const edgeDistance=Math.min(...W.landOutline.map((point,i)=>distanceToLandEdge(x,y,point,W.landOutline[(i+1)%W.landOutline.length])));
      assert(edgeDistance>=W.sizes[city.size].radius,`${city.name} icon crosses the bay`);
    }
  });
  test('southern coast forms the Pearl mouth, Leizhou peninsula and northern gulf',()=>{
    assert(!insideLand(1112,1478),'珠江口应为水面');
    assert(insideLand(975,1580),'雷州半岛应保留陆地');
    assert(!insideLand(900,1560),'北部湾应为海面');
    for(const id of ['nanhai','jiaozhi']){
      const city=W.byId[id],x=city.x/W.mapScale,y=city.y/W.mapScale;
      const edgeDistance=Math.min(...W.landOutline.map((point,i)=>distanceToLandEdge(x,y,point,W.landOutline[(i+1)%W.landOutline.length])));
      assert(edgeDistance>=W.sizes[city.size].radius,`${city.name} icon crosses the southern coast`);
    }
  });
  test('Xiapi and Guangling sit near the eastern shoreline',()=>{
    for(const [id,maxGap] of [['xiapi',150],['guangling',120]]){
      const city=W.byId[id],x=city.x/W.mapScale,y=city.y/W.mapScale;
      const coast=W.landOutline.slice(1).flatMap((point,i)=>{
        const previous=W.landOutline[i];
        return (previous[1]<=y&&y<=point[1])|| (point[1]<=y&&y<=previous[1])
          ? [previous[0]+(point[0]-previous[0])*(y-previous[1])/(point[1]-previous[1])]:[];
      }).filter(value=>Number.isFinite(value)&&value>x);
      assert(coast.length,`${city.name} should have an eastern shore`);
      assert(Math.min(...coast)-x<=maxGap,`${city.name} is too far inland on the map`);
    }
  });
  test('all pairs have valid shortest routes, checked against independent Floyd distances',()=>{
    const n=W.sites.length,index=new Map(W.sites.map((c,i)=>[c.id,i]));
    const distances=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:Infinity));
    const length=(a,b)=>W.travel(a,b).effectiveDistance;
    for(const [a,b] of W.roads)distances[index.get(a)][index.get(b)]=distances[index.get(b)][index.get(a)]=length(a,b);
    for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)distances[i][j]=Math.min(distances[i][j],distances[i][k]+distances[k][j]);
    for(const a of W.sites)for(const b of W.sites){const route=W.route(a.id,b.id);assert(route);assert.equal(route[0],a.id);assert.equal(route.at(-1),b.id);
      let total=0;for(let i=1;i<route.length;i++){assert(W.neighbors(route[i-1]).some(c=>c.id===route[i]));total+=length(route[i-1],route[i]);}
      assert(Math.abs(total-distances[index.get(a.id)][index.get(b.id)])<1e-8);
    }
    assert.equal(W.route('missing','ji'),null);
  });
  test('atlas opens, filters, locates cities, previews routes and returns home',()=>{
    const {get}=createHarness();get('open-atlas').onclick();assert.equal(get('atlas-screen').hidden,false);
    assert(get('atlas-svg').innerHTML.includes('tools/national-map-relief.svg'));
    assert.equal((get('atlas-svg').innerHTML.match(/data-world-city=/g)||[]).length,56);
    assert(parseInt(get('atlas-zoom-label').textContent)>100);
    assert.equal((get('atlas-svg').innerHTML.match(/class="national-site"/g)||[]).length,W.sites.length);
    for(const size of Object.keys(W.sizes))assert(get('atlas-size-legend').innerHTML.includes(W.sizes[size].label));
    get('atlas-search').value='幽州';get('atlas-search').oninput();assert.equal(get('atlas-count').textContent,'3 / 56');
    get('atlas-search').value='宛城';get('atlas-search').oninput();assert.equal(get('atlas-count').textContent,'1 / 56');
    get('atlas-search').value='山路';get('atlas-search').oninput();assert(get('atlas-city-list').innerHTML.includes('data-locate-city="changan"'),'可按相邻道路地形查找');
    get('atlas-search').value='ＣＨＡＮＧＡＮ';get('atlas-search').oninput();assert.equal(get('atlas-count').textContent,'1 / 56');
    get('atlas-search').value='宛城';get('atlas-search').oninput();
    get('atlas-region').value='yi';get('atlas-region').onchange();assert.equal(get('atlas-count').textContent,'0 / 56');
    get('atlas-search').value='';get('atlas-search').oninput();assert.equal(get('atlas-count').textContent,'12 / 56');
    const locate=id=>get('atlas-screen').events.click({target:{closest:()=>({dataset:{locateCity:id}})}});
    locate('changan');assert(get('atlas-detail').innerHTML.includes('长安'));assert(get('atlas-detail').innerHTML.includes('大城'));get('atlas-set-origin').onclick();
    locate('jiaozhi');assert(get('atlas-detail').innerHTML.includes('长安 → 交趾'));assert(get('atlas-svg').innerHTML.includes('atlas-road route-active'));
    get('atlas-clear-route').onclick();assert(!get('atlas-svg').innerHTML.includes('atlas-road route-active'));
    get('close-atlas').onclick();assert.equal(get('atlas-screen').hidden,true);
  });
  test('zoom is bounded and a pointer click selects without confusing a drag',()=>{
    const {get}=createHarness();get('open-atlas').onclick();const svg=get('atlas-svg');
    for(let i=0;i<30;i++)get('atlas-zoom-in').onclick();assert.equal(get('atlas-zoom-in').disabled,true);
    for(let i=0;i<30;i++)get('atlas-zoom-out').onclick();assert.equal(get('atlas-zoom-out').disabled,true);
    const event={button:0,pointerId:1,clientX:400,clientY:400,target:{closest:()=>({dataset:{worldCity:'jiangling'}})}};
    svg.onpointerdown(event);svg.onpointerup(event);assert(get('atlas-detail').innerHTML.includes('江陵'));
    get('atlas-zoom-in').onclick();const before=get('atlas-detail').innerHTML;
    const originalRect=svg.getBoundingClientRect,originalMatrix=svg.getScreenCTM;let layoutReads=0;
    svg.getBoundingClientRect=()=>{layoutReads++;return originalRect();};svg.getScreenCTM=()=>{layoutReads++;return originalMatrix();};
    svg.onpointerdown({...event,target:{closest:()=>({dataset:{worldCity:'ji'}})}});
    svg.onpointermove({...event,clientX:450});assert.equal(layoutReads,0,'浏览页拖动首帧不应重复读取SVG布局或变换矩阵');svg.onpointerup(event);svg.getBoundingClientRect=originalRect;svg.getScreenCTM=originalMatrix;assert.equal(get('atlas-detail').innerHTML,before);
    get('atlas-reset').onclick();assert.equal(get('atlas-zoom-label').textContent,'100%');
    const [x,y,w,h]=svg.attributes.viewBox.split(' ').map(Number);
    assert(W.sites.every(c=>c.x>=x&&c.x<=x+w&&c.y>=y&&c.y<=y+h));
  });
  test('atlas drag coalesces pointer updates and flushes the final position',()=>{
    const h=createHarness();h.get('open-atlas').onclick();const svg=h.get('atlas-svg');h.get('atlas-zoom-in').onclick();
    const e={button:0,pointerId:9,clientX:500,clientY:300,target:{closest:()=>null}},before=svg.attributes.viewBox;
    let writes=0;const set=svg.setAttribute;svg.setAttribute=function(k,v){if(k==='viewBox')writes++;return set.call(this,k,v);};
    svg.onpointerdown(e);svg.onpointermove({...e,clientX:480});svg.onpointermove({...e,clientX:440});assert.equal(h.pendingFrames(),1);assert.equal(writes,0);
    h.flushFrames();assert.equal(writes,1);assert.notEqual(svg.attributes.viewBox,before);
    svg.onpointermove({...e,clientX:420});svg.onpointerup({...e,clientX:420});assert.equal(writes,2);assert.equal(h.pendingFrames(),0);
  });
  test('default camera fills wide and tall panels proportionally, pans and fits on resize',()=>{
    const {get,resize}=createHarness();get('open-atlas').onclick();const svg=get('atlas-svg');
    const read=()=>svg.attributes.viewBox.split(' ').map(Number);
    for(const [width,height] of [[1600,800],[450,900],[1100,720]]){
      resize(width,height);const [x,y,w,h]=read();
      assert(Math.abs(w/h-width/height)<1e-9);
      assert(w<=W.viewport.w+1e-8&&h<=W.viewport.h+1e-8);
      assert(Math.abs(w-W.viewport.w)<1e-8||Math.abs(h-W.viewport.h)<1e-8);
    }
    const key=key=>svg.onkeydown({key,preventDefault(){},target:{closest:()=>null}});
    for(let i=0;i<30;i++)key('ArrowUp');assert.equal(read()[1],W.viewport.y);
    for(let i=0;i<30;i++)key('ArrowDown');assert(Math.abs(read()[1]+read()[3]-W.viewport.y-W.viewport.h)<1e-8);
    get('atlas-reset').onclick();resize(450,900);
    const [x,y,w,h]=read();assert(Math.abs(w/h-.5)<1e-9);
    assert(x<=W.viewport.x&&y<=W.viewport.y&&x+w>=W.viewport.x+W.viewport.w&&y+h>=W.viewport.y+W.viewport.h);
    assert.equal(get('atlas-zoom-label').textContent,'100%');
  });
  test('world map roster remains separate from the playable scenario',()=>{
    const E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);assert.equal(s.cities.length,11);assert.equal(s.heroes.length,11);
    assert.equal(E.validate(JSON.parse(JSON.stringify(s))).version,E.CONFIG.version);
  });
  test('ten zero-recruitment passes share city fields and split their corridors',()=>{
    assert.equal(W.passes.length,10);assert.equal(W.sites.length,56);assert.equal(new Set(W.sites.map(c=>c.id)).size,56);
    assert.deepEqual(W.passes.map(c=>c.name).sort(),['壶关','虎牢关','潼关','函谷关','武关','阳平关','白水关','剑阁','涪水关','绵竹关'].sort());
    for(const p of W.passes){assert.equal(p.kind,'pass');assert.equal(p.rate,0);assert.equal(p.grainRate,0);assert(p.maxDurability>=50&&p.maxDurability<=100);assert(p.defense>0&&p.defense<.5);assert(W.regions[p.region]);assert(p.x>0&&p.x<W.width&&p.y>0&&p.y<W.height);assert.equal(W.neighbors(p.id).length,2);}
    for(const [from,to,expected] of [['changan','luoyang',['changan','tongguan','hangu','luoyang']],['hanzhong','zitong',['hanzhong','baishui','jiange','zitong']],['zitong','chengdu',['zitong','fushui','mianzhu','chengdu']]]){
      assert(!W.neighbors(from).some(c=>c.id===to));assert.deepEqual(W.route(from,to),expected);
    }
    assert(W.byId.changan.x<W.byId.tongguan.x&&W.byId.tongguan.x<W.byId.hangu.x&&W.byId.hangu.x<W.byId.luoyang.x);
    assert(W.byId.baishui.x<W.byId.jiange.x&&W.byId.baishui.y<W.byId.jiange.y);
    assert(W.byId.jiange.y<W.byId.zitong.y&&W.byId.zitong.y<W.byId.chengdu.y);
    assert(W.byId.shangyong.y>W.byId.hanzhong.y&&W.byId.shangyong.x<W.byId.wan.x);
    for(const [west,east] of [['tianshui','changan'],['xiangyang','jiangxia'],['yongan','jiangling'],['lujiang','jianye'],['nanhai','jianan']])assert(W.byId[west].x<W.byId[east].x);
    for(const [north,south] of [['luoyang','wan'],['shouchun','lujiang'],['jianye','wu'],['wu','kuaiji'],['jiangling','wuling'],['changsha','guiyang']])assert(W.byId[north].y<W.byId[south].y);
  });
  test('passes can be searched, selected and used as route endpoints',()=>{
    const {get}=createHarness();get('open-atlas').onclick();get('atlas-search').value='关口';get('atlas-search').oninput();
    assert.equal(get('atlas-count').textContent,'10 / 56');assert(get('atlas-city-list').innerHTML.includes('剑阁'));
    const locate=id=>get('atlas-screen').events.click({target:{closest:()=>({dataset:{locateCity:id}})}});
    locate('tongguan');assert(get('atlas-detail').innerHTML.includes('不征兵'));assert(get('atlas-detail').innerHTML.includes('100'));
    get('atlas-set-origin').onclick();locate('hangu');assert(get('atlas-detail').innerHTML.includes('潼关 → 函谷关'));
    get('atlas-region').value='yi';get('atlas-region').onchange();assert.equal(get('atlas-count').textContent,'5 / 56');
  });
  test('battle UI renders a non-recruiting gate and loads legacy roads without missing nodes',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js');
    assert.equal((get('map').innerHTML.match(/data-city=/g)||[]).length,11);assert(get('city-panel').innerHTML.includes('本次需'));assert(get('stats').innerHTML.includes('粮草'));
    get('map').onclick({target:{closest:()=>({dataset:{city:'wuguan'}})}});
    assert(get('city-panel').innerHTML.includes('不征兵'));assert(!get('city-panel').innerHTML.includes('恢复征兵'));assert(get('city-panel').innerHTML.includes('不产粮'));assert(get('city-panel').innerHTML.includes('本城粮草'));
    const old=require('./testing-fixtures.cjs').fundedGame(E);old.version=2;delete old.scenario;old.cities=old.cities.filter(c=>!E.isPass(c));
    E.city(old,'changan').grain=2000;assert(E.send(old,'changan','wan',.5,'cao'));old.armies[0].progress=.4;
    old.grain=Object.fromEntries(Object.keys(E.FACTIONS).map(f=>[f,E.factionGrain(old,f)]));for(const c of old.cities)delete c.grain;storage.set('sanguo-demo-v1',JSON.stringify(old));get('load').onclick();
    assert.equal(get('banner').textContent,'存档已载入，点击继续开始。');
    assert.equal((get('map').innerHTML.match(/data-city=/g)||[]).length,10);
    assert(!get('map').innerHTML.includes('undefined'));assert(!get('map').innerHTML.includes('NaN'));
    get('save').onclick();const saved=JSON.parse(storage.get('sanguo-demo-v1'));
    assert.equal(saved.scenario,'classic');assert.equal(saved.armies[0].progress,.4);
  });
  test('named status labels appear in city and army displays',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);
    const c=E.city(s,'jiangling');assert(E.send(s,c.id,'xiangyang',.4,'liu'));
    assert(E.applyNamedStatus(s,c,'panic',30));assert(E.applyNamedStatus(s,s.armies[0],'inspired',30));
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:c.id}})}});
    assert(get('city-panel').innerHTML.includes('恐慌'));assert(get('map').innerHTML.includes('激昂'));
  });
  test('morale is visible in city panel and army tooltip after loading',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);
    E.city(s,'jiangling').morale=75;E.send(s,'jiangling','xiangyang',.4,'liu');
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    assert(get('city-panel').innerHTML.includes('士气 <b>75</b>'));
    assert(get('map').innerHTML.includes('士气75，最终伤害×0.8'));
  });
  test('grain UI updates costs and blocks unaffordable orders while hero dispatch stays available',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);E.city(s,'jiangling').grain=0;
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    get('ratio').oninput({target:{value:'65'}});assert.equal(get('order').disabled,true);assert(get('grain-cost').textContent.includes('粮草不足'));
    get('ratio').oninput({target:{value:'0'}});assert.equal(get('order').disabled,false);assert(get('grain-cost').textContent.includes('不消耗粮草'));
    get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(E.city(saved,'jiangling').grain,0);assert(saved.heroes.find(h=>h.id==='liu').transfer);
    E.city(s,'jiangling').grain=3000;storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});get('ratio').oninput({target:{value:'50'}});
    assert.equal(get('order').disabled,false);assert(get('grain-cost').textContent.includes('400 粮'));assert(get('ratio-text').textContent.includes('200人 · 可出兵上限400'));
    get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'xiangyang'}})}});get('save').onclick();
    assert.equal(E.city(JSON.parse(storage.get('sanguo-demo-v1')),'jiangling').grain,2600);
  });
  test('battle WASD pans in four directions without capturing typing or hidden screen shortcuts',()=>{
    const {get,key}=createHarness(true),svg=get('map'),read=()=>svg.attributes.viewBox||'0 0 1000 720';
    const press=(code,extra={})=>{const e={code,key:code.slice(-1).toLowerCase(),target:{tagName:'BUTTON'},preventDefault(){this.defaultPrevented=true;},...extra};key(e);return e;};
    const home=read();press('KeyD');assert.equal(read(),home);
    get('home-enter').onclick();for(let i=0;i<6;i++)get('battle-zoom-in').onclick();
    const original=read().split(' ').map(Number);press('KeyD');let values=read().split(' ').map(Number);assert(Math.abs(values[0]-original[0]-original[2]*.06)<1e-8);
    press('KeyS');values=read().split(' ').map(Number);assert(Math.abs(values[1]-original[1]-original[3]*.06)<1e-8);
    press('KeyA');press('KeyW');read().split(' ').map(Number).forEach((n,i)=>assert(Math.abs(n-original[i])<1e-8));
    for(const extra of [{target:{tagName:'INPUT'}},{target:{tagName:'SELECT'}},{target:{tagName:'TEXTAREA'}},{target:{isContentEditable:true}},{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true}]){const before=read();assert(!press('KeyD',extra).defaultPrevented);assert.equal(read(),before);}
    const before=read();get('dialog').open=true;press('KeyD');assert.equal(read(),before);get('dialog').open=false;
    press('KeyD',{repeat:true});press('KeyD',{repeat:true});assert(Number(read().split(' ')[0])>Number(before.split(' ')[0]));
  });
  test('atlas WASD works from buttons, respects bounds and ignores search input',()=>{
    const {get}=createHarness(),svg=get('atlas-svg'),read=()=>svg.attributes.viewBox.split(' ').map(Number);
    get('open-atlas').onclick();for(let i=0;i<12;i++)get('atlas-zoom-in').onclick();
    const press=(key,extra={})=>{const e={key,target:{tagName:'BUTTON'},preventDefault(){this.defaultPrevented=true;},...extra};get('atlas-screen').events.keydown(e);return e;};
    let before=read();press('D');assert(read()[0]>before[0]);press('a');assert(Math.abs(read()[0]-before[0])<1e-8);
    press('s');assert(read()[1]>before[1]);press('w');assert(Math.abs(read()[1]-before[1])<1e-8);
    for(const extra of [{target:{tagName:'INPUT'}},{target:{tagName:'SELECT'}},{target:{isContentEditable:true}},{ctrlKey:true},{metaKey:true},{altKey:true},{isComposing:true}]){before=read();assert(!press('d',extra).defaultPrevented);assert.deepEqual(read(),before);}
    for(let i=0;i<100;i++){press('a');press('w');}assert.equal(read()[0],W.viewport.x);assert.equal(read()[1],W.viewport.y);
    get('close-atlas').onclick();before=read();press('d');assert.deepEqual(read(),before);
  });
  test('deputy UI previews one boosted stat, sends selected officers and excludes the leader',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);
    for(const id of ['zhao','xu']){const h=s.heroes.find(h=>h.id===id);E.city(s,h.city).governor=null;h.city='jiangling';}
    Object.assign(s.heroes.find(h=>h.id==='liu'),{command:70,might:20,intelligence:85});s.heroes.find(h=>h.id==='zhao').might=100;
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    assert(get('deputy-options').innerHTML.includes('data-deputy="zhao"'));assert(!get('deputy-options').innerHTML.includes('data-deputy="liu"'));
    for(const id of ['zhao','xu'])get('deputy-options').onchange({target:{dataset:{deputy:id},checked:true}});
    assert(!get('army-preview').textContent.includes('赵云补强'));
    get('deputy-options').onchange({target:{dataset:{deputy:'xu'},checked:false}});
    assert(get('army-preview').textContent.includes('副将：')===false);
    get('deputy-options').onchange({target:{dataset:{deputy:'zhao'},checked:true}});
    assert(get('army-preview').textContent.includes('统87.6 武110 智99'));assert(get('army-preview').textContent.includes('赵云补强武力'));
    get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.deepEqual(saved.armies[0].deputies,['zhao']);assert.equal(saved.heroes.find(h=>h.id==='xu').city,'jiangling');
    assert(saved.heroes.filter(h=>['liu','zhao'].includes(h.id)).every(h=>h.city===null&&h.army===saved.armies[0].id));E.validate(saved);
  });
  test('changing commander and pure troop or zero troop mode cannot leak deputy selections',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);E.city(s,'yongan').governor=null;s.heroes.find(h=>h.id==='zhao').city='jiangling';
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    get('deputy-options').onchange({target:{dataset:{deputy:'zhao'},checked:true}});
    get('hero-select').onchange({target:{value:'zhao'}});assert(!get('deputy-options').innerHTML.includes('data-deputy="zhao"'));
    get('deputy-options').onchange({target:{dataset:{deputy:'liu'},checked:true}});
    get('ratio').oninput({target:{value:'0'}});assert(get('army-preview').textContent.includes('单独调遣'));
    get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});get('save').onclick();
    let saved=JSON.parse(storage.get('sanguo-demo-v1'));assert(saved.heroes.find(h=>h.id==='zhao').transfer);assert.equal(saved.heroes.find(h=>h.id==='liu').city,'jiangling');
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});get('ratio').oninput({target:{value:'50'}});
    get('deputy-options').onchange({target:{dataset:{deputy:'zhao'},checked:true}});
    get('troops-only').onchange({target:{checked:true,blur(){}}});get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});get('save').onclick();
    saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(saved.armies[0].hero,null);assert.deepEqual(saved.armies[0].deputies,[]);assert.equal(saved.heroes.find(h=>h.id==='zhao').city,'jiangling');
  });
  test('transfer shortcut restores troop ratio, excludes deputies and sends without troops or grain',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);s.cities.find(c=>c.id==='jiangling').morale=75;
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    assert(get('army-preview').textContent.includes('士气75'));get('ratio').oninput({target:{value:'35'}});
    get('troops-only').onchange({target:{checked:true,blur(){}}});
    get('transfer-only').onchange({target:{checked:true,blur(){}}});assert(get('army-preview').textContent.includes('单独调遣'));assert.equal(get('deputy-options').hidden,true);
    get('transfer-only').onchange({target:{checked:false,blur(){}}});assert(get('ratio-text').textContent.includes('35%'));
    get('transfer-only').onchange({target:{checked:true,blur(){}}});get('order').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(saved.armies.length,0);assert(saved.heroes.find(h=>h.id==='liu').transfer);assert.equal(E.city(saved,'jiangling').grain,E.city(s,'jiangling').grain);assert.equal(E.city(saved,'jiangling').troops,E.city(s,'jiangling').troops);
  });
  test('rescue UI quotes local cost and creates a real support order',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);
    E.send(s,'jiangling','xiangyang',.4,'liu');s.armies[0].progress=1;E.tick(s,.25);const target=s.armies[0];
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'yongan'}})}});
    assert(get('city-panel').innerHTML.includes('龙胆'));get('skill-zhao-jiuzhu-target').value=target.id;get('skill-zhao-jiuzhu-target').onchange();
    assert.equal(get('skill-zhao-jiuzhu-cast').disabled,false);assert(get('skill-zhao-jiuzhu-state').textContent.includes('本城扣'));get('skill-zhao-jiuzhu-cast').onclick();get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert(saved.armies.find(a=>a.hero==='zhao').support);assert(E.city(saved,'yongan').grain<E.city(s,'yongan').grain);E.validate(saved);
  });
  test('edict UI casts against the selected faction and displays cooldown and ban',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E),cao=s.heroes.find(h=>h.id==='cao');E.city(s,'changan').governor=null;cao.owner='shu';cao.city='jiangling';
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('skill-cao-xietianzi-target').value='wei';get('skill-cao-xietianzi-cast').onclick();
    assert(get('skill-cao-xietianzi-state').textContent.includes('300秒'));assert(get('city-panel').innerHTML.includes('魏不能向蜀出兵'));get('save').onclick();
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(saved.skillRuntime['cao:xietianzi'].uses,1);assert.equal(saved.dispatchBans[0].target,'wei');
  });
  test('AI city panel distinguishes civilian governance from versatile officers',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);
    Object.assign(s.heroes.find(h=>h.id==='zhang'),{owner:'wei',city:'changan',command:30,might:30,intelligence:40,politics:85});E.city(s,'changan').governor='zhang';
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'changan'}})}});
    assert(get('city-panel').innerHTML.includes('AI治理安排'));assert(get('city-panel').innerHTML.includes('留守人选：张飞 · 内政型'));
    assert(get('city-panel').innerHTML.includes('粮兵加成取已任命内政官政治'));
  });
  test('injury UI shows effective attributes and healing countdown after loading',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E),h=s.heroes.find(h=>h.id==='liu');
    Object.assign(h,{command:90,might:80,injuryRemaining:119.25});
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();
    get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    assert(get('city-panel').innerHTML.includes('统76.5 武60'));
    assert(get('city-panel').innerHTML.includes('受伤，尚需脱战120秒'));
    get('help').onclick();assert(get('dialog-body').textContent.includes('武力−25%、统率−15%'));
    get('save').onclick();const saved=JSON.parse(storage.get('sanguo-demo-v1'));assert.equal(saved.heroes.find(h=>h.id==='liu').might,80);
  });
  test('governor selector appoints and dismisses an officer and persists vacancy',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);E.recruit(s,'zhuge','jiangling');
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('map').onclick({target:{closest:()=>({dataset:{city:'jiangling'}})}});
    assert(get('city-panel').innerHTML.includes('内政官'));get('governor-select').onchange({target:{value:'zhuge'}});get('save').onclick();
    assert.equal(E.city(JSON.parse(storage.get('sanguo-demo-v1')),'jiangling').governor,'zhuge');
    get('governor-select').onchange({target:{value:''}});get('save').onclick();get('load').onclick();get('save').onclick();
    assert.equal(E.city(JSON.parse(storage.get('sanguo-demo-v1')),'jiangling').governor,null);
  });
  test('diplomacy picker filters envoys without exposing odds and resolves one attempt',()=>{
    const {get,storage}=createHarness(true),E=require('../src/engine.js'),s=require('./testing-fixtures.cjs').fundedGame(E);s.heroes.find(h=>h.id==='liu').intelligence=100;s.rngState=1;
    storage.set('sanguo-demo-v1',JSON.stringify(s));get('load').onclick();get('diplomacy').onclick({target:{id:'envoy-change'}});assert(get('envoy-dialog').open);get('envoy-search').value='不存在';get('envoy-search').oninput();assert(get('envoy-list').innerHTML.includes('没有符合条件'));get('envoy-search').value='刘备';get('envoy-search').oninput();assert(get('envoy-list').innerHTML.includes('data-envoy="liu"'));assert(!get('envoy-list').innerHTML.includes('data-envoy="zhao"'));get('envoy-list').onclick({target:{dataset:{envoy:'liu'}}});assert(!get('envoy-dialog').open);
    assert(!get('diplomacy').innerHTML.includes('成功率'));assert(!get('diplomacy').innerHTML.includes('%'));assert(!get('diplomacy').innerHTML.includes('data-envoy='));get('diplomacy').onclick({target:{dataset:{ally:'wei'}}});get('save').onclick();
    assert(E.allied(JSON.parse(storage.get('sanguo-demo-v1')),'shu','wei'));assert(get('banner').textContent.includes('联盟成立'));assert(get('diplomacy').innerHTML.includes('剩余150秒'));
    const saved=JSON.parse(storage.get('sanguo-demo-v1'));saved.time=30;storage.set('sanguo-demo-v1',JSON.stringify(saved));get('load').onclick();assert(get('diplomacy').innerHTML.includes('剩余120秒'));
    get('diplomacy').onclick({target:{dataset:{ally:'wei'}}});get('save').onclick();assert(!E.allied(JSON.parse(storage.get('sanguo-demo-v1')),'shu','wei'));
  });
  console.log(`${passed} world map tests passed`);
}
if(require.main===module)run();
module.exports={createHarness};
