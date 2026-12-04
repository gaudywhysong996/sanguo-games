'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const relief=fs.readFileSync('tools/national-map-relief.svg','utf8');
const rural=fs.readFileSync('tools/national-map-rural.svg','utf8');
const water=fs.readFileSync('tools/national-map-water-joins.svg','utf8');

// 0. P0 六区骨架：ground / texture / veg 三层与统一柔边滤镜。
for(const layer of ['region-ground-layer','region-texture-layer','region-veg-layer']){
  assert(relief.includes(`id="${layer}"`),`${layer} 应存在于地形图层`);
}
for(const region of ['xiliang','beifang','zhongyuan','bashu','yunnan','jiangnan']){
  for(const layer of ['ground','texture','veg']){
    assert(relief.includes(`id="region-${region}-${layer}"`),`region-${region}-${layer} 应存在于地形图层`);
  }
  assert(relief.includes(`id="region-${region}-ground" filter="url(#region-soft-edge)"`),`region-${region}-ground 应使用统一柔边滤镜`);
}
for(const id of ['region-soft-edge','dry-field','terrace-line','subtropical-frond']){
  assert(relief.includes(`id="${id}"`),`${id} 应为 P0 预置的地形母题或滤镜`);
}

// 0b. P1 中原：底色、旱田与路旁疏树已填充。
const zyTexture=relief.slice(relief.indexOf('id="region-zhongyuan-texture"'),relief.indexOf('id="region-bashu-texture"'));
assert((zyTexture.match(/href="#dry-field"/g)||[]).length>=4,'中原纹理层应至少填入 4 组旱田');
const zyVeg=relief.slice(relief.indexOf('id="region-zhongyuan-veg"'),relief.indexOf('id="region-bashu-veg"'));
assert((zyVeg.match(/href="#forest-tree/g)||[]).length>=3,'中原植被层应有路旁疏树');
assert(rural.includes('id="zhongyuan-dry-fields"'),'中原旱田组应存在于田园设施图层');
assert((rural.match(/href="#rural-dry-field"/g)||[]).length>=3,'中原旱田至少应有 3 组');
assert((rural.match(/href="#rural-farmhouse"/g)||[]).length>=2,'中原农舍至少应有 2 座');
assert((rural.match(/href="#rural-haystack"/g)||[]).length>=2,'中原田边至少应有 2 个草垛');
assert((rural.match(/href="#rural-house"/g)||[]).length>=2,'中原农舍至少应有 2 座');
assert((rural.match(/href="#rural-shed"/g)||[]).length>=1,'中原应有场院棚');

// 1. 江南、西凉的区域组与母题应在对应图层落地。
for(const id of ['regional-ground-samples','xiliang-arid-sample','xiliang-extra','xiliang-west','jingnan-hills','jiangnan-waterside-sample','jiangnan-lowhill-veg']){
  assert(relief.includes(`id="${id}"`),`${id} 应存在于地形图层`);
}
for(const id of ['dry-grass-tuft','pebble-cluster','wind-ripple','tea-row','bamboo-clump']){
  assert(relief.includes(`id="${id}"`),`${id} 应为地形母题`);
}
for(const id of ['jiangnan-east-fields','jiangnan-east-grove','jiangnan-lotus','jiangnan-boats','changsha-farmland','changsha-farm-house','changsha-grove','jingnan-farmland','jingnan-farm-house','xiliang-watchtower','xiliang-west-watchtower','rural-tree','rural-boat','rural-watchtower','rural-haystack','rural-house','rural-shed']){
  assert(rural.includes(`id="${id}"`),`${id} 应存在于田园设施图层`);
}

// 2. 区域母题数量要足以形成面貌，而不是单个点缀。
for(const [id,min] of [['dry-grass-tuft',4],['pebble-cluster',4],['wind-ripple',3],['tea-row',2],['bamboo-clump',3]]){
  const count=(relief.match(new RegExp(`href="#${id}"`,'g'))||[]).length;
  assert(count>=min,`${id} 至少应有 ${min} 处，实际 ${count}`);
}

// 3. 图层不混：人文点景只在田园设施，湿地/地形母题只在地形。
for(const id of ['jiangnan-farmland','jiangnan-farm-houses','jiangnan-waterwheel','jiangnan-east-fields','jiangnan-lotus','jiangnan-boats','changsha-farmland','changsha-farm-house','changsha-grove','jingnan-farmland','jingnan-farm-house','xiliang-watchtower','xiliang-west-watchtower']){
  assert(rural.includes(`id="${id}"`),`${id} 应在田园设施图层`);
  assert(!relief.includes(`id="${id}"`),`${id} 不应出现在地形图层`);
}
for(const id of ['tea-row','bamboo-clump','dry-grass-tuft']){
  assert(!rural.includes(`id="${id}"`),`${id} 不应出现在田园设施图层`);
}
assert(!water.includes('id="xiliang-watchtower"'),'土堡不应写入水系图层');

// 4. 所有 use 引用都能在同一文件内解析。
for(const [name,svg] of [['relief',relief],['rural',rural],['water',water]]){
  const ids=new Set([...svg.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
  for(const m of svg.matchAll(/<use href="#([^"]+)"/g)){
    assert(ids.has(m[1]),`${name} 中 #${m[1]} 未定义`);
  }
}

// 5. 点景坐标留在画布范围内，避免误放到图外。
for(const [name,svg] of [['relief',relief],['rural',rural]]){
  for(const m of svg.matchAll(/transform="translate\(([-0-9.]+) ([-0-9.]+)\)/g)){
    const x=Number(m[1]),y=Number(m[2]);
    assert(x>=-40&&x<=1332&&y>=-40&&y<=1328,`${name} 点景 (${x},${y}) 超出画布`);
  }
}
console.log('全国地图分区：江南茶园/竹丛/荷塘/渔舟与西凉干草/砾石/土堡的图层与引用通过');
