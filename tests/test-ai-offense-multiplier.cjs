const assert=require('node:assert/strict');
const E=require('../src/engine.js'),G=require('../src/scenario-war.js'),S190=require('../src/scenario-190.js');

const w184=G.create(null).war,w190=G.forScenario(S190).create(null).war,jx=E.createGame({observer:true});
const before=JSON.stringify([w184,w190,jx]);
const neutral=w184.cities.find(c=>!c.owner),han=w184.cities.find(c=>c.owner==='何进');
const base=E.factionPolicy(w184,'张角').attackChance,normalNeutral=E.aiOffenseChance(w184,'张角',neutral),normalHan=E.aiOffenseChance(w184,'张角',han);
try{
  assert.equal(E.setAiOffenseMultiplier('yellow-turbans-184','张角',.4),.4);
  assert.equal(E.factionPolicy(w184,'张角').attackChance,base,'君主倾向仍按原公式');
  assert.equal(E.aiOffenseChance(w184,'张角',neutral),normalNeutral*.4);
  assert.equal(E.aiOffenseChance(w184,'张角',han),normalHan*.4,'先叠加功业并封顶，再降低最终概率');
  assert.equal(E.aiOffenseMultiplier(w184,'何进'),1);
  assert.equal(E.aiOffenseMultiplier(w190,'董卓'),1);
  E.setAiOffenseMultiplier('coalition-190','董卓',.3);
  assert.equal(E.aiOffenseMultiplier(w190,'董卓'),.3);
  E.setAiOffenseMultiplier('jingxiang','wei',0);
  assert.equal(E.aiOffenseChance(jx,'wei',null),0);
  for(const value of [-.1,1.1,NaN,Infinity,'0.5',undefined])assert.throws(()=>E.setAiOffenseMultiplier('yellow-turbans-184','张角',value));
  assert.throws(()=>E.setAiOffenseMultiplier('unknown','张角',.4));
  assert.throws(()=>E.setAiOffenseMultiplier('yellow-turbans-184','',.4));
  assert.equal(JSON.stringify([w184,w190,jx]),before,'配置不写战局或消耗随机数');
  E.setAiOffenseMultiplier('yellow-turbans-184','张角',null);
  assert.equal(E.aiOffenseChance(w184,'张角',neutral),normalNeutral);
}finally{
  for(const [scenario,owner] of [['yellow-turbans-184','张角'],['coalition-190','董卓'],['jingxiang','wei']])E.setAiOffenseMultiplier(scenario,owner,null);
}
console.log('PASS 剧本与势力的末端出兵倍率、君主倾向保留及存档隔离');

// 戍边：马腾开局的功业倍率只从战役状态推导，读档、多战局与跨势力失效都不依赖运行期配置表。
const copy=x=>JSON.parse(JSON.stringify(x));
{
  const w=G.create(null).war,mt='马腾',target=w.cities.find(c=>c.owner==='何进');
  assert(w.research[mt].completed.includes('mt_shoubian'),'开局授予戍边');
  const plain=copy(w);plain.research[mt].completed=plain.research[mt].completed.filter(id=>id!=='mt_shoubian');
  assert.equal(E.aiOffenseMultiplier(w,mt),.3);
  assert(E.aiOffenseChance(w,mt,target)>0);
  assert.equal(E.aiOffenseChance(w,mt,target),E.aiOffenseChance(plain,mt,target)*.3);
  assert.equal(E.aiOffenseChance(w,mt,null),E.aiOffenseChance(plain,mt,null)*.3);
  assert.equal(E.factionAttackWeight(w,mt,target.owner),E.factionAttackWeight(plain,mt,target.owner),'只改出兵门控，不改选目标权重');
  assert.equal(E.aiOffenseMultiplier(w,'张角'),1,'其余势力不受影响');
  const reloaded=E.validate(copy(w));
  assert.equal(reloaded.research[mt].completed.filter(id=>id==='mt_shoubian').length,1,'读档不重复授予');
  assert.equal(E.aiOffenseMultiplier(reloaded,mt),.3,'读档后倍率保留');
  const other=copy(w);other.research[mt].completed.push('mt_guanlong');
  assert.equal(E.aiOffenseMultiplier(other,mt),.3,'其他功业不会提前解除');
  const coalition=copy(w);coalition.research['何进'].completed.push('han_coalition');
  assert.equal(E.aiOffenseMultiplier(coalition,mt),1,'州郡合讨触发后永久失效');
  assert.equal(E.aiOffenseChance(coalition,mt,target),E.aiOffenseChance(plain,mt,target));
  assert.doesNotThrow(()=>E.validate(coalition));
  const w190=G.forScenario(S190).create(null).war;
  assert(!w190.research['马腾'].completed.includes('mt_shoubian'),'190 独立树不授予');
  assert.equal(E.aiOffenseMultiplier(w190,'马腾'),1);
  E.setAiOffenseMultiplier('yellow-turbans-184',mt,.5);
  assert.equal(E.aiOffenseMultiplier(w,mt),.15,'运行期配置与功业倍率相乘');
  E.setAiOffenseMultiplier('yellow-turbans-184',mt,null);
  assert.equal(E.aiOffenseMultiplier(w,mt),.3);
  console.log('PASS 戍边开局授予、倍率×0.3、读档保留与州郡合讨后失效');
}

