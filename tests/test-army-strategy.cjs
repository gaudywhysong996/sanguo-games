const assert=require('node:assert/strict'),E=require('../src/engine.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
function game(){const s=require('./testing-fixtures.cjs').fundedGame(E);s.rngState=7;for(const c of s.cities){c.rate=0;c.grainRate=0;c.moneyRate=0;c.grain=4000;c.governor=null;}for(const h of s.heroes)Object.assign(h,{owner:null,city:null,army:null,transfer:null});return s;}
function step(s,ai=false){if(!ai)s.aiClock=0;E.tick(s,.25);}
function place(s,id,city){Object.assign(s.heroes.find(h=>h.id===id),{owner:E.city(s,city).owner,city,command:75,might:75,intelligence:75,politics:75});}
function rallyGame(){const s=game();for(const c of s.cities){c.troops=0;if(c.owner!=='wei')c.troops=10000;if(c.owner!=='wei')c.grain=0;}E.city(s,'shangyong').troops=2000;for(const id of ['hanzhong','changan','wan'])E.city(s,id).troops=1200;place(s,'xia','hanzhong');place(s,'zhuge','hanzhong');place(s,'guan','changan');place(s,'zhang','changan');place(s,'huang','wan');place(s,'xu','wan');return s;}
test('Wan reaches every connected own city and only first enemy cities',()=>{const s=game();const reachable=s.cities.filter(c=>E.armyRoute(s,'wan',c.id,'wei')).map(c=>c.id).sort();assert.deepEqual(reachable,['changan','hanzhong','jiangling','jiangxia','shangyong','wuguan','xiangyang'].sort());assert.equal(E.armyRoute(s,'wan','yongan','wei'),null);s.alliances=[['wei','shu']];assert.equal(E.armyRoute(s,'wan','jiangling','wei'),null);});
test('passes full friendly cities without depositing troops, wounds, grain or officers',()=>{const s=game();place(s,'xia','wan');const mid=E.city(s,'wuguan'),end=E.city(s,'hanzhong');mid.troops=1200;end.troops=100;assert(E.send(s,'wan','hanzhong',.5,'xia'));const a=s.armies[0];a.wounded=10.5;const n=a.troops,grain=mid.grain;assert.equal(a.to,'wuguan');a.progress=1;step(s);assert.equal(a.to,'changan');assert.equal(mid.troops,1200);assert.equal(mid.grain,grain);assert.equal(a.wounded,10.5);assert.equal(s.heroes.find(h=>h.id==='xia').army,a.id);a.progress=1;step(s);assert.equal(a.to,'hanzhong');const before=end.grain;a.progress=1;step(s);assert.equal(end.troops,100+n);assert.equal(end.wounded,10.5);assert.equal(end.grain,before+2*(n+10.5));assert.equal(s.armies.length,0);assert.equal(s.heroes.find(h=>h.id==='xia').city,end.id);E.validate(s);});
test('cross-city orders survive save and legacy one-road armies stay valid',()=>{const s=game();E.send(s,'wan','hanzhong',.5);step(s);const saved=E.validate(JSON.parse(JSON.stringify(s)));step(s);step(saved);assert.deepEqual(saved,s);delete saved.armies[0].march;E.validate(saved);for(const change of [a=>a.march.destination='missing',a=>a.march.via='chai',a=>a.operation={target:'shangyong',rally:'hanzhong',phase:'invalid',startedAt:0}]){const bad=JSON.parse(JSON.stringify(s));change(bad.armies[0]);assert.throws(()=>E.validate(bad));}});
test('a lost intermediate city blocks passage and is fought instead',()=>{const s=game();E.send(s,'wan','hanzhong',.5);const a=s.armies[0];E.city(s,'wuguan').owner='shu';a.progress=1;step(s);assert.equal(a.to,'wuguan');assert(a.fighting);assert.equal(a.march,undefined);});
test('overflow after a multi-city journey returns to original source',()=>{const s=game();E.city(s,'hanzhong').troops=E.cityCapacity(E.city(s,'hanzhong'));E.send(s,'wan','hanzhong',.5);const a=s.armies[0];for(let i=0;i<3;i++){a.progress=1;step(s);}assert(a.overflowReturn);assert.equal(E.armyDestination(a),'wan');assert.equal(a.to,'changan');E.validate(s);});
test('1200-cap frontier gathers led rear armies before attacking 2000 defenders',()=>{const s=rallyGame();s.aiClock=9;step(s,true);assert(s.armies.length>=4);assert(s.armies.every(a=>a.hero&&a.troops<=400));const group=s.armies.filter(a=>a.operation);assert(group.every(a=>a.operation.target==='shangyong'));const origins=new Set(group.map(a=>a.march.origin));assert(origins.size>=2);assert(group.some(E.armyGathering));const first=group.filter(E.armyGathering);assert(first.reduce((n,a)=>n+a.troops,0)<1556);for(let i=0;i<8;i++)step(s);assert(first.every(a=>a.progress===0));E.validate(s);const saved=E.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(saved,s);let launched=false;for(let i=0;i<1200&&!s.ended;i++){step(s,true);if(s.armies.some(a=>a.operation?.phase==='attack')){launched=true;break;}}assert(launched,'rear troops should reach rally and launch');assert(s.logs.some(l=>l.text.includes('联合进攻上庸')));E.validate(s);});
test('an operation launches at the exact safe threshold instead of timing out',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),requirement=E.aiAttackRequirement(s,'wei',E.city(s,group[0].operation.target));for(const a of group){a.from=a.operation.rally;a.to=a.operation.target;a.progress=0;a.march.via=null;a.troops=1;a.veterans=a.elites=0;for(const u of E.unitCatalogue.persisted)a[u.id]=0;}group[0].troops=requirement-(group.length-1);assert(Math.abs(group.reduce((n,a)=>n+a.troops,0)-requirement)<1e-9);step(s);assert(group.every(a=>a.operation.phase==='attack'));assert(s.logs.some(l=>l.text.includes('联合进攻上庸')));E.validate(s);});
test('a secure frontier sends one ordinary 120-man harassment attack without a retreat order',()=>{const s=game(),source=E.city(s,'wan'),target=E.city(s,'jiangxia');for(const c of s.cities)if(E.linked(source.id,c.id)&&c!==target)c.owner='wei';Object.assign(source,{troops:1200,grain:4000,money:1000});Object.assign(target,{owner:'shu',troops:2000,grain:0,money:0});place(s,'xia',source.id);assert(E.aiHarassment(s,'wei',source,target));const a=s.armies.at(-1);assert.equal(a.troops,120);assert.equal(E.armyDestination(a),target.id);assert.equal(a.operation,undefined);assert.equal(a.withdrawal,undefined);assert(s.logs[0].text.includes('试探进攻'));assert.equal(E.aiHarassment(s,'wei',source,target),false);E.validate(s);});
test('harassment is refused while the source front is under active attack',()=>{const s=game(),source=E.city(s,'wan'),target=E.city(s,'jiangxia');for(const c of s.cities)if(E.linked(source.id,c.id)&&c!==target)c.owner='wei';Object.assign(source,{troops:1200,grain:4000,money:1000});Object.assign(target,{owner:'shu',troops:2000,grain:4000,money:1000});place(s,'xia',source.id);place(s,'guan',target.id);assert(E.send(s,target.id,source.id,.2,'guan'));s.armies.at(-1).progress=.99;assert.equal(E.aiHarassment(s,'wei',source,target),false);E.validate(s);});
test('a feasible rally is preferred over a higher-scoring rally that cannot meet the attack threshold',()=>{const s=game(),troops={hanzhong:479,changan:965,wan:609,shangyong:2704,xiangyang:963,jiangxia:2634,yongan:1887,jiangling:2714,changsha:1537,chai:761,wuguan:686};for(const c of s.cities){c.troops=troops[c.id];c.grain=10000;}for(const [id,home] of [['cao','hanzhong'],['xia','hanzhong'],['zhuge','changan'],['guan','changan'],['zhang','wan'],['huang','wan'],['liu','xiangyang'],['zhao','xiangyang']]){place(s,id,home);s.heroes.find(h=>h.id===id).politics=40;}s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.owner==='wei'&&a.operation);assert(group.length);assert(group.every(a=>a.operation.target==='shangyong'&&a.operation.rally==='xiangyang'));assert(!s.armies.some(a=>a.owner==='wei'&&!a.operation&&a.troops===120&&E.armyDestination(a)==='shangyong'));E.validate(s);});
test('sufficient committed troops prevent repeated attack orders and rear troops replenish frontier',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation);assert(group.reduce((n,a)=>n+a.troops,0)>1800);const rally=group[0].operation.rally;E.city(s,rally).troops=0;E.city(s,'wuguan').troops=1000;s.aiClock=9;step(s,true);const reserve=s.armies.filter(a=>!a.operation&&E.armyDestination(a)===rally);assert(reserve.length,'rear must refill depleted rally');const count=s.nextArmy;s.aiClock=9;step(s,true);assert.equal(s.nextArmy,count,'do not duplicate already committed attacks or replenishment');});
test('gather timeout returns soldiers and alliance cancels attack without losing them',()=>{for(const mode of ['timeout','alliance','ban']){const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),rally=group[0].operation.rally;for(const a of group){a.from=rally;a.to='shangyong';a.progress=0;E.dealTroopLoss(s,a,a.troops-30);}if(mode==='timeout')s.time=301;else if(mode==='alliance'){s.alliances=[['shu','wei']];s.allianceExpiresAt={'shu:wei':120};}else s.dispatchBans=[{source:'cao',issuer:'shu',target:'wei',expiresAt:120}];step(s);if(mode==='ban')assert(group.every(a=>a.operation),'a new ban must not cancel existing orders');else {assert(group.every(a=>!a.operation));assert(!s.armies.some(a=>a.to==='shangyong'));}E.validate(s);}});
test('the only 1200-cap pass combines two rear cities against a 2000 garrison',()=>{const s=game();for(const c of s.cities){c.troops=c.owner==='wei'?0:10000;if(c.owner!=='wei')c.grain=0;}E.city(s,'wan').owner='shu';E.city(s,'wan').troops=2000;for(const id of ['wuguan','changan','hanzhong'])E.city(s,id).troops=1200;for(const [id,home] of [['xia','wuguan'],['zhuge','wuguan'],['guan','changan'],['zhang','changan'],['huang','hanzhong'],['xu','hanzhong']])place(s,id,home);s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation);assert(group.every(a=>a.operation.rally==='wuguan'&&a.operation.target==='wan'));assert.equal(new Set(group.map(a=>a.march.origin)).size,3);assert(group.every(a=>a.hero&&a.troops<=400));for(let i=0;i<1200;i++){step(s);if(group.some(a=>a.operation?.phase==='attack'))break;}assert(group.every(a=>a.operation?.phase==='attack'));assert(group.filter(a=>a.from==='wuguan').reduce((n,a)=>n+a.troops,0)>1555);assert(E.city(s,'wuguan').troops<=1200);E.validate(s);});
test('moderate losses in the attacking force trigger a new wave with the same target',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),target=group[0].operation.target,rally=group[0].operation.rally,desired=Math.floor(E.aiAttackRequirement(s,'wei',E.city(s,target))*.8);let left=desired;for(let i=0;i<group.length;i++){const a=group[i],troops=i===group.length-1?left:Math.floor(desired/group.length);left-=troops;a.operation.phase='attack';a.from=rally;a.to=target;a.progress=.2;E.dealTroopLoss(s,a,a.troops-troops);a.march.via=null;}E.city(s,'wuguan').troops=1000;const old=s.nextArmy;s.aiClock=9;step(s,true);assert(s.nextArmy>old);assert(s.armies.some(a=>!group.includes(a)&&a.operation?.target===target&&a.operation.phase==='attack'));E.validate(s);});
test('a hopeless attacking force receives no further operation waves',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),target=group[0].operation.target,rally=group[0].operation.rally,desired=Math.floor(E.aiAttackRequirement(s,'wei',E.city(s,target))*.5);let left=desired;for(let i=0;i<group.length;i++){const a=group[i],troops=i===group.length-1?left:Math.floor(desired/group.length);left-=troops;a.operation.phase='attack';a.from=rally;a.to=target;a.progress=.2;E.dealTroopLoss(s,a,a.troops-troops);a.march.via=null;}E.city(s,'wuguan').troops=1000;const ids=new Set(group.map(a=>a.id));s.aiClock=9;step(s,true);assert(!s.armies.some(a=>a.operation?.target===target&&!ids.has(a.id)));assert(group.every(a=>a.operation?.phase==='attack'),'already committed armies continue fighting');E.validate(s);});
test('a stop-loss operation frees the attack slot without recalling its armies',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),target=group[0].operation.target,rally=group[0].operation.rally,desired=Math.floor(E.aiAttackRequirement(s,'wei',E.city(s,target))*.5);let left=desired;for(let i=0;i<group.length;i++){const a=group[i],troops=i===group.length-1?left:Math.floor(desired/group.length);left-=troops;a.operation.phase='attack';a.from=rally;a.to=target;a.progress=.2;E.dealTroopLoss(s,a,a.troops-troops);a.march.via=null;}E.city(s,'jiangxia').troops=100;E.city(s,'wuguan').troops=1000;const ids=new Set(group.map(a=>a.id));s.aiClock=9;step(s,true);assert(group.every(a=>a.operation?.phase==='attack'),'the stopped force keeps its orders');assert(!s.armies.some(a=>a.operation?.target===target&&!ids.has(a.id)),'no new wave joins the stopped attack');assert(s.armies.some(a=>!ids.has(a.id)&&a.operation?.target==='jiangxia'),'the free slot opens a new direction');E.validate(s);});
test('an eight-site faction can open a second independent operation but never a third',()=>{const s=game();for(const c of s.cities)Object.assign(c,{owner:'wei',troops:1200,grain:10000,money:10000});for(const id of ['jiangxia','yongan','changsha'])Object.assign(E.city(s,id),{owner:'shu',troops:100,grain:0,money:0});assert.equal(s.cities.filter(c=>c.owner==='wei').length,E.CONFIG.aiParallelOperationCities);assert(E.send(s,'wan','jiangxia',(400+1e-7)/E.city(s,'wan').troops));const first=s.armies.at(-1);first.operation={target:'jiangxia',rally:'wan',phase:'attack',startedAt:0};first.march.destination='jiangxia';s.aiClock=9;step(s,true);let groups=new Set(s.armies.filter(a=>a.owner==='wei'&&a.operation).map(a=>a.operation.target+':'+a.operation.rally));assert.deepEqual([...groups].sort(),['jiangxia:wan','yongan:shangyong']);s.aiClock=9;step(s,true);groups=new Set(s.armies.filter(a=>a.owner==='wei'&&a.operation).map(a=>a.operation.target+':'+a.operation.rally));assert.equal(groups.size,2);E.validate(s);});
test('operation slots scale with owned sites and only a dominant faction sends full columns',()=>{const limit=n=>E.aiOperationLimit({cities:Array.from({length:n},(_,i)=>({id:'c'+i,owner:'wei'}))},'wei');assert.deepEqual([7,8,15,16,23,24,40].map(limit),[1,2,2,3,3,4,4]);const strong=game();for(const c of strong.cities)Object.assign(c,{owner:'wei',troops:0,grain:4000,money:4000});for(const id of ['hanzhong','changan','wan'])E.city(strong,id).troops=1200;for(const [id,home] of [['xia','hanzhong'],['zhuge','hanzhong'],['guan','changan'],['zhang','changan'],['huang','wan'],['xu','wan']])place(strong,id,home);E.city(strong,'shangyong').owner='shu';E.city(strong,'shangyong').troops=2000;E.city(strong,'shangyong').grain=0;strong.aiClock=9;step(strong,true);const strongGroup=strong.armies.filter(a=>a.operation);assert(strongGroup.length);assert(strongGroup.every(a=>a.troops===400),strongGroup.map(a=>a.troops).join(','));const even=rallyGame();even.aiClock=9;step(even,true);const evenGroup=even.armies.filter(a=>a.operation);assert(evenGroup.length);assert(evenGroup.every(a=>a.troops<=400));assert(evenGroup.some(a=>a.troops<400),evenGroup.map(a=>a.troops).join(','));E.validate(strong);E.validate(even);});
test('a dominant faction draws columns from a newly taken city with no public support',()=>{
  const build=weak=>{const s=game();for(const c of s.cities)Object.assign(c,{owner:'shu',troops:0,grain:4000,money:4000,publicSupport:100});for(const [id,troops] of [['hanzhong',300],['changan',300],['wan',1200]])Object.assign(E.city(s,id),{owner:'wei',troops});for(const [id,home] of [['cao','hanzhong'],['xia','hanzhong'],['guan','changan'],['huang','wan']])place(s,id,home);assert(E.setFactionRuler(s,'wei','cao').ok);Object.assign(E.city(s,'shangyong'),{owner:'shu',troops:weak?60:2000,grain:0});Object.assign(E.city(s,'wan'),{publicSupport:0,grain:10000,money:10000});return s;};
  const strong=build(true),planned=E.aiSafePlan(strong,E.city(strong,'wan'),'shangyong').find(order=>order.hero==='huang');assert(planned);strong.aiClock=9;step(strong,true);assert(strong.armies.some(a=>a.from==='wan'&&a.troops===planned.troops),strong.armies.map(a=>a.from+':'+a.troops).join(','));E.validate(strong);
  const even=build(false);even.aiClock=9;step(even,true);assert(!even.armies.some(a=>a.from==='wan'),even.armies.map(a=>a.from+':'+a.troops).join(','));E.validate(even);
});
test('a seven-site faction keeps the single-operation limit',()=>{const s=game();for(const c of s.cities)Object.assign(c,{owner:'wei',troops:1200,grain:10000,money:10000});for(const id of ['jiangxia','yongan','changsha','chai'])Object.assign(E.city(s,id),{owner:'shu',troops:100,grain:0,money:0});assert.equal(s.cities.filter(c=>c.owner==='wei').length,E.CONFIG.aiParallelOperationCities-1);assert(E.send(s,'wan','jiangxia',(400+1e-7)/E.city(s,'wan').troops));const first=s.armies.at(-1);first.operation={target:'jiangxia',rally:'wan',phase:'attack',startedAt:0};first.march.destination='jiangxia';s.aiClock=9;step(s,true);assert.equal(new Set(s.armies.filter(a=>a.owner==='wei'&&a.operation).map(a=>a.operation.target+':'+a.operation.rally)).size,1);E.validate(s);});
test('a conquered objective turns the remaining gathering force into reinforcements',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation),target=E.city(s,group[0].operation.target);target.owner='wei';step(s);assert(group.every(a=>!a.operation));assert(group.every(a=>E.armyDestination(a)===target.id));assert(group.every(a=>a.march.via===null));E.validate(s);});
test('frontier reserve grows with enemy budget, damaged walls and low morale',()=>{const s=game(),c=E.city(s,'wan'),enemy=E.city(s,'jiangxia');c.troops=1000;enemy.troops=2000;enemy.grain=4000;place(s,'xia','wan');place(s,'zhuge','wan');const before=JSON.stringify(s);const d=E.aiDefensePlan(s,'wei','shangyong').find(d=>d.c===c),plan=E.aiSafePlan(s,c,'shangyong');assert(plan.reduce((n,a)=>n+a.troops,0)<=c.troops-d.reserve);assert(plan.reduce((n,a)=>n+a.troops,0)<700);assert.equal(JSON.stringify(s),before);c.durability=0;c.morale=40;assert(E.aiDefensePlan(s,'wei','shangyong').find(d=>d.c===c).reserve>d.reserve);});
function incomingThreat(s){E.city(s,'jiangxia').troops=2000;E.city(s,'jiangxia').grain=4000;place(s,'zhou','jiangxia');assert(E.send(s,'jiangxia','wan',.5,'zhou'));const a=s.armies.at(-1);a.progress=.5;E.city(s,'jiangxia').grain=0;return a;}
test('multiple threats use the earliest arrival and reassess timely reinforcement',()=>{
  const s=game(),slow=incomingThreat(s);slow.progress=.8;
  E.city(s,'jiangxia').grain=4000;place(s,'sun','jiangxia');assert(E.send(s,'jiangxia','wan',.4,'sun'));const fast=s.armies.at(-1);fast.progress=.95;
  E.city(s,'wuguan').troops=1000;place(s,'xia','wuguan');assert(E.send(s,'wuguan','wan',.4,'xia'));const friendly=s.armies.at(-1);friendly.progress=.99;
  const read=()=>E.aiDefensePlan(s,'wei').find(d=>d.c.id==='wan'),before=JSON.stringify(s),both=read();
  assert.equal(both.attack,slow.troops+fast.troops);assert(Math.abs(both.deadline-(1-fast.progress)*E.armyTravelTime(s,fast))<1e-9);assert.equal(both.incoming,friendly.troops);assert.equal(JSON.stringify(s),before);
  fast.progress=.9999;assert.equal(read().incoming,0);
  fast.camped=true;const one=read();assert.equal(one.attack,slow.troops);assert(Math.abs(one.deadline-(1-slow.progress)*E.armyTravelTime(s,slow))<1e-9);assert.equal(one.incoming,friendly.troops);
});
test('only timely mobile reinforcements cover an imminent attack',()=>{const s=game();E.city(s,'wan').troops=0;incomingThreat(s);E.city(s,'wuguan').troops=1000;place(s,'xia','wuguan');assert(E.send(s,'wuguan','wan',.4,'xia'));const a=s.armies.at(-1);a.progress=.99;const read=()=>E.aiDefensePlan(s,'wei').find(d=>d.c.id==='wan');assert.equal(read().attack,400);assert.equal(read().incoming,400);a.camped=true;assert.equal(read().incoming,0);a.camped=false;a.progress=0;assert.equal(read().incoming,0);a.progress=.99;a.operation={target:'wan',rally:'wuguan',phase:'attack',startedAt:0};assert.equal(read().incoming,0);});
test('a late friendly column does not occupy the urgent reinforcement allowance',()=>{const s=game();for(const c of s.cities)if(c.owner==='wei')c.troops=0;E.city(s,'hanzhong').troops=1000;E.city(s,'changan').troops=1200;place(s,'cao','hanzhong');place(s,'xia','changan');assert(E.send(s,'hanzhong','wan',(400+1e-7)/1000,'cao'));const late=s.armies.at(-1);late.progress=0;E.city(s,'jiangxia').troops=2000;place(s,'zhou','jiangxia');assert(E.send(s,'jiangxia','wan',(400+1e-7)/2000,'zhou'));s.armies.at(-1).progress=.99;const before=s.armies.filter(a=>a.owner==='wei'&&E.armyDestination(a)==='wan').length;s.aiClock=9;step(s,true);const reinforcements=s.armies.filter(a=>a.owner==='wei'&&E.armyDestination(a)==='wan');assert.equal(before,1);assert(reinforcements.length>before);assert(reinforcements.some(a=>a!==late&&a.hero==='xia'));E.validate(s);});
test('a capacity-truncated reinforcement builds attachments from its actual troop count',()=>{const s=game();s.factionTechnologyProfiles={wei:'yellowTurbans'};s.research.wei.completed.push('households','yt_muster','yt_followers');for(const c of s.cities)if(c.owner==='wei')c.troops=0;const target=E.city(s,'wan'),donor=E.city(s,'changan'),enemy=E.city(s,'jiangxia');Object.assign(target,{troops:E.cityCapacity(target)-150,morale:20});Object.assign(donor,{troops:1200,grain:10000,money:10000});Object.assign(enemy,{troops:3000,grain:10000,money:10000});place(s,'xia','changan');for(const id of ['zhou','sun','liu','zhao','xu']){place(s,id,'jiangxia');s.heroes.find(h=>h.id===id).owner='wu';assert(E.send(s,'jiangxia','wan',(400+1e-7)/enemy.troops,id));s.armies.at(-1).progress=.99;}s.aiClock=9;step(s,true);const reinforcement=s.armies.find(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='wan');assert(reinforcement);assert.equal(reinforcement.troops,150);assert.equal(reinforcement.yellowFollowers,16);E.validate(s);});
test('enough gathered troops still wait when a different front is exposed',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation);for(const a of group){a.from=a.operation.rally;a.to=a.operation.target;a.progress=0;a.march.via=null;}E.city(s,'wan').troops=0;Object.assign(E.city(s,'jiangxia'),{troops:2000,grain:4000});step(s);assert(group.every(a=>a.operation.phase==='gather'&&a.progress===0));E.city(s,'wan').troops=2000;E.city(s,'xiangyang').troops=1000;step(s);assert(group.every(a=>a.operation.phase==='attack'));E.validate(s);});
test('gathered troops divert to rescue another front before launching',()=>{const s=rallyGame();s.aiClock=9;step(s,true);const group=s.armies.filter(a=>a.operation);for(const a of group){a.from=a.operation.rally;a.to=a.operation.target;a.progress=0;a.march.via=null;}E.city(s,'wan').troops=0;incomingThreat(s);step(s);assert(group.some(a=>!a.operation&&E.armyDestination(a)==='wan'));assert(!group.some(a=>a.operation?.phase==='attack'));assert(s.logs.some(l=>l.text.includes('回援宛城')));E.validate(s);});
test('rear donors reinforce an attacked front before creating an offensive operation',()=>{const s=rallyGame();E.city(s,'wan').troops=0;const enemy=incomingThreat(s);enemy.progress=.99;E.city(s,'wuguan').troops=1200;place(s,'xia','wuguan');s.aiClock=9;step(s,true);assert(s.armies.some(a=>a.owner==='wei'&&!a.operation&&E.armyDestination(a)==='wan'));assert(!s.armies.some(a=>a.owner==='wei'&&a.operation));E.validate(s);});
test('a column already bound for a front city reserves its capacity even when it arrives after the deadline',()=>{const s=game();for(const c of s.cities)if(c.owner!=='wei'){c.troops=100;c.grain=0;}const wan=E.city(s,'wan'),enemy=E.city(s,'jiangxia');Object.assign(E.city(s,'hanzhong'),{troops:1000});Object.assign(E.city(s,'changan'),{troops:1200});place(s,'xia','hanzhong');place(s,'guan','changan');assert(E.send(s,'hanzhong','wan',(400+1e-7)/1000,'xia'));const late=s.armies.at(-1);Object.assign(enemy,{troops:1800,grain:8000,money:2000});for(const id of ['zhou','sun','liu','zhao']){place(s,id,'jiangxia');assert(E.send(s,'jiangxia','wan',(400+1e-7)/E.city(s,'jiangxia').troops,id));s.armies.at(-1).progress=.9;}wan.troops=1300;const d=E.aiDefensePlan(s,'wei').find(x=>x.c===wan);assert(d.need>=150&&d.incoming===0,'the late friendly column is not timely cover');s.aiClock=9;step(s,true);assert.deepEqual(s.armies.filter(a=>a.owner==='wei'&&E.armyDestination(a)==='wan'),[late],'no reinforcement beyond the capacity the late column will occupy');E.validate(s);});
test('alliances remove potential frontier pressure without changing the combat random stream',()=>{const s=game(),read=()=>E.aiDefensePlan(s,'wei').find(d=>d.c.id==='wan');const initial=read().reserve,random=s.rngState;s.alliances=[['wei','wu']];s.allianceExpiresAt={'wei:wu':120};assert(read().reserve<initial);assert.equal(s.rngState,random);});
test('different new-game seeds vary opening targets and troop counts within safe budgets',()=>{
  const targets=new Set(),counts=new Set();
  for(let i=0;i<32;i++){
    const s=E.createGame({rulers:{leaders:{shu:null,wei:null,wu:null}}});s.rngState=(i*137123457)>>>0;
    for(let j=0;j<36;j++)E.tick(s,.25);
    const attacks=s.armies.filter(a=>a.operation);assert(attacks.length);
    for(const a of attacks){
      targets.add(a.owner+':'+a.operation.target);counts.add(a.troops);
      assert(a.troops>=150&&a.troops<=E.troopLimit(s,a.hero));
      assert(!E.allied(s,a.owner,E.city(s,a.operation.target).owner));
    }
    assert(s.cities.every(c=>c.grain>=0&&c.money>=0&&c.troops>=0));E.validate(s);
  }
  assert(targets.has('wei:jiangxia'));assert(targets.has('wei:shangyong'));assert(counts.size>8);
});
test('AI save round trips reproduce future decisions and read-only queries cannot reroll them',()=>{
  const s=E.createGame();s.rngState=4000000000;
  for(let i=0;i<35;i++)E.tick(s,.25);
  const saved=E.validate(JSON.parse(JSON.stringify(s))),before=JSON.stringify(saved);
  for(let i=0;i<5;i++)for(const c of saved.cities){E.aiExpeditionPlan(saved,c);E.aiSafePlan(saved,c);E.aiDefensePlan(saved,c.owner);}
  assert.equal(JSON.stringify(saved),before);
  for(let i=0;i<360;i++){E.tick(s,.25);E.tick(saved,.25);}
  assert.deepEqual(saved,s);E.validate(saved);
});
test('clearly superior targets remain preferred across seeds and active orders keep their target',()=>{
  for(let i=0;i<12;i++){
    const s=rallyGame();s.rngState=(i*357913941)>>>0;s.aiClock=9;step(s,true);
    const group=s.armies.filter(a=>a.owner==='wei'&&a.operation);assert(group.length);
    assert(group.every(a=>a.operation.target==='shangyong'));
    const target=group[0].operation.target;
    E.city(s,'jiangxia').troops=0;E.city(s,'jiangxia').grain=0;s.aiClock=9;step(s,true);
    assert(group.every(a=>a.operation?.target===target));
    assert(s.armies.filter(a=>a.owner==='wei'&&a.operation).every(a=>a.operation.target===target));
  }
});
test('a gathering force waits for inbound defenders before launching',()=>{
  const s=game();
  for(const c of s.cities)if(c.owner!=='wei'){c.troops=100;c.grain=0;}
  const target=E.city(s,'jiangxia');
  place(s,'xia','wan');
  const requirement=E.aiAttackRequirement(s,'wei',target);
  assert(E.send(s,'wan','jiangxia',(requirement+1e-7)/E.city(s,'wan').troops,'xia'));
  const a=s.armies.at(-1);Object.assign(a,{from:'wan',to:'jiangxia',progress:0,troops:requirement,veterans:0,elites:0});a.march.via=null;a.march.destination='jiangxia';for(const u of E.unitCatalogue.persisted)a[u.id]=0;
  a.operation={target:'jiangxia',rally:'wan',phase:'gather',startedAt:0};
  Object.assign(E.city(s,'chai'),{owner:'wu',troops:600,grain:4000,money:1000});place(s,'zhou','chai');
  assert(E.send(s,'chai','jiangxia',(400+1e-7)/600,'zhou'));
  const inbound=s.armies.at(-1);
  step(s);assert.equal(a.operation.phase,'gather');
  inbound.camped=true;step(s);assert.equal(a.operation.phase,'attack');
  E.validate(s);
});
test('a target receiving defenders loses to an equally weak unreinforced city',()=>{
  for(let i=0;i<6;i++){
    const s=game();s.rngState=(i*2654435761)>>>0;
    for(const c of s.cities){c.troops=0;c.grain=0;}
    Object.assign(E.city(s,'xiangyang'),{owner:'wei',troops:400,grain:4000,money:1000});
    for(const [id,owner] of [['jiangling','shu'],['shangyong','shu'],['jiangxia','wu']])Object.assign(E.city(s,id),{owner,troops:100,grain:0});
    Object.assign(E.city(s,'chai'),{owner:'wu',troops:600,grain:4000,money:1000});
    place(s,'xia','xiangyang');place(s,'zhou','chai');
    assert(E.send(s,'chai','jiangxia',(400+1e-7)/600,'zhou'));
    let attacked=false;
    for(let n=0;n<40&&!attacked;n++){s.aiClock=9;step(s,true);attacked=s.armies.some(a=>a.owner==='wei'&&a.operation);}
    assert(attacked,'the unreinforced target should still be attacked');
    assert(s.armies.filter(a=>a.owner==='wei'&&a.operation).every(a=>a.operation.target!=='jiangxia'));
    E.validate(s);
  }
});
test('a relief column fights the besiegers outside the walls before entering',()=>{
  const s=game(),wan=E.city(s,'wan'),path=E.city(s,'wuguan');
  Object.assign(wan,{troops:600,grain:4000});Object.assign(path,{troops:800,grain:4000});
  place(s,'guan','wan');place(s,'xia','wuguan');place(s,'zhou','jiangxia');
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));
  const besieger=s.armies.at(-1);besieger.progress=1;
  assert(E.send(s,'wuguan','wan',.5,'xia'));
  const relief=s.armies.at(-1);relief.progress=1;
  s.aiClock=0;s.battleClock=E.CONFIG.battleInterval;
  const start={enemy:besieger.troops,relief:relief.troops};
  E.tick(s,.25);
  assert.equal(relief.fighting,true);
  assert.equal(besieger.fighting,true);
  assert.equal(relief.fieldTarget,besieger.id);
  assert.equal(besieger.fieldTarget,relief.id);
  assert.equal(wan.troops,600,'the relief waits outside and the siege is suspended');
  assert(relief.troops<start.relief&&besieger.troops<start.enemy,'both sides take field casualties');
  E.validate(JSON.parse(JSON.stringify(s)));
  const left=relief.troops;
  assert(E.dealTroopLoss(s,besieger,besieger.troops));
  s.battleClock=0;E.tick(s,.25);
  assert(!s.armies.includes(besieger));
  assert(!s.armies.includes(relief));
  assert.equal(wan.troops,600+left,'the surviving relief enters only after the fight ends');
  E.validate(s);
});
test('a spare garrison sallies out to meet an approaching column',()=>{
  const s=game(),wan=E.city(s,'wan');
  Object.assign(wan,{troops:1200,grain:4000,money:2000});
  place(s,'xia','wan');place(s,'huang','wan');place(s,'zhou','jiangxia');
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));
  const enemy=s.armies.at(-1);enemy.progress=.5;
  assert(E.aiInterceptColumns(s,'wei'));
  const sorties=s.armies.filter(a=>a.sallyHome);
  assert(sorties.length);
  assert(sorties.every(a=>a.owner==='wei'&&a.from==='wan'&&a.to==='jiangxia'&&a.sallyHome==='wan'&&E.armyDestination(a)==='jiangxia'));
  assert(sorties.reduce((n,a)=>n+a.troops,0)>=Math.ceil(enemy.troops*1.25),'the sortie keeps a field margin over the column');
  assert(wan.troops>=150,'the city keeps a garrison at home');
  assert(s.logs.some(l=>l.text.includes('拦截逼近的')));
  E.validate(JSON.parse(JSON.stringify(s)));
  assert.equal(E.aiInterceptColumns(s,'wei'),false,'one sortie per city at a time');
});
test('interception does not send a partial force when shared money runs out',()=>{
  const s=game(),wan=E.city(s,'wan');
  Object.assign(wan,{troops:1200,grain:4000,flyingBears:1200});
  place(s,'xia','wan');place(s,'huang','wan');place(s,'zhou','jiangxia');
  for(const id of ['xia','huang'])s.heroes.find(h=>h.id===id).troopLimit=200;
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));const enemy=s.armies.at(-1);enemy.progress=.5;
  for(const c of s.cities)if(c.owner==='wei')c.money=0;
  wan.money=80;
  const before=JSON.stringify(s);
  assert.equal(E.aiInterceptColumns(s,'wei'),false);
  assert.equal(JSON.stringify(s),before,'a failed interception leaves no partial sortie or random consumption');
  wan.money=150;
  assert(E.aiInterceptColumns(s,'wei'));
  assert(s.armies.filter(a=>a.sallyHome==='wan').reduce((n,a)=>n+a.troops,0)>=Math.ceil(enemy.troops*1.25));
  E.validate(s);
});
test('a sally preserves the city against attackers approaching from other roads',()=>{
  const s=game(),wan=E.city(s,'wan'),north=E.city(s,'xiangyang'),east=E.city(s,'jiangxia');
  Object.assign(wan,{troops:1200,grain:10000,money:10000});
  Object.assign(north,{owner:'shu',troops:1200,grain:10000,money:10000});
  Object.assign(east,{owner:'wu',troops:800,grain:10000,money:10000});
  for(const id of ['xia','cao','guan','huang'])place(s,id,'wan');
  for(const id of ['liu','zhao'])place(s,id,'xiangyang');place(s,'zhou','jiangxia');
  for(const [from,hero] of [['xiangyang','liu'],['xiangyang','zhao'],['jiangxia','zhou']]){
    assert(E.send(s,from,'wan',.5,hero));s.armies.at(-1).progress=.8;
  }
  north.grain=east.grain=0;
  const back=E.city(s,'wuguan');Object.assign(back,{troops:1000,grain:4000,money:4000});place(s,'xu','wuguan');
  assert(E.send(s,'wuguan','wan',.4,'xu'));s.armies.at(-1).progress=.99;
  const defense=E.aiDefensePlan(s,'wei').find(d=>d.c===wan);
  assert.equal(defense.attack,1200);assert.equal(defense.staticReserve,0);assert(defense.incoming>0);
  const before=JSON.stringify(s);
  assert.equal(E.aiInterceptColumns(s,'wei'),false,'other fronts and the home guard leave no safe sortie');
  assert.equal(JSON.stringify(s),before,'an infeasible sortie changes neither game state nor RNG');
  for(const a of s.armies)if(a.from==='xiangyang'&&a.to==='wan')a.troops=100;
  assert(E.aiInterceptColumns(s,'wei'),'a sortie remains possible when the other front is weaker');
  assert(s.armies.filter(a=>a.sallyHome==='wan').every(a=>a.to==='jiangxia'));
  assert(wan.troops>=Math.ceil(200*1.1/(1+Math.min(.4,E.cityDefense(wan,s))))+150);
  E.validate(s);
});
test('a thin garrison does not sally into a stronger column',()=>{
  const s=game(),wan=E.city(s,'wan');
  Object.assign(wan,{troops:420,grain:4000,money:2000});
  place(s,'xia','wan');
  place(s,'zhou','jiangxia');
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));
  assert.equal(E.aiInterceptColumns(s,'wei'),false);
  assert(!s.armies.some(a=>a.sallyHome));
  E.validate(s);
});
test('a sally returns to its own walls once the road is clear',()=>{
  const s=game(),wan=E.city(s,'wan');
  Object.assign(wan,{troops:1200,grain:4000,money:2000});
  place(s,'xia','wan');place(s,'huang','wan');place(s,'zhou','jiangxia');
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));
  const enemy=s.armies.at(-1);enemy.progress=.5;
  assert(E.aiInterceptColumns(s,'wei'));
  const sorties=s.armies.filter(a=>a.sallyHome),sent=sorties.reduce((n,a)=>n+a.troops,0);
  assert(sent<1200);
  for(let i=0;i<400&&enemy.troops>0;i++){s.aiClock=0;E.tick(s,.25);}
  assert.equal(enemy.troops,0);
  s.battleClock=0;E.tick(s,.25);
  const left=sorties.filter(a=>s.armies.includes(a));
  assert(left.length,'the sortie survives the field fight');
  assert(left.every(a=>a.sallyHome===undefined&&a.march.destination==='wan'&&a.to==='wan'));
  const survivors=left.reduce((n,a)=>n+a.troops,0),before=wan.troops;
  for(const a of left)a.progress=1;
  E.tick(s,.25);
  assert.equal(wan.troops,before+survivors,'the returning sortie rejoins the garrison');
  assert(!s.armies.some(a=>left.includes(a)));
  E.validate(s);
});
test('a sally turns back when its home city comes under siege',()=>{
  const s=game(),wan=E.city(s,'wan');
  Object.assign(wan,{troops:1200,grain:4000,money:2000});
  place(s,'xia','wan');place(s,'huang','wan');place(s,'zhou','jiangxia');
  E.city(s,'xiangyang').owner='shu';
  Object.assign(E.city(s,'xiangyang'),{troops:1000,grain:4000,money:1000});
  place(s,'liu','xiangyang');
  assert(E.send(s,'jiangxia','wan',.5,'zhou'));
  s.armies.at(-1).progress=.3;
  assert(E.aiInterceptColumns(s,'wei'));
  const sally=s.armies.find(a=>a.sallyHome);
  assert(E.send(s,'xiangyang','wan',.2,'liu'));
  const besieger=s.armies.at(-1);besieger.progress=1;
  s.aiClock=0;E.tick(s,.25);
  assert.equal(sally.sallyHome,undefined);
  assert.equal(sally.to,'wan');
  assert.equal(E.armyDestination(sally),'wan');
  E.validate(s);
});
test('a full pass without an officer can make an opportunistic attack on a weak neighbor',()=>{const s=game();for(const c of s.cities)Object.assign(c,{owner:'shu',troops:1200,money:4000});const pass=E.city(s,'wuguan');Object.assign(pass,{owner:'wei',troops:1200,grain:4000,durability:E.cityMaxDurability(pass,s),publicSupport:100});E.city(s,'wan').troops=308;assert(E.aiOpportunityStrike(s,'wei'));const a=s.armies.at(-1);assert.equal(a.from,'wuguan');assert.equal(a.to,'wan');assert.equal(a.hero,null);assert(a.troops>=E.aiAttackRequirement(s,'wei',E.city(s,'wan')));E.validate(s);});
console.log(`${passed} army strategy tests passed`);
