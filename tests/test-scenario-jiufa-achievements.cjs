const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js'),H=require('../src/heroes.js'),S=require('../src/scenario-jiufa.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
// 目录扩展时只更新这一处；各旧功业仍分别检查自身位置和内容。
const JIUFA_SHU_TREE_SIZE=83;

const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const calendar=(s,time)=>E.calendarDate(time,s.startYear,s.startMonth);
// 目录里的纪年触发时刻按「开局纪年 + 每100游戏秒一个月」换算，测试用同一个口径反推，不写死秒数。
const dueOf=(s,t)=>((t.trigger.year-s.startYear)*12+t.trigger.month-s.startMonth)*100;
function runTo(s,target){for(let guard=0;guard<8000&&s.time<target-1e-6;guard++)E.tick(s,.25);assert(Math.abs(s.time-target)<1e-6,`推进到${target}秒失败，实际${s.time}`);return s;}
// 退兵功业的秒数与时窗都由目录声明，测试跟着目录走，不写死数值。
const retreat=T.find('jf_zouzhongda'),RETREAT_AT=retreat.trigger.seconds,RETREAT_WINDOW=retreat.windowEffects.duration;
let passed=0;function test(name,f){f();passed++;console.log('PASS '+name);}
test('both players and observer receive exactly one Shu opening achievement and hero rewards',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player),h=s.heroes.find(h=>h.id==='s_jiangwei'),sima=s.heroes.find(h=>h.id==='sima');
    assert.deepEqual(s.research.shu.completed,['jf_chengxiang','jf_shu_fatigue','jf_shu_expedition','jf_shu_years_at_war','jf_shu_mindlow','jf_shu_laomin']);assert.deepEqual(s.research.wei.completed,['jf_wei_fatigue','jf_wei_expedition','jf_wei_years_at_war','jf_wei_beijiang']);
    assert.equal(s.research.shu.eventAt.jf_chengxiang,0);assert.equal(h.skillValleys['s_jiangwei.jiufa'],1);
    for(const key of ['command','might','intelligence','politics'])assert.equal(sima[key],H.byId.sima[key]+5);
    for(const c of s.cities.filter(c=>c.owner==='shu')){
      const supported=S.siteRules(c.id)?.hasPublicSupport!==false;
      assert.equal(c.publicSupport,supported?(c.id==='chengdu'?50:70):100,`${c.id} support`);
    }
    for(const c of s.cities.filter(c=>c.owner==='wei'))assert.equal(c.publicSupport,100,`${c.id} stays at 100`);
    const saved=copy(s);E.validate(saved);const once=copy(saved);E.validate(saved);assert.deepEqual(saved,once);
    assert.equal(saved.cities.find(c=>c.id==='chengdu').publicSupport,50,'reloading does not apply the opening drop again');
    assert.equal(saved.heroes.find(h=>h.id==='s_jiangwei').skillValleys['s_jiangwei.jiufa'],1);
  }
});
test('Shu production is multiplied by 70 percent until exactly 600 seconds; Wei is unchanged',()=>{
  const s=make('shu'),base=copy(s);base.research.shu.completed=base.research.shu.completed.filter(id=>id!=='jf_chengxiang');delete base.research.shu.eventAt;
  for(const owner of ['shu','wei']){
    const c=s.cities.find(c=>c.owner===owner&&c.id===(owner==='shu'?'chengdu':'changan')),b=E.city(base,c.id);
    c.troops=b.troops=0;c.grain=b.grain=100;
    for(const time of [0,599.999,600,1200]){
      s.time=base.time=time;
      for(const rate of [E.recruitmentRate,E.grainProduction]){assert(rate(base,b)>0);near(rate(s,c),rate(base,b)*(owner==='shu'&&time<600?.7:1));}
    }
  }
  const sima=s.heroes.find(h=>h.id==='sima');for(const k of ['command','might','intelligence','politics'])assert.equal(sima[k],H.byId.sima[k]+5);
});
test('new sorties lose 50 morale in the window; existing armies and garrisons are not reset',()=>{
  for(const time of [0,599.999,600])for(const owner of ['shu','wei']){
    const s=make(owner);s.time=time;const from=owner==='shu'?'hanzhong':'changan',to=owner==='shu'?'yangping':'mei',c=E.city(s,from);
    c.troops=2000;c.grain=1e5;c.money=1e5;c.morale=100;
    assert(E.send(s,from,to,.2));const a=s.armies.at(-1);
    assert.equal(a.morale,owner==='shu'&&time<600?50:100);assert.equal(c.morale,100);
    s.time=600;assert.equal(a.morale,owner==='shu'&&time<600?50:100);
  }
});
test('old saves with no achievement stay unchanged and malformed opening timestamps are rejected',()=>{
  const old=make('shu');old.factionTechnologyProfiles={};old.research.shu.completed=[];old.research.wei.completed=[];delete old.research.shu.eventAt;
  E.validate(old);assert.deepEqual(old.research.shu.completed,[]);
  for(const at of [undefined,1,-1,NaN]){const s=make('shu');if(at===undefined)delete s.research.shu.eventAt;else s.research.shu.eventAt.jf_chengxiang=at;assert.throws(()=>E.validate(s),/开局功业时间/);}
  const s=make('shu');s.factionTechnologyProfiles.wei='jiufaShu';assert.throws(()=>E.validate(s),/功业归属/);
});
test('catalogue preserves the poem and isolates the new tree from other scenarios',()=>{
  const t=T.find('jf_chengxiang');assert.equal(t.name,'丞相，丞相！');assert.equal(t.openingEvent.poem.split('\n').length,4);
  assert(t.openingEvent.poem.endsWith('成败功名谁复论，舍身一死至诚存。'));
  assert.equal(t.openingEvent.confirmLabel,'丞相！丞相！！！');assert(!t.description.includes('为报君恩'));
  assert.equal(t.effects.factionSupportInstant,-30);assert.deepEqual(t.effects.siteSupportInstant,{chengdu:-20});
  assert(t.description.includes('成都再额外−20')&&t.details.includes('关口与后方城市没有民心'));
  assert.equal(T.treeFor('jiufaShu','jiufa-253')[0],t);assert.equal(T.treeFor('jiufaShu','coalition-190'),null);
});
test('the retreat merit is granted to Shu only, exactly once at the catalogue delay',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player);
    assert.deepEqual(s.research.shu.completed,['jf_chengxiang','jf_shu_fatigue','jf_shu_expedition','jf_shu_years_at_war','jf_shu_mindlow','jf_shu_laomin']);assert.equal(s.research.shu.completed.includes('jf_zouzhongda'),false);
    runTo(s,RETREAT_AT-.25);assert.equal(s.research.shu.completed.includes('jf_zouzhongda'),false,'触发秒数前不授予');
    E.tick(s,.25);assert.equal(s.time,RETREAT_AT);
    assert(s.research.shu.completed.includes('jf_zouzhongda'),'蜀国功业由蜀方持有');
    assert.equal(s.research.wei.completed.includes('jf_zouzhongda'),false,'魏方不领取蜀国功业');
    assert.equal(s.research.shu.eventAt.jf_zouzhongda,RETREAT_AT);
    for(let i=0;i<80;i++)E.tick(s,.25);
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_zouzhongda').length,1,'整局只授予一次');
    assert.equal(s.research.shu.eventAt.jf_zouzhongda,RETREAT_AT,'重复 tick 不刷新窗口起点');
  }
});
test('the live window scales Wei sortie chance to 10 percent and Shu is untouched',()=>{
  const s=make('shu');for(let i=0;i<40;i++)E.tick(s,.25);
  const base=copy(s);base.research.shu.completed=['jf_chengxiang'];delete base.research.shu.eventAt.jf_zouzhongda;
  const liveWei=E.aiOffenseChance(s,'wei',E.city(s,'chengdu')),plainWei=E.aiOffenseChance(base,'wei',E.city(base,'chengdu'));
  const liveShu=E.aiOffenseChance(s,'shu',E.city(s,'changan')),plainShu=E.aiOffenseChance(base,'shu',E.city(base,'changan'));
  assert(plainWei>0&&plainShu>0);
  for(const time of [RETREAT_AT,RETREAT_AT+50,RETREAT_AT+150-.001]){
    s.time=base.time=time;
    near(E.aiOffenseChance(s,'wei',E.city(s,'chengdu')),plainWei*.1);
    near(E.aiOffenseChance(s,'shu',E.city(s,'changan')),plainShu);
  }
  for(const offset of [150,175,199.999]){s.time=base.time=RETREAT_AT+offset;near(E.aiOffenseChance(s,'wei',E.city(s,'chengdu')),plainWei*.3);near(E.aiOffenseChance(s,'shu',E.city(s,'changan')),plainShu);const restored=E.validate(copy(s));near(E.aiOffenseChance(restored,'wei',E.city(restored,'chengdu')),plainWei*.3);}
  s.time=base.time=RETREAT_AT+RETREAT_WINDOW;
  near(E.aiOffenseChance(s,'wei',E.city(s,'chengdu')),plainWei);
  near(E.aiOffenseChance(s,'shu',E.city(s,'changan')),plainShu);
  const saved=copy(s);E.validate(saved);assert.deepEqual(copy(saved),saved);
});
test('retreat stamps below the catalogue delay are rejected and old saves catch up',()=>{
  const s=make('shu');runTo(s,30);
  for(const at of [undefined,RETREAT_AT-.25,RETREAT_AT-1,-1,NaN]){const v=copy(s);if(at===undefined)delete v.research.shu.eventAt.jf_zouzhongda;else v.research.shu.eventAt.jf_zouzhongda=at;assert.throws(()=>E.validate(v),/延时功业时间/);}
  E.validate(s);assert.equal(s.research.shu.eventAt.jf_zouzhongda,RETREAT_AT,'按目录触发时刻落档');
  const old=make('shu');old.factionTechnologyProfiles={};old.research.shu.completed=[];old.research.wei.completed=[];delete old.research.shu.eventAt;
  E.validate(old);assert.equal(old.research.shu.completed.includes('jf_zouzhongda'),false);
  // 无延时功业的旧档：下一次 tick 补授，窗口从补授时刻起算，不追溯历史。
  const late=make('shu');late.time=29.75;late.research.shu.completed=[];delete late.research.shu.eventAt.jf_zouzhongda;
  E.tick(late,.25);assert.equal(late.time,30);
  assert.equal(late.research.shu.completed.filter(id=>id==='jf_zouzhongda').length,1);
  assert.equal(late.research.shu.eventAt.jf_zouzhongda,30);
});
test('retreat dialogue text lives only in the catalogue and the tree stays jiufa-only',()=>{
  const t=retreat;
  assert.equal(t.name,'死诸葛走生仲达');assert.equal(t.acquisition,'event');assert.equal(t.cost,0);assert.equal(t.moneyCost,0);
  assert.equal(t.trigger.type,'scenarioSeconds');assert(Number.isInteger(t.trigger.seconds)&&t.trigger.seconds>0);
  assert(t.conditionText.includes(`${t.trigger.seconds}秒`),'条件文案跟着目录秒数');
  assert.equal(t.windowEffects.duration,200);assert.deepEqual(t.windowEffects.enemyOffenseStages,[{until:150,multiplier:.1},{until:200,multiplier:.3}]);
  assert.equal(t.eventDialog.body.length,1);assert.equal(t.eventDialog.body[0],'杨仪按遗命反旗鸣鼓，司马懿疑有伏兵退走。');
  assert(t.eventDialog.quote.includes('吾能料生，不便料死也。'),'引文只写在目录里');
  assert.equal(t.eventDialog.quote,'后司马闻之：“吾能料生，不便料死也。”','弹窗引文按目录原文逐字显示');
  assert.equal(t.eventDialog.confirmLabel,'遵丞相遗命，退军还蜀');assert(t.eventDialog.caption.includes('退兵'));
  assert(!t.openingEvent,'退兵功业不使用全屏挽歌弹窗');
  const tree=T.treeFor('jiufaShu','jiufa-253');assert.equal(tree.length,JIUFA_SHU_TREE_SIZE);assert.equal(tree[1],t);
  assert(tree.findIndex(x=>x.id==='jf_shu_mindlow')<tree.findIndex(x=>x.id==='jf_shu_laomin')&&tree.findIndex(x=>x.id==='jf_shu_laomin')<tree.findIndex(x=>x.id==='jf_shu_shoushi'),'人心惶惶与劳民伤财先于可研究的收拾旧山河');
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(t.requires.length,0);
});
// 五丈原撤空：整数一半分两队、奇数余额归后队，起点中立或被敌军夺走都不拦截已出发车队，只有前方站点易手才损失。
const pinWuzhangyuan=w=>Object.assign(w,{troops:1000,grain:1501,money:601});
test('退兵功业达成当刻五丈原分两队撤空并改为中立据点',()=>{
  assert.equal(RETREAT_AT,8,'死诸葛走生仲达按目录在开局第8秒触发');
  for(const player of ['shu','wei',null]){
    const s=make(player),w=E.city(s,'wuzhangyuan');
    runTo(s,RETREAT_AT-.25);pinWuzhangyuan(w);
    E.tick(s,.25);assert.equal(s.time,RETREAT_AT);
    assert(s.research.shu.completed.includes('jf_zouzhongda'),'蜀方按秒数领取退兵功业');
    assert.equal(w.owner,null,'五丈原改为中立据点');assert.equal(w.governor,null,'中立据点不再挂本方内政官');
    assert(w.troops<1&&w.grain<1&&w.money<1,`弃城只应留下不足1的零头：${w.troops}/${w.grain}/${w.money}`);
    const rows=s.supplyTransports.filter(t=>t.origin==='wuzhangyuan');
    assert.equal(rows.length,2,'两支运输队同时发出');
    assert.deepEqual(rows.map(t=>t.destination).sort(),['hanzhong','yangping']);
    for(const t of rows)assert.equal(t.owner,'shu','撤离队仍归蜀方');
    const first=rows.find(t=>t.destination==='yangping'),second=rows.find(t=>t.destination==='hanzhong');
    assert.equal(first.troops,500);assert.equal(second.troops,500);
    assert.equal(first.grain,750);assert.equal(second.grain,751,'奇数粮草余额归后队');
    assert.equal(first.money,300);assert.equal(second.money,301,'奇数金钱余额归后队');
    assert(rows.every(t=>t.route[0]==='wuzhangyuan'&&t.route.includes('chian')&&t.route.includes('baozhong')),'两队都走褒斜道—赤岸—褒中一线');
    E.validate(copy(s));
    for(let i=0;i<8;i++)E.tick(s,.25);
    assert.equal(s.supplyTransports.filter(t=>t.origin==='wuzhangyuan'&&t.progress>0).length,2,'中立起点不算道路失守，第一段照常行军');
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_zouzhongda').length,1,'整局只授予一次');
  }
});
test('两支撤离队沿褒斜道抵达阳平关与汉中，货物全额入账',()=>{
  const s=make('shu'),w=E.city(s,'wuzhangyuan'),yangping=E.city(s,'yangping'),hanzhong=E.city(s,'hanzhong');
  runTo(s,RETREAT_AT-.25);pinWuzhangyuan(w);
  const before={yangping:{troops:yangping.troops,grain:yangping.grain,money:yangping.money},hanzhong:{troops:hanzhong.troops,grain:hanzhong.grain,money:hanzhong.money}};
  E.tick(s,.25);
  const ids=s.supplyTransports.filter(t=>t.origin==='wuzhangyuan').map(t=>t.id);
  assert.equal(ids.length,2);
  runTo(s,RETREAT_AT+130);
  assert.equal(s.supplyTransports.filter(t=>ids.includes(t.id)).length,0,'两队都已入账');
  for(const id of ['yangping','hanzhong']){
    const c=E.city(s,id),got=before[id];
    assert(c.troops>=got.troops+500&&c.grain>=got.grain+750&&c.money>=got.money+300,`${id}未收足撤离货物：兵${c.troops} 粮${c.grain.toFixed(1)} 钱${c.money.toFixed(1)}`);
  }
  E.validate(copy(s));
});
test('起点被敌军夺走不影响已出发车队，前方赤岸易主才按道路失守损失',()=>{
  const s=make('shu'),w=E.city(s,'wuzhangyuan');
  runTo(s,RETREAT_AT-.25);pinWuzhangyuan(w);
  E.tick(s,.25);
  const ids=s.supplyTransports.filter(t=>t.origin==='wuzhangyuan').map(t=>t.id);
  assert.equal(ids.length,2);
  E.city(s,'wuzhangyuan').owner='wei';
  for(let i=0;i<4;i++)E.tick(s,.25);
  assert.equal(s.supplyTransports.filter(t=>ids.includes(t.id)).length,2,'起点易手不拦截已上路车队');
  assert(!s.logs.some(l=>l.text.includes('运输队道路失守')),'起点易手不产生道路失守日志');
  E.city(s,'chian').owner='wei';
  for(let i=0;i<4;i++)E.tick(s,.25);
  assert.equal(s.supplyTransports.filter(t=>ids.includes(t.id)).length,0,'前方赤岸易主后运输队应损失');
  assert(s.logs.some(l=>l.text.includes('运输队道路失守')),'前方易主应留下道路失守日志');
});
// 魏延抗命：触发点锚在退兵功业的实际授予时刻，顺延秒数只由目录声明。
const weiyanTech=T.find('jf_weiyan'),WEIYAN_AT=RETREAT_AT+weiyanTech.trigger.seconds;
test('魏延抗命在退兵功业达成二十秒后只授予蜀国一次',()=>{
  assert.equal(weiyanTech.trigger.type,'afterTechSeconds');
  assert.equal(weiyanTech.trigger.tech,'jf_zouzhongda');
  assert.equal(weiyanTech.trigger.seconds,20);
  for(const player of ['shu','wei',null]){
    const s=make(player);
    runTo(s,WEIYAN_AT-.25);assert.equal(s.research.shu.completed.includes('jf_weiyan'),false,'顺延点之前不授予');
    E.tick(s,.25);assert.equal(s.time,WEIYAN_AT);
    assert(s.research.shu.completed.includes('jf_weiyan'),'蜀国功业由蜀方持有');
    assert.equal(s.research.wei.completed.includes('jf_weiyan'),false,'魏方不领取蜀国功业');
    assert.equal(s.research.shu.eventAt.jf_weiyan,WEIYAN_AT);
    for(let i=0;i<80;i++)E.tick(s,.25);
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_weiyan').length,1,'整局只授予一次');
    assert.equal(s.research.shu.eventAt.jf_weiyan,WEIYAN_AT,'重复 tick 不刷新授予时刻');
    E.validate(copy(s));
  }
});
test('魏延抗命按前置功业的实际授予时刻顺延，旧档补授不追溯',()=>{
  const s=make('shu');s.time=30;
  s.research.shu.completed.push('jf_zouzhongda');s.research.shu.eventAt.jf_zouzhongda=RETREAT_AT;
  E.validate(s);
  E.tick(s,.25);
  assert.equal(s.time,30.25);
  assert(s.research.shu.completed.includes('jf_weiyan'));
  assert.equal(s.research.shu.eventAt.jf_weiyan,30.25,'补授按实际推进时刻落档');
  assert.equal(s.heroes.find(h=>h.id==='weiyan').arrival.status,'dead');
  E.validate(copy(s));
  // 前置功业也在旧档里缺失时，先补授前置，魏延的顺延点跟着后移而不是按开局秒数硬算。
  const late=make('shu');late.time=100;late.research.shu.completed=[];delete late.research.shu.eventAt;
  E.tick(late,.25);
  assert.equal(late.research.shu.eventAt.jf_zouzhongda,100.25,'退兵功业在补授时刻落档');
  assert.equal(late.research.shu.completed.includes('jf_weiyan'),false,'顺延点跟着实际授予时刻后移');
  runTo(late,late.research.shu.eventAt.jf_zouzhongda+20);
  assert.equal(late.research.shu.eventAt.jf_weiyan,late.research.shu.eventAt.jf_zouzhongda+20);
});
test('魏延抗命的授予时刻早于前置顺延点或缺失时拒绝',()=>{
  const s=make('shu');runTo(s,WEIYAN_AT);
  const good=copy(s);E.validate(good);
  for(const at of [undefined,WEIYAN_AT-.25,-1,NaN]){
    const v=copy(good);
    if(at===undefined)delete v.research.shu.eventAt.jf_weiyan;else v.research.shu.eventAt.jf_weiyan=at;
    assert.throws(()=>E.validate(v),/延时功业时间|功业时间记录无效/);
  }
  const shifted=copy(good);shifted.research.shu.eventAt.jf_zouzhongda=RETREAT_AT+1;
  assert.throws(()=>E.validate(shifted),/延时功业时间/);
});
test('魏延抗命达成当刻魏延退出战局，褒中整三百溃散且不重复扣兵',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player),h=s.heroes.find(h=>h.id==='weiyan'),w=E.city(s,'baozhong');
    runTo(s,WEIYAN_AT-.25);w.troops=412;
    E.tick(s,.25);
    assert(s.research.shu.completed.includes('jf_weiyan'));
    assert.equal(h.owner,null);assert.equal(h.city,null);assert.equal(h.army,null);assert.equal(h.transfer,null);assert.equal(h.injuryRemaining,0);
    assert.deepEqual(h.arrival,{additionalRecruiters:[],status:'dead',year:null,month:null,city:null,availableAt:null},'名册按阵亡记录保留');
    assert.equal(w.owner,'shu');const taken=412-w.troops;
    assert(taken>299&&taken<301,`褒中驻军净减约三百，实际${taken}`);
    assert(s.logs.some(l=>l.text.includes('魏延退出战局')),'战报记录魏延离场');
    assert(s.logs.some(l=>l.text.includes('褒中溃散300兵')),'战报按整兵三百记录溃散');
    E.validate(copy(s));
    for(let i=0;i<8;i++)E.tick(s,.25);
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_weiyan').length,1,'整局只移除一次');
    assert.equal(h.owner,null);assert.equal(w.troops>0,true,'重复推进不再扣兵');
  }
});
test('褒中驻军不足三百时只扣到零，不产生负兵',()=>{
  const s=make('shu');runTo(s,WEIYAN_AT-.25);E.city(s,'baozhong').troops=120;
  E.tick(s,.25);
  assert(s.research.shu.completed.includes('jf_weiyan'),'扣不到兵也照常授予功业');
  const troops=E.city(s,'baozhong').troops;
  assert(troops>=0&&troops<1,`褒中驻军应清零，实际${troops}`);
});
test('魏延领兵或任内政官时清空槽位，副将或随行接掌且不留悬空引用',()=>{
  const ready=()=>{const s=make('shu');runTo(s,WEIYAN_AT-.25);const hz=E.city(s,'hanzhong');hz.troops=2000;hz.grain=1e6;hz.money=1e6;return s;};
  // 主将＋副将：副将接掌。
  let s=ready();assert(E.send(s,'hanzhong','yangping',.05,'weiyan',['wangping']));
  let a=s.armies.at(-1);assert.equal(a.hero,'weiyan');assert.deepEqual(a.deputies,['wangping']);
  E.tick(s,.25);
  assert.equal(a.hero,'wangping');assert.deepEqual(a.deputies,[]);
  assert.equal(s.heroes.find(h=>h.id==='wangping').army,a.id);
  assert.equal(s.heroes.find(h=>h.id==='weiyan').army,null);
  E.validate(copy(s));
  // 主将无副将、随行有将：随行接掌，运载名单随之清空。
  s=ready();assert(E.send(s,'hanzhong','yangping',.05,'weiyan'));
  a=s.armies.at(-1);
  const wp=s.heroes.find(h=>h.id==='wangping');wp.city=null;wp.army=a.id;a.cargo={grain:50,passengers:['wangping']};
  E.tick(s,.25);
  assert.equal(a.hero,'wangping');assert.deepEqual(a.deputies,[]);assert.deepEqual(a.cargo,{grain:50,passengers:[]},'随行名单已清空');
  assert.equal(s.heroes.find(h=>h.id==='wangping').army,a.id);
  E.validate(copy(s));
  // 主将无副将、无随行：军队保留但无人领军，运载粮并入军粮。
  s=ready();assert(E.send(s,'hanzhong','yangping',.05,'weiyan'));
  a=s.armies.at(-1);a.cargo={grain:50,passengers:[]};
  const grainBefore=a.grain??0;
  E.tick(s,.25);
  assert.equal(a.hero,null);assert.deepEqual(a.deputies,[]);assert.equal(a.cargo,undefined,'无人领军时随行运载并入军粮');
  assert(a.grain>=grainBefore+49,`随行粮应保留，实际${a.grain-grainBefore}`);
  E.validate(copy(s));
  // 副将：只从副将名单移除，主将不动。
  s=ready();assert(E.send(s,'hanzhong','yangping',.05,'zhangyi',['weiyan']));
  a=s.armies.at(-1);
  E.tick(s,.25);
  assert.equal(a.hero,'zhangyi');assert.deepEqual(a.deputies,[]);
  E.validate(copy(s));
  // 内政官：任命与施政来源一并解除。
  s=ready();hz=E.city(s,'hanzhong');assert(E.appointGovernor(s,'hanzhong','weiyan'));assert.equal(hz.governor,'weiyan');
  E.tick(s,.25);
  assert.equal(hz.governor,null);assert.equal(s.heroes.find(h=>h.id==='weiyan').skillGovernance,undefined);
  E.validate(copy(s));
});
test('魏延抗命的文案与效果只写在目录里，且不泄漏到别的剧本',()=>{
  const t=weiyanTech;
  assert.equal(t.name,'魏延抗命');assert.equal(t.acquisition,'event');assert.equal(t.cost,0);assert.equal(t.moneyCost,0);assert.equal(t.duration,0);
  assert.deepEqual(t.requires,['jf_zouzhongda']);assert.equal(t.trigger.once,true);
  assert.equal(t.conditionText,'死诸葛走生仲达达成后20秒自动完成');
  assert.deepEqual(t.effects.removeHeroes,['weiyan']);
  assert.deepEqual(t.effects.garrisonDelta,{city:'baozhong',amount:-300,reason:'溃散'});
  assert.equal(t.eventDialog.caption,'南谷口 · 兵变');assert.equal(t.eventDialog.confirmLabel,'魏延伏诛，传首成都');
  assert.equal(t.eventDialog.effectText,'魏延败亡，褒中兵众溃散。','弹窗摘要用简短玩家叙述');
  assert.deepEqual(t.eventDialog.body,[
    '撤军令至，魏延不服：“何以一人死废天下之事耶！”',
    '杨仪命其断后，魏延冷笑：“当为杨仪所部勒，作断后将乎！”',
    '于是抢在杨仪之前南撤，烧栈道、占南谷口，并派兵攻击杨仪大军。',
    '王平阵前斥道：“公亡，身尚未寒，汝辈何敢乃尔！”而后魏延军心瓦解，逃往汉中，途中被马岱斩杀。'
  ]);
  assert.equal(t.eventDialog.quote,undefined,'四段记事没有引文行');assert.equal(t.windowEffects,undefined,'不设时限窗口');
  assert.equal(t.description,'魏延退出蜀国战局，褒中驻军减少300。');assert(!t.openingEvent,'不使用全屏挽歌弹窗');
  const tree=T.treeFor('jiufaShu','jiufa-253');assert.equal(tree.indexOf(t),2,'紧跟在退兵功业之后的第三项');
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
});
test('巴丘与永安按开局纪年在234年11月只授予一次，梓潼按至多三百整兵外调',()=>{
  for(const player of ['shu','wei',null]){
    const s=make(player),t=T.find('jf_baqiu'),due=dueOf(s,t);
    runTo(s,due-.25);
    assert.deepEqual(calendar(s,s.time),{year:234,month:10},'授予前一场朝议仍是234年10月');
    assert.equal(s.research.shu.completed.includes('jf_baqiu'),false,'234年10月不提前授予');
    const before=E.city(s,'zitong').troops;
    E.tick(s,.25);
    assert.deepEqual(calendar(s,s.time),{year:234,month:11});
    assert(s.research.shu.completed.includes('jf_baqiu'),'蜀国功业由蜀方持有');
    assert.equal(s.research.wei.completed.includes('jf_baqiu'),false,'魏方不领取蜀国功业');
    const mark=s.logs.slice(0,6).map(l=>l.text).join('\n').match(/梓潼调出(\d+)兵驰援永安/);
    assert(mark,'战报按整数记录驰援');
    const claimed=Number(mark[1]),taken=before-E.city(s,'zitong').troops;
    // 2026-11-02 梓潼开局储量降到500后，AI执掌蜀国时可能已在11月朝议前调走部分兵力，
    // 这里按引擎口径校验「最多三百、不足三百只扣到现有整数」，不再钉死一定是满额三百。
    assert(claimed>0&&claimed<=300&&Math.abs(taken-claimed)<1.5,`战报记录${claimed}兵须与实际净减${taken.toFixed(2)}一致且不超过三百`);
    assert.equal(s.research.shu.eventAt.jf_baqiu,s.time,'授予时刻落档');
    for(let i=0;i<120;i++)E.tick(s,.25);
    assert.equal(s.research.shu.completed.filter(id=>id==='jf_baqiu').length,1,'整局只授予一次');
    assert.equal(s.research.shu.eventAt.jf_baqiu,due,'重复 tick 不刷新授予时刻');
  }
});
test('梓潼驻军不足三百时只扣到零，不产生负兵',()=>{
  const s=make('shu'),due=dueOf(s,T.find('jf_baqiu'));
  runTo(s,due-.25);E.city(s,'zitong').troops=200;
  E.tick(s,.25);
  assert(s.research.shu.completed.includes('jf_baqiu'),'扣不到兵也照常授予功业');
  const troops=E.city(s,'zitong').troops;
  assert(troops>=0&&Math.floor(troops)===0,`梓潼驻军应清零，实际${troops}`);
});
test('宗预出使吴境三十秒后归国，智力永久加五点且只发一次',()=>{
  const s=make('shu'),h=s.heroes.find(h=>h.id==='zongyu'),base=H.byId.zongyu.intelligence;
  runTo(s,dueOf(s,T.find('jf_baqiu')));
  assert.equal(h.city,null,'出使期间不占城');assert.equal(h.army,null);assert.equal(h.transfer,null);assert.equal(h.retreat,undefined);
  assert.deepEqual(h.envoy,{readyAt:s.research.shu.eventAt.jf_baqiu+30,destination:'dingjunshan',tech:'jf_baqiu'});
  assert.equal(h.intelligence,base,'未归国不发放加成');
  assert(s.logs.slice(0,4).some(l=>l.text.includes('奉命出使')&&l.text.includes('定军山')),'战报记录出使');
  const away=copy(s);E.validate(away);assert.deepEqual(copy(away),away,'出使中的存档可正常读写');
  runTo(s,h.envoy.readyAt-.25);assert.equal(h.intelligence,base,'归期未到不发放');
  E.tick(s,.25);
  assert.equal(h.envoy,undefined);assert.equal(h.city,'dingjunshan');assert.equal(h.intelligence,base+5);
  assert(s.logs.slice(0,4).some(l=>l.text.includes('出使归国')&&l.text.includes('智力永久+5')&&l.text.includes('定军山')),'战报记录归国与加成');
  for(let i=0;i<400;i++)E.tick(s,.25);
  assert.equal(h.intelligence,base+5,'此后不再重复加成');
  assert.equal(s.heroes.some(x=>x.envoy),false);
  const saved=copy(s);E.validate(saved);assert.deepEqual(copy(saved),saved);
});
test('归国落点失守时转投最近己方据点，落点未定则归入任一己方城',()=>{
  const s=make('shu'),base=H.byId.zongyu.intelligence;runTo(s,dueOf(s,T.find('jf_baqiu')));
  const h=s.heroes.find(h=>h.id==='zongyu'),ready=h.envoy.readyAt,away=copy(s);
  E.city(s,'dingjunshan').owner='wei';
  E.validate(s);
  runTo(s,ready);
  assert(h.envoy&&h.envoy.destination!=='dingjunshan','失守的落点要改投别的己方据点');
  assert.equal(h.intelligence,base,'未归国不发放加成');
  assert(s.logs.slice(0,6).some(l=>l.text.includes('归国落点失守')&&l.text.includes('转赴')));
  for(let i=0;i<4000&&h.envoy;i++)E.tick(s,.25);
  assert.equal(h.envoy,undefined);assert.equal(E.city(s,h.city).owner,'shu');
  assert.equal(h.intelligence,base+5,'改投后照常发放归国加成');
  const loose=copy(away),x=loose.heroes.find(h=>h.id==='zongyu');
  x.envoy={readyAt:loose.time+10,destination:null,tech:'jf_baqiu'};
  E.validate(loose);
  for(let i=0;i<200&&x.envoy;i++)E.tick(loose,.25);
  assert.equal(x.envoy,undefined);assert(x.city&&E.city(loose,x.city).owner==='shu','无固定落点时归入任一己方城');
  assert.equal(x.intelligence,base+5);
});
test('出使记录被篡改的存档一律拒绝',()=>{
  const s=make('shu');runTo(s,dueOf(s,T.find('jf_baqiu')));
  const good=copy(s);E.validate(good);
  const away=(g,patch)=>{const x=g.heroes.find(h=>h.id==='zongyu');x.envoy={readyAt:g.time+30,destination:'dingjunshan',tech:'jf_baqiu'};patch?.(x);};
  const tamper=[
    [g=>{g.heroes.find(h=>h.id==='zongyu').envoy.readyAt=g.time-.25;},/武将出使数据无效/],
    [g=>{g.heroes.find(h=>h.id==='zongyu').envoy.readyAt=NaN;},/武将出使数据无效/],
    [g=>{g.heroes.find(h=>h.id==='zongyu').envoy.destination='no-such-city';},/武将出使数据无效/],
    [g=>{g.heroes.find(h=>h.id==='zongyu').envoy.tech='jf_chengxiang';},/武将出使数据无效/],
    [g=>{g.heroes.find(h=>h.id==='zongyu').envoy.extra=1;},/武将出使数据无效/],
    [g=>{const x=g.heroes.find(h=>h.id==='zongyu');away(g,()=>{x.city='dingjunshan';});},/无效/],
    [g=>{const x=g.heroes.find(h=>h.id==='zongyu');away(g,()=>{x.transfer={route:['dingjunshan','zaguo'],leg:0,progress:.5};});},/无效/],
    [g=>{const x=g.heroes.find(h=>h.id==='zongyu');away(g,()=>{x.retreat={readyAt:g.time+5,destination:'dingjunshan'};});},/武将出使数据无效/],
  ];
  for(const [mutate,expected] of tamper){const v=copy(good);mutate(v);assert.throws(()=>E.validate(v),expected);}
});
test('巴丘与永安的文案与数值只写在目录里，且不泄漏到别的剧本',()=>{
  const t=T.find('jf_baqiu');
  assert.equal(t.name,'巴丘与永安');assert.equal(t.acquisition,'event');assert.equal(t.cost,0);assert.equal(t.moneyCost,0);assert.equal(t.duration,0);
  assert.equal(t.trigger.type,'scenarioCalendar');assert.equal(t.trigger.year,234);assert.equal(t.trigger.month,11);assert.equal(t.trigger.once,true);
  assert.equal(t.conditionText,'234年11月自动完成');assert.equal(t.requires.length,0);
  assert.deepEqual(t.effects.garrisonDelta,{city:'zitong',amount:-300,to:'永安'});
  assert.equal(t.effects.envoy.hero,'zongyu');assert.equal(t.effects.envoy.duration,30);assert.equal(t.effects.envoy.label,'出使吴境');
  assert.deepEqual(t.effects.envoy.attributes,{intelligence:5});
  assert.equal(t.eventDialog.body.length,3);assert(t.eventDialog.body.every(line=>typeof line==='string'&&line.length>0));
  assert(t.eventDialog.body[0].includes('巴丘增兵一万'));assert(t.eventDialog.body[1].includes('为何不先遣使'));
  assert(t.eventDialog.body[2].includes('丞相在时，吴人不敢如此。'));
  assert.equal(t.eventDialog.quote,undefined,'三段记事没有引文行');assert.equal(t.eventDialog.confirmLabel,'遣右中郎将宗预使吴');
  assert(!t.openingEvent,'不使用全屏挽歌弹窗');assert.equal(t.windowEffects,undefined,'不设时限窗口');
  const tree=T.treeFor('jiufaShu','jiufa-253');assert(tree.includes(t));assert.equal(tree.indexOf(retreat),1);assert.equal(tree.length,JIUFA_SHU_TREE_SIZE);
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
});
test('谁执国柄在234年12月授予蜀国，蒋琬政治只加一次并复用剧情目录',()=>{
  const t=T.find('jf_guobing');assert.equal(t.eventDialog.body.length,3);
  for(const player of ['shu','wei',null]){
    const s=make(player),h=s.heroes.find(h=>h.id==='jiangwan'),base=h.politics,due=dueOf(s,t);
    runTo(s,due-.25);assert(!s.research.shu.completed.includes(t.id));assert.equal(h.politics,base);
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:234,month:12});
    assert(s.research.shu.completed.includes(t.id));assert(!s.research.wei.completed.includes(t.id));assert.equal(h.politics,base+5);
    const saved=E.validate(copy(s));E.tick(saved,.25);assert.equal(saved.heroes.find(h=>h.id==='jiangwan').politics,base+5);
    assert.equal(saved.research.shu.completed.filter(id=>id===t.id).length,1);
  }
});
test('洛阳·宫室营建的文案与数值只写在魏国目录里，蜀国目录不复制',()=>{
  const t=T.find('jf_wei_palace');
  assert.equal(t.name,'洛阳·宫室营建');assert.equal(t.acquisition,'event');assert.equal(t.profile,'jiufaWei');
  assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:235,month:4,once:true});assert.equal(t.conditionText,'235年4月自动完成');
  assert.deepEqual(t.effects,{},'没有常驻数值，只开时限窗口');assert.equal(Object.isFrozen(t.effects),true);
  assert.deepEqual(t.windowEffects,{duration:300,effects:{grainSpeed:-.2,recruitSpeed:-.1}});
  const d=t.eventDialog;assert.equal(d.caption,'洛阳 · 宫室营建');assert.equal(d.confirmLabel,'宫阙虽新，仓廪未实');assert.equal(d.quote,undefined);
  assert.deepEqual(d.body,[
    '魏国的消息传到成都时，已是春日。曹叡下令大治洛阳宫室，昭阳殿、太极殿相继兴建，总章观也在营造之中。',
    '宫阙日渐壮丽，征发的百姓却误了农时。',
    '杨阜、高堂隆等人屡次进谏，担忧营建太急，劳民伤农。曹叡虽不采纳，仍宽容直言之臣；可宫中的工役，终究没有因此停下。'
  ]);
  assert(!/[0-9０-９%−＋]/.test(d.effectText),'摘要只写剧情，不放数值');
  assert(!/自动(?:达成|完成|授予)|开局\d+秒后/.test(t.description),t.description);
  assert(t.description.includes('征粮速度−20%')&&t.description.includes('征兵速度−10%')&&t.description.includes('300秒'),t.description);
  assert.equal(T.visibleMerit(t),true);assert.equal(t.meritHidden,undefined,'魏国本尊照常显示');
  assert.equal(t.openingEvent,undefined,'不用全屏挽歌窗');assert.equal(t.choice,undefined,'不择定国策');
  const wei=T.treeFor('jiufaWei','jiufa-253'),shu=T.treeFor('jiufaShu','jiufa-253');
  assert(wei.includes(t));assert.equal(t.windowEffects.againstProfile,undefined,'不对任何一家收兵，只减产');
  assert.equal(shu.some(x=>x.id===t.id),false,'蜀国目录既不复制魏国功业，也没有伴生条目');
  assert.equal(T.treeFor('jiufaWei','coalition-190'),null);assert.equal(T.treeFor('jiufaWei','yellow-184'),null);
  for(const tree of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(tree.every(x=>x.id!==t.id),'184／190 科技树不带本条');
});
test('宫室营建在235年4月只授予魏国一次，读档幂等且旧档补授不追溯',()=>{
  const t=T.find('jf_wei_palace');
  for(const player of ['shu','wei',null]){
    const s=make(player),due=dueOf(s,t);assert.equal(due,600);
    runTo(s,due-.25);assert(!s.research.wei.completed.includes(t.id),'到点前魏国不预支功业');
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:235,month:4});
    assert.equal(s.research.wei.completed.filter(id=>id===t.id).length,1,'魏国按纪年领取一次');
    assert.equal(s.research.wei.eventAt[t.id],due,'窗口起点记在授予当刻');
    assert(!s.research.shu.completed.includes(t.id),'蜀方不领取魏国功业');
    const stock=JSON.stringify(s.research);
    const saved=E.validate(copy(s));E.tick(saved,.25);
    assert.equal(saved.research.wei.completed.filter(id=>id===t.id).length,1,'重复读档不重授予');
    assert.equal(saved.research.wei.eventAt[t.id],due,'读档不刷新窗口起点');
    const old=copy(s);old.research.wei.completed=old.research.wei.completed.filter(id=>id!==t.id);delete old.research.wei.eventAt[t.id];
    E.validate(old);E.tick(old,.25);
    assert.equal(old.research.wei.completed.filter(id=>id===t.id).length,1,'旧档缺失时下一次 tick 补授一次');
    assert.equal(old.research.wei.eventAt[t.id],600.25,'补授按补上的那一刻记窗口起点，不追溯到纪年时刻');
    assert.equal(JSON.stringify(copy(saved).research),stock);
  }
});
test('宫室营建300秒窗口只压魏国征粮与征兵，税收、蜀国与到期后照旧',()=>{
  const t=T.find('jf_wei_palace'),granted=make('shu');
  runTo(granted,dueOf(granted,t));assert(granted.research.wei.completed.includes(t.id));
  const s=E.validate(copy(granted)),base=E.validate(copy(s));
  base.research.wei.completed=base.research.wei.completed.filter(id=>id!==t.id);delete base.research.wei.eventAt[t.id];
  const ids=['wei-rear','changan','chengdu'];
  for(const id of ids)for(const row of [s,base]){const c=E.city(row,id);c.troops=0;c.grain=2000;c.money=100;}
  for(const elapsed of [0,299.999,300,360]){
    s.time=base.time=600+elapsed;
    assert.equal(E.technologyBonus(s,'wei','grainSpeed'),elapsed<300?-.2:0);
    assert.equal(E.technologyBonus(s,'wei','recruitSpeed'),elapsed<300?-.1:0);
    assert.equal(E.technologyBonus(s,'wei','moneySpeed'),0,'税收不参与');
    assert.equal(E.technologyBonus(s,'shu','grainSpeed'),0,'蜀国读数不受本条影响');
    for(const id of ids)for(const [rate,multiplier] of [[E.recruitmentRate,.9],[E.grainProduction,.8],[E.moneyProduction,1]]){
      const c=E.city(s,id),b=E.city(base,id);assert(rate(base,b)>0);
      near(rate(s,c),rate(base,b)*(c.owner==='wei'&&elapsed<300?multiplier:1));
    }
  }
  const saved=E.validate(copy(s)),rng=saved.rngState;E.tick(saved,0);assert.equal(saved.rngState,rng,'功业授予与窗口本身不消耗随机数');
  assert.equal(saved.research.wei.completed.filter(id=>id===t.id).length,1);
});
test('大将军开府的文案、归属与235年4月功业改善只写在蜀国目录里',()=>{
  const t=T.find('jf_dajiangjun'),tree=T.treeFor('jiufaShu','jiufa-253');
  assert(t);assert.equal(t.name,'大将军开府');assert.equal(t.profile,'jiufaShu');assert(tree.includes(t));
  assert(tree.indexOf(t)>tree.indexOf(T.find('jf_xixiang'))&&tree.indexOf(t)<tree.indexOf(T.find('jf_shu_hanlong')),'排在235年2月国策之后、6月魏国功业承接之前');
  assert.equal(t.cost+t.moneyCost+t.duration,0);assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:235,month:4,once:true});assert.equal(t.conditionText,'235年4月自动完成');
  assert.deepEqual(t.effects,{},'由改善目标科技的当前数值实现，不另加平行效果');
  assert.deepEqual(t.improves,{jf_shu_fatigue:{attack:.1,movementSpeed:.1},jf_shu_laomin:{supportRecovery:.05,money:.1}});
  assert.equal(t.eventDialog.caption,'成都 · 大将军府');assert.equal(t.eventDialog.confirmLabel,'以公琰总领军政');
  assert.equal(t.eventDialog.effectText,'蒋琬进位大将军，整饬军政。蜀国逐步恢复生产，边境守备也得到加强。');
  assert.deepEqual(t.eventDialog.body,[
    '春雨初歇，成都街市渐渐热闹起来，半年的休整，成都已恢复些许繁荣。自五丈原撤回的将士已经归营，前线的军报仍源源不断地送进城中。',
    '诏书送到府中时，案上正摊着各郡的钱粮簿册，另一边压着汉中送来的边防急报。',
    '但核心问题只有一件：如今丞相已逝，北伐之事是否就此作罢，复兴汉室是否只是一句空谈。',
    '蒋琬看了许久地图，才将手落在汉中一带：“边备不可废，百姓亦须休养。先使仓廪有积、将士得息，往后才有余力图事。”',
    '府门外，传令的吏卒重新上马，分别向郡县与北方关隘驰去。蜀汉的朝政与军务，仍要一件一件地继续下去。'
  ]);
  assert.equal(t.eventDialog.quote,undefined);assert.equal(t.windowEffects,undefined,'长期改善、不设时限窗口');
  assert.equal(T.treeFor('jiufaWei','jiufa-253').some(x=>x.id===t.id),false);
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
});
test('大将军开府在235年4月只授予蜀国一次，并按目标科技当前数值增量恢复军政',()=>{
  const t=T.find('jf_dajiangjun'),fatigue=T.find('jf_shu_fatigue'),laomin=T.find('jf_shu_laomin');assert.equal(fatigue.improvable,true);
  for(const player of ['shu','wei',null]){
    const s=make(player),due=dueOf(s,t);assert.equal(due,600);
    runTo(s,due-.25);assert(!s.research.shu.completed.includes(t.id),'235年4月前不提前授予');
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:235,month:4});
    assert.equal(s.research.shu.completed.filter(id=>id===t.id).length,1);assert.equal(s.research.shu.eventAt[t.id],due);
    assert(!s.research.wei.completed.includes(t.id),'魏国不领取蜀国功业');
    const before=E.validate(copy(s));before.research.shu.completed=before.research.shu.completed.filter(id=>id!==t.id);delete before.research.shu.eventAt[t.id];
    for(const [key,delta] of [['attack',.1],['movementSpeed',.1],['supportRecovery',.05],['money',.1]])near(E.technologyBonus(s,'shu',key)-E.technologyBonus(before,'shu',key),delta,key);
    for(const [target,key,delta] of [[fatigue,'attack',.1],[fatigue,'movementSpeed',.1],[laomin,'supportRecovery',.05],[laomin,'money',.1]])
      near(E.technologyEffects(s,'shu',target)[key]-E.technologyEffects(before,'shu',target)[key],delta,`${target.id} ${key}按当时目标值增量改善`);
    const keep=s.rngState,saved=E.validate(copy(s));E.tick(saved,.25);
    assert.equal(saved.research.shu.completed.filter(id=>id===t.id).length,1,'读档后不重复加改善');
    assert.equal(saved.research.shu.eventAt[t.id],due);assert.equal(saved.rngState,keep,'授予及读档不引入额外随机消耗');
  }
});
test('杨仪失势的文案与改善数值只写在蜀国目录里',()=>{
  const t=T.find('jf_yangyi');
  assert.equal(t.name,'杨仪失势');assert.equal(t.acquisition,'event');assert.equal(T.treeFor('jiufaShu','jiufa-253').includes(t),true);
  const shuTree=T.treeFor('jiufaShu','jiufa-253');
  assert.equal(shuTree.indexOf(t),shuTree.indexOf(T.find('jf_guobing'))+1,'按纪年接在「谁执国柄？」之后');
  assert.equal(shuTree.indexOf(T.find('jf_xixiang')),shuTree.indexOf(t)+1,'「西向之议」仍紧随其后');
  assert.equal(t.cost+t.moneyCost+t.duration,0,'不消耗粮钱、不占研究队列');assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:235,month:1,once:true});
  assert.equal(t.conditionText,'235年1月自动完成');
  assert.deepEqual(t.effects,{},'不写常驻数值，改善走 improves 通道');assert.equal(Object.isFrozen(t.effects),true);
  assert.deepEqual(t.improves,{jf_shu_mindlow:{supportRecovery:.2}});
  assert.equal(t.windowEffects,undefined,'长期有效，不设时限窗口');
  const d=t.eventDialog;assert.equal(d.caption,'成都 · 朝堂');assert.equal(d.confirmLabel,'遣杨仪往汉嘉');assert.equal(d.quote,undefined);
  assert.deepEqual(d.body,[
    '北伐诸军归来后，成都的朝堂渐渐恢复了往日的秩序。',
    '杨仪自恃筹划退军有功，又曾在丞相府中掌管军务多年，本以为诸事当由自己主持。可诏命下来，蒋琬总领国事，他却只得了中军师的官职，既无兵马，也无实权。',
    '杨仪心中不平，怨言渐多，朝中同僚听闻后纷纷避让。消息传入宫中，后主遂下诏，将杨仪废为庶人，迁往汉嘉郡。',
    '城门外，送行的人寥寥无几。曾经一同北上的旧臣各自散去，丞相府的纷争，至此似乎终于有了一个结果。'
  ]);
  assert(!/[0-9０-９%−＋]/.test(d.effectText),'摘要只写剧情，不放数值');
  assert(!/自动(?:达成|完成|授予)|开局\d+秒后/.test(t.description),t.description);
  assert(t.description.includes('−50%降至−30%')&&t.description.includes('−10%'),t.description);
  assert.equal(T.visibleMerit(t),true);assert.equal(t.meritHidden,undefined,'蜀国本尊照常列名');
  assert.equal(t.openingEvent,undefined,'不用全屏挽歌窗');assert.equal(t.choice,undefined,'不择定国策');
  assert.equal(T.treeFor('jiufaWei','jiufa-253').some(x=>x.id===t.id),false,'魏国目录不复制蜀国功业');
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
  for(const tree of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(tree.every(x=>x.id!==t.id),'184／190 科技树不带本条');
});
test('杨仪失势在235年1月只授予蜀国一次，读档幂等且旧档补授不追溯',()=>{
  const t=T.find('jf_yangyi');
  for(const player of ['shu','wei',null]){
    const s=make(player),due=dueOf(s,t);assert.equal(due,300,'开局234年10月，每100游戏秒一个月');
    runTo(s,due-.25);assert(!s.research.shu.completed.includes(t.id),'到点前蜀国不预支功业');
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:235,month:1});
    assert.equal(s.research.shu.completed.filter(id=>id===t.id).length,1,'蜀国按纪年领取一次');
    assert.equal(s.research.shu.eventAt[t.id],due,'定时功业记下授予锚点');
    assert(!s.research.wei.completed.includes(t.id),'魏方不领取蜀国功业');
    const stock=JSON.stringify(s.research);
    const saved=E.validate(copy(s));E.tick(saved,.25);
    assert.equal(saved.research.shu.completed.filter(id=>id===t.id).length,1,'重复读档不重授予');
    assert.equal(saved.research.shu.eventAt[t.id],due,'读档不刷新授予锚点');
    const old=copy(s);old.research.shu.completed=old.research.shu.completed.filter(id=>id!==t.id);delete old.research.shu.eventAt[t.id];
    E.validate(old);E.tick(old,.25);
    assert.equal(old.research.shu.completed.filter(id=>id===t.id).length,1,'旧档缺失时下一次 tick 补授一次');
    assert.equal(old.research.shu.eventAt[t.id],300.25,'补授按补上的那一刻记锚点，不追溯到纪年时刻');
    assert.equal(JSON.stringify(copy(saved).research),stock);
  }
});
test('杨仪失势把人心惶惶自身减轻20个百分点，其余读数一律不动',()=>{
  const t=T.find('jf_yangyi'),MINDLOW='jf_shu_mindlow';
  const s=make('shu');runTo(s,dueOf(s,t));assert(s.research.shu.completed.includes(t.id));
  const granted=E.validate(copy(s)),before=E.validate(copy(s));
  before.research.shu.completed=before.research.shu.completed.filter(id=>id!==t.id);delete before.research.shu.eventAt[t.id];
  near(E.technologyEffects(before,'shu',T.find(MINDLOW)).supportRecovery,-.5,'未领本条时人心惶惶仍是−50%');
  near(E.technologyEffects(granted,'shu',T.find(MINDLOW)).supportRecovery,-.3,'本条改的是人心惶惶自身');
  near(E.technologyEffects(before,'shu',T.find('jf_shu_laomin')).supportRecovery,-.3,'劳民伤财不受本条影响');
  near(E.technologyBonus(before,'shu','supportRecovery'),-.8,'达成前蜀国合计−80%');
  near(E.technologyBonus(granted,'shu','supportRecovery'),-.6,'达成后合计−60%');
  near(E.technologyBonus(granted,'shu','support'),E.technologyBonus(before,'shu','support'),'另一条民心键不被本条改动');
  const inert=E.validate(copy(s));inert.research.shu.completed=inert.research.shu.completed.filter(id=>id!==MINDLOW);
  near(E.technologyBonus(inert,'shu','supportRecovery'),-.3,'人心惶惶未完成时本条不贡献任何数值');
  const factor=(1+E.technologyBonus(granted,'shu','support')-.6)/(1+E.technologyBonus(before,'shu','support')-.8);
  const targets=granted.cities.filter(c=>c.owner==='shu').slice(0,3);assert(targets.length>=2,'蜀国要有能恢复民心的据点');
  for(const a of targets){
    const b=E.city(before,a.id);a.publicSupport=b.publicSupport=50;a.durability=a.maxDurability;b.durability=b.maxDurability;
    const plain=E.publicSupportRate(before,b);assert(plain>0,`${a.id} 和平期民心本就在恢复`);
    near(E.publicSupportRate(granted,a),plain*factor,`${a.id} 民心恢复按减轻后的合计结算`);
    for(const [fn,key] of [[E.recruitmentRate,'征兵'],[E.grainProduction,'征粮'],[E.moneyProduction,'税收']])
      near(fn(granted,a),fn(before,b),`${a.id} ${key}不受本条影响`);
  }
  const weiCity=before.cities.find(c=>c.owner==='wei');
  weiCity.publicSupport=E.city(granted,weiCity.id).publicSupport=50;
  near(E.publicSupportRate(granted,E.city(granted,weiCity.id)),E.publicSupportRate(before,weiCity),'魏方民心恢复不受蜀国功业影响');
  near(E.technologyBonus(granted,'wei','supportRecovery'),0,'魏国不领这一条');
  runTo(granted,500);assert(!granted.research.shu.completed.includes('jf_shu_hanlong'),'235年6月的蜀方承接还没到点');
  near(E.technologyBonus(granted,'shu','supportRecovery'),-.6,'500秒仍按−60%结算，长期有效不回退');
  const keep=granted.rngState;E.tick(granted,0);assert.equal(granted.rngState,keep,'本条自身不消耗随机数');
});
test('汉中议粮按235年10月触发、失守等待收复，并只允许蜀国选择一次',()=>{
  const t=T.find('jf_hanzhong_grain'),tree=T.treeFor('jiufaShu','jiufa-253');
  assert(t&&tree.includes(t));assert.equal(tree.length,JIUFA_SHU_TREE_SIZE);assert.equal(t.name,'汉中议粮');
  assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:235,month:10,once:true,requiresOwnedSite:'hanzhong'});
  assert.equal(t.conditionText,'235年10月自动触发，须控制汉中');assert.equal(t.eventDialog.caption,'汉中 · 都督府');
  assert.equal(t.eventDialog.body.length,5);assert.equal(t.choice.autoChoice,'farming');
  const [north,farm]=t.choice.options;assert.equal(north.label,'拨粮北运，筹备远征');assert.equal(farm.label,'留粮劝农，休养百姓');
  assert.deepEqual(north.effects.resourceCost,{city:'hanzhong',grain:800,money:300});
  assert.deepEqual(north.effects.improves,{jf_shu_expedition:{sortieGrainReduction:.3}});
  assert.deepEqual(farm.effects.improves,{jf_shu_laomin:{grain:.1}});
  for(const player of ['shu','wei',null]){
    const s=make(player),due=dueOf(s,t);assert.equal(due,1200,'235年10月距234年10月十二个月');
    s.cities.find(c=>c.id==='hanzhong').owner='wei';s.time=due;E.tick(s,0);
    assert(!s.research.shu.completed.includes(t.id),'汉中失守时不触发或错过');
    s.cities.find(c=>c.id==='hanzhong').owner='shu';E.tick(s,0);
    assert(s.research.shu.completed.includes(t.id),'收复汉中后立即补触发');assert.equal(s.research.shu.eventAt[t.id],due);
    assert(!s.research.wei.completed.includes(t.id),'功业只归蜀国');
    if(player!=='shu')assert.equal(s.research.shu.eventChoices[t.id],'farming','AI／旁观依目录自动选择不扣资源的劝农');
  }
});
test('汉中议粮北运选项校验汉中本地粮钱、扣款一次并改善远征',()=>{
  const t=T.find('jf_hanzhong_grain'),s=make('shu');s.time=dueOf(s,t);E.tick(s,0);
  const h=E.city(s,'hanzhong');h.grain=799;h.money=300;
  const before=E.technologyEffects(s,'shu',T.find('jf_shu_expedition')).sortieGrainReduction;
  const blocked=E.chooseEventOption(s,'shu',t.id,'expedition');assert.equal(blocked.ok,false);assert.match(blocked.reason,/粮不足/);
  assert.equal(h.grain,799);assert.equal(h.money,300);assert.equal(s.research.shu.eventChoices?.[t.id],undefined);
  h.grain=800;h.money=299;
  const noMoney=E.chooseEventOption(s,'shu',t.id,'expedition');assert.equal(noMoney.ok,false);assert.match(noMoney.reason,/钱不足/);
  assert.equal(h.grain,800);assert.equal(h.money,299,'任一不足时不得部分扣款');
  h.money=300;const selected=E.chooseEventOption(s,'shu',t.id,'expedition');assert.equal(selected.ok,true);
  assert.equal(h.grain,0);assert.equal(h.money,0);assert.equal(s.research.shu.eventChoices[t.id],'expedition');
  near(E.technologyEffects(s,'shu',T.find('jf_shu_expedition')).sortieGrainReduction-before,.3,'远征粮耗惩罚减轻30个百分点');
  assert.equal(E.chooseEventOption(s,'shu',t.id,'expedition').ok,false,'不可重复选择和扣款');
});
test('汉中议粮劝农不花钱并把劳民伤财征粮惩罚减轻10个百分点',()=>{
  const t=T.find('jf_hanzhong_grain'),s=make('shu');s.time=dueOf(s,t);E.tick(s,0);
  const h=E.city(s,'hanzhong'),grain=h.grain,money=h.money,before=E.technologyEffects(s,'shu',T.find('jf_shu_laomin')).grain;
  assert.equal(E.chooseEventOption(s,'shu',t.id,'farming').ok,true);
  assert.equal(h.grain,grain);assert.equal(h.money,money);
  near(E.technologyEffects(s,'shu',T.find('jf_shu_laomin')).grain-before,.1,'征粮惩罚减轻10个百分点');
  const saved=E.validate(copy(s));E.tick(saved,0);
  assert.equal(saved.research.shu.eventChoices[t.id],'farming','择定读档保持幂等');
  assert.equal(E.chooseEventOption(saved,'shu',t.id,'expedition').ok,false,'读档后不能换选项');
});
test('后主观汶的文案、门控改善与择定引用只写在蜀国目录里',()=>{
  const t=T.find('jf_guanwen'),tree=T.treeFor('jiufaShu','jiufa-253'),diji=T.find('jf_diji_migration');
  assert(t&&tree.includes(t));assert.equal(t.name,'后主观汶');assert.equal(t.acquisition,'event');assert.equal(t.profile,'jiufaShu');
  assert.equal(tree.indexOf(t),tree.indexOf(diji)+1,'按纪年接在236年3月的氐民入蜀之后');
  assert.equal(t.cost+t.moneyCost+t.duration,0,'不消耗粮钱、不占研究队列');assert.deepEqual(t.requires,[]);
  assert.deepEqual(t.trigger,{type:'scenarioCalendar',year:236,month:5,once:true});assert.equal(t.conditionText,'236年5月自动完成');
  assert.deepEqual(t.effects,{},'本条不写常驻效果');assert.equal(Object.isFrozen(t.effects),true);
  assert.deepEqual(t.improves,{jf_shu_laomin:{grain:.05,supportRecovery:.05}});
  assert.deepEqual(t.improvesIfChosen,{tech:'jf_hanzhong_grain',option:'farming',improves:{jf_shu_laomin:{grain:.05}}});
  const gated=T.find('jf_hanzhong_grain');assert(gated.choice.options.some(o=>o.id==='farming'),'门控指向的汉中议粮确有「留粮劝农」这一项');
  assert.equal(t.windowEffects,undefined,'长期改善、不设时限窗口');assert.equal(t.improvable,undefined);
  const d=t.eventDialog;assert.equal(d.caption,'湔县 · 观阪');assert.equal(d.confirmLabel,'传令各郡，勿误农时');assert.equal(d.quote,undefined);
  assert.deepEqual(d.body,[
    '春日初晴，后主离开成都，往湔县而来。车驾沿山路缓行，越过村舍田畴，抵达观阪时，随行的官员已能听见山下的水声。',
    '刘禅登上高处，向远处望去。汶水穿山而下，水流湍急；两岸已有百姓在田间忙碌，点点人影散在新翻的土地上。',
    '随行官员说，入春以来，各郡正忙着分发粮种、修整沟渠。此前从武都迁入的百姓也渐渐安顿下来，有人领到了田地，有人仍在等待官府安排。',
    '刘禅看了许久，问道：“今年春耕，粮种可还够用？”',
    '官员答道，各郡都已尽力筹措，只是连年用兵之后，府库与百姓家中都不算宽裕，仍须仔细调拨。',
    '刘禅命随行官员将沿途所见记下，交由朝中商议。山下水声依旧，田间的人们弯下身去，将粮种一粒粒撒进土里。'
  ]);
  assert.equal(/[0-9０-９%−＋]/.test(d.effectText),false,'效果文字只写剧情，不带数值');
  assert.equal(d.effectText,'后主观汶而归，命官员留意各郡春耕。随着田地渐复，蜀中粮食生产将有所恢复。');
  assert(/减轻5个百分点/.test(t.description)&&/10个百分点/.test(t.description),'描述里给出两种门控下的口径');
  assert.equal(T.visibleMerit(t),true);assert.equal(t.meritHidden,undefined);assert.equal(t.choice,undefined,'本条不要求玩家择定');
  assert.equal(T.treeFor('jiufaWei','jiufa-253').some(x=>x.id===t.id),false,'魏国目录不复制');
  assert.equal(T.treeFor('jiufaShu','coalition-190'),null);assert.equal(T.treeFor('jiufaShu','yellow-184'),null);
  for(const other of [...Object.values(T.factionTrees),...Object.values(T.factionTrees190)])assert(other.every(x=>x.id!==t.id),'184／190 科技树不带本条');
});
test('后主观汶在236年5月只授予蜀国一次，读档幂等且旧档补授不追溯',()=>{
  const t=T.find('jf_guanwen');
  for(const player of ['shu','wei',null]){
    const s=make(player),due=dueOf(s,t);assert.equal(due,1900,'开局234年10月，每100游戏秒一个月');
    runTo(s,due-.25);assert(!s.research.shu.completed.includes(t.id),'到点前蜀国不预支功业');
    E.tick(s,.25);assert.deepEqual(calendar(s,s.time),{year:236,month:5});
    assert.equal(s.research.shu.completed.filter(id=>id===t.id).length,1,'蜀国按纪年领取一次');
    assert.equal(s.research.shu.eventAt[t.id],due,'定时功业记下授予锚点');
    assert(!s.research.wei.completed.includes(t.id),'魏方不领取蜀国功业');
    const stock=JSON.stringify(s.research);
    const saved=E.validate(copy(s));E.tick(saved,.25);
    assert.equal(saved.research.shu.completed.filter(id=>id===t.id).length,1,'重复读档不重授予');
    assert.equal(saved.research.shu.eventAt[t.id],due,'读档不刷新授予锚点');
    assert.equal(JSON.stringify(copy(saved).research),stock,'研究账本一字不动');
    const old=copy(s);old.research.shu.completed=old.research.shu.completed.filter(id=>id!==t.id);delete old.research.shu.eventAt[t.id];
    E.validate(old);E.tick(old,.25);
    assert.equal(old.research.shu.completed.filter(id=>id===t.id).length,1,'旧档缺失时下一次 tick 补授一次');
    assert.equal(old.research.shu.eventAt[t.id],1900.25,'补授按补上的那一刻记锚点，不追溯到纪年时刻');
    const keep=s.rngState;E.tick(s,0);assert.equal(s.rngState,keep,'功业结算不引入额外随机消耗');
  }
});
test('后主观汶把劳民伤财的征粮与民心恢复各减轻5个百分点，择劝农时征粮再多减5个百分点',()=>{
  const t=T.find('jf_guanwen'),laomin=T.find('jf_shu_laomin'),hz=T.find('jf_hanzhong_grain'),mindlow=T.find('jf_shu_mindlow');
  const build=configure=>{const s=make('shu');s.time=dueOf(s,t);E.tick(s,0);assert(s.research.shu.completed.includes(t.id),'236年5月按纪年达成');configure&&configure(s);return s;};
  const value=s=>E.technologyEffects(s,'shu',laomin);
  const unchosen=build(),stripped=build(s=>{s.research.shu.completed=s.research.shu.completed.filter(id=>id!==t.id);delete s.research.shu.eventAt[t.id];});
  // 蜀国玩家未择定汉中议粮时，本条只走常驻的那份改善。开局至今的改善只有大将军开府的民心+0.05与氐民入蜀的税收+0.05，
  // 所以征粮现值由−25%变为−20%、民心恢复由−25%变为−20%，都是加在当时已改善的读数上。
  near(value(stripped).grain,-.25,'未领本条时征粮仍是−25%');near(value(stripped).supportRecovery,-.25,'民心恢复已是−25%（大将军开府那一份已在里面）');
  near(value(unchosen).grain,-.2,'本条把征粮再减轻5个百分点');near(value(unchosen).supportRecovery,-.2,'民心恢复同样减轻5个百分点');
  near(value(unchosen).money,value(stripped).money,'税收归氐民入蜀与大将军开府管，本条不动');
  const farming=build(s=>assert(E.chooseEventOption(s,'shu',hz.id,'farming').ok)),expedition=build(s=>{const h=E.city(s,'hanzhong');h.grain=Math.max(h.grain,900);h.money=Math.max(h.money,400);assert(E.chooseEventOption(s,'shu',hz.id,'expedition').ok,'北运选项要按汉中本地粮钱校验');});
  near(value(farming).grain,-.05,'劝农的10个百分点与本条的5＋5个百分点相加');
  near(value(expedition).grain,-.2,'择北运时门控不生效');
  near(value(farming).supportRecovery,-.2,'民心恢复不看择定');
  // 门控必须有本条自身参与：只择劝农、把本条摘掉，读数回到劝农单独的10个百分点。
  const gateAlone=build(s=>{E.chooseEventOption(s,'shu',hz.id,'farming');s.research.shu.completed=s.research.shu.completed.filter(id=>id!==t.id);delete s.research.shu.eventAt[t.id];});
  near(value(gateAlone).grain,-.15,'本条未达成时那份额外5个百分点也不生效');
  // 目标现值被别的功业继续改动时，本条仍按同一条通道加减，不写死结果。
  const shifted=build(s=>{s.research.shu.completed=[...s.research.shu.completed,'jf_shu_shoushi','jf_shu_frontworks'];});
  const shiftedBase=E.validate(copy(shifted));shiftedBase.research.shu.completed=shiftedBase.research.shu.completed.filter(id=>id!==t.id);delete shiftedBase.research.shu.eventAt[t.id];
  near(value(shifted).grain-value(shiftedBase).grain,.05,'收拾旧山河与前线修筑都在场时本条仍是+0.05');
  near(value(shifted).supportRecovery-value(shiftedBase).supportRecovery,.05,'民心恢复同理');
  const shiftedFarming=build(s=>{s.research.shu.completed=[...s.research.shu.completed,'jf_shu_shoushi','jf_shu_frontworks'];E.chooseEventOption(s,'shu',hz.id,'farming');});
  near(value(shiftedFarming).grain,-.25+.1+.1-.1+.05+.05,'全部改善按同键相加');
  // 汇总层与其余读数：只有征粮与民心恢复这两条键变化，其它一律不动。
  near(E.technologyBonus(unchosen,'shu','grain')-E.technologyBonus(stripped,'shu','grain'),.05,'蜀国征粮汇总修正差5个百分点');
  near(E.technologyBonus(farming,'shu','grain')-E.technologyBonus(stripped,'shu','grain'),.2,'择劝农时汇总差10个百分点');
  near(E.technologyBonus(unchosen,'shu','supportRecovery')-E.technologyBonus(stripped,'shu','supportRecovery'),.05,'民心恢复汇总差5个百分点');
  near(E.technologyBonus(unchosen,'shu','money'),E.technologyBonus(stripped,'shu','money'),'税收汇总不动');
  near(E.technologyBonus(unchosen,'shu','support'),E.technologyBonus(stripped,'shu','support'),'另一条民心键不动');
  near(E.technologyEffects(unchosen,'shu',mindlow).supportRecovery,E.technologyEffects(stripped,'shu',mindlow).supportRecovery,'人心惶惶自身不受本条影响');
  near(E.technologyBonus(unchosen,'wei','grain'),E.technologyBonus(stripped,'wei','grain'),'魏国征粮读数不受蜀国功业影响');
  const srAfter=E.technologyBonus(unchosen,'shu','supportRecovery'),srBefore=E.technologyBonus(stripped,'shu','supportRecovery');
  const factor=(1+E.technologyBonus(unchosen,'shu','support')+srAfter)/(1+E.technologyBonus(stripped,'shu','support')+srBefore);
  const grainFactor=(1+E.technologyBonus(unchosen,'shu','grain'))/(1+E.technologyBonus(stripped,'shu','grain'));
  const targets=unchosen.cities.filter(c=>c.owner==='shu').slice(0,3);assert(targets.length>=2,'蜀国要有能恢复民心的据点');
  for(const a of targets){
    const b=E.city(stripped,a.id);a.publicSupport=b.publicSupport=50;a.durability=a.maxDurability;b.durability=b.maxDurability;
    const plain=E.publicSupportRate(stripped,b);assert(plain>0,`${a.id} 和平期民心本就在恢复`);
    near(E.publicSupportRate(unchosen,a),plain*factor,`${a.id} 民心恢复按减轻后的合计结算`);
    near(E.grainProduction(unchosen,a),E.grainProduction(stripped,b)*grainFactor,`${a.id} 征粮按减轻后的合计结算`);
    near(E.recruitmentRate(unchosen,a),E.recruitmentRate(stripped,b),`${a.id} 征兵不受本条影响`);
    near(E.moneyProduction(unchosen,a),E.moneyProduction(stripped,b),`${a.id} 税收不受本条影响`);
  }
  const saved=E.validate(copy(farming));const again=E.validate(copy(saved));
  near(E.technologyEffects(again,'shu',laomin).grain,-.05,'重复读档不重复减轻，也不丢门控');
  assert.equal(JSON.stringify(copy(again).research),JSON.stringify(copy(saved).research));
});
test('蒋琬驻汉中到期等待两项归属，授予一次且读档不重复',()=>{
  const t=T.find('jf_jiangwan_hanzhong');
  assert.equal(t.eventDialog.caption,'汉中 · 大将军府');
  assert.equal(t.eventDialog.confirmLabel,'驻守汉中，整顿军务');
  assert.equal(t.eventDialog.body.length,4);
  for(const player of ['shu','wei',null]){
    const s=make(player),h=E.city(s,'hanzhong'),j=s.heroes.find(h=>h.id==='jiangwan'),due=dueOf(s,t);
    assert.equal(due,2900);s.time=due-.25;E.tick(s,0);assert(!s.research.shu.completed.includes(t.id));
    h.owner='wei';s.time=due;E.tick(s,0);assert(!s.research.shu.completed.includes(t.id));
    h.owner='shu';j.owner='wei';E.tick(s,0);assert(!s.research.shu.completed.includes(t.id));
    j.owner='shu';h.publicSupport=95;const rng=s.rngState;E.tick(s,0);
    assert.equal(h.publicSupport,100);assert.equal(s.rngState,rng);
    assert.equal(s.research.shu.eventAt[t.id],due);assert(!s.research.wei.completed.includes(t.id));
    h.publicSupport=50;const saved=E.validate(copy(s));E.tick(saved,0);E.validate(saved);
    assert.equal(E.city(saved,'hanzhong').publicSupport,50);assert.equal(saved.research.shu.completed.filter(id=>id===t.id).length,1);
    const old=copy(saved);old.research.shu.completed=old.research.shu.completed.filter(id=>id!==t.id);delete old.research.shu.eventAt[t.id];
    E.validate(old);E.tick(old,0);assert.equal(E.city(old,'hanzhong').publicSupport,60,'旧档满足条件时补授一次');
  }
});
test('蒋琬驻汉中仅改善蜀国征粮和汉中城防，失守停用、收复恢复',()=>{
  const t=T.find('jf_jiangwan_hanzhong'),s=make('shu');s.time=dueOf(s,t);E.tick(s,0);
  const base=copy(s);base.research.shu.completed=base.research.shu.completed.filter(id=>id!==t.id);delete base.research.shu.eventAt[t.id];
  const h=E.city(s,'hanzhong'),b=E.city(base,'hanzhong');
  near(E.technologyEffects(s,'shu',T.find('jf_shu_laomin')).grain-E.technologyEffects(base,'shu',T.find('jf_shu_laomin')).grain,.05);
  near(E.cityMaxDurability(h,s)-E.cityMaxDurability(b,base),10);near(E.wallRepairRate(s,h),E.wallRepairRate(base,b)*1.1);
  near(h.durability,b.durability);assert.equal(h.maxDurability,b.maxDurability,'基础上限不改写');
  for(const c of s.cities.filter(c=>c.id!=='hanzhong')){
    const plain=E.city(base,c.id);near(E.cityMaxDurability(c,s),E.cityMaxDurability(plain,base));near(E.wallRepairRate(s,c),E.wallRepairRate(base,plain));
  }
  h.owner=b.owner='wei';near(E.cityMaxDurability(h,s),E.cityMaxDurability(b,base));near(E.wallRepairRate(s,h),E.wallRepairRate(base,b));
  h.owner=b.owner='shu';near(E.cityMaxDurability(h,s)-E.cityMaxDurability(b,base),10);
  const saved=E.validate(copy(s));E.city(saved,'hanzhong').durability=E.cityMaxDurability(E.city(saved,'hanzhong'),saved);E.validate(saved);
  near(E.cityMaxDurability(E.city(saved,'hanzhong'),saved),b.maxDurability+10);
});
test('all jiufa narrative popup effect descriptions omit automatic completion prompts',()=>{
  for(const t of T.factionTreesJiufa.jiufaShu.filter(t=>t.eventDialog)){
    assert(!/自动(?:达成|完成|授予)|开局\d+秒后/.test(t.description),t.id);
    assert(t.conditionText,'功业栏保留独立条件');
  }
});
console.log(`${passed} jiufa achievement tests passed`);
