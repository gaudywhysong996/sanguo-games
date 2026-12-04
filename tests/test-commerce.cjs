const assert=require('node:assert/strict'),E=require('../src/engine.js'),{createHarness}=require('./test-world-map.cjs');let passed=0;
function test(n,fn){try{fn();passed++;console.log('PASS '+n);}catch(e){process.exitCode=1;console.error('FAIL '+n+'\n'+e.stack);}}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),commerce=E.TECHNOLOGIES.filter(t=>t.branch==='commerce');
function game(){const s=E.createGame({rulers:{leaders:{shu:null,wei:null,wu:null}}});s.rngState=1;for(const c of s.cities){c.money=2000;c.grain=4000;c.rate=0;c.grainRate=0;c.governor=null;}return s;}
function tick(s,n){for(let i=0;i<n*4;i++){s.aiClock=0;E.tick(s,.25);}}
test('eleven commercial technologies expose complete prerequisites and their effects',()=>{assert.equal(commerce.length,11);const s=game();s.research.shu.completed=commerce.map(t=>t.id);E.validate(s);near(E.technologyBonus(s,'shu','money'),.48);near(E.technologyBonus(s,'shu','transferTime'),.2);near(E.technologyBonus(s,'shu','trainingMoney'),.15);near(E.technologyBonus(s,'shu','marchSpeed'),.08);near(E.technologyBonus(s,'shu','sortieGrainReduction'),.10);assert(E.TECHNOLOGIES.every(t=>t.moneyCost>0));});
test('research pays grain locally and money from own faction, source first',()=>{const s=game(),c=E.city(s,'jiangling');for(const x of s.cities)x.money=0;c.money=40;E.city(s,'yongan').money=160;E.city(s,'changan').money=10000;assert(E.startResearch(s,'shu','market',c.id).ok);near(c.grain,3800);near(E.factionMoney(s,'shu'),0);near(E.city(s,'changan').money,10000);const before=JSON.stringify(s);assert(!E.startResearch(s,'shu','market',c.id).ok);assert.equal(JSON.stringify(s),before);});
test('money shortage, missing prerequisites and insufficient grain are atomic',()=>{for(const kind of ['money','grain','prerequisite']){const s=game();if(kind==='money')for(const c of s.cities.filter(c=>c.owner==='shu'))c.money=0;if(kind==='grain')E.city(s,'jiangling').grain=199;const before=JSON.stringify(s);assert(!E.startResearch(s,'shu',kind==='prerequisite'?'mint':'market','jiangling').ok);assert.equal(JSON.stringify(s),before);}});
test('tax effects are derived and preserve public support, siege, occupation and pass stoppage',()=>{const s=game(),c=E.city(s,'jiangling'),base=E.moneyProduction(s,c);s.research.shu.completed=commerce.filter(t=>t.id!=='regionalMarkets').map(t=>t.id);near(E.moneyProduction(s,c),base*1.48);c.publicSupport=50;near(E.moneyProduction(s,c),base*1.48*.55);c.recoveryUntil=45;near(E.moneyProduction(s,c),base*1.48*.55*.4);E.send(s,'xiangyang',c.id,.5);s.armies[0].progress=1;near(E.moneyProduction(s,c),base*1.48*.55*.4*.5);c.publicSupport=19;near(E.moneyProduction(s,c),0);near(E.moneyProduction(s,E.city(s,'wuguan')),0);near(c.moneyRate*.72,base);});
test('郡县通市按直连同势力和平据点计税，四条路最多加18个百分点',()=>{
  const s=game(),c=E.city(s,'xiangyang'),neighbors=['wan','shangyong','jiangxia','jiangling'].map(id=>E.city(s,id));
  s.heroes=[];
  const base=E.moneyProduction(s,c);
  s.research.wei.completed=['market','bazaar','inn','postRoad','merchant','regionalMarkets'];
  near(E.moneyProduction(s,c),base*1.27);
  neighbors[1].owner='wei';
  near(E.moneyProduction(s,c),base*1.33);
  for(const neighbor of neighbors)neighbor.owner='wei';
  near(E.moneyProduction(s,c),base*1.39);
  const before=c.money;
  E.tick(s,.25);
  near(c.money-before,base*1.39*.25);
  neighbors[2].owner='wu';
  neighbors[3].owner='shu';
  const enemy={owner:'shu',from:'jiangling',to:neighbors[1].id,troops:200,progress:1};
  s.armies.push(enemy);
  near(E.moneyProduction(s,c),base*1.27);
  enemy.progress=.9;
  near(E.moneyProduction(s,c),base*1.33);
  enemy.to=c.id;enemy.progress=1;
  near(E.moneyProduction(s,c),base*1.21*.5);
});
test('九伐通市计入直连小据点，关口与后方不计入',()=>{
  const s=E.createMapGame({mapId:'jiufa',player:'shu',rngState:17});
  const city=E.city(s,'hanzhong'),rear=E.city(s,'shu-rear');
  s.research.shu.completed.push('market','bazaar','inn','postRoad','merchant');
  city.publicSupport=rear.publicSupport=100;city.money=rear.money=0;
  const base=E.moneyProduction(s,city),rearBase=E.moneyProduction(s,rear),taxFactor=1+E.technologyBonus(s,'shu','money');
  s.research.shu.completed.push('regionalMarkets');
  near(E.moneyProduction(s,city),base*(taxFactor+.12)/taxFactor);
  near(E.moneyProduction(s,rear),rearBase);
});
test('tax completion splits at exact time, reload neither pays again nor grants early',()=>{const s=game(),c=E.city(s,'jiangling');assert(E.startResearch(s,'shu','market',c.id).ok);tick(s,59.75);const copy=E.validate(JSON.parse(JSON.stringify(s))),before=c.money;E.tick(s,.5);E.tick(copy,.5);near(c.money-before,c.moneyRate*.72*(.25+1.05*.25));assert.deepEqual(copy,s);assert.deepEqual(s.research.shu.completed,['market']);});
test('commerce belongs to faction after funding city loss',()=>{const s=game();E.startResearch(s,'shu','market','jiangling');const c=E.city(s,'jiangling');c.owner='wei';for(const h of s.heroes)if(h.city===c.id)h.city='yongan';tick(s,60);near(E.technologyBonus(s,'shu','money'),.05);near(E.technologyBonus(s,'wei','money'),0);E.validate(s);});
test('military discounts apply separately before rounding and actual send matches quote',()=>{const s=game();s.research.shu.completed=commerce.map(t=>t.id);const cfg={cavalry:80,archers:80,shields:80},q=E.previewExpedition(s,'jiangling',.5,'liu',cfg);assert.equal(q.marchCost,80);assert.equal(q.trainingCost,272);assert.equal(q.moneyCost,352);const before=E.factionMoney(s,'shu');assert(E.send(s,'jiangling','xiangyang',.5,'liu',[],cfg));near(before-E.factionMoney(s,'shu'),352);near(s.armies[0].troops,400);const odd=E.previewExpedition(s,'yongan',31/E.city(s,'yongan').troops,null,{cavalry:1,archers:0,shields:0});assert.equal(odd.marchCost,7);assert.equal(odd.trainingCost,2);assert.equal(odd.cost,56);});
test('active research retains its time and paid cost is not charged again on load',()=>{const s=game();E.startResearch(s,'shu','wellfields','jiangling');const saved=JSON.stringify(s);E.validate(s);assert.equal(JSON.stringify(s),saved);const before=E.factionMoney(s,'wei');assert(E.startResearch(s,'wei','households','changan').ok);near(E.factionMoney(s,'wei'),before-150);const after=E.factionMoney(s,'wei');E.validate(s);near(E.factionMoney(s,'wei'),after);});
test('AI commercial research keeps 400 money reserve',()=>{for(const funds of [599,600]){const s=game();s.time=60;for(const c of s.cities){c.troops=100;c.grain=6000;c.money=0;c.moneyRate=0;}E.city(s,'changan').money=funds;s.aiClock=9;E.tick(s,.25);assert.equal(s.research.wei.active?.id==='market',funds===600);if(funds===600)near(E.factionMoney(s,'wei'),400);}});
test('commercial UI exposes eleven nodes, money costs, balance and starts paid research',()=>{const h=createHarness(true),s=game();h.storage.set('sanguo-demo-v1',JSON.stringify(s));h.get('load').onclick();h.get('research-open').onclick();h.get('research-tabs').onclick({target:{closest:()=>({dataset:{branch:'commerce'}})}});const html=h.get('research-tree').innerHTML;assert.equal((html.match(/<article/g)||[]).length,11);assert(html.includes('铸币厂'));assert(html.includes('郡县通市'));assert(html.includes('850</b> 钱'));assert(html.includes('税收收入提高'));assert(html.includes('200</b> 钱'));assert(h.get('research-grain').textContent.includes('钱'));h.get('research-city').value='jiangling';h.get('research-tree').onclick({target:{closest:()=>({dataset:{research:'market'}})}});h.get('save').onclick();const saved=JSON.parse(h.storage.get('sanguo-demo-v1'));assert.equal(saved.research.shu.active.id,'market');near(E.factionMoney(saved,'shu'),E.factionMoney(s,'shu')-200);assert(h.get('research-message').textContent.includes('200钱'));});
console.log(`${passed} commerce tests passed (DOM adapter)`);
