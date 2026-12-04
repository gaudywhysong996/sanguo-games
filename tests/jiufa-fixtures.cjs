// 九伐专项共用基础设施；各用例仍自行决定种子、库存与科技前置。
const path=require('node:path'),{createRequire}=require('node:module');
const {readSource}=require('./browser-source.cjs');
const E=require('../src/engine.js');
const make=player=>E.createMapGame({mapId:'jiufa',player,rngState:17});
const copy=value=>JSON.parse(JSON.stringify(value));
function engineExposing(...names){
  const file=path.resolve(__dirname,'../src/engine.js');
  const source=readSource('engine.js').replace('const api={','const api={'+names.join(',')+',');
  const mod={exports:{}};
  new Function('module','exports','require','window',source)(mod,mod.exports,createRequire(file),{});
  return mod.exports;
}
module.exports={make,copy,engineExposing};
