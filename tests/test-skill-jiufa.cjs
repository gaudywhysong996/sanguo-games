const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills.js'),W=require('../src/world-map.js');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),copy=x=>JSON.parse(JSON.stringify(x));
// 与 test-skill-lifecycle 相同的隔离夹具：只把九伐／天任绑到刘备，避免其它技能干扰。
function fixture(){
  const definitions=S.registry.list.map(({effects,when,condition,...d})=>copy(d)),registry=S.createRegistry(definitions,{...S.registry.bindings,liu:['s_jiangwei.jiufa','s_jiangwei.tianren']});
  const ctx=vm.createContext({console,structuredClone});
  for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);
  ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};
  vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,attackDamage,dispatchAttackEvents,combatHit,advanceStatuses,advanceRecovery,captureSkillEffects,settleBanners,updateCivil,dispatchAllyInjury,dispatchDefeatEvents,commitOfficerInjury,heroEffectiveCommand,'),ctx);
  const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=8;
  const h=s.heroes.find(h=>h.id==='liu'),c=e.city(s,'jiangling');
  return {e,s,h,c,a:null,enemy:null};
}
function sortie(f,troops=1000,ratio=.4,to='xiangyang'){f.c.troops=troops;f.c.grain=1e5;assert(f.e.send(f.s,'jiangling',to,ratio,'liu'));f.a=f.s.armies.at(-1);return f.a;}
// 野战连线：双方互相锁定并按整数兵力对齐，避免小数兵损干扰层数与属性断言。
function link(f,foe){
  f.a.progress=foe.progress=.5;f.a.fighting=foe.fighting=true;f.a.fieldTarget=foe.id;foe.fieldTarget=f.a.id;
  f.a.fieldJoinedAt=foe.fieldJoinedAt=0;f.a.effectBattle={joinedAt:0,chargeUsed:false,ambushUsed:false,intercepted:[]};foe.effectBattle={...f.a.effectBattle};
  f.a.troops=5000;foe.troops=3000;f.enemy=foe;return foe;
}
// 野战夹具：敌军从襄阳出发并接管连线。
function battle(f){assert(f.e.send(f.s,'xiangyang','jiangling',.3,'xia'));return link(f,f.s.armies.at(-1));}
const stacks=f=>f.h.skillValleys?.['s_jiangwei.jiufa']??0;
const setStacks=(f,count)=>{if(count)f.h.skillValleys={'s_jiangwei.jiufa':count};else delete f.h.skillValleys;};
const ride=f=>f.h.skillRides?.['s_jiangwei.jiufa'];
const addValleys=(f,count)=>{for(let i=0;i<count;i++)f.e.captureSkillEffects(f.s,f.a,f.e.city(f.s,'jiangxia'),'wei');};
const dealt=f=>f.e.skillValue(f.s,f.a,'damage','damageDealt',100,{damageKind:'normal',battle:'field',opponent:f.enemy});
const taken=f=>f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal',battle:'field',opponent:f.enemy});
// combatRandom(s) 只走 rngState：low 必中、high 必不中，用来固定概率分支。
function seedPair(chance,previous=0){let low,high;for(let r=1;!(low&&high)&&r<1e6;r++){const roll=((Math.imul(1664525,r)+1013904223)>>>0)/4294967296;if(previous<=roll&&roll<chance&&!low)low=r;if(roll>=chance&&!high)high=r;}return {low,high};}
// 复刻 armyTravelTime 的道路／水路恢复公式，只把层数换算成无视比例。
const roadFactor=(road,stacks)=>{
  const trip=road[2],terrain=W.terrainTypes[trip.terrainId],recovery=Math.min(1,.1*stacks);
  const water=trip.waterType==='greatRiver'?.7:trip.waterType==='river'?.8:1;
  const light=terrain.speed<1?(terrain.speed+(1-terrain.speed)*recovery)/terrain.speed:1;
  return light*(water+(1-water)*recovery)/water;
};
// 收兵另起一场出征：只撤掉本队，留着敌军重新连线，避免二次派兵掏空襄阳。
function redeploy(f){f.s.armies=[f.enemy];f.h.army=null;f.h.city='jiangling';f.c.troops=1000;f.c.grain=1e5;sortie(f);return link(f,f.enemy);}
const banner=f=>f.a.statuses?.find(e=>e.type==='banner')??null;

test('catalogue carries both nine-expedition skills on the special hero',()=>{
  assert.equal(S.registry.list.length,357);
  assert.deepEqual(S.registry.bindings.s_jiangwei,['s_jiangwei.jiufa','s_jiangwei.tianren']);
  assert.equal(S.registry.byId['s_jiangwei.jiufa'].rules.length,20);
  assert.equal(S.registry.byId['s_jiangwei.tianren'].rules.length,11);
  for(const id of ['s_jiangwei.jiufa','s_jiangwei.tianren'])assert(S.registry.byId[id].description.includes('「伐」'),id);
  const bad=copy(S.registry.byId['s_jiangwei.jiufa'].rules);bad[0].effects[0].max=0;
  assert.throws(()=>S.createRegistry(S.registry.list.map(d=>JSON.parse(JSON.stringify({...d,rules:d.id==='s_jiangwei.jiufa'?bad:d.rules}))),{liu:['s_jiangwei.jiufa']}));
});

