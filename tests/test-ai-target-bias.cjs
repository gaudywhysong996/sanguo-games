const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const city=(s,id)=>E.city(s,id);

// Wei borders two soft Shu cities in the passes map; Wu is allied so the
// southern cities never compete. Everything else is neutralised to one value:
// no rates, equal grain and equal garrisons.
function softGame(biasCity,biasWeight,until){
  const s=E.createGame();s.rngState=20261028;
  for(const c of s.cities)Object.assign(c,{owner:'wei',troops:100,rate:0,grainRate:0,grain:4000,money:4000,morale:100,publicSupport:100,governor:null});
  for(const id of ['jiangling','shangyong','yongan'])city(s,id).owner='shu';
  for(const id of ['jiangxia','changsha','chai'])city(s,id).owner='wu';
  s.alliances=[['wei','wu']];s.allianceExpiresAt['wei:wu']=s.time+3600;
  city(s,'xiangyang').troops=900;
  for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null});
  for(const id of ['cao','xia'])Object.assign(s.heroes.find(h=>h.id===id),{owner:'wei',city:'xiangyang'});
  E.setFactionRuler(s,'wei',null);
  if(biasCity)E.setCityTargetBias(s,'wei',[biasCity],biasWeight,until);
  return s;
}
function sallyTarget(s){
  assert(E.aiOpportunityStrike(s,'wei'));
  const a=s.armies.find(a=>a.owner==='wei'&&!a.operation);
  assert(a);E.validate(s);return E.armyDestination(a);
}
function operationTargets(s){
  s.aiClock=9;E.tick(s,.25);
  return [...new Set(s.armies.filter(a=>a.owner==='wei'&&a.operation).map(a=>a.operation.target))];
}

test('the city bias defaults to one and lapses at its expiry clock',()=>{
  const s=softGame();
  assert.equal(E.aiCityTargetBias(s,'wei',city(s,'jiangling')),1);
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),1);
  E.setCityTargetBias(s,'wei',['jiangling'],1.6,50);
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),1.6);
  assert.equal(E.aiCityTargetBias(s,'wei','shangyong'),1,'only the listed city changes');
  assert.equal(E.aiCityTargetBias(s,'wu','jiangling'),1,'another faction keeps its own row');
  s.time=50;
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),1,'an expired entry is neutral');
  E.validate(s);
});

test('one call sets several cities and clearing keeps the other rows intact',()=>{
  const s=softGame();
  E.setCityTargetBias(s,'wei',['jiangling','shangyong'],2);
  E.setCityTargetBias(s,'wu',['chai'],.5);
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),2);
  assert.equal(E.aiCityTargetBias(s,'wei','shangyong'),2);
  assert.equal(E.aiCityTargetBias(s,'wu','chai'),.5);
  E.clearCityTargetBias(s,'wei',['jiangling']);
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),1);
  assert.equal(E.aiCityTargetBias(s,'wei','shangyong'),2);
  E.clearCityTargetBias(s,'wei');
  assert.equal('wei' in s.targetBias,false);
  assert.equal(E.aiCityTargetBias(s,'wu','chai'),.5,'clearing one faction keeps the other row');
  E.clearCityTargetBias(s,'wu');
  assert.equal('targetBias' in s,false,'the empty table is dropped from the save');
  E.clearCityTargetBias(s,'wu');
  E.validate(s);
});

test('bad weight input is refused by the setters, the factory and validate',()=>{
  const s=softGame();
  assert.throws(()=>E.setCityTargetBias(s,'han',['jiangling'],1),/城市权重势力无效/);
  assert.throws(()=>E.setCityTargetBias(s,'wei',[],1),/城市权重目标无效/);
  assert.throws(()=>E.setCityTargetBias(s,'wei',['nowhere'],1),/城市权重目标无效/);
  for(const weight of [0,.09,4.01,NaN,Infinity,'2'])assert.throws(()=>E.setCityTargetBias(s,'wei',['jiangling'],weight),/城市权重系数无效/);
  for(const until of [-1,NaN,Infinity])assert.throws(()=>E.setCityTargetBias(s,'wei',['jiangling'],1,until),/城市权重期限无效/);
  E.setCityTargetBias(s,'wei',['jiangling'],.1);
  E.setCityTargetBias(s,'wei',['shangyong'],4);
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),.1);
  assert.equal(E.aiCityTargetBias(s,'wei','shangyong'),4);
  assert.throws(()=>E.createGame({targetBias:{wei:{jiangling:{weight:9}}}}),/城市权重系数无效/);

  const tampered=[
    [],{wei:[]},{wei:{}},{han:{jiangling:{weight:1}}},{wei:{nowhere:{weight:1}}},
    {wei:{jiangling:{}}},{wei:{jiangling:{weight:0}}},{wei:{jiangling:{weight:1,until:-2}}},
    {wei:{jiangling:{weight:1,extra:true}}},{wei:{jiangling:{weight:1,until:5,extra:true}}},
  ];
  for(const value of tampered){
    const copy=structuredClone(s);copy.targetBias=value;
    assert.throws(()=>E.validate(copy),/城市权重/,JSON.stringify(value));
  }
});

