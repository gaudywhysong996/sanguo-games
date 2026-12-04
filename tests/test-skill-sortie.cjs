const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../src/skills.js'),E=require('../src/engine.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);},near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const ids={xia:'xiahouyuan.hubuguanyou',sun:'sunshangxiang.jianbi',yan:'yanliang.hebeixiaoyong',wen:'wenchou.hebeixiaoyong'};
function engine(id,bindings={}){
  const definitions=S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d))),registry=S.createRegistry(definitions,{...S.registry.bindings,liu:['hanshi',id],...bindings}),context=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),context,{filename:f});
  context.SkillCatalogue={...context.SkillCatalogue,registry};
  // Expose settlement only in this VM to test simultaneous attribution without timing/AI noise.
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,advanceCombatSkills,'),context,{filename:'engine.js'});return context.GameEngine;
}
function game(e){const s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=17;for(const c of s.cities){c.rate=c.grainRate=c.moneyRate=0;c.grain=10000;}return s;}
function field(e){const s=game(e);assert(e.send(s,'jiangling','xiangyang',.5,'liu'));assert(e.send(s,'xiangyang','jiangling',.5,null));
  const [a,b]=s.armies;a.progress=b.progress=.5;a.troops=b.troops=20000;for(const c of s.cities)c.grain=0;return {s,a,b,h:s.heroes.find(h=>h.id==='liu')};}
function advance(e,s,n){for(let left=n;left>1e-9;){const part=Math.min(.25,left);e.tick(s,part);left-=part;}}
const row=(u,id='enter')=>u.skillEvents.rules.find(r=>r.ruleId===id),status=(u,type)=>u.statuses?.find(e=>e.type===type),save=(e,s)=>e.validate(JSON.parse(JSON.stringify(s)));
const hit=(a,b,amount)=>({a,b,amount,normal:true,field:true});
function gap(e,s,a,b,n=5){b.progress=.1;a.camped=b.camped=true;advance(e,s,n);b.progress=1-a.progress;a.camped=b.camped=false;}

