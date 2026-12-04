const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/skills.js'),F=require('../src/effects.js'),E=require('../src/engine.js'),H=require('../src/heroes.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const modifier=(stat,value)=>({kind:'modifier',stat,operation:'percent',value});
const source={id:'liu',owner:'shu',roles:['resident','governor']};
function multi(rules){return S.createRegistry([{id:'multi',name:'复合',scope:'resident',rules}],{liu:['multi']});}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=1729;return s;}
function officer(s,id,city='jiangling',owner='shu'){
  const h={...H.byId[id],owner,city,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);return h;
}
function controlRate(s,c,h,fn){
  // Preserve identical politics and location, changing only the skill binding ID for the control.
  const id=h.id,governor=c.governor;h.id='unbound-test-source';if(governor===id)c.governor=h.id;
  try{return E[fn](s,c);}finally{h.id=id;c.governor=governor;}
}
function customEngine(registry){
  const context=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  context.SkillCatalogue={...context.SkillCatalogue,registry};
  vm.runInContext(readBrowserSource('engine.js'),context,{filename:'engine.js'});return context.GameEngine;
}

test('recruiting a new skill source invalidates a negative per-tick hook result',()=>{
  const context=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  const probe=`const api={testHookAfterRecruit:(s,h,owner)=>{tickHeroesByOwner=new Map(Object.keys(factionsFor(s)).map(id=>[id,[]]));for(const hero of s.heroes)tickHeroesByOwner.get(hero.owner)?.push(hero);tickOwnerHooks=new Map();tickHookPools=new Map();try{const before=ownerProvidesHook(s,owner,'production');setHeroOwner(h,owner);return [before,ownerProvidesHook(s,owner,'production')];}finally{tickHeroesByOwner=tickOwnerHooks=tickHookPools=null;}},`;
  vm.runInContext(readBrowserSource('engine.js').replace('const api={',probe),context,{filename:'engine.js'});
  const e=context.GameEngine,s=e.createGame(),h={...H.byId.niufu,owner:null,city:null,army:null,transfer:null};
  for(const hero of s.heroes)if(hero.owner==='wei')hero.owner=null;
  s.heroes.push(h);const rng=s.rngState,result=e.testHookAfterRecruit(s,h,'wei');
  assert.equal(result[0],false);assert.equal(result[1],true);assert.equal(s.rngState,rng);
});

test('combat modifiers combine commander and deputy attribute effects in one snapshot',()=>{
  const e=require('./jiufa-fixtures.cjs').engineExposing('combatModifiers'),s=require('./testing-fixtures.cjs').fundedGame(e);
  for(const id of ['zhuge','guan'])Object.assign(s.heroes.find(h=>h.id===id),{owner:'shu',city:'jiangling',army:null,transfer:null,injuryRemaining:0});
  assert(e.send(s,'jiangling','xiangyang',.3,'zhuge',['guan']));
  const a=s.armies.at(-1),stats=e.armyCombatStats(s,a),before=JSON.stringify(s),rng=s.rngState;
  const might=e.skillValue(s,a,'attributes','mightAttack',1),guard=e.skillValue(s,a,'attributes','commandReductionBonus',0);
  assert(might>1&&guard>0,'主将与副将的属性技能应同时参与');
  const expected=e.modifiers(stats,might,guard),actual=e.combatModifiers(s,a,stats);
  near(actual.attack,expected.attack);near(actual.reduction,expected.reduction);
  assert.equal(JSON.stringify(s),before);assert.equal(s.rngState,rng);
});

