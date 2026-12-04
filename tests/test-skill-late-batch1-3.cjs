const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),vm=require('node:vm'),S=require('../src/skills.js'),H=require('../src/heroes.js');
let passed=0;const test=(name,fn)=>{try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+(e.stack||e));}};
const copy=x=>JSON.parse(JSON.stringify(x)),near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function engine(bindings){const ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry:S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),bindings)};vm.runInContext(readBrowserSource('engine.js').replace('const api={','const api={advanceCombatSkills,'),ctx);return ctx.GameEngine;}
function game(bindings){const e=engine(bindings),s=require('./testing-fixtures.cjs').fundedGame(e);for(const c of s.cities){c.governor=null;c.grain=5000;c.money=5000;c.rate=c.grainRate=c.moneyRate=0;}return {e,s};}
function hero(s,id,owner='shu',city='jiangling'){const h={...H.byId[id],owner,city,army:null,transfer:null,retreat:null,injuryRemaining:0};s.heroes.push(h);return h;}
function governorFixture(id,cityId='jiangling'){const {e,s}=game({liu:[id]});const h=s.heroes.find(x=>x.id==='liu');h.city=cityId;const c=e.city(s,cityId);c.owner=h.owner;c.governor=h.id;return {e,s,h,c};}
function residentFixture(id,cityId='jiangling'){const {e,s}=game({liu:[id]});const h=s.heroes.find(x=>x.id==='liu');h.city=cityId;const c=e.city(s,cityId);c.owner=h.owner;c.governor=null;return {e,s,h,c};}
function siege(s,c,overrides={}){const a={id:'late-siege-'+s.armies.length,owner:'wei',hero:null,from:'xiangyang',to:c.id,progress:1,troops:500,wounded:0,woundedClock:0,morale:100,moraleClock:0,statuses:[],skillEvents:{rules:[]},fighting:true,deputies:[],...overrides};s.armies.push(a);return a;}
function fieldFixture(id,role='commander'){const bindings={[role==='deputy'?'zhao':'liu']:[id]},{e,s}=game(bindings);s.heroes.find(h=>h.id==='zhao').city='jiangling';assert(e.send(s,'jiangling','xiangyang',.3,'liu',role==='deputy'?['zhao']:[]));assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const [a,b]=s.armies;a.progress=b.progress=.5;return {e,s,a,b};}
function field(f,from='jiangling',to='xiangyang'){Object.assign(f.a,{from,to,progress:.5,fighting:true,fieldTarget:f.b.id});Object.assign(f.b,{from:to,to:from,progress:.5,fighting:true,fieldTarget:f.a.id});delete f.a.march;delete f.b.march;f.e.syncSkillStatuses(f.s,f.a);}
function enter(f,battle='field',target){f.e.advanceCombatSkills(f.s,f.a,1,1,battle,target??(battle==='field'?f.b:f.e.city(f.s,'xiangyang')));}
const has=(f,u,type)=>f.e.hasStatus(f.s,u,type);
const status=(f,u,type)=>u.statuses?.find(x=>x.type===type&&f.e.hasStatus(f.s,u,type));

test('内政十技：何晏/董厥/徐邈/樊建/王昶/夏侯玄/马忠/司马孚/宗预/张绍按原文生效',()=>{
  const cases=[
    ['heyan.qingtan',{recruitment:90,moneyProduction:115},{duration:.8}],
    ['dongjue.kuangfu',{grainProduction:120,publicSupportRecovery:120},{duration:.9}],
    ['xumiao.xingli',{grainProduction:130,moneyProduction:115},{moneyCost:.9}],
    ['fanjian.fenggong',{moneyProduction:120,publicSupportRecovery:120},{moneyCost:.85}],
    ['wangchang.xiujiao',{recruitment:115,grainProduction:115,publicSupportRecovery:130},{}],
    ['xiahouxuan.zhengshimingshi',{moneyProduction:115},{duration:.85}]
  ];
  for(const [id,values,research] of cases){const {e,s,c}=governorFixture(id);for(const [stat,expected] of Object.entries(values))near(e.skillValue(s,c,'production',stat,100),expected,id+' '+stat);const tech=e.TECHNOLOGIES.find(t=>!t.requires.length&&t.branch==='commerce'&&t.cost>0&&t.moneyCost>0);assert(tech,id+' tech');c.governor=null;const base=e.researchQuote(s,'shu',tech.id,c.id);c.governor='liu';const q=e.researchQuote(s,'shu',tech.id,c.id);assert(base.ok&&q.ok,id+' quote');for(const key of ['cost','moneyCost','duration'])near(q[key],base[key]*(research[key]??1),id+' '+key);}
  const ma=governorFixture('mazhong.funan');near(ma.e.skillValue(ma.s,ma.c,'production','grainProduction',100),115);near(ma.e.skillValue(ma.s,ma.c,'production','publicSupportRecovery',100),125);ma.e.appointGovernor(ma.s,ma.c.id,null);const yi=ma.e.city(ma.s,'yongan');yi.owner='shu';ma.h.city=yi.id;assert(ma.e.appointGovernor(ma.s,yi.id,ma.h.id));near(ma.e.skillValue(ma.s,yi,'production','grainProduction',100),125);near(ma.e.skillValue(ma.s,yi,'production','publicSupportRecovery',100),150);
  const sf=governorFixture('simafu.duliang'),base=sf.e.cityGrainCapacity(sf.c,sf.s);sf.c.governor=null;const plain=sf.e.cityGrainCapacity(sf.c,sf.s);sf.c.governor='liu';near(base/plain,1.25);near(sf.e.skillValue(sf.s,sf.c,'production','grainProduction',100),120);
  const {e,s}=game({zongyu:['zongyu.kangci'],zhangshao:['zhangshao.fengzhao']});const z=hero(s,'zongyu'),z2=hero(s,'zhangshao');z.intelligence=z2.intelligence=80;const plainQuote=e.factionAllianceQuote(s,'shu','wei',{intelligence:80});const zq=e.factionAllianceQuote(s,'shu','wei',z),sq=e.factionAllianceQuote(s,'shu','wei',z2);near(zq.chance-plainQuote.chance,.1);near(zq.duration-plainQuote.duration,15);near(sq.chance-plainQuote.chance,.08);z.intelligence=z2.intelligence=1000;near(e.factionAllianceQuote(s,'shu','wei',z).chance,.95);near(e.factionAllianceQuote(s,'shu','wei',z2).chance,.95);
});

