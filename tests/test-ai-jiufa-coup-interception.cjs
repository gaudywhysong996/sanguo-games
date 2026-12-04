const assert=require('node:assert/strict');
const T=require('../src/technologies.js');
const {copy,engineExposing}=require('./jiufa-fixtures.cjs');
const E=engineExposing('advanceJiufaCoup','unitHostile');
const rules=T.find('jf_wei_gaopingling').trigger;
const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
for(const time of [6000,6300]){s.time=time;E.tick(s,0);}
s.time=6300+rules.hanguSortieAt;E.advanceJiufaCoup(s);
const rebel=s.armies.find(a=>a.jiufaCoupWave===-1),luoyang=E.city(s,'luoyang');
assert(rebel&&rebel.owner==='wei'&&E.unitHostile(s,rebel,luoyang));
rebel.progress=.5;Object.assign(luoyang,{troops:2500,grain:20000,money:10000,morale:100});
const rng=s.rngState;
assert(E.aiInterceptColumns(s,'wei'),'AI 应当识别同势力保皇军并尝试拦截');
assert(s.armies.some(a=>a.sallyHome==='luoyang'&&a.to==='hangu'));
assert.equal(s.rngState,rng,'防守决策不消耗随机数');
E.validate(copy(s));
console.log('PASS AI intercepts same-owner hostile coup army');
