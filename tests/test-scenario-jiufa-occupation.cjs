const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const G=engineExposing('beginCaptureRecovery');
const ID='jf_wei_border_consolidation';
let passed=0;function test(name,fn){fn();passed++;console.log('PASS '+name);}
const army=(owner='wei')=>({id:'occupation-test',owner,hero:null,deputies:[],statuses:[],troops:300});

test('边军整备只影响完成后的魏军新占领，旧整备和蜀国不变',()=>{
  const t=T.find(ID);assert(t);assert.equal(t.effects.occupationRecoveryReduction,15);
  const s=make('wei'),old=E.city(s,'chencang'),target=E.city(s,'yangping');
  s.time=100;old.recoveryUntil=145;
  G.beginCaptureRecovery(s,army(),target,[]);assert.equal(target.recoveryUntil,145);
  s.research.wei.completed.push(ID);
  G.beginCaptureRecovery(s,army(),target,[]);assert.equal(target.recoveryUntil,130);
  assert.equal(old.recoveryUntil,145,'不改之前已经占领的据点');
  G.beginCaptureRecovery(s,army('shu'),target,[]);assert.equal(target.recoveryUntil,145);
  const loaded=copy(s);loaded.research.wei.completed=loaded.research.wei.completed.filter(id=>id!==ID);
  assert.equal(old.recoveryUntil,145);assert.equal(loaded.cities.find(c=>c.id===old.id).recoveryUntil,145);
});

test('与占城技能效果叠加，最低零，免整备不受影响',()=>{
  const s=make('wei'),c=E.city(s,'yangping');s.time=100;s.research.wei.completed.push(ID);
  G.beginCaptureRecovery(s,army(),c,[{handler:'captureRecovery',factor:.6,duration:3}]);
  assert.equal(c.recoveryUntil,100);assert.equal(c.recoveryFactor,undefined);
  G.beginCaptureRecovery(s,army(),c,[{handler:'captureRecovery',factor:.6,duration:20}]);
  assert.equal(c.recoveryUntil,105);assert.equal(c.recoveryFactor,.6);
  G.beginCaptureRecovery(s,army(),c,[{handler:'captureRecovery',factor:.6,duration:15}]);
  assert.equal(c.recoveryUntil,100);assert.equal(c.recoveryFactor,undefined);
  G.beginCaptureRecovery(s,{...army(),skipTechCaptureRecovery:true},c,[]);
  assert.equal(c.recoveryUntil,100);assert.equal(c.recoveryFactor,undefined);
});

test('魏军实际占领后缩短整备，读档保留原结束时间',()=>{
  const s=make('wei'),from=E.city(s,'chencang'),target=E.city(s,'yangping');
  s.research.wei.completed.push('jf_wei_yongliang_farming','jf_wei_border_rotation',ID,'wellfields','terraces');
  from.troops=5000;from.grain=100000;from.money=100000;target.troops=0;
  assert(E.send(s,from.id,target.id,.2,null));s.armies[s.armies.length-1].progress=1;E.tick(s,.25);
  assert.equal(target.owner,'wei');assert.equal(target.recoveryUntil-s.time,30);
  const loaded=E.validate(copy(s));assert.equal(E.city(loaded,target.id).recoveryUntil,target.recoveryUntil);
});
console.log(`${passed} 九伐占领整备 tests passed`);