test('an opportunistic sally follows the city weight in both directions',()=>{
  const base=sallyTarget(softGame());
  const other=base==='jiangling'?'shangyong':'jiangling';
  assert(['jiangling','shangyong'].includes(base));
  const biasedOther=sallyTarget(softGame(other,4));
  assert.equal(biasedOther,other,'a 4x weight must pull the sally to the other city');
  const biasedBase=sallyTarget(softGame(base,4));
  assert.equal(biasedBase,base,'the weight must not push away from the city it favours');
  assert.equal(sallyTarget(softGame(other,1)),base,'a neutral weight changes nothing');
  assert.equal(sallyTarget(softGame(other,4,0)),base,'an entry that expired at time zero is neutral');
});

test('the formal operation draw follows the city weight in both directions',()=>{
  for(const target of ['jiangling','shangyong']){
    const s=softGame(target,4);
    assert.deepEqual(operationTargets(s),[target],`the weighted city should win the operation slot: ${target}`);
    E.validate(s);
  }
  const s=softGame();
  const base=operationTargets(s);
  assert.equal(base.length,1);
  assert(['jiangling','shangyong'].includes(base[0]));
  E.validate(s);
});

test('the bias survives a save round trip and the classic factory',()=>{
  const plain=E.createGame();
  assert.equal('targetBias' in plain,false,'a plain game must not add the field to the save');
  const s=E.createGame({targetBias:{wei:{jiangling:{weight:2,until:400}}}});
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),2);
  E.validate(s);
  const copy=E.validate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(copy.targetBias,s.targetBias);
  assert.equal(E.aiCityTargetBias(copy,'wei','jiangling'),2);
});

test('a world scenario forwards its target bias into the same field',()=>{
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  const game=War.forScenario({...S,targetBias:{曹操:{changan:{weight:1.5}}}}).create('曹操');
  assert.equal(E.aiCityTargetBias(game.war,'曹操','changan'),1.5);
  assert.equal(E.aiCityTargetBias(game.war,'曹操','luoyang'),1);
  E.validate(game.war);
});

test('an empty bias table counts as unconfigured in both factories',()=>{
  const classic=E.createGame({targetBias:{}});
  assert.equal('targetBias' in classic,false,'an empty classic bias must not be written to the save');
  E.validate(classic);
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  const game=War.forScenario({...S,targetBias:{}}).create('曹操');
  assert.deepEqual(Object.keys(game.war.targetBias??{}),['孙坚'],'an empty scenario bias must not be written to the save；只剩开局功业写入的孙坚建业权重');
  E.validate(game.war);
});

test('an explicit invalid bias type is refused by both factories',()=>{
  for(const value of [[],0,'',null,NaN,false]){
    assert.throws(()=>E.createGame({targetBias:value}),/城市权重/,JSON.stringify(value)+' must not be treated as unconfigured');
  }
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  for(const value of [[],0,'',null]){
    assert.throws(()=>War.forScenario({...S,targetBias:value}).create('曹操'),/城市权重/,JSON.stringify(value)+' must not be treated as unconfigured');
  }
  // An empty row is configured content, so it still has to be rejected.
  assert.throws(()=>E.createGame({targetBias:{wei:{}}}),/城市权重/);
  assert.throws(()=>War.forScenario({...S,targetBias:{曹操:{}}}).create('曹操'),/城市权重/);
});

