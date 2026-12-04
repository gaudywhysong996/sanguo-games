const assert=require('node:assert/strict');
const E=require('../src/engine.js'),T=require('../src/technologies.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const id='jf_wei_mingzun',preceding='jf_wei_ruler_death',expedition=T.find('jf_wei_expedition');
function setup(time=4199){const s=make('shu');s.time=3900;E.tick(s,.01);s.time=time;assert(s.research.wei.completed.includes(preceding));return s;}
function tick(s){E.tick(s,.25);}
function has(s){return s.research.wei.completed.includes(id);}
let s=setup(),hero=s.heroes.find(h=>h.id==='sima'),politics=hero.politics,before=E.technologyEffects(s,'wei',expedition).sortieGrainReduction;
tick(s);assert(!has(s));s.time=4200;tick(s);assert(has(s));assert.equal(hero.politics,politics+2);assert(Math.abs(E.technologyEffects(s,'wei',expedition).sortieGrainReduction-before-.05)<1e-8);
const loaded=E.validate(copy(s)),again=E.validate(copy(loaded));tick(again);assert.equal(again.heroes.find(h=>h.id==='sima').politics,politics+2);assert.equal(again.research.wei.completed.filter(x=>x===id).length,1);
for(const name of ['sima','caoshuang']){const x=setup(4200);x.heroes.find(h=>h.id===name).owner='shu';tick(x);assert(!has(x),name);x.heroes.find(h=>h.id===name).owner='wei';tick(x);assert(has(x),name);}
const blocked=setup(4200);blocked.research.wei.completed.push('jf_wei_gaopingling');tick(blocked);assert(!has(blocked));
console.log('PASS 名尊权移：时间、双武将归属、前置、政变阻止、科技和政治改善与存档幂等');
