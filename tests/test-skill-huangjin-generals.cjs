const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`),ZB='zhangbao_huangjin.digongjiangjun',ZL='zhangliang.rengongjiangjun';
function fixture(skill){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{liu:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,combatHit,advanceCombatSkills,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=c.money=10000;c.rate=c.grainRate=c.moneyRate=0;c.troops=200;}e.city(s,'jiangling').troops=1000;assert(e.send(s,'jiangling','xiangyang',.3,'liu'));const a=s.armies.at(-1);assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const b=s.armies.at(-1);assert(e.send(s,'jiangling','xiangyang',.2,null));const ally=s.armies.at(-1);for(const x of [a,b,ally]){x.progress=.5;x.fighting=true;x.effectBattle={joinedAt:0,ambushUsed:false,intercepted:[],chargeUsed:false};}a.fieldTarget=b.id;b.fieldTarget=a.id;ally.fieldTarget=b.id;return {e,s,a,b,ally};}
const ratio=(f,r)=>{f.a.yellowFollowers=r*f.a.troops;};
test('地公将军 proc: 普攻命中使目标获得恐慌与混乱8秒，冷却16秒',()=>{
  const f=fixture(ZB);f.e.settleHits(f.s,[f.e.combatHit(f.s,f.a,f.b,0,true)],null);
  assert(f.e.hasStatus(f.s,f.b,'panic'));assert(f.e.hasStatus(f.s,f.b,'confusion'));
  near(f.b.statuses.find(x=>x.type==='panic').expiresAt,8);
  assert.equal(f.s.heroes.find(h=>h.id==='liu').skillCooldowns.readyAt[ZB],16);
});
test('地公将军 黄巾众≥50%普攻伤害+20%',()=>{
  const f=fixture(ZB);near(f.e.skillValue(f.s,f.a,'damage','damageDealt',1,{damageKind:'normal'}),1);
  ratio(f,.6);near(f.e.skillValue(f.s,f.a,'damage','damageDealt',1,{damageKind:'normal'}),1.2);
  ratio(f,.4);near(f.e.skillValue(f.s,f.a,'damage','damageDealt',1,{damageKind:'normal'}),1);
});
test('人公将军 交战每15秒为本队与最低士气友军各+6士气',()=>{
  const f=fixture(ZL);f.e.changeMorale(f.s,f.a,-10);f.e.changeMorale(f.s,f.ally,-30);const am=f.a.morale,al=f.ally.morale;
  f.e.advanceCombatSkills(f.s,f.a,20,20,'field',f.b);
  near(f.a.morale,am+6);near(f.ally.morale,al+6);
});
test('人公将军 黄巾众≥50%所受普攻伤害-15%',()=>{
  const f=fixture(ZL);near(f.e.skillValue(f.s,f.a,'damage','damageTaken',1,{damageKind:'normal'}),1);
  ratio(f,.6);near(f.e.skillValue(f.s,f.a,'damage','damageTaken',1,{damageKind:'normal'}),.85);
});
console.log(`${passed} 黄巾将军 tests passed`);
