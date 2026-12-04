const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const {make,copy}=require('./jiufa-fixtures.cjs');

const id='jf_wei_changan_review',due=5700;
const quote=(s,site)=>E.expeditionGrain(100,s,E.city(s,site));
const s=make('shu');
s.time=due-.25;E.tick(s,0);
assert(s.research.wei.completed.includes('jf_wei_luoyang_court'));
assert(!s.research.wei.completed.includes(id));
const weiGrain=quote(s,'changan'),shuGrain=quote(s,'hanzhong');
const expedition=E.factionTechnologies(s,'wei').find(t=>t.id==='jf_wei_expedition');
const permanent=E.technologyEffects(s,'wei',expedition).sortieGrainReduction;
s.time=due;E.tick(s,0);
assert.equal(s.research.wei.eventAt[id],due);
assert(!s.research.shu.completed.includes(id));
assert.equal(quote(s,'changan'),weiGrain-30);
assert.equal(quote(s,'hanzhong'),shuGrain);
assert.equal(E.technologyEffects(s,'wei',expedition).sortieGrainReduction,permanent);

const loaded=E.validate(copy(s));
loaded.time=due+99.75;
assert.equal(quote(loaded,'changan'),weiGrain-30);
loaded.time=due+100;E.tick(loaded,0);
assert.equal(quote(loaded,'changan'),weiGrain);
assert.equal(loaded.research.wei.eventAt[id],due);

const delayed=make('wei');
const changan=E.city(delayed,'changan');
changan.owner='shu';delayed.time=due;E.tick(delayed,0);
assert(!delayed.research.wei.completed.includes(id));
changan.owner='wei';delayed.time+=250;E.tick(delayed,0);
assert.equal(delayed.research.wei.eventAt[id],due+250);

const blocked=make('shu');
blocked.heroes.find(h=>h.id==='caoshuang').owner='shu';
blocked.time=due;E.tick(blocked,0);
assert(!blocked.research.wei.completed.includes(id));
console.log('PASS 长安校阅：前置、长安归属、两国粮耗、100秒边界与读档');
