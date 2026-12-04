const assert=require('assert');
const E=require('../src/engine.js');
const G=require('../src/scenario-war.js');

let passed=0;
function test(name,fn){try{fn();passed++;console.log('PASS',name);}catch(error){console.error('FAIL',name);throw error;}}
function setup(){const s=G.create('张角');for(const c of s.war.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;}const owned=s.war.cities.filter(c=>c.owner===s.player);for(const from of owned)for(const to of owned){if(from!==to&&E.friendlyRoute(s.war,from.id,to.id,s.player,false)){from.grain=2000;from.money=1500;to.grain=0;to.money=0;return {s,from,to};}}throw Error('没有己方运输路线');}

test('运输队只接受己方起终点并在发车时扣除资源',()=>{const {s,from,to}=setup(),enemy=s.war.cities.find(c=>c.owner&&c.owner!==s.player);assert.equal(G.supplyQuote(s,s.player,from.id,enemy.id,100,100).reason,'route');assert.equal(G.supplyQuote(s,s.player,from.id,to.id,0,0).reason,'amount');const q=G.supplyDispatch(s,s.player,from.id,to.id,600,300);assert(q.ok);assert.equal(from.grain,1400);assert.equal(from.money,1200);assert.equal(s.war.supplyTransports.length,1);E.validate(s.war);});

test('运输队沿己方道路抵达并将粮钱存入目的城',()=>{const {s,from,to}=setup(),q=G.supplyDispatch(s,s.player,from.id,to.id,600,300);E.tick(s.war,q.time+1);assert.equal(s.war.supplyTransports.length,0);assert.equal(to.grain,600);assert.equal(to.money,300);E.validate(s.war);});

test('界面包装运输接口转发兵力且只扣普通兵',()=>{const {s,from,to}=setup(),type=E.unitCatalogue.persisted[0],special=from[type.countField]??0;from.troops=special+120;assert.equal(G.supplyQuote(s,s.player,from.id,to.id,0,0,121).reason,'troops');assert.equal(G.supplyQuote(s,s.player,from.id,to.id,0,0,0).reason,'amount');const q=G.supplyDispatch(s,s.player,from.id,to.id,0,0,30);assert(q.ok);assert.equal(from.troops,special+90);assert.equal(s.war.supplyTransports[0].troops,30);assert.equal(from[type.countField]??0,special,'专属兵不得被运输扣减');E.validate(s.war);});

test('目的城仓库满时保留未入库货物并在腾出空间后继续入库',()=>{const {s,from,to}=setup(),grainCap=E.cityGrainCapacity(to,s.war),moneyCap=E.cityMoneyCapacity(to,s.war);to.grain=grainCap-100;to.money=moneyCap-50;const q=G.supplyDispatch(s,s.player,from.id,to.id,600,300);E.tick(s.war,q.time+1);const t=s.war.supplyTransports[0];assert(t);assert.equal(t.progress,1);assert.equal(t.grain,500);assert.equal(t.money,250);to.grain-=200;to.money-=100;E.tick(s.war,.25);assert.equal(t.grain,300);assert.equal(t.money,150);E.validate(s.war);});

test('运输途中下一段道路失守时货物损失且运输队移除',()=>{const {s,from,to}=setup(),q=G.supplyDispatch(s,s.player,from.id,to.id,300,200),t=s.war.supplyTransports[0];E.city(s.war,t.route[1]).owner=s.war.factions.find(f=>f!==s.player);E.tick(s.war,.25);assert.equal(s.war.supplyTransports.length,0);assert(s.war.logs.some(row=>row.text.includes('运输队道路失守')));});

test('运输队出发后起点易手不拦截车队，货物仍按原路送达',()=>{const {s,from,to}=setup(),q=G.supplyDispatch(s,s.player,from.id,to.id,400,200),grainBefore=to.grain,moneyBefore=to.money;E.city(s.war,from.id).owner=s.war.factions.find(f=>f!==s.player);E.tick(s.war,q.time+1);assert.equal(s.war.supplyTransports.filter(t=>t.id===q.id).length,0);assert(to.grain>=grainBefore+400);assert(to.money>=moneyBefore+200);assert(!s.war.logs.some(row=>row.text.includes('运输队道路失守')));E.validate(s.war);});

