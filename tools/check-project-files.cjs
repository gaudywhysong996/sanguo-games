#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const targets = [
  'index.html',
  'src/engine.js',
  'src/technologies.js',
  'tests/test-engine.cjs',
  'docs/DEVELOPMENT.md',
];

const problems = [];
for (const rel of targets) {
  const abs = path.join(root, rel);
  let stats = null;
  try {
    stats = fs.statSync(abs);
  } catch {
    problems.push(`缺失文件：${rel}`);
    continue;
  }
  if (!stats.isFile()) {
    problems.push(`不是普通文件：${rel}`);
  }
}

if (problems.length > 0) {
  for (const line of problems) console.error(line);
  process.exit(1);
}
console.log('项目文件检查通过：5 个必需文件均存在且为普通文件。');
process.exit(0);
