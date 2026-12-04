const assert=require('node:assert/strict');
const {make,copy,engineExposing}=require('./jiufa-fixtures.cjs');
const {jiufaZheng}=require('../src/skills.js');
const E=engineExposing('newArmy','settleHits','receiveArmy');
const liaohua=s=>s.heroes.find(h=>h.id===jiufaZheng.hero);
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-7,`${actual} ≠ ${expected}`);

function deploy(s,owner,from,to,hero=null,deputies=[]){
  const a=E.newArmy(s,owner,from,to,to,250,hero,deputies,100);
  s.armies.push(a);
  for(const id of [hero,...deputies].filter(Boolean)){
    Object.assign(s.heroes.find(h=>h.id===id),{city:null,army:a.id});
  }
  return a;
}
function field({deputy=false,secondEnemy=false}={}){
  const s=make('shu');
  const a=deploy(s,'shu','yangping','chencang',deputy?'wangping':jiufaZheng.hero,deputy?[jiufaZheng.hero]:[]);
  const friend=deploy(s,'shu','yangping','chencang');
  const enemy=deploy(s,'wei','chencang','yangping');
  const reserve=secondEnemy?deploy(s,'wei','chencang','yangping'):null;
  for(const u of s.armies){
    u.progress=.5;
    E.applyNamedStatus(s,u,'disarm',20);
  }
  a.fieldTarget=friend.fieldTarget=enemy.id;
  enemy.fieldTarget=a.id;
  if(reserve)reserve.fieldTarget=friend.id;
  return {s,a,friend,enemy,reserve};
}

