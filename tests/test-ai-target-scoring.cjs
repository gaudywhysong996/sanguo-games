const assert=require('node:assert/strict'),E=require('../src/engine.js'),H=require('../src/heroes.js');
let passed=0;function test(name,fn){try{fn();passed++;console.log('PASS '+name);}catch(e){process.exitCode=1;console.error('FAIL '+name+'\n'+e.stack);}}
function game(){return E.createGame();}
function officer(s,owner,cityId,politics){
  const h={id:'ai-target-officer',name:'测试官',owner,city:cityId,army:null,transfer:null,injuryRemaining:0,
    command:50,might:50,intelligence:50,politics,troopLimit:400};
  s.heroes.push(h);return h;
}
function step(s){s.aiClock=0;E.tick(s,.25);}

test('the defense factor is neutral for intact undefended walls and falls with damage',()=>{
  const s=game(),target=E.city(s,'hanzhong'),before=JSON.stringify(s);
  assert.equal(E.cityMaxDurability(target,s),95);
  assert.equal(E.aiTargetDefenseFactor(s,target),1);
  const base=E.aiAttackRequirement(s,'wei',target);
  assert.equal(JSON.stringify(s),before,'queries must not mutate the target');
  target.durability=47.5;
  assert(Math.abs(E.aiTargetDefenseFactor(s,target)-.9)<1e-12);
  assert(Math.abs(E.aiAttackRequirement(s,'wei',target)-base*.9)<1e-9);
  target.durability=0;
  assert(Math.abs(E.aiTargetDefenseFactor(s,target)-.8)<1e-12);
});

test('defensive technology, politics and station skills raise the required force',()=>{
  const s=game(),target=E.city(s,'hanzhong');
  assert.equal(E.aiTargetDefenseFactor(s,target),1);
  const base=E.aiAttackRequirement(s,'wei',target);
  s.research.wei.completed.push('works');
  const tech=E.aiTargetDefenseFactor(s,target);
  assert(tech>1&&tech<1.05,'a full wall-wear technology should only add a few percent');
  officer(s,'wei','hanzhong',110);
  const fortified=E.aiTargetDefenseFactor(s,target);
  assert(fortified>tech&&fortified<=1.45,'high politics and its wear reduction should raise the factor within the cap');
  assert(E.aiAttackRequirement(s,'wei',target)>base*1.1,'the requirement must use the fortified factor');
  const w=game(),pass=E.city(w,'wuguan');
  assert.equal(E.aiTargetDefenseFactor(w,pass),1);
  const fuqian={...H.byId.fuqian,owner:'wei',city:pass.id,army:null,transfer:null,injuryRemaining:0};
  w.heroes.push(fuqian);
  assert(E.stationedProfile(w,pass,fuqian,'resident').defense>0);
  assert(E.aiTargetDefenseFactor(w,pass)>1,'a pass-only defensive skill must count for that pass');
});

test('friendly inbound columns raise the projected requirement without inflation',()=>{
  const s=game(),target=E.city(s,'hanzhong');
  Object.assign(target,{owner:'shu',troops:400});
  officer(s,'shu','hanzhong',110);
  const base=E.aiProjectedAttackRequirement(s,'wei',target);
  s.armies.push({id:'ai-inbound',owner:'shu',from:'changan',to:'hanzhong',progress:.4,troops:250,hero:null});
  const projected=E.aiProjectedAttackRequirement(s,'wei',target);
  assert(projected>base);
  assert(Math.abs(projected-base*650/400)<1e-9,'only the arriving troops scale the requirement');
});

