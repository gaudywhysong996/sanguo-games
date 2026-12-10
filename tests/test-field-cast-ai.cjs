const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);

// A fresh registry per fixture keeps bindings and synthetic definitions isolated.
function fixture(bindings,extraDefs=[]){
  const ctx=vm.createContext({console,structuredClone});
  const defs=S.registry.list.map(({effects,when,condition,...d})=>copy(d));
  for(const def of extraDefs)defs.push(copy(def));
  const registry=S.createRegistry(defs,bindings);
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={aiCastFieldSkills,aiCastCitySkills,aiCastScore,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);
  for(const c of s.cities){c.governor=null;c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=10000;}
  return {e,s};
}
// Lead a hero out of a friendly city so it owns a real field army on a road.
function lead(e,s,heroId,from,to,progress){
  const h=s.heroes.find(x=>x.id===heroId);
  Object.assign(h,{owner:'wei',city:from,army:null,transfer:null,retreat:false});
  assert(e.send(s,from,to,.6,heroId));
  const a=s.armies.at(-1);a.progress=progress;
  return a;
}
// Two hostile armies on one road, locked onto each other.
function fieldBattle(e,s,hostId,enemyId,progress=.5){
  const a=lead(e,s,hostId,'changan','wan',progress),b=lead(e,s,enemyId,'changan','wan',progress);
  b.owner='shu';a.fighting=b.fighting=true;a.fieldTarget=b.id;
  return {a,b};
}

// The three handlers the field caster gained share the city caster semantics: a recall
// needs a weaker unengaged column, a multi-mode skill keeps only army-legal modes, and an
// officer silence reaches the officer leading a column on the same road leg.
const recallOrder={id:'test.recallorder',name:'测试召回',description:'',cooldown:60,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['city','army']},effects:[{kind:'order',handler:'forceReturn',selector:'roadEnemy',requires:['weakerCommander','notEngaged']}]}]};
const roadStratagem={id:'test.roadstratagem',name:'测试破敌策',description:'',cooldown:70,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['city','army']},effects:[{kind:'status',handler:'castChoice',choices:[{id:'guard',name:'守城策',unitKinds:['city'],selector:'self',statuses:[],duration:30,guard:.3},{id:'break',name:'破敌策',unitKinds:['city','army'],selector:'roadEnemy',statuses:[{type:'vulnerable',duration:15},{type:'breakFormation',duration:15}],duration:15}]}]}]};
const officerSilence={id:'test.officersilence',name:'测试禁言',description:'',cooldown:80,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['city','army']},effects:[{kind:'status',handler:'castOfficerStatus',selector:'nearbyEnemyOfficer',status:'silence',duration:40,lowerIntelligenceDuration:50,armyStatus:'breakFormation',armyDuration:15,armyDamageReduction:.2}]}]};

// A hostile column on the same road leg, led by an officer of a third faction so that
// neither side is allied with the caster or owned by the player.
function rival(e,s,heroId,from,to,progress){
  const a=lead(e,s,heroId,from,to,progress);
  a.owner='wu';s.heroes.find(h=>h.id===heroId).owner='wu';
  return a;
}

const bareArmor={id:'test.barearmor',name:'测试裸衣',description:'',cooldown:45,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['army']},effects:[{kind:'status',handler:'castPacket',selector:'self',requires:[],grainCost:0,packets:[{target:'self',limit:1,statuses:[],duration:15,modifiers:[{kind:'modifier',stat:'damageDealt',operation:'percent',value:0.25},{kind:'modifier',stat:'damageTaken',operation:'percent',value:0.15}]}]}]}]};
const battleCurse={id:'test.battlecurse',name:'测试乱武',description:'',cooldown:50,runtime:'lazy',rules:[{id:'cast',hook:'cast',scope:'officer',when:{unitKind:['army']},effects:[{kind:'status',handler:'castPacket',selector:'battleEnemy',requires:['field'],grainCost:0,packets:[{target:'selected',limit:2,statuses:[{type:'confusion',duration:6}]}]}]}]};

test('direct strike scores only the troops the target can actually lose',()=>{
  const {e,s}=fixture({}),h=s.heroes.find(x=>x.id==='zhao'),target={id:'test-target',troops:10};s.armies.push(target);
  target.troops=10;
  const quote={plans:[{handler:'castStrike',targetId:target.id,amount:200}]},rng=s.rngState;
  const depleted=e.aiCastScore(s,h,{},quote,1);
  target.troops=200;
  const full=e.aiCastScore(s,h,{},quote,1);
  assert(full>depleted,'濒临覆灭的目标不应按完整伤害评分');
  near(depleted,5.1);near(full,7);assert.equal(s.rngState,rng);
});

