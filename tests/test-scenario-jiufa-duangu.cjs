const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');

const merit=T.find('jf_duangu_loss'),fatigue=T.find('jf_shu_fatigue');
const windowStart=9900,windowEnd=11100;
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function battle(time=windowStart,wins=0,route=['qishan','shiying']){
  const s=make('shu');s.time=time;E.tick(s,0);
  const h=s.heroes.find(h=>h.id==='s_jiangwei'),from=E.city(s,h.city);
  const to=s.cities.find(c=>c.id!==from.id&&c.owner==='shu'&&E.linked(from.id,c.id,s));
  assert(to);from.troops=5000;from.grain=100000;from.money=100000;
  assert(E.send(s,from.id,to.id,.1,h.id));
  const a=s.armies.at(-1);a.from=route[0];a.to=route[1];a.progress=.5;a.troops=1;a.duanguWins=wins;
  const b=copy(a);b.id='a999999';b.owner='wei';b.hero=null;b.deputies=[];b.from=route[1];b.to=route[0];b.troops=1000;delete b.duanguWins;
  s.armies.push(b);return {s,a,b};
}

assert.equal(merit.name,'段谷之失');assert.equal(merit.eventDialog.caption,'汉中 · 军中');
assert.equal(merit.eventDialog.confirmLabel,'收拢余部，上表请罪');
assert.equal(merit.eventDialog.body.length,7);
assert.equal(merit.eventDialog.effectText,'蜀军在陇右失利，将士离散，朝野震动。姜维收拢余部，上表承担战败之责。');
assert.deepEqual(merit.improves,{jf_shu_fatigue:{attack:-.05}});
assert.equal(merit.effects.factionSupportInstant,-10);
const first=battle(),before=E.technologyEffects(first.s,'shu',fatigue).attack;
const city=E.city(first.s,'chengdu');let support=city.publicSupport;
for(let i=0;i<30&&first.a.troops>0;i++){support=city.publicSupport;E.tick(first.s,1);}
assert(first.s.research.shu.completed.includes(merit.id));
near(E.technologyEffects(first.s,'shu',fatigue).attack,before-.05);
assert(city.publicSupport<support-9&&city.publicSupport>=support-10,'触发当轮民心下降10点，随后按正常规则微量恢复');
E.validate(copy(first.s));
const early=copy(first.s);early.research.shu.eventAt[merit.id]=windowStart-1;
assert.throws(()=>E.validate(early),/段谷功业时间无效/);
const missing=copy(first.s);delete missing.research.shu.eventAt[merit.id];
assert.throws(()=>E.validate(missing),/段谷功业时间无效/);
for(const [label,opts] of [['two wins',{wins:2}],['before January',{time:windowStart-100}],['after December',{time:windowEnd}],['outside Longyou',{route:['hanzhong','baozhong']}],['old army without record',{}],['victory protection',{time:windowStart+50,protectedAt:windowStart}]]){
  const {s,a}=battle(opts.time??windowStart,opts.wins??0,opts.route??['qishan','shiying']);
  if(label==='old army without record')delete a.duanguWins;
  if(opts.protectedAt!==undefined){s.research.shu.completed.push('jf_shu_longyou_victory');(s.research.shu.eventAt??={}).jf_shu_longyou_victory=opts.protectedAt;}
  for(let i=0;i<30&&a.troops>0;i++)E.tick(s,1);
  assert.equal(a.troops,0,label+' must actually rout');
  assert(!s.research.shu.completed.includes(merit.id),label);
}
for(const recordedAt of [11100,12300,18300,23100,24300,25500]){
  const s=make('shu');s.time=recordedAt;E.tick(s,0);
  s.research.shu.completed.push(merit.id);
  s.research.shu.eventAt[merit.id]=recordedAt;
  assert.equal(E.validate(s).research.shu.eventAt[merit.id],recordedAt,'保留旧版完成日期');
}
const expired=battle(windowStart+120);expired.s.research.shu.completed.push('jf_shu_longyou_victory');
(expired.s.research.shu.eventAt??={}).jf_shu_longyou_victory=windowStart;
for(let i=0;i<30&&expired.a.troops>0;i++)E.tick(expired.s,1);
assert(expired.s.research.shu.completed.includes(merit.id),'得捷保护满100秒后恢复段谷触发');
const wins=battle();wins.a.troops=1000;wins.b.troops=1;
const second=copy(wins.b);second.id='a999998';wins.s.armies.push(second);
for(let i=0;i<30&&wins.a.duanguWins<2;i++)E.tick(wins.s,1);
assert.equal(wins.a.duanguWins,2,'同次出征击溃的魏军按败队逐一累计');
assert(wins.s.research.shu.completed.includes('jf_shu_longyou_victory'),'同次出征击败两队仍授予陇右得捷');
assert(!wins.s.research.shu.completed.includes(merit.id));
console.log('PASS 段谷之失：败北、两队豁免、月份边界、地区、旧档计数与得捷保护');
