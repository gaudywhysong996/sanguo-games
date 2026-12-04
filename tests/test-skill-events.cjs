const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/skills.js'),F=require('../src/effects.js'),E=require('../src/engine.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);},near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const ids={wen:'wenzhen.jiangxiapanshi',yang:'yangang_hanzhong.yaoji',guo:'guosi.chengxiong',ding:'dingfeng.fieldAssault'};
function engine(id,change){
  const definitions=S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d)));
  if(change)change(definitions.find(d=>d.id===id));
  const bindings={...S.registry.bindings,liu:['hanshi',id]},registry=S.createRegistry(definitions,bindings),context=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  context.SkillCatalogue={...context.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js'),context,{filename:'engine.js'});return context.GameEngine;
}
function game(e){const s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=17;for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=10000;}return s;}
function advance(e,s,n){for(let left=n;left>1e-9;){const part=Math.min(.25,left);e.tick(s,part);left-=part;}}
function field(e){const s=game(e);assert(e.send(s,'jiangling','xiangyang',.5,'liu'));assert(e.send(s,'xiangyang','jiangling',.5,null));
  const [a,b]=s.armies;a.progress=.5;b.progress=.5;a.troops=b.troops=20000;for(const c of s.cities)c.grain=0;return {s,a,b,h:s.heroes.find(h=>h.id==='liu')};}
function siege(e,multiple=false){const s=game(e);assert(e.send(s,'xiangyang','jiangling',.4,null));if(multiple)assert(e.send(s,'xiangyang','jiangling',.4,null));
  const c=e.city(s,'jiangling');c.troops=20000;c.morale=80;for(const a of s.armies){a.progress=1;a.troops=20000;e.applyNamedStatus(s,a,'disarm',1000);}e.applyNamedStatus(s,c,'disarm',1000);for(const x of s.cities)x.grain=0;
  return {s,c,a:s.armies[0],h:s.heroes.find(h=>h.id==='liu')};}
const memory=(u,id)=>u.skillEvents.rules.find(r=>r.ruleId===id),status=(u,type)=>u.statuses?.find(e=>e.type===type);
function saved(e,s){return e.validate(JSON.parse(JSON.stringify(s)));}

