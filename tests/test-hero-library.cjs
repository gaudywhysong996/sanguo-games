const {readBrowserSource}=require('./browser-source.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const H=require('../src/heroes.js'),data=require('../src/hero-library-data.js');
const GameEngine=require('../src/engine.js'),form=GameEngine.fieldDuel.specialHeroes[0];
const libraryCount=H.heroes.length+GameEngine.fieldDuel.specialHeroes.length;
const html=fs.readFileSync('index.html','utf8'),nodes=new Map();
for(const [,id] of html.matchAll(/id="([^"]+)"/g))nodes.set(id,{value:'',innerHTML:'',textContent:'',hidden:false,open:false,events:{},attributes:{},setAttribute(name,value){this.attributes[name]=value;},focus(){this.focused=true;},addEventListener(name,fn){this.events[name]=fn;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();}});
const get=id=>{assert(nodes.has(id),id);return nodes.get(id);};
const context={GameEngine,HeroCatalogue:H,HeroAppearances:require('../src/hero-appearances.js'),HeroLibraryData:data,EquipmentData:require('../src/equipment-data.js'),document:{getElementById:get}};
vm.createContext(context);vm.runInContext(readBrowserSource('hero-library.js'),context);
for(const [id,faction] of Object.entries({cao:'wei',s_cao:'wei',zhao:'shu',s_zhang:'shu',s_jiangwei:'shu',zhou:'wu',s_lumeng:'wu',s_lvbu:'qun',s_chengong:'qun'}))assert.equal(context.HeroDetailViewer.factionFor(id),faction,id+' 分类');
get('hero-library-screen').scrollTop=700;get('equipment-library-screen').scrollTop=350;
get('hero-library-top').onclick();
assert.equal(get('hero-library-screen').scrollTop,0);assert.equal(get('equipment-library-screen').scrollTop,350);
let detailClosed=0;context.HeroDetailViewer.open('liu',{onClose:()=>detailClosed++});assert(get('hero-detail').open);assert.equal(get('detail-name').textContent,'刘备');get('detail-close').onclick();assert.equal(detailClosed,1);
assert.equal(get('detail-equipment').hidden,true);
const battleHero={id:'liu',equipment:{weapon:'weapon_方天画戟',mount:null,treasure:'treasure_传国玉玺'}};
context.HeroDetailViewer.open('liu',{battleHero,battleStats:{command:85,might:74,intelligence:73,politics:90}});
assert.equal(get('detail-equipment').hidden,false);
assert(get('detail-equipment-slots').innerHTML.includes('方天画戟')&&get('detail-equipment-slots').innerHTML.includes('传国玉玺'));
assert(get('detail-equipment-slots').innerHTML.includes('未装备')&&get('detail-equipment-slots').innerHTML.includes('武力+10'));
assert(get('detail-stats').innerHTML.includes('<dd>85</dd>'));
get('detail-close').onclick();
context.HeroDetailViewer.open('liu',{battleHero:{id:'liu',equipment:{weapon:'weapon_麒麟弓'}}});
assert(get('detail-equipment-slots').innerHTML.includes('每3秒积累1层蓄势'));
assert(get('detail-equipment-slots').innerHTML.includes('暴击伤害的60%'));
get('detail-close').onclick();context.HeroDetailViewer.open('liu',{battleHero:{id:'liu'}});
assert.equal((get('detail-equipment-slots').innerHTML.match(/未装备/g)||[]).length,3);
get('detail-close').onclick();context.HeroDetailViewer.open('liu',{libraryMode:true});
assert.equal(get('detail-equipment').hidden,true);assert.equal(get('detail-equipment-slots').innerHTML,'');get('detail-close').onclick();
assert.equal(get('library-count').textContent,`${libraryCount} / ${libraryCount} 条`);
assert.equal((get('library-rows').innerHTML.match(/<tr /g)||[]).length,libraryCount);
// 快照来自武将编辑表 G:J；2026-10-31 补的 20 人已录入名称与效果，逻辑实装另行进行。
assert(Object.keys(data.skills).every(id=>H.byId[id]));
assert.deepEqual(Object.keys(H.byId).filter(id=>!data.skills[id]).sort(),['s_cao','s_chengong','s_lumeng','s_lvbu','s_yuanshao','s_zhang']);
assert.equal(data.skills.caoshuang[0].name,'权倾朝野');
assert.equal(data.skills.mazhong[1].name,'讨叛');
assert(Object.values(data.skills).every(pair=>pair.length===2&&pair.every(s=>typeof s.name==='string'&&typeof s.description==='string')));
assert.equal(data.skills.liu[1].name,'仁德');
assert(data.skills.zhangjiao[0].description.length>0);
const factionRows=new Set();
for(const [faction,examples] of Object.entries({wei:['cao','yujin',form.baseId,form.id],shu:['zhao','pangtong','s_jiangwei'],wu:['sun','zhou'],qun:['lvbu','chengong','liuzhang']})){
  get('library-faction-'+faction).onclick();
  assert.equal(get('library-faction-'+faction).attributes['aria-pressed'],'true');
  const ids=[...get('library-rows').innerHTML.matchAll(/<tr data-hero-id="([^"]+)"/g)].map(match=>match[1]);
  for(const id of examples)assert(ids.includes(id),id+' in '+faction);
  for(const id of ids){assert(!factionRows.has(id),id+' appears in multiple groups');factionRows.add(id);}
}
assert.equal(factionRows.size,libraryCount);
get('library-search').value='赵云';get('library-search').oninput();
assert.equal(get('library-empty').hidden,false);
get('library-faction-shu').onclick();
assert.equal(get('library-search').value,'赵云');
assert.equal(get('library-count').textContent,`1 / ${libraryCount} 条`);
assert.equal(get('library-faction-qun').attributes['aria-pressed'],'false');
get('library-faction-all').onclick();
assert.equal(get('library-faction-all').attributes['aria-pressed'],'true');
get('library-search').value='  赵云  ';get('library-search').oninput();
assert.equal(get('library-count').textContent,`1 / ${libraryCount} 条`);
assert(get('library-rows').innerHTML.includes('救主'));assert(get('library-rows').innerHTML.includes('龙胆'));
get('library-search').value='救主';get('library-search').oninput();assert(get('library-rows').innerHTML.includes('赵云'),'可按技能名称查找武将');
get('library-search').value='ＺＨＡＯ';get('library-search').oninput();assert(get('library-rows').innerHTML.includes('赵云'),'武将标识应忽略大小写并兼容全角输入');
get('library-search').value=data.skills.zhao[0].description.slice(0,12);get('library-search').oninput();assert(get('library-rows').innerHTML.includes('赵云'),'可按技能说明查找武将');
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'zhao'}})}});
assert(get('hero-detail').open);assert.equal(get('detail-name').textContent,'赵云');
for(const n of [88,94,70,59])assert(get('detail-stats').innerHTML.includes(`<dd>${n}</dd>`));
assert(get('detail-skills').innerHTML.includes('护盾'));
assert(!get('detail-skills').innerHTML.includes('当前战局'));
assert(get('detail-skills').innerHTML.includes(data.skills.zhao[0].description));
get('detail-close').onclick();assert(!get('hero-detail').open);
for(const id of ['liuyao','wenchou','zhugejin','liushan','caorui']){
 const h=H.byId[id];get('library-search').value=h.name;get('library-search').oninput();
 assert.equal(get('library-count').textContent,`1 / ${libraryCount} 条`);
 get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:id}})}});
 assert.equal(get('detail-name').textContent,h.name);
 for(const key of ['command','might','intelligence','politics'])assert(get('detail-stats').innerHTML.includes(`<dd>${h[key]}</dd>`));
 get('detail-close').onclick();
}
get('library-search').value='怒麟';get('library-search').oninput();
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'s_jiangwei'}})}});
assert.equal(get('detail-name').textContent,'九伐孤忠｜姜维');
assert(get('detail-skills').innerHTML.includes('九伐'));assert(get('detail-skills').innerHTML.includes('天任'));
assert(get('detail-skills').innerHTML.includes(data.skills.s_jiangwei[1].description));
get('detail-close').onclick();
context.SkillCatalogue=require('../src/skills.js');
get('library-search').value='对酒当歌';get('library-search').oninput();
assert(get('library-rows').innerHTML.includes('魏武挥鞭｜曹操'));
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'s_cao'}})}});
assert(get('detail-skills').innerHTML.includes('魏武挥鞭')&&get('detail-skills').innerHTML.includes('对酒当歌'));
get('detail-close').onclick();
get('library-search').value='守正不回';get('library-search').oninput();
assert(get('library-rows').innerHTML.includes('白门死节｜陈宫'));
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'s_chengong'}})}});
assert(get('detail-skills').innerHTML.includes('白门死节')&&get('detail-skills').innerHTML.includes('守正不回'));
get('detail-close').onclick();
get('library-search').value='飞将无双';get('library-search').oninput();
assert(get('library-rows').innerHTML.includes('天下无双｜吕布'));
assert(get('library-rows').innerHTML.includes('辕门天威'));
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'s_lvbu'}})}});
assert(get('detail-skills').innerHTML.includes('飞将无双')&&get('detail-skills').innerHTML.includes('辕门天威'));
get('detail-close').onclick();
get('library-search').value='钟会';get('library-search').oninput();
for(const id of [form.id,form.baseId])assert(get('library-rows').innerHTML.includes(`<tr data-hero-id="${id}">`));
for(const term of ['密檄夺令','腹中藏锋']){
 get('library-search').value=term;get('library-search').oninput();
 assert.equal(get('library-count').textContent,`1 / ${libraryCount} 条`);
 assert(get('library-rows').innerHTML.includes(`<tr data-hero-id="${form.id}">`));
}
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:form.id}})}});
assert.equal(get('detail-name').textContent,form.name);
for(const n of [96,58,103,88])assert(get('detail-stats').innerHTML.includes(`<dd>${n}</dd>`));
for(const id of [context.SkillCatalogue.jiufaZhonghui.active,context.SkillCatalogue.jiufaZhonghui.passive]){
 assert(get('detail-skills').innerHTML.includes(context.SkillCatalogue.registry.byId[id].description));
}
get('detail-close').onclick();
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:form.baseId}})}});
assert.equal(get('detail-name').textContent,'钟会');
assert(get('detail-skills').innerHTML.includes('谲书')&&get('detail-skills').innerHTML.includes('矜功'));
assert(!get('detail-skills').innerHTML.includes('密檄夺令'));
get('detail-scenarios-open').onclick();
assert(get('library-scenarios-content').innerHTML.includes(form.name));
assert(!get('library-scenarios-content').innerHTML.includes('司马懿'));
get('library-scenarios-close').onclick();get('detail-close').onclick();
get('library-scenarios-open').onclick();
assert(get('library-scenarios-dialog').open);
for(const name of ['姜维','司马懿','王平','廖化','邓艾',form.name])assert(get('library-scenarios-content').innerHTML.includes(name),name);
for(const id of ['sima.jianshou','wangping.juxiandaiyuan','liaohua.guijun','dengai.tuntian','dengai.duyinping']){
 const description=context.SkillCatalogue.registry.byId[id].description;
 assert(get('library-scenarios-content').innerHTML.includes(description.slice(description.indexOf('九伐中原'))),id);
}
assert(get('library-scenarios-content').innerHTML.includes(context.SkillCatalogue.registry.byId['s_jiangwei.jiufa'].description));
get('library-scenarios-close').onclick();assert(get('library-scenarios-open').focused);
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'wangping'}})}});
assert(get('detail-skills').innerHTML.includes('请在「特殊剧本」中查看'));
assert(!get('detail-skills').innerHTML.includes('「王平督汉中」授予'));
assert(!get('detail-scenarios-open').hidden);
get('detail-scenarios-open').onclick();
assert(get('library-scenarios-dialog').open);
assert(get('library-scenarios-content').innerHTML.includes('王平'));
assert(!get('library-scenarios-content').innerHTML.includes('司马懿'));
get('library-scenarios-close').onclick();assert(get('detail-scenarios-open').focused);
get('detail-close').onclick();
context.HeroDetailViewer.open('zhao');assert(get('detail-scenarios-open').hidden);get('detail-close').onclick();
context.HeroDetailViewer.open('s_jiangwei');
assert(get('detail-skills').innerHTML.includes('有40%概率获得1「伐」'));
assert(get('detail-skills').innerHTML.includes('武力+10、智力+5'));
get('detail-close').onclick();
const rebalanceHeroes=['pangde','lvbu','zhang','caozhen','zhao','huang','yanliang','gongsunzan','guanyinping',
  'huaxiong','guanxing','madai','xuchu','dianwei','zhangbao','menghuo'];