test('曹爽权倾朝野只在担任当前君主时加固本势力基础征兵税收并提高研究粮钱',()=>{
  assert(H.rulers.caoshuang&&H.rulers.caoshuang.eligibility==='historical');
  const {e,s}=game({caoshuang:['caoshuang.quanqingchaoye']}),h=hero(s,'caoshuang');const c=e.city(s,'jiangling'),other=e.city(s,'yongan');c.owner=other.owner='shu';const tech=e.TECHNOLOGIES.find(t=>!t.requires.length&&t.branch==='commerce'&&t.cost>0&&t.moneyCost>0);
  const plain=e.researchQuote(s,'shu',tech.id,c.id);assert.equal(plain.ok,true);near(e.skillValue(s,c,'production','recruitment',100),100);near(e.skillValue(s,c,'production','moneyProduction',100),100);
  assert(e.setFactionRuler(s,'shu','caoshuang').ok);near(e.skillValue(s,c,'production','recruitment',100),120);near(e.skillValue(s,c,'production','moneyProduction',100),115);near(e.skillValue(s,other,'production','recruitment',100),120);
  const q=e.researchQuote(s,'shu',tech.id,c.id);near(q.cost,plain.cost*1.1);near(q.moneyCost,plain.moneyCost*1.1);near(q.duration,plain.duration);
  for(const effect of e.skillEffects(s,c,'production'))if(effect.skillId==='caoshuang.quanqingchaoye')assert(effect.baseOnly===true);
  h.city='changan';near(e.skillValue(s,c,'production','recruitment',100),120);
});

test('王基应机进讨只在主将野战每累计十五秒授予八秒看破',()=>{
  const f=fieldFixture('wangji.yingjijintao');field(f);f.s.time=10;f.e.advanceCombatSkills(f.s,f.a,14,14,'field',f.b);assert(!has(f,f.a,'seeThrough'));f.e.advanceCombatSkills(f.s,f.a,1,1,'field',f.b);assert(has(f,f.a,'seeThrough'));near(status(f,f.a,'seeThrough').expiresAt,18);assert.equal(f.s.heroes.find(h=>h.id==='liu').skillCooldowns,undefined);
  const g=fieldFixture('wangji.yingjijintao');field(g);g.s.time=10;g.e.advanceCombatSkills(g.s,g.a,15,15,'siege',g.e.city(g.s,'xiangyang'));assert(!has(g,g.a,'seeThrough'));
  const d=fieldFixture('wangji.yingjijintao','deputy');field(d);d.s.time=10;d.e.advanceCombatSkills(d.s,d.a,15,15,'field',d.b);assert(!has(d,d.a,'seeThrough'));
});

test('毌丘俭长驱仅主将本队行军加速并降低出征粮耗，副将不生效',()=>{
  const f=fieldFixture('guanqiujian.changqu');near(f.e.skillValue(f.s,f.a,'movement','movementSpeed',100),115);near(f.e.skillValue(f.s,f.a,'dispatchCost','dispatchGrainCost',100),85);
  const d=fieldFixture('guanqiujian.changqu','deputy');near(d.e.skillValue(d.s,d.a,'movement','movementSpeed',100),100);near(d.e.skillValue(d.s,d.a,'dispatchCost','dispatchGrainCost',100),100);
});