{
  const {s,a,friend,enemy}=field();
  E.tick(s,.25);
  assert(a.fighting&&friend.fighting&&enemy.fighting);
  assert.equal(enemy.fieldTarget,friend.id,'首要目标让给无人锁定的本方队伍');
  friend.wounded=80;
  friend.woundedCavalry=20;
  const before=a.troops;
  E.settleHits(s,[{a:enemy,b:friend,amount:1000}],null);
  assert(a.wounded>80,'接收已有伤兵和溃散时新增伤兵');
  near(a.woundedCavalry,20);
  assert.equal(a.troops,before);
  assert.equal(friend.wounded,0);
}
{
  const {s,a,friend,enemy,reserve}=field({secondEnemy:true});
  E.tick(s,.25);
  assert.equal(enemy.fieldTarget,a.id,'友军已有敌军锁定时不转移');
  assert.equal(reserve.fieldTarget,friend.id);
  friend.wounded=80;
  friend.progress=.6;
  E.settleHits(s,[{a:enemy,b:friend,amount:1000}],null);
  assert.equal(a.wounded,0,'不同战场的伤兵不转移');
}
{
  const {s,a,friend,enemy}=field({deputy:true});
  E.tick(s,.25);
  assert.equal(enemy.fieldTarget,a.id,'副将不改变野战目标');
  friend.wounded=80;
  E.settleHits(s,[{a:enemy,b:friend,amount:1000}],null);
  assert.equal(a.wounded,0,'副将不接收溃军伤兵');
}
{
  const {s,a,friend,enemy}=field();
  const extra=deploy(s,'wei','chencang','yangping');
  extra.progress=.5;
  extra.fieldTarget=a.id;
  E.applyNamedStatus(s,extra,'disarm',20);
  E.tick(s,.25);
  assert.equal(enemy.fieldTarget,friend.id);
  assert.equal(extra.fieldTarget,a.id,'同一支未被锁定的友军只承接一个敌军');
}
function returning(wounded,stacks){
  const s=make('shu'),h=liaohua(s),origin=E.city(s,'yangping'),home=E.city(s,'hanzhong');
  h.city=origin.id;
  h.jiufaZheng=stacks;
  origin.troops=1200;
  origin.grain=origin.money=5000;
  home.grain=1000;
  home.troops=200;
  assert(E.send(s,origin.id,'chencang',.25,h.id));
  const a=s.armies.at(-1);
  a.wounded=wounded;
  assert(E.castSkill(s,h.id,jiufaZheng.skill,home.id).ok);
  return {s,a,h,home};
}
{
  const {s,a,h,home}=returning(100,1);
  assert.equal(h.jiufaZheng,1,'施放时尚未加层');
  const loaded=E.validate(copy(s));
  const loadedArmy=loaded.armies.find(u=>u.id===a.id);
  const loadedHome=E.city(loaded,home.id);
  const before=loadedHome.grain,ordinary=(loadedArmy.troops+loadedArmy.wounded)*2;
  loadedArmy.progress=1;
  E.tick(loaded,0);
  assert.equal(liaohua(loaded).city,home.id);
  near(loadedHome.grain-before,ordinary+300);
  near(loadedHome.wounded,70);
  assert.equal(liaohua(loaded).jiufaZheng,2);
  const reopened=E.validate(copy(loaded));
  E.tick(reopened,0);
  assert.equal(liaohua(reopened).jiufaZheng,2);
  near(E.city(reopened,home.id).grain,loadedHome.grain);
}
{
  const {s,a,h,home}=returning(240,4);
  const before=home.grain,ordinary=(a.troops+a.wounded)*2;
  a.progress=1;
  E.receiveArmy(s,a,home);
  near(home.grain-before,ordinary+240*5);
  assert.equal(h.jiufaZheng,4,'先封顶五层，再扣一层');
}
{
  const {s,a,h,home}=returning(100,1);
  delete a.march;
  a.progress=1;
  const before=home.grain,ordinary=(a.troops+a.wounded)*2;
  E.receiveArmy(s,a,home);
  near(home.grain-before,ordinary);
  assert.equal(h.jiufaZheng,1,'路线失效中途留驻时无层数收益');
}
{
  const {s,a,h,home}=returning(39,1);
  const cap=E.cityGrainCapacity(home,s);
  home.grain=cap;
  a.progress=1;
  E.receiveArmy(s,a,home);
  assert.equal(home.grain,cap);
  assert.equal(h.jiufaZheng,0,'不足四十不加层，满仓归军仍消耗已有层');
}
{
  const s=make('shu');
  assert.equal(liaohua(s).jiufaZheng,0);
  delete liaohua(s).jiufaZheng;
  assert.equal(liaohua(E.validate(E.validate(s))).jiufaZheng,0);
  for(const n of [-1,.5,6]){
    const invalid=copy(s);
    liaohua(invalid).jiufaZheng=n;
    assert.throws(()=>E.validate(invalid),/整层记录无效/);
  }
}
{
  const id='jf_liaohua_command',due=2400;
  const s=make('shu'),h=liaohua(s);
  s.time=due-.25;
  h.jiufaZheng=2;
  E.tick(s,0);
  assert(!s.research.shu.completed.includes(id));
  assert.equal(h.jiufaZheng,2);
  E.tick(s,.25);
  assert(s.research.shu.completed.includes(id));
  assert(!s.research.wei.completed.includes(id));
  assert.equal(s.research.shu.eventAt[id],due);
  assert.equal(h.jiufaZheng,3);
  const reopened=E.validate(copy(s));
  E.tick(reopened,0);
  E.validate(reopened);
  assert.equal(liaohua(reopened).jiufaZheng,3,'功业达成后读档不重复授予');
  assert.equal(reopened.research.shu.completed.filter(item=>item===id).length,1);

  const delayed=make(null),officer=liaohua(delayed);
  delayed.time=due;
  officer.owner='wei';officer.city='chencang';
  E.tick(delayed,0);
  assert(!delayed.research.shu.completed.includes(id));
  assert.equal(officer.jiufaZheng,0);
  officer.owner='shu';officer.city='hanzhong';officer.jiufaZheng=5;
  E.tick(delayed,.25);
  assert.equal(delayed.research.shu.eventAt[id],due+.25,'回归蜀汉后才达成');
  assert.equal(officer.jiufaZheng,5,'功业赠层同样受五层上限限制');
}
console.log('PASS 九伐中原廖化改目标、归军补粮、元俭督军与读档');