const registry=context.SkillCatalogue.registry;
for(const id of rebalanceHeroes){
  context.HeroDetailViewer.open(id);
  const detail=get('detail-skills').innerHTML;
  const slots=[...detail.matchAll(/<h4>([^<]+)<\/h4>/g)].map(match=>match[1]);
  assert.deepEqual(slots,data.skills[id].map(slot=>slot.name||'未配置'),id);
  for(const skillId of registry.bindings[id]){
    assert(detail.includes(registry.byId[skillId].description),skillId);
  }
  get('detail-close').onclick();
}
get('library-search').value='不存在的武将';get('library-search').oninput();assert.equal(get('library-count').textContent,`0 / ${libraryCount} 条`);assert.equal(get('library-empty').hidden,false);
get('library-search').value='';get('library-search').oninput();assert.equal(get('library-empty').hidden,true);
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'not-a-hero'}})}});assert(!get('hero-detail').open);
get('open-hero-library').onclick();assert.equal(get('hero-library-screen').hidden,false);assert.equal(get('home-screen').hidden,true);
get('library-search').value='赵云';get('library-search').oninput();
get('library-back').onclick();assert.equal(get('hero-library-screen').hidden,true);assert.equal(get('home-screen').hidden,false);assert(get('open-hero-library').focused);
get('open-hero-library').onclick();assert.equal(get('library-search').value,'赵云');
get('hero-library-screen').events.keydown({key:'Escape',preventDefault(){}});assert(get('hero-library-screen').hidden);
assert(!html.includes('href="hero-library.html"'));
assert(html.includes('aria-labelledby="detail-name"'));
console.log('PASS 全局武将数据、姓名搜索、空结果、四维详情、技能名字、通用技能描述、开关与入口（DOM逻辑，非浏览器布局）');

