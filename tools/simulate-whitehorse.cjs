// Preview balance experiment only. Run from repository root with node simulate-whitehorse.cjs.
// VM-only adapters do not enable units or technologies in playable games.
// 500 seeds x both army orders; no hero skills, production, AI, or enemy faction upgrades.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx={console};vm.createContext(ctx);
for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(fs.readFileSync('src/'+f,'utf8'),ctx,{filename:f});
const U=ctx.UnitCatalogue;
const missArg=process.argv.find(arg=>arg.startsWith('--miss='));
const missChance=missArg?Number(missArg.slice(7)):U.byId.whiteHorse.effects.missChance;
assert(Number.isFinite(missChance)&&missChance>=0&&missChance<=1,'--miss must be between 0 and 1');
const previews=['whiteHorse','xiliangCavalry','flyingBears','imperialGuards'].map(id=>({...U.byId[id],effects:{...U.byId[id].effects,...(id==='whiteHorse'?{missChance}:{})},countField:id,woundedField:'wounded_'+id}));
ctx.UnitCatalogue={...U,persisted:[...U.persisted,...previews]};
ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:ctx.SkillCatalogue.createRegistry([],{})};
let code=fs.readFileSync('src/engine.js','utf8');
// Preview-only adapter: terrain disables mobility/charge, not baseline attack/armor.
const guard="if(blocked&&type.id!=='whiteHorse')continue;";
assert(code.includes(guard));code=code.replace(guard,"if(blocked&&type.id!=='whiteHorse'&&type.implementation!=='preview')continue;");
const end='    return result;\n  }\n\n  function payFactionMoney';assert(code.includes(end));
code=code.replace(end,"    if(unit.simArchery&&terrain&&['plain','hill'].includes(terrain.terrainId)&&!terrain.waterType)result.attack+=.15*(unit.whiteHorse??0)/n;\n    return result;\n  }\n\n  function payFactionMoney");
code=code.replace('const api={','const api={fieldBattles,');vm.runInContext(code,ctx);const E=ctx.GameEngine;
function run(opt,seed,reverse){const s=E.createGame();s.rngState=seed;s.armies=[];for(const c of s.cities)c.governor=null;
 const road=opt.road??['jiangling','xiangyang'];
 function army(id,owner,hero,type,count){const a={id,owner,hero,deputies:[],from:road[0],to:road[1],progress:.5,troops:400,morale:100,moraleClock:0,wounded:0,woundedClock:0,injuryClock:0,injuryThreat:null,camped:false,campClock:0,overflowReturn:false};for(const t of ctx.UnitCatalogue.persisted){a[t.countField]=0;a[t.woundedField]=0;}a[type]=count;const h=s.heroes.find(x=>x.id===hero);Object.assign(h,{command:opt.stat??75,might:opt.stat??75,intelligence:75,politics:75,city:null,army:id,injuryRemaining:0,transfer:null});return a;}
 const a=army('test-white','shu','liu','whiteHorse',opt.whiteCount??400),b=army('test-enemy','wei','cao',opt.enemy,400);a.simArchery=!!opt.archery;s.armies=reverse?[b,a]:[a,b];
 assert.equal(E.armyCombatStats(s,a).command,opt.stat??75);assert.equal(E.normalMissChance(a),missChance*(opt.whiteCount??400)/400);
 let t=0;while(a.troops>0&&b.troops>0&&t<600){s.time=++t;const injury=E.injuryFrame(s);E.fieldBattles(s,1,true,injury,new Set());E.settleInjuries(s,injury,1);}
 assert(t<600);assert(Number.isFinite(a.troops)&&Number.isFinite(b.troops));return {win:a.troops>0,loss:b.troops>0,a:a.troops,b:b.troops,t};}
const cases=[{name:'基础 vs 普通骑兵',enemy:'cavalry'},{name:'基础 vs 西凉铁骑',enemy:'xiliangCavalry'},{name:'基础 vs 飞熊军',enemy:'flyingBears'},{name:'袭扰 vs 西凉铁骑',enemy:'xiliangCavalry',archery:true},{name:'袭扰 vs 飞熊军',enemy:'flyingBears',archery:true},{name:'袭扰 vs 羽林军',enemy:'imperialGuards',archery:true},{name:'山地袭扰 vs 西凉',enemy:'xiliangCavalry',archery:true,road:['hanzhong','changan']},{name:'山地袭扰 vs 飞熊',enemy:'flyingBears',archery:true,road:['hanzhong','changan']},{name:'200白马200普通 vs 400普通骑兵',enemy:'cavalry',whiteCount:200,archery:true},{name:'90统武袭扰 vs 飞熊',enemy:'flyingBears',archery:true,stat:90}];
for(const opt of cases){let win=0,loss=0,draw=0,sa=0,sb=0,seconds=0;for(let i=0;i<500;i++){const seed=Math.imul(i+1,2654435761)>>>0;for(const rev of [false,true]){const r=run(opt,seed,rev);win+=+r.win;loss+=+r.loss;draw+=+(!r.win&&!r.loss);sa+=r.a;sb+=r.b;seconds+=r.t;}}console.log(JSON.stringify({name:opt.name,missChance,n:1000,win,loss,draw,winnerWhiteSurvivors:win?+(sa/win).toFixed(1):0,winnerEnemySurvivors:loss?+(sb/loss).toFixed(1):0,seconds:+(seconds/1000).toFixed(1)}));}
