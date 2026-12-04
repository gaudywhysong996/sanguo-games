// Compare two audit-ai-behavior.cjs reports for the same scenario, mode and seed.
//   node tools/compare-ai-behavior.cjs <before.json> <after.json> [--only sorties,transfers]
// Values are read straight from the JSON, so the tool never touches the engine.
const fs = require('fs');

const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
const only = (() => { const i = process.argv.indexOf('--only'); return i < 0 ? null : process.argv[i + 1].split(','); })();
if (files.length !== 2) { console.error('usage: node tools/compare-ai-behavior.cjs before.json after.json'); process.exit(1); }

const load = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const a = load(files[0]), b = load(files[1]);
const same = (key, label) => {
  if (String(a[key]) !== String(b[key])) console.log(`注意：${label}不一致 ${a[key]} → ${b[key]}`);
};
same('scenario', '场景'); same('mode', '模式'); same('seed', '种子');
if (a.meta?.engineSha256 !== b.meta?.engineSha256) console.log(`引擎哈希 ${a.meta?.engineSha256?.slice(0, 12)} → ${b.meta?.engineSha256?.slice(0, 12)}`);

const num = v => typeof v === 'number';
const rows = [];
const walk = (prefix, left, right) => {
  const keys = [...new Set([...Object.keys(left || {}), ...Object.keys(right || {})])];
  for (const key of keys) {
    const l = left?.[key], r = right?.[key];
    if (num(l) || num(r)) {
      const an = num(l) ? l : 0, bn = num(r) ? r : 0;
      if (an !== bn) rows.push({ path: `${prefix}${key}`, before: +an.toFixed(2), after: +bn.toFixed(2), delta: +(bn - an).toFixed(2) });
    } else if (l && r && typeof l === 'object') walk(`${prefix}${key}.`, l, r);
    else if (JSON.stringify(l) !== JSON.stringify(r)) rows.push({ path: `${prefix}${key}`, before: JSON.stringify(l ?? null), after: JSON.stringify(r ?? null), delta: '—' });
  }
};
walk('counters.', a.counters, b.counters);
// Wall-clock and tick cost measure the machine, not the AI, so they are reported apart.
const summary = state => Object.fromEntries(Object.entries(state.summary).filter(([k, v]) => num(v) && k !== 'realSeconds'));
walk('summary.', summary(a), summary(b));

const listed = only ? rows.filter(row => only.some(o => row.path.includes(o))) : rows;
const width = Math.max(...listed.map(row => row.path.length), 8);
console.log(`${files[0].split(/[\\/]/).pop()} → ${files[1].split(/[\\/]/).pop()}（${a.scenario}/${a.mode}/seed ${a.seed}，${a.summary.gameSeconds}s vs ${b.summary.gameSeconds}s）`);
if (!listed.length) console.log('无计数差异');
for (const row of listed) console.log(`${row.path.padEnd(width)}  ${String(row.before).padStart(10)}  ${String(row.after).padStart(10)}  ${String(row.delta).padStart(9)}`);

const coverage = (state, side) => {
  const table = state.final?.commanderCoverage || {};
  return Object.entries(table).map(([f, row]) => `${f} ${row.withCommander}/${row.cities}`).join(' ');
};
console.log(`统兵官覆盖 前：${coverage(a)}\n统兵官覆盖 后：${coverage(b)}`);
for (const [label, state] of [['前', a], ['后', b]]) {
  const keys = Object.keys(state.final?.holdings || {});
  console.log(`${label}终局势力 ${keys.length}：${keys.map(f => `${f}${state.final.holdings[f].cities}城/${state.final.holdings[f].passes}关`).join('、')}（${state.summary.endReason}）`);
}