// 汉旗规则的配置面：换钩子、丢出征次数或层数越界都必须被目录拒绝。
const jiufaRules=copy(S.registry.byId['s_jiangwei.jiufa'].rules);
const rebuild=(mutate)=>{const rules=copy(jiufaRules);mutate(rules);S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify({...d,rules:d.id==='s_jiangwei.jiufa'?rules:copy(d.rules)}))),{liu:['s_jiangwei.jiufa']});};
test('rally banner config only accepts a once-per-sortie condition rule on the commander army',()=>{
  rebuild(r=>{});
  for(const [i,mutate] of [
    r=>r[13].hook='battleEnter',
    r=>delete r[13].trigger.once,
    r=>r[13].trigger.cooldown=true,
    r=>r[13].effects[0].valleyLoss=0,
    r=>r[13].effects[0].valleyLoss=10,
    r=>r[13].effects[0].duration=0,
    r=>r[13].effects[0].grants=[],
    r=>r[13].effects[0].grants.push({status:'acceptSurrender',duration:20}),
    r=>r[13].when={...r[13].when,unitKind:['city']},
    r=>r[14].effects[0].stat='command',
    r=>r[15].effects[0].stat='criticalStrike',
  ].entries())assert.throws(()=>rebuild(mutate),`汉旗配置必须拒绝 #${i}`);
});

// 天任新增规则的配置面：形状、钩子、次数与层数入口越界都要被目录拒绝。
const tianrenRules=copy(S.registry.byId['s_jiangwei.tianren'].rules);
const rebuildTianren=(mutate)=>{const rules=copy(tianrenRules);mutate(rules);S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify({...d,rules:d.id==='s_jiangwei.tianren'?rules:copy(d.rules)}))),{liu:['s_jiangwei.tianren']});};
test('天任护盾与驻守加成只接受既定形状',()=>{
  rebuildTianren(r=>{});
  for(const [i,mutate] of [
    r=>r[1].effects[0].stat='recordSortie',
    r=>r[2].hook='battleEnter',
    r=>delete r[2].trigger.once,
    r=>r[2].trigger.cooldown=true,
    r=>r[2].when.unitKind=['city'],
    r=>r[2].effects[0].base=0,
    r=>r[2].effects[0].base=231,
    r=>r[2].effects[0].ratio=0,
    r=>r[2].effects[0].ratio=101,
    r=>r[2].effects[0].max=0,
    r=>r[2].effects[0].max=10001,
    r=>r[2].effects[0].field='careerStacks',
    r=>r[2].effects[0].status='fortify',
    r=>r[2].effects[0].target='lowestFriend',
    r=>r[2].effects[0].kind='resource',
    r=>r[2].effects.push(copy(r[2].effects[0])),
    r=>r[3].condition.op='zzz',
    r=>r[4].effects[0].stat='wallRepairExtra',
  ].entries())assert.throws(()=>rebuildTianren(mutate),`天任配置必须拒绝 #${i}`);
});

test('sortie gains one valley only with 200+ troops against an enemy or ownerless site',()=>{
  const f=fixture();sortie(f);assert.equal(stacks(f),1,'出征得伐');
  const weak=fixture();sortie(weak,1000,.1);assert.equal(stacks(weak),0);assert(!Object.hasOwn(weak.h,'skillValleys'),'不足200兵不得伐');
  const friendly=fixture();sortie(friendly,1000,.4,'yongan');assert.equal(stacks(friendly),0,'己方据点不得伐');
  const second=fixture();sortie(second);second.a.troops=600;second.c.troops=600;
  assert(!second.e.send(second.s,'jiangling','jiangxia',.4,'liu'),'主将随军期间不能再次出征');
  assert.equal(stacks(second),1,'出征只结算一次');
});

test('each valley grants command, normal damage dealt and taken reduction, capped at nine',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,1);
  const base=f.h.command;
  assert.equal(stacks(f),2);
  assert.equal(f.e.heroEffectiveStats(f.h).command,base+2);
  assert.equal(f.e.heroEffectiveCommand(f.h),base+2);
  assert.equal(f.h.command,base,'有效统率不改写原四维');
  near(dealt(f),104);near(taken(f),97);
  addValleys(f,1);near(taken(f),90.5,'三层起额外获得五个百分点普攻免伤');
  addValleys(f,10);
  assert.equal(stacks(f),9);
  near(dealt(f),118);near(taken(f),81.5);
  assert.equal(f.e.heroEffectiveStats(f.h).command,base+9);
});

test('九伐切换目标施加卸甲5秒，三层普攻免伤与换目标无关',()=>{
  const f=fixture();sortie(f);const first=battle(f),next=f.e.city(f.s,'xiangyang');
  setStacks(f,3);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',first);
  assert(!f.e.hasStatus(f.s,first,'stripArmor'));near(taken(f),90.5);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'siege',next);
  assert(f.e.hasStatus(f.s,next,'stripArmor'));near(taken(f),90.5);
  assert(!f.e.hasStatus(f.s,next,'vulnerable'));
  const expiry=target=>target.statuses.find(s=>s.type==='stripArmor').expiresAt;
  assert.equal(expiry(next),5);
  f.s.time=2;f.e.advanceCombatSkills(f.s,f.a,.25,.25,'siege',next);assert.equal(expiry(next),5);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',first);
  assert(f.e.hasStatus(f.s,first,'stripArmor'));assert.equal(expiry(first),7);near(taken(f),90.5);
  const saved=f.e.validate(copy(f.s));
  assert.equal(JSON.stringify(f.e.validate(copy(saved))),JSON.stringify(saved));
  const invalid=copy(saved),row=invalid.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.ruleId==='switchArmor');
  row.targets.push([next.id,next.owner]);
  assert.throws(()=>f.e.validate(invalid),/切换目标记录无效/);
  f.s.time=7;near(taken(f),90.5);
  assert(!f.e.hasStatus(f.s,first,'stripArmor'));
  setStacks(f,2);near(taken(f),97);
});

