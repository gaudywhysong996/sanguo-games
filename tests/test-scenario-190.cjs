const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/scenario-190.js'),H=require('../src/heroes.js'),W=require('../src/world-map.js'),E=require('../src/engine.js');
const War=require('../src/scenario-war.js'),G=War.forScenario(S);
assert.equal(S.id,'coalition-190');assert.equal(S.title,'反董卓联盟');assert.equal(S.year,190);assert.equal(S.month,1);assert.equal(S.playable,true);
assert.equal(S.saveKey,'sanguo-coalition-190-v1');assert.equal(S.shortTitle,'反董卓');assert.equal(S.technologyLabel,'190年反董卓联盟');
assert.equal(S.heroes.length,264);assert.equal(new Set(S.heroes.map(h=>h.id)).size,264);
assert(S.heroes.every(h=>H.byId[h.id]?.name===h.name));
const statuses=Object.fromEntries(['faction','free','unavailable','undiscovered','unconfigured','dead'].map(status=>[status,S.heroes.filter(h=>h.status===status).length]));
assert.deepEqual(statuses,{faction:114,free:13,unavailable:96,undiscovered:23,unconfigured:8,dead:10});
// 归属与在野地点直接来自190年1月人物表；田畴是唯一因刘虞不在全局名录而保留地点改为在野的例外。
assert.equal(S.heroOverrides.tianchou.assignment,'蓟(野)');
assert.deepEqual(S.heroes.filter(h=>h.status==='free').map(h=>`${h.name}@${h.location}`),['程昱@濮阳','廖化@汝南','严白虎@吴','严舆@吴','管亥@北海','刘繇@寿春','刘辟@汝南','田畴@蓟','龚都@汝南','何仪@汝南','周仓@汝南','卢植@洛阳','张燕@晋阳']);
assert.deepEqual(S.factions.map(f=>f.name),['董卓','袁绍','曹操','马腾','韩馥','刘备','刘岱','孔融','陶谦','袁术','孙坚','刘表','刘焉','张鲁','公孙瓒','公孙度','士燮']);
const roster=name=>[...S.factions.find(f=>f.name===name).heroIds].sort(),expected=(...ids)=>ids.sort();
assert.deepEqual(roster('董卓'),expected('dongzhuo','liru','wangyun','lvbu','huaxiong','lijue','guosi','zhangliao','xunyou','huangfusong','zhujun','jiaxu','niufu','zhangxiu','fanchou','huzhen','gaoshun','songxian','weixu'));
assert.deepEqual(roster('袁绍'),expected('yuanshao','tianfeng','yanliang','wenchou','gaolan','quyi','shenpei','xuyou','yuantan','yuanxi','gaogan','guotu','fengji','chunyuqiong'));
assert.deepEqual(roster('刘备'),expected('liu','guan','zhang','tianyu','jianyong'));
assert.deepEqual(roster('孙坚'),expected('zhou','sunce','sunjian','huanggai','chengpu','handang','zumao'));
assert.deepEqual(roster('刘焉'),expected('liuyan','liuzhang','yanyan','huangquan','liugui','wuyi'));
assert.deepEqual(roster('士燮'),expected('shixie'));
for(const f of S.factions){
  assert.equal(H.rulers[f.leaderId]?.name,f.name);
  const leader=S.heroes.find(h=>h.id===f.leaderId);assert.equal(leader.faction,f.name);assert.equal(leader.status,'faction');
}
assert.equal(new Set(S.factions.map(f=>f.leaderId)).size,17);
assert.equal(S.siteOwners.luoyang,'董卓');assert.equal(S.siteOwners.changan,'董卓');assert.equal(S.siteOwners.hulao,'董卓');assert.equal(S.siteOwners.wuguan,'董卓');
assert.equal(S.siteOwners.hangu,'董卓');assert.equal(S.siteOwners.tongguan,'董卓');assert.equal(S.siteOwners.yangping,'张鲁');
for(const id of ['baishui','jiange','fushui','mianzhu'])assert.equal(S.passOwners[id],'刘焉');
assert.equal(S.cityOwners.xiapi,'陶谦');assert.equal(S.cityOwners.xiaopei,'陶谦');assert.equal(S.cityOwners.guangling,'陶谦');
assert.equal(S.cityOwners.wan,'袁术');assert.equal(S.cityOwners.runan,'袁术');assert.equal(S.cityOwners.changsha,'孙坚');
assert.equal(S.cityOwners.xiangyang,'刘表');assert.equal(S.cityOwners.jiangling,'刘表');assert.equal(S.cityOwners.jiangxia,'刘表');assert.equal(S.cityOwners.xinye,'刘表');
assert.equal(S.cityOwners.chengdu,'刘焉');assert.equal(S.cityOwners.beiping,'公孙瓒');assert.equal(S.cityOwners.ji,'公孙瓒');assert.equal(S.cityOwners.xiangping,'公孙度');assert.equal(S.cityOwners.jiaozhi,'士燮');
const assigned=S.factions.flatMap(f=>f.cityIds);assert.equal(assigned.length,32);assert.equal(new Set(assigned).size,32);assert(assigned.every(id=>W.byId[id]?.kind==='city'));
const passes=S.factions.flatMap(f=>f.passIds);assert.equal(passes.length,9);assert.equal(new Set(passes).size,9);assert(passes.every(id=>W.byId[id]?.kind==='pass'));
assert.equal(W.sites.filter(s=>s.kind==='city'&&!S.cityOwners[s.id]).length,14);
assert.equal(W.sites.filter(s=>s.kind==='pass'&&!S.passOwners[s.id]).length,1);assert.equal(S.passOwners.huguan,undefined);
for(const f of S.factions)for(const id of f.siteIds)assert.equal(S.siteOwners[id],f.name);
const placed=Object.values(S.initialHeroCities);assert.equal(placed.length,114);
for(const [id,cityId] of Object.entries(S.initialHeroCities)){
  const hero=S.heroes.find(h=>h.id===id);assert(hero&&hero.status==='faction',id);assert.equal(hero.faction,S.siteOwners[cityId],id);assert.equal(W.byId[cityId].kind,'city',id);
}
assert.equal(Object.keys(S.initialResources).length,41);
for(const [id,r] of Object.entries(S.initialResources)){
  const site=W.byId[id],city={id,name:site.name,owner:S.siteOwners[id],troops:r.troops,grain:r.grain,money:r.money,durability:site.maxDurability,maxDurability:site.maxDurability,morale:100,recoveryUntil:0,publicSupport:100};
  assert(S.siteOwners[id],id);assert(r.troops<=E.cityCapacity(city),id);assert(r.grain<=E.cityGrainCapacity(city),id);assert(r.money<=E.cityMoneyCapacity(city),id);
}
for(const size of ['small','medium','large','pass']){const r=S.neutralResources[size];assert.equal(r.grain,0);assert.equal(r.money,0);assert(r.troops<=1200,size);}
const names=S.factions.map(f=>f.name),values=new Map(S.diplomacy.initial.map(e=>[`${e.from}|${e.to}`,e.value]));
assert.equal(values.size,17*16);
for(const a of names)for(const b of names)if(a!==b)assert(values.has(`${a}|${b}`),`${a}->${b}`);
assert(values.size===S.diplomacy.initial.length);
assert.equal(values.get('董卓|袁绍'),20);assert.equal(values.get('袁绍|董卓'),15);assert.equal(values.get('董卓|马腾'),30);assert.equal(values.get('马腾|董卓'),35);
assert.equal(values.get('袁绍|曹操'),80);assert.equal(values.get('刘备|公孙瓒'),85);assert.equal(values.get('刘焉|张鲁'),30);
assert.equal(S.initialAlliances.length,120);assert.equal(new Set(S.initialAlliances.map(e=>[e.from,e.to].sort().join('|'))).size,120);
const coalition=names.filter(name=>name!=='董卓');
for(const e of S.initialAlliances){assert.equal(e.duration,3600);assert(coalition.includes(e.from)&&coalition.includes(e.to));assert.notEqual(e.from,e.to);}
for(let i=0;i<coalition.length;i++)for(let j=i+1;j<coalition.length;j++)assert(S.initialAlliances.some(e=>[e.from,e.to].includes(coalition[i])&&[e.from,e.to].includes(coalition[j])));
assert(!S.initialAlliances.some(e=>e.from==='董卓'||e.to==='董卓'));