test('v21全国旧档补空运输列表且重复读档幂等',()=>{const {s}=setup();s.war.version=21;delete s.war.supplyTransports;delete s.war.nextSupplyTransport;E.validate(s.war);assert.equal(s.war.version,22);assert.deepEqual(s.war.supplyTransports,[]);assert.equal(s.war.nextSupplyTransport,1);const copy=JSON.parse(JSON.stringify(s.war));assert.deepEqual(E.validate(copy),s.war);});

function aiSetup(){const s=G.create(null),w=s.war,owner='何进',source=E.city(w,'luoyang'),target=E.city(w,'hulao');E.city(w,'chenliu').owner='张角';for(const c of w.cities.filter(c=>c.owner===owner)){c.grain=0;c.money=0;}source.grain=6500;source.money=6000;target.grain=0;target.money=0;return {s,w,owner,source,target};}

test('九伐AI优先使用科技加速后更快抵达的补给来源',()=>{
  const w=E.createMapGame({mapId:'jiufa',player:'wei',rngState:17});
  for(const c of w.cities){if(!E.isRear(c))c.owner='shu';c.grain=800;c.money=0;c.troops=200;}
  const target=E.city(w,'changan'),fast=E.city(w,'anding'),short=E.city(w,'yumi');
  E.city(w,'tongguan').owner='wei';
  for(const c of w.cities)if(c.owner==='shu'&&E.linked(c.id,'tongguan',w))c.grain=E.cityGrainCapacity(c,w);
  target.grain=0;fast.grain=short.grain=4000;
  const withoutTech=JSON.parse(JSON.stringify(w));assert(E.aiSupplyTransport(withoutTech,'shu'));
  assert.equal(withoutTech.supplyTransports[0].origin,short.id,'没有加速时应选择原本更近的来源');
  w.research.shu.completed.push('jf_shu_wei_river_transport');
  const faster=E.supplyTransportRoute(w,'shu',fast.id,target.id),shorter=E.supplyTransportRoute(w,'shu',short.id,target.id);
  assert(E.routeDistance(w,faster.path)>E.routeDistance(w,shorter.path));
  assert(faster.seconds<shorter.seconds,'科技加速后较长路线应更快');
  const rng=w.rngState;assert(E.aiSupplyTransport(w,'shu'));
  assert.equal(w.supplyTransports[0].destination,target.id);
  assert.equal(w.supplyTransports[0].origin,fast.id,'应按实际到达时间选补给来源');
  assert.equal(w.rngState,rng,'选线不得消耗随机数');
});

test('AI独立将后方余粮运往缺粮前线并保留来源城出兵储备',()=>{const {w,owner,source,target}=aiSetup(),before=source.grain;assert(E.aiSupplyTransport(w,owner));const t=w.supplyTransports[0];assert.equal(t.origin,source.id);assert.equal(t.destination,target.id);assert.equal(t.grain,1600);assert(source.grain<before);assert(source.grain>=source.troops*E.CONFIG.grainPerSoldier+800);});

test('AI可单独运输满库余钱且不会要求存在联合进攻',()=>{const {w,owner,source,target}=aiSetup();source.grain=source.troops*E.CONFIG.grainPerSoldier+400;assert.equal(w.armies.some(a=>a.operation),false);assert(E.aiSupplyTransport(w,owner));const t=w.supplyTransports[0];assert.equal(t.grain,0);assert.equal(t.money,1000);assert.equal(t.destination,target.id);});