test('九层换目标先同步连击和施加易伤，再发动再振汉旗',()=>{
  const f=fixture();sortie(f);const first=battle(f),next=f.e.city(f.s,'xiangyang');
  setStacks(f,8);f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',first);
  addValleys(f,1);
  let observed=false;
  f.s.logs.unshift=function(row){
    if(row.text.includes('再振汉旗，')){
      assert(f.e.hasStatus(f.s,f.a,'doubleStrike'));
      assert(f.e.hasStatus(f.s,next,'stripArmor')&&f.e.hasStatus(f.s,next,'vulnerable'));
      observed=true;
    }
    return Array.prototype.unshift.call(this,row);
  };
  f.e.advanceCombatSkills(f.s,f.a,0,.25,'siege',next);
  assert(observed&&banner(f));
  f.s.time=5;assert(!f.e.hasStatus(f.s,next,'vulnerable'));
});

test('连续交战每10秒判定15%增伐，中断清零且满层不掷骰',()=>{
  const f=fixture();sortie(f);const foe=battle(f),seeds=seedPair(.15);
  const fight=seconds=>f.e.advanceCombatSkills(f.s,f.a,seconds,seconds,'field',foe);
  f.s.rngState=seeds.low;
  fight(9.75);assert.equal(stacks(f),1);assert.equal(f.s.rngState,seeds.low);
  const saved=f.e.validate(copy(f.s));
  const timer=saved.armies.find(a=>a.id===f.a.id).skillEvents.rules.find(r=>r.ruleId==='continuousValley');
  assert.equal(timer.clock,9.75,'读档保留本次连续交战计时');
  assert.equal(JSON.stringify(f.e.validate(copy(saved))),JSON.stringify(saved));
  f.e.advanceCombatSkills(f.s,f.a,0,.25,null);
  fight(.25);assert.equal(f.s.rngState,seeds.low,'脱战一帧即重置');
  fight(9.75);assert.equal(stacks(f),2);assert.notEqual(f.s.rngState,seeds.low);
  f.s.rngState=seeds.high;
  fight(10);assert.equal(stacks(f),2);assert.notEqual(f.s.rngState,seeds.high,'落空也完成本周期');
  setStacks(f,9);const capped=f.s.rngState;
  fight(10);assert.equal(f.s.rngState,capped,'满层不掷骰');
});

test('rout rolls forty percent and personal wound loss rolls seventy percent only through rngState',()=>{
  const gain=seedPair(.4,.3),loss=seedPair(.7,.5);
  const hit=fixture();sortie(hit);const target=battle(hit);target.troops=0;
  hit.s.rngState=gain.low;hit.e.dispatchDefeatEvents(hit.s,[{source:hit.a,target}]);
  assert.equal(stacks(hit),2,'击溃命中加伐');
  const miss=fixture();sortie(miss);const foe=battle(miss);foe.troops=0;
  miss.s.rngState=gain.high;miss.e.dispatchDefeatEvents(miss.s,[{source:miss.a,target:foe}]);
  assert.equal(stacks(miss),1,'落空不加伐也不留记录');
  const wounded=fixture();sortie(wounded);
  wounded.s.rngState=loss.low;wounded.e.commitOfficerInjury(wounded.s,wounded.a,wounded.h);
  assert.equal(stacks(wounded),0);assert(!Object.hasOwn(wounded.h,'skillValleys'),'归零删除记录');
  const kept=fixture();sortie(kept);
  kept.s.rngState=loss.high;kept.e.commitOfficerInjury(kept.s,kept.a,kept.h);
  assert.equal(stacks(kept),1);
});

test('another officer injury and capped valleys never spend the roll',()=>{
  const f=fixture();sortie(f);
  const other=f.s.heroes.find(h=>h.owner===f.a.owner&&h.id!==f.h.id&&h.injuryRemaining<=0);
  assert(other);other.army=f.a.id;f.a.deputies=[other.id];
  f.s.rngState=seedPair(.5).low;const before=f.s.rngState;
  f.e.commitOfficerInjury(f.s,f.a,other);
  assert.equal(stacks(f),1,'非本人伤势不触发');
  assert.equal(f.s.rngState,before,'非本人伤势不掷骰');
  const fresh=fixture();sortie(fresh);
  addValleys(fresh,12);assert.equal(stacks(fresh),9);
  const spent=fresh.s.rngState,target=battle(fresh);target.troops=0;
  fresh.e.dispatchDefeatEvents(fresh.s,[{source:fresh.a,target}]);
  assert.equal(stacks(fresh),9);assert.equal(fresh.s.rngState,spent,'封顶后不再掷骰');
});

