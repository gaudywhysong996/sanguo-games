'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('../src/world-map.js');
const html=fs.readFileSync('tools/national-map-redesign.html','utf8');
const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1],events={},values=new Map(),elements={};
let zoomed=false,scaledCoords=false,viewportSize=800;const svg={innerHTML:'',attributes:{},style:{},setAttribute(k,v){this.attributes[k]=v;},addEventListener(name,fn){events[name]=fn;},setPointerCapture(){},querySelectorAll(){return []},querySelector(){return null},getBoundingClientRect(){return {width:viewportSize*1.5,height:viewportSize*1.5}},getScreenCTM(){return {inverse(){return {zoomed,scaledCoords};}}},createSVGPoint(){return {matrixTransform(m){return m.zoomed?{x:240+this.x*.5,y:445+this.y*.5}:m.scaledCoords?{x:this.x/1.5,y:this.y/1.5}:{x:this.x,y:this.y}}}}};
const toggles=['relief','rivers','rural','roads','sites','examples'].map(layer=>({dataset:{layer},checked:layer!=='examples',addEventListener(name,fn){this[name]=fn;}}));
const mapWrap={clientWidth:800,clientHeight:800,scrollWidth:1200,scrollHeight:1196,scrollLeft:0,scrollTop:0};
const document={getElementById(id){if(id==='map')return svg;if(id==='map-wrap')return mapWrap;return elements[id]??={textContent:'',attributes:{},addEventListener(name,fn){this[name]=fn},setAttribute(name,value){this.attributes[name]=value}};},querySelectorAll(){return toggles;}};
const localStorage={getItem(key){return values.get(key)??null},setItem(key,value){values.set(key,value)}};
const context={WorldMap:W,document,localStorage};vm.createContext(context);
vm.runInContext(fs.readFileSync('tools/national-map-geography.js','utf8'),context);
vm.runInContext(script,context);
assert.equal(parseFloat(svg.style.width),1200,'地图画布宽度应为适配窗口的 1.5 倍');
assert.equal(mapWrap.scrollLeft,200,'放大后的地图初始应滚动到中部');
assert.equal(vm.runInContext('mapExpansion*markerScale',context),1,'城关图标与画布缩放应相互抵消');
assert.match(svg.innerHTML,/class="site-hit" r="10\.666666666666666"\/><g transform="scale\(0\.6666666666666666\)">/,'城关图标与点击范围应反向缩放');
const position=id=>{const m=svg.innerHTML.match(new RegExp(`data-site="${id}" class="([^"]*)"[^>]* transform="translate\\(([-.0-9]+) ([-.0-9]+)\\)"`));assert(m,id);assert(!m[1].includes('outside'),`${id} 应在陆地内`);return [Number(m[2]),Number(m[3])];};
const manualDefaults={lujiang:[816.7621821469809,634.3331479729261],luoyang:[610.8673095703125,463.4789123535156],hangu:[570.9657592773438,473.9921569824219],hulao:[644.5823974609375,463.6820068359375],chenliu:[689.2525634765625,491.5738830566406],puyang:[731.7713623046875,447.24945068359375],xiaopei:[795.6795654296875,490.13653564453125],guangling:[908.2195979801245,548.2133201810757],shouchun:[798.0374755859375,578.4571533203125],xuchang:[671.7119750976562,542.2194213867188],runan:[722.0458984375,589.6354370117188],wan:[607.4784545898438,566.0013427734375],xinye:[614.4711969074319,605.8449566870258],xiangyang:[569.6801147460938,631.8344116210938],xiangping:[953.7829683537846,178.5288467312164],beiping:[817.3399409360434,230.9789923355932],changsha:[685.9098529714272,808.2233920510962]};
for(const [id,[x,y]] of Object.entries(manualDefaults)){const point=vm.runInContext(`position('${id}')`,context);assert.equal(point.x,x,`${id} 默认横坐标应保留手动布局`);assert.equal(point.y,y,`${id} 默认纵坐标应保留手动布局`);}
for(const id of ['changan','tongguan','hangu','luoyang','hulao','hanzhong','yangping','baishui','jiange','zitong','fushui','mianzhu','chengdu'])position(id);
for(const id of ['ye','nanpi','pingyuan','beihai','puyang','chenliu','xiaopei','xiapi','guangling','xuchang','runan','shouchun'])position(id);
for(const id of ['xiangyang','jiangling','jiangxia','yongan','wuling','changsha','chai','lujiang','jianye','wu','kuaiji'])position(id);
const initialSiteBoxes=W.sites.map(site=>({name:site.name,...vm.runInContext(`siteBounds(W.byId['${site.id}'])`,context)}));
for(let i=0;i<initialSiteBoxes.length;i++)for(let j=i+1;j<initialSiteBoxes.length;j++){
  const a=initialSiteBoxes[i],b=initialSiteBoxes[j];
  assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),`${a.name} 与 ${b.name} 城池图标不应重叠`);
}
for(const toggle of toggles){toggle.checked=false;toggle.change();assert(svg.innerHTML.includes(`class="${toggle.dataset.layer} hidden-layer"`),`${toggle.dataset.layer} 图层应能隐藏`);toggle.checked=true;toggle.change();assert(svg.innerHTML.includes(`class="${toggle.dataset.layer} "`),`${toggle.dataset.layer} 图层应能恢复`);}
const ruralLayer=toggles.find(t=>t.dataset.layer==='rural'),reliefLayer=toggles.find(t=>t.dataset.layer==='relief'),riverLayer=toggles.find(t=>t.dataset.layer==='rivers');
reliefLayer.checked=false;riverLayer.checked=false;reliefLayer.change();assert.match(svg.innerHTML,/<g class="rural "[^>]*><image href="national-map-rural\.svg"/,'关闭山地和水系时田园设施仍可独立显示');
ruralLayer.checked=false;ruralLayer.change();assert.match(svg.innerHTML,/<g class="rural hidden-layer"/,'田园设施应能独立关闭');
reliefLayer.checked=true;riverLayer.checked=true;ruralLayer.checked=true;ruralLayer.change();
const ruralArt=fs.readFileSync('tools/national-map-rural.svg','utf8');
assert.match(html,/<input type="checkbox" data-layer="rural" checked>/,'界面应默认提供田园设施开关');
for(const id of ['jiangnan-farmland','jiangnan-farm-houses','jiangnan-waterwheel'])assert(ruralArt.includes(`id="${id}"`),`${id} 应属于田园设施图层`);
assert(!fs.readFileSync('tools/national-map-relief.svg','utf8').includes('id="jiangnan-farmland"'),'地形图层不应重复绘制田地');
assert(!fs.readFileSync('tools/national-map-relief.svg','utf8').includes('id="jiangnan-farm-houses"'),'地形图层不应重复绘制田边小屋');
assert(!fs.readFileSync('tools/national-map-water-joins.svg','utf8').includes('id="jiangnan-waterwheel"'),'水系图层不应重复绘制水车');
for(const size of [390,600,800,1200]){
  viewportSize=size;vm.runInContext('draw()',context);const layout=vm.runInContext('siteLabelLayout()',context);
  for(const site of W.sites){const label=layout.get(site.id);assert(label.font*1.5>=18-1e-9&&label.font*1.5<=26+1e-9,'全国字级应在放大后保持原有屏幕尺寸');if(site.kind!=='pass')assert(!label.hidden&&!label.crowded,`${site.name} 城名应可显示且不拥挤`);}
  for(const site of W.sites.filter(s=>s.kind==='pass'&&layout.get(s.id).hidden))assert.match(svg.innerHTML,new RegExp(`data-site="${site.id}"[^>]*data-label-hidden="true"[^>]*><title>${site.name}</title><circle`),`${site.name} 关点仍可操作且保留悬停名称`);
  const visible=W.sites.map(s=>({name:s.name,...layout.get(s.id)})).filter(l=>!l.hidden);
  for(let i=0;i<visible.length;i++)for(let j=i+1;j<visible.length;j++){const a=visible[i],b=visible[j];assert(!(a.box.x<b.box.x+b.box.w&&b.box.x<a.box.x+a.box.w&&a.box.y<b.box.y+b.box.h&&b.box.y<a.box.y+a.box.h),`${size}px 下 ${a.name} 与 ${b.name} 不应重叠`);}
}
viewportSize=800;
elements['view-corridor'].click();
const localLayout=vm.runInContext('siteLabelLayout()',context);
for(const site of W.sites)assert(!localLayout.get(site.id).hidden&&localLayout.get(site.id).font*1.5===12,'局部视图应恢复全部城关名称并保持字级');
assert.doesNotMatch(svg.innerHTML,/data-label-hidden="true"/,'局部视图应恢复全部关口文字');
const geography=vm.runInContext('NationalDraftGeography',context);
for(const selector of ['regional-name','geography-name','sea-name'])assert.match(html,new RegExp(`\\.${selector}\\{font:[^}]*'KaiTi',serif`),`${selector} 应使用与战局地图州名一致的字体`);
const renderedRivers=Array.from(vm.runInContext('NationalDraftGeography.rivers.map(riverRuns)',context));
for(let i=0;i<geography.rivers.length;i++){
  const river=geography.rivers[i],runs=renderedRivers[i],expected=river.points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]);
  assert(runs.length>0,`${river.name} 应有显示河段`);
  assert(runs.every(r=>r.kind===(river.name==='Han'||river.name==='Huai'?'secondary':'primary')),`${river.name} 的主支流水系样式应正确`);
  const reconstructed=Array.from(runs,(run,j)=>Array.from(run.points,(p,k)=>j&&k===0?null:[p.x,p.y]).filter(Boolean)).flat();
  assert.equal(reconstructed.length,expected.length,`${river.name} 分段绘制不能丢失或重复河线`);
  reconstructed.forEach((p,j)=>assert(Math.hypot(p[0]-expected[j][0],p[1]-expected[j][1])<1e-6,`${river.name} 的绘制位置必须保持原河线`));
  for(let j=1;j<runs.length;j++){const a=runs[j-1].points.at(-1),b=runs[j].points[0];assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-6,`${river.name} 渐变分段应连续`);}
  if(river.name==='Yellow'||river.name==='Yangtze')assert(runs.every(r=>r.width>=2&&r.width<=(river.name==='Yangtze'?6.4:4.2)),'主河线宽应在上游和下游范围内');
}
assert(renderedRivers.some(r=>r.length>1&&r[0].width<r.at(-1).width),'主河上游应逐渐变宽');
const downstreamWidth=name=>Math.max(...geography.rivers.flatMap((r,i)=>r.name===name?Array.from(renderedRivers[i],run=>run.width):[]));
assert(downstreamWidth('Yangtze')>downstreamWidth('Yellow'),'长江干流应比黄河宽');
assert.match(svg.innerHTML,/<g class="relief "[^>]*>[\s\S]*?秦岭[\s\S]*?太行山[\s\S]*?巴山<\/text><\/g>/,'山脉名称应随地形图层显示');
assert.match(svg.innerHTML,/<g class="rivers ">[\s\S]*?national-map-water-joins\.svg[\s\S]*?汉水<\/text>[\s\S]*?淮水<\/text><\/g>/,'湖泊补线、汉水和淮水名称应随水系图层显示');
const waterGroup=svg.innerHTML.match(/<g class="rivers ">([\s\S]*?)<\/g>/)[1];
assert(waterGroup.indexOf('class="secondary"')<waterGroup.indexOf('class="primary"'),'支流应先绘制，主河应覆盖汇入口，避免浅色端点压在长江水面上');
assert(waterGroup.indexOf('national-map-water-joins.svg')<waterGroup.indexOf('class="primary"'),'湖泊应先于主河绘制，使主河覆盖湖口边缘');
const lakeArt=fs.readFileSync('tools/national-map-water-joins.svg','utf8');
assert.match(lakeArt,/font-family="KaiTi, serif"/,'湖泊名称应使用统一地理字体');
for(const [id,name] of [['dongting','洞庭湖'],['poyang','鄱阳湖'],['chao','巢湖'],['tai','太湖']]){
  assert(lakeArt.includes(`id="lake-${id}"`)&&lakeArt.includes(`>${name}</text>`),`${name} 应保留湖面与名称`);
}
for(const [name,x,y] of [['渤海',888,300],['黄海',1020,450],['东海',1010,720]]){
  assert.equal(vm.runInContext(`inLand({x:${x},y:${y}})`,context),false,`${name} 标记应位于海上`);
  assert(svg.innerHTML.includes(`x="${x}" y="${y}">${name}</text>`),`${name} 应显示在地图底图层`);
}
assert(position('changan')[0]<position('tongguan')[0]&&position('tongguan')[0]<position('hangu')[0]&&position('hangu')[0]<position('luoyang')[0]);
assert(position('hanzhong')[1]<position('baishui')[1]&&position('baishui')[1]<position('jiange')[1]&&position('jiange')[1]<position('zitong')[1]&&position('zitong')[1]<position('chengdu')[1]);
assert(position('yangping')[0]<position('hanzhong')[0]&&position('baishui')[0]<position('jiange')[0]&&position('jiange')[0]>position('zitong')[0]&&position('mianzhu')[0]<position('zitong')[0],'蜀道城关按参考布局错开');
assert(position('ye')[0]<position('pingyuan')[0]&&position('pingyuan')[0]<position('beihai')[0]);
assert(position('nanpi')[1]<position('pingyuan')[1]&&position('pingyuan')[1]<position('puyang')[1]);
assert(position('chenliu')[0]<position('xiaopei')[0]&&position('xiaopei')[0]<position('xiapi')[0]);
assert(position('luoyang')[0]<position('chenliu')[0]&&position('luoyang')[1]<position('chenliu')[1],'陈留应位于洛阳东南');
assert(position('puyang')[0]>position('chenliu')[0]&&position('puyang')[1]<position('chenliu')[1],'濮阳应位于陈留东北');
assert(position('wan')[0]<position('xuchang')[0]&&Math.abs(position('wan')[1]-position('xuchang')[1])<30,'宛和许昌应由西向东排列');
assert(position('xuchang')[0]<position('chenliu')[0]&&position('xuchang')[1]>position('chenliu')[1],'许昌应位于陈留西南');
assert(position('shouchun')[0]>position('xuchang')[0]&&position('shouchun')[1]>position('xiaopei')[1],'寿春应位于许昌以东、小沛以南');
assert(position('xiapi')[1]<position('guangling')[1]&&position('xuchang')[1]<position('runan')[1]);
assert(position('xiangyang')[1]<position('jiangling')[1]&&position('jiangling')[0]<position('jiangxia')[0]&&position('jiangxia')[0]<position('jianye')[0]);
assert(position('yongan')[0]<position('jiangling')[0]&&position('yongan')[1]<position('jiangling')[1]&&position('jiangling')[1]<position('wuling')[1]&&position('yongan')[0]<position('wuling')[0]&&position('wuling')[0]<position('jiangling')[0],'永安、江陵、武陵的相对位置应符合参考图');
assert(position('guangling')[1]<position('jianye')[1]&&position('jianye')[1]<position('wu')[1]);
const labels=W.sites.map(({id})=>{
  const node=svg.innerHTML.match(new RegExp(`data-site="${id}"[^>]*>[\\s\\S]*?<text x="([-.0-9]+)" y="([-.0-9]+)" text-anchor="(start|end)">([^<]+)</text>`));
  assert(node,id);const [x,y]=position(id),font=localLayout.get(id).font,width=Array.from(node[4]).length*font,left=x+Number(node[1])-(node[3]==='end'?width:0);return {id,left,right:left+width,top:y+Number(node[2])-font,bottom:y+Number(node[2])};
});
const regionalLabels=[...svg.innerHTML.matchAll(/<text class="regional-name" x="([\d.]+)" y="([\d.]+)">([^<]+)<\/text>/g)].map(([,x,y,name])=>({name,left:Number(x),right:Number(x)+Array.from(name).length*10,top:Number(y)-9,bottom:Number(y)}));
for(const name of ['横断山','泰山','沂蒙','关中','成都平原','中原','南岭'])assert(regionalLabels.some(label=>label.name===name),`${name} 应有地理标注`);
for(const label of regionalLabels)assert(vm.runInContext(`inLand({x:${(label.left+label.right)/2},y:${(label.top+label.bottom)/2}})`,context),`${label.name} 应位于陆地`);
for(const region of regionalLabels)for(const city of labels){
  assert(!(region.left<city.right&&city.left<region.right&&region.top<city.bottom&&city.top<region.bottom),`${region.name} 不应遮挡 ${city.id} 城名`);
  const [x,y]=position(city.id);assert(!(region.left<x+6&&x-6<region.right&&region.top<y+6&&y-6<region.bottom),`${region.name} 不应遮挡 ${city.id} 城点`);
}
for(const region of regionalLabels)for(const [a,b] of W.roads){
  const from=position(a),to=position(b);
  for(let n=0;n<=100;n++){
    const x=from[0]+(to[0]-from[0])*n/100,y=from[1]+(to[1]-from[1])*n/100;
    assert(!(x>region.left&&x<region.right&&y>region.top&&y<region.bottom),`${region.name} 不应压住 ${a}—${b} 道路`);
  }
}
for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=labels[i],b=labels[j];assert(!(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom),`${a.id} 与 ${b.id} 名称可能重叠`);}
for(const label of labels)for(const other of labels){const b=vm.runInContext(`siteBounds(W.byId['${other.id}'])`,context);assert(!(label.left<b.x+b.w&&b.x<label.right&&label.top<b.y+b.h&&b.y<label.bottom),`${label.id} 名称可能遮住 ${other.id} 城楼`);}
assert(Math.hypot(...position('wan').map((n,i)=>n-position('xuchang')[i]))>35,'许昌与宛应留出城点间距');
assert(Math.hypot(...position('runan').map((n,i)=>n-position('jiangxia')[i]))>35,'汝南与江夏应留出城点间距');
const examples=vm.runInContext('spaceExamples()',context);
for(const region of regionalLabels)for(const e of examples.placed)assert(!(region.left<e.x+e.w&&e.x<region.right&&region.top<e.y+e.h&&e.y<region.bottom),`${region.name} 不应遮挡兵力示例`);
assert(examples.placed.some(e=>e.kind==='garrison')&&examples.placed.some(e=>e.kind==='army'),'示意图应同时提供驻军和部队');
assert.equal(examples.placed.length+examples.missing,14,'空间不足也应如实计数');
assert.equal(examples.missing,1,'扩展间距后仍放不下的示例应如实计数');
assert.equal(examples.placed.length,13,'扩展间距后应显示十三处示例');
assert(!examples.placed.some(e=>e.text==='军 800'),'洛阳—虎牢过于拥挤时应隐藏该占位示例');
assert(examples.placed.some(e=>e.kind==='garrison'&&e.text==='驻 1400'),'洛阳应显示驻军示例');
assert(examples.placed.some(e=>e.text==='军 700'),'函谷—洛阳扩展间距后应可显示部队示例');
assert.match(elements.status.textContent,examples.missing?/示例空间不足未显示/:/密集区域示例已显示/);
for(let i=0;i<examples.placed.length;i++)for(let j=i+1;j<examples.placed.length;j++){
  const a=examples.placed[i],b=examples.placed[j];assert(!(a.x-1<b.x+b.w&&b.x-1<a.x+a.w&&a.y-1<b.y+b.h&&b.y-1<a.y+a.h),'示例标记应保留间距');
}
for(const e of examples.placed)for(const label of labels){
  assert(!(e.x<label.right&&label.left<e.x+e.w&&e.y<label.bottom&&label.top<e.y+e.h),`示例不应遮挡 ${label.id} 名称`);
  const b=vm.runInContext(`siteBounds(W.byId['${label.id}'])`,context);assert(!(e.x<b.x+b.w&&b.x<e.x+e.w&&e.y<b.y+b.h&&b.y<e.y+e.h),`示例不应遮挡 ${label.id} 城楼`);
}
const demoBefore=examples.placed.find(e=>e.text==='驻 1600');assert(demoBefore,'许昌应显示驻军示例');
const [xuchangX,xuchangY]=position('xuchang');
events.pointerdown({target:{closest(){return {dataset:{site:'xuchang'}}}},button:0,pointerId:6,clientX:xuchangX,clientY:xuchangY,preventDefault(){}});
events.pointermove({pointerId:6,clientX:xuchangX+10,clientY:xuchangY+10});
const demoAfter=vm.runInContext('spaceExamples()',context).placed.find(e=>e.text==='驻 1600');
assert(demoAfter&&(demoAfter.x!==demoBefore.x||demoAfter.y!==demoBefore.y),'驻军示例应随城市拖动更新');
events.pointerup({pointerId:6,clientX:xuchangX+10,clientY:xuchangY+10});elements.reset.click();
const rivers=vm.runInContext('NationalDraftGeography',context).rivers.filter(r=>r.name==='Yellow').map(r=>r.points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]));
// 潼关、洛阳以北的示意河段向北微调，两侧逐渐回到原水线。
const yellowAt=lon=>rivers.flat().find(([x])=>Math.abs(x-(lon-96)*38)<.001)[1];
assert(Math.abs(yellowAt(112.1179)-445.5088)<.01,'洛阳附近黄河应按底稿布局略向北移');
assert(Math.abs(yellowAt(110.2699)-464.6842)<.01,'潼关东北河湾应向北移 12 个底稿单位');
assert(Math.abs(yellowAt(110.4857)-394.2752)<.01,'潼关上游应逐渐回到原河道');
const tongYellow=rivers.find(line=>line.some(([x])=>Math.abs(x-(110.2699-96)*38)<.001));
const tongStart=tongYellow.findIndex(([x,y])=>Math.abs(x-(110.4857-96)*38)<.001&&Math.abs(y-394.2752)<.01);
const tongEnd=tongYellow.findIndex(([x])=>Math.abs(x-(112.1179-96)*38)<.001);
assert(tongStart>=0&&tongEnd>tongStart,'潼关调整河段必须留在同一条黄河上');
assert(tongYellow.slice(tongStart+1,tongEnd+1).every((p,i)=>Math.hypot(p[0]-tongYellow[tongStart+i][0],p[1]-tongYellow[tongStart+i][1])<18),'潼关河段过渡应保持连续');
assert(Math.abs(yellowAt(114.8309)-447.0892)<.01,'黄河下游接点应保持原位');
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const roadIntersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
const roadSegments=(a,b)=>{const points=vm.runInContext(`roadPoints('${a}','${b}')`,context);return Array.from(points.slice(1),(p,i)=>[[points[i].x,points[i].y],[p.x,p.y]]);};
for(let i=0;i<W.roads.length;i++)for(let j=i+1;j<W.roads.length;j++){
  const [a,b]=W.roads[i],[c,d]=W.roads[j];if(new Set([a,b,c,d]).size<4)continue;
  assert(!roadSegments(a,b).some(([p,q])=>roadSegments(c,d).some(([r,s])=>roadIntersects(p,q,r,s))),`${a}—${b} 与 ${c}—${d} 不应形成无连接交叉点`);
}
const bendPath=vm.runInContext("path(roadPoints('yongan','wuling'))",context);
assert(roadSegments('yongan','wuling').length>1,'永安—武陵应沿带弯点的道路绘制');
assert.equal(vm.runInContext("path(roadPoints('yongan','wuling').reverse())",context),vm.runInContext("path(roadPoints('wuling','yongan'))",context),'道路双向形状应一致');
assert(svg.innerHTML.includes(`d="${bendPath}" data-road="yongan:wuling"`),'道路点击区域应与弯曲道路重合');
assert(vm.runInContext("roadCrossesWater(yangtze,'yongan','wuling')",context),'弯曲道路与长江的交叉应被检测');
for(const [a,b] of [['pingyuan','puyang'],['ye','puyang']])assert(!roadIntersects(position(a),position(b),position('chenliu'),position('xiaopei')),`${a}—${b} 不应与陈留—小沛形成没有连接的交叉点`);
const crossesRiver=(from,to)=>rivers.some(river=>river.slice(1).some((p,i)=>cross(from,to,river[i])*cross(from,to,p)<0&&cross(river[i],p,from)*cross(river[i],p,to)<0));
for(const [a,b] of [['changan','tongguan'],['tongguan','hangu'],['hangu','luoyang'],['luoyang','hulao'],['puyang','chenliu'],['puyang','xiaopei']]){
  const from=position(a),to=position(b);
  assert(!crossesRiver(from,to),`${a}—${b} 不应穿越黄河`);
}
assert(!crossesRiver(position('beihai'),position('xiapi')),'北海—下邳应位于黄河南侧');
assert.equal(W.travel('beihai','xiapi').crossing,false,'北海—下邳规则不渡河');
const assertReviewCount=()=>assert.equal(elements['water-review-summary'].textContent,`道路与水系核对 · ${(elements['water-review-list'].innerHTML.match(/data-review-road=/g)||[]).length} 处待检查`,'核对清单应汇总当前差异');
assertReviewCount();
assert.doesNotMatch(elements['water-review-list'].innerHTML,/北海—下邳|平原—北海/,'山东水线应与道路规则一致');
assert.match(elements['water-review-list'].innerHTML,/永安—武陵/,'清单应列出长江差异');
elements['water-review-list'].click({target:{closest:()=>({dataset:{reviewRoad:'yongan:wuling'}})}});
assert.match(elements['road-info'].textContent,/永安—武陵.*无渡河.*水线与道路规则不一致/,'点击清单应选中道路并显示规则差异');
const [yonganX,yonganY]=position('yongan');
events.pointerdown({target:{closest(){return {dataset:{site:'yongan'}}}},button:0,pointerId:15,clientX:yonganX,clientY:yonganY,preventDefault(){}});
events.pointermove({pointerId:15,clientX:510,clientY:765});
assertReviewCount();
assert.doesNotMatch(elements['water-review-list'].innerHTML,/永安—武陵/,'已不相交的路线不应继续列出');
assert.notEqual(vm.runInContext("path(roadPoints('yongan','wuling'))",context),bendPath,'弯曲道路应随城池拖动更新');
events.pointerup({pointerId:15,clientX:510,clientY:765});elements.reset.click();
for(const [a,b] of [['changan','hanzhong'],['hanzhong','shangyong'],['yangping','hanzhong'],['hanzhong','baishui'],['baishui','jiange'],['jiange','zitong'],['zitong','fushui'],['fushui','mianzhu']]){
  const getPoints=(from,to)=>vm.runInContext(`roadPoints('${from}','${to}')`,context);
  const forward=getPoints(a,b),originalPath=vm.runInContext(`path(roadPoints('${a}','${b}'))`,context);
  assert(W.roads.some(([from,to])=>(from===a&&to===b)||(from===b&&to===a)),`${a}—${b} 必须是现有道路`);
  assert(forward.length>2,`${a}—${b} 应有转折`);
  assert.equal(vm.runInContext(`path(roadPoints('${a}','${b}').reverse())`,context),vm.runInContext(`path(roadPoints('${b}','${a}'))`,context),`${a}—${b} 双向形状应一致`);
  const drawn=W.roads.find(([from,to])=>(from===a&&to===b)||(from===b&&to===a));
  const renderedPath=vm.runInContext(`path(roadPoints('${drawn[0]}','${drawn[1]}'))`,context);
  assert(svg.innerHTML.includes(`d="${renderedPath}" data-road="${drawn.join(':')}"`),`${a}—${b} 点击区域应与显示路线重合`);
  for(const id of [a,b]){
    const old=vm.runInContext(`position('${id}')`,context);
    vm.runInContext(`moves.set('${id}',{x:${old.x+10},y:${old.y+10}})`,context);
    const moved=getPoints(a,b),endpoint=id===a?moved[0]:moved.at(-1);
    assert.equal(endpoint.x,old.x+10,`${id} 移动后道路端点应连接`);
    assert.equal(endpoint.y,old.y+10,`${id} 移动后道路端点应连接`);
    assert.notEqual(vm.runInContext(`path(roadPoints('${a}','${b}'))`,context),originalPath,`${id} 移动后道路应更新`);
    vm.runInContext(`moves.delete('${id}')`,context);
  }
}
// 蜀道采用两次错向转折，视觉、点击和水系共用同一条折线；端点重合时也不能出现非法坐标。
for(const [a,b] of [['hanzhong','baishui'],['baishui','jiange'],['jiange','zitong'],['zitong','fushui'],['fushui','mianzhu']]){
  const points=vm.runInContext(`roadPoints('${a}','${b}')`,context),start=points[0],end=points.at(-1),dx=end.x-start.x,dy=end.y-start.y;
  const sides=Array.from(points,p=>dx*(p.y-start.y)-dy*(p.x-start.x));
  assert(Math.min(...sides)<-1&&Math.max(...sides)>1,`${a}—${b} 应沿山谷错向转折`);
  vm.runInContext(`moves.set('${b}',position('${a}'))`,context);
  const collapsed=vm.runInContext(`roadPoints('${a}','${b}')`,context);
  assert(Array.from(collapsed).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)),`${a}—${b} 端点重合仍需有限坐标`);
  vm.runInContext(`moves.delete('${b}')`,context);
}
const lowerYellow=rivers.find(line=>line.some(([x,y])=>Math.hypot(x-730,y-423)<0.1));
assert(lowerYellow,'应存在调整后的黄河下游');
assert(rivers.some(line=>line!==lowerYellow&&Math.hypot(line.at(-1)[0]-lowerYellow[0][0],line.at(-1)[1]-lowerYellow[0][1])<0.5),'下游应接续上游黄河');
const coast=vm.runInContext('NationalDraftGeography',context).land.map(line=>line.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]));
const distToSegment=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
const huai=geography.rivers.find(r=>r.name==='Huai').points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]);
assert(huai[0][0]<position('runan')[0]&&huai.at(-1)[0]>position('guangling')[0],'淮水应自汝南西南向广陵以东流去');
assert(coast.some(line=>line.some((p,i)=>distToSegment(huai.at(-1),p,line[(i+1)%line.length])<0.1)),'淮水示意河口应接到海岸');
for(const id of ['runan','shouchun','guangling','jiangxia'])assert(Math.min(...huai.slice(1).map((p,i)=>distToSegment(position(id),huai[i],p)))>8,`${W.byId[id].name}城点不应压在淮水上`);
assert.match(vm.runInContext("waterNotes('runan','shouchun')",context),/淮水示意线/,'跨淮水道路应提示人工核对');
assert.equal(W.travel('runan','shouchun').crossing,false,'示意淮水不自动改变道路规则');
for(const id of ['luoyang','chenliu','puyang']){
  const point=position(id),segments=rivers.flatMap(line=>line.slice(1).map((p,i)=>({a:line[i],b:p,distance:distToSegment(point,line[i],p)})));
  const nearest=segments.reduce((a,b)=>a.distance<b.distance?a:b);
  if(id==='chenliu')assert(nearest.distance>=20,'陈留应与黄河水线保留基本间距');
  else {
    // 用户主动调整洛阳与濮阳的位置并指定为默认；保留南岸和城点不压河的要求。
    assert(nearest.distance>8.35,`${W.byId[id].name}城点不应压在黄河上`);
    assert(cross(nearest.a,nearest.b,point)>0,`${W.byId[id].name}应位于黄河南岸`);
  }
}
assert(coast.some(line=>line.some((p,i)=>distToSegment(lowerYellow.at(-1),p,line[(i+1)%line.length])<0.1)),'黄河示意河口必须接到海岸');
assert(lowerYellow.at(-1)[0]<position('beihai')[0]&&lowerYellow.at(-1)[1]<position('beihai')[1],'黄河示意河口应位于北海西北侧');
for(const [a,b] of [['ye','puyang'],['pingyuan','puyang'],['pingyuan','beihai']]){
  const from=position(a),to=position(b);
  assert(crossesRiver(from,to),`${a}—${b} 应与标记渡黄河的规则一致`);
}
// 分段分别检测，不把彼此断开的天然水线接成额外河段；补线仍需人工验收。
const yangtze=vm.runInContext('NationalDraftGeography',context).rivers.filter(r=>r.name==='Yangtze').map(r=>r.points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]));
const crossesYangtze=(from,to)=>yangtze.some(line=>line.slice(1).some((p,i)=>cross(from,to,line[i])*cross(from,to,p)<0&&cross(line[i],p,from)*cross(line[i],p,to)<0));
for(const [a,b] of [['jiangling','wuling'],['jiangling','changsha'],['jiangxia','chai'],['chai','lujiang'],['lujiang','jianye'],['guangling','jianye']])assert(crossesYangtze(position(a),position(b)),`${a}—${b} 应与现行渡江规则一致`);
for(const [a,b] of [['xiangyang','jiangling'],['jiangling','jiangxia'],['jiangxia','lujiang']])assert(!crossesYangtze(position(a),position(b)),`${a}—${b} 不应穿过长江数据水线`);
assert(!crossesYangtze(position('yongan'),position('jiangling')),'永安—江陵应在长江同侧');
assert(crossesYangtze(position('yongan'),position('wuling')),'永安—武陵的当前视觉路线应如实显示穿江');
assert(!crossesYangtze(position('chengdu'),position('jiangzhou')),'成都—江州应避开上游示意水线');
assert(!crossesYangtze(position('jiangzhou'),position('yongan')),'江州—永安应避开上游示意水线');
assert(crossesYangtze(position('jiangzhou'),position('jianning')),'江州—建宁仍需核对上游示意，不应被当作已解决');
assert.equal(W.travel('jiangzhou','jianning').crossing,false,'上游示意调整不改变江州—建宁的行军规则');
const editedReach=yangtze.find(line=>line.some(([x,y])=>Math.hypot(x-390,y-809)<0.2));
assert(editedReach,'应保留长江上游与修改河段的连接');
assert(yangtze.some(line=>line!==editedReach&&Math.hypot(line.at(-1)[0]-editedReach[0][0],line.at(-1)[1]-editedReach[0][1])<0.1),'蜀地示意应接续上游河段');
assert(editedReach.slice(1).every((p,i)=>distToSegment(position('jiangzhou'),editedReach[i],p)>10),'江州城点应避开河线');
assert(Math.hypot(editedReach.at(-1)[0]-650.9,editedReach.at(-1)[1]-714.7)<0.2,'修改河段应连续连接下游');
assert(yangtze.some(line=>line!==editedReach&&Math.hypot(line[0][0]-editedReach.at(-1)[0],line[0][1]-editedReach.at(-1)[1])<0.1),'长江下游必须接续该河段');
const han=vm.runInContext('NationalDraftGeography',context).rivers.filter(r=>r.name==='Han').map(r=>r.points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]));
assert(han.length>0,'应有独立汉水示意线');
assert(yangtze.some(line=>line.slice(1).some((p,i)=>distToSegment(han[0].at(-1),line[i],p)<0.2)),'汉水河口应连接长江');
assert(han.every(line=>line.slice(1).every((p,i)=>distToSegment(position('jiangxia'),line[i],p)>8.5)),'汉水应给江夏城点留出空间');
// 长江最宽 6.4、黄河 4.2、汉水 2.2；城点半径 5、描边 2.5。
for(const site of W.sites)for(const river of vm.runInContext('NationalDraftGeography',context).rivers){
  const line=river.points.map(([lon,lat])=>[(lon-96)*38,(45-lat)*46]);
  const minDistance=Math.min(...line.slice(1).map((point,i)=>distToSegment(position(site.id),line[i],point)));
  const riverHalfWidth=river.name==='Han'?1.1:river.name==='Yangtze'?3.2:2.1;
  assert(minDistance>6.25+riverHalfWidth,`${site.name} 城点可能被 ${river.name} 河线压住`);
}
const crossesHan=(from,to)=>han.some(line=>line.slice(1).some((p,i)=>cross(from,to,line[i])*cross(from,to,p)<0&&cross(line[i],p,from)*cross(line[i],p,to)<0));
for(const [a,b] of [['wan','xiangyang'],['xinye','xiangyang'],['shangyong','xiangyang']])assert(crossesHan(position(a),position(b)),`${a}—${b} 应穿过汉水示意`);
for(const [a,b] of [['xiangyang','jiangling'],['jiangling','jiangxia']])assert(!crossesHan(position(a),position(b)),`${a}—${b} 不应穿过汉水示意`);
for(const [a,b] of [['jiangxia','runan'],['jiangxia','lujiang'],['jiangxia','chai']]){
  assert(crossesHan(position(a),position(b)),`${a}—${b} 当前穿过汉水示意`);
  events.click({target:{closest(){return {dataset:{road:`${a}:${b}`}}}}});
  assert.match(elements['road-info'].textContent,/穿过汉水示意线，是否需要渡河效果需结合河段和桥梁核对/);
  assert.doesNotMatch(elements['road-info'].textContent,/汉水渡河规则与示意水线待核对/,'仅穿过示意线不应自动认定需要渡河');
}
events.click({target:{closest(){return {dataset:{road:'xinye:xiangyang'}}}}});
assert.match(elements['road-info'].textContent,/汉水/);
assert.doesNotMatch(elements['road-info'].textContent,/是否需要渡河效果需结合河段和桥梁核对/,'本来就是汉水渡河的道路不显示额外疑问');
events.click({target:{closest(){return {dataset:{road:'jiangxia:runan'}}}}});
events.pointerdown({target:{closest(){return {dataset:{site:'jiangxia'}}}},button:0,pointerId:7,clientX:position('jiangxia')[0],clientY:position('jiangxia')[1],preventDefault(){}});
events.pointermove({pointerId:7,clientX:715,clientY:637});
assert.doesNotMatch(elements['road-info'].textContent,/穿过汉水示意线/,'拖动后汉水提示应随实际位置更新');
events.pointerup({pointerId:7,clientX:715,clientY:637});elements.reset.click();
assert.match(elements['road-info'].textContent,/穿过汉水示意线/,'重置后应恢复汉水提示');
events.click({target:{closest(){return {dataset:{road:'pingyuan:beihai'}}}}});assert.match(elements['road-info'].textContent,/黄河/);assert.doesNotMatch(elements['road-info'].textContent,/水线与道路规则不一致/);
events.click({target:{closest(){return {dataset:{road:'beihai:xiapi'}}}}});assert.doesNotMatch(elements['road-info'].textContent,/水线与道路规则不一致/);assert.match(elements['road-info'].textContent,/无渡河/);
for(const [a,b,river] of [['jinyang','anding','黄河'],['anding','wuwei','黄河'],['tianshui','wuwei','黄河'],['chengdu','jianning','长江'],['jiangzhou','jianning','长江']]){
  assert(W.roads.some(([x,y])=>(x===a&&y===b)||(x===b&&y===a)),`${a}—${b} 应是现有道路`);
  for(const [from,to] of [[a,b],[b,a]]){
    const mismatches=vm.runInContext(`waterMismatches('${from}','${to}')`,context),note=vm.runInContext(`waterNotes('${from}','${to}')`,context);
    assert(!mismatches.some(x=>x.startsWith(river)),`${a}—${b} 的上游示意线不应直接当作规则错误`);
    assert(note.includes(`${river}上游示意水线`)&&note.includes('结合河段和桥梁核对'),`${a}—${b} 应保留人工核对提示`);
  }
}
vm.runInContext("moves.set('anding',position('jinyang'))",context);
assert.doesNotMatch(vm.runInContext("waterNotes('jinyang','anding')",context),/黄河上游/, '拖动至不相交时应移除上游提示');
vm.runInContext("moves.delete('anding')",context);
assert.match(svg.innerHTML,/class="road-mismatch"[^>]*\/>(?:<path class="road-hit"[^>]*data-road="yongan:wuling")/,'永安—武陵差异应显示在地图上');
events.click({target:{closest(){return {dataset:{road:'yongan:wuling'}}}}});assert.match(elements['road-info'].textContent,/长江.*水线与道路规则不一致/);assert.match(elements['road-info'].textContent,/无渡河/);
events.click({target:{closest(){return {dataset:{road:'yongan:jiangling'}}}}});assert.doesNotMatch(elements['road-info'].textContent,/长江.*水线与道路规则不一致/);assert.match(elements['road-info'].textContent,/不含示意补线/);
events.pointerdown({target:{closest(){return {dataset:{site:'yongan'}}}},button:0,pointerId:8,clientX:position('yongan')[0],clientY:position('yongan')[1],preventDefault(){}});
events.pointermove({pointerId:8,clientX:478,clientY:755});assert.match(elements['road-info'].textContent,/长江.*水线与道路规则不一致/,'拖动后道路提示应实时更新');events.pointerup({pointerId:8,clientX:478,clientY:755});elements.reset.click();assert.doesNotMatch(elements['road-info'].textContent,/长江.*水线与道路规则不一致/,'重置后恢复默认水线提示');
assert(!W.roads.some(([a,b])=>[a,b].includes('shangyong')&&[a,b].includes('yongan')),'上庸—永安不是当前底稿全国道路');
events.click({target:{closest(){return {dataset:{road:'jiangling:wuling'}}}}});assert.match(elements['road-info'].textContent,/长江/);assert.doesNotMatch(elements['road-info'].textContent,/长江.*水线与道路规则不一致/);
events.click({target:{closest(){return {dataset:{road:'hanzhong:changan'}}}}});assert.match(elements['road-info'].textContent,/险峻山道/);
const siteTarget={closest(selector){return selector==='[data-site]'?{dataset:{site:'hangu'}}:null}};
const hanguBefore=position('hangu'),savedBefore=values.get('national-map-draft-positions-v1');
events.pointerdown({target:siteTarget,button:0,pointerId:9,clientX:100,clientY:100,preventDefault(){}});
events.pointermove({pointerId:9,clientX:103,clientY:102});events.pointerup({pointerId:9,clientX:103,clientY:102});
assert.deepEqual(position('hangu'),hanguBefore,'轻点抖动不得移动关口');assert.equal(values.get('national-map-draft-positions-v1'),savedBefore,'轻点不得写入拖动位置');
assert.match(elements['site-info'].textContent,/函谷关 · 关口/,'轻点关口应显示名称和类型');
assert.match(elements['site-info'].textContent,/相邻 \d+ 处/,'选中据点应显示相邻据点数量');
vm.runInContext('draw()',context);
assert.match(svg.innerHTML,/data-site="hangu"[^>]*data-kind="pass" aria-pressed="true"/,'重绘后应保留关口选中状态');
assert.match(svg.innerHTML,/data-site="luoyang"[^>]*data-kind="city" aria-pressed="false"/,'城市与关口应有各自类型与选中状态');
let keyPrevented=false;events.keydown({key:' ',target:siteTarget,preventDefault(){keyPrevented=true}});assert(keyPrevented);assert.match(elements['site-info'].textContent,/函谷关/);
events.pointerdown({target:siteTarget,button:0,pointerId:10,clientX:100,clientY:100,preventDefault(){}});events.pointermove({pointerId:10,clientX:120,clientY:110});
assert.notDeepEqual(position('hangu'),hanguBefore,'超过阈值应拖动');events.pointercancel({pointerId:10});assert.deepEqual(position('hangu'),hanguBefore,'取消拖动应恢复位置');
vm.runInContext("moves.set('luoyang',{x:620,y:480});moves.set('chengdu',{x:290,y:700});savePositions();draw()",context);
elements['reset-central'].click();
assert.deepEqual(position('luoyang'),manualDefaults.luoyang.map(n=>Number(n.toFixed(1))),'应用中原布局应使用洛阳的新默认位置');
assert.deepEqual(position('chengdu'),[290,700],'应用中原布局应保留其他地区手动位置');
assert.deepEqual(JSON.parse(values.get('national-map-draft-positions-v1')),{chengdu:{x:290,y:700}},'只删除中原的已存位置');
elements.reset.click();
elements['view-bashu'].click();assert.equal(svg.attributes.viewBox,'200 600 360 320');assert.equal(elements['view-bashu'].attributes['aria-pressed'],'true');assert.equal(elements['view-national'].attributes['aria-pressed'],'false');
elements['view-east'].click();assert.equal(svg.attributes.viewBox,'580 265 370 370');assert.equal(elements['view-east'].attributes['aria-pressed'],'true');assert.equal(elements['view-national'].attributes['aria-pressed'],'false');
elements['view-south'].click();assert.equal(svg.attributes.viewBox,'470 520 550 360');assert.equal(elements['view-south'].attributes['aria-pressed'],'true');assert.equal(elements['view-east'].attributes['aria-pressed'],'false');
elements['view-xiliang'].click();assert.equal(svg.attributes.viewBox,'120 225 400 300');assert.equal(elements['view-xiliang'].attributes['aria-pressed'],'true');assert.equal(elements['view-south'].attributes['aria-pressed'],'false');
elements['view-north'].click();assert.equal(svg.attributes.viewBox,'560 95 480 330');
elements['view-jiangnan'].click();assert.equal(svg.attributes.viewBox,'640 600 410 360');
elements['view-yunnan'].click();assert.equal(svg.attributes.viewBox,'210 800 580 290');
elements['view-corridor'].click();assert.equal(svg.attributes.viewBox,'240 445 440 310');assert.equal(elements['view-corridor'].attributes['aria-pressed'],'true');zoomed=true;
events.pointerdown({target:{closest(){return {dataset:{site:'changan'}}}},button:0,pointerId:1,clientX:480,clientY:94,preventDefault(){}});
events.pointermove({pointerId:1,clientX:486,clientY:98});events.pointerup({pointerId:1,clientX:486,clientY:98});
assert.deepEqual(position('changan'),[483,494]);assert(Object.values(JSON.parse(values.get('national-map-draft-positions-v1'))).some(p=>p.x===483&&p.y===494));
vm.runInNewContext(fs.readFileSync('tools/national-map-geography.js','utf8')+'\n'+script,{WorldMap:W,document,localStorage});assert.deepEqual(position('changan'),[483,494],'重新打开后恢复上次拖动的位置');
elements.reset.click();assert.deepEqual(position('changan'),[480,492]);assert.deepEqual(JSON.parse(values.get('national-map-draft-positions-v1')),{});
elements['view-national'].click();assert.equal(svg.attributes.viewBox,'0 0 1292 1288');assert.equal(elements['view-national'].attributes['aria-pressed'],'true');
zoomed=false;scaledCoords=true;
events.pointerdown({target:{closest(){return {dataset:{site:'changan'}}}},button:0,pointerId:21,clientX:720,clientY:738,preventDefault(){}});
events.pointermove({pointerId:21,clientX:735,clientY:753});events.pointerup({pointerId:21,clientX:735,clientY:753});
assert.deepEqual(position('changan'),[490,502],'放大画布拖动 15 屏幕单位应移动 10 原地图单位');
assert.deepEqual(JSON.parse(values.get('national-map-draft-positions-v1')).changan,{x:490,y:502},'放大画布仍按原坐标格式保存位置');
elements.reset.click();
console.log('全国地图草稿：关中蜀道、山东中原与荆襄江东位置、道路地形和位置持久化通过');
