const assert=require('node:assert/strict'),E=require('../src/engine.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const id='jf_wei_taifu_illness',war='jf_wei_caoshuang_shu';
function setup(){const s=make('shu');s.time=5900;E.tick(s,0);return s;}
function grant(s){s.time=6000;E.tick(s,0);return s.research.wei.completed.includes(id);}
const s=setup(),h=s.heroes.find(h=>h.id==='sima'),before=h.jiufaRen,stats=E.heroEffectiveStats(h);assert(!s.research.wei.completed.includes(id));assert(grant(s));assert.equal(h.jiufaRen,before+1);const noMerit=copy(s);noMerit.research.wei.completed=noMerit.research.wei.completed.filter(x=>x!==id);for(const state of [s,noMerit]){const c=E.city(state,'changan');c.troops=0;c.grain=10000;c.publicSupport=100;}const rate=E.recruitmentRate(s,E.city(s,'changan')),baseRate=E.recruitmentRate(noMerit,E.city(noMerit,'changan'));assert(baseRate>0);assert(Math.abs(rate/baseRate-.9)<1e-9);assert.equal(E.heroEffectiveStats(h).command,stats.command);
let loaded=E.validate(copy(s));E.tick(loaded,0);assert.equal(loaded.heroes.find(h=>h.id==='sima').jiufaRen,before+1);loaded.time+=200;const expired=E.recruitmentRate(loaded,E.city(loaded,'changan'));const expiredControl=copy(loaded);expiredControl.research.wei.completed=expiredControl.research.wei.completed.filter(x=>x!==id);assert.equal(E.recruitmentRate(expiredControl,E.city(expiredControl,'changan')),expired);
for(const hId of ['sima','caoshuang']){const x=setup();x.heroes.find(h=>h.id===hId).owner='shu';assert(!grant(x));x.heroes.find(h=>h.id===hId).owner='wei';E.tick(x,0);assert(x.research.wei.completed.includes(id));}
for(const [owner,outcome] of [['wei','jf_wei_hanzhong_advantage'],['shu','jf_shu_xingshi_defense']]){const x=setup();x.research.wei.completed.push(war);assert(!grant(x),'战役尚未结束');x.research[owner].completed.push(outcome);E.tick(x,0);assert(x.research.wei.completed.includes(id),'战役结果出现后触发');}
const blocked=setup();blocked.research.wei.completed.push('jf_wei_gaopingling');assert(!grant(blocked));
console.log('PASS 太傅称病：日期、归属、战役分支、忍、征兵窗口、读档与政变阻止');