test('a marching army keeps a self-buff cooldown for the battle it has not reached',()=>{
  const {e,s}=fixture({zhao:[bareArmor.id]},[bareArmor]);
  const a=lead(e,s,'zhao','changan','wan',.4);
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['zhao:'+bareArmor.id],undefined);
  a.fighting=true;
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['zhao:'+bareArmor.id].readyAt,45);
  assert(a.statuses.some(x=>x.skillModifier?.skillId===bareArmor.id));
  assert.equal(e.skillAvailability(s,'zhao',bareArmor.id).reason,'cooldown');
});

test('a self buff opens early only when a hostile column is about to make contact',()=>{
  const {e,s}=fixture({zhao:[bareArmor.id]},[bareArmor]);
  const a=lead(e,s,'zhao','wan','xiangyang',.2);
  const b=lead(e,s,'liu','xiangyang','wan',.05);b.owner='wu';
  const travel=e.armyTravelTime(s,a);
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['zhao:'+bareArmor.id],undefined,'a distant march must not burn the buff');
  b.progress=1-a.progress-4/travel;
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['zhao:'+bareArmor.id].readyAt,45);
  assert(a.statuses.some(x=>x.skillModifier?.skillId===bareArmor.id));
});

test('an engaged army casts its offensive packet on the field enemy and spends the cooldown',()=>{
  const {e,s}=fixture({zhao:[battleCurse.id]},[battleCurse]);
  const {b}=fieldBattle(e,s,'zhao','liu');
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['zhao:'+battleCurse.id].readyAt,50);
  assert(e.hasStatus(s,b,'confusion'));
  assert.equal(e.skillAvailability(s,'zhao',battleCurse.id).reason,'cooldown');
});

test('Shen Lv Bu AI casts the marked strike on an engaged enemy',()=>{
  const id='s_lvbu.yuanmentianwei',{e,s}=fixture({s_lvbu:[id]});
  const h=s.heroes.find(x=>x.id==='zhao');h.id='s_lvbu';h.might=105;
  const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;
  assert(e.applyYuanmenMark(s,b,a));const before=b.troops;
  e.aiCastFieldSkills(s);
  assert(b.troops<before);assert.equal(e.yuanmenStacks(s,b,a),0);
  near(s.skillRuntime[h.id+':'+id].readyAt,40);
});

test('Luo Yi weighs both critical bonuses against vulnerability and casts without spending RNG',()=>{
  const id='xuchu.luoyi',def=S.registry.byId[id],{e,s}=fixture({zhao:[id]});
  const {a}=fieldBattle(e,s,'zhao','liu');
  const quote=e.quoteSkill(s,'zhao',id,a.id);
  assert(quote.ok);
  const h=s.heroes.find(h=>h.id==='zhao');
  const score=q=>e.aiCastScore(s,h,def,q,1);
  const reduced=copy(quote);
  reduced.plans[0].packets[0].modifiers=reduced.plans[0].packets[0].modifiers.filter(m=>m.stat!=='criticalChance');
  assert(score(reduced)<3,'critical damage alone has no benefit with zero critical chance');
  assert(score(quote)>3,'both critical modifiers outweigh increased incoming damage');
  const capped=copy(quote);
  const chance=capped.plans[0].packets[0].modifiers.find(m=>m.stat==='criticalChance');
  chance.value=1;
  const cappedScore=score(capped);
  chance.value=1.4;
  near(score(capped),cappedScore);
  const rng=s.rngState;
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['zhao:'+id].uses,1);
  near(s.skillRuntime['zhao:'+id].readyAt,45);
  assert(a.statuses.some(status=>status.skillModifier?.skillId===id));
  assert.equal(s.rngState,rng);
});

test('a single-use strike skill fires once per sortie against a road enemy',()=>{
  const {e,s}=fixture({huang:['huang.shengong']});
  const {b}=fieldBattle(e,s,'huang','liu',.3);
  const before=b.troops;
  e.aiCastFieldSkills(s);
  assert(b.troops<before);
  assert.equal(e.skillAvailability(s,'huang','huang.shengong').reason,'sortieUses');
  const after=b.troops;
  e.aiCastFieldSkills(s);
  assert.equal(b.troops,after);
});

