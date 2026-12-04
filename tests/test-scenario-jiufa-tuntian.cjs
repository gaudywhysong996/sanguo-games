// 蜀国研究「汉中屯田」：目录声明的纪年＋据点归属双闸门只在立项那一刻判定，费用走既有研究通道，
// 效果按 improves 加在「劳民伤财」的当前征粮读数上，不另开数值层、不新增存档字段、不消耗随机数。
const assert=require('node:assert/strict');
const {copy,engineExposing:exposing}=require('./jiufa-fixtures.cjs');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const ID='jf_hanzhong_tuntian',LABOR='jf_shu_laomin',FRONT='jf_shu_frontworks',HAN='jf_hanzhong_grain',GUAN='jf_guanwen';
const make=player=>E.createMapGame({mapId:'jiufa',player,rngState:37});
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const due=s=>((235*12+3-1)-(s.startYear*12+s.startMonth-1))*100;
const site=(s,id)=>s.cities.find(c=>c.id===id);
// 手工易主要按引擎口径同步清掉该城的技能会话、内政官与其施政目标，否则 validate 会按「会话/任命归属不一致」拒绝。
const takeover=(s,id,owner)=>{const c=site(s,id);c.owner=owner;c.governor=null;delete c.skillEvents;
  for(const h of s.heroes)if(h.skillGovernance?.target===c.id)delete h.skillGovernance;return c;};
const payer=s=>s.cities.find(c=>c.owner==='shu'&&c.grain>=2000);
const openAt=(s,time)=>{s.time=time;return E.researchQuote(s,'shu',ID,payer(s).id);};
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('目录条目是蜀国研究：费用、时长、闸门与改善量都只写在目录里',()=>{
  const t=T.find(ID),tree=T.treeFor('jiufaShu','jiufa-253'),wei=T.treeFor('jiufaWei','jiufa-253');
  assert(t);assert.equal(t.name,'汉中屯田');assert.equal(t.profile,'jiufaShu');assert.equal(t.acquisition,'research');
  assert.deepEqual(t.requires,[]);assert.equal(t.cost,1000);assert.equal(t.moneyCost,800);assert.equal(t.duration,50);
  assert.equal(t.autoCompleteOnStart,undefined,'不是开局自动完成，旧档不补发');
  assert.deepEqual(t.researchGate,{calendar:{year:235,month:3},ownedSite:'hanzhong'});
  assert.equal(t.conditionText,'235年3月起开放，且汉中须属于本方');
  assert.deepEqual(t.improves,{[LABOR]:{grain:.05}});
  assert.deepEqual(t.effects,{});assert(Object.isFrozen(t)&&Object.isFrozen(t.researchGate),'目录条目连同闸门声明一起冻结');
  for(const key of ['trigger','windowEffects','choice','eventDialog','meritHidden','openingEvent'])assert.equal(t[key],undefined,key);
  assert.equal(T.visibleMerit(t),false,'研究项不进功业列表');
  // 树位置：紧跟同为可研究的「前线修筑」，且三项开局研究与末位「收拾旧山河」的相对次序不动。
  assert(tree.includes(t));assert.equal(tree.indexOf(t),tree.indexOf(T.find(FRONT))+1);
  assert.equal(tree.at(-1).id,'jf_shu_shoushi');assert.equal(tree.at(-3).id,'jf_shu_mindlow');
  assert.equal(wei.some(row=>row.id===ID),false,'魏树不带本条');
  assert.equal(T.treeFor('jiufaShu','yellow-184'),null);assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
  for(const profile of ['hanCourt','yellowTurbans','dongzhuo']){
    const other=T.treeFor(profile,'yellow-184')||T.treeFor(profile,'coalition-190');
    assert(!other||!other.some(row=>row.id===ID),`${profile} 不带本条`);
  }
});