// AI 运兵两步：先在途货物感知（防守到防、目的城容量、目标估值），再让发车决策带上兵力。
// 口径：粮草目标（含在途）未满足前不搭兵；来源必须是没有敌邻的后方；单队至多400兵、
// 至少100兵，来源留兵不低于容量三成五。
function troopSupplySetup(){const s=G.create(null),w=s.war,owner='何进';for(const c of w.cities.filter(c=>c.owner===owner)){c.grain=Math.floor(E.cityGrainCapacity(c,w));c.money=Math.floor(E.cityMoneyCapacity(c,w));}return {s,w,owner,target:E.city(w,'chenliu')};}

test('AI先粮后兵：前线仍有粮缺口时这一队不搭兵，粮已在途后下一拍才运兵',()=>{const {w,owner,target}=troopSupplySetup();target.troops=100;target.grain=1200;
  assert(E.aiSupplyTransport(w,owner));const grain=w.supplyTransports[0];assert.equal(grain.destination,target.id);assert.equal(grain.grain,1400);assert.equal(grain.troops,undefined,'粮未补齐前不发兵');
  assert(E.aiSupplyTransport(w,owner));const troop=w.supplyTransports[1];assert.equal(troop.grain,0);assert.equal(troop.troops,400);E.validate(w);});

test('AI满仓缺兵的前线单独发车运兵，只从无敌邻后方出兵并保留留守兵力',()=>{const {w,owner,target}=troopSupplySetup();target.troops=100;
  assert(E.aiSupplyTransport(w,owner));const t=w.supplyTransports[0],origin=E.city(w,t.origin);
  assert.equal(t.destination,target.id);assert.equal(t.grain,0);assert.equal(t.money,0);assert.equal(t.troops,400);
  assert.equal(target.troops,100,'缺兵的前线不靠自己出兵补缺口');assert.equal(E.city(w,'ye').troops,1400);assert.equal(E.city(w,'changan').troops,1000);
  assert(origin.troops>=Math.floor(E.cityCapacity(origin)*.35));
  assert.equal(E.aiSupplyTransport(w,owner),false,'在途兵力已补上缺口时不再重复发车');E.validate(w);});

test('AI运兵按目的城剩余容量裁剪，在途运兵占位后不再重复派兵',()=>{const {w,owner,target}=troopSupplySetup();target.troops=Math.floor(E.cityCapacity(target))-200;
  const pressure=E.city(w,'xuchang');pressure.troops=20000;pressure.grain=60000;pressure.money=200000;// 只与陈留相连的大股敌军，把留守需求抬到超过单队上限
  assert(E.aiSupplyTransport(w,owner));const t=w.supplyTransports[0];assert.equal(t.destination,target.id);assert.equal(t.grain,0);assert.equal(t.troops,200);
  assert.equal(E.aiSupplyTransport(w,owner),false);assert.equal(w.supplyTransports.length,1);E.validate(w);});

test('在途运输队兵力计入aiDefensePlan到防，缺口按到货后计算',()=>{const {w,owner,target}=troopSupplySetup();target.troops=100;
  const before=E.aiDefensePlan(w,owner).find(d=>d.c===target);assert.equal(before.incoming,0);const need=before.need;
  assert(E.dispatchSupplyTransport(w,owner,'luoyang','chenliu',0,0,300).ok);
  const after=E.aiDefensePlan(w,owner).find(d=>d.c===target);assert.equal(after.incoming,300);assert.equal(after.need,need-300);E.validate(w);});

test('目标估值把守方在途运输兵力算作援军，且只按目的城剩余容量计数',()=>{const s=G.create(null),w=s.war,source=E.city(w,'xiaopei'),target=E.city(w,'nanpi');
  assert(E.friendlyRoute(w,source.id,target.id,'张角',false));const before=E.aiProjectedAttackRequirement(w,'何进',target);
  assert(E.dispatchSupplyTransport(w,'张角',source.id,target.id,0,0,400).ok);
  const withConvoy=E.aiProjectedAttackRequirement(w,'何进',target);assert(withConvoy>before);
  const room=Math.floor(E.cityCapacity(target))-target.troops;w.supplyTransports.length=0;target.troops+=room;
  assert.equal(E.aiProjectedAttackRequirement(w,'何进',target),withConvoy,'超容部分不计为援军');E.validate(w);});