test('a marching caster turns a weaker rival column back and spends the recall cooldown',()=>{
  const {e,s}=fixture({cao:[recallOrder.id]},[recallOrder]);
  s.heroes.find(h=>h.id==='cao').might=100;
  s.heroes.find(h=>h.id==='xia').might=60;
  const host=lead(e,s,'cao','wan','xiangyang',.5);
  const foe=rival(e,s,'xia','wan','xiangyang',.5);
  host.fighting=foe.fighting=true;host.fieldTarget=foe.id;foe.fieldTarget=host.id;
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['cao:'+recallOrder.id],undefined,'a column already in contact is not a legal recall target');
  host.fighting=foe.fighting=false;delete host.fieldTarget;delete foe.fieldTarget;foe.progress=.8;
  const before=foe.troops;
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['cao:'+recallOrder.id].readyAt,60);
  assert.equal(foe.from,'xiangyang');assert.equal(foe.to,'wan');near(foe.progress,.2);
  assert.equal(foe.march.returning,true);assert.equal(foe.troops,before);
  assert.equal(e.skillAvailability(s,'cao',recallOrder.id).reason,'cooldown');
});

test('a recall targets the larger legal enemy column before a weaker one',()=>{
  const {e,s}=fixture({cao:[recallOrder.id]},[recallOrder]);
  s.heroes.find(h=>h.id==='cao').might=120;
  s.heroes.find(h=>h.id==='xia').might=60;s.heroes.find(h=>h.id==='zhao').might=60;
  lead(e,s,'cao','wan','xiangyang',.2);
  const small=rival(e,s,'xia','wan','xiangyang',.6),large=rival(e,s,'zhao','wan','xiangyang',.8);
  small.troops=50;large.troops=300;
  assert(e.quoteSkill(s,'cao',recallOrder.id,small.id).ok);
  assert(e.quoteSkill(s,'cao',recallOrder.id,large.id).ok);
  const rng=s.rngState;e.aiCastFieldSkills(s);
  assert(!small.march.returning,'兵力较少的敌军不应优先于较大的威胁');
  assert(large.march.returning,'应优先使兵力较多的敌军返回');
  assert.equal(s.rngState,rng);
});

test('a stationed caster likewise prioritizes a larger enemy column',()=>{
  const {e,s}=fixture({cao:[recallOrder.id]},[recallOrder]);
  const h=s.heroes.find(x=>x.id==='cao');Object.assign(h,{owner:'wei',city:'wan',army:null,might:120});
  s.heroes.find(x=>x.id==='xia').might=60;s.heroes.find(x=>x.id==='zhao').might=60;
  const small=rival(e,s,'xia','wan','xiangyang',.6),large=rival(e,s,'zhao','wan','xiangyang',.8);
  small.troops=50;large.troops=300;
  assert(e.quoteSkill(s,'cao',recallOrder.id,small.id).ok);
  assert(e.quoteSkill(s,'cao',recallOrder.id,large.id).ok);
  const rng=s.rngState;e.aiCastCitySkills(s);
  assert(!small.march.returning);assert(large.march.returning);assert.equal(s.rngState,rng);
});

test('equal sized recall targets retain the deterministic id ordering',()=>{
  const {e,s}=fixture({cao:[recallOrder.id]},[recallOrder]);
  s.heroes.find(h=>h.id==='cao').might=120;
  s.heroes.find(h=>h.id==='xia').might=60;s.heroes.find(h=>h.id==='zhao').might=60;
  lead(e,s,'cao','wan','xiangyang',.2);
  const first=rival(e,s,'xia','wan','xiangyang',.6),second=rival(e,s,'zhao','wan','xiangyang',.8);
  first.troops=second.troops=200;assert(first.id<second.id);
  e.aiCastFieldSkills(s);
  assert(first.march.returning);assert(!second.march.returning);
});

test('recall skips an enemy already returning and preserves cooldown if none advance',()=>{
  const {e,s}=fixture({cao:[recallOrder.id]},[recallOrder]);
  s.heroes.find(h=>h.id==='cao').might=120;
  s.heroes.find(h=>h.id==='xia').might=60;s.heroes.find(h=>h.id==='zhao').might=60;
  lead(e,s,'cao','wan','xiangyang',.2);
  const returning=rival(e,s,'xia','wan','xiangyang',.6);
  [returning.from,returning.to]=[returning.to,returning.from];returning.progress=.4;returning.march.destination=returning.to;returning.march.returning=true;returning.troops=300;
  assert(e.quoteSkill(s,'cao',recallOrder.id,returning.id).ok);
  e.aiCastFieldSkills(s);assert.equal(s.skillRuntime['cao:'+recallOrder.id],undefined,'仅剩返程敌军时保留冷却');
  const advancing=rival(e,s,'zhao','wan','xiangyang',.8);advancing.troops=50;
  e.aiCastFieldSkills(s);
  assert(returning.march.returning);assert(advancing.march.returning,'应选择仍在推进的敌军');
});