test('天任 ignores ten percent of terrain and river slowdown per valley',()=>{
  const find=pick=>W.roads.map(([a,b])=>[a,b,W.travel(a,b)]).filter(x=>x[2]).find(x=>pick(x[2]));
  const mountain=find(r=>r.terrainId==='mountain'),water=find(r=>r.waterType==='river'||r.waterType==='greatRiver');
  for(const road of [mountain,water]){
    const f=fixture();sortie(f);f.a.troops=1000;
    const time=s=>f.e.armyTravelTime(f.s,{...f.a,from:road[0],to:road[1]});
    const one=time();addValleys(f,7);assert.equal(stacks(f),8);
    near(time()*roadFactor(road,8),one*roadFactor(road,1),'道路减益按层数无视');
  }
  const full=fixture();sortie(full);full.a.troops=1000;addValleys(full,8);assert.equal(stacks(full),9);
  const time=()=>full.e.armyTravelTime(full.s,{...full.a,from:mountain[0],to:mountain[1]});
  const nine=time(),record=full.h.skillValleys;
  full.h.skillValleys={'s_jiangwei.jiufa':1};const one=time();
  full.h.skillValleys=record;
  near(nine*roadFactor(mountain,9),one*roadFactor(mountain,1),'九层恰好无视九成');
});

test('天任随军效果只在本人担任主将时生效，驻扎粮耗按伐层最多降低45%',()=>{
  const f=fixture();sortie(f);f.a.progress=.5;f.a.camped=true;
  const rate=()=>f.e.campGrainRate(f.a,f.s,f.c);
  setStacks(f,0);const base=rate();setStacks(f,1);near(rate(),base*.95);
  setStacks(f,9);near(rate(),base*.55);
  const other=f.s.heroes.find(h=>h.owner===f.a.owner&&h.id!==f.h.id&&h.injuryRemaining<=0);
  assert(other);other.army=f.a.id;other.city=null;f.a.hero=other.id;f.a.deputies=[f.h.id];
  near(rate(),base,'姜维任副将时不减驻扎粮耗');
  near(f.e.skillValue(f.s,f.a,'movement','terrainSlowReduction',0,{}),0,'副将不提供道路减益无视');
  near(f.e.skillValue(f.s,f.a,'casualty','woundedRatio',.35,{}),.35,'副将不提高伤兵转化率');
  f.a.wounded=100;const foe=battle(f);foe.troops=1;
  assert(f.e.dealTroopLoss(f.s,foe,1,f.a,{true:true}));
  near(f.a.wounded,100,'副将不触发击溃回兵');
});

test('天任按伐层转化实际兵损，亲自击溃后按结算时伐层恢复现有伤兵',()=>{
  const f=fixture();sortie(f);const foe=battle(f);
  setStacks(f,0);near(f.e.skillValue(f.s,f.a,'casualty','woundedRatio',.35,{}),.35);
  setStacks(f,9);near(f.e.skillValue(f.s,f.a,'casualty','woundedRatio',.35,{}),.71);
  setStacks(f,4);
  const before=f.a.troops;
  assert(f.e.dealTroopLoss(f.s,f.a,100,foe,{true:true}));
  near(f.a.troops,before-100);near(f.a.wounded,51);
  f.a.wounded=100;
  foe.troops=1;f.s.rngState=seedPair(.4).low;
  assert(f.e.dealTroopLoss(f.s,foe,1,f.a,{true:true}));
  assert.equal(stacks(f),5,'由九伐先结算本次击溃增层');
  near(f.a.wounded,70);near(f.a.troops,before-70);
});

