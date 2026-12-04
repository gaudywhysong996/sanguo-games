const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),skill='wangyun.mimouzhuni';
function fixture(){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{wangyun:[skill]})};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={settleHits,combatHit,'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e),c=e.city(s,'jiangling');for(const x of s.cities){x.governor=null;x.grain=x.money=10000;x.rate=x.grainRate=x.moneyRate=0;x.troops=1400;}const tpl=s.heroes.find(h=>h.id==='liu');const h={...copy(tpl),id:'wangyun',name:'王允',owner:'shu',city:c.id,command:60,might:40,intelligence:90,politics:80,army:null,transfer:null,retreat:null,injuryRemaining:0};s.heroes.push(h);assert(e.send(s,'xiangyang',c.id,.3,'xia'));const b=s.armies.at(-1);const allies=[];for(let i=0;i<4;i++){assert(e.send(s,c.id,'xiangyang',.2,null));allies.push(s.armies.at(-1));}for(const a of [...allies,b]){a.progress=.5;a.fighting=true;a.effectBattle={joinedAt:0,ambushUsed:false,intercepted:[],chargeUsed:false};}return {e,s,c,h,b,allies};}
const hit=(f,u)=>f.e.settleHits(f.s,[f.e.combatHit(f.s,u,f.b,0,true)],null);
test('密谋诛逆 marks a road enemy: +15% damage taken for 8 seconds',()=>{
  const f=fixture();assert(f.e.castSkill(f.s,'wangyun',skill,f.b.id).ok);
  const st=f.b.statuses.find(x=>x.skillModifier);assert(st);near(st.expiresAt,8);
  near(f.e.skillValue(f.s,f.b,'damage','damageTaken',1,{damageKind:'normal'}),1.15);
});
test('每支不同的己方部队普攻命中额外失去4点士气，最多三支',()=>{
  const f=fixture();f.e.castSkill(f.s,'wangyun',skill,f.b.id);const base=f.b.morale;
  hit(f,f.allies[0]);near(f.b.morale,base-4);hit(f,f.allies[0]);near(f.b.morale,base-4);   // 重复同队不重复计
  hit(f,f.allies[1]);hit(f,f.allies[2]);near(f.b.morale,base-12);                          // 三支
  hit(f,f.allies[3]);near(f.b.morale,base-12);                                             // 第四支不计
  const g=fixture();const b0=g.b.morale;hit(g,g.allies[0]);near(g.b.morale,b0);            // 未施法不计数
});
test('schema 拒绝非法标记配置',()=>{
  for(const mm of [{perAttacker:0,maxAttackers:3},{perAttacker:4,maxAttackers:0},{perAttacker:4,maxAttackers:9},{perAttacker:4}]){const d=copy(S.registry.byId[skill]);delete d.effects;d.rules[0].effects[0].markMorale=mm;assert.throws(()=>S.createRegistry([d]));}
});
console.log(`${passed} 密谋诛逆 tests passed`);