test('a non-empty bias table survives both factories unchanged',()=>{
  const table={wei:{jiangling:{weight:2,until:400}}};
  const classic=E.createGame({targetBias:table});
  assert.deepEqual(classic.targetBias,table,'the configured table is kept verbatim');
  assert.equal(E.aiCityTargetBias(classic,'wei','jiangling'),2);
  E.validate(classic);
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  const game=War.forScenario({...S,targetBias:{曹操:{changan:{weight:1.5}}}}).create('曹操');
  assert.deepEqual(game.war.targetBias.曹操,{changan:{weight:1.5}},'配置行原样保留');
  assert.deepEqual(game.war.targetBias.孙坚,{jianye:{weight:2,until:400}},'虎踞江东另写建业权重，不改配置行');
  E.validate(game.war);
});

// Exotic objects are objects too, so the old checks (typeof x==='object' plus
// Object.keys) read an empty Date/Map/Set/null-prototype record as “no own keys”,
// i.e. unconfigured, and validate then found nothing to complain about.
function exoticBias(){
  const Table=class{constructor(){this.wei={jiangling:{weight:2}}}};
  return [
    new Date(0),new Map(),new Map([['wei',{jiangling:{weight:2}}]]),
    new Set(),new Set(['wei']),/x/,Uint8Array.from([1]),new Number(3),
    Object.create(null),Object.assign(Object.create(null),{wei:{jiangling:{weight:2}}}),
    new Table(),
  ];
}
const exoticName=v=>Object.getPrototypeOf(v)===null?'NullProto':v.constructor?.name||typeof v;

test('a non-plain bias object is refused by the classic factory',()=>{
  for(const value of exoticBias())
    assert.throws(()=>E.createGame({targetBias:value}),/城市权重/,`${exoticName(value)} must not be treated as unconfigured`);
  const s=E.createGame({targetBias:{wei:{jiangling:{weight:2}}}});
  E.validate(s);
});

test('a non-plain bias object is refused by the scenario factory',()=>{
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  for(const value of exoticBias())
    assert.throws(()=>War.forScenario({...S,targetBias:value}).create('曹操'),/城市权重/,`${exoticName(value)} must not be treated as unconfigured`);
  E.validate(War.forScenario({...S,targetBias:{曹操:{changan:{weight:1.5}}}}).create('曹操').war);
});

test('a non-plain bias object is refused by validate at every level',()=>{
  for(const [name,wrap] of [['table',v=>v],['row',v=>({wei:v})],['entry',v=>({wei:{jiangling:v}})]]){
    for(const value of exoticBias()){
      const copy=structuredClone(softGame());
      copy.targetBias=wrap(value);
      assert.throws(()=>E.validate(copy),/城市权重/,`a ${exoticName(value)} ${name} must not pass validation`);
    }
  }
});

test('a plain record table still passes validate after the type tightening',()=>{
  const s=softGame('jiangling',2,400);
  assert.deepEqual(s.targetBias,{wei:{jiangling:{weight:2,until:400}}});
  E.validate(s);
  E.validate(E.createGame({targetBias:{wei:{jiangling:{weight:2}}}}));
});

// Cloning before validating is the other half of the hole: JSON.stringify and
// structuredClone both drop function values, symbol keys and non-enumerable
// members, so a caller could hand the factory a field the engine silently
// threw away and validate would never see it.
function smuggledEntries(){
  const hidden={weight:2};
  Object.defineProperty(hidden,'secret',{value:()=>1,enumerable:false});
  const sym={weight:2};
  sym[Symbol.for('bias')]=1;
  return [
    ['FunctionExtra',{weight:2,extra:()=>1}],
    ['FunctionUntil',{weight:2,until:()=>1}],
    ['StringWeight',{weight:'2'}],
    ['HiddenKey',hidden],
    ['SymbolKey',sym],
    ['GetterFunction',{get weight(){return()=>1}}],
    ['NestedDate',new Date(0)],
    ['NestedMap',new Map([['jiangling',{weight:2}]])],
    ['NullProtoEntry',Object.assign(Object.create(null),{weight:2})],
  ];
}
function smuggledRows(){
  return [
    ['NullProtoRow',Object.assign(Object.create(null),{jiangling:{weight:2}})],
    ['DateRow',new Date(0)],
    ['FunctionRow',{jiangling:{weight:2},extra:()=>1}],
    ['HiddenRow',Object.defineProperty({jiangling:{weight:2}},'secret',{value:1,enumerable:false})],
    ['SymbolRow',{[Symbol.for('bias')]:1,jiangling:{weight:2}}],
  ];
}

