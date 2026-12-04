const assert=require('node:assert/strict'),E=require('../src/engine.js'),W=require('../src/scenario-war.js'),S=require('../src/scenario-184.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(error){process.exitCode=1;console.error('FAIL '+name+'\n'+error.stack);}}
const key=(a,b)=>[a,b].sort().join(':');
function fixture(){
  const s=W.create('何进').war,neutral=s.cities.filter(c=>!E.isPass(c)&&c.owner===null);
  for(const c of neutral.slice(0,4))c.owner='张角';
  const removed=key('何进','刘焉');s.alliances=s.alliances.filter(p=>key(...p)!==removed);delete s.allianceExpiresAt[removed];
  s.alliances.push(['张角','马腾']);s.allianceExpiresAt[key('张角','马腾')]=1000;
  return s;
}
test('十座普通城市触发一次州郡合讨并强制非黄巾势力结盟',()=>{
  const s=fixture(),before=E.factionAffinity(s,'何进','刘焉'),reverse=E.factionAffinity(s,'刘焉','何进');E.tick(s,.25);const e=s.antiYellowCoalition;
  assert.deepEqual({han:e.han,yellow:e.yellow}, {han:'何进',yellow:'张角'});assert.equal(e.expiresAt,s.time+1200);
  assert(s.research['何进'].completed.includes('han_coalition'));assert(E.allied(s,'何进','刘焉'));assert(!E.allied(s,'张角','马腾'));
  assert.equal(E.factionAffinity(s,'何进','刘焉'),Math.min(100,before+10));assert.equal(E.factionAffinity(s,'刘焉','何进'),Math.min(100,reverse+10));
  assert.equal(s.allianceExpiresAt[key('何进','刘焉')],e.expiresAt);assert.equal(s.logs.filter(l=>l.text.includes('州郡合讨')).length,1);
  E.tick(s,.25);assert.equal(s.logs.filter(l=>l.text.includes('州郡合讨')).length,1);assert(E.validate(JSON.parse(JSON.stringify(s))));
});
test('盟期只提高对黄巾发动攻势的概率，不改攻击门槛并在1200秒结束',()=>{
  const s=fixture();E.tick(s,.25);const target=s.cities.find(c=>c.owner==='张角'),other=s.cities.find(c=>c.owner==='刘焉');
  const base=E.factionPolicy(s,'何进').attackChance,requirement=E.aiAttackRequirement(s,'何进',target);
  assert.equal(E.aiOffenseChance(s,'何进',target),Math.min(1,base*1.5));assert.equal(E.aiOffenseChance(s,'何进',other),base);assert.equal(E.aiAttackRequirement(s,'何进',target),requirement);
  const locked=E.alliance(s,'刘焉');assert.equal(locked.reason,'coalition');assert(locked.remaining>1199);
  const expiry=s.antiYellowCoalition.expiresAt;s.time=expiry;assert.equal(E.aiOffenseChance(s,'何进',target),base);E.tick(s,.01);assert(!E.allied(s,'何进','刘焉'));
});
test('远离黄巾的会盟成员经盟友城市出兵，军令和读档保持有效',()=>{
  const s=W.create('何进').war;
  for(const id of ['xiangping','beihai','guangling','shouchun'])E.city(s,id).owner='张角';
  for(const id of ['anding','hanzhong','zitong'])E.city(s,id).owner='何进';
  E.tick(s,.25);assert(s.antiYellowCoalition);
  for(let i=0;i<40&&!s.armies.some(a=>a.owner==='马腾');i++)E.tick(s,.25);
  const a=s.armies.find(a=>a.owner==='马腾'&&E.city(s,a.march?.destination)?.owner==='张角');
  assert(a,'马腾应在会盟期直接向远处黄巾目标出兵');
  assert.notEqual(a.to,a.march.destination,'首段应进入盟友领地');
  assert(E.allied(s,'马腾',E.city(s,a.to).owner));
  assert(E.validate(JSON.parse(JSON.stringify(s))));
  const target=a.march.destination;
  for(let i=0;i<80&&a.march?.destination===target;i++)E.tick(s,.25);
  assert(a.from!=='wuwei'||a.to!=='tianshui','远征军应沿盟友道路继续行军');
});
const pairs=s=>Object.fromEntries(s.alliances.map(p=>[key(...p),s.allianceExpiresAt[key(...p)]]));
function storm(s,from,attacker,defender){
  const l=E.city(s,'luoyang'),d=E.city(s,from);
  Object.assign(d,{owner:attacker,troops:2000,grain:9000,money:9000,rate:0,grainRate:0,moneyRate:0,governor:null});
  Object.assign(l,{owner:defender,troops:0,durability:1,grain:900,money:900,recoveryUntil:0,governor:null,publicSupport:100});
  assert(E.send(s,from,'luoyang',.4,null),`${from} 出征洛阳`);s.armies.at(-1).troops=2000;
  for(let i=0;i<600&&l.owner!==attacker;i++){s.aiClock=-1e9;E.tick(s,1);}
  s.aiClock=0;assert.equal(l.owner,attacker,'洛阳首次易主完成');
}
test('京师告急：洛阳首次被黄巾攻下时授予，存续非黄巾势力的既有盟约各延长800游戏秒',()=>{
  const s=fixture();E.tick(s,.25);
  assert(!s.research['何进'].completed.includes('han_luoyangPact'));
  const before=pairs(s);assert.equal(Object.keys(before).length,21);
  storm(s,'hulao','张角','何进');
  assert(s.research['何进'].completed.includes('han_luoyangPact'));assert(!s.research['孙坚'].completed.includes('han_luoyangPact'));
  const after=pairs(s);assert.deepEqual(Object.keys(after).sort(),Object.keys(before).sort());
  for(const k of Object.keys(before))assert.equal(after[k],before[k]+800,`${k} 盟约延长800秒`);
  assert(!s.alliances.some(p=>p.includes('张角')));assert.equal(s.research['何进'].hanLuoyangPactAt,undefined);
  const alarmAt=s.research['何进'].eventAt.han_luoyangPact;assert(Number.isFinite(alarmAt)&&alarmAt<=s.time&&s.time-alarmAt<1,'守城免伤窗口起点写入功业时间戳');
  assert.equal(Math.round(E.technologyBonus(s,'何进','defenseReduction')*100),30,'授予后150秒内何进守城免伤30%');
  s.time=alarmAt+150;assert.equal(E.technologyBonus(s,'何进','defenseReduction'),0,'窗口到期免伤归零');
  assert.equal(s.logs.filter(l=>l.text.includes('京师告急')).length,2);assert.equal(s.logs.filter(l=>l.text.includes('首次被攻下')).length,1);assert(s.logs.some(l=>l.text.includes('延长800游戏秒')));
  assert(E.validate(JSON.parse(JSON.stringify(s))));
});
test('京师告急：整局只结算一次，洛阳再次易主不重复延长盟约',()=>{
  const s=fixture();E.tick(s,.25);storm(s,'hulao','张角','何进');
  const snapshot=pairs(s);storm(s,'hulao','何进','张角');
  assert.deepEqual(pairs(s),snapshot);assert.equal(s.logs.filter(l=>l.text.includes('首次被攻下')).length,1);
  assert(E.validate(JSON.parse(JSON.stringify(s))));
});
test('京师告急：没有盟约的存续势力当场缔结800秒盟约，黄巾不在结盟范围',()=>{
  const s=W.create('何进').war;
  s.alliances=[];s.allianceExpiresAt={};
  assert.equal(s.antiYellowCoalition,undefined);assert(!s.research['何进'].completed.includes('han_luoyangPact'));
  storm(s,'hulao','张角','何进');
  assert(s.research['何进'].completed.includes('han_luoyangPact'));
  const members=Object.keys(s.factionTechnologyProfiles).filter(f=>f!=='张角'&&s.cities.some(c=>c.owner===f)).sort();
  assert.equal(members.length,7);assert.equal(s.alliances.length,21);assert(!s.alliances.some(p=>p.includes('张角')));
  for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
    const a=members[i],b=members[j];assert(E.allied(s,a,b),`${a}与${b}已结盟`);
    assert.equal(s.allianceExpiresAt[key(a,b)],s.time+800,`${a}:${b} 新盟约800秒`);
  }
  assert.equal(Object.keys(s.allianceExpiresAt).length,21);assert(E.validate(JSON.parse(JSON.stringify(s))));
});
test('京师告急：何进AI对黄巾的攻势意愿永久×1.5，只对黄巾且与州郡合讨取大不叠加',()=>{
  const s=W.create('何进').war;
  const yellow=s.cities.find(c=>c.owner==='张角'),other=s.cities.find(c=>c.owner&&c.owner!=='张角'&&c.owner!=='何进');
  const base=E.factionPolicy(s,'何进').attackChance;
  assert.equal(E.aiOffenseChance(s,'何进',yellow),base);assert.equal(E.aiOffenseChance(s,'何进',other),base);
  storm(s,'hulao','张角','何进');
  assert(s.research['何进'].completed.includes('han_luoyangPact'));assert.equal(s.antiYellowCoalition,undefined);
  assert.equal(E.aiOffenseChance(s,'何进',yellow),Math.min(1,base*1.5));assert.equal(E.aiOffenseChance(s,'何进',other),base,'非黄巾目标不变');
  assert.equal(E.aiOffenseChance(s,'孙坚',yellow),E.factionPolicy(s,'孙坚').attackChance,'其他势力不受影响');
  assert(E.validate(JSON.parse(JSON.stringify(s))));
  s.time+=10000;assert.equal(E.aiOffenseChance(s,'何进',yellow),Math.min(1,base*1.5),'不随800秒盟期结束');
  const c=fixture();E.tick(c,.25);storm(c,'hulao','张角','何进');
  assert(c.antiYellowCoalition);assert(c.research['何进'].completed.includes('han_luoyangPact'));
  const cb=E.factionPolicy(c,'何进').attackChance,solo=Math.min(1,cb*1.5),cy=c.cities.find(x=>x.owner==='张角');
  assert(solo<1,'用例需要未封顶的概率才能区分叠加');
  assert.equal(E.aiOffenseChance(c,'何进',cy),solo,'两项同类加成取较大值');
  assert(E.validate(JSON.parse(JSON.stringify(c))));
});
test('旧档中300、450或600秒的州郡合讨记录仍可读，其他时长被拒绝',()=>{
  const s=fixture();E.tick(s,.25);E.validate(JSON.parse(JSON.stringify(s)));
  for(const legacyDuration of [300,450,600]){const legacy=JSON.parse(JSON.stringify(s));legacy.antiYellowCoalition.expiresAt=legacy.antiYellowCoalition.triggeredAt+legacyDuration;assert(E.validate(legacy),`${legacyDuration}秒旧档`);}
  const bad=JSON.parse(JSON.stringify(s));bad.antiYellowCoalition.expiresAt=bad.antiYellowCoalition.triggeredAt+301;assert.throws(()=>E.validate(bad));
});
console.log(`${passed} 州郡合讨 tests passed`);
