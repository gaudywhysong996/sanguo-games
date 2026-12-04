#!/usr/bin/env node
'use strict';

// engine 依赖校验器：固化「从 engine.js 拆模块」时最易出错的注入配置检查。
//
// 用法：
//   node tools/check-engine-deps.cjs src/engine-production.js   # 校验单个模块
//   node tools/check-engine-deps.cjs --all                       # 校验登记的模块
//   node tools/check-engine-deps.cjs --scan <起始行> <结束行>      # 拆块前扫描依赖与晚装配绑定
//
// 原理（与本次拆分实践一致）：
//   1. 建立 engine.js 的完整顶层绑定清单——function 声明、单/多声明 const、let、
//      `const {a,b}=X` 析构绑定（含跨行续行）。
//   2. 去掉目标源码里的注释与字符串，取标识符集合，与清单求交，得到「跨文件引用」。
//   3. 与模块内已提供的名字比对：`const {...}=deps` 析构、`deps.xxx` 读取、
//      `function xxx(...args){return deps.xxx(...args)}` 转发函数，以及模块自身的
//      function/const/let 局部定义。差值即「引用但未注入」的漏配。
//   4. `--scan` 额外标注「定义在块之后的 const」：这类依赖直接注入会在装配阶段 TDZ，
//      必须走运行期 getter + 转发函数（参见 engine-skill-events 的 tickEventCandidates）。
//
// 退出码：0=无漏配；1=存在漏配或用法错误。只读源码，不写任何文件。

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ENGINE_JS = path.join(ROOT, 'src', 'engine.js');
const EXTRACTED = ['engine-production.js', 'engine-combat.js', 'engine-battle-events.js', 'engine-actions.js', 'engine-field-duel.js'];

// ---------- 源码净化：去掉行注释、块注释、'...'/"..." 字符串 ----------
function strip(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const end = src.indexOf('*/', i + 2); i = end >= 0 ? end + 2 : src.length; continue; }
    if (c === '"' || c === "'") {
      const q = c; let j = i + 1;
      while (j < src.length) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === q) break; j++; }
      i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

// ---------- engine.js 顶层绑定清单 ----------
// 返回 Map<name, {ln, kind}>；kind: 'func' | 'const'（let 与 const 都记成 const，关键是行号）。
function engineBindings() {
  const lines = fs.readFileSync(ENGINE_JS, 'utf8').split('\n');
  const reg = new Map();
  const add = (name, ln, kind) => {
    if (/^[A-Za-z_$][\w$]*$/.test(name) && !reg.has(name)) reg.set(name, { ln, kind });
  };
  let inDest = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fn = line.match(/^  function ([A-Za-z0-9_]+)\(/);
    if (fn) { add(fn[1], i + 1, 'func'); continue; }
    if (/^  const \{/.test(line)) {
      inDest = true;
      const eq = line.indexOf('=');
      const decl = eq >= 0 ? line.slice(0, eq) : line;
      for (const m of decl.slice(decl.indexOf('{') + 1).matchAll(/[A-Za-z_$][\w$]*/g)) add(m[0], i + 1, 'const');
      if (/}=/.test(line)) inDest = false;
      continue;
    }
    if (inDest) {
      for (const m of line.matchAll(/[A-Za-z_$][\w$]*/g)) add(m[0], i + 1, 'const');
      if (/}=/.test(line)) inDest = false;
      continue;
    }
    if (/^  (const|let) /.test(line)) {
      const body = line.slice(8);
      const re = /(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g;
      let m;
      while ((m = re.exec(body))) add(m[1], i + 1, 'const');
    }
  }
  return reg;
}