test('event definitions reject missing clocks, unsupported actions and invalid windows',()=>{
  const base={id:'event',name:'event',scope:'commander',rules:[{id:'enter',hook:'battleEnter',trigger:{opensWindow:8},effects:[{kind:'status',handler:'grantStatus',target:'self',status:'berserk',duration:8}]}]};
  const bad=mutate=>{const d=structuredClone(base);mutate(d);assert.throws(()=>S.createRegistry([d]));};
  bad(d=>delete d.rules[0].trigger);bad(d=>d.rules[0].effects[0].handler='dealUnboundedDamage');bad(d=>d.rules[0].effects[0].duration=7);
  bad(d=>d.rules.push({id:'hit',hook:'afterDamage',trigger:{on:'loss',window:'missing'},effects:d.rules[0].effects}));
  bad(d=>{d.rules[0].hook='combatTime';d.rules[0].trigger={every:0};});
  bad(d=>{d.rules[0].trigger={cooldown:true};});
  bad(d=>d.maxUses=1);bad(d=>d.rules.push({id:'cast',hook:'cast',effects:[{kind:'status',handler:'dispatchBan',duration:120}]}));
});
test('Wen Pin uses ranked normal reduction and a single 15-second garrison clock under multiple attackers',()=>{
  const e=engine(ids.wen),{s,c}=siege(e,true);
  near(F.modify(100,'damageTaken',e.skillEffects(s,c,'damage',{damageKind:'normal'})),95);
  near(F.modify(100,'damageTaken',e.skillEffects(s,c,'damage',{damageKind:'skill'})),100);
  advance(e,s,14.75);near(memory(c,'rally').clock,14.75);c.morale=80;c.moraleClock=0;e.tick(s,.25);near(c.morale,82);near(memory(c,'rally').clock,0);
  advance(e,s,14.75);c.morale=99;c.moraleClock=0;e.tick(s,.25);near(c.morale,100);
});
test('Wen Pin pauses between battles, respects intimidation and clears progress immediately on departure',()=>{
  const e=engine(ids.wen),{s,c,a,h}=siege(e);advance(e,s,7);a.progress=.1;advance(e,s,6);near(memory(c,'rally').clock,7);
  a.progress=1;advance(e,s,7.75);e.applyNamedStatus(s,c,'intimidation',10);c.moraleClock=0;e.tick(s,.25);assert(c.morale<=90);near(memory(c,'rally').clock,0);
  advance(e,s,2);assert(e.transferHero(s,h.id,'yongan'));assert.equal(c.skillEvents,undefined);
  h.transfer=null;h.city=c.id;e.tick(s,.25);near(memory(c,'rally').clock,.25);
});
test('partial arrival contributes only actual siege time and a city is counted once',()=>{
  const e=engine(ids.yang),{s,c,a}=siege(e);a.progress=1-.125/e.armyTravelTime(s,a);e.tick(s,.25);near(memory(c,'retaliate').clock,.125);
});
test('Yang Ang retains a short gap, clears at exactly five seconds and fires each 20 seconds',()=>{
  const e=engine(ids.yang),{s,c,a}=siege(e);advance(e,s,19.75);assert(!e.hasStatus(s,c,'retaliate'));a.progress=.1;advance(e,s,4.75);near(memory(c,'retaliate').clock,19.75);e.tick(s,.25);near(memory(c,'retaliate').clock,0);
  a.progress=1;advance(e,s,20);assert(e.hasStatus(s,c,'retaliate'));near(status(c,'retaliate').expiresAt,s.time+10);near(memory(c,'retaliate').clock,0);
});
test('garrison period and inactivity clocks survive save/load without extra pulses',()=>{
  const e=engine(ids.yang),{s,c,a}=siege(e);advance(e,s,19.5);a.progress=.1;advance(e,s,4.5);
  const copy=saved(e,s);assert.equal(JSON.stringify(saved(e,copy)),JSON.stringify(copy));near(memory(e.city(copy,c.id),'retaliate').clock,19.5);
  e.tick(s,.25);e.tick(copy,.25);assert.equal(JSON.stringify(copy),JSON.stringify(s));e.tick(s,.25);e.tick(copy,.25);near(memory(e.city(copy,c.id),'retaliate').clock,0);assert.equal(JSON.stringify(copy),JSON.stringify(s));
});
test('Ding Feng enters once, uses a single hit window even against a shield and does not refresh during battle',()=>{
  const e=engine(ids.ding),{s,a,b,h}=field(e);e.applyNamedStatus(s,b,'shield',20);e.tick(s,.25);
  assert(e.hasStatus(s,a,'berserk'));near(h.skillCooldowns.readyAt[ids.ding],50.25);near(memory(a,'enter').windowUntil,8.25);
  advance(e,s,.75);assert(e.hasStatus(s,b,'disarm'));assert.equal(memory(a,'enter').consumed,true);assert.equal(b.troops,20000);
  const expiry=status(b,'disarm').expiresAt;advance(e,s,1);near(status(b,'disarm').expiresAt,expiry);
  advance(e,s,60);assert(!e.hasStatus(s,a,'berserk'));near(h.skillCooldowns.readyAt[ids.ding],50.25);
});
test('new battle requires five continuous peaceful seconds and expiry alone never restarts entry',()=>{
  const e=engine(ids.ding),{s,a,b,h}=field(e);advance(e,s,61);b.progress=.1;a.camped=b.camped=true;advance(e,s,4.75);b.progress=1-a.progress;a.camped=b.camped=false;e.tick(s,.25);assert(!e.hasStatus(s,a,'berserk'));
  b.progress=.1;a.camped=b.camped=true;advance(e,s,5);assert.equal(a.skillEvents.active,false);b.progress=1-a.progress;a.camped=b.camped=false;e.tick(s,.25);assert(e.hasStatus(s,a,'berserk'));near(h.skillCooldowns.readyAt[ids.ding],s.time+50);
});
test('expired, dispelled or replaced entry grants cannot trigger the delayed follow-up',()=>{
  for(const mode of ['expired','dispelled','replaced']){const e=engine(ids.ding),{s,a,b}=field(e);e.applyNamedStatus(s,a,'disarm',20);e.tick(s,.25);
    if(mode==='expired')advance(e,s,8);
    if(mode==='dispelled')a.statuses=a.statuses.filter(x=>x.type!=='berserk');
    if(mode==='replaced')e.applyNamedStatus(s,a,'berserk',20);
    a.statuses=a.statuses.filter(x=>x.type!=='disarm');advance(e,s,1);assert(!e.hasStatus(s,b,'disarm'),mode);
  }
});
test('Guo Si triggers on a shielded hit, cooldown is shared and later eligible hits retrigger',()=>{
  const e=engine(ids.guo),{s,a,b,h}=field(e);e.applyNamedStatus(s,b,'shield',100);advance(e,s,1);
  assert(e.hasStatus(s,b,'taunt'));assert(e.hasStatus(s,a,'retaliate'));near(h.skillCooldowns.readyAt[ids.guo],19);assert.equal(b.troops,20000);
  advance(e,s,17);near(h.skillCooldowns.readyAt[ids.guo],19);advance(e,s,1);near(h.skillCooldowns.readyAt[ids.guo],37);
});
test('actual-loss triggers exclude shields, DOT and reflected hits',()=>{
  const e=engine(ids.guo,d=>d.rules[0].trigger.on='loss'),{s,a,b,h}=field(e);e.applyNamedStatus(s,b,'shield',100);advance(e,s,1);assert.equal(h.skillCooldowns,undefined);
  e.dealTroopLoss(s,b,5,a,{dot:true});assert.equal(h.skillCooldowns,undefined);status(b,'shield').shield=0;advance(e,s,1);assert(h.skillCooldowns);assert(e.hasStatus(s,b,'taunt'));
});
test('a killing hit still gives the surviving actor its self reward',()=>{
  const e=engine(ids.guo),{s,a,b,h}=field(e);b.troops=1;advance(e,s,1);assert(e.hasStatus(s,a,'retaliate'));assert(h.skillCooldowns);assert(!s.armies.includes(b));
});
test('negative immunity consumes a legal hit trigger but blocks only the target effect',()=>{
  const e=engine(ids.guo),{s,a,b,h}=field(e),zhao=s.heroes.find(h=>h.id==='zhao');e.city(s,zhao.city).governor=null;zhao.city=null;zhao.army=b.id;zhao.owner=b.owner;b.hero=zhao.id;
  advance(e,s,1);assert(!e.hasStatus(s,b,'taunt'));assert(e.hasStatus(s,a,'retaliate'));assert(h.skillCooldowns);
});
test('silence prevents cooldown events without resetting prior cooldown memory',()=>{
  const e=engine(ids.guo),{s,a,h}=field(e);e.applyNamedStatus(s,a,'silence',2);advance(e,s,1);assert.equal(h.skillCooldowns,undefined);advance(e,s,1);assert(h.skillCooldowns);const at=h.skillCooldowns.readyAt[ids.guo];e.applyNamedStatus(s,a,'silence',50);advance(e,s,40);near(h.skillCooldowns.readyAt[ids.guo],at);
});
test('entry window, consumed flag and hero cooldown round-trip at an active battlefield',()=>{
  const e=engine(ids.ding),{s,a}=field(e);e.tick(s,.25);const copy=saved(e,s);assert.equal(JSON.stringify(copy),JSON.stringify(s));advance(e,s,1);advance(e,copy,1);assert.equal(JSON.stringify(copy),JSON.stringify(s));assert(memory(a,'enter').consumed);
});
test('legacy ongoing fights do not gain an entry reward merely by loading',()=>{
  const e=engine(ids.ding),{s,a,b,h}=field(e);a.fighting=b.fighting=true;delete a.skillEvents;
  const copy=saved(e,s),army=copy.armies.find(x=>x.id===a.id);assert(army.skillEvents.active);advance(e,copy,1);assert(!e.hasStatus(copy,army,'berserk'));assert.equal(copy.heroes.find(x=>x.id===h.id).skillCooldowns,undefined);
});
test('invalid event schemas, foreign refs, oversized clocks and malformed grants are rejected',()=>{
  const e=engine(ids.ding),{s,a,h}=field(e);e.tick(s,.25);
  const mutate=fn=>{const copy=JSON.parse(JSON.stringify(s));fn(copy,copy.armies.find(x=>x.id===a.id),copy.heroes.find(x=>x.id===h.id));assert.throws(()=>e.validate(copy));};
  mutate((s,a)=>a.skillEvents.version=9);mutate((s,a)=>a.skillEvents.owner='wei');mutate((s,a)=>a.skillEvents.rules[0].heroId='cao');mutate((s,a)=>a.skillEvents.rules[0].ruleId='missing');
  mutate((s,a)=>a.skillEvents.rules.push(a.skillEvents.rules[0]));mutate((s,a)=>a.skillEvents.rules[0].clock=1);mutate((s,a)=>a.skillEvents.idle=6);mutate((s,a)=>a.skillEvents.rules[0].windowUntil=s.time+100);
  mutate((s,a,h)=>h.skillCooldowns.readyAt.unknown=5);mutate((s,a,h)=>h.skillCooldowns.readyAt[ids.ding]=s.time+61);mutate((s,a)=>status(a,'berserk').eventGrant.ruleId='missing');mutate((s,a)=>status(a,'berserk').eventGrant.at=s.time+1);
});
test('large ticks with event sources match quarter-second stepping',()=>{
  const e=engine(ids.ding),{s}=field(e),copy=JSON.parse(JSON.stringify(s));e.tick(s,12);advance(e,copy,12);assert.equal(JSON.stringify(s),JSON.stringify(copy));
});
test('event triggers use identical rules for all factions and refuse the wrong officer role',()=>{
  for(const owner of ['shu','wei','wu']){const e=engine(ids.guo),{s,a,b,h}=field(e);a.owner=h.owner=owner;b.owner=owner==='wei'?'wu':'wei';e.city(s,'jiangling').owner=owner;e.city(s,'xiangyang').owner=b.owner;advance(e,s,1);assert(e.hasStatus(s,a,'retaliate'),owner);}
  const e=engine(ids.ding),{s,a,h}=field(e),leader=s.heroes.find(x=>x.id==='zhang');leader.city=null;leader.army=a.id;a.hero=leader.id;a.deputies=[h.id];advance(e,s,1);assert(!e.hasStatus(s,a,'berserk'));assert.equal(h.skillCooldowns,undefined);
});
test('an unknown status in an event bundle prevents all grants and cooldown consumption',()=>{
  const e=engine(ids.guo,d=>d.rules[0].effects=[{kind:'status',handler:'grantStatus',target:'self',status:'retaliate',duration:12},{kind:'status',handler:'grantStatus',target:'target',status:'missing-status',duration:6}]),{s,a,h}=field(e);
  advance(e,s,1);assert(!e.hasStatus(s,a,'retaliate'));assert.equal(h.skillCooldowns,undefined);
});
test('new definitions do not add heroes or empty event records to the default game',()=>{
  const s=E.createGame();assert.equal(s.version,22);assert.equal(s.heroes.length,11);assert.equal(S.registry.list.length,357);assert(s.heroes.every(h=>h.skillCooldowns===undefined));assert([...s.cities,...s.armies].every(u=>u.skillEvents===undefined));assert.equal(JSON.stringify(saved(E,s)),JSON.stringify(s));
  for(const [hero,id] of [['wenzhen',ids.wen],['yangang_hanzhong',ids.yang],['guosi',ids.guo],['dingfeng',ids.ding]])assert(S.registry.bindings[hero].includes(id));
});
console.log(`${passed} skill event tests passed`);