test('产粮节奏已统一：黄巾全国与荆襄同为七成五，切换剧本不再改变产粮',()=>{const world=G.create('张角').war,c=world.cities.find(c=>c.owner==='张角'&&c.grainRate>0);for(const h of world.heroes)if(h.city===c.id)h.city=null;c.governor=null;c.publicSupport=100;c.recoveryUntil=0;c.grain=0;assert.equal(E.CONFIG.cityProductionPace,.75);assert.equal(E.CONFIG.worldGrainProductionPace,undefined);const worldRate=E.grainProduction(world,c);world.scenario='passes';const classicPaceRate=E.grainProduction(world,c);assert.equal(classicPaceRate,worldRate);});

// 以下为模块化后的运输存档边界回归（不锁定实现位置，只按名字调用公共 API）。
function transportClone(){const {s,from,to}=setup(),q=G.supplyDispatch(s,s.player,from.id,to.id,600,300);assert(q.ok);E.tick(s.war,Math.min(q.time/2,1));return JSON.parse(JSON.stringify(s.war));}
function withTransport(mutate){const w=transportClone();const t=w.supplyTransports[0];assert(t);mutate(t,w);return w;}
function assertRejected(w,message){assert.throws(()=>E.validate(w),message);}

test('v22全国档缺失运输字段不猜测历史状态并拒绝导入',()=>{const {s}=setup();delete s.war.supplyTransports;delete s.war.nextSupplyTransport;assert.throws(()=>E.validate(s.war),/运输队数据无效/);});

test('运输队重复编号被拒绝',()=>{assertRejected(withTransport((t,w)=>{w.supplyTransports.push({...JSON.parse(JSON.stringify(t))});}),/运输队数据无效/);});

test('运输队编号追不上历史即被拒绝',()=>{assertRejected(withTransport((t,w)=>{w.nextSupplyTransport=Number(t.id.slice(1));}),/运输队编号无效/);});

test('运输队路径断裂或越界字段被拒绝',()=>{
  assertRejected(withTransport(t=>{t.route=['luoyang','changsha','chengdu'];}),/运输队数据无效/);
  assertRejected(withTransport(t=>{t.progress=1.5;}),/运输队数据无效/);
  assertRejected(withTransport(t=>{t.grain=-1;}),/运输队数据无效/);
  assertRejected(withTransport(t=>{delete t.money;}),/运输队数据无效/);
});

test('非法运输存档在v21补缺规则下仍被拒绝（补缺只认整个字段缺失）',()=>{
  const w=withTransport(t=>{t.route=['luoyang','changsha','chengdu'];});
  w.version=21;delete w.nextSupplyTransport;
  assertRejected(w,/运输队数据无效/,'v21 已存在的畸形列表不得被补缺掩盖');
  assert.equal(Array.isArray(w.supplyTransports),true);
  const v21=transportClone();v21.version=21;v21.rngState=4294967296;
  assertRejected(v21,/战斗随机状态无效/,'通用数值检查仍先于运输字段校验把关');
  const general=transportClone();general.version=21;general.logs='x';
  assertRejected(general,/存档格式或版本不兼容/);
});

test('非法版本既不补缺也不放过：拒绝导入且不新增运输字段',()=>{
  for(const version of [undefined,NaN,'invalid']){
    const w=transportClone();
    w.version=version;delete w.supplyTransports;delete w.nextSupplyTransport;
    assert.throws(()=>E.validate(w),/存档格式或版本不兼容/,'版本 '+String(version)+' 应被通用格式检查拒绝');
    assert.equal(w.supplyTransports,undefined,'非数字版本的比较为假，补缺不得新增 supplyTransports');
    assert.equal(w.nextSupplyTransport,undefined,'非数字版本的比较为假，补缺不得新增 nextSupplyTransport');
  }
  // 对照组：v21（合法版本号）缺字段时补缺照常执行。
  const ok=transportClone();ok.version=21;delete ok.supplyTransports;delete ok.nextSupplyTransport;
  E.validate(ok);
  assert.deepEqual(ok.supplyTransports,[]);assert.equal(ok.nextSupplyTransport,1);
});