test('a smuggled illegal entry is refused by the classic factory, not cloned away',()=>{
  for(const [name,entry] of smuggledEntries())
    assert.throws(()=>E.createGame({targetBias:{wei:{jiangling:entry}}}),/城市权重/,`${name} must not be silently dropped`);
});

test('a smuggled illegal row is refused by the classic factory, not cloned away',()=>{
  for(const [name,row] of smuggledRows())
    assert.throws(()=>E.createGame({targetBias:{wei:row}}),/城市权重/,`${name} must not be silently dropped`);
  assert.throws(()=>E.createGame({targetBias:{wei:{jiangling:{weight:2}},extra:()=>1}}),/城市权重/);
  assert.throws(()=>E.createGame({targetBias:{wei:{jiangling:{weight:2}},[Symbol.for('bias')]:1}}),/城市权重/);
  assert.throws(()=>E.createGame({targetBias:{wei:{jiangling:{weight:2}},extra:new Date(0)}}),/城市权重/);
});

test('a smuggled illegal member is refused by the scenario factory, not cloned away',()=>{
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  for(const [name,entry] of smuggledEntries())
    assert.throws(()=>War.forScenario({...S,targetBias:{曹操:{changan:entry}}}).create('曹操'),/城市权重/,`${name} must not be silently dropped`);
  for(const [name,row] of smuggledRows())
    assert.throws(()=>War.forScenario({...S,targetBias:{曹操:row}}).create('曹操'),/城市权重/,`${name} must not be silently dropped`);
  assert.throws(()=>War.forScenario({...S,targetBias:{曹操:{changan:{weight:1.5}},extra:()=>1}}).create('曹操'),/城市权重/);
});

// The old unset checks used Object.keys, so a top-level table whose only members
// were non-enumerable or symbol keys counted as "unconfigured" and the factories
// dropped it in silence; validate skipped it for the same reason. A hidden member
// on an otherwise-populated table was invisible to validate the same way.
function smuggledTables(){
  const hidden={};
  Object.defineProperty(hidden,'wei',{value:{jiangling:{weight:2}},enumerable:false});
  const hiddenSym={};
  Object.defineProperty(hiddenSym,Symbol.for('bias'),{value:{wei:{jiangling:{weight:2}}}});
  const hiddenOnFull={wei:{jiangling:{weight:2}}};
  Object.defineProperty(hiddenOnFull,'secret',{value:1,enumerable:false});
  const symbolOnFull={wei:{jiangling:{weight:2}}};
  symbolOnFull[Symbol.for('bias')]=1;
  const entryHidden={weight:2};
  Object.defineProperty(entryHidden,'secret',{value:1,enumerable:false});
  const rowHidden={jiangling:{weight:2}};
  Object.defineProperty(rowHidden,'secret',{value:1,enumerable:false});
  return [
    ['HiddenOnlyTable',hidden],['HiddenOnlySymbolTable',hiddenSym],
    ['HiddenMemberTable',hiddenOnFull],['SymbolMemberTable',symbolOnFull],
    ['HiddenMemberRow',rowHidden],['HiddenMemberEntry',entryHidden],
  ];
}

test('a hidden or symbol key is configured content, never an unconfigured table',()=>{
  const S=require('../src/scenario-190.js'),War=require('../src/scenario-war.js');
  for(const [name,table] of smuggledTables()){
    assert.throws(()=>E.createGame({targetBias:table}),/城市权重/,`${name} must not be silently treated as unconfigured`);
    assert.throws(()=>War.forScenario({...S,targetBias:table}).create('曹操'),/城市权重/,`${name} must not be silently treated as unconfigured`);
  }
  // A truly empty plain record {} stays “not configured” in both factories.
  assert.equal('targetBias' in E.createGame({targetBias:{}}),false);
});