test('a marching caster takes the army-legal mode of a multi-mode skill and spends the cooldown',()=>{
  const {e,s}=fixture({zhao:[roadStratagem.id]},[roadStratagem]);
  const host=lead(e,s,'zhao','wan','xiangyang',.3);
  const foe=rival(e,s,'liu','wan','xiangyang',.6);
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['zhao:'+roadStratagem.id].readyAt,70);
  assert(e.hasStatus(s,foe,'vulnerable')&&e.hasStatus(s,foe,'breakFormation'),'the road mode must land on the rival column');
  assert(!(host.statuses??[]).some(x=>x.skillChoice),'the city-only guard mode never reaches a field caster');
  assert.equal(e.skillAvailability(s,'zhao',roadStratagem.id).reason,'cooldown');
});

test('a marching caster silences the rival officer on its road and spends the cooldown',()=>{
  const {e,s}=fixture({zhao:[officerSilence.id]},[officerSilence]);
  const host=lead(e,s,'zhao','wan','xiangyang',.3);
  const foe=rival(e,s,'liu','wan','xiangyang',.6);
  const rivalOfficer=s.heroes.find(h=>h.id==='liu');rivalOfficer.intelligence=30;
  e.aiCastFieldSkills(s);
  near(s.skillRuntime['zhao:'+officerSilence.id].readyAt,80);
  const silence=(rivalOfficer.officerStatuses??[]).find(x=>x.type==='silence');
  assert(silence,'the officer leading the same-leg column must be silenced');
  near(silence.expiresAt,50);
  assert(e.hasStatus(s,foe,'breakFormation'));
  assert.equal(e.skillAvailability(s,'zhao',officerSilence.id).reason,'cooldown');
});

test('the extended field whitelist still refuses to drive a player officer',()=>{
  const {e,s}=fixture({zhao:[recallOrder.id,roadStratagem.id,officerSilence.id]},[recallOrder,roadStratagem,officerSilence]);
  const host=lead(e,s,'zhao','wan','xiangyang',.3);
  const foe=rival(e,s,'liu','wan','xiangyang',.6);
  const foeOfficer=s.heroes.find(h=>h.id==='liu');
  s.heroes.find(h=>h.id==='zhao').owner='shu';
  e.aiCastFieldSkills(s);
  for(const id of [recallOrder.id,roadStratagem.id,officerSilence.id])assert.equal(s.skillRuntime['zhao:'+id],undefined);
  assert(!(foe.statuses??[]).some(x=>x.negative)&&!(foeOfficer.officerStatuses??[]).length,'a player column must stay untouched');
});

test('the field whitelist holds exactly the road-castable handlers',()=>{
  const NL=String.fromCharCode(10);
  const line=readBrowserSource('engine-ai-officers.js').split(NL).find(l=>l.includes('AI_FIELD_CAST_HANDLERS=new Set('));
  const inner=line.slice(line.indexOf('new Set(')+8,line.indexOf('])'));
  assert.deepEqual(inner.match(/[a-zA-Z]+/g).sort(),['castBattleDisruption','castOfficerStatus','castPacket','castStrike','castMarkedStrike','castProtectAlly','castWeiwustrike','castDuijiu','castYuanMode','castYuanHeal','castFeiCover','castFeiHeal','castLumengStrike','forceReturn','castChoice'].sort());
});

test('Shen Chengong AI casts its protective skill on a field ally',()=>{
  const id='s_chengong.baimensijie', {e,s}=fixture({s_chengong:[id,'s_chengong.shouzhengbuhui']});
  s.heroes.find(h=>h.id==='zhao').id='s_chengong';
  const {a,b}=fieldBattle(e,s,'s_chengong','liu');b.fieldTarget=a.id;
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['s_chengong:'+id].readyAt,30);
  assert(e.hasStatus(s,a,'sijie'));assert(e.hasStatus(s,a,'huace'));
});