test('闸门一：235年3月（第500游戏秒）之前一律拒绝，到点即放行',()=>{
  const s=make('shu');assert.equal(due(s),500,'开局234年10月，每100游戏秒一个月');
  for(const time of [0,60,499.75]){
    const q=openAt(copy(s),time);assert.equal(q.ok,false,`${time}秒不应放行`);
    assert.match(q.reason,/须到235年3月才可研究/);
  }
  const at=openAt(s,500);assert(at.ok,at.reason);
  assert.equal(at.cost,1000);assert.equal(at.moneyCost,800);assert.equal(at.duration,50);
  assert.equal(openAt(copy(s),499.999).ok,false,'小数秒也不提前放行');
});

test('闸门二：汉中必须当前属于蜀国，易主、中立与收复都按现读判定',()=>{
  const s=make('shu');s.time=500;assert(openAt(s,500).ok);
  for(const owner of ['wei','wu',null]){
    const other=copy(s);site(other,'hanzhong').owner=owner;
    const q=E.researchQuote(other,'shu',ID,payer(other).id);
    assert.equal(q.ok,false,`汉中属${owner??'中立'}时应拒绝`);
    assert.equal(q.reason,'须本方控制汉中');
  }
  const back=copy(s);back.research.shu.completed.push('jf_hanzhong_grain');site(back,'hanzhong').owner='wei';
  assert.equal(E.researchQuote(back,'shu',ID,payer(back).id).ok,false,'功业记录不代替据点归属');
  site(back,'hanzhong').owner='shu';assert(E.researchQuote(back,'shu',ID,payer(back).id).ok,'收复后照常可立项');
});

test('立项扣1000粮与800势力钱、占队列50秒，完成后只在劳民伤财当前征粮读数上加5个百分点',()=>{
  const s=make('shu');s.time=500;const c=payer(s),grain=c.grain,money=E.factionMoney(s,'shu'),rng=s.rngState;
  const before=E.technologyEffects(s,'shu',T.find(LABOR));
  const q=E.researchQuote(s,'shu',ID,c.id);assert(q.ok,q.reason);
  assert(E.startResearch(s,'shu',ID,c.id).ok);
  near(grain-c.grain,1000);near(money-E.factionMoney(s,'shu'),800);
  assert.equal(s.research.shu.active.id,ID);assert.equal(s.research.shu.active.readyAt,550);
  assert.equal(s.rngState,rng,'立项不消耗随机数');
  E.tick(s,49.75);assert(!s.research.shu.completed.includes(ID),'未到期不完成');
  E.tick(s,.25);assert(s.research.shu.completed.includes(ID));assert.equal(s.research.shu.active,null);
  const after=E.technologyEffects(s,'shu',T.find(LABOR));
  near(after.grain-before.grain,.05,'征粮惩罚减轻5个百分点');
  for(const key of ['money','supportRecovery'])assert.equal(after[key],before[key],`${key} 不受本条影响`);
  assert.equal(s.logs.some(l=>l.text.includes('汉中屯田')),true,'研究日志按目录名');
  const again=E.researchQuote(s,'shu',ID,payer(s).id);assert.equal(again.ok,false);assert.equal(again.reason,'已完成研究');
});

