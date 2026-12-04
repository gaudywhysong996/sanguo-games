const S = require('../src/skills.js');
const rows = [];
for (const def of S.registry.list) {
  for (const rule of def.rules) {
    if (rule.hook !== 'cast' || !rule.when?.unitKind?.includes('city')) continue;
    rows.push({
      id: def.id, name: def.name, scope: rule.scope, cd: def.cooldown, uses: def.maxUses,
      when: rule.when, condition: rule.condition,
      effects: rule.effects.map(e => ({
        kind: e.kind, handler: e.handler, selector: e.selector, requires: e.requires,
        choices: e.choices?.map(c => ({ id: c.id, selector: c.selector, statuses: c.statuses, guard: c.guard, production: c.production, cityBranches: c.cityBranches })),
        packets: e.packets, target: e.target, status: e.status, armyStatus: e.armyStatus,
        money: e.money, grain: e.grain, ratio: e.ratio, mode: e.mode
      }))
    });
  }
}
console.log(JSON.stringify(rows, null, 1));
console.error('count', rows.length);
