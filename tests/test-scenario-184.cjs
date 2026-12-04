const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/scenario-184.js'),H=require('../src/heroes.js'),W=require('../src/world-map.js');
assert.equal(S.year,184);assert.equal(S.month,2);assert.equal(S.playable,true);
assert.equal(S.heroes.length,258);assert.equal(new Set(S.heroes.map(h=>h.id)).size,258);
for(const h of H.heroes.slice(181))assert(S.heroes.some(existing=>existing.id===h.id));
assert(S.heroes.every(h=>H.byId[h.id]?.name===h.name));
const roster=name=>S.factions.find(f=>f.name===name).heroIds;
assert.deepEqual(roster('张角'),['zhangjiao','liaohua','guanhai','zhangbao_huangjin','zhangliang','bocai','liupi','zhangmancheng','hanzhong_huangjin','zhaohong','sunzhong','gongdu','heyi','zhoucang','zhangyan']);
for(const id of ['liu','guan','zhang','liuyan','liuzhang','jianyong'])assert(roster('刘焉').includes(id));
assert(roster('何进').includes('cao'));assert(roster('何进').includes('hejin'));assert(roster('何进').includes('liudai'));assert(roster('何进').includes('zangba'));
assert.equal(S.heroes.find(h=>h.id==='hejin').status,'faction');
assert.equal(S.heroes.find(h=>h.id==='zhao').status,'unavailable');
assert.equal(S.heroes.find(h=>h.id==='xia').status,'undiscovered');
assert.equal(S.heroes.find(h=>h.id==='yanbaihu').status,'free');
assert.equal(S.heroes.filter(h=>h.status==='faction').length,66);
const html=fs.readFileSync('index.html','utf8'),nodes=new Map();
for(const [,id] of html.matchAll(/id="([^"]+)"/g))nodes.set(id,{innerHTML:'',textContent:'',open:false,events:{},focus(){this.focused=true;},addEventListener(k,f){this.events[k]=f;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}});
const get=id=>{assert(nodes.has(id),id);return nodes.get(id);};
let previewRequest,enterRequest;
vm.runInNewContext(readBrowserSource('scenario-preview.js'),{Scenario184:S,HeroCatalogue:H,WorldMap:W,document:{getElementById:get},window:{openTechnologyPreview:(scenario,name)=>{previewRequest={scenario,name};},enterScenario184:name=>{enterRequest=name;}}});
assert(get('scenario-184-note').textContent.includes('君主 张角 · 扩张 95 / 安民 80 / 冒险 85 / 守约 55'));
get('scenario-184-tech-open').onclick();assert.equal(previewRequest.scenario,S);assert.equal(previewRequest.name,'张角');
get('open-scenario-184').onclick();assert(get('scenario-184-dialog').open);
assert(get('scenario-184-roster').innerHTML.includes('廖化'));
get('scenario-184-factions').onclick({target:{closest:()=>({dataset:{scenarioFaction:'何进'}})}});
get('scenario-184-tech-open').onclick();assert.equal(previewRequest.name,'何进');
assert(get('scenario-184-roster').innerHTML.includes('曹操'));assert(!get('scenario-184-roster').innerHTML.includes('廖化'));assert(!get('scenario-184-note').textContent.includes('为空'));
get('close-scenario-184').onclick();assert(!get('scenario-184-dialog').open);assert(get('open-scenario-184').focused);
get('scenario-184-start').onclick();assert.equal(enterRequest,'何进');
console.log('PASS 184剧本身份、分类、关键归属、势力切换、入口与关闭（DOM逻辑）');

assert.equal(S.heroes.find(h=>h.id==='huatuo').status,'unconfigured');
assert.equal(S.heroes.find(h=>h.id==='hanzhong_huangjin').birth,151);
assert.equal(S.heroes.find(h=>h.id==='zhangbao').status,'unavailable');
assert.equal(S.heroes.find(h=>h.id==='huzhen').status,'unavailable');
assert.equal(S.heroes.find(h=>h.id==='guantong').status,'undiscovered');
assert.equal(S.heroes.find(h=>h.id==='liudai').death,192);
assert.equal(S.heroes.filter(h=>h.status==='unavailable').length,145);
assert.equal(S.heroes.filter(h=>h.status==='undiscovered').length,41);
assert.equal(S.heroes.filter(h=>h.status==='free').length,4);
assert.equal(S.heroes.filter(h=>h.status==='unconfigured').length,2);

const assigned=S.factions.flatMap(f=>f.cityIds);
assert.equal(assigned.length,16);assert.equal(new Set(assigned).size,16);
assert(assigned.every(id=>W.byId[id]?.kind==='city'));
assert.deepEqual(S.factions.find(f=>f.name==='张角').cityIds,['nanpi','pingyuan','puyang','xiaopei','xuchang','runan']);
for(const f of S.factions)for(const id of f.cityIds)assert.equal(S.cityOwners[id],f.name);
assert.deepEqual(S.factions.find(f=>f.name==='何进').passIds,['hulao','hangu','tongguan']);
for(const id of ['hulao','hangu','tongguan'])assert.equal(S.passOwners[id],'何进');
assert(!S.factions.some(f=>f.name==='士徽'));
assert.equal(S.cityOwners.xiapi,'孙坚');assert.equal(S.cityOwners.ji,'刘焉');
assert(get('scenario-184-cities').textContent.includes('洛阳'));
assert(get('scenario-184-map').innerHTML.includes('洛阳 · 何进'));
assert(get('scenario-184-map').innerHTML.includes('虎牢关 · 何进'));
assert(get('scenario-184-map').innerHTML.includes('襄平 · 空据点'));
const E=require('../src/engine.js'),initial=E.createScenarioRoster(S);
assert.equal(initial.cities.filter(c=>c.owner).length,16);
assert.equal(initial.cities.find(c=>c.id==='nanpi').owner,'张角');
assert(E.createScenarioRoster(S,{}).cities.every(c=>c.owner===null));
// A changed city owner must not strand its original affiliated officers there.
for(const h of initial.heroes.filter(h=>h.city==='nanpi'))h.city='pingyuan';
initial.cities.find(c=>c.id==='nanpi').owner='何进';
assert.equal(E.validateScenarioRoster(JSON.parse(JSON.stringify(initial))).cities.find(c=>c.id==='nanpi').owner,'何进');
console.log('PASS 初始城市映射、空城、预览、默认初始化与旧归属保留');

