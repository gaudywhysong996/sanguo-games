const assert=require('node:assert/strict');
const E=require('../src/engine');
const {fieldDuel}=E;

const left={hero:'lvbu',deputy:'diaochan',troops:400};
const right={hero:'zhao',troops:400};
{
  const blank=fieldDuel.blankHeroes[2].id;
  const gear={main:{weapon:'weapon_方天画戟',mount:'mount_赤兔马',treasure:'treasure_八宝夜明铠'},deputy:{weapon:'weapon_青龙偃月刀'}};
  const preset={hero:blank,deputy:blank,troops:400,equipment:gear};
  const s=fieldDuel.create([preset,{hero:blank,troops:400,equipment:{main:{weapon:'weapon_方天画戟'}}}],42);
  const [main,deputy,enemy]=s.heroes;
  assert.notEqual(main.id,deputy.id);
  assert.equal(E.heroEffectiveStats(main).might,92);
  assert.equal(E.heroEffectiveStats(main).command,84);
  assert.equal(E.heroEffectiveStats(deputy).might,87);
  assert.equal(E.heroEffectiveStats(enemy).might,90,'沙盘允许双方各用同一件装备');
  assert(Math.abs(E.skillValue(s,s.armies[0],'movement','movementSpeed',100)-110)<1e-8);
  assert(Math.abs(E.skillValue(s,s.armies[0],'damage','damageDealt',100,{damageKind:'normal',battle:'field'})-112)<1e-8,'主副将装备技能生效');
  gear.main.weapon='weapon_干将';assert.equal(main.equipment.weapon,'weapon_方天画戟','配置不得引用调用方对象');
  assert.throws(()=>fieldDuel.create([{hero:blank,troops:400,equipment:{main:{weapon:'mount_赤兔马'}}},right]),/装备/);
  assert.throws(()=>fieldDuel.create([{hero:blank,troops:400,equipment:{deputy:{weapon:'weapon_干将'}}},right]),/副将/);
  assert.throws(()=>fieldDuel.create([{hero:blank,troops:400,equipment:{main:{weapon:'不存在'}}},right]),/装备/);
  const withRobe=fieldDuel.create([{hero:blank,troops:400,equipment:{main:{treasure:'treasure_红锦战袍'}}},{hero:blank,troops:400}],42);
  let triggered=false;
  for(let i=0;i<40&&!triggered;i++){fieldDuel.advance(withRobe);triggered=E.hasStatus(withRobe,withRobe.armies[0],'inspired');}
  assert(triggered,'首次野战装备事件在沙盘触发');
}
function play(sides){
  const duel=fieldDuel.create(sides,42);
  for(let i=0;i<2400&&!duel.ended;i++)fieldDuel.advance(duel);
  assert(duel.ended,'the fight must finish within the time limit');
  return duel;
}

assert.throws(()=>fieldDuel.create([left,{...right,hero:left.hero}]),/只能占一个位置/);
assert.throws(()=>fieldDuel.create([left,{...right,deputy:right.hero}]),/只能占一个位置/);
assert.throws(()=>fieldDuel.create([{...left,troops:0},right]),/总兵力/);
assert.throws(()=>fieldDuel.create([{...left,composition:{whiteHorse:401}},right]),/不能超过总兵力/);
assert.throws(()=>fieldDuel.create([{...left,composition:{shields:1.5}},right]),/非负整数/);

const campaign=E.createGame(),before=JSON.stringify(campaign);
const lineup=[{...left,composition:{shields:180,whiteHorse:120}},right];
const duel=fieldDuel.create(lineup,42);
assert.equal(duel.armies[0].troops,400);
assert.equal(duel.armies[0].shields,180);
assert.equal(duel.armies[0].whiteHorse,120,'faction specialists are selectable without a campaign unlock');
assert(E.hasStatus(duel,duel.armies[0],'acceptSurrender'),'departure skills apply before combat');