const shieldOf=f=>f.a.statuses?.find(e=>e.type==='shield')??null;
test('天任首次跌破出征半数按触发时伐层发盾，一次出征只发一次',()=>{
  const f=fixture();sortie(f);const foe=battle(f);
  assert.equal(f.a.sortieTroops,400,'出征时记录可战兵');
  f.a.troops=300;setStacks(f,2);f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',foe);
  assert(!shieldOf(f),'未过半不发盾');
  f.a.troops=100;setStacks(f,3);f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',foe);
  const shield=shieldOf(f);
  assert(shield&&shield.until==='sortieEnd','发盾持续到入城或覆灭');
  assert.equal(shield.shield,110,'三层伐发一百一十点护盾');
  assert.equal(shield.shieldUntil,Number.MAX_SAFE_INTEGER);
  assert(!shield.battleGrant,'护盾不随脱战撤销');
  f.e.advanceCombatSkills(f.s,f.a,0,6,null);
  assert(shieldOf(f)&&shieldOf(f).shield===110,'连续脱战五秒仍留护盾');
  f.a.troops=50;setStacks(f,9);f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',foe);
  assert.equal(f.a.statuses.filter(e=>e.type==='shield').length,1,'同一出征不重复发盾');
  assert.equal(shieldOf(f).shield,110,'后续发盾不刷新数量');
  const half=shieldOf(f).shield,shock=f.a.troops;
  assert(f.e.dealTroopLoss(f.s,f.a,10,foe));
  assert.equal(f.a.troops,shock,'护盾吸收技能兵损');
  const left=shieldOf(f).shield;assert(left>0&&left<half,'吸收后护盾按伤害扣减');
  assert(f.e.dealTroopLoss(f.s,f.a,99999,foe));
  assert(!shieldOf(f),'护盾耗尽即移除');
});
test('零层减半仍发50护盾，新出征重新计数且九层封顶230',()=>{
  const zero=fixture();sortie(zero);const foe=battle(zero);delete zero.h.skillValleys;
  zero.a.troops=100;zero.e.advanceCombatSkills(zero.s,zero.a,.25,.25,'field',foe);
  assert.equal(shieldOf(zero)?.shield,50,'零层发基础盾');
  setStacks(zero,5);zero.a.troops=80;zero.e.advanceCombatSkills(zero.s,zero.a,.25,.25,'field',foe);
  assert.equal(shieldOf(zero)?.shield,50,'后涨层数不会再次发盾');
  const nine=fixture();sortie(nine);const enemy=battle(nine);setStacks(nine,9);
  nine.a.troops=100;nine.e.advanceCombatSkills(nine.s,nine.a,.25,.25,'field',enemy);
  assert.equal(shieldOf(nine).shield,230,'九层恰好230封顶');
  redeploy(nine);setStacks(nine,4);nine.a.troops=100;nine.e.advanceCombatSkills(nine.s,nine.a,.25,.25,'field',nine.enemy);
  assert.equal(shieldOf(nine).shield,130,'新出征可再发盾并按新层数结算');
});
test('天任护盾首次击破时加10士气并获得10秒免伤和15秒反击',()=>{
  const f=fixture();sortie(f);const foe=battle(f);setStacks(f,3);
  f.a.troops=100;f.a.morale=60;f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',foe);
  assert.equal(shieldOf(f)?.shield,110);
  assert.deepEqual(copy(shieldOf(f)?.eventGrant),{skillId:'s_jiangwei.tianren',ruleId:'firstHalf',at:f.s.time});
  f.e.validate(f.s);
  assert(f.e.dealTroopLoss(f.s,f.a,111,foe));
  assert(!shieldOf(f));assert.equal(f.a.morale,70);
  assert(f.e.hasStatus(f.s,f.a,'retaliate'),'反击作用于本队');
  assert(!f.e.hasStatus(f.s,f.a,'breakFormation'));
  assert(!f.e.hasStatus(f.s,foe,'retaliate'));
  const reduction=()=>f.e.skillValue(f.s,f.a,'damage','damageTaken',100,{damageKind:'normal',battle:'field',opponent:foe});
  setStacks(f,0);near(reduction(),90);
  f.s.time+=10;near(reduction(),100);
  assert(f.e.hasStatus(f.s,f.a,'retaliate'),'10秒时反击仍在');
  f.s.time+=5;
  assert(!f.e.hasStatus(f.s,f.a,'retaliate'),'反击在15秒后结束');
  f.e.validate(f.s);
});
test('天任驻守时相邻每个敌方据点使城防损耗降低20个百分点',()=>{
  const f=fixture(),neighbors=f.e.roadsFor(f.s).flatMap(([a,b])=>a===f.c.id?[b]:b===f.c.id?[a]:[]);
  assert(neighbors.length>=2);
  const cities=neighbors.map(id=>f.e.city(f.s,id));
  const original=cities.map(c=>c.owner),base=10;
  const wear=()=>f.e.skillValue(f.s,f.c,'siege','siegeWear',base,{});
  cities.forEach(c=>c.owner=f.c.owner);near(wear(),base);
  cities[0].owner='wei';near(wear(),8);
  cities[1].owner='wei';near(wear(),6);
  cities[0].owner=null;near(wear(),8,'无主据点不按敌方计算');
  cities.forEach((c,i)=>c.owner=original[i]);
  f.h.city=null;near(wear(),base,'离开驻守据点后无加成');
});
test('天任驻守未受攻据点时民心恢复与城防修复各加五成，受攻后民心停发',()=>{
  const f=fixture();
  assert.equal(f.h.city,'jiangling');assert.equal(f.h.army,null,'刘备驻守江陵');
  const support=()=>f.e.skillValue(f.s,f.c,'production','publicSupportRecovery',10,{}),repair=()=>f.e.skillValue(f.s,f.c,'repair','wallRepair',100,{});
  const withResident=[support(),repair()];f.h.city=null;const bare=[support(),repair()];
  near(withResident[0]-bare[0],5,'驻守使民心自然恢复+50%');
  near(withResident[1]-bare[1],50,'驻守使城防自然修复+50%');
  f.h.city='jiangling';
  assert(f.e.send(f.s,'xiangyang','jiangling',.3,'xia'));f.s.armies.at(-1).progress=1;
  near(support()-bare[0],0,'本城受攻时民心加成停发');
  near(repair()-bare[1],50,'自然修复只在未受攻时结算，规则不重复判受攻');
});

test('three valleys sustain fervor, six add resolve, nine add double strike',()=>{
  const f=fixture();sortie(f);
  const types=['fervor','resolve','doubleStrike'],has=type=>!!f.a.statuses?.some(e=>e.type===type),sync=()=>f.e.syncSkillStatuses(f.s,f.a);
  for(const [count,want] of [[2,[]],[3,['fervor']],[6,['fervor','resolve']],[9,['fervor','resolve','doubleStrike']]]){
    setStacks(f,count);sync();assert.deepEqual(types.filter(has),want,`${count}层阈值状态`);
  }
  setStacks(f,5);sync();assert.deepEqual(types.filter(has),['fervor'],'掉回五层失去固志');
  setStacks(f,8);sync();assert.deepEqual(types.filter(has),['fervor','resolve'],'八层仍留奋战固志');
  setStacks(f,0);sync();assert.deepEqual(types.filter(has),[],'清零后本来源状态全部解除');
});

