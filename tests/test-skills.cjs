const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/skills.js'),F=require('../src/effects.js'),E=require('../src/engine.js');
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
const modifier=(value=.2)=>({kind:'modifier',stat:'grainProduction',operation:'percent',value});
const definition=(id,scope='faction',extra={})=>({id,name:id,scope,hook:'production',effects:[modifier()],...extra});
test('default catalogue contains only enabled skills and definitions are validated and immutable',()=>{
  assert.equal(S.registry.list.length,369);
  const d=definition('a'),r=S.createRegistry([d],{liu:['a']});d.effects[0].value=10;
  assert.equal(r.byId.a.effects[0].value,.2);assert(Object.isFrozen(r.byId.a.effects[0]));
  for(const defs of [[definition('a'),definition('a')],[definition('a','bad')],[definition('a','faction',{hook:'bad'})],[definition('a','faction',{effects:[modifier(NaN)]})],[definition('a','faction',{when:{typo:['x']}})]])assert.throws(()=>S.createRegistry(defs));
  assert.throws(()=>S.createRegistry([definition('a')],{liu:['missing']}));
});
test('scope and role filters deduplicate officers and add same-type effects',()=>{
  const r=S.createRegistry([definition('global'),definition('lead','commander'),definition('local','resident'),definition('deputy','officer',{when:{role:['deputy']}})],{a:['global','lead','local','deputy'],b:['global']});
  const source={id:'a',owner:'shu',roles:['commander','resident']};
  const effects=F.collect(r,[source,source,{id:'b',owner:'shu',roles:[]}],{hook:'production',owner:'shu'});
  assert.equal(effects.length,4);assert.equal(F.modify(100,'grainProduction',effects),180);
  assert.equal(F.collect(r,[{...source,roles:['deputy']}],{hook:'production',owner:'shu'}).length,2);
  assert.equal(F.collect(r,[{...source,owner:null}],{hook:'production',owner:'shu'}).length,0);
  assert.equal(F.collect(r,[source],{hook:'production',owner:'wei'}).length,0);
});
test('battle conditions and numeric caps are explicit',()=>{
  const r=S.createRegistry([definition('city','commander',{hook:'damage',when:{targetKind:['city'],battle:['siege']}})],{a:['city']});
  const sources=[{id:'a',owner:'shu',roles:['commander']}];
  assert.equal(F.collect(r,sources,{hook:'damage',owner:'shu',targetKind:'army',battle:'field'}).length,0);
  assert.equal(F.collect(r,sources,{hook:'damage',owner:'shu',targetKind:'city',battle:'siege'}).length,1);
  assert.equal(F.modify(100,'grainProduction',[modifier(.3),modifier(.3)],{max:150}),150);
  assert.equal(F.modify(100,'grainProduction',[modifier(-2)]),0);
});
test('skill damage reduction ranks the best three with 100/50/10 percent weights',()=>{
  const effect=(value,id,source='a')=>({kind:'modifier',stat:'damageTaken',operation:'percent',value:-value,sourceId:source,skillId:id});
  const list=[effect(.1,'weak'),effect(.3,'best'),effect(.2,'second'),effect(.05,'fourth')];
  const before=JSON.stringify(list),near=(a,b)=>assert(Math.abs(a-b)<1e-9);
  near(F.modify(100,'damageTaken',list),59);
  near(F.modify(100,'damageTaken',[...list].reverse()),59);
  near(F.modify(100,'damageTaken',list.slice(1,2)),70);
  near(F.modify(100,'damageTaken',[effect(.2,'same','a'),effect(.2,'same','b'),effect(.2,'same','c'),effect(.2,'same','d')]),68);
  near(F.modify(100,'damageTaken',[effect(.15,'combined'),effect(.15,'combined'),effect(.2,'second')]),60);
  near(F.modify(100,'damageTaken',[...list,{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.1},{...effect(.2,'weakness'),value:.2}]),69);
  near(F.modify(100,'damageDealt',list.map(e=>({...e,stat:'damageDealt'}))),35);
  assert.equal(JSON.stringify(list),before);
});
test('resident reduction skills re-rank as officers depart and exclude foreign officers',()=>{
  const s=E.createGame(),c=E.city(s,'jiangling'),residents=s.heroes.filter(h=>h.owner==='shu');
  const definitions=residents.map((h,i)=>definition('guard'+i,'resident',{hook:'damage',effects:[{kind:'modifier',stat:'damageTaken',operation:'percent',value:-.2}]}));
  const r=S.createRegistry(definitions,Object.fromEntries(residents.map((h,i)=>[h.id,['guard'+i]])));
  for(const h of residents){h.city=c.id;h.army=null;h.transfer=null;}
  const damage=()=>F.modify(100,'damageTaken',E.skillEffects(s,c,'damage',{},r));
  assert(Math.abs(damage()-68)<1e-9);
  for(const h of residents.slice(2)){h.city=null;h.transfer={};}
  assert(Math.abs(damage()-70)<1e-9);
  residents[1].owner='wei';assert(Math.abs(damage()-80)<1e-9);
});
test('cooldown and use limits are pure and respect exact time boundaries',()=>{
  const d=definition('cast','commander',{hook:'cast',cooldown:20,maxUses:2}),runtime={readyAt:0,uses:0};
  const first=F.activated(d,runtime,10,.25);assert.deepEqual(runtime,{readyAt:0,uses:0});assert.deepEqual(first.runtime,{readyAt:25,uses:1});
  assert.equal(F.availability(d,first.runtime,24).reason,'cooldown');
  const second=F.activated(d,first.runtime,25);assert.equal(second.ok,true);assert.equal(F.availability(d,second.runtime,100).reason,'uses');
  assert.equal(F.activated(d).runtime.uses,1);assert.throws(()=>F.availability(d,{readyAt:0,uses:-1}));
});
test('non-numeric plans require all handlers before any planning occurs',()=>{
  const effects=[{kind:'damage',handler:'percent',ratio:.1},{kind:'status',handler:'slow'}];let called=0;
  assert.throws(()=>F.plan(effects,{}, {percent:()=>{called++;}}));assert.equal(called,0);
  assert.deepEqual(F.plan(effects,{troops:200},{percent:(e,c)=>({loss:c.troops*e.ratio}),slow:()=>({speed:.5})}),[{loss:20},{speed:.5}]);
});
test('engine resolves faction skills from affiliation across travel and removes them on leaving',()=>{
  const s=require('./testing-fixtures.cjs').fundedGame(E),c=E.city(s,'jiangling'),h=s.heroes.find(h=>h.id==='zhao');
  const r=S.createRegistry([definition('global')],{zhao:['global']});
  assert.equal(E.skillEffects(s,c,'production',{},r).length,1);
  h.city=null;h.transfer={};assert.equal(E.skillEffects(s,c,'production',{},r).length,1);
  h.owner=null;assert.equal(E.skillEffects(s,c,'production',{},r).length,0);
});
test('browser scripts load in documented order without CommonJS',()=>{
  const context=vm.createContext({console});
  for(const path of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js','engine.js'])vm.runInContext(readBrowserSource(path),context,{filename:path});
  const s=context.GameEngine.createGame();assert.equal(s.version,E.CONFIG.version);assert.equal(context.SkillCatalogue.registry.list.length,S.registry.list.length);
  assert.equal(context.GameEngine.grainProduction(s,s.cities[0])>0,true);
});
test('city bonuses rank independently and exempt only the current city governor',()=>{
  const stats=['recruitment','grainProduction','moneyProduction','publicSupportRecovery'];
  const s=E.createGame(),c=E.city(s,'jiangling'),heroes=s.heroes.slice(0,4);
  for(const h of heroes){h.owner='shu';h.city=c.id;h.army=null;h.transfer=null;}
  c.governor=heroes[0].id;
  const values=[.4,.3,.2,.1];
  const r=S.createRegistry(heroes.map((h,i)=>definition('bonus'+i,'resident',{effects:stats.map(stat=>({kind:'modifier',stat,operation:'percent',value:values[i]}))})),Object.fromEntries(heroes.map((h,i)=>[h.id,['bonus'+i]])));
  assert.equal(heroes.length,4);
  const value=stat=>F.modify(100,stat,E.skillEffects(s,c,'production',{},r));
  for(const stat of stats)assert(Math.abs(value(stat)-181)<1e-9);
  c.governor=null;for(const stat of stats)assert(Math.abs(value(stat)-157)<1e-9);
  c.governor=heroes[3].id;for(const stat of stats)assert(Math.abs(value(stat)-167)<1e-9);
  heroes[0].transfer={};for(const stat of stats)assert(Math.abs(value(stat)-150)<1e-9);
  heroes[1].owner='wei';for(const stat of stats)assert(Math.abs(value(stat)-130)<1e-9);
});
test('city bonus grouping preserves fixed bonuses, penalties and unrelated stats',()=>{
  const effect=(value,id,operation='percent')=>({kind:'modifier',stat:'grainProduction',value,operation,sourceId:id,skillId:'food',rankCityBonus:true});
  const list=[effect(.2,'a'),effect(.2,'a'),effect(.3,'b'),effect(.2,'c'),effect(.1,'d'),effect(10,'a','add'),effect(20,'b','add'),effect(5,'c','add'),effect(1,'d','add'),effect(-.1,'penalty')];
  const before=JSON.stringify(list);
  assert(Math.abs(F.modify(100,'grainProduction',list)-125.5*1.47)<1e-9);
  assert.equal(JSON.stringify(list),before);
  assert.equal(F.modify(100,'recruitTokenRate',[effect(.2,'a'),effect(.2,'b')].map(e=>({...e,stat:'recruitTokenRate'}))),140);
});
test('all four city consumers apply bonuses and preserve production gates',()=>{
  const context=vm.createContext({console});
  for(const path of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(path),context,{filename:path});
  const stats=['recruitment','grainProduction','moneyProduction','publicSupportRecovery'];
  const defs=['liu','zhao','zhuge','guan'].map((id,i)=>definition(id,'resident',{effects:stats.map(stat=>({kind:'modifier',stat,operation:'percent',value:[.4,.3,.2,.1][i]}))}));
  // Use actual scenario officer IDs, without changing the shipped catalogue.
  const ids=['zhao','guan','zhang','huang'];
  context.SkillCatalogue={...context.SkillCatalogue,registry:S.createRegistry(defs,Object.fromEntries(ids.map((id,i)=>[id,[defs[i].id]])))};
  vm.runInContext(readBrowserSource('engine.js'),context,{filename:'engine.js'});
  const custom=context.GameEngine,s=E.createGame(),c=E.city(s,'jiangling');
  for(const resident of s.heroes)if(resident.city===c.id)resident.city=null;
  for(const h of s.heroes.filter(h=>ids.includes(h.id))){h.owner='shu';h.city=c.id;h.army=null;h.transfer=null;}
  c.governor=ids[0];c.publicSupport=90;c.troops=100;c.grain=1000;c.money=0;c.durability=E.cityMaxDurability(c,s);c.recoveryUntil=0;
  for(const name of ['recruitmentRate','grainProduction','moneyProduction','publicSupportRate'])assert(Math.abs(custom[name](s,c)/E[name](s,c)-1.81)<1e-9,name);
  c.publicSupport=19;for(const name of ['recruitmentRate','grainProduction','moneyProduction'])assert.equal(custom[name](s,c),0);
  c.publicSupport=90;c.durability=0;assert.equal(custom.publicSupportRate(s,c),E.publicSupportRate(s,c));
  c.grain=E.cityGrainCapacity(c,s);c.money=E.cityMoneyCapacity(c,s);assert.equal(custom.grainProduction(s,c),0);assert.equal(custom.moneyProduction(s,c),0);
});
console.log(`${passed} skill interface tests passed`);