test('sortie and shield subscriptions reject misplaced flags and foreign producers',()=>{
  const raw=id=>{const {effects,...d}=S.registry.byId[id];return structuredClone(d);};
  let d=raw(ids.xia);d.rules[0].trigger.once='battle';assert.throws(()=>S.createRegistry([d]));
  d=raw(ids.xia);d.rules[2].trigger.once='sortie';assert.throws(()=>S.createRegistry([d]));
  d=raw(ids.sun);d.rules[1].trigger.grant='missing';assert.throws(()=>S.createRegistry([d]));
  d=raw(ids.sun);d.rules[0].effects[0].status='berserk';assert.throws(()=>S.createRegistry([d]));
});
test('Xiahou Yuan opens once and waits for actual normal loss rather than shielded hits',()=>{
  const e=engine(ids.xia),{s,a,b}=field(e);e.applyNamedStatus(s,b,'shield',20);advance(e,s,1);
  assert(e.hasStatus(s,a,'doubleStrike'));assert(row(a).sortieUsed);assert(!row(a).consumed);assert(!e.hasStatus(s,b,'weakness'));
  b.statuses=[];e.settleHits(s,[hit(a,b,5)],null);assert(e.hasStatus(s,b,'weakness'));assert(row(a).consumed);near(status(b,'weakness').expiresAt,s.time+7);
  const end=status(b,'weakness').expiresAt;s.time+=1;e.settleHits(s,[hit(a,b,5)],null);near(status(b,'weakness').expiresAt,end);
});
test('sortie markers and active windows survive save, peaceful gaps and re-entry',()=>{
  const e=engine(ids.xia),{s,a,b}=field(e);e.tick(s,.25);gap(e,s,a,b);assert(row(a).sortieUsed);near(row(a).windowUntil,12.25);
  const c=save(e,s);assert.equal(JSON.stringify(save(e,c)),JSON.stringify(c));e.tick(c,.25);near(row(c.armies[0]).windowUntil,12.25);
  advance(e,s,12);gap(e,s,a,b);e.tick(s,.25);assert(!e.hasStatus(s,a,'doubleStrike'));assert(row(a).sortieUsed);
});
test('first field battle still qualifies after a siege without five peaceful seconds',()=>{
  const e=engine(ids.xia),{s,a,b}=field(e);e.advanceCombatSkills(s,a,.25,.25,'siege',e.city(s,'xiangyang'));assert(!row(a).sortieUsed);
  e.advanceCombatSkills(s,a,.25,.25,'field',b);assert(e.hasStatus(s,a,'doubleStrike'));assert(row(a).sortieUsed);
});
test('Zhang Liao opens the first field battle with twelve seconds of normal damage reduction',()=>{
  const id='zhangliao.lailailai',e=engine(id),{s,a,b,h}=field(e);
  const site=e.city(s,'xiangyang');
  const damage=(state,army,damageKind='normal')=>e.skillValue(state,army,'damage','damageTaken',100,{battle:'field',damageKind});
  e.advanceCombatSkills(s,a,.25,.25,'siege',site);
  assert(!row(a,'openingGuard').sortieUsed);
  near(damage(s,a),100);
  e.settleHits(s,[{...hit(a,site,5),field:false}],null);
  assert.equal(h.skillCooldowns.readyAt[id],12);
  s.time=1;
  e.advanceCombatSkills(s,a,.25,.25,'field',b);
  assert(row(a,'openingGuard').sortieUsed);
  assert.equal(h.skillCooldowns.readyAt[id],12);
  near(damage(s,a),90);
  near(damage(s,a,'active'),100);
  const loaded=save(e,s),[u,v]=loaded.armies;
  near(damage(loaded,u),90);
  loaded.time=13;
  near(damage(loaded,u),100);
  e.advanceCombatSkills(loaded,u,0,5,null);
  e.advanceCombatSkills(loaded,u,.25,.25,'field',v);
  near(damage(loaded,u),100);
  const legacy=structuredClone(s);
  delete legacy.armies[0].skillEvents;
  legacy.armies[0].statuses=[];
  const resumed=save(e,legacy);
  e.advanceCombatSkills(resumed,resumed.armies[0],.25,.25,'field',resumed.armies[1]);
  near(damage(resumed,resumed.armies[0]),100);
});
test('Zhang Liao as deputy cannot grant opening protection',()=>{
  const id='zhangliao.lailailai',e=engine(id,{liu:['hanshi'],zhao:[id]}),s=game(e);
  e.city(s,'jiangling').governor=null;
  s.heroes.find(hero=>hero.id==='zhao').city='jiangling';
  assert(e.send(s,'jiangling','xiangyang',.5,'liu',['zhao']));
  assert(e.send(s,'xiangyang','jiangling',.5,null));
  const [a,b]=s.armies;
  e.advanceCombatSkills(s,a,.25,.25,'field',b);
  assert(!a.statuses?.some(status=>status.skillModifier?.skillId===id));
});
test('Xiahou Yuan as deputy grants only 8% normal damage for twelve seconds on the first field battle',()=>{
  const e=engine(ids.xia,{liu:['hanshi'],zhao:[ids.xia]}),s=game(e);
  e.city(s,'jiangling').governor=null;
  s.heroes.find(h=>h.id==='zhao').city='jiangling';
  assert(e.send(s,'jiangling','xiangyang',.5,'liu',['zhao']));
  assert(e.send(s,'xiangyang','jiangling',.5,null));
  const [a,b]=s.armies;
  a.progress=b.progress=.5;
  const bonus=(state,army,damageKind='normal')=>e.skillValue(state,army,'damage','damageDealt',100,{battle:'field',damageKind});
  e.advanceCombatSkills(s,a,.25,.25,'siege',e.city(s,'xiangyang'));
  assert(!row(a,'deputyForce').sortieUsed);
  near(bonus(s,a),100);
  s.time=1;
  e.advanceCombatSkills(s,a,.25,.25,'field',b);
  assert(row(a,'deputyForce').sortieUsed);
  near(bonus(s,a),108);
  near(bonus(s,a,'active'),100);
  assert(!e.hasStatus(s,a,'doubleStrike'));
  e.settleHits(s,[hit(a,b,5)],null);
  assert(!e.hasStatus(s,b,'weakness'));
  const loaded=save(e,s),[u,v]=loaded.armies;
  near(bonus(loaded,u),108);
  loaded.time=13;
  near(bonus(loaded,u),100);
  e.advanceCombatSkills(loaded,u,0,5,null);
  e.advanceCombatSkills(loaded,u,.25,.25,'field',v);
  near(bonus(loaded,u),100);
  assert.equal(JSON.stringify(save(e,loaded)),JSON.stringify(save(e,save(e,loaded))));
});
test('dispel, expiration and foreign refresh close Xiahou Yuan follow-up',()=>{
  for(const mode of ['dispel','expire','replace']){const e=engine(ids.xia),{s,a,b}=field(e);e.tick(s,.25);
    if(mode==='dispel')a.statuses=[];if(mode==='expire')s.time=13;if(mode==='replace')e.applyNamedStatus(s,a,'doubleStrike',30);
    e.settleHits(s,[hit(a,b,5)],null);assert(!e.hasStatus(s,b,'weakness'),mode);
  }
});
test('real entry into a friendly city ends sortie and next dispatch starts a fresh one',()=>{
  const e=engine(ids.xia),{s,a,b,h}=field(e);e.tick(s,.25);a.to='yongan';a.from='jiangling';a.progress=1;a.march={origin:'jiangling',destination:'yongan',via:null};a.fighting=false;delete a.fieldTarget;b.progress=.1;
  e.tick(s,.25);assert.equal(h.city,'yongan');assert.equal(a.skillEvents,undefined);
  const c=e.city(s,'yongan');c.grain=10000;c.money=10000;assert(e.send(s,'yongan','jiangling',.5,h.id));const next=s.armies.find(x=>x.hero===h.id);assert.equal(row(next).sortieUsed,false);
  e.advanceCombatSkills(s,next,.25,.25,'field',b);assert(row(next).sortieUsed);assert(e.hasStatus(s,next,'doubleStrike'));
});
test('legacy marching and battling saves cannot refresh unknown sortie history',()=>{
  for(const fought of [false,true]){const e=engine(ids.xia),{s,a}=field(e);if(fought)e.tick(s,.25);delete a.skillEvents;a.statuses=[];
    const copy=save(e,s),u=copy.armies[0];assert(row(u).sortieUsed);e.tick(copy,.25);assert(!e.hasStatus(copy,u,'doubleStrike'));assert.equal(JSON.stringify(save(e,copy)),JSON.stringify(copy));
  }
  const e=engine(ids.xia),{s,a}=field(e);delete row(a).sortieUsed;const copy=save(e,s);assert(row(copy.armies[0]).sortieUsed);
});
test('silence does not suppress a cooldown-free first contact or replay its window',()=>{
  const e=engine(ids.xia),{s,a}=field(e);e.applyNamedStatus(s,a,'silence',1);e.tick(s,.25);assert(row(a).sortieUsed);assert(e.hasStatus(s,a,'doubleStrike'));const expiry=a.statuses.find(x=>x.type==='doubleStrike').expiresAt;advance(e,s,2);assert(e.hasStatus(s,a,'doubleStrike'));near(a.statuses.find(x=>x.type==='doubleStrike').expiresAt,expiry);
});
test('Sun Shangxiang shield depletion grants retaliation only after the triggering damage finishes',()=>{
  const e=engine(ids.sun),{s,a,b}=field(e);e.tick(s,.25);const shield=status(a,'shield');assert(shield?.eventGrant);shield.shield=3;
  const enemy=b.troops;e.settleHits(s,[hit(b,a,8)],null);assert(!e.hasStatus(s,a,'shield'));assert(e.hasStatus(s,a,'retaliate'));near(b.troops,enemy);near(status(a,'retaliate').expiresAt,s.time+8);assert(row(a).consumed);
  e.settleHits(s,[hit(b,a,8)],null);assert(b.troops<enemy);
});
test('shield grant survives a peaceful gap and readback, and only its original damage depletion qualifies',()=>{
  const e=engine(ids.sun),{s,a,b}=field(e);e.tick(s,.25);gap(e,s,a,b);const copy=save(e,s),u=copy.armies[0],v=copy.armies[1];status(u,'shield').shield=1;e.dealTroopLoss(copy,u,5,v);assert(e.hasStatus(copy,u,'retaliate'));assert(row(u).consumed);
  assert.equal(JSON.stringify(save(e,copy)),JSON.stringify(copy));
});
test('shield expiration, replacement, dispel, DOT and piercing do not give a false depletion reward',()=>{
  for(const mode of ['expire','replace','dispel','dot','pierce']){const e=engine(ids.sun),{s,a,b}=field(e);e.tick(s,.25);status(a,'shield').shield=1;
    if(mode==='expire')s.time=16;if(mode==='replace')e.applyNamedStatus(s,a,'shield',30);if(mode==='dispel')a.statuses=[];
    e.settleHits(s,[{a:b,b:a,amount:1000,dot:mode==='dot',ignoreBuffs:mode==='pierce'}],null);assert(!e.hasStatus(s,a,'retaliate'),mode);
  }
});
test('Sword Maid works for a deputy, but not a resident or a defeated unit',()=>{
  const e=engine(ids.sun),s=game(e),h=s.heroes.find(h=>h.id==='guan');h.owner='shu';h.city='jiangling';assert(e.send(s,'jiangling','xiangyang',.5,'guan',['liu']));const a=s.armies[0];e.advanceCombatSkills(s,a,.25,.25,'siege',e.city(s,'xiangyang'));assert(e.hasStatus(s,a,'shield'));
  status(a,'shield').shield=1;e.dealTroopLoss(s,a,a.troops+5);assert(!e.hasStatus(s,a,'retaliate'));
  const fresh=game(e),c=e.city(fresh,'jiangling');e.advanceCombatSkills(fresh,c,.25,.25,'siege',null);assert(!e.hasStatus(fresh,c,'shield'));
});
test('Hebei Valor uses one template, strict effective-might comparison, and no city bonus',()=>{
  assert.deepEqual(S.registry.byId[ids.yan].rules,S.registry.byId[ids.wen].rules);
  const e=engine(ids.yan),{s,a,b,h}=field(e);h.might=80;const other=s.heroes.find(h=>h.id==='xia');other.city=null;other.army=b.id;b.hero=other.id;other.might=80;
  const base=E.losses(s,a,b,0,0,()=>1).b;near(e.losses(s,a,b,0,0,()=>1).b,base);
  h.might=90;const plain=E.losses(s,a,b,0,0,()=>1).b;assert(e.losses(s,a,b,0,0,()=>1).b>plain);
  h.injuryRemaining=120;assert(e.armyCombatStats(s,a).might<e.armyCombatStats(s,b).might);near(e.losses(s,a,b,0,0,()=>1).b,E.losses(s,a,b,0,0,()=>1).b);
  const c=e.city(s,'jiangling');assert.equal(e.skillValue(s,c,'damage','damageDealt',100,{mightGap:100,damageKind:'normal'}),100);
});
test('personal army defeat grants inspiration and shares a thirty-second hero cooldown across kills',()=>{
  const e=engine(ids.yan),{s,a,b,h}=field(e);b.troops=5;e.settleHits(s,[hit(a,b,20)],null);assert(e.hasStatus(s,a,'inspired'));near(h.skillCooldowns.readyAt[ids.yan],30);
  a.statuses=[];b.troops=5;s.time=1;e.settleHits(s,[hit(a,b,20)],null);assert(!e.hasStatus(s,a,'inspired'));
  b.troops=5;s.time=30;e.settleHits(s,[hit(a,b,20)],null);assert(e.hasStatus(s,a,'inspired'));near(h.skillCooldowns.readyAt[ids.yan],60);
});
test('simultaneous overkill credits one final source in stable ID order regardless of packet order',()=>{
  for(const reverse of [false,true]){const e=engine(ids.yan,{guan:[ids.wen]}),{s,a,b,h}=field(e),other=s.heroes.find(h=>h.id==='guan');other.owner='shu';other.city='jiangling';e.city(s,'jiangling').grain=10000;assert(e.send(s,'jiangling','xiangyang',.5,'guan'));
    const ally=s.armies.at(-1);ally.progress=a.progress;b.troops=10;const hits=[hit(a,b,8),hit(ally,b,8)];e.settleHits(s,reverse?hits.reverse():hits,null);
    assert(!e.hasStatus(s,a,'inspired'));assert(e.hasStatus(s,ally,'inspired'));assert.equal(h.skillCooldowns,undefined);assert.equal(other.skillCooldowns.readyAt[ids.wen],0+30);
  }
});
test('no defeat reward for mere participation, a city capture, unowned DOT, or a dead attacker',()=>{
  for(const mode of ['alive','city','dot','dead']){const e=engine(ids.yan),{s,a,b}=field(e);b.troops=5;
    if(mode==='alive')e.settleHits(s,[hit(a,b,1)],null);
    if(mode==='city'){const c=e.city(s,'xiangyang');c.troops=5;e.settleHits(s,[hit(a,c,20)],null);}
    if(mode==='dot')e.dealTroopLoss(s,b,20,null,{dot:true});
    if(mode==='dead'){a.troops=5;e.settleHits(s,[hit(a,b,20),hit(b,a,20)],null);}
    assert(!e.hasStatus(s,a,'inspired'),mode);
  }
});
test('owned direct and reflected losses have attribution, shield absorption and delayed debt do not',()=>{
  const e=engine(ids.yan),{s,a,b}=field(e);b.troops=5;e.applyNamedStatus(s,b,'shield',20);e.dealTroopLoss(s,b,5,a);assert(!e.hasStatus(s,a,'inspired'));
  b.statuses=[];b.troops=5;e.applyNamedStatus(s,b,'endurance',10);e.dealTroopLoss(s,b,5,a);assert(b.troops>0);assert(!e.hasStatus(s,a,'inspired'));
  b.statuses=[];b.deferredLoss=[];b.troops=1;e.applyNamedStatus(s,a,'retaliate',20);e.settleHits(s,[hit(b,a,20)],null);assert(e.hasStatus(s,a,'inspired'));
});
test('sortie records and grants are strictly validated and independent hero cooldowns survive save',()=>{
  const e=engine(ids.sun),{s,a}=field(e);e.tick(s,.25);for(const value of [1,null,'yes']){const c=structuredClone(s);row(c.armies[0]).sortieUsed=value;assert.throws(()=>e.validate(c));}
  let c=structuredClone(s);row(c.armies[0],'break').sortieUsed=true;assert.throws(()=>e.validate(c));
  c=structuredClone(s);status(c.armies[0],'shield').eventGrant.ruleId='break';assert.throws(()=>e.validate(c));
  c=structuredClone(s);status(c.armies[0],'shield').sourceUnitId='foreign';assert.throws(()=>e.validate(c));
  c=structuredClone(s);row(c.armies[0]).sortieUsed=false;assert.throws(()=>e.validate(c));
  const k=engine(ids.yan),f=field(k);f.b.troops=1;k.settleHits(f.s,[hit(f.a,f.b,4)],null);f.b.troops=1; // Retain a live battle fixture for strict save references.
  const copy=save(k,f.s);near(copy.heroes.find(h=>h.id==='liu').skillCooldowns.readyAt[ids.yan],30);
});
test('chain-transferred lethal loss keeps its source and never rewards a nearby observer',()=>{
  const e=engine(ids.yan),{s,a,b}=field(e);a.fighting=b.fighting=true;b.troops=100;
  const c={...structuredClone(b),id:'chain-victim',troops:3};s.armies.push(c);e.applyNamedStatus(s,b,'chain',10);
  e.settleHits(s,[hit(a,b,20)],null);assert(b.troops>0);assert.equal(c.troops,0);assert(e.hasStatus(s,a,'inspired'));
});
test('the same sortie record survives passage through a friendly intermediate city',()=>{
  const e=engine(ids.xia),{s,a,b}=field(e);e.tick(s,.25);a.from='yongan';a.to='jiangling';a.progress=1;a.march={origin:'yongan',destination:'xiangyang',via:null};a.fighting=false;delete a.fieldTarget;b.progress=.1;
  e.tick(s,.25);assert(s.armies.includes(a));assert.equal(a.to,'xiangyang');assert(row(a).sortieUsed);near(row(a).windowUntil,12.25);
});
console.log(`${passed} skill sortie tests passed`);