test('target value adds ruler, last-city and allied-pressure adjustments',()=>{
  const s=game();for(const c of s.cities)Object.assign(c,{rate:0,grainRate:0,moneyRate:0,grain:4000});
  for(const id of ['changan','hanzhong'])E.city(s,id).owner='shu';
  const ruler=E.factionRuler(s,'shu');assert(ruler);
  assert(Math.abs(E.aiTargetValue(s,'wei',E.city(s,ruler.city))-E.aiTargetValue(s,'wei',E.city(s,'changan'))-.15)<1e-12);

  const last=game();for(const c of last.cities)Object.assign(c,{owner:'wei',rate:0,grainRate:0,grain:4000});
  const yongan=E.city(last,'yongan');yongan.owner='shu';
  const alone=E.aiTargetValue(last,'wei',yongan);
  E.city(last,'jiangxia').owner='shu';
  assert(Math.abs(alone-E.aiTargetValue(last,'wei',yongan)-.3)<1e-12,'the final city of a faction is worth more');

  const ally=game();for(const c of ally.cities)Object.assign(c,{rate:0,grainRate:0,grain:4000});
  const target=E.city(ally,'jiangxia'),plain=E.aiTargetValue(ally,'wei',target);
  ally.armies.push({id:'ai-ally',owner:'shu',from:'xiangyang',to:'jiangxia',progress:.25,troops:300,hero:null});
  ally.alliances=[['wei','shu']];
  assert(Math.abs(E.aiTargetValue(ally,'wei',target)-(plain-.25))<1e-12,'an allied attack already committed devalues the target');
  ally.alliances.push(['shu','wu']);
  assert.equal(E.aiTargetValue(ally,'wei',target),plain,'an allied reinforcement does not devalue the target');
});

test('target value includes bounded tax potential without changing the game state',()=>{
  const s=game(),target=E.city(s,'hanzhong');
  target.moneyRate=0;const base=E.aiTargetValue(s,'shu',target);
  target.moneyRate=1;const before=JSON.stringify(s),moderate=E.aiTargetValue(s,'shu',target);
  assert(Math.abs(moderate-base-.015)<1e-12);
  assert.equal(JSON.stringify(s),before,'a scoring query must not mutate state or consume RNG');
  target.moneyRate=2;const capped=E.aiTargetValue(s,'shu',target);
  target.moneyRate=20;
  assert(Math.abs(capped-base-.03)<1e-12);
  assert.equal(E.aiTargetValue(s,'shu',target),capped);
});

test('retreating allied columns do not discourage attacks on their former target',()=>{
  const s=game(),target=E.city(s,'jiangxia');
  s.alliances=[['wei','shu']];
  const base=E.aiTargetValue(s,'wei',target);
  const army={id:'ally-retreat',owner:'shu',from:'xiangyang',to:target.id,progress:.25,troops:300,hero:null,operation:{target:target.id,phase:'attack'}};
  s.armies.push(army);
  assert(Math.abs(E.aiTargetValue(s,'wei',target)-(base-.25))<1e-12);
  for(const [field,value] of [['withdrawal',{route:['xiangyang']}],['overflowReturn',true],['march',{returning:true,destination:'xiangyang'}],['support',{returning:true,destination:'xiangyang'}]]){
    army[field]=value;
    assert.equal(E.aiTargetValue(s,'wei',target),base,`${field} must not count as an attack`);
    delete army[field];
  }
});

test('a gathering operation waits for a fortified requirement it would otherwise meet',()=>{
  const s=game(),target=E.city(s,'hanzhong'),source=E.city(s,'changan');
  Object.assign(target,{owner:'shu',troops:400,grain:4000,money:1000});
  Object.assign(source,{troops:900,grain:4000,money:2000});
  const baseline=E.aiAttackRequirement(s,'wei',target);
  s.heroes.find(h=>h.id==='liu').city='hanzhong';
  E.city(s,'jiangling').governor=null;
  const fortified=E.aiAttackRequirement(s,'wei',target);
  assert(baseline<300&&fortified>300&&fortified<320,'fixture must sit between the two thresholds');
  assert(E.send(s,'changan','hanzhong',(300+1e-7)/source.troops,'cao'));
  const a=s.armies.at(-1);
  Object.assign(a,{operation:{target:'hanzhong',rally:'changan',phase:'gather',startedAt:0},progress:0,troops:300});
  step(s);
  assert.equal(a.operation.phase,'gather','300 troops only clear the unfortified threshold');
  a.troops=320;
  step(s);
  assert.equal(a.operation.phase,'attack','the fortified threshold releases the same force once reached');
  E.validate(s);
});
console.log(`${passed} target scoring tests passed`);