const initial=E.createScenarioRoster(S);
assert.equal(initial.heroes.length,264);assert.equal(initial.alliances.length,120);assert.equal(initial.cities.length,46);
assert.equal(initial.cities.filter(c=>c.owner).length,32);assert.equal(initial.rulers.leaders['董卓'],'dongzhuo');assert.equal(initial.rulers.leaders['公孙度'],'gongsundu');
E.validateScenarioRoster(JSON.parse(JSON.stringify(initial)));
assert.equal(War.forScenario(S),G);assert.notEqual(G,War);assert.equal(War.forScenario(require('../src/scenario-184.js')),War);
assert.throws(()=>G.validate(War.create('何进')),/反董卓战局(格式|配置)无效/);
assert.throws(()=>War.validate(G.create('董卓')),/黄巾战局(格式|配置)无效/);
for(const player of [...names,null]){
  const s=G.create(player);assert.equal(s.player,player);assert.equal(s.war.player,player);assert.equal(s.war.scenario,'world');assert.equal(s.war.startYear,190);assert.equal(s.war.startMonth,1);
  assert.equal(s.war.factions.length,17);assert.equal(s.war.heroes.length,264);assert.equal(s.war.alliances.length,120);assert.equal(!!s.war.observer,player===null);
  assert.deepEqual(s.war.rulers.leaders,initial.rulers.leaders);
  G.validate(s);const round=JSON.parse(JSON.stringify(s));G.validate(round);assert.equal(round.war.heroes.length,264);
}
const ticking=G.create('曹操'),start=ticking.war.time;for(let i=0;i<4;i++)G.tick(ticking,1);
assert.equal(ticking.war.time,start+4);G.validate(ticking);
// 反董卓旧档：缺最近若干整批扩充武将时补员，进度、随机状态与幂等一律保持。
for(const drop of [1,2,3,4,5,6,7,27,48]){
  const missing=new Set(H.heroes.slice(-drop).map(h=>h.id)),s=JSON.parse(JSON.stringify(G.create('曹操')));
  s.war.heroes=s.war.heroes.filter(h=>!missing.has(h.id));
  for(const key of Object.keys(s.war.skillRuntime))if(missing.has(key.split(':')[0]))delete s.war.skillRuntime[key];
  s.war.time=1800;for(const h of s.war.heroes)if(h.arrival.status==='pending'&&h.arrival.availableAt<=1800){h.arrival.status='available';h.city=h.arrival.city;}
  const rng=s.war.rngState,keep=structuredClone(s.war.heroes);
  G.validate(s);
  assert.equal(s.war.heroes.length,264);assert.equal(s.war.time,1800);assert.equal(s.war.rngState,rng);
  assert.deepEqual(s.war.heroes.slice(0,keep.length),keep);
  const once=JSON.parse(JSON.stringify(s));G.validate(s);assert.deepEqual(s,once);
}

