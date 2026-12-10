const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../src/hero-appearances.js'),H=require('../src/heroes.js'),S=require('../src/scenario-184.js'),E=require('../src/engine.js'),W=require('../src/world-map.js');
assert.equal(A.profiles.length,264);assert.deepEqual(A.profiles.map(h=>h.id),H.heroes.map(h=>h.id));
for(const p of A.profiles){assert(Object.isFrozen(p.timeline));if(p.defaultCity)assert(W.cities.some(c=>c.name===p.defaultCity),p.name);for(let i=1;i<p.timeline.length;i++)assert(p.timeline[i-1].year<p.timeline[i].year);assert(!p.timeline.some(t=>t.year===251));}
for(const h of H.heroes.slice(181)){if(['s_jiangwei','s_lvbu','s_chengong','s_cao','s_yuanshao','s_zhang','s_lumeng'].includes(h.id))continue;const p=A.byId[h.id];assert(Number.isInteger(p.appearance));assert(p.timeline.length);const row=S.heroes.find(r=>r.id===h.id);assert(row&&row.status!=='unconfigured');if(row.status!=='faction')assert(row.location);}
// 特殊武将的公共资料留空，公共名册状态恒为 unconfigured；九伐中原预览另用剧本覆盖入册。
assert.equal(A.byId.s_jiangwei.appearance,null);assert.equal(A.byId.s_jiangwei.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_jiangwei').status,'unconfigured');
assert.equal(A.byId.s_lvbu.appearance,null);assert.equal(A.byId.s_lvbu.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_lvbu').status,'unconfigured');
assert.equal(A.byId.s_chengong.appearance,null);assert.equal(A.byId.s_chengong.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_chengong').status,'unconfigured');
assert.equal(A.byId.s_cao.appearance,null);assert.equal(A.byId.s_cao.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_cao').status,'unconfigured');
assert.equal(A.byId.s_zhang.appearance,null);assert.equal(A.byId.s_zhang.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_zhang').status,'unconfigured');
assert.equal(A.byId.s_lumeng.appearance,null);assert.equal(A.byId.s_lumeng.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_lumeng').status,'unconfigured');
assert.equal(A.byId.s_yuanshao.appearance,null);assert.equal(A.byId.s_yuanshao.timeline[0].assignment,null);assert.equal(S.heroes.find(h=>h.id==='s_yuanshao').status,'unconfigured');
assert(A.byId.shixie);assert.equal(S.heroes.find(h=>h.id==='shixie').status,'free');
assert.equal(A.byId.xinpi.appearance,189);assert.equal(A.byId.lukang.appearance,240);
const at=(year,month=1)=>A.buildRoster({year,month});
assert.equal(at(187).find(h=>h.id==='zhao').status,'free');
assert.equal(at(200).find(h=>h.id==='zhangliao').faction,'曹操');
assert.equal(at(194,5).find(h=>h.id==='liu').referenceYear,190);
assert.equal(at(194,6).find(h=>h.id==='liu').referenceYear,194);
assert.equal(at(241).find(h=>h.id==='lukang').status,'free');
assert.equal(at(275).find(h=>h.id==='lukang').status,'dead');
const before=JSON.stringify(A.profiles),o=A.buildRoster({year:200,overrides:{zhao:{assignment:'成都(野)'}}});assert.equal(o.find(h=>h.id==='zhao').location,'成都');assert.equal(JSON.stringify(A.profiles),before);
assert.throws(()=>A.buildRoster({year:184,exclude:['missing']}));assert.throws(()=>A.buildRoster({year:184,overrides:{zhao:{foo:1}}}));
assert.equal(A.buildRoster({year:200,factions:['刘备']}).find(h=>h.id==='zhangliao').reason,'missing-faction');
// ignoreDeaths 只放宽卒年过滤：true 全放宽，数组只放宽指定武将，其余仍按死亡年份剔除。
assert.equal(at(253).find(h=>h.id==='sima').status,'dead');
assert.equal(A.buildRoster({year:253,ignoreDeaths:false}).find(h=>h.id==='sima').status,'dead');
assert.equal(A.buildRoster({year:253,ignoreDeaths:true}).find(h=>h.id==='sima').faction,'司马懿');
assert.equal(A.buildRoster({year:253,ignoreDeaths:true}).find(h=>h.id==='caoshuang').faction,'曹爽');
assert.equal(A.buildRoster({year:253,ignoreDeaths:['sima']}).find(h=>h.id==='sima').status,'faction');
assert.equal(A.buildRoster({year:253,ignoreDeaths:['sima']}).find(h=>h.id==='caoshuang').status,'dead');
assert.equal(A.buildRoster({year:253,ignoreDeaths:['sun']}).find(h=>h.id==='sun').assignment,'孙权');
assert.equal(A.buildRoster({year:253,ignoreDeaths:['sima']}).find(h=>h.id==='dengai').status,'faction');
assert.equal(JSON.stringify(A.profiles),before,'ignoreDeaths never rewrites the shared profiles');
for(const ignoreDeaths of ['yes',1,null,[42],['missing'],{}])assert.throws(()=>A.buildRoster({year:253,ignoreDeaths}),Error,String(ignoreDeaths));
const def={id:'shared-test',year:184,month:2,factions:S.factions,cityOwners:S.cityOwners,heroOverrides:S.heroOverrides};
const roster=E.createScenarioRoster(def,undefined,{},123);assert.equal(roster.heroes.length,264);assert(!Object.hasOwn(def,'heroes'));assert.deepEqual(E.validateScenarioRoster(JSON.parse(JSON.stringify(roster))),roster);
const caozhen=roster.heroes.find(h=>h.id==='caozhen');assert.equal(caozhen.arrival.city,'xuchang');assert.equal(caozhen.arrival.year,204);E.tickScenarioRoster(roster,caozhen.arrival.availableAt);assert.equal(caozhen.arrival.status,'available');
const context={};vm.runInNewContext(readBrowserSource('hero-appearances.js'),context);vm.runInNewContext(readBrowserSource('scenario-184.js'),context);assert.equal(context.Scenario184.heroes.length,264);
const html=fs.readFileSync('index.html','utf8');assert(html.indexOf('src="src/hero-appearances.js"')<html.indexOf('src="src/scenario-184.js"'));
console.log('PASS shared 264-person catalogue, 78 additions, dated snapshots, relaxed death filter, overrides, isolation, direct engine loading, timed arrivals and browser loading');
