// The planning snapshot is the denominator. Families overlap; complete means the whole skill is enabled.
const fs=require('node:fs'),path=require('node:path');
const specs=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/skill-specifications.json'),'utf8'));
const count=(rows,status)=>rows.filter(s=>s.implementation.status===status).length;
const complete=count(specs.skills,'enabled'),partial=count(specs.skills,'partial');
const lines=[`完整接入 ${complete}/${specs.skills.length}；部分实现 ${partial}；未启用 ${specs.skills.length-complete-partial}。`,
  '', '按完整技能统计，同一技能可跨类别，类别数量不可相加。基础接口已存在不计为完整技能；SIEGE指原清单的攻城贡献，刘璝/高干的驻守减损归在MOD。',
  '', '|代号|公共机制|总数|完整|部分|未启用|','|---|---|---:|---:|---:|---:|'];
for(const [id,family] of Object.entries(specs.recipeFamilies)){
  const rows=specs.skills.filter(s=>s.recipeFamilies.includes(id)),enabled=count(rows,'enabled'),part=count(rows,'partial');
  lines.push(`|${id}|${family.name}|${rows.length}|${enabled}|${part}|${rows.length-enabled-part}|`);
}
const report=lines.join('\n');
if(process.argv.includes('--write')){
  const file=path.join(__dirname,'../docs/SKILL_SPECIFICATIONS.md'),source=fs.readFileSync(file,'utf8'),start=source.indexOf('## 复用机制统计'),end=source.indexOf('\n## ',start+1);
  if(start<0||end<0)throw Error('规格清单缺少统计边界');
  fs.writeFileSync(file,source.slice(0,start)+'## 复用机制统计\n\n'+report+'\n\n由 `node tools/report-skill-progress.cjs --write` 按结构化清单刷新；不修改技能原文或运行目录。\n'+source.slice(end));
}
console.log(report);