test('改善量加在已被修改的现值上：与收拾旧山河、留粮劝农、后主观汶同开时仍只多5个百分点',()=>{
  const build=()=>{const s=make('shu');s.time=1900;E.tick(s,0);return s;};
  const labor=x=>E.technologyEffects(x,'shu',T.find(LABOR));
  // 同一份局面下只差「汉中屯田」这一条完成记录，用它的读数差来量本条自己的贡献。
  const pair=(s,...strips)=>{
    const a=copy(s);a.research.shu.completed=a.research.shu.completed.filter(id=>!strips.includes(id)&&id!==ID);
    const b=copy(a);b.research.shu.completed.push(ID);
    return {without:labor(a),withTunian:labor(b),withoutState:a,withState:b};
  };
  const s=build();assert(s.research.shu.completed.includes(GUAN),'236年5月后主观汶已到点');
  const chosen=E.chooseEventOption(s,'shu',HAN,'farming');assert(chosen.ok,chosen.reason);
  const bare=pair(s,GUAN,HAN,'jf_shu_shoushi','jf_dajiangjun');
  near(bare.withTunian.grain-bare.without.grain,.05,'没有任何其它改善时也是5个百分点');
  const full=pair(s);
  near(full.withTunian.grain-full.without.grain,.05,'叠满其它改善后仍按现值再加5个百分点');
  for(const row of [bare,full])for(const key of ['money','supportRecovery'])
    assert.equal(row.withTunian[key],row.without[key],`${key} 不因本条变化`);
  near(E.technologyBonus(full.withState,'shu','grain')-E.technologyBonus(full.withoutState,'shu','grain'),.05,'汇总读数同步');
  near(E.technologyBonus(full.withState,'shu','supportRecovery')-E.technologyBonus(full.withoutState,'shu','supportRecovery'),0,'民心恢复不因本条变化');
  assert.equal(E.technologyBonus(full.withState,'wei','grain'),E.technologyBonus(full.withoutState,'wei','grain'),'魏国征粮不受蜀国研究影响');
  // 择「拨粮北运」时没有劝农那一份改善，本条照旧只加5个百分点。
  const north=build();const hz=site(north,'hanzhong');hz.grain=Math.max(hz.grain,900);hz.money=Math.max(hz.money,400);
  assert(E.chooseEventOption(north,'shu',HAN,'expedition').ok,'汉中本地有800粮300钱才择得成北运');
  const moved=pair(north);near(moved.withTunian.grain-moved.without.grain,.05,'择北运时本条仍是5个百分点');
});

test('闸门只在立项时判定：研究途中与完成后汉中易主都不回退，读档保持幂等',()=>{
  const s=make('shu');s.time=500;E.tick(s,0);const c=payer(s);
  assert(E.startResearch(s,'shu',ID,c.id).ok);
  takeover(s,'hanzhong','wei');
  const saved=E.validate(copy(s));assert.equal(saved.research.shu.active.id,ID,'在途研究的闸门关闭不拒绝导入');
  E.tick(s,49.75);E.tick(s,.25);assert(s.research.shu.completed.includes(ID),'照常完成');
  assert.equal(E.technologyEffects(s,'shu',T.find(LABOR)).grain,-.2,'完成后汉中已易主，改善仍然生效');
  const round=E.validate(copy(s));E.validate(round);
  assert.equal(round.research.shu.completed.includes(ID),true,'重复读档不重复加项');
  near(E.technologyEffects(round,'shu',T.find(LABOR)).grain,-.2,'读档后读数不变');
  assert.deepEqual(round.research.shu.active,null);
});

test('AI 执掌蜀国时也不会提前立项，到点且汉中属蜀才进队列',()=>{
  const G=exposing('aiResearch','factionTechnologies');
  const start=time=>{
    const s=make('shu');s.time=time;
    // 把蜀国名下所有可研究项（含通用科技树）都记成已完成，只留下本条，AI 的选择才唯一。
    for(const t of G.factionTechnologies(s,'shu'))if(t.acquisition!=='event'&&t.id!==ID&&!s.research.shu.completed.includes(t.id))s.research.shu.completed.push(t.id);
    for(const c of s.cities)if(c.owner==='shu'){c.grain=9999;c.money=9999;}
    G.aiResearch(s,'shu');return s;
  };
  assert.equal(start(480).research.shu.active,null,'未到235年3月不给蜀国立项');
  const done=start(500);assert(done.research.shu.active,'到点后应能立项');
  assert.equal(done.research.shu.active.id,ID);
  const lost=copy(done);lost.research.shu.active=null;site(lost,'hanzhong').owner='wei';
  G.aiResearch(lost,'shu');assert.equal(lost.research.shu.active,null,'汉中失守则 AI 同样不立项');
});

console.log(`${passed} 汉中屯田 tests passed`);