test('validate refuses a hidden or symbol key at table, row and entry level',()=>{
  for(const [name,table] of smuggledTables()){
    const copy=structuredClone(softGame());
    copy.targetBias=table;
    assert.throws(()=>E.validate(copy),/城市权重/,`${name} must not pass validation`);
  }
  const s=structuredClone(softGame());
  s.targetBias=Object.defineProperty({},Symbol.for('bias'),{value:{wei:{jiangling:{weight:2}}}});
  assert.throws(()=>E.validate(s),/城市权重/,'a symbol-only table must not pass validation');
  // An empty plain record {} in a loaded save still counts as unconfigured.
  const neutral=structuredClone(softGame());
  neutral.targetBias={};
  E.validate(neutral);
});

test('a rejected bias leaves the caller table untouched and an accepted one is a copy',()=>{
  const table={wei:{jiangling:{weight:2,extra:()=>1}}};
  assert.throws(()=>E.createGame({targetBias:table}),/城市权重/);
  assert.deepEqual(Object.keys(table.wei.jiangling),['weight','extra'],'a rejected table is not rewritten');
  const good={wei:{jiangling:{weight:2,until:400}}};
  const s=E.createGame({targetBias:good});
  assert.notEqual(s.targetBias,good);
  assert.notEqual(s.targetBias.wei,good.wei);
  assert.notEqual(s.targetBias.wei.jiangling,good.wei.jiangling);
  assert.deepEqual(s.targetBias,good);
  good.wei.jiangling.weight=4;
  assert.equal(E.aiCityTargetBias(s,'wei','jiangling'),2,'the game keeps its own copy');
  E.validate(s);
});

// A city the faction cannot reach in one march forwards its desire down the own
// road corridor to the first hostile city. The gateway is the only one scored, so
// no remote order is created and no unoccupied city is ever crossed by an army.
function distant(s,id,weight,until){
  E.setCityTargetBias(s,'wei',[id],weight,until);return s;
}
function shuChangsha(s){city(s,'changsha').owner='shu';return s;}

test('a distant desire forwards to the first adjacent enemy city and moves the front',()=>{
  const base=operationTargets(softGame());
  assert.deepEqual(base,['jiangling'],'the unweighted front takes the nearer southern gate');
  const s=distant(softGame(),'yongan',2);
  assert.deepEqual(operationTargets(s),['shangyong'],'the yongan desire forwards to its first hostile gate');
  E.validate(s);
});

test('the forwarded pull is continuous: 2 outranks 1.5, both outrank neutral, and 1 is neutral',()=>{
  const near=distant(softGame(),'yongan',1.5),strong=distant(softGame(),'yongan',2);
  const p15=E.aiEffectiveTargetBias(near,'wei','shangyong'),p2=E.aiEffectiveTargetBias(strong,'wei','shangyong');
  assert(p15>1&&p2>p15,`2 must pull harder than 1.5 (got ${p15} and ${p2})`);
  assert(p15<1.5&&p2<2,'the corridor discount must keep the pull inside the configured weight');
  assert.equal(E.aiEffectiveTargetBias(near,'wei','jiangling'),1,'the other gate stays neutral');
  const weak=distant(softGame(),'yongan',.5),weaker=distant(softGame(),'yongan',.1);
  const pWeak=E.aiEffectiveTargetBias(weak,'wei','shangyong'),pWeaker=E.aiEffectiveTargetBias(weaker,'wei','shangyong');
  assert(pWeak<1&&pWeaker<pWeak,'a weight from 0.1 to 1 suppresses the gateway, and 0.1 suppresses more than 0.5');
  assert(pWeaker>0,'the forwarded factor stays positive');
  const neutral=distant(softGame(),'yongan',1);
  assert.equal(E.aiEffectiveTargetBias(neutral,'wei','shangyong'),1,'weight 1 is exactly neutral');
});