const mix=play(lineup),repeat=play(lineup),ordinary=play([left,right]);
assert.deepEqual(mix,repeat,'identical lineups and seed replay the same fight');
assert.notDeepEqual(mix.armies.map(a=>a.troops),ordinary.armies.map(a=>a.troops),'the composition changes actual combat');
assert.equal(mix.armies.length,2,'no reinforcements or AI sorties are created');
assert(mix.winner&&mix.armies.filter(a=>a.troops>0).length===1);
assert.equal(mix.armies.find(a=>a.troops>0).owner,mix.winner);
assert.equal(JSON.stringify(campaign),before,'duels do not change an existing campaign');
const end=JSON.stringify(mix);
fieldDuel.advance(mix);
assert.equal(JSON.stringify(mix),end,'the final state is stable');

const surrounded=fieldDuel.create([{...left,troops:800},{...right,troops:1},{hero:'cao',troops:600}],42);
assert.equal(surrounded.armies[1].owner,surrounded.armies[2].owner,'opposing teams fight for the same side');
for(let i=0;i<80&&surrounded.armies[1].troops>0;i++)fieldDuel.advance(surrounded);
assert.equal(surrounded.armies[1].troops,0);
assert(surrounded.armies[2].troops>0&&!surrounded.ended,'battle continues after the first opposing team falls');

const outnumbered=play([{...left,troops:1},right,{hero:'cao',troops:600}]);
assert.equal(outnumbered.winner,outnumbered.armies[1].owner);
assert(outnumbered.armies.slice(1).every(a=>a.troops>0),'one side wins even with multiple teams still alive');
const blank=fieldDuel.blankHeroes[0].id;
const twoAgainstOne=play([{hero:blank,side:0,troops:400},{hero:blank,deputy:blank,side:0,troops:400},{hero:blank,side:1,troops:1}]);
assert.equal(twoAgainstOne.winner,twoAgainstOne.armies[1].owner,'甲方两队可同时取胜');
assert.equal(new Set(twoAgainstOne.heroes.map(h=>h.id)).size,4,'可重复使用白板且每个实例独立');
assert(twoAgainstOne.heroes.every(h=>h.command===60&&E.heroSkills(h.id).length===0));
const presets=fieldDuel.create(fieldDuel.blankHeroes.map((h,i)=>({hero:h.id,side:i%2,troops:400})),42);
assert.deepEqual(presets.heroes.map(h=>[h.command,h.might,h.intelligence,h.politics]),[60,70,80,90].map(n=>[n,n,n,n]));
assert(presets.heroes.every(h=>E.heroSkills(h.id).length===0));
assert.throws(()=>fieldDuel.create([{...left,side:0},{...right,side:0}]),/甲乙双方/);
assert.throws(()=>fieldDuel.create([{...left,valleys:3},right]),/开战/);

const jiangwei={hero:fieldDuel.valleyHero,side:0,troops:400};
const stacks=state=>Object.values(state.heroes.find(h=>h.id===jiangwei.hero).skillValleys??{}).reduce((sum,n)=>sum+n,0);
for(const valleys of [0,4,9]){
  const state=fieldDuel.create([{...jiangwei,valleys},{...right,side:1}],42);
  assert.equal(stacks(state),valleys,'开战层数与设定一致，出征不会再自动加一层');
  if(valleys===9){
    fieldDuel.advance(state);
    assert(state.heroes.find(h=>h.id===jiangwei.hero).skillBanners?.['s_jiangwei.jiufa'],'满层可解锁再振汉旗');
  }
}
assert.throws(()=>fieldDuel.create([{...jiangwei,valleys:10},right]),/开战/);

