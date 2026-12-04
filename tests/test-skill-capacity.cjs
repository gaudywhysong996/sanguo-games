const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../src/engine.js'),S=require('../src/skills.js'),F=require('../src/effects.js'),H=require('../src/heroes.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);},near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function fixture(id,owner='shu',pass=false){const s=require('./testing-fixtures.cjs').fundedGame(E),c=pass?E.city(s,'wuguan'):s.cities.find(c=>c.owner===owner&&!E.isPass(c));c.owner=owner;const h={...H.byId[id],owner,city:c.id,army:null,transfer:null,injuryRemaining:0};s.heroes.push(h);if(!pass)c.governor=id;Object.assign(c,{troops:100,grain:1500,money:0,publicSupport:100,recoveryUntil:0});return {s,c,h};}
function without(s,h,fn){const id=h.id;h.id='unbound';for(const c of s.cities)if(c.governor===id)c.governor=h.id;try{return fn();}finally{h.id=id;for(const c of s.cities)if(c.governor==='unbound')c.governor=id;}}
function rebound(bindings){const registry=S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>JSON.parse(JSON.stringify(d))),{...S.registry.bindings,...bindings}),ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js').replace('const api={', 'const api={aiResearch,'),ctx);return ctx.GameEngine;}
test('six definitions use shared hooks and all governor production bonuses apply to each faction',()=>{
  for(const owner of ['shu','wei','wu'])for(const [id,stat,factor] of [['taoqian','grainProduction',1.25],['liuba','moneyProduction',1.25],['liyan','grainProduction',1.15],['donghe','moneyProduction',1.2]]){const {s,c,h}=fixture(id,owner);near(E[stat](s,c)/without(s,h,()=>E[stat](s,c)),factor);c.governor=null;near(E[stat](s,c),without(s,h,()=>E[stat](s,c)));}
});
test('capacity queries multiply the technology capacity without filling or writing base values',()=>{
  for(const [id,fn,factor,tech] of [['taoqian','cityGrainCapacity',1.15,'grainCapacity'],['liuba','cityMoneyCapacity',1.2,'moneyCapacity'],['liyan','cityMaxDurability',1.15,'durability']]){const {s,c,h}=fixture(id);s.research.shu.completed=E.TECHNOLOGIES.filter(t=>t.effect===tech||t.extraEffects[tech]).map(t=>t.id);const before=JSON.stringify(s),base=without(s,h,()=>E[fn](c,s));near(E[fn](c,s),base*factor);assert.equal(JSON.stringify(s),before);}
});
test('grain and money excess survives removal, stops production, resumes below the base cap',()=>{
  for(const [id,field,cap,rate] of [['taoqian','grain','cityGrainCapacity','grainProduction'],['liuba','money','cityMoneyCapacity','moneyProduction']]){const {s,c}=fixture(id);c[field]=E[cap](c,s);const excess=c[field];assert(E.appointGovernor(s,c.id,null));assert.equal(c[field],excess);assert(c[field]>E[cap](c,s));assert.equal(E[rate](s,c),0);c[field]=E[cap](c,s)-1;assert(E[rate](s,c)>0);}
});
test('wall expansion never heals and removal clamps only durability',()=>{
  const {s,c}=fixture('liyan');const base=c.maxDurability;near(c.durability,base);near(E.cityMaxDurability(c,s),base*1.15);c.durability=base*1.15;c.grain=9999;c.money=9999;assert(E.appointGovernor(s,c.id,null));near(c.durability,base);assert.equal(c.grain,9999);assert.equal(c.money,9999);
});
test('dispatch and transfer immediately remove expanded wall and remain valid saves',()=>{
  for(const action of ['send','transfer']){const e=rebound({liu:['liyan.junzhengjianli']}),s=require('./testing-fixtures.cjs').fundedGame(e),c=e.city(s,'jiangling');c.durability=e.cityMaxDurability(c,s);assert(action==='send'?e.send(s,c.id,'yongan',.2,'liu'):e.transferHero(s,'liu','yongan'));near(c.durability,c.maxDurability);e.validate(JSON.parse(JSON.stringify(s)));}
});
test('isolation suppresses a noncommander governor and clamps immediately; ending it does not refill',()=>{
  const {s,c,h}=fixture('liyan');const commander=s.heroes.find(x=>x.id==='liu');commander.city=c.id;commander.command=120;h.command=1;c.durability=E.cityMaxDurability(c,s);assert(E.applyNamedStatus(s,c,'isolation',1));near(c.durability,c.maxDurability);near(E.cityMaxDurability(c,s),c.maxDurability);s.time+=2;near(E.cityMaxDurability(c,s),c.maxDurability*1.15);near(c.durability,c.maxDurability);
});
test('wall capacity and repair survive repeated v20 save loads without new fields',()=>{
  const e=rebound({liu:['liyan.junzhengjianli']}),s=e.createGame(),c=e.city(s,'jiangling');c.durability=c.maxDurability;e.tick(s,.25);assert(c.durability>c.maxDurability);const saved=JSON.stringify(s);assert.equal(JSON.stringify(e.validate(JSON.parse(saved))),saved);assert.equal(JSON.stringify(e.validate(e.validate(JSON.parse(saved)))),saved);assert.equal(s.version,22);assert.equal(s.heroes.length,11);assert(!c.skillEvents);
});
test('research quotes are city-local, pure and discount only grain, including fractional costs',()=>{
  const {s,c}=fixture('donghe'),other=s.cities.find(x=>x.owner==='shu'&&x.id!==c.id),t=E.TECHNOLOGIES.find(t=>t.moneyCost>0);s.research.shu.completed=t.requires;const before=JSON.stringify(s),q=E.researchQuote(s,'shu',t.id,c.id);near(q.cost,t.cost*.85);assert.equal(q.moneyCost,t.moneyCost);near(E.researchQuote(s,'shu',t.id,other.id).cost,t.cost);assert.equal(JSON.stringify(s),before);near(E.skillValue(s,c,'research','researchGrainCost',13),11.05);c.governor=null;near(E.researchQuote(s,'shu',t.id,c.id).cost,t.cost);
});
test('exact discounted budget starts research once; shortage fails atomically and departure never reprices paid research',()=>{
  const e=rebound({liu:['donghe.qingjian']}),s=e.createGame(),c=e.city(s,'jiangling'),t=e.TECHNOLOGIES.find(t=>t.id==='wellfields'),cost=t.cost*.85;c.grain=cost-.001;let before=JSON.stringify(s);assert(!e.startResearch(s,'shu',t.id,c.id).ok);assert.equal(JSON.stringify(s),before);c.grain=cost;const money=e.factionMoney(s,'shu');assert(e.startResearch(s,'shu',t.id,c.id).ok);near(c.grain,0);near(e.factionMoney(s,'shu'),money-t.moneyCost);const active=JSON.stringify(s.research.shu.active);e.appointGovernor(s,c.id,null);assert.equal(JSON.stringify(s.research.shu.active),active);before=JSON.stringify(s);assert(!e.startResearch(s,'shu',t.id,c.id).ok);assert.equal(JSON.stringify(s),before);e.validate(JSON.parse(JSON.stringify(s)));
});
test('research retains owner, ordinary-city, combat and active-research validation',()=>{
  const {s,c,h}=fixture('donghe'),t=E.TECHNOLOGIES.find(t=>!t.requires.length);assert(!E.researchQuote(s,'wei',t.id,c.id).ok);assert(!E.researchQuote(s,'shu',t.id,'missing').ok);const p=E.city(s,'wuguan');p.owner='shu';p.governor=h.id;h.city=p.id;assert(!E.researchQuote(s,'shu',t.id,p.id).ok);h.city=c.id;s.armies.push({id:'enemy',owner:'wei',to:c.id,progress:1,troops:100});assert(!E.researchQuote(s,'shu',t.id,c.id).ok);
});
test('siege reductions apply to resident city and pass, stack with existing multipliers, stop on departure',()=>{
  for(const pass of [false,true]){const {s,c,h}=fixture('liugui','shu',pass);near(E.siegeWear(s,c,3,.3),without(s,h,()=>E.siegeWear(s,c,3,.3))*.8);E.applyNamedStatus(s,c,'ironwall',10);near(E.siegeWear(s,c),without(s,h,()=>E.siegeWear(s,c))*.8);h.transfer={};near(E.siegeWear(s,c),without(s,h,()=>E.siegeWear(s,c)));}
});
test('same siege skill merges its own rules then uses strongest source; different skills add',()=>{
  const m=(sourceId,skillId,value)=>({kind:'modifier',stat:'siegeWear',operation:'percent',sourceId,skillId,value});near(F.modify(100,'siegeWear',[m('a','hold',-.1),m('a','hold',-.1),m('b','hold',-.15)]),80);near(F.modify(100,'siegeWear',[m('a','hold',-.2),m('b','gate',-.15)]),65);
  const e=rebound({liu:['liugui.jushouluocheng'],zhao:['liugui.jushouluocheng']}),s=e.createGame(),c=e.city(s,'jiangling'),h=s.heroes.find(h=>h.id==='zhao');h.city=c.id;const both=e.siegeWear(s,c);h.city='yongan';near(e.siegeWear(s,c),both);
});
test('Gao Gan applies only at a pass and only ordinary damage; siege and damage stacking remain separate',()=>{
  for(const pass of [false,true]){const {s,c,h}=fixture('gaogan','shu',pass);near(E.siegeWear(s,c),without(s,h,()=>E.siegeWear(s,c))*(pass?.85:1));near(E.skillValue(s,c,'damage','damageTaken',100,{damageKind:'normal'}),pass?85:100);near(E.skillValue(s,c,'damage','damageTaken',100,{damageKind:'skill'}),100);h.city=null;const a={id:'test',owner:'shu',hero:h.id,deputies:[],troops:100};h.army=a.id;s.armies.push(a);near(E.skillValue(s,a,'damage','damageTaken',100,{damageKind:'normal',siteKind:'pass'}),100);}
});
test('new facts reject wrong types and absent pass facts cannot enable a rule',()=>{
  assert.throws(()=>S.validateCondition({field:'siteKind',op:'eq',value:1}));assert.equal(F.collect(S.registry,[{id:'gaogan',owner:'shu',roles:['resident']}],{owner:'shu',hook:'siege'}).length,0);
});
test('AI reserve check and actual payment share discounted research cost',()=>{
  const e=rebound({cao:['donghe.qingjian']}),s=e.createGame(),c=e.city(s,'changan');s.time=60;e.setFactionRuler(s,'wei',null);
  for(const x of s.cities){x.troops=0;x.grain=0;}c.troops=100;
  const order=[...e.TECHNOLOGIES].sort((a,b)=>a.column-b.column||a.cost-b.cost),t=order.find(t=>!t.requires.length);c.grain=1200+t.cost*.85;c.money=10000;
  assert(c.grain-t.cost<1200);e.aiResearch(s,'wei');assert.equal(s.research.wei.active?.id,t.id);near(c.grain,1200);
});
test('research DOM displays selected-city discounted quote while preview retains catalogue cost',()=>{
  const e=rebound({liu:['donghe.qingjian']}),original=E.researchQuote;let h;
  try{E.researchQuote=e.researchQuote;h=require('./test-world-map.cjs').createHarness(true);}finally{E.researchQuote=original;}
  h.get('research-open').onclick();h.get('research-city').value='jiangling';h.get('research-city').onchange();
  const tree=h.get('research-tree').innerHTML,t=e.TECHNOLOGIES.find(t=>t.id==='wellfields');assert(tree.includes(`<b>${t.cost*.85}</b> 粮草`));
  h.get('research-city').value='yongan';h.get('research-city').onchange();assert(h.get('research-tree').innerHTML.includes(`<b>${t.cost}</b> 粮草`));
});
console.log(`${passed} skill capacity tests passed`);
