const assert=require('node:assert/strict');
const E=require('../src/engine.js');
const G=require('../src/scenario-war.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-10,`${a} != ${b}`);

{
  const s=E.createGame();
  const own=E.recruitQuote(s,'huang','jiangling','xu');
  assert.equal(own.ok,true);near(own.baseChance,.5);near(own.chance,.65);
  const ordinary=E.recruitQuote(s,'huang','jiangling','zhao');near(ordinary.chance,.5);
  const enemy=E.recruitQuote(s,'huang','xiangyang','xu');assert.equal(enemy.ok,true);assert.equal(enemy.fromEnemyCity,true);assert.equal(enemy.destination,'shangyong');near(enemy.chance,.7);
  assert.equal(E.recruitQuote(s,'huang','xiangyang','zhao').reason,'city-owner');
}

{
  const s=E.createGame();s.rngState=1000;
  const before=s.tokens,q=E.attemptRecruit(s,'huang','jiangling','zhao');
  assert.equal(q.ok,true);assert.equal(q.success,false);assert.equal(s.tokens,before-1);assert.equal(s.heroes.find(h=>h.id==='huang').owner,null);
  s.rngState=1;const success=E.attemptRecruit(s,'huang','jiangling','xu');assert.equal(success.success,true);assert.equal(s.heroes.find(h=>h.id==='huang').owner,'shu');
}

{
  const s=G.create('何进').war,home=s.cities.find(c=>c.owner==='何进'&&c.id!=='hulao'),target={command:85,might:85,intelligence:85,politics:85,city:'puyang'};
  for(const id of ['xu','kuaiyue','sufei','caopi']){const h=s.heroes.find(h=>h.id===id);h.owner='何进';h.city=home.id;h.army=null;h.transfer=null;h.retreat=null;}
  near(E.recruitmentChance(s,'何进',.4,target,'kuaiyue'),.5);
  near(E.recruitmentChance(s,'何进',.4,target,'sufei'),.5);
  near(E.recruitmentChance(s,'何进',.4,target,'caopi'),.5);
  near(E.recruitmentChance(s,'何进',.4,{...target,command:60,might:60,intelligence:60,politics:60},'sufei'),.4);
  near(E.recruitmentChance(s,'何进',.4,{...target,command:60,might:60,intelligence:60,politics:60},'caopi'),.4);
  near(E.recruitmentChance(s,'何进',.4,target,'xu'),.6);
}

{
  const s=G.create('张角').war,zhanglu=s.heroes.find(h=>h.id==='zhanglu');
  for(const c of s.cities)if(c.owner==='何进')c.owner=null;s.cities.find(c=>c.id==='hanzhong').owner='何进';const cao=s.heroes.find(h=>h.id==='cao');cao.owner='何进';cao.city='hanzhong';cao.army=null;cao.transfer=null;s.rngState=8;
  const beforeTokens=s.tokens,q=E.aiRecruit(s,'何进');
  assert.equal(q.heroId,'zhanglu');near(q.chance,.3);assert.equal(q.success,true);assert.equal(zhanglu.owner,'何进');assert.equal(s.tokens,beforeTokens);near(s.aiRecruitReadyAt['何进'],60);
  assert.equal(E.aiRecruit(s,'何进').reason,'cooldown');
}

{
  const choices=new Set();for(let seed=1;seed<=30;seed++){const s=G.create('张角').war;s.cities.find(c=>c.id==='hanzhong').owner='何进';const yan=s.heroes.find(h=>h.id==='yanbaihu');yan.city=yan.arrival.city='hanzhong';s.rngState=(seed*2654435761)>>>0;choices.add(E.aiRecruit(s,'何进').heroId);E.validate(JSON.parse(JSON.stringify(s)));}assert(choices.size>1,'AI应按需求权重在多个合理目标间选择');
}

console.log('PASS 招募官选择、关系概率、失败耗令、AI招募、荐龙敌城资格及四项使者技能');