test('multi-hook skills preserve one identity and independent rule eligibility',()=>{
  const r=multi([{id:'food',hook:'production',effects:[modifier('grainProduction',.2)]},{id:'guard',hook:'damage',effects:[modifier('damageTaken',-.2)]}]);
  assert.equal(r.list.length,1);assert.equal(S.hasHook(r.byId.multi,'damage'),true);
  const effects=F.collect(r,[source,source],{owner:'shu',hook:'production'});
  assert.equal(effects.length,1);assert.equal(effects[0].skillId,'multi');assert.equal(effects[0].ruleId,'food');
  near(F.modify(100,'damageTaken',F.collect(r,[source],{owner:'shu',hook:'damage'})),80);
  assert(Object.isFrozen(r.byHook.production.multi));assert(Object.isFrozen(r.byId.multi.rules[0].effects));
});
test('rules within one skill combine before ranked damage reduction',()=>{
  const r=multi([{id:'a',hook:'damage',effects:[modifier('damageTaken',-.15)]},{id:'b',hook:'damage',effects:[modifier('damageTaken',-.15)]}]);
  const effects=F.collect(r,[source],{owner:'shu',hook:'damage'});
  near(F.modify(100,'damageTaken',[...effects,{...effects[0],skillId:'another',value:-.2}]),60);
});
test('composite city bonuses have one rank while governor exemption remains intact',()=>{
  const r=multi([{id:'a',hook:'production',effects:[modifier('grainProduction',.15)]},{id:'b',hook:'production',effects:[modifier('grainProduction',.15)]}]);
  const effects=F.collect(r,[source],{owner:'shu',hook:'production',cityBonusRanking:true,governorId:null});
  near(F.modify(100,'grainProduction',[...effects,{...effects[0],sourceId:'other',skillId:'other',value:.2}]),140);
});
test('nested predicates handle exact boundaries and missing facts fail closed under NOT',()=>{
  const condition={all:[{field:'publicSupport',op:'gte',value:80},{any:[{field:'troops',op:'lt',value:200},{not:{field:'battle',op:'eq',value:'field'}}]}]};
  const r=multi([{id:'conditional',hook:'production',condition,effects:[modifier('grainProduction',.2)]}]);
  const run=facts=>F.collect(r,[source],{owner:'shu',hook:'production',...facts}).length;
  assert.equal(run({publicSupport:80,troops:199}),1);assert.equal(run({publicSupport:79.99,troops:199}),0);
  assert.equal(run({publicSupport:80,troops:200}),0);assert.equal(run({publicSupport:80,troops:200,battle:'siege'}),1);
  assert.equal(run({publicSupport:80,troops:NaN,battle:'field'}),0);
});
test('invalid or ambiguous rule data is rejected before runtime',()=>{
  const rule={id:'ok',hook:'production',effects:[modifier('grainProduction',.2)]};
  for(const rules of [[rule,rule],[{...rule,hook:'unimplemented'}],[{...rule,conditions:{}}],[{...rule,condition:{field:'owner.secret',op:'eq',value:1}}],[{...rule,condition:{field:'publicSupport',op:'gte',value:'80'}}],[{...rule,condition:{any:[]}}]])assert.throws(()=>multi(rules));
  assert.throws(()=>S.createRegistry([{id:'bad',name:'bad',scope:'resident',rules:[rule],effects:rule.effects}]));
  assert.throws(()=>S.createRegistry([{id:'bad',name:'bad',scope:'resident',hook:'production',effects:rule.effects,callback:()=>1}]));
  assert.throws(()=>multi([{...rule,effects:[{kind:'attribute',handler:'officerContribution',ratio:.2,attributes:['troopLimit']}]}]));
});
test('five governance definitions modify only their declared resources for every faction',()=>{
  const cases={chendeng:{grainProduction:1.2,moneyProduction:1.1},mizhu:{moneyProduction:1.25},sunshao:{moneyProduction:1.15,publicSupportRate:1.25},hanxuan:{recruitmentRate:1.1},liudai:{recruitmentRate:1.15}};
  for(const owner of ['shu','wei','wu'])for(const [id,expected] of Object.entries(cases)){
    const s=game(),c=s.cities.find(c=>c.owner===owner&&!E.isPass(c));for(const resident of s.heroes)if(resident.city===c.id)resident.city=null;const h=officer(s,id,c.id,owner);
    Object.assign(c,{governor:id,troops:100,grain:1500,money:0,publicSupport:90,recoveryUntil:0,durability:c.maxDurability});
    for(const fn of ['grainProduction','moneyProduction','publicSupportRate','recruitmentRate'])near(E[fn](s,c),controlRate(s,c,h,fn)*(expected[fn]||1));
    c.governor=null;for(const fn of Object.keys(expected))near(E[fn](s,c),controlRate(s,c,h,fn));
  }
});
test('governance role stops on departure, foreign ownership and loss of appointment',()=>{
  const s=game(),c=E.city(s,'jiangling'),h=officer(s,'chendeng');c.governor=h.id;
  const effects=()=>E.skillEffects(s,c,'production').filter(e=>e.sourceId===h.id);
  assert.equal(effects().length,2);h.transfer={};assert.equal(effects().length,0);h.transfer=null;h.owner='wei';assert.equal(effects().length,0);
  h.owner='shu';h.city=null;assert.equal(effects().length,0);h.retreat={readyAt:20,destination:c.id};assert.equal(effects().length,0);
});
test('Junshou uses the unrounded 80 support threshold and production gates still apply',()=>{
  const s=game(),c=E.city(s,'jiangling');for(const resident of s.heroes)if(resident.city===c.id)resident.city=null;const h=officer(s,'liudai');Object.assign(c,{governor:h.id,troops:100,grain:1000});
  c.publicSupport=79.999;near(E.recruitmentRate(s,c),controlRate(s,c,h,'recruitmentRate'));
  c.publicSupport=80;near(E.recruitmentRate(s,c),controlRate(s,c,h,'recruitmentRate')*1.15);
  c.publicSupport=19;assert.equal(E.recruitmentRate(s,c),0);
  c.publicSupport=100;c.troops=E.recruitmentCeiling(c);assert.equal(E.recruitmentRate(s,c),0);
  const pass=E.city(s,'wuguan');h.city=pass.id;h.owner=pass.owner;pass.governor=h.id;assert.equal(E.recruitmentRate(s,pass),0);
});
test('production bonuses preserve separate grain and money base paces, recovery and storage limits',()=>{
  const s=game(),c=E.city(s,'jiangling'),h=officer(s,'chendeng');Object.assign(c,{governor:h.id,grain:1000,money:0,publicSupport:100,recoveryUntil:30});
  near(E.grainProduction(s,c),c.grainRate*E.CONFIG.cityProductionPace*(1+E.economicPolitics(s,c).grainBonus)*1.2*.4);
  near(E.moneyProduction(s,c),c.moneyRate*E.CONFIG.moneyProductionPace*(1+E.economicPolitics(s,c).grainBonus)*1.1*.4);
  c.grain=E.cityGrainCapacity(c,s);c.money=E.cityMoneyCapacity(c,s);assert.equal(E.grainProduction(s,c),0);assert.equal(E.moneyProduction(s,c),0);
});
test('Ma Su adds only raw intelligence after normal deputy replacement without mutating attributes',()=>{
  const s=game(),h=officer(s,'masu'),lead=s.heroes.find(h=>h.id==='liu');Object.assign(lead,{command:70,might:20,intelligence:80,politics:40});Object.assign(h,{command:85,might:100,intelligence:90,politics:90,injuryRemaining:120});
  const before=JSON.stringify(s.heroes),a={hero:lead.id,deputies:[h.id],owner:'shu'},stats=E.armyCombatStats(s,a);
  near(stats.might,67.5);near(stats.intelligence,107);near(stats.command,70);near(stats.politics,40);assert.equal(stats.boost.key,'might');
  assert.equal(JSON.stringify(s.heroes),before);near(E.armyCombatStats(s,{hero:h.id,deputies:[]}).intelligence,90);
});
test('isolation suppresses Ma Su external contribution consistently with the existing deputy rules',()=>{
  const s=game(),h=officer(s,'masu');assert(E.send(s,'jiangling','xiangyang',.4,'liu',[h.id]));const a=s.armies[0];
  const normal=E.armyCombatStats(s,a);assert(E.applyNamedStatus(s,a,'isolation',10));const isolated=E.armyCombatStats(s,a);
  near(normal.intelligence-isolated.intelligence,h.intelligence*.3);assert.equal(isolated.boost,null);
});
test('action enumeration and all target quotes are pure and share the cast restrictions',()=>{
  const s=game();assert(E.send(s,'jiangling','xiangyang',.4,'liu'));s.armies[0].fighting=true;
  const before=JSON.stringify(s),actions=E.listSkillActions(s,'zhao'),targets=E.listSkillTargets(s,'zhao','jiuzhu');
  assert.deepEqual(actions.map(a=>a.id),['jiuzhu']);assert.equal(targets.length,1);assert.equal(targets[0].quote.ok,true);
  const q=E.quoteSkill(s,'zhao','jiuzhu',s.armies[0].id);assert.equal(q.troops,E.previewSupport(s,'zhao',s.armies[0].id).troops);
  assert.equal(JSON.stringify(s),before);assert.deepEqual(E.listSkillActions(s,'masu'),[]);
});
test('a stale quote cannot dispatch or consume cooldown after resources change',()=>{
  const s=game();assert(E.send(s,'jiangling','xiangyang',.4,'liu'));s.armies[0].fighting=true;
  const q=E.quoteSkill(s,'zhao','jiuzhu',s.armies[0].id);assert(q.ok);E.city(s,'yongan').grain=0;
  const before=JSON.stringify(s);assert.equal(E.castSkill(s,'zhao','jiuzhu',q.targetId).reason,'grain');assert.equal(JSON.stringify(s),before);
});
test('an unsupported later action refuses the whole cast before any earlier effect commits',()=>{
  const r=S.createRegistry([{id:'bad',name:'坏配置',scope:'faction',hook:'cast',rules:[{id:'known',effects:[{kind:'status',handler:'dispatchBan',duration:120}]},{id:'missing',effects:[{kind:'order',handler:'notImplemented'}]}]}],{cao:['bad']});
  const custom=customEngine(r),s=custom.createGame(),before=JSON.stringify(s);
  assert.equal(custom.castSkill(s,'cao','bad','jiangling').ok,false);assert.equal(JSON.stringify(s),before);
});
test('two supported actions with an invalid second target do not partially commit',()=>{
  const r=S.createRegistry([{id:'mixed',name:'混合',scope:'faction',hook:'cast',rules:[{id:'ban',effects:[{kind:'status',handler:'dispatchBan',duration:120}]},{id:'support',effects:[{kind:'order',handler:'supportArmy',ratio:.5,speedBonus:1}]}]}],{cao:['mixed']});
  const custom=customEngine(r),s=custom.createGame(),before=JSON.stringify(s);
  assert.equal(custom.castSkill(s,'cao','mixed','jiangling').ok,false);assert.equal(JSON.stringify(s),before);
});
test('v20 runtime keys, existing cooldowns and use counts survive the composite catalogue',()=>{
  const s=game();assert(E.castSkill(s,'cao','xietianzi','jiangling').ok);
  assert.deepEqual(Object.keys(s.skillRuntime).sort(),['cao:xietianzi','zhao:jiuzhu']);
  const loaded=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded.skillRuntime,s.skillRuntime);assert.deepEqual(loaded.dispatchBans,s.dispatchBans);
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(loaded))),loaded);
});
test('shipped bindings cover the six approved specifications and do not expand the playable roster',()=>{
  const specs=JSON.parse(fs.readFileSync('data/skill-specifications.json','utf8'));
  for(const id of ['chendeng.2','mizhu.1','sunshao.1','hanxuan.1','liudai.1','masu.1']){
    const spec=specs.skills.find(s=>s.id===id);assert(spec);assert.equal(spec.openIssues.length,0);assert(E.heroSkills(spec.heroId).some(s=>s.name===spec.name));
  }
  assert.equal(E.createGame().heroes.length,11);assert.equal(E.CONFIG.version,22);
});
console.log(`${passed} skill framework tests passed`);