test('v21缺字段叠加通用格式非法时补缺仍先于格式错误执行',()=>{
  const w=transportClone();w.version=21;w.logs='x';delete w.supplyTransports;delete w.nextSupplyTransport;
  assert.throws(()=>E.validate(w),/存档格式或版本不兼容/);
  assert.deepEqual(w.supplyTransports,[]);assert.equal(w.nextSupplyTransport,1);
  const listed=transportClone();listed.version=21;listed.supplyTransports=[{id:'s9'}];delete listed.nextSupplyTransport;
  assert.throws(()=>E.validate(listed),/运输队数据无效/,'已存在的畸形列表不得被补缺掩盖');
  assert.equal(listed.nextSupplyTransport,1,'v21 补缺先于运输字段校验执行');
});

test('非全国档案不得携带运输字段',()=>{
  const s=E.createGame({});
  assert.equal(s.scenario,'passes');
  assert.equal('supplyTransports' in s,false,'荆襄建局本就不该有运输字段');
  assert.equal('nextSupplyTransport' in s,false);
  E.validate(s);
  s.supplyTransports=[];
  assert.throws(()=>E.validate(s),/运输队仅用于全国战局/);
  delete s.supplyTransports;s.nextSupplyTransport=1;
  assert.throws(()=>E.validate(s),/运输队仅用于全国战局/);
  delete s.nextSupplyTransport;E.validate(s);
});

test('运输存档重复读取与JSON往返幂等且不放宽畸形字段',()=>{
  const {s}=setup();E.validate(s.war);
  const round=JSON.parse(JSON.stringify(s.war));E.validate(round);
  assert.deepEqual(round,s.war);
  assertRejected(withTransport(t=>{delete t.owner;}),/运输队数据无效/);
});

// —— 玩家自动后方补给（全国战局专用，默认关闭） ——
function clearModern(c){for(const u of E.unitCatalogue.persisted){c[u.countField]=0;c[u.woundedField]=0;}}
function autoSetup(ratio=0.2,stock=0.9){
  const s=G.create('何进'),w=s.war,owner='何进',source=E.city(w,'luoyang'),target=E.city(w,'hulao');
  for(const c of w.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;}
  E.city(w,'chenliu').owner='张角';
  for(const c of w.cities.filter(c=>c.owner===owner)){
    clearModern(c);c.grain=stock*E.cityGrainCapacity(c,w);c.money=stock*E.cityMoneyCapacity(c,w);c.troops=stock*E.cityCapacity(c);
  }
  G.setSupplyPolicy(s,{enabled:true,keepRatio:ratio});
  return {s,w,owner,source,target};
}
function fullFrontSetup(ratio=0.2){
  const made=autoSetup(ratio,1),dst=made.target;
  dst.grain=E.cityGrainCapacity(dst,made.w)-500;dst.money=E.cityMoneyCapacity(dst,made.w);dst.troops=E.cityCapacity(dst);
  return made;
}
function troopSetup(){
  const s=G.create('何进'),w=s.war,owner='何进',source=E.city(w,'luoyang'),target=E.city(w,'hulao');
  for(const c of w.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;}
  E.city(w,'chenliu').owner='张角';
  source.grain=2000;source.money=1500;source.troops=1000;clearModern(source);
  target.grain=0;target.money=0;target.troops=0;clearModern(target);
  return {s,w,owner,source,target};
}

