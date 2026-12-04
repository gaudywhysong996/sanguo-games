const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../src/skills.js');
let passed=0;const test=(n,f)=>{f();passed++;console.log('PASS '+n)},copy=x=>JSON.parse(JSON.stringify(x));
function fixture(skill,army=false){const registry=S.createRegistry(S.registry.list.map(({effects,when,condition,...d})=>copy(d)),{...S.registry.bindings,liu:[skill]}),ctx=vm.createContext({console,structuredClone});for(const f of ['heroes.js','world-map.js','skills.js','effects.js','units.js','technologies.js'])vm.runInContext(readBrowserSource(f),ctx);ctx.SkillCatalogue={...ctx.SkillCatalogue,registry};vm.runInContext(readBrowserSource('engine.js'),ctx);const e=ctx.GameEngine,s=require('./testing-fixtures.cjs').fundedGame(e);s.rngState=8;let a;if(army){assert(e.send(s,'jiangling','xiangyang',.4,'liu'));a=s.armies[0];}return {e,s,a,c:e.city(s,'jiangling'),h:s.heroes.find(h=>h.id==='liu'),skill};}
function enemy(f,id='b'){const {e,s,a}=f;assert(e.send(s,'xiangyang','jiangling',.3,'xia'));const b=s.armies.at(-1);b.id=id;s.heroes.find(h=>h.id==='xia').army=id;a.progress=b.progress=.5;a.fighting=b.fighting=true;a.fieldTarget=b.id;b.fieldTarget=a.id;return b;}
test('lazy runtime keeps old v20 keys optional and persists a new cooldown without renewal',()=>{const f=fixture('yuanshu.hengzhengbaolian');assert(!f.s.skillRuntime['liu:'+f.skill]);f.e.validate(copy(f.s));assert(f.e.castSkill(f.s,'liu',f.skill,f.c.id).ok);assert(f.e.hasStatus(f.s,f.c,'levy'));const loaded=f.e.validate(copy(f.s));assert.equal(loaded.skillRuntime['liu:'+f.skill].readyAt,120);assert.equal(f.e.castSkill(loaded,'liu',f.skill,f.c.id).reason,'cooldown');assert.deepEqual(copy(f.e.validate(copy(loaded))),copy(loaded));const bad=copy(loaded);bad.skillRuntime['liu:unknown']={readyAt:0,uses:0};assert.throws(()=>f.e.validate(bad));});
test('healing packet checks wounded and grain atomically and rechecks stale quotes',()=>{const f=fixture('zhanglu.wudoumi');let before=JSON.stringify(f.s);assert(!f.e.castSkill(f.s,'liu',f.skill,f.c.id).ok);assert.equal(JSON.stringify(f.s),before);f.c.wounded=20;assert(f.e.quoteSkill(f.s,'liu',f.skill,f.c.id).ok);f.c.grain=99;before=JSON.stringify(f.s);assert.equal(f.e.castSkill(f.s,'liu',f.skill,f.c.id).reason,'grain');assert.equal(JSON.stringify(f.s),before);f.c.grain=100;assert(f.e.castSkill(f.s,'liu',f.skill,f.c.id).ok);assert.equal(f.c.grain,0);assert(f.e.hasStatus(f.s,f.c,'healing'));});
test('road targeting rejects remote and allied armies, supports resident and deployed casters',()=>{for(const army of [false,true]){const f=fixture('tianfeng.pidi',army);if(!army){f.e.send(f.s,'xiangyang','jiangling',.3,'xia');}else enemy(f);const b=f.s.armies.at(-1),before=JSON.stringify(f.s);assert(f.e.listSkillTargets(f.s,'liu',f.skill).some(t=>t.id===b.id));assert.equal(JSON.stringify(f.s),before);assert(f.e.castSkill(f.s,'liu',f.skill,b.id).ok);assert(f.e.hasStatus(f.s,b,'root')&&f.e.hasStatus(f.s,b,'slow'));assert.equal(b.statuses.find(x=>x.type==='root').expiresAt,9);assert.equal(b.statuses.find(x=>x.type==='slow').expiresAt,20);f.s.time=90;f.s.alliances=[['shu','wei']];assert.equal(f.e.listSkillTargets(f.s,'liu',f.skill).length,0);}});
test('siege active requires actual enemy destination and strictly superior effective intelligence',()=>{const f=fixture('zhonghui.jueshu',true),target=f.e.city(f.s,f.a.to);f.h.intelligence=110;assert(!f.e.castSkill(f.s,'liu',f.skill,target.id).ok);f.a.progress=1;f.a.fighting=true;assert(f.e.castSkill(f.s,'liu',f.skill,target.id).ok);assert.equal(target.morale,85);assert(f.e.hasStatus(f.s,target,'cowardice'));});
test('field packet selects at most two stable enemies and rejects city/reserve casts',()=>{const f=fixture('caoren.bamenjinsuo',true),b=enemy(f);f.s.armies.push({...b,id:'c',hero:null,deputies:[]},{...b,id:'d',hero:null,deputies:[]});assert(f.e.castSkill(f.s,'liu',f.skill,f.a.id).ok);assert(f.e.hasStatus(f.s,f.a,'ironwall'));assert.equal(f.s.armies.filter(u=>f.e.hasStatus(f.s,u,'dullWeapons')).length,2);assert(!f.e.hasStatus(f.s,f.s.armies.at(-1),'dullWeapons'));});
test('Cao Ren protects the focused ally, breaking a tie by troop count and keeping the original recipient',()=>{
  for(const tied of [false,true]){
    const f=fixture('caoren.bamenjinsuo',true),{e,s,a,skill}=f,first=enemy(f,'a2');
    for(const id of ['jiangling','xiangyang']){
      const city=e.city(s,id);
      city.grain=10000;
      city.troops=3000;
    }
    for(let i=0;i<2;i++)assert(e.send(s,'jiangling','xiangyang',.2,null));
    for(let i=0;i<3;i++)assert(e.send(s,'xiangyang','jiangling',.15,null));
    const [,,big,small,second,third,remote]=s.armies;
    for(const unit of [big,small,second,third,remote])Object.assign(unit,{progress:.5,fighting:true,fieldTarget:first.id});
    big.troops=100;small.troops=50;
    first.fieldTarget=big.id;second.fieldTarget=tied?small.id:big.id;third.fieldTarget=tied?a.id:small.id;
    remote.fieldTarget=small.id;remote.progress=.1;
    const chosen=tied?small:big,other=tied?big:small;
    const before=JSON.stringify(s),quote=e.quoteSkill(s,'liu',skill,a.id);
    assert(quote.ok);
    assert.equal(JSON.stringify(s),before);
    assert.equal(quote.plans[0].packets.find(packet=>packet.modifiers).targetId,chosen.id);
    assert(e.castSkill(s,'liu',skill,a.id).ok);
    const reduction=(state,army,damageKind='normal')=>e.skillValue(state,army,'damage','damageTaken',100,{damageKind,battle:'field'});
    assert.equal(reduction(s,chosen),85);
    assert.equal(reduction(s,chosen,'active'),100);
    assert.equal(reduction(s,other),100);
    first.fieldTarget=second.fieldTarget=third.fieldTarget=other.id;
    const loaded=e.validate(copy(s)),recipient=loaded.armies.find(unit=>unit.id===chosen.id);
    assert.equal(reduction(loaded,recipient),85);
    loaded.time=10;
    assert.equal(reduction(loaded,recipient),100);
    assert.equal(loaded.skillRuntime['liu:'+skill].readyAt,30);
  }
});
test('fire boats require water field battle, consume cooldown even if target immunity prevents statuses',()=>{const f=fixture('huanggai.huozhoutuzhen',true),b=enemy(f),W=require('../src/world-map');const dry=W.roads.find(([x,y])=>!W.travel(x,y).waterType),wet=W.roads.find(([x,y])=>W.travel(x,y).waterType);[f.a.from,f.a.to]=dry;[b.to,b.from]=dry;assert(!f.e.castSkill(f.s,'liu',f.skill,b.id).ok);[f.a.from,f.a.to]=wet;[b.to,b.from]=wet;assert(f.e.castSkill(f.s,'liu',f.skill,b.id).ok);assert(f.e.hasStatus(f.s,b,'burn')&&f.e.hasStatus(f.s,b,'confusion'));});
test('silence, retreat, away and commander role cannot be bypassed through direct cast',()=>{const f=fixture('caoren.bamenjinsuo',true);enemy(f);f.e.applyNamedStatus(f.s,f.a,'silence',10);assert.equal(f.e.castSkill(f.s,'liu',f.skill,f.a.id).reason,'silenced');f.a.statuses=[];f.a.deputies=['liu'];f.a.hero=null;assert(!f.e.castSkill(f.s,'liu',f.skill,f.a.id).ok);f.h.retreat={readyAt:10,destination:'jiangling'};assert.equal(f.e.castSkill(f.s,'liu',f.skill,f.a.id).reason,'away');});
test('deployed skill controls render dotted IDs, quote and cast through the shared army panel',()=>{const f=fixture('xuchu.luoyi',true),ui=require('./test-world-map.cjs').createHarness(true,f.e);ui.storage.set('sanguo-demo-v1',JSON.stringify(f.s));ui.get('load').onclick();ui.get('home-enter').onclick();ui.get('map').onclick({target:{closest:selector=>selector==='[data-army]'?{dataset:{army:f.a.id}}:null}});assert(ui.get('army-list').innerHTML.includes('发动裸衣'));const key='skill-liu-xuchu.luoyi';ui.get(key+'-target').value=f.a.id;ui.get(key+'-target').onchange();assert.equal(ui.get(key+'-cast').disabled,false);ui.get(key+'-cast').onclick();ui.get('save').onclick();const saved=JSON.parse(ui.storage.get('sanguo-demo-v1'));assert.equal(saved.skillRuntime['liu:xuchu.luoyi'].readyAt,45);assert(saved.armies[0].statuses.some(x=>x.skillModifier?.skillId==='xuchu.luoyi'));});
console.log(`${passed} active packet tests passed`);
