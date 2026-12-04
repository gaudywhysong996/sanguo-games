// Regenerate the review table from the coefficient catalogue; no game writes.
const fs=require('node:fs'),path=require('node:path'),R=require('../src/relationships.js');
const name=id=>R.byId[id].name;
const label=e=>e.source==='draft'?'待核':e.source==='user'?'用户指定':e.source==='design'?'设计校正':e.source.startsWith('novel')?'演义参考':'史料参考';
const lines=['# 武将关系系数表（初稿）','','由 `node export-relationships.cjs` 生成；修改源文件relationships.js后重新导出。已接入玩家招募报价，系数不是成功率。详细算法、史料与限制见[关系说明](RELATIONSHIPS.md)。','',`当前${R.identities.length}名关系人物${R.identities.some(h=>h.relationshipOnly)?'（含'+R.identities.filter(h=>h.relationshipOnly).length+'名仅关系补录）':''} × ${R.leaders.length}名君主。非默认系数按下表覆盖；未列出的组合使用该行默认系数。批量任职倾向均为待核初稿，不等于逐条确认的历史关系。`,'','君主候选：'+R.leaders.map(name).join('、')+'。','','## 对君主的倾向','','|武将|默认|例外君主及系数|故主仍为势力君主时的限制|审阅说明|','|---|---:|---|---|---|'];
for(const h of R.identities){const p=R.profiles[h.id];lines.push(`|${h.name}${h.relationshipOnly?'（仅关系）':''}|${p.defaultLord}|${Object.entries(p.lords).filter(([id])=>id!==h.id).map(([id,e])=>`${name(id)} ×${e.coefficient}〔${label(e)}〕`).join('；')||'无'}|${p.loyalty.map(r=>`${name(r.leader)}：其他君主 ×${r.multiplier}，本人出使免此限制${r.acceptedLeaders?.length?'；认可继承者：'+r.acceptedLeaders.map(name).join('、'):''}`).join('；')||'未配置强忠诚限制'}|${p.note}|`);}
lines.push('','## 有向个人关系（目标 → 使者）','','只先收录一批特殊关系。未列出系数为1；单向不自动生成反向；没有关系传递。','','|目标|使者|系数|依据|说明|','|---|---|---:|---|---|');
for(const [target,edges] of Object.entries(R.personal))for(const [envoy,e] of Object.entries(edges))lines.push(`|${name(target)}|${name(envoy)}|${e.coefficient}|${R.sources[e.source].label}|${e.note}|`);
lines.push('','## 阶段性个人关系（未接入剧本）','','同一关系只能选择一个阶段；不指定时采用基础表。','','|阶段ID|目标|对象|系数|依据|说明|','|---|---|---|---:|---|---|');
for(const e of R.phases)lines.push(`|${e.id}|${name(e.target)}|${name(e.other)}|${e.coefficient}|${R.sources[e.source].label}|${e.note}|`);
fs.writeFileSync(path.join(__dirname,'../docs/RELATIONSHIP_TABLE.md'),lines.join('\n')+'\n');
console.log('已生成RELATIONSHIP_TABLE.md');
