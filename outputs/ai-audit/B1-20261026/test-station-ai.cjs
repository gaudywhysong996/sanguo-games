const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const hero=(s,id)=>s.heroes.find(h=>h.id===id);

// A fresh registry per fixture keeps bindings and synthetic definitions isolated.
function fixture(bindings,extraDefs=[]){
  const ctx=vm.createContext({console,structuredClone});
  const defs=S.registry.list.map(({effects,when,condition,...d})=>copy(d));
  for(const def of extraDefs)defs.push(copy(def));
  const registry=S.createRegistry(defs,bindings);
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(fs.readFileSync('src/'+f,'utf8'),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};
  vm.runInContext(fs.readFileSync('src/engine.js','utf8').replace('const api={','const api={aiCastCitySkills,aiOfficerScore,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);
  for(const c of s.cities){c.governor=null;c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=10000;}
  return {e,s};
}
// Hostile armies cannot transit enemy territory, so march a friendly army and
// flip its owner afterwards to stage an attacker on a specific road.
function hostileOnRoad(e,s,from,to,progress=0){
  assert(e.send(s,from,to,.6,null));
  const a=s.armies.at(-1);a.owner='shu';a.progress=progress;
  return a;
}

test('pass-defender skill scores defense under a damaged pass and nothing at a normal city',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia'),pass=e.city(s,'wuguan');
  h.city=pass.id;pass.durability=pass.maxDurability*.3;
  const before=JSON.stringify(s);
  const atPass=e.stationedProfile(s,pass,h,'resident');
  assert.equal(JSON.stringify(s),before);
  // 关城死战: damageDealt +20% below half durability (16) + fatigue on besiegers (5).
  near(atPass.defense,21);assert.equal(atPass.economy,0);assert.equal(atPass.support,0);
  const city=e.city(s,'xiangyang');
  const atCity=e.stationedProfile(s,city,h,'resident');
  assert.equal(atCity.defense,0);
  const plain=e.stationedProfile(s,e.city(s,'changan'),hero(s,'cao'),'resident');
  assert.equal(plain.defense,0);assert.equal(plain.fit,0);
});

test('stationed defender reduces the reserve an attacked city must hold',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia'),pass=e.city(s,'wuguan');
  h.city=pass.id;pass.troops=300;
  hostileOnRoad(e,s,'wan','wuguan',.5);
  const withHero=e.aiDefensePlan(s,'wei').find(d=>d.c.id===pass.id).reserve;
  h.city='xiangyang';
  const without=e.aiDefensePlan(s,'wei').find(d=>d.c.id===pass.id).reserve;
  assert(withHero<without);
});

test('AI moves a station-skill hero to a pressured pass, never a plain officer',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia');h.city='changan';
  const pass=e.city(s,'wuguan');pass.troops=200;
  hostileOnRoad(e,s,'wan','wuguan',1);
  const before=JSON.stringify(s);
  const plan=e.aiStationPlan(s,'wei');
  assert.equal(JSON.stringify(s),before);
  assert(plan);assert.equal(plan.hero,'xia');assert.equal(plan.to,pass.id);
  assert(plan.reason.includes('承压'));
  const plain=fixture({xia:[]});
  assert.equal(plain.e.aiStationPlan(plain.s,'wei'),null);
});

test('station planning never strips a frontier post of its only commander',()=>{
  const {e,s}=fixture({xia:['fuqian.guanchengsizhan']});
  const h=hero(s,'xia');h.city='changan';
  Object.assign(hero(s,'cao'),{city:'changan',command:30,might:30,intelligence:40,politics:80});
  const pass=e.city(s,'wuguan');pass.troops=200;
  hostileOnRoad(e,s,'wan','wuguan',1);
  assert.equal(e.aiStationPlan(s,'wei'),null);
});

test('station AI code names no hero and reads skill semantics from the registry',()=>{
  const source=fs.readFileSync('src/engine.js','utf8');
  const ids=new Set(require('../src/heroes.js').heroes.map(h=>h.id));
  for(const [start,end] of [['// Stationing value is derived','function aiOfficerRole'],['function aiOfficerScore','function aiAttachment']]){
    const block=source.slice(source.indexOf(start),source.indexOf(end));
    assert(block.length>500,start);
    for(const id of ids)assert(!new RegExp('\\b'+id+'\\b').test(block),`hero id ${id} appears in ${start}`);
  }
});