assert(!S.factions.some(f=>f.name==='士燮'));
assert.equal(S.heroes.find(h=>h.id==='shixie').status,'free');
assert.equal(S.heroes.find(h=>h.id==='shixie').location,'交趾');
assert.equal(initial.heroes.find(h=>h.id==='shixie').city,'jiaozhi');
assert.equal(initial.heroes.find(h=>h.id==='shixie').owner,null);
assert.equal(S.cityOwners.jiaozhi,undefined);
assert.equal(initial.cities.find(c=>c.id==='jiaozhi').owner,null);
assert(!get('scenario-184-factions').innerHTML.includes('士燮'));
assert(get('scenario-184-map').innerHTML.includes('交趾 · 空据点'));
assert(H.byId.shixie);
console.log('PASS 士燮保留在野且无势力、交趾空城、全局目录保留');

const preview=get('scenario-184-dialog');
preview.getBoundingClientRect=()=>({left:100,right:900,top:80,bottom:700});
get('open-scenario-184').onclick();
preview.events.click({target:preview,clientX:110,clientY:90});
assert(preview.open,'弹窗内部留白不关闭');
preview.events.click({target:get('scenario-184-roster'),clientX:120,clientY:100});
assert(preview.open,'内部内容点击不关闭');
for(const [clientX,clientY] of [[50,200],[950,200],[400,40],[400,750]]){
  get('open-scenario-184').onclick();
  preview.events.click({target:preview,clientX,clientY});
  assert(!preview.open,'点击弹窗外空白关闭');
  assert(get('open-scenario-184').focused,'关闭后焦点回到剧本入口');
}
console.log('PASS 剧本外部留白关闭、内部点击保留及返回焦点（DOM逻辑）');

for(const faction of S.factions){
  get('open-scenario-184').onclick();
  get('scenario-184-factions').onclick({target:{closest:()=>({dataset:{scenarioFaction:faction.name}})}});
  const ranked=faction.heroIds.map(id=>H.byId[id]).sort((a,b)=>Number(b.name===faction.name)-Number(a.name===faction.name)||(b.command+b.might+b.intelligence+b.politics)-(a.command+a.might+a.intelligence+a.politics));
  const previewNames=[...get('scenario-184-roster').innerHTML.matchAll(/<strong>(.*?)<\/strong>/g)].map(match=>match[1]);
  assert.equal(previewNames[0],faction.name,'君主必须置顶');
  assert.deepEqual(previewNames,ranked.slice(0,6).map(h=>h.name),'预览显示君主及总四维最高的五人');
  get('scenario-184-roster-open').onclick();
  assert(get('scenario-184-roster-dialog').open);
  assert(get('scenario-184-dialog').open,'查看全部时保留剧本窗口');
  const allNames=[...get('scenario-184-roster-all').innerHTML.matchAll(/<th scope="row">(.*?)<\/th>/g)].map(match=>match[1]);
  assert.deepEqual(allNames,ranked.map(h=>h.name),'完整名单无遗漏且排序一致');
  get('scenario-184-roster-close').onclick();
  assert(!get('scenario-184-roster-dialog').open);
  assert(get('scenario-184-roster-open').focused);
}
get('scenario-184-roster-open').onclick();
get('close-scenario-184').onclick();
assert(!get('scenario-184-roster-dialog').open,'退出剧本同时关闭完整名单');
console.log('PASS 各势力六人预览、完整名单独立弹窗、关闭及焦点恢复（DOM逻辑）');

assert(get('scenario-184-roster').innerHTML.includes('驻城：'));

get('scenario-184-factions').onclick({target:{closest:()=>({dataset:{scenarioFaction:'张角'}})}});
assert(get('scenario-184-resources').innerHTML.includes('兵力 9000 · 粮草 17800 · 金钱 1500'));
assert(get('scenario-184-resources').innerHTML.includes('南皮'));
get('scenario-184-factions').onclick({target:{closest:()=>({dataset:{scenarioFaction:'何进'}})}});
assert(get('scenario-184-resources').innerHTML.includes('兵力 7100 · 粮草 30800 · 金钱 11800'));
for(const name of ['虎牢关','函谷关','潼关'])assert(get('scenario-184-resources').innerHTML.includes(name));
assert(!get('scenario-184-resources').innerHTML.includes('南皮'));
console.log('PASS 初始资源表随势力切换，逐城与合计显示一致');

assert(get('scenario-184-affinities').innerHTML.includes('<td>0</td><td>0</td>'));
assert(get('scenario-184-affinities').innerHTML.includes('马腾'));
console.log('PASS 势力好感度双向预览');
assert(get('scenario-184-affinities').innerHTML.includes('已结盟 · 1000秒（10个月）'));
assert(get('scenario-184-affinities').innerHTML.includes('未结盟'));
console.log('PASS 初始盟约与长期盟期预览');