test('玩家自动补给默认关闭，停用后即使有库存也不发车',()=>{
  const {s}=autoSetup(.2,.9);
  assert.deepEqual(G.supplyPolicy(s),{enabled:true,keepRatio:.2});
  G.setSupplyPolicy(s,{enabled:false,keepRatio:.2});
  assert.deepEqual(G.supplyPolicy(s),{enabled:false,keepRatio:.2});
  assert.equal(E.playerAutoSupplyTransport(s.war),false);
  assert.equal(s.war.supplyTransports.length,0);
});

test('tick中开启自动补给会按AI节奏派车，关闭后不再新增',()=>{
  const on=autoSetup(.2,.9),playerConvoys=w=>w.supplyTransports.filter(t=>t.owner===on.owner);
  on.w.aiClock=E.CONFIG.aiInterval;E.tick(on.w,.1);
  assert.equal(playerConvoys(on.w).length,1,'开启后tick应自动派车');
  const off=autoSetup(.2,.9);
  G.setSupplyPolicy(off.s,{enabled:false,keepRatio:.2});
  off.w.aiClock=E.CONFIG.aiInterval;E.tick(off.w,.1);
  assert.equal(off.w.supplyTransports.filter(t=>t.owner===off.owner).length,0,'关闭后tick不得派车');
});

test('运输队卸兵按整数向下取整，余0.5空位时整兵留队且存档可验证',()=>{
  const {w,owner,source,target}=troopSetup(),cap=E.cityCapacity(target);
  target.troops=cap-300.5;
  assert(E.dispatchSupplyTransport(w,owner,source.id,target.id,0,0,300).ok);
  for(let i=0;i<100&&w.supplyTransports.length;i++){w.aiClock=0;E.tick(w,.25);}
  assert.equal(w.supplyTransports.length,0,'300.5空位应卸下300整数兵后离场');
  assert.equal(target.troops,cap-.5);
  E.validate(w);

  assert(E.dispatchSupplyTransport(w,owner,source.id,target.id,0,0,5).ok);
  for(let i=0;i<100&&w.supplyTransports.length;i++){w.aiClock=0;E.tick(w,.25);}
  const held=w.supplyTransports[0];
  assert(held,'只剩0.5空位时不得卸下小数兵');
  assert.equal(held.progress,1);
  assert.equal(held.troops,5);
  assert.equal(Number.isInteger(held.troops),true,'保留等待的兵力必须是整数');
  assert.equal(target.troops,cap-.5);
  E.validate(w);

  target.troops-=10;w.aiClock=0;E.tick(w,.25);
  assert.equal(w.supplyTransports.length,0,'腾出整数空位后应继续卸货');
  assert.equal(target.troops,cap-5.5);
  E.validate(w);
});

test('自动补给按两档留存比例调度，库存低于50%留存时不发车',()=>{
  const low=autoSetup(.2,.9),rng=low.w.rngState;
  assert(E.playerAutoSupplyTransport(low.w));
  assert.equal(low.w.rngState,rng,'自动补给不得消耗随机数');
  assert.equal(low.w.supplyTransports.length,1);
  const t20=low.w.supplyTransports[0],o20=E.city(low.w,t20.origin);
  assert(t20.grain>0&&t20.money>0&&t20.troops>0,'20%档应同时运输粮钱与普通兵');
  assert(o20.grain>=.2*E.cityGrainCapacity(o20,low.w)-1e-9);
  assert(o20.money>=.2*E.cityMoneyCapacity(o20,low.w)-1e-9);
  assert(o20.troops>=.2*E.cityCapacity(o20)-1e-9);

  const half=autoSetup(.5,.9);
  assert(E.playerAutoSupplyTransport(half.w));
  const t50=half.w.supplyTransports[0],o50=E.city(half.w,t50.origin);
  assert(o50.grain>=.5*E.cityGrainCapacity(o50,half.w)-1e-9);
  assert(o50.money>=.5*E.cityMoneyCapacity(o50,half.w)-1e-9);
  assert(o50.troops>=.5*E.cityCapacity(o50)-1e-9);

  assert.equal(E.playerAutoSupplyTransport(autoSetup(.5,.3).w),false,'50%留存应阻止30%库存发车');
  assert(E.playerAutoSupplyTransport(autoSetup(.2,.3).w),'20%留存下同样库存应可发车');
});