// 公孙瓒 184 树的戍边与马腾共用同一套倍率推导，只是目录条目不同。
{
  const w=G.create(null).war,gz='公孙瓒',target=w.cities.find(c=>c.owner==='何进');
  assert(w.research[gz].completed.includes('gs_shoubian'),'开局授予公孙瓒戍边');
  const plain=copy(w);plain.research[gz].completed=plain.research[gz].completed.filter(id=>id!=='gs_shoubian');
  assert.equal(E.aiOffenseMultiplier(w,gz),.3);
  assert.equal(E.aiOffenseChance(w,gz,target),E.aiOffenseChance(plain,gz,target)*.3);
  assert.equal(E.factionAttackWeight(w,gz,target.owner),E.factionAttackWeight(plain,gz,target.owner),'只改出兵门控，不改选目标权重');
  assert.equal(E.aiOffenseMultiplier(w,'马腾'),.3,'同一战局内两队各自生效');
  assert.equal(E.validate(copy(w)).research[gz].completed.filter(id=>id==='gs_shoubian').length,1,'读档不重复授予');
  const other=copy(w);other.research[gz].completed.push('gs_frontier');
  assert.equal(E.aiOffenseMultiplier(other,gz),.3,'其他功业不会提前解除');
  const coalition=copy(w);coalition.research['何进'].completed.push('han_coalition');
  assert.equal(E.aiOffenseMultiplier(coalition,gz),1,'州郡合讨触发后永久失效');
  assert.equal(E.aiOffenseMultiplier(coalition,'马腾'),1);
  assert.equal(E.aiOffenseChance(coalition,gz,target),E.aiOffenseChance(plain,gz,target));
  assert.doesNotThrow(()=>E.validate(coalition));
  const w190=G.forScenario(S190).create(null).war;
  assert(!w190.research[gz].completed.includes('gs_shoubian'),'190 独立树不授予');
  assert.equal(E.aiOffenseMultiplier(w190,gz),1);
  console.log('PASS 公孙瓒戍边开局授予、倍率×0.3、读档保留与州郡合讨后失效');
}

// 筑城高垒：刘焉的出兵倍率×0.7 与守城减伤同在扫清州境后失效，到期只认本势力的完成记录。
{
  const w=G.create(null).war,ly='刘焉',target=w.cities.find(c=>c.owner==='张角');
  assert(w.research[ly].completed.includes('ly_buildWalls'),'开局授予筑城高垒');
  const plain=copy(w);plain.research[ly].completed=plain.research[ly].completed.filter(id=>id!=='ly_buildWalls');
  assert.equal(E.aiOffenseMultiplier(w,ly),.7);
  assert.equal(E.aiOffenseChance(w,ly,target),E.aiOffenseChance(plain,ly,target)*.7);
  assert.equal(E.aiOffenseChance(w,ly,null),E.aiOffenseChance(plain,ly,null)*.7);
  assert.equal(E.factionAttackWeight(w,ly,target.owner),E.factionAttackWeight(plain,ly,target.owner),'只改出兵门控，不改选目标权重');
  assert.equal(E.aiOffenseMultiplier(w,'马腾'),.3,'同一战局内两队各自生效');
  assert.equal(E.aiOffenseMultiplier(E.validate(copy(w)),ly),.7,'读档后倍率保留');
  const other=copy(w);other.research[ly].completed.push('ly_hold');other.research[ly].lyHoldAt=other.time;
  assert.equal(E.aiOffenseMultiplier(other,ly),.7,'其他功业不会提前解除');
  assert.doesNotThrow(()=>E.validate(other));
  const rival=copy(w);rival.research['何进'].completed.push('ly_saojing');
  assert.equal(E.aiOffenseMultiplier(rival,ly),.7,'扫清州境按本势力完成判定，不跨势力到期');
  const sao=copy(w),sites=sao.cities.filter(c=>c.owner!==ly&&!E.isPass(c)).slice(0,3).map(c=>c.id);
  sao.research[ly].completed.push('ly_saojing');sao.research[ly].liuyanReignAt=sao.time;sao.research[ly].liuyanCities=sites;
  assert.equal(E.aiOffenseMultiplier(sao,ly),1,'扫清州境达成后永久失效');
  assert.equal(E.aiOffenseChance(sao,ly,target),E.aiOffenseChance(plain,ly,target));
  assert.doesNotThrow(()=>E.validate(sao));
  const w190=G.forScenario(S190).create(null).war;
  assert(!w190.research[ly].completed.includes('ly_buildWalls'),'190 独立树不授予');
  assert.equal(E.aiOffenseMultiplier(w190,ly),1);
  console.log('PASS 筑城高垒开局授予、出兵倍率×0.7、读档保留与扫清州境后失效');
}