get('library-effects-open').onclick();
assert(get('library-effects-dialog').open);
context.SkillEffects=require('../src/effects.js');
get('library-effects-search').value='狂暴';get('library-effects-search').oninput();
assert(get('library-effects-rows').innerHTML.includes('受普通攻击伤害+20%，普通攻击增伤+30%'));
get('library-effects-search').value='状态效果';get('library-effects-search').oninput();assert(get('library-effects-rows').innerHTML.includes('狂暴'),'可按效果类型搜索');
get('library-effects-search').value='';get('library-effects-search').oninput();
assert.equal(data.effects.filter(e=>e.category==='状态效果').length,59);
assert.equal(data.effects.filter(e=>e.category==='地形').length,6);
assert.equal(data.effects.filter(e=>e.name==='轻装').length,1);
assert.equal(get('library-effects-count').textContent,`${data.effects.length} / ${data.effects.length} 项`);
get('library-effects-search').value='纳降';get('library-effects-search').oninput();
assert(get('library-effects-rows').innerHTML.includes('纳降'));
assert.equal(get('library-effects-count').textContent,`1 / ${data.effects.length} 项`);
get('library-effects-search').value='乘胜';get('library-effects-search').oninput();
assert(get('library-effects-rows').innerHTML.includes('乘胜'));
assert.equal(get('library-effects-count').textContent,`1 / ${data.effects.length} 项`);
get('library-effects-search').value='封疗';get('library-effects-search').oninput();
assert(get('library-effects-rows').innerHTML.includes('封疗'));
// 纳降描述提及封疗，因此关键词命中两行。
assert.equal(get('library-effects-count').textContent,`2 / ${data.effects.length} 项`);
get('library-effects-filter').value='地形';get('library-effects-filter').onchange();
assert(!get('library-effects-empty').hidden);
get('library-effects-search').value='';get('library-effects-search').oninput();
assert.equal(get('library-effects-count').textContent,`6 / ${data.effects.length} 项`);
get('library-effects-close').onclick();assert(!get('library-effects-dialog').open);assert(get('library-effects-open').focused);
get('open-hero-library').onclick();
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'liu'}})}});
assert(get('detail-skills').innerHTML.includes('仁德'));
assert(!get('detail-skills').innerHTML.includes('尚未启用'));
get('detail-effects-open').onclick();assert(get('hero-detail').open);assert(get('library-effects-dialog').open);
get('hero-library-screen').events.keydown({key:'Escape',preventDefault(){}});
assert(!get('hero-library-screen').hidden);
get('library-effects-close').onclick();assert(get('detail-effects-open').focused);assert(get('hero-detail').open);
get('detail-effects-open').onclick();get('library-back').onclick();
assert(!get('hero-detail').open);assert(!get('library-effects-dialog').open);
// Workbook text is untrusted display content and must never become HTML.
const unsafe=JSON.parse(JSON.stringify(data));unsafe.skills.zhao[0].description='<img src=x onerror=alert(1)>';
unsafe.effects[0].description='<script>alert(1)</script>';
vm.runInNewContext(readBrowserSource('hero-library.js'),{HeroCatalogue:H,HeroAppearances:context.HeroAppearances,HeroLibraryData:unsafe,document:{getElementById:get}});
get('library-rows').onclick({target:{closest:()=>({dataset:{heroId:'zhao'}})}});
assert(get('detail-skills').innerHTML.includes('&lt;img'));assert(!get('detail-skills').innerHTML.includes('<img'));
get('library-effects-filter').value='';get('library-effects-search').value='';get('library-effects-open').onclick();
assert(get('library-effects-rows').innerHTML.includes('&lt;script&gt;'));assert(!get('library-effects-rows').innerHTML.includes('<script>'));
console.log('PASS 效果表覆盖、去重、搜索筛选、空结果、双层弹窗焦点及资料文本转义（DOM逻辑）');