test('nine valleys add twenty percentage points of critical chance',()=>{
  const f=fixture();sortie(f);const foe=battle(f);
  const crit=()=>f.e.skillValue(f.s,f.a,'damage','criticalChance',.1,{damageKind:'normal',opponent:foe});
  setStacks(f,8);near(crit(),.1,'八层不加暴击');
  setStacks(f,9);near(crit(),.3,'九层加二十个百分点');
  setStacks(f,2);near(crit(),.1,'掉回两层不再加暴击');
});

test('乘胜标记只在六层以上攻下敌方据点时留下，并在下一次出征消费',()=>{
  const grab=(count,owner,site='jiangxia')=>{const f=fixture();sortie(f);setStacks(f,count);f.e.captureSkillEffects(f.s,f.a,f.e.city(f.s,site),owner);return f;};
  assert.equal(ride(grab(6,'wei')),'jiangxia','六层攻下敌城留下标记');
  assert(!Object.hasOwn(grab(5,'wei').h,'skillRides'),'不足六层不留标记');
  assert(!Object.hasOwn(grab(9,null).h,'skillRides'),'无主据点不留标记');
  assert(!Object.hasOwn(grab(9,'shu','jiangling').h,'skillRides'),'己方据点不留标记');
  const alliedRide=fixture();sortie(alliedRide);setStacks(alliedRide,9);alliedRide.s.alliances=[['shu','wu']];
  alliedRide.e.captureSkillEffects(alliedRide.s,alliedRide.a,alliedRide.e.city(alliedRide.s,'jiangxia'),'wu');
  assert(!Object.hasOwn(alliedRide.h,'skillRides'),'盟友据点不留标记');
  const spend=fixture();setStacks(spend,6);spend.h.skillRides={'s_jiangwei.jiufa':'jiangxia'};
  sortie(spend);
  const mark=spend.a.statuses?.find(e=>e.type==='momentum');
  assert(mark&&mark.until==='sortieEnd','出征授予乘胜至入城或覆灭');
  assert(!Object.hasOwn(spend.h,'skillRides'),'标记一次即消费');
  spend.s.armies=[];spend.h.army=null;spend.h.city='jiangling';spend.c.troops=1000;spend.c.grain=1e5;
  assert(spend.e.send(spend.s,'jiangling','xiangyang',.4,'liu'));
  assert(!spend.s.armies.some(a=>a.statuses?.some(e=>e.type==='momentum')),'没有新标记的出征不再授予乘胜');
});

test('本队兵力耗尽按70%概率失去一层伐，零层与驻军覆灭不掷骰',()=>{
  const loss=seedPair(.7,.5);
  const hit=fixture();sortie(hit);const foe=battle(hit);
  hit.s.rngState=loss.low;assert(hit.e.dealTroopLoss(hit.s,hit.a,99999,foe));
  assert.equal(stacks(hit),0,'溃散命中失伐');assert(!Object.hasOwn(hit.h,'skillValleys'),'归零删除记录');
  const miss=fixture();sortie(miss);const other=battle(miss);
  miss.s.rngState=loss.high;assert(miss.e.dealTroopLoss(miss.s,miss.a,99999,other));
  assert.equal(stacks(miss),1,'落空不失伐');
  const idle=fixture();sortie(idle);const enemy=battle(idle);delete idle.h.skillValleys;
  const spent=idle.s.rngState;assert(idle.e.dealTroopLoss(idle.s,idle.a,99999,enemy));
  assert.equal(idle.s.rngState,spent,'零层不掷骰');
  const guard=fixture();setStacks(guard,4);
  const before=guard.s.rngState;assert(guard.e.dealTroopLoss(guard.s,guard.e.city(guard.s,'jiangling'),99999,null));
  assert.equal(guard.s.rngState,before,'驻军覆灭不掷骰');assert.equal(stacks(guard),4,'驻军覆灭不失伐');
});

test('乘胜记录可选、拒绝非法值并随重复读档保持',()=>{
  const f=fixture();sortie(f);setStacks(f,7);f.h.skillRides={'s_jiangwei.jiufa':'jiangxia'};
  const saved=f.e.validate(copy(f.s));
  assert.deepEqual(saved.heroes.find(h=>h.id==='liu').skillRides,{'s_jiangwei.jiufa':'jiangxia'});
  assert.equal(JSON.stringify(f.e.validate(copy(saved))),JSON.stringify(saved),'重复读档幂等');
  const absent=f.e.validate(copy(f.s));delete absent.heroes.find(h=>h.id==='liu').skillRides;
  assert(!Object.hasOwn(absent.heroes.find(h=>h.id==='liu'),'skillRides'),'缺失记录合法');
  for(const mutate of[v=>v.heroes.find(h=>h.id==='liu').skillRides={},v=>v.heroes.find(h=>h.id==='liu').skillRides={'s_jiangwei.jiufa':'atlas'},v=>v.heroes.find(h=>h.id==='liu').skillRides={'s_jiangwei.jiufa':1},v=>v.heroes.find(h=>h.id==='liu').skillRides={jiufa:'jiangxia'},v=>v.heroes.find(h=>h.id==='liu').skillRides={'s_jiangwei.tianren':'jiangxia'}]){
    const bad=copy(saved);mutate(bad);assert.throws(()=>f.e.validate(bad),'非法乘胜记录必须拒绝');
  }
});

