const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/national-map-art.js','utf8'),geography=fs.readFileSync('tools/national-map-geography.js','utf8'),WorldMap=require('../src/world-map.js');
function setup(mode){
  let scheduled,loaded,imageSrc,callback,drawn=0,created=0,scheduleCount=0;
  const nodes=[{href:null,setAttribute(name,value){assert.equal(name,'href');this.href=value;}}];
  const ctx={WorldMap,Image:class{set src(value){imageSrc=value;loaded=this.onload;}},setTimeout(fn){scheduleCount++;scheduled=fn;},URL:{createObjectURL(blob){assert.equal(blob.kind,'png');created++;return 'blob:terrain';}},document:{querySelectorAll(selector){assert.equal(selector,'image[data-national-relief]');return nodes;},createElement(tag){assert.equal(tag,'canvas');return {width:0,height:0,getContext(){return {drawImage(image,x,y,w,h){assert.equal(w,3876);assert.equal(h,3864);drawn++;if(mode==='throw')throw Error('unsupported');}};},toBlob(fn){callback=fn;}};}}};
  vm.createContext(ctx);vm.runInContext(geography,ctx);vm.runInContext(source,ctx);
  return {ctx,nodes,start(){ctx.NationalMapArt.renderBase('scenario');scheduled();assert(imageSrc.startsWith('data:image/svg+xml;base64,'));loaded();},complete(blob){callback?.(blob);},get drawn(){return drawn;},get created(){return created;},get scheduled(){return scheduleCount;}};
}
{
  const t=setup('ok');assert(t.ctx.NationalMapArt.renderBase('scenario').includes('href="tools/national-map-relief.svg"'));for(let i=0;i<20;i++)t.ctx.NationalMapArt.renderBase(i%2?'scenario':'atlas');assert.equal(t.scheduled,1,'缓存生成中重复渲染不应再次排队');t.start();assert.equal(t.drawn,1);assert.equal(t.nodes[0].href,null);t.complete({kind:'png'});assert.equal(t.nodes[0].href,'blob:terrain');for(let i=0;i<20;i++)assert(t.ctx.NationalMapArt.renderBase(i%2?'scenario':'atlas').includes('href="blob:terrain"'));assert.equal(t.scheduled,1);assert.equal(t.drawn,1);assert.equal(t.created,1,'重复打开和重绘必须复用同一缓存');
}
{
  const t=setup('ok');t.start();t.complete(null);assert.equal(t.nodes[0].href,null);assert(t.ctx.NationalMapArt.renderBase('scenario').includes('href="tools/national-map-relief.svg"'));
}
{
  const t=setup('throw');t.start();assert.equal(t.nodes[0].href,null);assert(t.ctx.NationalMapArt.renderBase('scenario').includes('href="tools/national-map-relief.svg"'));
}
console.log('PASS 山川缓存成功、失败回退与后续地图复用');