test('multiple distant desires combine and recalculate when defenses change',()=>{
  const first=shuChangsha(distant(softGame(),'yongan',1.4));
  const second=shuChangsha(distant(softGame(),'changsha',1.4));
  const combined=shuChangsha(distant(distant(softGame(),'yongan',1.4),'changsha',1.4));
  for(const troops of [100,1000]){
    for(const s of [first,second,combined])city(s,'shangyong').troops=troops;
    for(const gateway of ['shangyong','jiangling']){
      const expected=E.aiEffectiveTargetBias(first,'wei',gateway)+E.aiEffectiveTargetBias(second,'wei',gateway)-1;
      assert(Math.abs(E.aiEffectiveTargetBias(combined,'wei',gateway)-expected)<1e-10);
    }
  }
});
test('a banned first gateway falls back to a legal corridor and resumes after expiry',()=>{
  const s=E.createGame();
  for(const c of s.cities)Object.assign(c,{owner:'wei',troops:100,grain:4000,morale:100});
  city(s,'shangyong').owner='wu';city(s,'jiangling').owner='shu';city(s,'yongan').owner='shu';
  s.alliances=[];s.allianceExpiresAt={};
  E.setCityTargetBias(s,'wei',['yongan'],2);
  const bias=id=>E.aiEffectiveTargetBias(s,'wei',id);
  assert(bias('shangyong')>1);assert.equal(bias('jiangling'),1);
  s.dispatchBans=[{target:'wei',issuer:'wu',expiresAt:60}];
  const before=JSON.stringify(s);
  assert.equal(bias('shangyong'),1);assert(bias('jiangling')>1);
  assert.equal(JSON.stringify(s),before,'route planning is read-only and consumes no randomness');
  s.time=60;
  assert(bias('shangyong')>1);assert.equal(bias('jiangling'),1);
});
test('a nearer or easier corridor beats a farther or better defended one',()=>{
  const far=distant(softGame(),'yongan',2);
  const near=shuChangsha(distant(softGame(),'changsha',2));
  assert(E.aiEffectiveTargetBias(near,'wei','jiangling')>E.aiEffectiveTargetBias(far,'wei','shangyong'),
    'the nearer changsha corridor must pull its gate harder than the farther yongan corridor');
  // Raising the southern gate's garrison makes the other gate the cheap approach.
  const guarded=distant(softGame(),'yongan',4);
  city(guarded,'shangyong').troops=1000;
  assert.equal(E.aiEffectiveTargetBias(guarded,'wei','shangyong'),1,'the defended gate no longer receives the desire');
  assert(E.aiEffectiveTargetBias(guarded,'wei','jiangling')>1,'the cheaper gate receives it instead');
  assert.deepEqual(operationTargets(guarded),['jiangling'],'the front follows the cheaper corridor');
});

test('capturing the phase target recomputes the desire towards the distant city',()=>{
  const s=distant(softGame(),'yongan',2);
  assert.deepEqual(operationTargets(s),['shangyong'],'the first phase takes the gateway to yongan');
  const next=distant(softGame(),'yongan',2);
  city(next,'shangyong').owner='wei';city(next,'shangyong').troops=100;
  assert.equal(E.aiEffectiveTargetBias(next,'wei','yongan'),2,'yongan is now adjacent and keeps its direct weight');
  assert.deepEqual(operationTargets(next),['yongan'],'the next phase advances to the former distant city');
});

test('a desire without a legal corridor is neutral',()=>{
  for(const [id,weight,until] of [['jiangxia',2],['xiangyang',2],['yongan',1],['yongan',2,0]]){
    const s=until===undefined?distant(softGame(),id,weight):distant(softGame(),id,weight,until);
    assert.equal(E.aiEffectiveTargetBias(s,'wei','shangyong'),1,`${id} x${weight} must stay neutral`);
    assert.equal(E.aiEffectiveTargetBias(s,'wei','jiangling'),1,`${id} x${weight} must not leak to the other gate`);
  }
  const banned=distant(softGame(),'yongan',2);
  banned.dispatchBans=[{target:'wei',issuer:'shu',expiresAt:banned.time+60}];
  assert.equal(E.aiEffectiveTargetBias(banned,'wei','shangyong'),1,'a dispatch ban leaves no legal corridor');
  assert.equal(E.aiEffectiveTargetBias(banned,'wei','jiangling'),1);
});

test('neutral and expired desires keep the original decisions and random sequence',()=>{
  const base=softGame(),baseTargets=operationTargets(base),baseRng=base.rngState;
  for(const [id,weight,until] of [['yongan',1],['yongan',1.5,0],['jiangxia',4]]){
    const s=until===undefined?distant(softGame(),id,weight):distant(softGame(),id,weight,until);
    assert.deepEqual(operationTargets(s),baseTargets,`${id} x${weight} must not change the front`);
    assert.equal(s.rngState,baseRng,`${id} x${weight} must not shift the random sequence`);
  }
});

console.log(`${passed} target bias tests passed`);