const html=fs.readFileSync('index.html','utf8'),nodes=new Map();
for(const [,id] of html.matchAll(/id="([^"]+)"/g))nodes.set(id,{innerHTML:'',textContent:'',open:false,events:{},focus(){this.focused=true;},addEventListener(k,f){this.events[k]=f;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}});
const get=id=>{assert(nodes.has(id),id);return nodes.get(id);};
let previewRequest,enterRequest;
vm.runInNewContext(readBrowserSource('scenario-190-preview.js'),{Scenario190:S,HeroCatalogue:H,WorldMap:W,document:{getElementById:get},window:{openTechnologyPreview:(scenario,name)=>{previewRequest={scenario,name};},enterScenario190:(name,fresh)=>{enterRequest={name,fresh};}}});
assert(get('scenario-190-note').textContent.includes('君主 董卓'));
assert(get('scenario-190-note').textContent.includes('扩张'));
assert(get('scenario-190-faction-title').textContent==='董卓势力 · 19人');
assert(get('scenario-190-cities').textContent.includes('4城＋4关'));
assert(get('scenario-190-cities').textContent.includes('虎牢关'));
assert(get('scenario-190-resources').innerHTML.includes('兵力 '));
assert(!get('scenario-190-affinities').innerHTML.includes('已结盟 · '));
assert(get('scenario-190-roster').innerHTML.includes('张辽'));assert(get('scenario-190-roster').innerHTML.includes('皇甫嵩'));
get('scenario-190-tech-open').onclick();assert.equal(previewRequest.scenario,S);assert.equal(previewRequest.name,'董卓');
get('scenario-190-factions').onclick({target:{closest:()=>({dataset:{scenarioFaction:'刘备'}})}});
assert(get('scenario-190-faction-title').textContent==='刘备势力 · 5人');
assert(get('scenario-190-note').textContent.includes('君主 刘备'));
assert(get('scenario-190-cities').textContent.includes('平原'));
assert.equal((get('scenario-190-affinities').innerHTML.match(/已结盟 · /g)||[]).length,15);
assert(get('scenario-190-roster').innerHTML.includes('关羽'));assert(!get('scenario-190-roster').innerHTML.includes('吕布'));
get('open-scenario-190').onclick();assert(get('scenario-190-dialog').open);
get('scenario-190-roster-open').onclick();assert(get('scenario-190-roster-dialog').open);
assert(get('scenario-190-roster-all').innerHTML.includes('张飞'));
get('scenario-190-roster-close').onclick();assert(!get('scenario-190-roster-dialog').open);assert(get('scenario-190-roster-open').focused);
get('close-scenario-190').onclick();assert(!get('scenario-190-dialog').open);assert(get('open-scenario-190').focused);
get('scenario-190-start').onclick();assert.equal(enterRequest.name,'刘备');
get('scenario-190-recover').onclick();assert.equal(enterRequest.fresh,true);
get('scenario-190-observe').onclick();assert.equal(enterRequest.name,null);
console.log('PASS 190反董卓联盟：人物归属、17势力、32城9关、资源、272项好感、120组盟约、主引擎建局与预览入口');