const siegeSkill={id:'test.weicheng',name:'测试围城',description:'',cooldown:0,rules:[{id:'dmg',hook:'damage',scope:'commander',when:{unitKind:['army'],battle:['siege'],targetKind:['city'],damageKind:['normal']},condition:{field:'targetGrain',op:'gte',value:1000},effects:[{kind:'modifier',stat:'damageDealt',operation:'percent',value:0.3}]}]};
function siegeFixture(){
  const {e,s}=fixture({guan:[siegeSkill.id],zhang:[]},[siegeSkill]);
  Object.assign(hero(s,'guan'),{owner:'wei',city:'changan',command:60,might:85,intelligence:70,politics:30});
  Object.assign(hero(s,'zhang'),{owner:'wei',city:'changan',command:75,might:85,intelligence:60,politics:32});
  Object.assign(hero(s,'cao'),{owner:null,city:null});
  const c=e.city(s,'changan');c.troops=800;c.governor=null;
  const target=e.city(s,'wan');target.owner='wu';target.troops=100;target.grain=2000;
  return {e,s,c,target};
}

test('siege-attack skills rate leaders only against a hostile city objective',()=>{
  const {e,s,c,target}=siegeFixture();
  const plan=[{hero:'guan',troops:300},{hero:'zhang',troops:300}];
  const plain=e.aiOfficerScore(s,c,plan);
  assert(e.aiOfficerScore(s,c,plan,target.id)>plain);
  assert.equal(e.aiOfficerScore(s,c,plan,'changan'),plain);
  target.grain=500;
  assert.equal(e.aiOfficerScore(s,c,plan,target.id),plain);
});

test('expedition planning puts the siege specialist in the lead squad while target grain lasts',()=>{
  const {e,s,c,target}=siegeFixture();
  const without=e.aiExpeditionPlan(s,c,Infinity);
  assert.equal(without[0].hero,'zhang');
  assert.equal(without[0].troops,280);assert.equal(without[1].troops,280);
  const withSiege=e.aiExpeditionPlan(s,c,Infinity,target.id);
  assert.equal(withSiege[0].hero,'guan');
  assert.equal(withSiege[0].troops,280);
  target.grain=500;
  const starved=e.aiExpeditionPlan(s,c,Infinity,target.id);
  assert.equal(starved[0].hero,'zhang');
});

test('AI casts an offensive city skill on a marching enemy and an adjacent hostile city',()=>{
  const {e,s}=fixture({zhou:['zhou.huoji']});
  const h=hero(s,'zhou');
  const a=hostileOnRoad(e,s,'xiangyang','jiangxia',.5);
  assert.equal(s.skillRuntime[h.id+':zhou.huoji'],undefined);
  e.aiCastCitySkills(s);
  near(s.skillRuntime[h.id+':zhou.huoji'].readyAt,120);
  assert(e.hasStatus(s,a,'burn'));

  const besiege={id:'test.weicheng2',name:'测试困城',description:'',cooldown:60,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['city']},effects:[{kind:'status',handler:'castChoice',choices:[{id:'besiege',name:'困城',unitKinds:['city'],selector:'adjacentEnemyCity',statuses:[],duration:40,production:0.3}]}]}]};
  const f2=fixture({zhou:[besiege.id]},[besiege]);
  const zhou=f2.s.heroes.find(x=>x.id==='zhou'),target=f2.e.city(f2.s,'xiangyang');
  f2.e.city(f2.s,'wan').owner='wu';
  assert.equal(f2.s.skillRuntime['zhou:'+besiege.id],undefined);
  f2.e.aiCastCitySkills(f2.s);
  near(f2.s.skillRuntime['zhou:'+besiege.id].readyAt,60);
  const row=target.statuses.find(x=>x.skillChoice?.choiceId==='besiege');
  assert(row);assert.equal(row.skillChoice.skillId,besiege.id);
});

console.log(`${passed} station AI tests passed`);