test('valley record is optional, rejects tampering and reloads idempotently',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,1);
  const saved=f.e.validate(copy(f.s));
  assert.deepEqual(saved.heroes.find(h=>h.id==='liu').skillValleys,{'s_jiangwei.jiufa':2});
  assert.equal(JSON.stringify(f.e.validate(copy(saved))),JSON.stringify(saved),'重复读档幂等');
  const absent=f.e.validate(copy(f.s));delete absent.heroes.find(h=>h.id==='liu').skillValleys;
  assert(!Object.hasOwn(absent.heroes.find(h=>h.id==='liu'),'skillValleys'),'缺失记录合法');
  for(const mutate of [v=>v.heroes.find(h=>h.id==='liu').skillValleys={'s_jiangwei.jiufa':0},v=>v.heroes.find(h=>h.id==='liu').skillValleys={'s_jiangwei.jiufa':10},v=>v.heroes.find(h=>h.id==='liu').skillValleys={jiufa:1},v=>v.heroes.find(h=>h.id==='liu').skillValleys={},v=>v.heroes.find(h=>h.id==='liu').skillValleys={'s_jiangwei.tianren':1}]){
    const bad=copy(saved);mutate(bad);assert.throws(()=>f.e.validate(bad),'非法伐层必须拒绝');
  }
});

test('首次叠满九层永久解锁再振汉旗，掉层后再满层不重复解锁',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,7);
  assert.equal(stacks(f),8);assert(!Object.hasOwn(f.h,'skillBanners'),'未满九层不解锁');
  addValleys(f,1);
  assert.equal(stacks(f),9);assert.deepEqual(copy(f.h.skillBanners),{'s_jiangwei.jiufa':{}},'首次满层写入解锁记录');
  setStacks(f,3);addValleys(f,6);
  assert.equal(stacks(f),9);assert.deepEqual(copy(f.h.skillBanners),{'s_jiangwei.jiufa':{}},'再次满层不重复解锁');
  const manual=fixture();sortie(manual);setStacks(manual,9);
  assert(!Object.hasOwn(manual.h,'skillBanners'),'手工设层不等于真正达成');
});

test('汉旗解锁记录可选、拒绝非法值并随重复读档保持',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,8);
  const saved=f.e.validate(copy(f.s)),liu=h=>h.heroes.find(x=>x.id==='liu');
  assert.deepEqual(liu(saved).skillBanners,{'s_jiangwei.jiufa':{}});
  assert.equal(JSON.stringify(f.e.validate(copy(saved))),JSON.stringify(saved),'重复读档幂等');
  const absent=f.e.validate(copy(saved));delete liu(absent).skillBanners;
  assert(!Object.hasOwn(liu(absent),'skillBanners'),'未解锁武将不补记录');
  assert.deepEqual(liu(f.e.validate(copy(saved))).skillValleys,{'s_jiangwei.jiufa':9},'读档保留伐层与解锁两份记录');
  const queued=copy(saved);liu(queued).skillBanners['s_jiangwei.jiufa']={pendingAt:queued.time+20,loss:2};
  assert.deepEqual(liu(f.e.validate(queued)).skillBanners['s_jiangwei.jiufa'],{pendingAt:queued.time+20,loss:2},'待失伐记录可读档');
  for(const [i,mutate] of [
    v=>liu(v).skillBanners={},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':null},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':1},
    v=>liu(v).skillBanners={'s_jiangwei.tianren':{}},
    v=>liu(v).skillBanners={jiufa:{}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{pendingAt:queued.time+20}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{loss:2}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{pendingAt:-1,loss:2}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{pendingAt:queued.time+21,loss:2}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{pendingAt:queued.time+20,loss:0}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{pendingAt:queued.time+20,loss:4}},
    v=>liu(v).skillBanners={'s_jiangwei.jiufa':{hero:'liu'}},
  ].entries()){const bad=copy(saved);mutate(bad);assert.throws(()=>f.e.validate(bad),`非法汉旗记录必须拒绝 #${i}`);}
});

