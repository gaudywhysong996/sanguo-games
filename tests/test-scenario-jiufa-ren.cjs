const assert=require('node:assert/strict'),E=require('../src/engine.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const calendar=make('wei'),calendarHero=calendar.heroes.find(h=>h.id==='sima');
calendar.time=3899.9;E.tick(calendar,0);
// 238 年元月还会授予魏主过世，因此该边界同时获得功业层和跨年层。
for(const [time,gain] of [[3900,2],[5100,1],[6300,1],[7500,0]]){
  calendar.time=time-.1;E.tick(calendar,0);
  const previous=calendarHero.jiufaRen;
  E.tick(calendar,.2);assert.equal(calendarHero.jiufaRen,previous+gain);
}
const s=make('wei'),hero=s.heroes.find(h=>h.id==='sima');assert.equal(hero.jiufaRen,0);
s.time=4400;E.tick(s,0);assert.equal(hero.jiufaRen,4,'四项功业授予各一层');
const stats=E.heroEffectiveStats(hero);assert.equal(stats.command,hero.command);assert.equal(stats.intelligence,hero.intelligence);
let loaded=E.validate(copy(s));E.tick(loaded,0);assert.equal(loaded.heroes.find(h=>h.id==='sima').jiufaRen,4);
loaded.time=5099.9;E.tick(loaded,.2);assert.equal(loaded.heroes.find(h=>h.id==='sima').jiufaRen,5,'239年跨年加一层');
loaded=E.validate(copy(loaded));E.tick(loaded,0);assert.equal(loaded.heroes.find(h=>h.id==='sima').jiufaRen,5);
loaded.heroes.find(h=>h.id==='sima').owner='shu';loaded.time=6299.9;E.tick(loaded,.2);assert.equal(loaded.heroes.find(h=>h.id==='sima').jiufaRen,5,'非魏不获得时间层');
const bad=copy(s);bad.heroes.find(h=>h.id==='sima').jiufaRen=10;assert.throws(()=>E.validate(bad));
const negative=copy(s);negative.heroes.find(h=>h.id==='sima').jiufaRen=-1;assert.throws(()=>E.validate(negative));
const cap=make('wei');cap.time=4399;E.tick(cap,0);cap.heroes.find(h=>h.id==='sima').jiufaRen=9;cap.time=4400;E.tick(cap,0);assert.equal(cap.heroes.find(h=>h.id==='sima').jiufaRen,9);
const legacy=copy(s);delete legacy.heroes.find(h=>h.id==='sima').jiufaRen;const read=E.validate(legacy);E.tick(read,0);assert.equal(read.heroes.find(h=>h.id==='sima').jiufaRen,undefined,'旧档不猜测历史层数');

{
  const {engineExposing}=require('./jiufa-fixtures.cjs'),effects=require('../src/effects.js');
  const e=engineExposing('advanceCombatSkills','completeEnvoys');
  const war=e.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  war.time=6300;e.tick(war,0);assert(war.jiufaCoup);
  const sima=war.heroes.find(h=>h.id==='sima');sima.jiufaRen=8;
  assert(e.send(war,'luoyang','hangu',.2,'sima'));
  const army=war.armies.at(-1),enemy={id:'ren-test-target',owner:'shu',troops:500};
  const multiplier=(state,unit,stat,battle='field',damageKind='normal')=>effects.modify(1,stat,e.skillEffects(state,unit,'damage',{battle,damageKind,opponent:enemy}));
  const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
  near(multiplier(war,army,'damageDealt'),1.08);
  near(multiplier(war,army,'damageTaken'),.84);
  const defender={...army,id:'ren-crit-target',hero:null,deputies:[],owner:'shu'};
  const roll=()=>e.criticalChance(sima.intelligence,30)+.08;
  assert(e.losses(war,army,defender,0,0,roll).critA,'野战判定读取忍的额外暴击率');
  assert(!e.losses({...war,jiufaCoup:undefined},army,defender,0,0,roll).critA);
  assert(!e.losses(war,army,e.city(war,'hangu'),0,0,roll).critA,'攻城暴击不读取忍');
  near(multiplier(war,army,'damageDealt','siege'),1);
  near(multiplier(war,army,'damageTaken','field','skill'),1);
  near(multiplier({...war,jiufaCoup:undefined},army,'damageDealt'),1);
  near(multiplier(war,{...army,hero:null,deputies:['sima']},'damageTaken'),1);
  const advance=(state,unit,seconds,dt=seconds,battle='field')=>{
    state.time+=dt;e.completeEnvoys(state);e.advanceCombatSkills(state,unit,seconds,dt,battle,enemy);
  };
  const active=(state,unit)=>e.hasStatus(state,unit,'renCounterattack');
  sima.jiufaRen=5;advance(war,army,12);assert(!active(war,army));
  sima.jiufaRen=8;advance(war,army,10);advance(war,army,0,.25,null);
  advance(war,army,10);advance(war,army,2,2,'siege');advance(war,army,11.75);
  assert(!active(war,army));
  const restored=e.validate(copy(war)),restoredArmy=restored.armies.find(a=>a.id===army.id);
  advance(restored,restoredArmy,.25);assert(active(restored,restoredArmy));
  near(multiplier(restored,restoredArmy,'damageDealt'),1.16);
  near(multiplier(restored,restoredArmy,'damageDealt','siege'),1);
  assert.equal(restored.heroes.find(h=>h.id==='sima').jiufaRen,8);
  const reloaded=e.validate(copy(restored)),reloadedArmy=reloaded.armies.find(a=>a.id===army.id);
  advance(reloaded,reloadedArmy,0,14.75,null);assert(active(reloaded,reloadedArmy));
  advance(reloaded,reloadedArmy,.25);assert(!active(reloaded,reloadedArmy));
  advance(reloaded,reloadedArmy,12);assert(!active(reloaded,reloadedArmy),'同次出征不能再次触发');
  e.validate(copy(reloaded));
}
console.log('PASS 忍：积层、激活、野战普攻、连续交战、限时增伤与读档');