test('霍弋镇南驻守减普攻伤害并在交战期间持续固志，平安时撤销',()=>{
  const f=residentFixture('huoyi.zhennan');near(f.e.skillValue(f.s,f.c,'damage','damageTaken',100,{damageKind:'normal'}),85);near(f.e.skillValue(f.s,f.c,'damage','damageTaken',100,{damageKind:'active'}),100);f.e.syncSkillStatuses(f.s,f.c);assert(!has(f,f.c,'resolve'));const enemy=siege(f.s,f.c);f.e.syncSkillStatuses(f.s,f.c);assert(has(f,f.c,'resolve'));enemy.progress=.5;f.e.syncSkillStatuses(f.s,f.c);assert(!has(f,f.c,'resolve'));
});

test('司马孚镇抚只减围城自然民心下降并降低城防损耗',()=>{
  const f=residentFixture('simafu.zhenfu');near(f.e.skillValue(f.s,f.c,'production','publicSupportDecline',1,{supportLossKind:'siege'}),.4);near(f.e.skillValue(f.s,f.c,'production','publicSupportDecline',1,{supportLossKind:'damage'}),1);near(f.e.skillValue(f.s,f.c,'siege','siegeWear',100),80);
});

test('柳隐固守不下大幅减城防损耗，耐久严格低于半数才增普攻',()=>{
  const f=residentFixture('liuyin.gushoubuxia');near(f.e.skillValue(f.s,f.c,'siege','siegeWear',100),40);const max=f.e.cityMaxDurability(f.c,f.s);f.c.durability=max*.5;near(f.e.skillValue(f.s,f.c,'damage','damageDealt',100,{damageKind:'normal'}),100);f.c.durability=max*.49;near(f.e.skillValue(f.s,f.c,'damage','damageDealt',100,{damageKind:'normal'}),120);near(f.e.skillValue(f.s,f.c,'damage','damageDealt',100,{damageKind:'active'}),100);
});

test('黄崇据险力战主副将山地野战得据险，首次山地接战得反击且平原不消费机会',()=>{
  for(const role of ['commander','deputy']){const flat=fieldFixture('huangchong.juxianlizhan',role);field(flat);assert(!has(flat,flat.a,'holdTerrain'));enter(flat);assert(!has(flat,flat.a,'retaliate'));assert(!flat.a.skillEvents?.rules.find(r=>r.skillId==='huangchong.juxianlizhan'&&r.ruleId==='first')?.sortieUsed);field(flat,'hanzhong','shangyong');assert(has(flat,flat.a,'holdTerrain'));enter(flat);assert(has(flat,flat.a,'retaliate'));near(status(flat,flat.a,'retaliate').expiresAt,flat.s.time+15);assert(flat.a.skillEvents.rules.find(r=>r.skillId==='huangchong.juxianlizhan'&&r.ruleId==='first').sortieUsed);const end=status(flat,flat.a,'retaliate').expiresAt;flat.s.time+=5;enter(flat);near(status(flat,flat.a,'retaliate').expiresAt,end);flat.a.fighting=false;flat.e.syncSkillStatuses(flat.s,flat.a);assert(!has(flat,flat.a,'holdTerrain'));}
});

test('诸葛诞婴城据点首次受攻授予护盾固志二十秒，持续围城不重复且冷却九十秒',()=>{
  const f=residentFixture('zhugedan.yingcheng');assert(f.e.send(f.s,'xiangyang','jiangling',.3,'xia'));const enemy=f.s.armies.at(-1);enemy.progress=1;enemy.fighting=true;f.s.time=5;f.e.advanceCombatSkills(f.s,f.c,1,1,'siege',enemy);assert(has(f,f.c,'shield')&&has(f,f.c,'resolve'));near(status(f,f.c,'shield').expiresAt,25);near(status(f,f.c,'resolve').expiresAt,25);f.s.time=10;f.e.advanceCombatSkills(f.s,f.c,1,1,'siege',enemy);near(status(f,f.c,'shield').expiresAt,25);assert(f.s.heroes.find(h=>h.id==='liu').skillCooldowns.readyAt['zhugedan.yingcheng']>f.s.time);
  const loaded=f.e.validate(copy(f.s));assert.equal(JSON.stringify(f.e.validate(copy(loaded))),JSON.stringify(loaded));
  const p=residentFixture('zhugedan.yingcheng','wuguan');p.c.owner='shu';const passEnemy=siege(p.s,p.c);p.e.advanceCombatSkills(p.s,p.c,1,1,'siege',passEnemy);assert(has(p,p.c,'shield')&&has(p,p.c,'resolve'));
});

console.log(`${passed} late batch 1-3 skill tests passed`);