test('九层满且已解锁才在交战发动，同一出征只发动一次',()=>{
  const low=fixture();sortie(low);const foe=battle(low);addValleys(low,7);
  assert.equal(stacks(low),8);
  low.e.advanceCombatSkills(low.s,low.a,.25,.25,'field',foe);
  assert(!banner(low),'八层不发动');assert(!Object.hasOwn(low.h,'skillBanners'),'条件不满足不写记录');
  const fresh=fixture();sortie(fresh);const other=battle(fresh);setStacks(fresh,9);
  fresh.e.advanceCombatSkills(fresh.s,fresh.a,.25,.25,'field',other);
  assert(!banner(fresh),'未满层解锁不发动');
  const f=fixture();sortie(f);const enemy=battle(f);addValleys(f,8);
  const before=f.e.armyCombatStats(f.s,f.a),heroBase=f.h.command;
  near(f.e.skillValue(f.s,f.a,'damage','criticalDamage',1.4,{damageKind:'normal'}),1.4,'发动前不加成');
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',enemy);
  const flag=banner(f),expiresAt=flag.expiresAt;
  assert(flag&&f.e.hasStatus(f.s,f.a,'acceptSurrender')&&f.e.hasStatus(f.s,f.a,'inspired'),'发动授予汉旗、纳降与激昂');
  near(expiresAt,f.s.time+20);
  const boosted=f.e.armyCombatStats(f.s,f.a);
  assert.deepEqual([boosted.command,boosted.might,boosted.intelligence],[before.command+10,before.might+10,before.intelligence+5]);
  assert.equal(f.h.command,heroBase,'不改写武将四维');
  assert.equal(f.e.heroEffectiveStats(f.h).command,heroBase+9,'汉旗加成不落进武将面板');
  near(f.e.skillValue(f.s,f.a,'damage','criticalDamage',1.4,{damageKind:'normal'}),2,'暴击伤害加六十个百分点');
  assert.deepEqual(copy(f.h.skillBanners['s_jiangwei.jiufa']),{pendingAt:f.s.time+20,loss:3},'发动后排期失伐');
  f.s.time+=5;f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',enemy);
  assert.equal(f.a.statuses.filter(e=>e.type==='banner').length,1,'同一出征不重复发动');
  assert.equal(banner(f).expiresAt,expiresAt,'再次交战不刷新期限');
  redeploy(f);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.enemy);
  near(banner(f).expiresAt,f.s.time+20,'新出征可再发动');
});

test('汉旗期满失去三层伐，解锁记录保留且归零删除伐层记录',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,8);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.enemy);
  const at=f.h.skillBanners['s_jiangwei.jiufa'].pendingAt;
  f.s.time=at-1;f.e.settleBanners(f.s);
  assert.equal(stacks(f),9,'未满二十秒不失伐');
  f.s.time=at;f.e.settleBanners(f.s);
  assert.equal(stacks(f),6,'期满失去三层');
  assert(!f.e.hasStatus(f.s,f.a,'inspired'),'激昂随汉旗期满');
  assert.deepEqual(copy(f.h.skillBanners['s_jiangwei.jiufa']),{},'解锁记录仍在，只清掉排期');
  const spent=f.s.rngState;f.e.settleBanners(f.s);
  assert.equal(stacks(f),6,'一次发动只结算一次');assert.equal(f.s.rngState,spent,'失伐不掷骰');
  redeploy(f);addValleys(f,2);
  assert.equal(stacks(f),9,'掉层后可重新叠满');
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.enemy);
  assert.deepEqual(copy(f.h.skillBanners['s_jiangwei.jiufa']),{pendingAt:f.s.time+20,loss:3},'已解锁可再次发动');
  setStacks(f,2);f.s.time=f.h.skillBanners['s_jiangwei.jiufa'].pendingAt;f.e.settleBanners(f.s);
  assert.equal(stacks(f),0);assert(!Object.hasOwn(f.h,'skillValleys'),'归零删除伐层记录');
  assert.deepEqual(copy(f.h.skillBanners['s_jiangwei.jiufa']),{},'清零仍保留解锁记录');
});

test('暴击伤害通道默认零加成且只作用于暴击分支',()=>{
  assert.equal(fixture().e.CONFIG.criticalDamageBonus,0,'常量默认零，留作全局增减入口');
  const f=fixture();sortie(f);const foe=battle(f);addValleys(f,8);
  // 单发伤害受 troopBaseDamage 封顶，抬高武力放大基数，把取整噪声压到 1 点内。
  f.h.might=200;
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',foe);
  const crit=()=>f.e.attackDamage(f.s,f.a,foe,0,()=>0,false,false),normal=()=>f.e.attackDamage(f.s,f.a,foe,0,()=>.999,false,false);
  const buffed=crit(),buffedPlain=normal();
  assert(buffed.critical&&!buffedPlain.critical,'骰出暴击与落空各一次');
  assert(Math.abs(buffed.amount-buffedPlain.amount*2)<=1,'汉旗在身：暴击为普攻的 2 倍');
  const keep=f.a.statuses.filter(e=>e.type==='banner');
  f.a.statuses=f.a.statuses.filter(e=>e.type!=='banner');
  const base=crit(),basePlain=normal();
  assert(Math.abs(base.amount-basePlain.amount*1.4)<=1,'无汉旗：暴击仍按 1.4 倍');
  assert(buffed.amount>base.amount,'汉旗只提高暴击那一段');
});

test('汉旗在身时洞察只吃负面状态，临时效果不可驱散',()=>{
  const f=fixture();sortie(f);battle(f);addValleys(f,8);
  f.e.advanceCombatSkills(f.s,f.a,.25,.25,'field',f.enemy);
  assert(banner(f),'前置条件：汉旗在身');
  f.a.statuses.push({type:'discern',negative:false,expiresAt:f.s.time+100,readyAt:0},{type:'panic',negative:true,expiresAt:f.s.time+100});
  f.e.advanceStatuses(f.s,.25);
  assert(banner(f)&&f.e.hasStatus(f.s,f.a,'acceptSurrender'),'洞察不碰正面状态');
  assert(!f.a.statuses.some(e=>e.type==='panic'),'洞察吃掉一个负面状态');
});

console.log(`${passed} 九伐／天任 checkpoint tests passed`);
