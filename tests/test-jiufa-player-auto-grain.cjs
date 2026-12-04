const assert=require('node:assert/strict'),{engineExposing}=require('./jiufa-fixtures.cjs'),E=engineExposing('aiSupplyTransportLimit','playerSupplyTransportRound');
function fixture(){
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  for(const c of s.cities){if(!E.isRear(c))c.owner=c.id==='qishan'?'wei':'shu';c.grain=E.isRear(c)?0:E.cityGrainCapacity(c,s);}
  const source=E.city(s,'chengdu'),target=E.city(s,'shiying');
  for(const c of s.cities){c.troops=E.isRear(c)?0:(E.cityRecruitLimit(c,s)||E.CONFIG.passCapacity);c.money=E.cityMoneyCapacity(c,s)*.5;}
  for(const c of s.cities)if(c.owner==='shu'&&c!==source)c.grain=E.isRear(c)?0:E.cityGrainCapacity(c,s)*.5;
  // 其余前线已足额，只留下石营700粮的备粮缺口。
  for(const c of s.cities)if(c.owner==='shu'&&E.linked(c.id,'qishan',s)){c.grain=E.cityGrainCapacity(c,s);c.money=E.cityMoneyCapacity(c,s);}
  target.grain=Math.min(E.cityGrainCapacity(target,s),2400+Math.min(E.cityRecruitLimit(target,s),800)*E.CONFIG.grainPerSoldier)-700;
  E.setPlayerSupplyPolicy(s,{enabled:true,keepRatio:.5});return {s,source,target};
}
{
  const {s,source,target}=fixture(),rng=s.rngState,money=s.cities.map(c=>c.money),troops=s.cities.map(c=>c.troops),grain=source.grain;
  assert(E.playerAutoSupplyTransport(s));assert.equal(s.supplyTransports.length,1);
  const t=s.supplyTransports[0];assert.equal(t.origin,source.id);assert.equal(t.destination,target.id);assert.equal(t.grain,700);assert.equal(t.money,0);assert.equal(t.troops,undefined);
  assert.equal(source.grain,grain-700);assert(source.grain>=E.cityGrainCapacity(source,s)*.5);
  assert.deepEqual(s.cities.map(c=>c.money),money);assert.deepEqual(s.cities.map(c=>c.troops),troops);assert.equal(s.rngState,rng);
  assert(t.route.every(id=>E.city(s,id).owner==='shu'));
  assert.equal(E.playerAutoSupplyTransport(s),false,'在途粮草占位后不重复发车');
  E.setPlayerSupplyPolicy(s,{enabled:false,keepRatio:.5});assert.equal(E.playerAutoSupplyTransport(s),false);assert.equal(s.supplyTransports.length,1);
}
{
  const {s,source}=fixture();source.grain=E.cityGrainCapacity(source,s)*.5;assert.equal(E.playerAutoSupplyTransport(s),false,'保留量以内不发车');
}
{
  const {s,source}=fixture();for(const c of s.cities)if(c!==source&&!E.isRear(c)&&c.id!=='shiying')c.owner='wei';
  const before=source.grain;assert.equal(E.playerAutoSupplyTransport(s),false,'断路不得扣粮');assert.equal(source.grain,before);
}
{
  const {s,source}=fixture(),hub=E.city(s,'hanzhong'),full=E.cityGrainCapacity(hub,s);let reads=0;
  Object.defineProperty(hub,'grain',{configurable:true,get:()=>reads++===0?full:0});
  assert(E.playerAutoSupplyTransport(s),'首选来源在报价时失效后继续选下一条');
  assert(reads>=2);assert.equal(s.supplyTransports[0].origin,source.id);
}
{
  const {s,source}=fixture();
  for(let n=0;n<E.aiSupplyTransportLimit(s,'shu');n++)assert(E.dispatchSupplyTransport(s,'shu',source.id,'hanzhong',100).ok);
  const count=s.supplyTransports.length;assert.equal(E.playerAutoSupplyTransport(s),false);assert.equal(s.supplyTransports.length,count,'达到运输配额不再发车');
}
{
  const {s,source}=fixture();source.grain=E.cityGrainCapacity(source,s)*.5;
  const rear=E.city(s,'shu-rear');rear.grain=E.cityGrainCapacity(rear,s);
  assert.equal(E.playerAutoSupplyTransport(s),false,'特殊后方由原调度管理，不跨多段直送前线');
}
{
  const {s,source,target}=fixture(),rear=E.city(s,'shu-rear'),hub=E.city(s,'hanzhong');
  source.grain=E.cityGrainCapacity(source,s)*.5;hub.grain=E.cityGrainCapacity(hub,s);
  Object.assign(rear,{grain:E.cityGrainCapacity(rear,s),money:0,troops:0});
  assert(E.playerSupplyTransportRound(s));assert.equal(s.supplyTransports.length,1,'后方成功后同轮不重复发车');
  assert.equal(s.supplyTransports[0].origin,rear.id);assert.equal(s.supplyTransports[0].route.length,2);
  assert(E.playerSupplyTransportRound(s));assert.equal(s.supplyTransports.length,2);
  assert.equal(s.supplyTransports[1].destination,target.id,'后方已有车队在途时普通运粮仍可运行');
  assert.equal(s.supplyTransports.filter(t=>t.origin===rear.id).length,1);
}
{
  const {s,source}=fixture(),limit=E.aiSupplyTransportLimit(s,'shu'),rear=E.city(s,'shu-rear');
  for(let n=0;n<limit-1;n++)assert(E.dispatchSupplyTransport(s,'shu',source.id,'hanzhong',100).ok);
  assert.equal(E.playerAutoSupplyTransport(s),false,'普通运输留出后方专用名额');
  source.grain=0;Object.assign(rear,{grain:E.cityGrainCapacity(rear,s),money:0,troops:0});
  assert(E.playerSupplyTransportRound(s),'后方仍可使用保留名额');assert.equal(s.supplyTransports.length,limit);
  assert.equal(E.playerSupplyTransportRound(s),false,'总配额满后不再发车');
}
{
  const {s,source}=fixture(),rear=E.city(s,'shu-rear');source.grain=0;
  Object.assign(rear,{grain:E.cityGrainCapacity(rear,s),money:0,troops:0});E.setPlayerSupplyPolicy(s,{enabled:false,keepRatio:.5});
  assert(E.playerSupplyTransportRound(s),'关闭普通自动运输不关闭原有后方补给');
  assert.equal(s.supplyTransports[0].origin,rear.id);
}
{
  const {s,source,target}=fixture();target.grain=E.cityGrainCapacity(target,s);target.money=E.cityMoneyCapacity(target,s)*.6-350;source.money=E.cityMoneyCapacity(source,s);
  const money=source.money;assert(E.playerAutoSupplyTransport(s));const t=s.supplyTransports[0];
  assert.equal(t.money,350);assert.equal(t.grain,0);assert.equal(t.troops,undefined);assert.equal(source.money,money-350);
  assert.equal(E.playerAutoSupplyTransport(s),false,'在途金钱占位后不重复发车');
}
function troopFixture(){
  const f=fixture(),{s,source,target}=f;
  for(const c of s.cities)if(c.owner==='shu'&&!E.isRear(c)&&!E.linked(c.id,'qishan',s))c.troops=Math.floor(E.cityCapacity(c,s)*.5);
  source.troops=E.cityCapacity(source,s);source.cavalry=200;target.troops=300;target.grain=E.cityGrainCapacity(target,s);return f;
}
{
  const {s,source,target}=troopFixture(),troops=source.troops;
  source.money=E.cityMoneyCapacity(source,s);target.money=E.cityMoneyCapacity(target,s)*.6-350;
  assert(E.playerAutoSupplyTransport(s));const t=s.supplyTransports[0];assert.equal(t.destination,target.id);assert.equal(t.troops,400);
  assert.equal(t.money,350,'钱兵可用同一车队运输');
  assert.equal(source.cavalry,200);assert.equal(source.troops,troops-400);assert(source.troops-source.cavalry>=E.cityCapacity(source,s)*.5);
  assert.equal(E.playerAutoSupplyTransport(s),false,'在途兵力填补常态兵额后停止，未补至容量上限');
}
{
  const {s,source,target}=troopFixture();target.grain=0;
  assert(E.playerAutoSupplyTransport(s));assert.equal(s.supplyTransports[0].troops,undefined,'缺粮先运粮');
  E.playerAutoSupplyTransport(s);assert(s.supplyTransports.every(t=>!t.troops),'粮在途但未入城时不运兵');
}
{
  const {s,source}=troopFixture();source.cavalry=source.troops;
  assert.equal(E.playerAutoSupplyTransport(s),false,'特殊兵不可被自动搬走');
}
{
  const {s,source,target}=fixture();target.grain=3800;source.money=E.cityMoneyCapacity(source,s);
  assert.equal(E.playerAutoSupplyTransport(s),false,'粮钱达到备战目标后停止，不继续填满仓库');
}
{
  const {s,target}=fixture(),large=E.city(s,'tianshui');target.grain=0;large.grain=4000;
  assert(E.playerAutoSupplyTransport(s));assert.equal(s.supplyTransports[0].destination,target.id,'大城已有备粮时不因仓库大而抢走缺粮小据点的补给');
}
{
  const {s,target}=fixture(),other=E.city(s,'dongting');target.grain=0;other.grain=0;
  assert(E.playerAutoSupplyTransport(s));assert(E.playerAutoSupplyTransport(s));
  assert.notEqual(s.supplyTransports[0].destination,s.supplyTransports[1].destination,'在途预留降低首个目标剩余需求，让下一队补另一方向');
}
{
  const {s,target}=fixture(),near=E.city(s,'hanzhong');near.grain=E.cityGrainCapacity(near,s);
  assert(E.playerAutoSupplyTransport(s));assert.equal(s.supplyTransports[0].origin,near.id,'同等缺口优先实际运输时间更短的来源');
}
{
  const {s,target}=troopFixture(),enemy=E.city(s,'qishan');target.troops=700;
  for(let n=0;n<3;n++){Object.assign(enemy,{troops:2000,grain:20000,money:10000});assert(E.send(s,enemy.id,target.id,.2,null));}
  assert(E.aiDefensePlan(s,'shu').find(d=>d.c===target).attack>0);
  assert(E.playerAutoSupplyTransport(s));const t=s.supplyTransports[0];assert.equal(t.destination,target.id);
  assert(t.troops>0,'常态兵额已满但受攻时允许补防守缺口');assert(t.troops+target.troops<=E.cityCapacity(target,s));
}
console.log('PASS 九伐自动补给安全、配额、需求停运、缺粮优先、多前线分配、距离与受攻补兵');
