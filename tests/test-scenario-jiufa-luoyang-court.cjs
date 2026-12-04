const assert=require('node:assert/strict'),E=require('../src/engine.js');
const {make,copy}=require('./jiufa-fixtures.cjs');
const id='jf_wei_luoyang_court';
const s=make('shu');s.time=4399;E.tick(s,0);assert(!s.research.wei.completed.includes(id));
s.time=4400;E.tick(s,0);assert(s.research.wei.completed.includes(id));assert(Math.abs(E.technologyBonus(s,'wei','moneySpeed')-.1)<1e-9);
const restored=E.validate(copy(s));assert.equal(restored.research.wei.completed.filter(x=>x===id).length,1);assert(Math.abs(E.technologyBonus(restored,'wei','moneySpeed')-.1)<1e-9);
restored.time+=200;assert.equal(E.technologyBonus(restored,'wei','moneySpeed'),0);
console.log('PASS 洛阳议政触发、税收窗口与读档');