test('Shen Cao Cao AI casts either field strike against an engaged enemy',()=>{
  for(const id of ['s_cao.weiwuhuibian','s_cao.duijiudangge']){
    const {e,s}=fixture({s_cao:[id]}),h=s.heroes.find(x=>x.id==='zhao');h.id='s_cao';
    const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;const before=b.troops;
    e.aiCastFieldSkills(s);
    assert(s.skillRuntime['s_cao:'+id]?.readyAt>0,id);assert(b.troops<before,id);
  }
});

test('Yuan Shao AI switches before treating and summons one cavalry unit',()=>{
  const mode='s_yuanshao.diaobinqianjiang',heal='s_yuanshao.taohuidaishi';
  const {e,s}=fixture({s_yuanshao:[mode,heal]}),h=s.heroes.find(x=>x.id==='zhao');h.id='s_yuanshao';
  const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;a.wounded=500;
  e.aiCastFieldSkills(s);assert.equal(a.yuanMode,'summon');assert.equal(s.skillRuntime['s_yuanshao:'+mode].readyAt,10);
  const before=a.troops,amount=e.quoteSkill(s,h.id,heal,a.id).plans[0].amount;e.aiCastFieldSkills(s);near(a.troops,before+amount);assert.equal(s.skillRuntime['s_yuanshao:'+heal].readyAt,30);
  const summoned=s.armies.filter(u=>u.yuanSummon?.sourceId===a.id);assert.equal(summoned.length,1);near(summoned[0].troops,a.troops*.2);
});

test('Shen Zhang Fei AI covers field allies but conserves cover when alone',()=>{
  const id='s_zhang.chenmuhengmao',{e,s}=fixture({s_zhang:[id]}),h=s.heroes.find(x=>x.id==='zhao');h.id='s_zhang';
  const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;
  e.aiCastFieldSkills(s);assert.equal(s.skillRuntime[h.id+':'+id],undefined);
  const ally=lead(e,s,'guan','changan','wan',.5);ally.fighting=true;ally.fieldTarget=b.id;
  e.aiCastFieldSkills(s);assert.equal(s.skillRuntime[h.id+':'+id].readyAt,35);assert(e.hasStatus(s,a,'cover'));
});

test('Shen Zhang Fei AI treats wounded troops on the field',()=>{
  const id='s_zhang.renxinhuji',{e,s}=fixture({s_zhang:[id]}),h=s.heroes.find(x=>x.id==='zhao');h.id='s_zhang';
  const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;a.wounded=200;const before=a.troops;
  e.aiCastFieldSkills(s);assert(a.troops>before);assert.equal(s.skillRuntime[h.id+':'+id].readyAt,30);
});

test('Shen Lu Meng AI selects two enemies for its field active skill',()=>{
  const id='s_lumeng.kuidiyangrui',{e,s}=fixture({s_lumeng:['s_lumeng.yehuofenzhou',id]}),h=s.heroes.find(x=>x.id==='zhao');h.id='s_lumeng';
  const {a,b}=fieldBattle(e,s,h.id,'liu');b.fieldTarget=a.id;
  const other=lead(e,s,'guan','changan','wan',.5);other.owner='shu';other.fighting=true;other.fieldTarget=a.id;
  const before=[b.troops,other.troops];e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime[h.id+':'+id].readyAt,30);assert(b.troops<before[0]);assert(other.troops<before[1]);
  assert(e.hasStatus(s,b,'yehuo'));assert(e.hasStatus(s,other,'yehuo'));
});

test('a player-owned army is never driven by the field caster',()=>{
  const {e,s}=fixture({zhao:[battleCurse.id]},[battleCurse]);
  const {a}=fieldBattle(e,s,'zhao','liu');
  s.heroes.find(h=>h.id==='zhao').owner='shu';
  e.aiCastFieldSkills(s);
  assert.equal(s.skillRuntime['zhao:'+battleCurse.id],undefined);
  assert.equal(a.statuses?.some(x=>x.skillModifier),undefined);
});

test('field cast AI names no hero and reads skill semantics from the registry',()=>{
  const source=readBrowserSource('engine.js');
  const ids=new Set(require('../src/heroes.js').heroes.map(h=>h.id));
  const block=source.slice(source.indexOf('function aiCastFieldSkills'),source.indexOf('function aiSkills('));
  assert(block.length>400,'missing field caster');
  for(const id of ids)assert(!new RegExp('\\b'+id+'\\b').test(block),`hero id ${id} appears in the field caster`);
});

console.log(`${passed} field cast AI tests passed`);
