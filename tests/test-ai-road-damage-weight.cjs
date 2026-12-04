// AI 正式攻势候选评分的道路减益权重（只影响选目标，不影响门槛、资格与结算）。
// 权重公式与上下限是本次契约：roadWeight=max(.85,min(1.05,1+.375*(damageFactor-1)))。
// damageFactor 一律经引擎的只读入口取战斗结算给进攻方的那一份；规则本身只在
// scenario-jiufa.js 的 combatRules 里，测试也从同一份目录核对，不另建第二套数字。
const assert=require('node:assert/strict'),E=require('../src/engine.js'),S=require('../src/scenario-jiufa.js'),
  AI_OPERATIONS=require('../src/engine-ai-operations.js'),{readSource}=require('./browser-source.cjs');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
// 第三个参数给说明时按 1e-12 容差比较，避免把文案当成容差传进来。
const near=(a,b,tol=1e-12,msg)=>{if(typeof tol==='string'){msg=tol;tol=1e-12;}assert(Math.abs(a-b)<=tol,`${a} != ${b}${msg?'（'+msg+'）':''}`);};
const CLAMP=f=>Math.max(.85,Math.min(1.05,1+.375*(f-1)));
// 只喂 damageFactor 的替身工厂：单独验证公式与夹逼，不依赖任何地图数据。
function stub(factor){
  const calls=[];
  const api=AI_OPERATIONS({attackRoadDamageFactor:(s,from,to,mode)=>{calls.push({from,to,mode});return factor;}});
  return {weight:api.aiRoadAttackWeight({},'a','b'),calls};
}
// 前线候选：同等兵力、同等行军时间下只比评分的乘积项（行军时间是独立减项，本项不含）。
// flip 把一座据点改判给进攻方，用来在没有现成对照的前线上补出同城多方向的样本。
function candidates(owner,flip){
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:29});
  for(const c of s.cities)if(c.owner==='wei'||c.owner==='shu')c.troops=1200;
  if(flip)E.city(s,flip).owner=owner;
  const rows=[];
  for(const t of s.cities.filter(x=>x.owner!==owner&&!E.isRear(x)))for(const b of s.cities.filter(x=>x.owner===owner&&!E.isRear(x))){
    if(!E.linked(b.id,t.id,s))continue;
    const factor=E.aiTargetDefenseFactor(s,t);
    const base=3000/Math.max(100,t.troops*factor)*E.aiTargetValue(s,owner,t)*E.aiEffectiveTargetBias(s,owner,t);
    const w=E.aiRoadAttackWeight(s,b.id,t.id);
    rows.push({b:b.id,t:t.id,base,w,weighted:base*w});
  }
  return rows;
}
let passed=0;function test(name,f){try{f();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}

test('权重公式：倍率 0.6 扣满 15%、倍率 1 不扣分，越界夹到 0.85～1.05',()=>{
  near(stub(1).weight,1,'倍率 1 时评分不变');
  near(stub(.9).weight,.9625,'九伐无规则道路的统一基础倍率');
  near(stub(.6).weight,.85,'伤害倍率 0.6 的道路使评分乘 0.85');
  near(stub(.54).weight,.85,1e-12,'0.9×0.6 的阴平北道按公式是 0.8275，被夹到下限');
  near(stub(.2).weight,.85,'极端减益也不低于 0.85');
  near(stub(1.14).weight,1.05,'极端增益封顶 1.05');
  for(const f of [.7,.8,.9,.95,1.02])near(stub(f).weight,CLAMP(f),0,'区间内逐点与公式自洽');
  const row=stub(.72);row.weight;
  assert.deepEqual(row.calls,[{from:'a',to:'b',mode:'siege'}],'取这一段路的攻城阶段、进攻方倍率');
});

test('只读入口与剧本目录同源：攻城方倍率、方向差、无路段按 1',()=>{
  const s=make('shu'),before=JSON.stringify(s),rng=s.rngState;
  for(const road of S.roads)for(const [from,to] of [[road.from,road.to],[road.to,road.from]]){
    const expected=S.combatDamageFactor('siege','attacker',{from,to});
    near(E.attackRoadDamageFactor(s,from,to,'siege'),expected,1e-12,`${from}->${to} 与目录一致`);
    near(E.aiRoadAttackWeight(s,from,to),CLAMP(expected),1e-12,`${from}->${to} 权重`);
    assert(E.aiRoadAttackWeight(s,from,to)>=.85&&E.aiRoadAttackWeight(s,from,to)<=1.05,'权重必须落在区间内');
  }
  // 关口免伤只作用在攻城方，所以同一目标来自不同方向可以是不同倍率。
  near(E.attackRoadDamageFactor(s,'yinping','fushui','siege'),.54);
  near(E.attackRoadDamageFactor(s,'fushui','yinping','siege'),.675,'反向攻入的是阴平小据点');
  near(E.attackRoadDamageFactor(s,'zitong','jiange','siege'),.63,'剑门天险合计减免三成');
  near(E.attackRoadDamageFactor(s,'jiange','zitong','siege'),.9,'从剑阁打出去不吃自己那层免伤');
  assert.equal(S.combatDamageFactor('siege','defender',{from:'yinping',to:'fushui'}),1,'目录里守城方是 1');
  assert(E.aiRoadAttackWeight(s,'yinping','fushui')<1,'误读守城方倍率的话这里会是 1');
  near(E.attackRoadDamageFactor(s,'hanzhong','changan','siege'),1,'没有直达道路时按 1');
  near(E.attackRoadDamageFactor(s,null,'changan','siege'),1,'缺参时按 1');
  // 子午谷两段与阴平同格式登记在 roadDamageRules（×0.8），攻城方 0.9×0.8=0.72，折成权重 0.895。
  for(const [from,to] of [['ziwugu','changan'],['changan','ziwugu'],['hanzhong','ziwugu'],['ziwugu','hanzhong']]){
    near(E.attackRoadDamageFactor(s,from,to,'siege'),.72,`${from}->${to} 子午谷段按目录吃×0.8`);
    near(E.aiRoadAttackWeight(s,from,to),.895,1e-12,`${from}->${to} 权重`);
  }
  near(S.combatDamageFactor('field','attacker',{from:'hanzhong',to:'ziwugu'}),.72,1e-12,'子午谷的道路减益同样作用到野战双方');
  assert.equal(S.combatRules.roadDamageRules.filter(rule=>rule.factor===.8).length,3,'汉水峡谷与子午谷两段都是×0.8');
  assert.equal(JSON.stringify(s),before,'查询不写状态');
  assert.equal(s.rngState,rng,'查询不消耗随机');
  assert.equal(E.aiRoadAttackWeight(s,'ziwugu','changan'),E.aiRoadAttackWeight(s,'ziwugu','changan'),'同参同值');
});

test('通用地图（184／190／荆襄）没有剧本道路倍率，权重恒为 1 因此评分逐位不变',()=>{
  const s=E.createGame(),roads=E.roadsFor(s);
  assert(roads.length>3,'荆襄应有若干道路');
  for(const [a,b] of roads){
    assert.equal(E.attackRoadDamageFactor(s,a,b,'siege'),1,`${a}->${b} 通用地图不设剧本倍率`);
    assert.equal(E.aiRoadAttackWeight(s,a,b),1,`${a}->${b} 不该扣分`);
  }
  // 乘 1 在浮点下逐位保持，所以通用地图的候选评分与改动前完全一致。
  const base=2.3643192857;
  assert.equal(base*1,base,'×1 不改变任何评分');
  assert.equal(E.attackRoadDamageFactor(null,'luoyang','sili','siege'),1,'无状态也按 1');
});

test('目标排序：同一座目标城前，道路更差的集结点评分更低',()=>{
  // 新建局没有可在途增援的部队，所以候选的守军就是驻军，与上面乘积项的取法一致。
  const G=engineExposing('aiTargetReinforcements'),fresh=G.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  assert.equal(fresh.armies.length,0,'新建局应无在途部队');
  const rows=candidates('wei');
  assert(rows.length>=4,'前线应有多组集结点—目标组合');
  const byTarget=new Map();
  for(const r of rows){if(!byTarget.has(r.t))byTarget.set(r.t,[]);byTarget.get(r.t).push(r);}
  let pairs=0;
  for(const [t,group] of byTarget){
    if(group.length<2)continue;
    for(const x of group)for(const y of group){
      near(x.base,y.base,1e-12,`${t} 上不同集结点的无名评分应相同（守军与价值同源）`);
      if(x.w>y.w)assert(x.weighted>y.weighted,`${t}：道路更好的 ${x.b} 反而排到 ${y.b} 之后`);
      if(x.w===y.w)assert.equal(x.weighted,y.weighted,'同一条路不该分出高下');
      pairs++;
    }
  }
  assert(pairs>0,'应有同城多集结点的样本');
  // 现图通向汉中的两条路（子午谷、上庸）都已带×0.8道路减益，扣分一致，分不出高下。
  const hanzhong=byTarget.get('hanzhong')||[];
  assert(hanzhong.length>=2,'汉中应有多处可集结攻取的方向');
  for(const r of hanzhong)near(r.w,.895,1e-12,`${r.b}→汉中 按目录×0.8折算`);
  // 把褒中改判给魏方，汉中面前就同时有带减益与不带减益两个方向，同城排序才能验证。
  const mixed=candidates('wei','baozhong');
  const group=mixed.filter(r=>r.t==='hanzhong');
  assert(group.length>=3,'褒中→汉中 应成为第三个集结方向');
  const worst=group.reduce((m,r)=>r.weighted<m.weighted?r:m);
  assert(worst.w<Math.max(...group.map(r=>r.w)),`${worst.b}→汉中 因道路减益落到同城最末`);
  const clean=group.find(r=>r.b==='baozhong');
  assert(clean.w>.895&&clean.weighted>worst.weighted,'同等条件下道路更干净的褒中必须排到减益道路之前');
});

test('目标排序：接近的候选会被道路翻盘，明显更高的价值不会',()=>{
  const rows=candidates('wei'),CEILING=1.05/.85;
  let flips=0,holds=0,guard=0;
  for(const a of rows)for(const c of rows){
    if(a===c||!(a.base>c.base))continue;
    if(a.weighted<c.weighted){flips++;assert(a.w<c.w,`${a.b}→${a.t} 相对 ${c.b}→${c.t} 的翻盘必须由道路权重解释`);}
    else holds++;
    if(a.base/c.base>CEILING+1e-9){guard++;assert(a.weighted>c.weighted,`${a.b}→${a.t} 的价值优势不该被道路抹平`);}
  }
  assert(flips>0,'道路劣势应能改写接近的候选顺序');
  assert(holds>0,'也要有劣势道路仍靠价值保持领先的样本');
  assert(guard>0,'需要存在价值差距超出权重可撬动范围的对照');
  const byBase=rows.slice().sort((x,y)=>y.base-x.base);
  assert(byBase[0].w>Math.min(...rows.map(r=>r.w)),'若第一名本就是扣分最重的候选，则这组数据构不成对照');
});

test('权重只进正式攻势的候选评分，不进门槛、机会出击与存档',()=>{
  const module=readSource('engine-ai-operations.js'),engine=readSource('engine.js');
  const lines=module.split('\n').filter(line=>line.includes('aiRoadAttackWeight('));
  assert.equal(lines.length,2,'应只有函数定义与候选评分两处调用');
  assert(lines.some(l=>l.includes('function aiRoadAttackWeight')),'权重函数落在本模块');
  const call=lines.find(l=>!l.includes('function aiRoadAttackWeight'));
  assert(call.includes('choices.push')&&call.includes('score:'),'调用点在候选评分上');
  assert(call.includes('attackRoute[attackRoute.length-2],attackRoute[attackRoute.length-1]'),'直攻取本城到目标，中转取进入目标的最后一段');
  const [beforeScore,afterScore]=call.split('score:');
  assert(beforeScore.includes('requirement')&&!beforeScore.includes('aiRoadAttackWeight'),'兵力门槛与可行性在评分之前定档，不乘道路权重');
  assert(/aiRoadAttackWeight\([^)]*\)-marchTime\*\.001/.test(afterScore),'权重只乘进评分的乘积项，行军时间仍是独立减项');
  assert(!module.split('\n').some(l=>l.includes('defenders<=0?.05:0')&&l.includes('aiRoadAttackWeight')),'机会出击的评分不在本次范围');
  for(const banned of ['roadDamageRules','combatDamageFactor','fieldDamageFactor','siegeAttackDamageFactor'])
    assert(!module.includes(banned),`本模块不得复制第二套道路伤害规则（出现 ${banned}）`);
  assert.equal(module.split('\n').filter(l=>l.includes('.375')).length,1,'斜率与上下限只写一处');
  assert(engine.includes('const attackRoadDamageFactor='),'只读入口留在引擎侧');
  assert.equal(engine.split('attackRoadDamageFactor').length-1,3,'定义＋注入＋公开 api 各一次');
  const s=make('shu'),keys=new Set;
  (function walk(v){if(v&&typeof v==='object')for(const k of Object.keys(v)){keys.add(k);walk(v[k]);}})(s);
  for(let i=0;i<240;i++)E.tick(s,1);
  const after=new Set;
  (function walk(v){if(v&&typeof v==='object')for(const k of Object.keys(v)){after.add(k);walk(v[k]);}})(s);
  for(const k of keys)assert(after.has(k),'tick 后原有字段不应消失');
  const added=[...after].filter(k=>!keys.has(k));
  assert(added.every(k=>!/road|weight/i.test(k)),`道路权重不落盘（新增字段：${added.join(',')}）`);
  E.validate(copy(s));
});

console.log(`${passed} road-damage weight tests passed`);