get('library-effects-close').onclick();
for(const id of ['hero-detail','library-effects-dialog']){
 const dialog=get(id);
 dialog.getBoundingClientRect=()=>({left:100,right:600,top:80,bottom:500});
 for(const [clientX,clientY] of [[50,200],[650,200],[200,50],[200,550]]){
  dialog.showModal();
  dialog.events.click({target:dialog,clientX:120,clientY:100});
  assert(dialog.open,'内部留白不关闭');
  dialog.events.click({target:get('detail-stats'),clientX,clientY});
  assert(dialog.open,'内容点击不关闭');
  dialog.events.click({target:dialog,clientX,clientY});
  assert(!dialog.open,'四侧外部空白关闭');
 }
}
get('hero-detail').showModal();get('detail-effects-open').onclick();
get('hero-detail').events.click({target:get('hero-detail'),clientX:20,clientY:20});
assert(get('hero-detail').open,'效果表打开时不能误关下层详情');
get('library-effects-dialog').events.click({target:get('library-effects-dialog'),clientX:20,clientY:20});
assert(!get('library-effects-dialog').open);assert(get('hero-detail').open);assert(get('detail-effects-open').focused);
console.log('PASS 武将详情与效果表外侧点击关闭、内部保留、仅关闭顶层及焦点恢复（DOM逻辑）');