const sima={hero:fieldDuel.renHero,troops:3000},opponent={hero:blank,troops:3000};
assert.throws(()=>fieldDuel.create([{...sima,ren:10},opponent]),/开战「忍」/);
assert.throws(()=>fieldDuel.create([{...opponent,deputy:sima.hero,ren:6},right]),/担任主将/);
for(const side of [0,1]){
  const duel=fieldDuel.create([{...sima,side,ren:6},{...opponent,side:1-side}],42);
  const [army,enemy]=duel.armies;
  const damage=()=>E.skillValue(duel,army,'damage','damageDealt',100,{battle:'field',damageKind:'normal',opponent:enemy});
  assert.equal(damage(),106);
  assert.equal(E.skillValue(duel,army,'damage','damageTaken',100,{battle:'field',damageKind:'normal',opponent:enemy}),88);
  assert.equal(E.skillValue(duel,army,'damage','criticalChance',0,{battle:'field',damageKind:'normal',opponent:enemy}),.12);
  for(let i=0;i<47;i++)fieldDuel.advance(duel);
  assert(E.hasStatus(duel,enemy,'dullWeapons'),'坚守在10秒后施加钝兵');
  assert(Math.abs(damage()-114)<1e-8,'忍的6%与坚守的8%同时生效');
  assert(!E.hasStatus(duel,army,'renCounterattack'),'未满12秒不会触发');
  fieldDuel.advance(duel);
  assert(E.hasStatus(duel,army,'renCounterattack'),'任意一方的司马懿均可触发后发制人');
  assert(Math.abs(damage()-122)<1e-8,'后发制人再提供8%');
  assert(!duel.jiufaCoup,'斗蛐蛐无需模拟剧本政变');
}
const dengai={hero:fieldDuel.reserveHero,troops:1000};
const roadOpponent={hero:blank,troops:1000};
assert.throws(()=>fieldDuel.create([dengai,roadOpponent],42,'missing'),/选择斗蛐蛐道路/);
assert.throws(()=>fieldDuel.create([{...dengai,reserve:6},roadOpponent]),/开战「储」/);
assert.throws(()=>fieldDuel.create([{...roadOpponent,deputy:dengai.hero,reserve:1},right]),/担任主将/);
const roads=fieldDuel.roads();
assert(roads.some(r=>r.id===fieldDuel.defaultRoad));
assert.equal(new Set(roads.map(r=>r.id)).size,roads.length);
assert(roads.every(r=>![r.from,r.to].some(id=>id.endsWith('-rear'))));
for(const [index,roadId] of ['jiufa:wudu:yinping','world:pingyuan:puyang'].entries()){
  const [from,to]=roadId.split(':').slice(1),side=index;
  const make=reserve=>fieldDuel.create([{...dengai,reserve,side},{...roadOpponent,side:1-side}],42,roadId);
  const full=make(5),empty=make(0);
  assert.deepEqual(full.armies.map(a=>[a.from,a.to]),side?[[to,from],[from,to]]:[[from,to],[to,from]]);
  assert.equal(full.armies[0].jiufaReserve.stacks,5);
  assert.equal(empty.armies[0].jiufaReserve,undefined);
  assert(fieldDuel.travelTime(full,full.armies[0])<fieldDuel.travelTime(empty,empty.armies[0]));
  for(let i=0;i<8;i++){fieldDuel.advance(full);fieldDuel.advance(empty);}
  assert(full.armies[1].troops<empty.armies[1].troops,'储层抵消所选道路的实际野战伤害减益');
  assert.equal(full.armies[0].jiufaReserve.openingUsed,false,'野战不触发攻城首击');
}
for(const side of [0,1]){
  const s=fieldDuel.create([{hero:'caoren',side,troops:10000},{hero:blank,side:1-side,troops:10000}],42);
  for(let i=0;i<4;i++)fieldDuel.advance(s);
  const own=s.armies[0],enemy=s.armies[1],runtime=s.skillRuntime['caoren:caoren.bamenjinsuo'];
  assert(runtime,'甲乙双方均自动发动野战主动技');assert.equal(runtime.uses,1);assert.equal(runtime.readyAt,31);
  assert(E.hasStatus(s,own,'ironwall'));assert(E.hasStatus(s,enemy,'dullWeapons'));
  for(let i=0;i<116;i++)fieldDuel.advance(s);
  assert.equal(s.time,30);assert.equal(runtime.uses,1,'冷却未结束不会重复释放');
  for(let i=0;i<4;i++)fieldDuel.advance(s);
  assert.equal(s.skillRuntime['caoren:caoren.bamenjinsuo'].uses,2,'冷却结束后继续自动施技');
  assert.equal(s.armies.length,2,'自动施技不创建额外出兵');
}
const autoA=play([{hero:'caoren',troops:400},{hero:blank,troops:400}]),autoB=play([{hero:'caoren',troops:400},{hero:blank,troops:400}]);
assert.deepEqual(autoA,autoB,'自动施技保持固定种子可复现');
console.log('PASS duel lineup validation, departure skills, mixed field combat, replay, campaign isolation and both-side automatic active skills');
