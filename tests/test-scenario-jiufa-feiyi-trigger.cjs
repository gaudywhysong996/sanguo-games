const assert=require('node:assert/strict'),E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs'),{readSource}=require('./browser-source.cjs');
const ID='jf_shu_feiyi_hanzhong',PRE='jf_jiangwan_illness',AFTER='jf_wei_gaopingling';
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}

test('日期与汉中归属控制授予，费祎所在地和势力不设门槛',()=>{
  const s=make('shu');s.time=5999;E.tick(s,0);assert(s.research.shu.completed.includes(PRE));assert(!s.research.shu.completed.includes(ID));
  const h=E.city(s,'hanzhong'),feiyi=s.heroes.find(x=>x.id==='feiyi');h.owner='wei';s.time=6000;E.tick(s,0);assert(!s.research.shu.completed.includes(ID));
  h.owner='shu';const originalOwner=feiyi.owner;feiyi.owner='wei';E.tick(s,0);feiyi.owner=originalOwner;
  assert(s.research.shu.completed.includes(ID));assert.equal(s.research.shu.eventAt[ID],6000);assert.notEqual(feiyi.city,'hanzhong');
  E.validate(copy(s));const first=JSON.stringify(s);E.tick(s,0);assert.equal(JSON.stringify(s),first);
});

test('高平陵已完成时不补发；已触发后高平陵发生不撤销',()=>{
  const blocked=make('shu');blocked.time=6000;blocked.research.wei.completed.push(AFTER);E.tick(blocked,0);
  assert(!blocked.research.shu.completed.includes(ID)); // 仅注入完成标记验证排除条件，读档另行校验完整政变记录。
  blocked.research.wei.completed=blocked.research.wei.completed.filter(x=>x!==AFTER);E.tick(blocked,0);assert(blocked.research.shu.completed.includes(ID));
  blocked.research.wei.completed.push(AFTER);E.tick(blocked,0);assert(blocked.research.shu.completed.includes(ID));
  blocked.research.wei.completed=blocked.research.wei.completed.filter(x=>x!==AFTER);E.validate(copy(blocked));
});

test('迟到旧档先授予蒋琬前置；伪造前置晚于本功业的时间被拒绝',()=>{
  const s=make('shu');s.time=10000;E.tick(s,0);assert(s.research.shu.completed.includes(PRE));assert(s.research.shu.completed.includes(ID));
  assert(s.research.shu.eventAt[PRE]<=s.research.shu.eventAt[ID]);E.validate(copy(s));
  const bad=copy(s);bad.research.shu.eventAt[PRE]=bad.research.shu.eventAt[ID]+1;bad.time+=1;assert.throws(()=>E.validate(bad),/功业前置时间无效/);
  const early=copy(s);early.research.shu.eventAt[PRE]=5600;early.research.shu.eventAt[ID]=5999;assert.throws(()=>E.validate(early),/延时功业时间无效/);
});

test('跨势力排除门槛的无效声明拒绝，未接入功业可正常等待',()=>{
  const source=readSource('engine-faction-events.js').replace(',syncEventSuccessions,factionWindow',',factionTechExclusionReady,syncEventSuccessions,factionWindow');
  const m={exports:{}};new Function('module','exports',source)(m,m.exports);const check=m.exports({}).factionTechExclusionReady,s=make('shu');
  assert.equal(check(s,undefined),true);assert.equal(check(s,{owner:'wei',tech:AFTER}),true);
  assert.equal(check(s,{owner:'wei',tech:'future_event'}),true);
  s.research.wei.completed.push(AFTER);assert.equal(check(s,{owner:'wei',tech:AFTER}),false);
  for(const invalid of [null,0,false,'',[],{},{owner:'wei',tech:''},{owner:'',tech:AFTER},{owner:'wei',tech:AFTER,extra:true},{owner:'missing',tech:AFTER}])assert.equal(check(s,invalid),false,JSON.stringify(invalid));
  assert.deepEqual(T.find(ID).trigger.unlessFactionTech,{owner:'wei',tech:AFTER});
});
console.log(`${passed} 费祎功业触发 tests passed`);