test('自动补给先预留全部在途货物，重复调度不向满仓目标超发',()=>{
  const {w,target}=fullFrontSetup(.2),cap=E.cityGrainCapacity(target,w);
  assert(E.playerAutoSupplyTransport(w));
  assert.equal(w.supplyTransports.length,1);
  const t=w.supplyTransports[0];
  assert.equal(t.destination,target.id);
  assert.equal(t.grain,500,'应先按目标剩余空间裁剪粮食');
  assert.equal(t.money,0);
  assert(target.grain+t.grain<=cap);
  assert.equal(E.playerAutoSupplyTransport(w),false,'在途货物已占满目标空间后不得重复发车');
  assert.equal(w.supplyTransports.length,1);
});

test('自动补给出兵为普通兵，运输前后玩家总兵力与专属兵数量守恒',()=>{
  const {w,owner}=autoSetup(.2,.9),type=E.unitCatalogue.persisted[0];
  for(const c of w.cities.filter(c=>c.owner===owner))c[type.countField]=100;
  const total=()=>w.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+c.troops,0)+w.supplyTransports.reduce((n,t)=>n+(t.troops??0),0);
  const special=()=>w.cities.filter(c=>c.owner===owner).reduce((n,c)=>n+(c[type.countField]??0),0);
  const troops=total(),specials=special();
  assert(E.playerAutoSupplyTransport(w));
  const t=w.supplyTransports[0];
  assert(t.troops>0);
  assert.equal(total(),troops,'发车只搬兵，不得凭空增减总兵力');
  assert.equal(special(),specials,'不得把专属兵转化为普通运输兵');
  const seconds=E.routeDistance(w,t.route)/E.CONFIG.travelSpeed+5;
  for(let left=seconds;left>0&&w.supplyTransports.length;left-=.5){w.aiClock=0;E.tick(w,Math.min(.5,left));}
  assert.equal(w.supplyTransports.length,0,'运输队应抵达并卸货');
  assert.equal(total(),troops,'到货后总兵力仍守恒');
  assert.equal(special(),specials);
});

test('运输队兵力到货受城关容量限制，装不下时留在城外等待',()=>{
  const {w,owner,source,target}=troopSetup();
  target.troops=E.cityCapacity(target)-50;
  const q=E.dispatchSupplyTransport(w,owner,source.id,target.id,0,0,300);
  assert(q.ok);
  for(let i=0;i<100&&w.supplyTransports.length;i++){w.aiClock=0;E.tick(w,.25);}
  const held=w.supplyTransports[0];
  assert(held,'满员关口应让运输队留在城外');
  assert.equal(held.progress,1);
  assert.equal(held.troops,250);
  assert.equal(target.troops,E.cityCapacity(target));
  target.troops=E.cityCapacity(target)-300;w.aiClock=0;E.tick(w,.25);
  assert.equal(w.supplyTransports.length,0,'腾出容量后应继续入库并离场');
  assert.equal(target.troops,E.cityCapacity(target)-50);
});

test('运输队道路失守时兵力随粮钱一并损失',()=>{
  const {w,owner,source,target}=troopSetup();
  const q=E.dispatchSupplyTransport(w,owner,source.id,target.id,10,10,300);
  assert(q.ok);
  E.city(w,w.supplyTransports[0].route[1]).owner=w.factions.find(f=>f!==owner);
  w.aiClock=0;E.tick(w,.25);
  assert.equal(w.supplyTransports.length,0);
  assert.equal(target.troops,0);
  assert(w.logs.some(row=>row.text.includes('运输队道路失守')&&row.text.includes('兵')));
});

