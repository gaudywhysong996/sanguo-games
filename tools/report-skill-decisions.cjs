// Refresh only the generated status block; confirmed rules are maintained by hand.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const specs = require('../data/skill-specifications.json');
const remaining = specs.skills.filter(s => s.implementation.status !== 'enabled');
const partial = remaining.filter(s => s.implementation.status === 'partial').length;
const cell = value => String(value ?? '').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');
const lines = [
  '## 技能实现状态（自动生成）',
  '',
  `完整接入 ${specs.skills.length - remaining.length}/${specs.skills.length}；部分实现 ${partial}；未启用 ${remaining.length - partial}。`,
  '',
  '来源：`data/skill-specifications.json`。运行 `node tools/report-skill-decisions.cjs --write` 仅刷新本区块，区块外的已确认规则和人工说明保留。',
];

if (remaining.length) {
  lines.push('', '|规格ID|武将 · 技能|现状|原始问题／实施核对|原文与规格|', '|---|---|---|---|---|');
  for (const skill of remaining) {
    const issues = (skill.openIssues ?? []).map(issue =>
      `${issue.questionId}：${issue.detail}${issue.resolution?.status === 'resolved' ? '（已解决）' : ''}`
    ).join('；');
    lines.push(`|${cell(skill.id)}|${cell(skill.heroName)} · ${cell(skill.name)}|${skill.implementation.status === 'partial' ? '部分实现' : '未启用'}|${cell(issues || skill.implementation.detail)}|[规格](SKILL_SPECIFICATIONS.md#skill-${skill.id.replaceAll('.', '-')})|`);
  }
} else {
  lines.push('', '当前没有未完整接入的技能条目。逐技能决策与验收重点见机器源对应条目。');
}

const report = lines.join('\n') + '\n';
if (process.argv.includes('--write')) {
  const file = path.join(__dirname, '../docs/SKILL_PENDING_DECISIONS.md');
  const source = fs.readFileSync(file, 'utf8');
  const startMarker = '<!-- skill-decision-report:start -->';
  const endMarker = '<!-- skill-decision-report:end -->';
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker);
  if (start < 0 || end < start + startMarker.length ||
      source.indexOf(startMarker, start + startMarker.length) !== -1 ||
      source.indexOf(endMarker, end + endMarker.length) !== -1) {
    throw Error('技能决策清单的生成区块标记缺失、重复或顺序无效；保留原文，拒绝整页覆盖。');
  }
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const replacement = eol + report.replaceAll('\n', eol);
  const result = source.slice(0, start + startMarker.length) + replacement + source.slice(end);
  if (result !== source) fs.writeFileSync(file, result);
} else {
  console.log(report.trimEnd());
}
