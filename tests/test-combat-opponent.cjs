const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readBrowserSource} = require('./browser-source.cjs');

const ctx = vm.createContext({console, structuredClone});
for (const file of ['heroes.js', 'world-map.js', 'skills.js', 'effects.js', 'units.js', 'technologies.js']) {
  vm.runInContext(readBrowserSource(file), ctx);
}
vm.runInContext(readBrowserSource('engine.js').replace('const api={', 'const api={combatOpponent,'), ctx);
const E = ctx.GameEngine;
const s = require('./testing-fixtures.cjs').fundedGame(E);
const city = E.city(s, 'jiangling');
assert(E.send(s, 'xiangyang', city.id, .4, 'xia'));
const template = s.armies[0];
const xia = s.heroes.find(h => h.id === 'xia');
const cao = s.heroes.find(h => h.id === 'cao');
Object.assign(xia, {command: 90, might: 90});
Object.assign(cao, {command: 90, might: 90});
const army = (id, hero) => ({...template, id, hero, to: city.id, progress: 1, fieldTarget: null});
const first = army('c', 'xia'), second = army('a', 'xia'), third = army('b', 'cao');

s.armies = [];
assert.equal(E.combatOpponent(s, city), null);
s.armies = [first];
assert.equal(E.combatOpponent(s, city), first);
for (const order of [[first, second, third], [third, first, second], [second, third, first]]) {
  s.armies = order;
  assert.equal(E.combatOpponent(s, city), second, 'equal strength chooses the lowest ID');
}
cao.command = 110;
assert.equal(E.combatOpponent(s, city), third, 'higher combat strength outranks ID');
cao.injuryRemaining = 120;
assert.equal(E.combatOpponent(s, city), second, 'injury is reflected by the next selection');
second.troops = 0;
assert.equal(E.combatOpponent(s, city), first, 'defeated armies are excluded');
const before = JSON.stringify(s);
E.combatOpponent(s, city);
assert.equal(JSON.stringify(s), before, 'selection must not mutate state or consume randomness');
console.log('PASS siege opponent selection preserves strength, tie order and live state');