test('运输兵力只取普通兵，来源专属兵不会被转化',()=>{
  const {w,owner,source,target}=troopSetup(),type=E.unitCatalogue.persisted[0];
  source[type.countField]=900;
  assert.equal(E.quoteSupplyTransport(w,owner,source.id,target.id,0,0,200).reason,'troops');
  assert.equal(E.quoteSupplyTransport(w,owner,source.id,target.id,0,0,300).ok,false);
  const q=E.dispatchSupplyTransport(w,owner,source.id,target.id,0,0,100);
  assert(q.ok);
  assert.equal(source.troops,900);
  assert.equal(source[type.countField],900,'专属兵数量不得减少');
});

test('运输队兵力字段可选，旧字段组与新字段组均能往返校验',()=>{
  const s=G.create('何进'),w=s.war,owner='何进';
  const route=E.friendlyRoute(w,'luoyang','hulao',owner,false);
  const base={id:'s1',owner,origin:'luoyang',destination:'hulao',route,leg:0,progress:0,grain:100,money:0};
  w.supplyTransports=[{...base}];w.nextSupplyTransport=2;E.validate(w);
  w.supplyTransports=[{...base,troops:300}];E.validate(w);
  const round=JSON.parse(JSON.stringify(w));E.validate(round);assert.deepEqual(round,w);
  for(const bad of [{...base,troops:1.5},{...base,troops:-1},{...base,troops:300,extra:1}]){
    w.supplyTransports=[bad];assert.throws(()=>E.validate(w),/运输队数据无效/);
  }
});

test('自动补给配置严格校验、旧档缺省关闭且存档往返幂等',()=>{
  const s=G.create('何进'),w=s.war;
  assert.deepEqual(G.supplyPolicy(s),{enabled:false,keepRatio:.2},'无配置应视为关闭');
  G.setSupplyPolicy(s,{enabled:true,keepRatio:.5});
  E.validate(w);
  const round=JSON.parse(JSON.stringify(w));E.validate(round);assert.deepEqual(round,w);
  assert.deepEqual(G.supplyPolicy({war:round}),{enabled:true,keepRatio:.5});
  for(const bad of [{enabled:true,keepRatio:.3},{enabled:'yes',keepRatio:.2},{enabled:true,keepRatio:.2,extra:1},null,[]]){
    assert.throws(()=>E.setPlayerSupplyPolicy(w,bad),/自动补给配置无效/);
  }
  w.playerSupply={enabled:true,keepRatio:.3};assert.throws(()=>E.validate(w),/自动补给配置无效/);
  w.playerSupply={enabled:true,keepRatio:.5};E.validate(w);
  delete w.playerSupply;E.validate(w);
  assert.deepEqual(G.supplyPolicy(s),{enabled:false,keepRatio:.2});
  w.version=21;E.validate(w);
  assert.deepEqual(G.supplyPolicy(s),{enabled:false,keepRatio:.2},'v21旧档迁移后仍视为关闭');
});

test('非全国档与观察者均不能启用自动补给',()=>{
  const classic=E.createGame({observer:true});
  assert.deepEqual(E.playerSupplyPolicy(classic),{enabled:false,keepRatio:.2});
  assert.equal(E.playerAutoSupplyTransport(classic),false);
  assert.throws(()=>E.setPlayerSupplyPolicy(classic,{enabled:true,keepRatio:.2}),/自动补给仅用于全国战局/);
  classic.playerSupply={enabled:false,keepRatio:.2};
  assert.throws(()=>E.validate(classic),/自动补给仅用于全国战局/);
  delete classic.playerSupply;E.validate(classic);

  const watched=G.create(null);
  assert.deepEqual(G.supplyPolicy(watched),{enabled:false,keepRatio:.2});
  assert.equal(E.playerAutoSupplyTransport(watched.war),false);
  assert.throws(()=>G.setSupplyPolicy(watched,{enabled:true,keepRatio:.2}),/观察者不可配置自动补给/);
  watched.war.playerSupply={enabled:true,keepRatio:.2};
  assert.throws(()=>E.validate(watched.war),/自动补给配置无效/);
});

console.log(`${passed} supply transport tests passed`);
