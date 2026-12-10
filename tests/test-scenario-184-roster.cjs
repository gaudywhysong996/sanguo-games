const assert=require('node:assert/strict');
const S=require('../src/scenario-184.js'),W=require('../src/world-map.js'),E=require('../src/engine.js'),H=require('../src/heroes.js'),G=require('../src/scenario-war.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const SECTIONS=['affinities','alliances','garrisons','resources','save'];
let passed=0,failed=0;
function test(name,fn){
  try{fn();passed++;console.log('PASS '+name);}
  catch(error){failed++;console.error('FAIL '+name);console.error(error&&error.stack?error.stack:String(error));}
}

const sections={};

sections.affinities=()=>{
  const entries=S.diplomacy.initial,s=E.createScenarioRoster(S,undefined,{},123);
  assert.equal(entries.length,56);assert.equal(new Set(entries.map(e=>e.from+':'+e.to)).size,56);
  for(const e of entries){assert.notEqual(e.from,e.to);assert.equal(E.factionAffinity(s,e.from,e.to),e.value);assert(e.value>=0&&e.value<=100);assert(![e.from,e.to].includes('士燮'));}
  assert.equal(E.factionAffinity(s,'何进','张角'),0);assert.equal(E.factionAffinity(s,'张角','马腾'),50);assert.equal(E.factionAffinity(s,'马腾','张角'),30);
  for(const [a,b] of [['孙坚','董卓'],['董卓','丁原'],['刘焉','公孙瓒']]){assert.equal(E.factionAffinity(s,a,b),70);assert.equal(E.factionAffinity(s,b,a),70);}
  for(const f of ['何进','刘焉','孙坚','董卓','丁原','公孙瓒']){assert.equal(E.factionAffinity(s,'马腾',f),60);assert.equal(E.factionAffinity(s,f,'马腾'),60);}
  assert.equal(E.factionAffinity(s,'何进','孙坚'),80);assert.equal(E.factionAffinity(s,'孙坚','何进'),85);assert.equal(E.factionAffinity(s,'何进','董卓'),70);assert.equal(E.factionAffinity(s,'董卓','何进'),75);
  E.changeFactionAffinity(s,'何进','孙坚',-20);assert.equal(E.factionAffinity(s,'何进','孙坚'),60);assert.equal(E.factionAffinity(s,'孙坚','何进'),85);
  assert.deepEqual(E.validateScenarioRoster(copy(s)),s);assert.equal(S.diplomacy.initial.find(e=>e.from==='何进'&&e.to==='孙坚').value,80);
  const legacy=copy(s);for(const row of Object.values(legacy.diplomacy.values))for(const to of Object.keys(row))row[to]=50;
  assert.deepEqual(E.validateScenarioRoster(copy(legacy)),legacy);
  assert.equal(s.alliances.length,21);assert.equal(E.factionAffinity(E.createGame(),'shu','wei'),50);
};

sections.alliances=()=>{
  const make=()=>E.createScenarioRoster(S,undefined,{},123);
  const s=make();assert.equal(s.alliances.length,21);
  for(const pair of s.alliances){assert(!pair.includes('张角'));assert.equal(s.allianceExpiresAt[pair.slice().sort().join(':')],1000);}
  assert.equal(s.alliances.filter(p=>p.includes('马腾')).length,6);
  E.tickScenarioRoster(s,999);assert.equal(s.alliances.length,21);
  const saved=E.validateScenarioRoster(copy(s));assert.deepEqual(saved,s);
  E.tickScenarioRoster(saved,1);assert.equal(saved.alliances.length,0);assert.deepEqual(saved.allianceExpiresAt,{});
  const big=make();E.tickScenarioRoster(big,1000);assert.deepEqual(big,saved);
  const old=make();delete old.alliances;delete old.allianceExpiresAt;assert.deepEqual(E.validateScenarioRoster(copy(old)),old);
  for(const mutate of [s=>delete s.allianceExpiresAt,s=>s.alliances.push(s.alliances[0].slice().reverse()),s=>s.alliances[0][0]='不存在',s=>s.allianceExpiresAt[Object.keys(s.allianceExpiresAt)[0]]=NaN]){const bad=make();mutate(bad);assert.throws(()=>E.validateScenarioRoster(bad));}
  for(const initialAlliances of [null,[{from:'何进',to:'何进',duration:3600}],[{from:'何进',to:'刘焉',duration:0}],[{from:'何进',to:'刘焉',duration:3600},{from:'刘焉',to:'何进',duration:3600}]])assert.throws(()=>E.createScenarioRoster({...S,initialAlliances}));
  assert.equal(E.CONFIG.allianceDuration,150);assert.deepEqual(E.createGame().alliances,[]);
};

sections.garrisons=()=>{
  const s=E.createScenarioRoster(S,undefined,{},123);
  assert.equal(Object.keys(S.initialHeroCities).length,66);
  assert.equal(s.heroes.filter(h=>h.owner&&h.city).length,66);
  for(const h of s.heroes.filter(h=>h.owner)){assert.equal(h.city,S.initialHeroCities[h.id]);assert.equal(s.cities.find(c=>c.id===h.city).owner,h.owner);}
  for(const c of s.cities.filter(c=>c.owner))assert(s.heroes.some(h=>h.owner===c.owner&&h.city===c.id));
  for(const id of ['ye','changan','luoyang','chenliu'])assert(s.heroes.some(h=>h.city===id&&H.byId[h.id].politics>=78));
  for(const id of ['ye','changan','chenliu'])assert(s.heroes.some(h=>h.city===id&&H.byId[h.id].command>=75));
  assert.deepEqual(E.validateScenarioRoster(copy(s)),s);
  const old=copy(s);for(const h of old.heroes.filter(h=>h.arrival.status==='affiliated'))h.city=null;assert.deepEqual(E.validateScenarioRoster(copy(old)),old);
  for(const city of ['missing','jiaozhi','nanpi']){const bad=copy(s);bad.heroes.find(h=>h.id==='cao').city=city;assert.throws(()=>E.validateScenarioRoster(bad));}
  for(const p of [{missing:'ye'},{cao:'missing'},{zhao:'ye'}])assert.throws(()=>E.createScenarioRoster({...S,initialHeroCities:p}));
  const custom=E.createScenarioRoster(S,{}, {},123);assert(custom.heroes.filter(h=>h.owner).every(h=>h.city===null));
  assert.equal(s.heroes.find(h=>h.id==='shixie').city,'jiaozhi');assert.equal(s.heroes.find(h=>h.id==='shixie').owner,null);
  assert.equal(s.heroes.find(h=>h.id==='zhao').city,null);
};

sections.resources=()=>{
  assert.deepEqual(Object.keys(S.initialResources).sort(),Object.keys(S.siteOwners).sort());
  const capacity={small:1500,medium:1800,large:2100,pass:1200},storage={small:5000,medium:6000,large:7000,pass:12000},moneyStorage={small:5000,medium:6000,large:7000,pass:3000};
  for(const [id,r] of Object.entries(S.initialResources)){
    const c=W.byId[id];assert(c);
    for(const v of Object.values(r))assert(Number.isInteger(v)&&v>=0);
    assert(r.troops<=capacity[c.size],id+' troop capacity');assert(r.grain<=storage[c.size],id+' grain capacity');assert(r.money<=moneyStorage[c.size],id+' money capacity');
    assert(r.grain>=800&&r.money>=80,id+' can afford one normal 400-person expedition');
  }
  const sum=name=>S.factions.find(f=>f.name===name).siteIds.reduce((a,id)=>{for(const k of ['troops','grain','money'])a[k]+=S.initialResources[id][k];return a;},{troops:0,grain:0,money:0});
  assert.deepEqual(sum('张角'),{troops:9000,grain:17800,money:1500});assert.deepEqual(sum('何进'),{troops:7100,grain:30800,money:11800});
  const recruitLimits={small:1000,medium:1200,large:1400};
  for(const id of S.factions.find(f=>f.name==='张角').cityIds)assert(S.initialResources[id].troops>=recruitLimits[W.byId[id].size],id+' starts at or above its recruit limit');
  assert.deepEqual(S.neutralResources,{small:{troops:250,grain:0,money:0},medium:{troops:300,grain:0,money:0},large:{troops:350,grain:0,money:0},pass:{troops:300,grain:0,money:0}});
  assert.equal(W.cities.filter(c=>!S.cityOwners[c.id]).length,30);
  assert.equal(W.passes.filter(c=>!S.passOwners[c.id]).length,7);
  const roster=E.createScenarioRoster(S,undefined,{},123);assert(roster.cities.every(c=>!Object.hasOwn(c,'money')&&!Object.hasOwn(c,'grain')&&!Object.hasOwn(c,'troops')));
  assert.deepEqual(E.validateScenarioRoster(JSON.parse(JSON.stringify(roster))),roster);
};

sections.save=()=>{
  const expanded=new Set(['huangfusong','zhujun','luzhi','zumao','zhangyan','baoxin','caochun','chendao','huojun','dengzhi','caozhang','liufeng','mengda','menghuo','zhurong','gongsundu','gongsunkang','diaochan','xiahouba','zhugeke','yanghu',
    'caoshuang','xiahouxuan','wangji','guanqiujian','zhugedan','heyan','qiaozhou','huoyi','zongyu','dongjue','simafu','huanfan','wangchang','xumiao','xinxianying','fanjian','huangchong','zhangshao','liuyin','mazhong',
    's_jiangwei','s_lvbu','s_chengong','s_cao','s_yuanshao','s_zhang','s_lumeng']);
  function oldSave(player='张角'){
    const s=copy(G.create(player));
    s.war.heroes=s.war.heroes.filter(h=>!expanded.has(h.id));
    for(const key of Object.keys(s.war.skillRuntime))if(expanded.has(key.split(':')[0]))delete s.war.skillRuntime[key];
    return s;
  }
  for(const player of ['张角',null]){
    const s=oldSave(player),oldRng=s.war.rngState;
    s.war.time=2500;
    for(const h of s.war.heroes)if(h.arrival.status==='pending'&&h.arrival.availableAt<=s.war.time){h.arrival.status='available';h.city=h.arrival.city;}
    const oldHeroes=structuredClone(s.war.heroes);
    G.validate(s);
    assert.equal(s.war.heroes.length,264);
    assert.deepEqual(s.war.heroes.slice(0,216),oldHeroes);
    assert.equal(s.war.rngState,oldRng);
    assert.equal(s.war.time,2500);
    assert(s.war.heroes.every(h=>h.arrival.status!=='pending'||h.arrival.availableAt>2500));
    const once=structuredClone(s);
    G.validate(s);
    assert.deepEqual(s,once);
  }
  for(const corrupt of [
    s=>s.war.heroes.pop(),
    s=>s.war.heroes[0].id='unknown',
    s=>s.war.heroes[1].id=s.war.heroes[0].id,
  ]){
    const s=oldSave();corrupt(s);
    assert.throws(()=>G.validate(s));
  }
};

const labels={
  affinities:'affinities：56方向配置、年代边界、非盟约、单向变更、旧档保留与试玩隔离',
  alliances:'alliances：开局21组联盟、马腾参盟、到期边界、大小步一致、存档保留及非法配置校验',
  garrisons:'garrisons：66人驻城完整、16城有将、内政与前线覆盖、旧档保留、非法配置与自定义城市',
  resources:'resources：16城3关初始资源、容量、出征费用、黄巾补给约束、势力合计与预览隔离',
  save:'save：黄巾旧档武将扩充迁移、进度保留、幂等及损坏档拒绝',
};

const requested=(process.argv[2]||'').replace(/^--/,'');
if(requested&&!SECTIONS.includes(requested)){
  console.error(`Unknown section "${requested}". Usage: node tests/test-scenario-184-roster.cjs [${SECTIONS.join('|')}]`);
  process.exitCode=1;
}else{
  for(const name of SECTIONS){
    if(requested&&requested!==name)continue;
    test(labels[name],sections[name]);
  }
  console.log(`${passed} passed, ${failed} failed`);
  if(failed)process.exitCode=1;
}