// ---------- 模块自检 ----------
// 模块自身定义（工厂内 4 空格缩进）：function 声明 + const/let 单声明/多声明。析构的 deps 另算。
function moduleLocals(src) {
  const locals = new Set();
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    let m = line.match(/^function ([A-Za-z0-9_]+)\(/);
    if (m) { locals.add(m[1]); continue; }
    if (/^(const|let) /.test(line)) {
      const body = line.slice(line.indexOf(' ') + 1);
      const re = /(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g;
      let d;
      while ((d = re.exec(body))) locals.add(d[1]);
    }
  }
  return locals;
}

function providedNames(src) {
  const provided = new Set();
  const dm = src.match(/const \{([^}]*)\}=deps/);
  if (dm) for (const t of dm[1].match(/[A-Za-z_$][\w$]*/g)) provided.add(t);
  for (const m of src.matchAll(/deps\.([A-Za-z_$][\w$]*)/g)) provided.add(m[1]);
  for (const m of src.matchAll(/function ([A-Za-z_$][\w$]*)\(\.\.\.args\)\{return deps\.\1\(/g)) provided.add(m[1]);
  return provided;
}

// 属性访问与对象字面量中的显式键不是外部绑定。
function realRefs(src, registry) {
  const refs = new Set();
  for (const name of registry.keys()) {
    const re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
    let m;
    let any = false;
    while ((m = re.exec(src))) {
      const prev = m.index > 0 ? src[m.index - 1] : '';
      const before = src.slice(0, m.index).trimEnd().at(-1);
      const after = src.slice(re.lastIndex).trimStart()[0];
      if (prev !== '.' && !(after === ':' && (before === '{' || before === ','))) { any = true; break; }
    }
    if (any) refs.add(name);
  }
  return refs;
}

function checkModule(rel) {
  const file = path.join(ROOT, 'src', rel);
  if (!fs.existsSync(file)) { console.error('缺失模块文件：src/' + rel); return 1; }
  const registry = engineBindings();
  const stripped = strip(fs.readFileSync(file, 'utf8'));
  const refs = realRefs(stripped, registry);
  const provided = providedNames(stripped);
  const locals = moduleLocals(stripped);
  const missing = [...refs].filter(n => !provided.has(n) && !locals.has(n)).sort();
  console.log('校验 src/' + rel + '：');
  console.log('  跨文件引用 ' + refs.size + '，已提供 ' + provided.size + '，模块局部 ' + locals.size);
  if (missing.length) { console.error('  漏配依赖：' + missing.join(' ')); return 1; }
  console.log('  无漏配依赖。');
  return 0;
}

function scan(start, end) {
  const lines = fs.readFileSync(ENGINE_JS, 'utf8').split('\n');
  if (!(start >= 1 && end >= start && end <= lines.length)) { console.error('行范围无效：' + start + '-' + end); return 1; }
  const registry = engineBindings();
  const body = strip(lines.slice(start - 1, end).join('\n'));
  const tokens = new Set(body.match(/[A-Za-z_$][\w$]*/g) || []);
  const defined = [], deps = [];
  for (const [n, d] of registry) {
    if (d.ln >= start && d.ln <= end) defined.push(n);
    else if (tokens.has(n)) deps.push({ n, ...d });
  }
  deps.sort((a, b) => a.ln - b.ln);
  console.log('扫描 engine.js ' + start + '-' + end + ' 行：');
  console.log('  块内定义(' + defined.length + ')：' + defined.join(' '));
  console.log('  依赖(' + deps.length + ')：');
  for (const d of deps) {
    const late = d.ln > end;
    console.log('    ' + String(d.ln).padStart(5) + ' ' + d.kind.padEnd(5) + ' ' + d.n + (late && d.kind === 'const' ? '  <-- 块后 const，需 getter 转发' : (late ? '  <-- 块后 function（可直注）' : '')));
  }
  return 0;
}

function usage() {
  console.log('用法：');
  console.log('  node tools/check-engine-deps.cjs src/engine-production.js');
  console.log('  node tools/check-engine-deps.cjs --all');
  console.log('  node tools/check-engine-deps.cjs --scan <起始行> <结束行>');
}

// ---------- CLI ----------
const args = process.argv.slice(2);
let code = 0;
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage(); code = args.length === 0 ? 1 : 0;
} else if (args[0] === '--all') {
  for (const rel of EXTRACTED) code |= checkModule(rel);
} else if (args[0] === '--scan' && args.length === 3) {
  code = scan(Number(args[1]), Number(args[2]));
} else if (args.length === 1 && /^src\/engine[A-Za-z0-9-]*\.js$/.test(args[0])) {
  code = checkModule(args[0].replace(/^src\//, ''));
} else {
  usage(); code = 1;
}
process.exit(code);
